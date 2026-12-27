import { describe, expect, test } from 'bun:test';
import * as presets from './presets.js';
import { buildRampLut, color, colorCss, gradient, hexToOklch, isColorValue, oklchToHex, parseColorString, parseHex, rampKey, refreshResolvedColor, resolveColor, sampleColor, sampleColorHex, toHex } from './paint.js';
import { AuroraGradient, AuroraNightPalette, BrewerBluesGradient, BrewerBluesPalette, BrewerDark2Palette, BrewerSet2Palette, BrewerSpectralGradient, BrewerSpectralPalette, CividisGradient, DaylightPalette, DefaultPalette, EmberGradient, EmberPalette, GRADIENT_PRESETS, InfernoGradient, MagmaGradient, MidnightPalette, NeonDuskGradient, NeonNoirPalette, PALETTE_PRESETS, PastelBloomPalette, PastelSkyGradient, PlasmaGradient, PresetRegistry, RainbowGradient, RainbowPalette, SoftRainbowGradient, SoftRainbowPalette, TransGradient, TransPalette, TurboGradient, ViridisGradient, createDefaultPresetRegistry, getGradientPreset, getPalettePreset, listGradientPresets, listPalettePresets, resolveGradientPreset, resolvePalettePreset } from './presets.js';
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
        expect(DefaultPalette).toEqual({
            background: color('#07070d'),
            foreground: color('#7c8cf8'),
            accent: color('#fbbf24')
        });
    });
    test('built-in preset registry is complete, valid and frozen', () => {
        const expectedGradientIds = [
            'trans',
            'rainbow',
            'ember',
            'viridis',
            'magma',
            'inferno',
            'plasma',
            'cividis',
            'turbo',
            'brewer-blues',
            'brewer-spectral',
            'aurora',
            'pastel-sky',
            'neon-dusk',
            'soft-rainbow'
        ];
        const expectedPaletteIds = [
            'default',
            'trans',
            'rainbow',
            'ember',
            'midnight',
            'daylight',
            'pastel-bloom',
            'neon-noir',
            'aurora-night',
            'soft-rainbow',
            'brewer-set2',
            'brewer-dark2',
            'brewer-blues',
            'brewer-spectral'
        ];
        const categories = [
            'scientific',
            'sequential',
            'diverging',
            'qualitative',
            'warm',
            'cool',
            'pastel',
            'neon',
            'pride',
            'modern',
            'neutral'
        ];
        const assertMetadata = (preset) => {
            expect(preset.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
            expect(preset.name.trim().length).toBeGreaterThan(0);
            expect(preset.description.trim().length).toBeGreaterThan(0);
            expect(categories).toContain(preset.category);
            expect(preset.tags.length).toBeGreaterThan(0);
            for (const tag of preset.tags)
                expect(tag.trim().length).toBeGreaterThan(0);
            expect(['kymo', 'third-party']).toContain(preset.provenance.origin);
            if (preset.provenance.origin === 'kymo') {
                expect(preset.provenance.license).toBe('MIT');
            }
            else {
                expect(preset.provenance.source?.trim().length).toBeGreaterThan(0);
                expect(preset.provenance.url).toMatch(/^https:\/\//);
                expect(preset.provenance.license?.trim().length).toBeGreaterThan(0);
                expect(preset.provenance.modifications?.trim().length).toBeGreaterThan(0);
            }
            expect(Object.isFrozen(preset)).toBe(true);
            expect(Object.isFrozen(preset.tags)).toBe(true);
            expect(Object.isFrozen(preset.provenance)).toBe(true);
        };
        expect(GRADIENT_PRESETS.map((preset) => preset.id)).toEqual(expectedGradientIds);
        expect(PALETTE_PRESETS.map((preset) => preset.id)).toEqual(expectedPaletteIds);
        expect(new Set(expectedGradientIds).size).toBe(GRADIENT_PRESETS.length);
        expect(new Set(expectedPaletteIds).size).toBe(PALETTE_PRESETS.length);
        expect(Object.isFrozen(GRADIENT_PRESETS)).toBe(true);
        expect(Object.isFrozen(PALETTE_PRESETS)).toBe(true);
        expect(listGradientPresets()).toBe(GRADIENT_PRESETS);
        expect(listPalettePresets()).toBe(PALETTE_PRESETS);
        const gradientNames = new Set();
        const directGradients = {
            trans: TransGradient,
            rainbow: RainbowGradient,
            ember: EmberGradient,
            viridis: ViridisGradient,
            magma: MagmaGradient,
            inferno: InfernoGradient,
            plasma: PlasmaGradient,
            cividis: CividisGradient,
            turbo: TurboGradient,
            'brewer-blues': BrewerBluesGradient,
            'brewer-spectral': BrewerSpectralGradient,
            aurora: AuroraGradient,
            'pastel-sky': PastelSkyGradient,
            'neon-dusk': NeonDuskGradient,
            'soft-rainbow': SoftRainbowGradient
        };
        for (const preset of GRADIENT_PRESETS) {
            expect(preset.kind).toBe('gradient');
            assertMetadata(preset);
            const nameKey = preset.name.trim().toLowerCase();
            expect(gradientNames.has(nameKey)).toBe(false);
            gradientNames.add(nameKey);
            expect(preset.gradient).toBe(directGradients[preset.id]);
            expect(preset.gradient.stops.length).toBeGreaterThan(0);
            expect(preset.gradient.stops.length).toBeLessThanOrEqual(64);
            let previousAt = -Infinity;
            for (const stop of preset.gradient.stops) {
                const stopColor = typeof stop.color === 'string' ? stop.color : stop.color.color;
                expect(parseColorString(stopColor)).not.toBeNull();
                if (typeof stop.color !== 'string') {
                    if (stop.color.hue !== undefined)
                        expect(Number.isFinite(stop.color.hue)).toBe(true);
                    if (stop.color.opacity !== undefined) {
                        expect(stop.color.opacity).toBeGreaterThanOrEqual(0);
                        expect(stop.color.opacity).toBeLessThanOrEqual(1);
                    }
                }
                if (stop.at !== undefined) {
                    expect(Number.isFinite(stop.at)).toBe(true);
                    expect(stop.at).toBeGreaterThanOrEqual(0);
                    expect(stop.at).toBeLessThanOrEqual(1);
                    expect(stop.at).toBeGreaterThanOrEqual(previousAt);
                    previousAt = stop.at;
                }
            }
            const resolved = resolveColor(preset.gradient);
            expect(resolved.gradient).toBe(true);
            expect(resolved.stops).toHaveLength(preset.gradient.stops.length);
            expect(resolved.lut).toHaveLength(64 * 4);
            for (let index = 0; index < resolved.stops.length; index += 1) {
                const stop = resolved.stops[index];
                expect(stop.color).toMatch(/^#[0-9a-f]{6}$/);
                expect(Number.isFinite(stop.at)).toBe(true);
                expect(stop.at).toBeGreaterThanOrEqual(0);
                expect(stop.at).toBeLessThanOrEqual(1);
                if (index > 0) {
                    expect(stop.at).toBeGreaterThanOrEqual(resolved.stops[index - 1].at);
                }
            }
        }
        const paletteNames = new Set();
        const directPalettes = {
            default: DefaultPalette,
            trans: TransPalette,
            rainbow: RainbowPalette,
            ember: EmberPalette,
            midnight: MidnightPalette,
            daylight: DaylightPalette,
            'pastel-bloom': PastelBloomPalette,
            'neon-noir': NeonNoirPalette,
            'aurora-night': AuroraNightPalette,
            'soft-rainbow': SoftRainbowPalette,
            'brewer-set2': BrewerSet2Palette,
            'brewer-dark2': BrewerDark2Palette,
            'brewer-blues': BrewerBluesPalette,
            'brewer-spectral': BrewerSpectralPalette
        };
        for (const preset of PALETTE_PRESETS) {
            expect(preset.kind).toBe('palette');
            assertMetadata(preset);
            const nameKey = preset.name.trim().toLowerCase();
            expect(paletteNames.has(nameKey)).toBe(false);
            paletteNames.add(nameKey);
            expect(preset.palette).toBe(directPalettes[preset.id]);
            expect(Object.keys(preset.palette).length).toBeGreaterThan(0);
            for (const [role, value] of Object.entries(preset.palette)) {
                expect(isColorValue(value), `${preset.id}.${role}`).toBe(true);
                const resolved = resolveColor(value);
                expect(resolved.stops.length).toBeGreaterThan(0);
                expect(resolved.lut).toHaveLength(64 * 4);
                for (const stop of resolved.stops) {
                    expect(stop.at).toBeGreaterThanOrEqual(0);
                    expect(stop.at).toBeLessThanOrEqual(1);
                    expect(Number.isFinite(stop.at)).toBe(true);
                }
            }
        }
        expect(Object.isFrozen(TransGradient)).toBe(true);
        expect(Object.isFrozen(TransGradient.stops)).toBe(true);
        expect(Object.isFrozen(TransPalette)).toBe(true);
        expect(Object.isFrozen(EmberGradient.stops[0])).toBe(true);
    });
    test('built-in presets resolve by id or display name', () => {
        expect(getGradientPreset('viridis')?.gradient).toBe(ViridisGradient);
        expect(getGradientPreset('VIRIDIS')?.id).toBe('viridis');
        expect(getGradientPreset('Pastel Sky')?.id).toBe('pastel-sky');
        expect(getGradientPreset('  pastel sky  ')?.id).toBe('pastel-sky');
        expect(getGradientPreset('')).toBeUndefined();
        expect(getGradientPreset('missing')).toBeUndefined();
        expect(getGradientPreset('Default')).toBeUndefined();
        expect(getPalettePreset('default')?.palette).toBe(DefaultPalette);
        expect(getPalettePreset('Brewer Set 2')?.id).toBe('brewer-set2');
        expect(getPalettePreset('brewer set 2')?.id).toBe('brewer-set2');
        expect(getPalettePreset('missing')).toBeUndefined();
        expect(resolveGradientPreset('turbo')).toBe(TurboGradient);
        expect(resolveGradientPreset('not-a-preset')).toBeUndefined();
        expect(resolvePalettePreset('Daylight')).toBe(DaylightPalette);
        expect(resolvePalettePreset('not-a-preset')).toBeUndefined();
        // Preset ids are not color strings: resolveColor keeps its fallback behavior.
        expect(resolveColor('viridis', '#00ff00').color).toBe('#00ff00');
        const registry = createDefaultPresetRegistry();
        expect(registry.listGradients()).toEqual(GRADIENT_PRESETS);
        expect(registry.listPalettes()).toEqual(PALETTE_PRESETS);
        expect(registry.hasGradient('Viridis')).toBe(true);
        expect(registry.hasGradient('missing')).toBe(false);
        expect(registry.hasPalette('brewer-set2')).toBe(true);
        expect(registry.hasPalette('missing')).toBe(false);
        expect(registry.getGradient('cividis')?.gradient).toBe(CividisGradient);
        expect(registry.getPalette('Brewer Dark 2')?.palette).toBe(BrewerDark2Palette);
        expect(registry.resolveGradient('aurora')).toBe(AuroraGradient);
        expect(registry.resolvePalette('neon-noir')).toBe(NeonNoirPalette);
    });
    test('gradient presets sample endpoints, stops, midpoints and clamp positions', () => {
        const viridis = resolveColor(ViridisGradient);
        expect(viridis.stops.map((stop) => stop.at)).toEqual(Array.from({ length: 17 }, (_, index) => index / 16));
        expect(sampleColorHex(ViridisGradient, 0)).toBe('#440154');
        expect(sampleColorHex(ViridisGradient, 0.5)).toBe('#21918c');
        expect(sampleColorHex(ViridisGradient, 1)).toBe('#fde725');
        expect(sampleColorHex(ViridisGradient, -1)).toBe('#440154');
        expect(sampleColorHex(ViridisGradient, 2)).toBe('#fde725');
        expect(sampleColorHex(ViridisGradient, Number.NaN)).toBe('#440154');
        expect(turboFirstLast()).toEqual(['#30123b', '#7a0403']);
        expect(sampleColorHex(BrewerBluesGradient, 0)).toBe('#f7fbff');
        expect(sampleColorHex(BrewerBluesGradient, 1)).toBe('#08306b');
        expect(sampleColorHex(BrewerSpectralGradient, 0.5)).toBe('#ffffbf');
        expect(sampleColorHex(AuroraGradient, 0)).toBe('#00c9a7');
        expect(sampleColorHex(PastelSkyGradient, 1)).toBe('#ffd6e8');
        expect(sampleColorHex(NeonDuskGradient, 0)).toBe('#00f5d4');
        expect(sampleColorHex(SoftRainbowGradient, 1)).toBe('#c7b8ea');
        const emberMid = sampleColor(EmberGradient, 0.5);
        expect(emberMid).not.toEqual(sampleColor(EmberGradient, 0));
        expect(emberMid).not.toEqual(sampleColor(EmberGradient, 1));
        expect(emberMid[0]).toBeGreaterThan(0);
        expect(emberMid[1]).toBeGreaterThan(0);
        expect(emberMid[2]).toBeGreaterThan(0);
        expect(sampleColorHex(EmberGradient, Number.NaN)).toBe('#fb923c');
        for (const preset of GRADIENT_PRESETS) {
            const ramp = resolveColor(preset.gradient);
            for (const stop of ramp.stops) {
                expect(sampleColorHex(ramp, stop.at)).toBe(stop.color);
            }
        }
    });
    test('preset registry validates custom entries, duplicates and overrides', () => {
        const metadata = {
            description: 'Custom test preset.',
            category: 'modern',
            tags: ['custom', 'test'],
            provenance: { origin: 'kymo', license: 'MIT' }
        };
        const registry = new PresetRegistry();
        const gradientA = {
            id: 'custom-glow',
            kind: 'gradient',
            name: 'Custom Glow',
            ...metadata,
            gradient: gradient(['#000000', '#ffffff'])
        };
        const paletteA = {
            id: 'custom-ui',
            kind: 'palette',
            name: 'Custom UI',
            ...metadata,
            palette: { background: '#000000', foreground: '#ffffff', accent: '#ff00ff' }
        };
        expect(registry.registerGradient(gradientA)).toBe(registry);
        expect(registry.registerPalette(paletteA)).toBe(registry);
        expect(registry.getGradient('Custom Glow')).toBe(gradientA);
        expect(registry.resolveGradient('custom-glow')).toBe(gradientA.gradient);
        expect(registry.getPalette('custom-ui')).toBe(paletteA);
        expect(registry.resolvePalette('Custom UI')).toBe(paletteA.palette);
        expect(registry.listGradients()).toEqual([gradientA]);
        expect(registry.listPalettes()).toEqual([paletteA]);
        expect(() => registry.registerGradient(gradientA)).toThrow(/already registered/);
        expect(() => registry.registerGradient({
            ...gradientA,
            id: 'other-glow',
            name: 'CUSTOM GLOW'
        })).toThrow(/already used/);
        expect(() => registry.registerPalette(paletteA)).toThrow(/already registered/);
        expect(() => registry.registerPalette({
            ...paletteA,
            id: 'other-ui',
            name: 'custom ui'
        })).toThrow(/already used/);
        const replacement = {
            ...gradientA,
            gradient: gradient(['#ffffff', '#000000'])
        };
        expect(registry.registerGradient(replacement, { override: true })).toBe(registry);
        expect(registry.getGradient('custom-glow')).toBe(replacement);
        expect(registry.resolveGradient('custom-glow')).toBe(replacement.gradient);
        expect(registry.listGradients()).toEqual([replacement]);
        expect(() => registry.registerGradient({ ...replacement, name: 'Another Name' }, { override: false })).toThrow(/already registered/);
        expect(() => registry.registerPalette({ ...paletteA, id: 'other-ui', name: 'custom ui' }, { override: true })).toThrow(/already used/);
        expect(() => registry.registerGradient({ ...gradientA, id: 'Bad Id', name: 'Bad Id' })).toThrow(/kebab-case/);
        expect(() => registry.registerGradient({
            ...gradientA,
            id: 'empty-gradient',
            gradient: gradient([])
        })).toThrow(/at least one stop/);
        expect(() => registry.registerPalette({ ...paletteA, id: 'empty-palette', palette: {} })).toThrow(/at least one role/);
        expect(() => registry.registerPalette({
            ...paletteA,
            id: 'missing-provenance',
            provenance: { origin: 'unknown' }
        })).toThrow(/provenance/);
        expect(Object.fromEntries(Object.entries(BrewerSet2Palette).map(([role, value]) => [
            role,
            resolveColor(value).color
        ]))).toMatchObject({
            foreground: '#66c2a5',
            accent: '#fc8d62',
            series1: '#66c2a5',
            series8: '#b3b3b3'
        });
    });
});
function turboFirstLast() {
    return [sampleColorHex(TurboGradient, 0), sampleColorHex(TurboGradient, 1)];
}
