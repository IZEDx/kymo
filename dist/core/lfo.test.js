import { describe, expect, test } from 'bun:test';
import { DEFAULT_LFO_RATE, DEFAULT_LFO_SHAPE, LFO_NOTE_LENGTHS, LFO_RATE_OPTIONS, LFO_RATES, LFO_SHAPES, getLfoRateOption, lfoCyclesPerBeatToNoteLength, lfoNoteLengthToCyclesPerBeat, lfoRateFactor, lfoRateLabel } from '../index.js';
import { computeLfoSignal, lfoHashCycle, lfoShapeValue, resolveLfoSignalParams } from './lfo.js';
const EXPECTED_OPTIONS = [
    { rate: '32', label: '1/128', cyclesPerBeat: 32, noteLength: 1 / 128 },
    { rate: '16', label: '1/64', cyclesPerBeat: 16, noteLength: 1 / 64 },
    { rate: '8', label: '1/32', cyclesPerBeat: 8, noteLength: 1 / 32 },
    { rate: '4', label: '1/16', cyclesPerBeat: 4, noteLength: 1 / 16 },
    { rate: '2', label: '1/8', cyclesPerBeat: 2, noteLength: 1 / 8 },
    { rate: '1', label: '1/4', cyclesPerBeat: 1, noteLength: 1 / 4 },
    { rate: '1/2', label: '1/2', cyclesPerBeat: 0.5, noteLength: 1 / 2 },
    { rate: '1/4', label: '1', cyclesPerBeat: 0.25, noteLength: 1 },
    { rate: '1/8', label: '2', cyclesPerBeat: 0.125, noteLength: 2 },
    { rate: '1/16', label: '4', cyclesPerBeat: 0.0625, noteLength: 4 },
    { rate: '1/32', label: '8', cyclesPerBeat: 0.03125, noteLength: 8 }
];
describe('LFO constants and params', () => {
    test('exports the ordered note-length option table, derived lists, defaults and types from the root entry', () => {
        expect(LFO_RATE_OPTIONS).toHaveLength(11);
        expect(Object.isFrozen(LFO_RATE_OPTIONS)).toBe(true);
        expect(LFO_RATE_OPTIONS.map((option) => ({
            rate: option.rate,
            label: option.label,
            cyclesPerBeat: option.cyclesPerBeat,
            noteLength: option.noteLength
        }))).toEqual([...EXPECTED_OPTIONS]);
        for (const option of LFO_RATE_OPTIONS)
            expect(Object.isFrozen(option)).toBe(true);
        expect(Array.from(LFO_RATES)).toEqual(EXPECTED_OPTIONS.map((option) => option.rate));
        expect(Array.from(LFO_NOTE_LENGTHS)).toEqual(EXPECTED_OPTIONS.map((option) => option.label));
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
        expect(lfoRateLabel(DEFAULT_LFO_RATE)).toBe('1/4');
        const rate = '32';
        const noteLength = '1/128';
        const shape = 'random';
        expect([rate, noteLength, shape]).toEqual(['32', '1/128', 'random']);
    });
    test('keeps old stored cycles-per-beat values unchanged and adds the expanded set', () => {
        // Existing persisted values keep their numeric cycles-per-beat meaning and gain note-length labels.
        const legacy = [
            ['1/8', 0.125, '2'],
            ['1/4', 0.25, '1'],
            ['1/2', 0.5, '1/2'],
            ['1', 1, '1/4'],
            ['2', 2, '1/8'],
            ['4', 4, '1/16'],
            ['8', 8, '1/32']
        ];
        for (const [rate, factor, label] of legacy) {
            expect(lfoRateFactor(rate)).toBe(factor);
            expect(lfoRateLabel(rate)).toBe(label);
        }
        // Expanded stored values for 1/128..1/32 and 2..8 note lengths.
        for (const [rate, factor, label] of [
            ['32', 32, '1/128'],
            ['16', 16, '1/64'],
            ['1/16', 1 / 16, '4'],
            ['1/32', 1 / 32, '8']
        ]) {
            expect(lfoRateFactor(rate)).toBe(factor);
            expect(lfoRateLabel(rate)).toBe(label);
        }
    });
    test('maps every rate option to cycles per beat, labels and note-length conversion helpers', () => {
        for (const option of EXPECTED_OPTIONS) {
            const found = getLfoRateOption(option.rate);
            expect(found).toEqual({
                rate: option.rate,
                label: option.label,
                cyclesPerBeat: option.cyclesPerBeat,
                noteLength: option.noteLength
            });
            expect(lfoRateFactor(option.rate)).toBe(option.cyclesPerBeat);
            expect(lfoRateLabel(option.rate)).toBe(option.label);
            expect(lfoCyclesPerBeatToNoteLength(option.cyclesPerBeat)).toBeCloseTo(option.noteLength, 12);
            expect(lfoNoteLengthToCyclesPerBeat(option.noteLength)).toBeCloseTo(option.cyclesPerBeat, 12);
            // L = 1 / (4 * cyclesPerBeat) and cyclesPerBeat = 1 / (4 * L).
            expect(option.noteLength).toBeCloseTo(1 / (4 * option.cyclesPerBeat), 12);
        }
        expect(getLfoRateOption('3')).toBeUndefined();
        expect(getLfoRateOption(4)).toBeUndefined();
        expect(getLfoRateOption(null)).toBeUndefined();
        expect(lfoRateLabel('bogus')).toBe('1/4');
        expect(lfoRateFactor('bogus')).toBe(1);
        expect(lfoCyclesPerBeatToNoteLength(0)).toBe(0);
        expect(lfoCyclesPerBeatToNoteLength(-2)).toBe(0);
        expect(lfoCyclesPerBeatToNoteLength(Number.NaN)).toBe(0);
        expect(lfoNoteLengthToCyclesPerBeat(0)).toBe(0);
        expect(lfoNoteLengthToCyclesPerBeat(-1)).toBe(0);
        expect(lfoNoteLengthToCyclesPerBeat(Number.POSITIVE_INFINITY)).toBe(0);
    });
    test('resolves params tolerantly for all expanded values and persisted JSON round-trips', () => {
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
        // Every table value validates, including the new 1/128..1/32 and 2..8 note-length extremes.
        for (const option of EXPECTED_OPTIONS) {
            expect(resolveLfoSignalParams({ rate: option.rate, shape: 'random' })).toEqual({
                rate: option.rate,
                shape: 'random'
            });
            // Persisted JSON params keep the stored cycles-per-beat value and resolve unchanged.
            const persisted = JSON.parse(JSON.stringify({ name: 'lfo', params: { rate: option.rate, shape: 'sine' } }));
            expect(resolveLfoSignalParams(persisted.params)).toEqual({
                rate: option.rate,
                shape: 'sine'
            });
            expect(lfoRateLabel(persisted.params.rate)).toBe(option.label);
        }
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
    test('rate scales cycles per beat across all eleven options', () => {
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
    test('evaluates new extreme rates (32 cycles/beat and 1/32 cycle/beat) with correct phase', () => {
        // 60 BPM -> 1 beat per second; playhead 1.05 s = 1.05 beats.
        // 32 cycles/beat -> 33.6 cycles -> phase 0.6 (saw-up), triangle 0.8.
        expect(computeLfoSignal({ rate: '32', shape: 'saw-up' }, { playhead: 1.05, offset: 0, bpm: 60 })).toBeCloseTo(0.6, 8);
        expect(computeLfoSignal({ rate: '32', shape: 'triangle' }, { playhead: 1.05, offset: 0, bpm: 60 })).toBeCloseTo(0.8, 8);
        // 1/32 cycle/beat -> 1.05 / 32 = 0.0328125 cycles -> phase 0.0328125.
        expect(computeLfoSignal({ rate: '1/32', shape: 'saw-up' }, { playhead: 1.05, offset: 0, bpm: 60 })).toBeCloseTo(1.05 / 32, 8);
        // 1/128 note stored as 32 cycles/beat and 8 note stored as 1/32 cycle/beat.
        expect(lfoRateLabel('32')).toBe('1/128');
        expect(lfoRateLabel('1/32')).toBe('8');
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
