import { describe, expect, test } from 'bun:test';
import { DRAG_SEEK_INTERVAL_MS, KEY_SEEK_SECONDS, MAX_WAVEFORM_SAMPLES, PAGE_SEEK_SECONDS, buildWaveformPath, fractionAtClientX, fractionAtTime, formatWaveformTime, isSeekDue, normalizeWaveformPeaks, seekTargetForKey, timeAtFraction } from './waveform.js';
describe('normalizeWaveformPeaks', () => {
    test('returns null for missing or empty peak lists', () => {
        expect(normalizeWaveformPeaks(null)).toBeNull();
        expect(normalizeWaveformPeaks(undefined)).toBeNull();
        expect(normalizeWaveformPeaks([])).toBeNull();
    });
    test('clamps amplitudes to absolute 0..1 and sanitizes non-finite values', () => {
        expect(normalizeWaveformPeaks([-0.5, 2, Number.NaN, Number.POSITIVE_INFINITY])).toEqual([
            0.5, 1, 0, 0
        ]);
    });
    test('bounds long lists and keeps the loudest value in each bucket', () => {
        const long = Array.from({ length: 4000 }, (_, index) => (index === 2100 ? 1 : 0.01));
        const sampled = normalizeWaveformPeaks(long);
        expect(sampled).toHaveLength(MAX_WAVEFORM_SAMPLES);
        expect(sampled).toContain(1);
        expect(Math.max(...(sampled ?? []))).toBe(1);
    });
});
describe('buildWaveformPath', () => {
    test('returns an empty path without samples', () => {
        expect(buildWaveformPath(null)).toBe('');
        expect(buildWaveformPath([])).toBe('');
    });
    test('builds a closed mirrored envelope around the centre line', () => {
        const path = buildWaveformPath([0, 0.5, 1]);
        expect(path.startsWith('M ')).toBe(true);
        expect(path.endsWith(' Z')).toBe(true);
        const ys = path
            .replace(/^M /, '')
            .replace(/ Z$/, '')
            .split(' L ')
            .map((point) => Number(point.split(' ')[1]));
        expect(Math.min(...ys)).toBeLessThan(50);
        expect(Math.max(...ys)).toBeGreaterThan(50);
    });
});
describe('fraction and time conversion', () => {
    test('fractionAtClientX clamps to the ends and handles zero width', () => {
        const rect = { left: 100, width: 200 };
        expect(fractionAtClientX(50, rect)).toBe(0);
        expect(fractionAtClientX(200, rect)).toBe(0.5);
        expect(fractionAtClientX(350, rect)).toBe(1);
        expect(fractionAtClientX(120, { left: 100, width: 0 })).toBe(0);
    });
    test('fractionAtTime clamps and handles missing duration', () => {
        expect(fractionAtTime(30, 120)).toBe(0.25);
        expect(fractionAtTime(-5, 120)).toBe(0);
        expect(fractionAtTime(500, 120)).toBe(1);
        expect(fractionAtTime(10, 0)).toBe(0);
        expect(fractionAtTime(10, Number.NaN)).toBe(0);
    });
    test('timeAtFraction maps fractions to seconds clamped to duration', () => {
        expect(timeAtFraction(0.5, 120)).toBe(60);
        expect(timeAtFraction(-1, 120)).toBe(0);
        expect(timeAtFraction(2, 120)).toBe(120);
        expect(timeAtFraction(0.5, 0)).toBe(0);
    });
});
describe('seekTargetForKey', () => {
    test('moves by arrow and page steps and clamps to the track', () => {
        expect(seekTargetForKey('ArrowRight', 10, 120)).toBe(10 + KEY_SEEK_SECONDS);
        expect(seekTargetForKey('ArrowDown', 10, 120)).toBe(10 - KEY_SEEK_SECONDS);
        expect(seekTargetForKey('ArrowUp', 118, 120)).toBe(120);
        expect(seekTargetForKey('ArrowLeft', 2, 120)).toBe(0);
        expect(seekTargetForKey('ArrowRight', 10, 120, true)).toBe(10 + PAGE_SEEK_SECONDS);
        expect(seekTargetForKey('PageUp', 10, 120)).toBe(10 + PAGE_SEEK_SECONDS);
        expect(seekTargetForKey('PageDown', 40, 120)).toBe(40 - PAGE_SEEK_SECONDS);
    });
    test('supports Home/End, ignores unknown keys and disabled tracks', () => {
        expect(seekTargetForKey('Home', 60, 120)).toBe(0);
        expect(seekTargetForKey('End', 60, 120)).toBe(120);
        expect(seekTargetForKey('Enter', 10, 120)).toBeNull();
        expect(seekTargetForKey('ArrowRight', 10, 0)).toBeNull();
    });
});
describe('isSeekDue', () => {
    test('throttles drag seeks to the configured interval', () => {
        expect(isSeekDue(1000, 1050)).toBe(false);
        expect(isSeekDue(1000, 1000 + DRAG_SEEK_INTERVAL_MS)).toBe(true);
        expect(isSeekDue(0, 500, 250)).toBe(true);
        expect(isSeekDue(Number.NaN, 10)).toBe(true);
    });
});
describe('formatWaveformTime', () => {
    test('formats short and long clocks and rejects invalid values', () => {
        expect(formatWaveformTime(0)).toBe('0:00');
        expect(formatWaveformTime(65)).toBe('1:05');
        expect(formatWaveformTime(3723)).toBe('1:02:03');
        expect(formatWaveformTime(4.6)).toBe('0:05');
        expect(formatWaveformTime(Number.NaN)).toBe('');
        expect(formatWaveformTime(-5)).toBe('');
    });
});
