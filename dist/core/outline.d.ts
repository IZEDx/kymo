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
    /**
     * Opt-in pointer-resize feedback for this layer's outline; default `false`. When true, hovering near the projected
     * box edges/corners exposes resize hit regions and sets the canvas resize cursor (no handles or DOM are drawn).
     * Only the topmost hovered layer's outline controls resize regions/cursors; layers without it classify every hit
     * as body.
     */
    resizeCursor?: boolean;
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
/** Fraction of the source outline's alpha kept by the muted 3D scene-bounds outline (`0.4`). */
export declare const SCENE_OUTLINE_ALPHA_FACTOR = 0.4;
/** Fraction of neutral luminance mixed into the source outline colour for the muted 3D scene-bounds outline (`0.5`). */
export declare const SCENE_OUTLINE_MUTE_RATIO = 0.5;
/** Outline geometry scope: a layer's own projected box (`'layer'`) or the 3D-only scene frame derived from it (`'scene'`). */
export type OutlineScope = 'layer' | 'scene';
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
    /** Whether pointer-resize feedback (`OutlineOptions.resizeCursor`) is enabled; default `false`. */
    resizeCursor: boolean;
};
/**
 * Resolve a layer outline input: `false`/`null`/`undefined` returns `null` (no outline), `true` returns the defaults,
 * and an object merges over defaults with tolerant fallbacks (`style` unknown -> `'solid'`, thickness clamped
 * `1..16` and non-finite -> `2`, color resolved through `resolveColor` with `DEFAULT_OUTLINE_COLOR` fallback).
 */
export declare function normalizeOutline(input: OutlineInput | null | undefined): ResolvedOutline | null;
/** A 2D point in scene CSS pixel coordinates (origin top-left, y down). */
export type OutlinePoint = {
    /** Horizontal CSS pixel coordinate from the scene's left edge. */
    x: number;
    /** Vertical CSS pixel coordinate from the scene's top edge (y down). */
    y: number;
};
/** Clockwise TL/TR/BR/BL corners of the axis-aligned scene frame in scene CSS pixels `(0,0),(W,0),(W,H),(0,H)`. */
export declare function outlineSceneCorners(width: number, height: number): [OutlinePoint, OutlinePoint, OutlinePoint, OutlinePoint];
/**
 * Mute an outline `rgba(...)` stroke for the 3D scene-bounds frame: blend RGB halfway toward its neutral luminance
 * and keep `SCENE_OUTLINE_ALPHA_FACTOR` of the source alpha (rounded to three decimals). Non-matching strings are
 * returned unchanged.
 */
export declare function muteOutlineColor(stroke: string): string;
/**
 * Per-frame resolved outline geometry emitted by the render `Scene` for one visible layer with an active outline.
 * Coordinates are CSS pixels in the scene wrapper (origin top-left, y down) matching the canvas box. The box fields
 * (`centerX`/`centerY`/`width`/`height`/`rotation`) describe the resolved 2D box; `corners` are the box's projected
 * corners in clockwise TL, TR, BR, BL order (equal to the rotated 2D box corners in flat mode and projected through
 * the 3D camera at the layer's depth when 3D is enabled).
 */
export type LayerOutlineGeometry = {
    /**
     * Geometry scope: `'layer'` (also the default when omitted in literals) is the layer's own projected box;
     * `'scene'` is the 3D-only muted scene-frame outline derived from this source layer's outline options.
     */
    scope?: OutlineScope;
    /** Source layer id assigned by the scene (configured id or generated `<type>-<n>`). */
    layerId: string;
    /** Source layer type key. */
    type: string;
    /** Layer box center x in CSS pixels (resolved 2D box). */
    centerX: number;
    /** Layer box center y in CSS pixels (y down; resolved 2D box). */
    centerY: number;
    /** Layer box width in CSS pixels (positive, after resolved transform/scale; resolved 2D box). */
    width: number;
    /** Layer box height in CSS pixels (positive, after resolved transform/scale; resolved 2D box). */
    height: number;
    /** Resolved rotation in degrees, positive clockwise (resolved 2D box). */
    rotation: number;
    /** Projected box corners in clockwise TL, TR, BR, BL order in scene CSS pixels. */
    corners: [OutlinePoint, OutlinePoint, OutlinePoint, OutlinePoint];
    /** Outline treatment. */
    style: OutlineStyle;
    /** Outline thickness in CSS pixels. */
    thickness: number;
    /** CSS stroke color (sampled from the outline color input). */
    color: string;
    /** Whether resize cursor/region feedback is enabled for this outline (`resizeCursor: true`). */
    resizeCursor: boolean;
};
/** SVG primitive rendered in the scene wrapper's outline overlay for one outlined layer or scene frame. */
export type OutlinePrimitive = {
    /** Geometry scope; exposed as `data-outline-scope` (`'layer'` or `'scene'`). */
    scope: OutlineScope;
    /** Source layer id; exposed as `data-layer-id` for tests/styling (shared by a layer entry and its scene entry). */
    layerId: string;
    /** Outline treatment; exposed as `data-outline-style`. */
    style: OutlineStyle;
    /** SVG path data in absolute scene CSS pixel coordinates (origin top-left). */
    d: string;
    /** CSS stroke color. */
    color: string;
    /** Stroke width in CSS pixels. */
    thickness: number;
    /** Dash pattern for `'dotted'`; `null` for solid/dotted-free strokes. */
    dashArray: string | null;
    /** Stroke line cap (`round` for dots, `butt` otherwise). */
    lineCap: 'butt' | 'round';
};
/** Derive clockwise TL, TR, BR, BL corners from a resolved centered box/rotation (flat-mode fallback). */
export declare function outlineBoxCorners(centerX: number, centerY: number, width: number, height: number, rotation: number): [OutlinePoint, OutlinePoint, OutlinePoint, OutlinePoint];
/** Closed quadrilateral path through the four corners in order. */
export declare function outlineQuadPath(corners: readonly OutlinePoint[]): string;
/**
 * Four L-shaped corner bracket subpaths along the quad's adjacent edges, not a full border. Arm length is
 * `clamp(thickness * 4, 8, 24)` along each edge, capped at half the adjacent edge length so small/edge-on quads keep
 * separate corners and brackets stay aligned with the projected (rotated/skewed) edges.
 */
export declare function outlineQuadCornersPath(corners: readonly OutlinePoint[], thickness: number): string;
/**
 * Dash array for an outline style: `'dotted'` uses a round-capped dot/dash pattern of `max(1, thickness*0.6)` on
 * `max(2, thickness*1.8)`; other styles return `null`.
 */
export declare function outlineDashArray(style: OutlineStyle, thickness: number): string | null;
/** Convert one engine outline geometry snapshot into an SVG path primitive in absolute scene CSS coordinates. */
export declare function buildOutlinePrimitive(geometry: LayerOutlineGeometry): OutlinePrimitive;
/** Convert a snapshot of engine outline geometry into SVG primitives. */
export declare function buildOutlinePrimitives(geometries: readonly LayerOutlineGeometry[]): OutlinePrimitive[];
