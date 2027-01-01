import { color, resolveColor } from '../../core/paint.js';
import { defineLayer } from '../../core/layer.js';
import { RAMP_GLSL, createFrameUniforms, createRampTexture, createShaderMaterial, updateFrameUniforms } from '../gfx.js';
import { quadMesh } from './helpers.js';
import { asRecord, booleanFrom, colorInputField, enumFrom, numberIn, paletteFrom } from './schema.js';
import { levelFromSignal, smoothLevelValue } from './level-helpers.js';
const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	uniform sampler2D uTrack;
	uniform sampler2D uFill;
	uniform float uShowTrack;
	uniform float uOrientation;
	uniform float uLevel;
	uniform float uOpacity;
	varying vec2 vUv;

	void over(inout vec3 col, inout float alpha, vec3 c, float a) {
		if (a <= 0.0001) return;
		float outAlpha = a + alpha * (1.0 - a);
		if (outAlpha <= 0.0001) return;
		col = (c * a + col * alpha * (1.0 - a)) / outAlpha;
		alpha = outAlpha;
	}

	void main() {
		float coord = uOrientation > 0.5 ? vUv.y : vUv.x;
		float aa = max(fwidth(coord) * 0.75, 0.0001);
		float level = clamp(uLevel, 0.0, 1.0);
		float fillMask = 0.0;
		if (level >= 1.0) {
			fillMask = 1.0;
		} else if (level > 0.0001) {
			fillMask = 1.0 - smoothstep(level - aa, level + aa, coord);
		}

		vec3 col = vec3(0.0);
		float alpha = 0.0;
		if (uShowTrack > 0.5) {
			vec4 track = rampAt(uTrack, 0.0);
			over(col, alpha, track.rgb, track.a);
		}
		vec4 fill = rampAt(uFill, coord);
		over(col, alpha, fill.rgb, fillMask * fill.a);

		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`;
const ORIENTATIONS = ['horizontal', 'vertical'];
const DEFAULT_PARAMS = {
    gain: 1,
    minHz: 20,
    maxHz: 20000,
    smoothing: 0.08
};
const DEFAULT_PAINT = {
    orientation: 'horizontal',
    fill: '#7c8cf8',
    track: { show: true, color: color('#e6ebff', { opacity: 0.16 }) }
};
function validatePaint(input) {
    const raw = asRecord(input);
    const palette = paletteFrom(raw);
    const rawTrack = asRecord(raw.track);
    return {
        orientation: enumFrom(raw.orientation, ORIENTATIONS, DEFAULT_PAINT.orientation),
        fill: colorInputField(raw.fill, palette, ['fill', 'level', 'accent', 'foreground'], DEFAULT_PAINT.fill),
        track: {
            show: booleanFrom(rawTrack.show, DEFAULT_PAINT.track.show),
            color: colorInputField(rawTrack.color, palette, ['track', 'background', 'foreground'], DEFAULT_PAINT.track.color)
        }
    };
}
function resolvePaint(paint) {
    return {
        orientation: paint.orientation,
        fill: resolveColor(paint.fill, DEFAULT_PAINT.fill),
        track: {
            show: paint.track.show,
            color: resolveColor(paint.track.color, DEFAULT_PAINT.track.color)
        }
    };
}
function energyRef(params) {
    if (params.minHz === DEFAULT_PARAMS.minHz && params.maxHz === DEFAULT_PARAMS.maxHz) {
        return 'energy';
    }
    return { name: 'energy', params: { minHz: params.minHz, maxHz: params.maxHz } };
}
/**
 * Built-in `level` layer definition (cost `'low'`, anchors `fill`/`bottom`/`top`/`left`/`right`/`center`). Allocates
 * no spectral or waveform view; reads the analyzer `energy` signal each frame (optionally bounded to `minHz..maxHz`),
 * applies `gain` and exponential `smoothing`, and renders a full-box anti-aliased meter in the shader with optional
 * flat track and fill gradient sampled along the fill axis. Silent/non-finite input clamps to zero and draws only
 * the optional track. Owns `LevelParams` and `LevelPaint` with no view options.
 */
export const levelDefinition = defineLayer({
    type: 'level',
    name: 'Level',
    description: 'Audio level meter driven by the analyzer energy signal with optional band bounds.',
    defaults: DEFAULT_PARAMS,
    validate(input) {
        const raw = asRecord(input);
        return {
            gain: numberIn(raw.gain, DEFAULT_PARAMS.gain, 0, 4),
            minHz: numberIn(raw.minHz, DEFAULT_PARAMS.minHz, 0, 20000),
            maxHz: numberIn(raw.maxHz, DEFAULT_PARAMS.maxHz, 0, 20000),
            smoothing: numberIn(raw.smoothing, DEFAULT_PARAMS.smoothing, 0, 2)
        };
    },
    paint: {
        defaults: DEFAULT_PAINT,
        validate: validatePaint,
        resolve: resolvePaint
    },
    anchors: ['center', 'bottomCenter', 'topCenter', 'leftCenter', 'rightCenter'],
    cost: 'low',
    params: {
        gain: { label: 'Gain', min: 0, max: 4, step: 0.01, default: 1 },
        minHz: { label: 'Min frequency (Hz)', min: 0, max: 20000, step: 1, default: 20 },
        maxHz: { label: 'Max frequency (Hz)', min: 0, max: 20000, step: 1, default: 20000 },
        smoothing: { label: 'Smoothing (seconds)', min: 0, max: 2, step: 0.01, default: 0.08 }
    },
    create(context) {
        void context;
        const trackTexture = createRampTexture(resolveColor(DEFAULT_PAINT.track.color), 64, 'level-track');
        const fillTexture = createRampTexture(resolveColor(DEFAULT_PAINT.fill), 64, 'level-fill');
        const material = createShaderMaterial(FRAGMENT, {
            ...createFrameUniforms(),
            uTrack: { value: trackTexture.texture },
            uFill: { value: fillTexture.texture },
            uShowTrack: { value: 1 },
            uOrientation: { value: 0 },
            uLevel: { value: 0 }
        });
        const mesh = quadMesh(material);
        let smoothed = 0;
        let initialized = false;
        return {
            object: mesh,
            update(frame) {
                const params = frame.params;
                const paint = frame.paint;
                trackTexture.update(paint.track.color);
                fillTexture.update(paint.fill);
                updateFrameUniforms(material, {
                    time: frame.time,
                    opacity: frame.transform.opacity,
                    width: frame.width,
                    height: frame.height
                });
                const target = levelFromSignal(frame.signal(energyRef(params)), params.gain);
                let level;
                if (!initialized) {
                    level = target;
                    initialized = true;
                }
                else {
                    level = smoothLevelValue(smoothed, target, frame.dt, params.smoothing);
                }
                smoothed = level;
                material.uniforms.uTrack.value = trackTexture.texture;
                material.uniforms.uFill.value = fillTexture.texture;
                material.uniforms.uShowTrack.value = paint.track.show ? 1 : 0;
                material.uniforms.uOrientation.value = paint.orientation === 'vertical' ? 1 : 0;
                material.uniforms.uLevel.value = level;
            },
            dispose() {
                trackTexture.dispose();
                fillTexture.dispose();
                material.dispose();
                mesh.geometry.dispose();
            }
        };
    }
});
