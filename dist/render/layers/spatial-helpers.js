// Pure stereo mapping and spatial-meter formatting helpers shared by the goniometer and spatial meters layers.
function finiteOr(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}
/**
 * Map a left/right stereo sample pair into goniometer coordinates: side on x and mid on y.
 * Positive x is right-heavy, positive y is loud mid; the radial level is clamped to 0..1. Non-finite samples become
 * 0; `gain` is floored at 0 (non-finite gain falls back to 1), so negative gain cannot invert channels here.
 */
export function stereoGoniometerPoint(left, right, gain = 1) {
    const l = finiteOr(left, 0);
    const r = finiteOr(right, 0);
    const g = Math.max(0, finiteOr(gain, 1));
    const x = (r - l) * 0.5 * g;
    const y = (l + r) * 0.5 * g;
    return { x, y, level: clamp(Math.hypot(x, y), 0, 1) };
}
/**
 * Normalize a spatial-meter signal into its documented range (correlation/balance `-1..1`, width `0..1`); non-finite
 * input becomes `0` before clamping.
 */
export function normalizeMeterValue(kind, value) {
    const finite = finiteOr(value, 0);
    if (kind === 'width')
        return clamp(finite, 0, 1);
    return clamp(finite, -1, 1);
}
/**
 * Compute fill bounds along a meter track in 0..1 after normalizing the value: width grows from the left edge
 * (`0..value`); correlation/balance grow from the centre `0.5` toward the sign side (`start` <= `end`).
 */
export function meterFillRange(kind, value) {
    const normalized = normalizeMeterValue(kind, value);
    if (kind === 'width')
        return { start: 0, end: normalized };
    const center = 0.5;
    const offset = normalized * 0.5;
    return {
        start: Math.min(center, center + offset),
        end: Math.max(center, center + offset)
    };
}
/** Tick values for a meter's scale labels: signed meters run `-1..1`, width runs `0..1` (three ticks each). */
export function meterTickValues(kind) {
    return kind === 'width' ? [0, 0.5, 1] : [-1, 0, 1];
}
/**
 * Format a meter value for canvas labels after normalizing it to the meter's range. `decimal` uses two decimals,
 * prefixing signed meters' positive values with `+` and negatives with `-` (zero has no sign; width is unsigned).
 * `percent` rounds `value * 100` and appends `%`, with the same `+` prefix rule for signed meters.
 */
export function formatMeterValue(kind, value, format = 'decimal') {
    const normalized = normalizeMeterValue(kind, value);
    if (format === 'percent') {
        const percent = Math.round(normalized * 100);
        if (kind === 'width')
            return `${percent}%`;
        if (percent > 0)
            return `+${percent}%`;
        return `${percent}%`;
    }
    if (kind === 'width')
        return normalized.toFixed(2);
    const magnitude = Math.abs(normalized).toFixed(2);
    if (normalized > 0)
        return `+${magnitude}`;
    if (normalized < 0)
        return `-${magnitude}`;
    return magnitude;
}
