import { describe, expect, test } from 'bun:test';
import { resolveLayerPaint, resolveLayerParams, resolveLayerView } from '../core/layer.js';
import { resolveTransform } from '../core/transform.js';
import { oscilloscopeDefinition } from './layers/oscilloscope.js';
const sampleRate = 1000;
function captureSine(captureTime, length) {
    const samples = new Float32Array(length);
    for (let index = 0; index < length; index += 1) {
        const time = captureTime + index / sampleRate;
        samples[index] = Math.sin(time * 10 * Math.PI * 2);
    }
    return samples;
}
function createScope() {
    return oscilloscopeDefinition.create({
        canvas: null,
        renderer: null,
        scene: null,
        width: 320,
        height: 180
    });
}
function readWave(instance) {
    const mesh = instance.object;
    const material = mesh.material;
    const texture = material.uniforms.uWave.value;
    return texture.image.data;
}
function waveUniform(instance, name) {
    const material = instance.object.material;
    return material.uniforms[name].value;
}
function makeFrame(input) {
    const params = resolveLayerParams(oscilloscopeDefinition, input.params ?? {});
    const view = resolveLayerView(oscilloscopeDefinition.view, input.view ?? {});
    const paint = resolveLayerPaint(oscilloscopeDefinition.paint, input.paint ?? {});
    const points = Number(view.points ?? 1024);
    const raw = input.raw ?? new Float32Array(0);
    const snapshot = input.snapshot ?? new Float32Array(points);
    const transform = resolveTransform({}, { width: 320, height: 180 });
    const frame = {
        spectrum: null,
        view,
        params,
        paint,
        transform,
        effects: { blur: 0, hue: 0, brightness: 0, saturation: 1 },
        width: 320,
        height: 180,
        aspect: 320 / 180,
        time: 0,
        dt: 0.016,
        frame: 0,
        layerId: 'scope',
        preAnalysis: null,
        playhead: 0,
        playing: true,
        bpm: 0,
        signal: () => 0,
        waveformSnapshot: (options) => {
            input.onSnapshot?.(options);
            return { samples: snapshot, sampleRate, channel: view.channel, points };
        },
        waveformRaw: (options) => {
            input.onRaw?.(options);
            return {
                samples: raw,
                sampleRate,
                channel: view.channel,
                seconds: raw.length / sampleRate
            };
        },
        waveformWindow: () => {
            throw new Error('oscilloscope should not need beat-aligned waveform windows');
        }
    };
    return frame;
}
describe('oscilloscope trigger configuration', () => {
    test('defaults, validation and existing paint/view behavior stay intact', () => {
        expect(resolveLayerParams(oscilloscopeDefinition, {})).toEqual({
            gain: 1,
            windowSeconds: 0.1,
            trigger: {
                direction: 'rising',
                position: 0,
                level: 0,
                hysteresis: 0.02,
                noiseGate: 0.01
            }
        });
        expect(resolveLayerParams(oscilloscopeDefinition, {
            gain: 9,
            windowSeconds: 0.02,
            trigger: {
                direction: 'falling',
                position: 0.5,
                level: 0.1,
                hysteresis: 0.05,
                noiseGate: 0.02
            }
        })).toEqual({
            gain: 3,
            windowSeconds: 0.02,
            trigger: {
                direction: 'falling',
                position: 0.5,
                level: 0.1,
                hysteresis: 0.05,
                noiseGate: 0.02
            }
        });
        expect(resolveLayerParams(oscilloscopeDefinition, {
            gain: 1.6,
            windowSeconds: -1,
            trigger: { direction: 'bogus', position: 9, level: 5, hysteresis: -1, noiseGate: 5 }
        })).toEqual({
            gain: 1.6,
            windowSeconds: 0.01,
            trigger: {
                direction: 'rising',
                position: 1,
                level: 1,
                hysteresis: 0,
                noiseGate: 1
            }
        });
        expect(resolveLayerParams(oscilloscopeDefinition, { trigger: { direction: 'off' } })).toMatchObject({ trigger: { direction: 'off', position: 0 } });
        expect(resolveLayerView(oscilloscopeDefinition.view, {})).toEqual({
            channel: 'mix',
            points: 1024
        });
        expect(resolveLayerView(oscilloscopeDefinition.view, { channel: 'left', points: 2048 })).toEqual({
            channel: 'left',
            points: 2048
        });
        const paint = resolveLayerPaint(oscilloscopeDefinition.paint, {
            style: 'line',
            color: '#ff0000',
            zeroLine: { show: false }
        });
        expect(paint.style).toBe('line');
        expect(paint.color.color).toBe('#ff0000');
        expect(paint.zeroLine.show).toBe(false);
        expect(oscilloscopeDefinition.data?.spectrum).toBeUndefined();
    });
});
describe('oscilloscope layer trigger rendering', () => {
    test('aligns raw drifting sine captures and keeps paint uniforms intact', () => {
        const instance = createScope();
        try {
            const points = 128;
            let reference = null;
            for (const [frameIndex, captureTime] of [0, 0.0037, 0.0113, 0.0271].entries()) {
                const rawOptions = [];
                let snapshotCalls = 0;
                instance.update(makeFrame({
                    view: { channel: 'mix', points },
                    params: {
                        gain: 1.5,
                        trigger: { noiseGate: 0.01 }
                    },
                    paint: {
                        style: 'line',
                        thickness: 3,
                        color: '#ff0000',
                        zeroLine: { show: false }
                    },
                    raw: captureSine(captureTime, 600),
                    onRaw: (options) => {
                        rawOptions.push(options);
                    },
                    onSnapshot: () => {
                        snapshotCalls += 1;
                    }
                }));
                expect(snapshotCalls).toBe(0);
                expect(rawOptions).toEqual([{ channel: 'mix', seconds: 0.6 }]);
                const data = readWave(instance);
                const samples = new Float32Array(points);
                for (let index = 0; index < points; index += 1) {
                    samples[index] = data[index * 4] ?? 0;
                }
                expect(Math.abs(samples[0] ?? 0)).toBeLessThan(1e-4);
                expect(samples[1] ?? 0).toBeGreaterThan(0);
                if (!reference) {
                    reference = samples;
                }
                else {
                    let maxDiff = 0;
                    for (let index = 0; index < points; index += 1) {
                        maxDiff = Math.max(maxDiff, Math.abs((samples[index] ?? 0) - (reference[index] ?? 0)));
                    }
                    expect(maxDiff).toBeLessThan(0.02);
                }
                expect(waveUniform(instance, 'uWaveWidth')).toBe(points);
                expect(waveUniform(instance, 'uGain')).toBe(1.5);
                expect(waveUniform(instance, 'uThickness')).toBe(3);
                expect(waveUniform(instance, 'uStyle')).toBe(1);
                expect(waveUniform(instance, 'uShowZero')).toBe(0);
                expect(frameIndex).toBeGreaterThanOrEqual(0);
            }
            expect(reference).not.toBeNull();
        }
        finally {
            instance.dispose();
        }
    });
    test('updates direction immediately and falls back finitely on silence', () => {
        const instance = createScope();
        try {
            const points = 64;
            instance.update(makeFrame({
                view: { channel: 'mix', points },
                params: { trigger: { direction: 'falling' } },
                raw: captureSine(0.013, 600)
            }));
            let data = readWave(instance);
            let samples = Array.from({ length: points }, (_, index) => data[index * 4] ?? 0);
            expect(Math.abs(samples[0] ?? 0)).toBeLessThan(1e-4);
            expect(samples[1] ?? 0).toBeLessThan(0);
            instance.update(makeFrame({
                view: { channel: 'mix', points },
                params: { trigger: { direction: 'rising' } },
                raw: captureSine(0.013, 600)
            }));
            data = readWave(instance);
            samples = Array.from({ length: points }, (_, index) => data[index * 4] ?? 0);
            expect(Math.abs(samples[0] ?? 0)).toBeLessThan(1e-4);
            expect(samples[1] ?? 0).toBeGreaterThan(0);
            instance.update(makeFrame({
                view: { channel: 'mix', points },
                params: {},
                raw: new Float32Array(600)
            }));
            data = readWave(instance);
            samples = Array.from({ length: points }, (_, index) => data[index * 4] ?? 0);
            expect(samples.every(Number.isFinite)).toBe(true);
            expect(samples.every((value) => value === 0)).toBe(true);
        }
        finally {
            instance.dispose();
        }
    });
    test('maps every declared style value to its uniform index with legacy smooth fallback', () => {
        const instance = createScope();
        try {
            const styles = [
                ['fill', 0],
                ['line', 1],
                ['ghost', 2],
                ['smooth', 1]
            ];
            for (const [style, index] of styles) {
                instance.update(makeFrame({
                    view: { points: 32 },
                    params: { trigger: { direction: 'off' } },
                    paint: { style },
                    snapshot: new Float32Array(32)
                }));
                expect(waveUniform(instance, 'uStyle')).toBe(index);
            }
        }
        finally {
            instance.dispose();
        }
    });
    test('off mode preserves the original resampled snapshot path', () => {
        const instance = createScope();
        try {
            const points = 32;
            const snapshot = Float32Array.from({ length: points }, (_, index) => index / 64 - 0.25);
            let snapshotCalls = 0;
            let rawCalls = 0;
            instance.update(makeFrame({
                view: { channel: 'left', points },
                params: { trigger: { direction: 'off' } },
                snapshot,
                onSnapshot: (options) => {
                    snapshotCalls += 1;
                    expect(options).toEqual({ channel: 'left', points });
                },
                onRaw: () => {
                    rawCalls += 1;
                }
            }));
            expect(snapshotCalls).toBe(1);
            expect(rawCalls).toBe(0);
            const data = readWave(instance);
            for (let index = 0; index < points; index += 1) {
                expect(data[index * 4] ?? 0).toBeCloseTo(snapshot[index] ?? 0, 6);
            }
        }
        finally {
            instance.dispose();
        }
    });
});
