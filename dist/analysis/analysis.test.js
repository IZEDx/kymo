import { describe, expect, test } from 'bun:test';
import { analyzeAudio, openKeyOf, parsePreAnalysis, serializePreAnalysis } from './index.js';
import { computePeakTiers } from './peaks.js';
import { computeDisplayWaveform, DISPLAY_WAVEFORM_BUCKETS } from './waveform.js';
function makeRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}
function makeGrid(bpm, offset, options = {}) {
    const instrument = options.instrument ?? 'click';
    const duration = options.duration ?? 8;
    const sampleRate = options.sampleRate ?? 44100;
    const noise = options.noise ?? 0;
    const rand = makeRandom(options.seed ?? 12345);
    const n = Math.round(sampleRate * duration);
    const samples = new Float32Array(n);
    if (noise > 0) {
        for (let i = 0; i < n; i++)
            samples[i] = (rand() * 2 - 1) * noise;
    }
    const expected = [];
    const period = 60 / bpm;
    for (let t = offset; t < duration - 0.05; t += period) {
        expected.push(t);
        const start = Math.round(t * sampleRate);
        if (start < 0 || start >= n)
            continue;
        if (instrument === 'click') {
            samples[start] += 0.9;
            if (start + 1 < n)
                samples[start + 1] -= 0.5;
            if (start + 2 < n)
                samples[start + 2] += 0.25;
        }
        else if (instrument === 'kick') {
            const length = Math.min(n - start, Math.round(sampleRate * 0.12));
            for (let j = 0; j < length; j++) {
                const tt = j / sampleRate;
                const freq = 60 + 80 * Math.exp(-tt * 35);
                samples[start + j] += 0.9 * Math.exp(-tt * 28) * Math.sin(2 * Math.PI * freq * tt);
            }
        }
        else {
            const length = Math.min(n - start, Math.round(sampleRate * 0.1));
            for (let j = 0; j < length; j++) {
                const tt = j / sampleRate;
                samples[start + j] +=
                    0.5 * Math.exp(-tt * 35) * (rand() * 2 - 1) +
                        0.35 * Math.exp(-tt * 45) * Math.sin(2 * Math.PI * 180 * tt);
            }
        }
    }
    return { input: { sampleRate, channels: [samples] }, expected };
}
const MIDI_A4 = 440;
function midiToHz(midi) {
    return MIDI_A4 * Math.pow(2, (midi - 69) / 12);
}
function makeProgression(roots, options = {}) {
    const mode = options.mode ?? 'major';
    const intervals = options.intervals ?? (mode === 'major' ? [0, 4, 7] : [0, 3, 7]);
    const detune = options.detuneSemitones ?? 0;
    const durationPerChord = options.durationPerChord ?? 1.5;
    const sampleRate = options.sampleRate ?? 44100;
    const duration = roots.length * durationPerChord;
    const n = Math.round(duration * sampleRate);
    const samples = new Float32Array(n);
    for (let c = 0; c < roots.length; c++) {
        const start = Math.round(c * durationPerChord * sampleRate);
        const length = Math.round(durationPerChord * sampleRate);
        for (let j = 0; j < length && start + j < n; j++) {
            const t = j / sampleRate;
            const fade = Math.min(1, t / 0.02, (durationPerChord - t) / 0.02);
            let value = 0;
            for (const interval of intervals) {
                const freq = midiToHz(roots[c] + interval + detune);
                value += Math.sin(2 * Math.PI * freq * t);
                if (options.harmonics) {
                    value += 0.25 * Math.sin(2 * Math.PI * 2 * freq * t);
                }
            }
            samples[start + j] += 0.2 * Math.max(0, fade) * value;
        }
    }
    return { sampleRate, channels: [samples] };
}
function assertFiniteNumbers(value, path = 'value') {
    if (typeof value === 'number') {
        if (!Number.isFinite(value))
            throw new Error(`${path} is not finite: ${value}`);
    }
    else if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++)
            assertFiniteNumbers(value[i], `${path}[${i}]`);
    }
    else if (value !== null && typeof value === 'object') {
        for (const [key, nested] of Object.entries(value)) {
            assertFiniteNumbers(nested, `${path}.${key}`);
        }
    }
}
function checkParsed(result) {
    assertFiniteNumbers(result);
    const roundTrip = parsePreAnalysis(JSON.parse(serializePreAnalysis(result)));
    expect(roundTrip).toEqual(result);
}
describe('analyzeAudio validation and robustness', () => {
    test('rejects invalid input shapes and sample rates', () => {
        const validChannels = [new Float32Array(16)];
        expect(() => analyzeAudio({ sampleRate: 0, channels: validChannels })).toThrow();
        expect(() => analyzeAudio({ sampleRate: -44100, channels: validChannels })).toThrow();
        expect(() => analyzeAudio({ sampleRate: Number.NaN, channels: validChannels })).toThrow();
        expect(() => analyzeAudio({ sampleRate: Infinity, channels: validChannels })).toThrow();
        expect(() => analyzeAudio({ sampleRate: 44100, channels: [] })).toThrow();
        expect(() => analyzeAudio({ sampleRate: 44100, channels: [new Float32Array(0)] })).toThrow();
        expect(() => analyzeAudio({ sampleRate: 44100, channels: [null] })).toThrow();
        expect(() => analyzeAudio(null)).toThrow();
    });
    test('rejects zero-sample (zero-duration) audio input', () => {
        expect(() => analyzeAudio({ sampleRate: 44100, channels: [new Float32Array(0)] })).toThrow(/at least one sample/);
    });
    test('silence returns finite zeros and C major fallback', () => {
        const result = analyzeAudio({
            sampleRate: 44100,
            channels: [new Float32Array(44100), new Float32Array(44100)]
        });
        expect(result.version).toBe(1);
        expect(result.duration).toBeCloseTo(1, 6);
        expect(result.sampleRate).toBe(44100);
        expect(result.onsets).toEqual([]);
        expect(result.beat).toEqual({
            bpm: 0,
            offset: 0,
            confidence: 0,
            beats: [],
            candidates: []
        });
        expect(result.key).toEqual({
            tonic: 'C',
            mode: 'major',
            confidence: 0,
            openKey: '1d',
            profile: 'shaath'
        });
        expect(result.peaks.tiers.map((tier) => tier.peaksPerSecond)).toEqual([16, 128]);
        for (const tier of result.peaks.tiers) {
            expect(tier.min.length).toBe(Math.ceil(result.duration * tier.peaksPerSecond));
            expect(tier.max.length).toBe(tier.min.length);
            expect(tier.min.every((v) => v === 0)).toBe(true);
            expect(tier.max.every((v) => v === 0)).toBe(true);
        }
        expect(result.waveform).toHaveLength(256);
        expect(result.waveform.every((v) => v === 0)).toBe(true);
        checkParsed(result);
        const json = serializePreAnalysis(result);
        expect(json.includes('NaN')).toBe(false);
        expect(json.includes('Infinity')).toBe(false);
    });
    test('non-finite samples are sanitized without NaN or Infinity leakage', () => {
        const data = new Float32Array(44100 * 2);
        for (let i = 0; i < data.length; i++) {
            const phase = i / 44100;
            data[i] = Math.sin(2 * Math.PI * 440 * phase) * 0.2;
        }
        data[100] = Number.NaN;
        data[200] = Infinity;
        data[300] = -Infinity;
        const result = analyzeAudio({ sampleRate: 44100, channels: [data] });
        assertFiniteNumbers(result);
        checkParsed(result);
        const json = serializePreAnalysis(result);
        expect(json.includes('NaN')).toBe(false);
        expect(json.includes('Infinity')).toBe(false);
        expect(json.includes('null')).toBe(false);
        for (const tier of result.peaks.tiers) {
            expect(tier.min.every((v) => v >= -1 && v <= 1)).toBe(true);
            expect(tier.max.every((v) => v >= -1 && v <= 1)).toBe(true);
        }
        const onlyBad = new Float32Array([Number.NaN, Infinity, -Infinity, 0]);
        const silent = analyzeAudio({ sampleRate: 4, channels: [onlyBad] });
        expect(silent.beat.bpm).toBe(0);
        expect(silent.key.confidence).toBe(0);
        checkParsed(silent);
    });
    test('handles short clips, stereo and mismatched channel lengths', () => {
        for (const length of [1, 2, 10, 100, 1000]) {
            const samples = new Float32Array(length);
            samples[0] = 0.5;
            if (length > 2)
                samples[length - 1] = -0.25;
            const result = analyzeAudio({ sampleRate: 44100, channels: [samples] });
            assertFiniteNumbers(result);
            checkParsed(result);
        }
        const grid = makeGrid(120, 0.15, { duration: 4 });
        const mono = grid.input.channels[0];
        const stereo = analyzeAudio({
            sampleRate: grid.input.sampleRate,
            channels: [mono, mono.slice()]
        });
        assertFiniteNumbers(stereo);
        expect(Math.abs(stereo.beat.bpm - 120) / 120).toBeLessThan(0.01);
        expect(stereo.duration).toBeCloseTo(4, 6);
        const mismatched = analyzeAudio({
            sampleRate: 44100,
            channels: [new Float32Array([1, 0, 0]), new Float32Array(4410)]
        });
        assertFiniteNumbers(mismatched);
        expect(mismatched.duration).toBeCloseTo(0.1, 6);
        checkParsed(mismatched);
        const panned = analyzeAudio({
            sampleRate: 44100,
            channels: [mono.slice(), new Float32Array(mono.length)]
        });
        expect(Math.abs(panned.beat.bpm - 120) / 120).toBeLessThan(0.01);
        checkParsed(panned);
    });
    test('handles odd sample rates down to 8 kHz and up to 96 kHz', () => {
        for (const sampleRate of [8000, 11025, 16000, 22050, 32000, 44101, 48000, 96000]) {
            const { input } = makeGrid(120, 0.15, { duration: 4, sampleRate });
            const result = analyzeAudio(input);
            assertFiniteNumbers(result);
            expect(result.sampleRate).toBe(sampleRate);
            expect(result.duration).toBeCloseTo(4, 6);
            expect(result.waveform).toHaveLength(DISPLAY_WAVEFORM_BUCKETS);
            expect(result.waveform.every((value) => Number.isFinite(value) && value >= 0 && value <= 1)).toBe(true);
            if (Math.abs(result.beat.bpm - 120) / 120 > 0.01) {
                throw new Error(`sampleRate ${sampleRate}: expected 120 BPM, got ${result.beat.bpm}`);
            }
            checkParsed(result);
        }
    });
});
describe('multi-resolution peaks', () => {
    test('default tiers, lengths and partial buckets follow ceil(duration * rate)', () => {
        const sampleRate = 40000;
        const duration = 2.55;
        const samples = new Float32Array(Math.round(sampleRate * duration));
        samples[0] = 1;
        samples[samples.length - 1] = -1;
        const result = analyzeAudio({
            sampleRate,
            channels: [samples]
        });
        expect(result.duration).toBeCloseTo(duration, 6);
        expect(result.peaks.tiers.map((tier) => tier.peaksPerSecond)).toEqual([16, 128]);
        for (const tier of result.peaks.tiers) {
            const expectedLength = Math.ceil(result.duration * tier.peaksPerSecond);
            expect(tier.min.length).toBe(expectedLength);
            expect(tier.max.length).toBe(expectedLength);
            expect(tier.max[0]).toBeCloseTo(1, 6);
            expect(tier.min[0]).toBeCloseTo(0, 6);
            expect(tier.min[expectedLength - 1]).toBeCloseTo(-1, 6);
            expect(tier.max[expectedLength - 1]).toBeCloseTo(0, 6);
        }
    });
    test('alternating signal fills signed min and max per bucket', () => {
        const sampleRate = 1000;
        const samples = new Float32Array(sampleRate);
        for (let i = 0; i < samples.length; i++)
            samples[i] = i % 2 === 0 ? 0.5 : -0.5;
        const result = analyzeAudio({ sampleRate, channels: [samples] });
        for (const tier of result.peaks.tiers) {
            for (let b = 0; b < tier.min.length; b++) {
                if (tier.min[b] > -0.5 + 1e-6) {
                    throw new Error(`tier ${tier.peaksPerSecond} bucket ${b} min ${tier.min[b]}`);
                }
                if (tier.max[b] < 0.5 - 1e-6) {
                    throw new Error(`tier ${tier.peaksPerSecond} bucket ${b} max ${tier.max[b]}`);
                }
            }
        }
    });
    test('clamps values, sanitizes non-finite samples and dedupes/sorts tiers', () => {
        const samples = new Float32Array([2, -3, Number.NaN, Infinity]);
        const result = analyzeAudio({ sampleRate: 4, channels: [samples] }, { peaksPerSecond: [128, 16, 16, 0, -4, Number.NaN, Infinity, 32] });
        expect(result.peaks.tiers.map((tier) => tier.peaksPerSecond)).toEqual([16, 32, 128]);
        for (const tier of result.peaks.tiers) {
            expect(tier.min.every((v) => v >= -1 && v <= 1)).toBe(true);
            expect(tier.max.every((v) => v >= -1 && v <= 1)).toBe(true);
            expect(Math.min(...tier.min)).toBe(-1);
            expect(Math.max(...tier.max)).toBe(1);
        }
        const fallback = analyzeAudio({ sampleRate: 4, channels: [samples] }, { peaksPerSecond: [Number.NaN, -1, 0, Infinity] });
        expect(fallback.peaks.tiers.map((tier) => tier.peaksPerSecond)).toEqual([16, 128]);
        checkParsed(result);
    });
});
describe('display waveform envelope', () => {
    function masteredLike(sampleRate = 44100) {
        const duration = 8;
        const n = Math.round(sampleRate * duration);
        const samples = new Float32Array(n);
        const rand = makeRandom(98765);
        for (let i = 0; i < n; i++) {
            const t = i / sampleRate;
            const noise = rand() * 2 - 1;
            if (t < 1.5) {
                samples[i] = noise * 0.02;
            }
            else if (t < 2.5) {
                samples[i] = noise * 0.15;
            }
            else if (t < 6.5) {
                const level = 0.36 + 0.08 * Math.sin(2 * Math.PI * 0.7 * t);
                samples[i] = noise * level + 0.1 * Math.sin(2 * Math.PI * 220 * t);
            }
            else {
                samples[i] = noise * 0.04;
            }
        }
        return { sampleRate, channels: [samples] };
    }
    test('produces a fixed 256-bucket dynamic envelope on a mastered-like loud+quiet fixture', () => {
        const input = masteredLike();
        const result = analyzeAudio(input);
        const waveform = result.waveform;
        expect(waveform).toHaveLength(DISPLAY_WAVEFORM_BUCKETS);
        expect(waveform).toHaveLength(256);
        expect(waveform.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)).toBe(true);
        const max = Math.max(...waveform);
        expect(max).toBeGreaterThan(0.88);
        expect(max).toBeLessThanOrEqual(0.9);
        expect(waveform.filter((v) => v >= 0.9).length).toBeLessThanOrEqual(4);
        // Opening quiet section stays visible but well below the loud body.
        const quietStart = waveform.slice(0, 40);
        const loud = waveform.slice(80, 180);
        const quietMedian = [...quietStart].sort((a, b) => a - b)[Math.floor(quietStart.length / 2)];
        const loudMedian = [...loud].sort((a, b) => a - b)[Math.floor(loud.length / 2)];
        expect(quietMedian).toBeGreaterThan(0.02);
        expect(loudMedian).toBeGreaterThan(0.7);
        expect(loudMedian - quietMedian).toBeGreaterThan(0.4);
        // Deterministic across repeated calls and matches the underlying helper.
        const again = analyzeAudio(input);
        expect(again.waveform).toEqual(waveform);
        expect(computeDisplayWaveform(input.channels[0])).toEqual(waveform);
        checkParsed(result);
    });
    test('handles silence, short tracks below 256 samples and odd sample rates deterministically', () => {
        for (const length of [1, 2, 5, 10, 100, 255, 256, 257, 4096]) {
            const samples = new Float32Array(length);
            for (let i = 0; i < length; i++)
                samples[i] = (i % 2 === 0 ? 1 : -1) * 0.25;
            const input = { sampleRate: 11025, channels: [samples] };
            const first = analyzeAudio(input);
            const second = analyzeAudio(input);
            expect(first.waveform).toHaveLength(256);
            expect(first.waveform).toEqual(second.waveform);
            expect(first.waveform.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)).toBe(true);
            const nonZero = first.waveform.filter((v) => v > 0);
            expect(nonZero.length).toBe(Math.min(256, length));
            expect(Math.max(...first.waveform)).toBeCloseTo(0.9, 6);
            // Empty buckets for short tracks are explicit zeros.
            expect(first.waveform.filter((v) => v === 0).length).toBe(256 - nonZero.length);
        }
        const silent = analyzeAudio({
            sampleRate: 96000,
            channels: [new Float32Array(9600), new Float32Array(9600).fill(1e-15)]
        });
        expect(silent.waveform).toHaveLength(256);
        expect(silent.waveform.every((v) => v === 0)).toBe(true);
        const progressive = new Float32Array(441 * 3);
        for (let i = 0; i < progressive.length; i++) {
            progressive[i] = (i / progressive.length) * Math.sin((2 * Math.PI * 330 * i) / 44101);
        }
        const odd = analyzeAudio({ sampleRate: 44101, channels: [progressive] });
        expect(odd.waveform).toHaveLength(256);
        expect(odd.waveform.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)).toBe(true);
        const later = odd.waveform.slice(200);
        const early = odd.waveform.slice(0, 30);
        expect(Math.max(...later)).toBeGreaterThan(Math.max(...early) * 1.5);
        checkParsed(odd);
    });
    test('constant-amplitude tones normalise to the fixed headroom', () => {
        const sampleRate = 22050;
        const samples = new Float32Array(sampleRate * 2);
        for (let i = 0; i < samples.length; i++) {
            samples[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.25;
        }
        const result = analyzeAudio({ sampleRate, channels: [samples] });
        expect(result.waveform).toHaveLength(256);
        for (const value of result.waveform) {
            expect(value).toBeGreaterThan(0.85);
            expect(value).toBeLessThanOrEqual(0.9);
        }
    });
});
describe('onset detection and beat grids', () => {
    const bpms = [90, 120, 128, 140, 174];
    const offsets = [0, 0.15, 0.5];
    for (const instrument of ['click', 'kick', 'snare']) {
        test(`${instrument} grids: 90/120/128/140/174 BPM, offsets, with/without noise`, () => {
            for (const bpm of bpms) {
                for (const offset of offsets) {
                    for (const noise of [0, 0.05]) {
                        const { input, expected } = makeGrid(bpm, offset, { instrument, noise });
                        const result = analyzeAudio(input);
                        const label = `${instrument} bpm=${bpm} offset=${offset} noise=${noise}`;
                        assertFiniteNumbers(result);
                        // Onset timing within 20 ms of every grid hit.
                        let maxOnsetError = 0;
                        for (const time of expected) {
                            let nearest = Infinity;
                            for (const onset of result.onsets) {
                                const error = Math.abs(onset.time - time);
                                if (error < nearest)
                                    nearest = error;
                            }
                            if (nearest > 0.02) {
                                throw new Error(`${label}: missing onset at ${time}, nearest error ${nearest}`);
                            }
                            maxOnsetError = Math.max(maxOnsetError, nearest);
                        }
                        if (noise === 0 && result.onsets.length !== expected.length) {
                            throw new Error(`${label}: expected ${expected.length} clean onsets, got ${result.onsets.length}`);
                        }
                        if (result.onsets.length > expected.length + 3) {
                            throw new Error(`${label}: too many spurious onsets (${result.onsets.length} vs ${expected.length})`);
                        }
                        // Onset time ordering, strengths and bands.
                        for (let i = 0; i < result.onsets.length; i++) {
                            const onset = result.onsets[i];
                            if (onset.strength < 0 || onset.strength > 1) {
                                throw new Error(`${label}: onset strength out of range`);
                            }
                            if (onset.band !== undefined &&
                                !['low', 'mid', 'high'].includes(onset.band)) {
                                throw new Error(`${label}: invalid onset band ${onset.band}`);
                            }
                            if (i > 0 && onset.time < result.onsets[i - 1].time) {
                                throw new Error(`${label}: onsets are not sorted`);
                            }
                        }
                        if (instrument === 'kick' && noise === 0) {
                            const lowCount = result.onsets.filter((o) => o.band === 'low').length;
                            if (lowCount < result.onsets.length * 0.5) {
                                throw new Error(`${label}: expected mostly low-band kick onsets`);
                            }
                        }
                        // Tempo within 1 percent, with primary and octave candidates.
                        const bpmError = Math.abs(result.beat.bpm - bpm) / bpm;
                        if (bpmError > 0.01) {
                            throw new Error(`${label}: expected ${bpm} BPM, got ${result.beat.bpm}`);
                        }
                        if (result.beat.confidence <= 0 || result.beat.confidence > 1) {
                            throw new Error(`${label}: invalid confidence ${result.beat.confidence}`);
                        }
                        const candidates = result.beat.candidates;
                        if (!candidates.some((c) => Math.abs(c - result.beat.bpm) / bpm < 0.01)) {
                            throw new Error(`${label}: candidates omit primary bpm`);
                        }
                        const octave = bpm * 2 <= 200 ? bpm * 2 : bpm / 2 >= 60 ? bpm / 2 : null;
                        if (octave !== null &&
                            !candidates.some((c) => Math.abs(c - octave) / octave < 0.01)) {
                            throw new Error(`${label}: candidates omit octave alternate`);
                        }
                        // Beat grid alignment holds within 25 ms modulo the beat period.
                        const period = 60 / bpm;
                        let phaseError = result.beat.offset - offset;
                        phaseError = ((phaseError % period) + period) % period;
                        phaseError = Math.min(phaseError, period - phaseError);
                        if (phaseError > 0.025) {
                            throw new Error(`${label}: beat grid alignment off by ${(phaseError * 1000).toFixed(1)} ms`);
                        }
                        if (result.beat.beats.length < 2) {
                            throw new Error(`${label}: expected beat grid entries`);
                        }
                        for (let i = 0; i < result.beat.beats.length; i++) {
                            const beat = result.beat.beats[i];
                            if (beat < 0 || beat > result.duration + 1e-6) {
                                throw new Error(`${label}: beat ${beat} outside track`);
                            }
                            if (i > 0 && beat <= result.beat.beats[i - 1]) {
                                throw new Error(`${label}: beats are not strictly increasing`);
                            }
                        }
                        if (result.beat.beats[0] > period + 1e-6) {
                            throw new Error(`${label}: first beat does not start near zero`);
                        }
                        if (result.beat.beats[result.beat.beats.length - 1] <
                            result.duration - period - 1e-6) {
                            throw new Error(`${label}: beat grid does not cover the track`);
                        }
                        if (maxOnsetError > 0.02) {
                            throw new Error(`${label}: onset error ${maxOnsetError}`);
                        }
                        checkParsed(result);
                    }
                }
            }
        });
    }
    test('respects custom minBpm/maxBpm range', () => {
        const { input } = makeGrid(120, 0.15, { duration: 6 });
        const result = analyzeAudio(input, { minBpm: 100, maxBpm: 150 });
        expect(Math.abs(result.beat.bpm - 120) / 120).toBeLessThan(0.01);
        expect(result.beat.candidates.every((c) => c >= 100 * 0.98 && c <= 150 * 1.02)).toBe(true);
    });
});
describe('key detection', () => {
    test('identifies clear C major, A minor and F# minor progressions', () => {
        const cases = [
            {
                name: 'C major',
                input: makeProgression([60, 65, 67, 60], { mode: 'major' }),
                tonic: 'C',
                mode: 'major',
                openKey: '1d'
            },
            {
                name: 'A minor',
                input: makeProgression([57, 62, 64, 57], { mode: 'minor' }),
                tonic: 'A',
                mode: 'minor',
                openKey: '1m'
            },
            {
                name: 'F# minor',
                input: makeProgression([66, 71, 73, 66], { mode: 'minor' }),
                tonic: 'F#',
                mode: 'minor',
                openKey: '4m'
            }
        ];
        for (const fixture of cases) {
            const result = analyzeAudio(fixture.input);
            expect(result.key.tonic).toBe(fixture.tonic);
            expect(result.key.mode).toBe(fixture.mode);
            expect(result.key.openKey).toBe(fixture.openKey);
            expect(result.key.openKey).toBe(openKeyOf(result.key.tonic, result.key.mode));
            expect(result.key.confidence).toBeGreaterThan(0.5);
            expect(result.key.confidence).toBeLessThanOrEqual(1);
            checkParsed(result);
        }
    });
    test('tuning correction handles detuned progressions', () => {
        const sharp = analyzeAudio(makeProgression([60, 65, 67, 60], { mode: 'major', detuneSemitones: 0.3 }));
        expect(sharp.key.tonic).toBe('C');
        expect(sharp.key.mode).toBe('major');
        expect(sharp.key.confidence).toBeGreaterThan(0.5);
        expect(sharp.key.openKey).toBe('1d');
        const flat = analyzeAudio(makeProgression([57, 62, 64, 57], { mode: 'minor', detuneSemitones: -0.25 }));
        expect(flat.key.tonic).toBe('A');
        expect(flat.key.mode).toBe('minor');
        expect(flat.key.confidence).toBeGreaterThan(0.5);
        expect(flat.key.openKey).toBe('1m');
    });
    test('retains key with harmonic-rich tones', () => {
        const result = analyzeAudio(makeProgression([60, 65, 67, 60], { mode: 'major', harmonics: true }));
        expect(result.key.tonic).toBe('C');
        expect(result.key.mode).toBe('major');
        expect(result.key.confidence).toBeGreaterThan(0.5);
    });
    test('ambiguous power-chord progression stays finite and self-consistent', () => {
        // Root + fifth has no third: major/minor and relative keys are genuinely ambiguous.
        // Do not assert a winning tonic; only require a valid, consistent finite estimate.
        const result = analyzeAudio(makeProgression([60, 65, 67, 60], { intervals: [0, 7], harmonics: true }));
        expect(['major', 'minor']).toContain(result.key.mode);
        expect(result.key.confidence).toBeGreaterThanOrEqual(0);
        expect(result.key.confidence).toBeLessThanOrEqual(1);
        expect(result.key.openKey).toBe(openKeyOf(result.key.tonic, result.key.mode));
        checkParsed(result);
    });
    test('percussion-heavy material still returns a valid bounded estimate', () => {
        // Documented limitation: drum-only material has no reliable tonality.
        const { input } = makeGrid(128, 0.1, { instrument: 'snare', duration: 6 });
        const result = analyzeAudio(input);
        expect(result.key.tonic.length).toBeGreaterThan(0);
        expect(result.key.confidence).toBeGreaterThanOrEqual(0);
        expect(result.key.confidence).toBeLessThanOrEqual(1);
        expect(result.key.openKey).toBe(openKeyOf(result.key.tonic, result.key.mode));
    });
});
describe('openKeyOf', () => {
    test('maps all 24 major and minor keys onto Open Key notation', () => {
        const major = {
            C: '1d',
            'C#': '8d',
            Db: '8d',
            D: '3d',
            'D#': '10d',
            Eb: '10d',
            E: '5d',
            F: '12d',
            'F#': '7d',
            Gb: '7d',
            G: '2d',
            'G#': '9d',
            Ab: '9d',
            A: '4d',
            'A#': '11d',
            Bb: '11d',
            B: '6d'
        };
        const minor = {
            C: '10m',
            'C#': '5m',
            Db: '5m',
            D: '12m',
            'D#': '7m',
            Eb: '7m',
            E: '2m',
            F: '9m',
            'F#': '4m',
            Gb: '4m',
            G: '11m',
            'G#': '6m',
            Ab: '6m',
            A: '1m',
            'A#': '8m',
            Bb: '8m',
            B: '3m'
        };
        for (const [tonic, code] of Object.entries(major)) {
            expect(openKeyOf(tonic, 'major')).toBe(code);
        }
        for (const [tonic, code] of Object.entries(minor)) {
            expect(openKeyOf(tonic, 'minor')).toBe(code);
        }
        // Relative major/minor pairs share a number.
        expect(openKeyOf('C', 'major')).toBe('1d');
        expect(openKeyOf('A', 'minor')).toBe('1m');
        expect(openKeyOf('F#', 'minor')).toBe('4m');
        expect(openKeyOf('A', 'major')).toBe('4d');
    });
    test('normalizes case, whitespace, unicode accidentals and flat spellings', () => {
        expect(openKeyOf('c', 'major')).toBe('1d');
        expect(openKeyOf(' a ', 'minor')).toBe('1m');
        expect(openKeyOf(' c# ', 'minor')).toBe('5m');
        expect(openKeyOf('C#', 'major')).toBe('8d');
        expect(openKeyOf('F#', 'minor')).toBe('4m');
        expect(openKeyOf('F', 'major')).toBe('12d');
        expect(openKeyOf('c♯', 'major')).toBe('8d');
        expect(openKeyOf('d♭', 'major')).toBe('8d');
        expect(openKeyOf('e♭', 'minor')).toBe('7m');
        expect(openKeyOf('bb', 'major')).toBe('11d');
        expect(openKeyOf('BB', 'minor')).toBe('8m');
    });
    test('rejects invalid tonic names, non-strings and modes', () => {
        expect(() => openKeyOf('H', 'major')).toThrow(Error);
        expect(() => openKeyOf('', 'major')).toThrow(Error);
        expect(() => openKeyOf('C##', 'minor')).toThrow(Error);
        expect(() => openKeyOf(42, 'major')).toThrow(TypeError);
        expect(() => openKeyOf('C', 'dorian')).toThrow(Error);
    });
});
describe('serialization and parsing', () => {
    test('JSON round-trip preserves the result and extensions', () => {
        const { input } = makeGrid(120, 0.15, { duration: 4 });
        const result = analyzeAudio(input);
        const json = serializePreAnalysis(result);
        expect(typeof json).toBe('string');
        assertFiniteNumbers(result);
        expect(parsePreAnalysis(JSON.parse(json))).toEqual(result);
        const withExtensions = {
            ...result,
            extensions: { loudness: { integrated: -14, truePeak: -0.5 }, custom: ['a', 1] }
        };
        const parsed = parsePreAnalysis(JSON.parse(serializePreAnalysis(withExtensions)));
        expect(parsed).toEqual(withExtensions);
        expect(parsed.extensions).toEqual(withExtensions.extensions);
    });
    test('zero-duration one-bucket peak tiers pass generation, serialization and parsing', () => {
        const tiers = computePeakTiers(new Float32Array(0), 48000, 0, [16, 128]);
        expect(tiers).toHaveLength(2);
        for (const tier of tiers) {
            expect(tier.min).toHaveLength(1);
            expect(tier.max).toHaveLength(1);
            expect(tier.min[0]).toBe(0);
            expect(tier.max[0]).toBe(0);
        }
        const zeroDuration = {
            version: 1,
            duration: 0,
            sampleRate: 48000,
            peaks: { tiers },
            waveform: new Array(256).fill(0),
            onsets: [],
            beat: { bpm: 0, offset: 0, confidence: 0, beats: [], candidates: [] },
            key: { tonic: 'C', mode: 'major', confidence: 0, openKey: '1d', profile: 'shaath' }
        };
        expect(parsePreAnalysis(JSON.parse(serializePreAnalysis(zeroDuration)))).toEqual(zeroDuration);
        const emptyTier = {
            ...zeroDuration,
            peaks: { tiers: [{ peaksPerSecond: 16, min: [], max: [] }] }
        };
        expect(() => parsePreAnalysis(emptyTier)).toThrow(/expected 1 buckets/);
        const twoBuckets = {
            ...zeroDuration,
            peaks: {
                tiers: [
                    { peaksPerSecond: 16, min: [0, 0], max: [0, 0] },
                    ...(zeroDuration.peaks.tiers.slice(1) ?? [])
                ]
            }
        };
        expect(() => parsePreAnalysis(twoBuckets)).toThrow(/expected 1 buckets/);
    });
    test('parsePreAnalysis rejects malformed objects with descriptive errors', () => {
        const { input } = makeGrid(120, 0.15, { duration: 4 });
        const valid = analyzeAudio(input);
        const clone = () => JSON.parse(serializePreAnalysis(valid));
        const invalid = [
            ['null', null],
            ['number', 42],
            ['array', []],
            [
                'missing version',
                (() => {
                    const v = clone();
                    delete v.version;
                    return v;
                })()
            ],
            ['wrong version', { ...clone(), version: 2 }],
            ['NaN duration', { ...clone(), duration: Number.NaN }],
            ['negative duration', { ...clone(), duration: -1 }],
            ['zero sampleRate', { ...clone(), sampleRate: 0 }],
            ['peaks not object', { ...clone(), peaks: 1 }]
        ];
        const badTierLength = clone();
        {
            const tiers = badTierLength.peaks.tiers;
            tiers[0] = { peaksPerSecond: 16, min: [0], max: [0] };
        }
        invalid.push(['tier length mismatch', badTierLength]);
        const badTierRange = clone();
        {
            const peaks = badTierRange.peaks;
            peaks.tiers[0].max[0] = 2;
        }
        invalid.push(['tier value out of range', badTierRange]);
        const badOnset = clone();
        {
            const onsets = badOnset.onsets;
            onsets[0].time = -1;
        }
        invalid.push(['negative onset time', badOnset]);
        const badOnsetBand = clone();
        {
            const onsets = badOnsetBand.onsets;
            onsets[0].band = 'sub';
        }
        invalid.push(['invalid onset band', badOnsetBand]);
        const badStrength = clone();
        {
            const onsets = badStrength.onsets;
            onsets[0].strength = 1.5;
        }
        invalid.push(['onset strength out of range', badStrength]);
        const missingCandidates = clone();
        {
            const beat = missingCandidates.beat;
            delete beat.candidates;
        }
        invalid.push(['missing beat candidates', missingCandidates]);
        const negativeBpm = clone();
        {
            const beat = negativeBpm.beat;
            beat.bpm = -120;
        }
        invalid.push(['negative bpm', negativeBpm]);
        const badKeyMode = clone();
        {
            const key = badKeyMode.key;
            key.mode = 'phrygian';
        }
        invalid.push(['invalid key mode', badKeyMode]);
        const badTonic = clone();
        {
            const key = badTonic.key;
            key.tonic = 'H';
        }
        invalid.push(['invalid tonic', badTonic]);
        const badKeyConfidence = clone();
        {
            const key = badKeyConfidence.key;
            key.confidence = 2;
        }
        invalid.push(['key confidence out of range', badKeyConfidence]);
        const badOpenKey = clone();
        {
            const key = badOpenKey.key;
            key.openKey = '13d';
        }
        invalid.push(['invalid open key', badOpenKey]);
        const badOpenKeySuffix = clone();
        {
            const key = badOpenKeySuffix.key;
            key.openKey = '8B';
        }
        invalid.push(['invalid open key suffix', badOpenKeySuffix]);
        const mismatchedOpenKey = clone();
        {
            const key = mismatchedOpenKey.key;
            key.openKey = '5m';
        }
        invalid.push(['mismatched open key', mismatchedOpenKey]);
        const missingOpenKey = clone();
        {
            const key = missingOpenKey.key;
            delete key.openKey;
        }
        invalid.push(['missing open key', missingOpenKey]);
        const legacyShape = clone();
        {
            const key = legacyShape.key;
            delete key.openKey;
            key[['camel', 'ot'].join('')] = '8B';
        }
        invalid.push(['legacy key field shape', legacyShape]);
        const badExtensions = clone();
        badExtensions.extensions = [];
        invalid.push(['extensions not object', badExtensions]);
        const missingWaveform = clone();
        delete missingWaveform.waveform;
        invalid.push(['missing waveform', missingWaveform]);
        const waveformNotArray = clone();
        waveformNotArray.waveform = 'nope';
        invalid.push(['waveform not array', waveformNotArray]);
        const shortWaveform = clone();
        shortWaveform.waveform.pop();
        invalid.push(['waveform too short', shortWaveform]);
        const longWaveform = clone();
        longWaveform.waveform.push(0);
        invalid.push(['waveform too long', longWaveform]);
        const negativeWaveform = clone();
        negativeWaveform.waveform[0] = -0.01;
        invalid.push(['negative waveform value', negativeWaveform]);
        const loWaveform = clone();
        loWaveform.waveform[12] = 1.01;
        invalid.push(['waveform value above range', loWaveform]);
        const nonFiniteWaveform = clone();
        nonFiniteWaveform.waveform[3] = Number.NaN;
        invalid.push(['non-finite waveform value', nonFiniteWaveform]);
        const stringWaveform = clone();
        stringWaveform.waveform[5] = '0.5';
        invalid.push(['non-numeric waveform value', stringWaveform]);
        const badBeatArray = clone();
        {
            const beat = badBeatArray.beat;
            beat.beats[0] = '0.1';
        }
        invalid.push(['non-numeric beat', badBeatArray]);
        for (const [name, value] of invalid) {
            let threw = false;
            try {
                parsePreAnalysis(value);
            }
            catch (error) {
                threw = true;
                if (!(error instanceof Error) || !error.message.includes('Invalid PreAnalysis')) {
                    throw new Error(`parse rejection for ${name} had unexpected error: ${String(error)}`, { cause: error });
                }
            }
            if (!threw)
                throw new Error(`parsePreAnalysis accepted malformed case: ${name}`);
        }
    });
});
describe('performance', () => {
    test('analyzes a 60 s synthetic fixture within a generous wall-clock bound', () => {
        const { input } = makeGrid(128, 0.25, { duration: 60, noise: 0.02 });
        const start = Date.now();
        const result = analyzeAudio(input);
        const elapsed = Date.now() - start;
        assertFiniteNumbers(result);
        expect(result.duration).toBeCloseTo(60, 6);
        expect(Math.abs(result.beat.bpm - 128) / 128).toBeLessThan(0.01);
        expect(elapsed).toBeLessThan(5000);
        checkParsed(result);
    });
});
