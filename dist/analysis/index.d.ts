import type { AnalysisInput, AnalysisOptions, AnalyzeAudioAsyncOptions, PreAnalysis } from './types.js';
import { KEY_PROFILES } from './key-profiles.js';
import { parsePreAnalysis, serializePreAnalysis } from './validate.js';
import { openKeyOf } from './open-key.js';
export type { AnalysisInput, AnalysisOptions, AnalysisProgress, AnalysisStage, AnalyzeAudioAsyncOptions, BeatGrid, KeyEstimate, Onset, PeakTier, PreAnalysis } from './types.js';
export type { KeyProfile, KeyProfileId } from './key-profiles.js';
export { parsePreAnalysis, serializePreAnalysis, openKeyOf };
export { KEY_PROFILES };
/**
 * Run offline pre-analysis over decoded audio and return a JSON-serialisable `PreAnalysis` value.
 *
 * `input.sampleRate` must be a finite number greater than `0` and `input.channels` must be a non-empty array of
 * array-like sample buffers whose longest channel has at least one sample; invalid shapes throw (`TypeError` for a
 * non-object `input`, `Error` for the remaining checks). Channels are averaged into a mono mix at the input rate
 * (non-finite samples become `0`, mismatched channel lengths are padded with silence).
 *
 * Multi-resolution signed min/max peak tiers are computed from the mono mix at the input rate (default tiers
 * `[16, 128]` buckets per second), alongside the fixed 256-bucket display waveform envelope
 * (`waveform`: per-bucket mono-mix RMS normalised to the loudest bucket with `0.9` headroom and a `0.6` power curve,
 * mapped over proportional bucket ranges `floor(b*n/256)..floor((b+1)*n/256)`; empty buckets and silence are `0`).
 * If the mix peak is `<= 1e-12` the call returns a silent analysis early: peak tiers and `waveform` only (all zero
 * values), no onsets, a zeroed beat grid and C major with confidence `0` (`openKey: '1d'`) under the resolved
 * `keyProfile`. Otherwise the mono mix is low-pass filtered and resampled to about `ANALYSIS_RATE` (22.05 kHz;
 * inputs at or below that rate are used unchanged) and two STFT passes run: a short onset/tempo pass feeding onset
 * detection and beat tracking, and a longer chroma/key pass feeding profile-based key estimation (default Sha'ath
 * profile; `keyProfile` selects built-ins or a custom profile and is recorded in `key.profile`). `duration` and the
 * reported `sampleRate` remain those of the original input.
 *
 * `options` is optional; non-object options are ignored and invalid individual values fall back to defaults
 * (`peaksPerSecond: [16, 128]`, `minBpm: 60`, `maxBpm: 200` — swapped if reversed and reset to defaults if equal —
 * `windowSize: 2048`, `hopSize: 512` at the input rate, `onsetThreshold: 3.5`, `keyProfile: 'shaath'` and
 * `keyHarmonicAttenuation: 0`/off). Explicit `windowSize`/`hopSize` are scaled to the analysis rate and rounded; the
 * onset pass uses half the reference window/hop and the chroma pass uses twice the window and eight times the hop.
 * `keyHarmonicAttenuation` opts into peak-matched harmonic attenuation (`true` -> `0.5`, positive finite numbers
 * clamp to `0..1`); temporal median/HPSS, frequency-range restriction and per-frame L2 normalization are intentionally
 * not implemented. The returned value is pure data with finite numbers and passes `parsePreAnalysis`.
 *
 * This synchronous call blocks the calling thread for the full analysis. On browser main threads or latency-sensitive
 * servers use `analyzeAudioAsync`, which computes the identical result cooperatively across event-loop slices.
 */
export declare function analyzeAudio(input: AnalysisInput, options?: AnalysisOptions): PreAnalysis;
/**
 * Cooperative non-blocking counterpart to `analyzeAudio`.
 *
 * Resolves with the exact same `PreAnalysis` value as `analyzeAudio(input, options)` for the same input and options,
 * but advances the pipeline in incremental slices (mix, peaks, display waveform, resample, onset STFT/detection,
 * tempo, chroma STFT, key) and yields to the host event loop whenever `yieldEveryMs` (default `8` ms) is exhausted.
 * Invalid input rejects with the same `TypeError`/`Error` as `analyzeAudio`. Works in Node and browsers with no
 * browser globals or runtime dependencies: the default yield uses `globalThis.scheduler.yield()` when available and
 * `setTimeout(0)` otherwise.
 *
 * Optional `AnalyzeAudioAsyncOptions` add `yieldEveryMs` (slice budget; `0` yields after every incremental work
 * unit), `yieldTo` (custom yield hook), `onProgress` (monotone `{ stage, stageProgress, fraction }` snapshots,
 * ending with `stage: 'complete'`) and `signal` (`AbortSignal` cooperative cancellation). On servers, limit
 * concurrent analyses with a queue/semaphore and/or abort signals: slices are cooperative on one thread rather than
 * separate worker threads, so concurrent calls share that thread's CPU.
 */
export declare function analyzeAudioAsync(input: AnalysisInput, options?: AnalyzeAudioAsyncOptions): Promise<PreAnalysis>;
