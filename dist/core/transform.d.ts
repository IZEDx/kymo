/**
 * Canonical 3x3 point anchors. Each anchor selects the scene reference point, the matching layer anchor point and
 * the direction width/height grow from it. `fill` and the old full-row/full-column names (`top`, `bottom`, `left`,
 * `right`) are removed; use a point anchor with the desired size/offsets.
 */
export declare const ANCHORS: readonly ["topLeft", "topCenter", "topRight", "leftCenter", "center", "rightCenter", "bottomLeft", "bottomCenter", "bottomRight"];
/** Canonical point anchor name from `ANCHORS`; unknown runtime values fall back to `'center'`. */
export type Anchor = (typeof ANCHORS)[number];
/** Alias for `Anchor` naming the nine point anchors explicitly. */
export type PointAnchor = Anchor;
/** Fractional position (`0`, `0.5` or `1`) of an anchor's column/row in the scene. */
export type AnchorPoint = {
    /** Horizontal reference fraction: `0` left, `0.5` centre, `1` right. */
    x: 0 | 0.5 | 1;
    /** Vertical reference fraction: `0` top, `0.5` middle, `1` bottom. */
    y: 0 | 0.5 | 1;
};
/** Inward-positive offset signs for an anchor: `+1` moves right/down, `-1` moves left/up. */
export type AnchorSigns = {
    /** Horizontal inward offset sign (`+1` for left/centre columns, `-1` for the right column). */
    x: 1 | -1;
    /** Vertical inward offset sign (`+1` for top/middle rows, `-1` for the bottom row). */
    y: 1 | -1;
};
/** Return true when `value` is one of the nine canonical `ANCHORS`. */
export declare function isAnchor(value: unknown): value is Anchor;
/** Normalize an anchor input, falling back to `'center'` for missing/unknown runtime values. */
export declare function normalizeAnchor(value: unknown): Anchor;
/** Fractional reference point of an anchor (`{ x, y }` each in `0`, `0.5`, `1`); unknown/undefined -> centre. */
export declare function anchorPoint(anchor: Anchor | undefined | null): AnchorPoint;
/**
 * Inward-positive offset signs for an anchor: left and centre columns use `+x` right; the right column uses `+x`
 * left. Top and middle rows use `+y` down; the bottom row uses `+y` up. Unknown/undefined -> centre (`+1, +1`).
 */
export declare function anchorSigns(anchor: Anchor | undefined | null): AnchorSigns;
/**
 * A placement length: a finite number in CSS pixels, a `'N%'` percentage string, or a `'Npx'` pixel string
 * (normalized to a number on input). Percent bases are scene width for `x`/`width`, scene height for `y`/`height`,
 * and `min(sceneWidth, sceneHeight)` for locked-dimension `size`.
 */
export type Length = number | `${number}%` | `${number}px`;
/** Unit of a parsed `Length`: CSS pixels or percent of the field's scene-axis basis. */
export type LengthUnit = 'px' | '%';
/** Parsed `Length` value and unit. */
export type ParsedLength = {
    /** Finite numeric magnitude in `unit`. */
    value: number;
    /** Unit: CSS pixels (`px`) or percent (`%`). */
    unit: LengthUnit;
};
/**
 * Parse a length input: finite numbers (CSS px), `'N%'` strings, `'Npx'` strings and bare numeric strings (treated
 * as px). Returns `null` for empty, non-finite or unparseable input.
 */
export declare function parseLength(input: unknown): ParsedLength | null;
/** Format a numeric magnitude in a unit: px returns a rounded number, `%` returns a rounded `'N%'` string. */
export declare function formatLength(value: number, unit?: LengthUnit): Length;
/**
 * Normalize an arbitrary length input to a `Length` in its stored unit: px and px strings become numbers, percent
 * strings are kept as rounded `'N%'` strings, and missing/invalid input returns `fallback` (normalized).
 */
export declare function normalizeLength(input: unknown, fallback?: Length): Length;
/** Unit of a length input (normalized first); invalid/undefined input uses the fallback's unit (px if invalid). */
export declare function lengthUnit(length: Length | undefined | null, fallback?: Length): LengthUnit;
/**
 * Resolve a length input to CSS pixels against a basis (scene width, height or minimum dimension). Missing/invalid
 * input uses `fallback`; non-finite bases resolve percent lengths to `0` and are treated as non-finite fallbacks.
 */
export declare function resolveLength(length: Length | undefined | null, basis: number, fallback?: Length): number;
/**
 * Convert a length to a target unit (`px` or `%`) using the given basis, returning a normalized `Length` with
 * derived values rounded to at most three decimals. Missing/invalid input uses `fallback` first.
 */
export declare function convertLength(length: Length | undefined | null, basis: number, unit: LengthUnit, fallback?: Length): Length;
/**
 * Supported layer blend modes; `normal` is the default and unknown runtime values (including the unsupported
 * `'overlay'` string) fall back to it.
 */
export declare const BLEND_MODES: readonly ["normal", "add", "screen", "multiply"];
/** A layer blend mode name from `BLEND_MODES`. */
export type BlendMode = (typeof BLEND_MODES)[number];
/**
 * Declarative layer placement and compositing input consumed by `resolveTransform`. All fields are optional and
 * tolerant of invalid values; the engine resolves them into pixel geometry plus rig state each frame. Free layers
 * use `width`/`height`; locked-dimension layers use a single square `size` and ignore `width`/`height`.
 */
export type Transform = {
    /** Point anchor from `ANCHORS` selecting the scene reference point, layer anchor point and growth direction. Default `'center'`; unknown values fall back to `'center'`. */
    anchor?: Anchor;
    /** Inward-positive horizontal offset of the layer anchor point from the scene reference point (CSS px or `%` of scene width). Default `0`. Percent basis: scene width. */
    x?: Length;
    /** Inward-positive vertical offset of the layer anchor point from the scene reference point (CSS px or `%` of scene height). Default `0`. Percent basis: scene height. */
    y?: Length;
    /** Free-layer box width (CSS px or `%` of scene width). Default `'100%'`. Ignored/dropped on locked-dimension layers. */
    width?: Length;
    /** Free-layer box height (CSS px or `%` of scene height). Default `'100%'`. Ignored/dropped on locked-dimension layers. */
    height?: Length;
    /** Locked-dimension square side (CSS px or `%` of `min(sceneWidth, sceneHeight)`). Default `'100%'`. Ignored/dropped on free layers. */
    size?: Length;
    /** Rotation in degrees; positive is clockwise like CSS, always around the box centre. Default `0`; non-finite falls back to `0`. */
    rotation?: number;
    /** Mirror horizontally/vertically around the box centre. Boolean applies to both axes; object defaults omitted axes to `false`. Default no mirror. */
    mirror?: boolean | {
        /** Mirror horizontally when true; default `false`. */
        x?: boolean;
        /** Mirror vertically when true; default `false`. */
        y?: boolean;
    };
    /** Layer opacity clamped `0..1`; default `1`, non-finite falls back to `1`. */
    opacity?: number;
    /** Blend mode used when rendering the layer; default `'normal'` and unknown/unsupported runtime values fall back to `'normal'`. */
    blend?: BlendMode;
};
/**
 * Resolved pixel-space placement and rig state produced by `resolveTransform` for a scene size. Widths/heights are
 * positive pixels; `x`/`y` are the unrotated, unmirrored top-left box in scene coordinates (y down). Rotation and
 * mirror are applied around `(centerX, centerY)` by the renderer.
 */
export type ResolvedTransform = {
    /** Resolved anchor (always a valid `Anchor`; defaults to `'center'`). */
    anchor: Anchor;
    /** Left edge x of the unrotated, unmirrored pixel box in scene coordinates (y down). */
    x: number;
    /** Top edge y of the unrotated, unmirrored pixel box in scene coordinates (y down). */
    y: number;
    /** Resolved box width in CSS pixels (always at least `1`). For locked layers this equals `height`. */
    width: number;
    /** Resolved box height in CSS pixels (always at least `1`). For locked layers this equals `width`. */
    height: number;
    /** Box centre x in scene pixels (`left + width / 2`); never clamped to the scene. */
    centerX: number;
    /** Box centre y in scene pixels (`top + height / 2`); never clamped to the scene. */
    centerY: number;
    /** Rotation in degrees, positive clockwise like CSS; non-finite input resolves to `0`. */
    rotation: number;
    /** Whether horizontal mirroring is applied (`mirror: { x }` or boolean `mirror`). */
    mirrorX: boolean;
    /** Whether vertical mirroring is applied (`mirror: { y }` or boolean `mirror`). */
    mirrorY: boolean;
    /** Opacity clamped `0..1`; default `1`. */
    opacity: number;
    /** Resolved blend mode (always a `BLEND_MODES` value; unknown/unsupported input defaults to `'normal'`). */
    blend: BlendMode;
};
/** Optional resolution inputs: locked-dimension mode and transient reaction scale multipliers. */
export type ResolveTransformOptions = {
    /** Use the locked-dimension square `size` field instead of `width`/`height`; default `false`. */
    lockedDimensions?: boolean;
    /** Transient horizontal scale multiplier (default `1`); locked layers use it for both square sides. */
    scaleX?: number;
    /** Transient vertical scale multiplier (default `1`); ignored for locked layers (use total `scale`). */
    scaleY?: number;
};
/** Per-axis default mirror flags stored in `DEFAULT_TRANSFORM.mirror`: both axes default to `false`. */
type DefaultTransformMirror = {
    /** Default horizontal mirror flag (`false`). */
    x: boolean;
    /** Default vertical mirror flag (`false`). */
    y: boolean;
};
/** Fully resolved default free `Transform`: `center` anchor, zero offsets, full-scene size, screen rotation, no mirror, opacity `1`, blend `'normal'`. */
export declare const DEFAULT_TRANSFORM: {
    anchor: Anchor;
    x: Length;
    y: Length;
    width: Length;
    height: Length;
    rotation: number;
    mirror: DefaultTransformMirror;
    opacity: number;
    blend: BlendMode;
};
/** Fully resolved default locked-dimension square placement: `center` anchor, zero offsets, `size: '100%'` of the scene's minimum dimension. */
export declare const DEFAULT_LOCKED_TRANSFORM: {
    anchor: Anchor;
    x: Length;
    y: Length;
    size: Length;
    rotation: number;
    mirror: DefaultTransformMirror;
    opacity: number;
    blend: BlendMode;
};
/**
 * Normalize transform input into a canonical `Transform`: valid anchor (default `'center'`), lengths normalized in
 * their stored units, non-finite values falling back to defaults, `mirror` expanded to `{ x, y }`, opacity clamped
 * `0..1`, and blend validated. Free layers keep `width`/`height` (dropping `size`); locked-dimension layers keep
 * `size` (dropping `width`/`height`). Never mutates the input.
 */
export declare function normalizeTransform(transform: Transform | undefined | null, lockedDimensions?: boolean): Transform;
/**
 * Switch an anchor while keeping the current width/height (free) or size (locked) and resetting `x`/`y` to `0`,
 * snapping the box to the new anchor's scene reference point. Preserves rotation, mirror, opacity and blend.
 * Detects locked transforms from the presence of `size` without `width`/`height` unless `lockedDimensions` is
 * passed explicitly.
 */
export declare function switchAnchor(transform: Transform | undefined | null, anchor: Anchor, lockedDimensions?: boolean): Transform;
/**
 * Resolve a `Transform` input against a scene size (finite sizes clamped to at least `1` pixel) into pixel-space
 * placement and rig state. Applies defaults and tolerant fallbacks for unknown anchors/blends and non-finite
 * numbers, resolves px/percent lengths against scene width/height (or minimum dimension for locked `size`),
 * clamps box dimensions to at least `1` CSS px (after optional transient scale multipliers), applies the
 * inward-positive anchor offset signs and growth direction, and never clamps position to the canvas. Rotation and
 * mirror are around the box centre. Pure and shared by every layer; the scene applies the result to its rig.
 */
export declare function resolveTransform(transform: Transform | undefined | null, canvas: {
    /** Scene width in CSS pixels; finite values clamp to at least `1` and non-finite values fall back to `1`. */
    width: number;
    /** Scene height in CSS pixels; finite values clamp to at least `1` and non-finite values fall back to `1`. */
    height: number;
}, options?: ResolveTransformOptions): ResolvedTransform;
export {};
