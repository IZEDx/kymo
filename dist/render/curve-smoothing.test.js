import { describe, expect, test } from 'bun:test';
import { CURVE_GLSL, monotoneCubic, monotoneTangent, sampleMonotoneCubic, sampleMonotoneCubicPair } from './layers/curve-smoothing.js';
function near(a, b, tolerance = 1e-9) {
    return Math.abs(a - b) <= tolerance;
}
describe('monotone cubic curve smoothing math', () => {
    test('tangents are harmonic means on same-sign secants and zero at extrema or flats', () => {
        expect(monotoneTangent(1, 2)).toBeCloseTo(4 / 3, 12);
        expect(monotoneTangent(-1, -2)).toBeCloseTo(-4 / 3, 12);
        expect(monotoneTangent(2, 0)).toBe(0);
        expect(monotoneTangent(0, 0)).toBe(0);
        expect(monotoneTangent(2, -1)).toBe(0);
        expect(monotoneTangent(Number.NaN, 1)).toBe(0);
        expect(monotoneTangent(1, Number.POSITIVE_INFINITY)).toBe(0);
    });
    test('interpolates knots and extrema exactly without overshoot', () => {
        const values = [0, 0, 0.25, 1, 0.25, 0, 0, -0.6, -0.2, -0.2, 0.4, 0, 0.1];
        const last = values.length - 1;
        expect(sampleMonotoneCubic(values, 0)).toBe(values[0]);
        expect(sampleMonotoneCubic(values, 1)).toBe(values[last]);
        for (let i = 0; i <= last; i += 1) {
            expect(sampleMonotoneCubic(values, i / last)).toBeCloseTo(values[i] ?? 0, 10);
        }
        // Dense sampling stays inside each interval's endpoint range and never overshoots global data bounds.
        for (let sample = 0; sample <= 4000; sample += 1) {
            const x = sample / 4000;
            const value = sampleMonotoneCubic(values, x);
            expect(value).toBeGreaterThanOrEqual(-0.6 - 1e-9);
            expect(value).toBeLessThanOrEqual(1 + 1e-9);
            const pos = x * last;
            const i0 = Math.min(last - 1, Math.floor(pos));
            const y0 = values[i0] ?? 0;
            const y1 = values[i0 + 1] ?? 0;
            expect(value).toBeGreaterThanOrEqual(Math.min(y0, y1) - 1e-9);
            expect(value).toBeLessThanOrEqual(Math.max(y0, y1) + 1e-9);
        }
    });
    test('preserves peaks and valleys at their true values and rounds corners', () => {
        const values = [0, 0, 0, 1, 0, 0, -1, 0];
        const last = values.length - 1;
        // Peak and valley knots stay at their true heights.
        expect(sampleMonotoneCubic(values, 3 / last)).toBe(1);
        expect(sampleMonotoneCubic(values, 6 / last)).toBe(-1);
        // Adjacent values approach the peak without overshooting and differ from the sharp linear polyline
        // away from the interval midpoint (a symmetric Hermite midpoint always equals the endpoint average).
        const quarter = sampleMonotoneCubic(values, 2.25 / last);
        expect(quarter).toBeGreaterThan(0);
        expect(quarter).toBeLessThan(1);
        expect(quarter).not.toBeCloseTo(0.25, 2);
        // A local peak has a horizontal tangent: symmetric samples just left/right of the knot match.
        const eps = 1e-4 / last;
        const left = sampleMonotoneCubic(values, 3 / last - eps);
        const right = sampleMonotoneCubic(values, 3 / last + eps);
        expect(left).toBeCloseTo(right, 8);
        expect(left).toBeLessThan(1);
    });
    test('reproduces linear interior intervals exactly and keeps monotone runs monotone', () => {
        const linear = [2, 2.5, 3, 3.5, 4];
        // Endpoints ease out (zero end tangent), while interior intervals with equal secants stay exactly linear.
        for (let i = 25; i <= 75; i += 1) {
            const x = i / 100;
            expect(sampleMonotoneCubic(linear, x)).toBeCloseTo(2 + 2 * x, 10);
        }
        const monotone = [0, 0.05, 0.1, 0.3, 0.9, 1];
        let previous = -Infinity;
        for (let i = 0; i <= 1000; i += 1) {
            const value = sampleMonotoneCubic(monotone, i / 1000);
            expect(value).toBeGreaterThanOrEqual(previous - 1e-12);
            previous = value;
        }
    });
    test('shares C1 tangents across knots', () => {
        const values = [0, 0.2, 0.1, 0.7, 0.9, 0.3];
        const last = values.length - 1;
        const eps = 1e-5 / last;
        const knot = 2 / last;
        const leftSlope = (sampleMonotoneCubic(values, knot) - sampleMonotoneCubic(values, knot - eps)) / eps;
        const rightSlope = (sampleMonotoneCubic(values, knot + eps) - sampleMonotoneCubic(values, knot)) / eps;
        expect(leftSlope).toBeCloseTo(rightSlope, 3);
    });
    test('handles edge cases deterministically', () => {
        expect(sampleMonotoneCubic([], 0.5)).toBe(0);
        expect(sampleMonotoneCubic([0.7], 0)).toBe(0.7);
        expect(sampleMonotoneCubic([0.7], 0.5)).toBe(0.7);
        expect(sampleMonotoneCubic([0.7], 1)).toBe(0.7);
        expect(sampleMonotoneCubic([0.2, 0.8], 0)).toBe(0.2);
        expect(sampleMonotoneCubic([0.2, 0.8], 0.5)).toBeCloseTo(0.5, 10);
        expect(sampleMonotoneCubic([0.2, 0.8], 1)).toBe(0.8);
        expect(sampleMonotoneCubic([0.5, 0.5, 0.5], 0.4)).toBe(0.5);
        expect(sampleMonotoneCubic([Number.NaN, 1, 0], 0.5)).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(sampleMonotoneCubic([1, Number.POSITIVE_INFINITY, 0], 0.2))).toBe(true);
        // Out-of-range x clamps to endpoints; alternating high-frequency data stays bounded.
        const alternating = Array.from({ length: 32 }, (_, index) => index % 2 === 0 ? -0.9 : 0.8);
        expect(sampleMonotoneCubic(alternating, -3)).toBe(-0.9);
        expect(sampleMonotoneCubic(alternating, 4)).toBe(0.8);
        for (let i = 0; i <= 500; i += 1) {
            const value = sampleMonotoneCubic(alternating, i / 500);
            expect(value).toBeGreaterThanOrEqual(-0.9 - 1e-9);
            expect(value).toBeLessThanOrEqual(0.8 + 1e-9);
        }
    });
    test('stereo pairs smooth each channel then blend with sideMix', () => {
        const left = [0.1, 0.1, 0.1, 0.1];
        const right = [0.9, 0.9, 0.9, 0.9];
        expect(sampleMonotoneCubicPair(left, right, 0.3, 0)).toBeCloseTo(0.1, 12);
        expect(sampleMonotoneCubicPair(left, right, 0.3, 1)).toBeCloseTo(0.9, 12);
        expect(sampleMonotoneCubicPair(left, right, 0.3, 0.5)).toBeCloseTo(0.5, 12);
        expect(sampleMonotoneCubicPair(left, right, 0.3, Number.NaN)).toBeCloseTo(0.5, 12);
        const leftCurve = [0, 1, 0, 0.2];
        const rightCurve = [1, 0, 1, 0.8];
        expect(sampleMonotoneCubicPair(leftCurve, rightCurve, 0.5, 0.5)).toBeCloseTo((sampleMonotoneCubic(leftCurve, 0.5) + sampleMonotoneCubic(rightCurve, 0.5)) / 2, 12);
    });
    test('shared GLSL snippet mirrors the TypeScript formulas', () => {
        expect(CURVE_GLSL).toContain('float monotoneTangent(');
        expect(CURVE_GLSL).toContain('float monotoneCubic(');
        expect(CURVE_GLSL).toContain('dPrev * dNext <= 0.0');
        expect(CURVE_GLSL).toContain('2.0 * dPrev * dNext / (dPrev + dNext)');
        expect(CURVE_GLSL).toContain('norm > 9.0');
        expect(near(monotoneCubic(0, 0, 1, 1, 0.5), 0.5)).toBe(true);
    });
});
