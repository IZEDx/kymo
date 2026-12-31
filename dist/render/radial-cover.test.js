import { describe, expect, test } from 'bun:test';
import { resolveLayerParams, resolveLayerPaint } from '../core/layer.js';
import { resolveTransform } from '../core/transform.js';
import { coverFitScale, coverFitUv, radialBaseRadius } from './layers/cover.js';
import { radialDefinition } from './layers/radial.js';
describe('radial cover fit geometry', () => {
    test('square images map 1:1', () => {
        expect(coverFitScale(512, 512)).toEqual({ scaleX: 1, scaleY: 1 });
        expect(coverFitScale(0, 0)).toEqual({ scaleX: 1, scaleY: 1 });
        expect(coverFitUv(0.25, 0.75, 512, 512)).toEqual({ u: 0.25, v: 0.75 });
    });
    test('wide images crop horizontally and preserve aspect', () => {
        expect(coverFitScale(200, 100)).toEqual({ scaleX: 0.5, scaleY: 1 });
        expect(coverFitUv(0, 0, 200, 100)).toEqual({ u: 0.25, v: 0 });
        expect(coverFitUv(1, 1, 200, 100)).toEqual({ u: 0.75, v: 1 });
        expect(coverFitUv(0.5, 0.5, 200, 100)).toEqual({ u: 0.5, v: 0.5 });
    });
    test('tall images crop vertically and preserve aspect', () => {
        expect(coverFitScale(100, 200)).toEqual({ scaleX: 1, scaleY: 0.5 });
        expect(coverFitUv(0, 0, 100, 200)).toEqual({ u: 0, v: 0.25 });
        expect(coverFitUv(1, 1, 100, 200)).toEqual({ u: 1, v: 0.75 });
        expect(coverFitUv(0.5, 0.5, 100, 200)).toEqual({ u: 0.5, v: 0.5 });
    });
    test('effective base radius is clamped to the shader range', () => {
        expect(radialBaseRadius(0.32)).toBe(0.32);
        expect(radialBaseRadius(0.01)).toBe(0.08);
        expect(radialBaseRadius(0.9)).toBe(0.46);
        expect(radialBaseRadius(Number.NaN)).toBe(0.32);
    });
});
describe('radial cover param schema', () => {
    test('cover is an optional layer-owned geometry/content param, not paint', () => {
        expect(resolveLayerParams(radialDefinition, {})).toEqual({
            radius: 0.32,
            gain: 1,
            mirror: true
        });
        expect(resolveLayerParams(radialDefinition, { cover: ' /covers/a.png ' })).toEqual({
            radius: 0.32,
            gain: 1,
            mirror: true,
            cover: '/covers/a.png'
        });
        expect(resolveLayerParams(radialDefinition, { cover: '' })).toEqual({
            radius: 0.32,
            gain: 1,
            mirror: true,
            cover: ''
        });
        expect(resolveLayerParams(radialDefinition, { cover: 42 })).toEqual({
            radius: 0.32,
            gain: 1,
            mirror: true,
            cover: ''
        });
        expect(radialDefinition.paint?.defaults).not.toHaveProperty('cover');
        expect(radialDefinition.params?.cover).toMatchObject({
            label: 'Cover image URL',
            default: ''
        });
    });
});
describe('radial restingRing is curve-only', () => {
    function makeFrame(paint) {
        const frame = {
            spectrum: null,
            view: {},
            params: resolveLayerParams(radialDefinition, {}),
            paint: resolveLayerPaint(radialDefinition.paint, paint),
            transform: resolveTransform({}, { width: 200, height: 200 }),
            effects: { blur: 0, hue: 0, brightness: 0, saturation: 1 },
            width: 200,
            height: 200,
            aspect: 1,
            time: 0,
            dt: 0.016,
            frame: 0,
            layerId: 'radial',
            preAnalysis: null,
            playhead: 0,
            playing: true,
            bpm: 0,
            signal: () => 0,
            waveformSnapshot: () => {
                throw new Error('radial does not use waveformSnapshot');
            },
            waveformRaw: () => {
                throw new Error('radial does not use waveformRaw');
            },
            waveformWindow: () => {
                throw new Error('radial does not use waveformWindow');
            }
        };
        return frame;
    }
    test('paint validation keeps restingRing settings and drops legacy arrangement/smooth', () => {
        const paint = resolveLayerPaint(radialDefinition.paint, {
            style: 'bars',
            arrangement: 'gapped',
            restingRing: { show: true }
        });
        expect(paint.style).toBe('bars');
        expect('arrangement' in paint).toBe(false);
        expect(paint.restingRing.show).toBe(true);
        const hidden = resolveLayerPaint(radialDefinition.paint, {
            style: 'bars',
            restingRing: { show: false }
        });
        expect(hidden.restingRing.show).toBe(false);
        const legacy = resolveLayerPaint(radialDefinition.paint, {
            style: 'smooth',
            arrangement: 'gapped'
        });
        expect(legacy.style).toBe('fill');
        expect('arrangement' in legacy).toBe(false);
    });
    test('bar uniforms drive the shader branch that skips the resting ring', () => {
        // The GLSL branch itself needs WebGL to execute; this pins the style/show uniforms that make
        // `bool bars = style == 3` take the bar branch where uShowRing is ignored.
        const instance = radialDefinition.create({
            canvas: null,
            renderer: null,
            scene: null,
            width: 200,
            height: 200
        });
        try {
            const group = instance.object;
            const mesh = group.children.find((child) => {
                const material = child.material;
                return material && 'uShowRing' in material.uniforms;
            });
            const uniforms = mesh.material.uniforms;
            instance.update(makeFrame({
                style: 'bars',
                restingRing: { show: true }
            }));
            expect(uniforms.uStyle.value).toBe(3);
            expect('uArrangement' in uniforms).toBe(false);
            expect(uniforms.uShowRing.value).toBe(1);
            instance.update(makeFrame({
                style: 'smooth',
                arrangement: 'gapped',
                restingRing: { show: false }
            }));
            expect(uniforms.uStyle.value).toBe(0);
            expect('uArrangement' in uniforms).toBe(false);
            expect(uniforms.uShowRing.value).toBe(0);
        }
        finally {
            instance.dispose();
        }
    });
});
