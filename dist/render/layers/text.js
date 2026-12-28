import * as THREE from 'three';
import { color, resolveColor } from '../../core/paint.js';
import { defineLayer } from '../../core/layer.js';
import { RAMP_GLSL, createFrameUniforms, createRampTexture, createShaderMaterial, updateFrameUniforms } from '../gfx.js';
import { canvasKey, quadMesh } from './helpers.js';
import { asRecord, colorInputField, enumFrom, numberIn, paletteFrom } from './schema.js';
import { TEXT_ALIGNS, TEXT_VERTICAL_ALIGNS, layoutText, resolveDisplayText } from './text-layout.js';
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
const DEFAULT_PARAMS = {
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
const DEFAULT_PAINT = {
    foreground: color('#f4f6ff'),
    opacity: 1
};
function validatePaint(input) {
    const raw = asRecord(input);
    const palette = paletteFrom(raw);
    return {
        foreground: colorInputField(raw.foreground, palette, ['foreground', 'text', 'accent'], DEFAULT_PAINT.foreground),
        opacity: numberIn(raw.opacity, DEFAULT_PAINT.opacity, 0, 1)
    };
}
function resolvePaint(paint) {
    return {
        foreground: resolveColor(paint.foreground, DEFAULT_PAINT.foreground),
        opacity: paint.opacity
    };
}
function readPixelRatio(renderer) {
    let raw = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
    if (renderer && typeof renderer.getPixelRatio === 'function') {
        try {
            raw = renderer.getPixelRatio();
        }
        catch {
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
export const textDefinition = defineLayer({
    type: 'text',
    name: 'Text',
    description: 'User-supplied text with wrapping, alignment and color or gradient styling.',
    defaults: DEFAULT_PARAMS,
    validate(input) {
        const raw = asRecord(input);
        const familyRaw = typeof raw.fontFamily === 'string' ? raw.fontFamily.trim() : '';
        return {
            text: typeof raw.text === 'string' ? raw.text : DEFAULT_PARAMS.text,
            placeholder: typeof raw.placeholder === 'string' ? raw.placeholder : DEFAULT_PARAMS.placeholder,
            fontFamily: familyRaw.length > 0 ? familyRaw : DEFAULT_PARAMS.fontFamily,
            fontSize: numberIn(raw.fontSize, DEFAULT_PARAMS.fontSize, 4, 512),
            fontWeight: numberIn(raw.fontWeight, DEFAULT_PARAMS.fontWeight, 100, 900),
            lineHeight: numberIn(raw.lineHeight, DEFAULT_PARAMS.lineHeight, 0.5, 4),
            letterSpacing: numberIn(raw.letterSpacing, DEFAULT_PARAMS.letterSpacing, -20, 100),
            maxWidth: numberIn(raw.maxWidth, DEFAULT_PARAMS.maxWidth, 0.05, 1),
            align: enumFrom(raw.align, TEXT_ALIGNS, DEFAULT_PARAMS.align),
            verticalAlign: enumFrom(raw.verticalAlign, TEXT_VERTICAL_ALIGNS, DEFAULT_PARAMS.verticalAlign)
        };
    },
    paint: {
        defaults: DEFAULT_PAINT,
        validate: validatePaint,
        resolve: resolvePaint
    },
    anchors: [
        'fill',
        'center',
        'top',
        'bottom',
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
        const renderer = context.renderer ?? null;
        const canvas = document.createElement('canvas');
        const context2d = canvas.getContext('2d');
        const texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.colorSpace = THREE.SRGBColorSpace;
        const foreground = createRampTexture(resolveColor(DEFAULT_PAINT.foreground), 64, 'text-foreground');
        const material = createShaderMaterial(FRAGMENT, {
            ...createFrameUniforms(),
            uText: { value: texture },
            uForeground: { value: foreground.texture }
        });
        const mesh = quadMesh(material);
        mesh.visible = false;
        let lastKey = '';
        const drawCanvas = (width, height, params, content, dpr) => {
            if (!context2d)
                return;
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
            const letterContext = context2d;
            let nativeLetterSpacing = false;
            if ('letterSpacing' in letterContext) {
                try {
                    letterContext.letterSpacing = '0px';
                    nativeLetterSpacing = true;
                }
                catch {
                    nativeLetterSpacing = false;
                }
            }
            const measure = (value) => context2d.measureText(value).width;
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
                    }
                    catch {
                        nativeLetterSpacing = false;
                    }
                }
            }
            if (nativeLetterSpacing) {
                context2d.textAlign = params.align;
                for (const line of layout.lines) {
                    context2d.fillText(line.text, line.x, line.y);
                }
            }
            else if (params.letterSpacing !== 0) {
                context2d.textAlign = 'left';
                for (const line of layout.lines) {
                    let cursor = line.left;
                    for (const character of Array.from(line.text)) {
                        context2d.fillText(character, cursor, line.y);
                        cursor += measure(character) + params.letterSpacing;
                    }
                }
            }
            else {
                context2d.textAlign = params.align;
                for (const line of layout.lines) {
                    context2d.fillText(line.text, line.x, line.y);
                }
            }
            texture.needsUpdate = true;
        };
        return {
            object: mesh,
            update(frame) {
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
                if (uOpacity)
                    uOpacity.value = uOpacity.value * opacity;
                material.uniforms.uForeground.value = foreground.texture;
                material.uniforms.uText.value = texture;
                const dpr = readPixelRatio(renderer);
                const key = canvasKey(frame.width, frame.height, JSON.stringify([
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
                ]));
                if (key === lastKey)
                    return;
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
