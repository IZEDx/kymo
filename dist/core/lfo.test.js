import { describe, expect, test } from 'bun:test';
import { DEFAULT_LFO_RATE, DEFAULT_LFO_SHAPE, LFO_RATES, LFO_SHAPES } from '../index.js';
import { computeLfoSignal, lfoHashCycle, lfoRateFactor, lfoShapeValue, resolveLfoSignalParams } from './lfo.js';
describe('LFO constants and params', () => {
    test('exports rate/shape option constants, defaults and types from the root entry', () => {
        expect(Array.from(LFO_RATES)).toEqual(['1/8', '1/4', '1/2', '1', '2', '4', '8']);
        expect(Array.from(LFO_SHAPES)).toEqual([
            'saw-up',
            'saw-down',
            'triangle',
            'square',
            'sine',
            'random'
        ]);
        expect(DEFAULT_LFO_RATE).toBe('1');
        expect(DEFAULT_LFO_SHAPE).toBe('saw-up');
        const rate = '4';
        const shape = 'random';
        expect([rate, shape]).toEqual(['4', 'random']);
    });
    test('resolves params tolerantly with defaults for missing or invalid fields', () => {
        expect(resolveLfoSignalParams(undefined)).toEqual({ rate: '1', shape: 'saw-up' });
        expect(resolveLfoSignalParams(null)).toEqual({ rate: '1', shape: 'saw-up' });
        expect(resolveLfoSignalParams(7)).toEqual({ rate: '1', shape: 'saw-up' });
        expect(resolveLfoSignalParams([])).toEqual({ rate: '1', shape: 'saw-up' });
        expect(resolveLfoSignalParams({})).toEqual({ rate: '1', shape: 'saw-up' });
        expect(resolveLfoSignalParams({ rate: '1/4' })).toEqual({
            rate: '1/4',
            shape: 'saw-up'
        });
        expect(resolveLfoSignalParams({ shape: 'sine' })).toEqual({
            rate: '1',
            shape: 'sine'
        });
        expect(resolveLfoSignalParams({ rate: '3', shape: 'pulse' })).toEqual({
            rate: '1',
            shape: 'saw-up'
        });
        expect(resolveLfoSignalParams({ rate: 4, shape: null })).toEqual({
            rate: '1',
            shape: 'saw-up'
        });
    });
    test('maps every rate option to cycles per beat', () => {
        expect(lfoRateFactor('1/8')).toBe(0.125);
        expect(lfoRateFactor('1/4')).toBe(0.25);
        expect(lfoRateFactor('1/2')).toBe(0.5);
        expect(lfoRateFactor('1')).toBe(1);
        expect(lfoRateFactor('2')).toBe(2);
        expect(lfoRateFactor('4')).toBe(4);
        expect(lfoRateFactor('8')).toBe(8);
    });
});
describe('LFO shapes and timing', () => {
    test('evaluates all six shapes at documented quarter-cycle points', () => {
        const sample = (shape, phase) => computeLfoSignal({ rate: '1', shape }, { playhead: phase, offset: 0, bpm: 60 });
        for (const phase of [0, 0.25, 0.5, 0.75]) {
            expect(sample('saw-up', phase)).toBeCloseTo(phase, 10);
            expect(sample('saw-down', phase)).toBeCloseTo(1 - phase, 10);
            expect(sample('triangle', phase)).toBeCloseTo(phase < 0.5 ? phase * 2 : 2 - phase * 2, 10);
            expect(sample('square', phase)).toBe(phase < 0.5 ? 1 : 0);
            expect(sample('sine', phase)).toBeCloseTo(0.5 - 0.5 * Math.cos(2 * Math.PI * phase), 10);
        }
        expect(sample('triangle', 0.5)).toBeCloseTo(1, 10);
        expect(sample('sine', 0)).toBeCloseTo(0, 10);
        expect(sample('sine', 0.5)).toBeCloseTo(1, 10);
        expect(sample('sine', 1)).toBeCloseTo(0, 10);
    });
    test('rate scales cycles per beat across all seven options', () => {
        const bpm = 120;
        const interval = 60 / bpm;
        const offset = 0.1;
        const playhead = 0.725;
        for (const rate of LFO_RATES) {
            const cycles = ((playhead - offset) / interval) * lfoRateFactor(rate);
            expect(computeLfoSignal({ rate, shape: 'saw-up' }, { playhead, offset, bpm })).toBeCloseTo(cycles - Math.floor(cycles), 10);
        }
        // Rate '1', shape 'saw-up' equals the retired beatPhase formula.
        const legacyPhase = (playhead - offset) / interval - Math.floor((playhead - offset) / interval);
        expect(computeLfoSignal({ rate: '1', shape: 'saw-up' }, { playhead, offset, bpm })).toBeCloseTo(legacyPhase, 10);
    });
    test('honours bpm, offset and playhead, including negative cycles', () => {
        // 60 BPM -> 1 beat per second; offset 0.25; playhead 1.0 -> 0.75 phase.
        expect(computeLfoSignal({ shape: 'saw-up' }, { playhead: 1, offset: 0.25, bpm: 60 })).toBeCloseTo(0.75, 10);
        // Playhead before offset yields negative cycles with a valid wrapped phase.
        expect(computeLfoSignal({ shape: 'saw-up' }, { playhead: 0, offset: 0.25, bpm: 60 })).toBeCloseTo(0.75, 10);
        expect(computeLfoSignal({ shape: 'triangle' }, { playhead: 0, offset: 0.25, bpm: 60 })).toBeCloseTo(0.5, 10);
        // Faster rate wraps more often.
        expect(computeLfoSignal({ rate: '4', shape: 'saw-up' }, { playhead: 1, offset: 0.25, bpm: 60 })).toBeCloseTo(0, 10);
    });
    test('returns 0 for every shape and rate when bpm is missing or non-positive', () => {
        for (const bpm of [0, -120, Number.NaN, Number.POSITIVE_INFINITY]) {
            for (const shape of LFO_SHAPES) {
                for (const rate of LFO_RATES) {
                    expect(computeLfoSignal({ rate, shape }, { playhead: 3.7, offset: 0.2, bpm })).toBe(0);
                }
            }
        }
    });
    test('random is deterministic per cycle, interpolative and continuous across boundaries', () => {
        // Same cycle and phase always returns the same target, independent of call order/state.
        for (const cycle of [-3, -1, 0, 1, 7, 100]) {
            const a = lfoShapeValue('random', cycle);
            const b = lfoShapeValue('random', cycle + 0.375);
            const expected = lfoHashCycle(cycle) * 0.625 + lfoHashCycle(cycle + 1) * 0.375;
            expect(b).toBeCloseTo(expected, 12);
            expect(a).toBe(lfoHashCycle(cycle));
            // Repeating the same evaluation is stable (no mutable random state).
            expect(lfoShapeValue('random', cycle)).toBe(a);
            expect(lfoShapeValue('random', cycle + 0.375)).toBe(b);
        }
        // Interpolation is linear across the cycle.
        const start = lfoShapeValue('random', 2);
        const end = lfoShapeValue('random', 3);
        expect(lfoShapeValue('random', 2.5)).toBeCloseTo((start + end) / 2, 12);
        expect(lfoShapeValue('random', 2.25)).toBeCloseTo(start * 0.75 + end * 0.25, 12);
        // Continuous across the cycle boundary from both sides.
        const boundaryLeft = lfoShapeValue('random', 3 - 1e-9);
        const boundary = lfoShapeValue('random', 3);
        const boundaryRight = lfoShapeValue('random', 3 + 1e-9);
        expect(Math.abs(boundaryLeft - boundary)).toBeLessThan(1e-7);
        expect(Math.abs(boundaryRight - boundary)).toBeLessThan(1e-7);
        // Negative cycle indices are deterministic and distinct from positive cycles.
        expect(lfoHashCycle(-1)).toBe(lfoHashCycle(-1));
        expect(lfoHashCycle(-1)).not.toBe(lfoHashCycle(1));
        expect(lfoHashCycle(-1)).toBeGreaterThanOrEqual(0);
        expect(lfoHashCycle(-1)).toBeLessThan(1);
        // Same cycle through the full signal path across seeks remains identical.
        const seeked = (playhead) => computeLfoSignal({ shape: 'random' }, { playhead, offset: 0, bpm: 60 });
        expect(seeked(2.25)).toBeCloseTo(seeked(2.25), 12);
        expect(seeked(2.25)).toBeCloseTo(lfoHashCycle(2) * 0.75 + lfoHashCycle(3) * 0.25, 10);
        expect(seeked(0)).toBeCloseTo(lfoHashCycle(0), 10);
        expect(seeked(1)).toBeCloseTo(lfoHashCycle(1), 10);
    });
    test('outputs stay finite and within 0..1 for non-finite inputs', () => {
        for (const shape of LFO_SHAPES) {
            for (const input of [
                { playhead: Number.NaN, offset: 0, bpm: 120 },
                { playhead: 1, offset: Number.NaN, bpm: 120 },
                { playhead: 1, offset: 0, bpm: Number.NaN }
            ]) {
                const value = computeLfoSignal({ shape }, input);
                expect(Number.isFinite(value)).toBe(true);
                expect(value).toBeGreaterThanOrEqual(0);
                expect(value).toBeLessThanOrEqual(1);
            }
        }
        expect(lfoShapeValue('saw-up', Number.NaN)).toBe(0);
        expect(lfoShapeValue('random', Number.POSITIVE_INFINITY)).toBe(lfoHashCycle(0));
    });
});
