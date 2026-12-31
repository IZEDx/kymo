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
const { Scene, createSceneStats, describeRenderer, LAYER_RENDER_ORDER_STRIDE } = await import('./scene.js');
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
                create() {
                    const group = new actualThree.Group();
                    const material = new actualThree.MeshBasicMaterial({ transparent: false });
                    const mesh = new actualThree.Mesh(new actualThree.PlaneGeometry(1, 1), material);
                    mesh.userData.localOrder = localOrder;
                    group.add(mesh);
                    objects.push(group);
                    return {
                        object: group,
                        update(frame) {
                            options.updates?.push(frame.layerId);
                        },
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
    /**
     * Mirror three.js `projectObject` + render-list sorting: a `Group.renderOrder` becomes the primary `groupOrder`
     * sort key inherited by every descendant, then items sort by their own `renderOrder` and object id.
     */
    function projectedTransparentOrder(scene) {
        const items = [];
        const visit = (object, inheritedGroupOrder) => {
            if (!object.visible)
                return;
            const isGroup = object.isGroup;
            const groupOrder = isGroup ? object.renderOrder : inheritedGroupOrder;
            const renderable = object.isMesh ||
                object.isLine ||
                object.isPoints;
            if (!isGroup && renderable) {
                items.push({ object, groupOrder, renderOrder: object.renderOrder });
            }
            for (const child of object.children)
                visit(child, groupOrder);
        };
        visit(scene, 0);
        items.sort((a, b) => a.groupOrder - b.groupOrder ||
            a.renderOrder - b.renderOrder ||
            a.object.id - b.object.id);
        return items.map((item) => item.object);
    }
    test('orders by ascending orderId with registration-sequence defaults and ties', () => {
        createdRenderers.length = 0;
        const { registry, objects } = makeOrderRegistry([5, 1500, -20, 0, 0, 0]);
        const errors = [];
        const scene = new Scene({
            canvas: makeCanvas(320, 180),
            analyzer: makeAnalyzer(),
            registry,
            autoStart: false,
            onError: (error) => errors.push(error)
        });
        expect(scene.setLayerOrder).toBeUndefined();
        const snapshots = [];
        const unsubscribe = scene.subscribeOutlines((outlines) => snapshots.push(outlines));
        const a = scene.addLayer({ type: 'layer-0', id: 'a', outline: true });
        scene.addLayer({ type: 'layer-1', id: 'b', outline: true });
        scene.addLayer({ type: 'layer-2', id: 'c', outline: true });
        // Default registration sequence 0, 1, 2.
        expect(scene.layerIds).toEqual(['a', 'b', 'c']);
        // Negative and decimal explicit values sort ascending; ties break by registration sequence.
        scene.addLayer({ type: 'layer-3', id: 'd', outline: true, orderId: -2 });
        scene.addLayer({ type: 'layer-4', id: 'e', outline: true, orderId: 0.5 });
        scene.addLayer({ type: 'layer-5', id: 'f', outline: true, orderId: 0 });
        expect(scene.layerIds).toEqual(['d', 'a', 'f', 'e', 'b', 'c']);
        expect(scene.getOutlines().map((entry) => entry.layerId)).toEqual([
            'd',
            'a',
            'f',
            'e',
            'b',
            'c'
        ]);
        expect(snapshots.at(-1)?.map((entry) => entry.layerId)).toEqual([
            'd',
            'a',
            'f',
            'e',
            'b',
            'c'
        ]);
        scene.frame(1);
        expect(objects[0]?.children[0]?.renderOrder).toBe(2 * LAYER_RENDER_ORDER_STRIDE + 5);
        expect(objects[1]?.children[0]?.renderOrder).toBe(5 * LAYER_RENDER_ORDER_STRIDE + 999);
        expect(objects[2]?.children[0]?.renderOrder).toBe(6 * LAYER_RENDER_ORDER_STRIDE);
        expect(objects[3]?.children[0]?.renderOrder).toBe(1 * LAYER_RENDER_ORDER_STRIDE);
        expect(objects[4]?.children[0]?.renderOrder).toBe(4 * LAYER_RENDER_ORDER_STRIDE);
        expect(objects[5]?.children[0]?.renderOrder).toBe(3 * LAYER_RENDER_ORDER_STRIDE);
        expect(objects[0]?.children[0]).toMatchObject({ material: { transparent: true } });
        // Every Group stays at renderOrder 0 so three.js keeps a shared groupOrder of 0 across all render items.
        for (const object of objects) {
            expect(object.renderOrder).toBe(0);
            expect(object.parent?.renderOrder).toBe(0);
        }
        // Order patches update in place, preserve identity and immediately refresh ids/outlines/renderOrder.
        const before = scene.getOutlines();
        const snapshotCount = snapshots.length;
        a.setConfig({ orderId: 99 });
        expect(scene.layerIds).toEqual(['d', 'f', 'e', 'b', 'c', 'a']);
        expect(scene.getOutlines().map((entry) => entry.layerId)).toEqual([
            'd',
            'f',
            'e',
            'b',
            'c',
            'a'
        ]);
        expect(snapshots.length).toBeGreaterThan(snapshotCount);
        expect(before.map((entry) => entry.layerId)).toEqual(['d', 'a', 'f', 'e', 'b', 'c']);
        expect(objects[0]?.children[0]?.renderOrder).toBe(6 * LAYER_RENDER_ORDER_STRIDE + 5);
        // Same value is a no-op (no outline emission); undefined leaves order unchanged.
        const afterReorderCount = snapshots.length;
        a.setConfig({ orderId: 99 });
        a.setConfig({ orderId: undefined });
        expect(snapshots.length).toBe(afterReorderCount);
        expect(scene.layerIds).toEqual(['d', 'f', 'e', 'b', 'c', 'a']);
        // Removing and re-adding without an explicit orderId gets a fresh default sequence at the end.
        scene.removeLayer('c');
        scene.addLayer({ type: 'layer-0', id: 'c', outline: true });
        expect(scene.layerIds).toEqual(['d', 'f', 'e', 'b', 'c', 'a']);
        // Re-adding with an explicit orderId returns to that numeric slot.
        scene.removeLayer('d');
        scene.addLayer({ type: 'layer-3', id: 'd', orderId: -2 });
        expect(scene.layerIds).toEqual(['d', 'f', 'e', 'b', 'c', 'a']);
        unsubscribe();
        scene.dispose();
        expect(errors).toEqual([]);
    });
    test('ignores invalid runtime orderIds, reports once per layer and never throws', () => {
        createdRenderers.length = 0;
        const { registry } = makeOrderRegistry([0, 0, 0]);
        const errors = [];
        const scene = new Scene({
            canvas: makeCanvas(320, 180),
            analyzer: makeAnalyzer(),
            registry,
            autoStart: false,
            onError: (error, layerId) => errors.push({ error, layerId })
        });
        const first = scene.addLayer({ type: 'layer-0', id: 'ok' });
        const invalidAdd = scene.addLayer({
            type: 'layer-1',
            id: 'bad-add',
            orderId: '5'
        });
        // Invalid add falls back to the default registration sequence (1) after ok (0).
        expect(scene.layerIds).toEqual(['ok', 'bad-add']);
        expect(errors).toHaveLength(1);
        expect(errors[0]?.layerId).toBe('bad-add');
        expect(String(errors[0]?.error)).toContain('Invalid orderId');
        const validAdd = scene.addLayer({ type: 'layer-2', id: 'third', orderId: 0 });
        expect(scene.layerIds).toEqual(['ok', 'third', 'bad-add']);
        // Invalid patches are ignored (current order unchanged), reported once, and never throw.
        invalidAdd.setConfig({ orderId: Number.NaN });
        invalidAdd.setConfig({ orderId: Number.POSITIVE_INFINITY });
        expect(errors).toHaveLength(1);
        expect(scene.layerIds).toEqual(['ok', 'third', 'bad-add']);
        // A layer that started valid reports its first invalid patch once, then stays silent.
        first.setConfig({ orderId: 'nope' });
        first.setConfig({ orderId: Number.NEGATIVE_INFINITY });
        expect(errors).toHaveLength(2);
        expect(errors[1]?.layerId).toBe('ok');
        expect(scene.layerIds).toEqual(['ok', 'third', 'bad-add']);
        // A valid update afterwards still works in place.
        validAdd.setConfig({ orderId: -1 });
        expect(scene.layerIds).toEqual(['third', 'ok', 'bad-add']);
        scene.dispose();
    });
    test('video and legacy role metadata never remove layers or affect ordering', () => {
        createdRenderers.length = 0;
        const { registry } = makeOrderRegistry([0, 0, 0]);
        const scene = new Scene({
            canvas: makeCanvas(320, 180),
            analyzer: makeAnalyzer(),
            registry,
            autoStart: false
        });
        const roleA = scene.addLayer({
            type: 'layer-0',
            id: 'video-a',
            orderId: 2,
            role: 'backdrop'
        });
        scene.addLayer({ type: 'layer-1', id: 'video-b', orderId: 0 });
        scene.addLayer({
            type: 'layer-2',
            id: 'video-c',
            orderId: 1,
            role: 'backdrop'
        });
        // Multiple role-tagged/video layers coexist; legacy runtime role is dropped/ignored.
        expect(scene.layerIds).toEqual(['video-b', 'video-c', 'video-a']);
        roleA.setConfig({ orderId: -10 });
        expect(scene.layerIds).toEqual(['video-a', 'video-b', 'video-c']);
        scene.dispose();
    });
    test('frame update order, effect composites and debug 3D depth follow sorted orderId', () => {
        createdRenderers.length = 0;
        const updates = [];
        const { registry, objects } = makeOrderRegistry([0, 0, 0], { updates });
        const scene = new Scene({
            canvas: makeCanvas(320, 180),
            analyzer: makeAnalyzer(),
            registry,
            autoStart: false
        });
        const plain = scene.addLayer({ type: 'layer-0', id: 'plain', orderId: 10 });
        const effected = scene.addLayer({
            type: 'layer-1',
            id: 'effected',
            orderId: 0,
            effects: { brightness: 0.25 }
        });
        scene.addLayer({ type: 'layer-2', id: 'hidden', orderId: 5, visible: false });
        scene.setView3D(true);
        scene.frame(1);
        expect(updates).toEqual(['effected', 'plain']);
        const mainCall = FakeWebGLRenderer.last?.renderCalls.at(-1);
        const composites = compositeMeshes(mainCall?.scene);
        expect(composites).toHaveLength(1);
        const composite = composites[0];
        expect(composite.renderOrder).toBe(1 * LAYER_RENDER_ORDER_STRIDE);
        // Hidden layer is skipped for visible renderOrder indices and depth.
        expect(objects[1]?.children[0]?.renderOrder).toBe(1 * LAYER_RENDER_ORDER_STRIDE);
        expect(objects[0]?.children[0]?.renderOrder).toBe(2 * LAYER_RENDER_ORDER_STRIDE);
        // Direct layer rigs and the composite mesh share groupOrder 0, so the real three.js sort draws the composite
        // first and the plain layer second (a nonzero rig groupOrder would put the composite behind every direct layer).
        expect(objects[0]?.renderOrder).toBe(0);
        expect(objects[0]?.parent?.renderOrder).toBe(0);
        expect(objects[1]?.renderOrder).toBe(0);
        expect(objects[1]?.parent?.renderOrder).toBe(0);
        expect(projectedTransparentOrder(mainCall?.scene)).toEqual([
            composite,
            objects[0]?.children[0]
        ]);
        const zEffected = objects[1]?.parent?.position.z ?? 0;
        const zPlain = objects[0]?.parent?.position.z ?? 0;
        expect(zPlain).toBeGreaterThan(zEffected);
        expect(composite.position.z).toBeCloseTo(zEffected, 5);
        // Reordering through setConfig flips update order, composites and 3D depth without recreation; the rendered
        // scene redraws synchronously on the order patch.
        updates.length = 0;
        effected.setConfig({ orderId: 20 });
        expect(updates).toEqual(['plain', 'effected']);
        updates.length = 0;
        scene.frame(2);
        expect(updates).toEqual(['plain', 'effected']);
        const reorderedCall = FakeWebGLRenderer.last?.renderCalls.at(-1);
        const reorderedComposites = compositeMeshes(reorderedCall?.scene);
        expect(reorderedComposites[0]?.renderOrder).toBe(2 * LAYER_RENDER_ORDER_STRIDE);
        expect(objects[0]?.children[0]?.renderOrder).toBe(1 * LAYER_RENDER_ORDER_STRIDE);
        expect(projectedTransparentOrder(reorderedCall?.scene)).toEqual([
            objects[0]?.children[0],
            reorderedComposites[0]
        ]);
        expect(objects[1]?.parent?.position.z ?? 0).toBeGreaterThan(objects[0]?.parent?.position.z ?? 0);
        expect(plain).toBeDefined();
        // Turning 3D off restores the exact flat camera and z=0.
        scene.setView3D(false);
        scene.frame(3);
        const flatCamera = FakeWebGLRenderer.last?.renderCalls.at(-1)
            ?.camera;
        expect(flatCamera.position.toArray()).toEqual([0, 0, 1000]);
        expect(flatCamera.quaternion.toArray()).toEqual([0, 0, 0, 1]);
        expect(objects[0]?.parent?.position.z).toBe(0);
        expect(objects[1]?.parent?.position.z).toBe(0);
        expect(reorderedComposites[0]?.position.z).toBe(0);
        scene.dispose();
    });
    test('resizes refit and keep order; repeated remove/re-add cycles stay deterministic', () => {
        createdRenderers.length = 0;
        const { registry, objects } = makeOrderRegistry([0, 0, 0]);
        const scene = new Scene({
            canvas: makeCanvas(320, 180),
            analyzer: makeAnalyzer(),
            registry,
            autoStart: false
        });
        scene.addLayer({ type: 'layer-0', id: 'a' });
        scene.addLayer({ type: 'layer-1', id: 'b' });
        scene.addLayer({ type: 'layer-2', id: 'c' });
        scene.frame(1);
        scene.removeLayer('b');
        scene.addLayer({ type: 'layer-1', id: 'b' });
        expect(scene.layerIds).toEqual(['a', 'c', 'b']);
        scene.frame(2);
        expect(objects[0]?.children[0]?.renderOrder).toBe(1 * LAYER_RENDER_ORDER_STRIDE);
        expect(objects[2]?.children[0]?.renderOrder).toBe(2 * LAYER_RENDER_ORDER_STRIDE);
        expect(objects[3]?.children[0]?.renderOrder).toBe(3 * LAYER_RENDER_ORDER_STRIDE);
        scene.setView3D(true);
        scene.frame(3);
        const debugCamera = FakeWebGLRenderer.last?.renderCalls.at(-1)
            ?.camera;
        const beforeLeft = debugCamera.left;
        const beforeChange = debugCamera.projectionMatrix.clone();
        const canvas = scene.canvas;
        canvas.clientWidth = 640;
        canvas.clientHeight = 360;
        scene.resize();
        scene.frame(4);
        const resizedCamera = FakeWebGLRenderer.last?.renderCalls.at(-1)
            ?.camera;
        expect(resizedCamera.left).not.toBe(beforeLeft);
        expect(resizedCamera.projectionMatrix.equals(beforeChange)).toBe(false);
        scene.setView3D(false);
        scene.dispose();
        scene.setView3D(true);
        expect(scene.view3D.enabled).toBe(false);
    });
});
