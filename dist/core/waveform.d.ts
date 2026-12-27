import type { PreAnalysis } from '../analysis/index.js';
/**
 * Channel selector for waveform reads: `mix` is the mono mix bus, `left`/`right` are the stereo channels (from split
 * nodes), and `mid`/`side` are derived from left/right as `(L + R) / 2` and `(L - R) / 2`.
 */
export type WaveformChannel = 'left' | 'right' | 'mix' | 'mid' | 'side';
/** Options for `Analyzer.waveformWindow` / `LayerFrame.waveformWindow`: beat-aligned, latest seconds, or explicit absolute segment. */
export type WaveformWindowOptions = {
    /** Requested beat count for a beat-aligned window; used only when positive and a positive BPM exists in pre-analysis, giving `seconds = beats * 60 / bpm` and `beatAligned: true`. Otherwise ignored in favour of `seconds`. */
    beats?: number;
    /** Window length in seconds when not beat-aligned. Default `0.5`; clamped to at least `0.01`, non-finite falls back to `0.5`. */
    seconds?: number;
    /** Phase shift as a fraction of the resolved window length: shifts the window end earlier behind the playhead by `phase * seconds`. Default `0`; non-finite falls back to `0` and values are not clamped. */
    phase?: number;
    /** Channel to read. Default `'mix'`. */
    channel?: WaveformChannel;
    /** Number of output samples to resample to; floored, minimum `2`, default `1024`. */
    points?: number;
    /** Optional per-layer pre-analysis override; defaults to the analyzer's pre-analysis. `null` disables beat alignment. */
    preAnalysis?: PreAnalysis | null;
    /** Explicit absolute playback start time in seconds; with `endTime`, reads that segment instead of the newest window (ignores `beats`/`seconds`/`phase`). */
    startTime?: number;
    /** Explicit absolute playback end time in seconds (used with `startTime`; clamped to at least `startTime`). */
    endTime?: number;
};
/** Options for `WaveformRing.readRange`: an age-based slice of history mapped onto output points. */
export type WaveformRangeOptions = {
    /** Age in seconds before the newest sample at the first output point. Default `0`; negative ages (future) read as zero. */
    startAge?: number;
    /** Age in seconds before the newest sample at the last output point. Default `0`; ages beyond filled history read as zero. */
    endAge?: number;
    /** Number of output points; floored, minimum `2`, default `1024`. */
    points?: number;
    /** Optional reusable output buffer; reused when its length equals `points`, otherwise replaced with a new array. */
    out?: Float32Array;
};
/** Options for `Analyzer.waveformSnapshot`: resampled latest analyzer snapshot. */
export type WaveformSnapshotOptions = {
    /** Channel to read; `mid`/`side` are derived from left/right when no direct snapshot exists. Default `'mix'`. */
    channel?: WaveformChannel;
    /** Output sample count; floored, minimum `2`, default `WAVEFORM_SAMPLES` (`1024`). */
    points?: number;
};
/** Result of `Analyzer.waveformSnapshot`. */
export type WaveformSnapshot = {
    /** Resampled time-domain snapshot of the current analyzer window, finite and clamped `-1..1`; reused buffer per channel/point count. */
    samples: Float32Array;
    /** Native sample rate of the analyzer tap in Hz. */
    sampleRate: number;
    /** Resolved channel that was read. */
    channel: WaveformChannel;
    /** Number of output samples; equals `samples.length`. */
    points: number;
};
/** Options for `Analyzer.waveformRaw`: newest native-rate raw samples. */
export type WaveformRawOptions = {
    /** Channel to read. Default `'mix'`. */
    channel?: WaveformChannel;
    /** Newest history to read at native sample rate. Default `0.5` seconds; clamped `0.001..10`. */
    seconds?: number;
};
/** Result of `Analyzer.waveformRaw`. */
export type WaveformRaw = {
    /** Native-rate time-domain samples, oldest to newest, finite and clamped to `[-1, 1]`. Reused per channel/length key. */
    samples: Float32Array;
    /** Native sample rate of the analyzer tap in Hz (fallback `48000`, minimum `1`). */
    sampleRate: number;
    /** Resolved channel that was read. */
    channel: WaveformChannel;
    /** Resolved duration of `samples` in seconds (`samples.length / sampleRate`, reflecting rounding and clamping of the request). */
    seconds: number;
};
/** Result of `Analyzer.waveformWindow`: a resampled ring-buffer window and its absolute time bounds. */
export type WaveformWindow = {
    /** Window samples (length equals requested/resolved `points`), oldest to newest, finite and clamped `-1..1`; newly allocated per call. */
    samples: Float32Array;
    /** Native ring sample rate in Hz. */
    sampleRate: number;
    /** Resolved window length in seconds (after fallback when no beat grid exists). */
    seconds: number;
    /** Absolute playback time in seconds of the first (oldest) output sample. */
    startTime: number;
    /** Absolute playback time in seconds of the last (newest) output sample; `startTime + seconds` for standard windows. */
    endTime: number;
    /** True when the window length came from the beat grid (`beats > 0` with a positive BPM). */
    beatAligned: boolean;
    /** Analyzer playhead at read time in seconds. */
    playhead: number;
    /** Ring-buffer history capacity in seconds; aligned cycles longer than this are not fully available. */
    historySeconds: number;
};
/**
 * Rolling time-domain ring buffer for three source channels (`mix`, `left`, `right`), shared by `Analyzer` and read
 * by layers for waveform snapshots/raw history/windows. Storing native-rate audio longer than one `AnalyserNode`
 * snapshot lets beat-locked windows read pre-roll. Every output sample is finite and clamped to `-1..1`.
 */
export declare class WaveformRing {
    #private;
    /** Effective sample rate in Hz; finite positive input (fallback `48000`), clamped to at least `1`. */
    readonly sampleRate: number;
    /** Allocated capacity in samples per channel: `max(2048, ceil(sampleRate * max(0.5, seconds)))`; also bounds every read length. */
    readonly capacity: number;
    /**
     * Allocate a ring for `seconds` of audio at `sampleRate`. `sampleRate` falls back to `48000` when non-finite and
     * clamps to at least `1`; `seconds` defaults to `2.5` when non-finite and clamps to at least `0.5`; capacity is
     * additionally floored at `2048` samples, so actual `historySeconds` can exceed the request at low rates.
     */
    constructor(sampleRate: number, seconds: number);
    /** Number of valid samples currently stored per channel, from `0` up to `capacity`. */
    get filled(): number;
    /** Duration in seconds of the valid stored history (`filled / sampleRate`). */
    get latestTime(): number;
    /** Actual ring history capacity in seconds (may exceed the requested minimum at low sample rates). */
    get historySeconds(): number;
    /**
     * Append the newest `count` samples from each channel snapshot (mix, left, right). `count` is floored and clamped
     * to `0..capacity` (non-finite becomes `0`); samples are taken from the end of each source array, missing or
     * non-finite values become `0`, and values are clamped `-1..1`. Wraps around the ring and increments `filled`.
     */
    append(channels: readonly [ArrayLike<number>, ArrayLike<number>, ArrayLike<number>], count: number): void;
    /** Clear all channel buffers, reset the write index and set `filled` to `0`. */
    reset(): void;
    /**
     * Read the newest `seconds` of one channel at native sample rate, without resampling. `seconds` clamps to at
     * least `0.001` (non-finite defaults to `0.001`), length is `min(capacity, max(1, round(seconds * sampleRate)))`,
     * and older unavailable history (before `filled` samples) reads as `0`. Returns samples oldest to newest, finite
     * and clamped `-1..1`; reuses `target` when its length equals the resolved length. `mid`/`side` are derived from
     * left/right.
     */
    readRaw(channel: WaveformChannel, seconds: number, target?: Float32Array): Float32Array;
    /**
     * Read the newest `seconds` of one channel, linearly interpolated to `points` samples. `points` is floored and
     * clamped to at least `2` (non-finite defaults to `512`); `seconds` is clamped to at least `0.001` (non-finite
     * reads as zeros). Returns a new array of length `points`, oldest to newest, zero-filled for unavailable history,
     * finite and clamped `-1..1`.
     */
    read(channel: WaveformChannel, seconds: number, points: number): Float32Array;
    /**
     * Read a resampled range defined by ages before the newest sample. `startAge` maps to the first output point and
     * `endAge` to the last, linearly interpolated in age (they may be equal, reversed or negative; non-finite falls
     * back to `0`); ages before `0` (future) or at/beyond `filled` (missing history) read as zero. `points` defaults
     * to `1024` (floored, minimum `2`), output is finite and clamped `-1..1`, and `out` is reused when its length
     * equals `points`.
     */
    readRange(channel: WaveformChannel, options?: WaveformRangeOptions): Float32Array;
}
