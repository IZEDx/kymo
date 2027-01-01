import { describe, expect, test } from 'bun:test';
import { ANCHORS, BLEND_MODES, DEFAULT_LOCKED_TRANSFORM, DEFAULT_TRANSFORM, anchorPoint, anchorSigns, convertLength, formatLength, isAnchor, lengthUnit, normalizeLength, normalizeTransform, parseLength, resolveLength, resolveTransform, switchAnchor } from './transform.js';
const canvas = { width: 1000, height: 500 };
// At x = y = 0 each anchor places the layer anchor point at the matching scene reference point and grows in the
// documented directions. Full-size defaults vary by anchor growth direction.
const growthBoxes = {
    topLeft: { x: 0, y: 0, width: 1000, height: 500, centerX: 500, centerY: 250 },
    topCenter: { x: 0, y: 0, width: 1000, height: 500, centerX: 500, centerY: 250 },
    topRight: { x: 0, y: 0, width: 1000, height: 500, centerX: 500, centerY: 250 },
    leftCenter: { x: 0, y: 0, width: 1000, height: 500, centerX: 500, centerY: 250 },
    center: { x: 0, y: 0, width: 1000, height: 500, centerX: 500, centerY: 250 },
    rightCenter: { x: 0, y: 0, width: 1000, height: 500, centerX: 500, centerY: 250 },
    bottomLeft: { x: 0, y: 0, width: 1000, height: 500, centerX: 500, centerY: 250 },
    bottomCenter: { x: 0, y: 0, width: 1000, height: 500, centerX: 500, centerY: 250 },
    bottomRight: { x: 0, y: 0, width: 1000, height: 500, centerX: 500, centerY: 250 }
};
// 200x100 fixed box at x=y=0 shows the growth direction for each anchor.
const fixedBoxes = {
    topLeft: { x: 0, y: 0, width: 200, height: 100, centerX: 100, centerY: 50 },
    topCenter: { x: 400, y: 0, width: 200, height: 100, centerX: 500, centerY: 50 },
    topRight: { x: 800, y: 0, width: 200, height: 100, centerX: 900, centerY: 50 },
    leftCenter: { x: 0, y: 200, width: 200, height: 100, centerX: 100, centerY: 250 },
    center: { x: 400, y: 200, width: 200, height: 100, centerX: 500, centerY: 250 },
    rightCenter: { x: 800, y: 200, width: 200, height: 100, centerX: 900, centerY: 250 },
    bottomLeft: { x: 0, y: 400, width: 200, height: 100, centerX: 100, centerY: 450 },
    bottomCenter: { x: 400, y: 400, width: 200, height: 100, centerX: 500, centerY: 450 },
    bottomRight: { x: 800, y: 400, width: 200, height: 100, centerX: 900, centerY: 450 }
};
describe('transform anchors and defaults', () => {
    test('exports exactly the nine canonical point anchors', () => {
        expect(ANCHORS).toEqual([
            'topLeft',
            'topCenter',
            'topRight',
            'leftCenter',
            'center',
            'rightCenter',
            'bottomLeft',
            'bottomCenter',
            'bottomRight'
        ]);
        expect(Object.keys(fixedBoxes).sort()).toEqual([...ANCHORS].sort());
        expect(isAnchor('center')).toBe(true);
        expect(isAnchor('fill')).toBe(false);
        expect(isAnchor('top')).toBe(false);
    });
    test('anchorPoint returns fractional columns/rows and anchorSigns encodes inward-positive axes', () => {
        expect(anchorPoint('topLeft')).toEqual({ x: 0, y: 0 });
        expect(anchorPoint('center')).toEqual({ x: 0.5, y: 0.5 });
        expect(anchorPoint('bottomRight')).toEqual({ x: 1, y: 1 });
        expect(anchorPoint('unknown')).toEqual({ x: 0.5, y: 0.5 });
        expect(anchorSigns('topLeft')).toEqual({ x: 1, y: 1 });
        expect(anchorSigns('topRight')).toEqual({ x: -1, y: 1 });
        expect(anchorSigns('leftCenter')).toEqual({ x: 1, y: 1 });
        expect(anchorSigns('rightCenter')).toEqual({ x: -1, y: 1 });
        expect(anchorSigns('bottomLeft')).toEqual({ x: 1, y: -1 });
        expect(anchorSigns('bottomCenter')).toEqual({ x: 1, y: -1 });
        expect(anchorSigns('bottomRight')).toEqual({ x: -1, y: -1 });
    });
    test('DEFAULT_TRANSFORM fills the scene and locked default is a centered square', () => {
        expect(DEFAULT_TRANSFORM).toMatchObject({
            anchor: 'center',
            x: 0,
            y: 0,
            width: '100%',
            height: '100%'
        });
        expect(resolveTransform(undefined, canvas)).toMatchObject(growthBoxes.center);
        expect(DEFAULT_LOCKED_TRANSFORM).toMatchObject({
            anchor: 'center',
            x: 0,
            y: 0,
            size: '100%'
        });
        expect(resolveTransform(undefined, canvas, { lockedDimensions: true })).toMatchObject({
            x: 250,
            y: 0,
            width: 500,
            height: 500,
            centerX: 500,
            centerY: 250
        });
    });
    test('default full-scene box resolves identically for every anchor at x=y=0', () => {
        for (const anchor of ANCHORS) {
            expect(resolveTransform({ anchor }, canvas)).toMatchObject(growthBoxes[anchor]);
        }
    });
    test('fixed boxes at x=y=0 grow in each anchor direction', () => {
        for (const anchor of ANCHORS) {
            const resolved = resolveTransform({ anchor, width: 200, height: 100 }, canvas);
            expect({
                x: resolved.x,
                y: resolved.y,
                width: resolved.width,
                height: resolved.height,
                centerX: resolved.centerX,
                centerY: resolved.centerY
            }).toEqual(fixedBoxes[anchor]);
        }
    });
    test('positive x/y move inward from each anchor reference', () => {
        // topLeft: +x right, +y down.
        expect(resolveTransform({ anchor: 'topLeft', x: 10, y: 20, width: 100, height: 50 }, canvas)).toMatchObject({ x: 10, y: 20 });
        // topRight: +x left (anchor moves left, box grows left from its right edge).
        const topRight = resolveTransform({ anchor: 'topRight', x: 10, y: 20, width: 100, height: 50 }, canvas);
        expect(topRight).toMatchObject({ x: 890, y: 20, centerX: 940, centerY: 45 });
        // bottomRight: +x left, +y up.
        const bottomRight = resolveTransform({ anchor: 'bottomRight', x: 10, y: 20, width: 100, height: 50 }, canvas);
        expect(bottomRight).toMatchObject({ x: 890, y: 430, centerX: 940, centerY: 455 });
        // bottomCenter: +x right, +y up; topCenter: +x right, +y down.
        const bottomCenter = resolveTransform({ anchor: 'bottomCenter', x: 10, y: 20, width: 100, height: 50 }, canvas);
        expect(bottomCenter).toMatchObject({ x: 460, y: 430, centerX: 510, centerY: 455 });
        const topCenter = resolveTransform({ anchor: 'topCenter', x: 10, y: 20, width: 100, height: 50 }, canvas);
        expect(topCenter).toMatchObject({ x: 460, y: 20, centerX: 510, centerY: 45 });
        // left/right centre: +x inward, +y down.
        const rightCenter = resolveTransform({ anchor: 'rightCenter', x: 10, y: 20, width: 100, height: 50 }, canvas);
        expect(rightCenter).toMatchObject({ x: 890, y: 245, centerX: 940, centerY: 270 });
        const leftCenter = resolveTransform({ anchor: 'leftCenter', x: 10, y: 20, width: 100, height: 50 }, canvas);
        expect(leftCenter).toMatchObject({ x: 10, y: 245, centerX: 60, centerY: 270 });
    });
    test('anchor switching resets x/y to zero while preserving width/height or size', () => {
        const switched = switchAnchor({ anchor: 'topLeft', x: 12, y: 34, width: 200, height: 100, rotation: 15 }, 'bottomRight');
        expect(switched).toMatchObject({
            anchor: 'bottomRight',
            x: 0,
            y: 0,
            width: 200,
            height: 100,
            rotation: 15
        });
        const resolved = resolveTransform(switched, canvas);
        expect(resolved).toMatchObject({
            x: 800,
            y: 400,
            width: 200,
            height: 100
        });
        const locked = switchAnchor({ anchor: 'topLeft', x: 5, size: 120 }, 'bottomRight');
        expect(locked).toMatchObject({ anchor: 'bottomRight', x: 0, y: 0, size: 120 });
        expect(locked).not.toHaveProperty('width');
        expect(switchAnchor({ anchor: 'center', width: 100, height: 50 }, 'topLeft', true)).toMatchObject({ anchor: 'topLeft', x: 0, y: 0, size: '100%' });
    });
    test('wrong-mode fields are dropped by normalization', () => {
        const free = normalizeTransform({ anchor: 'center', width: 100, size: 50 });
        expect(free).toMatchObject({ width: 100, height: '100%' });
        expect(free).not.toHaveProperty('size');
        const locked = normalizeTransform({ anchor: 'center', width: 100, size: 50 }, true);
        expect(locked).toMatchObject({ size: 50 });
        expect(locked).not.toHaveProperty('width');
    });
});
describe('lengths and units', () => {
    test('parseLength accepts numbers, percentage and px strings and rejects invalid input', () => {
        expect(parseLength(12)).toEqual({ value: 12, unit: 'px' });
        expect(parseLength('25%')).toEqual({ value: 25, unit: '%' });
        expect(parseLength('120px')).toEqual({ value: 120, unit: 'px' });
        expect(parseLength('12.5')).toEqual({ value: 12.5, unit: 'px' });
        expect(parseLength(' 5 % ')).toEqual({ value: 5, unit: '%' });
        expect(parseLength('')).toBeNull();
        expect(parseLength('abc')).toBeNull();
        expect(parseLength(Number.NaN)).toBeNull();
        expect(parseLength(Number.POSITIVE_INFINITY)).toBeNull();
    });
    test('format/normalize/convert helpers round derived values sensibly and preserve units', () => {
        expect(formatLength(10, 'px')).toBe(10);
        expect(formatLength(12.34567, '%')).toBe('12.346%');
        expect(formatLength(-0.0001, '%')).toBe('0%');
        expect(normalizeLength('120px', 0)).toBe(120);
        expect(normalizeLength('33.33333%', 0)).toBe('33.333%');
        expect(normalizeLength('bad', '40%')).toBe('40%');
        expect(normalizeLength(Number.NaN, 5)).toBe(5);
        expect(lengthUnit('50%')).toBe('%');
        expect(lengthUnit('50px')).toBe('px');
        expect(lengthUnit(undefined, '10%')).toBe('%');
        expect(convertLength(100, 1000, '%')).toBe('10%');
        expect(convertLength('10%', 1000, 'px')).toBe(100);
        expect(convertLength('10%', 1000, 'px', 0)).toBe(100);
    });
    test('resolveLength resolves percent against the given basis with finite fallbacks', () => {
        expect(resolveLength(100, 1000)).toBe(100);
        expect(resolveLength('25%', 1000)).toBe(250);
        expect(resolveLength('50%', 500)).toBe(250);
        expect(resolveLength(undefined, 1000, '100%')).toBe(1000);
        expect(resolveLength(Number.NaN, 1000, 0)).toBe(0);
        expect(resolveLength('10%', Number.NaN)).toBe(0);
    });
});
describe('resolveTransform geometry', () => {
    test('px and percent fields mix per field and resolve against the correct scene axis', () => {
        const resolved = resolveTransform({
            anchor: 'topLeft',
            x: '10%',
            y: 20,
            width: '50%',
            height: 100
        }, canvas);
        expect(resolved).toMatchObject({
            x: 100,
            y: 20,
            width: 500,
            height: 100,
            centerX: 350,
            centerY: 70
        });
    });
    test('percent boxes track scene resize while px boxes stay fixed and may leave the scene', () => {
        const percent = { anchor: 'center', width: '50%', height: '50%' };
        expect(resolveTransform(percent, { width: 1000, height: 500 })).toMatchObject({
            width: 500,
            height: 250
        });
        expect(resolveTransform(percent, { width: 400, height: 800 })).toMatchObject({
            width: 200,
            height: 400,
            centerX: 200,
            centerY: 400
        });
        const fixed = resolveTransform({ anchor: 'topLeft', x: 900, y: 400, width: 300, height: 200 }, { width: 400, height: 300 });
        expect(fixed).toMatchObject({ x: 900, y: 400, width: 300, height: 200 });
        expect(fixed.centerX).toBe(1050);
        const off = resolveTransform({ anchor: 'center', x: -2000, y: 2000 }, canvas);
        expect(off.centerX).toBe(-1500);
        expect(off.centerY).toBe(2250);
    });
    test('rotation, mirror, opacity and blend are resolved around the box centre', () => {
        const resolved = resolveTransform({
            anchor: 'topLeft',
            width: 200,
            height: 100,
            rotation: 30,
            mirror: { x: true, y: false },
            opacity: 0.4,
            blend: 'add'
        }, canvas);
        expect(resolved.rotation).toBe(30);
        expect(resolved.mirrorX).toBe(true);
        expect(resolved.mirrorY).toBe(false);
        expect(resolved.opacity).toBe(0.4);
        expect(resolved.blend).toBe('add');
        expect(resolved.centerX).toBe(100);
        expect(resolved.centerY).toBe(50);
        expect(resolved).not.toHaveProperty('scaleX');
        expect(resolved).not.toHaveProperty('scaleY');
    });
    test('locked layers resolve square size against min(scene width, height) and transient scale clamps min 1px', () => {
        const wide = { width: 1000, height: 500 };
        expect(resolveTransform({ anchor: 'center', size: '50%' }, wide, { lockedDimensions: true })).toMatchObject({ x: 375, y: 125, width: 250, height: 250, centerX: 500, centerY: 250 });
        expect(resolveTransform({ anchor: 'topLeft', x: '10%', y: 20, size: 100 }, wide, {
            lockedDimensions: true
        })).toMatchObject({ x: 100, y: 20, width: 100, height: 100 });
        // Transient reaction scale multipliers apply before the 1px floor.
        expect(resolveTransform({ anchor: 'center', width: 100, height: 50 }, wide, {
            scaleX: 2,
            scaleY: 0.5
        })).toMatchObject({ width: 200, height: 25 });
        expect(resolveTransform({ anchor: 'center', width: 0.1, height: 100 }, wide, {
            scaleX: 0,
            scaleY: -2
        })).toMatchObject({ width: 1, height: 1 });
        expect(resolveTransform({ anchor: 'center', size: 100 }, wide, {
            lockedDimensions: true,
            scaleX: 1.5
        })).toMatchObject({ width: 150, height: 150 });
    });
    test('legacy runtime anchors/fields and invalid anchor fall back or are ignored', () => {
        const legacy = {
            anchor: 'fill',
            offset: { x: 0.3 },
            scale: 4,
            z: 7
        };
        const resolved = resolveTransform(legacy, canvas);
        expect(resolved.anchor).toBe('center');
        expect(resolved).toMatchObject(growthBoxes.center);
        expect('z' in resolved).toBe(false);
        expect('scaleX' in resolved).toBe(false);
        expect(BLEND_MODES).toEqual(['normal', 'add', 'screen', 'multiply']);
        expect(BLEND_MODES).not.toContain('overlay');
        // @ts-expect-error -- overlay was removed from the public BlendMode union.
        const overlay = 'overlay';
        expect(resolveTransform({ blend: overlay }, canvas).blend).toBe('normal');
        expect(resolveTransform({ blend: 'unsupported' }, canvas).blend).toBe('normal');
    });
    test('non-finite values fall back safely and dimensions clamp to at least 1px', () => {
        const resolved = resolveTransform({
            anchor: 'unknown',
            x: Number.NaN,
            y: Number.POSITIVE_INFINITY,
            width: 0,
            height: -50,
            opacity: 3,
            rotation: Number.NaN
        }, { width: 0, height: Number.NaN });
        expect(resolved.anchor).toBe('center');
        expect(resolved.width).toBe(1);
        expect(resolved.height).toBe(1);
        expect(resolved.opacity).toBe(1);
        expect(resolved.rotation).toBe(0);
        expect(resolved.centerX).toBe(0.5);
        expect(resolved.centerY).toBe(0.5);
    });
    test('Anchor and Length public types reject removed names', () => {
        const anchors = ['topCenter', 'bottomCenter', 'leftCenter', 'rightCenter'];
        const lengths = [12, '50%', '10px'];
        // @ts-expect-error -- unknown anchor names are rejected by the public type.
        const invalid = 'topMiddle';
        expect(anchors).toHaveLength(4);
        expect(lengths).toHaveLength(3);
        expect(invalid).toBe('topMiddle');
    });
});
