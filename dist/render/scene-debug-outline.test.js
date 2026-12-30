import * as actualThree from 'three';
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test';
import { LayerRegistry } from '../core/layer.js';
const createdRenderers = [];
class FakeWebGLRenderer {
    static last = null;
    canvas;
    renderCalls = [];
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
        FakeWebGLRenderer.last = this;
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
    render(scene, camera) {
        this.renderCalls.push({ scene, camera });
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
const { Scene, createSceneStats, describeRenderer, LAYER_RENDER_ORDER_STRIDE, LAYER_LOCAL_ORDER_MAX } = await import('./scene.js');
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
describe('Scene strict render order and 3D debug view', () => {
    function makeOrderRegistry(localOrders, options = {}) {
        const registry = new LayerRegistry();
        const objects = [];
        localOrders.forEach((localOrder, index) => {
            registry.register({
                type: `layer-${index}`,
                name: `Layer ${index}`,
                defaults: {},
                role: options.role && index > 0 ? options.role : undefined,
                create() {
                    const group = new actualThree.Group();
                    const material = new actualThree.MeshBasicMaterial({ transparent: false });
                    const mesh = new actualThree.Mesh(new actualThree.PlaneGeometry(1, 1), material);
                    mesh.userData.localOrder = localOrder;
                    group.add(mesh);
                    objects.push(group);
                    return {
                        object: group,
                        update() { },
                        dispose() {
                            mesh.geometry.dispose();
                            material.dispose();
                        }
                    };
                }
            });
        });
        return { registry, objects };
    }
    function compositeMeshes(scene) {
        const root = scene;
        return root.children.filter((child) => {
            const mesh = child;
            const material = mesh.material;
            return Boolean(material?.uniforms?.uDiffuse);
        });
    }
    test('renders strictly in list order, forces transparency and keeps renderOrder ranges separated', () => {
        createdRenderers.length = 0;
        const { registry, objects } = makeOrderRegistry([5, 1500, -20]);
        const scene = new Scene({
            canvas: makeCanvas(320, 180),
            analyzer: makeAnalyzer(),
            registry,
            autoStart: false
        });
        const snapshots = [];
        const unsubscribe = scene.subscribeOutlines((outlines) => snapshots.push(outlines));
        scene.addLayer({ type: 'layer-0', id: 'a', outline: true });
        scene.addLayer({ type: 'layer-1', id: 'b', outline: true });
        scene.addLayer({ type: 'layer-2', id: 'c', outline: true });
        expect(LAYER_RENDER_ORDER_STRIDE).toBe(1000);
        expect(LAYER_LOCAL_ORDER_MAX).toBe(999);
        scene.frame(1);
        const base0 = LAYER_RENDER_ORDER_STRIDE;
        expect(objects[0]?.children[0]?.renderOrder).toBe(base0 + 5);
        expect(objects[1]?.children[0]?.renderOrder).toBe(2 * LAYER_RENDER_ORDER_STRIDE + 999);
        expect(objects[2]?.children[0]?.renderOrder).toBe(3 * LAYER_RENDER_ORDER_STRIDE);
        const meshLess0 = objects[0]?.children[0];
        const meshLess1 = objects[1]?.children[0];
        const meshLess2 = objects[2]?.children[0];
        expect(meshLess0.material).toMatchObject({ transparent: true });
        expect(meshLess1.material).toMatchObject({ transparent: true });
        expect(meshLess2.material).toMatchObject({ transparent: true });
        expect(meshLess0.groupOrder).toBe(0);
        // Render list order matches map order on every frame.
        const mainCall = FakeWebGLRenderer.last?.renderCalls.at(-1);
        expect(mainCall?.scene).toBeDefined();
        expect(mainCall?.camera).toBeInstanceOf(actualThree.OrthographicCamera);
        // setLayerOrder reverses in place and updates ids, outlines and renderOrder immediately.
        const outlineOrderBefore = snapshots.at(-1)?.map((entry) => entry.layerId);
        expect(outlineOrderBefore).toEqual(['a', 'b', 'c']);
        scene.setLayerOrder(['c', 'a', 'b']);
        expect(scene.layerIds).toEqual(['c', 'a', 'b']);
        expect(scene.getOutlines().map((entry) => entry.layerId)).toEqual(['c', 'a', 'b']);
        expect(snapshots.at(-1)?.map((entry) => entry.layerId)).toEqual(['c', 'a', 'b']);
        expect(meshLess2.renderOrder).toBe(LAYER_RENDER_ORDER_STRIDE);
        expect(meshLess0.renderOrder).toBe(2 * LAYER_RENDER_ORDER_STRIDE + 5);
        expect(meshLess1.renderOrder).toBe(3 * LAYER_RENDER_ORDER_STRIDE + 999);
        // Invalid reorders throw and leave order intact.
        expect(() => scene.setLayerOrder(['c', 'a'])).toThrow('Missing layer id(s): b');
        expect(() => scene.setLayerOrder(['c', 'a', 'a', 'b'])).toThrow('Duplicate layer id "a"');
        expect(() => scene.setLayerOrder(['c', 'a', 'b', 'x'])).toThrow('Unknown layer id "x"');
        expect(scene.layerIds).toEqual(['c', 'a', 'b']);
        // Remove/re-add appends to the end (strict list order), not the old position; ordering is derived from
        // the Map with no stale/duplicate bookkeeping.
        scene.removeLayer('c');
        scene.addLayer({ type: 'layer-0', id: 'c' });
        expect(scene.layerIds).toEqual(['a', 'b', 'c']);
        scene.frame(2);
        expect(objects[0]?.children[0]?.renderOrder).toBe(LAYER_RENDER_ORDER_STRIDE + 5);
        expect(objects[1]?.children[0]?.renderOrder).toBe(2 * LAYER_RENDER_ORDER_STRIDE + 999);
        expect(objects[3]?.children[0]?.renderOrder).toBe(3 * LAYER_RENDER_ORDER_STRIDE + 5);
        // Repeated remove/re-add cycles stay deterministic and contiguous.
        scene.removeLayer('a');
        scene.removeLayer('b');
        scene.addLayer({ type: 'layer-1', id: 'a' });
        scene.addLayer({ type: 'layer-2', id: 'b' });
        expect(scene.layerIds).toEqual(['c', 'a', 'b']);
        scene.setLayerOrder(['b', 'c', 'a']);
        expect(scene.layerIds).toEqual(['b', 'c', 'a']);
        unsubscribe();
        scene.dispose();
        expect(() => scene.setLayerOrder(['a'])).toThrow('Scene is disposed');
    });
    test('backdrop role still replaces the previous backdrop but never affects draw order', () => {
        createdRenderers.length = 0;
        const { registry, objects } = makeOrderRegistry([0, 0, 0], { role: 'backdrop' });
        const scene = new Scene({
            canvas: makeCanvas(320, 180),
            analyzer: makeAnalyzer(),
            registry,
            autoStart: false
        });
        scene.addLayer({ type: 'layer-0', id: 'normal-a' });
        scene.addLayer({ type: 'layer-1', id: 'backdrop-1' });
        scene.addLayer({ type: 'layer-2', id: 'backdrop-2' });
        expect(scene.layerIds).toEqual(['normal-a', 'backdrop-2']);
        scene.frame(1);
        // The backdrop layer is last in the list and receives the higher renderOrder (not sorted first).
        expect(objects[0]?.children[0]?.renderOrder).toBe(LAYER_RENDER_ORDER_STRIDE);
        expect(objects[2]?.children[0]?.renderOrder).toBe(2 * LAYER_RENDER_ORDER_STRIDE);
        scene.dispose();
    });
    test('effect composites share the layer renderOrder range and debug 3D z offset', () => {
        createdRenderers.length = 0;
        const { registry, objects } = makeOrderRegistry([0, 0]);
        const scene = new Scene({
            canvas: makeCanvas(320, 180),
            analyzer: makeAnalyzer(),
            registry,
            autoStart: false
        });
        scene.addLayer({ type: 'layer-0', id: 'plain' });
        scene.addLayer({
            type: 'layer-1',
            id: 'effected',
            effects: { brightness: 0.25 }
        });
        expect(scene.debug3D).toBe(false);
        scene.frame(1);
        const mainCall = FakeWebGLRenderer.last?.renderCalls.at(-1);
        const composites = compositeMeshes(mainCall?.scene);
        expect(composites).toHaveLength(1);
        const composite = composites[0];
        expect(composite.material).toMatchObject({ transparent: true });
        expect(composite.renderOrder).toBe(2 * LAYER_RENDER_ORDER_STRIDE);
        expect(composite.position.z).toBe(0);
        expect(objects[1]?.parent?.position.z).toBe(0);
        scene.setDebug3D(true);
        expect(scene.debug3D).toBe(true);
        scene.frame(2);
        const debugCall = FakeWebGLRenderer.last?.renderCalls.at(-1);
        const debugCamera = debugCall?.camera;
        // 3D camera is tilted and refitted, unlike the flat identity-quaternion 2D camera.
        expect(debugCamera.position.z).toBeGreaterThan(0);
        expect(debugCamera.quaternion.w).toBeLessThan(1);
        // Later list layer gets greater depth (positive z), and the composite follows its layer.
        const zPlain = objects[0]?.parent?.position.z ?? 0;
        const zEffected = objects[1]?.parent?.position.z ?? 0;
        expect(zEffected).toBeGreaterThan(zPlain);
        expect(composite.position.z).toBeCloseTo(zEffected, 5);
        expect(composite.renderOrder).toBe(2 * LAYER_RENDER_ORDER_STRIDE);
        // Layer render order still strictly follows list order in 3D.
        expect(composite.renderOrder).toBeGreaterThan(objects[0]?.children[0]?.renderOrder ?? -1);
        // Resizing while active refits the 3D camera bounds.
        const canvas = scene.canvas;
        const beforeLeft = debugCamera.left;
        const beforeChange = debugCamera.projectionMatrix.clone();
        canvas.clientWidth = 640;
        canvas.clientHeight = 360;
        scene.resize();
        scene.frame(3);
        const resizedCamera = FakeWebGLRenderer.last?.renderCalls.at(-1)
            ?.camera;
        expect(resizedCamera.left).not.toBe(beforeLeft);
        expect(resizedCamera.projectionMatrix.equals(beforeChange)).toBe(false);
        // Turning 3D off restores the exact flat camera and z=0 for rigs/composites.
        scene.setDebug3D(false);
        expect(scene.debug3D).toBe(false);
        scene.frame(4);
        const flatCamera = FakeWebGLRenderer.last?.renderCalls.at(-1)
            ?.camera;
        expect(flatCamera.position.toArray()).toEqual([0, 0, 1000]);
        expect(flatCamera.quaternion.toArray()).toEqual([0, 0, 0, 1]);
        expect([flatCamera.left, flatCamera.right, flatCamera.top, flatCamera.bottom]).toEqual([
            0, 640, 360, 0
        ]);
        expect(objects[0]?.parent?.position.z).toBe(0);
        expect(objects[1]?.parent?.position.z).toBe(0);
        expect(composite.position.z).toBe(0);
        scene.dispose();
        scene.setDebug3D(true);
        expect(scene.debug3D).toBe(false);
    });
});
