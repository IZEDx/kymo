import { describe, expect, test } from 'bun:test';
import { VIEW3D_DEFAULT_ENABLED, VIEW3D_DEFAULT_PITCH, VIEW3D_DEFAULT_ROTATE_BUTTON, VIEW3D_DEFAULT_ROTATE_BUTTONS, VIEW3D_DEFAULT_YAW, VIEW3D_DEFAULT_ZOOM, VIEW3D_PITCH_MAX, VIEW3D_PITCH_MIN, VIEW3D_ROTATE_BASE_BUTTONS, VIEW3D_ROTATE_BUTTONS, VIEW3D_ROTATE_MODIFIERS, VIEW3D_ZOOM_MAX, VIEW3D_ZOOM_MIN, clampView3DPitch, clampView3DZoom, normalizeRotateButtons, normalizeView3DOptions, normalizeView3DYaw, parseView3DRotateButton, pointInConvexQuad, quadLocalCoordinates, rotateButtonListsEqual, rotateButtonMatchesEvent, rotateButtonToDomButton, rotateModifiersActive, view3DCameraDirection, view3DMatchesRotateButton, view3DRotateButtonToDomButton } from './view3d.js';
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
        expect(VIEW3D_ROTATE_BASE_BUTTONS).toEqual(['left', 'middle', 'right']);
        expect(VIEW3D_ROTATE_MODIFIERS).toEqual(['shift', 'ctrl', 'alt']);
        expect(VIEW3D_ROTATE_BUTTONS).toEqual([
            'left',
            'middle',
            'right',
            'shift_left',
            'ctrl_left',
            'alt_left',
            'shift_middle',
            'ctrl_middle',
            'alt_middle',
            'shift_right',
            'ctrl_right',
            'alt_right'
        ]);
        expect(VIEW3D_DEFAULT_ROTATE_BUTTON).toBe('left');
        expect(VIEW3D_DEFAULT_ROTATE_BUTTONS).toEqual(['left']);
        expect(normalizeView3DOptions()).toEqual({
            enabled: false,
            angle: { yaw: -20, pitch: 28 },
            zoom: 1,
            rotate: true,
            zoomControl: true,
            rotateButton: ['left']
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
            rotateButton: ['middle', 'shift_left']
        });
        expect(resolved).toEqual({
            enabled: true,
            angle: { yaw: -160, pitch: 85 },
            zoom: 4,
            rotate: false,
            zoomControl: false,
            rotateButton: ['middle', 'shift_left']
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
            rotateButton: ['left']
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
        expect(rotateButtonToDomButton('left')).toBe(0);
        expect(rotateButtonToDomButton('middle')).toBe(1);
        expect(rotateButtonToDomButton('right')).toBe(2);
        expect(rotateButtonToDomButton('shift_left')).toBe(0);
        expect(rotateButtonToDomButton('alt_right')).toBe(2);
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
describe('rotate button combos and modifier matching', () => {
    test('normalizes single values, arrays, invalid entries and empty defaults', () => {
        expect(normalizeRotateButtons(undefined)).toEqual(['left']);
        expect(normalizeRotateButtons(null)).toEqual(['left']);
        expect(normalizeRotateButtons([])).toEqual(['left']);
        expect(normalizeRotateButtons('right')).toEqual(['right']);
        expect(normalizeRotateButtons(['shift_left', 'middle'])).toEqual(['shift_left', 'middle']);
        expect(normalizeRotateButtons(['bogus', 'middle', 'primary', 7])).toEqual(['middle']);
        expect(normalizeRotateButtons(['bogus'])).toEqual(['left']);
        expect(normalizeView3DOptions({ rotateButton: 'shift_left' }).rotateButton).toEqual([
            'shift_left'
        ]);
        expect(normalizeView3DOptions({ rotateButton: ['middle', 'shift_left'] }).rotateButton).toEqual(['middle', 'shift_left']);
    });
    test('parses combos and matches exact modifier sets with meta ignored', () => {
        expect(parseView3DRotateButton('shift_left')).toEqual({
            button: 'left',
            shift: true,
            ctrl: false,
            alt: false
        });
        expect(parseView3DRotateButton('ctrl_right')).toEqual({
            button: 'right',
            shift: false,
            ctrl: true,
            alt: false
        });
        expect(parseView3DRotateButton('primary')).toBeNull();
        expect(rotateButtonMatchesEvent('left', {
            button: 0,
            shiftKey: false,
            ctrlKey: false,
            altKey: false
        })).toBe(true);
        expect(rotateButtonMatchesEvent('left', { button: 0, shiftKey: true })).toBe(false);
        expect(rotateButtonMatchesEvent('shift_left', { button: 0, shiftKey: true })).toBe(true);
        expect(rotateButtonMatchesEvent('shift_left', {
            button: 0,
            shiftKey: true,
            ctrlKey: true
        })).toBe(false);
        expect(rotateButtonMatchesEvent('shift_left', { button: 1, shiftKey: true })).toBe(false);
        expect(rotateButtonMatchesEvent('alt_right', {
            button: 2,
            shiftKey: false,
            ctrlKey: false,
            altKey: true
        })).toBe(true);
        expect(view3DMatchesRotateButton(['middle', 'shift_left'], { button: 1 })).toBe(true);
        expect(view3DMatchesRotateButton(['middle', 'shift_left'], { button: 0, shiftKey: true })).toBe(true);
        expect(view3DMatchesRotateButton(['middle', 'shift_left'], { button: 0 })).toBe(false);
        expect(view3DMatchesRotateButton(undefined, { button: 0 })).toBe(true);
    });
    test('modifier-active detection ignores unmodified combos and compares arrays', () => {
        expect(rotateModifiersActive(['middle', 'shift_left'], { shiftKey: true })).toBe(true);
        expect(rotateModifiersActive(['middle', 'shift_left'], {})).toBe(false);
        expect(rotateModifiersActive(['left'], { shiftKey: true })).toBe(false);
        expect(rotateModifiersActive(['shift_left'], { shiftKey: true, ctrlKey: true })).toBe(false);
        expect(rotateModifiersActive(['alt_middle'], { altKey: true })).toBe(true);
        expect(rotateButtonListsEqual(['left', 'middle'], ['left', 'middle'])).toBe(true);
        expect(rotateButtonListsEqual(['left', 'middle'], ['middle', 'left'])).toBe(false);
        expect(rotateButtonListsEqual(['left'], ['left', 'middle'])).toBe(false);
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
