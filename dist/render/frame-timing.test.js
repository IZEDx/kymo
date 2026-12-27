import { describe, expect, test } from 'bun:test';
import { smoothDrawMs, startFrameTimer } from './frame-timing.js';
describe('scene frame timing helpers', () => {
    test('measures wall-clock draw duration from its own clock', () => {
        let wall = 10;
        const stop = startFrameTimer(() => wall);
        wall = 10.0025;
        expect(stop()).toBeCloseTo(2.5, 6);
        // Backwards wall-clock jumps clamp to zero instead of producing negative durations.
        let backwards = 5;
        const stopBackwards = startFrameTimer(() => backwards);
        backwards = 4.999;
        expect(stopBackwards()).toBe(0);
    });
    test('smooths draw durations with 80/20 weighting and seeds from zero', () => {
        expect(smoothDrawMs(0, 12)).toBe(12);
        expect(smoothDrawMs(10, 20)).toBeCloseTo(12, 6);
        expect(smoothDrawMs(12, 2)).toBeCloseTo(10, 6);
    });
});
