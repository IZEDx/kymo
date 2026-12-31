import { describe, expect, test } from 'bun:test';
import { DEBUG_CORNERS, DEBUG_CORNER_LABELS, DEBUG_LAYERS_3D_STORAGE_KEY, DEBUG_PLACEHOLDER, DEBUG_REFRESH_MS, DEBUG_ROW_KEYS, DEBUG_ROW_LABELS, DEFAULT_DEBUG_CORNER, DEFAULT_DEBUG_ROWS, formatDebugValue, normalizeDebugOptions, readDebugLayers3D, writeDebugLayers3D } from './debug.js';
const stats = {
    frames: 120,
    drawMs: 4.2,
    overBudget: false,
    fps: 59.95,
    layerCount: 4,
    width: 640,
    height: 360,
    pixelRatio: 2,
    drawingBufferWidth: 1280,
    drawingBufferHeight: 720,
    drawCalls: 7,
    triangles: 1234,
    geometries: 3,
    textures: 5,
    renderer: 'ANGLE (Fake GPU)'
};
describe('normalizeDebugOptions', () => {
    test('false, null and undefined disable the panel', () => {
        expect(normalizeDebugOptions(false)).toBeNull();
        expect(normalizeDebugOptions(null)).toBeNull();
        expect(normalizeDebugOptions(undefined)).toBeNull();
    });
    test('true yields default options with every row enabled', () => {
        const options = normalizeDebugOptions(true);
        expect(options).not.toBeNull();
        expect(options).toEqual({
            corner: 'topRight',
            collapsed: false,
            layers3D: true,
            rows: DEFAULT_DEBUG_ROWS,
            style: '',
            class: ''
        });
        expect(options?.rows).not.toBe(DEFAULT_DEBUG_ROWS);
        expect(Object.values(options?.rows ?? {}).every(Boolean)).toBe(true);
        expect(DEBUG_ROW_KEYS).toEqual([
            'fps',
            'frameMs',
            'renderer',
            'layerCount',
            'drawCalls',
            'triangles',
            'textures',
            'geometries',
            'resolution',
            'dpr',
            'frames'
        ]);
    });
    test('overrides corner, collapsed, layers3D, row toggles and style/class passthroughs', () => {
        const options = normalizeDebugOptions({
            corner: 'bottomLeft',
            collapsed: true,
            layers3D: false,
            rows: { fps: false, renderer: false, triangles: true },
            style: '--kymo-debug-offset-y: 36px',
            class: 'qdd-debug'
        });
        expect(options).not.toBeNull();
        expect(options?.corner).toBe('bottomLeft');
        expect(options?.collapsed).toBe(true);
        expect(options?.layers3D).toBe(false);
        expect(options?.style).toBe('--kymo-debug-offset-y: 36px');
        expect(options?.class).toBe('qdd-debug');
        expect(options?.rows.fps).toBe(false);
        expect(options?.rows.renderer).toBe(false);
        expect(options?.rows.triangles).toBe(true);
        expect(options?.rows.layerCount).toBe(true);
        const defaultLayers = normalizeDebugOptions({ layers3D: 'yes' });
        expect(defaultLayers?.layers3D).toBe(true);
    });
    test('tolerant fallbacks for invalid values and unknown rows', () => {
        const options = normalizeDebugOptions({
            corner: 'middle',
            collapsed: 'yes',
            layers3D: 0,
            rows: { fps: 'no', drawCalls: 0, unknown: false },
            style: 42,
            class: {}
        });
        expect(options).toEqual({
            corner: DEFAULT_DEBUG_CORNER,
            collapsed: false,
            layers3D: true,
            rows: DEFAULT_DEBUG_ROWS,
            style: '',
            class: ''
        });
        expect(options?.rows).not.toHaveProperty('unknown');
        expect(DEBUG_CORNERS).toEqual(['topLeft', 'topRight', 'bottomLeft', 'bottomRight']);
        expect(Object.keys(DEBUG_CORNER_LABELS)).toEqual([...DEBUG_CORNERS]);
        expect(DEBUG_REFRESH_MS).toBe(250);
    });
});
describe('formatDebugValue', () => {
    test('formats every metric from engine stats', () => {
        expect(formatDebugValue('fps', stats)).toBe('60.0');
        expect(formatDebugValue('frameMs', stats)).toBe('4.20 ms');
        expect(formatDebugValue('renderer', stats)).toBe('ANGLE (Fake GPU)');
        expect(formatDebugValue('layerCount', stats)).toBe('4');
        expect(formatDebugValue('drawCalls', stats)).toBe('7');
        expect(formatDebugValue('triangles', stats)).toBe('1234');
        expect(formatDebugValue('textures', stats)).toBe('5');
        expect(formatDebugValue('geometries', stats)).toBe('3');
        expect(formatDebugValue('resolution', stats)).toBe('640×360');
        expect(formatDebugValue('dpr', stats)).toBe('2×');
        expect(formatDebugValue('frames', stats)).toBe('120');
    });
    test('uses stable placeholders for missing or invalid data', () => {
        expect(formatDebugValue('fps', null)).toBe(DEBUG_PLACEHOLDER);
        expect(formatDebugValue('renderer', { ...stats, renderer: '  ' })).toBe(DEBUG_PLACEHOLDER);
        expect(formatDebugValue('frames', { ...stats, frames: Number.NaN })).toBe(DEBUG_PLACEHOLDER);
        expect(formatDebugValue('resolution', { ...stats, width: Number.POSITIVE_INFINITY })).toBe(DEBUG_PLACEHOLDER);
        expect(formatDebugValue('unknown', stats)).toBe('—');
        for (const key of DEBUG_ROW_KEYS)
            expect(DEBUG_ROW_LABELS[key].length).toBeGreaterThan(0);
    });
});
describe('debug 3D layers persistence helpers', () => {
    function withStorage(storage, run) {
        const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
        Object.defineProperty(globalThis, 'localStorage', {
            configurable: true,
            writable: true,
            value: storage
        });
        try {
            run();
        }
        finally {
            if (original)
                Object.defineProperty(globalThis, 'localStorage', original);
            else
                delete globalThis.localStorage;
        }
    }
    function memoryStorage(initial = {}) {
        const values = new Map(Object.entries(initial));
        return {
            getItem: (key) => values.get(key) ?? null,
            setItem: (key, value) => {
                values.set(key, value);
            },
            removeItem: (key) => {
                values.delete(key);
            },
            clear: () => values.clear(),
            key: () => null,
            get length() {
                return values.size;
            }
        };
    }
    test('uses the documented key, defaults off on first open, and round-trips booleans', () => {
        expect(DEBUG_LAYERS_3D_STORAGE_KEY).toBe('kymo.debug.layers3d');
        const storage = memoryStorage();
        withStorage(storage, () => {
            expect(readDebugLayers3D()).toBe(false);
            writeDebugLayers3D(true);
            expect(storage.getItem(DEBUG_LAYERS_3D_STORAGE_KEY)).toBe('true');
            expect(readDebugLayers3D()).toBe(true);
            writeDebugLayers3D(false);
            expect(storage.getItem(DEBUG_LAYERS_3D_STORAGE_KEY)).toBe('false');
            expect(readDebugLayers3D()).toBe(false);
        });
    });
    test('treats invalid stored values as off and accepts legacy 1/0', () => {
        for (const [raw, expected] of [
            ['true', true],
            ['1', true],
            ['false', false],
            ['0', false],
            ['garbage', false]
        ]) {
            withStorage(memoryStorage({ [DEBUG_LAYERS_3D_STORAGE_KEY]: raw }), () => {
                expect(readDebugLayers3D()).toBe(expected);
            });
        }
    });
    test('falls back to in-memory state when localStorage is missing or throws', () => {
        withStorage(undefined, () => {
            writeDebugLayers3D(true);
            expect(readDebugLayers3D()).toBe(true);
            writeDebugLayers3D(false);
            expect(readDebugLayers3D()).toBe(false);
        });
        const throwing = {
            getItem() {
                throw new Error('blocked');
            },
            setItem() {
                throw new Error('blocked');
            }
        };
        withStorage(throwing, () => {
            expect(() => writeDebugLayers3D(true)).not.toThrow();
            expect(readDebugLayers3D()).toBe(true);
        });
        withStorage(undefined, () => {
            expect(readDebugLayers3D()).toBe(true);
            writeDebugLayers3D(false);
        });
    });
});
