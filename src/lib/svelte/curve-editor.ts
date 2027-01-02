// Pure interaction, coordinate, label and bounds helpers for the CurveEditor component. Node-safe (no DOM
// globals, no Svelte, no three.js) so pointer/keyboard logic and bounds editing are testable with `bun test`.

import {
	DEFAULT_SIGNAL_CURVE_BOUNDS,
	SIGNAL_CURVE_CURVATURE_MAX,
	SIGNAL_CURVE_CURVATURE_MIN,
	SIGNAL_CURVE_MAX_POINTS,
	SIGNAL_CURVE_MIN_POINT_GAP,
	evaluateSignalCurve,
	normalizeSignalCurve,
	normalizeSignalCurveBounds,
	type SignalCurve,
	type SignalCurveBounds
} from '../core/signal-curve.js';

/** Pointer movement in CSS px below which press/release still counts as a click or selects instead of dragging. */
export const CURVE_EDITOR_POINTER_SLOP = 3;
/** Hit radius in CSS px for point and bend-handle pointer targets (16 CSS px diameter, above the 12 px minimum). */
export const CURVE_EDITOR_HIT_RADIUS = 8;
/** Visible grid positions in normalised plot coordinates (0, 0.25, 0.5, 0.75, 1). */
export const CURVE_EDITOR_GRID_STEPS = [0, 0.25, 0.5, 0.75, 1] as const;
/** Shift grid-snap step in normalised plot coordinates. */
export const CURVE_EDITOR_SNAP_STEP = 0.25;
/** Default aspect ratio for the plot surface (`1 / 1`). */
export const CURVE_EDITOR_DEFAULT_ASPECT_RATIO = '1 / 1';
/** Normalised keyboard step for crosshair/point arrows. */
export const CURVE_EDITOR_KEY_STEP = 0.01;
/** Normalised keyboard step with Shift held. */
export const CURVE_EDITOR_KEY_STEP_LARGE = 0.1;
/** Segment curvature keyboard step. */
export const CURVE_EDITOR_CURVATURE_STEP = 0.05;
/** Segment curvature keyboard step with Shift held. */
export const CURVE_EDITOR_CURVATURE_STEP_LARGE = 0.25;
/** Bound keyboard step fraction of the current absolute span. */
export const CURVE_EDITOR_BOUND_STEP = 0.01;
/** Bound keyboard step fraction with Shift held. */
export const CURVE_EDITOR_BOUND_STEP_LARGE = 0.1;
/** Default double-click interval in milliseconds. */
export const CURVE_EDITOR_DOUBLE_CLICK_MS = 400;

/** Options shared by pointer drag/edit helpers. */
export type CurveEditorEditOptions = {
	/** Snap normalised positions or bound values to the Shift grid. */
	snap?: boolean;
	/** Allow endpoint y edits (x stays pinned at `0`/`1`). */
	editableEndpoints?: boolean;
};

/** Hit-test result for a pointer position in the plot. */
export type CurveEditorHit =
	| { kind: 'point'; index: number; fixed: boolean }
	| { kind: 'bend'; segmentIndex: number }
	| { kind: 'empty' };

/** Current selection in the editor; unselected is `null`. */
export type CurveEditorSelection =
	{ kind: 'point'; index: number } | { kind: 'segment'; index: number } | null;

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

function clampValue(value: number, min: number, max: number): number {
	return value < min ? min : value > max ? max : value;
}

function clamp01(value: number): number {
	return value < 0 ? 0 : value > 1 ? 1 : value;
}

function finiteOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/**
 * Compact unitless number formatter for ruler labels and point labels: at most three fraction digits, no grouping,
 * trailing zeros trimmed and negative zero rendered as `0`.
 */
export function formatCurveNumber(value: number): string {
	if (typeof value !== 'number' || !Number.isFinite(value)) return '0';
	const rounded = Math.round(value * 1000) / 1000;
	if (Math.abs(rounded) < 0.0005) return '0';
	return rounded.toFixed(3).replace(/\.?0+$/, '');
}

/** Snap a normalised value to the nearest visible grid step (`0.25`) and clamp to `0..1`. */
export function snapCurveEditorValue(value: number): number {
	const finite = finiteOr(value, 0);
	return clamp01(Math.round(finite / CURVE_EDITOR_SNAP_STEP) * CURVE_EDITOR_SNAP_STEP);
}

/**
 * Normalise the `--kymo-curve-aspect-ratio` value from the `aspectRatio` prop: positive finite numbers become
 * `"<n>"`, `"a / b"` ratios (with optional whitespace) become `"a / b"`; anything else falls back to `1 / 1`.
 */
export function normalizeCurveEditorAspectRatio(value: number | string | null | undefined): string {
	if (typeof value === 'number') {
		return Number.isFinite(value) && value > 0
			? String(value)
			: CURVE_EDITOR_DEFAULT_ASPECT_RATIO;
	}
	if (typeof value === 'string') {
		const match = /^(\d*\.?\d+)\s*(?:\/\s*(\d*\.?\d+))?$/.exec(value.trim());
		if (!match) return CURVE_EDITOR_DEFAULT_ASPECT_RATIO;
		const first = Number(match[1]);
		const second = match[2] === undefined ? 1 : Number(match[2]);
		if (!Number.isFinite(first) || !Number.isFinite(second) || first <= 0 || second <= 0) {
			return CURVE_EDITOR_DEFAULT_ASPECT_RATIO;
		}
		return match[2] === undefined ? String(first) : `${first} / ${second}`;
	}
	return CURVE_EDITOR_DEFAULT_ASPECT_RATIO;
}

/**
 * Compute the normalised bend handle position for a segment at its midpoint `x = (x0 + x1) / 2` and the actual
 * evaluated curve midpoint height `y = y(xMid)` (so the handle sits on the curve, above the chord for positive
 * curvature and below for negative), or `null` when the segment index is out of range.
 */
export function curveBendPoint(
	curve: SignalCurve,
	segmentIndex: number
): { x: number; y: number } | null {
	const normalized = normalizeSignalCurve(curve);
	const segments = normalized.points.length - 1;
	if (!Number.isInteger(segmentIndex) || segmentIndex < 0 || segmentIndex >= segments)
		return null;
	const p0 = normalized.points[segmentIndex];
	const p1 = normalized.points[segmentIndex + 1];
	const x = (p0.x + p1.x) / 2;
	return { x, y: clamp01(evaluateSignalCurve(normalized, x)) };
}

/**
 * Hit-test a normalised plot position (x left-to-right, y bottom-to-top) against points first, then bend handles,
 * then empty plot. Distances use CSS pixel `plotWidth`/`plotHeight`; points and bends within `hitRadius` (default
 * `CURVE_EDITOR_HIT_RADIUS`, 8 CSS px) match. Points take precedence over bends; nearest point/bend wins.
 */
export function hitTestCurveEditor(input: {
	curve: SignalCurve;
	pointer: { x: number; y: number };
	plotWidth: number;
	plotHeight: number;
	hitRadius?: number;
}): CurveEditorHit {
	const normalized = normalizeSignalCurve(input.curve);
	const width = Number.isFinite(input.plotWidth) && input.plotWidth > 0 ? input.plotWidth : 1;
	const height = Number.isFinite(input.plotHeight) && input.plotHeight > 0 ? input.plotHeight : 1;
	const radius =
		typeof input.hitRadius === 'number' &&
		Number.isFinite(input.hitRadius) &&
		input.hitRadius >= 0
			? input.hitRadius
			: CURVE_EDITOR_HIT_RADIUS;
	const px = finiteOr(input.pointer?.x, 0);
	const py = finiteOr(input.pointer?.y, 0);
	const pxScreen = px * width;
	const pyScreen = (1 - py) * height;
	const radiusSq = radius * radius;
	let bestPointIndex = -1;
	let bestPointDistSq = Number.POSITIVE_INFINITY;
	const last = normalized.points.length - 1;
	for (let index = 0; index <= last; index += 1) {
		const point = normalized.points[index];
		const dx = point.x * width - pxScreen;
		const dy = (1 - point.y) * height - pyScreen;
		const distSq = dx * dx + dy * dy;
		if (distSq <= radiusSq && distSq < bestPointDistSq) {
			bestPointDistSq = distSq;
			bestPointIndex = index;
		}
	}
	if (bestPointIndex >= 0) {
		return {
			kind: 'point',
			index: bestPointIndex,
			fixed: bestPointIndex === 0 || bestPointIndex === last
		};
	}
	let bestSegment = -1;
	let bestBendDistSq = Number.POSITIVE_INFINITY;
	for (let segmentIndex = 0; segmentIndex < last; segmentIndex += 1) {
		const bend = curveBendPoint(normalized, segmentIndex);
		if (!bend) continue;
		const dx = bend.x * width - pxScreen;
		const dy = (1 - bend.y) * height - pyScreen;
		const distSq = dx * dx + dy * dy;
		if (distSq <= radiusSq && distSq < bestBendDistSq) {
			bestBendDistSq = distSq;
			bestSegment = segmentIndex;
		}
	}
	if (bestSegment >= 0) return { kind: 'bend', segmentIndex: bestSegment };
	return { kind: 'empty' };
}

/**
 * Resolve the hover cursor for a hit: interior points `move`, bends `ns-resize`, editable endpoints `ns-resize`,
 * locked endpoints/empty `default`.
 */
export function curveHitCursor(
	hit: CurveEditorHit,
	disabled = false,
	editableEndpoints = false
): 'move' | 'ns-resize' | 'default' {
	if (disabled) return 'default';
	if (hit.kind === 'point')
		return hit.fixed ? (editableEndpoints ? 'ns-resize' : 'default') : 'move';
	if (hit.kind === 'bend') return 'ns-resize';
	return 'default';
}

/** Convert a client pointer position into normalised plot coordinates (x right, y up, both clamped `0..1`). */
export function curvePointerNormalized(
	clientX: number,
	clientY: number,
	rect: { left: number; top: number; width: number; height: number }
): { x: number; y: number } {
	const width = rect.width;
	const height = rect.height;
	if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
		return { x: 0, y: 0 };
	}
	const x = clamp01((clientX - rect.left) / width);
	const y = clamp01(1 - (clientY - rect.top) / height);
	return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 };
}

/** Returns true when pointer movement between two client positions stays within `slop` (default 3 CSS px). */
export function isCurveEditorClick(
	startX: number,
	startY: number,
	endX: number,
	endY: number,
	slop = CURVE_EDITOR_POINTER_SLOP
): boolean {
	const dx = endX - startX;
	const dy = endY - startY;
	const limit = Number.isFinite(slop) && slop >= 0 ? slop : CURVE_EDITOR_POINTER_SLOP;
	return dx * dx + dy * dy <= limit * limit;
}

/** Stable key for a hit target used by double-click history matching. */
export function curveEditorHitKey(hit: CurveEditorHit): string {
	if (hit.kind === 'point') return `point:${hit.index}`;
	if (hit.kind === 'bend') return `bend:${hit.segmentIndex}`;
	return 'empty';
}

/**
 * Update double-click history for a click at `next`. A second click within `intervalMs` (default 400) and `slop`
 * CSS px on the same hit target yields `count: 2` and clears history; otherwise `count: 1` and records the click.
 */
export function updateCurveEditorClickState(
	previous: CurveEditorClickRecord | null,
	next: CurveEditorClickRecord,
	options?: { intervalMs?: number; slop?: number }
): CurveEditorClickUpdate {
	const interval =
		typeof options?.intervalMs === 'number' && Number.isFinite(options.intervalMs)
			? options.intervalMs
			: CURVE_EDITOR_DOUBLE_CLICK_MS;
	const slop =
		typeof options?.slop === 'number' && Number.isFinite(options.slop)
			? options.slop
			: CURVE_EDITOR_POINTER_SLOP;
	if (
		previous &&
		previous.hitKey === next.hitKey &&
		next.time >= previous.time &&
		next.time - previous.time <= interval &&
		isCurveEditorClick(previous.x, previous.y, next.x, next.y, slop)
	) {
		return { count: 2, state: null };
	}
	return { count: 1, state: { ...next } };
}

/**
 * Insert a point at normalised `(x, y)`. Returns `changed: false` with `reason: 'max-points'` at the 64-point cap
 * or `'no-room'` when the containing segment is too narrow for the minimum gap. x is clamped between neighbouring
 * points by `SIGNAL_CURVE_MIN_POINT_GAP`, y clamped to `0..1`; the containing segment is split and both child
 * segments inherit the old curvature.
 */
export function insertCurvePoint(
	curve: SignalCurve,
	x: number,
	y: number
): CurveEditorInsertResult {
	const normalized = normalizeSignalCurve(curve);
	if (normalized.points.length >= SIGNAL_CURVE_MAX_POINTS) {
		return { curve: normalized, changed: false, reason: 'max-points', index: -1 };
	}
	const px = finiteOr(x, 0.5);
	const py = clamp01(finiteOr(y, 0.5));
	const points = normalized.points;
	const last = points.length - 1;
	let segmentIndex = last - 1;
	for (let index = 0; index < last; index += 1) {
		if (px <= points[index + 1].x) {
			segmentIndex = index;
			break;
		}
		if (px <= points[index].x) {
			segmentIndex = index;
			break;
		}
	}
	const gap = SIGNAL_CURVE_MIN_POINT_GAP;
	const low = points[segmentIndex].x + gap;
	const high = points[segmentIndex + 1].x - gap;
	if (high < low - 1e-12) {
		return { curve: normalized, changed: false, reason: 'no-room', index: -1 };
	}
	const newX = clampValue(px, low, Math.max(low, high));
	const oldCurvature = clampValue(
		normalized.segments[segmentIndex]?.curvature ?? 0,
		SIGNAL_CURVE_CURVATURE_MIN,
		SIGNAL_CURVE_CURVATURE_MAX
	);
	const nextPoints = points.map((point) => ({ ...point }));
	const nextSegments = normalized.segments.map((segment) => ({ ...segment }));
	nextPoints.splice(segmentIndex + 1, 0, { x: newX, y: py });
	nextSegments.splice(segmentIndex, 1, { curvature: oldCurvature }, { curvature: oldCurvature });
	const result = normalizeSignalCurve({ points: nextPoints, segments: nextSegments });
	return { curve: result, changed: true, index: segmentIndex + 1 };
}

/**
 * Delete an interior point and join the two adjacent segments into one straight segment (`curvature = 0`).
 * Endpoints are fixed and return `changed: false` with `reason: 'fixed'`; invalid indices return `'invalid'`.
 */
export function deleteCurvePoint(curve: SignalCurve, index: number): CurveEditorDeleteResult {
	const normalized = normalizeSignalCurve(curve);
	const last = normalized.points.length - 1;
	if (!Number.isInteger(index) || index < 0 || index > last) {
		return { curve: normalized, changed: false, reason: 'invalid', focusIndex: null };
	}
	if (index === 0 || index === last) {
		return { curve: normalized, changed: false, reason: 'fixed', focusIndex: null };
	}
	const points = normalized.points
		.filter((_, pointIndex) => pointIndex !== index)
		.map((point) => ({ ...point }));
	const segments = [
		...normalized.segments.slice(0, index - 1).map((segment) => ({ ...segment })),
		{ curvature: 0 },
		...normalized.segments.slice(index + 1).map((segment) => ({ ...segment }))
	];
	const result = normalizeSignalCurve({ points, segments });
	const newLast = result.points.length - 1;
	let focusIndex: number | null = null;
	if (newLast > 1) {
		focusIndex = Math.min(index, newLast - 1);
		if (focusIndex < 1) focusIndex = 1;
	}
	return { curve: result, changed: true, focusIndex };
}

/**
 * Move a point to normalised `(x, y)`. Interior points clamp x between neighbours by `SIGNAL_CURVE_MIN_POINT_GAP`
 * and y to `0..1`; with `options.snap` both x and y snap to the nearest `0.25` grid step before clamping. Endpoints
 * keep x pinned at `0`/`1` and are edit-only in y when `options.editableEndpoints` is true (`options.snap` snaps
 * endpoint y too); otherwise they return `changed: false` with `reason: 'fixed'`. Invalid indices return
 * `'invalid'`.
 */
export function moveCurvePoint(
	curve: SignalCurve,
	index: number,
	x: number,
	y: number,
	options?: CurveEditorEditOptions
): CurveEditorCurveEdit {
	const normalized = normalizeSignalCurve(curve);
	const last = normalized.points.length - 1;
	if (!Number.isInteger(index) || index < 0 || index > last) {
		return { curve: normalized, changed: false, reason: 'invalid' };
	}
	if (index === 0 || index === last) {
		if (!options?.editableEndpoints) {
			return { curve: normalized, changed: false, reason: 'fixed' };
		}
		const point = normalized.points[index];
		let nextY = clamp01(finiteOr(y, point.y));
		if (options.snap) nextY = snapCurveEditorValue(nextY);
		if (Math.abs(nextY - point.y) <= 1e-12) {
			return { curve: normalized, changed: false };
		}
		const points = normalized.points.map((entry, pointIndex) =>
			pointIndex === index ? { x: point.x, y: nextY } : { ...entry }
		);
		const segments = normalized.segments.map((segment) => ({ ...segment }));
		return { curve: normalizeSignalCurve({ points, segments }), changed: true };
	}
	const point = normalized.points[index];
	const gap = SIGNAL_CURVE_MIN_POINT_GAP;
	const low = normalized.points[index - 1].x + gap;
	const high = normalized.points[index + 1].x - gap;
	if (high < low - 1e-12) {
		return { curve: normalized, changed: false, reason: 'no-room' };
	}
	let rawX = finiteOr(x, point.x);
	let rawY = clamp01(finiteOr(y, point.y));
	if (options?.snap) {
		rawX = snapCurveEditorValue(rawX);
		rawY = snapCurveEditorValue(rawY);
	}
	const nextX = clampValue(rawX, low, Math.max(low, high));
	const nextY = rawY;
	if (Math.abs(nextX - point.x) <= 1e-12 && Math.abs(nextY - point.y) <= 1e-12) {
		return { curve: normalized, changed: false };
	}
	const points = normalized.points.map((entry, pointIndex) =>
		pointIndex === index ? { x: nextX, y: nextY } : { ...entry }
	);
	const segments = normalized.segments.map((segment) => ({ ...segment }));
	return { curve: normalizeSignalCurve({ points, segments }), changed: true };
}

/** Set one segment's curvature, clamped to `-1..1`, returning a normalised curve. */
export function setSegmentCurvature(
	curve: SignalCurve,
	segmentIndex: number,
	curvature: number
): CurveEditorCurvatureResult {
	const normalized = normalizeSignalCurve(curve);
	const count = normalized.segments.length;
	if (!Number.isInteger(segmentIndex) || segmentIndex < 0 || segmentIndex >= count) {
		return { curve: normalized, changed: false, curvature: 0, reason: 'invalid' };
	}
	const next = clampValue(
		finiteOr(curvature, 0),
		SIGNAL_CURVE_CURVATURE_MIN,
		SIGNAL_CURVE_CURVATURE_MAX
	);
	const previous = normalized.segments[segmentIndex].curvature;
	if (Math.abs(next - previous) <= 1e-12) {
		return { curve: normalized, changed: false, curvature: previous };
	}
	const segments = normalized.segments.map((segment, index) =>
		index === segmentIndex ? { curvature: next } : { ...segment }
	);
	return {
		curve: normalizeSignalCurve({ points: normalized.points, segments }),
		changed: true,
		curvature: next
	};
}

/**
 * Drag a segment bend handle from the vertical pointer position `pointer.y` (x is ignored; the handle stays at the
 * segment midpoint x). For a segment with `dy = y1 - y0`, the handle displacement from the chord midpoint is
 * normalised by `|dy| / 2` (its maximum possible travel): `r = clamp((py - yChord) / (|dy| / 2), -1, 1)`.
 * With `options.snap` the pointer y snaps to the nearest `0.25` grid step first. The exact geometric inverse
 * `p = 1 - log2(1 - |r|)` and `|k| = 1 - 1 / p` (with `k = ±1` at `|r| = 1`) is symmetric for positive/negative
 * bends and clamped to `-1..1`; flat segments (`dy = 0`) have no vertical span and return unchanged.
 */
export function dragSegmentCurvature(
	curve: SignalCurve,
	segmentIndex: number,
	pointer: { x: number; y: number },
	options?: CurveEditorEditOptions
): CurveEditorCurvatureResult {
	const normalized = normalizeSignalCurve(curve);
	const count = normalized.segments.length;
	if (!Number.isInteger(segmentIndex) || segmentIndex < 0 || segmentIndex >= count) {
		return { curve: normalized, changed: false, curvature: 0, reason: 'invalid' };
	}
	const current = normalized.segments[segmentIndex].curvature;
	const p0 = normalized.points[segmentIndex];
	const p1 = normalized.points[segmentIndex + 1];
	const dy = p1.y - p0.y;
	const halfSpan = Math.abs(dy) / 2;
	if (!(halfSpan > 1e-9)) {
		return { curve: normalized, changed: false, curvature: current };
	}
	const yChord = (p0.y + p1.y) / 2;
	let py = finiteOr(pointer?.y, yChord);
	if (options?.snap) py = snapCurveEditorValue(py);
	const r = clampValue((py - yChord) / halfSpan, -1, 1);
	const magnitude = Math.abs(r);
	const curvature =
		magnitude >= 1
			? r >= 0
				? SIGNAL_CURVE_CURVATURE_MAX
				: SIGNAL_CURVE_CURVATURE_MIN
			: (() => {
					const p = 1 - Math.log2(1 - magnitude);
					const k = clampValue(1 - 1 / p, 0, 1);
					return r < 0 ? -k : k;
				})();
	return setSegmentCurvature(normalized, segmentIndex, curvature);
}

/**
 * Move a focused point by keyboard arrows (`0.01`, Shift `0.1`) clamped to neighbours and `0..1`. Editable endpoints
 * respond only vertically (ArrowUp/Down; ArrowLeft/Right handled as no-ops with x pinned).
 */
export function moveCurvePointByKey(
	curve: SignalCurve,
	index: number,
	key: string,
	shift = false,
	options?: { editableEndpoints?: boolean }
): CurveEditorKeyboardEdit {
	const normalized = normalizeSignalCurve(curve);
	const point = normalized.points[index];
	if (!point) return { curve: normalized, changed: false, handled: false, reason: 'invalid' };
	const step = shift ? CURVE_EDITOR_KEY_STEP_LARGE : CURVE_EDITOR_KEY_STEP;
	let x = point.x;
	let y = point.y;
	let handled = true;
	switch (key) {
		case 'ArrowLeft':
			x -= step;
			break;
		case 'ArrowRight':
			x += step;
			break;
		case 'ArrowUp':
			y += step;
			break;
		case 'ArrowDown':
			y -= step;
			break;
		default:
			handled = false;
	}
	if (!handled) return { curve: normalized, changed: false, handled: false };
	const result = moveCurvePoint(normalized, index, x, y, {
		editableEndpoints: options?.editableEndpoints
	});
	return { ...result, handled: true };
}

/** Step a segment's curvature by keyboard: arrows ±`0.05` (Shift `0.25`), Home `-1`, End `1`, `0` resets to `0`. */
export function stepCurveSegmentByKey(
	curve: SignalCurve,
	segmentIndex: number,
	key: string,
	shift = false
): CurveEditorSegmentKeyResult {
	const normalized = normalizeSignalCurve(curve);
	const current = normalized.segments[segmentIndex]?.curvature ?? 0;
	const step = shift ? CURVE_EDITOR_CURVATURE_STEP_LARGE : CURVE_EDITOR_CURVATURE_STEP;
	let next: number;
	let handled = true;
	switch (key) {
		case 'ArrowUp':
		case 'ArrowRight':
			next = current + step;
			break;
		case 'ArrowDown':
		case 'ArrowLeft':
			next = current - step;
			break;
		case 'Home':
			next = SIGNAL_CURVE_CURVATURE_MIN;
			break;
		case 'End':
			next = SIGNAL_CURVE_CURVATURE_MAX;
			break;
		case '0':
			next = 0;
			break;
		default:
			handled = false;
			next = current;
	}
	if (!handled) return { curve: normalized, changed: false, curvature: current, handled: false };
	const roundedNext = Math.round(next * 1e9) / 1e9;
	const result = setSegmentCurvature(normalized, segmentIndex, roundedNext);
	return { ...result, handled: true };
}

/** Move the plot insertion crosshair with arrows by `0.01` (Shift `0.1`) clamped to `0..1`. */
export function moveCurveEditorCrosshair(
	position: { x: number; y: number },
	key: string,
	shift = false
): { x: number; y: number; handled: boolean } {
	const x0 = clamp01(finiteOr(position?.x, 0.5));
	const y0 = clamp01(finiteOr(position?.y, 0.5));
	const step = shift ? CURVE_EDITOR_KEY_STEP_LARGE : CURVE_EDITOR_KEY_STEP;
	let x = x0;
	let y = y0;
	let handled = true;
	switch (key) {
		case 'ArrowLeft':
			x -= step;
			break;
		case 'ArrowRight':
			x += step;
			break;
		case 'ArrowUp':
			y += step;
			break;
		case 'ArrowDown':
			y -= step;
			break;
		default:
			handled = false;
	}
	if (!handled) return { x: x0, y: y0, handled: false };
	return { x: clamp01(x), y: clamp01(y), handled: true };
}

/**
 * Resolve a click/double-click action at happened hit. Single clicks only select/clear (selecting fixed endpoints
 * only when `options.editableEndpoints` is true); double-click on empty space inserts at `pointer`; double-click on
 * an interior point deletes it; double-click on a bend selects the segment; double-click on a fixed endpoint is
 * ignored and announces `Fixed endpoints cannot be deleted`; insertion at the 64-point cap is ignored and announces
 * `Maximum points reached`.
 */
export function applyCurveEditorClick(
	curve: SignalCurve,
	hit: CurveEditorHit,
	clickCount: number,
	pointer: { x: number; y: number },
	options?: { editableEndpoints?: boolean }
): CurveEditorClickResult {
	const normalized = normalizeSignalCurve(curve);
	if (clickCount >= 2) {
		if (hit.kind === 'empty') {
			const inserted = insertCurvePoint(normalized, pointer.x, pointer.y);
			if (!inserted.changed) {
				const announcement =
					inserted.reason === 'max-points'
						? 'Maximum points reached'
						: inserted.reason === 'no-room'
							? 'Cannot insert point here'
							: undefined;
				return {
					curve: normalized,
					changed: false,
					action: 'ignored',
					selection: null,
					announcement,
					reason: inserted.reason
				};
			}
			return {
				curve: inserted.curve,
				changed: true,
				action: 'insert',
				selection: { kind: 'point', index: inserted.index },
				focusPointIndex: inserted.index,
				announcement: 'Point added'
			};
		}
		if (hit.kind === 'point') {
			if (hit.fixed) {
				return {
					curve: normalized,
					changed: false,
					action: 'ignored',
					selection: null,
					announcement: 'Fixed endpoints cannot be deleted',
					reason: 'fixed'
				};
			}
			const deleted = deleteCurvePoint(normalized, hit.index);
			if (!deleted.changed) {
				return {
					curve: normalized,
					changed: false,
					action: 'ignored',
					selection: null,
					reason: deleted.reason
				};
			}
			return {
				curve: deleted.curve,
				changed: true,
				action: 'delete',
				selection:
					deleted.focusIndex !== null
						? { kind: 'point', index: deleted.focusIndex }
						: null,
				focusPointIndex: deleted.focusIndex,
				announcement: 'Point deleted'
			};
		}
		return {
			curve: normalized,
			changed: false,
			action: 'select-segment',
			selection: { kind: 'segment', index: hit.segmentIndex }
		};
	}
	if (hit.kind === 'point') {
		if (hit.fixed && !options?.editableEndpoints) {
			return { curve: normalized, changed: false, action: 'ignored', selection: null };
		}
		return {
			curve: normalized,
			changed: false,
			action: 'select-point',
			selection: { kind: 'point', index: hit.index }
		};
	}
	if (hit.kind === 'bend') {
		return {
			curve: normalized,
			changed: false,
			action: 'select-segment',
			selection: { kind: 'segment', index: hit.segmentIndex }
		};
	}
	return { curve: normalized, changed: false, action: 'clear', selection: null };
}

/** True when both bounds pairs match exactly for input and output. */
export function signalCurveBoundsEqual(a: SignalCurveBounds, b: SignalCurveBounds): boolean {
	return (
		a.input[0] === b.input[0] &&
		a.input[1] === b.input[1] &&
		a.output[0] === b.output[0] &&
		a.output[1] === b.output[1]
	);
}

/** True when input and output bounds are both the default unit range `[0, 1]`. */
export function isUnitSignalCurveBounds(bounds: SignalCurveBounds): boolean {
	return (
		bounds.input[0] === 0 &&
		bounds.input[1] === 1 &&
		bounds.output[0] === 0 &&
		bounds.output[1] === 1
	);
}

/** Map normalised curve input `x` to signal-domain input value (valid for inverted bounds). */
export function curveInputValue(bounds: SignalCurveBounds, x: number): number {
	const pair = normalizeSignalCurveBounds(bounds).input;
	return pair[0] + x * (pair[1] - pair[0]);
}

/** Map normalised curve output `y` to signal-domain output value (valid for inverted bounds). */
export function curveOutputValue(bounds: SignalCurveBounds, y: number): number {
	const pair = normalizeSignalCurveBounds(bounds).output;
	return pair[0] + y * (pair[1] - pair[0]);
}

/** Inverse map of a signal-domain input value to normalised curve x (`0` for a zero-span pair). */
export function normalizedFromCurveInput(bounds: SignalCurveBounds, value: number): number {
	const pair = normalizeSignalCurveBounds(bounds).input;
	const span = pair[1] - pair[0];
	return span === 0 ? 0 : (value - pair[0]) / span;
}

/** Inverse map of a signal-domain output value to normalised curve y (`0` for a zero-span pair). */
export function normalizedFromCurveOutput(bounds: SignalCurveBounds, value: number): number {
	const pair = normalizeSignalCurveBounds(bounds).output;
	const span = pair[1] - pair[0];
	return span === 0 ? 0 : (value - pair[0]) / span;
}

/** Minimum allowed non-zero span for an edited bound pair: `1e-6 * max(1, |low|, |high|)`. */
export function curveEditorBoundMinSpan(low: number, high: number): number {
	const safeLow = finiteOr(low, 0);
	const safeHigh = finiteOr(high, 0);
	return 1e-6 * Math.max(1, Math.abs(safeLow), Math.abs(safeHigh));
}

function boundPair(bounds: SignalCurveBounds, key: CurveEditorBoundsKey): [number, number] {
	return key.startsWith('input') ? bounds.input : bounds.output;
}

function boundIsLow(key: CurveEditorBoundsKey): boolean {
	return key.endsWith('-low');
}

function boundValue(bounds: SignalCurveBounds, key: CurveEditorBoundsKey): number {
	const pair = boundPair(bounds, key);
	return boundIsLow(key) ? pair[0] : pair[1];
}

/**
 * Coerce bounds for the editor UI: finite fallbacks from `normalizeSignalCurveBounds`, then each pair sorted
 * ascending so `low <= high` (top >= bottom for output, right >= left for input). The core bounds helper still
 * preserves inverted pairs for reaction/migration APIs; the editor always works in ascending order.
 */
export function normalizeCurveEditorBounds(input: unknown): SignalCurveBounds {
	const base = normalizeSignalCurveBounds(input);
	const sortPair = (pair: [number, number]): [number, number] =>
		pair[0] <= pair[1] ? [pair[0], pair[1]] : [pair[1], pair[0]];
	return { input: sortPair(base.input), output: sortPair(base.output) };
}

/**
 * Set one bound endpoint value, sorting incoming bounds ascending and clamping to keep `low <= high` with a
 * non-zero span of at least `1e-6 * max(1, |low|, |high|)`: low clamps to `high - minSpan` and high clamps to
 * `low + minSpan`. Non-finite proposed values leave bounds unchanged.
 */
export function setCurveEditorBound(
	bounds: SignalCurveBounds,
	key: CurveEditorBoundsKey,
	value: number
): CurveEditorBoundResult {
	const base = normalizeCurveEditorBounds(bounds);
	const pair = boundPair(base, key);
	const low = pair[0];
	const high = pair[1];
	const current = boundIsLow(key) ? low : high;
	if (typeof value !== 'number' || !Number.isFinite(value)) {
		return { bounds: base, value: current, changed: false, clamped: false };
	}
	const minSpan = curveEditorBoundMinSpan(low, high);
	let next = value;
	let clamped = false;
	if (boundIsLow(key)) {
		const limit = high - minSpan;
		if (next > limit) {
			next = limit;
			clamped = true;
		}
	} else {
		const limit = low + minSpan;
		if (next < limit) {
			next = limit;
			clamped = true;
		}
	}
	const nextPair: [number, number] = boundIsLow(key) ? [next, high] : [low, next];
	const nextBounds: SignalCurveBounds = key.startsWith('input')
		? { input: nextPair, output: [base.output[0], base.output[1]] }
		: { input: [base.input[0], base.input[1]], output: nextPair };
	return {
		bounds: nextBounds,
		value: next,
		changed: next !== current,
		clamped
	};
}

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
export function dragCurveEditorBound(
	startBounds: SignalCurveBounds,
	key: CurveEditorBoundsKey,
	deltaAxisPx: number,
	plotAxisPx: number,
	options?: CurveEditorEditOptions
): CurveEditorBoundResult {
	const base = normalizeCurveEditorBounds(startBounds);
	const pair = boundPair(base, key);
	const startValue = boundIsLow(key) ? pair[0] : pair[1];
	const startSpan = pair[1] - pair[0];
	const dragSpan =
		startSpan > 0
			? startSpan
			: Math.max(1, Math.abs(finiteOr(pair[0], 0)), Math.abs(finiteOr(pair[1], 0)));
	const delta = finiteOr(deltaAxisPx, 0);
	const axis = finiteOr(plotAxisPx, 0);
	let target = axis > 0 ? startValue + (delta / axis) * dragSpan : startValue;
	if (options?.snap) {
		const step = dragSpan / 4;
		const anchor = pair[0];
		target = anchor + Math.round((target - anchor) / step) * step;
	}
	return setCurveEditorBound(base, key, target);
}

/**
 * Step a bound by keyboard (+1/-1 direction): `1%` of the current absolute span (`10%` with `large`/Shift);
 * equal bounds fall back to the minimum span step so an edit never emits zero, and clamping through
 * `setCurveEditorBound` keeps `low <= high`.
 */
export function stepCurveEditorBound(
	bounds: SignalCurveBounds,
	key: CurveEditorBoundsKey,
	direction: 1 | -1,
	large = false
): CurveEditorBoundResult {
	const base = normalizeCurveEditorBounds(bounds);
	const pair = boundPair(base, key);
	const current = boundIsLow(key) ? pair[0] : pair[1];
	const span = Math.abs(pair[1] - pair[0]);
	const minSpan = curveEditorBoundMinSpan(pair[0], pair[1]);
	const stepSize =
		span > 0
			? span * (large ? CURVE_EDITOR_BOUND_STEP_LARGE : CURVE_EDITOR_BOUND_STEP)
			: minSpan;
	const target = current + direction * stepSize;
	return setCurveEditorBound(base, key, target);
}

/** Parse trimmed finite decimal bound text on Enter/blur; returns `null` for empty, invalid or non-finite text. */
export function parseCurveEditorBoundText(text: string): number | null {
	if (typeof text !== 'string') return null;
	const trimmed = text.trim();
	if (trimmed.length === 0) return null;
	if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) return null;
	const value = Number(trimmed);
	return Number.isFinite(value) ? value : null;
}

/**
 * Commit typed bound text: invalid/empty/non-finite text reverts to the previous value and announces
 * `Invalid bounds, reverted`; valid text clamps through `setCurveEditorBound` and announces commit/clamp changes.
 */
export function commitCurveEditorBoundText(
	bounds: SignalCurveBounds,
	key: CurveEditorBoundsKey,
	text: string
): CurveEditorBoundCommit {
	const base = normalizeCurveEditorBounds(bounds);
	const parsed = parseCurveEditorBoundText(text);
	if (parsed === null) {
		return {
			bounds: base,
			value: boundValue(base, key),
			changed: false,
			clamped: false,
			valid: false,
			announcement: 'Invalid bounds, reverted'
		};
	}
	const result = setCurveEditorBound(base, key, parsed);
	const label = boundKeyLabel(key);
	let announcement: string | undefined;
	if (result.clamped) {
		announcement = `${label} clamped to ${formatCurveNumber(result.value)}`;
	} else if (result.changed) {
		announcement = `${label} set to ${formatCurveNumber(result.value)}`;
	}
	return { ...result, valid: true, announcement };
}

/** Accessible label for a bound key: `Input low`, `Input high`, `Output low`, `Output high`. */
export function boundKeyLabel(key: CurveEditorBoundsKey): string {
	switch (key) {
		case 'input-low':
			return 'Input low';
		case 'input-high':
			return 'Input high';
		case 'output-low':
			return 'Output low';
		default:
			return 'Output high';
	}
}

/** Accessible point label, e.g. `Point 2 of 4: input 0.5, output 0.75`; appends domain values when bounds are non-unit. */
export function curvePointAriaLabel(
	curve: SignalCurve,
	index: number,
	bounds: SignalCurveBounds = DEFAULT_SIGNAL_CURVE_BOUNDS
): string {
	const normalized = normalizeSignalCurve(curve);
	const point = normalized.points[index] ?? { x: 0, y: 0 };
	const safeIndex = Math.max(0, Math.min(index, normalized.points.length - 1));
	let label = `Point ${safeIndex + 1} of ${normalized.points.length}: input ${formatCurveNumber(point.x)}, output ${formatCurveNumber(point.y)}`;
	const safeBounds = normalizeSignalCurveBounds(bounds);
	if (!isUnitSignalCurveBounds(safeBounds)) {
		label += ` (signal input ${formatCurveNumber(curveInputValue(safeBounds, point.x))}, signal output ${formatCurveNumber(curveOutputValue(safeBounds, point.y))})`;
	}
	return label;
}

/** Accessible label for a segment curvature slider: `Segment N curvature` (1-based). */
export function curveSegmentAriaLabel(segmentIndex: number): string {
	return `Segment ${segmentIndex + 1} curvature`;
}

/** Accessible value text for a segment curvature slider, e.g. `curvature 0.35, bowed up`. */
export function formatCurveCurvatureText(curvature: number): string {
	const value = clampValue(
		finiteOr(curvature, 0),
		SIGNAL_CURVE_CURVATURE_MIN,
		SIGNAL_CURVE_CURVATURE_MAX
	);
	const style = value > 0 ? 'bowed up' : value < 0 ? 'bowed down' : 'straight';
	return `curvature ${formatCurveNumber(value)}, ${style}`;
}

/**
 * Build the plot SVG path for a curve in a `width x height` coordinate box (default `100 x 100`), sampling exact
 * evaluated points at up to `samplesPerSegment` (default 24) per segment with total points capped at `maxPoints`
 * (default 256), including the actual endpoint y values at `x = 0` and `x = 1`. Coordinates round to three decimals.
 */
export function buildCurveEditorPath(
	curve: SignalCurve,
	options?: { width?: number; height?: number; samplesPerSegment?: number; maxPoints?: number }
): string {
	const normalized = normalizeSignalCurve(curve);
	const width =
		typeof options?.width === 'number' && Number.isFinite(options.width) && options.width > 0
			? options.width
			: 100;
	const height =
		typeof options?.height === 'number' && Number.isFinite(options.height) && options.height > 0
			? options.height
			: 100;
	const requestedSamples =
		typeof options?.samplesPerSegment === 'number' && Number.isFinite(options.samplesPerSegment)
			? Math.max(1, Math.round(options.samplesPerSegment))
			: 24;
	const maxPoints =
		typeof options?.maxPoints === 'number' && Number.isFinite(options.maxPoints)
			? Math.max(2, Math.min(4096, Math.round(options.maxPoints)))
			: 256;
	const segmentCount = normalized.points.length - 1;
	const perSegment = Math.max(
		1,
		Math.min(requestedSamples, Math.max(1, Math.floor((maxPoints - 1) / segmentCount)))
	);
	const format = (value: number): string => {
		const rounded = Math.round(value * 1000) / 1000;
		if (Object.is(rounded, -0) || Math.abs(rounded) < 0.0005) return '0';
		return rounded.toFixed(3).replace(/\.?0+$/, '');
	};
	const commands: string[] = [];
	let emitted = 0;
	for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex += 1) {
		const p0 = normalized.points[segmentIndex];
		const p1 = normalized.points[segmentIndex + 1];
		for (let step = segmentIndex === 0 ? 0 : 1; step <= perSegment; step += 1) {
			if (emitted >= maxPoints) break;
			const t = step / perSegment;
			const x =
				segmentIndex === segmentCount - 1 && step === perSegment
					? 1
					: p0.x + (p1.x - p0.x) * t;
			const yRef = evaluateSignalCurve(normalized, x);
			const px = x * width;
			const py = (1 - yRef) * height;
			commands.push(`${commands.length === 0 ? 'M' : 'L'} ${format(px)} ${format(py)}`);
			emitted += 1;
		}
		if (emitted >= maxPoints) break;
	}
	return commands.join(' ');
}
