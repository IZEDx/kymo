import type { Snippet } from 'svelte';
import type { OrderId } from '../core/layer.js';
import type { PreAnalysis } from '../analysis/index.js';
import type { EffectInput } from '../core/layer.js';
import type { OutlineInput } from '../core/outline.js';
import type { Transform } from '../core/transform.js';
type $$ComponentProps = {
    /**
     * Layer type key resolved in the enclosing scene's `LayerRegistry` (built-ins: `'video'`, `'image'`,
     * `'level'`, `'shape'`, `'text'`, `'spectrum'`, `'radial-spectrum'`, `'oscilloscope'`, `'lookahead-waveform'`,
     * `'psyscope'`, `'goniometer'`, `'spatial-meters'`, or a custom registered type). Required; changing it removes
     * and recreates the layer.
     */
    type: string;
    /**
     * Optional explicit layer id used to target reactions from `<Reaction layer="...">` or
     * `scene.addReaction`. Omitted or colliding ids are auto-generated as `${type}-<n>`. Changing it
     * removes and re-adds the layer.
     */
    id?: string;
    /**
     * Partial layer-owned view options merged over the layer's view defaults and validated; passed to layer
     * code as `frame.view`. Generic `<Layer>` accepts any object while wrappers narrow it to
     * `PartialConfig<...View>`. Omitted/`undefined` uses view defaults on creation and leaves the current
     * view unchanged on updates; a provided object updates the live layer in place and re-syncs any spectral
     * analyzer view, and `{}` resets to the view defaults.
     */
    view?: Record<string, unknown>;
    /**
     * Partial layer-owned params merged over the layer's default params and validated; exposed as
     * `frame.params`. Numeric leaves can be targeted by reactions with `param:<dot.path>`. Omitted/`undefined`
     * uses layer defaults on creation and leaves the current params unchanged on updates; a provided object
     * updates the live layer in place, and `{}` resets to the layer defaults.
     */
    params?: Record<string, unknown>;
    /**
     * Partial layer-owned paint merged over the layer's paint defaults, validated and resolved (color and
     * gradient inputs become resolved ramps); exposed as `frame.paint`. Numeric leaves can be targeted by
     * reactions with `paint:<dot.path>`. Omitted/`undefined` uses paint defaults on creation and leaves the
     * current paint unchanged on updates; a provided object updates the live layer in place, and `{}` resets
     * to the layer defaults.
     */
    paint?: Record<string, unknown>;
    /**
     * Engine-owned placement resolved per frame with the new anchor-anchored box model: `anchor` is one of the
     * nine point anchors (`topLeft`, `topCenter`, `topRight`, `leftCenter`, `center`, `rightCenter`,
     * `bottomLeft`, `bottomCenter`, `bottomRight`; default `center`), `x`/`y` are inward-positive offsets
     * (CSS px or `%` of scene width/height), `width`/`height` are px/percent lengths (default `100%` each) and
     * locked-dimension layers use square `size` instead (default `100%` of `min(sceneWidth, sceneHeight)`),
     * plus `rotation` degrees clockwise around the box centre, `mirror`, `opacity` and `blend`.
     * Omitted/`undefined` uses defaults on creation and leaves the current transform unchanged on updates; a
     * provided object replaces the transform in place (missing fields use defaults; `{}` resets), normalized
     * with the layer definition's locked-dimension flag. Reactions can target `transform:<property>`.
     */
    transform?: Transform;
    /**
     * Optional per-layer post effects: `blur` in CSS pixels (clamped 0..100; the composite caps applied
     * radius at 60), `hue` rotation in degrees, additive `brightness` (clamped -1..1, default 0) and
     * Rec.709 luma `saturation` multiplier (clamped 0..2, default 1). The composite applies hue rotation,
     * saturation, additive brightness and blur; any non-identity effect routes the layer through a lazy
     * offscreen render target and composite shader. Omitted/`undefined` uses defaults on creation and leaves
     * the current effects unchanged on updates; a provided object replaces effects in place (missing fields
     * default to 0 for blur/hue/brightness and 1 for saturation), and `{}` resets to defaults. Reactions can
     * target `effects:blur`, `effects:hue`, `effects:brightness` or `effects:saturation`.
     */
    effects?: EffectInput;
    /**
     * Optional per-layer outline overlay drawn by the scene wrapper's SVG layer from the engine's resolved box
     * and rotation (never inside the WebGL canvas, so it is identical for all layer types and follows transforms,
     * reactions, visibility and resize without affecting rendering or pointer events). `false`/omitted draws no
     * outline; `true` uses defaults (`solid`, `2` CSS px, `#f4f6ff`); an object overrides `color` (`ColorInput`,
     * gradients sampled at their midpoint), `thickness` (clamped `1..16` CSS px), `style` (`solid`/`dotted`/
     * `corners`) and `resizeCursor` (boolean opt-in resize hover regions/cursor, default `false`). On updates,
     * `undefined` leaves the current outline unchanged, `false` clears it, and an object replaces it with omitted
     * fields using defaults (`{}` resets to defaults).
     */
    outline?: OutlineInput;
    /**
     * Optional pre-analysis override for this layer. On creation, omitted/`undefined` inherits the
     * analyzer's current pre-analysis; `null` disables onset/beat/lookahead pre-analysis data for the
     * layer. Passed to layer code as `frame.preAnalysis` and used as the default pre-analysis for waveform
     * window helpers. On updates, `undefined` leaves the current value unchanged, `null` sets the disabled
     * override, and a value sets that override; setting it back to `undefined` after an override does not
     * restore analyzer inheritance (rebuild the layer to restore it).
     */
    preAnalysis?: PreAnalysis | null;
    /**
     * Whether the layer is drawn. On creation, omitted/`undefined` defaults to visible; `false` hides it and
     * skips its per-frame update/reactions without disposing it, and `true` shows it again. Changes apply in
     * place; on updates `undefined` leaves the current visibility unchanged.
     */
    visible?: boolean;
    /**
     * Optional explicit numeric draw-order override (`OrderId = number`, finite; lower draws earlier/beneath,
     * higher later/above; negative and decimal values allowed). When omitted/`undefined`, the layer's order is
     * derived from its hidden anchor's document position among the enclosing `<Scene>` layer components
     * (`0 = bottom-most`); an explicit value overrides position while the layer still occupies a position index.
     * Updating it patches the live layer in place through `setConfig` without removing/recreating or resetting
     * config/reactions; removing it falls back to the position index. Mixed explicit and position values sort by
     * `(effectiveOrderId, registrationSequence)`; prefer one ownership model per scene.
     */
    orderId?: OrderId;
    /**
     * Snippet rendered inside the layer's context alongside the inert hidden anchor (no wrapper element). Put
     * nested `<Reaction>` components (and their optional `<Signal>` children) here so they target this layer by
     * default, or render other content where `<Layer>` is placed.
     */
    children?: Snippet;
};
declare const Layer: import("svelte").Component<$$ComponentProps, {}, "">;
type Layer = ReturnType<typeof Layer>;
export default Layer;
