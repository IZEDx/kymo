import { describe, expect, test } from 'bun:test';
import * as presets from './presets.js';
import { buildRampLut, color, colorCss, gradient, hexToOklch, oklchToHex, parseColorString, parseHex, rampKey, refreshResolvedColor, resolveColor, sampleColor, sampleColorHex, toHex } from './paint.js';
import { DefaultPalette, EmberGradient, EmberPalette, RainbowGradient, RainbowPalette, TransGradient, TransPalette } from './presets.js';
describe('paint color model', () => {
    test('hex and CSS rgb/rgba parsing and normalization', () => {
        expect(parseHex('#7c8cf8')).toEqual([124 / 255, 140 / 255, 248 / 255]);
        expect(toHex(parseHex('#7c8cf8'))).toBe('#7c8cf8');
        expect(parseHex('nope')).toBeNull();
        expect(parseColorString('#f80')).toEqual([1, 136 / 255, 0, 1]);
        expect(parseColorString('#ff000080')[3]).toBeCloseTo(128 / 255, 2);
        const rgb = parseColorString('rgb(255, 0, 128)');
        expect(rgb).not.toBeNull();
        expect(rgb[0]).toBe(1);
        expect(rgb[2]).toBeCloseTo(128 / 255, 4);
        const rgba = parseColorString('rgba(10, 20, 30, 0.5)');
        expect(rgba[3]).toBeCloseTo(0.5, 5);
        expect(parseColorString('rgb(50% 0% 100% / 25%)')[3]).toBeCloseTo(0.25, 5);
        expect(parseColorString('not-a-color')).toBeNull();
    });
    test('hex parsing and OKLCh conversion round trip', () => {
        const oklch = hexToOklch('#7c8cf8');
        expect(oklch.lightness).toBeGreaterThan(0);
        expect(oklch.chroma).toBeGreaterThan(0);
        expect(oklchToHex(oklch)).toBe('#7c8cf8');
    });
    test('color and gradient helpers return plain data values', () => {
        expect(color('#ff0000')).toEqual({ color: '#ff0000' });
        expect(color('#ff0000', { hue: 30, opacity: 0.5 })).toEqual({
            color: '#ff0000',
            hue: 30,
            opacity: 0.5
        });
        const g = gradient(['#ff0000', { color: '#0000ff', at: 0.75 }], { opacity: 0.8 });
        expect(g).toEqual({
            stops: [{ color: '#ff0000' }, { color: '#0000ff', at: 0.75 }],
            opacity: 0.8
        });
    });
    test('resolveColor normalizes strings, Color objects and gradients', () => {
        const raw = resolveColor('#ff0000');
        expect(raw.color).toBe('#ff0000');
        expect(raw.hue).toBe(0);
        expect(raw.opacity).toBe(1);
        expect(raw.gradient).toBe(false);
        expect(raw.stops).toHaveLength(1);
        expect(raw.lut.length).toBe(64 * 4);
        const withAlpha = resolveColor('#ff000080');
        expect(withAlpha.opacity).toBeCloseTo(128 / 255, 2);
        const tuned = resolveColor({ color: '#ff0000', hue: 45, opacity: 0.5 });
        expect(tuned.hue).toBe(45);
        expect(tuned.opacity).toBe(0.5);
        const fallback = resolveColor('rainbow', '#00ff00');
        expect(fallback.color).toBe('#00ff00');
        const accentFallback = resolveColor('accent', '#0000ff');
        expect(accentFallback.color).toBe('#0000ff');
    });
    test('fallback resolves only the fallback color as an opaque stop without inheriting alpha, hue or opacity', () => {
        const fallbackColor = { color: '#ff000080', hue: 120, opacity: 0.25 };
        const resolved = resolveColor('not-a-color', fallbackColor);
        expect(resolved.color).toBe('#ff0000');
        expect(resolved.gradient).toBe(false);
        expect(resolved.hue).toBe(0);
        expect(resolved.opacity).toBe(1);
        expect(resolved.stops).toEqual([{ color: '#ff0000', at: 0, hue: 0, opacity: 1 }]);
        const stringFallback = resolveColor({}, '#00ff0080');
        expect(stringFallback.color).toBe('#00ff00');
        expect(stringFallback.gradient).toBe(false);
        expect(stringFallback.hue).toBe(0);
        expect(stringFallback.opacity).toBe(1);
        expect(stringFallback.stops).toEqual([{ color: '#00ff00', at: 0, hue: 0, opacity: 1 }]);
    });
    test('gradient stops normalize omitted positions evenly and accept explicit positions', () => {
        const even = resolveColor(gradient(['#ff0000', '#00ff00', '#0000ff']));
        expect(even.stops.map((stop) => stop.at)).toEqual([0, 0.5, 1]);
        const explicit = resolveColor({
            stops: [
                { color: '#ff0000', at: 0.25 },
                { color: '#00ff00' },
                { color: '#0000ff', at: 0.75 }
            ]
        });
        expect(explicit.stops.map((stop) => stop.at)).toEqual([0.25, 0.5, 0.75]);
        const stopColor = resolveColor({
            stops: [{ color: { color: '#ff0000', hue: 20, opacity: 0.5 } }],
            hue: 10,
            opacity: 0.5
        });
        expect(stopColor.gradient).toBe(true);
        expect(stopColor.hue).toBe(10);
        expect(stopColor.stops[0].hue).toBe(20);
        expect(stopColor.stops[0].opacity).toBe(0.5);
    });
    test('sampling hits endpoints, interpolates in OKLCh and applies hue/opacity', () => {
        const ramp = resolveColor(gradient(['#ff0000', '#0000ff']));
        expect(sampleColorHex(ramp, 0)).toBe('#ff0000');
        expect(sampleColorHex(ramp, 1)).toBe('#0000ff');
        const mid = sampleColor(ramp, 0.5);
        expect(mid[0]).toBeGreaterThan(0);
        expect(mid[2]).toBeGreaterThan(0);
        const rotated = resolveColor({
            stops: [{ color: '#ff0000' }, { color: '#ff0000' }],
            hue: 120
        });
        expect(sampleColorHex(rotated, 0.5)).not.toBe('#ff0000');
        const translucent = resolveColor({ color: '#ffffff', opacity: 0.4 });
        expect(sampleColor(translucent, 0.5)[3]).toBeCloseTo(0.4, 5);
        expect(colorCss(translucent, 0.5, 0.5)).toContain('0.200');
    });
    test('LUTs, keys and refresh follow hue/opacity reactions', () => {
        const ramp = resolveColor(gradient(['#ff0000', '#0000ff']));
        const lut = buildRampLut(ramp);
        expect(lut.length).toBe(64 * 4);
        expect(lut[3]).toBe(255);
        const rotated = resolveColor({
            stops: [{ color: '#ff0000' }, { color: '#0000ff' }],
            hue: 90
        });
        expect(Array.from(buildRampLut(rotated)).join(',')).not.toBe(Array.from(lut).join(','));
        const key = rampKey({ stops: [{ color: '#ff0000' }, { color: '#0000ff' }], hue: 90 });
        expect(key).not.toBe(rampKey(ramp));
        const mutable = resolveColor('#ff0000');
        const before = Array.from(mutable.lut).join(',');
        mutable.hue = 120;
        refreshResolvedColor(mutable);
        expect(Array.from(mutable.lut).join(',')).not.toBe(before);
        const refreshedKey = mutable.key;
        refreshResolvedColor(mutable);
        expect(mutable.key).toBe(refreshedKey);
    });
});
describe('color presets', () => {
    test('gradients and palette bundles are importable objects', () => {
        expect(EmberGradient.stops.map((stop) => stop.color)).toEqual(['#fb923c', '#f43f5e']);
        expect(RainbowGradient.stops).toHaveLength(6);
        expect(TransGradient.stops).toHaveLength(5);
        expect(EmberPalette.foreground).toBe(EmberGradient);
        expect(RainbowPalette.foreground).toBe(RainbowGradient);
        expect(TransPalette.foreground).toBe(TransGradient);
        expect(DefaultPalette.foreground).toEqual(color('#7c8cf8'));
        expect(Object.keys(presets)).not.toContain('AccentGradient');
        const input = RainbowGradient;
        const palette = EmberPalette;
        expect(resolveColor(input).gradient).toBe(true);
        expect(resolveColor(palette.foreground).gradient).toBe(true);
    });
});
