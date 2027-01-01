import { describe, expect, test } from 'bun:test';
import { color, gradient, resolveColor } from './paint.js';
import { DEFAULT_OUTLINE_COLOR, DEFAULT_OUTLINE_STYLE, DEFAULT_OUTLINE_THICKNESS, OUTLINE_THICKNESS_MAX, OUTLINE_THICKNESS_MIN, SCENE_OUTLINE_ALPHA_FACTOR, buildOutlinePrimitive, buildOutlinePrimitives, muteOutlineColor, normalizeOutline, outlineBoxCorners, outlineDashArray, outlineQuadCornersPath, outlineQuadPath, outlineSceneCorners } from './outline.js';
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
        expect(outline?.resizeCursor).toBe(false);
    });
    test('object overrides fields with tolerant fallbacks and clamps thickness', () => {
        const outline = normalizeOutline({
            style: 'corners',
            thickness: 99,
            color: '#ff0000',
            resizeCursor: true
        });
        expect(outline?.style).toBe('corners');
        expect(outline?.thickness).toBe(OUTLINE_THICKNESS_MAX);
        expect(outline?.stroke).toBe('rgba(255, 0, 0, 1.000)');
        expect(outline?.resizeCursor).toBe(true);
        expect(normalizeOutline({ resizeCursor: 'yes' })?.resizeCursor).toBe(false);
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
    const boxCorners = [
        { x: 100, y: 60 },
        { x: 180, y: 60 },
        { x: 180, y: 100 },
        { x: 100, y: 100 }
    ];
    test('outlineBoxCorners derives clockwise TL, TR, BR, BL including rotation', () => {
        expect(outlineBoxCorners(160, 90, 80, 40, 0)).toEqual([
            { x: 120, y: 70 },
            { x: 200, y: 70 },
            { x: 200, y: 110 },
            { x: 120, y: 110 }
        ]);
        const rotated = outlineBoxCorners(0, 0, 100, 20, 90);
        expect(rotated[0]?.x).toBeCloseTo(10, 3);
        expect(rotated[0]?.y).toBeCloseTo(-50, 3);
        expect(outlineBoxCorners(0, 0, 0, 0, 45).every((corner) => corner.x === 0)).toBe(true);
    });
    test('quad path is a closed path through the absolute corners', () => {
        expect(outlineQuadPath(boxCorners)).toBe('M 100 60 L 180 60 L 180 100 L 100 100 Z');
        // Arbitrary projected parallelogram still closes through all four corners.
        const skewed = [
            { x: 10, y: 20 },
            { x: 50, y: 5 },
            { x: 70, y: 35 },
            { x: 30, y: 50 }
        ];
        expect(outlineQuadPath(skewed)).toBe('M 10 20 L 50 5 L 70 35 L 30 50 Z');
    });
    test('corner path has four L brackets along adjacent edges and clamps arm length', () => {
        const path = outlineQuadCornersPath(boxCorners, 4);
        expect(path.match(/M /g)).toHaveLength(4);
        expect(path).not.toContain('Z');
        // Arm length is clamp(thickness*4, 8, 24) = 16 along each 80x40 box edge: TL bracket runs up? y-down:
        // from 16px below TL -> TL -> 16px right of TL.
        expect(path).toContain('M 100 76 L 100 60 L 116 60');
        expect(path).toContain('M 164 60 L 180 60 L 180 76');
        expect(path).toContain('M 180 84 L 180 100 L 164 100');
        expect(path).toContain('M 116 100 L 100 100 L 100 84');
        // Small box caps each arm at half the adjacent edge length so corners stay separate.
        const small = outlineQuadCornersPath([
            { x: 0, y: 0 },
            { x: 8, y: 0 },
            { x: 8, y: 10 },
            { x: 0, y: 10 }
        ], 8);
        expect(small).toContain('M 0 5 L 0 0 L 4 0');
        expect(small.match(/M /g)).toHaveLength(4);
        // Bracket arms follow projected/skewed edges rather than axis-aligned offsets.
        const skewed = outlineQuadCornersPath([
            { x: 10, y: 20 },
            { x: 50, y: 20 },
            { x: 70, y: 50 },
            { x: 30, y: 50 }
        ], 2);
        expect(skewed.match(/M /g)).toHaveLength(4);
        // TR->BR edge direction is (20,30), length ~36.056; 8px arm ends at (54.438, 26.656).
        expect(skewed).toContain('L 54.438 26.656');
    });
    test('dotted style produces a round-capped dash array; others do not', () => {
        expect(outlineDashArray('dotted', 2)).toBe('1.2 3.6');
        expect(outlineDashArray('dotted', 0)).toBe('1 2');
        expect(outlineDashArray('solid', 2)).toBeNull();
        expect(outlineDashArray('corners', 2)).toBeNull();
    });
    test('buildOutlinePrimitive emits absolute-coordinate SVG paths without a transform', () => {
        const geometry = {
            layerId: 'shape-1',
            type: 'shape',
            centerX: 160,
            centerY: 90,
            width: 80,
            height: 40,
            rotation: 30,
            corners: [
                { x: 132, y: 82 },
                { x: 166, y: 62 },
                { x: 188, y: 98 },
                { x: 154, y: 118 }
            ],
            style: 'dotted',
            thickness: 2,
            color: 'rgba(255, 209, 102, 1.000)',
            resizeCursor: false
        };
        const primitive = buildOutlinePrimitive(geometry);
        expect(primitive).toMatchObject({
            layerId: 'shape-1',
            style: 'dotted',
            color: 'rgba(255, 209, 102, 1.000)',
            thickness: 2,
            dashArray: '1.2 3.6',
            lineCap: 'round'
        });
        expect(primitive).not.toHaveProperty('transform');
        expect(primitive.d).toBe('M 132 82 L 166 62 L 188 98 L 154 118 Z');
        const corners = buildOutlinePrimitive({ ...geometry, style: 'corners', thickness: 4 });
        expect(corners.dashArray).toBeNull();
        expect(corners.lineCap).toBe('butt');
        expect(corners.d.match(/M /g)).toHaveLength(4);
        expect(corners.d).not.toContain('Z');
        expect(buildOutlinePrimitives([geometry])).toHaveLength(1);
        expect(buildOutlinePrimitives([])).toEqual([]);
    });
    test('scene outline helpers build the axis-aligned scene frame and a muted stroke', () => {
        expect(outlineSceneCorners(320, 180)).toEqual([
            { x: 0, y: 0 },
            { x: 320, y: 0 },
            { x: 320, y: 180 },
            { x: 0, y: 180 }
        ]);
        expect(outlineSceneCorners(Number.NaN, -5)).toEqual([
            { x: 0, y: 0 },
            { x: 0, y: 0 },
            { x: 0, y: 0 },
            { x: 0, y: 0 }
        ]);
        expect(SCENE_OUTLINE_ALPHA_FACTOR).toBe(0.4);
        // White desaturates halfway toward its luminance and keeps 40% alpha.
        expect(muteOutlineColor('rgba(244, 246, 255, 1.000)')).toBe('rgba(245, 246, 251, 0.400)');
        // Red blends halfway to its luminance (54) and reduces alpha.
        expect(muteOutlineColor('rgba(255, 0, 0, 1.000)')).toBe('rgba(155, 27, 27, 0.400)');
        // Existing translucent alpha multiplies by the factor; non-rgba strings pass through.
        expect(muteOutlineColor('rgba(0, 255, 0, 0.5)')).toBe('rgba(91, 219, 91, 0.200)');
        expect(muteOutlineColor('currentColor')).toBe('currentColor');
    });
    test('buildOutlinePrimitive carries layer/scene scope and scene corners use the same style', () => {
        const base = {
            layerId: 'shape-1',
            type: 'shape',
            centerX: 160,
            centerY: 90,
            width: 320,
            height: 180,
            rotation: 0,
            corners: outlineSceneCorners(320, 180),
            style: 'corners',
            thickness: 4,
            color: 'rgba(245, 245, 245, 0.400)',
            resizeCursor: false
        };
        const layerPrimitive = buildOutlinePrimitive(base);
        expect(layerPrimitive.scope).toBe('layer');
        const scenePrimitive = buildOutlinePrimitive({ ...base, scope: 'scene' });
        expect(scenePrimitive).toMatchObject({
            scope: 'scene',
            layerId: 'shape-1',
            style: 'corners',
            thickness: 4,
            dashArray: null,
            color: 'rgba(245, 245, 245, 0.400)'
        });
        expect(scenePrimitive.d.match(/M /g)).toHaveLength(4);
        const dottedScene = buildOutlinePrimitive({ ...base, scope: 'scene', style: 'dotted' });
        expect(dottedScene.scope).toBe('scene');
        expect(dottedScene.dashArray).toBe('2.4 7.2');
        expect(dottedScene.lineCap).toBe('round');
        expect(buildOutlinePrimitives([{ ...base, scope: 'scene' }])[0]?.scope).toBe('scene');
    });
});
