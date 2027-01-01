import * as THREE from 'three';
import {
	color,
	resolveColor,
	type ColorInput,
	type Palette,
	type ResolvedColor
} from '../../core/paint.js';
import { defineLayer, type LayerFrame } from '../../core/layer.js';
import {
	RAMP_GLSL,
	createFrameUniforms,
	createRampTexture,
	createShaderMaterial,
	updateFrameUniforms
} from '../gfx.js';
import { canvasKey, quadMesh } from './helpers.js';
import { asRecord, colorInputField, enumFrom, numberIn, paletteFrom } from './schema.js';
import {
	TEXT_ALIGNS,
	TEXT_VERTICAL_ALIGNS,
	layoutText,
	resolveDisplayText,
	type TextAlign,
	type TextVerticalAlign
} from './text-layout.js';

export type { TextAlign, TextVerticalAlign };
export { TEXT_ALIGNS, TEXT_VERTICAL_ALIGNS };

const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	uniform sampler2D uText;
	uniform sampler2D uForeground;
	uniform float uOpacity;
	varying vec2 vUv;

	void main() {
		float mask = texture2D(uText, vUv).a;
		vec4 foreground = rampAt(uForeground, vUv.x);
		float alpha = mask * foreground.a * uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(foreground.rgb, clamp(alpha, 0.0, 1.0));
	}
`;

/**
 * Input paint for the `text` layer. `foreground` is a color/gradient role mapped left-to-right across the layer box
 * (gradients sample `vUv.x`), `opacity` multiplies the rendered glyph alpha in addition to the color's own alpha and
 * the engine transform opacity, and an optional `palette` supplies fallback roles (`foreground` ← `foreground`,
 * `text`, then `accent`) when `foreground` is omitted. Explicit fields override palette roles.
 */
export type TextPaint = {
	/**
	 * Text color or gradient (`ColorInput = string | Color | Gradient`). Resolved to an OKLCh ramp; gradients are
	 * sampled horizontally from the left to the right edge of the layer box (`vUv.x`). Defaults to a near-white
	 * `#f4f6ff` readable on typical dark canvases. Palette fallback: `foreground`, then `text`, then `accent`.
	 */
	foreground: ColorInput;
	/**
	 * Extra glyph opacity multiplier in `0..1` (default `1`), multiplied by the resolved foreground color's alpha
	 * and the engine transform opacity. Clamped when resolved and again when rendered; reactions can target
	 * `paint:opacity`.
	 */
	opacity: number;
	/** Optional semantic palette roles: `foreground`, `text`, then `accent` provide the default foreground color. */
	palette?: Palette;
};

/**
 * Resolved paint for the `text` layer produced by its paint resolver: `foreground` is a normalized
 * {@link ResolvedColor} ramp with numeric `hue`/`opacity` leaves and a LUT key, `opacity` is the clamped glyph
 * multiplier, and the convenience `palette` field is consumed during validation.
 */
export type ResolvedTextPaint = {
	/** Resolved foreground color ramp sampled horizontally across the layer box. */
	foreground: ResolvedColor;
	/** Clamped extra glyph opacity multiplier (`0..1`). */
	opacity: number;
};

/**
 * Validated parameters for the `text` layer, which renders user-supplied text into a high-DPI canvas texture mapped
 * onto the layer's unit quad and colored by its paint ramp. Text supports explicit newlines, word wrapping inside a
 * centered `maxWidth` fraction of the box (breaking overlong words between codepoints), horizontal/vertical
 * alignment, letter spacing and a placeholder fallback for blank content. Font sizes and spacing are CSS pixels
 * relative to the layer box before the engine's generic transform scale; sizes and alignment update live without
 * recreating the layer.
 */
export type TextParams = {
	/**
	 * Text content to render (default `''`). Explicit `\n` (and `\r\n`/`\r`) line breaks are preserved; paragraphs
	 * wrap at `maxWidth` with long unbreakable words split between codepoints. When empty or whitespace-only the
	 * layer draws `placeholder` instead; when both are blank the layer renders nothing.
	 */
	text: string;
	/**
	 * Fallback text shown when `text` is empty or whitespace-only (default `'Text'`). Rendered with the same style as
	 * `text` (not dimmed); set both `text` and `placeholder` to `''` to render an empty layer.
	 */
	placeholder: string;
	/**
	 * CSS font-family stack passed to the canvas 2D context (default `ui-sans-serif, system-ui, -apple-system,
	 * "Segoe UI", sans-serif`). Non-string or blank input falls back to the default stack; missing named fonts fall
	 * back through the browser's normal CSS font fallback chain.
	 */
	fontFamily: string;
	/** Font size in CSS pixels relative to the layer box, clamped `4..512` (default `48`). Transforms scale it with the layer. */
	fontSize: number;
	/** Numeric font weight clamped `100..900` (default `600`); metadata uses step `100`, though variable weights are accepted. */
	fontWeight: number;
	/**
	 * Line-height multiplier applied to `fontSize`, clamped `0.5..4` (default `1.2`). Vertical line spacing is
	 * `fontSize * lineHeight` CSS pixels.
	 */
	lineHeight: number;
	/**
	 * Manual letter spacing in CSS pixels, clamped `-20..100` (default `0`). Adds space between codepoints; uses the
	 * canvas `letterSpacing` property when supported and a per-codepoint fallback otherwise.
	 */
	letterSpacing: number;
	/**
	 * Maximum wrapping width as a fraction of the layer box width, clamped `0.05..1` (default `0.9`). The wrapping
	 * box is centred horizontally in the layer box (leaving equal side margins), and lines align inside it. Text
	 * taller than the box is clipped by the canvas boundary.
	 */
	maxWidth: number;
	/** Horizontal alignment inside the centred max-width box: `'left'`, `'center'` (default) or `'right'`. */
	align: TextAlign;
	/**
	 * Vertical alignment of the line block inside the layer box: `'top'`, `'middle'` (default) or `'bottom'`. Blocks
	 * taller than the box overflow symmetrically for middle and clip at the box edge for top/bottom.
	 */
	verticalAlign: TextVerticalAlign;
};

const DEFAULT_PARAMS: TextParams = {
	text: '',
	placeholder: 'Text',
	fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
	fontSize: 48,
	fontWeight: 600,
	lineHeight: 1.2,
	letterSpacing: 0,
	maxWidth: 0.9,
	align: 'center',
	verticalAlign: 'middle'
};

const DEFAULT_PAINT: TextPaint = {
	foreground: color('#f4f6ff'),
	opacity: 1
};

function validatePaint(input: unknown): Partial<TextPaint> {
	const raw = asRecord(input);
	const palette = paletteFrom(raw);
	return {
		foreground: colorInputField(
			raw.foreground,
			palette,
			['foreground', 'text', 'accent'],
			DEFAULT_PAINT.foreground
		),
		opacity: numberIn(raw.opacity, DEFAULT_PAINT.opacity, 0, 1)
	};
}

function resolvePaint(paint: TextPaint): ResolvedTextPaint {
	return {
		foreground: resolveColor(paint.foreground, DEFAULT_PAINT.foreground),
		opacity: paint.opacity
	};
}

type LetterSpacingContext2D = CanvasRenderingContext2D & { letterSpacing?: string };

function readPixelRatio(renderer: THREE.WebGLRenderer | null): number {
	let raw = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
	if (renderer && typeof renderer.getPixelRatio === 'function') {
		try {
			raw = renderer.getPixelRatio();
		} catch {
			// Fall back to the window DPR when a custom renderer does not expose a usable ratio.
		}
	}
	return Math.min(2, Math.max(1, typeof raw === 'number' && Number.isFinite(raw) ? raw : 1));
}

/**
 * Built-in `text` layer definition (type `'text'`, cost `'low'`, default role, no view options or data request).
 * Draws user-supplied text into a cached high-DPI canvas texture (white glyph mask) on a unit quad, tinted by the
 * layer's resolved foreground ramp shader (`vUv.x` gradient mapping) and multiplied by `paint.opacity` and the
 * engine transform opacity. Redraws only when box size, device pixel ratio (renderer pixel ratio up to 2, falling
 * back to window DPR), content, typography or alignment changes; paint color/gradient changes update the ramp
 * texture without repainting the canvas. Blank content uses
 * `placeholder`, and both blank hides the mesh. Owns `TextParams`, `TextPaint` and `ResolvedTextPaint`; exposed in
 * `createDefaultRegistry()` as `'text'` and as `textDefinition` from `kymo`.
 */
export const textDefinition = defineLayer<
	TextParams,
	TextPaint,
	Record<string, never>,
	ResolvedTextPaint
>({
	type: 'text',
	name: 'Text',
	description: 'User-supplied text with wrapping, alignment and color or gradient styling.',
	defaults: DEFAULT_PARAMS,
	validate(input) {
		const raw = asRecord(input);
		const familyRaw = typeof raw.fontFamily === 'string' ? raw.fontFamily.trim() : '';
		return {
			text: typeof raw.text === 'string' ? raw.text : DEFAULT_PARAMS.text,
			placeholder:
				typeof raw.placeholder === 'string' ? raw.placeholder : DEFAULT_PARAMS.placeholder,
			fontFamily: familyRaw.length > 0 ? familyRaw : DEFAULT_PARAMS.fontFamily,
			fontSize: numberIn(raw.fontSize, DEFAULT_PARAMS.fontSize, 4, 512),
			fontWeight: numberIn(raw.fontWeight, DEFAULT_PARAMS.fontWeight, 100, 900),
			lineHeight: numberIn(raw.lineHeight, DEFAULT_PARAMS.lineHeight, 0.5, 4),
			letterSpacing: numberIn(raw.letterSpacing, DEFAULT_PARAMS.letterSpacing, -20, 100),
			maxWidth: numberIn(raw.maxWidth, DEFAULT_PARAMS.maxWidth, 0.05, 1),
			align: enumFrom(raw.align, TEXT_ALIGNS, DEFAULT_PARAMS.align),
			verticalAlign: enumFrom(
				raw.verticalAlign,
				TEXT_VERTICAL_ALIGNS,
				DEFAULT_PARAMS.verticalAlign
			)
		};
	},
	paint: {
		defaults: DEFAULT_PAINT,
		validate: validatePaint,
		resolve: resolvePaint
	},
	anchors: [
		'center',
		'topCenter',
		'bottomCenter',
		'topLeft',
		'topRight',
		'bottomLeft',
		'bottomRight'
	],
	cost: 'low',
	params: {
		text: { label: 'Text', default: DEFAULT_PARAMS.text },
		placeholder: { label: 'Placeholder', default: DEFAULT_PARAMS.placeholder },
		fontFamily: { label: 'Font family', default: DEFAULT_PARAMS.fontFamily },
		fontSize: {
			label: 'Font size',
			min: 4,
			max: 512,
			step: 1,
			default: DEFAULT_PARAMS.fontSize
		},
		fontWeight: {
			label: 'Font weight',
			min: 100,
			max: 900,
			step: 100,
			default: DEFAULT_PARAMS.fontWeight
		},
		lineHeight: {
			label: 'Line height',
			min: 0.5,
			max: 4,
			step: 0.05,
			default: DEFAULT_PARAMS.lineHeight
		},
		letterSpacing: {
			label: 'Letter spacing',
			min: -20,
			max: 100,
			step: 0.1,
			default: DEFAULT_PARAMS.letterSpacing
		},
		maxWidth: {
			label: 'Max width',
			min: 0.05,
			max: 1,
			step: 0.01,
			default: DEFAULT_PARAMS.maxWidth
		},
		align: {
			label: 'Horizontal align',
			options: TEXT_ALIGNS,
			default: DEFAULT_PARAMS.align
		},
		verticalAlign: {
			label: 'Vertical align',
			options: TEXT_VERTICAL_ALIGNS,
			default: DEFAULT_PARAMS.verticalAlign
		}
	},
	create(context) {
		const renderer = (context.renderer as THREE.WebGLRenderer | null) ?? null;
		const canvas = document.createElement('canvas');
		const context2d = canvas.getContext('2d');
		const texture = new THREE.CanvasTexture(canvas);
		texture.minFilter = THREE.LinearFilter;
		texture.magFilter = THREE.LinearFilter;
		texture.generateMipmaps = false;
		texture.colorSpace = THREE.SRGBColorSpace;
		const foreground = createRampTexture(
			resolveColor(DEFAULT_PAINT.foreground),
			64,
			'text-foreground'
		);
		const material = createShaderMaterial(FRAGMENT, {
			...createFrameUniforms(),
			uText: { value: texture },
			uForeground: { value: foreground.texture }
		});
		const mesh = quadMesh(material);
		mesh.visible = false;
		let lastKey = '';

		const drawCanvas = (
			width: number,
			height: number,
			params: TextParams,
			content: string,
			dpr: number
		): void => {
			if (!context2d) return;
			const pixelWidth = Math.max(2, Math.round(width * dpr));
			const pixelHeight = Math.max(2, Math.round(height * dpr));
			if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
				canvas.width = pixelWidth;
				canvas.height = pixelHeight;
			}
			context2d.setTransform(1, 0, 0, 1, 0, 0);
			context2d.clearRect(0, 0, canvas.width, canvas.height);
			context2d.setTransform(dpr, 0, 0, dpr, 0, 0);
			context2d.font = `${params.fontWeight} ${params.fontSize}px ${params.fontFamily}`;
			const letterContext = context2d as LetterSpacingContext2D;
			let nativeLetterSpacing = false;
			if ('letterSpacing' in letterContext) {
				try {
					letterContext.letterSpacing = '0px';
					nativeLetterSpacing = true;
				} catch {
					nativeLetterSpacing = false;
				}
			}
			const measure = (value: string): number => context2d.measureText(value).width;
			const layout = layoutText({
				text: content,
				width,
				height,
				fontSize: params.fontSize,
				lineHeight: params.lineHeight,
				letterSpacing: params.letterSpacing,
				maxWidth: params.maxWidth,
				align: params.align,
				verticalAlign: params.verticalAlign,
				measure
			});
			context2d.fillStyle = '#ffffff';
			context2d.textBaseline = 'middle';
			if (nativeLetterSpacing) {
				if (letterContext) {
					try {
						letterContext.letterSpacing = `${params.letterSpacing}px`;
					} catch {
						nativeLetterSpacing = false;
					}
				}
			}
			if (nativeLetterSpacing) {
				context2d.textAlign = params.align;
				for (const line of layout.lines) {
					context2d.fillText(line.text, line.x, line.y);
				}
			} else if (params.letterSpacing !== 0) {
				context2d.textAlign = 'left';
				for (const line of layout.lines) {
					let cursor = line.left;
					for (const character of Array.from(line.text)) {
						context2d.fillText(character, cursor, line.y);
						cursor += measure(character) + params.letterSpacing;
					}
				}
			} else {
				context2d.textAlign = params.align;
				for (const line of layout.lines) {
					context2d.fillText(line.text, line.x, line.y);
				}
			}
			texture.needsUpdate = true;
		};

		return {
			object: mesh,
			update(frame: LayerFrame<TextParams, ResolvedTextPaint, Record<string, never>>) {
				const params = frame.params;
				const paint = frame.paint;
				const content = resolveDisplayText(params.text, params.placeholder);
				if (content.length === 0 || !context2d) {
					mesh.visible = false;
					return;
				}
				mesh.visible = true;
				foreground.update(paint.foreground);
				updateFrameUniforms(material, {
					time: frame.time,
					opacity: frame.transform.opacity,
					width: frame.width,
					height: frame.height
				});
				const opacity = Number.isFinite(paint.opacity)
					? Math.min(1, Math.max(0, paint.opacity))
					: 1;
				const uOpacity = material.uniforms.uOpacity;
				if (uOpacity) uOpacity.value = (uOpacity.value as number) * opacity;
				material.uniforms.uForeground.value = foreground.texture;
				material.uniforms.uText.value = texture;

				const dpr = readPixelRatio(renderer);
				const key = canvasKey(
					frame.width,
					frame.height,
					JSON.stringify([
						'text',
						dpr,
						content,
						params.fontFamily,
						params.fontSize,
						params.fontWeight,
						params.lineHeight,
						params.letterSpacing,
						params.maxWidth,
						params.align,
						params.verticalAlign
					])
				);
				if (key === lastKey) return;
				lastKey = key;
				drawCanvas(frame.width, frame.height, params, content, dpr);
			},
			dispose() {
				foreground.dispose();
				texture.dispose();
				material.dispose();
				mesh.geometry.dispose();
			}
		};
	}
});
