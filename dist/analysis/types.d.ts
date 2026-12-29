import type { KeyProfile, KeyProfileId } from './key-profiles.js';
/**
 * One multi-resolution peak track covering the whole analysed track.
 *
 * The tier is produced by `analyzeAudio` from the mono mix and stored as plain `number[]` values so the whole
 * `PreAnalysis` stays JSON-serialisable. Choose a tier by matching `peaksPerSecond` to the display density needed:
 * a low rate for an overview seeker, a high rate for a running lookahead waveform.
 */
export type PeakTier = {
    /** Bucket resolution in buckets per second. Always positive; tiers are sorted ascending by this value. */
    peaksPerSecond: number;
    /**
     * Per-bucket minimum signed sample value, clamped to `-1..1`. Bucket `b` covers input samples from
     * `floor(b * sampleRate / peaksPerSecond)` up to `floor((b + 1) * sampleRate / peaksPerSecond)` (exclusive).
     * Length is `max(1, ceil(duration * peaksPerSecond))`; a bucket with no
     * samples or non-finite samples gets `0`. Always `min <= max` for the same bucket.
     */
    min: number[];
    /** Per-bucket maximum signed sample value, clamped to `-1..1`; same bucket layout and length as `min`. */
    max: number[];
};
/**
 * One detected transient in the mono mix. Times are absolute playback seconds in the analysed track and companions
 * are sorted ascending; strength is normalised relative to the strongest detected onset in the track.
 */
export type Onset = {
    /** Onset time in seconds from track start, clamped to `0..duration` after sub-frame interpolation. */
    time: number;
    /** Normalised onset strength in `0..1` relative to the strongest selected onset in the track. */
    strength: number;
    /**
     * Coarse spectral band derived from the flux-weighted centroid at detection time: `low` below 300 Hz, `mid` from
     * 300 to 2000 Hz inclusive, `high` above 2000 Hz. `detectOnsets` always sets it; `parsePreAnalysis` accepts it as
     * optional so stored data without bands remains valid.
     */
    band?: 'low' | 'mid' | 'high';
};
/**
 * Estimated tempo, phase and beat grid for the analysed track. A silent or unanalysable track returns the zeroed
 * grid (`bpm: 0`, `offset: 0`, `confidence: 0`, empty `beats` and `candidates`).
 */
export type BeatGrid = {
    /** Estimated tempo in beats per minute. `0` means no tempo was detected; positive values are constrained near the requested BPM range. */
    bpm: number;
    /** Time in seconds of the first beat, within `[0, 60 / bpm)`. Used as the grid anchor for tempo-synced signals and beat-locked windows. `0` when no grid exists. */
    offset: number;
    /** Confidence in `0..1`, combining the grid fit score (weight 0.7) and onset phase concentration (weight 0.3). */
    confidence: number;
    /** Ascending beat times in seconds across the track, generated from `offset` and `bpm` and clipped to the track end. Empty when no grid exists. */
    beats: number[];
    /**
     * Candidate tempo values in BPM, primary BPM first and strongest alternates after it. Includes half/double-time
     * alternates when they fall within the BPM range (with a 2% tolerance) and strong refined candidates; deduplicated
     * and sorted by plausibility. Empty when no grid exists.
     */
    candidates: number[];
};
/**
 * Key estimate from profile matching over a tuning-corrected chroma histogram. Confidence is the relative gap between
 * the best and second-best major/minor profile correlations for the selected profile (default `'shaath'`); silence
 * or featureless input falls back to C major with confidence `0`. Key detection is profile-based and can be ambiguous
 * on modulation or percussion-heavy material.
 */
export type KeyEstimate = {
    /** Canonical tonic note name using sharp spellings (`C`, `C#`, ... `B`; never flat spellings such as `Db` or `Bb`). */
    tonic: string;
    /** Detected mode; matches the Open Key code's `d` (major) or `m` (minor) suffix. */
    mode: 'major' | 'minor';
    /**
     * Confidence in `0..1`, computed as `(best.r - second.r) / (1 - second.r)` from profile Pearson correlations and
     * clamped. `0` for silent or featureless input (where `tonic` is `C` and `mode` is `major`).
     */
    confidence: number;
    /**
     * Open Key notation code such as `1d` or `5m` (circle-of-fifths number `1..12`, `d` for major and `m` for minor),
     * always consistent with `tonic` and `mode` via `openKeyOf`.
     */
    openKey: string;
    /**
     * Profile identifier used for scoring: a built-in `KeyProfileId`, a custom profile's trimmed `id`, or `'custom'`
     * when a custom profile has no usable id. `analyzeAudio` and `estimateKeyFromHistogram` always populate it; legacy
     * serialized `PreAnalysis` key data may omit it, which `parsePreAnalysis` normalizes to `'krumhansl-kessler'`
     * because older analyses scored with that profile.
     */
    profile?: string;
};
/**
 * JSON-serialisable result of offline pre-analysis produced by `analyzeAudio` and accepted by `Analyzer` /
 * `Scene` layers. All numeric fields are finite; it carries mono-mix peaks, a display-ready waveform envelope,
 * onsets, beat grid and key only. Use `serializePreAnalysis` / `parsePreAnalysis` to round-trip through JSON with
 * validation.
 */
export type PreAnalysis = {
    /** Schema version; currently always `1`. `parsePreAnalysis` rejects anything else. */
    version: 1;
    /** Track duration in seconds, computed from the longest input channel divided by the input sample rate. */
    duration: number;
    /** Original input sample rate in Hz (analysis resamples internally to about 22.05 kHz, but this reports the source rate). */
    sampleRate: number;
    /** Multi-resolution peak tracks generated from the mono mix; `tiers` is sorted ascending by `peaksPerSecond`. */
    peaks: {
        /** Generated peak tracks, one per requested resolution, sorted ascending by `peaksPerSecond`. */
        tiers: PeakTier[];
    };
    /**
     * Fixed-length display waveform envelope for waveform seekers and overview displays, always exactly `256` buckets
     * regardless of duration. Bucket `b` covers input samples from `floor(b * n / 256)` up to
     * `floor((b + 1) * n / 256)` (exclusive) in the mono mix at the input sample rate, storing the linear per-bucket
     * RMS `sqrt(mean(sample^2))` (empty or non-finite-only buckets are `0`). Values are normalised per track to the
     * loudest bucket and mapped through `0.9 * (rms / maxRms)^0.6`, giving finite `0..1` amplitudes with `0.9`
     * headroom so mastered tracks keep dynamics instead of saturating; silence returns 256 zeros. This is distinct
     * from the signed sample-extrema `peaks.tiers` (`min`/`max`), which preserve waveform polarity for oscilloscope/
     * lookahead layers but are raw peak magnitudes when used as a seeker envelope.
     */
    waveform: number[];
    /** Detected onsets sorted by ascending `time`; empty for silent input. */
    onsets: Onset[];
    /** Estimated tempo/phase/beat grid; zeroed when the track has too little rhythmic information or is silent. */
    beat: BeatGrid;
    /** Estimated key and Open Key code; C major (`1d`) with confidence `0` and the resolved profile when no tonal content is present. */
    key: KeyEstimate;
    /**
     * Extension seam for future analyzer plugins (for example loudness). Opaque JSON-compatible record; the current
     * analyzer does not read it. `parsePreAnalysis` shallow-copies the record when present.
     */
    extensions?: Record<string, unknown>;
};
/**
 * Raw audio passed to `analyzeAudio`. Channels are downmixed to the mono mix by averaging active channels (non-finite
 * samples count as zero); mismatched channel lengths are padded with silence up to the longest channel.
 */
export type AnalysisInput = {
    /** Input sample rate in Hz. Must be a finite number greater than `0`, otherwise `analyzeAudio` throws. */
    sampleRate: number;
    /** Non-empty list of sample channels (typically one per audio channel), each array-like with at least one sample. Throws when empty or when no channel has samples. */
    channels: Float32Array[];
};
/**
 * Optional tuning knobs for `analyzeAudio`. Invalid values fall back to defaults rather than throwing, and option
 * values are clamped/normalised internally before the two STFT passes run.
 */
export type AnalysisOptions = {
    /**
     * Requested peak tiers in buckets per second. Default `[16, 128]`. Non-finite and non-positive entries are
     * dropped, near-duplicates are removed, the list is sorted ascending, and an empty result falls back to the
     * default pair.
     */
    peaksPerSecond?: number[];
    /** Minimum BPM for tempo search. Default `60`. Must be a positive finite number; swapped with `maxBpm` if reversed, and both fall back to `60, 200` if equal. */
    minBpm?: number;
    /** Maximum BPM for tempo search. Default `200`. Must be a positive finite number; swapped with `minBpm` if reversed. */
    maxBpm?: number;
    /**
     * Relative multiplier for the adaptive onset threshold. Default `3.5` inside `detectOnsets`. Only positive finite
     * values are used; the threshold is `max(localMean + threshold * localStd, 2% of global max)`, computed over a
     * ±120 ms window excluding ±25 ms around the candidate.
     */
    onsetThreshold?: number;
    /**
     * Baseline STFT hop in samples at the input sample rate. Default `512`. Must be finite and `>= 1`, then rounded.
     * Explicit values are scaled to the ~22.05 kHz analysis rate; the short onset pass uses half this hop and the long
     * chroma pass uses eight times it.
     */
    hopSize?: number;
    /**
     * Baseline STFT window in samples at the input sample rate. Default `2048`. Must be finite and `>= 4`, then
     * rounded. Explicit values are scaled to the ~22.05 kHz analysis rate; the onset pass halves the reference window
     * and the chroma pass doubles it, both rounded to powers of two.
     */
    windowSize?: number;
    /**
     * Chroma/key profile selector. Default `'shaath'`. Accepts a built-in `KeyProfileId` (`'krumhansl-kessler'`,
     * `'temperley'`, `'temperley-kostka-payne'`, `'shaath'`, `'edma'`, `'bgate'`) or a custom `KeyProfile` object whose
     * `major` and `minor` arrays each contain exactly 12 finite values in chromatic order from the tonic (arrays are
     * copied; optional `id`/`name`/`source` strings are trimmed, with `'custom'` used when no id is given). Invalid ids
     * or profiles fall back to `'shaath'`. The resolved id is recorded in `key.profile`.
     */
    keyProfile?: KeyProfileId | KeyProfile;
    /**
     * Opt-in peak-matched harmonic attenuation applied while accumulating chroma/key features. Default `false`/`0`
     * (disabled, leaving chroma features numerically unchanged). `true` uses `0.5`; a positive finite number is clamped
     * to `0..1`; negative, zero, non-finite and non-number values disable it. For each spectral peak in 55..2100 Hz,
     * local-maximum peaks at ratios `2`, `3` and `5` within `0.35` semitones of the expected lower harmonic multiply the
     * peak's histogram and tuning weight by `max(0, 1 - alpha * min(1, lowerMagnitude / peakMagnitude))`, with lower
     * peaks collected down to `max(20, 55 / 5)` Hz so sub-55 Hz fundamentals can suppress their harmonics. This can
     * reduce harmonic leakage that confuses relative/same-tonic major and minor keys (at extra CPU cost), at the risk of
     * over-attenuating genuinely harmonic-rich timbres. Temporal median filtering/HPSS, frequency-range restriction and
     * per-frame L2 normalization are intentionally not implemented.
     */
    keyHarmonicAttenuation?: boolean | number;
};
/**
 * Progress stage reported by `analyzeAudioAsync` and its `onProgress` callback. Stages run in pipeline order
 * (`mix` → `peaks` → `resample` → `onsets` → `tempo` → `chroma` → `key`) and end with one `'complete'` event;
 * silent input skips the tonal/resampling stages and jumps from `peaks` to `key`/`complete`.
 */
export type AnalysisStage = 'mix' | 'peaks' | 'resample' | 'onsets' | 'tempo' | 'chroma' | 'key' | 'complete';
/**
 * Progress snapshot passed to `analyzeAudioAsync`'s `onProgress` callback. Progress is reported at stage changes and
 * when the analysis yields to the event loop, not for every internal work unit.
 */
export type AnalysisProgress = {
    /** Pipeline stage being executed, or `'complete'` for the final 100% notification. */
    stage: AnalysisStage;
    /** Progress within the current stage in `0..1`. */
    stageProgress: number;
    /** Approximate weighted overall progress in `0..1`; monotonic and reaches `1` on the `'complete'` event. */
    fraction: number;
};
/**
 * Options for `analyzeAudioAsync`: every synchronous `AnalysisOptions` tuning knob plus cooperative scheduling,
 * progress and cancellation controls. The async function returns the same JSON-serialisable `PreAnalysis` value as
 * `analyzeAudio` for the same input and options.
 */
export type AnalyzeAudioAsyncOptions = AnalysisOptions & {
    /**
     * Time budget for one synchronous analysis slice in milliseconds before yielding to the event loop. Default `8`;
     * `0` yields after every incremental work unit (useful for tests or aggressively cooperative servers). Invalid,
     * negative or non-finite values fall back to the default. Keep this comfortably below 50 ms to avoid long tasks.
     */
    yieldEveryMs?: number;
    /**
     * Custom cooperative yield hook, e.g. `() => new Promise((resolve) => setImmediate(resolve))` on Node or an
     * animation-frame yield in a browser. Defaults to `globalThis.scheduler.yield()` when available, otherwise
     * `setTimeout(0)`. The hook must return (or resolve to) a promise-like value; the analysis checks for cancellation
     * after each yield.
     */
    yieldTo?: () => void | Promise<void>;
    /**
     * Optional progress callback invoked at stage changes and before each yield, finishing with
     * `{ stage: 'complete', stageProgress: 1, fraction: 1 }`. Exceptions thrown by the callback reject the analysis.
     */
    onProgress?: (progress: AnalysisProgress) => void;
    /**
     * Optional standard `AbortSignal` for cooperative cancellation. Aborting stops at the next incremental checkpoint
     * and rejects with `signal.reason` (or an `AbortError` when no reason is supplied). Decoding and reading the input
     * are caller-owned and are not cancelled by this signal.
     */
    signal?: AbortSignal;
};
