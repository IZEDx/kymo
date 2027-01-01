import * as actualThree from 'three';
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test';
import { LayerRegistry } from '../core/layer.js';
import { muteOutlineColor, outlineBoxCorners, outlineSceneCorners } from '../core/outline.js';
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
    }
    setSize(width, height) {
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
            getExtension: () => null,
            getParameter: (parameter) => {
                if (parameter === 0x1f01)
                    return 'Fake GPU';
                return 'Fake Vendor';
            }
        };
    }
    setRenderTarget() { }
    clear() { }
    render(scene, camera) {
        this.renderCalls.push({ scene, camera });
    }
    dispose() { }
    forceContextLoss() { }
}
class FakeResizeObserver {
    observe() { }
    unobserve() { }
    disconnect() { }
}
function makeCanvas(width = 320, height = 180) {
    const listeners = new Map();
    const captured = new Set();
    const rect = {
        left: 10,
        top: 20,
        width: width * 2,
        height: height * 2,
        right: 10 + width * 2,
        bottom: 20 + height * 2
    };
    const canvas = {
        clientWidth: width,
        clientHeight: height,
        width: 300,
        height: 150,
        style: { cursor: '', touchAction: '' },
        getBoundingClientRect: () => ({ ...rect, x: rect.left, y: rect.top, toJSON: () => rect }),
        setPointerCapture: (pointerId) => {
            captured.add(pointerId);
        },
        releasePointerCapture: (pointerId) => {
            captured.delete(pointerId);
        },
        addEventListener(type, listener) {
            const set = listeners.get(type) ?? new Set();
            set.add(listener);
            listeners.set(type, set);
        },
        removeEventListener(type, listener) {
            listeners.get(type)?.delete(listener);
        },
        _emit(type, event) {
            for (const listener of [...(listeners.get(type) ?? [])]) {
                listener(event);
            }
        },
        _listeners: listeners,
        _captured: captured
    };
    return canvas;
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
function clientX(sceneX) {
    return 10 + sceneX * 2;
}
function clientY(sceneY) {
    return 20 + sceneY * 2;
}
function pointer(overrides = {}) {
    return {
        clientX: 0,
        clientY: 0,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        buttons: 0,
        shiftKey: false,
        ctrlKey: false,
        altKey: false,
        metaKey: false,
        cancelable: true,
        defaultPrevented: false,
        preventDefault() {
            this.defaultPrevented = true;
        },
        ...overrides
    };
}
function wheel(deltaY, overrides = {}) {
    return {
        deltaY,
        deltaMode: 0,
        cancelable: true,
        defaultPrevented: false,
        preventDefault() {
            this.defaultPrevented = true;
        },
        ...overrides
    };
}
const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
const originalResizeObserverDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver');
await mock.module('three', () => ({
    ...actualThree,
    WebGLRenderer: FakeWebGLRenderer
}));
const { Scene } = await import('./scene.js');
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
function makeScene(overrides = {}) {
    createdRenderers.length = 0;
    const canvas = makeCanvas();
    const scene = new Scene({
        canvas,
        analyzer: makeAnalyzer(),
        registry: makeRegistry(),
        autoStart: false,
        ...overrides
    });
    return { scene, canvas };
}
function lastCamera() {
    return FakeWebGLRenderer.last?.renderCalls.at(-1)?.camera;
}
function lastRenderedScene() {
    return FakeWebGLRenderer.last?.renderCalls.at(-1)?.scene;
}
function near(a, b, digits = 2) {
    expect(a).toBeCloseTo(b, digits);
}
function pointInCorners(hit, x, y) {
    const [a, b, c, d] = hit.corners;
    const cross = (p, q) => (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x);
    const signs = [cross(a, b), cross(b, c), cross(c, d), cross(d, a)].filter((value) => Math.abs(value) > 1e-6);
    return signs.every((value) => Math.sign(value) === Math.sign(signs[0] ?? 1));
}
describe('Scene view3D configuration and camera', () => {
    test('defaults to flat and restores the exact flat camera and z=0 when disabled', () => {
        const { scene } = makeScene();
        expect(scene.view3D).toEqual({
            enabled: false,
            angle: { yaw: -20, pitch: 28 },
            zoom: 1,
            rotate: true,
            zoomControl: true,
            rotateButton: ['left']
        });
        scene.addLayer({
            type: 'shape',
            id: 'a',
            outline: true,
            transform: { width: '25%', height: '25%', rotation: 20 }
        });
        scene.frame(1);
        const flatCamera = lastCamera();
        expect(flatCamera.position.toArray()).toEqual([0, 0, 1000]);
        expect(flatCamera.quaternion.toArray()).toEqual([0, 0, 0, 1]);
        expect([flatCamera.left, flatCamera.right, flatCamera.bottom, flatCamera.top]).toEqual([
            0, 320, 0, 180
        ]);
        const flatOutlines = scene.getOutlines();
        const flatCorners = flatOutlines[0]?.corners;
        const expectedCorners = outlineBoxCorners(160, 90, 80, 45, 20);
        flatCorners?.forEach((corner, index) => {
            expect(corner.x).toBeCloseTo(expectedCorners[index].x, 3);
            expect(corner.y).toBeCloseTo(expectedCorners[index].y, 3);
        });
        scene.setView3D(true);
        expect(scene.view3D.enabled).toBe(true);
        scene.frame(2);
        const threeDCamera = lastCamera();
        expect(threeDCamera.position.x).toBeLessThan(160);
        expect(threeDCamera.position.y).toBeGreaterThan(90);
        expect(threeDCamera.position.z).toBeGreaterThan(0);
        const threeDOutlines = scene.getOutlines();
        expect(threeDOutlines[0]?.corners).not.toEqual(flatCorners);
        const rig = lastRenderedScene().children.find((child) => child instanceof actualThree.Group && child.children.length > 0);
        expect(rig?.position.z).toBe(0);
        scene.setView3D(false);
        scene.frame(3);
        const restoredCamera = lastCamera();
        expect(restoredCamera.position.toArray()).toEqual([0, 0, 1000]);
        expect(restoredCamera.quaternion.toArray()).toEqual([0, 0, 0, 1]);
        expect(restoredCamera.left).toBe(0);
        expect(restoredCamera.right).toBe(320);
        expect(restoredCamera.top).toBe(180);
        expect(restoredCamera.bottom).toBe(0);
        const restoredRig = lastRenderedScene().children.find((child) => child instanceof actualThree.Group && child.children.length > 0);
        expect(restoredRig?.position.z).toBe(0);
        expect(scene.getOutlines()[0]?.corners).toEqual(flatCorners);
        scene.dispose();
    });
    test('engine constructor accepts view3D config and setView3D normalizes over defaults', () => {
        const { scene } = makeScene({
            view3D: { enabled: true, angle: { yaw: 45, pitch: 10 }, zoom: 2, rotate: false }
        });
        expect(scene.view3D).toEqual({
            enabled: true,
            angle: { yaw: 45, pitch: 10 },
            zoom: 2,
            rotate: false,
            zoomControl: true,
            rotateButton: ['left']
        });
        scene.setView3D({
            enabled: true,
            angle: { yaw: 190, pitch: 200 },
            zoom: 99,
            rotate: false,
            zoomControl: false,
            rotateButton: ['right']
        });
        expect(scene.view3D).toEqual({
            enabled: true,
            angle: { yaw: -170, pitch: 85 },
            zoom: 4,
            rotate: false,
            zoomControl: false,
            rotateButton: ['right']
        });
        scene.setView3D({ rotate: false });
        expect(scene.view3D.enabled).toBe(false);
        scene.setView3D(true);
        expect(scene.view3D.enabled).toBe(true);
        expect(scene.view3D.angle).toEqual({ yaw: -20, pitch: 28 });
        expect(scene.view3D.zoom).toBe(1);
        scene.dispose();
        scene.setView3D(true);
        expect(scene.view3D.enabled).toBe(true);
        scene.rotateView(10, 10);
        scene.zoomView(2);
        expect(scene.view3D.angle).toEqual({ yaw: -20, pitch: 28 });
        expect(scene.view3D.zoom).toBe(1);
    });
    test('rotateView wraps yaw, clamps pitch, ignores non-finite deltas and emits outlines/redraws', () => {
        const { scene } = makeScene({ view3D: true });
        scene.addLayer({
            type: 'shape',
            id: 'a',
            outline: true,
            transform: { width: '25%', height: '25%' }
        });
        const snapshots = [];
        scene.subscribeOutlines((outlines) => snapshots.push(outlines));
        scene.frame(1);
        const before = snapshots.length;
        const cornersBefore = scene.getOutlines()[0]?.corners;
        const renderCount = FakeWebGLRenderer.last?.renderCalls.length ?? 0;
        scene.rotateView(10, 5);
        expect(scene.view3D.angle).toEqual({ yaw: -10, pitch: 33 });
        expect(snapshots.length).toBeGreaterThan(before);
        expect(scene.getOutlines()[0]?.corners).not.toEqual(cornersBefore);
        expect(FakeWebGLRenderer.last?.renderCalls.length).toBeGreaterThan(renderCount);
        const snapshotsAfterRotate = snapshots.length;
        scene.rotateView(Number.NaN, 4);
        scene.rotateView(4, Number.POSITIVE_INFINITY);
        expect(scene.view3D.angle).toEqual({ yaw: -10, pitch: 33 });
        expect(snapshots.length).toBe(snapshotsAfterRotate);
        scene.rotateView(0, 1000);
        expect(scene.view3D.angle.pitch).toBe(85);
        scene.rotateView(0, -1000);
        expect(scene.view3D.angle.pitch).toBe(-85);
        scene.rotateView(200, 0);
        expect(scene.view3D.angle.yaw).toBe(-170);
        scene.rotateView(360, 0);
        expect(scene.view3D.angle.yaw).toBe(-170);
        scene.dispose();
    });
    test('zoomView clamps 0.25..4, ignores non-positive/non-finite factors and changes outlines', () => {
        const { scene } = makeScene({ view3D: true });
        scene.addLayer({
            type: 'shape',
            id: 'a',
            outline: true,
            transform: { width: '25%', height: '25%' }
        });
        const snapshots = [];
        scene.subscribeOutlines((outlines) => snapshots.push(outlines));
        scene.frame(1);
        const cornersBefore = scene.getOutlines()[0]?.corners;
        const count = snapshots.length;
        scene.zoomView(2);
        expect(scene.view3D.zoom).toBe(2);
        expect(scene.getOutlines()[0]?.corners).not.toEqual(cornersBefore);
        expect(snapshots.length).toBeGreaterThan(count);
        const zoomedCount = snapshots.length;
        scene.zoomView(Number.NaN);
        scene.zoomView(0);
        scene.zoomView(-2);
        expect(scene.view3D.zoom).toBe(2);
        expect(snapshots.length).toBe(zoomedCount);
        scene.zoomView(100);
        expect(scene.view3D.zoom).toBe(4);
        scene.zoomView(0.0001);
        expect(scene.view3D.zoom).toBe(0.25);
        scene.dispose();
    });
});
describe('Scene hit testing', () => {
    function addTwo(scene) {
        const bottom = scene.addLayer({
            type: 'shape',
            id: 'bottom',
            orderId: 0,
            transform: { width: '25%', height: '25%' }
        });
        const top = scene.addLayer({
            type: 'shape',
            id: 'top',
            orderId: 1,
            transform: { width: '12.5%', height: '12.5%' }
        });
        return { bottom, top };
    }
    test('hitTestAll returns all visible hits topmost first with local coordinates in flat mode', () => {
        const { scene } = makeScene();
        addTwo(scene);
        scene.addLayer({
            type: 'shape',
            id: 'hidden',
            orderId: 99,
            visible: false,
            transform: { width: '12.5%', height: '12.5%' }
        });
        scene.frame(1);
        const hits = scene.hitTestAll(160, 90);
        expect(hits.map((hit) => hit.id)).toEqual(['top', 'bottom']);
        expect(scene.hitTest(160, 90)?.id).toBe('top');
        const topHit = hits[0];
        expect(topHit).toMatchObject({
            id: 'top',
            type: 'shape',
            orderId: 1,
            width: 40,
            height: 22.5
        });
        near(topHit.u, 0.5, 5);
        near(topHit.v, 0.5, 5);
        near(topHit.localX, 20, 5);
        near(topHit.localY, 11.25, 5);
        expect(topHit.corners).toEqual([
            { x: 140, y: 78.75 },
            { x: 180, y: 78.75 },
            { x: 180, y: 101.25 },
            { x: 140, y: 101.25 }
        ]);
        const bottomOnly = scene.hitTestAll(130, 90);
        expect(bottomOnly.map((hit) => hit.id)).toEqual(['bottom']);
        near(bottomOnly[0].u, 10 / 80, 5);
        near(bottomOnly[0].v, 0.5, 5);
        expect(scene.hitTestAll(5, 5)).toEqual([]);
        expect(scene.hitTest(5, 5)).toBeNull();
        expect(scene.hitTest(Number.NaN, 5)).toBeNull();
        scene.dispose();
    });
    test('equal orderIds tie-break by higher registration sequence first', () => {
        const { scene } = makeScene();
        scene.addLayer({
            type: 'shape',
            id: 'first',
            orderId: 5,
            transform: { width: '25%', height: '25%' }
        });
        scene.addLayer({
            type: 'shape',
            id: 'second',
            orderId: 5,
            transform: { width: '25%', height: '25%' }
        });
        scene.frame(1);
        expect(scene.hitTestAll(160, 90).map((hit) => hit.id)).toEqual(['second', 'first']);
        scene.dispose();
    });
    test('handles rotated and mirrored layer boxes with affine u/v mapping', () => {
        const { scene } = makeScene();
        scene.addLayer({
            type: 'shape',
            id: 'rot',
            transform: { width: '50%', height: '50%', rotation: 90 }
        });
        scene.addLayer({
            type: 'shape',
            id: 'mirror',
            orderId: 5,
            transform: { width: '25%', height: '25%', mirror: true }
        });
        scene.frame(1);
        // 90-degree rotated 160x90 box around center (160,90) spans x 115..205, y 10..170.
        const rotatedHit = scene.hitTest(160, 30);
        expect(rotatedHit?.id).toBe('rot');
        const [tl, tr, br, bl] = rotatedHit.corners;
        near(tl.x, 205, 5);
        near(tl.y, 10, 5);
        near(tr.x, 205, 5);
        near(tr.y, 170, 5);
        near(br.x, 115, 5);
        near(br.y, 170, 5);
        near(bl.x, 115, 5);
        near(bl.y, 10, 5);
        near(rotatedHit.u, 20 / 160, 5);
        near(rotatedHit.v, 0.5, 5);
        // Points outside the rotated box miss.
        expect(scene.hitTest(110, 5)?.id).toBeUndefined();
        const mirror = scene.hitTestAll(160, 90).find((hit) => hit.id === 'mirror');
        expect(mirror).toBeDefined();
        expect(pointInCorners(mirror, 160, 90)).toBe(true);
        near(mirror.localX, mirror.width / 2, 5);
        near(mirror.localY, mirror.height / 2, 5);
        scene.dispose();
    });
    test('projects layer boxes through the 3D camera at each layer depth', () => {
        const { scene } = makeScene({ view3D: true });
        scene.addLayer({
            type: 'shape',
            id: 'bottom',
            orderId: 0,
            outline: true,
            transform: { width: '25%', height: '25%' }
        });
        scene.addLayer({
            type: 'shape',
            id: 'top',
            orderId: 1,
            outline: true,
            transform: { width: '25%', height: '25%' }
        });
        scene.frame(1);
        scene.setView3D({ enabled: true, angle: { yaw: -20, pitch: 28 } });
        const outlines = scene.getOutlines();
        const topOutline = outlines.find((entry) => entry.layerId === 'top');
        const bottomOutline = outlines.find((entry) => entry.layerId === 'bottom');
        expect(topOutline.corners).not.toEqual(bottomOutline.corners);
        const center = topOutline.corners.reduce((sum, corner) => ({ x: sum.x + corner.x / 4, y: sum.y + corner.y / 4 }), { x: 0, y: 0 });
        const hits = scene.hitTestAll(center.x, center.y);
        expect(hits[0]?.id).toBe('top');
        expect(hits.every((hit) => hit.corners.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y)))).toBe(true);
        // Projected corners are a parallelogram, so the center maps back to 0.5/0.5 local UV.
        const topHit = hits[0];
        near(topHit.u, 0.5, 2);
        near(topHit.v, 0.5, 2);
        // Rotating the view moves projected hits/outlines.
        const before = scene.getOutlines().map((entry) => [...entry.corners]);
        scene.rotateView(30, 0);
        expect(scene.getOutlines().map((entry) => [...entry.corners])).not.toEqual(before);
        scene.dispose();
    });
});
describe('Scene outlines in 3D', () => {
    test('includes projected corners, emits on orbit/zoom/resize and matches flat corners when disabled', () => {
        const { scene, canvas } = makeScene({ view3D: true });
        const snapshots = [];
        scene.subscribeOutlines((outlines) => snapshots.push(outlines));
        scene.addLayer({
            type: 'shape',
            id: 'a',
            outline: { style: 'corners', thickness: 4, color: '#ff0000' },
            transform: { width: '25%', height: '25%', rotation: 15 }
        });
        scene.frame(1);
        const initial = scene.getOutlines()[0];
        expect(initial.corners).toHaveLength(4);
        expect(initial).toMatchObject({
            layerId: 'a',
            style: 'corners',
            thickness: 4,
            color: 'rgba(255, 0, 0, 1.000)'
        });
        const initialCount = snapshots.length;
        scene.rotateView(15, -5);
        expect(snapshots.length).toBeGreaterThan(initialCount);
        const afterRotate = snapshots.length;
        scene.zoomView(1.5);
        expect(snapshots.length).toBeGreaterThan(afterRotate);
        const afterZoom = snapshots.length;
        canvas.clientWidth = 640;
        canvas.clientHeight = 360;
        scene.resize();
        expect(snapshots.length).toBeGreaterThan(afterZoom);
        scene.setView3D(false);
        const flatEntry = scene.getOutlines()[0];
        const flatCorners = outlineBoxCorners(flatEntry.centerX, flatEntry.centerY, flatEntry.width, flatEntry.height, flatEntry.rotation);
        flatEntry.corners.forEach((corner, index) => {
            expect(corner.x).toBeCloseTo(flatCorners[index].x, 3);
            expect(corner.y).toBeCloseTo(flatCorners[index].y, 3);
        });
        scene.dispose();
    });
    test('appends muted scene-bounds outlines per visible outlined layer only in 3D', () => {
        const { scene } = makeScene();
        const snapshots = [];
        const unsubscribe = scene.subscribeOutlines((outlines) => snapshots.push(outlines));
        const a = scene.addLayer({
            type: 'shape',
            id: 'a',
            outline: { style: 'corners', thickness: 4, color: '#ff0000' },
            transform: { width: '25%', height: '25%' }
        });
        const b = scene.addLayer({
            type: 'shape',
            id: 'b',
            outline: { style: 'dotted', thickness: 2, color: '#00ff00' },
            transform: { width: '25%', height: '25%' }
        });
        const hidden = scene.addLayer({
            type: 'shape',
            id: 'hidden',
            outline: true,
            visible: false,
            transform: { width: '10%', height: '10%' }
        });
        scene.addLayer({
            type: 'shape',
            id: 'plain',
            transform: { width: '10%', height: '10%' }
        });
        scene.frame(1);
        // Flat mode: only layer outlines, no scene entries.
        const flat = scene.getOutlines();
        expect(flat.map((entry) => entry.scope ?? 'layer')).toEqual(['layer', 'layer']);
        expect(flat.some((entry) => entry.scope === 'scene')).toBe(false);
        // 3D mode: layer entries first, then muted scene frames for each visible outlined layer.
        scene.setView3D(true);
        scene.frame(2);
        const threeD = scene.getOutlines();
        expect(threeD.map((entry) => `${entry.scope ?? 'layer'}:${entry.layerId}`)).toEqual([
            'layer:a',
            'layer:b',
            'scene:a',
            'scene:b'
        ]);
        const layerA = threeD[0];
        const sceneA = threeD[2];
        const layerB = threeD[1];
        const sceneB = threeD[3];
        expect(sceneA).toMatchObject({
            scope: 'scene',
            layerId: 'a',
            type: 'shape',
            centerX: 160,
            centerY: 90,
            width: 320,
            height: 180,
            rotation: 0,
            style: 'corners',
            thickness: 4,
            color: muteOutlineColor(layerA.color),
            resizeCursor: false,
            corners: outlineSceneCorners(320, 180)
        });
        expect(sceneA.color).not.toBe(layerA.color);
        expect(sceneA.color).toContain('0.400)');
        expect(sceneB).toMatchObject({
            scope: 'scene',
            layerId: 'b',
            style: 'dotted',
            thickness: 2,
            color: muteOutlineColor(layerB.color),
            resizeCursor: false
        });
        expect(sceneB.color).not.toBe(layerB.color);
        // Scene bounds corners stay the axis-aligned scene frame even while layer corners are projected.
        expect(sceneA.corners).toEqual(outlineSceneCorners(320, 180));
        expect(layerA.corners).not.toEqual(outlineSceneCorners(320, 180));
        // Hidden/no-outline layers produce no scene-bounds entries; toggles update the snapshot.
        hidden.setConfig({ visible: true });
        expect(scene
            .getOutlines()
            .filter((entry) => entry.scope === 'scene')
            .map((entry) => entry.layerId)).toEqual(['a', 'b', 'hidden']);
        hidden.setConfig({ visible: false });
        b.setConfig({ outline: false });
        const withoutB = scene.getOutlines();
        expect(withoutB.filter((entry) => entry.scope === 'scene').map((entry) => entry.layerId)).toEqual(['a']);
        a.setConfig({ outline: false });
        expect(scene.getOutlines().filter((entry) => entry.scope === 'scene')).toEqual([]);
        a.setConfig({ outline: true });
        expect(scene.getOutlines().filter((entry) => entry.scope === 'scene')).toHaveLength(1);
        // Disabling 3D removes scene bounds again and emits an updated snapshot.
        const countBeforeFlat = snapshots.length;
        scene.setView3D(false);
        expect(snapshots.length).toBeGreaterThan(countBeforeFlat);
        expect(scene.getOutlines().every((entry) => (entry.scope ?? 'layer') === 'layer')).toBe(true);
        expect(scene.getOutlines()).toHaveLength(1);
        unsubscribe();
        scene.dispose();
    });
});
describe('Scene layer pointer events and controls', () => {
    function setupTwo() {
        const { scene, canvas } = makeScene();
        scene.addLayer({
            type: 'shape',
            id: 'bottom',
            orderId: 0,
            transform: { width: '50%', height: '50%' }
        });
        scene.addLayer({
            type: 'shape',
            id: 'top',
            orderId: 1,
            transform: { width: '25%', height: '25%' }
        });
        scene.frame(1);
        const events = [];
        const unsubscribe = scene.subscribeLayerPointer((event) => events.push(event));
        return { scene, canvas, events, unsubscribe };
    }
    test('maps native coordinates to scene CSS pixels and emits hit stacks including misses', () => {
        const { scene, canvas, events, unsubscribe } = setupTwo();
        canvas._emit('pointermove', pointer({
            clientX: clientX(160),
            clientY: clientY(90),
            pointerType: 'pen',
            button: -1,
            buttons: 0,
            shiftKey: true,
            altKey: true
        }));
        expect(events.map((event) => event.type)).toEqual(['pointerenter', 'pointermove']);
        const enter = events[0];
        const move = events[1];
        expect(enter.layer?.id).toBe('top');
        expect(enter.hits.map((hit) => hit.id)).toEqual(['top', 'bottom']);
        expect(move.layer?.id).toBe('top');
        expect(move.hits.map((hit) => hit.id)).toEqual(['top', 'bottom']);
        expect(move.x).toBeCloseTo(160, 6);
        expect(move.y).toBeCloseTo(90, 6);
        expect(move.pointerType).toBe('pen');
        expect(move.shiftKey).toBe(true);
        expect(move.altKey).toBe(true);
        expect(move.originalEvent).toBeTruthy();
        // Same topmost layer: no extra enter/leave, only pointermove.
        canvas._emit('pointermove', pointer({ clientX: clientX(170), clientY: clientY(90) }));
        expect(events.at(-1)?.type).toBe('pointermove');
        expect(events).toHaveLength(3);
        // Move to bottom-only area: leave then enter with current pointer state, then move.
        events.length = 0;
        canvas._emit('pointermove', pointer({ clientX: clientX(90), clientY: clientY(90) }));
        expect(events.map((event) => event.type)).toEqual([
            'pointerleave',
            'pointerenter',
            'pointermove'
        ]);
        for (const event of events) {
            expect(event.layer?.id).toBe('bottom');
            expect(event.hits.map((hit) => hit.id)).toEqual(['bottom']);
        }
        // Move to background: leave with null/[] then a miss pointermove.
        events.length = 0;
        canvas._emit('pointermove', pointer({ clientX: clientX(5), clientY: clientY(5) }));
        expect(events.map((event) => event.type)).toEqual(['pointerleave', 'pointermove']);
        for (const event of events) {
            expect(event.layer).toBeNull();
            expect(event.hits).toEqual([]);
        }
        expect(scene.hitTestAll(5, 5)).toEqual([]);
        // pointerdown / pointerup / pointercancel mapping and payload snapshots.
        events.length = 0;
        canvas._emit('pointerdown', pointer({ clientX: clientX(160), clientY: clientY(90), button: 0, buttons: 1 }));
        expect(events.at(-1)?.type).toBe('pointerdown');
        expect(events.at(-1)?.hits.map((hit) => hit.id)).toEqual(['top', 'bottom']);
        canvas._emit('pointerup', pointer({ clientX: clientX(160), clientY: clientY(90), button: 0, buttons: 0 }));
        expect(events.at(-1)?.type).toBe('pointerup');
        const cancel = pointer({ clientX: clientX(90), clientY: clientY(90), pointerId: 7 });
        canvas._emit('pointercancel', cancel);
        const cancelEvent = events.at(-1);
        expect(cancelEvent.type).toBe('pointerup');
        expect(cancelEvent.layer?.id).toBe('bottom');
        expect(cancelEvent.originalEvent).toBe(cancel);
        // Canvas pointerleave clears hovered and fires leave once; second leave is silent.
        canvas._emit('pointermove', pointer({ clientX: clientX(90), clientY: clientY(90) }));
        events.length = 0;
        canvas._emit('pointerleave', pointer({ clientX: clientX(90), clientY: clientY(90) }));
        expect(events).toHaveLength(1);
        expect(events[0]).toMatchObject({ type: 'pointerleave', layer: null, hits: [] });
        canvas._emit('pointerleave', pointer({ clientX: clientX(90), clientY: clientY(90) }));
        expect(events).toHaveLength(1);
        unsubscribe();
        unsubscribe();
        events.length = 0;
        canvas._emit('pointermove', pointer({ clientX: clientX(160), clientY: clientY(90) }));
        expect(events).toEqual([]);
        scene.dispose();
    });
    test('emits pointer events in 3D at projected hit locations', () => {
        const { scene, canvas, events } = setupTwo();
        scene.addLayer({
            type: 'shape',
            id: 'temp',
            orderId: 2,
            outline: true,
            transform: { width: '25%', height: '25%' }
        });
        scene.frame(2);
        scene.setView3D({ enabled: true, angle: { yaw: -25, pitch: 30 } });
        const top = scene.getOutlines().find((entry) => entry.layerId === 'temp')?.corners;
        expect(top).toBeDefined();
        const center = top.reduce((sum, corner) => ({ x: sum.x + corner.x / 4, y: sum.y + corner.y / 4 }), { x: 0, y: 0 });
        // Convert scene coordinates back to client coordinates using the same rect scale.
        canvas._emit('pointermove', pointer({ clientX: clientX(center.x), clientY: clientY(center.y) }));
        const move = events.at(-1);
        expect(move.type).toBe('pointermove');
        expect(move.layer?.id).toBe('temp');
        expect(move.layer?.corners).toEqual(top);
        const first = move.hits.find((hit) => hit.id === 'temp');
        near(first.u, 0.5, 2);
        near(first.v, 0.5, 2);
        scene.dispose();
    });
    test('cursor and touch-action track enabled/rotate/zoomControl and dragging', () => {
        const { scene, canvas } = makeScene();
        expect(canvas.style.cursor).toBe('default');
        expect(canvas.style.touchAction).toBe('');
        scene.setView3D({ enabled: true });
        expect(canvas.style.cursor).toBe('grab');
        expect(canvas.style.touchAction).toBe('none');
        scene.setView3D({ enabled: true, rotate: false });
        expect(canvas.style.cursor).toBe('zoom-in');
        expect(canvas.style.touchAction).toBe('none');
        scene.setView3D({ enabled: true, rotate: false, zoomControl: false });
        expect(canvas.style.cursor).toBe('default');
        expect(canvas.style.touchAction).toBe('');
        scene.setView3D({ enabled: true, rotate: true, zoomControl: false });
        expect(canvas.style.cursor).toBe('grab');
        expect(canvas.style.touchAction).toBe('none');
        canvas._emit('pointerdown', pointer({ clientX: clientX(160), clientY: clientY(90), button: 0 }));
        expect(canvas.style.cursor).toBe('grabbing');
        expect(canvas._captured.has(1)).toBe(true);
        canvas._emit('pointerup', pointer({ clientX: clientX(160), clientY: clientY(90), button: 0 }));
        expect(canvas.style.cursor).toBe('grab');
        expect(canvas._captured.has(1)).toBe(false);
        // Disabling 3D during drag ends it and resets chrome.
        canvas._emit('pointerdown', pointer({ clientX: clientX(160), clientY: clientY(90), button: 0 }));
        expect(canvas.style.cursor).toBe('grabbing');
        scene.setView3D(false);
        expect(canvas.style.cursor).toBe('default');
        expect(canvas.style.touchAction).toBe('');
        expect(canvas._captured.has(1)).toBe(false);
        scene.dispose();
        expect(canvas.style.cursor).toBe('default');
        expect(canvas.style.touchAction).toBe('');
    });
    test('drag rotates only when 3D enabled with matching rotateButton and still emits pointer events', () => {
        const { scene, canvas, events } = setupTwo();
        // Flat mode never rotates.
        canvas._emit('pointerdown', pointer({ clientX: clientX(160), clientY: clientY(90), button: 0 }));
        canvas._emit('pointermove', pointer({ clientX: clientX(180), clientY: clientY(100), button: -1, buttons: 1 }));
        canvas._emit('pointerup', pointer({ clientX: clientX(180), clientY: clientY(100), button: 0 }));
        expect(scene.view3D.angle).toEqual({ yaw: -20, pitch: 28 });
        scene.setView3D({ enabled: true, rotateButton: 'middle' });
        canvas._emit('pointerleave', pointer());
        events.length = 0;
        canvas._emit('pointermove', pointer({ clientX: clientX(160), clientY: clientY(90), button: -1 }));
        events.length = 0;
        // Wrong button does not start a drag.
        canvas._emit('pointerdown', pointer({ clientX: clientX(160), clientY: clientY(90), button: 0, buttons: 1 }));
        canvas._emit('pointermove', pointer({ clientX: clientX(190), clientY: clientY(100), button: -1, buttons: 1 }));
        canvas._emit('pointerup', pointer({ clientX: clientX(190), clientY: clientY(100), button: 0 }));
        expect(scene.view3D.angle).toEqual({ yaw: -20, pitch: 28 });
        expect(events.map((event) => event.type)).toEqual([
            'pointerdown',
            'pointermove',
            'pointerup'
        ]);
        // Middle button drags: 30px -> 9deg yaw, 10px -> 3deg pitch, events still emitted.
        events.length = 0;
        const down = pointer({
            clientX: clientX(160),
            clientY: clientY(90),
            button: 1,
            buttons: 4,
            pointerId: 3
        });
        canvas._emit('pointerdown', down);
        expect(canvas.style.cursor).toBe('grabbing');
        expect(canvas._captured.has(3)).toBe(true);
        const move = pointer({
            clientX: clientX(160) + 30,
            clientY: clientY(90) + 10,
            button: -1,
            buttons: 4,
            pointerId: 3
        });
        canvas._emit('pointermove', move);
        expect(move.defaultPrevented).toBe(true);
        expect(scene.view3D.angle.yaw).toBeCloseTo(-11, 6);
        expect(scene.view3D.angle.pitch).toBeCloseTo(31, 6);
        expect(events.map((event) => event.type)).toEqual(['pointerdown', 'pointermove']);
        canvas._emit('pointerup', pointer({
            clientX: clientX(160) + 30,
            clientY: clientY(90) + 10,
            button: 1,
            pointerId: 3
        }));
        expect(canvas._captured.has(3)).toBe(false);
        // Config only includes middle; without left the base 3D cursor is zoom-in rather than grab.
        expect(canvas.style.cursor).toBe('zoom-in');
        // pointercancel ends the drag too.
        canvas._emit('pointerdown', pointer({ clientX: clientX(160), clientY: clientY(90), button: 1, pointerId: 4 }));
        expect(canvas._captured.has(4)).toBe(true);
        canvas._emit('pointercancel', pointer({ clientX: clientX(160), clientY: clientY(90), button: 1, pointerId: 4 }));
        expect(canvas._captured.has(4)).toBe(false);
        expect(canvas.style.cursor).toBe('zoom-in');
        // rotate false disables drag; zoomControl-only leaves cursor zoom-in.
        scene.setView3D({ enabled: true, rotate: false, zoomControl: true });
        const before = scene.view3D.angle;
        canvas._emit('pointerdown', pointer({ clientX: clientX(160), clientY: clientY(90), button: 0 }));
        canvas._emit('pointermove', pointer({ clientX: clientX(190), clientY: clientY(100), button: -1, buttons: 1 }));
        expect(scene.view3D.angle).toEqual(before);
        expect(canvas.style.cursor).toBe('zoom-in');
        scene.dispose();
    });
    test('wheel zooms and preventDefaults only when 3D is enabled with zoomControl on', () => {
        const { scene, canvas } = makeScene();
        const flatWheel = wheel(-100);
        canvas._emit('wheel', flatWheel);
        expect(flatWheel.defaultPrevented).toBe(false);
        expect(scene.view3D.zoom).toBe(1);
        scene.setView3D({ enabled: true, zoomControl: false });
        const disabledWheel = wheel(-100);
        canvas._emit('wheel', disabledWheel);
        expect(disabledWheel.defaultPrevented).toBe(false);
        expect(scene.view3D.zoom).toBe(1);
        scene.setView3D({ enabled: true, zoomControl: true });
        const zoomIn = wheel(-100);
        canvas._emit('wheel', zoomIn);
        expect(zoomIn.defaultPrevented).toBe(true);
        expect(scene.view3D.zoom).toBeCloseTo(Math.exp(0.15), 6);
        // deltaMode lines normalize by 16.
        const lines = wheel(-10, { deltaMode: 1 });
        canvas._emit('wheel', lines);
        expect(lines.defaultPrevented).toBe(true);
        expect(scene.view3D.zoom).toBeCloseTo(Math.exp(0.15) * Math.exp(0.24), 5);
        // Zoom clamps to 4 and 0.25 across repeated wheels.
        for (let i = 0; i < 20; i += 1)
            canvas._emit('wheel', wheel(-1000));
        expect(scene.view3D.zoom).toBe(4);
        for (let i = 0; i < 40; i += 1)
            canvas._emit('wheel', wheel(1000));
        expect(scene.view3D.zoom).toBe(0.25);
        scene.dispose();
    });
    test('dispose removes engine canvas listeners', () => {
        const { scene, canvas, events } = setupTwo();
        scene.dispose();
        expect(canvas._listeners.get('pointerdown')?.size ?? 0).toBe(0);
        expect(canvas._listeners.get('pointermove')?.size ?? 0).toBe(0);
        expect(canvas._listeners.get('pointerup')?.size ?? 0).toBe(0);
        expect(canvas._listeners.get('pointercancel')?.size ?? 0).toBe(0);
        expect(canvas._listeners.get('pointerleave')?.size ?? 0).toBe(0);
        expect(canvas._listeners.get('wheel')?.size ?? 0).toBe(0);
        events.length = 0;
        canvas._emit('pointermove', pointer({ clientX: clientX(160), clientY: clientY(90) }));
        expect(events).toEqual([]);
        expect(scene.hitTestAll(160, 90)).toEqual([]);
    });
});
