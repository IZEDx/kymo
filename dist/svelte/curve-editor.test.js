import { describe, expect, test } from 'bun:test';
import { DEFAULT_SIGNAL_CURVE, DEFAULT_SIGNAL_CURVE_BOUNDS, SIGNAL_CURVE_MAX_POINTS, SIGNAL_CURVE_MIN_POINT_GAP, normalizeSignalCurve } from '../core/signal-curve.js';
import { CURVE_EDITOR_HIT_RADIUS, applyCurveEditorClick, buildCurveEditorPath, commitCurveEditorBoundText, curveBendPoint, curveHitCursor, curveInputValue, curveOutputValue, curvePointAriaLabel, curvePointerNormalized, curveSegmentAriaLabel, deleteCurvePoint, dragCurveEditorBound, dragSegmentCurvature, formatCurveCurvatureText, formatCurveNumber, hitTestCurveEditor, insertCurvePoint, isCurveEditorClick, isUnitSignalCurveBounds, moveCurveEditorCrosshair, moveCurvePoint, moveCurvePointByKey, normalizedFromCurveInput, normalizedFromCurveOutput, parseCurveEditorBoundText, setCurveEditorBound, setSegmentCurvature, signalCurveBoundsEqual, stepCurveEditorBound, stepCurveSegmentByKey, updateCurveEditorClickState } from './curve-editor.js';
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
        expect(formatCurveCurvatureText(0.35)).toBe('curvature 0.35, bowed early');
        expect(formatCurveCurvatureText(-0.5)).toBe('curvature -0.5, bowed late');
        expect(formatCurveCurvatureText(4)).toBe('curvature 1, bowed early');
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
        expect(curveBendPoint(bent, 0)).toEqual({ x: 0.5, y: 0.625 });
        expect(curveBendPoint(bent, 2)).toBeNull();
        // Interior point hit wins over bend; radius respects CSS px scaling.
        expect(hitTestCurveEditor({ ...plot, curve: threePoint, pointer: { x: 0.5, y: 0.5 } })).toEqual({ kind: 'point', index: 1, fixed: false });
        const radiusOffset = (CURVE_EDITOR_HIT_RADIUS - 2) / 200;
        expect(hitTestCurveEditor({ ...plot, pointer: { x: 0.5 + radiusOffset, y: 0.5 } })).toEqual({ kind: 'bend', segmentIndex: 0 });
        expect(hitTestCurveEditor({
            ...plot,
            pointer: { x: 0.5 + (CURVE_EDITOR_HIT_RADIUS + 3) / 200, y: 0.2 }
        })).toEqual({ kind: 'empty' });
    });
    test('maps hit types to hover cursors and removes them when disabled', () => {
        expect(curveHitCursor({ kind: 'point', index: 1, fixed: false })).toBe('move');
        expect(curveHitCursor({ kind: 'point', index: 0, fixed: true })).toBe('default');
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
    test('moveCurvePoint clamps to neighbours and 0..1, endpoints fixed', () => {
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
    });
    test('setSegmentCurvature and dragSegmentCurvature clamp and follow formulas', () => {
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
        // Drag that passes through a pointer point determines curvature from the chord offset.
        const curved = dragSegmentCurvature(linear, 0, { x: 0.5, y: 0.75 }, { curvature: 0, pointerY: 0.5 });
        // term = 1 * 0.5 * 0.5 = 0.25; (0.75 - 0.5) / 0.25 = 1.
        expect(curved.curvature).toBeCloseTo(1, 10);
        expect(curved.curve.segments[0].curvature).toBeCloseTo(1, 10);
        // Fallback branch on a flat interior segment: term < 0.005 uses k0 + 4 * (py - py0) / signedDy.
        const flat = {
            points: [
                { x: 0, y: 0 },
                { x: 0.25, y: 0.5 },
                { x: 0.75, y: 0.5 },
                { x: 1, y: 1 }
            ],
            segments: [{ curvature: 0 }, { curvature: 0 }, { curvature: 0 }]
        };
        // dy = 0, u = 0.5 inside the flat segment, signedDy = 0.05.
        const fallback = dragSegmentCurvature(flat, 1, { x: 0.5, y: 0.6 }, { curvature: 0, pointerY: 0.5 });
        expect(fallback.curvature).toBe(1);
        const fallbackSmall = dragSegmentCurvature(flat, 1, { x: 0.5, y: 0.51 }, { curvature: 0, pointerY: 0.5 });
        expect(fallbackSmall.curvature).toBeCloseTo(0.8, 10);
        expect(dragSegmentCurvature(linear, 0, { x: 0.5, y: 0.5 }, { curvature: 0, pointerY: 0.5 })
            .changed).toBe(false);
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
    test('inverted bounds preserve orientation on clamps and drags', () => {
        const inverted = {
            input: [10, 0],
            output: [1, -1]
        };
        const lowClamp = setCurveEditorBound(inverted, 'input-low', -5);
        expect(lowClamp.clamped).toBe(true);
        expect(lowClamp.bounds.input[0]).toBeGreaterThan(lowClamp.bounds.input[1]);
        const highClamp = setCurveEditorBound(inverted, 'input-high', 20);
        expect(highClamp.clamped).toBe(true);
        expect(highClamp.bounds.input[0]).toBe(10);
        expect(highClamp.bounds.input[1]).toBeLessThan(10);
        // Editing without crossing keeps values exact.
        expect(setCurveEditorBound(inverted, 'output-high', -0.5).bounds.output).toEqual([1, -0.5]);
        // Dragging right on the low endpoint shrinks the inverted span from 10 to 9.
        const dragged = dragCurveEditorBound(inverted, 'input-low', 10, 100);
        expect(dragged.bounds.input[0]).toBeCloseTo(9, 10);
        expect(dragged.bounds.input[1]).toBe(0);
    });
    test('zero-span incoming bounds gain non-zero span without flipping orientation', () => {
        const zero = { input: [3, 3], output: [0, 1] };
        const result = setCurveEditorBound(zero, 'input-low', 2);
        expect(result.bounds.input).toEqual([2, 3]);
        const stepped = stepCurveEditorBound(zero, 'input-high', 1);
        expect(stepped.bounds.input[1]).toBeGreaterThan(stepped.bounds.input[0]);
        expect(stepped.bounds.input[1] - stepped.bounds.input[0]).toBeGreaterThanOrEqual(1e-6);
    });
    test('dragCurveEditorBound maps signed span and axis delta', () => {
        const bounds = { input: [0, 10], output: [0, 1] };
        const result = dragCurveEditorBound(bounds, 'input-low', 25, 100);
        expect(result.bounds.input[0]).toBeCloseTo(2.5, 10);
        const inverted = { input: [10, 0], output: [0, 1] };
        const invertedDrag = dragCurveEditorBound(inverted, 'input-low', 25, 100);
        // startSpan = -10; 25% of -10 = -2.5 added to 10.
        expect(invertedDrag.bounds.input[0]).toBeCloseTo(7.5, 10);
        const noAxis = dragCurveEditorBound(bounds, 'input-high', 25, 0);
        expect(noAxis.changed).toBe(false);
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
        expect(commitCurveEditorBoundText(invertedBounds(), 'input-low', '0').bounds.input[0]).toBeGreaterThan(0);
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
    test('builds a valid path with fixed endpoints and a point cap', () => {
        const path = buildCurveEditorPath(linear);
        expect(path.startsWith('M 0 100')).toBe(true);
        expect(path.endsWith('L 100 0')).toBe(true);
        expect(path).not.toContain('NaN');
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
