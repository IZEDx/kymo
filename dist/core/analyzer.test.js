import { describe, expect, test } from 'bun:test';
import { Analyzer, signalRefName, signalRefKey } from './analyzer.js';
import { DEFAULT_VIEW, bandEdges, viewKey } from './bands.js';
import { customSignal } from './reactions.js';
class FakeTap {
    sampleRate = 48000;
    fftSize = 8192;
    mixDb = new Float32Array(4096);
    leftDb = new Float32Array(4096);
    rightDb = new Float32Array(4096);
    mixWave = new Float32Array(8192);
    leftWave = new Float32Array(8192);
    rightWave = new Float32Array(8192);
    reads = 0;
    disposed = false;
    fftSets = 0;
    constructor() {
        this.mixDb.fill(-45);
        this.leftDb.fill(-45);
        this.rightDb.fill(-45);
        for (let i = 0; i < this.mixWave.length; i += 1) {
            const value = Math.sin((i / this.mixWave.length) * Math.PI * 2) * 0.5;
            this.mixWave[i] = value;
            this.leftWave[i] = value;
            this.rightWave[i] = value;
        }
    }
    read() {
        this.reads += 1;
        return {
            sampleRate: this.sampleRate,
            fftSize: this.fftSize,
            mixDb: this.mixDb,
            leftDb: this.leftDb,
            rightDb: this.rightDb,
            mixWave: this.mixWave,
            leftWave: this.leftWave,
            rightWave: this.rightWave
        };
    }
    setFftSize(size) {
        this.fftSets += 1;
        this.fftSize = size;
        const bins = size / 2;
        this.mixDb = new Float32Array(bins).fill(-45);
        this.leftDb = new Float32Array(bins).fill(-45);
        this.rightDb = new Float32Array(bins).fill(-45);
        this.mixWave = new Float32Array(size).fill(0.2);
        this.leftWave = new Float32Array(size).fill(0.2);
        this.rightWave = new Float32Array(size).fill(0.2);
    }
    dispose() {
        this.disposed = true;
    }
}
function pre() {
    return {
        version: 1,
        duration: 10,
        sampleRate: 48000,
        peaks: { tiers: [{ peaksPerSecond: 10, min: [-0.5, 0], max: [0.5, 0.2] }] },
        waveform: new Array(256).fill(0),
        onsets: [
            { time: 0.5, strength: 0.8 },
            { time: 1.0, strength: 0.5 }
        ],
        beat: { bpm: 120, offset: 0, confidence: 0.9, beats: [0, 0.5, 1, 1.5], candidates: [120] },
        key: { tonic: 'C', mode: 'major', confidence: 0.8, openKey: '1d' }
    };
}
/** Independent arithmetic RMS oracle for the default-view bands covering `minHz..maxHz`. */
function expectedEnergyRange(analyzer, minHz, maxHz) {
    const readings = analyzer.signalReadings;
    const width = readings.bandCount;
    if (width <= 0)
        return 0;
    const low = Math.max(0, Math.min(minHz, maxHz));
    const high = Math.max(low, Math.max(minHz, maxHz));
    const top = Math.min(DEFAULT_VIEW.maxHz, analyzer.sampleRate / 2);
    const span = Math.log(Math.max(1.0001, top) / DEFAULT_VIEW.minHz);
    const startPos = span > 0 ? Math.log(Math.max(DEFAULT_VIEW.minHz, low) / DEFAULT_VIEW.minHz) / span : 0;
    const endPos = span > 0 ? Math.log(Math.min(top, high) / DEFAULT_VIEW.minHz) / span : 1;
    const start = Math.max(0, Math.min(width - 1, Math.floor(startPos * (width - 1))));
    const end = Math.max(start, Math.min(width - 1, Math.ceil(endPos * (width - 1))));
    let sum = 0;
    let count = 0;
    for (let i = start; i <= end; i += 1) {
        const value = readings.bands[i];
        sum += value * value;
        count += 1;
    }
    return count > 0 ? Math.min(1, Math.max(0, Math.sqrt(sum / count))) : 0;
}
describe('Analyzer', () => {
    test('shares pulls and views across callers', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        const viewA = analyzer.view({ minHz: 20, maxHz: 20000, bands: 64 });
        const viewB = analyzer.view({ minHz: 20, maxHz: 20000, bands: 64 });
        expect(viewA).toBe(viewB);
        expect(viewA.refCount).toBe(2);
        analyzer.pull(1);
        analyzer.pull(1);
        expect(tap.reads).toBe(1);
        expect(analyzer.frameCount).toBe(1);
        expect(viewA.readings.bands.length).toBe(64);
        expect(viewA.readings.mix).toBe(viewA.readings.bands);
        expect(viewA.readings.energy).toBeGreaterThan(0);
        expect(viewA.readings.bandCount).toBe(64);
        analyzer.releaseView(viewA);
        analyzer.releaseView(viewB);
        analyzer.dispose();
        expect(tap.disposed).toBe(true);
    });
    test('fills history, lookahead and peaks', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        const view = analyzer.view(DEFAULT_VIEW);
        analyzer.pull(0);
        analyzer.pull(0.016);
        expect(view.readings.history.length).toBe(32 * view.readings.bandCount);
        expect(view.readings.lookahead.length).toBe(8 * view.readings.bandCount);
        expect(view.readings.peaks.length).toBe(view.readings.bandCount);
        for (const value of view.readings.bands) {
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
        }
        analyzer.dispose();
    });
    test('silent right channel is corrected from the left', () => {
        const tap = new FakeTap();
        tap.rightDb.fill(-200);
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        const view = analyzer.view({ minHz: 100, maxHz: 4000, bands: 32, weighting: 'none' });
        analyzer.pull(1);
        expect(Array.from(view.readings.left)).toEqual(Array.from(view.readings.right));
        analyzer.dispose();
    });
    test('pre-analysis signals follow playhead and fire triggers', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192, preAnalysis: pre() });
        analyzer.setPlayhead(0.49);
        analyzer.setPlaying(true);
        analyzer.pull(1);
        expect(analyzer.getSignal('lfo')).toBeCloseTo(0.98, 3);
        expect(analyzer.getSignal('bpm')).toBe(120);
        analyzer.setPlayhead(0.51);
        analyzer.pull(1.02);
        expect(analyzer.getSignal('onset')).toBe(1);
        analyzer.setPlayhead(0.52);
        analyzer.pull(1.04);
        expect(analyzer.getSignal('onset')).toBe(0);
        analyzer.setPlayhead(1.01);
        analyzer.pull(1.06);
        expect(analyzer.getSignal('beat')).toBe(1);
        expect(analyzer.getSignal('onset')).toBe(1);
        expect(analyzer.getSignal('lfo')).toBeCloseTo(0.02, 2);
        analyzer.dispose();
    });
    test('lfo follows analyzer pulls, params, caching and missing-BPM fallback', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192, preAnalysis: pre() });
        analyzer.setPlayhead(0.25);
        analyzer.setPlaying(true);
        analyzer.pull(1);
        // 120 BPM, offset 0, playhead 0.25s = half a beat.
        expect(analyzer.getSignal('lfo')).toBeCloseTo(0.5, 8);
        expect(analyzer.getSignal({ name: 'lfo' })).toBeCloseTo(0.5, 8);
        expect(analyzer.getSignal({ name: 'lfo', params: {} })).toBeCloseTo(0.5, 8);
        expect(analyzer.getSignal({ name: 'lfo', params: { rate: '2', shape: 'saw-up' } })).toBeCloseTo(0, 8);
        expect(analyzer.getSignal({ name: 'lfo', params: { rate: '1/2', shape: 'saw-up' } })).toBeCloseTo(0.25, 8);
        expect(analyzer.getSignal({ name: 'lfo', params: { rate: '1', shape: 'saw-down' } })).toBeCloseTo(0.5, 8);
        expect(analyzer.getSignal({ name: 'lfo', params: { rate: '1', shape: 'triangle' } })).toBeCloseTo(1, 8);
        expect(analyzer.getSignal({ name: 'lfo', params: { rate: '1', shape: 'square' } })).toBe(0);
        expect(analyzer.getSignal({ name: 'lfo', params: { rate: '1', shape: 'sine' } })).toBeCloseTo(1, 8);
        // Expanded stored rates: 32 cycles/beat = 16 cycles at half a beat (phase 0); 1/32 cycle/beat = 1/64 phase.
        expect(analyzer.getSignal({ name: 'lfo', params: { rate: '32', shape: 'saw-up' } })).toBeCloseTo(0, 8);
        expect(analyzer.getSignal({ name: 'lfo', params: { rate: '1/32', shape: 'saw-up' } })).toBeCloseTo(0.5 / 32, 8);
        const fastLfo = analyzer.signal({ name: 'lfo', params: { rate: '32', shape: 'saw-up' } });
        const slowLfo = analyzer.signal({ name: 'lfo', params: { rate: '1/32', shape: 'saw-up' } });
        expect(fastLfo).not.toBe(slowLfo);
        expect(fastLfo.value).toBeCloseTo(0, 8);
        expect(slowLfo.value).toBeCloseTo(0.5 / 32, 8);
        // Invalid/missing runtime params fall back to rate '1', shape 'saw-up'.
        const invalid = {
            name: 'lfo',
            params: { rate: '3', shape: 'pulse' }
        };
        expect(analyzer.getSignal(invalid)).toBeCloseTo(0.5, 8);
        const nonObject = { name: 'lfo', params: 42 };
        expect(analyzer.getSignal(nonObject)).toBeCloseTo(0.5, 8);
        // Distinct param refs cache independently; equivalent refs share a handle.
        const first = analyzer.signal({ name: 'lfo', params: { rate: '1', shape: 'saw-up' } });
        const second = analyzer.signal({ name: 'lfo', params: { rate: '1', shape: 'saw-up' } });
        expect(second).toBe(first);
        const other = analyzer.signal({ name: 'lfo', params: { rate: '1', shape: 'saw-down' } });
        expect(other).not.toBe(first);
        expect(first.value).toBeCloseTo(0.5, 8);
        expect(other.value).toBeCloseTo(0.5, 8);
        expect(analyzer.signal('lfo')).not.toBe(first);
        // Advancing the playhead changes the next pull's phase.
        analyzer.setPlayhead(0.375);
        analyzer.pull(1.02);
        expect(analyzer.getSignal('lfo')).toBeCloseTo(0.75, 8);
        // Retired beatPhase is not a built-in; unknown names resolve to 0.
        expect(analyzer.getSignal('beatPhase')).toBe(0);
        expect(() => analyzer.registerSignal({ name: 'lfo', kind: 'continuous', compute: () => 0 })).toThrow();
        analyzer.dispose();
    });
    test('lfo returns zero for every shape without a positive BPM', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        analyzer.setPlayhead(2.5);
        analyzer.pull(1);
        for (const shape of [
            'saw-up',
            'saw-down',
            'triangle',
            'square',
            'sine',
            'random'
        ]) {
            expect(analyzer.getSignal({ name: 'lfo', params: { rate: '8', shape } })).toBe(0);
        }
        analyzer.setPreAnalysis({
            ...pre(),
            beat: { bpm: 0, offset: 0, confidence: 0, beats: [], candidates: [] }
        });
        analyzer.pull(1.02);
        expect(analyzer.getSignal('lfo')).toBe(0);
        expect(analyzer.getSignal({ name: 'lfo', params: { rate: '1/2', shape: 'saw-down' } })).toBe(0);
        expect(analyzer.getSignal({ name: 'lfo', params: { rate: '1', shape: 'square' } })).toBe(0);
        analyzer.dispose();
    });
    test('energy and stereo signals are finite', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        analyzer.pull(1);
        const bass = analyzer.getSignal({ name: 'energy', params: { minHz: 40, maxHz: 200 } });
        expect(bass).toBeGreaterThan(0);
        expect(bass).toBeLessThanOrEqual(1);
        expect(analyzer.getSignal('stereoCorrelation')).toBeCloseTo(1, 3);
        expect(analyzer.getSignal('width')).toBeCloseTo(0, 3);
        expect(analyzer.getSignal('balance')).toBeCloseTo(0, 3);
        expect(analyzer.getSignal(customSignal('unknown-signal'))).toBe(0);
        analyzer.dispose();
    });
    test('energy merges unbounded and bounded behavior with defaults, reversal and edge clamping', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        analyzer.pull(1);
        const readings = analyzer.signalReadings;
        // No finite bounds matches the existing energy path exactly.
        const bare = analyzer.getSignal('energy');
        expect(bare).toBe(readings.energy);
        expect(analyzer.getSignal({ name: 'energy' })).toBe(bare);
        expect(analyzer.getSignal({ name: 'energy', params: {} })).toBe(bare);
        expect(analyzer.getSignal({ name: 'energy', params: { minHz: undefined } })).toBe(bare);
        expect(analyzer.getSignal({
            name: 'energy',
            params: { minHz: Number.NaN, maxHz: Number.POSITIVE_INFINITY }
        })).toBe(bare);
        expect(analyzer.getSignal({
            name: 'energy',
            params: { minHz: 1_000_000, maxHz: 2_000_000 }
        })).toBeGreaterThanOrEqual(0);
        // Full default view is bit-identical to the unbounded energy signal.
        const full = analyzer.getSignal({
            name: 'energy',
            params: { minHz: 20, maxHz: 20000 }
        });
        expect(full).toBe(bare);
        // One finite bound defaults the missing/non-finite side to 20/20000.
        const minOnly = analyzer.getSignal({ name: 'energy', params: { minHz: 40 } });
        const minOnlyExplicit = analyzer.getSignal({
            name: 'energy',
            params: { minHz: 40, maxHz: 20000 }
        });
        expect(minOnly).toBe(minOnlyExplicit);
        expect(analyzer.getSignal({ name: 'energy', params: { minHz: 40, maxHz: Number.NaN } })).toBe(minOnlyExplicit);
        const maxOnly = analyzer.getSignal({ name: 'energy', params: { maxHz: 2000 } });
        const maxOnlyExplicit = analyzer.getSignal({
            name: 'energy',
            params: { minHz: 20, maxHz: 2000 }
        });
        expect(maxOnly).toBe(maxOnlyExplicit);
        expect(analyzer.getSignal({ name: 'energy', params: { minHz: Number.NaN, maxHz: 2000 } })).toBe(maxOnlyExplicit);
        // Partial and reversed ranges select the same band RMS; reversed bounds act as a range between them.
        const forward = analyzer.getSignal({ name: 'energy', params: { minHz: 40, maxHz: 200 } });
        const reversed = analyzer.getSignal({ name: 'energy', params: { minHz: 200, maxHz: 40 } });
        expect(forward).toBeCloseTo(expectedEnergyRange(analyzer, 40, 200), 8);
        expect(reversed).toBe(forward);
        expect(forward).toBeCloseTo(expectedEnergyRange(analyzer, 40, 200), 8);
        // Bounds entirely outside the default view clamp to the nearest edge band.
        const below = analyzer.getSignal({ name: 'energy', params: { minHz: 1, maxHz: 5 } });
        expect(below).toBeCloseTo(readings.bands[0], 6);
        const above = analyzer.getSignal({
            name: 'energy',
            params: { minHz: 25000, maxHz: 30000 }
        });
        expect(above).toBeCloseTo(readings.bands[readings.bandCount - 1], 6);
        const straddleLow = analyzer.getSignal({
            name: 'energy',
            params: { minHz: 1, maxHz: 100 }
        });
        expect(straddleLow).toBeCloseTo(expectedEnergyRange(analyzer, 1, 100), 8);
        const straddleHigh = analyzer.getSignal({
            name: 'energy',
            params: { minHz: 10000, maxHz: 40000 }
        });
        expect(straddleHigh).toBeCloseTo(expectedEnergyRange(analyzer, 10000, 40000), 8);
        // Non-object params are tolerated at runtime and behave like no bounds.
        const nullParams = { name: 'energy', params: null };
        const numberParams = { name: 'energy', params: 5 };
        const stringParams = { name: 'energy', params: 'x' };
        const arrayParams = { name: 'energy', params: [] };
        expect(analyzer.getSignal(nullParams)).toBe(bare);
        expect(analyzer.getSignal(numberParams)).toBe(bare);
        expect(analyzer.getSignal(stringParams)).toBe(bare);
        expect(analyzer.getSignal(arrayParams)).toBe(bare);
        analyzer.dispose();
    });
    test('custom signal registration rejects energy collisions but allows a custom bandEnergy', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        expect(() => analyzer.registerSignal({ name: 'energy', kind: 'continuous', compute: () => 0 })).toThrow();
        const stop = analyzer.registerSignal({
            name: 'bandEnergy',
            kind: 'continuous',
            compute: () => 0.25
        });
        analyzer.pull(1);
        expect(analyzer.getSignal(customSignal('bandEnergy'))).toBe(0.25);
        const handle = analyzer.signal(customSignal('bandEnergy'));
        expect(handle.name).toBe('bandEnergy');
        expect(handle.value).toBe(0.25);
        stop();
        analyzer.pull(2);
        expect(analyzer.getSignal(customSignal('bandEnergy'))).toBe(0);
        analyzer.dispose();
    });
    test('signalRefKey canonicalizes equivalent refs and preserves distinct param order', () => {
        expect(signalRefKey('energy')).toBe('energy');
        expect(signalRefKey({ name: 'energy' })).toBe('energy');
        expect(signalRefKey({ name: 'energy', params: {} })).toBe('energy');
        expect(signalRefKey({ name: 'energy', params: { minHz: undefined } })).toBe('energy');
        expect(signalRefKey({ name: 'energy', params: { minHz: undefined, maxHz: undefined } })).toBe('energy');
        expect(signalRefKey({ name: 'energy', params: null })).toBe('energy');
        expect(signalRefKey({ name: 'energy', params: 42 })).toBe('energy');
        expect(signalRefKey({ name: 'energy', params: 'x' })).toBe('energy');
        expect(signalRefKey({ name: 'energy', params: { minHz: 20 } })).toBe('energy:{"minHz":20}');
        expect(signalRefKey({ name: 'energy', params: { minHz: 20, maxHz: 20000 } })).toBe('energy:{"minHz":20,"maxHz":20000}');
        expect(signalRefKey({ name: 'energy', params: { maxHz: 20000, minHz: 20 } })).toBe('energy:{"maxHz":20000,"minHz":20}');
        expect(signalRefKey({ name: 'energy', params: { maxHz: 20000, minHz: 20 } })).not.toBe(signalRefKey({ name: 'energy', params: { minHz: 20, maxHz: 20000 } }));
        expect(signalRefName({ name: 'energy', params: { minHz: 40 } })).toBe('energy');
    });
    test('equivalent signal refs share one handle and keep the first ref', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        analyzer.pull(1);
        const first = analyzer.signal('energy');
        const second = analyzer.signal({ name: 'energy' });
        const third = analyzer.signal({ name: 'energy', params: {} });
        const fourth = analyzer.signal({ name: 'energy', params: { minHz: undefined } });
        expect(second).toBe(first);
        expect(third).toBe(first);
        expect(fourth).toBe(first);
        expect(first.ref).toBe('energy');
        // Later equivalent refs do not mutate the stored first ref.
        expect(second.ref).toBe('energy');
        expect(fourth.ref).toBe('energy');
        expect(first.value).toBe(analyzer.signalReadings.energy);
        const explicit = analyzer.signal({ name: 'energy', params: { minHz: 20 } });
        expect(explicit).not.toBe(first);
        expect(explicit.ref).toEqual({ name: 'energy', params: { minHz: 20 } });
        const explicitSame = analyzer.signal({ name: 'energy', params: { minHz: 20 } });
        expect(explicitSame).toBe(explicit);
        const objectFirst = analyzer.signal({ name: 'onset' });
        const shorthandLater = analyzer.signal('onset');
        expect(shorthandLater).toBe(objectFirst);
        expect(objectFirst.ref).toEqual({ name: 'onset' });
        expect(shorthandLater.ref).toEqual({ name: 'onset' });
        analyzer.dispose();
    });
    test('equivalent refs share trigger previous-crossing state', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192, preAnalysis: pre() });
        analyzer.setPlayhead(0.4);
        analyzer.setPlaying(true);
        analyzer.pull(0);
        expect(analyzer.getSignal('onset')).toBe(0);
        // Move past the 0.5 onset with a narrow crossing window; only shared previous state fires this.
        analyzer.setPlayhead(0.53);
        analyzer.pull(0.02);
        expect(analyzer.getSignal({ name: 'onset' })).toBe(1);
        // Object ref first, then shorthand shares its previous state for the beat trigger.
        analyzer.setPlayhead(0.98);
        analyzer.pull(0.04);
        expect(analyzer.getSignal({ name: 'beat' })).toBe(0);
        analyzer.setPlayhead(1.03);
        analyzer.pull(0.06);
        expect(analyzer.getSignal('beat')).toBe(1);
        analyzer.dispose();
    });
    test('custom signals register, compute and unregister', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        const stop = analyzer.registerSignal({
            name: 'doubleEnergy',
            kind: 'continuous',
            compute: (context) => context.signal('energy') * 2
        });
        expect(() => analyzer.registerSignal({ name: 'doubleEnergy', kind: 'continuous', compute: () => 0 })).toThrow();
        expect(() => analyzer.registerSignal({ name: 'energy', kind: 'continuous', compute: () => 0 })).toThrow();
        analyzer.pull(1);
        const handle = analyzer.signal(customSignal('doubleEnergy'));
        expect(handle.value).toBeCloseTo(analyzer.getSignal('energy') * 2, 4);
        expect(handle.name).toBe('doubleEnergy');
        stop();
        analyzer.pull(2);
        expect(analyzer.getSignal(customSignal('doubleEnergy'))).toBe(0);
        analyzer.dispose();
    });
    test('custom signals evaluate in registration order and treat kind/dependsOn as metadata', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        analyzer.registerSignal({
            name: 'first',
            kind: 'trigger',
            dependsOn: [customSignal('second')],
            compute: (context) => context.signal(customSignal('second')) + 10
        });
        analyzer.registerSignal({
            name: 'second',
            kind: 'phase',
            compute: (context) => context.time
        });
        analyzer.registerSignal({
            name: 'third',
            kind: 'continuous',
            compute: (context) => context.signal(customSignal('first'))
        });
        analyzer.pull(1);
        // `first` evaluates before its declared dependency `second`, reading second's initial 0.
        expect(analyzer.getSignal(customSignal('first'))).toBe(10);
        expect(analyzer.getSignal(customSignal('second'))).toBe(1);
        // `third` evaluates after `first` and sees the current pull's value.
        expect(analyzer.getSignal(customSignal('third'))).toBe(10);
        analyzer.pull(2);
        // `first` now reads `second`'s previous-frame value 1.
        expect(analyzer.getSignal(customSignal('first'))).toBe(11);
        expect(analyzer.getSignal(customSignal('second'))).toBe(2);
        expect(analyzer.getSignal(customSignal('third'))).toBe(11);
        analyzer.dispose();
    });
    test('waveformWindow resolves beats and falls back to seconds', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        analyzer.setPlayhead(2);
        analyzer.pull(1);
        analyzer.pull(1.016);
        const fallback = analyzer.waveformWindow({ seconds: 0.25, points: 16 });
        expect(fallback.beatAligned).toBe(false);
        expect(fallback.seconds).toBe(0.25);
        expect(fallback.samples.length).toBe(16);
        analyzer.setPreAnalysis(pre());
        const aligned = analyzer.waveformWindow({ beats: 1, points: 32, channel: 'left' });
        expect(aligned.beatAligned).toBe(true);
        expect(aligned.seconds).toBeCloseTo(0.5, 4);
        expect(aligned.startTime).toBeCloseTo(1.5, 4);
        expect(aligned.endTime).toBeCloseTo(2, 4);
        expect(aligned.samples.length).toBe(32);
        analyzer.dispose();
    });
    test('waveformSnapshot resamples the latest snapshot per channel and points', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        analyzer.pull(1);
        const snapshot = analyzer.waveformSnapshot({ points: 32, channel: 'mix' });
        expect(snapshot.points).toBe(32);
        expect(snapshot.channel).toBe('mix');
        expect(snapshot.samples.length).toBe(32);
        expect(snapshot.sampleRate).toBe(tap.sampleRate);
        expect(Math.max(...snapshot.samples)).toBeGreaterThan(0.2);
        const left = analyzer.waveformSnapshot({ points: 16, channel: 'left' });
        expect(left.samples.length).toBe(16);
        const mid = analyzer.waveformSnapshot({ points: 16, channel: 'mid' });
        expect(mid.samples.length).toBe(16);
        const side = analyzer.waveformSnapshot({ points: 16, channel: 'side' });
        expect(side.samples.every((value) => Math.abs(value) < 0.01)).toBe(true);
        expect(analyzer.getSignal('waveformPeak')).toBeGreaterThan(0.2);
        // Reuses the snapshot buffer for the same channel/point count.
        const again = analyzer.waveformSnapshot({ points: 32, channel: 'mix' });
        expect(again.samples).toBe(snapshot.samples);
        analyzer.dispose();
    });
    test('waveformRaw reads native samples from history and falls back to the latest snapshot', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        analyzer.pull(1);
        const snapshotFallback = analyzer.waveformRaw({ channel: 'mix', seconds: 0.05 });
        expect(snapshotFallback.sampleRate).toBe(tap.sampleRate);
        expect(snapshotFallback.samples.length).toBe(Math.round(0.05 * tap.sampleRate));
        expect(snapshotFallback.seconds).toBeCloseTo(snapshotFallback.samples.length / tap.sampleRate, 6);
        expect(snapshotFallback.samples.some((value) => Math.abs(value) > 0.1)).toBe(true);
        analyzer.pull(1.016);
        const fromRing = analyzer.waveformRaw({ channel: 'left', seconds: 0.05 });
        expect(fromRing.channel).toBe('left');
        expect(fromRing.samples.length).toBe(snapshotFallback.samples.length);
        expect(fromRing.samples.some((value) => Math.abs(value) > 0.1)).toBe(true);
        expect(Array.from(analyzer.waveformRaw({ channel: 'left', seconds: 0.05 }).samples)).toEqual(Array.from(fromRing.samples));
        const side = analyzer.waveformRaw({ channel: 'side', seconds: 0.05 });
        expect(side.samples.every(Number.isFinite)).toBe(true);
        analyzer.dispose();
    });
    test('Analyzer.view keys with viewKey and shares one view for equivalent specs', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        const spec = { bands: 64 };
        const viewA = analyzer.view(spec);
        expect(viewA.key).toBe(viewKey(spec));
        const viewB = analyzer.view({
            minHz: 20,
            maxHz: 20000,
            bands: 64,
            weighting: 'a',
            smoothing: 0.5
        });
        expect(viewB).toBe(viewA);
        expect(viewB.key).toBe(viewKey(spec));
        expect(viewA.refCount).toBe(2);
        const viewC = analyzer.view({ bands: 65 });
        expect(viewC).not.toBe(viewA);
        expect(viewC.key).toBe(viewKey({ bands: 65 }));
        analyzer.releaseView(viewA);
        analyzer.releaseView(viewB);
        analyzer.releaseView(viewC);
        analyzer.dispose();
    });
    test('view buffers start at the nominal specCountFor estimate and reallocate to exact bandEdges counts on pull', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        const discreteSpec = { minHz: 20, maxHz: 20000, bands: 'discrete' };
        const discrete = analyzer.view(discreteSpec);
        expect(discrete.readings.bandCount).toBe(128);
        expect(discrete.readings.bands.length).toBe(128);
        const octaveSpec = {
            minHz: 100,
            maxHz: 1000,
            bands: { mode: 'octaves', perOctave: 1 }
        };
        const octave = analyzer.view(octaveSpec);
        // Nominal count from minHz 100 to 22 kHz: ceil(log2(220)) = 8.
        expect(octave.readings.bandCount).toBe(8);
        expect(octave.readings.bands.length).toBe(8);
        analyzer.pull(1);
        const exactDiscrete = bandEdges(discreteSpec, tap.sampleRate, tap.fftSize).length - 1;
        expect(exactDiscrete).not.toBe(128);
        expect(discrete.readings.bandCount).toBe(exactDiscrete);
        expect(discrete.readings.bands.length).toBe(exactDiscrete);
        const exactOctave = bandEdges(octaveSpec, tap.sampleRate, tap.fftSize).length - 1;
        expect(exactOctave).toBe(4);
        expect(octave.readings.bandCount).toBe(exactOctave);
        expect(octave.readings.bands.length).toBe(exactOctave);
        analyzer.dispose();
    });
    test('setAnalysis discards waveform history when history seconds change and ignores unchanged settings', () => {
        const tap = new FakeTap();
        const fillTap = (value) => {
            tap.mixWave = new Float32Array(8192).fill(value);
            tap.leftWave = new Float32Array(8192).fill(value);
            tap.rightWave = new Float32Array(8192).fill(value);
        };
        fillTap(0.7);
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        analyzer.pull(1);
        analyzer.pull(1.016);
        const near = (expected) => (value) => Math.abs(value - expected) < 1e-5;
        expect(Array.from(analyzer.waveformRaw({ seconds: 0.01 }).samples).every(near(0.7))).toBe(true);
        // Update the snapshot while paused so only the ring contains the old 0.7 history.
        fillTap(0.3);
        analyzer.setPlaying(false);
        analyzer.pull(1.032);
        expect(Array.from(analyzer.waveformRaw({ seconds: 0.01 }).samples).every(near(0.7))).toBe(true);
        analyzer.setAnalysis({ waveformHistorySeconds: 3 });
        expect(analyzer.waveformHistorySeconds).toBe(3);
        // The old ring is discarded; the empty new ring falls back to the latest 0.3 snapshot.
        expect(Array.from(analyzer.waveformRaw({ seconds: 0.01 }).samples).every(near(0.3))).toBe(true);
        // Fill the new ring with 0.9 and verify unchanged settings are no-ops that preserve history.
        analyzer.setPlaying(true);
        fillTap(0.9);
        analyzer.pull(1.048);
        expect(Array.from(analyzer.waveformRaw({ seconds: 0.01 }).samples).every(near(0.9))).toBe(true);
        const fftSets = tap.fftSets;
        analyzer.setAnalysis({ waveformHistorySeconds: 3, fftSize: 8192 });
        expect(analyzer.waveformHistorySeconds).toBe(3);
        expect(analyzer.fftSize).toBe(8192);
        expect(tap.fftSets).toBe(fftSets);
        analyzer.setPlaying(false);
        fillTap(0.2);
        analyzer.pull(1.064);
        expect(Array.from(analyzer.waveformRaw({ seconds: 0.01 }).samples).every(near(0.9))).toBe(true);
        // Non-finite values keep the current settings.
        analyzer.setAnalysis({ waveformHistorySeconds: Number.NaN, fftSize: Number.NaN });
        expect(analyzer.waveformHistorySeconds).toBe(3);
        expect(analyzer.fftSize).toBe(8192);
        analyzer.dispose();
    });
    test('setAnalysis updates fft size and signal key helpers', () => {
        const tap = new FakeTap();
        const analyzer = new Analyzer(tap, { fftSize: 8192 });
        analyzer.setAnalysis({ fftSize: 16384, waveformHistorySeconds: 3 });
        expect(analyzer.fftSize).toBe(16384);
        expect(tap.fftSize).toBe(16384);
        expect(analyzer.waveformHistorySeconds).toBe(3);
        expect(signalRefName('energy')).toBe('energy');
        expect(signalRefName({ name: 'energy', params: { minHz: 20, maxHz: 20000 } })).toBe('energy');
        const partialEnergy = { name: 'energy', params: { minHz: 20 } };
        expect(signalRefName(partialEnergy)).toBe('energy');
        expect(signalRefKey(partialEnergy)).toBe('energy:{"minHz":20}');
        analyzer.dispose();
    });
});
