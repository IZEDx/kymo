/** Number of output envelope columns (and peak texture width) used by the lookahead waveform. */
export declare const PEAK_BUCKETS = 1024;
/**
 * A pre-analysis peak tier reduced to parallel min/max envelope arrays plus their bucket rate. `min` and `max` are
 * aligned per bucket (typically within `-1..1`, `min <= max`); mismatched lengths use the shorter length and
 * non-finite values are sanitized when resampled.
 */
export type PeakEnvelopeSource = {
    /** Peak buckets per second (e.g. a 128 Hz tier has ~7.8 ms buckets); non-positive/non-finite yields an empty window. */
    peaksPerSecond: number;
    /** Per-bucket minimum sample value; bucket `i` is centered at `(i + 0.5) / peaksPerSecond` seconds. */
    min: ArrayLike<number>;
    /** Per-bucket maximum sample value aligned with `min`. */
    max: ArrayLike<number>;
};
/**
 * Fill `out` (RGBA floats per column: min, max, 0, 1) with the peak envelope over `[startTime, endTime]`.
 * Uses linear interpolation between neighboring source bucket centers, clamped to [-1, 1] with non-finite values
 * replaced by zero. Empty or invalid tiers produce an all-zero window with alpha 1. Columns are centered at
 * `start + ((i + 0.5) / width) * span`; times before 0 or after the track end stay zero, while the first and last
 * half-bucket fade linearly toward the adjacent bucket center so edges are continuous. `columns` defaults to
 * `floor(out.length / 4)` and is clamped to the available output capacity and at least zero.
 */
export declare function fillPeakWindow(tier: PeakEnvelopeSource | null | undefined, startTime: number, endTime: number, out: Float32Array, columns?: number): void;
