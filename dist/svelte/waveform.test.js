import { describe, expect, test } from 'bun:test';
import { color, gradient, resolveColor, sampleColor, toHex } from '../core/paint.js';
import { DRAG_SEEK_INTERVAL_MS, KEY_SEEK_SECONDS, MAX_WAVEFORM_SAMPLES, PAGE_SEEK_SECONDS, WAVEFORM_GRADIENT_STEPS, buildWaveformPath, fractionAtClientX, fractionAtTime, formatWaveformTime, isSeekDue, normalizeWaveformPeaks, resolveWaveformPaint, resolveWaveformPaintInput, seekTargetForKey, timeAtFraction } from './waveform.js';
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
describe('resolveWaveformPaintInput', () => {
    const paletteGradient = gradient(['#22d3ee', '#a78bfa']);
    test('returns undefined when paint or matching roles are absent', () => {
        expect(resolveWaveformPaintInput(undefined, 'played')).toBeUndefined();
        expect(resolveWaveformPaintInput(null, 'played')).toBeUndefined();
        expect(resolveWaveformPaintInput({}, 'wave')).toBeUndefined();
        expect(resolveWaveformPaintInput({ palette: {} }, 'played')).toBeUndefined();
    });
    test('explicit paint fields win over palette roles and accept gradients', () => {
        const explicit = gradient(['#fb923c', '#f43f5e']);
        const paint = {
            played: explicit,
            palette: { played: '#00ff00', foreground: '#0000ff' }
        };
        expect(resolveWaveformPaintInput(paint, 'played')).toBe(explicit);
        expect(resolveWaveformPaintInput({ played: '#ff0000' }, 'played')).toBe('#ff0000');
        expect(resolveWaveformPaintInput({ played: color('#ff0000') }, 'played')).toEqual(color('#ff0000'));
    });
    test('uses palette fallback chains per region', () => {
        expect(resolveWaveformPaintInput({ palette: { foreground: paletteGradient } }, 'played')).toBe(paletteGradient);
        expect(resolveWaveformPaintInput({ palette: { played: '#111111', foreground: paletteGradient } }, 'played')).toBe('#111111');
        expect(resolveWaveformPaintInput({ palette: { accent: '#fbbf24' } }, 'played')).toBe('#fbbf24');
        expect(resolveWaveformPaintInput({ palette: { background: '#07070d' } }, 'track')).toBe('#07070d');
        expect(resolveWaveformPaintInput({ palette: { track: '#123456', background: '#07070d' } }, 'track')).toBe('#123456');
        // Only dedicated roles map to wave/buffered so the muted defaults stay intact for generic palettes.
        expect(resolveWaveformPaintInput({ palette: { foreground: paletteGradient, accent: '#fbbf24' } }, 'wave')).toBeUndefined();
        expect(resolveWaveformPaintInput({ palette: { foreground: paletteGradient, accent: '#fbbf24' } }, 'buffered')).toBeUndefined();
        expect(resolveWaveformPaintInput({ palette: { wave: '#888888', buffered: '#444444' } }, 'wave')).toBe('#888888');
        expect(resolveWaveformPaintInput({ palette: { wave: '#888888', buffered: '#444444' } }, 'buffered')).toBe('#444444');
    });
    test('top-level explicit playedGradient override takes precedence over paint and palette', () => {
        const override = gradient(['#fb923c', '#f43f5e']);
        const paint = {
            played: '#00ff00',
            palette: { played: '#0000ff', foreground: '#ffffff' }
        };
        expect(resolveWaveformPaintInput(paint, 'played', override)).toBe(override);
        expect(resolveWaveformPaintInput(undefined, 'played', '#112233')).toBe('#112233');
        // An invalid override is ignored and the paint/palette chain still resolves.
        expect(resolveWaveformPaintInput(paint, 'played', 'not-a-color')).toBe('#00ff00');
        expect(resolveWaveformPaintInput({ palette: { foreground: gradient(['#22d3ee', '#a78bfa']) } }, 'played', 'not-a-color')).toEqual(gradient(['#22d3ee', '#a78bfa']));
    });
    test('ignores invalid explicit and palette values', () => {
        expect(resolveWaveformPaintInput({ played: 'not-a-color', palette: { foreground: paletteGradient } }, 'played')).toBe(paletteGradient);
        expect(resolveWaveformPaintInput({ palette: { wave: 42, buffered: null } }, 'wave')).toBeUndefined();
        expect(resolveWaveformPaintInput({ palette: { buffered: null } }, 'buffered')).toBeUndefined();
    });
});
describe('resolveWaveformPaint', () => {
    test('resolves solid color strings and Color objects to one flat stop', () => {
        const solid = resolveWaveformPaint('#ff0000');
        expect(solid.gradient).toBe(false);
        expect(solid.stops).toEqual([{ offset: 0, color: '#ff0000', opacity: 1 }]);
        expect(solid.css).toBe('rgba(255, 0, 0, 1.000)');
        expect(solid.background).toBe(solid.css);
        const translucent = resolveWaveformPaint(color('#ff0000', { opacity: 0.5 }));
        expect(translucent.gradient).toBe(false);
        expect(translucent.stops).toEqual([{ offset: 0, color: '#ff0000', opacity: 0.5 }]);
        expect(translucent.css).toBe('rgba(255, 0, 0, 0.500)');
        const rotated = resolveWaveformPaint(color('#ff0000', { hue: 120 }));
        expect(rotated.gradient).toBe(false);
        expect(rotated.stops[0]?.color).not.toBe('#ff0000');
        expect(rotated.stops[0]?.opacity).toBe(1);
    });
    test('samples gradients through the core OKLCh ramp and emits SVG/CSS stops', () => {
        const input = gradient([
            { color: '#ff0000', at: 0 },
            { color: '#00ff00', at: 0.5 },
            { color: '#0000ff', at: 1 }
        ], { opacity: 0.8 });
        const resolved = resolveWaveformPaint(input);
        expect(resolved.gradient).toBe(true);
        expect(resolved.stops).toHaveLength(WAVEFORM_GRADIENT_STEPS);
        expect(resolved.stops[0]).toEqual({ offset: 0, color: '#ff0000', opacity: 0.8 });
        expect(resolved.stops.at(-1)).toEqual({ offset: 1, color: '#0000ff', opacity: 0.8 });
        expect(resolved.stops.map((stop) => stop.offset)).toEqual(Array.from({ length: WAVEFORM_GRADIENT_STEPS }, (_, index) => index / (WAVEFORM_GRADIENT_STEPS - 1)));
        const sample = resolved.stops[Math.floor((WAVEFORM_GRADIENT_STEPS - 1) / 2)];
        expect(sample).toBeDefined();
        const expected = sampleColor(resolveColor(input), sample?.offset ?? 0);
        const rgb = [expected[0], expected[1], expected[2]];
        expect(sample?.color).toBe(toHex(rgb));
        expect(sample?.opacity).toBeCloseTo(expected[3], 3);
        expect(resolved.background.startsWith('linear-gradient(90deg, ')).toBe(true);
        expect(resolved.background).toContain('%');
        expect(resolved.background).toContain('rgba(');
        expect(resolved.css).toBe('rgba(255, 0, 0, 0.800)');
    });
    test('honours gradient stop positions, hue rotations and stop/ramp opacity', () => {
        const input = gradient([
            { color: color('#ff0000', { hue: 35, opacity: 0.5 }), at: 0.2 },
            { color: '#0000ff', at: 0.7 }
        ], { hue: -20, opacity: 0.8 });
        const ramp = resolveColor(input);
        const resolved = resolveWaveformPaint(input, 8);
        expect(resolved.stops).toHaveLength(8);
        expect(resolved.stops[0]?.opacity).toBeCloseTo(0.4, 3);
        expect(resolved.stops.at(-1)?.opacity).toBeCloseTo(0.8, 3);
        for (const stop of resolved.stops) {
            const expected = sampleColor(ramp, stop.offset);
            const rgb = [expected[0], expected[1], expected[2]];
            expect(stop.color).toBe(toHex(rgb));
            expect(stop.opacity).toBeCloseTo(expected[3], 3);
        }
        const shifted = resolveWaveformPaint(gradient([
            { color: '#ff0000', at: 0 },
            { color: '#0000ff', at: 0.2 }
        ]), 8);
        const unshifted = resolveWaveformPaint(gradient([
            { color: '#ff0000', at: 0 },
            { color: '#0000ff', at: 0.8 }
        ]), 8);
        expect(shifted.stops[2]?.color).not.toBe(unshifted.stops[2]?.color);
    });
    test('honors custom steps and clamps them to 2..64', () => {
        const rainbow = gradient([
            '#e40303',
            '#ff8c00',
            '#ffed00',
            '#008026',
            '#004dff',
            '#750787'
        ]);
        expect(resolveWaveformPaint(rainbow, 4).stops).toHaveLength(4);
        expect(resolveWaveformPaint(rainbow, 1).stops).toHaveLength(2);
        expect(resolveWaveformPaint(rainbow, 999).stops).toHaveLength(64);
        expect(resolveWaveformPaint(rainbow, Number.NaN).stops).toHaveLength(WAVEFORM_GRADIENT_STEPS);
        expect(resolveWaveformPaint(rainbow, 4).stops.map((stop) => stop.offset)).toEqual([
            0,
            1 / 3,
            2 / 3,
            1
        ]);
    });
    test('treats single-stop gradients as solid and falls back for invalid input', () => {
        const single = resolveWaveformPaint(gradient(['#00ff00']));
        expect(single.gradient).toBe(false);
        expect(single.stops).toEqual([{ offset: 0, color: '#00ff00', opacity: 1 }]);
        expect(single.background).toBe('rgba(0, 255, 0, 1.000)');
        const invalid = resolveWaveformPaint('not-a-color');
        expect(invalid.gradient).toBe(false);
        expect(invalid.stops[0]?.color).toBe('#7c8cf8');
        expect(invalid.stops[0]?.opacity).toBe(1);
    });
});
