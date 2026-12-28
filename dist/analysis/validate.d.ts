import type { PreAnalysis } from './types.js';
import { openKeyOf } from './open-key.js';
/**
 * Validate and normalise an untrusted `PreAnalysis` value (for example `JSON.parse(serializePreAnalysis(pre))`).
 *
 * Checks version `1`, finite non-negative duration, positive sample rate, peak-tier lengths (`max(1,
 * ceil(duration * peaksPerSecond))`, matching `computePeakTiers`) and `-1..1` ordered
 * min/max values, an exactly 256-element `waveform` array of finite `0..1` values, non-negative sorted onsets with
 * `0..1` strength and valid optional bands, beat grid bounds and
 * ascending beats, canonical tonic/mode/confidence, an Open Key code matching the key, and an optional non-empty
 * `key.profile` string (preserved when present; legacy key data without `profile` normalizes to
 * `'krumhansl-kessler'`, the profile older serialized analyses used). Returns a fresh object;
 * unknown top-level fields are dropped and `extensions` is shallow-copied. Throws `Error` with the invalid path on
 * failure.
 */
export declare function parsePreAnalysis(value: unknown): PreAnalysis;
/** Serialise a `PreAnalysis` value to compact JSON; the result is intended for `parsePreAnalysis` or storage. */
export declare function serializePreAnalysis(pre: PreAnalysis): string;
export { openKeyOf };
