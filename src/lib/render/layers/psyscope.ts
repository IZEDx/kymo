import {
	SUBDIVISION_MODES,
	planBeatLockUpdate,
	subdivisionsPerBeat,
	type BeatLockCursor,
	type SubdivisionMode
} from '../../core/beat-lock.js';
import type { WaveformWindow } from '../../core/waveform.js';
import {
	color,
	resolveColor,
	type ColorInput,
	type Palette,
	type ResolvedColor
} from '../../core/paint.js';
import { defineLayer } from '../../core/layer.js';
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
import {
	asRecord,
	booleanFrom,
	colorInputField,
	enumFrom,
	numberIn,
	paletteFrom
} from './schema.js';

const SCOPE_POINTS = 2048;

const FRAGMENT = /* glsl */ `
	${RAMP_GLSL}
	${DATA_GLSL}
	uniform sampler2D uLeft;
	uniform sampler2D uRight;
	uniform sampler2D uMix;
	uniform sampler2D uGrid;
	uniform sampler2D uSubdiv;
	uniform sampler2D uCenter;
	uniform sampler2D uWave;
	uniform float uWaveWidth;
	uniform float uGain;
	uniform float uThickness;
	uniform float uStyle;
	uniform float uShowLeft;
	uniform float uShowRight;
	uniform float uShowMix;
	uniform float uShowGrid;
	uniform float uShowCenter;
	uniform float uGridWidth;
	uniform float uSubdivWidth;
	uniform float uBeatAligned;
	uniform float uBeats;
	uniform float uSubdivPerBeat;
	uniform float uOpacity;
	uniform vec2 uSize;
	varying vec2 vUv;

	float segmentCoverage(float ya, float yb, float y, float halfWidth, float aa) {
		float lo = min(ya, yb) - halfWidth;
		float hi = max(ya, yb) + halfWidth;
		return smoothstep(lo - aa, lo + aa, y) * (1.0 - smoothstep(hi - aa, hi + aa, y));
	}

	float traceMask(float value, float ya, float yb, float halfWidth, float aa, int style) {
		float y = 0.5 + clamp(value * uGain, -1.4, 1.4) * 0.44;
		float line = segmentCoverage(ya, yb, vUv.y, halfWidth, aa);
		float fill = step(min(0.5, y), vUv.y) * step(vUv.y, max(0.5, y));
		// Styles 0 (fill) and 1 (smooth) are aliases with identical line-plus-fill output.
		if (style == 0 || style == 1) return clamp(max(line, fill * 0.2), 0.0, 1.0);
		if (style == 3) return clamp(line + fill * 0.22, 0.0, 1.0);
		return clamp(line, 0.0, 1.0);
	}

	void main() {
		int style = int(uStyle + 0.5);
		vec4 w = waveAt(uWave, uWaveWidth, vUv.x);
		float px = 0.5 / max(uSize.x, 1.0);
		vec4 wa = waveAt(uWave, uWaveWidth, clamp(vUv.x - px, 0.0, 1.0));
		vec4 wb = waveAt(uWave, uWaveWidth, clamp(vUv.x + px, 0.0, 1.0));
		float halfWidth = max(uThickness * 0.5, 0.75) / max(uSize.y, 1.0);
		float aa = 0.75 / max(uSize.y, 1.0);
		vec3 accum = vec3(0.0);
		float colorWeight = 0.0;
		float alpha = 0.0;

		if (uShowLeft > 0.5) {
			float ya = 0.5 + clamp(wa.r * uGain, -1.4, 1.4) * 0.44;
			float yb = 0.5 + clamp(wb.r * uGain, -1.4, 1.4) * 0.44;
			float m = traceMask(w.r, ya, yb, halfWidth, aa, style);
			vec4 c = rampAt(uLeft, vUv.y);
			float weighted = m * c.a;
			accum += c.rgb * weighted;
			colorWeight += weighted;
			alpha = max(alpha, weighted);
		}
		if (uShowRight > 0.5) {
			float ya = 0.5 + clamp(wa.g * uGain, -1.4, 1.4) * 0.44;
			float yb = 0.5 + clamp(wb.g * uGain, -1.4, 1.4) * 0.44;
			float m = traceMask(w.g, ya, yb, halfWidth, aa, style);
			vec4 c = rampAt(uRight, vUv.y);
			float weighted = m * c.a;
			accum += c.rgb * weighted;
			colorWeight += weighted;
			alpha = max(alpha, weighted);
		}
		if (uShowMix > 0.5) {
			float ya = 0.5 + clamp(wa.b * uGain, -1.4, 1.4) * 0.44;
			float yb = 0.5 + clamp(wb.b * uGain, -1.4, 1.4) * 0.44;
			float m = traceMask(w.b, ya, yb, halfWidth, aa, style);
			vec4 c = rampAt(uMix, vUv.y);
			float weighted = m * c.a;
			accum += c.rgb * weighted;
			colorWeight += weighted;
			alpha = max(alpha, weighted);
		}

		vec4 fallback = rampAt(uMix, vUv.y);
		vec3 col = colorWeight > 0.001 ? accum / colorWeight : fallback.rgb;

		if (uShowCenter > 0.5) {
			float center = 1.0 - smoothstep(0.75 / max(uSize.y, 1.0), 1.5 / max(uSize.y, 1.0), abs(vUv.y - 0.5));
			vec4 centerColor = rampAt(uCenter, 0.0);
			float centerAlpha = center * centerColor.a * 0.5;
			col = mix(col, centerColor.rgb, clamp(centerAlpha / max(max(alpha, centerAlpha), 0.001), 0.0, 1.0));
			alpha = max(alpha, centerAlpha);
		}

		if (uShowGrid > 0.5 && uBeatAligned > 0.5 && uBeats > 0.0001) {
			float beatCoord = vUv.x * uBeats;
			float beatDistPx = abs(fract(beatCoord + 0.5) - 0.5) / uBeats * uSize.x;
			float beatLine = 1.0 - smoothstep(uGridWidth * 0.5, uGridWidth * 1.5, beatDistPx);
			if (uSubdivPerBeat > 0.5) {
				float subdivCoord = vUv.x * uBeats * uSubdivPerBeat;
				float subdivDistPx =
					abs(fract(subdivCoord + 0.5) - 0.5) / (uBeats * uSubdivPerBeat) * uSize.x;
				float subdivLine =
					1.0 - smoothstep(uSubdivWidth * 0.5, uSubdivWidth * 1.5, subdivDistPx);
				vec4 subdivColor = rampAt(uSubdiv, 0.0);
				col = mix(col, subdivColor.rgb, clamp(subdivLine * subdivColor.a, 0.0, 1.0));
				alpha = max(alpha, subdivLine * 0.45 * subdivColor.a);
			}
			vec4 gridColor = rampAt(uGrid, 0.0);
			col = mix(col, gridColor.rgb, clamp(beatLine * gridColor.a, 0.0, 1.0));
			alpha = max(alpha, beatLine * 0.5 * gridColor.a);
		}

		alpha *= uOpacity;
		if (alpha <= 0.001) discard;
		gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
	}
`;

/** Stereo source channel rendered by the `psyscope` layer: left-only, right-only or mono mix. */
export type PsyscopeChannel = 'left' | 'right' | 'mix';

/**
 * Rendering style for psyscope traces: `fill` and `smooth` are aliases that both draw the anti-aliased trace line plus
 * a 20% alpha fill between the centre and the trace (the distinct `smooth` value is kept for compatibility); `line`
 * draws only the line; `ghost` draws the line plus a 22% fill. With multiple channels enabled, overlapping trace
 * contributions are alpha-weighted per pixel.
 */
export type PsyscopeStyle = 'fill' | 'smooth' | 'line' | 'ghost';

/**
 * Input paint for the `psyscope` layer. Colors accept `ColorInput` and resolve to ramps; an optional `palette`
 * supplies role fallbacks (`left` ← `left`/`foreground`, `right` ← `right`/`accent`/`foreground`, `mix` ←
 * `mix`/`foreground`, `grid.color` ← `grid`/`foreground`, `subdivisions.color` ← `subdivision`/`grid`/`foreground`,
 * `centerLine.color` ← `baseline`/`foreground`), with explicit fields overriding palette roles.
 */
export type PsyscopePaint = {
	/** Trace style; defaults to `'fill'`. See {@link PsyscopeStyle}. */
	style: PsyscopeStyle;
	/**
	 * Trace stroke thickness in CSS pixels, validated to `0.5..64` (default `2`). Half-width is clamped to at least
	 * 0.75 px in vertical screen space and controls segment coverage anti-aliasing.
	 */
	thickness: number;
	/**
	 * Left-channel trace color/gradient, default `#5bcffa`; sampled by vertical position (`vUv.y`, bottom to top).
	 * Palette fallback: `left`, then `foreground`.
	 */
	left: ColorInput;
	/**
	 * Right-channel trace color/gradient, default `#f5a9b8`; sampled by vertical position. Palette fallback: `right`,
	 * then `accent`, then `foreground`.
	 */
	right: ColorInput;
	/**
	 * Mix-channel trace color/gradient, default `#7c8cf8`; sampled by vertical position and also used as the fallback
	 * pixel color where no trace contributes alpha. Palette fallback: `mix`, then `foreground`.
	 */
	mix: ColorInput;
	/** Optional semantic palette roles for traces, grid, subdivisions and center line. */
	palette?: Palette;
	/** Fixed beat-grid lines drawn only in beat-locked mode (not in the free-running seconds fallback). */
	grid: {
		/** Whether the beat grid and nested subdivision grid are drawn; defaults to `true`. */
		show: boolean;
		/**
		 * Beat-line color or gradient sampled at position 0, default `#c7dbff` at 80% opacity; mixed at 50% alpha
		 * overlay. Palette fallback: `grid`, then `foreground`.
		 */
		color: ColorInput;
		/** Beat-line width in CSS pixels, validated to `0.5..16` (default `1.5`). */
		width: number;
	};
	/**
	 * Fixed subdivision-grid lines (4 per beat for `16ths`, 3 per beat for `triplets`) drawn inside the beat grid
	 * block: they are only visible in beat-locked mode while `grid.show` is true and the view subdivision is not
	 * `off`, and have no separate show toggle.
	 */
	subdivisions: {
		/**
		 * Subdivision line color or gradient sampled at position 0, default `#c7dbff` at 40% opacity; mixed at 45%
		 * alpha overlay. Palette fallback: `subdivision`, then `grid`, then `foreground`.
		 */
		color: ColorInput;
		/** Subdivision line width in CSS pixels, validated to `0.5..16` (default `1`). */
		width: number;
	};
	/** Horizontal centre line at 50% of the layer height. */
	centerLine: {
		/** Whether the centre line is drawn; defaults to `true`. */
		show: boolean;
		/**
		 * Centre line color or gradient sampled at position 0, default `#ffffff` at 35% opacity; drawn at half its
		 * resolved alpha. Palette fallback: `baseline`, then `foreground`.
		 */
		color: ColorInput;
	};
};

/**
 * Resolved paint for the `psyscope` layer: `left`, `right`, `mix`, `grid.color`, `subdivisions.color` and
 * `centerLine.color` are normalized {@link ResolvedColor} ramps with numeric hue/opacity leaves; `palette` is
 * consumed; widths and flags keep their validated values.
 */
export type ResolvedPsyscopePaint = {
	/** Validated trace style. */
	style: PsyscopeStyle;
	/** Validated trace thickness in CSS pixels (`0.5..64`). */
	thickness: number;
	/** Resolved left-channel ramp sampled by vertical position. */
	left: ResolvedColor;
	/** Resolved right-channel ramp sampled by vertical position. */
	right: ResolvedColor;
	/** Resolved mix-channel ramp sampled by vertical position. */
	mix: ResolvedColor;
	/** Resolved beat-grid configuration. */
	grid: {
		/** Whether the grid and subdivisions are drawn in beat-locked mode. */
		show: boolean;
		/** Resolved flat beat-grid ramp sampled at `t = 0`. */
		color: ResolvedColor;
		/** Beat-line width in CSS pixels. */
		width: number;
	};
	/** Resolved subdivision-grid configuration (visibility also requires `grid.show` and beat lock). */
	subdivisions: {
		/** Resolved flat subdivision-grid ramp sampled at `t = 0`. */
		color: ResolvedColor;
		/** Subdivision-line width in CSS pixels. */
		width: number;
	};
	/** Resolved centre-line configuration. */
	centerLine: {
		/** Whether the centre line is drawn. */
		show: boolean;
		/** Resolved flat centre-line ramp sampled at `t = 0`. */
		color: ResolvedColor;
	};
};

/** Validated parameters for the `psyscope` layer. */
export type PsyscopeParams = {
	/**
	 * Trace display gain in `0..3` (default `1`). Multiplies channel samples in the shader, clamps them to `±1.4` and
	 * maps them around the centre with a `0.44` vertical scale (a `±1` sample spans `±44%` of the layer height; the
	 * `±1.4` clamp reaches `±61.6%`, where values can run past the layer edges and clip); reacts via `param:gain`.
	 */
	gain: number;
};

/**
 * View options for the `psyscope` layer (no spectral view is allocated). Controls its beat-locked cycle, the
 * free-running fallback window, which stereo channels are overlaid, grid subdivisions and persistent overwrite.
 */
export type PsyscopeView = {
	/** Beat-locked cycle length in beats (default 1, so the kick starts at the left edge). Validated `0.25..8`. */
	beats: number;
	/** Free-running window in seconds, used when no BPM/pre-analysis is available or a cycle exceeds history. Validated `0.05..4`, default `0.5`. */
	seconds: number;
	/**
	 * Channels to display, default `['left', 'right', 'mix']`. Validation keeps unique valid channel names in input
	 * order and ignores invalid entries; an empty array draws no traces (grid/centre line can still render).
	 */
	channels: PsyscopeChannel[];
	/**
	 * Subdivision grid mode, default `'off'`: `off` is beat-only, `16ths` is 4 lines per beat, `triplets` is 3 per
	 * beat. Drawn only in beat-locked mode when `paint.grid.show` is true.
	 */
	subdivision: SubdivisionMode;
	/**
	 * Keep the previous cycle's trace in the not-yet-overwritten region across natural beat-cycle boundaries (default
	 * `true`). When `false`, the unswept tail is cleared each frame. Seeks, long forward jumps, BPM/offset/beats/
	 * duration changes and beat/seconds mode switches always reset the persisted trace; pause freezes it.
	 */
	persist: boolean;
};

const CHANNELS: readonly PsyscopeChannel[] = ['left', 'right', 'mix'];
const STYLES: readonly PsyscopeStyle[] = ['fill', 'smooth', 'line', 'ghost'];
const STYLE_INDEX: Record<PsyscopeStyle, number> = { fill: 0, smooth: 1, line: 2, ghost: 3 };

const DEFAULT_PAINT: PsyscopePaint = {
	style: 'fill',
	thickness: 2,
	left: '#5bcffa',
	right: '#f5a9b8',
	mix: '#7c8cf8',
	grid: { show: true, color: color('#c7dbff', { opacity: 0.8 }), width: 1.5 },
	subdivisions: { color: color('#c7dbff', { opacity: 0.4 }), width: 1 },
	centerLine: { show: true, color: color('#ffffff', { opacity: 0.35 }) }
};

const DEFAULT_VIEW: PsyscopeView = {
	beats: 1,
	seconds: 0.5,
	channels: ['left', 'right', 'mix'],
	subdivision: 'off',
	persist: true
};

function validatePaint(input: unknown): Partial<PsyscopePaint> {
	const raw = asRecord(input);
	const palette = paletteFrom(raw);
	const rawGrid = asRecord(raw.grid);
	const rawSubdivisions = asRecord(raw.subdivisions);
	const rawCenter = asRecord(raw.centerLine);
	return {
		style: enumFrom(raw.style, STYLES, DEFAULT_PAINT.style),
		thickness: numberIn(raw.thickness, DEFAULT_PAINT.thickness, 0.5, 64),
		left: colorInputField(raw.left, palette, ['left', 'foreground'], DEFAULT_PAINT.left),
		right: colorInputField(
			raw.right,
			palette,
			['right', 'accent', 'foreground'],
			DEFAULT_PAINT.right
		),
		mix: colorInputField(raw.mix, palette, ['mix', 'foreground'], DEFAULT_PAINT.mix),
		grid: {
			show: booleanFrom(rawGrid.show, DEFAULT_PAINT.grid.show),
			color: colorInputField(
				rawGrid.color,
				palette,
				['grid', 'foreground'],
				DEFAULT_PAINT.grid.color
			),
			width: numberIn(rawGrid.width, DEFAULT_PAINT.grid.width, 0.5, 16)
		},
		subdivisions: {
			color: colorInputField(
				rawSubdivisions.color,
				palette,
				['subdivision', 'grid', 'foreground'],
				DEFAULT_PAINT.subdivisions.color
			),
			width: numberIn(rawSubdivisions.width, DEFAULT_PAINT.subdivisions.width, 0.5, 16)
		},
		centerLine: {
			show: booleanFrom(rawCenter.show, DEFAULT_PAINT.centerLine.show),
			color: colorInputField(
				rawCenter.color,
				palette,
				['baseline', 'foreground'],
				DEFAULT_PAINT.centerLine.color
			)
		}
	};
}

function resolvePaint(paint: PsyscopePaint): ResolvedPsyscopePaint {
	return {
		style: paint.style,
		thickness: paint.thickness,
		left: resolveColor(paint.left, DEFAULT_PAINT.left),
		right: resolveColor(paint.right, DEFAULT_PAINT.right),
		mix: resolveColor(paint.mix, DEFAULT_PAINT.mix),
		grid: {
			show: paint.grid.show,
			color: resolveColor(paint.grid.color, DEFAULT_PAINT.grid.color),
			width: paint.grid.width
		},
		subdivisions: {
			color: resolveColor(paint.subdivisions.color, DEFAULT_PAINT.subdivisions.color),
			width: paint.subdivisions.width
		},
		centerLine: {
			show: paint.centerLine.show,
			color: resolveColor(paint.centerLine.color, DEFAULT_PAINT.centerLine.color)
		}
	};
}

/**
 * Built-in `psyscope` layer definition (cost `'low'`, anchors `center`/`fill`/`bottom`). Allocates no spectral
 * view; plans a beat-locked fixed-coordinate waveform sweep from pre-analysis BPM/offset using `planBeatLockUpdate`,
 * reads absolute cycle segments or a free-running seconds window from the analyzer waveform ring, freezes on pause,
 * resets on seeks/config changes and draws the three-channel traces with optional grid/subdivision/centre-line styles.
 * Owns `PsyscopeParams`, `PsyscopeView` and `PsyscopePaint`.
 */
export const psyscopeDefinition = defineLayer<
	PsyscopeParams,
	PsyscopePaint,
	PsyscopeView,
	ResolvedPsyscopePaint
>({
	type: 'psyscope',
	name: 'Psyscope',
	description:
		'Beat-locked psyscope overwriting the waveform in place across a beat-aligned cycle with an optional subdivision grid.',
	defaults: { gain: 1 },
	validate(input) {
		const raw = asRecord(input);
		return { gain: numberIn(raw.gain, 1, 0, 3) };
	},
	view: {
		defaults: DEFAULT_VIEW,
		validate(input) {
			const raw = asRecord(input);
			let channels: PsyscopeChannel[] = [...DEFAULT_VIEW.channels];
			if (Array.isArray(raw.channels)) {
				const seen = new Set<PsyscopeChannel>();
				channels = [];
				for (const item of raw.channels) {
					if (
						typeof item === 'string' &&
						(CHANNELS as readonly string[]).includes(item) &&
						!seen.has(item as PsyscopeChannel)
					) {
						seen.add(item as PsyscopeChannel);
						channels.push(item as PsyscopeChannel);
					}
				}
			}
			return {
				beats: numberIn(raw.beats, DEFAULT_VIEW.beats, 0.25, 8),
				seconds: numberIn(raw.seconds, DEFAULT_VIEW.seconds, 0.05, 4),
				channels,
				subdivision: enumFrom(raw.subdivision, SUBDIVISION_MODES, DEFAULT_VIEW.subdivision),
				persist: booleanFrom(raw.persist, DEFAULT_VIEW.persist)
			};
		}
	},
	paint: {
		defaults: DEFAULT_PAINT,
		validate: validatePaint,
		resolve: resolvePaint
	},
	anchors: ['center', 'fill', 'bottom'],
	cost: 'low',
	params: {
		gain: { label: 'Gain', min: 0, max: 3, step: 0.01, default: 1 }
	},
	create(context) {
		void context;
		const leftTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.left),
			64,
			'psyscope-left'
		);
		const rightTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.right),
			64,
			'psyscope-right'
		);
		const mixTexture = createRampTexture(resolveColor(DEFAULT_PAINT.mix), 64, 'psyscope-mix');
		const gridTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.grid.color),
			64,
			'psyscope-grid'
		);
		const subdivisionTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.subdivisions.color),
			64,
			'psyscope-subdivisions'
		);
		const centerTexture = createRampTexture(
			resolveColor(DEFAULT_PAINT.centerLine.color),
			64,
			'psyscope-center'
		);
		const wave = createWaveTexture(SCOPE_POINTS);
		const scratch = new Float32Array(SCOPE_POINTS * 4);
		const clearScratch = (): void => {
			for (let i = 0; i < SCOPE_POINTS; i += 1) {
				scratch[i * 4] = 0;
				scratch[i * 4 + 1] = 0;
				scratch[i * 4 + 2] = 0;
				scratch[i * 4 + 3] = 1;
			}
		};
		clearScratch();
		let cursor: BeatLockCursor | null = null;
		const material = createShaderMaterial(FRAGMENT, {
			...createFrameUniforms(),
			uLeft: { value: leftTexture.texture },
			uRight: { value: rightTexture.texture },
			uMix: { value: mixTexture.texture },
			uGrid: { value: gridTexture.texture },
			uSubdiv: { value: subdivisionTexture.texture },
			uCenter: { value: centerTexture.texture },
			uWave: { value: wave.texture },
			uWaveWidth: { value: SCOPE_POINTS },
			uGain: { value: 1 },
			uThickness: { value: 2 },
			uStyle: { value: 0 },
			uShowLeft: { value: 1 },
			uShowRight: { value: 1 },
			uShowMix: { value: 1 },
			uShowGrid: { value: 1 },
			uShowCenter: { value: 1 },
			uGridWidth: { value: 1.5 },
			uSubdivWidth: { value: 1 },
			uBeatAligned: { value: 0 },
			uBeats: { value: 0 },
			uSubdivPerBeat: { value: 0 }
		});
		const mesh = quadMesh(material);

		return {
			object: mesh,
			update(frame) {
				const params = frame.params;
				const view = frame.view;
				const paint = frame.paint;
				leftTexture.update(paint.left);
				rightTexture.update(paint.right);
				mixTexture.update(paint.mix);
				gridTexture.update(paint.grid.color);
				subdivisionTexture.update(paint.subdivisions.color);
				centerTexture.update(paint.centerLine.color);
				updateFrameUniforms(material, {
					time: frame.time,
					opacity: frame.transform.opacity,
					width: frame.width,
					height: frame.height
				});
				const showLeft = view.channels.includes('left');
				const showRight = view.channels.includes('right');
				const showMix = view.channels.includes('mix');

				const pre = frame.preAnalysis;
				const bpm = pre?.beat?.bpm ?? 0;
				const offset = pre?.beat?.offset ?? 0;
				const planOptions = {
					playhead: frame.playhead,
					playing: frame.playing,
					bpm,
					offset,
					beats: view.beats,
					durationSeconds: pre?.duration ?? 0,
					points: SCOPE_POINTS,
					previous: cursor,
					persist: view.persist
				};
				let plan = planBeatLockUpdate(planOptions);
				let mixWindow: WaveformWindow | null = null;
				let leftWindow: WaveformWindow | null = null;
				let rightWindow: WaveformWindow | null = null;

				if (plan.mode === 'beat' && plan.lock) {
					const lock = plan.lock;
					mixWindow = frame.waveformWindow({
						startTime: lock.cycleStart,
						endTime: lock.cycleEnd,
						points: SCOPE_POINTS,
						channel: 'mix'
					});
					if (lock.cycleSeconds > mixWindow.historySeconds + 1e-6) {
						plan = planBeatLockUpdate({
							...planOptions,
							historySeconds: mixWindow.historySeconds
						});
						mixWindow = null;
					}
				}

				if (!plan.frozen) {
					if (plan.mode === 'beat' && plan.lock) {
						const lock = plan.lock;
						const options = {
							startTime: lock.cycleStart,
							endTime: lock.cycleEnd,
							points: SCOPE_POINTS
						};
						if (!mixWindow) {
							mixWindow = frame.waveformWindow({ ...options, channel: 'mix' });
						}
						if (showLeft) {
							leftWindow = frame.waveformWindow({ ...options, channel: 'left' });
						}
						if (showRight) {
							rightWindow = frame.waveformWindow({ ...options, channel: 'right' });
						}
					} else {
						const options = { seconds: view.seconds, points: SCOPE_POINTS };
						mixWindow = frame.waveformWindow({ ...options, channel: 'mix' });
						if (showLeft) {
							leftWindow = frame.waveformWindow({ ...options, channel: 'left' });
						}
						if (showRight) {
							rightWindow = frame.waveformWindow({ ...options, channel: 'right' });
						}
					}
				}

				if (plan.reset) clearScratch();
				if (!plan.frozen) {
					if (plan.mode === 'beat' && plan.lock && mixWindow) {
						const count = Math.min(SCOPE_POINTS, plan.writeCount);
						for (let i = 0; i < count; i += 1) {
							scratch[i * 4] = leftWindow?.samples[i] ?? 0;
							scratch[i * 4 + 1] = rightWindow?.samples[i] ?? 0;
							scratch[i * 4 + 2] = mixWindow.samples[i] ?? 0;
							scratch[i * 4 + 3] = 1;
						}
						if (plan.clearFrom < SCOPE_POINTS) {
							for (
								let i = Math.max(count, plan.clearFrom);
								i < SCOPE_POINTS;
								i += 1
							) {
								scratch[i * 4] = 0;
								scratch[i * 4 + 1] = 0;
								scratch[i * 4 + 2] = 0;
								scratch[i * 4 + 3] = 1;
							}
						}
						wave.write(scratch);
					} else {
						for (let i = 0; i < SCOPE_POINTS; i += 1) {
							scratch[i * 4] = leftWindow?.samples[i] ?? 0;
							scratch[i * 4 + 1] = rightWindow?.samples[i] ?? 0;
							scratch[i * 4 + 2] = mixWindow?.samples[i] ?? 0;
							scratch[i * 4 + 3] = 1;
						}
						wave.write(scratch);
					}
				} else if (plan.reset) {
					wave.write(scratch);
				}
				cursor = plan.cursor;

				const beatActive = plan.mode === 'beat' && plan.lock !== null;
				material.uniforms.uLeft.value = leftTexture.texture;
				material.uniforms.uRight.value = rightTexture.texture;
				material.uniforms.uMix.value = mixTexture.texture;
				material.uniforms.uGrid.value = gridTexture.texture;
				material.uniforms.uSubdiv.value = subdivisionTexture.texture;
				material.uniforms.uCenter.value = centerTexture.texture;
				material.uniforms.uWave.value = wave.texture;
				material.uniforms.uWaveWidth.value = SCOPE_POINTS;
				material.uniforms.uGain.value = Math.max(0, params.gain);
				material.uniforms.uThickness.value = Math.max(0.5, paint.thickness);
				material.uniforms.uStyle.value = STYLE_INDEX[paint.style] ?? 0;
				material.uniforms.uShowLeft.value = showLeft ? 1 : 0;
				material.uniforms.uShowRight.value = showRight ? 1 : 0;
				material.uniforms.uShowMix.value = showMix ? 1 : 0;
				material.uniforms.uShowGrid.value = paint.grid.show ? 1 : 0;
				material.uniforms.uShowCenter.value = paint.centerLine.show ? 1 : 0;
				material.uniforms.uGridWidth.value = Math.max(0.5, paint.grid.width);
				material.uniforms.uSubdivWidth.value = Math.max(0.5, paint.subdivisions.width);
				material.uniforms.uBeatAligned.value = beatActive ? 1 : 0;
				material.uniforms.uBeats.value = beatActive && plan.lock ? plan.lock.beats : 0;
				material.uniforms.uSubdivPerBeat.value = beatActive
					? subdivisionsPerBeat(view.subdivision)
					: 0;
			},
			dispose() {
				wave.dispose();
				leftTexture.dispose();
				rightTexture.dispose();
				mixTexture.dispose();
				gridTexture.dispose();
				subdivisionTexture.dispose();
				centerTexture.dispose();
				material.dispose();
				mesh.geometry.dispose();
			}
		};
	}
});
