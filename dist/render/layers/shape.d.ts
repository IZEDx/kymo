import { type ColorInput, type Palette, type ResolvedColor } from '../../core/paint.js';
/**
 * Shape geometry drawn by the `shape` layer: `'rect'` is a rectangle whose corners round by `params.cornerRadius`,
 * and `'ellipse'` is an ellipse inscribed in the layer box (ignoring `cornerRadius`).
 */
export type ShapeKind = 'rect' | 'ellipse';
/**
 * Input paint for the `shape` layer. `fill` accepts `ColorInput` and resolves to a ramp sampled left-to-right across
 * the layer box; an optional `palette` supplies a fill role fallback (`fill` ← `fill`/`accent`/`foreground`).
 */
export type ShapePaint = {
    /** Geometry kind; defaults to `'rect'`. `'ellipse'` ignores `params.cornerRadius`. */
    shape: ShapeKind;
    /**
     * Fill color or gradient, default `#7c8cf8`. Gradients are sampled left-to-right by normalized box position, not
     * by geometry distance. Palette fallback: `fill`, then `accent`, then `foreground`.
     */
    fill: ColorInput;
    /** Optional semantic palette roles consumed by validation for the fill color. */
    palette?: Palette;
};
/**
 * Resolved paint for the `shape` layer: `fill` is a normalized {@link ResolvedColor} ramp with numeric hue/opacity
 * leaves; `shape` keeps its validated geometry kind.
 */
export type ResolvedShapePaint = {
    /** Validated geometry kind. */
    shape: ShapeKind;
    /** Resolved fill ramp sampled left-to-right across the layer box. */
    fill: ResolvedColor;
};
/**
 * Validated parameters for the `shape` layer. `cornerRadius` rounds rectangle corners in CSS pixels; it is clamped to
 * half the shorter layer-box side by the layer and shader, and ignored by `'ellipse'`.
 */
export type ShapeParams = {
    /**
     * Rectangle corner radius in CSS pixels, validated to `0..512` (default `0`) and clamped at render time to half the
     * shorter layer-box dimension. Reacts via `param:cornerRadius`.
     */
    cornerRadius: number;
};
/**
 * Built-in `shape` layer definition (cost `'low'`, anchors `fill`/`center`/edges/corners). Reads no analyzer data and
 * allocates no spectral or waveform view; renders a DPR-safe anti-aliased filled rectangle with clamped rounded
 * corners or an inscribed ellipse in a shader quad using the resolved `fill` ramp sampled left-to-right. Intended as
 * a data-free base primitive driven by transforms, paint/param paths and reactions.
 */
export declare const shapeDefinition: import("../../index.js").LayerDefinition<ShapeParams, ShapePaint, Record<string, never>, ResolvedShapePaint>;
