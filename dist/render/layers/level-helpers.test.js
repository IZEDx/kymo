import { describe, expect, test } from 'bun:test';
import { levelFromSignal, smoothLevelValue } from './level-helpers.js';
describe('level meter helpers', () => {
    test('converts raw energy into a gained 0..1 level with silent/non-finite fallback', () => {
        expect(levelFromSignal(0.4)).toBeCloseTo(0.4);
        expect(levelFromSignal(0.4, 2)).toBeCloseTo(0.8);
        expect(levelFromSignal(0.8, 2)).toBe(1);
        expect(levelFromSignal(0)).toBe(0);
        expect(levelFromSignal(-0.5, 2)).toBe(0);
        expect(levelFromSignal(Number.NaN, 2)).toBe(0);
        expect(levelFromSignal(Number.POSITIVE_INFINITY, 2)).toBe(0);
        expect(levelFromSignal(0.5, Number.NaN)).toBe(0.5);
        expect(levelFromSignal(0.5, -2)).toBe(0);
    });
    test('smooths levels with a clamped frame delta and immediate fallbacks', () => {
        expect(smoothLevelValue(0, 1, 0.016, 0)).toBe(1);
        expect(smoothLevelValue(0, 1, 0.016, -1)).toBe(1);
        expect(smoothLevelValue(0.2, 0.8, 0, 0.1)).toBe(0.2);
        expect(smoothLevelValue(0.2, 0.8, Number.NaN, 0.1)).toBe(0.2);
        expect(smoothLevelValue(Number.NaN, 1, 0.016, 0)).toBe(1);
        expect(smoothLevelValue(0, 1, 0.1, 0.1)).toBeCloseTo(1 - Math.exp(-1), 6);
        // Frame deltas clamp at 0.25 s.
        expect(smoothLevelValue(0, 1, 1, 0.1)).toBeCloseTo(1 - Math.exp(-2.5), 6);
        expect(smoothLevelValue(0.6, 0.2, 0.05, 0.1)).toBeCloseTo(0.6 + (0.2 - 0.6) * (1 - Math.exp(-0.5)), 6);
    });
});
