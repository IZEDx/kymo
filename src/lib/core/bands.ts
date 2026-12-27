// Band folding and view math for Kymo's shared spectral analyzer.
//
// One shared FFT spectrum is folded into per-layer views. Weighting is applied per FFT bin before peak-in-band
// aggregation, log-spaced edges are the default, bands narrower than a bin interpolate, and every number that reaches a
// shader is finite and clamped. All expensive tables are cached by descriptor so a frame only loops over its data.

/** Supported frequency-weighting curve names: A, B, C, D, ITU-R 468-style and unweighted `none`. */
export const VIEW_WEIGHTINGS = ['a', 'b', 'c', 'd', '468', 'none'] as const;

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
	smoothing?:
		| number
		| {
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
export const MAX_BANDS = 512;
/** Default number of resampled points returned by `waveformSnapshot` (`1024`). */
export const WAVEFORM_SAMPLES = 1024;
/** Number of band frames stored in `ViewReadings.history` (`32`). */
export const HISTORY_FRAMES = 32;
/** Number of projected frames stored in `ViewReadings.lookahead` (`8`). */
export const LOOKAHEAD_FRAMES = 8;
/** Native Web Audio FFT sizes (`2048` to `32768`) used by browser taps; the core analyzer also accepts smaller sizes down to `32`. */
export const FFT_SIZES = [2048, 4096, 8192, 16384, 32768] as const;
/** Default analyzer FFT size in samples (`16384`). */
export const DEFAULT_FFT_SIZE = 16384;
/** Default rolling waveform ring history duration in seconds (`2.5`). */
export const DEFAULT_WAVEFORM_HISTORY_SECONDS = 2.5;
/** Pivot frequency in Hz (`1000`) for `tiltDbPerOctave`; band centres at this frequency receive 0 dB tilt. */
export const TILT_PIVOT_HZ = 1000;

/** Default fully normalized spectral view: 20 Hz..20 kHz, 128 log-spaced bands, A-weighting, -80..-10 dB, smoothing `0.5`, gravity `3.8`, scaling `1`. */
export const DEFAULT_VIEW: NormalizedView = {
	minHz: 20,
	maxHz: 20000,
	bands: 128,
	weighting: 'a',
	tiltDbPerOctave: 0,
	floorDb: -80,
	ceilingDb: -10,
	smoothing: 0.5,
	peakGravity: 3.8,
	scaling: 1
};

function finiteOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clampNumber(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

/**
 * Normalize an untrusted band layout: `'discrete'` passes through; finite numbers round and clamp to `1..512`;
 * `{ mode: 'octaves', perOctave }` rounds/clamps `perOctave` to `1..48` (default `12`); anything else returns
 * `DEFAULT_VIEW.bands` (`128`).
 */
export function normalizeBandSpec(spec: unknown): BandSpec {
	if (spec === 'discrete') return 'discrete';
	if (typeof spec === 'number' && Number.isFinite(spec)) {
		return Math.round(clampNumber(spec, 1, MAX_BANDS));
	}
	if (spec && typeof spec === 'object' && (spec as { mode?: unknown }).mode === 'octaves') {
		const perOctave = finiteOr((spec as { perOctave?: unknown }).perOctave, 12);
		return { mode: 'octaves', perOctave: clampNumber(Math.round(perOctave), 1, 48) };
	}
	return DEFAULT_VIEW.bands;
}

/**
 * Resolve a partial `SpectralView` into a `NormalizedView`, applying defaults, clamps and tolerant fallbacks for
 * non-finite or out-of-range values (see each field's documentation for bounds). Relative bounds are preserved:
 * `maxHz` stays at least `minHz + 1` and `ceilingDb` stays at least `floorDb + 1`.
 */
export function normalizeView(spec: SpectralView = {}): NormalizedView {
	const minHz = clampNumber(finiteOr(spec.minHz, DEFAULT_VIEW.minHz), 1, 22000);
	const maxHz = Math.max(
		minHz + 1,
		clampNumber(finiteOr(spec.maxHz, DEFAULT_VIEW.maxHz), minHz + 1, 24000)
	);
	const floorDb = clampNumber(finiteOr(spec.floorDb, DEFAULT_VIEW.floorDb), -160, -20);
	const ceilingDb = Math.max(
		floorDb + 1,
		clampNumber(finiteOr(spec.ceilingDb, DEFAULT_VIEW.ceilingDb), floorDb + 1, 20)
	);
	const weighting = VIEW_WEIGHTINGS.includes(spec.weighting as Weighting)
		? (spec.weighting as Weighting)
		: DEFAULT_VIEW.weighting;
	let smoothing = DEFAULT_VIEW.smoothing;
	if (typeof spec.smoothing === 'number' && Number.isFinite(spec.smoothing)) {
		smoothing = clampNumber(spec.smoothing, 0, 0.95);
	} else if (spec.smoothing && typeof spec.smoothing === 'object') {
		const tau = finiteOr((spec.smoothing as { tauSeconds?: unknown }).tauSeconds, 0);
		smoothing = tau <= 0 ? 0 : clampNumber(1 - Math.exp(-1 / (60 * tau)), 0, 0.95);
	}
	return {
		minHz,
		maxHz,
		bands: normalizeBandSpec(spec.bands),
		weighting,
		tiltDbPerOctave: clampNumber(finiteOr(spec.tiltDbPerOctave, 0), -24, 24),
		floorDb,
		ceilingDb,
		smoothing,
		peakGravity: clampNumber(finiteOr(spec.peakGravity, DEFAULT_VIEW.peakGravity), 0, 50),
		scaling: clampNumber(finiteOr(spec.scaling, 1), 0, 16)
	};
}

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
export function spectralViewSchema(defaults: SpectralView = DEFAULT_VIEW): SpectralViewSchema {
	return {
		defaults,
		validate(input: unknown): SpectralView {
			const candidate =
				typeof input === 'object' && input !== null && !Array.isArray(input)
					? (input as Partial<SpectralView>)
					: {};
			return normalizeView({ ...defaults, ...candidate });
		}
	};
}

/** Data declaration shared by spectral layers: map their resolved view directly to the analyzer spectral view. */
export const spectralViewData: {
	/**
	 * Layer `data.spectrum` mapper: receives the layer's resolved `view` (a `SpectralView` in layers using this
	 * helper) and returns the `SpectralView` request the scene syncs with an `AnalyzerView` via `syncSpectrumView`
	 * and exposes as `LayerFrame.spectrum`. Here it is the identity mapping.
	 */
	spectrum: (view: SpectralView) => SpectralView;
} = {
	spectrum: (view) => view
};

/**
 * Stable cache key for a spectral view, encoding the normalized frequency range, band descriptor, weighting, tilt,
 * dB bounds, smoothing, peak gravity and scaling. Different raw specs that normalize identically share one key.
 */
export function viewKey(spec: SpectralView | NormalizedView): string {
	const v = normalizeView(spec);
	const bands =
		typeof v.bands === 'number'
			? `n:${v.bands}`
			: v.bands === 'discrete'
				? 'discrete'
				: `o:${v.bands.perOctave}`;
	return [
		v.minHz,
		v.maxHz,
		bands,
		v.weighting,
		v.tiltDbPerOctave,
		v.floorDb,
		v.ceilingDb,
		v.smoothing,
		v.peakGravity,
		v.scaling
	].join('|');
}

// Frequency-weighting responses are evaluated directly from published standard magnitude equations:
// IEC 61672-1 / ANSI S1.42 (A, B, C), IEC 537 (D) and ITU-R BS.468-4 (468).

const toDb = (magnitude: number): number => 20 * Math.log10(magnitude);

// Exact IEC 61672-1 / ANSI S1.42 pole frequencies (Hz) squared
const F1_SQ = 20.598997 ** 2;
const F2_SQ = 107.65265 ** 2;
const F3_SQ = 737.86223 ** 2;
const F4_SQ = 12194.217 ** 2;
const FB_SQ = 158.48932 ** 2; // B-weighting intermediate pole

// Unnormalized magnitude responses at frequency squared (f2)
const rawA = (f2: number): number =>
	(F4_SQ * f2 * f2) / ((f2 + F1_SQ) * Math.sqrt((f2 + F2_SQ) * (f2 + F3_SQ)) * (f2 + F4_SQ));

const rawB = (hz: number, f2: number): number =>
	(F4_SQ * f2 * hz) / ((f2 + F1_SQ) * Math.sqrt(f2 + FB_SQ) * (f2 + F4_SQ));

const rawC = (f2: number): number => (F4_SQ * f2) / ((f2 + F1_SQ) * (f2 + F4_SQ));

// Exact 1000 Hz normalization offsets (0 dB at 1 kHz per IEC 61672)
const REF_1KHZ_SQ = 1000 ** 2;
const NORM_A = -toDb(rawA(REF_1KHZ_SQ)); // ~ +1.9997 dB
const NORM_B = -toDb(rawB(1000, REF_1KHZ_SQ)); // ~ +0.1696 dB
const NORM_C = -toDb(rawC(REF_1KHZ_SQ)); // ~ +0.0619 dB

// IEC 537 D-weighting published magnitude response terms
const D_NUMERATOR_PIVOT_SQ = 1037918.48;
const D_NUMERATOR_TERM = 1080768.16;
const D_DENOMINATOR_PIVOT_SQ = 9837328;
const D_DENOMINATOR_TERM = 11723776;
const D_LOW_CORNER_SQ = 79919.29;
const D_HIGH_CORNER_SQ = 1345600;
const D_MAGNITUDE_DIVISOR = 6.8966888496476e-5;

/**
 * Unnormalized IEC 537 D-weighting magnitude `R_D(f)` from the published response:
 * `h(f) = [(a - f²)² + b f²] / [(c - f²)² + d f²]` and
 * `R_D(f) = (f / k) * sqrt(h(f) / [(f² + e)(f² + g)])`.
 */
function dWeightingMagnitude(hz: number, f2: number): number {
	const numerator = (D_NUMERATOR_PIVOT_SQ - f2) ** 2 + D_NUMERATOR_TERM * f2;
	const denominator = (D_DENOMINATOR_PIVOT_SQ - f2) ** 2 + D_DENOMINATOR_TERM * f2;
	const responseRatio = numerator / denominator;
	return (
		(hz / D_MAGNITUDE_DIVISOR) *
		Math.sqrt(responseRatio / ((f2 + D_LOW_CORNER_SQ) * (f2 + D_HIGH_CORNER_SQ)))
	);
}

const NORM_D = -toDb(dWeightingMagnitude(1000, REF_1KHZ_SQ));

// ITU-R BS.468-4 weighting network polynomial coefficients for h1(f) and h2(f)
const ITU468_H1_F2 = -1.363894795463638e-7;
const ITU468_H1_F4 = 2.043828333606125e-15;
const ITU468_H1_F6 = -4.737338981378384e-24;
const ITU468_H2_F1 = 5.559488023498642e-4;
const ITU468_H2_F3 = -2.118150887518656e-11;
const ITU468_H2_F5 = 1.306612257412824e-19;
const ITU468_GAIN_NUMERATOR = 1.246332637532143e-4;
const ITU468_OFFSET_DB = 18.2;

/**
 * ITU-R BS.468-4 magnitude `R_ITU(f) = k * f / hypot(h1(f), h2(f))`, with the standard even/odd
 * network polynomials evaluated in `f²` by Horner's method.
 */
function itu468Magnitude(hz: number, f2: number): number {
	const h1 = 1 + f2 * (ITU468_H1_F2 + f2 * (ITU468_H1_F4 + f2 * ITU468_H1_F6));
	const h2 = hz * (ITU468_H2_F1 + f2 * (ITU468_H2_F3 + f2 * ITU468_H2_F5));
	return (ITU468_GAIN_NUMERATOR * hz) / Math.hypot(h1, h2);
}

/**
 * Standard acoustic frequency-weighting attenuation/gain in dB at `hz`. A, B, C and D are normalized
 * to 0 dB at 1 kHz; ITU-R BS.468-4 applies the standard +18.2 dB offset to place 0 dB near 1 kHz.
 * Returns 0 for `'none'`, non-positive/non-finite `hz` or an unknown curve.
 */
export function weightingDb(weighting: Weighting, hz: number): number {
	if (!(hz > 0) || !Number.isFinite(hz) || weighting === 'none') return 0;

	const f2 = hz * hz;

	switch (weighting) {
		case 'a':
			return NORM_A + toDb(rawA(f2));

		case 'b':
			return NORM_B + toDb(rawB(hz, f2));

		case 'c':
			return NORM_C + toDb(rawC(f2));

		case 'd':
			return NORM_D + toDb(dWeightingMagnitude(hz, f2));

		case '468':
			return ITU468_OFFSET_DB + toDb(itu468Magnitude(hz, f2));

		default:
			return 0;
	}
}

/**
 * Nominal band count for a `BandSpec`: numeric specs return the clamped rounded count, `'discrete'` returns `0`
 * (the real count depends on FFT bins), and octave specs count fixed-ratio bands across 1..22000 Hz (independent of
 * a view's min/max bounds). Use `bandEdges(...).length - 1` for the exact band count of a view at a given sample
 * rate and FFT size.
 */
export function bandSpecCount(spec: BandSpec): number {
	if (typeof spec === 'number') return Math.round(clampNumber(spec, 1, MAX_BANDS));
	if (spec === 'discrete') return 0; // depends on FFT bin count
	const ratio = Math.pow(2, 1 / spec.perOctave);
	return Math.max(1, Math.ceil(Math.log(22000 / 1) / Math.log(ratio)));
}

/** Band edges (count + 1 values), lowest first, cached by descriptor. */
const edgeCache = new Map<string, Float32Array>();

/**
 * Compute (and cache) the band edge frequencies in Hz for a view at the given sample rate and FFT size. Returns
 * `count + 1` ascending values, so `count = edges.length - 1`.
 *
 * The effective top frequency is `min(maxHz, sampleRate / 2)`. Numeric band counts produce log-spaced edges from
 * `minHz` to top (`1` band spans the whole range); `'discrete'` places one band per FFT bin between `minHz` and top
 * (bin-spaced edges, at least one band); octave mode steps by `2^(1 / perOctave)` from `minHz` and closes with the
 * top frequency as its last edge. Non-finite sample rate/FFT size fall back to safe values.
 */
export function bandEdges(
	view: SpectralView | NormalizedView,
	sampleRate: number,
	fftSize: number
): Float32Array {
	const v = normalizeView(view);
	const sampleRateSafe = Math.max(1, finiteOr(sampleRate, 48000));
	const fftSafe = Math.max(32, Math.round(finiteOr(fftSize, DEFAULT_FFT_SIZE)));
	const topHz = Math.min(v.maxHz, sampleRateSafe / 2);
	const key = `${viewKey(v)}|${sampleRateSafe}|${fftSafe}`;
	const cached = edgeCache.get(key);
	if (cached) return cached;

	let edges: Float32Array;

	if (v.bands === 'discrete') {
		const binHz = sampleRateSafe / fftSafe;
		const binCount = fftSafe / 2;
		const first = Math.max(1, Math.ceil(v.minHz / binHz));
		const last = Math.min(binCount - 1, Math.max(first, Math.floor(topHz / binHz)));
		const count = Math.max(1, last - first + 1);
		edges = new Float32Array(count + 1);
		for (let index = 0; index <= count; index += 1) edges[index] = (first + index) * binHz;
	} else if (typeof v.bands === 'number') {
		const count = v.bands;
		edges = new Float32Array(count + 1);
		if (count === 1) {
			edges[0] = v.minHz;
			edges[1] = topHz;
		} else {
			const ratio = Math.pow(topHz / v.minHz, 1 / count);
			for (let index = 0; index <= count; index += 1) {
				edges[index] = v.minHz * Math.pow(ratio, index);
			}
		}
	} else {
		const ratio = Math.pow(2, 1 / v.bands.perOctave);
		const built: number[] = [];
		let hz = v.minHz;
		let guard = 0;
		while (hz < topHz && built.length < 1024 && guard < 2048) {
			built.push(hz);
			hz *= ratio;
			guard += 1;
		}
		built.push(topHz);
		edges = Float32Array.from(built);
	}

	if (edgeCache.size > 64) edgeCache.clear();
	edgeCache.set(key, edges);
	return edges;
}

/** Exact number of bands produced by `bandEdges(view, sampleRate, fftSize)` at the given sample rate and FFT size. */
export function bandCount(
	view: SpectralView | NormalizedView,
	sampleRate: number,
	fftSize: number
): number {
	return Math.max(0, bandEdges(view, sampleRate, fftSize).length - 1);
}

const binGainCache = new Map<string, Float32Array>();

function binGains(weighting: Weighting, binCount: number, sampleRate: number): Float32Array {
	const key = `${weighting}|${binCount}|${sampleRate}`;
	const cached = binGainCache.get(key);
	if (cached) return cached;

	const binHz = sampleRate / (binCount * 2);
	const gains = new Float32Array(binCount);
	for (let bin = 0; bin < binCount; bin += 1) {
		gains[bin] = weightingDb(weighting, Math.max(1, bin * binHz));
	}
	if (binGainCache.size > 32) binGainCache.clear();
	binGainCache.set(key, gains);
	return gains;
}

const tiltCache = new Map<string, Float32Array>();

function tiltGains(tiltDbPerOctave: number, edges: Float32Array): Float32Array {
	const count = Math.max(0, edges.length - 1);
	const key = `${tiltDbPerOctave}|${count}|${edges[0]}|${edges[count]}`;
	const cached = tiltCache.get(key);
	if (cached) return cached;

	const gains = new Float32Array(count);
	for (let band = 0; band < count; band += 1) {
		const centre = Math.sqrt(edges[band] * edges[band + 1]);
		gains[band] = tiltDbPerOctave * Math.log2(centre / TILT_PIVOT_HZ);
	}
	if (tiltCache.size > 32) tiltCache.clear();
	tiltCache.set(key, gains);
	return gains;
}

function levelAt(
	db: ArrayLike<number>,
	sampleRate: number,
	lo: number,
	hi: number,
	gains: Float32Array
): number {
	const binHz = sampleRate / (db.length * 2);
	if (!(binHz > 0) || db.length === 0) return -200;

	const at = (index: number): number => {
		if (index < 0 || index >= db.length) return -200;
		const value = db[index];
		return (Number.isFinite(value) ? Math.max(-200, value) : -200) + gains[index];
	};

	const first = Math.ceil(lo / binHz);
	const last = Math.min(db.length - 1, Math.floor(hi / binHz));

	if (last > first) {
		let peak = -200;
		for (let index = first; index <= last; index += 1) peak = Math.max(peak, at(index));
		return peak;
	}

	const x = Math.sqrt(lo * hi) / binHz;
	const index = Math.floor(x);
	return at(index) + (at(index + 1) - at(index)) * (x - index);
}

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
export function mapBands(
	db: ArrayLike<number>,
	sampleRate: number,
	view: SpectralView | NormalizedView = DEFAULT_VIEW,
	target?: Float32Array
): Float32Array {
	const v = normalizeView(view);
	const fftSize = db.length > 0 ? db.length * 2 : DEFAULT_FFT_SIZE;
	const edges = bandEdges(v, sampleRate, fftSize);
	const count = Math.max(0, edges.length - 1);
	const out = target && target.length === count ? target : new Float32Array(count);
	if (db.length === 0 || sampleRate <= 0 || count === 0) {
		out.fill(0);
		return out;
	}

	const gains = binGains(v.weighting, db.length, sampleRate);
	const tilts = tiltGains(v.tiltDbPerOctave, edges);
	const range = v.ceilingDb - v.floorDb;
	const scale = v.scaling;

	for (let band = 0; band < count; band += 1) {
		const dbValue = levelAt(db, sampleRate, edges[band], edges[band + 1], gains) + tilts[band];
		const normalized = (dbValue - v.floorDb) / range;
		out[band] = Math.min(
			1,
			Math.max(0, (Number.isFinite(normalized) ? normalized : 0) * scale)
		);
	}
	return out;
}

/**
 * Resample a normalized band array to `count` bands using overlap-weighted averaging. Values are first clamped to
 * `0..1` (`readable`). Returns an empty array when `count` is not a positive integer or the source is empty; when
 * counts match it returns a clamped copy.
 */
export function resampleBands(bands: ArrayLike<number>, count: number): Float32Array {
	const width = bands.length;
	if (!Number.isInteger(count) || count <= 0 || width === 0) return new Float32Array(0);
	const out = new Float32Array(count);
	if (count === width) {
		for (let index = 0; index < count; index += 1) out[index] = readable(bands[index]);
		return out;
	}

	const step = width / count;
	for (let index = 0; index < count; index += 1) {
		const from = index * step;
		const to = (index + 1) * step;
		const start = Math.floor(from);
		const end = Math.min(width - 1, Math.floor(to));
		if (start === end) {
			out[index] = readable(bands[start]);
			continue;
		}
		let sum = 0;
		let weight = 0;
		for (let whole = start; whole <= end; whole += 1) {
			const overlap = Math.min(to, whole + 1) - Math.max(from, whole);
			if (overlap > 0) {
				sum += readable(bands[whole]) * overlap;
				weight += overlap;
			}
		}
		out[index] = weight > 0 ? sum / weight : 0;
	}
	return out;
}

/** Coerce an untrusted band value to a finite number clamped to `0..1` (`0` for non-numbers/NaN). */
export function readable(value: unknown): number {
	const finite = typeof value === 'number' && Number.isFinite(value) ? value : 0;
	return Math.min(1, Math.max(0, finite));
}

/** RMS energy `sqrt(mean(value^2))` of normalized `0..1` band values, clamped via `readable`; `0` for an empty array. */
export function energyOf(bands: ArrayLike<number>): number {
	let sum = 0;
	for (let index = 0; index < bands.length; index += 1) {
		const value = readable(bands[index]);
		sum += value * value;
	}
	return bands.length === 0 ? 0 : Math.sqrt(sum / bands.length);
}

/**
 * Convert a view's per-frame (60 fps reference) smoothing coefficient into an exponential time constant in seconds:
 * `-1 / (60 * ln(alpha))` with `alpha` clamped to `0.95`. Non-positive or non-finite values return `0` (instant
 * response, no smoothing).
 */
export function smoothingTau(smoothing: number): number {
	if (!Number.isFinite(smoothing) || smoothing <= 0) return 0;
	const alpha = Math.min(0.95, smoothing);
	return -1 / (60 * Math.log(alpha));
}

/**
 * Resample arbitrary signed samples to `count` points by selecting the nearest-floor source sample per output
 * point (no interpolation); used for 1024-point scope waveforms. Outputs are finite and clamped `-1..1`, empty input
 * zero-fills, and `target` is reused when its length matches `count`.
 */
export function resampleWaveform(
	samples: ArrayLike<number>,
	count = WAVEFORM_SAMPLES,
	target?: Float32Array
): Float32Array {
	const out = target && target.length === count ? target : new Float32Array(count);
	if (samples.length === 0) {
		out.fill(0);
		return out;
	}
	const stride = samples.length / count;
	for (let index = 0; index < count; index += 1) {
		const value = samples[Math.min(samples.length - 1, Math.floor(index * stride))];
		out[index] =
			typeof value === 'number' && Number.isFinite(value)
				? Math.min(1, Math.max(-1, value))
				: 0;
	}
	return out;
}

/**
 * Ease `target` toward readable `next` values in place with an exponential filter of time constant `tau` seconds.
 * `dt` is clamped to `0..0.25` s (`0` or non-positive leaves target untouched); `tau <= 0` applies the next value
 * immediately. Non-finite existing target values are treated as `0`, and non-finite extra target slots beyond `next`
 * are zeroed.
 */
export function easeInto(
	target: Float32Array,
	next: ArrayLike<number>,
	dt: number,
	tau: number
): void {
	const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
	if (step === 0) return;
	const factor = tau > 0 ? 1 - Math.exp(-step / tau) : 1;
	const width = Math.min(target.length, next.length);
	for (let index = 0; index < width; index += 1) {
		const before = Number.isFinite(target[index]) ? target[index] : 0;
		const after = readable(next[index]);
		target[index] = before + (after - before) * factor;
	}
	for (let index = width; index < target.length; index += 1) {
		if (!Number.isFinite(target[index])) target[index] = 0;
	}
}

const GRAVITY_PER_SECOND = 0.033;

/**
 * Update peak-hold values in place: each peak rises instantly to the readable band value or falls by
 * `gravity * 0.033 * max(0, min(dt, 0.25))` per call (never below `0`), so with gravity `3.8` peaks decay about
 * `0.125` per second. Non-finite gravity disables decay; extra peak slots beyond `bands` are zeroed.
 */
export function peaksInto(
	peaks: Float32Array,
	bands: ArrayLike<number>,
	gravity: number,
	dt: number
): void {
	const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
	const g = Number.isFinite(gravity) && gravity > 0 ? gravity : 0;
	const fall = g * GRAVITY_PER_SECOND * step;
	const width = Math.min(peaks.length, bands.length);
	for (let index = 0; index < width; index += 1) {
		const before = Number.isFinite(peaks[index]) ? peaks[index] : 0;
		const value = readable(bands[index]);
		peaks[index] = Math.max(value, Math.max(0, before - fall));
	}
	for (let index = width; index < peaks.length; index += 1) peaks[index] = 0;
}

/**
 * Append one readable band frame to the end of a flattened circular-style history buffer, shifting older frames
 * left; history length is split into `floor(length / bands.length)` frames. No-op for empty bands or a single-frame
 * buffer.
 */
export function pushHistory(history: Float32Array, bands: ArrayLike<number>): void {
	const width = bands.length;
	if (width === 0) return;
	const frames = Math.floor(history.length / width);
	if (frames <= 1) return;
	history.copyWithin(0, width);
	const start = (frames - 1) * width;
	for (let index = 0; index < width; index += 1) history[start + index] = readable(bands[index]);
}

/**
 * Project `LOOKAHEAD_FRAMES` (`8`) future frames of `width` bands from the newest two frames in a flattened
 * history: each step adds the last-frame slope damped by `0.75^(step + 1)` to the newest value, clamped to `0..1`.
 * Returns zeros when fewer than two history frames exist. Reuses `out` when it has exactly `LOOKAHEAD_FRAMES * width`
 * elements, otherwise allocates a new array.
 */
export function projectLookahead(
	history: Float32Array,
	width: number,
	out?: Float32Array
): Float32Array {
	const bandWidth = Math.max(1, Math.floor(width));
	const frames = Math.floor(history.length / bandWidth);
	const target =
		out && out.length === LOOKAHEAD_FRAMES * bandWidth
			? out
			: new Float32Array(LOOKAHEAD_FRAMES * bandWidth);
	target.fill(0);
	if (frames < 2) return target;

	const last = (frames - 1) * bandWidth;
	const previous = (frames - 2) * bandWidth;
	for (let index = 0; index < bandWidth; index += 1) {
		const from = Number.isFinite(history[previous + index]) ? history[previous + index] : 0;
		const to = Number.isFinite(history[last + index]) ? history[last + index] : 0;
		const slope = to - from;
		for (let step = 0; step < LOOKAHEAD_FRAMES; step += 1) {
			const damping = Math.pow(0.75, step + 1);
			const predicted = to + slope * (step + 1) * damping;
			target[step * bandWidth + index] = Math.min(
				1,
				Math.max(0, Number.isFinite(predicted) ? predicted : 0)
			);
		}
	}
	return target;
}
