import * as actualThree from 'three';
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test';
import { defineLayer, LayerRegistry } from '../core/layer.js';
const createdRenderers = [];
class FakeWebGLRenderer {
    canvas;
    renders = [];
    autoClear = true;
    toneMapping = null;
    outputColorSpace = null;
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
    }
    setSize(width, height) {
        this.#width = width;
        this.#height = height;
    }
    getDrawingBufferSize(target) {
        return target.set(this.#width * this.#pixelRatio, this.#height * this.#pixelRatio);
    }
    setRenderTarget() { }
    clear() { }
    render(scene) {
        const materials = [];
        scene.traverse((object) => {
            const mesh = object;
            const material = mesh.material;
            if (material?.uniforms && material.uniforms.uBrightness) {
                materials.push({
                    fragmentShader: material.fragmentShader,
                    uniforms: material.uniforms
                });
            }
        });
        this.renders.push({ scene, materials });
    }
    dispose() { }
    forceContextLoss() { }
}
class FakeResizeObserver {
    observe() { }
    unobserve() { }
    disconnect() { }
}
function makeCanvas() {
    const listeners = new Map();
    return {
        clientWidth: 320,
        clientHeight: 180,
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
const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
const originalResizeObserverDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver');
await mock.module('three', () => ({
    ...actualThree,
    WebGLRenderer: FakeWebGLRenderer
}));
const { Scene, normalizeEffects } = await import('./scene.js');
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
function makeAnalyzer(signal = 0.5) {
    let value = signal;
    const analyzer = {
        pull() { },
        get playhead() {
            return 0;
        },
        get playing() {
            return true;
        },
        get preAnalysis() {
            return null;
        },
        getSignal() {
            return value;
        },
        releaseView() { }
    };
    return {
        analyzer: analyzer,
        setSignal: (next) => {
            value = next;
        }
    };
}
function latestRenderer() {
    const instance = createdRenderers.at(-1);
    if (!instance)
        throw new Error('Scene did not create a renderer');
    return instance;
}
function makeScene() {
    let frame = null;
    const probe = defineLayer({
        type: 'probe',
        name: 'Probe',
        defaults: {},
        create() {
            return {
                object: new actualThree.Group(),
                update(nextFrame) {
                    frame = nextFrame;
                },
                dispose() { }
            };
        }
    });
    const registry = new LayerRegistry().register(probe);
    const { analyzer, setSignal } = makeAnalyzer();
    const scene = new Scene({
        canvas: makeCanvas(),
        analyzer,
        registry,
        autoStart: false
    });
    const renderer = latestRenderer();
    const handle = scene.addLayer({ type: 'probe' });
    return {
        scene,
        handle,
        analyzer,
        setSignal,
        frame: () => frame,
        renderer: () => renderer
    };
}
describe('normalizeEffects', () => {
    test('applies defaults for missing input', () => {
        expect(normalizeEffects(undefined)).toEqual({
            blur: 0,
            hue: 0,
            brightness: 0,
            saturation: 1
        });
        expect(normalizeEffects({})).toEqual({
            blur: 0,
            hue: 0,
            brightness: 0,
            saturation: 1
        });
    });
    test('clamps brightness -1..1, saturation 0..2, blur 0..100 and keeps finite hue', () => {
        expect(normalizeEffects({
            blur: -5,
            hue: -45,
            brightness: -3,
            saturation: -2
        })).toEqual({ blur: 0, hue: -45, brightness: -1, saturation: 0 });
        expect(normalizeEffects({
            blur: 500,
            hue: Number.POSITIVE_INFINITY,
            brightness: 4,
            saturation: 9
        })).toEqual({ blur: 100, hue: 0, brightness: 1, saturation: 2 });
        expect(normalizeEffects({
            blur: Number.NaN,
            hue: Number.NaN,
            brightness: Number.NaN,
            saturation: Number.NaN
        })).toEqual({ blur: 0, hue: 0, brightness: 0, saturation: 1 });
        expect(normalizeEffects({ brightness: -0.5, saturation: 0.5 })).toEqual({
            blur: 0,
            hue: 0,
            brightness: -0.5,
            saturation: 0.5
        });
    });
});
describe('Scene effects runtime and reactions', () => {
    test('passes normalized effects on LayerFrame (without beatPhase) and updates composite uniforms', () => {
        const { scene, handle, frame, renderer } = makeScene();
        // Ensure the fake renderer is tracked by our fake module factory.
        expect(renderer()).toBeInstanceOf(FakeWebGLRenderer);
        handle.setConfig({
            effects: { blur: 4, hue: 30, brightness: 0.4, saturation: 1.5 }
        });
        scene.frame(0);
        const solved = frame();
        expect(solved).not.toBeNull();
        expect('beatPhase' in solved).toBe(false);
        expect(solved?.effects).toEqual({
            blur: 4,
            hue: 30,
            brightness: 0.4,
            saturation: 1.5
        });
        const composite = renderer()?.renders.at(-1)?.materials.at(-1);
        expect(composite).toBeTruthy();
        expect(composite?.uniforms.uBlur.value).toBe(4);
        expect(composite?.uniforms.uHue.value).toBeCloseTo((30 * Math.PI) / 180, 10);
        expect(composite?.uniforms.uBrightness.value).toBe(0.4);
        expect(composite?.uniforms.uSaturation.value).toBe(1.5);
        const shader = composite?.fragmentShader ?? '';
        expect(shader).toContain('uniform float uBrightness;');
        expect(shader).toContain('uniform float uSaturation;');
        const hueIndex = shader.indexOf('hueRotate(rgb, uHue)');
        const lumaIndex = shader.indexOf('float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));');
        const mixIndex = shader.indexOf('rgb = mix(vec3(luma), rgb, uSaturation);');
        const brightnessIndex = shader.indexOf('rgb += vec3(uBrightness);');
        const clampIndex = shader.indexOf('clamp(rgb, 0.0, 1.0)');
        expect(hueIndex).toBeGreaterThanOrEqual(0);
        expect(lumaIndex).toBeGreaterThan(hueIndex);
        expect(mixIndex).toBeGreaterThan(lumaIndex);
        expect(brightnessIndex).toBeGreaterThan(mixIndex);
        expect(clampIndex).toBeGreaterThan(brightnessIndex);
        scene.dispose();
    });
    test('activates the composite for non-identity brightness/saturation and renders directly otherwise', () => {
        const { scene, handle, renderer } = makeScene();
        const active = () => (renderer()?.renders.at(-1)?.materials.length ?? 0) > 0;
        scene.frame(0);
        expect(active()).toBe(false);
        handle.setConfig({ effects: { brightness: 0.0005, saturation: 1.0005 } });
        scene.frame(0.1);
        expect(active()).toBe(false);
        handle.setConfig({ effects: { brightness: 0.002 } });
        scene.frame(0.2);
        expect(active()).toBe(true);
        handle.setConfig({ effects: { saturation: 1.002 } });
        scene.frame(0.3);
        expect(active()).toBe(true);
        handle.setConfig({ effects: { saturation: 0.998 } });
        scene.frame(0.4);
        expect(active()).toBe(true);
        handle.setConfig({ effects: {} });
        scene.frame(0.5);
        expect(active()).toBe(false);
        scene.dispose();
    });
    test('resolves effects:brightness and effects:saturation reactions and clamps after composition', () => {
        const { scene, handle, setSignal, frame, renderer } = makeScene();
        setSignal(1);
        handle.setConfig({ effects: { brightness: 0, saturation: 1 } });
        handle.addReaction({
            id: 'bright-add-1',
            target: 'effects:brightness',
            mode: 'add',
            signals: [{ signal: 'energy', output: [0, 0.75] }]
        });
        handle.addReaction({
            id: 'bright-add-2',
            target: 'effects:brightness',
            mode: 'add',
            signals: [{ signal: 'energy', output: [0, 0.75] }]
        });
        handle.addReaction({
            id: 'sat-mul-1',
            target: 'effects:saturation',
            mode: 'multiply',
            signals: [{ signal: 'energy', output: [0, 0.5] }]
        });
        handle.addReaction({
            id: 'sat-mul-2',
            target: 'effects:saturation',
            mode: 'multiply',
            signals: [{ signal: 'energy', output: [0, 0.5] }]
        });
        scene.frame(1);
        expect(frame()?.effects.brightness).toBe(1);
        expect(frame()?.effects.saturation).toBe(0.25);
        let composite = renderer()?.renders.at(-1)?.materials.at(-1);
        expect(composite?.uniforms.uBrightness.value).toBe(1);
        expect(composite?.uniforms.uSaturation.value).toBe(0.25);
        // Out-of-range reaction values clamp through final normalizeEffects.
        handle.addReaction({
            id: 'bright-replace',
            target: 'effects:brightness',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [-5, -5] }]
        });
        handle.addReaction({
            id: 'sat-replace',
            target: 'effects:saturation',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [9, 9] }]
        });
        scene.frame(1.1);
        expect(frame()?.effects.brightness).toBe(-1);
        expect(frame()?.effects.saturation).toBe(2);
        composite = renderer()?.renders.at(-1)?.materials.at(-1);
        expect(composite?.uniforms.uBrightness.value).toBe(-1);
        expect(composite?.uniforms.uSaturation.value).toBe(2);
        // Uniforms update per frame when the signal or reactions change.
        handle.addReaction({
            id: 'dynamic-bright',
            target: 'effects:brightness',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [-0.5, 0.5] }]
        });
        handle.addReaction({
            id: 'dynamic-sat',
            target: 'effects:saturation',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0.5, 1.5] }]
        });
        setSignal(0.5);
        scene.frame(1.2);
        expect(frame()?.effects.brightness).toBe(0);
        expect(frame()?.effects.saturation).toBe(1);
        // Identity effects render directly without the composite material.
        expect(renderer()?.renders.at(-1)?.materials.length).toBe(0);
        setSignal(1);
        scene.frame(1.25);
        expect(frame()?.effects.brightness).toBe(0.5);
        expect(frame()?.effects.saturation).toBe(1.5);
        composite = renderer()?.renders.at(-1)?.materials.at(-1);
        expect(composite?.uniforms.uBrightness.value).toBe(0.5);
        expect(composite?.uniforms.uSaturation.value).toBe(1.5);
        // Existing blur/hue reaction behavior is unchanged.
        handle.addReaction({
            id: 'blur',
            target: 'effects:blur',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0, 500] }]
        });
        handle.addReaction({
            id: 'hue',
            target: 'effects:hue',
            mode: 'replace',
            signals: [{ signal: 'energy', output: [0, 45] }]
        });
        scene.frame(1.3);
        expect(frame()?.effects.blur).toBe(100);
        expect(frame()?.effects.hue).toBe(45);
        scene.dispose();
    });
});
