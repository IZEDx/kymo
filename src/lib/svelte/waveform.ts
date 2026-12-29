import {
	isColorValue,
	paletteColor,
	parseHex,
	resolveColor,
	sampleColor,
	toHex,
	type ColorInput,
	type Rgb,
	type Rgba
} from '../core/paint.js';
import type { WaveformBufferedMode, WaveformSeekerPaint } from './types.js';

/** Maximum number of peak samples drawn by `WaveformSeeker`; longer inputs are bucketed. */
export const MAX_WAVEFORM_SAMPLES = 400;

/** Default number of sampled stops used to approximate a Kymo gradient in SVG/CSS; clamped to `2..64`. */
export const WAVEFORM_GRADIENT_STEPS = 16;

/** Seconds moved by an arrow key in `WaveformSeeker`. */
export const KEY_SEEK_SECONDS = 5;

/** Seconds moved by a page key or a shifted arrow key in `WaveformSeeker`. */
export const PAGE_SEEK_SECONDS = 30;

/** Minimum interval between pointer-drag seek callbacks in milliseconds. */
export const DRAG_SEEK_INTERVAL_MS = 120;

/** Default amount (`0..1`) the buffered waveform tier is lightened toward white from its source paint. */
export const WAVEFORM_BUFFERED_LIGHTEN = 0.14;

/** Minimum opacity (`0..1`) applied to the buffered waveform tier so it stays slightly brighter than the muted remainder. */
export const WAVEFORM_BUFFERED_MIN_OPACITY = 0.56;

const PATH_WIDTH = 100;
const PATH_HEIGHT = 100;
const MIN_HALF_HEIGHT = 0.6;

function clampAmplitude(value: number): number {
	if (!Number.isFinite(value)) return 0;
	return Math.min(1, Math.abs(value));
}

function clampFraction(value: number): number {
	if (!Number.isFinite(value)) return 0;
	return Math.min(1, Math.max(0, value));
}

/**
 * Normalize a peak amplitude list for drawing: non-finite values become `0`, values are converted to magnitudes
 * clamped to `0..1`, and lists longer than `max` are reduced by taking the loudest value in each bucket.
 */
export function normalizeWaveformPeaks(
	peaks: readonly number[] | null | undefined,
	max = MAX_WAVEFORM_SAMPLES
): number[] | null {
	if (!peaks || peaks.length === 0) return null;
	const limit = Number.isFinite(max) ? Math.max(1, Math.floor(max)) : MAX_WAVEFORM_SAMPLES;
	if (peaks.length <= limit) return Array.from(peaks, clampAmplitude);

	const sampled: number[] = [];
	const bucketSize = peaks.length / limit;
	for (let bucket = 0; bucket < limit; bucket += 1) {
		const start = Math.floor(bucket * bucketSize);
		const end = Math.min(
			peaks.length,
			Math.max(start + 1, Math.floor((bucket + 1) * bucketSize))
		);
		let loudest = 0;
		for (let index = start; index < end; index += 1) {
			const value = clampAmplitude(peaks[index] ?? 0);
			if (value > loudest) loudest = value;
		}
		sampled.push(loudest);
	}
	return sampled;
}

/**
 * Build a closed, mirrored SVG waveform path in a `0 0 100 100` view box from normalized peak samples. Silent
 * buckets keep a small hairline instead of collapsing to zero height.
 */
export function buildWaveformPath(samples: readonly number[] | null | undefined): string {
	if (!samples || samples.length === 0) return '';
	const step = PATH_WIDTH / samples.length;
	const top: string[] = [];
	const bottom: string[] = [];

	for (let index = 0; index < samples.length; index += 1) {
		const x = ((index + 0.5) * step).toFixed(2);
		const amplitude = clampAmplitude(samples[index] ?? 0);
		const half = Math.max(MIN_HALF_HEIGHT, amplitude * (PATH_HEIGHT / 2 - 2));
		top.push(`${x} ${(PATH_HEIGHT / 2 - half).toFixed(2)}`);
		bottom.unshift(`${x} ${(PATH_HEIGHT / 2 + half).toFixed(2)}`);
	}

	return `M ${top.join(' L ')} L ${bottom.join(' L ')} Z`;
}

/** Convert a pointer X coordinate to a `0..1` fraction inside a horizontal rectangle, clamped at both ends. */
export function fractionAtClientX(clientX: number, rect: { left: number; width: number }): number {
	if (!Number.isFinite(clientX) || !Number.isFinite(rect.left) || !Number.isFinite(rect.width)) {
		return 0;
	}
	if (rect.width <= 0) return 0;
	return clampFraction((clientX - rect.left) / rect.width);
}

/** Convert a playback time in seconds to a `0..1` fraction of `duration`, clamped at both ends. */
export function fractionAtTime(position: number, duration: number): number {
	if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position)) return 0;
	return clampFraction(position / duration);
}

/** Convert a `0..1` fraction of `duration` in seconds to a time, clamped to `0..duration`. */
export function timeAtFraction(fraction: number, duration: number): number {
	if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(fraction)) return 0;
	return clampFraction(fraction) * duration;
}

/**
 * Resolve a keyboard key press to an absolute seek time in seconds, or `null` when the key is not handled by the
 * waveform slider. Arrow keys move by `KEY_SEEK_SECONDS` (or `PAGE_SEEK_SECONDS` with Shift); Page Up/Down move by
 * `PAGE_SEEK_SECONDS`; Home and End jump to the start and end.
 */
export function seekTargetForKey(
	key: string,
	position: number,
	duration: number,
	shiftKey = false
): number | null {
	if (!Number.isFinite(duration) || duration <= 0) return null;
	const current = Number.isFinite(position) ? Math.min(duration, Math.max(0, position)) : 0;
	const arrowStep = shiftKey ? PAGE_SEEK_SECONDS : KEY_SEEK_SECONDS;

	switch (key) {
		case 'ArrowLeft':
		case 'ArrowDown':
			return Math.max(0, current - arrowStep);
		case 'ArrowRight':
		case 'ArrowUp':
			return Math.min(duration, current + arrowStep);
		case 'PageDown':
			return Math.max(0, current - PAGE_SEEK_SECONDS);
		case 'PageUp':
			return Math.min(duration, current + PAGE_SEEK_SECONDS);
		case 'Home':
			return 0;
		case 'End':
			return duration;
		default:
			return null;
	}
}

/** Whether enough time has passed since the previous drag seek callback. */
export function isSeekDue(
	lastSeekAt: number,
	now: number,
	interval = DRAG_SEEK_INTERVAL_MS
): boolean {
	if (!Number.isFinite(lastSeekAt) || !Number.isFinite(now)) return true;
	return now - lastSeekAt >= Math.max(0, interval);
}

/** Format a time in seconds as `m:ss`, or `h:mm:ss` past an hour. Invalid or negative values return an empty string. */
export function formatWaveformTime(seconds: number): string {
	if (!Number.isFinite(seconds) || seconds < 0) return '';
	const whole = Math.round(seconds);
	const remainder = whole % 60;
	const minutes = Math.floor(whole / 60);
	if (minutes < 60) return `${minutes}:${String(remainder).padStart(2, '0')}`;
	const hours = Math.floor(minutes / 60);
	return `${hours}:${String(minutes % 60).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

/** Paintable regions of `WaveformSeeker`. */
export type WaveformPaintRole = 'wave' | 'played' | 'buffered' | 'track';

/** Whether `value` is one of the supported `WaveformSeeker` buffered display modes. */
export function isWaveformBufferedMode(value: unknown): value is WaveformBufferedMode {
	return value === 'none' || value === 'line' || value === 'region' || value === 'waveform';
}

/** Resolve a buffered mode input to a supported mode, falling back to the `'waveform'` default. */
export function resolveWaveformBufferedMode(value: unknown): WaveformBufferedMode {
	return isWaveformBufferedMode(value) ? value : 'waveform';
}

/** One clipped fraction range of the waveform used by `'waveform'` buffered rendering. */
export type WaveformBufferedSegment = {
	/** Start fraction (`0..1`) along the waveform. */
	start: number;
	/** Non-zero width fraction of the segment. */
	width: number;
};

/**
 * Resolve the buffered-but-not-yet-played waveform segment in `'waveform'` mode. Returns `null` when the buffered
 * fraction does not extend past the played fraction (including `0`), so played content is never duplicated or
 * darkened and the played tier stays on top.
 */
export function resolveWaveformBufferedSegment(
	activeFraction: number,
	bufferedFraction: number
): WaveformBufferedSegment | null {
	const active = clampFraction(activeFraction);
	const buffered = clampFraction(bufferedFraction);
	if (buffered <= active) return null;
	return { start: active, width: buffered - active };
}

/** Resolved rendering details for one `bufferedMode` and the current played/buffered fractions. */
export type WaveformBufferedPresentation = {
	/** Normalized mode (`'waveform'` when the input is omitted or invalid). */
	mode: WaveformBufferedMode;
	/** Clamped buffered fraction (`0..1`). */
	fraction: number;
	/** Fraction at which to draw the `'line'` edge indicator, or `null` when no line is shown. */
	lineFraction: number | null;
	/** Width fraction of the `'region'` band, or `null` when no region is shown. */
	regionFraction: number | null;
	/** Clip segment of the bright `'waveform'` tier, or `null` when there is no buffered space past played. */
	waveSegment: WaveformBufferedSegment | null;
};

/**
 * Resolve how the buffered zone should render for a mode and the current fractions. `'line'` shows a thin marker
 * at the buffered position (including the right edge at `1`), `'region'` shows the band up to buffered, `'waveform'`
 * shows the clipped bright waveform segment beyond played, and `'none'` or `buffered <= 0` shows nothing.
 */
export function resolveWaveformBufferedPresentation(
	mode: WaveformBufferedMode | null | undefined,
	activeFraction: number,
	bufferedFraction: number
): WaveformBufferedPresentation {
	const normalized = resolveWaveformBufferedMode(mode);
	const fraction = clampFraction(bufferedFraction);
	const active = clampFraction(activeFraction);
	const hidden: WaveformBufferedPresentation = {
		mode: normalized,
		fraction,
		lineFraction: null,
		regionFraction: null,
		waveSegment: null
	};
	if (normalized === 'none' || fraction <= 0) return hidden;
	if (normalized === 'line') return { ...hidden, lineFraction: fraction };
	if (normalized === 'region') return { ...hidden, regionFraction: fraction };
	return { ...hidden, waveSegment: resolveWaveformBufferedSegment(active, fraction) };
}

/** One sampled stop of a resolved waveform paint ramp. */
export type WaveformGradientStop = {
	/** Position along the ramp from `0` (left) to `1` (right). */
	offset: number;
	/** Lowercase `#rrggbb` sample color. */
	color: string;
	/** Sample opacity `0..1` (includes ramp and stop opacity/alpha). */
	opacity: number;
};

/**
 * Resolved paint for one `WaveformSeeker` region: sampled stops from `resolveColor`/`sampleColor`, a flat CSS color
 * for solid ramps, and a CSS `linear-gradient(90deg, ...)` expression for bars/background regions.
 */
export type ResolvedWaveformPaint = {
	/** True when the ramp has multiple stops and should be drawn as a gradient. */
	gradient: boolean;
	/** Sampled stops in ascending offset order; one stop for solid colors, `steps` samples for gradients. */
	stops: readonly WaveformGradientStop[];
	/** CSS `rgba(...)` color for solid ramps; for gradients this is the sample at offset `0`. */
	css: string;
	/** CSS `background` value: a `linear-gradient(90deg, ...)` for gradients or `rgba(...)` for solid ramps. */
	background: string;
	/** Resolved ramp cache key from `resolveColor`. */
	key: string;
};

const WAVEFORM_PAINT_ROLE_FALLBACKS: Record<WaveformPaintRole, readonly string[]> = {
	wave: ['wave'],
	played: ['played', 'foreground', 'accent'],
	buffered: ['buffered'],
	track: ['track', 'background']
};

function clampAlpha(value: number): number {
	return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 1));
}

function cssFromRgba([r, g, b, a]: Rgba): string {
	const channel = (value: number): number => Math.round(Math.min(1, Math.max(0, value)) * 255);
	return `rgba(${channel(r)}, ${channel(g)}, ${channel(b)}, ${clampAlpha(a).toFixed(3)})`;
}

function stopFromRgba(offset: number, rgba: Rgba): WaveformGradientStop {
	const rgb: Rgb = [rgba[0], rgba[1], rgba[2]];
	return {
		offset,
		color: toHex(rgb),
		opacity: Math.round(clampAlpha(rgba[3]) * 1000) / 1000
	};
}

function clampGradientSteps(steps: number): number {
	if (!Number.isFinite(steps)) return WAVEFORM_GRADIENT_STEPS;
	return Math.min(64, Math.max(2, Math.floor(steps)));
}

/**
 * Select the `ColorInput` for one `WaveformSeeker` paint region. A color-shaped `explicit` override (for example
 * the top-level `playedGradient` prop) wins first, then explicit `paint[role]` values when color-shaped
 * (`isColorValue`); otherwise matching `palette` roles supply the fallback (`played`: `played`, `foreground`,
 * `accent`; `track`: `track`, `background`; `wave`: `wave`; `buffered`: `buffered`). Returns `undefined` when none
 * is present so the component keeps its `--kymo-waveform-*` CSS custom property default.
 */
export function resolveWaveformPaintInput(
	paint: WaveformSeekerPaint | null | undefined,
	role: WaveformPaintRole,
	explicit: ColorInput | undefined = undefined
): ColorInput | undefined {
	if (explicit !== undefined && isColorValue(explicit)) return explicit;
	if (!paint) return undefined;
	const field = paint[role];
	if (field !== undefined && isColorValue(field)) return field;
	if (!paint.palette) return undefined;
	for (const paletteRole of WAVEFORM_PAINT_ROLE_FALLBACKS[role]) {
		const value = paletteColor(paint.palette, paletteRole);
		if (value !== undefined) return value;
	}
	return undefined;
}

/**
 * Resolve a `ColorInput` paint value through the core OKLCh ramp into stops and CSS strings. Solid inputs
 * (strings, `Color`, single-stop or non-gradient ramps) produce one stop and a flat `rgba(...)` color; gradients
 * are sampled at `steps` evenly spaced positions (`WAVEFORM_GRADIENT_STEPS` by default, clamped to `2..64`) so SVG
 * and CSS render the OKLCh-interpolated ramp (including `hue`, stop opacity and overall opacity) instead of relying
 * on browser sRGB gradient interpolation.
 */
export function resolveWaveformPaint(
	input: ColorInput,
	steps = WAVEFORM_GRADIENT_STEPS
): ResolvedWaveformPaint {
	const ramp = resolveColor(input);
	const solid = ramp.stops.length <= 1 || !ramp.gradient;
	if (solid) {
		const rgba = sampleColor(ramp, 0);
		const css = cssFromRgba(rgba);
		return {
			gradient: false,
			stops: [stopFromRgba(0, rgba)],
			css,
			background: css,
			key: ramp.key
		};
	}
	const count = clampGradientSteps(steps);
	const stops: WaveformGradientStop[] = [];
	const parts: string[] = [];
	for (let index = 0; index < count; index += 1) {
		const offset = index / (count - 1);
		const rgba = sampleColor(ramp, offset);
		stops.push(stopFromRgba(offset, rgba));
		parts.push(`${cssFromRgba(rgba)} ${(offset * 100).toFixed(2)}%`);
	}
	return {
		gradient: true,
		stops,
		css: cssFromRgba(sampleColor(ramp, 0)),
		background: `linear-gradient(90deg, ${parts.join(', ')})`,
		key: ramp.key
	};
}

/**
 * Derive a brighter waveform paint for the buffered-but-not-yet-played tier from a resolved paint role (normally
 * `paint.buffered`/palette `buffered`, falling back to `paint.wave`). Stops are lightened toward white by `lighten`
 * (default `WAVEFORM_BUFFERED_LIGHTEN`) and opacity is raised to at least `minOpacity` (default
 * `WAVEFORM_BUFFERED_MIN_OPACITY`), preserving solid/gradient shape, offsets and gradient background string.
 */
export function brightenWaveformPaint(
	input: ResolvedWaveformPaint,
	options: { lighten?: number; minOpacity?: number } = {}
): ResolvedWaveformPaint {
	const lighten = clampFraction(options.lighten ?? WAVEFORM_BUFFERED_LIGHTEN);
	const minOpacity = clampFraction(options.minOpacity ?? WAVEFORM_BUFFERED_MIN_OPACITY);
	const sourceStops =
		input.stops.length > 0 ? input.stops : [{ offset: 0, color: '#7c8cf8', opacity: 1 }];
	const stops: WaveformGradientStop[] = sourceStops.map((stop) => {
		const rgb = parseHex(stop.color) ?? [0, 0, 0];
		const brightened: Rgb = [
			rgb[0] + (1 - rgb[0]) * lighten,
			rgb[1] + (1 - rgb[1]) * lighten,
			rgb[2] + (1 - rgb[2]) * lighten
		];
		return {
			offset: stop.offset,
			color: toHex(brightened),
			opacity: Math.round(Math.max(clampAlpha(stop.opacity), minOpacity) * 1000) / 1000
		};
	});
	const rgbaFromStop = (stop: WaveformGradientStop): Rgba => {
		const rgb = parseHex(stop.color) ?? [0, 0, 0];
		return [rgb[0], rgb[1], rgb[2], clampAlpha(stop.opacity)];
	};
	const first = stops[0];
	const gradient = input.gradient && stops.length > 1;
	if (!gradient) {
		const css = cssFromRgba(rgbaFromStop(first));
		return {
			gradient: false,
			stops: [first],
			css,
			background: css,
			key: `${input.key}:buffered`
		};
	}
	const parts = stops.map(
		(stop) => `${cssFromRgba(rgbaFromStop(stop))} ${(stop.offset * 100).toFixed(2)}%`
	);
	return {
		gradient: true,
		stops,
		css: cssFromRgba(rgbaFromStop(first)),
		background: `linear-gradient(90deg, ${parts.join(', ')})`,
		key: `${input.key}:buffered`
	};
}
