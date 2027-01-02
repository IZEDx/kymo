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
export type LegacySignalCurve = 'linear' | 'exp' | 'log' | 'ease' | 'smoothstep' | [number, number, number, number];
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
    threshold?: number | {
        on: number;
        off?: number;
    };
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
export declare const SIGNAL_CURVE_MAX_POINTS = 64;
/** Minimum normalised x distance between adjacent control points, interior points and endpoints. */
export declare const SIGNAL_CURVE_MIN_POINT_GAP = 0.005;
/** Minimum curvature value. */
export declare const SIGNAL_CURVE_CURVATURE_MIN = -1;
/** Maximum curvature value. */
export declare const SIGNAL_CURVE_CURVATURE_MAX = 1;
/** Max-abs-error target for legacy cubic-bezier tuple conversion. */
export declare const SIGNAL_CURVE_MIGRATION_TOLERANCE = 0.002;
/** Serialized signal mapping format version written by `serializeSignalMapping`. */
export declare const SIGNAL_MAPPING_VERSION: 2;
/** SVG viewBox used by preset icon paths and `<CurvePreview>`. */
export declare const SIGNAL_CURVE_ICON_VIEWBOX = "0 0 24 24";
/** Default identity (linear) curve: points `[(0,0),(1,1)]`, segment curvature `[0]`. Frozen. */
export declare const DEFAULT_SIGNAL_CURVE: SignalCurve;
/** Default identity bounds: `{ input: [0, 1], output: [0, 1] }`. Frozen. */
export declare const DEFAULT_SIGNAL_CURVE_BOUNDS: SignalCurveBounds;
/**
 * Validate and normalise an unknown curve value into a fresh `SignalCurve` copy. Never maps legacy strings or
 * cubic-bezier tuples (those migrate only through `migrateSignalMapping`). Missing/malformed input falls back to
 * `DEFAULT_SIGNAL_CURVE`; points are sorted by x, non-finite coordinates dropped, endpoint x pinned to `0`/`1`
 * while endpoint y stays free (clamped to `0..1`), interior x clamped away from endpoints, y clamped to `0..1`,
 * near-duplicate x dropped, interior count capped at `64 - 2`, and curvatures clamped to `-1..1` with missing
 * entries `0`. Always returns a new mutable object so caller mutations never leak into snapshots.
 */
export declare function normalizeSignalCurve(input: unknown): SignalCurve;
/**
 * Evaluate a `SignalCurve` exactly at normalised input `x`. `x` is clamped to `0..1`; `x <= 0` returns the first
 * point's y, `x >= 1` returns the last point's y and non-finite `x` returns `0`. Malformed curves are normalised to
 * `DEFAULT_SIGNAL_CURVE` first; already-normalised curves are evaluated with no allocation (linear scan for up to 8
 * points, binary search above). Output is always finite and within `0..1` for normalised curves.
 */
export declare function evaluateSignalCurve(curve: SignalCurve, x: number): number;
/**
 * Compare two curves on normalised copies: point count, every coordinate and every curvature must match within
 * `epsilon` (default `1e-9`). Malformed inputs normalise to `DEFAULT_SIGNAL_CURVE` first.
 */
export declare function signalCurvesEqual(a: SignalCurve, b: SignalCurve, epsilon?: number): boolean;
/**
 * Coerce unknown input/output bounds into a fresh `SignalCurveBounds`. Applies only finite fallbacks: input low/high
 * default to `0`/`1`, output low/high default to `0`/`output low`. Never sorts, swaps, flips, clamps away inversion
 * or replaces a zero span; reversed bounds are preserved exactly.
 */
export declare function normalizeSignalCurveBounds(input: unknown): SignalCurveBounds;
/**
 * Migrate a persisted or in-memory signal mapping to the new model. Objects with `version: 2` are validated and
 * normalised idempotently without legacy field conversion; objects with `version: 1` or no version are treated as
 * legacy v1 and have `range` (or `input`) mapped to `input`, `to` (or `output`) mapped to `output`, and old curve
 * names/tuples converted into `SignalCurve` values. `smoothing` and `threshold` are owned by QDD: they are ignored
 * here (no smoothing fold into `attack`/`release`, no threshold conversion, no warnings). Curve warnings are limited
 * to `curve-approximated`, `curve-overshoot-clamped` and `unknown-curve`.
 */
export declare function migrateSignalMapping(input: unknown): SignalMappingMigrationResult;
/**
 * Serialize a reaction signal mapping into the version 2 persisted format: explicit `version: 2`, normalised
 * `input`/`output` bounds, fully expanded `curve` control points (never a preset id) and sanitised optional
 * `attack`/`release`. Legacy fields are not written.
 */
export declare function serializeSignalMapping(mapping: ReactionSignalMap): SerializedSignalMapping;
/**
 * Build a deterministic SVG path `d` string for a curve in a `width x height` box. Normalises the curve, samples
 * `x = i / samples` from `0` to `1` inclusive (default `samples: 24`), maps each sample to
 * `(padding + x * (width - 2 * padding), height - padding - y * (height - 2 * padding))`, rounds coordinates to two
 * decimals, omits consecutive duplicate rounded coordinates and joins `M x y` with `L x y` commands. Invalid
 * options fall back to defaults (`width: 24`, `height: 24`, `padding: 3`, `samples: 24`), `samples` is clamped to
 * `2..256`. Pure, Node-safe and free of DOM dependencies.
 */
export declare function buildSignalCurveIconPath(curve: SignalCurve, options?: {
    width?: number;
    height?: number;
    padding?: number;
    samples?: number;
}): string;
