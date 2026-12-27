import type { BeatGrid, Onset } from './types.js';
/**
 * Parameters for `estimateBeat`.
 */
export type BeatOptions = {
    /** Time between consecutive ODF frames in seconds; must be positive or no tempo is returned. */
    hopSeconds: number;
    /** Track duration in seconds; beat times are generated within `0..duration`. */
    duration: number;
    /** Lower BPM search bound (inclusive, with a small tolerance near candidates). */
    minBpm: number;
    /** Upper BPM search bound (inclusive, with a small tolerance near candidates). */
    maxBpm: number;
};
/**
 * Mean-removed, variance-normalised autocorrelation of the onset detection function at integer lags. Returns an
 * array indexed by lag (length `maxLag + 2`); lags outside `[minLag - 1, maxLag + 1]` and inputs with fewer than 4
 * frames or no variance stay `0`.
 */
export declare function autocorrelation(odf: Float64Array, minLag: number, maxLag: number): Float64Array;
/**
 * Estimate tempo, phase and a beat grid from ODF autocorrelation peaks, inter-onset intervals and phase
 * concentration, refined by weighted linear regression over matched onsets. Returns the zeroed `BeatGrid` when
 * there are fewer than two onsets, no ODF energy or no candidate passes the `minBpm`/`maxBpm` bounds. `candidates`
 * lists the primary BPM first followed by half/double-time and strong alternates.
 */
export declare function estimateBeat(odf: Float64Array, onsets: Onset[], options: BeatOptions): BeatGrid;
