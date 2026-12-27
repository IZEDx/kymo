// Pure time-domain zero-crossing trigger geometry. Layers own their raw waveform data and feed it here; this module
// has no DOM, three.js or Svelte dependencies and stays deterministic for unit tests and future layers.

/** Default trigger level (`0`) in sample-amplitude units. */
export const DEFAULT_TRIGGER_LEVEL = 0;
/** Default hysteresis deadband amplitude around the trigger level (`0.02`). */
export const DEFAULT_TRIGGER_HYSTERESIS = 0.02;
/** Default minimum peak deviation from the trigger level needed to accept any crossing (`0.01`); rejects silence/low-level noise. */
export const DEFAULT_TRIGGER_NOISE_GATE = 0.01;

/** Slope direction of a trigger crossing: rising (negative-to-positive) or falling. */
export type TriggerDirection = 'rising' | 'falling';
/** Trigger mode: lock to `rising` or `falling` crossings, or `'off'` for a free-running raw window without search. */
export type TriggerMode = TriggerDirection | 'off';

/** Options for `findTriggerCrossing`, describing the reference level, qualification thresholds and search region. */
export type TriggerSearchOptions = {
	/** Crossing direction to lock onto. Defaults to `rising`; any value other than `'falling'` resolves to `rising`. */
	direction?: TriggerDirection;
	/** Trigger level the signal crosses, in the same sample-amplitude units as the buffer (typically `-1..1`). Defaults to `0`; non-finite falls back to `0`. */
	level?: number;
	/** Deadband amplitude around the level before a crossing is accepted. Defaults to `0.02`; negative values clamp to `0` and non-finite values fall back to `0.02`. The signal must first reach `level - hysteresis` (rising) or `level + hysteresis` (falling) to arm. */
	hysteresis?: number;
	/** Minimum peak deviation from the level required to trigger; rejects silence and low-level noise. Defaults to `0.01`; negative raises to `0`. When positive, the search returns `null` unless some sample deviates from `level` by at least this amount. */
	noiseGate?: number;
	/** Inclusive first sample index to search (integer, clamped `0..length`; default `0`). */
	start?: number;
	/** Exclusive sample index after the last sample to search (integer, clamped `start..length`; default `length`). */
	end?: number;
	/** Pick the first accepted crossing in scan order or the last (newest) crossing. Defaults to `first`. */
	select?: 'first' | 'last';
};

/** One accepted zero/level crossing with sub-sample interpolation. */
export type TriggerCrossing = {
	/** Slope direction of the accepted crossing. */
	direction: TriggerDirection;
	/** Level crossed (resolved from options, default `0`). */
	level: number;
	/** Fractional sample position of the crossing in the input buffer (`index + fraction`). */
	position: number;
	/** Integer index of the sample immediately before the crossing. */
	index: number;
	/** Linear interpolation fraction toward `index + 1`, in the range `0..1`, computed from `(level - a) / (b - a)` clamped. */
	fraction: number;
};

/** Options for `triggerWindow`: crossing-search settings plus window length, resampling, trigger placement and fallback. */
export type TriggerWindowOptions = Omit<TriggerSearchOptions, 'direction'> & {
	/** Free-running `off` mode returns the raw window from buffer start without searching for a crossing. Defaults to `rising`; non-`'off'`/`'falling'` values resolve to `rising`. */
	direction?: TriggerMode;
	/** Number of source samples in the display window; floored, minimum `1`, default the available sample count. */
	windowLength?: number;
	/** Number of output points to resample the window to; floored, minimum `1`, default `windowLength`. */
	points?: number;
	/** Horizontal trigger position in the window, `0` = left edge (default), `1` = right edge; clamped `0..1`. Sets where the crossing lands in the output. */
	position?: number;
	/** Window placement when no crossing is accepted. Defaults to `'center'` (centres the window in the available buffer); `'start'` starts at buffer index `0`. */
	fallback?: 'center' | 'start';
};

/** Result of `triggerWindow`: the triggered/fallback window and where it was taken from in the source buffer. */
export type TriggerWindowResult = {
	/** True when a qualifying crossing was found and the window is locked to it; false in `off` mode or fallback. */
	found: boolean;
	/** Resolved trigger mode (`rising`, `falling` or `off`). */
	direction: TriggerMode;
	/** Accepted crossing details, or `null` when `found` is false. */
	crossing: TriggerCrossing | null;
	/** Fractional trigger position in the source buffer when a crossing was found; `null` otherwise. */
	triggerPosition: number | null;
	/** Fractional source index where the returned window starts (may be negative or beyond the buffer; out-of-range samples are zero). */
	start: number;
	/** Resolved source window length in samples (`>= 1`). */
	windowLength: number;
	/** Resolved output sample count (`>= 1`); equals `samples.length`. */
	points: number;
	/** Finite display samples of length `points`, linearly resampled from the source window; never reuses stale output. */
	samples: Float32Array;
};

type ResolvedSearch = {
	direction: TriggerDirection;
	level: number;
	hysteresis: number;
	noiseGate: number;
	start: number;
	end: number;
	select: 'first' | 'last';
	minPosition: number;
	maxPosition: number;
};

function finiteNumber(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function finiteSample(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function clampNumber(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

function clampInteger(value: unknown, fallback: number, min: number, max: number): number {
	const number = finiteNumber(value, fallback);
	return Math.min(max, Math.max(min, Math.floor(number)));
}

function resolveSearch(samples: ArrayLike<number>, options: TriggerSearchOptions): ResolvedSearch {
	const length = Math.max(0, Math.floor(samples.length));
	const level = finiteNumber(options.level, DEFAULT_TRIGGER_LEVEL);
	const start = Math.min(length, clampInteger(options.start, 0, 0, length));
	const end = Math.max(start, Math.min(length, clampInteger(options.end, length, 0, length)));
	return {
		direction: options.direction === 'falling' ? 'falling' : 'rising',
		level,
		hysteresis: Math.max(0, finiteNumber(options.hysteresis, DEFAULT_TRIGGER_HYSTERESIS)),
		noiseGate: Math.max(0, finiteNumber(options.noiseGate, DEFAULT_TRIGGER_NOISE_GATE)),
		start,
		end,
		select: options.select === 'last' ? 'last' : 'first',
		minPosition: Number.NEGATIVE_INFINITY,
		maxPosition: Number.POSITIVE_INFINITY
	};
}

function locateCrossing(
	samples: ArrayLike<number>,
	search: ResolvedSearch
): TriggerCrossing | null {
	const { start, end, level, hysteresis, noiseGate, direction } = search;
	if (end - start < 2) return null;

	if (noiseGate > 0) {
		let peakDeviation = 0;
		for (let index = start; index < end; index += 1) {
			const value = finiteSample(samples[index]);
			if (value === null) continue;
			const deviation = Math.abs(value - level);
			if (deviation > peakDeviation) peakDeviation = deviation;
		}
		if (peakDeviation < noiseGate) return null;
	}

	let armed = false;
	let lastPosition = Number.NEGATIVE_INFINITY;
	let accepted: TriggerCrossing | null = null;

	for (let index = start; index < end - 1; index += 1) {
		const a = finiteSample(samples[index]);
		const b = finiteSample(samples[index + 1]);
		if (a === null || b === null) {
			armed = false;
			continue;
		}

		if (direction === 'rising') {
			if (a <= level - hysteresis) armed = true;
			if (armed && a <= level && b >= level && (a < level || b > level)) {
				const fraction = clampNumber((level - a) / (b - a), 0, 1);
				const position = index + fraction;
				armed = false;
				if (
					position > lastPosition + 1e-9 &&
					position >= search.minPosition &&
					position <= search.maxPosition
				) {
					lastPosition = position;
					accepted = { direction, level, position, index, fraction };
					if (search.select === 'first') return accepted;
				}
			}
		} else {
			if (a >= level + hysteresis) armed = true;
			if (armed && a >= level && b <= level && (a > level || b < level)) {
				const fraction = clampNumber((level - a) / (b - a), 0, 1);
				const position = index + fraction;
				armed = false;
				if (
					position > lastPosition + 1e-9 &&
					position >= search.minPosition &&
					position <= search.maxPosition
				) {
					lastPosition = position;
					accepted = { direction, level, position, index, fraction };
					if (search.select === 'first') return accepted;
				}
			}
		}
	}

	return accepted;
}

/**
 * Find a hysteresis-qualified crossing of `level` in `samples`. The returned position is linearly interpolated
 * between the straddling samples for sub-sample alignment. A crossing only counts after the signal has moved
 * beyond the opposite hysteresis side; non-finite samples break arming, and an optional noise gate rejects the whole
 * buffer when it never deviates enough from `level`. Returns `null` when the search region has fewer than two
 * samples or no crossing qualifies.
 */
export function findTriggerCrossing(
	samples: ArrayLike<number>,
	options: TriggerSearchOptions = {}
): TriggerCrossing | null {
	return locateCrossing(samples, resolveSearch(samples, options));
}

/**
 * Resample a window from `samples` starting at fractional `start` for `windowLength` source samples into `points`
 * finite output values. Out-of-range or non-finite source samples contribute zero.
 */
export function extractTriggerWindow(
	samples: ArrayLike<number>,
	start: number,
	windowLength: number,
	points?: number
): Float32Array {
	const length = Math.max(0, Math.floor(samples.length));
	const width = Math.max(1, Math.floor(finiteNumber(windowLength, Math.max(1, length))));
	const count = Math.max(1, Math.floor(finiteNumber(points, width)));
	const out = new Float32Array(count);
	const startPosition = finiteNumber(start, 0);
	const span = Math.max(0, width - 1);
	const last = length - 1;

	for (let index = 0; index < count; index += 1) {
		const offset = count === 1 ? 0 : (index / (count - 1)) * span;
		const position = startPosition + offset;
		if (position < 0 || position > last) continue;
		const low = Math.floor(position);
		const high = Math.min(low + 1, last);
		const fraction = position - low;
		const a = finiteSample(samples[low]) ?? 0;
		const b = finiteSample(samples[high]) ?? 0;
		const value = a + (b - a) * fraction;
		out[index] = Number.isFinite(value) ? value : 0;
	}

	return out;
}

/**
 * Trigger and extract a display window from raw time-domain samples. When a crossing is found the window starts at
 * `crossing - position * (windowLength - 1)` so the crossing lands at the configured horizontal `position` (`0` left
 * edge, `1` right edge). The crossing search is restricted to positions whose resulting window stays within the
 * buffer. When no crossing qualifies a finite raw window is returned, centred in the available buffer by default or
 * started at index `0` with `fallback: 'start'`; in `off` mode the raw window starts at index `0` without searching.
 * Output is always `points` finite samples and never reuses stale output from a previous frame.
 */
export function triggerWindow(
	samples: ArrayLike<number>,
	options: TriggerWindowOptions = {}
): TriggerWindowResult {
	const length = Math.max(0, Math.floor(samples.length));
	const mode: TriggerMode =
		options.direction === 'off'
			? 'off'
			: options.direction === 'falling'
				? 'falling'
				: 'rising';
	const windowLength = Math.max(1, Math.floor(finiteNumber(options.windowLength, length)));
	const points = Math.max(1, Math.floor(finiteNumber(options.points, windowLength)));
	const position = clampNumber(finiteNumber(options.position, 0), 0, 1);

	if (mode === 'off') {
		const start = 0;
		const output = extractTriggerWindow(samples, start, windowLength, points);
		return {
			found: false,
			direction: 'off',
			crossing: null,
			triggerPosition: null,
			start,
			windowLength,
			points,
			samples: output
		};
	}

	const span = Math.max(0, windowLength - 1);
	const minPosition = position * span;
	const maxPosition = Math.max(minPosition, length - 1 - (1 - position) * span);
	const search = resolveSearch(samples, { ...options, direction: mode });
	search.minPosition = minPosition;
	search.maxPosition = maxPosition;
	const crossing = locateCrossing(samples, search);

	if (crossing) {
		const start = crossing.position - position * span;
		return {
			found: true,
			direction: mode,
			crossing,
			triggerPosition: crossing.position,
			start,
			windowLength,
			points,
			samples: extractTriggerWindow(samples, start, windowLength, points)
		};
	}

	const fallbackStart = options.fallback === 'start' ? 0 : (length - windowLength) / 2;
	return {
		found: false,
		direction: mode,
		crossing: null,
		triggerPosition: null,
		start: fallbackStart,
		windowLength,
		points,
		samples: extractTriggerWindow(samples, fallbackStart, windowLength, points)
	};
}
