import { describe, expect, test } from 'bun:test';
import { spectralViewData, spectralViewSchema } from './bands.js';
import { cloneLayerConfig, createSpectrumViewBinding, defineLayer, resolveLayerPaint, resolveLayerParams, resolveLayerView, resolveSpectrumSpec, syncSpectrumView } from './layer.js';
import { resolveColor, refreshResolvedColors } from './paint.js';
import { EmberGradient } from './presets.js';
import { readNumericPath, writeNumericPath } from './reactions.js';
function customLayer() {
    return defineLayer({
        type: 'custom',
        name: 'Custom',
        defaults: { gain: 1 },
        validate(input) {
            const raw = (typeof input === 'object' && input !== null ? input : {});
            const gain = typeof raw.gain === 'number' && Number.isFinite(raw.gain) ? raw.gain : 1;
            return { gain: Math.min(3, Math.max(0, gain)) };
        },
        paint: {
            defaults: { foreground: '#7c8cf8', thickness: 2, grid: { opacity: 0.5 } },
            validate(input) {
                const raw = (typeof input === 'object' && input !== null ? input : {});
                const rawGrid = typeof raw.grid === 'object' && raw.grid !== null
                    ? raw.grid
                    : {};
                return {
                    foreground: (raw.foreground ?? '#7c8cf8'),
                    thickness: typeof raw.thickness === 'number' && Number.isFinite(raw.thickness)
                        ? raw.thickness
                        : 2,
                    grid: {
                        opacity: typeof rawGrid.opacity === 'number' && Number.isFinite(rawGrid.opacity)
                            ? rawGrid.opacity
                            : 0.5
                    }
                };
            },
            resolve(paint) {
                return {
                    foreground: resolveColor(paint.foreground),
                    thickness: paint.thickness,
                    grid: paint.grid
                };
            }
        },
        view: {
            defaults: { window: 1 },
            validate(input) {
                const raw = (typeof input === 'object' && input !== null ? input : {});
                return {
                    window: typeof raw.window === 'number' && Number.isFinite(raw.window)
                        ? raw.window
                        : 1
                };
            }
        },
        create() {
            return { object: {}, update() { }, dispose() { } };
        }
    });
}
describe('layer-owned schemas', () => {
    test('params, paint and view resolve defaults with validation and nested merge', () => {
        const definition = customLayer();
        expect(resolveLayerParams(definition, undefined)).toEqual({ gain: 1 });
        expect(resolveLayerParams(definition, { gain: 9 })).toEqual({ gain: 3 });
        expect(resolveLayerParams(definition, { gain: Number.NaN })).toEqual({ gain: 1 });
        const paint = resolveLayerPaint(definition.paint, { grid: { opacity: 0.25 } });
        expect(paint.thickness).toBe(2);
        expect(paint.grid.opacity).toBe(0.25);
        expect(paint.foreground.color).toBe('#7c8cf8');
        expect(paint.foreground.hue).toBe(0);
        const view = resolveLayerView(definition.view, { window: 0.5 });
        expect(view).toEqual({ window: 0.5 });
        expect(resolveLayerView(definition.view, undefined)).toEqual({ window: 1 });
        expect(resolveLayerView(undefined, { window: 5 })).toEqual({});
    });
    test('unknown raw keys survive validated params, paint and view merges', () => {
        const definition = defineLayer({
            type: 'unknown-keys',
            name: 'Unknown keys',
            defaults: { gain: 1 },
            validate: () => ({ gain: 2 }),
            paint: {
                defaults: { thickness: 2 },
                validate: () => ({ thickness: 4 })
            },
            view: {
                defaults: { window: 1 },
                validate: () => ({ window: 2 })
            },
            create() {
                return { object: {}, update() { }, dispose() { } };
            }
        });
        expect(resolveLayerParams(definition, { gain: 9, extra: { keep: true } })).toEqual({
            gain: 2,
            extra: { keep: true }
        });
        expect(resolveLayerPaint(definition.paint, { thickness: 9, extra: 'paint' })).toEqual({
            thickness: 4,
            extra: 'paint'
        });
        expect(resolveLayerView(definition.view, { window: 9, extra: 'view' })).toEqual({
            window: 2,
            extra: 'view'
        });
    });
    test('throwing validators fall back to merging raw input over defaults', () => {
        const throwing = () => {
            throw new Error('validator failed');
        };
        const definition = defineLayer({
            type: 'throwing',
            name: 'Throwing',
            defaults: { gain: 1, nested: { keep: true } },
            validate: throwing,
            paint: { defaults: { thickness: 2 }, validate: throwing },
            view: { defaults: { window: 1 }, validate: throwing },
            create() {
                return { object: {}, update() { }, dispose() { } };
            }
        });
        expect(resolveLayerParams(definition, { gain: 7, extra: 'raw' })).toEqual({
            gain: 7,
            nested: { keep: true },
            extra: 'raw'
        });
        expect(resolveLayerParams(definition, undefined)).toEqual({
            gain: 1,
            nested: { keep: true }
        });
        expect(resolveLayerPaint(definition.paint, { thickness: 5, extra: 'raw' })).toEqual({
            thickness: 5,
            extra: 'raw'
        });
        expect(resolveLayerView(definition.view, { window: 3, extra: 'raw' })).toEqual({
            window: 3,
            extra: 'raw'
        });
    });
    test('nested numeric paths react on resolved paint and refresh color ramps', () => {
        const definition = customLayer();
        const base = resolveLayerPaint(definition.paint, { foreground: EmberGradient });
        expect(base.foreground.gradient).toBe(true);
        const paint = cloneLayerConfig(base);
        expect(readNumericPath(paint, 'foreground.hue')).toBe(0);
        const before = Array.from(paint.foreground.lut).join(',');
        expect(writeNumericPath(paint, 'foreground.hue', 45)).toBe(true);
        expect(readNumericPath(paint, 'foreground.hue')).toBe(45);
        refreshResolvedColors(paint);
        expect(Array.from(paint.foreground.lut).join(',')).not.toBe(before);
        // The base config is untouched by per-frame reaction overrides.
        expect(base.foreground.hue).toBe(0);
        expect(readNumericPath(paint, 'grid.opacity')).toBe(0.5);
        expect(writeNumericPath(paint, 'grid.opacity', 0.3)).toBe(true);
        expect(readNumericPath(paint, 'grid.opacity')).toBe(0.3);
        expect(readNumericPath(paint, 'missing.value')).toBeNull();
        expect(writeNumericPath(paint, 'missing.value', 1)).toBe(false);
        expect(readNumericPath(paint, '__proto__.x')).toBeNull();
    });
});
describe('layer spectrum view ownership', () => {
    function fakeAnalyzer() {
        const created = [];
        const released = [];
        const analyzer = {
            view(spec) {
                const view = {
                    key: JSON.stringify(spec),
                    spec,
                    refCount: 1,
                    readings: {}
                };
                created.push(view);
                return view;
            },
            releaseView(view) {
                if (view)
                    released.push(view);
            }
        };
        return { analyzer, created, released };
    }
    test('layers without a spectrum request allocate no analyzer view', () => {
        const { analyzer, created, released } = fakeAnalyzer();
        const binding = createSpectrumViewBinding();
        const data = undefined;
        syncSpectrumView(binding, analyzer, data, { window: 1 });
        expect(created).toHaveLength(0);
        expect(released).toHaveLength(0);
        expect(binding.view).toBeNull();
        expect(resolveSpectrumSpec(data, { window: 1 })).toBeNull();
    });
    test('spectral layers reuse and release cached analyzer views', () => {
        const { analyzer, created, released } = fakeAnalyzer();
        const binding = createSpectrumViewBinding();
        syncSpectrumView(binding, analyzer, spectralViewData, { minHz: 20, bands: 64 });
        expect(created).toHaveLength(1);
        const first = binding.view;
        syncSpectrumView(binding, analyzer, spectralViewData, { minHz: 20, bands: 64 });
        expect(created).toHaveLength(1);
        expect(binding.view).toBe(first);
        syncSpectrumView(binding, analyzer, spectralViewData, { minHz: 20, bands: 96 });
        expect(created).toHaveLength(2);
        expect(released).toEqual(first ? [first] : []);
        expect(binding.view).toBe(created[1]);
        syncSpectrumView(binding, analyzer, undefined, {});
        expect(released).toHaveLength(2);
        expect(released[1]).toBe(created[1]);
        expect(binding.view).toBeNull();
        expect(resolveSpectrumSpec(spectralViewData, { bands: 32 })).not.toBeNull();
    });
    test('reusable spectral view schema normalizes defaults', () => {
        const schema = spectralViewSchema({ minHz: 40, maxHz: 8000, bands: 32 });
        expect(resolveLayerView(schema, { bands: 64 })).toMatchObject({
            minHz: 40,
            maxHz: 8000,
            bands: 64
        });
    });
});
