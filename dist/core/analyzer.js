// Shared analyzer: one audio tap, one transform configuration and one analysis pass per audio source, folded into
// cached per-layer views and named signals. This module is pure TypeScript and DOM-free: the browser audio tap is
// wired in render/audio.ts and passed in through the small AnalyzerTap interface.
import { DEFAULT_FFT_SIZE, DEFAULT_VIEW, DEFAULT_WAVEFORM_HISTORY_SECONDS, HISTORY_FRAMES, LOOKAHEAD_FRAMES, WAVEFORM_SAMPLES, bandEdges, energyOf, easeInto, mapBands, normalizeView, peaksInto, projectLookahead, pushHistory, resampleWaveform, smoothingTau, viewKey } from './bands.js';
import { computeLfoSignal } from './lfo.js';
import { BUILTIN_SIGNAL_NAMES } from './reactions.js';
import { WaveformRing } from './waveform.js';
function finite(value, fallback = 0) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function clamp01(value) {
    return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}
function finiteBound(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}
/** Resolve the signal name from a typed `SignalRef` (shorthand string or object form) without reading params. */
export function signalRefName(ref) {
    return typeof ref === 'string' ? ref : ref.name;
}
/**
 * Canonical cache/dedup key for a signal reference. Shorthand strings and object refs whose params are omitted,
 * `null`, non-object, empty, or serialize to `{}` (for example `{ minHz: undefined }`) all reduce to the bare name,
 * so `'energy'`, `{ name: 'energy' }`, `{ name: 'energy', params: {} }` and
 * `{ name: 'energy', params: { minHz: undefined } }` share one key. Object refs with non-empty params keep
 * `<name>:<JSON.stringify(params)>` with original key order preserved (keys are not sorted). Equivalent refs share
 * one cached value, one `SignalHandle` and one trigger previous-crossing state.
 */
export function signalRefKey(ref) {
    if (typeof ref === 'string')
        return ref;
    const params = ref.params;
    if (typeof params !== 'object' || params === null)
        return ref.name;
    const serialized = JSON.stringify(params);
    if (!serialized || serialized === '{}')
        return ref.name;
    return `${ref.name}:${serialized}`;
}
const BUILTIN_SIGNALS = new Set(BUILTIN_SIGNAL_NAMES);
function createReadings(bandCount) {
    const bands = new Float32Array(bandCount);
    return {
        bands,
        mix: bands,
        left: new Float32Array(bandCount),
        right: new Float32Array(bandCount),
        side: new Float32Array(bandCount),
        peaks: new Float32Array(bandCount),
        history: new Float32Array(HISTORY_FRAMES * bandCount),
        lookahead: new Float32Array(LOOKAHEAD_FRAMES * bandCount),
        bandCount,
        minHz: DEFAULT_VIEW.minHz,
        maxHz: DEFAULT_VIEW.maxHz,
        energy: 0
    };
}
/**
 * One memoized layer view of the shared spectrum. Created and shared by `Analyzer.view(spec)` using a normalized
 * descriptor key; each active reference increments `refCount` and `Analyzer.releaseView` decrements it. Readings are
 * recomputed in place on every analyzer pull.
 */
export class AnalyzerView {
    /** Normalized view descriptor cache key (`viewKey` of `spec`); identifies views shared across layers. */
    key;
    /** Fully normalized spectral view parameters (resolved defaults and clamped values) used to fold the shared spectrum. */
    spec;
    /** Active reference count; starts at `1`, increments on each `Analyzer.view` hit and drops when released; the view is discarded from the analyzer cache at `<= 0`. */
    refCount = 1;
    #readings;
    #mixScratch;
    #leftScratch;
    #rightScratch;
    #sideScratch;
    /**
     * Create a view for normalized `spec` under its cache `key` (normally built by `Analyzer.view`), allocating the
     * reading and scratch buffers for its initial band count (`refCount` starts at `1`).
     */
    constructor(key, spec) {
        this.key = key;
        this.spec = spec;
        const count = Math.max(1, specCountFor(spec));
        this.#readings = createReadings(count);
        this.#mixScratch = new Float32Array(count);
        this.#leftScratch = new Float32Array(count);
        this.#rightScratch = new Float32Array(count);
        this.#sideScratch = new Float32Array(count);
    }
    /** Current folded readings for this view; the object and its arrays are reused across pulls (length may change when the FFT size changes). */
    get readings() {
        return this.#readings;
    }
    /**
     * Fold one shared spectrum frame into this view: map weighted dB spectra into log/octave/discrete bands, derive
     * side bands, apply time-based smoothing, update peaks, energy, band bounds, history and lookahead. Reallocates
     * buffers when the resolved band count changes with sample rate/FFT size.
     */
    update(mixDb, leftDb, rightDb, sampleRate, fftSize, dt) {
        const expected = Math.max(1, bandEdges(this.spec, sampleRate, fftSize).length - 1);
        if (this.#readings.bandCount !== expected) {
            this.#readings = createReadings(expected);
            this.#mixScratch = new Float32Array(expected);
            this.#leftScratch = new Float32Array(expected);
            this.#rightScratch = new Float32Array(expected);
            this.#sideScratch = new Float32Array(expected);
        }
        const readings = this.#readings;
        const nextMix = mapBands(mixDb, sampleRate, this.spec, this.#mixScratch);
        const nextLeft = mapBands(leftDb, sampleRate, this.spec, this.#leftScratch);
        const nextRight = mapBands(rightDb, sampleRate, this.spec, this.#rightScratch);
        const leftEnergy = energyOf(nextLeft);
        const rightEnergy = energyOf(nextRight);
        if (leftEnergy === 0 || rightEnergy === 0) {
            const only = leftEnergy > 0 ? nextLeft : nextRight;
            nextLeft.set(only);
            nextRight.set(only);
        }
        const nextSide = this.#sideScratch;
        for (let i = 0; i < expected; i += 1) {
            nextSide[i] = Math.abs(nextLeft[i] - nextRight[i]) / 2;
        }
        const tau = smoothingTau(this.spec.smoothing);
        if (dt > 0) {
            easeInto(readings.bands, nextMix, dt, tau);
            easeInto(readings.left, nextLeft, dt, tau);
            easeInto(readings.right, nextRight, dt, tau);
            easeInto(readings.side, nextSide, dt, tau);
        }
        else if (readings.energy === 0) {
            readings.bands.set(nextMix);
            readings.left.set(nextLeft);
            readings.right.set(nextRight);
            readings.side.set(nextSide);
        }
        peaksInto(readings.peaks, readings.bands, this.spec.peakGravity, dt);
        readings.energy = clamp01(energyOf(readings.bands));
        readings.bandCount = expected;
        readings.minHz = this.spec.minHz;
        readings.maxHz = Math.min(this.spec.maxHz, sampleRate / 2);
        pushHistory(readings.history, readings.bands);
        readings.lookahead = projectLookahead(readings.history, expected, readings.lookahead);
    }
}
/**
 * Initial per-view buffer allocation estimate for a normalized view (not an exact per-view band count). Numeric
 * counts match `bandSpecCount`; `'discrete'` uses a fixed `128`-band estimate; octave specs use the nominal
 * fixed-ratio count from `minHz` to 22 kHz capped at `1024`, ignoring `maxHz`, sample rate and FFT size.
 * `AnalyzerView.update` computes the exact count from `bandEdges(...).length - 1` and reallocates on pull when it
 * differs.
 */
function specCountFor(spec) {
    if (typeof spec.bands === 'number')
        return spec.bands;
    if (spec.bands === 'discrete')
        return 128;
    const ratio = Math.pow(2, 1 / spec.bands.perOctave);
    return Math.min(1024, Math.max(1, Math.ceil(Math.log(22000 / Math.max(1, spec.minHz)) / Math.log(ratio))));
}
/**
 * Shared analyzer for one audio source: reads an `AnalyzerTap` once per pull, folds the shared spectrum into
 * memoized per-layer `AnalyzerView`s, owns the rolling time-domain waveform ring and resolves built-in and
 * registered signals. Pure TypeScript and DOM-free; browser taps and media helpers live in render.
 */
export class Analyzer {
    #tap;
    #views = new Map();
    #signalView;
    #signalViewSpec = normalizeView(DEFAULT_VIEW);
    #waveformRing;
    #waveformHistorySeconds;
    #fftSize;
    #preAnalysis = null;
    #clock = null;
    #manualPlayhead = 0;
    #manualPlaying = true;
    #playhead = 0;
    #lastPlayhead = null;
    #playing = true;
    #lastPullNow = null;
    #lastDt = 0;
    #frameCount = 0;
    #signalCache = new Map();
    #signalHandles = new Map();
    #customSignals = new Map();
    #triggerPrevious = new Map();
    #lastFrame = null;
    #snapshotCache = new Map();
    #rawCache = new Map();
    #disposed = false;
    /**
     * Create an analyzer around `tap`. Options are resolved with tolerant fallbacks: `fftSize` rounds and clamps to at
     * least `32` (defaulting to `tap.fftSize` or `16384`), `waveformHistorySeconds` clamps to at least `0.5` (default
     * `2.5`), and `clock`/`preAnalysis` default to `null` (manual playhead/playing).
     */
    constructor(tap, options = {}) {
        this.#tap = tap;
        this.#fftSize = Math.max(32, Math.round(finite(options.fftSize, tap.fftSize || DEFAULT_FFT_SIZE)));
        this.#waveformHistorySeconds = Math.max(0.5, finite(options.waveformHistorySeconds, DEFAULT_WAVEFORM_HISTORY_SECONDS));
        this.#waveformRing = new WaveformRing(tap.sampleRate, this.#waveformHistorySeconds);
        this.#clock = options.clock ?? null;
        this.#preAnalysis = options.preAnalysis ?? null;
        this.#signalView = new AnalyzerView('signal', this.#signalViewSpec);
    }
    /** Source sample rate in Hz reported by the tap. */
    get sampleRate() {
        return this.#tap.sampleRate;
    }
    /** Current FFT size in samples used for views and signals (also updated from each raw frame's `fftSize`). */
    get fftSize() {
        return this.#fftSize;
    }
    /** Requested waveform ring history duration in seconds (minimum `0.5`); actual ring capacity is `capacity / sampleRate` and may be larger. */
    get waveformHistorySeconds() {
        return this.#waveformHistorySeconds;
    }
    /** Current pre-analysis object or `null`. */
    get preAnalysis() {
        return this.#preAnalysis;
    }
    /** Current playhead position in seconds, updated from the playback clock or manual `setPlayhead` on each pull. */
    get playhead() {
        return this.#playhead;
    }
    /** Whether transport playback is currently active (from the clock or manual `setPlaying`). */
    get playing() {
        return this.#playing;
    }
    /** Number of actual pulls completed (increments only when a pull is not skipped as a duplicate timestamp). */
    get frameCount() {
        return this.#frameCount;
    }
    /** Default-view `ViewReadings` backing the built-in signals (`energy` including its optional bounds, stereo signals, trigger readings). */
    get signalReadings() {
        return this.#signalView.readings;
    }
    /**
     * Update FFT size and/or waveform history capacity in place. `fftSize` rounds and clamps to at least `32` and is
     * forwarded to `tap.setFftSize` when it changes; a changed `waveformHistorySeconds` clamps to at least `0.5` and
     * replaces the waveform ring with a fresh empty ring, discarding captured history. Non-finite values fall back to
     * the current values, and unchanged values are no-ops.
     */
    setAnalysis(options) {
        if (options.fftSize !== undefined) {
            const size = Math.max(32, Math.round(finite(options.fftSize, this.#fftSize)));
            if (size !== this.#fftSize) {
                this.#fftSize = size;
                this.#tap.setFftSize?.(size);
            }
        }
        if (options.waveformHistorySeconds !== undefined) {
            const seconds = Math.max(0.5, finite(options.waveformHistorySeconds, this.#waveformHistorySeconds));
            if (seconds !== this.#waveformHistorySeconds) {
                this.#waveformHistorySeconds = seconds;
                this.#waveformRing = new WaveformRing(this.#tap.sampleRate, seconds);
            }
        }
    }
    /** Replace the pre-analysis value (or clear it with `null`) and clear one-frame trigger history so crossings restart cleanly. */
    setPreAnalysis(pre) {
        this.#preAnalysis = pre;
        this.#triggerPrevious.clear();
    }
    /**
     * Set the manual playhead in seconds, used only while no `PlaybackClock` is configured. Non-finite values fall
     * back to `0`, negative values clamp to `0`, and a jump larger than `0.5` seconds clears one-frame trigger state
     * so the next pull does not fire every event between the old and new positions.
     */
    setPlayhead(seconds) {
        const next = finite(seconds, 0);
        if (Math.abs(next - this.#manualPlayhead) > 0.5)
            this.#triggerPrevious.clear();
        this.#manualPlayhead = Math.max(0, next);
    }
    /** Set the manual playing flag used only while no `PlaybackClock` is configured; default is `true`. */
    setPlaying(playing) {
        this.#manualPlaying = playing;
    }
    /** Replace the playback clock (or clear it with `null` to use manual playhead/playing) and clear one-frame trigger history. */
    setPlaybackClock(clock) {
        this.#clock = clock;
        this.#triggerPrevious.clear();
    }
    /**
     * Get or create a memoized `AnalyzerView` for `spec` (default `DEFAULT_VIEW`). Specs are normalized and deduplicated
     * by their normalized descriptor key, so callers requesting the same resolved view share one instance. Each call
     * increments `refCount`; every call must be paired with `releaseView`.
     */
    view(spec = DEFAULT_VIEW) {
        const normalized = normalizeView(spec);
        const key = viewKey(normalized);
        let view = this.#views.get(key);
        if (!view) {
            view = new AnalyzerView(key, normalized);
            this.#views.set(key, view);
        }
        else {
            view.refCount += 1;
        }
        return view;
    }
    /** Decrement a view's reference count (null/undefined are ignored) and drop it from the cache once no references remain. */
    releaseView(view) {
        if (!view)
            return;
        view.refCount -= 1;
        if (view.refCount <= 0)
            this.#views.delete(view.key);
    }
    /**
     * Get or create a memoized `SignalHandle` for `ref` (keyed by the canonical `signalRefKey`, so equivalent refs
     * with omitted/empty/undefined-only params share one handle whose `ref` stays the first reference that created
     * it) and refresh its `value` with the current signal reading, computing it on demand if this pull has not cached
     * it yet.
     */
    signal(ref) {
        const key = signalRefKey(ref);
        let handle = this.#signalHandles.get(key);
        if (!handle) {
            handle = { name: signalRefName(ref), ref, value: 0 };
            this.#signalHandles.set(key, handle);
        }
        handle.value = this.getSignal(ref);
        return handle;
    }
    /**
     * Resolve the current value of a signal reference. Values are cached per canonical ref key until the next pull
     * clears the cache; triggers (`onset`/`beat`) are therefore one-shot per pull. Unknown names (including the retired
     * `beatPhase` without a custom signal) return `0`. Also refreshes a matching `SignalHandle.value` when one exists.
     */
    getSignal(ref) {
        const key = signalRefKey(ref);
        const cached = this.#signalCache.get(key);
        if (cached !== undefined)
            return cached;
        const value = this.#computeSignal(ref, key);
        this.#signalCache.set(key, value);
        const handle = this.#signalHandles.get(key);
        if (handle)
            handle.value = value;
        return value;
    }
    /**
     * Register a custom signal evaluated once per pull after built-ins. Custom signals evaluate in registration order,
     * so each sees earlier-registered signal values from the current pull and later-registered ones from the previous
     * frame via `context.signal`; `kind` and `dependsOn` are stored metadata and do not affect ordering. Throws when
     * `name` is empty, `compute` is not a function, or the name collides with a built-in or existing custom signal.
     * Returns an idempotent unregister function that removes the signal, its cached value and handle (only while the
     * same record is still registered).
     */
    registerSignal(definition) {
        if (!definition || typeof definition.name !== 'string' || definition.name.length === 0) {
            throw new Error('Signal definition needs a non-empty name');
        }
        if (typeof definition.compute !== 'function') {
            throw new Error(`Signal ${definition.name} needs a compute function`);
        }
        if (BUILTIN_SIGNALS.has(definition.name) || this.#customSignals.has(definition.name)) {
            throw new Error(`Signal "${definition.name}" is already registered`);
        }
        const record = { ...definition, value: 0 };
        this.#customSignals.set(definition.name, record);
        return () => {
            if (this.#customSignals.get(definition.name) === record) {
                this.#customSignals.delete(definition.name);
                this.#signalHandles.delete(definition.name);
                this.#signalCache.delete(definition.name);
            }
        };
    }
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
    pull(nowSeconds) {
        if (this.#disposed)
            return;
        const now = finite(nowSeconds, 0);
        if (this.#lastPullNow !== null && Math.abs(now - this.#lastPullNow) < 0.0005)
            return;
        const dt = this.#lastPullNow === null ? 0 : Math.min(0.25, Math.max(0, now - this.#lastPullNow));
        this.#lastPullNow = now;
        this.#lastDt = dt;
        if (this.#clock) {
            this.#playhead = Math.max(0, finite(this.#clock.time(), this.#playhead));
            this.#playing = Boolean(this.#clock.playing());
        }
        else {
            this.#playhead = this.#manualPlayhead;
            this.#playing = this.#manualPlaying;
        }
        // A seek/restart makes the rolling waveform history discontinuous; drop stale samples before appending.
        if (this.#lastPlayhead !== null) {
            const jump = this.#playhead - this.#lastPlayhead;
            const forwardTolerance = Math.max(0.5, dt * 4 + 0.25);
            if (jump < -1e-3 || jump > forwardTolerance)
                this.#waveformRing.reset();
        }
        this.#lastPlayhead = this.#playhead;
        const raw = this.#tap.read();
        this.#lastFrame = raw;
        const sampleRate = Math.max(1, finite(raw.sampleRate, this.#tap.sampleRate));
        const fftSize = Math.max(32, Math.round(finite(raw.fftSize, this.#fftSize)));
        this.#fftSize = fftSize;
        this.#signalView.update(raw.mixDb, raw.leftDb, raw.rightDb, sampleRate, fftSize, dt);
        for (const view of this.#views.values()) {
            view.update(raw.mixDb, raw.leftDb, raw.rightDb, sampleRate, fftSize, dt);
        }
        if (this.#playing && dt > 0) {
            const count = Math.min(raw.mixWave.length, Math.round(dt * sampleRate));
            if (count > 0) {
                this.#waveformRing.append([raw.mixWave, raw.leftWave, raw.rightWave], count);
            }
        }
        this.#signalCache.clear();
        this.#frameCount += 1;
        // Evaluate custom signals after built-ins are queryable; dependencies resolve through getSignal.
        for (const definition of this.#customSignals.values()) {
            const context = this.#signalContextFor(dt);
            let value;
            try {
                value = finite(definition.compute(context), 0);
            }
            catch {
                value = 0;
            }
            definition.value = value;
            this.#signalCache.set(definition.name, value);
            const handle = this.#signalHandles.get(definition.name);
            if (handle)
                handle.value = value;
        }
    }
    #signalContextFor(dt) {
        return {
            time: this.#lastPullNow ?? 0,
            dt,
            playhead: this.#playhead,
            playing: this.#playing,
            readings: this.#signalView.readings,
            preAnalysis: this.#preAnalysis,
            signal: (ref) => this.getSignal(ref)
        };
    }
    #computeSignal(ref, key) {
        const name = signalRefName(ref);
        const pre = this.#preAnalysis;
        const beat = pre?.beat;
        const bpm = finite(beat?.bpm, 0);
        const offset = finite(beat?.offset, 0);
        const playhead = this.#playhead;
        const dt = this.#lastDt;
        switch (name) {
            case 'energy': {
                const params = typeof ref === 'string' ? undefined : ref.params;
                const bounds = typeof params === 'object' && params !== null
                    ? params
                    : undefined;
                const minHz = finiteBound(bounds?.minHz);
                const maxHz = finiteBound(bounds?.maxHz);
                if (minHz === undefined && maxHz === undefined) {
                    return clamp01(this.#signalView.readings.energy);
                }
                return this.#energyInRange(minHz ?? 20, maxHz ?? 20000);
            }
            case 'bpm':
                return Math.max(0, bpm);
            case 'lfo': {
                const params = typeof ref === 'string' ? undefined : ref.params;
                return computeLfoSignal(params, { playhead, offset, bpm });
            }
            case 'onset': {
                const onsets = pre?.onsets ?? [];
                return this.#crossed(key, onsets.map((onset) => onset.time), playhead, dt);
            }
            case 'beat': {
                const beats = beat && Array.isArray(beat.beats) && beat.beats.length > 0
                    ? beat.beats
                    : this.#gridBeats(playhead, dt);
                return this.#crossed(key, beats, playhead, dt);
            }
            case 'waveformPeak': {
                const samples = this.#lastFrame?.mixWave;
                if (!samples)
                    return 0;
                let peak = 0;
                for (let i = 0; i < samples.length; i += 1) {
                    const value = Math.abs(samples[i]);
                    if (value > peak)
                        peak = value;
                }
                return clamp01(peak);
            }
            case 'stereoCorrelation':
                return this.#correlation();
            case 'sideEnergy':
                return clamp01(energyOf(this.#signalView.readings.side));
            case 'width': {
                const side = energyOf(this.#signalView.readings.side);
                const mid = this.#signalView.readings.energy;
                const total = side + mid;
                return total > 0 ? clamp01(side / total) : 0;
            }
            case 'balance':
                return this.#balance();
            default: {
                const custom = this.#customSignals.get(name);
                if (custom)
                    return finite(custom.value, 0);
                const handle = this.#signalHandles.get(key);
                return handle ? finite(handle.value, 0) : 0;
            }
        }
    }
    /**
     * RMS of the default signal view's bands covering `minHz..maxHz` Hz, clamped to `0..1`. Bounds map through
     * log-frequency positions in the analyzer's default signal view (independent of any layer view), reversed bounds
     * are treated as a range between them, and ranges outside the view clamp to the nearest edge band rather than
     * returning `0`.
     */
    #energyInRange(minHz, maxHz) {
        const readings = this.#signalView.readings;
        const width = readings.bandCount;
        if (width <= 0)
            return 0;
        const low = Math.max(0, Math.min(minHz, maxHz));
        const high = Math.max(low, Math.max(minHz, maxHz));
        const spec = this.#signalView.spec;
        const top = Math.min(spec.maxHz, this.#tap.sampleRate / 2);
        const span = Math.log(Math.max(1.0001, top) / spec.minHz);
        const startPos = span > 0 ? Math.log(Math.max(spec.minHz, low) / spec.minHz) / span : 0;
        const endPos = span > 0 ? Math.log(Math.min(top, high) / spec.minHz) / span : 1;
        const start = Math.max(0, Math.min(width - 1, Math.floor(startPos * (width - 1))));
        const end = Math.max(start, Math.min(width - 1, Math.ceil(endPos * (width - 1))));
        let sum = 0;
        let count = 0;
        for (let i = start; i <= end; i += 1) {
            const value = readings.bands[i];
            sum += value * value;
            count += 1;
        }
        return count > 0 ? clamp01(Math.sqrt(sum / count)) : 0;
    }
    #crossed(key, times, playhead, dt) {
        if (!this.#playing) {
            this.#triggerPrevious.set(key, playhead);
            return 0;
        }
        const previous = this.#triggerPrevious.get(key);
        this.#triggerPrevious.set(key, playhead);
        if (previous === undefined) {
            // First observation: allow an event right at the current position (within one frame) to fire.
            const window = Math.max(dt, 0.02);
            for (let i = 0; i < times.length; i += 1) {
                const t = times[i];
                if (t <= playhead && t >= playhead - window)
                    return 1;
            }
            return 0;
        }
        if (playhead < previous - 0.001)
            return 0;
        const low = previous;
        const high = playhead;
        for (let i = 0; i < times.length; i += 1) {
            const t = times[i];
            if (t > low && t <= high)
                return 1;
        }
        return 0;
    }
    #gridBeats(playhead, dt) {
        const bpm = finite(this.#preAnalysis?.beat?.bpm, 0);
        if (bpm <= 0)
            return [];
        const interval = 60 / bpm;
        const offset = finite(this.#preAnalysis?.beat?.offset, 0);
        const start = Math.max(0, Math.floor((playhead - Math.max(dt, 0.02) - offset) / interval));
        const end = Math.ceil((playhead - offset) / interval) + 1;
        const out = [];
        for (let k = start; k <= end; k += 1) {
            const time = offset + k * interval;
            if (time >= 0)
                out.push(time);
        }
        return out;
    }
    #correlation() {
        const raw = this.#lastFrame;
        if (!raw)
            return 0;
        const left = raw.leftWave;
        const right = raw.rightWave;
        const length = Math.min(left.length, right.length, 4096);
        if (length === 0)
            return 0;
        let sumLR = 0;
        let sumL = 0;
        let sumR = 0;
        const offset = left.length - length;
        const rightOffset = right.length - length;
        for (let i = 0; i < length; i += 1) {
            const l = finite(left[offset + i]);
            const r = finite(right[rightOffset + i]);
            sumLR += l * r;
            sumL += l * l;
            sumR += r * r;
        }
        if (sumL <= 1e-12 && sumR <= 1e-12)
            return 0;
        if (sumL <= 1e-12 || sumR <= 1e-12)
            return 1;
        const denom = Math.sqrt(sumL * sumR);
        return Math.max(-1, Math.min(1, sumLR / denom));
    }
    #balance() {
        const left = this.#signalView.readings.left;
        const right = this.#signalView.readings.right;
        const l = energyOf(left);
        const r = energyOf(right);
        const total = l + r;
        return total > 0 ? Math.max(-1, Math.min(1, (r - l) / total)) : 0;
    }
    /**
     * Resample the latest analyzer time-domain snapshot to `points` samples for one channel (`mix` default; `mid` and
     * `side` are derived as `(L + R) / 2` and `(L - R) / 2`). `points` defaults to `WAVEFORM_SAMPLES` (`1024`) and is
     * clamped to at least `2`. Output samples are finite and clamped `-1..1`; when no frame exists the buffer is
     * zero-filled. The returned array is reused per channel/point count; copy it if it must outlive the current layer
     * update.
     */
    waveformSnapshot(options = {}) {
        const channel = options.channel ?? 'mix';
        const points = Math.max(2, Math.floor(finite(options.points, WAVEFORM_SAMPLES)));
        const key = `${channel}:${points}`;
        let target = this.#snapshotCache.get(key);
        if (!target || target.length !== points) {
            target = new Float32Array(points);
            this.#snapshotCache.set(key, target);
        }
        const frame = this.#lastFrame;
        let source = null;
        if (frame) {
            if (channel === 'mix')
                source = frame.mixWave;
            else if (channel === 'left')
                source = frame.leftWave;
            else if (channel === 'right')
                source = frame.rightWave;
        }
        if (source && source.length > 0) {
            resampleWaveform(source, points, target);
        }
        else if (frame && (channel === 'mid' || channel === 'side')) {
            const left = frame.leftWave;
            const right = frame.rightWave;
            const length = Math.max(left.length, right.length);
            const stride = length / points;
            const sign = channel === 'mid' ? 1 : -1;
            for (let i = 0; i < points; i += 1) {
                const index = Math.min(Math.max(0, length - 1), Math.floor(i * stride));
                const value = ((left[index] ?? 0) + sign * (right[index] ?? 0)) * 0.5;
                target[i] = Number.isFinite(value) ? Math.min(1, Math.max(-1, value)) : 0;
            }
        }
        else {
            target.fill(0);
        }
        const samples = target;
        return { samples, sampleRate: this.#tap.sampleRate, channel, points };
    }
    /**
     * Read the newest raw time-domain samples for one channel (`mix` default) at native sample rate, without
     * resampling. `seconds` defaults to `0.5` and is clamped to `0.001..10`; the buffer length is
     * `max(1, round(seconds * sampleRate))` and the returned `seconds` reports the effective rounded duration. Uses the
     * rolling waveform history when audio has been appended (zero-padding older unavailable history) and falls back
     * to the latest analyser snapshot otherwise; `mid`/`side` are derived when needed. Samples are finite and clamped
     * `-1..1`. The returned buffer is reused per channel/length key; copy it if it must outlive the current layer
     * update.
     */
    waveformRaw(options = {}) {
        const channel = options.channel ?? 'mix';
        const sampleRate = Math.max(1, finite(this.#tap.sampleRate, 48000));
        const seconds = Math.min(10, Math.max(0.001, finite(options.seconds, 0.5)));
        const length = Math.max(1, Math.round(seconds * sampleRate));
        const key = `${channel}:${length}`;
        let target = this.#rawCache.get(key);
        if (!target || target.length !== length) {
            target = new Float32Array(length);
            this.#rawCache.set(key, target);
        }
        if (this.#waveformRing.filled > 0) {
            const raw = this.#waveformRing.readRaw(channel, seconds, this.#waveformRing.capacity >= length ? target : undefined);
            if (raw !== target) {
                target.fill(0);
                const copy = Math.min(target.length, raw.length);
                const dest = target.length - copy;
                const src = raw.length - copy;
                for (let i = 0; i < copy; i += 1)
                    target[dest + i] = raw[src + i] ?? 0;
            }
        }
        else {
            target.fill(0);
            const frame = this.#lastFrame;
            if (frame) {
                const copy = channel === 'mix'
                    ? Math.min(target.length, frame.mixWave.length)
                    : channel === 'left'
                        ? Math.min(target.length, frame.leftWave.length)
                        : channel === 'right'
                            ? Math.min(target.length, frame.rightWave.length)
                            : Math.min(target.length, Math.min(frame.leftWave.length, frame.rightWave.length));
                const dest = target.length - copy;
                for (let i = 0; i < copy; i += 1) {
                    let value;
                    if (channel === 'mix') {
                        value = frame.mixWave[frame.mixWave.length - copy + i] ?? 0;
                    }
                    else if (channel === 'left') {
                        value = frame.leftWave[frame.leftWave.length - copy + i] ?? 0;
                    }
                    else if (channel === 'right') {
                        value = frame.rightWave[frame.rightWave.length - copy + i] ?? 0;
                    }
                    else {
                        const left = frame.leftWave[frame.leftWave.length - copy + i] ?? 0;
                        const right = frame.rightWave[frame.rightWave.length - copy + i] ?? 0;
                        value = channel === 'mid' ? (left + right) * 0.5 : (left - right) * 0.5;
                    }
                    target[dest + i] =
                        typeof value === 'number' && Number.isFinite(value)
                            ? Math.min(1, Math.max(-1, value))
                            : 0;
                }
            }
        }
        return { samples: target, sampleRate, channel, seconds: target.length / sampleRate };
    }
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
    waveformWindow(options = {}) {
        const points = Math.max(2, Math.floor(finite(options.points, 1024)));
        const channel = options.channel ?? 'mix';
        const historySeconds = this.#waveformRing.historySeconds;
        // Explicit absolute segment read used by beat-locked layers for fixed phase coordinates.
        if (options.startTime !== undefined && options.endTime !== undefined) {
            const startTime = finite(options.startTime, 0);
            const endTime = Math.max(startTime, finite(options.endTime, startTime));
            const seconds = endTime - startTime;
            const samples = this.#waveformRing.readRange(channel, {
                startAge: this.#playhead - startTime,
                endAge: this.#playhead - endTime,
                points
            });
            if (startTime < 0) {
                if (seconds <= 0) {
                    samples.fill(0);
                }
                else {
                    const denominator = Math.max(1, points - 1);
                    for (let i = 0; i < points; i += 1) {
                        const time = startTime + seconds * (i / denominator);
                        if (time < 0)
                            samples[i] = 0;
                    }
                }
            }
            return {
                samples,
                sampleRate: this.#waveformRing.sampleRate,
                seconds,
                startTime,
                endTime,
                beatAligned: false,
                playhead: this.#playhead,
                historySeconds
            };
        }
        const pre = options.preAnalysis !== undefined ? options.preAnalysis : this.#preAnalysis;
        const bpm = finite(pre?.beat?.bpm, 0);
        const requestedBeats = options.beats;
        const beatAligned = requestedBeats !== undefined && requestedBeats > 0 && bpm > 0;
        const seconds = beatAligned
            ? (requestedBeats * 60) / bpm
            : Math.max(0.01, finite(options.seconds, 0.5));
        const samples = this.#waveformRing.read(channel, seconds, points);
        const phaseShift = finite(options.phase, 0) * seconds;
        const endTime = this.#playhead - phaseShift;
        return {
            samples,
            sampleRate: this.#waveformRing.sampleRate,
            seconds,
            startTime: endTime - seconds,
            endTime,
            beatAligned,
            playhead: this.#playhead,
            historySeconds
        };
    }
    /**
     * Permanently dispose the analyzer: calls the tap's optional `dispose()`, clears registered views, signals,
     * caches and waveform history, and makes later `pull()` calls no-ops. Safe to call more than once.
     */
    dispose() {
        if (this.#disposed)
            return;
        this.#disposed = true;
        this.#views.clear();
        this.#tap.dispose?.();
        this.#waveformRing.reset();
        this.#customSignals.clear();
        this.#signalHandles.clear();
        this.#signalCache.clear();
        this.#triggerPrevious.clear();
        this.#snapshotCache.clear();
        this.#rawCache.clear();
    }
}
