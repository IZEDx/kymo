import { type ProgressSteps } from './steps.js';
/** Fixed number of buckets in the display waveform envelope. */
export declare const DISPLAY_WAVEFORM_BUCKETS = 256;
/** Display headroom for the loudest bucket of the normalised envelope. */
export declare const DISPLAY_WAVEFORM_HEADROOM = 0.9;
/** Power curve applied to the normalised per-bucket RMS envelope. */
export declare const DISPLAY_WAVEFORM_GAMMA = 0.6;
/** Return a zeroed display waveform envelope of the fixed bucket count. */
export declare function zeroDisplayWaveform(): number[];
/**
 * Compute the fixed-length display waveform envelope from the mono mix while reporting incremental progress.
 *
 * The signal is split into 256 proportional buckets: bucket `b` covers input samples from `floor(b * n / 256)` up to
 * `floor((b + 1) * n / 256)` (exclusive), where `n` is the mono sample count. Each non-empty bucket stores the linear
 * RMS `sqrt(mean(sample^2))` of its samples; empty buckets are `0`. The RMS values are normalised by the loudest
 * bucket and mapped with a gentle fixed curve and headroom: `0.9 * (rms / maxRms)^0.6`, clamped to `0..1`.
 * Silence (all buckets zero) returns 256 zeros. Results are deterministic, finite and in `0..1`.
 */
export declare function computeDisplayWaveformSteps(mono: Float32Array): ProgressSteps<number[]>;
/**
 * Compute the fixed-length display waveform envelope from the mono mix: bucket `b` covers input samples from
 * `floor(b * n / 256)` up to `floor((b + 1) * n / 256)` (exclusive), stores linear RMS and maps the loudest bucket to
 * `0.9` through `0.9 * (rms / maxRms)^0.6`. Empty buckets and silence are `0`.
 */
export declare function computeDisplayWaveform(mono: Float32Array): number[];
