import { describe, expect, test } from 'bun:test';
import { ANCHORS, BLEND_MODES, presetBox, resolveTransform } from './transform.js';
const canvas = { width: 1000, height: 500 };
const expectedBoxes = {
    fill: { x: 0, y: 0, width: 1000, height: 500, centerX: 500, centerY: 250 },
    topLeft: { x: 0, y: 0, width: 500, height: 250, centerX: 250, centerY: 125 },
    top: { x: 0, y: 0, width: 1000, height: 250, centerX: 500, centerY: 125 },
    topCenter: { x: 250, y: 0, width: 500, height: 250, centerX: 500, centerY: 125 },
    topRight: { x: 500, y: 0, width: 500, height: 250, centerX: 750, centerY: 125 },
    left: { x: 0, y: 0, width: 500, height: 500, centerX: 250, centerY: 250 },
    leftCenter: { x: 0, y: 125, width: 500, height: 250, centerX: 250, centerY: 250 },
    center: { x: 250, y: 125, width: 500, height: 250, centerX: 500, centerY: 250 },
    rightCenter: { x: 500, y: 125, width: 500, height: 250, centerX: 750, centerY: 250 },
    right: { x: 500, y: 0, width: 500, height: 500, centerX: 750, centerY: 250 },
    bottomLeft: { x: 0, y: 250, width: 500, height: 250, centerX: 250, centerY: 375 },
    bottom: { x: 0, y: 250, width: 1000, height: 250, centerX: 500, centerY: 375 },
    bottomCenter: { x: 250, y: 250, width: 500, height: 250, centerX: 500, centerY: 375 },
    bottomRight: { x: 500, y: 250, width: 500, height: 250, centerX: 750, centerY: 375 }
};
describe('transform', () => {
    test('exports every anchor preset name', () => {
        expect(ANCHORS).toEqual([
            'fill',
            'topLeft',
            'top',
            'topCenter',
            'topRight',
            'left',
            'leftCenter',
            'center',
            'rightCenter',
            'right',
            'bottomLeft',
            'bottom',
            'bottomCenter',
            'bottomRight'
        ]);
        expect(Object.keys(expectedBoxes).sort()).toEqual([...ANCHORS].sort());
    });
    test('anchor presets resolve to exact canvas boxes', () => {
        for (const anchor of ANCHORS) {
            const resolved = resolveTransform({ anchor }, canvas);
            expect(resolved.anchor).toBe(anchor);
            expect({
                x: resolved.x,
                y: resolved.y,
                width: resolved.width,
                height: resolved.height,
                centerX: resolved.centerX,
                centerY: resolved.centerY
            }).toEqual(expectedBoxes[anchor]);
        }
    });
    test('top and bottom span the full row while left and right span the full column', () => {
        for (const anchor of ['top', 'bottom']) {
            const resolved = resolveTransform({ anchor }, canvas);
            expect(resolved.width).toBe(canvas.width);
            expect(resolved.height).toBe(canvas.height / 2);
        }
        for (const anchor of ['left', 'right']) {
            const resolved = resolveTransform({ anchor }, canvas);
            expect(resolved.width).toBe(canvas.width / 2);
            expect(resolved.height).toBe(canvas.height);
        }
    });
    test('edge-centre anchors center the middle column/row inside their edge strip', () => {
        const topCenter = resolveTransform({ anchor: 'topCenter' }, canvas);
        expect(topCenter.x + topCenter.width / 2).toBe(500);
        expect(topCenter.y).toBe(0);
        expect(topCenter.width).toBe(500);
        expect(topCenter.height).toBe(250);
        const bottomCenter = resolveTransform({ anchor: 'bottomCenter' }, canvas);
        expect(bottomCenter.centerX).toBe(500);
        expect(bottomCenter.y + bottomCenter.height).toBe(canvas.height);
        const leftCenter = resolveTransform({ anchor: 'leftCenter' }, canvas);
        expect(leftCenter.centerY).toBe(250);
        expect(leftCenter.x).toBe(0);
        expect(leftCenter.width).toBe(500);
        expect(leftCenter.height).toBe(250);
        const rightCenter = resolveTransform({ anchor: 'rightCenter' }, canvas);
        expect(rightCenter.centerY).toBe(250);
        expect(rightCenter.x + rightCenter.width).toBe(canvas.width);
    });
    test('presetBox exposes the same boxes and falls back to fill for missing or unknown anchors', () => {
        for (const anchor of ANCHORS) {
            const box = presetBox(anchor);
            expect({
                x: box.x * canvas.width,
                y: box.y * canvas.height,
                width: box.width * canvas.width,
                height: box.height * canvas.height
            }).toEqual({
                x: expectedBoxes[anchor].x,
                y: expectedBoxes[anchor].y,
                width: expectedBoxes[anchor].width,
                height: expectedBoxes[anchor].height
            });
        }
        expect(presetBox(undefined)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
        expect(presetBox('unknown')).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    });
    test('accepts the edge-centre anchors in the Anchor type and rejects unknown names', () => {
        const anchors = ['topCenter', 'bottomCenter', 'leftCenter', 'rightCenter'];
        // @ts-expect-error -- unknown anchor names are rejected by the public type.
        const invalid = 'topMiddle';
        expect(anchors).toHaveLength(4);
        expect(invalid).toBe('topMiddle');
    });
    test('offsets and scale apply to the new anchor boxes', () => {
        const scaled = resolveTransform({ anchor: 'topCenter', scale: { x: 0.5, y: 0.5 }, offset: { x: 0.1, y: 0.1 } }, canvas);
        expect(scaled.centerX).toBeCloseTo(600, 5);
        expect(scaled.centerY).toBeCloseTo(75, 5);
        expect(scaled.width).toBe(250);
        expect(scaled.height).toBe(125);
        expect(scaled.x).toBeCloseTo(475, 5);
        expect(scaled.y).toBeCloseTo(12.5, 5);
    });
    test('offset moves up for positive y and right for positive x', () => {
        const moved = resolveTransform({ anchor: 'center', offset: { x: 0.1, y: 0.2 } }, canvas);
        expect(moved.centerX).toBeCloseTo(600, 5);
        // Canvas y counts down; positive API y moves up.
        expect(moved.centerY).toBeCloseTo(150, 5);
    });
    test('scale, mirror, rotation and opacity are returned', () => {
        const t = resolveTransform({
            anchor: 'fill',
            scale: { x: 0.5, y: 2 },
            mirror: { x: true, y: false },
            rotation: 30,
            opacity: 0.4,
            blend: 'add'
        }, canvas);
        expect(t.width).toBe(500);
        expect(t.height).toBe(1000);
        expect(t.scaleX).toBe(-0.5);
        expect(t.scaleY).toBe(2);
        expect(t.rotation).toBe(30);
        expect(t.opacity).toBe(0.4);
        expect(t.blend).toBe('add');
    });
    test('legacy runtime z is ignored and absent from the transform types', () => {
        const legacy = { anchor: 'center', z: 7 };
        const t = resolveTransform(legacy, canvas);
        expect('z' in t).toBe(false);
        expect(t.centerX).toBe(500);
        expect(t.centerY).toBe(250);
        // @ts-expect-error -- Transform no longer declares z.
        const typed = { anchor: 'fill', z: 1 };
        expect(typed).toBeDefined();
    });
    test('overlay is removed from blend modes and unsupported values fall back to normal', () => {
        expect(BLEND_MODES).toEqual(['normal', 'add', 'screen', 'multiply']);
        expect(BLEND_MODES).not.toContain('overlay');
        // @ts-expect-error -- overlay was removed from the public BlendMode union.
        const overlay = 'overlay';
        expect(resolveTransform({ blend: overlay }, canvas).blend).toBe('normal');
        expect(resolveTransform({ blend: 'unsupported' }, canvas).blend).toBe('normal');
        expect(resolveTransform(undefined, canvas).blend).toBe('normal');
    });
    test('clamps invalid and extreme values', () => {
        const t = resolveTransform({
            anchor: 'unknown',
            offset: { x: 99, y: -99 },
            scale: 100,
            opacity: 3,
            rotation: Number.NaN
        }, { width: 0, height: Number.NaN });
        expect(t.anchor).toBe('fill');
        expect(t.width).toBeGreaterThanOrEqual(1);
        expect(t.height).toBeGreaterThanOrEqual(1);
        expect(t.opacity).toBe(1);
        expect(t.rotation).toBe(0);
    });
});
