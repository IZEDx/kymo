import { describe, expect, test } from 'bun:test';
import { formatMeterValue, meterFillRange, meterTickValues, normalizeMeterValue, stereoGoniometerPoint } from './spatial-helpers.js';
describe('stereoGoniometerPoint', () => {
    test('maps stereo pairs to side/mid axes preserving goniometer orientation', () => {
        const center = stereoGoniometerPoint(0.5, 0.5);
        expect(center.x).toBeCloseTo(0);
        expect(center.y).toBeCloseTo(0.5);
        expect(center.level).toBeCloseTo(0.5);
        const rightHeavy = stereoGoniometerPoint(0, 1);
        expect(rightHeavy.x).toBeCloseTo(0.5);
        expect(rightHeavy.y).toBeCloseTo(0.5);
        const leftHeavy = stereoGoniometerPoint(1, 0);
        expect(leftHeavy.x).toBeCloseTo(-0.5);
        expect(leftHeavy.y).toBeCloseTo(0.5);
        const wide = stereoGoniometerPoint(1, -1);
        expect(wide.x).toBeCloseTo(-1);
        expect(wide.y).toBeCloseTo(0);
        expect(wide.level).toBe(1);
        const boosted = stereoGoniometerPoint(0.2, 0.4, 2);
        expect(boosted.x).toBeCloseTo(0.2);
        expect(boosted.y).toBeCloseTo(0.6);
        expect(boosted.level).toBeCloseTo(Math.hypot(0.2, 0.6));
        expect(stereoGoniometerPoint(Number.NaN, 0.5).x).toBeCloseTo(0.25);
        expect(stereoGoniometerPoint(0.5, 0.5, -2).x).toBeCloseTo(0);
    });
});
describe('spatial meter helpers', () => {
    test('normalizes meter values into their documented ranges', () => {
        expect(normalizeMeterValue('correlation', 3)).toBe(1);
        expect(normalizeMeterValue('correlation', -3)).toBe(-1);
        expect(normalizeMeterValue('balance', 0.25)).toBe(0.25);
        expect(normalizeMeterValue('width', 2)).toBe(1);
        expect(normalizeMeterValue('width', -1)).toBe(0);
        expect(normalizeMeterValue('width', Number.NaN)).toBe(0);
    });
    test('computes fill ranges along the track', () => {
        expect(meterFillRange('width', 0.25)).toEqual({ start: 0, end: 0.25 });
        expect(meterFillRange('width', 2)).toEqual({ start: 0, end: 1 });
        expect(meterFillRange('correlation', 0.5)).toEqual({ start: 0.5, end: 0.75 });
        expect(meterFillRange('balance', -0.4)).toEqual({ start: 0.3, end: 0.5 });
        expect(meterFillRange('balance', 0)).toEqual({ start: 0.5, end: 0.5 });
    });
    test('provides scale ticks and formats values for labels', () => {
        expect(meterTickValues('width')).toEqual([0, 0.5, 1]);
        expect(meterTickValues('correlation')).toEqual([-1, 0, 1]);
        expect(meterTickValues('balance')).toEqual([-1, 0, 1]);
        expect(formatMeterValue('correlation', 0.426, 'decimal')).toBe('+0.43');
        expect(formatMeterValue('balance', -0.5, 'decimal')).toBe('-0.50');
        expect(formatMeterValue('correlation', 0, 'decimal')).toBe('0.00');
        expect(formatMeterValue('width', 0.5, 'decimal')).toBe('0.50');
        expect(formatMeterValue('width', 0.426, 'percent')).toBe('43%');
        expect(formatMeterValue('correlation', 0.4, 'percent')).toBe('+40%');
        expect(formatMeterValue('balance', -0.4, 'percent')).toBe('-40%');
        expect(formatMeterValue('width', 2, 'percent')).toBe('100%');
    });
});
