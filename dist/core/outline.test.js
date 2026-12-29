import { describe, expect, test } from 'bun:test';
import { color, gradient, resolveColor } from './paint.js';
import { DEFAULT_OUTLINE_COLOR, DEFAULT_OUTLINE_STYLE, DEFAULT_OUTLINE_THICKNESS, OUTLINE_THICKNESS_MAX, OUTLINE_THICKNESS_MIN, buildOutlinePrimitive, buildOutlinePrimitives, normalizeOutline, outlineCornersPath, outlineDashArray, outlineRectPath } from './outline.js';
describe('normalizeOutline', () => {
    test('disabled inputs resolve to null', () => {
        expect(normalizeOutline(false)).toBeNull();
        expect(normalizeOutline(undefined)).toBeNull();
        expect(normalizeOutline(null)).toBeNull();
    });
    test('true resolves to the documented accessible defaults', () => {
        const outline = normalizeOutline(true);
        expect(outline).not.toBeNull();
        expect(DEFAULT_OUTLINE_STYLE).toBe('solid');
        expect(DEFAULT_OUTLINE_THICKNESS).toBe(2);
        expect(DEFAULT_OUTLINE_COLOR).toBe('#f4f6ff');
        expect(outline?.style).toBe('solid');
        expect(outline?.thickness).toBe(2);
        expect(outline?.color.color).toBe('#f4f6ff');
        expect(outline?.stroke).toMatch(/^rgba\(/);
    });
    test('object overrides fields with tolerant fallbacks and clamps thickness', () => {
        const outline = normalizeOutline({
            style: 'corners',
            thickness: 99,
            color: '#ff0000'
        });
        expect(outline?.style).toBe('corners');
        expect(outline?.thickness).toBe(OUTLINE_THICKNESS_MAX);
        expect(outline?.stroke).toBe('rgba(255, 0, 0, 1.000)');
        const low = normalizeOutline({ thickness: -4 });
        expect(low?.thickness).toBe(OUTLINE_THICKNESS_MIN);
        expect(low?.style).toBe('solid');
        const invalid = normalizeOutline({
            style: 'dashed',
            thickness: Number.NaN
        });
        expect(invalid?.style).toBe('solid');
        expect(invalid?.thickness).toBe(2);
        const empty = normalizeOutline({});
        expect(empty?.style).toBe('solid');
        expect(empty?.thickness).toBe(2);
    });
    test('resolves Color and Gradient inputs through core paint helpers', () => {
        const translucent = normalizeOutline({ color: color('#00ff00', { opacity: 0.5 }) });
        expect(translucent?.stroke).toBe('rgba(0, 255, 0, 0.500)');
        const gradientOutline = normalizeOutline({
            color: gradient(['#ff0000', '#0000ff'])
        });
        const midpoint = gradientOutline?.stroke ?? '';
        expect(midpoint).toMatch(/^rgba\(/);
        expect(midpoint).not.toBe('rgba(255, 0, 0, 1.000)');
        expect(midpoint).not.toBe('rgba(0, 0, 255, 1.000)');
        expect(gradientOutline?.color.gradient).toBe(true);
        const invalid = normalizeOutline({ color: 'not-a-color' });
        expect(invalid?.color.key).toBe(resolveColor(DEFAULT_OUTLINE_COLOR).key);
    });
});
describe('outline geometry helpers', () => {
    test('solid rectangle path is a closed path around the origin', () => {
        expect(outlineRectPath(100, 40)).toBe('M -50 -20 L 50 -20 L 50 20 L -50 20 Z');
        expect(outlineRectPath(0, 10)).toContain('M 0');
    });
    test('corner path has four L brackets and clamps arm length', () => {
        const path = outlineCornersPath(200, 120, 4);
        expect(path.match(/M /g)).toHaveLength(4);
        expect(path).not.toContain('Z');
        // Arm length is clamp(thickness*4, 8, 24) = 16 and each bracket has two segments.
        expect(path).toContain('M -100 -44 L -100 -60 L -84 -60');
        const small = outlineCornersPath(10, 8, 8);
        expect(small).toContain('M -5 0 L -5 -4 L -1 -4');
        expect(small.match(/M /g)).toHaveLength(4);
    });
    test('dotted style produces a round-capped dash array; others do not', () => {
        expect(outlineDashArray('dotted', 2)).toBe('1.2 3.6');
        expect(outlineDashArray('dotted', 0)).toBe('1 2');
        expect(outlineDashArray('solid', 2)).toBeNull();
        expect(outlineDashArray('corners', 2)).toBeNull();
    });
    test('buildOutlinePrimitive emits rotated/translated SVG path primitives', () => {
        const geometry = {
            layerId: 'shape-1',
            type: 'shape',
            centerX: 160,
            centerY: 90,
            width: 80,
            height: 40,
            rotation: 30,
            style: 'dotted',
            thickness: 2,
            color: 'rgba(255, 209, 102, 1.000)'
        };
        const primitive = buildOutlinePrimitive(geometry);
        expect(primitive).toMatchObject({
            layerId: 'shape-1',
            style: 'dotted',
            transform: 'translate(160 90) rotate(30)',
            color: 'rgba(255, 209, 102, 1.000)',
            thickness: 2,
            dashArray: '1.2 3.6',
            lineCap: 'round'
        });
        expect(primitive.d).toBe('M -40 -20 L 40 -20 L 40 20 L -40 20 Z');
        const corners = buildOutlinePrimitive({ ...geometry, style: 'corners', thickness: 4 });
        expect(corners.dashArray).toBeNull();
        expect(corners.lineCap).toBe('butt');
        expect(corners.d.match(/M /g)).toHaveLength(4);
        expect(buildOutlinePrimitives([geometry])).toHaveLength(1);
        expect(buildOutlinePrimitives([])).toEqual([]);
    });
});
