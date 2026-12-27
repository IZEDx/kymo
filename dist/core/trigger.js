// Pure time-domain zero-crossing trigger geometry. Layers own their raw waveform data and feed it here; this module
// has no DOM, three.js or Svelte dependencies and stays deterministic for unit tests and future layers.
/** Default trigger level (`0`) in sample-amplitude units. */
export const DEFAULT_TRIGGER_LEVEL = 0;
/** Default hysteresis deadband amplitude around the trigger level (`0.02`). */
export const DEFAULT_TRIGGER_HYSTERESIS = 0.02;
/** Default minimum peak deviation from the trigger level needed to accept any crossing (`0.01`); rejects silence/low-level noise. */
export const DEFAULT_TRIGGER_NOISE_GATE = 0.01;
function finiteNumber(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function finiteSample(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
function clampNumber(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
function clampInteger(value, fallback, min, max) {
    const number = finiteNumber(value, fallback);
    return Math.min(max, Math.max(min, Math.floor(number)));
}
function resolveSearch(samples, options) {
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
function locateCrossing(samples, search) {
    const { start, end, level, hysteresis, noiseGate, direction } = search;
    if (end - start < 2)
        return null;
    if (noiseGate > 0) {
        let peakDeviation = 0;
        for (let index = start; index < end; index += 1) {
            const value = finiteSample(samples[index]);
            if (value === null)
                continue;
            const deviation = Math.abs(value - level);
            if (deviation > peakDeviation)
                peakDeviation = deviation;
        }
        if (peakDeviation < noiseGate)
            return null;
    }
    let armed = false;
    let lastPosition = Number.NEGATIVE_INFINITY;
    let accepted = null;
    for (let index = start; index < end - 1; index += 1) {
        const a = finiteSample(samples[index]);
        const b = finiteSample(samples[index + 1]);
        if (a === null || b === null) {
            armed = false;
            continue;
        }
        if (direction === 'rising') {
            if (a <= level - hysteresis)
                armed = true;
            if (armed && a <= level && b >= level && (a < level || b > level)) {
                const fraction = clampNumber((level - a) / (b - a), 0, 1);
                const position = index + fraction;
                armed = false;
                if (position > lastPosition + 1e-9 &&
                    position >= search.minPosition &&
                    position <= search.maxPosition) {
                    lastPosition = position;
                    accepted = { direction, level, position, index, fraction };
                    if (search.select === 'first')
                        return accepted;
                }
            }
        }
        else {
            if (a >= level + hysteresis)
                armed = true;
            if (armed && a >= level && b <= level && (a > level || b < level)) {
                const fraction = clampNumber((level - a) / (b - a), 0, 1);
                const position = index + fraction;
                armed = false;
                if (position > lastPosition + 1e-9 &&
                    position >= search.minPosition &&
                    position <= search.maxPosition) {
                    lastPosition = position;
                    accepted = { direction, level, position, index, fraction };
                    if (search.select === 'first')
                        return accepted;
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
export function findTriggerCrossing(samples, options = {}) {
    return locateCrossing(samples, resolveSearch(samples, options));
}
/**
 * Resample a window from `samples` starting at fractional `start` for `windowLength` source samples into `points`
 * finite output values. Out-of-range or non-finite source samples contribute zero.
 */
export function extractTriggerWindow(samples, start, windowLength, points) {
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
        if (position < 0 || position > last)
            continue;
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
export function triggerWindow(samples, options = {}) {
    const length = Math.max(0, Math.floor(samples.length));
    const mode = options.direction === 'off'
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
