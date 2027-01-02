// Pure, Node-safe signal mapping curve model, evaluation, bounds, legacy migration and icon path generation.
//
// A SignalCurve maps normalised input x in 0..1 to normalised output y in 0..1 through sorted control points
// (endpoints fixed at x = 0 and x = 1 with free y in 0..1, interior y free) and one geometric curvature per segment.
// Curvature sign selects the higher (+) or lower (-) endpoint height and |k| drives the exponent
// p = 1 / (1 - |k|) (capped to stay finite): v = 1 - (1 - u)^p or v = u^p, with |k| <= 1. Curves are exact
// piecewise evaluations with no cubic solver, cache or DOM dependency.

import type { ReactionSignalMap } from './reactions.js';

/** One control point of a `SignalCurve` in normalised `0..1` input and output coordinates. */
export type SignalCurvePoint = {
	/** Normalised input position; endpoints are fixed at `0` and `1`, interior points are strictly increasing. */
	x: number;
	/** Normalised output value; endpoints and interior points may be anywhere in `0..1` (dips, pulses, offset ends). */
	y: number;
};

/** One segment between two adjacent control points. */
export type SignalCurveSegment = {
	/**
	 * Geometric curvature in `-1..1`; `0` is straight, positive bends toward `max(y0, y1)` (the higher endpoint
	 * height) and negative toward `min(y0, y1)` (the lower endpoint height). `|curvature| -> 1` approaches that
	 * endpoint level, so `+1`/`-1` hug the higher/lower endpoint height; equal magnitudes bend symmetrically.
	 */
	curvature: number;
};

/**
 * Self-contained mapping curve from normalised input `0..1` to normalised output `0..1`. The first point is pinned
 * at x = 0 and the last at x = 1, while every y is free in `0..1`; `segments.length === points.length - 1`. For a
 * segment from `(x0, y0)` to `(x1, y1)` with `dy = y1 - y0`:
 * `u = (x - x0) / (x1 - x0)`, `p = 1 / (1 - |k|)` (finite cap), `s = sign(dy)`, `q = k * s`,
 * `v = q >= 0 ? 1 - (1 - u)^p : u^p`, `y = y0 + dy * v`; flat segments (`dy = 0`) stay at `y0`. With `|k| <= 1`
 * every segment is monotone and stays between its endpoint `y` values.
 */
export type SignalCurve = {
	/** Sorted control points, at least 2 and at most `SIGNAL_CURVE_MAX_POINTS` (64). */
	points: SignalCurvePoint[];
	/** One curvature per segment between adjacent points; `segments.length === points.length - 1`. */
	segments: SignalCurveSegment[];
};

/** Input and output bounds paired for the curve editor and reaction bounds helper. */
export type SignalCurveBounds = {
	/** Signal-domain input bounds `[low, high]`; inverted pairs map decreasingly and are preserved as-is. */
	input: [number, number];
	/** Output bounds `[low, high]`; inverted pairs map decreasingly and are preserved as-is. */
	output: [number, number];
};

/** A built-in signal curve preset with frozen curve data and a pure SVG icon path. */
export type SignalCurvePreset = {
	/** Stable kebab-case identifier; migrated built-ins keep the old curve names. */
	id: string;
	/** Human-readable display name and default accessible label. */
	name: string;
	/** Short description of the curve shape and purpose. */
	description?: string;
	/** Frozen built-in `SignalCurve` value; clone/normalise before editing. */
	curve: SignalCurve;
	/** SVG path `d` string generated from `curve` in the preset icon viewBox. */
	iconPath: string;
	/** SVG viewBox for `iconPath`; always `SIGNAL_CURVE_ICON_VIEWBOX` (`0 0 24 24`). */
	iconViewBox: string;
};

/** Legacy curve representation accepted only by migration input types. */
export type LegacySignalCurve =
	'linear' | 'exp' | 'log' | 'ease' | 'smoothstep' | [number, number, number, number];

/**
 * Legacy persisted signal mapping shape (`version` omitted or `1`) read only by `migrateSignalMapping`.
 * `smoothing` and `threshold` are listed to describe old data but are ignored by Kymo migration (QDD owns them).
 */
export type LegacySignalMapping = {
	version?: 1;
	range?: [number, number];
	curve?: LegacySignalCurve;
	to?: [number, number] | number;
	attack?: number;
	release?: number;
	smoothing?: number;
	threshold?: number | { on: number; off?: number };
};

/** Version 2 serialized signal mapping: explicit version, expanded curve points, no legacy fields. */
export type SerializedSignalMapping = {
	version: 2;
	input?: [number, number];
	/** Always expanded control points, never a preset id. */
	curve: SignalCurve;
	output?: [number, number];
	attack?: number;
	release?: number;
};

/** Warning emitted by `migrateSignalMapping` for a lossy legacy curve conversion. */
export type SignalMigrationWarning = {
	code: 'curve-approximated' | 'curve-overshoot-clamped' | 'unknown-curve';
	field?: string;
	message: string;
};

/** Result of `migrateSignalMapping`; `mapping` is always a valid new-model mapping and `warnings` never throws. */
export type SignalMappingMigrationResult = {
	mapping: ReactionSignalMap;
	warnings: SignalMigrationWarning[];
};

/** Maximum number of control points (including fixed endpoints) allowed in a `SignalCurve`. */
export const SIGNAL_CURVE_MAX_POINTS = 64;
/** Minimum normalised x distance between adjacent control points, interior points and endpoints. */
export const SIGNAL_CURVE_MIN_POINT_GAP = 0.005;
/** Minimum curvature value. */
export const SIGNAL_CURVE_CURVATURE_MIN = -1;
/** Maximum curvature value. */
export const SIGNAL_CURVE_CURVATURE_MAX = 1;
/** Max-abs-error target for legacy cubic-bezier tuple conversion. */
export const SIGNAL_CURVE_MIGRATION_TOLERANCE = 0.002;
/** Serialized signal mapping format version written by `serializeSignalMapping`. */
export const SIGNAL_MAPPING_VERSION = 2 as const;
/** SVG viewBox used by preset icon paths and `<CurvePreview>`. */
export const SIGNAL_CURVE_ICON_VIEWBOX = '0 0 24 24';

function freezeSignalCurve(curve: SignalCurve): SignalCurve {
	return Object.freeze({
		points: Object.freeze(curve.points.map((point) => Object.freeze({ ...point }))),
		segments: Object.freeze(curve.segments.map((segment) => Object.freeze({ ...segment })))
	}) as unknown as SignalCurve;
}

/** Default identity (linear) curve: points `[(0,0),(1,1)]`, segment curvature `[0]`. Frozen. */
export const DEFAULT_SIGNAL_CURVE: SignalCurve = freezeSignalCurve({
	points: [
		{ x: 0, y: 0 },
		{ x: 1, y: 1 }
	],
	segments: [{ curvature: 0 }]
});

/** Default identity bounds: `{ input: [0, 1], output: [0, 1] }`. Frozen. */
export const DEFAULT_SIGNAL_CURVE_BOUNDS: SignalCurveBounds = Object.freeze({
	input: Object.freeze([0, 1]) as [number, number],
	output: Object.freeze([0, 1]) as [number, number]
});

function finiteOr(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clampValue(value: number, min: number, max: number): number {
	return value < min ? min : value > max ? max : value;
}

function clamp01(value: number): number {
	return Number.isFinite(value) ? clampValue(value, 0, 1) : 0;
}

function cloneCurve(curve: SignalCurve): SignalCurve {
	return {
		points: curve.points.map((point) => ({ x: point.x, y: point.y })),
		segments: curve.segments.map((segment) => ({ curvature: segment.curvature }))
	};
}

/**
 * Validate and normalise an unknown curve value into a fresh `SignalCurve` copy. Never maps legacy strings or
 * cubic-bezier tuples (those migrate only through `migrateSignalMapping`). Missing/malformed input falls back to
 * `DEFAULT_SIGNAL_CURVE`; points are sorted by x, non-finite coordinates dropped, endpoint x pinned to `0`/`1`
 * while endpoint y stays free (clamped to `0..1`), interior x clamped away from endpoints, y clamped to `0..1`,
 * near-duplicate x dropped, interior count capped at `64 - 2`, and curvatures clamped to `-1..1` with missing
 * entries `0`. Always returns a new mutable object so caller mutations never leak into snapshots.
 */
export function normalizeSignalCurve(input: unknown): SignalCurve {
	const candidate =
		input !== null && typeof input === 'object' ? (input as Record<string, unknown>) : null;
	if (!candidate || !Array.isArray(candidate.points) || candidate.points.length < 2) {
		return cloneCurve(DEFAULT_SIGNAL_CURVE);
	}
	type Entry = { x: number; y: number; index: number };
	const seen: Entry[] = [];
	for (let index = 0; index < candidate.points.length; index += 1) {
		const raw = candidate.points[index] as Record<string, unknown> | null;
		if (!raw || typeof raw !== 'object') continue;
		const x = raw.x;
		const y = raw.y;
		if (typeof x !== 'number' || !Number.isFinite(x)) continue;
		if (typeof y !== 'number' || !Number.isFinite(y)) continue;
		seen.push({ x, y, index });
	}
	if (seen.length < 2) return cloneCurve(DEFAULT_SIGNAL_CURVE);
	seen.sort((a, b) => a.x - b.x || a.index - b.index);

	const rawSegments = Array.isArray(candidate.segments) ? candidate.segments : [];
	const gap = SIGNAL_CURVE_MIN_POINT_GAP;
	const interior: Entry[] = [];
	let lastX = 0;
	const maxInterior = SIGNAL_CURVE_MAX_POINTS - 2;
	for (let position = 1; position < seen.length - 1; position += 1) {
		if (interior.length >= maxInterior) break;
		const point = seen[position];
		const x = clampValue(point.x, gap, 1 - gap);
		const y = clamp01(point.y);
		if (x - lastX < gap - 1e-12) continue;
		if (1 - x < gap - 1e-12) continue;
		interior.push({ x, y, index: point.index });
		lastX = x;
	}

	const firstSeen = seen[0];
	const lastSeen = seen[seen.length - 1];
	const points: SignalCurvePoint[] = [{ x: 0, y: clamp01(firstSeen.y) }];
	const sourceIndices: number[] = [firstSeen.index];
	for (const point of interior) {
		points.push({ x: point.x, y: point.y });
		sourceIndices.push(point.index);
	}
	points.push({ x: 1, y: clamp01(lastSeen.y) });
	sourceIndices.push(lastSeen.index);

	const segments: SignalCurveSegment[] = [];
	for (let index = 0; index < points.length - 1; index += 1) {
		const source = rawSegments[sourceIndices[index]] as Record<string, unknown> | undefined;
		const rawCurvature =
			source && typeof source === 'object'
				? (source as { curvature?: unknown }).curvature
				: 0;
		const curvature = clampValue(
			finiteOr(rawCurvature, 0),
			SIGNAL_CURVE_CURVATURE_MIN,
			SIGNAL_CURVE_CURVATURE_MAX
		);
		segments.push({ curvature });
	}
	return { points, segments };
}

function isWellFormedCurve(curve: unknown): curve is SignalCurve {
	if (!curve || typeof curve !== 'object') return false;
	const points = (curve as SignalCurve).points;
	if (!Array.isArray(points) || points.length < 2 || points.length > SIGNAL_CURVE_MAX_POINTS) {
		return false;
	}
	let previousX = Number.NEGATIVE_INFINITY;
	for (let index = 0; index < points.length; index += 1) {
		const point = points[index] as { x?: unknown; y?: unknown } | null;
		if (!point || typeof point !== 'object') return false;
		if (typeof point.x !== 'number' || !Number.isFinite(point.x)) return false;
		if (typeof point.y !== 'number' || !Number.isFinite(point.y)) return false;
		if (point.x <= previousX) return false;
		if (point.y < 0 || point.y > 1) return false;
		if (index > 0 && point.x - previousX < SIGNAL_CURVE_MIN_POINT_GAP - 1e-12) return false;
		previousX = point.x;
	}
	const first = points[0];
	const last = points[points.length - 1];
	if (first.x !== 0 || last.x !== 1) return false;
	const segments = (curve as SignalCurve).segments;
	if (!Array.isArray(segments) || segments.length !== points.length - 1) return false;
	for (let index = 0; index < segments.length; index += 1) {
		const segment = segments[index] as { curvature?: unknown } | null;
		if (!segment || typeof segment !== 'object') return false;
		const curvature = segment.curvature;
		if (typeof curvature !== 'number' || !Number.isFinite(curvature)) return false;
		if (curvature < SIGNAL_CURVE_CURVATURE_MIN || curvature > SIGNAL_CURVE_CURVATURE_MAX) {
			return false;
		}
	}
	return true;
}

function evaluateNormalized(curve: SignalCurve, x: number): number {
	const points = curve.points;
	const last = points.length - 1;
	let segmentIndex = 0;
	if (points.length <= 8) {
		for (let index = 0; index < last; index += 1) {
			if (x <= points[index + 1].x) {
				segmentIndex = index;
				break;
			}
			segmentIndex = index;
		}
	} else {
		let low = 0;
		let high = last - 1;
		while (low < high) {
			const mid = (low + high + 1) >> 1;
			if (points[mid].x <= x) low = mid;
			else high = mid - 1;
		}
		segmentIndex = low;
	}
	const p0 = points[segmentIndex];
	const p1 = points[segmentIndex + 1];
	const dx = p1.x - p0.x;
	const u = dx > 0 ? (x - p0.x) / dx : 0;
	const curvature = curve.segments[segmentIndex]?.curvature ?? 0;
	const dy = p1.y - p0.y;
	if (dy === 0) return clamp01(p0.y);
	const absK = Math.min(Math.abs(curvature), 1);
	const exponent = absK >= 1 ? BEND_EXPONENT_MAX : Math.min(BEND_EXPONENT_MAX, 1 / (1 - absK));
	const q = curvature * (dy > 0 ? 1 : -1);
	const v = q >= 0 ? 1 - Math.pow(1 - u, exponent) : Math.pow(u, exponent);
	const y = p0.y + dy * v;
	return clamp01(y);
}

/** Finite cap for the geometric bend exponent so `|curvature| = 1` stays finite and endpoint-exact. */
const BEND_EXPONENT_MAX = 10000;

/**
 * Evaluate a `SignalCurve` exactly at normalised input `x`. `x` is clamped to `0..1`; `x <= 0` returns the first
 * point's y, `x >= 1` returns the last point's y and non-finite `x` returns `0`. Malformed curves are normalised to
 * `DEFAULT_SIGNAL_CURVE` first; already-normalised curves are evaluated with no allocation (linear scan for up to 8
 * points, binary search above). Output is always finite and within `0..1` for normalised curves.
 */
export function evaluateSignalCurve(curve: SignalCurve, x: number): number {
	if (typeof x !== 'number' || !Number.isFinite(x)) return 0;
	const valid = isWellFormedCurve(curve) ? curve : normalizeSignalCurve(curve);
	if (x <= 0) return clamp01(valid.points[0].y);
	if (x >= 1) return clamp01(valid.points[valid.points.length - 1].y);
	return evaluateNormalized(valid, x);
}

/**
 * Compare two curves on normalised copies: point count, every coordinate and every curvature must match within
 * `epsilon` (default `1e-9`). Malformed inputs normalise to `DEFAULT_SIGNAL_CURVE` first.
 */
export function signalCurvesEqual(a: SignalCurve, b: SignalCurve, epsilon = 1e-9): boolean {
	const left = normalizeSignalCurve(a);
	const right = normalizeSignalCurve(b);
	const tolerance = Number.isFinite(epsilon) && epsilon >= 0 ? epsilon : 1e-9;
	if (left.points.length !== right.points.length) return false;
	if (left.segments.length !== right.segments.length) return false;
	for (let index = 0; index < left.points.length; index += 1) {
		const lp = left.points[index];
		const rp = right.points[index];
		if (Math.abs(lp.x - rp.x) > tolerance || Math.abs(lp.y - rp.y) > tolerance) return false;
	}
	for (let index = 0; index < left.segments.length; index += 1) {
		const ls = left.segments[index];
		const rs = right.segments[index];
		if (Math.abs(ls.curvature - rs.curvature) > tolerance) return false;
	}
	return true;
}

/**
 * Coerce unknown input/output bounds into a fresh `SignalCurveBounds`. Applies only finite fallbacks: input low/high
 * default to `0`/`1`, output low/high default to `0`/`output low`. Never sorts, swaps, flips, clamps away inversion
 * or replaces a zero span; reversed bounds are preserved exactly.
 */
export function normalizeSignalCurveBounds(input: unknown): SignalCurveBounds {
	const record =
		input !== null && typeof input === 'object' ? (input as Record<string, unknown>) : null;
	const rawInput = record?.input;
	const rawOutput = record?.output;
	const lowIn =
		Array.isArray(rawInput) || (rawInput !== null && typeof rawInput === 'object')
			? finiteOr((rawInput as ArrayLike<unknown>)[0], 0)
			: 0;
	const highIn =
		Array.isArray(rawInput) || (rawInput !== null && typeof rawInput === 'object')
			? finiteOr((rawInput as ArrayLike<unknown>)[1], 1)
			: 1;
	const lowOut =
		Array.isArray(rawOutput) || (rawOutput !== null && typeof rawOutput === 'object')
			? finiteOr((rawOutput as ArrayLike<unknown>)[0], 0)
			: 0;
	const highOut =
		Array.isArray(rawOutput) || (rawOutput !== null && typeof rawOutput === 'object')
			? finiteOr((rawOutput as ArrayLike<unknown>)[1], lowOut)
			: 1;
	return { input: [lowIn, highIn], output: [lowOut, highOut] };
}

// Legacy curve formulas: used only for migration and preset verification, never in the frame loop.
function legacyBezierValue(x1: number, y1: number, x2: number, y2: number, x: number): number {
	// Solve x(u) = x for u with up to 8 Newton iterations, then return y(u).
	const cx = 3 * x1;
	const bx = 3 * (x2 - x1) - cx;
	const ax = 1 - cx - bx;
	const cy = 3 * y1;
	const by = 3 * (y2 - y1) - cy;
	const ay = 1 - cy - by;
	const sampleX = (u: number): number => ((ax * u + bx) * u + cx) * u;
	const sampleY = (u: number): number => ((ay * u + by) * u + cy) * u;
	let u = x;
	for (let i = 0; i < 8; i += 1) {
		const current = sampleX(u) - x;
		if (Math.abs(current) < 1e-5) break;
		const dx = (3 * ax * u + 2 * bx) * u + cx;
		if (Math.abs(dx) < 1e-6) break;
		u -= current / dx;
		u = clamp01(u);
	}
	return sampleY(u);
}

function legacyCurveByName(name: 'linear' | 'exp' | 'log' | 'ease' | 'smoothstep'): SignalCurve {
	switch (name) {
		case 'exp':
			return {
				points: [
					{ x: 0, y: 0 },
					{ x: 1, y: 1 }
				],
				segments: [{ curvature: -0.5 }]
			};
		case 'log':
			return {
				points: [
					{ x: 0, y: 0 },
					{ x: 1, y: 1 }
				],
				segments: [{ curvature: 0.5 }]
			};
		case 'ease':
			return {
				points: [
					{ x: 0, y: 0 },
					{ x: 0.25, y: 0.1563 },
					{ x: 0.5, y: 0.5 },
					{ x: 0.75, y: 0.8438 },
					{ x: 1, y: 1 }
				],
				segments: [
					{ curvature: -0.461 },
					{ curvature: -0.083 },
					{ curvature: 0.083 },
					{ curvature: 0.461 }
				]
			};
		case 'smoothstep':
			return {
				points: [
					{ x: 0, y: 0 },
					{ x: 0.2, y: 0.0579 },
					{ x: 0.4, y: 0.3174 },
					{ x: 0.6, y: 0.6826 },
					{ x: 0.8, y: 0.9421 },
					{ x: 1, y: 1 }
				],
				segments: [
					{ curvature: -0.633 },
					{ curvature: -0.216 },
					{ curvature: 0 },
					{ curvature: 0.216 },
					{ curvature: 0.633 }
				]
			};
		default:
			return cloneCurve(DEFAULT_SIGNAL_CURVE);
	}
}

function migrateCubicBezier(tuple: readonly unknown[]): {
	curve: SignalCurve;
	overshoot: boolean;
} {
	const x1 = finiteOr(tuple[0], 0);
	const y1 = finiteOr(tuple[1], 0);
	const x2 = finiteOr(tuple[2], 0);
	const y2 = finiteOr(tuple[3], 0);
	const tolerance = SIGNAL_CURVE_MIGRATION_TOLERANCE;
	const target = (x: number): number => clamp01(legacyBezierValue(x1, y1, x2, y2, clamp01(x)));
	let overshoot = false;
	for (let sample = 0; sample <= 1024; sample += 1) {
		const raw = legacyBezierValue(x1, y1, x2, y2, sample / 1024);
		if (!Number.isFinite(raw) || raw < 0 || raw > 1) {
			overshoot = true;
			break;
		}
	}
	const xs: number[] = [0, 1];
	const ys: number[] = [target(0), target(1)];
	const gap = SIGNAL_CURVE_MIN_POINT_GAP;
	const intervalSamples = 32;

	// Greedy adaptive sampling: place each new point at the location of greatest piecewise-linear error,
	// clamped to keep the minimum point gap from both neighbours. This focuses the 64-point budget on
	// steep or curved sections instead of refining uniform intervals.
	while (xs.length < SIGNAL_CURVE_MAX_POINTS) {
		let worst = -1;
		let worstError = 0;
		let worstX = 0;
		for (let index = 0; index < xs.length - 1; index += 1) {
			const xa = xs[index];
			const xb = xs[index + 1];
			if (xb - xa < gap * 2 - 1e-12) continue;
			const ya = ys[index];
			const yb = ys[index + 1];
			for (let step = 1; step < intervalSamples; step += 1) {
				const fraction = step / intervalSamples;
				const x = xa + (xb - xa) * fraction;
				const linear = ya + (yb - ya) * fraction;
				const error = Math.abs(target(x) - linear);
				if (error > worstError) {
					worstError = error;
					worst = index;
					worstX = x;
				}
			}
		}
		if (worst < 0 || worstError <= tolerance * 0.5) break;
		const xa = xs[worst];
		const xb = xs[worst + 1];
		const split = clampValue(worstX, xa + gap, xb - gap);
		if (split <= xa + 1e-12 || split >= xb - 1e-12) break;
		xs.splice(worst + 1, 0, split);
		ys.splice(worst + 1, 0, target(split));
	}

	const points = xs.map((x, index) => ({ x, y: clamp01(ys[index]) }));
	const segments = points.slice(0, -1).map(() => ({ curvature: 0 }));
	return { curve: normalizeSignalCurve({ points, segments }), overshoot };
}

function sanitizeAttackRelease(value: unknown): number | undefined {
	if (value === undefined) return undefined;
	return Math.max(0, finiteOr(value, 0));
}

function migrateCurveField(curve: unknown, warnings: SignalMigrationWarning[]): SignalCurve {
	if (curve === undefined || curve === null) return cloneCurve(DEFAULT_SIGNAL_CURVE);
	if (typeof curve === 'string') {
		if (
			curve === 'linear' ||
			curve === 'exp' ||
			curve === 'log' ||
			curve === 'ease' ||
			curve === 'smoothstep'
		) {
			if (curve === 'ease' || curve === 'smoothstep') {
				warnings.push({
					code: 'curve-approximated',
					field: 'curve',
					message: `Legacy "${curve}" curve approximated with control points.`
				});
			}
			return legacyCurveByName(curve);
		}
		warnings.push({
			code: 'unknown-curve',
			field: 'curve',
			message: `Unknown legacy curve "${curve}" replaced with linear.`
		});
		return cloneCurve(DEFAULT_SIGNAL_CURVE);
	}
	if (Array.isArray(curve) && curve.length === 4) {
		const converted = migrateCubicBezier(curve);
		warnings.push({
			code: 'curve-approximated',
			field: 'curve',
			message: 'Legacy cubic-bezier curve approximated with control points.'
		});
		if (converted.overshoot) {
			warnings.push({
				code: 'curve-overshoot-clamped',
				field: 'curve',
				message: 'Legacy curve output outside 0..1 was clamped.'
			});
		}
		return converted.curve;
	}
	return normalizeSignalCurve(curve);
}

function legacyInputBounds(raw: unknown): [number, number] {
	if (raw === undefined || raw === null || raw === false || raw === 0) return [0, 1];
	if (typeof raw === 'object') {
		const pair = raw as ArrayLike<unknown>;
		return [finiteOr(pair[0], 0), finiteOr(pair[1], 1)];
	}
	return [0, 1];
}

function legacyOutputBounds(raw: unknown): [number, number] {
	if (raw === undefined) return [0, 1];
	if (typeof raw === 'number') {
		return [0, finiteOr(raw, 0)];
	}
	if (raw !== null && typeof raw === 'object') {
		const pair = raw as ArrayLike<unknown>;
		const low = finiteOr(pair[0], 0);
		const high = finiteOr(pair[1], low);
		return [low, high];
	}
	return [0, 0];
}

function migrateV2(input: Record<string, unknown>): ReactionSignalMap {
	const bounds = normalizeSignalCurveBounds({ input: input.input, output: input.output });
	const mapping: ReactionSignalMap = {
		input: bounds.input,
		curve: normalizeSignalCurve(input.curve),
		output: bounds.output
	};
	const attack = sanitizeAttackRelease(input.attack);
	const release = sanitizeAttackRelease(input.release);
	if (attack !== undefined) mapping.attack = attack;
	if (release !== undefined) mapping.release = release;
	return mapping;
}

/**
 * Migrate a persisted or in-memory signal mapping to the new model. Objects with `version: 2` are validated and
 * normalised idempotently without legacy field conversion; objects with `version: 1` or no version are treated as
 * legacy v1 and have `range` (or `input`) mapped to `input`, `to` (or `output`) mapped to `output`, and old curve
 * names/tuples converted into `SignalCurve` values. `smoothing` and `threshold` are owned by QDD: they are ignored
 * here (no smoothing fold into `attack`/`release`, no threshold conversion, no warnings). Curve warnings are limited
 * to `curve-approximated`, `curve-overshoot-clamped` and `unknown-curve`.
 */
export function migrateSignalMapping(input: unknown): SignalMappingMigrationResult {
	const warnings: SignalMigrationWarning[] = [];
	if (input === null || typeof input !== 'object') {
		return {
			mapping: {
				input: [0, 1],
				curve: cloneCurve(DEFAULT_SIGNAL_CURVE),
				output: [0, 1]
			},
			warnings
		};
	}
	const record = input as Record<string, unknown>;
	if (record.version === SIGNAL_MAPPING_VERSION) {
		return { mapping: migrateV2(record), warnings };
	}

	let inputBounds: [number, number];
	if (record.range !== undefined) {
		inputBounds = legacyInputBounds(record.range);
	} else if (record.input !== undefined) {
		const bounds = normalizeSignalCurveBounds({ input: record.input, output: [0, 1] });
		inputBounds = bounds.input;
	} else {
		inputBounds = [0, 1];
	}
	let outputBounds: [number, number];
	if (record.to !== undefined) {
		outputBounds = legacyOutputBounds(record.to);
	} else if (record.output !== undefined) {
		const bounds = normalizeSignalCurveBounds({ input: [0, 1], output: record.output });
		outputBounds = bounds.output;
	} else {
		outputBounds = [0, 1];
	}
	const curve = migrateCurveField(record.curve, warnings);
	const mapping: ReactionSignalMap = {
		input: inputBounds,
		curve,
		output: outputBounds
	};
	const attack = sanitizeAttackRelease(record.attack);
	const release = sanitizeAttackRelease(record.release);
	if (attack !== undefined) mapping.attack = attack;
	if (release !== undefined) mapping.release = release;
	return { mapping, warnings };
}

/**
 * Serialize a reaction signal mapping into the version 2 persisted format: explicit `version: 2`, normalised
 * `input`/`output` bounds, fully expanded `curve` control points (never a preset id) and sanitised optional
 * `attack`/`release`. Legacy fields are not written.
 */
export function serializeSignalMapping(mapping: ReactionSignalMap): SerializedSignalMapping {
	const bounds = normalizeSignalCurveBounds({ input: mapping.input, output: mapping.output });
	const serialized: SerializedSignalMapping = {
		version: SIGNAL_MAPPING_VERSION,
		input: bounds.input,
		curve: normalizeSignalCurve(mapping.curve),
		output: bounds.output
	};
	const attack = sanitizeAttackRelease(mapping.attack);
	const release = sanitizeAttackRelease(mapping.release);
	if (attack !== undefined) serialized.attack = attack;
	if (release !== undefined) serialized.release = release;
	return serialized;
}

function formatIconNumber(value: number): string {
	const rounded = Math.round(value * 100) / 100;
	if (Math.abs(rounded) < 0.005) return '0';
	const fixed = rounded.toFixed(2).replace(/\.?0+$/, '');
	return fixed === '-0' ? '0' : fixed;
}

/**
 * Build a deterministic SVG path `d` string for a curve in a `width x height` box. Normalises the curve, samples
 * `x = i / samples` from `0` to `1` inclusive (default `samples: 24`), maps each sample to
 * `(padding + x * (width - 2 * padding), height - padding - y * (height - 2 * padding))`, rounds coordinates to two
 * decimals, omits consecutive duplicate rounded coordinates and joins `M x y` with `L x y` commands. Invalid
 * options fall back to defaults (`width: 24`, `height: 24`, `padding: 3`, `samples: 24`), `samples` is clamped to
 * `2..256`. Pure, Node-safe and free of DOM dependencies.
 */
export function buildSignalCurveIconPath(
	curve: SignalCurve,
	options?: { width?: number; height?: number; padding?: number; samples?: number }
): string {
	const normalized = normalizeSignalCurve(curve);
	const width =
		typeof options?.width === 'number' && Number.isFinite(options.width) && options.width > 0
			? options.width
			: 24;
	const height =
		typeof options?.height === 'number' && Number.isFinite(options.height) && options.height > 0
			? options.height
			: 24;
	const padding =
		typeof options?.padding === 'number' &&
		Number.isFinite(options.padding) &&
		options.padding >= 0
			? options.padding
			: 3;
	const rawSamples =
		typeof options?.samples === 'number' && Number.isFinite(options.samples)
			? Math.round(options.samples)
			: 24;
	const samples = clampValue(rawSamples, 2, 256);
	const innerWidth = width - 2 * padding;
	const innerHeight = height - 2 * padding;
	let path = '';
	let lastX = '';
	let lastY = '';
	for (let index = 0; index <= samples; index += 1) {
		const x = index / samples;
		const y = evaluateNormalized(normalized, x);
		const px = formatIconNumber(padding + x * innerWidth);
		const py = formatIconNumber(height - padding - y * innerHeight);
		if (index > 0 && px === lastX && py === lastY) continue;
		path += path.length === 0 ? `M${px} ${py}` : ` L${px} ${py}`;
		lastX = px;
		lastY = py;
	}
	return path;
}
