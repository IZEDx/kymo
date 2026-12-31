import {
	color,
	resolveColor,
	type ColorInput,
	type Palette,
	type ResolvedColor
} from '../../core/paint.js';
import { defineLayer } from '../../core/layer.js';
import { triggerWindow, type TriggerMode } from '../../core/trigger.js';
import type { WaveformChannel } from '../../core/waveform.js';
import {
	DATA_GLSL,
	RAMP_GLSL,
	createFrameUniforms,
	createRampTexture,
	createShaderMaterial,
	createWaveTexture,
	updateFrameUniforms
} from '../gfx.js';
import { quadMesh } from './helpers.js';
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
	uniform sampler2D uColor;
	uniform sampler2D uZero;
	uniform sampler2D uWave;
	uniform float uWaveWidth;
	uniform float uGain;
	uniform float uThickness;
	uniform float uStyle;
	uniform float uShowZero;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	float segmentCoverage(float ya, float yb, float y, float halfWidth, float aa) {
		float lo = min(ya, yb) - halfWidth;
		float hi = max(ya, yb) + halfWidth;
		return smoothstep(lo - aa, lo + aa, y) * (1.0 - smoothstep(hi - aa, hi + aa, y));
	}

	float waveCurve(float x) {
		float last = max(uWaveWidth - 1.0, 0.0);
		float pos = clamp(x, 0.0, 1.0) * last;
		float i0 = floor(pos);
		float s = pos - i0;
		float i1 = min(i0 + 1.0, last);
		float yPrev = wavePoint(uWave, uWaveWidth, max(i0 - 1.0, 0.0)).r;
		float y0 = wavePoint(uWave, uWaveWidth, i0).r;
		float y1 = wavePoint(uWave, uWaveWidth, i1).r;
		float yNext = wavePoint(uWave, uWaveWidth, min(i1 + 1.0, last)).r;
		return monotoneCubic(yPrev, y0, y1, yNext, s);
	}

	void main() {
		int style = int(uStyle + 0.5);
		float px = 0.5 / max(uSize.x, 1.0);
		float sampleValue = waveCurve(vUv.x);
		float y = 0.5 + clamp(sampleValue * uGain, -1.5, 1.5) * 0.45;
		float yA = 0.5 + clamp(waveCurve(clamp(vUv.x - px, 0.0, 1.0)) * uGain, -1.5, 1.5) * 0.45;
		float yB = 0.5 + clamp(waveCurve(clamp(vUv.x + px, 0.0, 1.0)) * uGain, -1.5, 1.5) * 0.45;
		float halfWidth = max(uThickness * 0.5, 0.75) / max(uSize.y, 1.0);
		float aa = 0.75 / max(uSize.y, 1.0);
		float lineMask = segmentCoverage(yA, yB, vUv.y, halfWidth, aa);
		float zeroHalf = 0.75 / max(uSize.y, 1.0);
		float zeroMask = 1.0 - smoothstep(zeroHalf, zeroHalf * 2.0, abs(vUv.y - 0.5));
		float fillLow = min(0.5, y);
		float fillHigh = max(0.5, y);
		float fillMask = smoothstep(fillLow - aa, fillLow + aa, vUv.y)
			* (1.0 - smoothstep(fillHigh - aa, fillHigh + aa, vUv.y));
		vec4 trace = rampAt(uColor, vUv.y);
		vec4 zero = rampAt(uZero, 0.0);
		float alpha;
		if (style == 2) alpha = lineMask * 0.95 + fillMask * 0.25;
		else if (style == 1) alpha = lineMask;
		else alpha = max(fillMask, lineMask);
		float traceAlpha = clamp(alpha, 0.0, 1.0) * trace.a;
		float zeroAlpha = uShowZero > 0.5 ? zeroMask * zero.a * 0.5 : 0.0;
		vec3 col = mix(trace.rgb, zero.rgb, clamp(zeroAlpha / max(traceAlpha + zeroAlpha, 0.001), 0.0, 1.0));
		float a = max(traceAlpha, zeroAlpha) * uOpacity;
		if (a <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
	}
`;

/**
 * Rendering style for the oscilloscope trace. All three styles trace a monotone cubic (Fritsch-Carlson) smooth
 * curve through the resampled waveform, preserving sample knots, peaks and valleys without overshoot: `fill` draws a
 * genuine solid fill between the zero line and the curve plus the trace line; `ghost` draws a 95% line with a faint
 * 25% fill; `line` renders only the anti-aliased trace line with no fill. Legacy `'smooth'` paint values validate as
 * `'line'`.
 */
export type OscilloscopeStyle = 'fill' | 'line' | 'ghost';

/**
 * Trigger slope mode for the oscilloscope: `'rising'` locks to upward crossings, `'falling'` to downward crossings,
 * and `'off'` bypasses trigger search and uses the free-running resampled snapshot.
 */
export type OscilloscopeTriggerDirection = TriggerMode;

/**
 * Input paint for the `oscilloscope` layer. Color fields accept `ColorInput` and resolve to ramps; an optional
 * `palette` supplies role fallbacks (`color` ← `foreground`, `zeroLine.color` ← `zero`/`foreground`), with explicit
 * fields overriding palette roles.
 */
export type OscilloscopePaint = {
	/** Trace rendering style; defaults to `'fill'`. See {@link OscilloscopeStyle} for exact alpha behavior. */
	style: OscilloscopeStyle;
	/**
	 * Trace stroke thickness in CSS pixels, validated to `0.5..64` (default `2`). Half-width is clamped to at least
	 * 0.75 px in screen-space vertical coordinates and drives segment coverage anti-aliasing.
	 */
	thickness: number;
	/**
	 * Trace color or gradient, default `#7c8cf8`. Sampled by vertical position (`vUv.y`, bottom to top across the
	 * layer), so gradients shade the waveform vertically. Palette fallback: `foreground`.
	 */
	color: ColorInput;
	/** Optional semantic palette roles: `foreground`, `zero`, and `zeroLine.color` fallback chain. */
	palette?: Palette;
	/** Horizontal zero-signal reference line drawn at the vertical centre of the layer. */
	zeroLine: {
		/** Whether the zero line is drawn; defaults to `true`. */
		show: boolean;
		/**
		 * Zero line color or gradient sampled at position 0 (flat roles use the first stop), default `#ffffff` at 30%
		 * opacity. Drawn as a thin centre line (about 0.75 CSS px half-height) at 50% of its resolved alpha. Palette
		 * fallback: `zero`, then `foreground`.
		 */
		color: ColorInput;
	};
};

/**
 * Resolved paint for the `oscilloscope` layer: `color` and `zeroLine.color` are normalized {@link ResolvedColor}
 * ramps with numeric hue/opacity leaves; `palette` is consumed. Non-color fields keep their validated values.
 */
export type ResolvedOscilloscopePaint = {
	/** Validated trace style. */
	style: OscilloscopeStyle;
	/** Validated trace thickness in CSS pixels (`0.5..64`). */
	thickness: number;
	/** Resolved trace ramp sampled by vertical position. */
	color: ResolvedColor;
	/** Resolved zero-line configuration. */
	zeroLine: {
		/** Whether the zero line is drawn. */
		show: boolean;
		/** Resolved flat zero-line ramp sampled at `t = 0`. */
		color: ResolvedColor;
	};
};

/**
 * Zero-crossing trigger settings for the oscilloscope's raw-sample trigger search (`triggerWindow`). Trigger
 * geometry is evaluated on raw native-rate samples in normalized signal units before display `gain` is applied;
 * `direction: 'off'` skips all of these fields and renders the free-running snapshot instead.
 */
export type OscilloscopeTriggerParams = {
	/** Trigger slope; `off` renders the free-running raw snapshot window. Defaults to `'rising'`. */
	direction: OscilloscopeTriggerDirection;
	/**
	 * Horizontal trigger position in the view, `0` = left edge to `1` = right edge (validated `0..1`, default `0`).
	 * Places the detected crossing at this fraction of the displayed window.
	 */
	position: number;
	/**
	 * Trigger level in normalized raw signal units, validated to `-1..1` (default `0`, i.e. zero crossings). The
	 * searched sample must cross this value; display `gain` does not change the trigger threshold.
	 */
	level: number;
	/**
	 * Hysteresis band in raw signal units around `level`, validated to `0..0.5` (default `0.02`). A rising trigger
	 * arms only after the signal has dropped to `level - hysteresis` (falling after reaching `level + hysteresis`),
	 * rejecting chatter near the threshold; the trigger re-arms after each accepted crossing.
	 */
	hysteresis: number;
	/**
	 * Minimum peak deviation from `level` required in the searched buffer before a trigger is accepted, validated to
	 * `0..1` (default `0.01`). Rejects silence and low-level noise; when it fails, the finite centred raw fallback is
	 * used.
	 */
	noiseGate: number;
};

/**
 * Validated parameters for the `oscilloscope` layer, which draws the live time-domain waveform around a zero line.
 * With triggering enabled it reads native-rate history from the analyzer's waveform ring, searches for a crossing
 * in the last `windowSeconds + 0.5` seconds, and resamples the selected window; with `trigger.direction: 'off'` it
 * uses the analyzer's resampled current snapshot.
 */
export type OscilloscopeParams = {
	/**
	 * Display gain, validated to `0..3` (default `1`). Multiplies raw samples in the shader, clamps them to `±1.5` and
	 * maps them around the centre with a `0.45` vertical scale (a `±1` sample spans `±45%` of the layer height; the
	 * `±1.5` clamp reaches `±67.5%`, where values can run past the layer edges and clip); reacts via `param:gain`.
	 */
	gain: number;
	/**
	 * Raw time-domain display window in seconds, validated to `0.01..1` (default `0.1`). Used only in trigger modes
	 * to size the captured window (`max(2, round(windowSeconds * sampleRate))` source samples) and the raw history
	 * request (`windowSeconds + 0.5` s search room); ignored in `'off'` mode.
	 */
	windowSeconds: number;
	/** Zero-crossing trigger configuration; see {@link OscilloscopeTriggerParams}. */
	trigger: OscilloscopeTriggerParams;
};

/**
 * View options for the `oscilloscope` layer. The oscilloscope allocates no spectral view; these values choose which
 * time-domain channel to read and how many sample points are resampled into the wave texture.
 */
export type OscilloscopeView = {
	/**
	 * Time-domain channel read for the trace; one of `'mix'`, `'left'`, `'right'`, `'mid'` or `'side'`, default
	 * `'mix'` (invalid values fall back to `'mix'`).
	 */
	channel: WaveformChannel;
	/**
	 * Number of resampled output points/vertices across the layer width, rounded and validated to `32..4096`;
	 * defaults to `1024`. Higher values preserve more waveform detail at the cost of texture size.
	 */
	points: number;
};

const WAVE_CHANNELS: readonly WaveformChannel[] = ['mix', 'left', 'right', 'mid', 'side'];
const STYLES: readonly OscilloscopeStyle[] = ['fill', 'line', 'ghost'];
const TRIGGER_DIRECTIONS: readonly OscilloscopeTriggerDirection[] = ['rising', 'falling', 'off'];
const STYLE_INDEX: Record<OscilloscopeStyle, number> = { fill: 0, line: 1, ghost: 2 };
const DEFAULT_ZERO = color('#ffffff', { opacity: 0.3 });
const TRIGGER_SEARCH_SECONDS = 0.5;

const DEFAULT_PAINT: OscilloscopePaint = {
	style: 'fill',
	thickness: 2,
	color: '#7c8cf8',
	zeroLine: { show: true, color: DEFAULT_ZERO }
};

const DEFAULT_VIEW: OscilloscopeView = { channel: 'mix', points: 1024 };

const DEFAULT_TRIGGER: OscilloscopeTriggerParams = {
	direction: 'rising',
	position: 0,
	level: 0,
	hysteresis: 0.02,
	noiseGate: 0.01
};

const DEFAULT_PARAMS: OscilloscopeParams = {
	gain: 1,
	windowSeconds: 0.1,
	trigger: DEFAULT_TRIGGER
};

function validateTrigger(input: unknown): OscilloscopeTriggerParams {
	const raw = asRecord(input);
	return {
		direction: enumFrom(raw.direction, TRIGGER_DIRECTIONS, DEFAULT_TRIGGER.direction),
		position: numberIn(raw.position, DEFAULT_TRIGGER.position, 0, 1),
		level: numberIn(raw.level, DEFAULT_TRIGGER.level, -1, 1),
		hysteresis: numberIn(raw.hysteresis, DEFAULT_TRIGGER.hysteresis, 0, 0.5),
		noiseGate: numberIn(raw.noiseGate, DEFAULT_TRIGGER.noiseGate, 0, 1)
	};
}

function validatePaint(input: unknown): Partial<OscilloscopePaint> {
	const raw = asRecord(input);
	const palette = paletteFrom(raw);
	const rawZero = asRecord(raw.zeroLine);
	return {
		style: enumFrom(raw.style === 'smooth' ? 'line' : raw.style, STYLES, DEFAULT_PAINT.style),
		thickness: numberIn(raw.thickness, DEFAULT_PAINT.thickness, 0.5, 64),
		color: colorInputField(raw.color, palette, ['foreground'], DEFAULT_PAINT.color),
		zeroLine: {
			show: booleanFrom(rawZero.show, DEFAULT_PAINT.zeroLine.show),
			color: colorInputField(
				rawZero.color,
				palette,
				['zero', 'foreground'],
				DEFAULT_PAINT.zeroLine.color
			)
		}
	};
}

function resolvePaint(paint: OscilloscopePaint): ResolvedOscilloscopePaint {
	return {
		style: paint.style,
		thickness: paint.thickness,
		color: resolveColor(paint.color, DEFAULT_PAINT.color),
		zeroLine: {
			show: paint.zeroLine.show,
			color: resolveColor(paint.zeroLine.color, DEFAULT_PAINT.zeroLine.color)
		}
	};
}

/**
 * Built-in `oscilloscope` layer definition (cost `'low'`, anchors `fill`/`bottom`/`center`). Allocates no spectral
 * view; renders a time-domain waveform either trigger-locked from raw history or free-running from the analyzer
 * snapshot, with a zero-line overlay. Owns `OscilloscopeParams`, `OscilloscopeView` and `OscilloscopePaint`.
 * `params` metadata lists the flat `gain` and `windowSeconds` controls; the nested `trigger` object is schema-owned
 * but cannot be represented by flat `LayerParamMeta`, so it is omitted from that metadata.
 */
export const oscilloscopeDefinition = defineLayer<
	OscilloscopeParams,
	OscilloscopePaint,
	OscilloscopeView,
	ResolvedOscilloscopePaint
>({
	type: 'oscilloscope',
	name: 'Oscilloscope',
	description: 'The live time-domain waveform around a zero line.',
	defaults: DEFAULT_PARAMS,
	validate(input) {
		const raw = asRecord(input);
		return {
			gain: numberIn(raw.gain, DEFAULT_PARAMS.gain, 0, 3),
			windowSeconds: numberIn(raw.windowSeconds, DEFAULT_PARAMS.windowSeconds, 0.01, 1),
			trigger: validateTrigger(raw.trigger)
		};
	},
	view: {
		defaults: DEFAULT_VIEW,
		validate(input) {
			const raw = asRecord(input);
			return {
				channel: enumFrom(raw.channel, WAVE_CHANNELS, DEFAULT_VIEW.channel),
				points: Math.round(numberIn(raw.points, DEFAULT_VIEW.points, 32, 4096))
			};
		}
	},
	paint: {
		defaults: DEFAULT_PAINT,
		validate: validatePaint,
		resolve: resolvePaint
	},
	anchors: ['fill', 'bottom', 'center'],
	cost: 'low',
	params: {
		gain: { label: 'Gain', min: 0, max: 3, step: 0.01, default: 1 },
		windowSeconds: { label: 'Window (seconds)', min: 0.01, max: 1, step: 0.01, default: 0.1 }
		// Nested `trigger` params (direction/position/level/hysteresis/noiseGate) are schema-owned in
		// `OscilloscopeParams.trigger` but not representable by flat `LayerParamMeta`, so they are omitted here.
	},
	create(context) {
		void context;
		let scratch = new Float32Array(DEFAULT_VIEW.points * 4);
		const colorTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.color),
			64,
			'oscilloscope-color'
		);
		const zeroTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.zeroLine.color),
			64,
			'oscilloscope-zero'
		);
		const wave = createWaveTexture(DEFAULT_VIEW.points);
		const material = createShaderMaterial(FRAGMENT, {
			...createFrameUniforms(),
			uColor: { value: colorTexture.texture },
			uZero: { value: zeroTexture.texture },
			uWave: { value: wave.texture },
			uWaveWidth: { value: DEFAULT_VIEW.points },
			uGain: { value: 1 },
			uThickness: { value: 2 },
			uStyle: { value: 0 },
			uShowZero: { value: 1 }
		});
		const mesh = quadMesh(material);

		return {
			object: mesh,
			update(frame) {
				const view = frame.view;
				const paint = frame.paint;
				colorTexture.update(paint.color);
				zeroTexture.update(paint.zeroLine.color);
				updateFrameUniforms(material, {
					time: frame.time,
					opacity: frame.transform.opacity,
					width: frame.width,
					height: frame.height
				});
				const params = frame.params;
				const trigger = params.trigger ?? DEFAULT_TRIGGER;
				const points = view.points;
				if (scratch.length !== points * 4) scratch = new Float32Array(points * 4);
				let samples: Float32Array;
				if (trigger.direction === 'off') {
					samples = frame.waveformSnapshot({
						channel: view.channel,
						points
					}).samples;
				} else {
					const windowSeconds = Math.min(
						1,
						Math.max(
							0.01,
							Number.isFinite(params.windowSeconds) ? params.windowSeconds : 0.1
						)
					);
					const raw = frame.waveformRaw({
						channel: view.channel,
						seconds: windowSeconds + TRIGGER_SEARCH_SECONDS
					});
					const windowLength = Math.max(
						2,
						Math.round(windowSeconds * Math.max(1, raw.sampleRate))
					);
					samples = triggerWindow(raw.samples, {
						direction: trigger.direction,
						level: trigger.level,
						hysteresis: trigger.hysteresis,
						noiseGate: trigger.noiseGate,
						windowLength,
						points,
						position: trigger.position,
						select: 'last'
					}).samples;
				}
				for (let i = 0; i < points; i += 1) {
					const value = samples[i] ?? 0;
					scratch[i * 4] = Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : 0;
					scratch[i * 4 + 1] = 0;
					scratch[i * 4 + 2] = 0;
					scratch[i * 4 + 3] = 1;
				}
				wave.write(scratch);
				material.uniforms.uColor.value = colorTexture.texture;
				material.uniforms.uZero.value = zeroTexture.texture;
				material.uniforms.uWave.value = wave.texture;
				material.uniforms.uWaveWidth.value = points;
				material.uniforms.uGain.value = Math.max(0, frame.params.gain);
				material.uniforms.uThickness.value = Math.max(0.5, paint.thickness);
				material.uniforms.uStyle.value = STYLE_INDEX[paint.style] ?? 0;
				material.uniforms.uShowZero.value = paint.zeroLine.show ? 1 : 0;
			},
			dispose() {
				wave.dispose();
				colorTexture.dispose();
				zeroTexture.dispose();
				material.dispose();
				mesh.geometry.dispose();
			}
		};
	}
});
