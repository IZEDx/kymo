import { type SignalCurve, type SignalCurveBounds } from '../core/signal-curve.js';
/** Pointer movement in CSS px below which press/release still counts as a click or selects instead of dragging. */
export declare const CURVE_EDITOR_POINTER_SLOP = 3;
/** Hit radius in CSS px for point and bend-handle pointer targets (16 CSS px diameter, above the 12 px minimum). */
export declare const CURVE_EDITOR_HIT_RADIUS = 8;
/** Minimum curvature fallback term for the bend drag formula. */
export declare const CURVE_EDITOR_BEND_MIN_TERM = 0.005;
/** Normalised keyboard step for crosshair/point arrows. */
export declare const CURVE_EDITOR_KEY_STEP = 0.01;
/** Normalised keyboard step with Shift held. */
export declare const CURVE_EDITOR_KEY_STEP_LARGE = 0.1;
/** Segment curvature keyboard step. */
export declare const CURVE_EDITOR_CURVATURE_STEP = 0.05;
/** Segment curvature keyboard step with Shift held. */
export declare const CURVE_EDITOR_CURVATURE_STEP_LARGE = 0.25;
/** Bound keyboard step fraction of the current absolute span. */
export declare const CURVE_EDITOR_BOUND_STEP = 0.01;
/** Bound keyboard step fraction with Shift held. */
export declare const CURVE_EDITOR_BOUND_STEP_LARGE = 0.1;
/** Default double-click interval in milliseconds. */
export declare const CURVE_EDITOR_DOUBLE_CLICK_MS = 400;
/** Hit-test result for a pointer position in the plot. */
export type CurveEditorHit = {
    kind: 'point';
    index: number;
    fixed: boolean;
} | {
    kind: 'bend';
    segmentIndex: number;
} | {
    kind: 'empty';
};
/** Current selection in the editor; unselected is `null`. */
export type CurveEditorSelection = {
    kind: 'point';
    index: number;
} | {
    kind: 'segment';
    index: number;
} | null;
/** Named bound endpoint within the rulers. */
export type CurveEditorBoundsKey = 'input-low' | 'input-high' | 'output-low' | 'output-high';
/** Record of a completed click used for double-click detection. */
export type CurveEditorClickRecord = {
    time: number;
    x: number;
    y: number;
    hitKey: string;
};
/** Result of updating click history; `count` is `1` or `2` (double clicks reset history). */
export type CurveEditorClickUpdate = {
    count: 1 | 2;
    state: CurveEditorClickRecord | null;
};
/** Result of a point insert/delete/move or segment curvature edit. */
export type CurveEditorCurveEdit = {
    curve: SignalCurve;
    changed: boolean;
    reason?: string;
};
/** Result of inserting a point at a normalised position. */
export type CurveEditorInsertResult = CurveEditorCurveEdit & {
    index: number;
};
/** Result of deleting a point. */
export type CurveEditorDeleteResult = CurveEditorCurveEdit & {
    focusIndex: number | null;
};
/** Result of a segment curvature drag or set. */
export type CurveEditorCurvatureResult = CurveEditorCurveEdit & {
    curvature: number;
};
/** Result of a keyboard point move/delete action. */
export type CurveEditorKeyboardEdit = CurveEditorCurveEdit & {
    handled: boolean;
    focusIndex?: number | null;
};
/** Result of a keyboard segment curvature action. */
export type CurveEditorSegmentKeyResult = CurveEditorCurvatureResult & {
    handled: boolean;
};
/** Result of a click action (selection, add or delete). */
export type CurveEditorClickResult = {
    curve: SignalCurve;
    changed: boolean;
    action: 'none' | 'select-point' | 'select-segment' | 'clear' | 'insert' | 'delete' | 'ignored';
    selection: CurveEditorSelection;
    focusPointIndex?: number | null;
    announcement?: string;
    reason?: string;
};
/** Result of setting, dragging, stepping or committing a bound value. */
export type CurveEditorBoundResult = {
    bounds: SignalCurveBounds;
    value: number;
    changed: boolean;
    clamped: boolean;
};
/** Result of committing raw typed text for a bound. */
export type CurveEditorBoundCommit = CurveEditorBoundResult & {
    valid: boolean;
    announcement?: string;
};
/**
 * Compact unitless number formatter for ruler labels and point labels: at most three fraction digits, no grouping,
 * trailing zeros trimmed and negative zero rendered as `0`.
 */
export declare function formatCurveNumber(value: number): string;
/** Compute the normalised bend handle position for a segment midpoint (`u = 0.5`) or `null` when out of range. */
export declare function curveBendPoint(curve: SignalCurve, segmentIndex: number): {
    x: number;
    y: number;
} | null;
/**
 * Hit-test a normalised plot position (x left-to-right, y bottom-to-top) against points first, then bend handles,
 * then empty plot. Distances use CSS pixel `plotWidth`/`plotHeight`; points and bends within `hitRadius` (default
 * `CURVE_EDITOR_HIT_RADIUS`, 8 CSS px) match. Points take precedence over bends; nearest point/bend wins.
 */
export declare function hitTestCurveEditor(input: {
    curve: SignalCurve;
    pointer: {
        x: number;
        y: number;
    };
    plotWidth: number;
    plotHeight: number;
    hitRadius?: number;
}): CurveEditorHit;
/** Resolve the hover cursor for a hit: interior points `move`, bends `ns-resize`, fixed endpoints/empty `default`. */
export declare function curveHitCursor(hit: CurveEditorHit, disabled?: boolean): 'move' | 'ns-resize' | 'default';
/** Convert a client pointer position into normalised plot coordinates (x right, y up, both clamped `0..1`). */
export declare function curvePointerNormalized(clientX: number, clientY: number, rect: {
    left: number;
    top: number;
    width: number;
    height: number;
}): {
    x: number;
    y: number;
};
/** Returns true when pointer movement between two client positions stays within `slop` (default 3 CSS px). */
export declare function isCurveEditorClick(startX: number, startY: number, endX: number, endY: number, slop?: number): boolean;
/** Stable key for a hit target used by double-click history matching. */
export declare function curveEditorHitKey(hit: CurveEditorHit): string;
/**
 * Update double-click history for a click at `next`. A second click within `intervalMs` (default 400) and `slop`
 * CSS px on the same hit target yields `count: 2` and clears history; otherwise `count: 1` and records the click.
 */
export declare function updateCurveEditorClickState(previous: CurveEditorClickRecord | null, next: CurveEditorClickRecord, options?: {
    intervalMs?: number;
    slop?: number;
}): CurveEditorClickUpdate;
/**
 * Insert a point at normalised `(x, y)`. Returns `changed: false` with `reason: 'max-points'` at the 64-point cap
 * or `'no-room'` when the containing segment is too narrow for the minimum gap. x is clamped between neighbouring
 * points by `SIGNAL_CURVE_MIN_POINT_GAP`, y clamped to `0..1`; the containing segment is split and both child
 * segments inherit the old curvature.
 */
export declare function insertCurvePoint(curve: SignalCurve, x: number, y: number): CurveEditorInsertResult;
/**
 * Delete an interior point and join the two adjacent segments into one straight segment (`curvature = 0`).
 * Endpoints are fixed and return `changed: false` with `reason: 'fixed'`; invalid indices return `'invalid'`.
 */
export declare function deleteCurvePoint(curve: SignalCurve, index: number): CurveEditorDeleteResult;
/**
 * Move an interior point to normalised `(x, y)`, clamping x between neighbours by `SIGNAL_CURVE_MIN_POINT_GAP` and
 * y to `0..1`. Fixed endpoints and invalid indices return `changed: false` with `reason: 'fixed'`/`'invalid'`.
 */
export declare function moveCurvePoint(curve: SignalCurve, index: number, x: number, y: number): CurveEditorCurveEdit;
/** Set one segment's curvature, clamped to `-1..1`, returning a normalised curve. */
export declare function setSegmentCurvature(curve: SignalCurve, segmentIndex: number, curvature: number): CurveEditorCurvatureResult;
/** Gesture-start values captured when a bend handle drag begins. */
export type CurveEditorSegmentDragStart = {
    curvature: number;
    pointerY: number;
};
/**
 * Drag a segment bend handle at normalised pointer `(x, y)` (y up). Uses `u = clamp((px - x0) / (x1 - x0), 0.05,
 * 0.95)`, `yChord = y0 + (y1 - y0) * u`; when `|(y1 - y0) * u * (1 - u)| >= 0.005`, sets
 * `curvature = clamp((py - yChord) / ((y1 - y0) * u * (1 - u)), -1, 1)` so the segment passes through the pointer.
 * Otherwise falls back to `k0 + 4 * (py - py0) / signedDy` using gesture-start values and
 * `signedDy = sign(dy) * max(|dy|, 0.05)` (`sign(0) = 1`). Curvature clamps to `-1..1`.
 */
export declare function dragSegmentCurvature(curve: SignalCurve, segmentIndex: number, pointer: {
    x: number;
    y: number;
}, gestureStart: CurveEditorSegmentDragStart): CurveEditorCurvatureResult;
/** Move a focused point by keyboard arrows (`0.01`, Shift `0.1`) clamped to neighbours and `0..1`. */
export declare function moveCurvePointByKey(curve: SignalCurve, index: number, key: string, shift?: boolean): CurveEditorKeyboardEdit;
/** Step a segment's curvature by keyboard: arrows ±`0.05` (Shift `0.25`), Home `-1`, End `1`, `0` resets to `0`. */
export declare function stepCurveSegmentByKey(curve: SignalCurve, segmentIndex: number, key: string, shift?: boolean): CurveEditorSegmentKeyResult;
/** Move the plot insertion crosshair with arrows by `0.01` (Shift `0.1`) clamped to `0..1`. */
export declare function moveCurveEditorCrosshair(position: {
    x: number;
    y: number;
}, key: string, shift?: boolean): {
    x: number;
    y: number;
    handled: boolean;
};
/**
 * Resolve a click/double-click action at happened hit. Single clicks only select/clear; double-click on empty space
 * inserts at `pointer`; double-click on an interior point deletes it; double-click on a bend selects the segment;
 * double-click on a fixed endpoint is ignored and announces `Fixed endpoints cannot be deleted`; insertion at the
 * 64-point cap is ignored and announces `Maximum points reached`.
 */
export declare function applyCurveEditorClick(curve: SignalCurve, hit: CurveEditorHit, clickCount: number, pointer: {
    x: number;
    y: number;
}): CurveEditorClickResult;
/** True when both bounds pairs match exactly for input and output. */
export declare function signalCurveBoundsEqual(a: SignalCurveBounds, b: SignalCurveBounds): boolean;
/** True when input and output bounds are both the default unit range `[0, 1]`. */
export declare function isUnitSignalCurveBounds(bounds: SignalCurveBounds): boolean;
/** Map normalised curve input `x` to signal-domain input value (valid for inverted bounds). */
export declare function curveInputValue(bounds: SignalCurveBounds, x: number): number;
/** Map normalised curve output `y` to signal-domain output value (valid for inverted bounds). */
export declare function curveOutputValue(bounds: SignalCurveBounds, y: number): number;
/** Inverse map of a signal-domain input value to normalised curve x (`0` for a zero-span pair). */
export declare function normalizedFromCurveInput(bounds: SignalCurveBounds, value: number): number;
/** Inverse map of a signal-domain output value to normalised curve y (`0` for a zero-span pair). */
export declare function normalizedFromCurveOutput(bounds: SignalCurveBounds, value: number): number;
/** Minimum allowed non-zero span for an edited bound pair: `1e-6 * max(1, |low|, |high|)`. */
export declare function curveEditorBoundMinSpan(low: number, high: number): number;
/**
 * Set one bound endpoint value, clamping to keep a non-zero span of at least
 * `1e-6 * max(1, |low|, |high|)` and preserving the current orientation. Ascending pairs clamp low to
 * `high - minSpan` and high to `low + minSpan`; inverted pairs clamp low to `high + minSpan` and high to
 * `low - minSpan`. Never sorts or flips an inverted incoming pair; crossing values clamp to the nearest allowed
 * value still ordered in the current direction. Non-finite proposed values leave bounds unchanged.
 */
export declare function setCurveEditorBound(bounds: SignalCurveBounds, key: CurveEditorBoundsKey, value: number): CurveEditorBoundResult;
/**
 * Drag-scrub a bound endpoint. With gesture-start `startValue` and signed `startSpan = startHigh - startLow` and
 * inner plot axis length `plotAxisPx` (CSS px), `next = startValue + (deltaAxisPx / plotAxisPx) * startSpan`, where
 * `deltaAxisPx` is pointer movement along the ruler's increasing normalised direction (right-positive for X,
 * up-positive for Y). Clamping preserves orientation and non-zero span through `setCurveEditorBound`.
 */
export declare function dragCurveEditorBound(startBounds: SignalCurveBounds, key: CurveEditorBoundsKey, deltaAxisPx: number, plotAxisPx: number): CurveEditorBoundResult;
/**
 * Step a bound by keyboard (+1/-1 direction): `1%` of the current absolute span (`10%` with `large`/Shift),
 * clamped with `setCurveEditorBound` (zero spans fall back to the minimum span step so an edit never emits zero).
 */
export declare function stepCurveEditorBound(bounds: SignalCurveBounds, key: CurveEditorBoundsKey, direction: 1 | -1, large?: boolean): CurveEditorBoundResult;
/** Parse trimmed finite decimal bound text on Enter/blur; returns `null` for empty, invalid or non-finite text. */
export declare function parseCurveEditorBoundText(text: string): number | null;
/**
 * Commit typed bound text: invalid/empty/non-finite text reverts to the previous value and announces
 * `Invalid bounds, reverted`; valid text clamps through `setCurveEditorBound` and announces commit/clamp changes.
 */
export declare function commitCurveEditorBoundText(bounds: SignalCurveBounds, key: CurveEditorBoundsKey, text: string): CurveEditorBoundCommit;
/** Accessible label for a bound key: `Input low`, `Input high`, `Output low`, `Output high`. */
export declare function boundKeyLabel(key: CurveEditorBoundsKey): string;
/** Accessible point label, e.g. `Point 2 of 4: input 0.5, output 0.75`; appends domain values when bounds are non-unit. */
export declare function curvePointAriaLabel(curve: SignalCurve, index: number, bounds?: SignalCurveBounds): string;
/** Accessible label for a segment curvature slider: `Segment N curvature` (1-based). */
export declare function curveSegmentAriaLabel(segmentIndex: number): string;
/** Accessible value text for a segment curvature slider, e.g. `curvature 0.35, bowed early`. */
export declare function formatCurveCurvatureText(curvature: number): string;
/**
 * Build the plot SVG path for a curve in a `width x height` coordinate box (default `100 x 100`), sampling exact
 * evaluated points at up to `samplesPerSegment` (default 24) per segment with total points capped at `maxPoints`
 * (default 256) and endpoints pinned to `(0, height)` and `(width, 0)`. Coordinates round to three decimals.
 */
export declare function buildCurveEditorPath(curve: SignalCurve, options?: {
    width?: number;
    height?: number;
    samplesPerSegment?: number;
    maxPoints?: number;
}): string;
