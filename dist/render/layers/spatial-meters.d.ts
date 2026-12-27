import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
import { type SpatialMeterLabelFormat } from './spatial-helpers.js';
/**
 * Placement of each meter's uppercase name label relative to its bar: `'inside'` draws the name left-aligned over
 * the track interior, `'above'` draws it just above the bar (clamped to at least 11 px from the lane top), and
 * `'below'` draws it just under the bar (clamped inside the lane bottom). Scale tick labels are always drawn at the
 * bottom of their lane regardless of this setting.
 */
export type SpatialMetersLabelPlacement = 'inside' | 'above' | 'below';
/**
 * Format for spatial meter scale labels: `'decimal'` shows normalized values with two decimals (signed meters get a
 * leading `+` for positive values, no `+` at zero), while `'percent'` rounds `value * 100` with a `%` suffix
 * (signed meters again prefix positive values with `+`).
 */
export type SpatialMetersLabelFormat = SpatialMeterLabelFormat;
/**
 * Input paint for the `spatial-meters` layer. Color fields accept `ColorInput` and resolve to ramps; an optional
 * `palette` supplies role fallbacks (`background.color` ← `background`/`panel`/`track`, `track.color` ←
 * `track`/`background`/`foreground`, `fill.color` ← `fill`/`meters`/`accent`/`foreground`, `labels.color` ←
 * `labels`/`text`/`foreground`), with explicit fields overriding palette roles.
 */
export type SpatialMetersPaint = {
    /**
     * Track bar thickness in CSS pixels, validated to `1..64` (default `6`). The shader maps it through the layer
     * height; the inner fill is about 62% of the bar height with a minimum of 1.5 px. Large values can overlap lanes.
     */
    thickness: number;
    /**
     * Horizontal inset fraction applied symmetrically to both sides, validated to `0..0.45` (default `0.12`). Tracks
     * and fill ranges span `1 - 2 * inset` of the layer width, leaving room for labels/margins; values above 0.45
     * clamp and the shader keeps at least a 5% span.
     */
    inset: number;
    /** Optional panel background rectangle behind the meter tracks. */
    background: {
        /** Whether the full-layer background is drawn; defaults to `false`. */
        show: boolean;
        /**
         * Background color or gradient sampled at position 0, default `#0b0e1c` at 65% opacity. Palette fallback:
         * `background`, then `panel`, then `track`.
         */
        color: ColorInput;
    };
    /** Unfilled meter track bars spanning the inset horizontal range for each visible meter. */
    track: {
        /**
         * Track color or gradient sampled at position 0, default `#e6ebff` at 16% opacity. Palette fallback: `track`,
         * then `background`, then `foreground`.
         */
        color: ColorInput;
    };
    /** Filled meter bars sized from analyzer stereo signals. */
    fill: {
        /**
         * Fill color or gradient, default `#7c8cf8`. Sampled horizontally by position along the inset track
         * (`(vUv.x - inset) / span`, clamped `0..1`), so gradients map left-to-right across the meter range rather than
         * by value. Palette fallback: `fill`, then `meters`, then `accent`, then `foreground`.
         */
        color: ColorInput;
    };
    /** Cached high-DPI canvas names and scale labels for each visible meter lane. */
    labels: {
        /** Whether the label canvas is shown at all; defaults to `true` (requires at least one visible meter). */
        show: boolean;
        /**
         * Whether per-meter uppercase names (`CORRELATION`, `WIDTH`, `BALANCE`) are drawn; defaults to `true`. Uses
         * fixed 600-weight 10 px monospace text.
         */
        names: boolean;
        /**
         * Whether three scale values per meter are drawn along the lane bottom (signed meters `-1/0/1`, width
         * `0/0.5/1`); defaults to `true`.
         */
        scale: boolean;
        /**
         * Label color or gradient sampled at position 0, default `#e6ebff` at 65% opacity. Palette fallback: `labels`,
         * then `text`, then `foreground`.
         */
        color: ColorInput;
        /** Name label placement relative to each bar; defaults to `'above'`. */
        placement: SpatialMetersLabelPlacement;
        /** Scale label number format; defaults to `'decimal'`. */
        format: SpatialMetersLabelFormat;
    };
    /** Optional semantic palette roles consumed by validation for background, track, fill and label colors. */
    palette?: Palette;
};
/**
 * Resolved paint for the `spatial-meters` layer: `background.color`, `track.color`, `fill.color` and `labels.color`
 * are normalized {@link ResolvedColor} ramps with numeric hue/opacity leaves; `palette` is consumed; thickness,
 * inset, label flags, placement and format keep validated values.
 */
export type ResolvedSpatialMetersPaint = {
    /** Validated bar thickness in CSS pixels (`1..64`). */
    thickness: number;
    /** Validated symmetric horizontal inset fraction (`0..0.45`). */
    inset: number;
    /** Resolved background styling. */
    background: {
        /** Whether the background panel is drawn. */
        show: boolean;
        /** Resolved flat background ramp sampled at `t = 0`. */
        color: ResolvedColor;
    };
    /** Resolved track styling. */
    track: {
        /** Resolved flat track ramp sampled at `t = 0`. */
        color: ResolvedColor;
    };
    /** Resolved fill styling. */
    fill: {
        /** Resolved fill ramp sampled horizontally across the inset track. */
        color: ResolvedColor;
    };
    /** Resolved label styling. */
    labels: {
        /** Whether the label canvas is shown. */
        show: boolean;
        /** Whether meter names are drawn. */
        names: boolean;
        /** Whether scale tick labels are drawn. */
        scale: boolean;
        /** Resolved flat label ramp sampled at `t = 0`. */
        color: ResolvedColor;
        /** Name label placement relative to bars. */
        placement: SpatialMetersLabelPlacement;
        /** Scale label number format. */
        format: SpatialMetersLabelFormat;
    };
};
/**
 * Validated parameters for the `spatial-meters` layer, which draws independent correlation, width and balance meters
 * from analyzer signals (`stereoCorrelation`, `width`, `balance`). Visible meters stack top-to-bottom in the fixed
 * order correlation, width, balance with equal lane heights. The three flags control which rows exist.
 */
export type SpatialMetersParams = {
    /**
     * Whether the correlation meter is shown; defaults to `true`. Reads `stereoCorrelation` (normalized to `-1..1`,
     * filled outward from the track centre; `+1` = correlated/centred, `-1` = wide/out of phase).
     */
    showCorrelation: boolean;
    /**
     * Whether the width meter is shown; defaults to `true`. Reads `width` (the normalized side-energy share
     * `side / (side + mid)`, `0..1`), filled from the left track edge.
     */
    showWidth: boolean;
    /**
     * Whether the balance meter is shown; defaults to `true`. Reads `balance` (normalized to `-1..1`, filled outward
     * from the centre; negative = left-heavy, positive = right-heavy).
     */
    showBalance: boolean;
};
/**
 * Built-in `spatial-meters` layer definition (cost `'low'`, anchors `center`/`fill`). Allocates no spectral or
 * waveform view; reads the analyzer's `stereoCorrelation`, `width` and `balance` signals each frame, renders inset
 * track/fill bars in the shader and caches high-DPI canvas names/scale labels keyed on size, label config and
 * resolved colors. Independent of `goniometer`; there is no combined `spatial` layer. Owns `SpatialMetersParams` and
 * `SpatialMetersPaint` with no view options.
 */
export declare const spatialMetersDefinition: import("../../index.js").LayerDefinition<SpatialMetersParams, SpatialMetersPaint, Record<string, never>, ResolvedSpatialMetersPaint>;
