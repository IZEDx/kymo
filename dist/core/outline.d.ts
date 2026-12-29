import { type ColorInput, type ResolvedColor } from './paint.js';
/** Supported outline stroke treatments: `solid` border, `dotted` dashed border, or four `corners` brackets. */
export declare const OUTLINE_STYLES: readonly ["solid", "dotted", "corners"];
/** Outline treatment name from `OUTLINE_STYLES`; unknown runtime values fall back to `'solid'`. */
export type OutlineStyle = (typeof OUTLINE_STYLES)[number];
/**
 * Per-layer outline options. Every field is optional; omitted fields use the documented defaults. Colors accept
 * `ColorInput` (`string | Color | Gradient`) and resolve through the core OKLCh color model; gradients are sampled at
 * their midpoint (`t = 0.5`) into one solid stroke color because SVG overlay paths use a single stroke paint.
 */
export type OutlineOptions = {
    /** Stroke color input; defaults to `DEFAULT_OUTLINE_COLOR` (`#f4f6ff`). Gradients sample their midpoint. */
    color?: ColorInput;
    /** Stroke width in CSS pixels, clamped `1..16`; default `DEFAULT_OUTLINE_THICKNESS` (`2`). Non-finite values fall back to `2`. */
    thickness?: number;
    /** Outline treatment; default `'solid'`. Unknown runtime values fall back to `'solid'`. */
    style?: OutlineStyle;
};
/** Layer/config outline input: `false`/omitted disables the outline, `true` enables defaults, an object overrides fields. */
export type OutlineInput = boolean | OutlineOptions;
/** Default outline treatment (`'solid'`). */
export declare const DEFAULT_OUTLINE_STYLE: OutlineStyle;
/** Default outline thickness in CSS pixels (`2`). */
export declare const DEFAULT_OUTLINE_THICKNESS = 2;
/** Default outline color input (`#f4f6ff`, a light near-white with strong contrast on dark scenes). */
export declare const DEFAULT_OUTLINE_COLOR = "#f4f6ff";
/** Minimum accepted outline thickness in CSS pixels (`1`). */
export declare const OUTLINE_THICKNESS_MIN = 1;
/** Maximum accepted outline thickness in CSS pixels (`16`). */
export declare const OUTLINE_THICKNESS_MAX = 16;
/** Minimum corner-bracket arm length in CSS pixels (`8`). */
export declare const OUTLINE_CORNER_ARM_MIN = 8;
/** Maximum corner-bracket arm length in CSS pixels (`24`). */
export declare const OUTLINE_CORNER_ARM_MAX = 24;
/**
 * Normalized outline ready for rendering. `stroke` is a CSS `rgba(...)` color sampled from `color` at `t = 0.5`, so
 * solid and gradient inputs both produce deterministic SVG stroke paint.
 */
export type ResolvedOutline = {
    /** Resolved treatment (`solid`, `dotted` or `corners`). */
    style: OutlineStyle;
    /** Clamped thickness in CSS pixels (`1..16`). */
    thickness: number;
    /** Resolved color ramp for the outline stroke. */
    color: ResolvedColor;
    /** CSS `rgba(r, g, b, a)` stroke color sampled from `color` at `t = 0.5`. */
    stroke: string;
};
/**
 * Resolve a layer outline input: `false`/`null`/`undefined` returns `null` (no outline), `true` returns the defaults,
 * and an object merges over defaults with tolerant fallbacks (`style` unknown -> `'solid'`, thickness clamped
 * `1..16` and non-finite -> `2`, color resolved through `resolveColor` with `DEFAULT_OUTLINE_COLOR` fallback).
 */
export declare function normalizeOutline(input: OutlineInput | null | undefined): ResolvedOutline | null;
/**
 * Per-frame resolved outline geometry emitted by the render `Scene` for one visible layer with an active outline.
 * Coordinates are CSS pixels in the scene wrapper (origin top-left, y down) matching the canvas box.
 */
export type LayerOutlineGeometry = {
    /** Layer id assigned by the scene (configured id or generated `<type>-<n>`). */
    layerId: string;
    /** Layer type key. */
    type: string;
    /** Layer box center x in CSS pixels. */
    centerX: number;
    /** Layer box center y in CSS pixels (y down). */
    centerY: number;
    /** Layer box width in CSS pixels (positive, after transform/anchor/scale). */
    width: number;
    /** Layer box height in CSS pixels (positive, after transform/anchor/scale). */
    height: number;
    /** Resolved rotation in degrees, positive clockwise. */
    rotation: number;
    /** Outline treatment. */
    style: OutlineStyle;
    /** Outline thickness in CSS pixels. */
    thickness: number;
    /** CSS stroke color (sampled from the outline color input). */
    color: string;
};
/** SVG primitive rendered in the scene wrapper's outline overlay for one outlined layer. */
export type OutlinePrimitive = {
    /** Source layer id; exposed as `data-layer-id` for tests/styling. */
    layerId: string;
    /** Outline treatment; exposed as `data-outline-style`. */
    style: OutlineStyle;
    /** SVG path data in the layer's centered coordinate space. */
    d: string;
    /** SVG `transform` placing the path at the layer center and rotation. */
    transform: string;
    /** CSS stroke color. */
    color: string;
    /** Stroke width in CSS pixels. */
    thickness: number;
    /** Dash pattern for `'dotted'`; `null` for solid/dotted-free strokes. */
    dashArray: string | null;
    /** Stroke line cap (`round` for dots, `butt` otherwise). */
    lineCap: 'butt' | 'round';
};
/** Closed rectangle path centered on the origin with the given width/height (zero sizes collapse cleanly). */
export declare function outlineRectPath(width: number, height: number): string;
/**
 * Four L-shaped corner bracket subpaths centered on the origin, not a full border. Arm length is
 * `clamp(thickness * 4, 8, 24)` capped at half the box width/height so small layers keep separate corners.
 */
export declare function outlineCornersPath(width: number, height: number, thickness: number): string;
/**
 * Dash array for an outline style: `'dotted'` uses a round-capped dot/dash pattern of `max(1, thickness*0.6)` on
 * `max(2, thickness*1.8)`; other styles return `null`.
 */
export declare function outlineDashArray(style: OutlineStyle, thickness: number): string | null;
/** Convert one engine outline geometry snapshot into an SVG path primitive in centered layer coordinates. */
export declare function buildOutlinePrimitive(geometry: LayerOutlineGeometry): OutlinePrimitive;
/** Convert a snapshot of engine outline geometry into SVG primitives. */
export declare function buildOutlinePrimitives(geometries: readonly LayerOutlineGeometry[]): OutlinePrimitive[];
