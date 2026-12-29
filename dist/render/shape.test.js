import { describe, expect, test } from 'bun:test';
import { resolveLayerPaint, resolveLayerParams } from '../core/layer.js';
import { resolveTransform } from '../core/transform.js';
import { shapeDefinition } from './layers/shape.js';
function makeFrame(options) {
    const width = options.width ?? 320;
    const height = options.height ?? 180;
    const params = resolveLayerParams(shapeDefinition, options.params ?? {});
    const paint = resolveLayerPaint(shapeDefinition.paint, options.paint ?? {});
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
        dt: 0.016,
        frame: 0,
        layerId: 'shape',
        preAnalysis: null,
        playhead: 0,
        playing: true,
        bpm: 0,
        signal: () => {
            throw new Error('shape does not read analyzer signals');
        },
        waveformSnapshot: () => {
            throw new Error('shape does not use waveformSnapshot');
        },
        waveformRaw: () => {
            throw new Error('shape does not use waveformRaw');
        },
        waveformWindow: () => {
            throw new Error('shape does not use waveformWindow');
        }
    };
}
function setup() {
    const instance = shapeDefinition.create({
        canvas: null,
        renderer: null,
        scene: null,
        width: 320,
        height: 180
    });
    const mesh = instance.object;
    const material = mesh.material;
    return { instance, material, uniforms: material.uniforms, mesh };
}
describe('shape layer rendering', () => {
    test('updates shape, clamped corner radius, fill and frame uniforms without analyzer data', () => {
        const { instance, uniforms } = setup();
        const fillTexture = uniforms.uFill.value;
        try {
            instance.update(makeFrame({ width: 320, height: 100, opacity: 0.75 }));
            expect(uniforms.uShape.value).toBe(0);
            expect(uniforms.uCornerRadius.value).toBe(0);
            expect(uniforms.uOpacity.value).toBeCloseTo(0.75, 6);
            expect(uniforms.uSize.value.x).toBe(320);
            expect(uniforms.uSize.value.y).toBe(100);
            expect(uniforms.uFill.value).toBe(fillTexture);
            instance.update(makeFrame({
                params: { cornerRadius: 80 },
                paint: { shape: 'rect' },
                width: 320,
                height: 100
            }));
            expect(uniforms.uCornerRadius.value).toBe(50);
            expect(uniforms.uFill.value).toBe(fillTexture);
            instance.update(makeFrame({
                params: { cornerRadius: 999 },
                paint: { shape: 'ellipse', fill: '#ff0000' },
                width: 80,
                height: 200
            }));
            expect(uniforms.uShape.value).toBe(1);
            expect(uniforms.uCornerRadius.value).toBe(40);
            expect(uniforms.uFill.value).toBe(fillTexture);
        }
        finally {
            instance.dispose();
        }
    });
    test('disposes its material and geometry', () => {
        const { instance, material, mesh } = setup();
        let materialDisposed = 0;
        let geometryDisposed = 0;
        material.addEventListener('dispose', () => {
            materialDisposed += 1;
        });
        mesh.geometry.addEventListener('dispose', () => {
            geometryDisposed += 1;
        });
        instance.update(makeFrame({}));
        instance.dispose();
        expect(materialDisposed).toBe(1);
        expect(geometryDisposed).toBe(1);
    });
});
