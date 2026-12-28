import type { Snippet } from 'svelte';
import type { PartialConfig, WrapperLayerProps } from '../types.js';
import type { ShapeParams, ShapePaint } from '../../render/layers/shape.js';
type $$ComponentProps = Omit<WrapperLayerProps, 'params' | 'paint' | 'view'> & {
    /**
     * Partial `shape` layer params merged over defaults; see `ShapeParams`. `cornerRadius` rounds rectangle
     * corners in CSS pixels (0..512, default 0; clamped at render time to half the shorter side, ignored by
     * ellipses). Omitted/`undefined` uses defaults on creation and leaves the current params unchanged on
     * updates; `{}` resets to defaults. Provided objects update the live layer in place and reactions can
     * target `param:cornerRadius`.
     */
    params?: PartialConfig<ShapeParams>;
    /**
     * Partial `shape` paint merged over defaults; see `ShapePaint`. `shape` selects `'rect'` (default) or
     * `'ellipse'`; `fill` colors the anti-aliased filled geometry (gradient sampled left-to-right across the box);
     * `palette` supplies a fill role fallback. Colors accept `ColorInput`. Omitted/`undefined` uses defaults on
     * creation and leaves the current paint unchanged on updates; `{}` resets to defaults. Reactive objects
     * update in place and reactions can target numeric `paint:<path>` leaves.
     */
    paint?: PartialConfig<ShapePaint>;
    /**
     * Snippet rendered inside this shape layer's context (no wrapper element): place `<Reaction>` children
     * here so they target this layer by default.
     */
    children?: Snippet;
};
declare const Shape: import("svelte").Component<$$ComponentProps, {}, "">;
type Shape = ReturnType<typeof Shape>;
export default Shape;
