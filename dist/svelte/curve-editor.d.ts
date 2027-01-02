import { type SignalCurve, type SignalCurveBounds } from '../core/signal-curve.js';
/** Pointer movement in CSS px below which press/release still counts as a click or selects instead of dragging. */
export declare const CURVE_EDITOR_POINTER_SLOP = 3;
/** Hit radius in CSS px for point and bend-handle pointer targets (16 CSS px diameter, above the 12 px minimum). */
export declare const CURVE_EDITOR_HIT_RADIUS = 8;
/** Visible grid positions in normalised plot coordinates (0, 0.25, 0.5, 0.75, 1). */
export declare const CURVE_EDITOR_GRID_STEPS: readonly [0, 0.25, 0.5, 0.75, 1];
/** Shift grid-snap step in normalised plot coordinates. */
export declare const CURVE_EDITOR_SNAP_STEP = 0.25;
/** Default aspect ratio for the plot surface (`1 / 1`). */
export declare const CURVE_EDITOR_DEFAULT_ASPECT_RATIO = "1 / 1";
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
/** Options shared by pointer drag/edit helpers. */
export type CurveEditorEditOptions = {
    /** Snap normalised positions or bound values to the Shift grid. */
    snap?: boolean;
    /** Allow endpoint y edits (x stays pinned at `0`/`1`). */
    editableEndpoints?: boolean;
};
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
/** Snap a normalised value to the nearest visible grid step (`0.25`) and clamp to `0..1`. */
export declare function snapCurveEditorValue(value: number): number;
/**
 * Normalise the `--kymo-curve-aspect-ratio` value from the `aspectRatio` prop: positive finite numbers become
 * `"<n>"`, `"a / b"` ratios (with optional whitespace) become `"a / b"`; anything else falls back to `1 / 1`.
 */
export declare function normalizeCurveEditorAspectRatio(value: number | string | null | undefined): string;
/**
 * Compute the normalised bend handle position for a segment at its midpoint `x = (x0 + x1) / 2` and the actual
 * evaluated curve midpoint height `y = y(xMid)` (so the handle sits on the curve, above the chord for positive
 * curvature and below for negative), or `null` when the segment index is out of range.
 */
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
/**
 * Resolve the hover cursor for a hit: interior points `move`, bends `ns-resize`, editable endpoints `ns-resize`,
 * locked endpoints/empty `default`.
 */
export declare function curveHitCursor(hit: CurveEditorHit, disabled?: boolean, editableEndpoints?: boolean): 'move' | 'ns-resize' | 'default';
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
 * Move a point to normalised `(x, y)`. Interior points clamp x between neighbours by `SIGNAL_CURVE_MIN_POINT_GAP`
 * and y to `0..1`; with `options.snap` both x and y snap to the nearest `0.25` grid step before clamping. Endpoints
 * keep x pinned at `0`/`1` and are edit-only in y when `options.editableEndpoints` is true (`options.snap` snaps
 * endpoint y too); otherwise they return `changed: false` with `reason: 'fixed'`. Invalid indices return
 * `'invalid'`.
 */
export declare function moveCurvePoint(curve: SignalCurve, index: number, x: number, y: number, options?: CurveEditorEditOptions): CurveEditorCurveEdit;
/** Set one segment's curvature, clamped to `-1..1`, returning a normalised curve. */
export declare function setSegmentCurvature(curve: SignalCurve, segmentIndex: number, curvature: number): CurveEditorCurvatureResult;
/**
 * Drag a segment bend handle from the vertical pointer position `pointer.y` (x is ignored; the handle stays at the
 * segment midpoint x). For a segment with `dy = y1 - y0`, the handle displacement from the chord midpoint is
 * normalised by `|dy| / 2` (its maximum possible travel): `r = clamp((py - yChord) / (|dy| / 2), -1, 1)`.
 * With `options.snap` the pointer y snaps to the nearest `0.25` grid step first. The exact geometric inverse
 * `p = 1 - log2(1 - |r|)` and `|k| = 1 - 1 / p` (with `k = ±1` at `|r| = 1`) is symmetric for positive/negative
 * bends and clamped to `-1..1`; flat segments (`dy = 0`) have no vertical span and return unchanged.
 */
export declare function dragSegmentCurvature(curve: SignalCurve, segmentIndex: number, pointer: {
    x: number;
    y: number;
}, options?: CurveEditorEditOptions): CurveEditorCurvatureResult;
/**
 * Move a focused point by keyboard arrows (`0.01`, Shift `0.1`) clamped to neighbours and `0..1`. Editable endpoints
 * respond only vertically (ArrowUp/Down; ArrowLeft/Right handled as no-ops with x pinned).
 */
export declare function moveCurvePointByKey(curve: SignalCurve, index: number, key: string, shift?: boolean, options?: {
    editableEndpoints?: boolean;
}): CurveEditorKeyboardEdit;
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
 * Resolve a click/double-click action at happened hit. Single clicks only select/clear (selecting fixed endpoints
 * only when `options.editableEndpoints` is true); double-click on empty space inserts at `pointer`; double-click on
 * an interior point deletes it; double-click on a bend selects the segment; double-click on a fixed endpoint is
 * ignored and announces `Fixed endpoints cannot be deleted`; insertion at the 64-point cap is ignored and announces
 * `Maximum points reached`.
 */
export declare function applyCurveEditorClick(curve: SignalCurve, hit: CurveEditorHit, clickCount: number, pointer: {
    x: number;
    y: number;
}, options?: {
    editableEndpoints?: boolean;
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
 * Coerce bounds for the editor UI: finite fallbacks from `normalizeSignalCurveBounds`, then each pair sorted
 * ascending so `low <= high` (top >= bottom for output, right >= left for input). The core bounds helper still
 * preserves inverted pairs for reaction/migration APIs; the editor always works in ascending order.
 */
export declare function normalizeCurveEditorBounds(input: unknown): SignalCurveBounds;
/**
 * Set one bound endpoint value, sorting incoming bounds ascending and clamping to keep `low <= high` with a
 * non-zero span of at least `1e-6 * max(1, |low|, |high|)`: low clamps to `high - minSpan` and high clamps to
 * `low + minSpan`. Non-finite proposed values leave bounds unchanged.
 */
export declare function setCurveEditorBound(bounds: SignalCurveBounds, key: CurveEditorBoundsKey, value: number): CurveEditorBoundResult;
/**
 * Drag-scrub a bound endpoint vertically. With ascending gesture-start bounds, `startValue`, `startSpan =
 * startHigh - startLow` and inner plot height `plotAxisPx` (CSS px), `next = startValue + (deltaAxisPx /
 * plotAxisPx) * startSpan`; callers pass `deltaAxisPx = -deltaY` for both X and Y bounds so dragging up increases
 * the value and dragging down decreases it. When the gesture starts from equal bounds (`startSpan === 0`), the drag
 * uses a fallback span of `max(1, |low|, |high|)` so low can still drag downward and high upward; ascending
 * clamping through `setCurveEditorBound` keeps `low <= high` and a non-zero span when crossing. With
 * `options.snap`, the target snaps to quarter steps of the effective gesture-start span anchored at its low bound
 * (`startLow + round((target - startLow) / (span / 4)) * (span / 4)`).
 */
export declare function dragCurveEditorBound(startBounds: SignalCurveBounds, key: CurveEditorBoundsKey, deltaAxisPx: number, plotAxisPx: number, options?: CurveEditorEditOptions): CurveEditorBoundResult;
/**
 * Step a bound by keyboard (+1/-1 direction): `1%` of the current absolute span (`10%` with `large`/Shift);
 * equal bounds fall back to the minimum span step so an edit never emits zero, and clamping through
 * `setCurveEditorBound` keeps `low <= high`.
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
/** Accessible value text for a segment curvature slider, e.g. `curvature 0.35, bowed up`. */
export declare function formatCurveCurvatureText(curvature: number): string;
/**
 * Build the plot SVG path for a curve in a `width x height` coordinate box (default `100 x 100`), sampling exact
 * evaluated points at up to `samplesPerSegment` (default 24) per segment with total points capped at `maxPoints`
 * (default 256), including the actual endpoint y values at `x = 0` and `x = 1`. Coordinates round to three decimals.
 */
export declare function buildCurveEditorPath(curve: SignalCurve, options?: {
    width?: number;
    height?: number;
    samplesPerSegment?: number;
    maxPoints?: number;
}): string;
