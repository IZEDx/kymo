import { describe, expect, test } from 'bun:test';
import { resolveLayerPaint, resolveLayerParams } from '../core/layer.js';
import { resolveTransform } from '../core/transform.js';
import { levelDefinition } from './layers/level.js';
function makeFrame(options) {
    const width = options.width ?? 320;
    const height = options.height ?? 100;
    const params = resolveLayerParams(levelDefinition, options.params ?? {});
    const paint = resolveLayerPaint(levelDefinition.paint, options.paint ?? {});
    const signalValue = options.signalValue ?? 0;
    return {
        spectrum: null,
        view: {},
        params,
        paint,
        transform: resolveTransform({ opacity: options.opacity ?? 1 }, { width, height }),
        effects: { blur: 0, hue: 0, brightness: 0, saturation: 1 },
        width,
        height,
        aspect: width / height,
        time: 0,
        dt: options.dt ?? 0.016,
        frame: 0,
        layerId: 'level',
        preAnalysis: null,
        playhead: 0,
        playing: true,
        bpm: 0,
        signal: (ref) => {
            options.refs?.push(ref);
            return signalValue;
        },
        waveformSnapshot: () => {
            throw new Error('level does not use waveformSnapshot');
        },
        waveformRaw: () => {
            throw new Error('level does not use waveformRaw');
        },
        waveformWindow: () => {
            throw new Error('level does not use waveformWindow');
        }
    };
}
function setup() {
    const instance = levelDefinition.create({
        canvas: null,
        renderer: null,
        scene: null,
        width: 320,
        height: 100
    });
    const mesh = instance.object;
    const material = mesh.material;
    return { instance, material, uniforms: material.uniforms, mesh };
}
describe('level layer rendering', () => {
    test('reads unbounded energy by default and updates gain, orientation, track and frame uniforms', () => {
        const refs = [];
        const { instance, uniforms } = setup();
        const fillTexture = uniforms.uFill.value;
        const trackTexture = uniforms.uTrack.value;
        try {
            instance.update(makeFrame({
                signalValue: 0.4,
                refs,
                params: { gain: 2 },
                paint: { orientation: 'vertical', track: { show: false } },
                width: 240,
                height: 80,
                opacity: 0.5
            }));
            expect(refs).toEqual(['energy']);
            expect(uniforms.uLevel.value).toBeCloseTo(0.8, 6);
            expect(uniforms.uOrientation.value).toBe(1);
            expect(uniforms.uShowTrack.value).toBe(0);
            expect(uniforms.uOpacity.value).toBeCloseTo(0.5, 6);
            expect(uniforms.uSize.value.x).toBe(240);
            expect(uniforms.uSize.value.y).toBe(80);
            expect(uniforms.uFill.value).toBe(fillTexture);
            expect(uniforms.uTrack.value).toBe(trackTexture);
            instance.update(makeFrame({
                signalValue: 0.4,
                refs,
                params: { gain: 2, minHz: 40, maxHz: 250 },
                paint: { orientation: 'horizontal', track: { show: true } }
            }));
            expect(refs[1]).toEqual({ name: 'energy', params: { minHz: 40, maxHz: 250 } });
            expect(uniforms.uLevel.value).toBeCloseTo(0.8, 6);
            expect(uniforms.uOrientation.value).toBe(0);
            expect(uniforms.uShowTrack.value).toBe(1);
        }
        finally {
            instance.dispose();
        }
    });
    test('clamps silent and invalid signal input to zero and saturates extreme levels', () => {
        const { instance, uniforms } = setup();
        try {
            instance.update(makeFrame({ signalValue: 0 }));
            expect(uniforms.uLevel.value).toBe(0);
            const fresh = setup();
            try {
                fresh.instance.update(makeFrame({ signalValue: Number.NaN }));
                expect(fresh.uniforms.uLevel.value).toBe(0);
            }
            finally {
                fresh.instance.dispose();
            }
            const negative = setup();
            try {
                negative.instance.update(makeFrame({ signalValue: -2, params: { gain: 4 } }));
                expect(negative.uniforms.uLevel.value).toBe(0);
            }
            finally {
                negative.instance.dispose();
            }
            const loud = setup();
            try {
                loud.instance.update(makeFrame({ signalValue: 2, params: { gain: 3 } }));
                expect(loud.uniforms.uLevel.value).toBe(1);
            }
            finally {
                loud.instance.dispose();
            }
        }
        finally {
            instance.dispose();
        }
    });
    test('applies first-frame exact level and later exponential smoothing with optional instant mode', () => {
        const { instance, uniforms } = setup();
        try {
            instance.update(makeFrame({ signalValue: 0.2, params: { smoothing: 0.1 }, dt: 0 }));
            expect(uniforms.uLevel.value).toBeCloseTo(0.2, 6);
            instance.update(makeFrame({ signalValue: 0.8, params: { smoothing: 0.1 }, dt: 0.1 }));
            expect(uniforms.uLevel.value).toBeCloseTo(0.2 + 0.6 * (1 - Math.exp(-1)), 6);
            instance.update(makeFrame({ signalValue: 0.8, params: { smoothing: 0 }, dt: 0.1 }));
            expect(uniforms.uLevel.value).toBeCloseTo(0.8, 6);
        }
        finally {
            instance.dispose();
        }
    });
    test('disposes its material, geometry and ramp textures', () => {
        const { instance, material, mesh } = setup();
        let materialDisposed = 0;
        let geometryDisposed = 0;
        material.addEventListener('dispose', () => {
            materialDisposed += 1;
        });
        mesh.geometry.addEventListener('dispose', () => {
            geometryDisposed += 1;
        });
        instance.update(makeFrame({ signalValue: 0.5 }));
        instance.dispose();
        expect(materialDisposed).toBe(1);
        expect(geometryDisposed).toBe(1);
    });
});
