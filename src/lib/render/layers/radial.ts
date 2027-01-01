import * as THREE from 'three';
import {
	color,
	resolveColor,
	type ColorInput,
	type Palette,
	type ResolvedColor
} from '../../core/paint.js';
import { defineLayer } from '../../core/layer.js';
import {
	DEFAULT_VIEW,
	spectralViewData,
	spectralViewSchema,
	type SpectralView
} from '../../core/bands.js';
import {
	DATA_GLSL,
	RAMP_GLSL,
	createFrameUniforms,
	createRampTexture,
	createShaderMaterial,
	createViewTexture,
	updateFrameUniforms
} from '../gfx.js';
import { asRenderer, quadMesh } from './helpers.js';
import { coverFitScale, radialBaseRadius } from './cover.js';
import { RADIAL_BAR_GAP, RADIAL_SEAM_WIDTH, RADIAL_T_INSET } from './radial-helpers.js';
import { CURVE_GLSL } from './curve-smoothing.js';
import {
	asRecord,
	booleanFrom,
	colorInputField,
	enumFrom,
	numberIn,
	paletteFrom
} from './schema.js';

const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	${DATA_GLSL}
	${CURVE_GLSL}
	uniform sampler2D uLeft;
	uniform sampler2D uRight;
	uniform sampler2D uResting;
	uniform sampler2D uData;
	uniform float uDataWidth;
	uniform float uRadius;
	uniform float uGain;
	uniform float uThickness;
	uniform float uMirror;
	uniform float uStyle;
	uniform float uShowRing;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	const float RADIAL_PI = 3.14159265359;
	const float RADIAL_HALF_PI = 1.57079632679;
	const float RADIAL_TAU = 6.28318530718;
	const float RADIAL_T_INSET = ${RADIAL_T_INSET.toFixed(4)};
	const float RADIAL_SEAM_WIDTH = ${RADIAL_SEAM_WIDTH.toFixed(4)};
	const float RADIAL_BAR_GAP = ${RADIAL_BAR_GAP.toFixed(4)};

	float radialHalfCoordinate(float ang, float halfSide) {
		float u;
		if (halfSide > 0.5) {
			u = (ang + RADIAL_HALF_PI) / RADIAL_PI;
		} else {
			float a = ang > 0.0 ? ang - RADIAL_TAU : ang;
			u = (-RADIAL_HALF_PI - a) / RADIAL_PI;
		}
		return clamp(u, 0.0, 1.0);
	}

	float radialSeamWeight(float u) {
		float d = min(u, 1.0 - u);
		return smoothstep(0.0, RADIAL_SEAM_WIDTH, d);
	}

	float radialSideMix(float u, float halfSide) {
		return 0.5 + (halfSide > 0.5 ? 0.5 : -0.5) * radialSeamWeight(u);
	}

	float radialChannelPoint(float index, float sideMix) {
		vec4 v = viewPoint(uData, uDataWidth, index, 0.0);
		return mix(v.g, v.b, sideMix);
	}

	float radialCurveLevel(float t, float sideMix) {
		float last = max(uDataWidth - 1.0, 0.0);
		float pos = clamp(t, 0.0, 1.0) * last;
		float i0 = floor(pos);
		float s = pos - i0;
		float i1 = min(i0 + 1.0, last);
		float yPrev = radialChannelPoint(max(i0 - 1.0, 0.0), sideMix);
		float y0 = radialChannelPoint(i0, sideMix);
		float y1 = radialChannelPoint(i1, sideMix);
		float yNext = radialChannelPoint(min(i1 + 1.0, last), sideMix);
		return monotoneCubic(yPrev, y0, y1, yNext, s);
	}

	void main() {
		float minDim = max(min(uSize.x, uSize.y), 1.0);
		vec2 q = ((vUv - 0.5) * uSize) / minDim;
		float r = length(q);
		if (r > 0.5) discard;

		float halfSide = q.x >= 0.0 ? 1.0 : 0.0;
		float ang = r > 0.0 ? atan(q.y, q.x) : 0.0;
		float u = radialHalfCoordinate(ang, halfSide);
		float sideMix = radialSideMix(u, halfSide);
		float t = RADIAL_T_INSET + u * (1.0 - RADIAL_T_INSET);
		if (uMirror > 0.5) t = 1.0 - t;

		float base = clamp(uRadius, 0.08, 0.46);
		float maxReach = max(0.5 - base, 0.02);
		float gain = clamp(uGain, 0.0, 3.0);
		float radialT = clamp(r / 0.5, 0.0, 1.0);
		vec4 leftColor = rampAt(uLeft, radialT);
		vec4 rightColor = rampAt(uRight, radialT);
		vec4 sideColor = mix(leftColor, rightColor, sideMix);
		vec4 ringColor = rampAt(uResting, 0.0);
		vec3 col = sideColor.rgb;
		float alpha = 0.0;
		float aa = max(1.5 / minDim, 0.002);
		int style = int(uStyle + 0.5);
		bool bars = style == 3;

		if (bars) {
			float bands = max(1.0, floor(uDataWidth));
			float bx = t * bands;
			float rawIdx = floor(bx);
			float local = bx - rawIdx;
			float idx = min(rawIdx, bands - 1.0);
			vec4 bandSample = viewPoint(uData, uDataWidth, idx, 0.0);
			float level = clamp(mix(bandSample.g, bandSample.b, sideMix) * gain, 0.0, 1.0);
			float outer = base + level * maxReach;
			float bandSpan = max(bands * (1.0 - RADIAL_T_INSET), 0.0001);
			float delta = abs(local - 0.5) / bandSpan * RADIAL_PI;
			float perp = r * sin(min(delta, RADIAL_HALF_PI));
			float halfWidth = max(uThickness * 0.5, 0.75) / minDim;
			float slotHalf = (0.5 * (1.0 - RADIAL_BAR_GAP) / bandSpan) * RADIAL_PI;
			float maxHalf = r * sin(min(slotHalf, RADIAL_HALF_PI));
			float barHalf = min(halfWidth, maxHalf);
			float angularMask = 1.0 - smoothstep(barHalf - aa, barHalf + aa, perp);
			float radialMask = smoothstep(base - aa, base + aa, r) * (1.0 - smoothstep(outer - aa, outer + aa, r));
			alpha = angularMask * radialMask * step(0.001, level) * sideColor.a;
		} else {
			float level = clamp(radialCurveLevel(t, sideMix) * gain, 0.0, 1.0);
			float curveR = base + level * maxReach;
			float halfWidth = max(uThickness * 0.5, 0.75) / minDim;
			float lineMask = 1.0 - smoothstep(halfWidth - aa, halfWidth + aa, abs(r - curveR));
			float fillMask = smoothstep(base - aa, base + aa, r) * (1.0 - smoothstep(curveR - aa, curveR + aa, r));
			fillMask *= step(0.001, level);
			if (style == 1) alpha = lineMask;
			else if (style == 2) alpha = fillMask * 0.35 + lineMask * 0.9;
			else alpha = max(fillMask, lineMask);
			alpha *= sideColor.a;

			// Faint resting ring so silence still reads as a circle.
			if (uShowRing > 0.5) {
				float ringMask = 1.0 - smoothstep(aa, aa * 2.2, abs(r - base));
				float ringAlpha = ringMask * ringColor.a * 0.4;
				col = mix(sideColor.rgb, ringColor.rgb, clamp(ringAlpha * 2.0, 0.0, 1.0));
				alpha = max(alpha, ringAlpha);
			}
		}

		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`;

const COVER_FRAGMENT = /* glsl */ `
	uniform sampler2D uCover;
	uniform vec2 uCoverScale;
	uniform float uRadius;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void main() {
		float minDim = max(min(uSize.x, uSize.y), 1.0);
		vec2 q = ((vUv - 0.5) * uSize) / minDim;
		float base = clamp(uRadius, 0.08, 0.46);
		float aa = max(1.5 / minDim, 0.002);
		float mask = 1.0 - smoothstep(base - aa, base + aa, length(q));
		if (mask <= 0.001) discard;

		vec2 squareUv = q / max(2.0 * base, 0.0001) + 0.5;
		vec2 uv = 0.5 + (squareUv - 0.5) * uCoverScale;
		vec4 cover = texture2D(uCover, uv);
		float alpha = cover.a * mask * uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(cover.rgb, clamp(alpha, 0.0, 1.0));
	}
`;

/**
 * Rendering style for the radial spectrum. `fill` draws a full-opacity filled region from the base radius to the
 * curve plus a full-opacity edge line; `line` strokes the smooth curve only; `ghost` draws a faint 35% fill with a
 * 90% line; `bars` draws one constant-width radial stroke per band with an 18% angular slot gap, using `thickness`
 * as the bar stroke width (capped so the slot gap remains). Curve styles (`fill`, `line`, `ghost`) trace a monotone
 * cubic (Fritsch-Carlson) smooth curve through the band levels, preserving knots, peaks and valleys at their true
 * values without overshoot, and use `thickness` for the curve stroke. Bars ignore `restingRing`; legacy
 * `'smooth'` paint values validate as `'fill'` and a legacy `arrangement` key is ignored/dropped.
 */
export type RadialStyle = 'fill' | 'line' | 'ghost' | 'bars';

/**
 * Input paint for the `radial-spectrum` layer. Colors accept `ColorInput` and resolve to ramps; an optional
 * `palette` supplies role fallbacks (`foreground`, `left`, `right`, `restingRing.color` ←
 * `ring`/`background`/`foreground`), with explicit fields overriding palette roles.
 */
export type RadialPaint = {
	/** Shape style; defaults to `'fill'`. See {@link RadialStyle} for curve vs bar behavior. */
	style: RadialStyle;
	/**
	 * Stroke width in CSS pixels, validated to `0.5..64` (default `4`). For curve styles it is the line width around
	 * the radial curve (minimum 0.75 px half-width); for `bars` it is the radial bar stroke width, capped at each
	 * band slot's 18%-gap allowance so clear gaps remain between adjacent bars.
	 */
	thickness: number;
	/**
	 * Fallback color or gradient ramp, default `#7c8cf8`. Applied to any channel whose `left`/`right` is omitted and
	 * sampled by normalized radial distance from the centre (`r / 0.5`), so gradients shade outward across the ring.
	 * Palette fallback: `foreground`.
	 */
	foreground: ColorInput;
	/**
	 * Optional left-half (left channel) color or gradient. When omitted (and no palette `left` role is provided), the
	 * resolved `left` channel is `null` and the shader uses `foreground`, letting `foreground` reactions drive both
	 * halves. Palette fallback: `left`.
	 */
	left?: ColorInput;
	/**
	 * Optional right-half (right channel) color or gradient, following the same `null`/foreground fallback rule as
	 * `left`. Palette fallback: `right`.
	 */
	right?: ColorInput;
	/** Optional semantic palette roles: `foreground`, `left`, `right` and `restingRing.color`. */
	palette?: Palette;
	/** Faint circle at the base radius so silence still reads as a dial (drawn only in curve modes, not bars). */
	restingRing: {
		/** Whether the resting ring is drawn; defaults to `true`. Ignored in bars rendering. */
		show: boolean;
		/**
		 * Ring color or gradient sampled at position 0 (flat roles use the first stop), default `#7c8cf8` at 40%
		 * opacity. The shader blends it at 40% of its resolved alpha around the base radius. Palette fallback: `ring`,
		 * then `background`, then `foreground`.
		 */
		color: ColorInput;
	};
};

/**
 * Resolved paint for the `radial-spectrum` layer: all color fields are normalized {@link ResolvedColor} ramps with
 * numeric hue/opacity leaves; `left`/`right` become `null` when not explicitly supplied (or via palette) so the
 * shader can keep falling back to the reactive `foreground` ramp; the palette object is consumed during validation.
 */
export type ResolvedRadialPaint = {
	/** Validated style. */
	style: RadialStyle;
	/** Validated stroke width in CSS pixels (`0.5..64`). */
	thickness: number;
	/** Resolved fallback foreground ramp sampled by radial distance. */
	foreground: ResolvedColor;
	/** Resolved left-channel ramp, or `null` to fall back to `foreground`. */
	left: ResolvedColor | null;
	/** Resolved right-channel ramp, or `null` to fall back to `foreground`. */
	right: ResolvedColor | null;
	/** Resolved resting-ring configuration. */
	restingRing: {
		/** Whether the resting ring is drawn in curve modes. */
		show: boolean;
		/** Resolved flat ring ramp sampled at `t = 0`. */
		color: ResolvedColor;
	};
};

/**
 * Validated parameters for the `radial-spectrum` layer. The layer splits the stereo spectrum around a circle: left
 * channel on the left half, right on the right half, with a 2.5% opening at the bottom where the halves start and a
 * mirrored angular direction when `mirror` is true. A smooth angular band near the top/bottom joins blends the
 * left/right channel levels and colour ramps to a shared seam value while preserving stereo separation elsewhere.
 */
export type RadialParams = {
	/**
	 * Base/inner radius in the layer's min-dimension coordinate space where the shorter box side spans `1.0` (from
	 * `-0.5` to `0.5` around the centre), validated to `0.08..0.46` and defaulting to `0.32` (base circle diameter 64%
	 * of the shorter box side). Outward headroom for curves/bars is `max(0.5 - radius, 0.02)`; also clips the cover
	 * image disc.
	 */
	radius: number;
	/**
	 * Linear display gain in `0..3` (default `1`). Multiplies channel/band levels in the shader before clamping to
	 * `0..1`, controlling how far traces/bars reach from the base radius toward the outer edge; reacts via
	 * `param:gain`.
	 */
	gain: number;
	/**
	 * Whether to reverse the angular band direction (`t = 1 - t`) around both halves; defaults to `true`. Flips the
	 * mirrored left/right frequency sweep orientation without swapping channels.
	 */
	mirror: boolean;
	/**
	 * Optional cover image URL (relative, absolute, `data:` or `blob:`), trimmed during validation; omitted/empty
	 * leaves the centre transparent. Loaded asynchronously into a center-cropped, aspect-preserving (`object-fit:
	 * cover`) textured mesh clipped to the base radius beneath traces/ring. Changing it cancels/disposes stale loads
	 * and textures; load failures are reported through the layer error path while the spectrum keeps working.
	 */
	cover?: string;
};

/**
 * Spectral view options for the `radial-spectrum` layer: a {@link SpectralView} with layer defaults
 * `minHz: 20`, `maxHz: 1500`, `bands: 96` and the remaining shared analyzer view defaults (`weighting: 'a'`, tilt 0,
 * floor `-80` dB, ceiling `-10` dB, smoothing `0.5`, peak gravity `3.8`, scaling `1`). The lower default ceiling
 * keeps radial bars readable around the circle.
 */
export type RadialView = SpectralView;

const STYLES: readonly RadialStyle[] = ['fill', 'line', 'ghost', 'bars'];
const STYLE_INDEX: Record<RadialStyle, number> = {
	fill: 0,
	line: 1,
	ghost: 2,
	bars: 3
};
const DEFAULT_RING = color('#7c8cf8', { opacity: 0.4 });

const DEFAULT_PAINT: RadialPaint = {
	style: 'fill',
	thickness: 4,
	foreground: '#7c8cf8',
	restingRing: { show: true, color: DEFAULT_RING }
};

function validatePaint(input: unknown): Partial<RadialPaint> {
	const raw = asRecord(input);
	const palette = paletteFrom(raw);
	const rawRing = asRecord(raw.restingRing);
	const out: Partial<RadialPaint> = {
		style: enumFrom(raw.style === 'smooth' ? 'fill' : raw.style, STYLES, DEFAULT_PAINT.style),
		thickness: numberIn(raw.thickness, DEFAULT_PAINT.thickness, 0.5, 64),
		foreground: colorInputField(
			raw.foreground,
			palette,
			['foreground'],
			DEFAULT_PAINT.foreground
		),
		restingRing: {
			show: booleanFrom(rawRing.show, DEFAULT_PAINT.restingRing.show),
			color: colorInputField(
				rawRing.color,
				palette,
				['ring', 'background', 'foreground'],
				DEFAULT_PAINT.restingRing.color
			)
		}
	};
	const left = colorInputField(raw.left, palette, ['left'], DEFAULT_PAINT.foreground);
	const right = colorInputField(raw.right, palette, ['right'], DEFAULT_PAINT.foreground);
	// Only materialize a channel color when explicitly supplied (or via its own palette role) so per-frame reactions on
	// `foreground` still drive both channels by fallback.
	if (raw.left !== undefined || palette?.left !== undefined) out.left = left;
	if (raw.right !== undefined || palette?.right !== undefined) out.right = right;
	return out;
}

function resolvePaint(paint: RadialPaint): ResolvedRadialPaint {
	return {
		style: paint.style,
		thickness: paint.thickness,
		foreground: resolveColor(paint.foreground, DEFAULT_PAINT.foreground),
		left: paint.left !== undefined ? resolveColor(paint.left, DEFAULT_PAINT.foreground) : null,
		right:
			paint.right !== undefined ? resolveColor(paint.right, DEFAULT_PAINT.foreground) : null,
		restingRing: {
			show: paint.restingRing.show,
			color: resolveColor(paint.restingRing.color, DEFAULT_PAINT.restingRing.color)
		}
	};
}

/**
 * Built-in `radial-spectrum` layer definition (cost `'low'`, anchors `center`/`fill`). Requests spectral bands via
 * `data: spectralViewData`, draws left/right stereo channels on the two halves of a circle with an optional resting
 * ring (curve modes only; bars ignore it), blends the channels across a smooth angular band at the top/bottom joins,
 * smooths curve styles (`fill`/`line`/`ghost`) with a monotone cubic curve, draws `bars` as gapped constant-width
 * radial strokes using `thickness`, and asynchronously loads an optional URL cover image clipped to the same base
 * radius beneath the traces, following the layer transform/effects. Owns `RadialParams`, `RadialPaint` and
 * `RadialView`.
 */
export const radialDefinition = defineLayer<
	RadialParams,
	RadialPaint,
	RadialView,
	ResolvedRadialPaint
>({
	type: 'radial-spectrum',
	name: 'Radial spectrum',
	description:
		'Stereo split spectrum around a circle: left channel on the left half, right on the right.',
	defaults: { radius: 0.32, gain: 1, mirror: true },
	validate(input) {
		const raw = asRecord(input);
		const out: Partial<RadialParams> = {
			radius: numberIn(raw.radius, 0.32, 0.08, 0.46),
			gain: numberIn(raw.gain, 1, 0, 3),
			mirror: booleanFrom(raw.mirror, true)
		};
		if (Object.prototype.hasOwnProperty.call(raw, 'cover')) {
			out.cover = typeof raw.cover === 'string' ? raw.cover.trim() : '';
		}
		return out;
	},
	view: spectralViewSchema({ ...DEFAULT_VIEW, minHz: 20, maxHz: 1500, bands: 96 }),
	data: spectralViewData,
	paint: {
		defaults: DEFAULT_PAINT,
		validate: validatePaint,
		resolve: resolvePaint
	},
	anchors: ['center'],
	lockedDimensions: true,
	cost: 'low',
	params: {
		radius: { label: 'Radius', min: 0.08, max: 0.46, step: 0.01, default: 0.32 },
		gain: { label: 'Gain', min: 0, max: 3, step: 0.01, default: 1 },
		mirror: { label: 'Flip', default: true },
		cover: { label: 'Cover image URL', default: '' }
	},
	create(context) {
		const renderer = asRenderer(context);
		const reportError = (error: unknown): void => {
			if (typeof context.onError === 'function') context.onError(error);
			else if (typeof console !== 'undefined') {
				console.error('[kymo] radial cover image error', error);
			}
		};
		const leftTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.foreground),
			64,
			'radial-left'
		);
		const rightTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.foreground),
			64,
			'radial-right'
		);
		const ringTexture = createRampTexture(resolveColor(DEFAULT_RING), 64, 'radial-ring');
		const viewTexture = createViewTexture(96);
		const material = createShaderMaterial(FRAGMENT, {
			...createFrameUniforms(),
			uLeft: { value: leftTexture.texture },
			uRight: { value: rightTexture.texture },
			uResting: { value: ringTexture.texture },
			uData: { value: viewTexture.texture },
			uDataWidth: { value: 96 },
			uRadius: { value: 0.32 },
			uGain: { value: 1 },
			uThickness: { value: 4 },
			uMirror: { value: 1 },
			uStyle: { value: 0 },
			uShowRing: { value: 1 }
		});
		const mesh = quadMesh(material);
		mesh.userData.localOrder = 1;

		const coverPlaceholder = new THREE.DataTexture(
			new Uint8Array([0, 0, 0, 0]),
			1,
			1,
			THREE.RGBAFormat,
			THREE.UnsignedByteType
		);
		coverPlaceholder.needsUpdate = true;
		const coverMaterial = createShaderMaterial(COVER_FRAGMENT, {
			...createFrameUniforms(),
			uCover: { value: coverPlaceholder },
			uCoverScale: { value: new THREE.Vector2(1, 1) },
			uRadius: { value: 0.32 }
		});
		const coverMesh = quadMesh(coverMaterial);
		coverMesh.userData.localOrder = 0;
		coverMesh.visible = false;
		const object = new THREE.Group();
		object.add(coverMesh, mesh);

		let currentSrc = '';
		let loadToken = 0;
		let pendingImage: HTMLImageElement | null = null;
		let coverTexture: THREE.Texture | null = null;
		let disposed = false;

		const clearPendingImage = (): void => {
			const image = pendingImage;
			pendingImage = null;
			if (!image) return;
			image.onload = null;
			image.onerror = null;
			image.removeAttribute('src');
		};

		const disposeCoverTexture = (): void => {
			const texture = coverTexture;
			coverTexture = null;
			if (texture) texture.dispose();
			coverMaterial.uniforms.uCover.value = coverPlaceholder;
			(coverMaterial.uniforms.uCoverScale.value as THREE.Vector2).set(1, 1);
			coverMesh.visible = false;
		};

		const adoptCoverTexture = (texture: THREE.Texture, width: number, height: number): void => {
			disposeCoverTexture();
			coverTexture = texture;
			coverMaterial.uniforms.uCover.value = texture;
			const scale = coverFitScale(width, height);
			(coverMaterial.uniforms.uCoverScale.value as THREE.Vector2).set(
				scale.scaleX,
				scale.scaleY
			);
			coverMesh.visible = true;
		};

		const loadCover = (src: string): void => {
			loadToken += 1;
			const token = loadToken;
			clearPendingImage();
			disposeCoverTexture();
			currentSrc = src;
			if (!src) return;
			if (typeof document === 'undefined') {
				reportError(new Error('Radial cover images require a browser document'));
				return;
			}
			const image = document.createElement('img');
			if (!src.startsWith('data:')) image.crossOrigin = 'anonymous';
			image.decoding = 'async';
			image.onload = () => {
				if (disposed || token !== loadToken) return;
				pendingImage = null;
				image.onload = null;
				image.onerror = null;
				const width = image.naturalWidth || image.width || 1;
				const height = image.naturalHeight || image.height || 1;
				try {
					const texture = new THREE.Texture(image);
					texture.name = 'radial-cover';
					texture.flipY = true;
					texture.wrapS = THREE.ClampToEdgeWrapping;
					texture.wrapT = THREE.ClampToEdgeWrapping;
					texture.minFilter = THREE.LinearMipmapLinearFilter;
					texture.magFilter = THREE.LinearFilter;
					texture.generateMipmaps = true;
					// Raw ShaderMaterial output matches the other layers' direct shader colour pipeline.
					texture.colorSpace = THREE.NoColorSpace;
					texture.anisotropy = Math.max(
						1,
						Math.min(4, renderer.capabilities.getMaxAnisotropy())
					);
					texture.needsUpdate = true;
					adoptCoverTexture(texture, width, height);
				} catch (error) {
					reportError(error);
					disposeCoverTexture();
				}
			};
			image.onerror = () => {
				if (disposed || token !== loadToken) return;
				pendingImage = null;
				image.onload = null;
				image.onerror = null;
				reportError(new Error(`Failed to load radial cover image "${src}"`));
				disposeCoverTexture();
			};
			pendingImage = image;
			try {
				image.src = src;
			} catch (error) {
				pendingImage = null;
				image.onload = null;
				image.onerror = null;
				reportError(error);
				disposeCoverTexture();
			}
		};

		return {
			object,
			update(frame) {
				const params = frame.params;
				const paint = frame.paint;
				const desiredCover = typeof params.cover === 'string' ? params.cover.trim() : '';
				if (desiredCover !== currentSrc) loadCover(desiredCover);
				const radius = radialBaseRadius(params.radius);
				if (frame.spectrum) viewTexture.update(frame.spectrum);
				leftTexture.update(paint.left ?? paint.foreground);
				rightTexture.update(paint.right ?? paint.foreground);
				ringTexture.update(paint.restingRing.color);
				updateFrameUniforms(material, {
					time: frame.time,
					opacity: frame.transform.opacity,
					width: frame.width,
					height: frame.height
				});
				material.uniforms.uLeft.value = leftTexture.texture;
				material.uniforms.uRight.value = rightTexture.texture;
				material.uniforms.uResting.value = ringTexture.texture;
				material.uniforms.uData.value = viewTexture.texture;
				material.uniforms.uDataWidth.value = viewTexture.width;
				material.uniforms.uRadius.value = radius;
				material.uniforms.uGain.value = Math.max(0, params.gain);
				material.uniforms.uThickness.value = Math.max(0.5, paint.thickness);
				material.uniforms.uMirror.value = params.mirror ? 1 : 0;
				material.uniforms.uStyle.value = STYLE_INDEX[paint.style] ?? 0;
				material.uniforms.uShowRing.value = paint.restingRing.show ? 1 : 0;
				updateFrameUniforms(coverMaterial, {
					time: frame.time,
					opacity: frame.transform.opacity,
					width: frame.width,
					height: frame.height
				});
				coverMaterial.uniforms.uRadius.value = radius;
			},
			dispose() {
				disposed = true;
				loadToken += 1;
				clearPendingImage();
				disposeCoverTexture();
				coverPlaceholder.dispose();
				viewTexture.dispose();
				leftTexture.dispose();
				rightTexture.dispose();
				ringTexture.dispose();
				coverMaterial.dispose();
				material.dispose();
				coverMesh.geometry.dispose();
				mesh.geometry.dispose();
			}
		};
	}
});
