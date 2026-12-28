import { getFFT } from './fft.js';
import { runStepsSync, type ProgressSteps } from './steps.js';

/**
 * Short-window STFT features used for onset and tempo detection.
 */
export type OnsetFeatures = {
	/** Positive spectral flux for each frame (one value per frame, non-negative); index 0 is the first frame centred at t = 0. */
	odf: Float64Array;
	/** Flux-weighted spectral centroid in Hz for each frame, `0` on frames with zero positive flux. */
	centroid: Float64Array;
	/** Frame hop in seconds (`hopSize / sampleRate`). */
	hopSeconds: number;
	/** Number of analysed frames, at least `1`. */
	frameCount: number;
};

/**
 * Long-window STFT features used for key/chroma estimation.
 */
export type ChromaFeatures = {
	/** 120-bin pitch-class histogram (10 bins per semitone across one octave) accumulated from interpolated spectral peaks between 55 and 2100 Hz. */
	pitchHistogram: Float64Array;
	/** Real part of the weight-summed circular tuning vector (`weight * cos(2π * MIDI)`); paired with `tuningSin` to estimate tuning offset. */
	tuningCos: number;
	/** Imaginary part of the weight-summed circular tuning vector (`weight * sin(2π * MIDI)`). */
	tuningSin: number;
};

/**
 * STFT geometry for the spectral feature passes. Sizes are in samples of the signal actually passed to
 * `computeOnsetFeatures` / `computeChromaFeatures` (normally the ~22.05 kHz resampled mono signal).
 */
export type SpectrumOptions = {
	/** FFT frame size in samples; `computeOnsetFeatures`/`computeChromaFeatures` require a power of two via `getFFT`. */
	windowSize: number;
	/** Hop between frame centres in samples; must be positive. */
	hopSize: number;
};

/**
 * Options for `computeChromaFeatures`: shared STFT geometry plus opt-in peak-matched harmonic attenuation.
 */
export type ChromaOptions = SpectrumOptions & {
	/**
	 * Peak-matched harmonic attenuation strength: `0`/disabled default; `true` maps to `0.5`; positive finite numbers
	 * clamp to `0..1`; invalid/non-positive values disable.
	 */
	harmonicAttenuation?: boolean | number;
};

/**
 * Resolve `AnalysisOptions.keyHarmonicAttenuation` to a chroma attenuation alpha: `true` -> `0.5`, positive finite
 * numbers clamp to `0..1`, and invalid/false/undefined/non-positive values return `0` (disabled).
 */
export function resolveHarmonicAttenuation(value: boolean | number | undefined): number {
	if (value === true) return 0.5;
	if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0;
	return value >= 1 ? 1 : value;
}

const MIN_PITCH_HZ = 55;
const MAX_PITCH_HZ = 2100;
const HARMONIC_RATIOS = [2, 3, 5] as const;
const HARMONIC_TOLERANCE_SEMITONES = 0.35;
const LOOKUP_MIN_HZ = Math.max(20, MIN_PITCH_HZ / 5);

function makeWindow(size: number): Float64Array {
	const win = new Float64Array(size);
	for (let i = 0; i < size; i++) {
		win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
	}
	return win;
}

function fillFrame(
	samples: Float32Array,
	start: number,
	win: Float64Array,
	re: Float64Array,
	im: Float64Array
): void {
	const size = win.length;
	const n = samples.length;
	const fillStart = Math.max(0, -start);
	const fillEnd = Math.min(size, n - start);
	for (let j = 0; j < fillStart; j++) re[j] = 0;
	for (let j = fillStart; j < fillEnd; j++) re[j] = samples[start + j] * win[j];
	for (let j = Math.max(fillStart, fillEnd); j < size; j++) re[j] = 0;
	for (let j = 0; j < size; j++) im[j] = 0;
}

const FRAME_CHUNK = 8;

/**
 * Incremental onset STFT pass: positive spectral flux and flux-weighted spectral centroid per frame, yielding stage
 * progress in `0..1`.
 */
export function* computeOnsetFeaturesSteps(
	samples: Float32Array,
	sampleRate: number,
	options: SpectrumOptions
): ProgressSteps<OnsetFeatures> {
	const windowSize = options.windowSize;
	const hopSize = options.hopSize;
	const n = samples.length;
	const frameCount = Math.max(1, Math.floor((n - 1) / hopSize) + 1);
	const fft = getFFT(windowSize);
	const win = makeWindow(windowSize);
	const re = new Float64Array(windowSize);
	const im = new Float64Array(windowSize);
	const half = windowSize >> 1;
	const mag = new Float64Array(half + 1);
	const prevMag = new Float64Array(half + 1);
	const odf = new Float64Array(frameCount);
	const centroid = new Float64Array(frameCount);
	const binHz = sampleRate / windowSize;
	const magScale = 4 / windowSize;
	const halfWindow = windowSize >> 1;
	const totalFrames = frameCount + 1;
	let processed = 0;

	for (let t = -1; t < frameCount; t++) {
		const start = t * hopSize - halfWindow;
		fillFrame(samples, start, win, re, im);
		fft.transform(re, im);

		for (let k = 0; k <= half; k++) {
			mag[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]) * magScale;
		}

		if (t >= 0) {
			let flux = 0;
			let freqWeighted = 0;
			for (let k = 1; k <= half; k++) {
				const d = mag[k] - prevMag[k];
				if (d > 0) {
					flux += d;
					freqWeighted += d * k;
				}
			}
			odf[t] = flux;
			centroid[t] = flux > 0 ? (freqWeighted / flux) * binHz : 0;
		}
		prevMag.set(mag);
		processed++;
		if (processed % FRAME_CHUNK === 0 || processed === totalFrames) {
			yield processed / totalFrames;
		}
	}

	return {
		odf,
		centroid,
		hopSeconds: hopSize / sampleRate,
		frameCount
	};
}

/**
 * Short-window STFT pass for onset detection: positive spectral flux and flux-weighted spectral centroid per frame.
 * Frames are centered at `t * hopSize`, with one pre-roll frame to soften the file-start boundary; out-of-range
 * samples are zero-padded and the returned `odf`/`centroid` arrays have length `frameCount`.
 */
export function computeOnsetFeatures(
	samples: Float32Array,
	sampleRate: number,
	options: SpectrumOptions
): OnsetFeatures {
	return runStepsSync(computeOnsetFeaturesSteps(samples, sampleRate, options));
}

/**
 * Incremental longer-window chroma/key STFT pass, yielding stage progress in `0..1`.
 */
export function* computeChromaFeaturesSteps(
	samples: Float32Array,
	sampleRate: number,
	options: ChromaOptions
): ProgressSteps<ChromaFeatures> {
	const windowSize = options.windowSize;
	const hopSize = options.hopSize;
	const harmonicAlpha = resolveHarmonicAttenuation(options.harmonicAttenuation);
	const n = samples.length;
	const frameCount = Math.max(1, Math.floor((n - 1) / hopSize) + 1);
	const fft = getFFT(windowSize);
	const win = makeWindow(windowSize);
	const re = new Float64Array(windowSize);
	const im = new Float64Array(windowSize);
	const half = windowSize >> 1;
	const mag = new Float64Array(half + 1);
	const pitchHistogram = new Float64Array(120);
	let tuningCos = 0;
	let tuningSin = 0;
	const binHz = sampleRate / windowSize;
	const magScale = 4 / windowSize;
	const kMinPitch = Math.max(1, Math.ceil(MIN_PITCH_HZ / binHz));
	const kMaxPitch = Math.min(half - 1, Math.floor(MAX_PITCH_HZ / binHz));
	const halfWindow = windowSize >> 1;
	const lsInv = 1 / Math.LN2;
	const kLookupMin = Math.max(1, Math.ceil(LOOKUP_MIN_HZ / binHz));
	const attenuated = harmonicAlpha > 0;
	const peakFrequency = new Float64Array(attenuated ? Math.max(1, kMaxPitch + 1) : 0);
	const peakMagnitude = new Float64Array(attenuated ? Math.max(1, kMaxPitch + 1) : 0);

	for (let t = 0; t < frameCount; t++) {
		const start = t * hopSize - halfWindow;
		fillFrame(samples, start, win, re, im);
		fft.transform(re, im);

		for (let k = 0; k <= half; k++) {
			mag[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]) * magScale;
		}

		if (!attenuated) {
			for (let k = kMinPitch; k <= kMaxPitch; k++) {
				const mk = mag[k];
				if (mk <= 0 || mk <= mag[k - 1] || mk < mag[k + 1]) continue;
				const y0 = Math.log(mag[k - 1] + 1e-12);
				const y1 = Math.log(mk + 1e-12);
				const y2 = Math.log(mag[k + 1] + 1e-12);
				const denom = y0 - 2 * y1 + y2;
				let delta = 0;
				if (denom < 0) {
					delta = (0.5 * (y0 - y2)) / denom;
					if (delta > 0.5) delta = 0.5;
					else if (delta < -0.5) delta = -0.5;
				}
				const freq = (k + delta) * binHz;
				const midi = 69 + 12 * (Math.log(freq / 440) * lsInv);
				const weight = mk;
				const angle = 2 * Math.PI * midi;
				tuningCos += weight * Math.cos(angle);
				tuningSin += weight * Math.sin(angle);

				let pc = midi % 12;
				if (pc < 0) pc += 12;
				const pos = pc * 10;
				const i0 = Math.floor(pos);
				const frac = pos - i0;
				const idx0 = ((i0 % 120) + 120) % 120;
				const idx1 = (idx0 + 1) % 120;
				pitchHistogram[idx0] += weight * (1 - frac);
				pitchHistogram[idx1] += weight * frac;
			}
		} else {
			let peakCount = 0;
			for (let k = kLookupMin; k <= kMaxPitch; k++) {
				const mk = mag[k];
				if (mk <= 0 || mk <= mag[k - 1] || mk < mag[k + 1]) continue;
				const y0 = Math.log(mag[k - 1] + 1e-12);
				const y1 = Math.log(mk + 1e-12);
				const y2 = Math.log(mag[k + 1] + 1e-12);
				const denom = y0 - 2 * y1 + y2;
				let delta = 0;
				if (denom < 0) {
					delta = (0.5 * (y0 - y2)) / denom;
					if (delta > 0.5) delta = 0.5;
					else if (delta < -0.5) delta = -0.5;
				}
				peakFrequency[peakCount] = (k + delta) * binHz;
				peakMagnitude[peakCount] = mk;
				peakCount++;
			}

			for (let p = 0; p < peakCount; p++) {
				const freq = peakFrequency[p];
				if (freq < MIN_PITCH_HZ || freq > MAX_PITCH_HZ) continue;
				const mk = peakMagnitude[p];
				let weight = mk;
				for (let ri = 0; ri < HARMONIC_RATIOS.length; ri++) {
					const expected = freq / HARMONIC_RATIOS[ri];
					if (expected < LOOKUP_MIN_HZ) continue;
					let lo = 0;
					let hi = peakCount;
					while (lo < hi) {
						const mid = (lo + hi) >> 1;
						if (peakFrequency[mid] < expected) lo = mid + 1;
						else hi = mid;
					}
					let bestErr = Infinity;
					let bestMag = 0;
					const lowerLimit = expected / 1.5;
					const upperLimit = expected * 1.5;
					for (let idx = lo - 1; idx <= lo; idx++) {
						if (idx < 0 || idx >= peakCount) continue;
						const qf = peakFrequency[idx];
						if (qf >= freq || qf > upperLimit || qf < lowerLimit) continue;
						const err = Math.abs(12 * Math.log2(qf / expected));
						if (err < bestErr) {
							bestErr = err;
							bestMag = peakMagnitude[idx];
						}
					}
					if (bestErr <= HARMONIC_TOLERANCE_SEMITONES) {
						const relative = bestMag / mk;
						const factor = 1 - harmonicAlpha * (relative > 1 ? 1 : relative);
						weight *= factor > 0 ? factor : 0;
					}
				}
				if (weight <= 0) continue;

				const midi = 69 + 12 * (Math.log(freq / 440) * lsInv);
				const angle = 2 * Math.PI * midi;
				tuningCos += weight * Math.cos(angle);
				tuningSin += weight * Math.sin(angle);

				let pc = midi % 12;
				if (pc < 0) pc += 12;
				const pos = pc * 10;
				const i0 = Math.floor(pos);
				const frac = pos - i0;
				const idx0 = ((i0 % 120) + 120) % 120;
				const idx1 = (idx0 + 1) % 120;
				pitchHistogram[idx0] += weight * (1 - frac);
				pitchHistogram[idx1] += weight * frac;
			}
		}

		if ((t + 1) % FRAME_CHUNK === 0 || t + 1 === frameCount) {
			yield (t + 1) / frameCount;
		}
	}

	return { pitchHistogram, tuningCos, tuningSin };
}

/**
 * Longer-window STFT pass for chroma/key: locally maximal harmonic peaks between 55 and 2100 Hz are parabolic-
 * interpolated in log magnitude, accumulated into a 120-bin pitch histogram (10 bins per semitone) and a weight-
 * summed circular tuning vector (`tuningCos`, `tuningSin`). Stereo/multi-channel input is already mixed to mono by
 * the caller.
 *
 * When `options.harmonicAttenuation` resolves above `0`, local-maximum peaks are collected down to
 * `max(20, 55 / 5)` Hz so sub-55 Hz fundamentals can suppress their harmonics, and each 55..2100 Hz peak's weight is
 * multiplied by `max(0, 1 - alpha * min(1, lower / peak))` for matching lower local maxima at ratios `2`, `3` and `5`
 * within `0.35` semitones. The disabled path is unchanged. Temporal median/HPSS, frequency-range restriction and
 * per-frame L2 normalization are intentionally not implemented.
 */
export function computeChromaFeatures(
	samples: Float32Array,
	sampleRate: number,
	options: ChromaOptions
): ChromaFeatures {
	return runStepsSync(computeChromaFeaturesSteps(samples, sampleRate, options));
}
