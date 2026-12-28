import { type ProgressSteps } from './steps.js';
import type { PeakTier } from './types.js';
/**
 * Clean and sort requested peak-tier rates in buckets per second.
 *
 * Keeps only finite positive numbers, removes near-duplicates (within a relative tolerance of `1e-9`), sorts
 * ascending and falls back to `[16, 128]` when nothing valid remains.
 */
export declare function sanitizePeakRates(rates: number[] | undefined): number[];
/**
 * Compute one signed min/max peak tier per requested rate from the mono signal while reporting incremental progress.
 * Buckets are time-uniform: bucket `b` covers input samples `[b * sampleRate / pps, (b + 1) * sampleRate / pps)`,
 * non-finite samples are ignored, values are clamped to `-1..1`, and each tier's length is `ceil(duration * pps)`
 * (at least `1`).
 */
export declare function computePeakTiersSteps(mono: Float32Array, sampleRate: number, duration: number, rates: number[]): ProgressSteps<PeakTier[]>;
/**
 * Compute one signed min/max peak tier per requested rate from the mono signal. Buckets are time-uniform:
 * bucket `b` covers input samples `[b * sampleRate / pps, (b + 1) * sampleRate / pps)`, non-finite samples are
 * ignored, values are clamped to `-1..1`, and each tier's length is `ceil(duration * pps)` (at least `1`).
 */
export declare function computePeakTiers(mono: Float32Array, sampleRate: number, duration: number, rates: number[]): PeakTier[];
