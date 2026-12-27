/** Supported frequency-weighting curve names: A, B, C, D, ITU-R 468-style and unweighted `none`. */
export declare const VIEW_WEIGHTINGS: readonly ["a", "b", "c", "d", "468", "none"];
/** A frequency-weighting curve applied per FFT bin before band folding; `'a'` is the default view weighting and `'none'` applies 0 dB across the spectrum. */
export type Weighting = (typeof VIEW_WEIGHTINGS)[number];
/**
 * Fixed-ratio octave-band specification: edges start at `minHz` and multiply by `2^(1 / perOctave)` until the
 * effective top frequency, with the final edge clamped to that top.
 */
export type OctaveBands = {
    /** Discriminator selecting octave-spaced bands rather than a numeric count or discrete FFT bins. */
    mode: 'octaves';
    /** Bands per octave. Normalized by rounding and clamping to `1..48`; defaults to `12` when omitted or non-finite. */
    perOctave: number;
};
/**
 * Band layout of a spectral view: a numeric band count, `'discrete'` for one band per FFT bin, or fixed-ratio
 * `OctaveBands`.
 */
export type BandSpec = number | 'discrete' | OctaveBands;
/**
 * Input spectral view describing how the shared spectrum is folded for a layer or signal. Every field is optional and
 * normalized by `normalizeView` with tolerant fallbacks and clamping; resolved values live in `NormalizedView`.
 */
export type SpectralView = {
    /** Lower band edge in Hz. Default `20`; clamped to `1..22000`. */
    minHz?: number;
    /** Upper band edge in Hz. Default `20000`; clamped to `minHz + 1 .. 24000` and effectively limited to Nyquist (`sampleRate / 2`) when folding. */
    maxHz?: number;
    /** Band layout. Default `128`; numeric counts round and clamp to `1..512` as log-spaced bands, `'discrete'` uses one band per FFT bin, and octave mode uses `perOctave` bands per octave. Invalid input falls back to `128`. */
    bands?: BandSpec;
    /** Frequency-weighting curve applied per FFT bin before peak-in-band aggregation. Default `'a'`; unknown values fall back to `'a'`. */
    weighting?: Weighting;
    /** Spectral tilt in dB per octave around `TILT_PIVOT_HZ` (`1000` Hz), applied to each band centre. Default `0`; clamped to `-24..24`. Positive values boost highs and attenuate lows. */
    tiltDbPerOctave?: number;
    /** Lower dB floor mapped to band value `0`. Default `-80`; clamped to `-160..-20`. */
    floorDb?: number;
    /** Upper dB ceiling mapped to band value `1` before `scaling`. Default `-10`; clamped to `floorDb + 1 .. 20`. */
    ceilingDb?: number;
    /**
     * Temporal smoothing: a number is an exponential coefficient at a 60 fps reference, clamped to `0..0.95` (default
     * `0.5`, `0` disables); `{ tauSeconds }` converts a time constant in seconds to the equivalent coefficient via
     * `1 - exp(-1 / (60 * tauSeconds))` (tau `<= 0` or non-finite disables smoothing).
     */
    smoothing?: number | {
        /** Exponential smoothing time constant in seconds. Values `<= 0` or non-finite disable smoothing (coefficient `0`); positive values convert via `1 - exp(-1 / (60 * tauSeconds))` clamped to `0..0.95` at the 60 fps reference. */
        tauSeconds: number;
    };
    /** Peak-hold fall rate: peaks rise instantly to the band value and fall by `peakGravity * 0.033` per second. Default `3.8`; clamped to `0..50`, where `0` holds peaks without decay. */
    peakGravity?: number;
    /** Output multiplier applied after dB normalization, before the final `0..1` clamp. Default `1`; clamped to `0..16`; values above `1` saturate/clip. */
    scaling?: number;
};
/**
 * Fully resolved spectral view: identical semantics to `SpectralView` with every default and clamp applied and
 * `smoothing` reduced to the per-frame numeric coefficient. Stored on `AnalyzerView.spec` and cached in
 * `Analyzer.view`.
 */
export type NormalizedView = {
    /** Resolved lower edge in Hz, clamped `1..22000`. */
    minHz: number;
    /** Resolved upper edge in Hz, clamped above `minHz` up to `24000` (Nyquist limits it further at fold time). */
    maxHz: number;
    /** Resolved band layout (`BandSpec` with numeric counts `1..512` and octave `perOctave` `1..48`). */
    bands: BandSpec;
    /** Resolved weighting curve. */
    weighting: Weighting;
    /** Resolved tilt in dB per octave, clamped `-24..24`. */
    tiltDbPerOctave: number;
    /** Resolved dB floor, clamped `-160..-20`. */
    floorDb: number;
    /** Resolved dB ceiling, clamped `floorDb + 1 .. 20`. */
    ceilingDb: number;
    /** Resolved smoothing coefficient at 60 fps, clamped `0..0.95` (`0` is instant). */
    smoothing: number;
    /** Resolved peak gravity, clamped `0..50`. */
    peakGravity: number;
    /** Resolved output scaling multiplier, clamped `0..16`. */
    scaling: number;
};
/** Maximum normalized numeric band count (`512`); larger requests clamp to this value. */
export declare const MAX_BANDS = 512;
/** Default number of resampled points returned by `waveformSnapshot` (`1024`). */
export declare const WAVEFORM_SAMPLES = 1024;
/** Number of band frames stored in `ViewReadings.history` (`32`). */
export declare const HISTORY_FRAMES = 32;
/** Number of projected frames stored in `ViewReadings.lookahead` (`8`). */
export declare const LOOKAHEAD_FRAMES = 8;
/** Native Web Audio FFT sizes (`2048` to `32768`) used by browser taps; the core analyzer also accepts smaller sizes down to `32`. */
export declare const FFT_SIZES: readonly [2048, 4096, 8192, 16384, 32768];
/** Default analyzer FFT size in samples (`16384`). */
export declare const DEFAULT_FFT_SIZE = 16384;
/** Default rolling waveform ring history duration in seconds (`2.5`). */
export declare const DEFAULT_WAVEFORM_HISTORY_SECONDS = 2.5;
/** Pivot frequency in Hz (`1000`) for `tiltDbPerOctave`; band centres at this frequency receive 0 dB tilt. */
export declare const TILT_PIVOT_HZ = 1000;
/** Default fully normalized spectral view: 20 Hz..20 kHz, 128 log-spaced bands, A-weighting, -80..-10 dB, smoothing `0.5`, gravity `3.8`, scaling `1`. */
export declare const DEFAULT_VIEW: NormalizedView;
/**
 * Normalize an untrusted band layout: `'discrete'` passes through; finite numbers round and clamp to `1..512`;
 * `{ mode: 'octaves', perOctave }` rounds/clamps `perOctave` to `1..48` (default `12`); anything else returns
 * `DEFAULT_VIEW.bands` (`128`).
 */
export declare function normalizeBandSpec(spec: unknown): BandSpec;
/**
 * Resolve a partial `SpectralView` into a `NormalizedView`, applying defaults, clamps and tolerant fallbacks for
 * non-finite or out-of-range values (see each field's documentation for bounds). Relative bounds are preserved:
 * `maxHz` stays at least `minHz + 1` and `ceilingDb` stays at least `floorDb + 1`.
 */
export declare function normalizeView(spec?: SpectralView): NormalizedView;
/**
 * Schema for a layer-owned spectral `view`: default values plus a validator that merges untrusted input over the
 * defaults and normalizes every spectral field. Used by `LayerDefinition.view` for spectral layers.
 */
export type SpectralViewSchema = {
    /** Default spectral view merged beneath user input; also returned (normalized) when input is missing or invalid. */
    defaults: SpectralView;
    /** Merge plain-object input over `defaults` and return a normalized `SpectralView`; non-object input becomes defaults only. */
    validate(input: unknown): SpectralView;
};
/**
 * Reusable view schema for layers that read folded band spectrum. Each layer supplies its own defaults; validation
 * merges the supplied view over those defaults and normalizes every spectral field.
 */
export declare function spectralViewSchema(defaults?: SpectralView): SpectralViewSchema;
/** Data declaration shared by spectral layers: map their resolved view directly to the analyzer spectral view. */
export declare const spectralViewData: {
    /**
     * Layer `data.spectrum` mapper: receives the layer's resolved `view` (a `SpectralView` in layers using this
     * helper) and returns the `SpectralView` request the scene syncs with an `AnalyzerView` via `syncSpectrumView`
     * and exposes as `LayerFrame.spectrum`. Here it is the identity mapping.
     */
    spectrum: (view: SpectralView) => SpectralView;
};
/**
 * Stable cache key for a spectral view, encoding the normalized frequency range, band descriptor, weighting, tilt,
 * dB bounds, smoothing, peak gravity and scaling. Different raw specs that normalize identically share one key.
 */
export declare function viewKey(spec: SpectralView | NormalizedView): string;
/**
 * Standard acoustic frequency-weighting attenuation/gain in dB at `hz`. A, B, C and D are normalized
 * to 0 dB at 1 kHz; ITU-R BS.468-4 applies the standard +18.2 dB offset to place 0 dB near 1 kHz.
 * Returns 0 for `'none'`, non-positive/non-finite `hz` or an unknown curve.
 */
export declare function weightingDb(weighting: Weighting, hz: number): number;
/**
 * Nominal band count for a `BandSpec`: numeric specs return the clamped rounded count, `'discrete'` returns `0`
 * (the real count depends on FFT bins), and octave specs count fixed-ratio bands across 1..22000 Hz (independent of
 * a view's min/max bounds). Use `bandEdges(...).length - 1` for the exact band count of a view at a given sample
 * rate and FFT size.
 */
export declare function bandSpecCount(spec: BandSpec): number;
/**
 * Compute (and cache) the band edge frequencies in Hz for a view at the given sample rate and FFT size. Returns
 * `count + 1` ascending values, so `count = edges.length - 1`.
 *
 * The effective top frequency is `min(maxHz, sampleRate / 2)`. Numeric band counts produce log-spaced edges from
 * `minHz` to top (`1` band spans the whole range); `'discrete'` places one band per FFT bin between `minHz` and top
 * (bin-spaced edges, at least one band); octave mode steps by `2^(1 / perOctave)` from `minHz` and closes with the
 * top frequency as its last edge. Non-finite sample rate/FFT size fall back to safe values.
 */
export declare function bandEdges(view: SpectralView | NormalizedView, sampleRate: number, fftSize: number): Float32Array;
/** Exact number of bands produced by `bandEdges(view, sampleRate, fftSize)` at the given sample rate and FFT size. */
export declare function bandCount(view: SpectralView | NormalizedView, sampleRate: number, fftSize: number): number;
/**
 * Fold one dB spectrum (`db` holds `fftSize / 2` bin magnitudes with bin spacing `sampleRate / (2 * db.length)`)
 * into normalized `0..1` band values for a view.
 *
 * Each band takes the peak weighted bin inside its edges (weighting applied per bin before aggregation) plus the
 * band's tilt; bands whose edges contain fewer than two bins interpolate linearly between the two surrounding bins
 * at their geometric centre. The dB value is mapped through `(db - floorDb) / (ceilingDb - floorDb)`, multiplied by
 * `scaling`, clamped
 * to `0..1` and made finite. Empty spectra, non-positive sample rate or zero bands return zeros. Reuses `target`
 * when its length matches the band count, otherwise allocates a new array.
 */
export declare function mapBands(db: ArrayLike<number>, sampleRate: number, view?: SpectralView | NormalizedView, target?: Float32Array): Float32Array;
/**
 * Resample a normalized band array to `count` bands using overlap-weighted averaging. Values are first clamped to
 * `0..1` (`readable`). Returns an empty array when `count` is not a positive integer or the source is empty; when
 * counts match it returns a clamped copy.
 */
export declare function resampleBands(bands: ArrayLike<number>, count: number): Float32Array;
/** Coerce an untrusted band value to a finite number clamped to `0..1` (`0` for non-numbers/NaN). */
export declare function readable(value: unknown): number;
/** RMS energy `sqrt(mean(value^2))` of normalized `0..1` band values, clamped via `readable`; `0` for an empty array. */
export declare function energyOf(bands: ArrayLike<number>): number;
/**
 * Convert a view's per-frame (60 fps reference) smoothing coefficient into an exponential time constant in seconds:
 * `-1 / (60 * ln(alpha))` with `alpha` clamped to `0.95`. Non-positive or non-finite values return `0` (instant
 * response, no smoothing).
 */
export declare function smoothingTau(smoothing: number): number;
/**
 * Resample arbitrary signed samples to `count` points by selecting the nearest-floor source sample per output
 * point (no interpolation); used for 1024-point scope waveforms. Outputs are finite and clamped `-1..1`, empty input
 * zero-fills, and `target` is reused when its length matches `count`.
 */
export declare function resampleWaveform(samples: ArrayLike<number>, count?: number, target?: Float32Array): Float32Array;
/**
 * Ease `target` toward readable `next` values in place with an exponential filter of time constant `tau` seconds.
 * `dt` is clamped to `0..0.25` s (`0` or non-positive leaves target untouched); `tau <= 0` applies the next value
 * immediately. Non-finite existing target values are treated as `0`, and non-finite extra target slots beyond `next`
 * are zeroed.
 */
export declare function easeInto(target: Float32Array, next: ArrayLike<number>, dt: number, tau: number): void;
/**
 * Update peak-hold values in place: each peak rises instantly to the readable band value or falls by
 * `gravity * 0.033 * max(0, min(dt, 0.25))` per call (never below `0`), so with gravity `3.8` peaks decay about
 * `0.125` per second. Non-finite gravity disables decay; extra peak slots beyond `bands` are zeroed.
 */
export declare function peaksInto(peaks: Float32Array, bands: ArrayLike<number>, gravity: number, dt: number): void;
/**
 * Append one readable band frame to the end of a flattened circular-style history buffer, shifting older frames
 * left; history length is split into `floor(length / bands.length)` frames. No-op for empty bands or a single-frame
 * buffer.
 */
export declare function pushHistory(history: Float32Array, bands: ArrayLike<number>): void;
/**
 * Project `LOOKAHEAD_FRAMES` (`8`) future frames of `width` bands from the newest two frames in a flattened
 * history: each step adds the last-frame slope damped by `0.75^(step + 1)` to the newest value, clamped to `0..1`.
 * Returns zeros when fewer than two history frames exist. Reuses `out` when it has exactly `LOOKAHEAD_FRAMES * width`
 * elements, otherwise allocates a new array.
 */
export declare function projectLookahead(history: Float32Array, width: number, out?: Float32Array): Float32Array;
