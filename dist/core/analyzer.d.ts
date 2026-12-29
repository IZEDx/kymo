import type { PreAnalysis } from '../analysis/index.js';
import { type NormalizedView, type SpectralView } from './bands.js';
import { type SignalRef } from './reactions.js';
import { type WaveformRaw, type WaveformRawOptions, type WaveformSnapshot, type WaveformSnapshotOptions, type WaveformWindow, type WaveformWindowOptions } from './waveform.js';
/**
 * One raw analyzer frame returned by `AnalyzerTap.read()` and consumed once per `Analyzer.pull()`. Spectrum arrays
 * are dB magnitudes per FFT bin and waveform arrays are time-domain samples; a tap may return reused buffers.
 */
export type SpectrumFrame = {
    /** Sample rate of the tap in Hz; must be positive. The analyzer clamps values below 1 to 1 if a tap reports garbage. */
    sampleRate: number;
    /** FFT size in samples (normally a power of two). Frequency arrays hold `fftSize / 2` bins at `sampleRate / fftSize` Hz spacing. */
    fftSize: number;
    /** Mix-bus magnitude spectrum in dBFS per FFT bin (bin 0 = DC), typically `fftSize / 2` values; `-Infinity`/`-200` represent silence. */
    mixDb: ArrayLike<number>;
    /** Left-channel magnitude spectrum in dBFS per FFT bin; same length/layout as `mixDb`. */
    leftDb: ArrayLike<number>;
    /** Right-channel magnitude spectrum in dBFS per FFT bin; same length/layout as `mixDb`. */
    rightDb: ArrayLike<number>;
    /** Latest mix-bus time-domain snapshot, normalized audio samples (typically `fftSize` values in `-1..1`). */
    mixWave: ArrayLike<number>;
    /** Latest left-channel time-domain snapshot; used for correlation, balance and channel-specific waveform reads. */
    leftWave: ArrayLike<number>;
    /** Latest right-channel time-domain snapshot; used for correlation, balance and channel-specific waveform reads. */
    rightWave: ArrayLike<number>;
};
/**
 * Minimal audio source interface consumed by the framework-agnostic `Analyzer`. The browser implementation is
 * `WebAudioTap` in `kymo` (render/audio.ts); tests and alternate backends implement this contract directly.
 */
export interface AnalyzerTap {
    /** Source sample rate in Hz. Used for waveform ring capacity, snapshot timing and fallbacks when frames omit it. */
    readonly sampleRate: number;
    /** Current FFT size in samples; used as the default when `AnalyzerOptions.fftSize` is omitted. */
    readonly fftSize: number;
    /** Read the latest shared spectrum and waveform frame; called once per actual analyzer pull. */
    read(): SpectrumFrame;
    /** Optional FFT resize hook invoked by `Analyzer.setAnalysis` when the requested size changes. */
    setFftSize?(size: number): void;
    /** Optional teardown hook invoked once by `Analyzer.dispose`. */
    dispose?(): void;
}
/**
 * Playback transport source read by `Analyzer` on each pull to derive the playhead and playing state instead of the
 * manual `setPlayhead`/`setPlaying` values. `createMediaAnalyzer` supplies a `SmoothedPlaybackClock` by default.
 */
export type PlaybackClock = {
    /** Current playback position in seconds; finite non-negative values are used (non-finite keeps the previous playhead, negative clamps to 0). */
    time(): number;
    /** Whether playback is advancing; false suppresses waveform ring appends and trigger signals. */
    playing(): boolean;
};
/**
 * Options for constructing an `Analyzer`. Defaults apply when fields are omitted or non-finite; values are also
 * adjustable later through `setAnalysis`, `setPreAnalysis` and `setPlaybackClock`.
 */
export type AnalyzerOptions = {
    /**
     * Requested FFT size in samples, rounded and clamped to at least `32`; defaults to `tap.fftSize` when non-zero,
     * otherwise `DEFAULT_FFT_SIZE` (`16384`). The browser `WebAudioTap` additionally clamps to a power of two within
     * the native `AnalyserNode` range `32..32768`. Larger sizes give finer low-frequency bin resolution.
     */
    fftSize?: number;
    /**
     * Requested rolling time-domain history capacity in seconds, clamped to at least `0.5`; default `2.5`
     * (`DEFAULT_WAVEFORM_HISTORY_SECONDS`). The ring allocates at least `2048` samples, so actual `historySeconds` can
     * exceed the request at low sample rates. Used by `waveformRaw`/`waveformWindow` and beat-locked layers.
     */
    waveformHistorySeconds?: number;
    /** Optional transport clock; when omitted (`null`), playhead and playing state come from the manual `setPlayhead`/`setPlaying` API (initial playhead `0`, playing `true`). */
    clock?: PlaybackClock;
    /** Optional pre-analysis supplying onsets, beat grid and BPM for trigger/LFO signals, beat-aligned windows and layer frames. Default `null`. */
    preAnalysis?: PreAnalysis | null;
};
/**
 * Folded spectral readings for one `AnalyzerView`, updated in place on every pull. All band values are normalized
 * `0..1`; array-valued fields are reused buffers and lengths follow `bandCount`.
 */
export type ViewReadings = {
    /** Mix spectrum bands, normalized `0..1` after weighting, dB window normalization, smoothing and scaling; length `bandCount`. `mix` is the same array. */
    bands: Float32Array;
    /** Alias of `bands` (the mono mix spectrum); the exact same `Float32Array` instance. */
    mix: Float32Array;
    /** Left-channel folded bands in `0..1`; if one channel has zero energy, both `left` and `right` are filled from the active channel. */
    left: Float32Array;
    /** Right-channel folded bands in `0..1`; follows the same single-active-channel fallback as `left`. */
    right: Float32Array;
    /** Side bands `|left - right| / 2` in `0..1`; used for width/side signals. */
    side: Float32Array;
    /** Peak-hold values per band in `0..1`: rise instantly to `bands`, fall by `peakGravity * 0.033` per second (0 disables decay). */
    peaks: Float32Array;
    /** Flattened rolling history of `HISTORY_FRAMES` (`32`) band frames (`32 * bandCount` values), oldest block first and newest block last. */
    history: Float32Array;
    /** Flattened projected lookahead of `LOOKAHEAD_FRAMES` (`8`) frames (`8 * bandCount` values), predicted from the last two history frames with a damped slope and clamped `0..1`. */
    lookahead: Float32Array;
    /** Number of bands in the current view after log/octave/discrete edge expansion; matches the length of `bands`, `left`, `right`, `side`, `peaks`. */
    bandCount: number;
    /** Resolved lower frequency bound of the view in Hz (the normalized `SpectralView.minHz`). */
    minHz: number;
    /** Resolved upper frequency bound in Hz, clamped to the Nyquist frequency (`sampleRate / 2`). */
    maxHz: number;
    /** Overall mix band energy as RMS of `bands`, clamped `0..1`; drives the built-in `energy` signal. */
    energy: number;
};
/**
 * Declarative classification of a signal: `continuous` for smoothly varying measurements, `trigger` for one-frame
 * event pulses, and `phase` for cyclic `0..1` progress. Currently informational metadata; the analyzer evaluates all
 * registered signals alike through `compute`.
 */
export type SignalKind = 'continuous' | 'trigger' | 'phase';
/**
 * Per-pull evaluation context passed to a custom signal's `compute` function. Values describe the same analyzer
 * pull; a fresh context object is created for each registered signal, while `readings` points to the shared
 * default-view signal readings object.
 */
export type SignalContext = {
    /** Pull timestamp passed as `nowSeconds` to `Analyzer.pull` in seconds; `0` before the first pull. */
    time: number;
    /** Seconds advanced since the previous pull, clamped to `0..0.25`; `0` on the first pull or repeated timestamps. */
    dt: number;
    /** Current playhead position in seconds (from the playback clock or manual playhead), non-negative. */
    playhead: number;
    /** Whether the transport is currently playing; paused pulls still compute signals but trigger signals emit `0`. */
    playing: boolean;
    /** Default-view spectral readings used by the analyzer's built-in signals (20 Hz..20 kHz, 128 bands, A-weighted by default). */
    readings: ViewReadings;
    /** Active pre-analysis value or `null`; provides onsets, beat grid, BPM and duration. */
    preAnalysis: PreAnalysis | null;
    /**
     * Read another signal by `SignalRef`, returning its cached value for this pull (or computing/querying it on
     * demand). Built-ins are always available. Custom signals evaluate in registration order: reading an
     * earlier-registered custom signal sees this frame's value, while reading a later-registered custom signal sees
     * its previous frame's value (`0` before its first evaluation). `dependsOn` is metadata and does not reorder
     * evaluation.
     */
    signal(ref: SignalRef): number;
};
/**
 * Definition passed to `Analyzer.registerSignal` for a custom named signal. Registration rejects empty names,
 * built-in/custom collisions and missing `compute` functions.
 */
export type SignalDefinition = {
    /** Non-empty unique signal name; must not collide with a built-in or an already registered custom signal. */
    name: string;
    /** Declarative classification category; informational metadata only, stored with the definition and never consulted by signal evaluation. */
    kind: SignalKind;
    /**
     * Compute the signal value once per analyzer pull. Receives the current `SignalContext`; return a finite number.
     * Thrown errors and non-finite return values are coerced to `0` by the analyzer.
     */
    compute(context: SignalContext): number;
    /**
     * Optional declared signal dependencies kept as descriptive metadata only. The analyzer does not consult
     * `dependsOn` to order evaluation; custom signals evaluate in registration order and resolve dependencies through
     * `context.signal`.
     */
    dependsOn?: SignalRef[];
};
/**
 * Memoized live handle returned by `Analyzer.signal(ref)`. The handle identity is stable per canonical signal key
 * (name plus serialized non-empty params; empty, omitted or undefined-only params canonicalize to the bare name), and
 * its `value` is refreshed on every pull and lookup.
 */
export type SignalHandle = {
    /** Resolved signal name (shorthand string or `ref.name`). */
    readonly name: string;
    /** First typed reference that created the shared handle; later equivalent refs return the same handle without mutating `ref`. */
    readonly ref: SignalRef;
    /** Most recent signal value; starts at `0` and updates on each pull (for registered custom signals) or lookup. */
    value: number;
};
/** Resolve the signal name from a typed `SignalRef` (shorthand string or object form) without reading params. */
export declare function signalRefName(ref: SignalRef): string;
/**
 * Canonical cache/dedup key for a signal reference. Shorthand strings and object refs whose params are omitted,
 * `null`, non-object, empty, or serialize to `{}` (for example `{ minHz: undefined }`) all reduce to the bare name,
 * so `'energy'`, `{ name: 'energy' }`, `{ name: 'energy', params: {} }` and
 * `{ name: 'energy', params: { minHz: undefined } }` share one key. Object refs with non-empty params keep
 * `<name>:<JSON.stringify(params)>` with original key order preserved (keys are not sorted). Equivalent refs share
 * one cached value, one `SignalHandle` and one trigger previous-crossing state.
 */
export declare function signalRefKey(ref: SignalRef): string;
/**
 * One memoized layer view of the shared spectrum. Created and shared by `Analyzer.view(spec)` using a normalized
 * descriptor key; each active reference increments `refCount` and `Analyzer.releaseView` decrements it. Readings are
 * recomputed in place on every analyzer pull.
 */
export declare class AnalyzerView {
    #private;
    /** Normalized view descriptor cache key (`viewKey` of `spec`); identifies views shared across layers. */
    readonly key: string;
    /** Fully normalized spectral view parameters (resolved defaults and clamped values) used to fold the shared spectrum. */
    readonly spec: NormalizedView;
    /** Active reference count; starts at `1`, increments on each `Analyzer.view` hit and drops when released; the view is discarded from the analyzer cache at `<= 0`. */
    refCount: number;
    /**
     * Create a view for normalized `spec` under its cache `key` (normally built by `Analyzer.view`), allocating the
     * reading and scratch buffers for its initial band count (`refCount` starts at `1`).
     */
    constructor(key: string, spec: NormalizedView);
    /** Current folded readings for this view; the object and its arrays are reused across pulls (length may change when the FFT size changes). */
    get readings(): ViewReadings;
    /**
     * Fold one shared spectrum frame into this view: map weighted dB spectra into log/octave/discrete bands, derive
     * side bands, apply time-based smoothing, update peaks, energy, band bounds, history and lookahead. Reallocates
     * buffers when the resolved band count changes with sample rate/FFT size.
     */
    update(mixDb: ArrayLike<number>, leftDb: ArrayLike<number>, rightDb: ArrayLike<number>, sampleRate: number, fftSize: number, dt: number): void;
}
/**
 * Shared analyzer for one audio source: reads an `AnalyzerTap` once per pull, folds the shared spectrum into
 * memoized per-layer `AnalyzerView`s, owns the rolling time-domain waveform ring and resolves built-in and
 * registered signals. Pure TypeScript and DOM-free; browser taps and media helpers live in render.
 */
export declare class Analyzer {
    #private;
    /**
     * Create an analyzer around `tap`. Options are resolved with tolerant fallbacks: `fftSize` rounds and clamps to at
     * least `32` (defaulting to `tap.fftSize` or `16384`), `waveformHistorySeconds` clamps to at least `0.5` (default
     * `2.5`), and `clock`/`preAnalysis` default to `null` (manual playhead/playing).
     */
    constructor(tap: AnalyzerTap, options?: AnalyzerOptions);
    /** Source sample rate in Hz reported by the tap. */
    get sampleRate(): number;
    /** Current FFT size in samples used for views and signals (also updated from each raw frame's `fftSize`). */
    get fftSize(): number;
    /** Requested waveform ring history duration in seconds (minimum `0.5`); actual ring capacity is `capacity / sampleRate` and may be larger. */
    get waveformHistorySeconds(): number;
    /** Current pre-analysis object or `null`. */
    get preAnalysis(): PreAnalysis | null;
    /** Current playhead position in seconds, updated from the playback clock or manual `setPlayhead` on each pull. */
    get playhead(): number;
    /** Whether transport playback is currently active (from the clock or manual `setPlaying`). */
    get playing(): boolean;
    /** Number of actual pulls completed (increments only when a pull is not skipped as a duplicate timestamp). */
    get frameCount(): number;
    /** Default-view `ViewReadings` backing the built-in signals (`energy` including its optional bounds, stereo signals, trigger readings). */
    get signalReadings(): ViewReadings;
    /**
     * Update FFT size and/or waveform history capacity in place. `fftSize` rounds and clamps to at least `32` and is
     * forwarded to `tap.setFftSize` when it changes; a changed `waveformHistorySeconds` clamps to at least `0.5` and
     * replaces the waveform ring with a fresh empty ring, discarding captured history. Non-finite values fall back to
     * the current values, and unchanged values are no-ops.
     */
    setAnalysis(options: {
        /** Requested FFT size in samples, rounded and clamped to at least `32`; forwarded to `tap.setFftSize` when it changes. Non-finite values keep the current size. Same semantics as `AnalyzerOptions.fftSize`. */
        fftSize?: number;
        /** Requested rolling waveform history capacity in seconds, clamped to at least `0.5`; a change recreates the waveform ring and discards captured history. Non-finite values keep the current setting. Same semantics as `AnalyzerOptions.waveformHistorySeconds`. */
        waveformHistorySeconds?: number;
    }): void;
    /** Replace the pre-analysis value (or clear it with `null`) and clear one-frame trigger history so crossings restart cleanly. */
    setPreAnalysis(pre: PreAnalysis | null): void;
    /**
     * Set the manual playhead in seconds, used only while no `PlaybackClock` is configured. Non-finite values fall
     * back to `0`, negative values clamp to `0`, and a jump larger than `0.5` seconds clears one-frame trigger state
     * so the next pull does not fire every event between the old and new positions.
     */
    setPlayhead(seconds: number): void;
    /** Set the manual playing flag used only while no `PlaybackClock` is configured; default is `true`. */
    setPlaying(playing: boolean): void;
    /** Replace the playback clock (or clear it with `null` to use manual playhead/playing) and clear one-frame trigger history. */
    setPlaybackClock(clock: PlaybackClock | null): void;
    /**
     * Get or create a memoized `AnalyzerView` for `spec` (default `DEFAULT_VIEW`). Specs are normalized and deduplicated
     * by their normalized descriptor key, so callers requesting the same resolved view share one instance. Each call
     * increments `refCount`; every call must be paired with `releaseView`.
     */
    view(spec?: SpectralView): AnalyzerView;
    /** Decrement a view's reference count (null/undefined are ignored) and drop it from the cache once no references remain. */
    releaseView(view: AnalyzerView | null | undefined): void;
    /**
     * Get or create a memoized `SignalHandle` for `ref` (keyed by the canonical `signalRefKey`, so equivalent refs
     * with omitted/empty/undefined-only params share one handle whose `ref` stays the first reference that created
     * it) and refresh its `value` with the current signal reading, computing it on demand if this pull has not cached
     * it yet.
     */
    signal(ref: SignalRef): SignalHandle;
    /**
     * Resolve the current value of a signal reference. Values are cached per canonical ref key until the next pull
     * clears the cache; triggers (`onset`/`beat`) are therefore one-shot per pull. Unknown names (including the retired
     * `beatPhase` without a custom signal) return `0`. Also refreshes a matching `SignalHandle.value` when one exists.
     */
    getSignal(ref: SignalRef): number;
    /**
     * Register a custom signal evaluated once per pull after built-ins. Custom signals evaluate in registration order,
     * so each sees earlier-registered signal values from the current pull and later-registered ones from the previous
     * frame via `context.signal`; `kind` and `dependsOn` are stored metadata and do not affect ordering. Throws when
     * `name` is empty, `compute` is not a function, or the name collides with a built-in or existing custom signal.
     * Returns an idempotent unregister function that removes the signal, its cached value and handle (only while the
     * same record is still registered).
     */
    registerSignal(definition: SignalDefinition): () => void;
    /**
     * Read the shared tap once per display frame, update all active views, ring buffer and signals.
     *
     * `nowSeconds` is the caller's display clock in seconds (used for `SignalContext.time` and the clamped `0..0.25` s
     * frame delta); calls within `0.5` ms of the previous timestamp are ignored. When a clock is configured it
     * updates playhead/playing, and a backward jump or forward jump larger than `max(0.5, dt * 4 + 0.25)` seconds
     * resets the rolling waveform ring. While playing, the newest `min(frame length, round(dt * sampleRate))` samples
     * are appended to the ring. Built-in and custom signals are cleared and recomputed; custom signals evaluate in
     * registration order with thrown or non-finite results coerced to `0`. No-op after `dispose()`.
     */
    pull(nowSeconds: number): void;
    /**
     * Resample the latest analyzer time-domain snapshot to `points` samples for one channel (`mix` default; `mid` and
     * `side` are derived as `(L + R) / 2` and `(L - R) / 2`). `points` defaults to `WAVEFORM_SAMPLES` (`1024`) and is
     * clamped to at least `2`. Output samples are finite and clamped `-1..1`; when no frame exists the buffer is
     * zero-filled. The returned array is reused per channel/point count; copy it if it must outlive the current layer
     * update.
     */
    waveformSnapshot(options?: WaveformSnapshotOptions): WaveformSnapshot;
    /**
     * Read the newest raw time-domain samples for one channel (`mix` default) at native sample rate, without
     * resampling. `seconds` defaults to `0.5` and is clamped to `0.001..10`; the buffer length is
     * `max(1, round(seconds * sampleRate))` and the returned `seconds` reports the effective rounded duration. Uses the
     * rolling waveform history when audio has been appended (zero-padding older unavailable history) and falls back
     * to the latest analyser snapshot otherwise; `mid`/`side` are derived when needed. Samples are finite and clamped
     * `-1..1`. The returned buffer is reused per channel/length key; copy it if it must outlive the current layer
     * update.
     */
    waveformRaw(options?: WaveformRawOptions): WaveformRaw;
    /**
     * Read a resampled window from the rolling waveform ring.
     *
     * With both `startTime` and `endTime` (absolute playback seconds) it reads that fixed segment, clamps `endTime`
     * to at least `startTime`, zeroes samples before track start (`time < 0`), reports `beatAligned: false`, and skips
     * beat/seconds resolution. Otherwise `beats` (when positive and a BPM is available from `options.preAnalysis ??`
     * analyzer pre-analysis) sets `seconds = beats * 60 / bpm` and `beatAligned: true`; failing that it uses
     * `seconds` (default `0.5`, minimum `0.01`) and `beatAligned: false`. `phase` (default `0`) shifts the window end
     * earlier by `phase * seconds`. `points` defaults to `1024` (minimum `2`). Missing/older ring history reads as
     * zero; the returned sample buffer is freshly allocated for each call.
     */
    waveformWindow(options?: WaveformWindowOptions): WaveformWindow;
    /**
     * Permanently dispose the analyzer: calls the tap's optional `dispose()`, clears registered views, signals,
     * caches and waveform history, and makes later `pull()` calls no-ops. Safe to call more than once.
     */
    dispose(): void;
}
