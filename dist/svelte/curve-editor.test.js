import { describe, expect, test } from 'bun:test';
import { DEFAULT_SIGNAL_CURVE, DEFAULT_SIGNAL_CURVE_BOUNDS, SIGNAL_CURVE_MAX_POINTS, SIGNAL_CURVE_MIN_POINT_GAP, normalizeSignalCurve } from '../core/signal-curve.js';
import { CURVE_EDITOR_DEFAULT_ASPECT_RATIO, CURVE_EDITOR_GRID_STEPS, CURVE_EDITOR_HIT_RADIUS, CURVE_EDITOR_SNAP_STEP, applyCurveEditorClick, buildCurveEditorPath, commitCurveEditorBoundText, curveBendPoint, curveHitCursor, curveInputValue, curveOutputValue, curvePointAriaLabel, curvePointerNormalized, curveSegmentAriaLabel, deleteCurvePoint, dragCurveEditorBound, dragSegmentCurvature, formatCurveCurvatureText, formatCurveNumber, hitTestCurveEditor, insertCurvePoint, isCurveEditorClick, isUnitSignalCurveBounds, moveCurveEditorCrosshair, moveCurvePoint, moveCurvePointByKey, normalizeCurveEditorAspectRatio, normalizeCurveEditorBounds, normalizedFromCurveInput, normalizedFromCurveOutput, parseCurveEditorBoundText, setCurveEditorBound, setSegmentCurvature, signalCurveBoundsEqual, snapCurveEditorValue, stepCurveEditorBound, stepCurveSegmentByKey, updateCurveEditorClickState } from './curve-editor.js';
const linear = DEFAULT_SIGNAL_CURVE;
const threePoint = {
    points: [
        { x: 0, y: 0 },
        { x: 0.5, y: 0.5 },
        { x: 1, y: 1 }
    ],
    segments: [{ curvature: 0.4 }, { curvature: -0.2 }]
};
const bent = {
    points: [
        { x: 0, y: 0 },
        { x: 1, y: 1 }
    ],
    segments: [{ curvature: 0.5 }]
};
describe('CurveEditor formatting and labels', () => {
    test('formatCurveNumber rounds compactly without grouping', () => {
        expect(formatCurveNumber(1)).toBe('1');
        expect(formatCurveNumber(0.5)).toBe('0.5');
        expect(formatCurveNumber(1.23456)).toBe('1.235');
        expect(formatCurveNumber(-0.0001)).toBe('0');
        expect(formatCurveNumber(1000.5)).toBe('1000.5');
        expect(formatCurveNumber(Number.NaN)).toBe('0');
    });
    test('labels points, segments and curvature text', () => {
        expect(curvePointAriaLabel(threePoint, 1, DEFAULT_SIGNAL_CURVE_BOUNDS)).toBe('Point 2 of 3: input 0.5, output 0.5');
        expect(curvePointAriaLabel(threePoint, 1, { input: [0, 10], output: [1, 2] })).toBe('Point 2 of 3: input 0.5, output 0.5 (signal input 5, signal output 1.5)');
        expect(curveSegmentAriaLabel(0)).toBe('Segment 1 curvature');
        expect(formatCurveCurvatureText(0)).toBe('curvature 0, straight');
        expect(formatCurveCurvatureText(0.35)).toBe('curvature 0.35, bowed up');
        expect(formatCurveCurvatureText(-0.5)).toBe('curvature -0.5, bowed down');
        expect(formatCurveCurvatureText(4)).toBe('curvature 1, bowed up');
    });
    test('snap values to the 0.25 grid and normalise aspect ratios/bounds', () => {
        expect(CURVE_EDITOR_GRID_STEPS).toEqual([0, 0.25, 0.5, 0.75, 1]);
        expect(CURVE_EDITOR_SNAP_STEP).toBe(0.25);
        expect(snapCurveEditorValue(0.37)).toBe(0.25);
        expect(snapCurveEditorValue(0.38)).toBe(0.5);
        expect(snapCurveEditorValue(-2)).toBe(0);
        expect(snapCurveEditorValue(Number.NaN)).toBe(0);
        expect(normalizeCurveEditorAspectRatio(undefined)).toBe(CURVE_EDITOR_DEFAULT_ASPECT_RATIO);
        expect(normalizeCurveEditorAspectRatio(1.5)).toBe('1.5');
        expect(normalizeCurveEditorAspectRatio('3/2')).toBe('3 / 2');
        expect(normalizeCurveEditorAspectRatio(' 3 / 2 ')).toBe('3 / 2');
        expect(normalizeCurveEditorAspectRatio('2')).toBe('2');
        expect(normalizeCurveEditorAspectRatio(-2)).toBe('1 / 1');
        expect(normalizeCurveEditorAspectRatio('0 / 2')).toBe('1 / 1');
        expect(normalizeCurveEditorAspectRatio('bad')).toBe('1 / 1');
        expect(normalizeCurveEditorBounds({ input: [10, 0], output: [2, -1] })).toEqual({
            input: [0, 10],
            output: [-1, 2]
        });
        expect(normalizeCurveEditorBounds({ input: [3, 3], output: [7] })).toEqual({
            input: [3, 3],
            output: [7, 7]
        });
    });
    test('domain mapping helpers support inverted bounds and zero spans', () => {
        const bounds = { input: [10, 0], output: [-2, 2] };
        expect(curveInputValue(bounds, 0.25)).toBeCloseTo(7.5, 12);
        expect(curveOutputValue(bounds, 0.75)).toBeCloseTo(1, 12);
        expect(normalizedFromCurveInput(bounds, 7.5)).toBeCloseTo(0.25, 12);
        expect(normalizedFromCurveOutput(bounds, 1)).toBeCloseTo(0.75, 12);
        expect(isUnitSignalCurveBounds(DEFAULT_SIGNAL_CURVE_BOUNDS)).toBe(true);
        expect(isUnitSignalCurveBounds({ input: [0, 1], output: [0, 2] })).toBe(false);
        expect(normalizedFromCurveInput({ input: [3, 3], output: [0, 1] }, 5)).toBe(0);
        expect(curveInputValue({ input: [3, 3], output: [0, 1] }, 0.5)).toBe(3);
    });
});
describe('CurveEditor hit testing and cursors', () => {
    test('hits points before bends and empty space', () => {
        const plot = { curve: linear, plotWidth: 200, plotHeight: 200 };
        expect(hitTestCurveEditor({ ...plot, pointer: { x: 0, y: 0 } })).toEqual({
            kind: 'point',
            index: 0,
            fixed: true
        });
        expect(hitTestCurveEditor({ ...plot, pointer: { x: 1, y: 1 } })).toEqual({
            kind: 'point',
            index: 1,
            fixed: true
        });
        // Midpoint of a straight curve is the bend handle (not a point).
        expect(hitTestCurveEditor({ ...plot, pointer: { x: 0.5, y: 0.5 } })).toEqual({
            kind: 'bend',
            segmentIndex: 0
        });
        expect(hitTestCurveEditor({ ...plot, pointer: { x: 0.2, y: 0.8 } })).toEqual({
            kind: 'empty'
        });
        expect(curveBendPoint(bent, 0)).toEqual({ x: 0.5, y: 0.75 });
        expect(curveBendPoint(bent, 2)).toBeNull();
        const descendingBent = {
            points: [
                { x: 0.1, y: 0.8 },
                { x: 0.9, y: 0.2 }
            ],
            segments: [{ curvature: 0.5 }]
        };
        expect(curveBendPoint(descendingBent, 0)).toEqual({ x: 0.5, y: 0.65 });
        // Interior point hit wins over bend; radius respects CSS px scaling.
        expect(hitTestCurveEditor({ ...plot, curve: threePoint, pointer: { x: 0.5, y: 0.5 } })).toEqual({ kind: 'point', index: 1, fixed: false });
        const radiusOffset = (CURVE_EDITOR_HIT_RADIUS - 2) / 200;
        expect(hitTestCurveEditor({ ...plot, pointer: { x: 0.5 + radiusOffset, y: 0.5 } })).toEqual({ kind: 'bend', segmentIndex: 0 });
        expect(hitTestCurveEditor({
            ...plot,
            pointer: { x: 0.5 + (CURVE_EDITOR_HIT_RADIUS + 3) / 200, y: 0.2 }
        })).toEqual({ kind: 'empty' });
    });
    test('hit-tests across the crosshair positions without intercepting points, bends or empty plot', () => {
        const plot = { curve: linear, plotWidth: 200, plotHeight: 200 };
        // Default crosshair centre (0.5, 0.5): bend on a linear curve, point when an interior point sits there.
        expect(hitTestCurveEditor({ ...plot, pointer: { x: 0.5, y: 0.5 } })).toEqual({
            kind: 'bend',
            segmentIndex: 0
        });
        expect(hitTestCurveEditor({ ...plot, curve: threePoint, pointer: { x: 0.5, y: 0.5 } })).toEqual({ kind: 'point', index: 1, fixed: false });
        // Along the horizontal and vertical crosshair arms the plot stays targetable (empty where no target sits).
        for (const pointer of [
            { x: 0.5, y: 0.9 },
            { x: 0.5, y: 0.1 },
            { x: 0.1, y: 0.5 },
            { x: 0.9, y: 0.5 }
        ]) {
            expect(hitTestCurveEditor({ ...plot, pointer })).toEqual({ kind: 'empty' });
        }
        // Crosshair centre at a curve endpoint still hits the endpoint and reports its cursor.
        expect(hitTestCurveEditor({ ...plot, pointer: { x: 0, y: 0 } })).toEqual({
            kind: 'point',
            index: 0,
            fixed: true
        });
    });
    test('maps hit types to hover cursors and removes them when disabled', () => {
        expect(curveHitCursor({ kind: 'point', index: 1, fixed: false })).toBe('move');
        expect(curveHitCursor({ kind: 'point', index: 0, fixed: true })).toBe('default');
        expect(curveHitCursor({ kind: 'point', index: 0, fixed: true }, false, true)).toBe('ns-resize');
        expect(curveHitCursor({ kind: 'bend', segmentIndex: 0 })).toBe('ns-resize');
        expect(curveHitCursor({ kind: 'empty' })).toBe('default');
        expect(curveHitCursor({ kind: 'point', index: 1, fixed: false }, true)).toBe('default');
    });
    test('maps client coordinates to normalised plot coordinates with clamping', () => {
        const rect = { left: 100, top: 50, width: 200, height: 100 };
        expect(curvePointerNormalized(150, 100, rect)).toEqual({ x: 0.25, y: 0.5 });
        expect(curvePointerNormalized(0, 500, rect)).toEqual({ x: 0, y: 0 });
        expect(curvePointerNormalized(999, -100, rect)).toEqual({ x: 1, y: 1 });
        expect(curvePointerNormalized(10, 10, { left: 0, top: 0, width: 0, height: 0 })).toEqual({
            x: 0,
            y: 0
        });
        expect(isCurveEditorClick(0, 0, 2, 2)).toBe(true);
        expect(isCurveEditorClick(0, 0, 3, 0)).toBe(true);
        expect(isCurveEditorClick(0, 0, 4, 0)).toBe(false);
    });
});
describe('CurveEditor point and segment edits', () => {
    test('insertCurvePoint clamps position, splits segment and inherits curvature', () => {
        const result = insertCurvePoint(bent, 2, -1);
        expect(result.changed).toBe(true);
        expect(result.index).toBe(1);
        expect(result.curve.points).toEqual([
            { x: 0, y: 0 },
            { x: 1 - SIGNAL_CURVE_MIN_POINT_GAP, y: 0 },
            { x: 1, y: 1 }
        ]);
        expect(result.curve.segments).toEqual([{ curvature: 0.5 }, { curvature: 0.5 }]);
        const middle = insertCurvePoint(threePoint, 0.25, 0.7);
        expect(middle.index).toBe(1);
        expect(middle.curve.points.map((point) => point.x)).toEqual([0, 0.25, 0.5, 1]);
        expect(middle.curve.segments).toEqual([
            { curvature: 0.4 },
            { curvature: 0.4 },
            { curvature: -0.2 }
        ]);
    });
    test('insertCurvePoint rejects the 64-point cap and segments without room', () => {
        const points = Array.from({ length: SIGNAL_CURVE_MAX_POINTS }, (_, index) => ({
            x: index / (SIGNAL_CURVE_MAX_POINTS - 1),
            y: index / (SIGNAL_CURVE_MAX_POINTS - 1)
        }));
        const segments = Array.from({ length: SIGNAL_CURVE_MAX_POINTS - 1 }, () => ({
            curvature: 0
        }));
        const capped = normalizeSignalCurve({ points, segments });
        const full = insertCurvePoint(capped, 0.5, 0.5);
        expect(full.changed).toBe(false);
        expect(full.reason).toBe('max-points');
        const tight = normalizeSignalCurve({
            points: [
                { x: 0, y: 0 },
                { x: 0.005, y: 0.5 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 0 }, { curvature: 0 }]
        });
        const noRoom = insertCurvePoint(tight, 0.002, 0.5);
        expect(noRoom.changed).toBe(false);
        expect(noRoom.reason).toBe('no-room');
    });
    test('deleteCurvePoint joins neighbours with a straight segment; endpoints are fixed', () => {
        const deleted = deleteCurvePoint(threePoint, 1);
        expect(deleted.changed).toBe(true);
        expect(deleted.curve.points).toEqual([
            { x: 0, y: 0 },
            { x: 1, y: 1 }
        ]);
        expect(deleted.curve.segments).toEqual([{ curvature: 0 }]);
        expect(deleted.focusIndex).toBeNull();
        const four = {
            points: [
                { x: 0, y: 0 },
                { x: 0.25, y: 0.4 },
                { x: 0.7, y: 0.6 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 0.3 }, { curvature: -0.2 }, { curvature: 0.5 }]
        };
        const deletedMiddle = deleteCurvePoint(four, 1);
        expect(deletedMiddle.changed).toBe(true);
        expect(deletedMiddle.curve.points.map((point) => point.x)).toEqual([0, 0.7, 1]);
        expect(deletedMiddle.curve.segments).toEqual([{ curvature: 0 }, { curvature: 0.5 }]);
        expect(deletedMiddle.focusIndex).toBe(1);
        expect(deleteCurvePoint(threePoint, 0)).toMatchObject({ changed: false, reason: 'fixed' });
        expect(deleteCurvePoint(threePoint, 2)).toMatchObject({ changed: false, reason: 'fixed' });
        expect(deleteCurvePoint(threePoint, 9)).toMatchObject({
            changed: false,
            reason: 'invalid'
        });
    });
    test('moveCurvePoint clamps to neighbours and 0..1, edits endpoints only when enabled and snaps on grid', () => {
        const moved = moveCurvePoint(threePoint, 1, -5, 2);
        expect(moved.changed).toBe(true);
        expect(moved.curve.points[1]).toEqual({
            x: SIGNAL_CURVE_MIN_POINT_GAP,
            y: 1
        });
        const movedRight = moveCurvePoint(threePoint, 1, 0.9, 0.25);
        expect(movedRight.curve.points[1]).toEqual({ x: 0.9, y: 0.25 });
        expect(moveCurvePoint(threePoint, 0, 0.5, 0.5)).toMatchObject({
            changed: false,
            reason: 'fixed'
        });
        expect(moveCurvePoint(threePoint, 2, 0.5, 0.5)).toMatchObject({
            changed: false,
            reason: 'fixed'
        });
        expect(moveCurvePoint(threePoint, 5, 0.5, 0.5)).toMatchObject({
            changed: false,
            reason: 'invalid'
        });
        // Editable endpoints only move vertically and keep x pinned at 0/1.
        const endpointStart = moveCurvePoint(threePoint, 0, 0.7, 0.3, {
            editableEndpoints: true
        });
        expect(endpointStart.changed).toBe(true);
        expect(endpointStart.curve.points[0]).toEqual({ x: 0, y: 0.3 });
        const endpointEnd = moveCurvePoint(threePoint, 2, 0.2, 0.8, {
            editableEndpoints: true
        });
        expect(endpointEnd.curve.points[2]).toEqual({ x: 1, y: 0.8 });
        const endpointSnap = moveCurvePoint(threePoint, 2, 0.2, 0.68, {
            editableEndpoints: true,
            snap: true
        });
        expect(endpointSnap.curve.points[2]).toEqual({ x: 1, y: 0.75 });
        expect(moveCurvePoint(threePoint, 0, 0.7, 0.68, { editableEndpoints: true, snap: true }).curve
            .points[0]).toEqual({ x: 0, y: 0.75 });
        // Interior snapping applies to both axes before neighbour clamping.
        const snappedInterior = moveCurvePoint(threePoint, 1, 0.38, 0.68, { snap: true });
        expect(snappedInterior.curve.points[1]).toEqual({ x: 0.5, y: 0.75 });
        const snappedClamped = moveCurvePoint(threePoint, 1, 0.02, 0.97, { snap: true });
        expect(snappedClamped.curve.points[1].x).toBe(SIGNAL_CURVE_MIN_POINT_GAP);
        expect(snappedClamped.curve.points[1].y).toBe(1);
    });
    test('setSegmentCurvature and dragSegmentCurvature follow the geometric symmetric bend formula', () => {
        expect(setSegmentCurvature(threePoint, 0, 2)).toMatchObject({
            changed: true,
            curvature: 1
        });
        expect(setSegmentCurvature(threePoint, 0, -2).curvature).toBe(-1);
        expect(setSegmentCurvature(threePoint, 4, 0.2)).toMatchObject({ changed: false });
        expect(setSegmentCurvature(threePoint, 0, 0.4)).toMatchObject({
            changed: false,
            curvature: 0.4
        });
        // Linear 0..1 segment: half-height pointer (y = 0.75) gives r = 0.5 -> p = 2 -> k = 0.5.
        const curved = dragSegmentCurvature(linear, 0, { x: 0.1, y: 0.75 });
        expect(curved.curvature).toBeCloseTo(0.5, 10);
        expect(curved.curve.segments[0].curvature).toBeCloseTo(0.5, 10);
        // Symmetric down bend and geometric direction independence for descending segments.
        expect(dragSegmentCurvature(linear, 0, { x: 0.9, y: 0.25 }).curvature).toBeCloseTo(-0.5, 10);
        const descending = {
            points: [
                { x: 0, y: 1 },
                { x: 1, y: 0 }
            ],
            segments: [{ curvature: 0 }]
        };
        expect(dragSegmentCurvature(descending, 0, { x: 0.2, y: 0.75 }).curvature).toBeCloseTo(0.5, 10);
        expect(dragSegmentCurvature(descending, 0, { x: 0.8, y: 0.25 }).curvature).toBeCloseTo(-0.5, 10);
        // Pointer at the high/low endpoint height reaches k = +/-1.
        expect(dragSegmentCurvature(linear, 0, { x: 0.5, y: 1 }).curvature).toBe(1);
        expect(dragSegmentCurvature(linear, 0, { x: 0.5, y: 0 }).curvature).toBe(-1);
        // Snap option snaps the pointer height to the nearest 0.25 before deriving curvature.
        expect(dragSegmentCurvature(linear, 0, { x: 0.5, y: 0.68 }, { snap: true }).curvature).toBe(0.5);
        expect(dragSegmentCurvature(linear, 0, { x: 0.5, y: 0.68 }).curvature).not.toBeCloseTo(0.5, 3);
        // Flat segments have no vertical span and return unchanged.
        const flat = {
            points: [
                { x: 0, y: 0 },
                { x: 0.25, y: 0.5 },
                { x: 0.75, y: 0.5 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 0 }, { curvature: 0.3 }, { curvature: 0 }]
        };
        const flatDrag = dragSegmentCurvature(flat, 1, { x: 0.5, y: 0.9 });
        expect(flatDrag.changed).toBe(false);
        expect(flatDrag.curvature).toBe(0.3);
        expect(dragSegmentCurvature(flat, 1, { x: 0.5, y: 0.9 }, { snap: true }).changed).toBe(false);
        expect(dragSegmentCurvature(linear, 0, { x: 0.5, y: 0.5 }).changed).toBe(false);
    });
});
describe('CurveEditor clicks and keyboard helpers', () => {
    test('single click empty clears without adding; double click empty adds', () => {
        const empty = { kind: 'empty' };
        const single = applyCurveEditorClick(linear, empty, 1, { x: 0.5, y: 0.5 });
        expect(single.changed).toBe(false);
        expect(single.action).toBe('clear');
        expect(single.selection).toBeNull();
        const double = applyCurveEditorClick(linear, empty, 2, { x: 0.5, y: 0.5 });
        expect(double.changed).toBe(true);
        expect(double.action).toBe('insert');
        expect(double.curve.points).toHaveLength(3);
        expect(double.selection).toEqual({ kind: 'point', index: 1 });
        expect(double.focusPointIndex).toBe(1);
        expect(double.announcement).toBe('Point added');
    });
    test('double click point deletes, fixed endpoints ignored with announcement', () => {
        const point = { kind: 'point', index: 1, fixed: false };
        const deleted = applyCurveEditorClick(threePoint, point, 2, { x: 0.5, y: 0.5 });
        expect(deleted.changed).toBe(true);
        expect(deleted.action).toBe('delete');
        expect(deleted.curve.points).toHaveLength(2);
        expect(deleted.selection).toBeNull();
        expect(deleted.announcement).toBe('Point deleted');
        const fixed = applyCurveEditorClick(threePoint, { kind: 'point', index: 0, fixed: true }, 2, { x: 0, y: 0 });
        expect(fixed.changed).toBe(false);
        expect(fixed.action).toBe('ignored');
        expect(fixed.announcement).toBe('Fixed endpoints cannot be deleted');
        // Single click selects an editable endpoint but still does not select a locked one.
        const endpointSingle = applyCurveEditorClick(threePoint, { kind: 'point', index: 0, fixed: true }, 1, { x: 0, y: 0 }, { editableEndpoints: true });
        expect(endpointSingle.action).toBe('select-point');
        expect(endpointSingle.selection).toEqual({ kind: 'point', index: 0 });
        expect(applyCurveEditorClick(threePoint, { kind: 'point', index: 0, fixed: true }, 1, { x: 0, y: 0 }, { editableEndpoints: false }).action).toBe('ignored');
        const bend = applyCurveEditorClick(threePoint, { kind: 'bend', segmentIndex: 0 }, 2, {
            x: 0.25,
            y: 0.5
        });
        expect(bend.action).toBe('select-segment');
        expect(bend.selection).toEqual({ kind: 'segment', index: 0 });
    });
    test('click history detects double clicks within interval and slop only', () => {
        const base = { time: 1000, x: 10, y: 10, hitKey: 'empty' };
        const first = updateCurveEditorClickState(null, base);
        expect(first.count).toBe(1);
        expect(first.state).toEqual(base);
        const second = updateCurveEditorClickState(first.state, {
            ...base,
            time: 1200,
            x: 12,
            y: 11
        });
        expect(second.count).toBe(2);
        expect(second.state).toBeNull();
        const tooLate = updateCurveEditorClickState(first.state, { ...base, time: 2000 });
        expect(tooLate.count).toBe(1);
        const tooFar = updateCurveEditorClickState(first.state, { ...base, time: 1100, x: 40 });
        expect(tooFar.count).toBe(1);
        const otherTarget = updateCurveEditorClickState(first.state, {
            ...base,
            time: 1100,
            hitKey: 'point:1'
        });
        expect(otherTarget.count).toBe(1);
    });
    test('crosshair and point keyboard moves use 0.01 / Shift 0.1 steps and clamp', () => {
        expect(moveCurveEditorCrosshair({ x: 0.5, y: 0.5 }, 'ArrowRight')).toEqual({
            x: 0.51,
            y: 0.5,
            handled: true
        });
        expect(moveCurveEditorCrosshair({ x: 0.5, y: 0.5 }, 'ArrowDown', true)).toEqual({
            x: 0.5,
            y: 0.4,
            handled: true
        });
        expect(moveCurveEditorCrosshair({ x: 0, y: 1 }, 'ArrowLeft')).toMatchObject({
            x: 0,
            y: 1,
            handled: true
        });
        expect(moveCurveEditorCrosshair({ x: 0.5, y: 0.5 }, 'Enter')).toEqual({
            x: 0.5,
            y: 0.5,
            handled: false
        });
        const moved = moveCurvePointByKey(threePoint, 1, 'ArrowUp', true);
        expect(moved.handled).toBe(true);
        expect(moved.changed).toBe(true);
        expect(moved.curve.points[1].y).toBeCloseTo(0.6, 10);
        expect(moveCurvePointByKey(threePoint, 1, 'KeyA')).toMatchObject({
            handled: false,
            changed: false
        });
        // Editable endpoints move only y; x arrows are handled no-ops.
        const endpointUp = moveCurvePointByKey(threePoint, 0, 'ArrowUp', false, {
            editableEndpoints: true
        });
        expect(endpointUp.handled).toBe(true);
        expect(endpointUp.changed).toBe(true);
        expect(endpointUp.curve.points[0]).toEqual({ x: 0, y: 0.01 });
        const endpointLeft = moveCurvePointByKey(threePoint, 0, 'ArrowLeft', false, {
            editableEndpoints: true
        });
        expect(endpointLeft).toMatchObject({ handled: true, changed: false });
        expect(endpointLeft.curve.points[0].x).toBe(0);
        const endpointLocked = moveCurvePointByKey(threePoint, 0, 'ArrowUp', false, {
            editableEndpoints: false
        });
        expect(endpointLocked).toMatchObject({ handled: true, changed: false });
        expect(endpointLocked.curve.points[0].y).toBe(0);
    });
    test('segment keyboard steps clamp, reset and handle Home/End', () => {
        const up = stepCurveSegmentByKey(threePoint, 0, 'ArrowUp');
        expect(up.handled).toBe(true);
        expect(up.curvature).toBeCloseTo(0.45, 10);
        const down = stepCurveSegmentByKey(threePoint, 0, 'ArrowDown', true);
        expect(down.handled).toBe(true);
        expect(down.curvature).toBeCloseTo(0.15, 10);
        expect(stepCurveSegmentByKey(threePoint, 0, 'Home')).toMatchObject({
            curvature: -1
        });
        expect(stepCurveSegmentByKey(threePoint, 0, 'End')).toMatchObject({ curvature: 1 });
        expect(stepCurveSegmentByKey(threePoint, 0, '0')).toMatchObject({ curvature: 0 });
        expect(stepCurveSegmentByKey(threePoint, 0, 'KeyX')).toMatchObject({
            handled: false,
            changed: false
        });
    });
});
describe('CurveEditor bounds editing', () => {
    test('setCurveEditorBound clamps while preserving ascending orientation and min span', () => {
        const bounds = { input: [0, 10], output: [0, 1] };
        const low = setCurveEditorBound(bounds, 'input-low', 20);
        expect(low.clamped).toBe(true);
        expect(low.value).toBeLessThan(10);
        expect(low.bounds.input[1] - low.bounds.input[0]).toBeCloseTo(1e-6 * Math.max(1, Math.abs(low.bounds.input[0]), 10), 12);
        const high = setCurveEditorBound(bounds, 'input-high', -5);
        expect(high.clamped).toBe(true);
        expect(high.bounds.input[1]).toBeGreaterThan(high.bounds.input[0]);
        expect(high.bounds.input[0]).toBe(0);
    });
    test('inverted bounds are sorted ascending and edits clamp low <= high', () => {
        const inverted = {
            input: [10, 0],
            output: [1, -1]
        };
        const lowClamp = setCurveEditorBound(inverted, 'input-low', -5);
        expect(lowClamp.clamped).toBe(false);
        expect(lowClamp.bounds.input).toEqual([-5, 10]);
        const highClamp = setCurveEditorBound(inverted, 'input-high', -2);
        expect(highClamp.clamped).toBe(true);
        expect(highClamp.bounds.input[0]).toBe(0);
        expect(highClamp.bounds.input[1]).toBeGreaterThan(0);
        expect(highClamp.bounds.input[1]).toBeLessThan(1e-5);
        // Editing without crossing keeps values exact on the sorted pair.
        expect(setCurveEditorBound(inverted, 'output-high', 2).bounds.output).toEqual([-1, 2]);
        expect(setCurveEditorBound(inverted, 'output-low', -2).bounds.output).toEqual([-2, 1]);
        // Dragging the sorted low endpoint up increases it and keeps it below high.
        const dragged = dragCurveEditorBound(inverted, 'input-low', 10, 100);
        expect(dragged.bounds.input[0]).toBeCloseTo(1, 10);
        expect(dragged.bounds.input[1]).toBe(10);
    });
    test('zero-span incoming bounds gain non-zero span with low <= high', () => {
        const zero = { input: [3, 3], output: [0, 1] };
        const result = setCurveEditorBound(zero, 'input-low', 2);
        expect(result.bounds.input).toEqual([2, 3]);
        const stepped = stepCurveEditorBound(zero, 'input-high', 1);
        expect(stepped.bounds.input[1]).toBeGreaterThan(stepped.bounds.input[0]);
        expect(stepped.bounds.input[1] - stepped.bounds.input[0]).toBeGreaterThanOrEqual(1e-6);
        expect(stepped.bounds.input[1]).toBeGreaterThan(3);
        expect(stepped.bounds.input[0]).toBe(3);
        // Equal bounds step apart in both directions by the minimum span, never zero.
        const steppedLow = stepCurveEditorBound(zero, 'input-low', -1);
        expect(steppedLow.bounds.input[0]).toBeLessThan(3);
        expect(steppedLow.bounds.input[1]).toBe(3);
        expect(steppedLow.bounds.input[1] - steppedLow.bounds.input[0]).toBeCloseTo(3e-6, 12);
        const steppedHighLarge = stepCurveEditorBound(zero, 'input-high', 1, true);
        expect(steppedHighLarge.bounds.input[1]).toBeGreaterThan(3);
        expect(steppedHighLarge.bounds.input[1] - steppedHighLarge.bounds.input[0]).toBeCloseTo(3e-6, 12);
        // Typed edits on equal bounds work in both directions and clamp against crossing.
        const typedLow = commitCurveEditorBoundText(zero, 'input-low', '2');
        expect(typedLow.valid).toBe(true);
        expect(typedLow.bounds.input).toEqual([2, 3]);
        const typedHigh = commitCurveEditorBoundText(zero, 'input-high', '4');
        expect(typedHigh.bounds.input).toEqual([3, 4]);
        const crossedLow = commitCurveEditorBoundText(zero, 'input-low', '4');
        expect(crossedLow.clamped).toBe(true);
        expect(crossedLow.bounds.input[0]).toBeLessThan(3);
        expect(crossedLow.bounds.input[1]).toBe(3);
        const crossedHigh = commitCurveEditorBoundText(zero, 'input-high', '2');
        expect(crossedHigh.clamped).toBe(true);
        expect(crossedHigh.bounds.input[0]).toBe(3);
        expect(crossedHigh.bounds.input[1]).toBeGreaterThan(3);
    });
    test('equal bounds drag apart on both axes, snap, and clamp against crossing', () => {
        const zero = {
            input: [3, 3],
            output: [0, 0]
        };
        // Fallback drag span is max(1, |low|, |high|): 3 for [3, 3], 1 for [0, 0].
        const inputLowDown = dragCurveEditorBound(zero, 'input-low', -25, 100);
        expect(inputLowDown.changed).toBe(true);
        expect(inputLowDown.bounds.input[0]).toBeCloseTo(2.25, 10);
        expect(inputLowDown.bounds.input[1]).toBe(3);
        const inputHighUp = dragCurveEditorBound(zero, 'input-high', 25, 100);
        expect(inputHighUp.changed).toBe(true);
        expect(inputHighUp.bounds.input[0]).toBe(3);
        expect(inputHighUp.bounds.input[1]).toBeCloseTo(3.75, 10);
        const outputLowDown = dragCurveEditorBound(zero, 'output-low', -25, 100);
        expect(outputLowDown.bounds.output[0]).toBeCloseTo(-0.25, 10);
        expect(outputLowDown.bounds.output[1]).toBe(0);
        const outputHighUp = dragCurveEditorBound(zero, 'output-high', 25, 100);
        expect(outputHighUp.bounds.output[0]).toBe(0);
        expect(outputHighUp.bounds.output[1]).toBeCloseTo(0.25, 10);
        // Shift snap uses quarter steps of the fallback span anchored at the low bound.
        const snappedLow = dragCurveEditorBound(zero, 'input-low', -25, 100, { snap: true });
        expect(snappedLow.bounds.input[0]).toBeCloseTo(2.25, 10);
        const snappedHigh = dragCurveEditorBound(zero, 'input-high', 25, 100, { snap: true });
        expect(snappedHigh.bounds.input[1]).toBeCloseTo(3.75, 10);
        const snappedOutput = dragCurveEditorBound(zero, 'output-high', 13, 100, { snap: true });
        expect(snappedOutput.bounds.output[1]).toBeCloseTo(0.25, 10);
        // Crossing clamps to the minimum span while preserving ascending order.
        const crossedLow = dragCurveEditorBound(zero, 'input-low', 25, 100);
        expect(crossedLow.clamped).toBe(true);
        expect(crossedLow.bounds.input[0]).toBeLessThan(3);
        expect(crossedLow.bounds.input[1]).toBe(3);
        const crossedHigh = dragCurveEditorBound(zero, 'input-high', -25, 100);
        expect(crossedHigh.clamped).toBe(true);
        expect(crossedHigh.bounds.input[0]).toBe(3);
        expect(crossedHigh.bounds.input[1]).toBeGreaterThan(3);
        const crossedOutputLow = dragCurveEditorBound(zero, 'output-low', 25, 100);
        expect(crossedOutputLow.clamped).toBe(true);
        expect(crossedOutputLow.bounds.output[0]).toBeLessThan(0);
        expect(crossedOutputLow.bounds.output[1]).toBe(0);
    });
    test('dragCurveEditorBound maps signed span and vertical axis delta with Shift snapping', () => {
        const bounds = { input: [0, 10], output: [0, 1] };
        const result = dragCurveEditorBound(bounds, 'input-low', 25, 100);
        expect(result.bounds.input[0]).toBeCloseTo(2.5, 10);
        const unsnappedHigh = dragCurveEditorBound(bounds, 'input-high', 31, 100);
        expect(unsnappedHigh.bounds.input[1]).toBeCloseTo(13.1, 10);
        const snappedHigh = dragCurveEditorBound(bounds, 'input-high', 31, 100, { snap: true });
        expect(snappedHigh.bounds.input[1]).toBeCloseTo(12.5, 10);
        const snappedLow = dragCurveEditorBound(bounds, 'input-low', 32, 100, { snap: true });
        expect(snappedLow.bounds.input[0]).toBeCloseTo(2.5, 10);
        const snappedDown = dragCurveEditorBound(bounds, 'input-low', -32, 100, { snap: true });
        expect(snappedDown.bounds.input[0]).toBeCloseTo(-2.5, 10);
        // Snapping to a crossing target still clamps ascending.
        const snappedClamp = dragCurveEditorBound(bounds, 'input-low', 120, 100, { snap: true });
        expect(snappedClamp.clamped).toBe(true);
        expect(snappedClamp.bounds.input[0]).toBeLessThan(10);
        expect(snappedClamp.bounds.input[1]).toBe(10);
        const noAxis = dragCurveEditorBound(bounds, 'input-high', 25, 0);
        expect(noAxis.changed).toBe(false);
        // Output high dragging up increases and low dragging down decreases.
        const output = { input: [0, 10], output: [1, 2] };
        expect(dragCurveEditorBound(output, 'output-high', 25, 100).bounds.output[1]).toBeCloseTo(2.25, 10);
        expect(dragCurveEditorBound(output, 'output-low', -25, 100).bounds.output[0]).toBeCloseTo(0.75, 10);
    });
    test('stepCurveEditorBound moves 1% or Shift 10% of current span', () => {
        const bounds = { input: [0, 10], output: [0, 1] };
        expect(stepCurveEditorBound(bounds, 'input-high', 1).bounds.input[1]).toBeCloseTo(10.1, 10);
        expect(stepCurveEditorBound(bounds, 'input-high', -1, true).bounds.input[1]).toBeCloseTo(9, 10);
        expect(stepCurveEditorBound(bounds, 'input-low', -1).bounds.input[0]).toBeCloseTo(-0.1, 10);
        expect(stepCurveEditorBound(bounds, 'input-low', 1, true).bounds.input[0]).toBeCloseTo(1, 10);
    });
    test('typed bound text parses decimals and commits with revert/clamp announcements', () => {
        expect(parseCurveEditorBoundText(' 1.5 ')).toBe(1.5);
        expect(parseCurveEditorBoundText('-2e-3')).toBe(-0.002);
        expect(parseCurveEditorBoundText('')).toBeNull();
        expect(parseCurveEditorBoundText('abc')).toBeNull();
        expect(parseCurveEditorBoundText('0x10')).toBeNull();
        expect(parseCurveEditorBoundText('Infinity')).toBeNull();
        const bounds = { input: [0, 10], output: [0, 1] };
        const committed = commitCurveEditorBoundText(bounds, 'input-high', '12');
        expect(committed.valid).toBe(true);
        expect(committed.bounds.input).toEqual([0, 12]);
        expect(committed.announcement).toBe('Input high set to 12');
        const clamped = commitCurveEditorBoundText(bounds, 'input-high', '-4');
        expect(clamped.clamped).toBe(true);
        expect(clamped.bounds.input[1]).toBeGreaterThan(0);
        expect(clamped.announcement).toBe(`Input high clamped to ${formatCurveNumber(clamped.value)}`);
        const reverted = commitCurveEditorBoundText(bounds, 'output-low', 'nope');
        expect(reverted.valid).toBe(false);
        expect(reverted.changed).toBe(false);
        expect(reverted.bounds).toEqual(bounds);
        expect(reverted.announcement).toBe('Invalid bounds, reverted');
        const sortedInverted = commitCurveEditorBoundText(invertedBounds(), 'input-low', '20');
        expect(sortedInverted.clamped).toBe(true);
        expect(sortedInverted.bounds.input[0]).toBeGreaterThan(0);
        expect(sortedInverted.bounds.input[0]).toBeLessThan(sortedInverted.bounds.input[1]);
        expect(sortedInverted.bounds.input[1]).toBe(10);
    });
    test('bounds equality helper compares both pairs', () => {
        expect(signalCurveBoundsEqual(DEFAULT_SIGNAL_CURVE_BOUNDS, { input: [0, 1], output: [0, 1] })).toBe(true);
        expect(signalCurveBoundsEqual(DEFAULT_SIGNAL_CURVE_BOUNDS, { input: [0, 2], output: [0, 1] })).toBe(false);
    });
});
function invertedBounds() {
    return { input: [10, 0], output: [0, 1] };
}
describe('CurveEditor path builder', () => {
    test('builds a valid path with actual endpoint heights and a point cap', () => {
        const path = buildCurveEditorPath(linear);
        expect(path.startsWith('M 0 100')).toBe(true);
        expect(path.endsWith('L 100 0')).toBe(true);
        expect(path).not.toContain('NaN');
        const freeEndpoints = {
            points: [
                { x: 0, y: 0.25 },
                { x: 1, y: 0.75 }
            ],
            segments: [{ curvature: 0 }]
        };
        const offsetPath = buildCurveEditorPath(freeEndpoints);
        expect(offsetPath.startsWith('M 0 75')).toBe(true);
        expect(offsetPath.endsWith('L 100 25')).toBe(true);
        const many = buildCurveEditorPath(normalizeSignalCurve({
            points: Array.from({ length: 12 }, (_, index) => ({
                x: index / 11,
                y: index / 11
            })),
            segments: Array.from({ length: 11 }, () => ({ curvature: 0 }))
        }), { maxPoints: 20 });
        expect(many.split('L').length).toBeLessThanOrEqual(20);
        const tiny = buildCurveEditorPath(bent, { width: 10, height: 20, samplesPerSegment: 1 });
        expect(tiny).toContain('M 0 20');
        expect(tiny).toContain('L 10 0');
    });
});
