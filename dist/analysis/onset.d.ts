import { type ProgressSteps } from './steps.js';
import type { Onset } from './types.js';
/**
 * Parameters for `detectOnsets` tying STFT frame timing to the detected onset timestamps.
 */
export type OnsetOptions = {
    /** Relative multiplier for the adaptive local threshold. Non-finite or non-positive values fall back to `3.5`. */
    onsetThreshold?: number;
    /** STFT window size in samples of the analysis signal; used to correct frame centres to onset time. */
    windowSize: number;
    /** STFT hop size in samples of the analysis signal; used to correct frame centres to onset time. */
    hopSize: number;
    /** Analysis sample rate in Hz used for the time correction. */
    sampleRate: number;
    /** Track duration in seconds; detected onset times are clamped to `0..duration`. */
    duration: number;
};
/**
 * Incremental onset selection from an onset detection function and spectral-centroid track, yielding progress in
 * `0..1`. The synchronous `detectOnsets` wrapper returns the same result.
 */
export declare function detectOnsetsSteps(odf: Float64Array, centroid: Float64Array, hopSeconds: number, options: OnsetOptions): ProgressSteps<Onset[]>;
/**
 * Pick onset peaks from an onset detection function (ODF) and spectral-centroid track.
 *
 * The ODF is lightly smoothed, searched for local maxima above an adaptive `localMean + threshold * localStd` (with
 * a `2%` global-max floor), sub-frame refined by parabolic interpolation, checked against a minimum ~50 ms spacing
 * (the stronger peak wins) and normalised so the strongest onset has strength `1`. The returned onsets are sorted by
 * ascending time; each includes a coarse `band` from the centroid at that frame.
 */
export declare function detectOnsets(odf: Float64Array, centroid: Float64Array, hopSeconds: number, options: OnsetOptions): Onset[];
