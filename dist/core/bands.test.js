import { describe, expect, test } from 'bun:test';
import { DEFAULT_FFT_SIZE, FFT_SIZES, HISTORY_FRAMES, VIEW_WEIGHTINGS, bandCount, bandEdges, bandSpecCount, energyOf, easeInto, mapBands, normalizeView, peaksInto, projectLookahead, pushHistory, resampleBands, smoothingTau, viewKey, weightingDb } from './bands.js';
describe('bands', () => {
    test('weighting curves are normalised near 1 kHz and roll off the extremes', () => {
        expect(Math.abs(weightingDb('a', 1000))).toBeLessThan(0.5);
        expect(Math.abs(weightingDb('c', 1000))).toBeLessThan(0.5);
        expect(weightingDb('a', 20)).toBeLessThan(-40);
        expect(weightingDb('none', 20)).toBe(0);
        expect(Number.isFinite(weightingDb('468', 1000))).toBe(true);
        expect(weightingDb('a', Number.NaN)).toBe(0);
    });
    test('D weighting matches the published IEC 537 response', () => {
        expect(weightingDb('d', 1000)).toBeCloseTo(0, 8);
        expect(weightingDb('d', 20)).toBeCloseTo(-20.626601644, 8);
        expect(weightingDb('d', 100)).toBeCloseTo(-7.203264877, 8);
        expect(weightingDb('d', 2000)).toBeCloseTo(7.949810397, 8);
        expect(weightingDb('d', 3150)).toBeCloseTo(11.542657263, 8);
        expect(weightingDb('d', 6300)).toBeCloseTo(7.629046585, 8);
        expect(weightingDb('d', 10000)).toBeCloseTo(3.437093399, 8);
        expect(weightingDb('d', 20000)).toBeCloseTo(-2.735137427, 8);
    });
    test('ITU-R BS.468-4 weighting matches the published response and table anchors', () => {
        expect(() => weightingDb('468', 1000)).not.toThrow();
        expect(weightingDb('468', 1000)).toBeCloseTo(-0.038675179, 8);
        expect(weightingDb('468', 20)).toBeCloseTo(-33.866783786, 8);
        expect(weightingDb('468', 100)).toBeCloseTo(-19.888896474, 8);
        expect(weightingDb('468', 2000)).toBeCloseTo(5.590537765, 8);
        expect(weightingDb('468', 3150)).toBeCloseTo(8.936722656, 8);
        expect(weightingDb('468', 6300)).toBeCloseTo(12.178058668, 8);
        expect(weightingDb('468', 10000)).toBeCloseTo(8.096403974, 8);
        expect(weightingDb('468', 20000)).toBeCloseTo(-22.215450587, 8);
        // Published BS.468-4 table anchors: ~0 dB at 1 kHz, +5.6 at 2 kHz, +12.2 at 6.3 kHz, -22.2 at 20 kHz.
        expect(weightingDb('468', 1000)).toBeCloseTo(0, 1);
        expect(weightingDb('468', 2000)).toBeCloseTo(5.6, 1);
        expect(weightingDb('468', 6300)).toBeCloseTo(12.2, 1);
        expect(weightingDb('468', 20000)).toBeCloseTo(-22.2, 1);
    });
    test('all weighting curves are 1 kHz normalized and finite across the audible range', () => {
        for (const curve of VIEW_WEIGHTINGS) {
            for (const hz of [20, 100, 1000, 2000, 6300, 20000]) {
                expect(Number.isFinite(weightingDb(curve, hz))).toBe(true);
            }
            for (const hz of [0, -20, Number.NaN, Number.POSITIVE_INFINITY]) {
                expect(weightingDb(curve, hz)).toBe(0);
            }
        }
        for (const curve of ['a', 'b', 'c', 'd']) {
            expect(Math.abs(weightingDb(curve, 1000))).toBeLessThan(1e-9);
        }
        expect(Math.abs(weightingDb('468', 1000))).toBeLessThan(0.05);
    });
    test('log-spaced band edges cover the requested range', () => {
        const edges = bandEdges({ minHz: 20, maxHz: 20000, bands: 128 }, 48000, 16384);
        expect(edges.length).toBe(129);
        expect(edges[0]).toBeCloseTo(20, 5);
        expect(edges[128]).toBeCloseTo(20000, 1);
        const ratio = edges[1] / edges[0];
        expect(edges[2] / edges[1]).toBeCloseTo(ratio, 5);
    });
    test('discrete edges are one band per FFT bin inside the range', () => {
        const edges = bandEdges({ minHz: 100, maxHz: 200, bands: 'discrete' }, 48000, 8192);
        const binHz = 48000 / 8192;
        expect(edges[0]).toBeCloseTo(Math.ceil(100 / binHz) * binHz, 5);
        expect(edges.length).toBeGreaterThan(5);
    });
    test('mapBands maps dB through the floor and ceiling with finite clamped values', () => {
        const sampleRate = 48000;
        const bins = 4096;
        const db = new Float32Array(bins).fill(-45);
        const view = normalizeView({
            minHz: 100,
            maxHz: 1000,
            bands: 1,
            weighting: 'none',
            floorDb: -80,
            ceilingDb: -10,
            scaling: 1
        });
        const bands = mapBands(db, sampleRate, view);
        expect(bands.length).toBe(1);
        expect(bands[0]).toBeCloseTo(0.5, 3);
        const silence = new Float32Array(bins).fill(-Infinity);
        expect(mapBands(silence, sampleRate, view)[0]).toBe(0);
        const loud = new Float32Array(bins).fill(0);
        expect(mapBands(loud, sampleRate, view)[0]).toBe(1);
        const weird = new Float32Array([Number.NaN, -200, -10]);
        for (const value of mapBands(weird, sampleRate, { ...view, bands: 8 })) {
            expect(Number.isFinite(value)).toBe(true);
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
        }
    });
    test('weighting applies per bin before peak aggregation', () => {
        const db = new Float32Array(4096).fill(-200);
        // 30 Hz bin near the bottom of the range; A weighting attenuates it relative to unweighted.
        const bin = Math.round(30 / (48000 / 8192));
        db[bin] = -20;
        const plain = mapBands(db, 48000, {
            minHz: 25,
            maxHz: 40,
            bands: 1,
            weighting: 'none',
            floorDb: -80,
            ceilingDb: -10
        });
        const weighted = mapBands(db, 48000, {
            minHz: 25,
            maxHz: 40,
            bands: 1,
            weighting: 'a',
            floorDb: -80,
            ceilingDb: -10
        });
        expect(weighted[0]).toBeLessThan(plain[0]);
    });
    test('resampleBands preserves range and handles uneven counts', () => {
        const source = Float32Array.from({ length: 10 }, (_, i) => i / 9);
        const down = resampleBands(source, 3);
        expect(down.length).toBe(3);
        expect(down[0]).toBeGreaterThanOrEqual(0);
        expect(down[2]).toBeLessThanOrEqual(1);
        const up = resampleBands(source, 25);
        expect(up.length).toBe(25);
        expect(up[0]).toBeCloseTo(source[0], 5);
        expect(up[24]).toBeCloseTo(source[9], 5);
        expect(resampleBands([], 4).length).toBe(0);
        expect(resampleBands(source, 0).length).toBe(0);
    });
    test('energyOf is RMS and finite', () => {
        expect(energyOf(Float32Array.from([1, 1, 1, 1]))).toBeCloseTo(1, 5);
        expect(energyOf(Float32Array.from([0, 0]))).toBe(0);
        expect(energyOf(Float32Array.from([Number.NaN, 1]))).toBeCloseTo(Math.sqrt(0.5), 5);
    });
    test('smoothing is time based and settles toward the next frame', () => {
        expect(smoothingTau(0)).toBe(0);
        expect(smoothingTau(0.5)).toBeGreaterThan(0.01);
        expect(smoothingTau(0.95)).toBeGreaterThan(smoothingTau(0.5));
        const target = Float32Array.from([0]);
        easeInto(target, [1], 0.016, smoothingTau(0.5));
        expect(target[0]).toBeGreaterThan(0);
        expect(target[0]).toBeLessThan(1);
        for (let i = 0; i < 300; i += 1)
            easeInto(target, [1], 0.016, smoothingTau(0.5));
        expect(target[0]).toBeCloseTo(1, 1);
        const untouched = Float32Array.from([0.2]);
        easeInto(untouched, [1], 0, 0.1);
        expect(untouched[0]).toBeCloseTo(0.2, 5);
    });
    test('peaks rise instantly and fall at gravity per second', () => {
        const peaks = new Float32Array(2);
        peaksInto(peaks, [1, 0.5], 3.8, 0);
        expect(peaks[0]).toBe(1);
        expect(peaks[1]).toBe(0.5);
        peaksInto(peaks, [0, 0], 3.8, 0.1);
        expect(peaks[0]).toBeLessThan(1);
        expect(peaks[0]).toBeGreaterThan(0.9);
        peaksInto(peaks, [0, 0], 0, 0.5);
        expect(peaks[0]).toBeGreaterThan(0.9);
    });
    test('history and lookahead follow recent slope with damping', () => {
        const history = new Float32Array(8);
        pushHistory(history, [0]);
        pushHistory(history, [0.5]);
        pushHistory(history, [1]);
        expect(history[7]).toBe(1);
        expect(history[6]).toBe(0.5);
        const lookahead = projectLookahead(history, 1);
        expect(lookahead.length).toBe(8);
        expect(lookahead[0]).toBe(1);
        expect(Number.isFinite(lookahead[7])).toBe(true);
        const gentle = new Float32Array(4);
        pushHistory(gentle, [0.1]);
        pushHistory(gentle, [0.2]);
        const predicted = projectLookahead(gentle, 1);
        expect(predicted[0]).toBeGreaterThan(0.2);
        expect(predicted[0]).toBeLessThan(0.5);
    });
    test('bandSpecCount is nominal while bandEdges and bandCount give exact per-view counts', () => {
        for (const spec of [1, 32, 128.4, 9999, 0, -3]) {
            const nominal = bandSpecCount(spec);
            const edges = bandEdges({ minHz: 40, maxHz: 4000, bands: spec }, 48000, 8192);
            expect(nominal).toBe(edges.length - 1);
            expect(bandCount({ minHz: 40, maxHz: 4000, bands: spec }, 48000, 8192)).toBe(nominal);
        }
        expect(bandSpecCount(128)).toBe(128);
        expect(bandSpecCount(0)).toBe(1);
        expect(bandSpecCount(-5)).toBe(1);
        expect(bandSpecCount(9999)).toBe(512);
        expect(bandSpecCount('discrete')).toBe(0);
        const discrete = { minHz: 100, maxHz: 2000, bands: 'discrete' };
        const discreteCount = bandCount(discrete, 48000, 8192);
        expect(discreteCount).toBeGreaterThan(0);
        expect(discreteCount).toBe(bandEdges(discrete, 48000, 8192).length - 1);
        expect(discreteCount).not.toBe(bandSpecCount('discrete'));
        const octaveA = {
            minHz: 20,
            maxHz: 20000,
            bands: { mode: 'octaves', perOctave: 1 }
        };
        const octaveB = {
            minHz: 100,
            maxHz: 1000,
            bands: { mode: 'octaves', perOctave: 1 }
        };
        const nominalOctave = bandSpecCount({ mode: 'octaves', perOctave: 1 });
        expect(nominalOctave).toBe(Math.ceil(Math.log(22000) / Math.log(2)));
        const actualA = bandEdges(octaveA, 48000, 8192).length - 1;
        const actualB = bandEdges(octaveB, 48000, 8192).length - 1;
        expect(actualA).toBe(10);
        expect(actualB).toBe(4);
        expect(bandCount(octaveA, 48000, 8192)).toBe(actualA);
        expect(actualA).not.toBe(nominalOctave);
        expect(actualB).not.toBe(nominalOctave);
        expect(actualA).not.toBe(actualB);
        expect(bandCount({ ...octaveA, maxHz: 200 }, 48000, 8192)).toBeLessThan(actualA);
    });
    test('viewKey shares one normalized key for equivalent specs', () => {
        expect(viewKey({ bands: 64 })).toBe(viewKey({
            minHz: 20,
            maxHz: 20000,
            bands: 64,
            weighting: 'a',
            smoothing: 0.5
        }));
        expect(viewKey({ bands: 64 })).not.toBe(viewKey({ bands: 65 }));
        expect(viewKey({ bands: 'discrete' })).not.toBe(viewKey({ bands: { mode: 'octaves', perOctave: 12 } }));
    });
    test('FFT_SIZES exports native browser FFT metadata', () => {
        expect(FFT_SIZES).toEqual([2048, 4096, 8192, 16384, 32768]);
        expect(FFT_SIZES).toContain(DEFAULT_FFT_SIZE);
        for (const size of FFT_SIZES) {
            expect(Number.isInteger(Math.log2(size))).toBe(true);
            expect(size).toBeGreaterThanOrEqual(32);
            expect(size).toBeLessThanOrEqual(32768);
        }
    });
    test('normalizeView clamps invalid values and history constants are positive', () => {
        const view = normalizeView({
            minHz: -5,
            maxHz: 10,
            bands: 9999,
            smoothing: 5,
            scaling: -2
        });
        expect(view.minHz).toBe(1);
        expect(view.maxHz).toBeGreaterThan(view.minHz);
        expect(view.smoothing).toBeLessThanOrEqual(0.95);
        expect(view.scaling).toBe(0);
        expect(HISTORY_FRAMES).toBe(32);
    });
});
