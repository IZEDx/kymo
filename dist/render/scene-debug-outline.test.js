import * as actualThree from 'three';
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test';
import { LayerRegistry } from '../core/layer.js';
const createdRenderers = [];
class FakeWebGLRenderer {
    canvas;
    autoClear = true;
    toneMapping = null;
    outputColorSpace = null;
    info = {
        render: { calls: 0, triangles: 0 },
        memory: { geometries: 0, textures: 0 }
    };
    #width = 300;
    #height = 150;
    #pixelRatio = 1;
    constructor(options) {
        this.canvas = options.canvas;
        createdRenderers.push(this);
    }
    setClearColor() { }
    setPixelRatio(value) {
        this.#pixelRatio = value;
        this.setSize(this.#width, this.#height, false);
    }
    setSize(width, height, updateStyle) {
        void updateStyle;
        this.#width = width;
        this.#height = height;
        this.canvas.width = Math.floor(width * this.#pixelRatio);
        this.canvas.height = Math.floor(height * this.#pixelRatio);
    }
    getDrawingBufferSize(target) {
        return target.set(this.#width * this.#pixelRatio, this.#height * this.#pixelRatio);
    }
    getContext() {
        return {
            getExtension: (name) => name === 'WEBGL_debug_renderer_info'
                ? { UNMASKED_RENDERER_WEBGL: 0x9246, UNMASKED_VENDOR_WEBGL: 0x9245 }
                : null,
            getParameter: (parameter) => {
                if (parameter === 0x9246)
                    return 'Fake GPU';
                if (parameter === 0x9245)
                    return 'Fake Vendor';
                if (parameter === 0x1f01)
                    return 'Masked GPU';
                return 'Masked Vendor';
            }
        };
    }
    setRenderTarget() { }
    clear() { }
    render() {
        this.info.render.calls = 2;
        this.info.render.triangles = 42;
        this.info.memory.geometries = 3;
        this.info.memory.textures = 4;
    }
    dispose() { }
    forceContextLoss() { }
}
class FakeResizeObserver {
    static instances = [];
    callback;
    observed = [];
    disconnected = false;
    constructor(callback) {
        this.callback = callback;
        FakeResizeObserver.instances.push(this);
    }
    observe(target) {
        this.observed.push(target);
    }
    unobserve() { }
    disconnect() {
        this.disconnected = true;
    }
}
function makeCanvas(width = 320, height = 180) {
    const listeners = new Map();
    return {
        clientWidth: width,
        clientHeight: height,
        width: 300,
        height: 150,
        style: {},
        addEventListener(type, listener) {
            const set = listeners.get(type) ?? new Set();
            set.add(listener);
            listeners.set(type, set);
        },
        removeEventListener(type, listener) {
            listeners.get(type)?.delete(listener);
        }
    };
}
function makeAnalyzer() {
    return { pull() { }, releaseView() { } };
}
function makeRegistry() {
    const definition = {
        type: 'shape',
        name: 'Shape',
        defaults: {},
        create() {
            return {
                object: new actualThree.Group(),
                update() { },
                dispose() { }
            };
        }
    };
    return new LayerRegistry().register(definition);
}
const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
const originalResizeObserverDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver');
await mock.module('three', () => ({
    ...actualThree,
    WebGLRenderer: FakeWebGLRenderer
}));
const { Scene, createSceneStats, describeRenderer } = await import('./scene.js');
beforeAll(() => {
    Object.defineProperty(globalThis, 'ResizeObserver', {
        configurable: true,
        writable: true,
        value: FakeResizeObserver
    });
    Object.defineProperty(globalThis, 'window', {
        configurable: true,
        writable: true,
        value: { devicePixelRatio: 1 }
    });
});
afterAll(() => {
    if (originalWindowDescriptor) {
        Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
    }
    else {
        delete globalThis.window;
    }
    if (originalResizeObserverDescriptor) {
        Object.defineProperty(globalThis, 'ResizeObserver', originalResizeObserverDescriptor);
    }
    else {
        delete globalThis.ResizeObserver;
    }
    mock.restore();
});
describe('Scene stats exposure', () => {
    test('getStats reports frame timing, dimensions, layer count and renderer counters', () => {
        createdRenderers.length = 0;
        const canvas = makeCanvas(320, 180);
        const scene = new Scene({
            canvas,
            analyzer: makeAnalyzer(),
            registry: makeRegistry(),
            autoStart: false
        });
        scene.addLayer({ type: 'shape', id: 'a' });
        const before = scene.getStats();
        expect(before.frames).toBe(0);
        expect(before.layerCount).toBe(1);
        expect(before.width).toBe(320);
        expect(before.height).toBe(180);
        expect(before.pixelRatio).toBe(1);
        expect(before.drawingBufferWidth).toBe(320);
        expect(before.drawingBufferHeight).toBe(180);
        expect(before.drawCalls).toBe(0);
        expect(before.triangles).toBe(0);
        expect(before.renderer).toBe('Fake GPU');
        scene.frame(1);
        const after = scene.getStats();
        expect(after.frames).toBe(1);
        expect(after.frames).toBe(scene.frameStats.frames);
        expect(after.drawMs).toBe(scene.frameStats.drawMs);
        expect(after.fps).toBe(scene.frameStats.fps);
        expect(after.overBudget).toBe(scene.frameStats.overBudget);
        expect(after.layerCount).toBe(1);
        expect(after.drawCalls).toBe(2);
        expect(after.triangles).toBe(42);
        expect(after.geometries).toBe(3);
        expect(after.textures).toBe(4);
        expect(after.renderer).toBe('Fake GPU');
        scene.dispose();
    });
    test('describeRenderer prefers debug info and falls back safely', () => {
        expect(describeRenderer({
            getExtension: () => ({
                UNMASKED_RENDERER_WEBGL: 0x9246,
                UNMASKED_VENDOR_WEBGL: 0x9245
            }),
            getParameter: (parameter) => parameter === 0x9246 ? 'Unmasked GPU' : 'Vendor'
        })).toBe('Unmasked GPU');
        expect(describeRenderer({
            getExtension: () => null,
            getParameter: (parameter) => parameter === 0x1f01 ? 'Masked GPU' : 'Masked Vendor'
        })).toBe('Masked GPU');
        expect(describeRenderer({
            getExtension: () => null,
            getParameter: (parameter) => (parameter === 0x1f01 ? '' : 'Only Vendor')
        })).toBe('Only Vendor');
        expect(describeRenderer(null)).toBe('');
        expect(describeRenderer({
            getExtension: () => {
                throw new Error('no debug info');
            },
            getParameter: () => 'never'
        })).toBe('');
    });
    test('createSceneStats normalizes non-finite readings and preserves frame fields', () => {
        const stats = createSceneStats({
            frame: { frames: 3, drawMs: 5, overBudget: true, fps: 200 },
            layerCount: Number.NaN,
            width: 400,
            height: 200,
            pixelRatio: 2,
            drawingBufferWidth: 800,
            drawingBufferHeight: 400,
            drawCalls: -2,
            triangles: Number.POSITIVE_INFINITY,
            geometries: 2,
            textures: 1,
            renderer: 'GPU'
        });
        expect(stats).toEqual({
            frames: 3,
            drawMs: 5,
            overBudget: true,
            fps: 200,
            layerCount: 0,
            width: 400,
            height: 200,
            pixelRatio: 2,
            drawingBufferWidth: 800,
            drawingBufferHeight: 400,
            drawCalls: 0,
            triangles: 0,
            geometries: 2,
            textures: 1,
            renderer: 'GPU'
        });
    });
});
describe('Scene outline geometry exposure', () => {
    test('getOutlines and subscribeOutlines emit normalized, transformed, visible-only geometry', () => {
        createdRenderers.length = 0;
        const canvas = makeCanvas(320, 180);
        const scene = new Scene({
            canvas,
            analyzer: makeAnalyzer(),
            registry: makeRegistry(),
            autoStart: false
        });
        const snapshots = [];
        const unsubscribe = scene.subscribeOutlines((outlines) => snapshots.push(outlines));
        expect(snapshots).toEqual([[]]);
        expect(scene.getOutlines()).toEqual([]);
        const outlinedHandle = scene.addLayer({
            type: 'shape',
            id: 'outlined',
            outline: true,
            transform: { anchor: 'center', scale: 0.5, rotation: 20 }
        });
        expect(snapshots).toHaveLength(2);
        const initial = snapshots[1]?.[0];
        expect(initial).toMatchObject({
            layerId: 'outlined',
            type: 'shape',
            centerX: 160,
            centerY: 90,
            width: 80,
            height: 45,
            rotation: 20,
            style: 'solid',
            thickness: 2
        });
        expect(initial?.color).toMatch(/^rgba\(/);
        // Frames with unchanged geometry do not spam subscribers.
        scene.frame(1);
        scene.frame(2);
        expect(snapshots).toHaveLength(2);
        const handle = scene.addLayer({
            type: 'shape',
            id: 'hidden',
            outline: true,
            visible: false,
            transform: { anchor: 'center', scale: 0.2 }
        });
        expect(scene.getOutlines().map((entry) => entry.layerId)).toEqual(['outlined']);
        handle.setConfig({ visible: true });
        expect(scene.getOutlines().map((entry) => entry.layerId)).toEqual(['outlined', 'hidden']);
        handle.setConfig({ visible: false });
        expect(scene.getOutlines().map((entry) => entry.layerId)).toEqual(['outlined']);
        // Runtime config updates change/clamp outline options and emit changes.
        outlinedHandle.setConfig({ outline: { style: 'dotted', thickness: 1 } });
        expect(scene.getOutlines()[0]).toMatchObject({
            layerId: 'outlined',
            style: 'dotted',
            thickness: 1
        });
        const live = scene.addLayer({
            type: 'shape',
            id: 'live',
            outline: { style: 'corners', color: '#ff0000', thickness: 40 },
            transform: { anchor: 'center', scale: 0.25, rotation: 45 }
        });
        scene.frame(3);
        const liveEntry = scene.getOutlines().find((entry) => entry.layerId === 'live');
        expect(liveEntry).toMatchObject({
            style: 'corners',
            thickness: 16,
            rotation: 45,
            width: 40,
            height: 22.5,
            color: 'rgba(255, 0, 0, 1.000)'
        });
        live.setConfig({ outline: false });
        expect(scene.getOutlines().find((entry) => entry.layerId === 'live')).toBeUndefined();
        live.setConfig({ outline: true });
        expect(scene.getOutlines().find((entry) => entry.layerId === 'live')).toMatchObject({
            style: 'solid',
            thickness: 2
        });
        unsubscribe();
        const count = snapshots.length;
        live.setConfig({ outline: false });
        expect(snapshots).toHaveLength(count);
        scene.dispose();
    });
});
