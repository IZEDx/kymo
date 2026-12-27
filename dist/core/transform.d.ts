/**
 * Placement presets for `Transform.anchor`. Each preset is a fractional canvas box independent of layer content,
 * with overlapping boxes rather than a partition:
 * - `fill`: the whole canvas (`0..1` on both axes).
 * - `top`/`bottom`: the full-width top/bottom row (whole width, top/bottom half height).
 * - `left`/`right`: the full-height left/right column (left/right half width, whole height).
 * - `topLeft`/`topRight`/`bottomLeft`/`bottomRight`: the corresponding canvas quarter.
 * - `center`: the middle half in both axes (`0.25..0.75`).
 * - `topCenter`/`bottomCenter`: the center column (middle half width, `0.25..0.75`) of the top/bottom row.
 * - `leftCenter`/`rightCenter`: the center row (middle half height, `0.25..0.75`) of the left/right column.
 */
export declare const ANCHORS: readonly ["fill", "topLeft", "top", "topCenter", "topRight", "left", "leftCenter", "center", "rightCenter", "right", "bottomLeft", "bottom", "bottomCenter", "bottomRight"];
/** Placement preset name from `ANCHORS`; invalid runtime values fall back to `'fill'`. */
export type Anchor = (typeof ANCHORS)[number];
/**
 * Supported layer blend modes; `normal` is the default and unknown runtime values (including the unsupported
 * `'overlay'` string) fall back to it.
 */
export declare const BLEND_MODES: readonly ["normal", "add", "screen", "multiply"];
/** A layer blend mode name from `BLEND_MODES`. */
export type BlendMode = (typeof BLEND_MODES)[number];
/**
 * Declarative layer placement and compositing input consumed by `resolveTransform`. All fields are optional and
 * tolerant of invalid values; the engine resolves them into pixel geometry plus rig state each frame.
 */
export type Transform = {
    /** Base placement box preset from `ANCHORS` (fractional canvas box independent of layer content; see `ANCHORS` for each preset's box). Default `'fill'`; unknown values fall back to `'fill'`. */
    anchor?: Anchor;
    /** Offset of the box centre in canvas fractions; positive `x` is right and positive `y` is up (canvas y counts down). Each component clamps to `-1..1`, non-finite values default to `0`, and the resulting centre is clamped inside the canvas. */
    offset?: {
        /** Horizontal offset fraction; positive is right. Clamped `-1..1`, same bounds as `OFFSET_LIMIT`. */
        x?: number;
        /** Vertical offset fraction; positive is up (canvas y counts down). Clamped `-1..1`, same bounds as `OFFSET_LIMIT`. */
        y?: number;
    };
    /** Scale factor relative to the anchor's box: one number applies to both axes; `{ x, y }` scales per axis with missing/invalid `y` falling back to `x`. Default `1`; clamped to `0.05..8`. */
    scale?: number | {
        /** Horizontal scale factor; defaults to `1`, clamped `SCALE_MIN..SCALE_MAX`. */
        x?: number;
        /** Vertical scale factor; defaults to `x` when omitted/non-finite, clamped `SCALE_MIN..SCALE_MAX`. */
        y?: number;
    };
    /** Rotation in degrees; positive is clockwise like CSS, applied around the box centre. Default `0`; non-finite falls back to `0`. */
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
    /** Draw order within the scene: backdrops sort below data layers, then ascending `z`, then insertion order. Default `0`; non-finite falls back to `0`. */
    z?: number;
    /** Blend mode used when rendering the layer; default `'normal'` and unknown/unsupported runtime values fall back to `'normal'`. */
    blend?: BlendMode;
};
/**
 * Resolved pixel-space placement and rig state produced by `resolveTransform` for a canvas size. Widths/heights are
 * unsigned pixels; `x`/`y` are the unrotated, unmirrored top-left box in canvas coordinates (y down).
 */
export type ResolvedTransform = {
    /** Resolved anchor preset (always a valid `Anchor`; defaults to `'fill'`). */
    anchor: Anchor;
    /** Left edge x of the unrotated, unmirrored pixel box in canvas coordinates (y down); matches the box's resolved top-left corner. */
    x: number;
    /** Top edge y of the unrotated, unmirrored pixel box in canvas coordinates (y down), matching the convention of `x`. */
    y: number;
    /** Scaled box width in pixels (always positive, after clamp `0.05..8`; mirror is represented separately, not here). */
    width: number;
    /** Scaled box height in pixels (always positive, after clamp `0.05..8`; mirror is represented separately, not here). */
    height: number;
    /** Box centre x in canvas pixels (y-down coordinates), clamped to the canvas. */
    centerX: number;
    /** Box centre y in canvas pixels (y-down coordinates), clamped to the canvas. */
    centerY: number;
    /** Rotation in degrees, positive clockwise like CSS; non-finite input resolves to `0`. */
    rotation: number;
    /** Whether horizontal mirroring is applied (`mirror: { x }` or boolean `mirror`); reflected in the sign of `scaleX`. */
    mirrorX: boolean;
    /** Whether vertical mirroring is applied (`mirror: { y }` or boolean `mirror`); reflected in the sign of `scaleY`. */
    mirrorY: boolean;
    /** Signed horizontal scale in `0.05..8`, negated when `mirrorX` is true (mirroring is folded into the scale sign). */
    scaleX: number;
    /** Signed vertical scale in `0.05..8`, negated when `mirrorY` is true (mirroring is folded into the scale sign). */
    scaleY: number;
    /** Opacity clamped `0..1`; default `1`. */
    opacity: number;
    /** Resolved render-order value (finite, default `0`). */
    z: number;
    /** Resolved blend mode (always a `BLEND_MODES` value; unknown/unsupported input defaults to `'normal'`). */
    blend: BlendMode;
};
type PresetBox = {
    /** Left edge of the anchor box as a fraction of canvas width (`0..1`). */
    x: number;
    /** Top edge of the anchor box as a fraction of canvas height (`0..1`). */
    y: number;
    /** Width of the anchor box as a fraction of canvas width (`0..1`). */
    width: number;
    /** Height of the anchor box as a fraction of canvas height (`0..1`). */
    height: number;
};
/** Maximum absolute `Transform.offset` component in canvas fractions (`1`); offsets clamp to `-OFFSET_LIMIT..OFFSET_LIMIT`. */
export declare const OFFSET_LIMIT = 1;
/** Minimum resolved per-axis scale factor (`0.05`); scales below clamp to this value. */
export declare const SCALE_MIN = 0.05;
/** Maximum resolved per-axis scale factor (`8`); scales above clamp to this value. */
export declare const SCALE_MAX = 8;
/** Per-axis default scale factors stored in `DEFAULT_TRANSFORM.scale`: both axes default to `1` (100%). */
type DefaultTransformScale = {
    /** Default horizontal scale factor (`1`). */
    x: number;
    /** Default vertical scale factor (`1`). */
    y: number;
};
/** Per-axis default mirror flags stored in `DEFAULT_TRANSFORM.mirror`: both axes default to `false` (no mirroring). */
type DefaultTransformMirror = {
    /** Default horizontal mirror flag (`false`). */
    x: boolean;
    /** Default vertical mirror flag (`false`). */
    y: boolean;
};
/** Axis-shaped overrides on `DEFAULT_TRANSFORM`: documents the per-axis `scale` and `mirror` members in declaration emit. */
type DefaultTransformAxes = {
    /** Default per-axis scale factors (`{ x: 1, y: 1 }`), equivalent to an unscaled anchor box. */
    scale: DefaultTransformScale;
    /** Default per-axis mirror flags (`{ x: false, y: false }`), meaning no horizontal or vertical mirroring. */
    mirror: DefaultTransformMirror;
};
/** Fully resolved default `Transform` input: `fill` anchor, zero offset, scale `{ x: 1, y: 1 }`, rotation `0`, no mirror, opacity `1`, `z: 0`, blend `'normal'`. */
export declare const DEFAULT_TRANSFORM: Required<Omit<Transform, 'scale' | 'mirror'>> & DefaultTransformAxes;
/** Fractional `{ x, y, width, height }` box preset (all values in `0..1` canvas fractions) for an anchor; invalid/undefined anchors fall back to `fill`. */
export declare function presetBox(anchor: Anchor | undefined): PresetBox;
/**
 * Resolve a `Transform` input against a canvas size (finite sizes clamped to at least `1` pixel) into pixel-space
 * placement and rig state. Applies defaults and tolerant fallbacks for unknown anchors/blends and non-finite
 * numbers, clamps scale to `0.05..8`, offsets to `-1..1`, keeps the box centre inside the canvas (converting API
 * up-positive `y` to canvas down-positive coordinates) and folds mirror flags into signed `scaleX`/`scaleY`. Pure
 * and shared by every layer; the scene applies the result to its transform rig.
 */
export declare function resolveTransform(transform: Transform | undefined | null, canvas: {
    /** Canvas/backing width in CSS pixels; finite values clamp to at least `1` and non-finite values fall back to `1`. */
    width: number;
    /** Canvas/backing height in CSS pixels; finite values clamp to at least `1` and non-finite values fall back to `1`. */
    height: number;
}): ResolvedTransform;
export {};
