import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
/**
 * Which geometry the goniometer draws: `'points'` shows the additive point cloud, `'curve'` shows only the connected
 * line trace, and `'both'` shows the point cloud over the curve. The ring/axes/diagonals plane is governed separately
 * by their `show` flags.
 */
export type GoniometerStyle = 'points' | 'curve' | 'both';
/**
 * Input paint for the `goniometer` layer. Color fields accept `ColorInput` and resolve to ramps; an optional
 * `palette` supplies role fallbacks (`points.color` ← `points`/`accent`/`foreground`, `curve.color` ←
 * `curve`/`points`/`accent`/`foreground`, `ring.color` ← `ring`/`grid`/`foreground`, `axes.color` ←
 * `axes`/`grid`/`foreground`, `diagonals.color` ← `diagonals`/`grid`/`foreground`), with explicit fields overriding
 * palette roles.
 */
export type GoniometerPaint = {
    /** Trace geometry style; defaults to `'points'`. */
    style: GoniometerStyle;
    /** Additive point-cloud styling for stereo sample points. */
    points: {
        /**
         * Point color or gradient, default `#7c8cf8`. Sampled per point by `level` (normalized radial distance 0..1
         * from the origin after gain), so gradients radiate outward from centre to edge. Palette fallback: `points`,
         * then `accent`, then `foreground`.
         */
        color: ColorInput;
        /**
         * Point sprite size as `gl_PointSize`, validated to `1..16` (default `3.2`). Rendered as a soft additive circular
         * dot; `gl_PointSize` is in framebuffer pixels, so it is not DPI-normalized by the scene pixel ratio.
         */
        size: number;
        /**
         * Stereo mapping gain, validated to `0..4` (default `1`). Multiplies side (x) and mid (y) sample values in
         * `stereoGoniometerPoint`; coordinates are clamped to `±1.5` before scaling, and values beyond the plot box are
         * clipped by the quad. It also affects each point's radial `level` color coordinate. Reacts through
         * `paint:points.gain`.
         */
        gain: number;
        /**
         * Point-cloud opacity multiplier, validated to `0..1` (default `0.85`). Combined with the layer transform opacity
         * for point alpha.
         */
        opacity: number;
    };
    /** Connected waveform line styling (unit-width three.js line, one vertex per resampled sample). */
    curve: {
        /**
         * Curve color or gradient, default `#7c8cf8`. Sampled per vertex by its radial `level` 0..1. Palette fallback:
         * `curve`, then `points`, then `accent`, then `foreground`.
         */
        color: ColorInput;
        /**
         * Curve opacity multiplier, validated to `0..1` (default `0.7`), combined with the layer transform opacity for
         * line alpha.
         */
        opacity: number;
    };
    /** Outer reference circle of the goniometer disc. */
    ring: {
        /** Whether the ring is drawn; defaults to `true`. */
        show: boolean;
        /**
         * Ring color or gradient sampled at position 0, default `#e6ebff` at 65% opacity. Palette fallback: `ring`, then
         * `grid`, then `foreground`.
         */
        color: ColorInput;
        /** Ring stroke width in CSS pixels, validated to `0.5..16` (default `1.5`); minimum 0.5 px in shader. */
        thickness: number;
    };
    /** Horizontal (mid) and vertical (side) crosshair axes clipped inside the ring circle. */
    axes: {
        /** Whether the axes are drawn; defaults to `true`. */
        show: boolean;
        /**
         * Axes color or gradient sampled at position 0, default `#e6ebff` at 28% opacity. Palette fallback: `axes`, then
         * `grid`, then `foreground`.
         */
        color: ColorInput;
        /** Axis stroke width in CSS pixels, validated to `0.5..16` (default `1`); drawn only inside the ring. */
        thickness: number;
    };
    /** ±45° diagonal reference lines (L/R correlation diagonals) clipped inside the ring circle. */
    diagonals: {
        /** Whether the diagonals are drawn; defaults to `true`. */
        show: boolean;
        /**
         * Diagonal color or gradient sampled at position 0, default `#e6ebff` at 18% opacity. Palette fallback:
         * `diagonals`, then `grid`, then `foreground`.
         */
        color: ColorInput;
        /** Diagonal stroke width in CSS pixels, validated to `0.5..16` (default `1`); drawn only inside the ring. */
        thickness: number;
    };
    /** Optional semantic palette roles consumed by validation for the five color slots above. */
    palette?: Palette;
};
/**
 * Resolved paint for the `goniometer` layer: every color slot (`points`, `curve`, `ring`, `axes`, `diagonals`) is a
 * normalized {@link ResolvedColor} ramp with numeric hue/opacity leaves; `palette` is consumed; sizes, gains,
 * thicknesses, opacities and show flags retain validated values.
 */
export type ResolvedGoniometerPaint = {
    /** Validated geometry style. */
    style: GoniometerStyle;
    /** Resolved point-cloud styling. */
    points: {
        /** Resolved point ramp sampled by radial `level`. */
        color: ResolvedColor;
        /** Point sprite size in framebuffer pixels. */
        size: number;
        /** Stereo mapping gain applied in `stereoGoniometerPoint`. */
        gain: number;
        /** Point opacity multiplier `0..1`. */
        opacity: number;
    };
    /** Resolved curve styling. */
    curve: {
        /** Resolved curve ramp sampled per vertex by radial `level`. */
        color: ResolvedColor;
        /** Curve opacity multiplier `0..1`. */
        opacity: number;
    };
    /** Resolved ring styling. */
    ring: {
        /** Whether the ring is drawn. */
        show: boolean;
        /** Resolved flat ring ramp sampled at `t = 0`. */
        color: ResolvedColor;
        /** Ring stroke width in CSS pixels. */
        thickness: number;
    };
    /** Resolved axes styling. */
    axes: {
        /** Whether the axes are drawn. */
        show: boolean;
        /** Resolved flat axes ramp sampled at `t = 0`. */
        color: ResolvedColor;
        /** Axis stroke width in CSS pixels. */
        thickness: number;
    };
    /** Resolved diagonals styling. */
    diagonals: {
        /** Whether the diagonals are drawn. */
        show: boolean;
        /** Resolved flat diagonals ramp sampled at `t = 0`. */
        color: ResolvedColor;
        /** Diagonal stroke width in CSS pixels. */
        thickness: number;
    };
};
/** Validated parameters for the `goniometer` layer, which plots stereo vectorscope points and a curve on a disc. */
export type GoniometerParams = {
    /**
     * Plot radius as a fraction of half the shorter layer-box dimension, validated to `0.05..1.5` (default `0.82`).
     * Scales the ring circle, axes/diagonal clip boundary and point/curve positions; values above `1` push the ring
     * beyond the layer box where the quad clips it.
     */
    radius: number;
};
/**
 * View options for the `goniometer` layer (no spectral view is allocated). Selects how much recent stereo waveform
 * history is mapped into the vectorscope and how many sample points are read per frame.
 */
export type GoniometerView = {
    /**
     * Rolling time-domain window length in seconds, validated to `0.005..2` (default `0.035`). The analyzer's waveform
     * ring is read for left and right channels across this window; short windows emphasize transients, longer windows
     * trace full cycles.
     */
    windowSeconds: number;
    /**
     * Number of stereo sample points read per frame from each channel, rounded and validated to `32..2048` (default
     * `512`). Drives the point count and curve vertices; resized buffers/attributes are rebuilt when changed.
     */
    points: number;
};
/**
 * Built-in `goniometer` layer definition (cost `'medium'`, anchors `center`/`fill`). Allocates no spectral view;
 * reads left/right stereo samples from the waveform ring, maps each pair to side (x) and mid (y) coordinates via
 * `stereoGoniometerPoint` (positive x right-heavy, positive y loud mid), and draws a ring/axes/diagonals plane plus
 * additive points and/or a curve. Does not render correlation/width/balance meters (use `spatial-meters`). Owns
 * `GoniometerParams`, `GoniometerView` and `GoniometerPaint`.
 */
export declare const goniometerDefinition: import("../../index.js").LayerDefinition<GoniometerParams, GoniometerPaint, GoniometerView, ResolvedGoniometerPaint>;
