import { describe, expect, test } from 'bun:test';
import { clampShapeCornerRadius } from './shape-helpers.js';
describe('shape helpers', () => {
    test('clamps corner radius to half the shorter side with finite fallbacks', () => {
        expect(clampShapeCornerRadius(12, 200, 100)).toBe(12);
        expect(clampShapeCornerRadius(80, 200, 100)).toBe(50);
        expect(clampShapeCornerRadius(80, 60, 200)).toBe(30);
        expect(clampShapeCornerRadius(-10, 200, 100)).toBe(0);
        expect(clampShapeCornerRadius(Number.NaN, 200, 100)).toBe(0);
        expect(clampShapeCornerRadius(20, 0, Number.NaN)).toBe(0.5);
        expect(clampShapeCornerRadius(5, -10, 0)).toBe(0.5);
    });
});
