/** Maximum number of peak samples drawn by `WaveformSeeker`; longer inputs are bucketed. */
export const MAX_WAVEFORM_SAMPLES = 400;
/** Seconds moved by an arrow key in `WaveformSeeker`. */
export const KEY_SEEK_SECONDS = 5;
/** Seconds moved by a page key or a shifted arrow key in `WaveformSeeker`. */
export const PAGE_SEEK_SECONDS = 30;
/** Minimum interval between pointer-drag seek callbacks in milliseconds. */
export const DRAG_SEEK_INTERVAL_MS = 120;
const PATH_WIDTH = 100;
const PATH_HEIGHT = 100;
const MIN_HALF_HEIGHT = 0.6;
function clampAmplitude(value) {
    if (!Number.isFinite(value))
        return 0;
    return Math.min(1, Math.abs(value));
}
function clampFraction(value) {
    if (!Number.isFinite(value))
        return 0;
    return Math.min(1, Math.max(0, value));
}
/**
 * Normalize a peak amplitude list for drawing: non-finite values become `0`, values are converted to magnitudes
 * clamped to `0..1`, and lists longer than `max` are reduced by taking the loudest value in each bucket.
 */
export function normalizeWaveformPeaks(peaks, max = MAX_WAVEFORM_SAMPLES) {
    if (!peaks || peaks.length === 0)
        return null;
    const limit = Number.isFinite(max) ? Math.max(1, Math.floor(max)) : MAX_WAVEFORM_SAMPLES;
    if (peaks.length <= limit)
        return Array.from(peaks, clampAmplitude);
    const sampled = [];
    const bucketSize = peaks.length / limit;
    for (let bucket = 0; bucket < limit; bucket += 1) {
        const start = Math.floor(bucket * bucketSize);
        const end = Math.min(peaks.length, Math.max(start + 1, Math.floor((bucket + 1) * bucketSize)));
        let loudest = 0;
        for (let index = start; index < end; index += 1) {
            const value = clampAmplitude(peaks[index] ?? 0);
            if (value > loudest)
                loudest = value;
        }
        sampled.push(loudest);
    }
    return sampled;
}
/**
 * Build a closed, mirrored SVG waveform path in a `0 0 100 100` view box from normalized peak samples. Silent
 * buckets keep a small hairline instead of collapsing to zero height.
 */
export function buildWaveformPath(samples) {
    if (!samples || samples.length === 0)
        return '';
    const step = PATH_WIDTH / samples.length;
    const top = [];
    const bottom = [];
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
export function fractionAtClientX(clientX, rect) {
    if (!Number.isFinite(clientX) || !Number.isFinite(rect.left) || !Number.isFinite(rect.width)) {
        return 0;
    }
    if (rect.width <= 0)
        return 0;
    return clampFraction((clientX - rect.left) / rect.width);
}
/** Convert a playback time in seconds to a `0..1` fraction of `duration`, clamped at both ends. */
export function fractionAtTime(position, duration) {
    if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position))
        return 0;
    return clampFraction(position / duration);
}
/** Convert a `0..1` fraction of `duration` in seconds to a time, clamped to `0..duration`. */
export function timeAtFraction(fraction, duration) {
    if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(fraction))
        return 0;
    return clampFraction(fraction) * duration;
}
/**
 * Resolve a keyboard key press to an absolute seek time in seconds, or `null` when the key is not handled by the
 * waveform slider. Arrow keys move by `KEY_SEEK_SECONDS` (or `PAGE_SEEK_SECONDS` with Shift); Page Up/Down move by
 * `PAGE_SEEK_SECONDS`; Home and End jump to the start and end.
 */
export function seekTargetForKey(key, position, duration, shiftKey = false) {
    if (!Number.isFinite(duration) || duration <= 0)
        return null;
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
export function isSeekDue(lastSeekAt, now, interval = DRAG_SEEK_INTERVAL_MS) {
    if (!Number.isFinite(lastSeekAt) || !Number.isFinite(now))
        return true;
    return now - lastSeekAt >= Math.max(0, interval);
}
/** Format a time in seconds as `m:ss`, or `h:mm:ss` past an hour. Invalid or negative values return an empty string. */
export function formatWaveformTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0)
        return '';
    const whole = Math.round(seconds);
    const remainder = whole % 60;
    const minutes = Math.floor(whole / 60);
    if (minutes < 60)
        return `${minutes}:${String(remainder).padStart(2, '0')}`;
    const hours = Math.floor(minutes / 60);
    return `${hours}:${String(minutes % 60).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}
