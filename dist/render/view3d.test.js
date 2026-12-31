import { describe, expect, test } from 'bun:test';
import { VIEW3D_DEFAULT_ENABLED, VIEW3D_DEFAULT_PITCH, VIEW3D_DEFAULT_ROTATE_BUTTON, VIEW3D_DEFAULT_YAW, VIEW3D_DEFAULT_ZOOM, VIEW3D_PITCH_MAX, VIEW3D_PITCH_MIN, VIEW3D_ROTATE_BUTTONS, VIEW3D_ZOOM_MAX, VIEW3D_ZOOM_MIN, clampView3DPitch, clampView3DZoom, normalizeView3DOptions, normalizeView3DYaw, pointInConvexQuad, quadLocalCoordinates, rotateButtonToDomButton, view3DCameraDirection, view3DRotateButtonToDomButton } from './view3d.js';
describe('view3d normalization', () => {
    test('defaults are flat, camera on the left, zoom 1 and controls enabled', () => {
        expect(VIEW3D_DEFAULT_ENABLED).toBe(false);
        expect(VIEW3D_DEFAULT_YAW).toBe(-20);
        expect(VIEW3D_DEFAULT_PITCH).toBe(28);
        expect(VIEW3D_DEFAULT_ZOOM).toBe(1);
        expect(VIEW3D_ZOOM_MIN).toBe(0.25);
        expect(VIEW3D_ZOOM_MAX).toBe(4);
        expect(VIEW3D_PITCH_MIN).toBe(-85);
        expect(VIEW3D_PITCH_MAX).toBe(85);
        expect(VIEW3D_ROTATE_BUTTONS).toEqual(['primary', 'middle', 'secondary']);
        expect(VIEW3D_DEFAULT_ROTATE_BUTTON).toBe('primary');
        expect(normalizeView3DOptions()).toEqual({
            enabled: false,
            angle: { yaw: -20, pitch: 28 },
            zoom: 1,
            rotate: true,
            zoomControl: true,
            rotateButton: 'primary'
        });
        expect(normalizeView3DOptions(null)).toMatchObject({ enabled: false });
        expect(normalizeView3DOptions(undefined, true)).toMatchObject({ enabled: true });
    });
    test('explicit boolean and object enabled values override defaults', () => {
        expect(normalizeView3DOptions(true)).toMatchObject({ enabled: true });
        expect(normalizeView3DOptions(false)).toMatchObject({ enabled: false });
        expect(normalizeView3DOptions({})).toMatchObject({ enabled: false });
        expect(normalizeView3DOptions({ enabled: true })).toMatchObject({ enabled: true });
        expect(normalizeView3DOptions({ enabled: false }, true)).toMatchObject({ enabled: false });
        expect(normalizeView3DOptions({}, true)).toMatchObject({ enabled: true });
        expect(normalizeView3DOptions({ enabled: 'yes' }, true)).toMatchObject({
            enabled: true
        });
        expect(normalizeView3DOptions({ enabled: 1 })).toMatchObject({ enabled: false });
    });
    test('normalizes angles, zoom, toggles and rotateButton with tolerant fallbacks', () => {
        const resolved = normalizeView3DOptions({
            enabled: true,
            angle: { yaw: 200, pitch: 100 },
            zoom: 99,
            rotate: false,
            zoomControl: false,
            rotateButton: 'secondary'
        });
        expect(resolved).toEqual({
            enabled: true,
            angle: { yaw: -160, pitch: 85 },
            zoom: 4,
            rotate: false,
            zoomControl: false,
            rotateButton: 'secondary'
        });
        const invalid = normalizeView3DOptions({
            enabled: true,
            angle: { yaw: Number.NaN, pitch: Number.POSITIVE_INFINITY },
            zoom: Number.NaN,
            rotate: 'no',
            zoomControl: 0,
            rotateButton: 'back'
        });
        expect(invalid).toEqual({
            enabled: true,
            angle: { yaw: -20, pitch: 28 },
            zoom: 1,
            rotate: true,
            zoomControl: true,
            rotateButton: 'primary'
        });
        const low = normalizeView3DOptions({ enabled: true, zoom: -3, angle: { pitch: -120 } });
        expect(low.zoom).toBe(0.25);
        expect(low.angle.pitch).toBe(-85);
    });
    test('yaw wraps to (-180, 180], pitch clamps and zoom clamps', () => {
        expect(normalizeView3DYaw(0)).toBe(0);
        expect(normalizeView3DYaw(180)).toBe(180);
        expect(normalizeView3DYaw(-180)).toBe(180);
        expect(normalizeView3DYaw(181)).toBe(-179);
        expect(normalizeView3DYaw(-181)).toBe(179);
        expect(normalizeView3DYaw(540)).toBe(180);
        expect(normalizeView3DYaw(-540)).toBe(180);
        expect(clampView3DPitch(-90)).toBe(-85);
        expect(clampView3DPitch(90)).toBe(85);
        expect(clampView3DZoom(0)).toBe(0.25);
        expect(clampView3DZoom(10)).toBe(4);
    });
    test('rotate button maps to DOM button indices and camera yaw places negative yaw on the left', () => {
        expect(rotateButtonToDomButton('primary')).toBe(0);
        expect(rotateButtonToDomButton('middle')).toBe(1);
        expect(rotateButtonToDomButton('secondary')).toBe(2);
        expect(view3DRotateButtonToDomButton('middle')).toBe(1);
        const left = view3DCameraDirection(-20, 28);
        const right = view3DCameraDirection(20, 28);
        expect(left.x).toBeLessThan(0);
        expect(right.x).toBeGreaterThan(0);
        expect(left.y).toBeGreaterThan(0);
        expect(left.z).toBeGreaterThan(0);
        expect(Math.hypot(left.x, left.y, left.z)).toBeCloseTo(1, 6);
    });
});
describe('view3d pointer geometry helpers', () => {
    const square = [
        { x: 10, y: 20 },
        { x: 50, y: 10 },
        { x: 60, y: 30 },
        { x: 20, y: 40 }
    ];
    test('pointInConvexQuad handles either winding, boundary points and degenerate quads', () => {
        expect(pointInConvexQuad({ x: 35, y: 25 }, square)).toBe(true);
        const reversed = [square[3], square[2], square[1], square[0]];
        expect(pointInConvexQuad({ x: 35, y: 25 }, reversed)).toBe(true);
        expect(pointInConvexQuad(square[0], square)).toBe(true);
        expect(pointInConvexQuad({ x: 5, y: 5 }, square)).toBe(false);
        expect(pointInConvexQuad({ x: 0, y: 0 }, [
            { x: 0, y: 0 },
            { x: 0, y: 0 },
            { x: 0, y: 0 },
            { x: 0, y: 0 }
        ])).toBe(false);
    });
    test('quadLocalCoordinates solves the TL/TR/BL affine mapping and rejects degenerate quads', () => {
        const center = quadLocalCoordinates({ x: 35, y: 25 }, square);
        expect(center?.u).toBeCloseTo(0.5, 2);
        expect(center?.v).toBeCloseTo(0.5, 2);
        const tl = quadLocalCoordinates(square[0], square);
        expect(tl?.u).toBeCloseTo(0, 9);
        expect(tl?.v).toBeCloseTo(0, 9);
        const br = quadLocalCoordinates(square[2], square);
        expect(br?.u).toBeCloseTo(1, 9);
        expect(br?.v).toBeCloseTo(1, 9);
        expect(quadLocalCoordinates({ x: 0, y: 0 }, [
            { x: 1, y: 1 },
            { x: 2, y: 2 },
            { x: 3, y: 3 },
            { x: 4, y: 4 }
        ])).toBeNull();
    });
});
