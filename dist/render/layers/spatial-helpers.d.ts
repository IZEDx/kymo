/** Meter quantity read from a stereo analyzer signal: signed correlation, width ratio, or signed balance. */
export type SpatialMeterKind = 'correlation' | 'width' | 'balance';
/** Text format for meter scale labels: two-decimal normalized values or rounded percentages. */
export type SpatialMeterLabelFormat = 'decimal' | 'percent';
/**
 * One stereo sample mapped into goniometer coordinates: `x` is the side difference (right minus left, positive
 * right-heavy) and `y` is the mid sum (positive loud centre); `level` is the clamped radial distance used to sample
 * the point/curve color gradient.
 */
export type StereoGoniometerPoint = {
    /** Side coordinate `(right - left) * 0.5 * gain`; positive is right-heavy, negative left-heavy. */
    x: number;
    /** Mid coordinate `(left + right) * 0.5 * gain`; positive is loud mid content. */
    y: number;
    /** Normalized radial distance 0..1 for mapping the point color gradient. */
    level: number;
};
/**
 * Map a left/right stereo sample pair into goniometer coordinates: side on x and mid on y.
 * Positive x is right-heavy, positive y is loud mid; the radial level is clamped to 0..1. Non-finite samples become
 * 0; `gain` is floored at 0 (non-finite gain falls back to 1), so negative gain cannot invert channels here.
 */
export declare function stereoGoniometerPoint(left: number, right: number, gain?: number): StereoGoniometerPoint;
/**
 * Normalize a spatial-meter signal into its documented range (correlation/balance `-1..1`, width `0..1`); non-finite
 * input becomes `0` before clamping.
 */
export declare function normalizeMeterValue(kind: SpatialMeterKind, value: number): number;
/**
 * Compute fill bounds along a meter track in 0..1 after normalizing the value: width grows from the left edge
 * (`0..value`); correlation/balance grow from the centre `0.5` toward the sign side (`start` <= `end`).
 */
export declare function meterFillRange(kind: SpatialMeterKind, value: number): {
    /** Track fraction where the fill begins (`0`..`1`, inclusive of the track's left/center anchor). */
    start: number;
    /** Track fraction where the fill ends (`0`..`1`, always greater than or equal to `start`). */
    end: number;
};
/** Tick values for a meter's scale labels: signed meters run `-1..1`, width runs `0..1` (three ticks each). */
export declare function meterTickValues(kind: SpatialMeterKind): readonly [number, number, number];
/**
 * Format a meter value for canvas labels after normalizing it to the meter's range. `decimal` uses two decimals,
 * prefixing signed meters' positive values with `+` and negatives with `-` (zero has no sign; width is unsigned).
 * `percent` rounds `value * 100` and appends `%`, with the same `+` prefix rule for signed meters.
 */
export declare function formatMeterValue(kind: SpatialMeterKind, value: number, format?: SpatialMeterLabelFormat): string;
