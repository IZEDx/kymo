import { type ProgressSteps } from './steps.js';
/** Target analysis sample rate in Hz (~22.05 kHz) used by pre-analysis resampling. */
export declare const ANALYSIS_RATE = 22050;
/**
 * Mix channels to a sanitised mono Float32Array while reporting incremental progress.
 *
 * Uses the longest channel length, averages active channels (a single channel is copied), treats non-finite samples
 * and missing samples on shorter channels as zero, and never returns NaN/Infinity.
 */
export declare function mixToMonoSteps(channels: Float32Array[]): ProgressSteps<Float32Array>;
/**
 * Mix channels to a sanitised mono Float32Array.
 *
 * Uses the longest channel length, averages active channels (a single channel is copied), treats non-finite samples
 * and missing samples on shorter channels as zero, and never returns NaN/Infinity.
 */
export declare function mixToMono(channels: Float32Array[]): Float32Array;
/**
 * Low-pass and linearly resample mono audio to about 22.05 kHz while reporting incremental progress.
 *
 * Inputs at or below `ANALYSIS_RATE` are returned as the same `samples` array with the original `sampleRate`. Higher
 * rates pass through a fourth-order Butterworth low-pass at `0.42 * ANALYSIS_RATE` (two biquad sections) and linear
 * interpolation to `floor((length - 1) / (inputRate / ANALYSIS_RATE)) + 1` samples, with non-finite outputs zeroed.
 */
export declare function resampleForAnalysisSteps(mono: Float32Array, inputRate: number): ProgressSteps<{
    /** Mono sample buffer at `sampleRate`; the original `mono` array unchanged when `inputRate <= ANALYSIS_RATE`, otherwise a new low-passed/linearly interpolated array. */
    samples: Float32Array;
    /** Effective sample rate of `samples` in Hz: the original `inputRate` when no downsampling occurs, otherwise `ANALYSIS_RATE` (`22050`). */
    sampleRate: number;
}>;
/**
 * Low-pass and linearly resample mono audio to about 22.05 kHz.
 *
 * Inputs at or below `ANALYSIS_RATE` are returned as the same `samples` array with the original `sampleRate`. Higher
 * rates pass through a fourth-order Butterworth low-pass at `0.42 * ANALYSIS_RATE` (two biquad sections) and linear
 * interpolation to `floor((length - 1) / (inputRate / ANALYSIS_RATE)) + 1` samples, with non-finite outputs zeroed.
 *
 * @returns `{ samples, sampleRate }` where `sampleRate` is the input rate when unchanged or `ANALYSIS_RATE` after
 * downsampling.
 */
export declare function resampleForAnalysis(mono: Float32Array, inputRate: number): {
    /** Mono sample buffer at `sampleRate`; the original `mono` array unchanged when `inputRate <= ANALYSIS_RATE`, otherwise a new low-passed/linearly interpolated array of `max(1, floor((length - 1) / (inputRate / ANALYSIS_RATE)) + 1)` samples. */
    samples: Float32Array;
    /** Effective sample rate of `samples` in Hz: the original `inputRate` when no downsampling occurs, otherwise `ANALYSIS_RATE` (`22050`). */
    sampleRate: number;
};
/** Largest absolute sample value in `values`, reporting incremental progress; `0` for an empty array. */
export declare function peakAbsSteps(values: Float32Array): ProgressSteps<number>;
/** Largest absolute sample value in `values`, or `0` for an empty array. */
export declare function peakAbs(values: Float32Array): number;
