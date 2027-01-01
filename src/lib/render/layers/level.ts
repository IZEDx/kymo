import {
	color,
	resolveColor,
	type ColorInput,
	type Palette,
	type ResolvedColor
} from '../../core/paint.js';
import { defineLayer, type LayerFrame } from '../../core/layer.js';
import type { SignalRef } from '../../core/reactions.js';
import {
	RAMP_GLSL,
	createFrameUniforms,
	createRampTexture,
	createShaderMaterial,
	updateFrameUniforms
} from '../gfx.js';
import { quadMesh } from './helpers.js';
import {
	asRecord,
	booleanFrom,
	colorInputField,
	enumFrom,
	numberIn,
	paletteFrom
} from './schema.js';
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

/**
 * Orientation of the `level` meter fill: `'horizontal'` fills left-to-right along the layer box width, while
 * `'vertical'` fills bottom-to-top along the layer box height.
 */
export type LevelOrientation = 'horizontal' | 'vertical';

/**
 * Input paint for the `level` layer. Color fields accept `ColorInput` and resolve to ramps; an optional `palette`
 * supplies role fallbacks (`fill` ← `fill`/`level`/`accent`/`foreground`, `track.color` ←
 * `track`/`background`/`foreground`), with explicit fields overriding palette roles.
 */
export type LevelPaint = {
	/** Fill axis; defaults to `'horizontal'` (left-to-right) and supports `'vertical'` (bottom-to-top). */
	orientation: LevelOrientation;
	/**
	 * Meter fill color or gradient, default `#7c8cf8`. Gradients are sampled along the fill axis by position across
	 * the layer box, so the full ramp spans the track rather than the current level. Palette fallback: `fill`, then
	 * `level`, then `accent`, then `foreground`.
	 */
	fill: ColorInput;
	/** Optional unfilled track behind the fill. */
	track: {
		/** Whether the full-box track is drawn; defaults to `true` so silent input still shows the meter lane. */
		show: boolean;
		/**
		 * Track color or gradient sampled at position 0, default `#e6ebff` at 16% opacity. Palette fallback: `track`,
		 * then `background`, then `foreground`.
		 */
		color: ColorInput;
	};
	/** Optional semantic palette roles consumed by validation for fill and track colors. */
	palette?: Palette;
};

/**
 * Resolved paint for the `level` layer: `fill` and `track.color` are normalized {@link ResolvedColor} ramps with
 * numeric hue/opacity leaves; orientation and the track show flag keep validated values.
 */
export type ResolvedLevelPaint = {
	/** Validated fill axis. */
	orientation: LevelOrientation;
	/** Resolved fill ramp sampled along the fill axis. */
	fill: ResolvedColor;
	/** Resolved track styling. */
	track: {
		/** Whether the full-box track is drawn. */
		show: boolean;
		/** Resolved flat track ramp sampled at `t = 0`. */
		color: ResolvedColor;
	};
};

/**
 * Validated parameters for the `level` layer, which draws a single audio-level meter from the analyzer `energy`
 * signal. Optional `minHz`/`maxHz` band bounds select the signal's frequency range; `gain` scales the reading and
 * `smoothing` applies a visual time-constant follower to the displayed level.
 */
export type LevelParams = {
	/**
	 * Multiplier applied to the `energy` signal before display, validated to `0..4` (default `1`); large values
	 * saturate at full. Reacts via `param:gain`.
	 */
	gain: number;
	/**
	 * Lower frequency bound in Hz for the band-limited `energy` signal, validated to `0..20000` (default `20`).
	 * Combined with `maxHz` in the analyzer's default signal view; reversed bounds act as a range between them.
	 */
	minHz: number;
	/**
	 * Upper frequency bound in Hz for the band-limited `energy` signal, validated to `0..20000` (default `20000`).
	 */
	maxHz: number;
	/**
	 * Exponential visual smoothing time constant in seconds for the displayed level, validated to `0..2` (default
	 * `0.08`). `0` disables smoothing after the first frame; non-finite frame deltas keep the previous level.
	 */
	smoothing: number;
};

const ORIENTATIONS: readonly LevelOrientation[] = ['horizontal', 'vertical'];

const DEFAULT_PARAMS: LevelParams = {
	gain: 1,
	minHz: 20,
	maxHz: 20000,
	smoothing: 0.08
};

const DEFAULT_PAINT: LevelPaint = {
	orientation: 'horizontal',
	fill: '#7c8cf8',
	track: { show: true, color: color('#e6ebff', { opacity: 0.16 }) }
};

function validatePaint(input: unknown): Partial<LevelPaint> {
	const raw = asRecord(input);
	const palette = paletteFrom(raw);
	const rawTrack = asRecord(raw.track);
	return {
		orientation: enumFrom(raw.orientation, ORIENTATIONS, DEFAULT_PAINT.orientation),
		fill: colorInputField(
			raw.fill,
			palette,
			['fill', 'level', 'accent', 'foreground'],
			DEFAULT_PAINT.fill
		),
		track: {
			show: booleanFrom(rawTrack.show, DEFAULT_PAINT.track.show),
			color: colorInputField(
				rawTrack.color,
				palette,
				['track', 'background', 'foreground'],
				DEFAULT_PAINT.track.color
			)
		}
	};
}

function resolvePaint(paint: LevelPaint): ResolvedLevelPaint {
	return {
		orientation: paint.orientation,
		fill: resolveColor(paint.fill, DEFAULT_PAINT.fill),
		track: {
			show: paint.track.show,
			color: resolveColor(paint.track.color, DEFAULT_PAINT.track.color)
		}
	};
}

function energyRef(params: LevelParams): SignalRef {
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
export const levelDefinition = defineLayer<
	LevelParams,
	LevelPaint,
	Record<string, never>,
	ResolvedLevelPaint
>({
	type: 'level',
	name: 'Level',
	description:
		'Audio level meter driven by the analyzer energy signal with optional band bounds.',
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
		const trackTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.track.color),
			64,
			'level-track'
		);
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
			update(frame: LayerFrame<LevelParams, ResolvedLevelPaint, Record<string, never>>) {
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
				let level: number;
				if (!initialized) {
					level = target;
					initialized = true;
				} else {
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
