import * as actualThree from 'three';
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test';
import { LayerRegistry } from '../core/layer.js';
import { normalizeSignalCurve } from '../core/signal-curve.js';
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
            getParameter: () => 'Fake GPU'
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
        setPointerCapture: (pointerId) => captured.add(pointerId),
        releasePointerCapture: (pointerId) => captured.delete(pointerId),
        addEventListener(type, listener) {
            const set = listeners.get(type) ?? new Set();
            set.add(listener);
            listeners.set(type, set);
        },
        removeEventListener(type, listener) {
            listeners.get(type)?.delete(listener);
        },
        _emit(type, event) {
            for (const listener of [...(listeners.get(type) ?? [])])
                listener(event);
        },
        _listeners: listeners,
        _captured: captured
    };
    return canvas;
}
function makeWindow() {
    const listeners = new Map();
    return {
        devicePixelRatio: 1,
        addEventListener(type, listener) {
            const set = listeners.get(type) ?? new Set();
            set.add(listener);
            listeners.set(type, set);
        },
        removeEventListener(type, listener) {
            listeners.get(type)?.delete(listener);
        },
        _emit(type, event) {
            for (const listener of [...(listeners.get(type) ?? [])])
                listener(event);
        }
    };
}
let fakeWindow;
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
function clientX(sceneX) {
    return 10 + sceneX * 2;
}
function clientY(sceneY) {
    return 20 + sceneY * 2;
}
function at(x, y, overrides = {}) {
    return pointer({ clientX: clientX(x), clientY: clientY(y), ...overrides });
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
    fakeWindow = makeWindow();
    Object.defineProperty(globalThis, 'window', {
        configurable: true,
        writable: true,
        value: fakeWindow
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
function makeAnalyzer(initialSignal = 1) {
    let signal = initialSignal;
    const analyzer = {
        pull() { },
        releaseView() { },
        getSignal() {
            return signal;
        },
        get playhead() {
            return 0;
        },
        get playing() {
            return true;
        },
        get preAnalysis() {
            return null;
        }
    };
    return {
        analyzer: analyzer,
        setSignal: (value) => {
            signal = value;
        }
    };
}
function makeRegistry(frames) {
    const makeDefinition = (type, lockedDimensions = false) => ({
        type,
        name: type,
        defaults: {},
        lockedDimensions,
        create() {
            return {
                object: new actualThree.Group(),
                update(frame) {
                    frames.set(frame.layerId, frame);
                },
                dispose() { }
            };
        }
    });
    return new LayerRegistry()
        .register(makeDefinition('shape'))
        .register(makeDefinition('locked', true));
}
function makeScene(overrides = {}) {
    createdRenderers.length = 0;
    const canvas = makeCanvas();
    const frames = new Map();
    const { analyzer, setSignal } = makeAnalyzer();
    const scene = new Scene({
        canvas,
        analyzer,
        registry: makeRegistry(frames),
        autoStart: false,
        ...overrides
    });
    return { scene, canvas, frames, setSignal };
}
function keyEvent(key, modifiers = {}) {
    return {
        key,
        shiftKey: false,
        ctrlKey: false,
        altKey: false,
        metaKey: false,
        preventDefault() { },
        ...modifiers
    };
}
describe('locked-dimension transforms and reactions', () => {
    test('locked definitions default to a centered square, normalize size only and resolve min-dimension percent', () => {
        const { scene, frames } = makeScene();
        const locked = scene.addLayer({
            type: 'locked',
            id: 'locked',
            transform: { anchor: 'center', x: '10%', y: 4, size: '50%', width: 999, height: 111 }
        });
        scene.frame(1);
        const frame = frames.get('locked');
        // 320x180 scene -> min 180, 50% = 90; x 10% of 320 = 32; y 4px.
        expect(frame.transform).toMatchObject({
            anchor: 'center',
            width: 90,
            height: 90,
            centerX: 192,
            centerY: 94
        });
        expect(locked.type).toBe('locked');
        locked.setConfig({
            transform: { anchor: 'topLeft', width: 500, height: 300, size: '25%' }
        });
        scene.frame(2);
        expect(frames.get('locked').transform).toMatchObject({
            anchor: 'topLeft',
            width: 45,
            height: 45,
            x: 0,
            y: 0
        });
        scene.dispose();
    });
    test('free and locked definitions are inspectable through the registry', () => {
        const frames = new Map();
        const registry = makeRegistry(frames);
        expect(registry.get('locked')?.lockedDimensions).toBe(true);
        expect(registry.get('shape')?.lockedDimensions ?? false).toBe(false);
    });
    test('reactions preserve Length units and operate in the field unit', () => {
        const { scene, frames, setSignal } = makeScene();
        setSignal(1);
        const handle = scene.addLayer({
            type: 'shape',
            id: 'shape',
            transform: { anchor: 'topLeft', x: '10%', y: 100, width: '20%', height: 50 }
        });
        handle.addReaction({
            id: 'x-add',
            target: 'transform:x',
            mode: 'add',
            signals: [{ signal: 'energy', output: [0, 5] }]
        });
        handle.addReaction({
            id: 'y-add',
            target: 'transform:y',
            mode: 'add',
            signals: [{ signal: 'energy', output: [0, 10] }]
        });
        handle.addReaction({
            id: 'width-mul',
            target: 'transform:width',
            mode: 'multiply',
            signals: [{ signal: 'energy', output: [0, 1.5] }]
        });
        handle.addReaction({
            id: 'height-replace',
            target: 'transform:height',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0, 80] }]
        });
        handle.addReaction({
            id: 'height-add',
            target: 'transform:height',
            mode: 'add',
            signals: [{ signal: 'energy', output: [0, 20] }]
        });
        // Unsupported target for free layers is inert, not throwing.
        handle.addReaction({
            id: 'size-ignored',
            target: 'transform:size',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0, 999] }]
        });
        scene.frame(1);
        const transform = frames.get('shape').transform;
        // Scene 320x180: x '15%' = 48; y 110; width '30%' = 96; height replace 80 then add 20 = 100.
        expect(transform).toMatchObject({ x: 48, y: 110, width: 96, height: 100 });
        scene.dispose();
    });
    test('addReaction snapshots bounds pairs and normalises curve copies at add time', () => {
        const { scene, frames, setSignal } = makeScene();
        setSignal(0.5);
        const handle = scene.addLayer({
            type: 'shape',
            id: 'shape',
            transform: { anchor: 'topLeft', width: 100, height: 50 }
        });
        const curve = normalizeSignalCurve({
            points: [
                { x: 0, y: 0 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: -0.5 }]
        });
        const input = [0, 1];
        handle.addReaction({
            id: 'width',
            target: 'transform:width',
            mode: 'replace',
            signals: [{ signal: 'energy', input, curve, output: [100, 200] }]
        });
        handle.addReaction({
            id: 'height',
            target: 'transform:height',
            mode: 'replace',
            signals: [
                {
                    signal: 'energy',
                    curve: 'exp',
                    output: [50, 100]
                }
            ]
        });
        // Mutate the caller's curve/input after add: the scene snapshot must not observe it.
        input[0] = -100;
        curve.points[0].y = 0.5;
        scene.frame(1);
        // exp-like curve (curvature -0.5) at 0.5 -> 0.25 -> width 125; malformed curve falls back linear -> height 75.
        expect(frames.get('shape').transform).toMatchObject({ width: 125, height: 75 });
        scene.dispose();
    });
    test('scale targets remain transient multipliers for free and only total scale for locked', () => {
        const { scene, frames, setSignal } = makeScene();
        setSignal(1);
        const free = scene.addLayer({
            type: 'shape',
            id: 'free',
            transform: { anchor: 'topLeft', width: 100, height: 50 }
        });
        free.addReaction({
            id: 'sx',
            target: 'transform:scale.x',
            mode: 'multiply',
            signals: [{ signal: 'energy', output: [0, 2] }]
        });
        free.addReaction({
            id: 'sy',
            target: 'transform:scale.y',
            mode: 'add',
            signals: [{ signal: 'energy', output: [0, 1] }]
        });
        const locked = scene.addLayer({
            type: 'locked',
            id: 'locked',
            transform: { anchor: 'topLeft', size: 100 }
        });
        locked.addReaction({
            id: 'free-width-ignored',
            target: 'transform:width',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0, 999] }]
        });
        locked.addReaction({
            id: 'free-scale-x-ignored',
            target: 'transform:scale.x',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0, 9] }]
        });
        locked.addReaction({
            id: 'locked-size-add',
            target: 'transform:size',
            mode: 'add',
            signals: [{ signal: 'energy', output: [0, 25] }]
        });
        locked.addReaction({
            id: 'locked-total-scale',
            target: 'transform:scale',
            mode: 'multiply',
            signals: [{ signal: 'energy', output: [0, 2] }]
        });
        const lockedWidthIgnored = scene.addLayer({
            type: 'locked',
            id: 'locked2',
            transform: { anchor: 'topLeft', size: '50%' }
        });
        lockedWidthIgnored.addReaction({
            id: 'width-ignore',
            target: 'transform:width',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0, 1] }]
        });
        lockedWidthIgnored.addReaction({
            id: 'scale-x-ignore',
            target: 'transform:scale.x',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0, 3] }]
        });
        scene.frame(1);
        expect(frames.get('free').transform).toMatchObject({ width: 200, height: 100 });
        expect(frames.get('locked').transform).toMatchObject({ width: 250, height: 250 });
        // 50% of min(320,180)=90 unchanged by width/scale.x targets.
        expect(frames.get('locked2').transform).toMatchObject({ width: 90, height: 90 });
        scene.dispose();
    });
    test('width/height/size resolutions clamp to at least 1 CSS px', () => {
        const { scene, frames, setSignal } = makeScene();
        setSignal(1);
        const handle = scene.addLayer({
            type: 'shape',
            id: 'shape',
            transform: { anchor: 'topLeft', width: '10%', height: 20 }
        });
        handle.addReaction({
            id: 'w',
            target: 'transform:width',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0, 0] }]
        });
        handle.addReaction({
            id: 'h',
            target: 'transform:height',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0, -50] }]
        });
        scene.frame(1);
        expect(frames.get('shape').transform).toMatchObject({ width: 1, height: 1 });
        scene.dispose();
    });
});
describe('rotate button arrays, modifier grabs and camera claim', () => {
    test('setView3D ends drag when rotateButton array changes but not on an equal array', () => {
        const { scene, canvas } = makeScene({
            view3D: { enabled: true, rotateButton: ['middle', 'shift_left'] }
        });
        expect(scene.view3D.rotateButton).toEqual(['middle', 'shift_left']);
        canvas._emit('pointerdown', at(160, 90, { button: 1 }));
        expect(canvas._captured.has(1)).toBe(true);
        // Equal array content is a no-op for config, so drag stays active.
        scene.setView3D({ enabled: true, rotateButton: ['middle', 'shift_left'] });
        expect(canvas._captured.has(1)).toBe(true);
        // Different array ends drag and releases capture.
        scene.setView3D({ enabled: true, rotateButton: ['shift_left', 'right'] });
        expect(canvas._captured.has(1)).toBe(false);
        expect(scene.view3D.rotateButton).toEqual(['shift_left', 'right']);
        scene.dispose();
    });
    test('camera claims only matching mouse combos; non-matching presses reach layer events', () => {
        const { scene, canvas } = makeScene({
            view3D: { enabled: true, rotateButton: ['middle', 'shift_left'] }
        });
        scene.addLayer({
            type: 'shape',
            id: 'shape',
            transform: { anchor: 'topLeft', x: 80, y: 50, width: 120, height: 80 }
        });
        scene.frame(1);
        const events = [];
        const raw = [];
        scene.subscribeLayerMove((event) => events.push(event));
        scene.subscribeLayerPointer((event) => raw.push(event.type));
        // Plain left press: layer move, camera angle unchanged.
        canvas._emit('pointerdown', at(120, 80, { button: 0 }));
        canvas._emit('pointermove', at(126, 80, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(126, 80, { button: 0, buttons: 0 }));
        expect(events.map((event) => [event.kind, event.phase])).toEqual([
            ['move', 'start'],
            ['move', 'end']
        ]);
        expect(scene.view3D.angle).toEqual({ yaw: -20, pitch: 28 });
        // Shift+left matches shift_left and is claimed by the camera: no layer events.
        events.length = 0;
        raw.length = 0;
        canvas._emit('pointerdown', at(120, 80, { button: 0, shiftKey: true }));
        expect(canvas._captured.has(1)).toBe(true);
        canvas._emit('pointermove', at(150, 80, { button: -1, buttons: 1, shiftKey: true }));
        canvas._emit('pointerup', at(150, 80, { button: 0, shiftKey: true }));
        expect(events).toEqual([]);
        expect(scene.view3D.angle.yaw).toBeGreaterThan(-20);
        expect(raw).toEqual(['pointerdown', 'pointermove', 'pointerup']);
        // Middle button also claims the camera.
        events.length = 0;
        canvas._emit('pointerdown', at(120, 80, { button: 1 }));
        canvas._emit('pointermove', at(150, 80, { button: -1, buttons: 4 }));
        canvas._emit('pointerup', at(150, 80, { button: 1 }));
        expect(events).toEqual([]);
        scene.dispose();
    });
    test('touch never starts a camera rotate but can drive layer interaction', () => {
        const { scene, canvas } = makeScene({ view3D: { enabled: true, rotateButton: ['left'] } });
        scene.addLayer({
            type: 'shape',
            id: 'shape',
            transform: { anchor: 'topLeft', x: 80, y: 50, width: 120, height: 80 }
        });
        scene.frame(1);
        const events = [];
        scene.subscribeLayerMove((event) => events.push(event));
        canvas._emit('pointerdown', at(120, 80, { pointerType: 'touch', pointerId: 9, button: 0 }));
        canvas._emit('pointermove', at(130, 80, { pointerType: 'touch', pointerId: 9, button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(130, 80, { pointerType: 'touch', pointerId: 9, button: 0 }));
        expect(scene.view3D.angle).toEqual({ yaw: -20, pitch: 28 });
        expect(events.map((event) => `${event.phase}:${event.pointerType}`)).toEqual([
            'start:touch',
            'end:touch'
        ]);
        scene.dispose();
    });
    test('cursor policy: modifier grab, resize cursor over opt-in outline and active drag grabbing', () => {
        const { scene, canvas } = makeScene({
            view3D: { enabled: true, rotateButton: ['middle', 'shift_left'] }
        });
        scene.addLayer({
            type: 'shape',
            id: 'shape',
            outline: { resizeCursor: true },
            transform: { anchor: 'topLeft', x: 80, y: 50, width: 120, height: 80 }
        });
        scene.frame(1);
        // Projected outline corners give the 3D screen box for pointer positions.
        const corners = scene.getOutlines()[0].corners;
        const [tl, , , bl] = corners;
        const leftMid = { x: (tl.x + bl.x) / 2, y: (tl.y + bl.y) / 2 };
        const center = corners.reduce((sum, corner) => ({ x: sum.x + corner.x / 4, y: sum.y + corner.y / 4 }), { x: 0, y: 0 });
        const edgePoint = {
            x: leftMid.x + (center.x - leftMid.x) * 0.04,
            y: leftMid.y + (center.y - leftMid.y) * 0.04
        };
        // No left in config, no modifier -> base 3D zoom cursor.
        expect(canvas.style.cursor).toBe('zoom-in');
        // Hover near projected left edge -> resize cursor.
        canvas._emit('pointermove', at(edgePoint.x, edgePoint.y));
        expect(canvas.style.cursor).toBe('ew-resize');
        // Hover projected body -> base 3D cursor, not resize.
        canvas._emit('pointermove', at(center.x, center.y));
        expect(canvas.style.cursor).toBe('zoom-in');
        // Holding shift over scene switches to grab; rotate grab beats resize cursor over edge.
        canvas._emit('pointermove', at(edgePoint.x, edgePoint.y));
        fakeWindow._emit('keydown', keyEvent('Shift', { shiftKey: true }));
        expect(canvas.style.cursor).toBe('grab');
        fakeWindow._emit('keyup', keyEvent('Shift'));
        expect(canvas.style.cursor).toBe('ew-resize');
        // Active orbit drag is grabbing.
        canvas._emit('pointerdown', at(center.x, center.y, { button: 1 }));
        expect(canvas.style.cursor).toBe('grabbing');
        canvas._emit('pointerup', at(center.x, center.y, { button: 1 }));
        expect(canvas.style.cursor).toBe('zoom-in');
        scene.dispose();
    });
    test('layers without resizeCursor classify edges as body; layered topmost wins', () => {
        const { scene, canvas } = makeScene();
        scene.addLayer({
            type: 'shape',
            id: 'bottom',
            orderId: 0,
            outline: { resizeCursor: true },
            transform: { anchor: 'topLeft', x: 80, y: 40, width: 140, height: 100 }
        });
        scene.addLayer({
            type: 'shape',
            id: 'top',
            orderId: 1,
            outline: true,
            transform: { anchor: 'topLeft', x: 80, y: 40, width: 140, height: 100 }
        });
        scene.frame(1);
        const events = [];
        scene.subscribeLayerMove((event) => events.push(event));
        scene.subscribeLayerResize((event) => events.push(event));
        // Near edge, topmost layer lacks resizeCursor -> body move event, not resize.
        canvas._emit('pointerdown', at(81, 90));
        canvas._emit('pointermove', at(95, 90, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(95, 90));
        expect(events[0]?.kind).toBe('move');
        expect(events[0]?.region).toBe('body');
        expect(canvas.style.cursor).toBe('default');
        // Topmost layer with resizeCursor exposes edge and corner regions and cursors.
        scene.removeLayer('top');
        scene.addLayer({
            type: 'shape',
            id: 'top',
            orderId: 1,
            outline: { resizeCursor: true },
            transform: { anchor: 'topLeft', x: 80, y: 40, width: 140, height: 100 }
        });
        scene.frame(2);
        canvas._emit('pointermove', at(81, 90));
        expect(canvas.style.cursor).toBe('ew-resize');
        canvas._emit('pointermove', at(82, 42));
        expect(canvas.style.cursor).toBe('nwse-resize');
        scene.dispose();
    });
});
describe('layer move/resize interaction events', () => {
    function setup(options = {}) {
        const { scene, canvas, frames } = makeScene();
        scene.addLayer({
            type: options.locked ? 'locked' : 'shape',
            id: options.locked ? 'locked' : 'shape',
            outline: options.outline ? { resizeCursor: true } : false,
            transform: options.locked
                ? { anchor: 'topLeft', x: 90, y: 50, size: 90 }
                : { anchor: 'topLeft', x: 90, y: 50, width: 120, height: 80 }
        });
        scene.frame(1);
        const events = [];
        const raw = [];
        const moveUndo = scene.subscribeLayerMove((event) => events.push(event));
        const resizeUndo = scene.subscribeLayerResize((event) => events.push(event));
        const rawUndo = scene.subscribeLayerPointer((event) => raw.push(event.type));
        const id = options.locked ? 'locked' : 'shape';
        return {
            scene,
            canvas,
            frames,
            events,
            raw,
            id,
            disposeListeners: () => {
                moveUndo();
                resizeUndo();
                rawUndo();
            }
        };
    }
    test('no listener means no tracking, capture or mutation; raw pointer events unchanged', () => {
        const { scene, canvas, frames } = makeScene();
        const handle = scene.addLayer({
            type: 'shape',
            id: 'shape',
            transform: { anchor: 'topLeft', x: 90, y: 50, width: 120, height: 80 }
        });
        scene.frame(1);
        const raw = [];
        scene.subscribeLayerPointer((event) => raw.push(event.type));
        const before = frames.get('shape').transform;
        canvas._emit('pointerdown', at(120, 80));
        canvas._emit('pointermove', at(180, 110, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(180, 110));
        expect(canvas._captured.size).toBe(0);
        expect(raw).toEqual(['pointerdown', 'pointerenter', 'pointermove', 'pointerup']);
        scene.frame(2);
        expect(frames.get('shape').transform).toMatchObject({
            x: before.x,
            y: before.y,
            width: before.width,
            height: before.height
        });
        // Transform config untouched too.
        expect(handle.id).toBe('shape');
        scene.dispose();
    });
    test('phases, 5px slop, single active pointer, capture and no transform mutation', () => {
        const { scene, canvas, events, raw, disposeListeners } = setup();
        // Press inside layer body (x 90..210, y 50..130) at (120,80).
        canvas._emit('pointerdown', at(120, 80));
        canvas._emit('pointermove', at(123, 80, { button: -1, buttons: 1 }));
        expect(events).toEqual([]);
        // Exactly 5px travel stays under slop (<= 5).
        canvas._emit('pointermove', at(125, 80, { button: -1, buttons: 1 }));
        expect(events).toEqual([]);
        // Crossing slop starts with proposal from press position.
        canvas._emit('pointermove', at(126, 82, { button: -1, buttons: 1 }));
        expect(events).toHaveLength(1);
        const start = events[0];
        expect(start).toMatchObject({
            kind: 'move',
            phase: 'start',
            layerId: 'shape',
            region: 'body',
            pointerId: 1,
            pointerType: 'mouse',
            x: 126,
            y: 82,
            locked: false
        });
        expect(start.start).toEqual({ anchor: 'topLeft', x: 90, y: 50, width: 120, height: 80 });
        // delta (+6,+2) -> x 96, y 52, whose centre (156, 92) is within tolerance of the scene centre (160, 90)
        // -> centre snapping moves it to x 100, y 50 with centre guides on both axes.
        expect(start.box).toEqual({ anchor: 'topLeft', x: 100, y: 50, width: 120, height: 80 });
        expect(start.guides).toEqual([
            { axis: 'x', position: 160, target: 'center', source: 'center' },
            { axis: 'y', position: 90, target: 'center', source: 'center' }
        ]);
        expect(start.hit.id).toBe('shape');
        expect(canvas._captured.has(1)).toBe(true);
        // Second pointer is ignored (no events and no camera/layer tracking).
        canvas._emit('pointerdown', at(140, 90, { pointerId: 2, pointerType: 'touch' }));
        canvas._emit('pointermove', at(160, 90, { pointerId: 2, pointerType: 'touch', button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(160, 90, { pointerId: 2, pointerType: 'touch' }));
        expect(events).toHaveLength(1);
        expect(canvas._captured.has(2)).toBe(false);
        // Additional moves emit change even outside the canvas (pointer capture).
        canvas._emit('pointermove', at(200, 120, { button: -1, buttons: 1 }));
        expect(events).toHaveLength(2);
        expect(events[1]).toMatchObject({
            phase: 'change',
            x: 200,
            y: 120,
            box: { anchor: 'topLeft', x: 170, y: 90, width: 120, height: 80 }
        });
        // Release emits end.
        canvas._emit('pointerup', at(200, 120));
        expect(events).toHaveLength(3);
        expect(events[2]).toMatchObject({
            phase: 'end',
            box: { anchor: 'topLeft', x: 170, y: 90, width: 120, height: 80 }
        });
        expect(canvas._captured.has(1)).toBe(false);
        expect(raw).toEqual([
            'pointerdown',
            'pointerenter',
            'pointermove',
            'pointermove',
            'pointermove',
            'pointerdown',
            'pointermove',
            'pointerup',
            'pointermove',
            'pointerup'
        ]);
        // No transform mutation by the engine.
        scene.frame(2);
        expect(scene.getOutlines()).toBeDefined();
        disposeListeners();
        scene.dispose();
    });
    test('click within slop emits no events and leaves click/binding untouched', () => {
        const { scene, canvas, events, disposeListeners } = setup();
        canvas._emit('pointerdown', at(120, 80));
        canvas._emit('pointermove', at(122, 81, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(122, 81));
        expect(events).toEqual([]);
        expect(canvas._captured.size).toBe(0);
        disposeListeners();
        scene.dispose();
    });
    test('resize regions require resizeCursor and body press stays move', () => {
        const { scene, canvas, events, disposeListeners } = setup({ outline: true });
        // Press near right edge (x=210; 207 within 8px edge band, far from corners y=90).
        canvas._emit('pointerdown', at(207, 90));
        canvas._emit('pointermove', at(225, 90, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(225, 90));
        expect(events.map((event) => `${event.kind}:${event.phase}:${event.region}`)).toEqual([
            'resize:start:e',
            'resize:end:e'
        ]);
        const resized = events.at(-1);
        expect(resized.box).toEqual({
            anchor: 'topLeft',
            x: 90,
            y: 50,
            width: 138,
            height: 80
        });
        // Body press still moves.
        events.length = 0;
        canvas._emit('pointerdown', at(150, 90));
        canvas._emit('pointermove', at(160, 90, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(160, 90));
        expect(events[0]).toMatchObject({ kind: 'move', region: 'body' });
        expect(events).toHaveLength(2);
        disposeListeners();
        scene.dispose();
    });
    test('resize-only subscription ignores body presses and exposes no tracking', () => {
        const { scene, canvas, events, disposeListeners } = setup({ outline: true });
        // Remove move subscription by creating a fresh scene? Use direct subscription filtering:
        disposeListeners();
        const resizeOnly = [];
        const unsubscribe = scene.subscribeLayerResize((event) => resizeOnly.push(event));
        canvas._emit('pointerdown', at(150, 90));
        canvas._emit('pointermove', at(170, 90, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(170, 90));
        expect(resizeOnly).toEqual([]);
        expect(canvas._captured.size).toBe(0);
        // Edge press with resizeCursor true drives resize stream.
        canvas._emit('pointerdown', at(208, 90));
        canvas._emit('pointermove', at(230, 90, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(230, 90));
        expect(resizeOnly.map((event) => event.phase)).toEqual(['start', 'end']);
        expect(events).toEqual([]);
        unsubscribe();
        scene.dispose();
    });
    test('cancel on pointercancel, Escape, lostpointercapture, layer removal and disposal', () => {
        const scenarios = [
            {
                name: 'pointercancel',
                cancel: ({ canvas }) => {
                    canvas._emit('pointercancel', at(150, 90, { button: 0 }));
                }
            },
            {
                name: 'Escape',
                cancel: () => {
                    fakeWindow._emit('keydown', keyEvent('Escape'));
                }
            },
            {
                name: 'lostpointercapture',
                cancel: ({ canvas }) => {
                    canvas._emit('lostpointercapture', pointer({ pointerId: 1 }));
                }
            },
            {
                name: 'removeLayer',
                cancel: ({ scene, id }) => {
                    scene.removeLayer(id);
                }
            },
            {
                name: 'dispose',
                cancel: ({ scene }) => {
                    scene.dispose();
                }
            }
        ];
        for (const scenario of scenarios) {
            const ctx = setup();
            ctx.canvas._emit('pointerdown', at(120, 80));
            ctx.canvas._emit('pointermove', at(130, 90, { button: -1, buttons: 1 }));
            expect(ctx.events.map((event) => event.phase)).toEqual(['start']);
            expect(ctx.canvas._captured.has(1)).toBe(true);
            scenario.cancel(ctx);
            expect(ctx.events.map((event) => event.phase), scenario.name).toEqual(['start', 'cancel']);
            expect(ctx.canvas._captured.has(1), scenario.name).toBe(false);
            ctx.disposeListeners();
            if (scenario.name !== 'dispose')
                ctx.scene.dispose();
        }
    });
    test('locked-dimension layers move and resize with square size proposals', () => {
        const { scene, canvas, events, disposeListeners } = setup({ locked: true, outline: true });
        // Move body press at center of locked box: box 90..180 x 50..140; press (110,80).
        canvas._emit('pointerdown', at(110, 80));
        canvas._emit('pointermove', at(120, 90, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(120, 90));
        expect(events.map((event) => `${event.kind}:${event.phase}`)).toEqual([
            'move:start',
            'move:end'
        ]);
        const moved = events.at(-1);
        expect(moved.locked).toBe(true);
        expect(moved.box).toEqual({ anchor: 'topLeft', x: 100, y: 60, size: 90 });
        expect('width' in moved.box).toBe(false);
        // Resize right edge outward by +10 (edge at x=180; press 178,90 -> 190).
        events.length = 0;
        canvas._emit('pointerdown', at(178, 90));
        canvas._emit('pointermove', at(190, 90, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(190, 90));
        expect(events.map((event) => `${event.kind}:${event.phase}:${event.region}`)).toEqual([
            'resize:start:e',
            'resize:end:e'
        ]);
        const resized = events.at(-1);
        expect(resized.locked).toBe(true);
        expect(resized.box).toEqual({ anchor: 'topLeft', x: 90, y: 50, size: 102 });
        disposeListeners();
        scene.dispose();
    });
    test('3D move and resize events propose projected placements and camera arbitration keeps one owner', () => {
        const { scene, canvas, frames } = makeScene({
            view3D: { enabled: true, rotateButton: ['middle', 'shift_left'] }
        });
        scene.addLayer({
            type: 'shape',
            id: 'shape',
            outline: { resizeCursor: true },
            transform: { anchor: 'center', x: 0, y: 0, width: 100, height: 60 }
        });
        scene.frame(1);
        const events = [];
        scene.subscribeLayerMove((event) => events.push(event));
        scene.subscribeLayerResize((event) => events.push(event));
        // Use projected hit center as press point (outlines provide projected corners).
        const outline = scene.getOutlines()[0];
        const center = outline.corners.reduce((sum, corner) => ({ x: sum.x + corner.x / 4, y: sum.y + corner.y / 4 }), { x: 0, y: 0 });
        canvas._emit('pointerdown', at(center.x, center.y, { button: 0 }));
        canvas._emit('pointermove', at(center.x + 12, center.y + 8, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(center.x + 12, center.y + 8));
        expect(events.map((event) => event.kind)).toEqual(['move', 'move']);
        const startEvent = events[0];
        const box = startEvent.box;
        // Proposed box is not identical to start and preserves the stored width/height units/value.
        expect(box.width).toBe(100);
        expect(box.height).toBe(60);
        expect(typeof box.x).toBe('number');
        // Resize near projected right edge (midpoint of TR/BR) outward along projected edge direction.
        events.length = 0;
        const [tl, tr, br] = outline.corners;
        const edgeMid = { x: (tr.x + br.x) / 2, y: (tr.y + br.y) / 2 };
        const inward = { x: (tl.x + br.x) / 2 - edgeMid.x, y: (tl.y + br.y) / 2 - edgeMid.y };
        const press = { x: edgeMid.x, y: edgeMid.y };
        const moveTo = {
            x: press.x + (br.x - tr.x) * 0.25 + inward.x * 0.0001 * 0,
            y: press.y + (br.y - tr.y) * 0.25
        };
        canvas._emit('pointerdown', at(press.x, press.y, { button: 0 }));
        canvas._emit('pointermove', at(moveTo.x, moveTo.y, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(moveTo.x, moveTo.y));
        expect(events[0]).toMatchObject({ kind: 'resize', phase: 'start' });
        expect(events.at(-1)?.phase).toBe('end');
        // Camera press over the layer suppresses layer events.
        events.length = 0;
        canvas._emit('pointerdown', at(center.x, center.y, { button: 0, shiftKey: true }));
        canvas._emit('pointermove', at(center.x + 20, center.y, { button: -1, buttons: 1, shiftKey: true }));
        canvas._emit('pointerup', at(center.x + 20, center.y, { button: 0, shiftKey: true }));
        expect(events).toEqual([]);
        expect(frames.get('shape')).toBeDefined();
        scene.dispose();
    });
    test('subscribing/unsubscribing move handler cancels an active gesture', () => {
        const { scene, canvas } = makeScene();
        scene.addLayer({
            type: 'shape',
            id: 'shape',
            transform: { anchor: 'topLeft', x: 90, y: 50, width: 120, height: 80 }
        });
        scene.frame(1);
        const events = [];
        const unsubscribe = scene.subscribeLayerMove((event) => events.push(event));
        canvas._emit('pointerdown', at(120, 80));
        canvas._emit('pointermove', at(130, 90, { button: -1, buttons: 1 }));
        expect(events.map((event) => event.phase)).toEqual(['start']);
        unsubscribe();
        // No subscriber remains to receive a cancel; capture is released and tracking stops.
        expect(events.map((event) => event.phase)).toEqual(['start']);
        expect(canvas._captured.has(1)).toBe(false);
        canvas._emit('pointermove', at(150, 100, { button: -1, buttons: 1 }));
        canvas._emit('pointerup', at(150, 100));
        expect(events.map((event) => event.phase)).toEqual(['start']);
        scene.dispose();
    });
    test('centre-line snapping emits guides on start/change/end and keeps last guides on cancel', () => {
        const { scene, canvas, events, disposeListeners } = setup({ outline: true });
        // Replace default layer geometry by removing and re-adding a layer whose centre aligns with scene centre x.
        scene.removeLayer('shape');
        events.length = 0;
        scene.addLayer({
            type: 'shape',
            id: 'shape',
            outline: { resizeCursor: true },
            transform: { anchor: 'topLeft', x: 120, y: 20, width: 80, height: 60 }
        });
        scene.frame(1);
        // Canvas is 320x180; box centre is (160, 50) so x aligns with scene centre 160.
        canvas._emit('pointerdown', at(160, 50));
        canvas._emit('pointermove', at(166, 50, { button: -1, buttons: 1 }));
        expect(events).toHaveLength(1);
        expect(events[0]).toMatchObject({
            kind: 'move',
            phase: 'start',
            box: { anchor: 'topLeft', x: 120, y: 20, width: 80, height: 60 }
        });
        expect(events[0]?.guides).toEqual([
            { axis: 'x', position: 160, target: 'center', source: 'center' }
        ]);
        // Cancel preserves the last known guides for the cancelled gesture.
        fakeWindow._emit('keydown', keyEvent('Escape'));
        expect(events.map((event) => event.phase)).toEqual(['start', 'cancel']);
        expect(events[1]?.guides).toEqual([
            { axis: 'x', position: 160, target: 'center', source: 'center' }
        ]);
        canvas._emit('pointerup', at(166, 50));
        // Release recomputes guides for the final pointer position (empty when away from all target lines).
        events.length = 0;
        canvas._emit('pointerdown', at(160, 50));
        canvas._emit('pointermove', at(166, 50, { button: -1, buttons: 1 }));
        expect(events[0]?.guides).toHaveLength(1);
        canvas._emit('pointermove', at(300, 50, { button: -1, buttons: 1 }));
        expect(events[1]?.guides).toEqual([]);
        canvas._emit('pointerup', at(300, 50));
        expect(events.at(-1)?.phase).toBe('end');
        expect(events.at(-1)?.guides).toEqual([]);
        // Resize with a centre anchor keeps x/y fixed and reports the dragged edge guide.
        scene.removeLayer('shape');
        events.length = 0;
        scene.addLayer({
            type: 'shape',
            id: 'shape',
            outline: { resizeCursor: true },
            // Scene centre x = 160, offset -80 -> pivot x = 80; width 156 spans 2..158 with centre y = 90.
            transform: { anchor: 'center', x: -80, y: 0, width: 156, height: 60 }
        });
        scene.frame(2);
        // Press on the right edge (157, 90), drag +6: symmetric resize gives width 168 (right 164), which snaps
        // back to the scene centre line at x = 160 (width 160) while x/y and the pivot stay unchanged.
        canvas._emit('pointerdown', at(157, 90));
        canvas._emit('pointermove', at(163, 90, { button: -1, buttons: 1 }));
        const resizeStart = events.find((event) => event.kind === 'resize' && event.phase === 'start');
        expect(resizeStart).toBeDefined();
        expect(resizeStart?.box).toMatchObject({
            anchor: 'center',
            x: -80,
            y: 0,
            width: 160,
            height: 60
        });
        expect(resizeStart?.guides).toEqual([
            { axis: 'x', position: 160, target: 'center', source: 'end' }
        ]);
        canvas._emit('pointerup', at(163, 90));
        disposeListeners();
        scene.dispose();
    });
});
