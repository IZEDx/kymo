import { openKeyOf } from './open-key.js';
const TONICS = new Set(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']);
const BANDS = new Set(['low', 'mid', 'high']);
const OPEN_KEY_RE = /^(?:[1-9]|1[0-2])[dm]$/;
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function fail(path, message) {
    throw new Error(`Invalid PreAnalysis at ${path}: ${message}`);
}
function requireNumber(value, path) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        fail(path, 'expected a finite number');
    }
    return value;
}
function requireNumberArray(value, path) {
    if (!Array.isArray(value))
        fail(path, 'expected an array of numbers');
    const result = new Array(value.length);
    for (let i = 0; i < value.length; i++) {
        const v = value[i];
        if (typeof v !== 'number' || !Number.isFinite(v)) {
            fail(`${path}[${i}]`, 'expected a finite number');
        }
        result[i] = v === 0 ? 0 : v;
    }
    return result;
}
function requireConfidence(value, path) {
    const v = requireNumber(value, path);
    if (v < 0 || v > 1)
        fail(path, 'expected a number in 0..1');
    return v;
}
function validatePeakTier(value, path, duration) {
    if (!isRecord(value))
        fail(path, 'expected an object');
    const pps = requireNumber(value.peaksPerSecond, `${path}.peaksPerSecond`);
    if (!(pps > 0))
        fail(`${path}.peaksPerSecond`, 'expected a positive number');
    const min = requireNumberArray(value.min, `${path}.min`);
    const max = requireNumberArray(value.max, `${path}.max`);
    if (min.length !== max.length) {
        fail(path, 'min and max lengths differ');
    }
    const expected = Math.max(1, Math.ceil(duration * pps));
    if (min.length !== expected) {
        fail(path, `expected ${expected} buckets, got ${min.length}`);
    }
    for (let i = 0; i < min.length; i++) {
        if (min[i] < -1 || min[i] > 1)
            fail(`${path}.min[${i}]`, 'expected a value in -1..1');
        if (max[i] < -1 || max[i] > 1)
            fail(`${path}.max[${i}]`, 'expected a value in -1..1');
        if (min[i] > max[i])
            fail(path, `min[${i}] exceeds max[${i}]`);
    }
    return { peaksPerSecond: pps, min, max };
}
function validateOnset(value, path) {
    if (!isRecord(value))
        fail(path, 'expected an object');
    const time = requireNumber(value.time, `${path}.time`);
    if (time < 0)
        fail(`${path}.time`, 'expected a non-negative number');
    const strength = requireConfidence(value.strength, `${path}.strength`);
    const onset = { time, strength };
    if (value.band !== undefined) {
        if (typeof value.band !== 'string' || !BANDS.has(value.band)) {
            fail(`${path}.band`, 'expected "low", "mid" or "high"');
        }
        onset.band = value.band;
    }
    return onset;
}
function validateBeat(value) {
    if (!isRecord(value))
        fail('beat', 'expected an object');
    const bpm = requireNumber(value.bpm, 'beat.bpm');
    if (bpm < 0)
        fail('beat.bpm', 'expected a non-negative number');
    const offset = requireNumber(value.offset, 'beat.offset');
    if (offset < 0)
        fail('beat.offset', 'expected a non-negative number');
    const confidence = requireConfidence(value.confidence, 'beat.confidence');
    const beats = requireNumberArray(value.beats, 'beat.beats');
    for (let i = 0; i < beats.length; i++) {
        if (beats[i] < 0)
            fail(`beat.beats[${i}]`, 'expected a non-negative number');
        if (i > 0 && beats[i] < beats[i - 1]) {
            fail('beat.beats', 'expected beat times in ascending order');
        }
    }
    const candidates = requireNumberArray(value.candidates, 'beat.candidates');
    for (let i = 0; i < candidates.length; i++) {
        if (candidates[i] <= 0)
            fail(`beat.candidates[${i}]`, 'expected a positive number');
    }
    return { bpm, offset, confidence, beats, candidates };
}
/**
 * Validate a `KeyEstimate` object and normalize its `profile`. `key.profile` is optional for legacy compatibility:
 * when present it must be a non-empty string and is preserved; when absent (serialized analyses from before profile
 * selection, which always scored with Krumhansl-Kessler) it normalizes to `'krumhansl-kessler'`.
 */
function validateKey(value) {
    if (!isRecord(value))
        fail('key', 'expected an object');
    if (typeof value.tonic !== 'string' || !TONICS.has(value.tonic)) {
        fail('key.tonic', 'expected a canonical tonic note name');
    }
    if (value.mode !== 'major' && value.mode !== 'minor') {
        fail('key.mode', 'expected "major" or "minor"');
    }
    const confidence = requireConfidence(value.confidence, 'key.confidence');
    if (typeof value.openKey !== 'string' || !OPEN_KEY_RE.test(value.openKey)) {
        fail('key.openKey', 'expected an Open Key code such as "1d" or "5m"');
    }
    // Ensure the tonic is parseable and the Open Key code matches it.
    const expectedOpenKey = openKeyOf(value.tonic, value.mode);
    if (value.openKey !== expectedOpenKey) {
        fail('key.openKey', `expected ${expectedOpenKey} for ${value.tonic} ${value.mode}`);
    }
    // Legacy serialized analyses predate profile selection and scored with Krumhansl-Kessler.
    let profile = 'krumhansl-kessler';
    if (value.profile !== undefined) {
        if (typeof value.profile !== 'string' || value.profile.trim().length === 0) {
            fail('key.profile', 'expected a non-empty string');
        }
        profile = value.profile;
    }
    return {
        tonic: value.tonic,
        mode: value.mode,
        confidence,
        openKey: value.openKey,
        profile
    };
}
/**
 * Validate and normalise an untrusted `PreAnalysis` value (for example `JSON.parse(serializePreAnalysis(pre))`).
 *
 * Checks version `1`, finite non-negative duration, positive sample rate, peak-tier lengths (`max(1,
 * ceil(duration * peaksPerSecond))`, matching `computePeakTiers`) and `-1..1` ordered
 * min/max values, an exactly 256-element `waveform` array of finite `0..1` values, non-negative sorted onsets with
 * `0..1` strength and valid optional bands, beat grid bounds and
 * ascending beats, canonical tonic/mode/confidence, an Open Key code matching the key, and an optional non-empty
 * `key.profile` string (preserved when present; legacy key data without `profile` normalizes to
 * `'krumhansl-kessler'`, the profile older serialized analyses used). Returns a fresh object;
 * unknown top-level fields are dropped and `extensions` is shallow-copied. Throws `Error` with the invalid path on
 * failure.
 */
export function parsePreAnalysis(value) {
    if (!isRecord(value))
        throw new Error('Invalid PreAnalysis: expected an object');
    if (value.version !== 1) {
        fail('version', `expected 1, got ${String(value.version)}`);
    }
    const duration = requireNumber(value.duration, 'duration');
    if (duration < 0)
        fail('duration', 'expected a non-negative number');
    const sampleRate = requireNumber(value.sampleRate, 'sampleRate');
    if (!(sampleRate > 0))
        fail('sampleRate', 'expected a positive number');
    if (!isRecord(value.peaks))
        fail('peaks', 'expected an object');
    if (!Array.isArray(value.peaks.tiers))
        fail('peaks.tiers', 'expected an array');
    const tiers = value.peaks.tiers.map((tier, i) => validatePeakTier(tier, `peaks.tiers[${i}]`, duration));
    const waveform = requireNumberArray(value.waveform, 'waveform');
    if (waveform.length !== 256) {
        fail('waveform', `expected exactly 256 values, got ${waveform.length}`);
    }
    for (let i = 0; i < waveform.length; i++) {
        if (waveform[i] < 0 || waveform[i] > 1) {
            fail(`waveform[${i}]`, 'expected a value in 0..1');
        }
    }
    if (!Array.isArray(value.onsets))
        fail('onsets', 'expected an array');
    const onsets = value.onsets.map((onset, i) => validateOnset(onset, `onsets[${i}]`));
    const beat = validateBeat(value.beat);
    const key = validateKey(value.key);
    const result = {
        version: 1,
        duration,
        sampleRate,
        peaks: { tiers },
        waveform,
        onsets,
        beat,
        key
    };
    if (value.extensions !== undefined) {
        if (!isRecord(value.extensions))
            fail('extensions', 'expected an object');
        result.extensions = { ...value.extensions };
    }
    return result;
}
/** Serialise a `PreAnalysis` value to compact JSON; the result is intended for `parsePreAnalysis` or storage. */
export function serializePreAnalysis(pre) {
    return JSON.stringify(pre);
}
export { openKeyOf };
