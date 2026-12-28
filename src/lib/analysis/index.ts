import type {
	AnalysisInput,
	AnalysisOptions,
	AnalyzeAudioAsyncOptions,
	Onset,
	PeakTier,
	PreAnalysis
} from './types.js';
import { mixToMonoSteps, peakAbsSteps, resampleForAnalysisSteps } from './resample.js';
import { nearestPowerOfTwo } from './fft.js';
import {
	computeChromaFeaturesSteps,
	computeOnsetFeaturesSteps,
	resolveHarmonicAttenuation,
	type OnsetFeatures
} from './spectral.js';
import { detectOnsetsSteps } from './onset.js';
import { estimateBeatSteps } from './tempo.js';
import { estimateKeyFromHistogram, type ChromaKeyResult } from './key.js';
import { KEY_PROFILES, resolveKeyProfile, type KeyProfile } from './key-profiles.js';
import { computePeakTiersSteps, sanitizePeakRates } from './peaks.js';
import { computeDisplayWaveformSteps, zeroDisplayWaveform } from './waveform.js';
import { parsePreAnalysis, serializePreAnalysis } from './validate.js';
import { openKeyOf } from './open-key.js';
import { runAsyncStages } from './async.js';
import {
	drainSteps,
	mapProgress,
	reportStage,
	type ProgressSteps,
	type StageSteps
} from './steps.js';

export type {
	AnalysisInput,
	AnalysisOptions,
	AnalysisProgress,
	AnalysisStage,
	AnalyzeAudioAsyncOptions,
	BeatGrid,
	KeyEstimate,
	Onset,
	PeakTier,
	PreAnalysis
} from './types.js';
export type { KeyProfile, KeyProfileId } from './key-profiles.js';
export { parsePreAnalysis, serializePreAnalysis, openKeyOf };
export { KEY_PROFILES };

type PreparedAnalysis = {
	sampleRate: number;
	channels: Float32Array[];
	rates: number[];
	keyProfile: KeyProfile;
	harmonicAttenuation: number;
	minBpm: number;
	maxBpm: number;
	baseWindow: number;
	baseHop: number;
	explicitWindow: boolean;
	explicitHop: boolean;
	onsetThreshold: number | undefined;
};

function prepareAnalysis(input: AnalysisInput, options?: AnalysisOptions): PreparedAnalysis {
	if (!input || typeof input !== 'object') {
		throw new TypeError('analyzeAudio: input must be an object with sampleRate and channels');
	}
	const sampleRate = input.sampleRate;
	if (typeof sampleRate !== 'number' || !Number.isFinite(sampleRate) || sampleRate <= 0) {
		throw new Error('analyzeAudio: sampleRate must be a finite number greater than 0');
	}
	const channels = input.channels;
	if (!Array.isArray(channels) || channels.length === 0) {
		throw new Error('analyzeAudio: channels must be a non-empty array');
	}
	let length = 0;
	for (let c = 0; c < channels.length; c++) {
		const channel = channels[c];
		if (!channel || typeof channel !== 'object' || typeof channel.length !== 'number') {
			throw new Error(`analyzeAudio: channels[${c}] must be an array-like of samples`);
		}
		if (channel.length > length) length = channel.length;
	}
	if (!(length > 0)) {
		throw new Error('analyzeAudio: channels must contain at least one sample');
	}

	const opts: AnalysisOptions = options && typeof options === 'object' ? options : {};
	const rates = sanitizePeakRates(opts.peaksPerSecond);
	const resolvedKeyProfile = resolveKeyProfile(opts.keyProfile);
	const harmonicAttenuation = resolveHarmonicAttenuation(opts.keyHarmonicAttenuation);

	let minBpm =
		typeof opts.minBpm === 'number' && Number.isFinite(opts.minBpm) && opts.minBpm > 0
			? opts.minBpm
			: 60;
	let maxBpm =
		typeof opts.maxBpm === 'number' && Number.isFinite(opts.maxBpm) && opts.maxBpm > 0
			? opts.maxBpm
			: 200;
	if (maxBpm < minBpm) {
		const tmp = minBpm;
		minBpm = maxBpm;
		maxBpm = tmp;
	}
	if (!(maxBpm > minBpm)) {
		minBpm = 60;
		maxBpm = 200;
	}
	const explicitWindow =
		typeof opts.windowSize === 'number' &&
		Number.isFinite(opts.windowSize) &&
		opts.windowSize >= 4;
	const explicitHop =
		typeof opts.hopSize === 'number' && Number.isFinite(opts.hopSize) && opts.hopSize >= 1;
	const baseWindow = explicitWindow ? Math.round(opts.windowSize as number) : 2048;
	const baseHop = explicitHop ? Math.round(opts.hopSize as number) : 512;
	const onsetThreshold =
		typeof opts.onsetThreshold === 'number' &&
		Number.isFinite(opts.onsetThreshold) &&
		opts.onsetThreshold > 0
			? opts.onsetThreshold
			: undefined;

	return {
		sampleRate,
		channels,
		rates,
		keyProfile: resolvedKeyProfile.profile,
		harmonicAttenuation,
		minBpm,
		maxBpm,
		baseWindow,
		baseHop,
		explicitWindow,
		explicitHop,
		onsetThreshold
	};
}

function* analyzeKeySteps(
	histogram: Float64Array,
	tuningCos: number,
	tuningSin: number,
	profile: KeyProfile
): ProgressSteps<ChromaKeyResult> {
	const result = estimateKeyFromHistogram(histogram, tuningCos, tuningSin, profile);
	yield 1;
	return result;
}

function* analyzeSilence(
	sampleRate: number,
	duration: number,
	tiers: PeakTier[],
	waveform: number[],
	profile: KeyProfile
): StageSteps<PreAnalysis> {
	const key = yield* reportStage('key', analyzeKeySteps(new Float64Array(120), 0, 0, profile));
	return {
		version: 1,
		duration,
		sampleRate,
		peaks: { tiers },
		waveform,
		onsets: [],
		beat: { bpm: 0, offset: 0, confidence: 0, beats: [], candidates: [] },
		key: {
			tonic: key.tonic,
			mode: key.mode,
			confidence: key.confidence,
			openKey: key.openKey,
			profile: key.profile
		}
	};
}

function* analyzePeaksSteps(
	mono: Float32Array,
	sampleRate: number,
	duration: number,
	rates: number[]
): ProgressSteps<{ tiers: PeakTier[]; maxAbs: number; waveform: number[] }> {
	const tiers = yield* mapProgress(
		computePeakTiersSteps(mono, sampleRate, duration, rates),
		0,
		0.65
	);
	const maxAbs = yield* mapProgress(peakAbsSteps(mono), 0.65, 0.75);
	const waveform = yield* mapProgress(
		!(maxAbs > 1e-12) ? zeroDisplayWaveformSteps() : computeDisplayWaveformSteps(mono),
		0.75,
		1
	);
	return { tiers, maxAbs, waveform };
}

function* zeroDisplayWaveformSteps(): ProgressSteps<number[]> {
	yield 1;
	return zeroDisplayWaveform();
}

function* analyzeOnsetsSteps(
	analysisSamples: Float32Array,
	analysisRate: number,
	duration: number,
	onsetWindow: number,
	onsetHop: number,
	onsetThreshold: number | undefined
): ProgressSteps<{
	onsetFeatures: OnsetFeatures;
	onsets: Onset[];
}> {
	const onsetFeatures = yield* mapProgress(
		computeOnsetFeaturesSteps(analysisSamples, analysisRate, {
			windowSize: onsetWindow,
			hopSize: onsetHop
		}),
		0,
		0.85
	);
	const onsets = yield* mapProgress(
		detectOnsetsSteps(onsetFeatures.odf, onsetFeatures.centroid, onsetFeatures.hopSeconds, {
			onsetThreshold,
			windowSize: onsetWindow,
			hopSize: onsetHop,
			sampleRate: analysisRate,
			duration
		}),
		0.85,
		1
	);
	return { onsetFeatures, onsets };
}

function* analysisPipeline(prepared: PreparedAnalysis): StageSteps<PreAnalysis> {
	const {
		sampleRate,
		channels,
		rates,
		keyProfile,
		harmonicAttenuation,
		minBpm,
		maxBpm,
		baseWindow,
		baseHop,
		explicitWindow,
		explicitHop,
		onsetThreshold
	} = prepared;

	const mono = yield* reportStage('mix', mixToMonoSteps(channels));
	const duration = mono.length / sampleRate;
	const { tiers, maxAbs, waveform } = yield* reportStage(
		'peaks',
		analyzePeaksSteps(mono, sampleRate, duration, rates)
	);

	if (!(maxAbs > 1e-12)) {
		return yield* analyzeSilence(sampleRate, duration, tiers, waveform, keyProfile);
	}

	const resampled = yield* reportStage('resample', resampleForAnalysisSteps(mono, sampleRate));
	const analysisSamples = resampled.samples;
	const analysisRate = resampled.sampleRate;
	const timeScale = analysisRate / sampleRate;
	const referenceScale = analysisRate / 44100;
	const referenceWindow = Math.max(
		16,
		nearestPowerOfTwo(
			Math.max(16, Math.round(baseWindow * (explicitWindow ? timeScale : referenceScale)))
		)
	);
	const referenceHop = Math.max(
		1,
		Math.round(baseHop * (explicitHop ? timeScale : referenceScale))
	);

	// Short window for transient timing; longer window for pitch/chroma resolution.
	const onsetWindow = Math.max(32, nearestPowerOfTwo(referenceWindow / 2));
	const onsetHop = Math.max(1, Math.round(referenceHop / 2));
	const chromaWindow = Math.max(128, nearestPowerOfTwo(referenceWindow * 2));
	const chromaHop = Math.max(1, Math.round(referenceHop * 8));

	const { onsetFeatures, onsets } = yield* reportStage(
		'onsets',
		analyzeOnsetsSteps(
			analysisSamples,
			analysisRate,
			duration,
			onsetWindow,
			onsetHop,
			onsetThreshold
		)
	);
	const beat = yield* reportStage(
		'tempo',
		estimateBeatSteps(onsetFeatures.odf, onsets, {
			hopSeconds: onsetFeatures.hopSeconds,
			duration,
			minBpm,
			maxBpm
		})
	);

	const chromaFeatures = yield* reportStage(
		'chroma',
		computeChromaFeaturesSteps(analysisSamples, analysisRate, {
			windowSize: chromaWindow,
			hopSize: chromaHop,
			harmonicAttenuation
		})
	);
	const keyResult = yield* reportStage(
		'key',
		analyzeKeySteps(
			chromaFeatures.pitchHistogram,
			chromaFeatures.tuningCos,
			chromaFeatures.tuningSin,
			keyProfile
		)
	);

	return {
		version: 1,
		duration,
		sampleRate,
		peaks: { tiers },
		waveform,
		onsets,
		beat,
		key: {
			tonic: keyResult.tonic,
			mode: keyResult.mode,
			confidence: keyResult.confidence,
			openKey: keyResult.openKey,
			profile: keyResult.profile
		}
	};
}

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
export function analyzeAudio(input: AnalysisInput, options?: AnalysisOptions): PreAnalysis {
	const prepared = prepareAnalysis(input, options);
	return drainSteps(analysisPipeline(prepared));
}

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
export async function analyzeAudioAsync(
	input: AnalysisInput,
	options?: AnalyzeAudioAsyncOptions
): Promise<PreAnalysis> {
	const prepared = prepareAnalysis(input, options);
	return runAsyncStages(analysisPipeline(prepared), options);
}
