import type { KeyEstimate } from './types.js';
import type { KeyProfile, KeyProfileId } from './key-profiles.js';
/** Canonical sharp tonic note names indexed by pitch class `0..11`; used for `KeyEstimate.tonic` and validation. */
export declare const TONIC_NAMES: readonly ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/**
 * Detailed result of `estimateKeyFromHistogram`: the public `KeyEstimate` plus the tuning estimate and folded chroma
 * histogram used for diagnostics. `analyzeAudio` exposes only the `KeyEstimate` part in `PreAnalysis.key`.
 */
export type ChromaKeyResult = KeyEstimate & {
    /** Resolved profile identifier used for scoring (built-in id, custom profile id or `'custom'`); always populated. */
    profile: string;
    /**
     * Estimated tuning deviation of detected spectral peaks from the equal-tempered semitone grid, in fractional
     * semitones in `(-0.5, 0.5]`. Positive values mean peaks are sharp; `0` when there is no usable tonal energy or
     * the circular tuning vector is too weak.
     */
    tuningSemitones: number;
    /** 12-bin tuning-corrected pitch-class weights (index `0` = C ... `11` = B); normalised only by the histogram weights, not to sum to 1. */
    chroma: Float64Array;
};
/**
 * Fold a 120-bin pitch histogram into 12 chroma bins with tuning correction and score major/minor profile
 * correlations. `profile` selects a built-in `KeyProfileId` (default `'shaath'`) or a custom valid
 * `KeyProfile`; invalid profiles fall back to `'shaath'`. Returns the best key with confidence
 * `(best.r - second.r) / (1 - second.r)` clamped `0..1`, the resolved profile id, the estimated tuning offset in
 * semitones and the folded chroma histogram. Empty/featureless input falls back to C major with confidence `0`
 * under the resolved profile.
 */
export declare function estimateKeyFromHistogram(histogram: Float64Array, tuningCos: number, tuningSin: number, profile?: KeyProfileId | KeyProfile): ChromaKeyResult;
