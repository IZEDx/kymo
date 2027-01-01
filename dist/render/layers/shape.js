import { resolveColor } from '../../core/paint.js';
import { defineLayer } from '../../core/layer.js';
import { RAMP_GLSL, createFrameUniforms, createRampTexture, createShaderMaterial, updateFrameUniforms } from '../gfx.js';
import { quadMesh } from './helpers.js';
import { asRecord, colorInputField, enumFrom, numberIn, paletteFrom } from './schema.js';
import { clampShapeCornerRadius } from './shape-helpers.js';
const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	uniform sampler2D uFill;
	uniform float uShape;
	uniform float uCornerRadius;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	void main() {
		vec2 size = max(uSize, vec2(1.0));
		vec2 halfSize = size * 0.5;
		vec2 p = (vUv - 0.5) * size;
		float mask;
		if (uShape > 0.5) {
			vec2 q = p / halfSize;
			float d = length(q) - 1.0;
			float aa = max(fwidth(d), 0.0001);
			mask = clamp(0.5 - d / aa, 0.0, 1.0);
		} else {
			float r = clamp(uCornerRadius, 0.0, min(halfSize.x, halfSize.y));
			vec2 q = abs(p) - (halfSize - vec2(r));
			float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
			float aa = max(fwidth(d), 0.0001);
			mask = clamp(0.5 - d / aa, 0.0, 1.0);
		}
		vec4 fill = rampAt(uFill, clamp(vUv.x, 0.0, 1.0));
		float alpha = mask * fill.a * uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(fill.rgb, clamp(alpha, 0.0, 1.0));
	}
`;
const SHAPES = ['rect', 'ellipse'];
const DEFAULT_PARAMS = { cornerRadius: 0 };
const DEFAULT_PAINT = { shape: 'rect', fill: '#7c8cf8' };
function validatePaint(input) {
    const raw = asRecord(input);
    const palette = paletteFrom(raw);
    return {
        shape: enumFrom(raw.shape, SHAPES, DEFAULT_PAINT.shape),
        fill: colorInputField(raw.fill, palette, ['fill', 'accent', 'foreground'], DEFAULT_PAINT.fill)
    };
}
function resolvePaint(paint) {
    return {
        shape: paint.shape,
        fill: resolveColor(paint.fill, DEFAULT_PAINT.fill)
    };
}
/**
 * Built-in `shape` layer definition (cost `'low'`, anchors `fill`/`center`/edges/corners). Reads no analyzer data and
 * allocates no spectral or waveform view; renders a DPR-safe anti-aliased filled rectangle with clamped rounded
 * corners or an inscribed ellipse in a shader quad using the resolved `fill` ramp sampled left-to-right. Intended as
 * a data-free base primitive driven by transforms, paint/param paths and reactions.
 */
export const shapeDefinition = defineLayer({
    type: 'shape',
    name: 'Shape',
    description: 'Anti-aliased filled rectangle or ellipse primitive with optional rounded corners.',
    defaults: DEFAULT_PARAMS,
    validate(input) {
        const raw = asRecord(input);
        return {
            cornerRadius: numberIn(raw.cornerRadius, DEFAULT_PARAMS.cornerRadius, 0, 512)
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
        'leftCenter',
        'rightCenter',
        'topLeft',
        'topRight',
        'bottomLeft',
        'bottomRight'
    ],
    cost: 'low',
    params: {
        cornerRadius: { label: 'Corner radius (px)', min: 0, max: 512, step: 1, default: 0 }
    },
    create(context) {
        void context;
        const fillTexture = createRampTexture(resolveColor(DEFAULT_PAINT.fill), 64, 'shape-fill');
        const material = createShaderMaterial(FRAGMENT, {
            ...createFrameUniforms(),
            uFill: { value: fillTexture.texture },
            uShape: { value: 0 },
            uCornerRadius: { value: 0 }
        });
        const mesh = quadMesh(material);
        return {
            object: mesh,
            update(frame) {
                const paint = frame.paint;
                fillTexture.update(paint.fill);
                updateFrameUniforms(material, {
                    time: frame.time,
                    opacity: frame.transform.opacity,
                    width: frame.width,
                    height: frame.height
                });
                material.uniforms.uFill.value = fillTexture.texture;
                material.uniforms.uShape.value = paint.shape === 'ellipse' ? 1 : 0;
                material.uniforms.uCornerRadius.value = clampShapeCornerRadius(frame.params.cornerRadius, frame.width, frame.height);
            },
            dispose() {
                fillTexture.dispose();
                material.dispose();
                mesh.geometry.dispose();
            }
        };
    }
});
