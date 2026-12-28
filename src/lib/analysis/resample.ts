import { runStepsSync, type ProgressSteps } from './steps.js';

/** Target analysis sample rate in Hz (~22.05 kHz) used by pre-analysis resampling. */
export const ANALYSIS_RATE = 22050;

const CHUNK_SAMPLES = 4096;

/**
 * Mix channels to a sanitised mono Float32Array while reporting incremental progress.
 *
 * Uses the longest channel length, averages active channels (a single channel is copied), treats non-finite samples
 * and missing samples on shorter channels as zero, and never returns NaN/Infinity.
 */
export function* mixToMonoSteps(channels: Float32Array[]): ProgressSteps<Float32Array> {
	let length = 0;
	for (let c = 0; c < channels.length; c++) {
		const channel = channels[c];
		if (channel && channel.length > length) length = channel.length;
	}
	const mono = new Float32Array(length);
	if (channels.length === 1) {
		const ch = channels[0];
		for (let start = 0; start < length; start += CHUNK_SAMPLES) {
			const end = Math.min(length, start + CHUNK_SAMPLES);
			for (let i = start; i < end; i++) {
				const v = ch[i];
				mono[i] = Number.isFinite(v) ? v : 0;
			}
			yield end / length;
		}
		return mono;
	}
	let total = length;
	for (let c = 0; c < channels.length; c++) {
		const ch = channels[c];
		if (ch) total += Math.min(length, ch.length);
	}
	let processed = 0;
	const inv = 1 / channels.length;
	for (let c = 0; c < channels.length; c++) {
		const ch = channels[c];
		if (!ch) continue;
		const n = Math.min(length, ch.length);
		for (let start = 0; start < n; start += CHUNK_SAMPLES) {
			const end = Math.min(n, start + CHUNK_SAMPLES);
			for (let i = start; i < end; i++) {
				const v = ch[i];
				if (Number.isFinite(v)) mono[i] += v * inv;
			}
			processed += end - start;
			yield processed / total;
		}
	}
	// Non-finite values contributed zero above; clamp exceptional tiny overflow.
	for (let start = 0; start < length; start += CHUNK_SAMPLES) {
		const end = Math.min(length, start + CHUNK_SAMPLES);
		for (let i = start; i < end; i++) {
			const v = mono[i];
			if (!Number.isFinite(v)) mono[i] = 0;
		}
		processed += end - start;
		yield processed / total;
	}
	return mono;
}

/**
 * Mix channels to a sanitised mono Float32Array.
 *
 * Uses the longest channel length, averages active channels (a single channel is copied), treats non-finite samples
 * and missing samples on shorter channels as zero, and never returns NaN/Infinity.
 */
export function mixToMono(channels: Float32Array[]): Float32Array {
	return runStepsSync(mixToMonoSteps(channels));
}

type BiquadCoefficients = { b0: number; b1: number; b2: number; a1: number; a2: number };

function lowpass(cutoff: number, sampleRate: number, q: number): BiquadCoefficients {
	const w0 = (2 * Math.PI * cutoff) / sampleRate;
	const cosW = Math.cos(w0);
	const alpha = Math.sin(w0) / (2 * q);
	const a0 = 1 + alpha;
	const b0 = (1 - cosW) / 2;
	return {
		b0: b0 / a0,
		b1: (1 - cosW) / a0,
		b2: b0 / a0,
		a1: (-2 * cosW) / a0,
		a2: (1 - alpha) / a0
	};
}

/**
 * Low-pass and linearly resample mono audio to about 22.05 kHz while reporting incremental progress.
 *
 * Inputs at or below `ANALYSIS_RATE` are returned as the same `samples` array with the original `sampleRate`. Higher
 * rates pass through a fourth-order Butterworth low-pass at `0.42 * ANALYSIS_RATE` (two biquad sections) and linear
 * interpolation to `floor((length - 1) / (inputRate / ANALYSIS_RATE)) + 1` samples, with non-finite outputs zeroed.
 */
export function* resampleForAnalysisSteps(
	mono: Float32Array,
	inputRate: number
): ProgressSteps<{
	/** Mono sample buffer at `sampleRate`; the original `mono` array unchanged when `inputRate <= ANALYSIS_RATE`, otherwise a new low-passed/linearly interpolated array. */
	samples: Float32Array;
	/** Effective sample rate of `samples` in Hz: the original `inputRate` when no downsampling occurs, otherwise `ANALYSIS_RATE` (`22050`). */
	sampleRate: number;
}> {
	if (inputRate <= ANALYSIS_RATE) {
		return { samples: mono, sampleRate: inputRate };
	}
	const ratio = inputRate / ANALYSIS_RATE;
	const inputLength = mono.length;
	const outputLength = Math.max(1, Math.floor((inputLength - 1) / ratio) + 1);
	const out = new Float32Array(outputLength);

	// Fourth-order Butterworth low-pass (two biquad sections), slightly below target Nyquist.
	const cutoff = 0.42 * ANALYSIS_RATE;
	const sec1 = lowpass(cutoff, inputRate, 0.5411961);
	const sec2 = lowpass(cutoff, inputRate, 1.306563);

	// Transposed direct-form II state for both sections.
	let s11 = 0;
	let s12 = 0;
	let s21 = 0;
	let s22 = 0;

	const processSample = (x: number): number => {
		const y1 = sec1.b0 * x + s11;
		s11 = sec1.b1 * x - sec1.a1 * y1 + s12;
		s12 = sec1.b2 * x - sec1.a2 * y1;
		const y2 = sec2.b0 * y1 + s21;
		s21 = sec2.b1 * y1 - sec2.a1 * y2 + s22;
		s22 = sec2.b2 * y1 - sec2.a2 * y2;
		return y2;
	};

	// Stream the filter and hold the two filtered values needed for interpolation.
	let idxA = 0;
	let valA = processSample(mono[0]);
	let valB = inputLength > 1 ? processSample(mono[1]) : valA;
	let nextInput = 2;

	for (let start = 0; start < outputLength; start += CHUNK_SAMPLES) {
		const end = Math.min(outputLength, start + CHUNK_SAMPLES);
		for (let i = start; i < end; i++) {
			const pos = i * ratio;
			let k = Math.floor(pos);
			if (k >= inputLength) k = inputLength - 1;
			const frac = pos - k;
			while (k > idxA) {
				idxA++;
				valA = valB;
				if (nextInput < inputLength) {
					valB = processSample(mono[nextInput++]);
				} else {
					valB = valA;
				}
			}
			const value = frac > 0 ? valA + (valB - valA) * frac : valA;
			out[i] = Number.isFinite(value) ? value : 0;
		}
		yield end / outputLength;
	}
	return { samples: out, sampleRate: ANALYSIS_RATE };
}

/**
 * Low-pass and linearly resample mono audio to about 22.05 kHz.
 *
 * Inputs at or below `ANALYSIS_RATE` are returned as the same `samples` array with the original `sampleRate`. Higher
 * rates pass through a fourth-order Butterworth low-pass at `0.42 * ANALYSIS_RATE` (two biquad sections) and linear
 * interpolation to `floor((length - 1) / (inputRate / ANALYSIS_RATE)) + 1` samples, with non-finite outputs zeroed.
 *
 * @returns `{ samples, sampleRate }` where `sampleRate` is the input rate when unchanged or `ANALYSIS_RATE` after
 * downsampling.
 */
export function resampleForAnalysis(
	mono: Float32Array,
	inputRate: number
): {
	/** Mono sample buffer at `sampleRate`; the original `mono` array unchanged when `inputRate <= ANALYSIS_RATE`, otherwise a new low-passed/linearly interpolated array of `max(1, floor((length - 1) / (inputRate / ANALYSIS_RATE)) + 1)` samples. */
	samples: Float32Array;
	/** Effective sample rate of `samples` in Hz: the original `inputRate` when no downsampling occurs, otherwise `ANALYSIS_RATE` (`22050`). */
	sampleRate: number;
} {
	return runStepsSync(resampleForAnalysisSteps(mono, inputRate));
}

/** Largest absolute sample value in `values`, reporting incremental progress; `0` for an empty array. */
export function* peakAbsSteps(values: Float32Array): ProgressSteps<number> {
	let max = 0;
	const length = values.length;
	for (let start = 0; start < length; start += CHUNK_SAMPLES) {
		const end = Math.min(length, start + CHUNK_SAMPLES);
		for (let i = start; i < end; i++) {
			const a = Math.abs(values[i]);
			if (a > max) max = a;
		}
		yield end / length;
	}
	return max;
}

/** Largest absolute sample value in `values`, or `0` for an empty array. */
export function peakAbs(values: Float32Array): number {
	return runStepsSync(peakAbsSteps(values));
}
