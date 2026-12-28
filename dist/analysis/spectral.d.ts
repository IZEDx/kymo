import { type ProgressSteps } from './steps.js';
/**
 * Short-window STFT features used for onset and tempo detection.
 */
export type OnsetFeatures = {
    /** Positive spectral flux for each frame (one value per frame, non-negative); index 0 is the first frame centred at t = 0. */
    odf: Float64Array;
    /** Flux-weighted spectral centroid in Hz for each frame, `0` on frames with zero positive flux. */
    centroid: Float64Array;
    /** Frame hop in seconds (`hopSize / sampleRate`). */
    hopSeconds: number;
    /** Number of analysed frames, at least `1`. */
    frameCount: number;
};
/**
 * Long-window STFT features used for key/chroma estimation.
 */
export type ChromaFeatures = {
    /** 120-bin pitch-class histogram (10 bins per semitone across one octave) accumulated from interpolated spectral peaks between 55 and 2100 Hz. */
    pitchHistogram: Float64Array;
    /** Real part of the weight-summed circular tuning vector (`weight * cos(2π * MIDI)`); paired with `tuningSin` to estimate tuning offset. */
    tuningCos: number;
    /** Imaginary part of the weight-summed circular tuning vector (`weight * sin(2π * MIDI)`). */
    tuningSin: number;
};
/**
 * STFT geometry for the spectral feature passes. Sizes are in samples of the signal actually passed to
 * `computeOnsetFeatures` / `computeChromaFeatures` (normally the ~22.05 kHz resampled mono signal).
 */
export type SpectrumOptions = {
    /** FFT frame size in samples; `computeOnsetFeatures`/`computeChromaFeatures` require a power of two via `getFFT`. */
    windowSize: number;
    /** Hop between frame centres in samples; must be positive. */
    hopSize: number;
};
/**
 * Options for `computeChromaFeatures`: shared STFT geometry plus opt-in peak-matched harmonic attenuation.
 */
export type ChromaOptions = SpectrumOptions & {
    /**
     * Peak-matched harmonic attenuation strength: `0`/disabled default; `true` maps to `0.5`; positive finite numbers
     * clamp to `0..1`; invalid/non-positive values disable.
     */
    harmonicAttenuation?: boolean | number;
};
/**
 * Resolve `AnalysisOptions.keyHarmonicAttenuation` to a chroma attenuation alpha: `true` -> `0.5`, positive finite
 * numbers clamp to `0..1`, and invalid/false/undefined/non-positive values return `0` (disabled).
 */
export declare function resolveHarmonicAttenuation(value: boolean | number | undefined): number;
/**
 * Incremental onset STFT pass: positive spectral flux and flux-weighted spectral centroid per frame, yielding stage
 * progress in `0..1`.
 */
export declare function computeOnsetFeaturesSteps(samples: Float32Array, sampleRate: number, options: SpectrumOptions): ProgressSteps<OnsetFeatures>;
/**
 * Short-window STFT pass for onset detection: positive spectral flux and flux-weighted spectral centroid per frame.
 * Frames are centered at `t * hopSize`, with one pre-roll frame to soften the file-start boundary; out-of-range
 * samples are zero-padded and the returned `odf`/`centroid` arrays have length `frameCount`.
 */
export declare function computeOnsetFeatures(samples: Float32Array, sampleRate: number, options: SpectrumOptions): OnsetFeatures;
/**
 * Incremental longer-window chroma/key STFT pass, yielding stage progress in `0..1`.
 */
export declare function computeChromaFeaturesSteps(samples: Float32Array, sampleRate: number, options: ChromaOptions): ProgressSteps<ChromaFeatures>;
/**
 * Longer-window STFT pass for chroma/key: locally maximal harmonic peaks between 55 and 2100 Hz are parabolic-
 * interpolated in log magnitude, accumulated into a 120-bin pitch histogram (10 bins per semitone) and a weight-
 * summed circular tuning vector (`tuningCos`, `tuningSin`). Stereo/multi-channel input is already mixed to mono by
 * the caller.
 *
 * When `options.harmonicAttenuation` resolves above `0`, local-maximum peaks are collected down to
 * `max(20, 55 / 5)` Hz so sub-55 Hz fundamentals can suppress their harmonics, and each 55..2100 Hz peak's weight is
 * multiplied by `max(0, 1 - alpha * min(1, lower / peak))` for matching lower local maxima at ratios `2`, `3` and `5`
 * within `0.35` semitones. The disabled path is unchanged. Temporal median/HPSS, frequency-range restriction and
 * per-frame L2 normalization are intentionally not implemented.
 */
export declare function computeChromaFeatures(samples: Float32Array, sampleRate: number, options: ChromaOptions): ChromaFeatures;
