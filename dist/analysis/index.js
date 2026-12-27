import { mixToMono, peakAbs, resampleForAnalysis } from './resample.js';
import { nearestPowerOfTwo } from './fft.js';
import { computeChromaFeatures, computeOnsetFeatures, resolveHarmonicAttenuation } from './spectral.js';
import { detectOnsets } from './onset.js';
import { estimateBeat } from './tempo.js';
import { estimateKeyFromHistogram } from './key.js';
import { KEY_PROFILES, resolveKeyProfile } from './key-profiles.js';
import { computePeakTiers, sanitizePeakRates } from './peaks.js';
import { parsePreAnalysis, serializePreAnalysis } from './validate.js';
import { openKeyOf } from './open-key.js';
export { parsePreAnalysis, serializePreAnalysis, openKeyOf };
export { KEY_PROFILES };
function silenceAnalysis(mono, sampleRate, duration, rates, profile) {
    const key = estimateKeyFromHistogram(new Float64Array(120), 0, 0, profile);
    return {
        version: 1,
        duration,
        sampleRate,
        peaks: { tiers: computePeakTiers(mono, sampleRate, duration, rates) },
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
/**
 * Run offline pre-analysis over decoded audio and return a JSON-serialisable `PreAnalysis` value.
 *
 * `input.sampleRate` must be a finite number greater than `0` and `input.channels` must be a non-empty array of
 * array-like sample buffers whose longest channel has at least one sample; invalid shapes throw (`TypeError` for a
 * non-object `input`, `Error` for the remaining checks). Channels are averaged into a mono mix at the input rate
 * (non-finite samples become `0`, mismatched channel lengths are padded with silence).
 *
 * Multi-resolution signed min/max peak tiers are computed from the mono mix at the input rate (default tiers
 * `[16, 128]` buckets per second). If the mix peak is `<= 1e-12` the call returns a silent analysis early: peak tiers
 * only (all zero values), no onsets, a zeroed beat grid and C major with confidence `0` (`openKey: '1d'`) under the
 * resolved `keyProfile`. Otherwise the mono mix is low-pass filtered and resampled to about `ANALYSIS_RATE` (22.05 kHz;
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
 */
export function analyzeAudio(input, options) {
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
        if (channel.length > length)
            length = channel.length;
    }
    if (!(length > 0)) {
        throw new Error('analyzeAudio: channels must contain at least one sample');
    }
    const opts = options && typeof options === 'object' ? options : {};
    const rates = sanitizePeakRates(opts.peaksPerSecond);
    const resolvedKeyProfile = resolveKeyProfile(opts.keyProfile);
    const harmonicAttenuation = resolveHarmonicAttenuation(opts.keyHarmonicAttenuation);
    let minBpm = typeof opts.minBpm === 'number' && Number.isFinite(opts.minBpm) && opts.minBpm > 0
        ? opts.minBpm
        : 60;
    let maxBpm = typeof opts.maxBpm === 'number' && Number.isFinite(opts.maxBpm) && opts.maxBpm > 0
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
    const explicitWindow = typeof opts.windowSize === 'number' &&
        Number.isFinite(opts.windowSize) &&
        opts.windowSize >= 4;
    const explicitHop = typeof opts.hopSize === 'number' && Number.isFinite(opts.hopSize) && opts.hopSize >= 1;
    const baseWindow = explicitWindow ? Math.round(opts.windowSize) : 2048;
    const baseHop = explicitHop ? Math.round(opts.hopSize) : 512;
    const onsetThreshold = typeof opts.onsetThreshold === 'number' &&
        Number.isFinite(opts.onsetThreshold) &&
        opts.onsetThreshold > 0
        ? opts.onsetThreshold
        : undefined;
    const mono = mixToMono(channels);
    const duration = mono.length / sampleRate;
    const tiers = computePeakTiers(mono, sampleRate, duration, rates);
    if (!(peakAbs(mono) > 1e-12)) {
        return silenceAnalysis(mono, sampleRate, duration, rates, resolvedKeyProfile.profile);
    }
    const resampled = resampleForAnalysis(mono, sampleRate);
    const analysisSamples = resampled.samples;
    const analysisRate = resampled.sampleRate;
    const timeScale = analysisRate / sampleRate;
    const referenceScale = analysisRate / 44100;
    const referenceWindow = Math.max(16, nearestPowerOfTwo(Math.max(16, Math.round(baseWindow * (explicitWindow ? timeScale : referenceScale)))));
    const referenceHop = Math.max(1, Math.round(baseHop * (explicitHop ? timeScale : referenceScale)));
    // Short window for transient timing; longer window for pitch/chroma resolution.
    const onsetWindow = Math.max(32, nearestPowerOfTwo(referenceWindow / 2));
    const onsetHop = Math.max(1, Math.round(referenceHop / 2));
    const chromaWindow = Math.max(128, nearestPowerOfTwo(referenceWindow * 2));
    const chromaHop = Math.max(1, Math.round(referenceHop * 8));
    const onsetFeatures = computeOnsetFeatures(analysisSamples, analysisRate, {
        windowSize: onsetWindow,
        hopSize: onsetHop
    });
    const onsets = detectOnsets(onsetFeatures.odf, onsetFeatures.centroid, onsetFeatures.hopSeconds, {
        onsetThreshold,
        windowSize: onsetWindow,
        hopSize: onsetHop,
        sampleRate: analysisRate,
        duration
    });
    const beat = estimateBeat(onsetFeatures.odf, onsets, {
        hopSeconds: onsetFeatures.hopSeconds,
        duration,
        minBpm,
        maxBpm
    });
    const chromaFeatures = computeChromaFeatures(analysisSamples, analysisRate, {
        windowSize: chromaWindow,
        hopSize: chromaHop,
        harmonicAttenuation
    });
    const keyResult = estimateKeyFromHistogram(chromaFeatures.pitchHistogram, chromaFeatures.tuningCos, chromaFeatures.tuningSin, resolvedKeyProfile.profile);
    return {
        version: 1,
        duration,
        sampleRate,
        peaks: { tiers },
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
