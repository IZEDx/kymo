import type { Snippet } from 'svelte';
import type { SVGAttributes } from 'svelte/elements';
import type { PreAnalysis } from '../analysis/index.js';
import type { EffectInput, LayerConfig, LayerRegistry, OrderId } from '../core/layer.js';
import type { OutlineInput } from '../core/outline.js';
import type { DebugOptions } from './debug.js';
import type { Color, ColorInput, Gradient, Palette } from '../core/paint.js';
import type { SignalCurve, SignalCurveBounds, SignalCurvePoint, SignalCurveSegment } from '../core/signal-curve.js';
import type { BuiltinSignalName, CustomSignalRef, EnergySignalParams, ReactionCompose, ReactionMode, ReactionSignal, ReactionSignalMap, ReactionSignalState, ReactionTarget, SignalName, SignalParamsMap, SignalRef } from '../core/reactions.js';
import type { Transform } from '../core/transform.js';
import type { Analyzer, PlaybackClock } from '../core/analyzer.js';
import type { Scene } from '../render/scene.js';
import type { LayerInteractionEvent, LayerPointerEvent, View3DOptions } from '../render/view3d.js';
import type { MaybeGetter } from './getter.js';
export type { MaybeGetter };
/**
 * Recursive partial config for layer-owned props: plain objects become recursively optional while `Color`,
 * `Gradient` and `Palette` values stay whole (so `ColorInput` values keep their type), arrays and functions are
 * kept as-is, and primitives pass through. Use it for partial `params`/`paint`/`view` overrides merged over layer
 * defaults.
 */
export type PartialConfig<T> = T extends Color | Gradient ? T : T extends Palette ? Palette : T extends readonly unknown[] ? T : T extends (...args: never[]) => unknown ? T : T extends object ? {
    [K in keyof T]?: PartialConfig<T[K]>;
} : T;
/**
 * Shared props for the generic `<Layer>` component and the base of the layer wrapper props. Describes one layer
 * instance registered with the nearest `<Scene>`: `type` and `id` changes rebuild the layer, while other props
 * update the live layer in place. `<Layer>` and wrappers emit one inert hidden `span.kymo-layer-anchor` for
 * component-position ordering (no wrapper element around children); `orderId` optionally overrides position.
 */
export type LayerProps = {
    /**
     * Layer type key resolved in the enclosing scene's `LayerRegistry` (built-ins: `'video'`, `'image'`, `'level'`,
     * `'shape'`, `'text'`, `'spectrum'`, `'radial-spectrum'`, `'oscilloscope'`, `'lookahead-waveform'`, `'psyscope'`,
     * `'goniometer'`, `'spatial-meters'`, or a custom registered type). Required by `<Layer>`
     * (`type` is optional here so wrapper prop types can omit it); changing it removes and recreates the layer.
     */
    type?: string;
    /**
     * Optional explicit layer id used to target reactions from `<Reaction layer="...">` or `scene.addReaction`.
     * Omitted or colliding ids are auto-generated as `${type}-<n>`. Changing it removes and re-adds the layer.
     */
    id?: string;
    /**
     * Partial layer-owned view options merged over the layer's view defaults and validated; generic `<Layer>`
     * accepts any object and wrapper components narrow it to `PartialConfig<...View>`. Omitted/`undefined` uses
     * the view defaults on creation and leaves the current view unchanged on updates. Passing an object updates
     * the live layer in place and re-syncs its spectral analyzer view; `{}` resets to the view defaults.
     */
    view?: Record<string, unknown>;
    /**
     * Partial layer-owned params merged over the layer's default params and validated; exposed to layer code as
     * `frame.params` and numeric leaves can be targeted by reactions with `param:<dot.path>`. Omitted/`undefined`
     * uses the layer defaults on creation and leaves the current params unchanged on updates; passing an object
     * updates the live layer in place, and `{}` resets to the layer defaults.
     */
    params?: Record<string, unknown>;
    /**
     * Partial layer-owned paint merged over the layer's paint defaults, validated and resolved (color/gradient
     * inputs become resolved ramps) before each frame; exposed as `frame.paint`. Numeric leaves can be targeted
     * by reactions with `paint:<dot.path>`. Omitted/`undefined` uses the paint defaults on creation and leaves
     * the current paint unchanged on updates; passing an object updates the live layer in place, and `{}` resets
     * to the layer defaults.
     */
    paint?: Record<string, unknown>;
    /**
     * Engine-owned placement resolved per frame with the anchor-anchored box model: `anchor` is one of the nine
     * point anchors (`ANCHORS`: `topLeft`, `topCenter`, `topRight`, `leftCenter`, `center`, `rightCenter`,
     * `bottomLeft`, `bottomCenter`, `bottomRight`, default `center`), `x`/`y` are inward-positive offsets (CSS px
     * or `%` of scene width/height), free layers use `width`/`height` (px/`%`, default `100%`) and locked-dimension
     * layers use square `size` (px/`%` of `min(sceneWidth, sceneHeight)`, default `100%`), plus `rotation` degrees
     * clockwise around the box centre, `mirror`, `opacity` 0..1 and `blend`. Omitted/`undefined` uses defaults on
     * creation and leaves the current transform unchanged on updates; a provided object replaces the transform in
     * place (missing fields use defaults, normalized with the layer's locked flag), and `{}` resets to defaults.
     * Reactions can target `transform:x/y/width/height/size/scale/scale.x/scale.y/rotation/opacity`; length targets
     * preserve the field's stored unit.
     */
    transform?: Transform;
    /**
     * Optional per-layer post effects: `blur` in CSS pixels (clamped 0..100; the composite caps the applied
     * radius at 60), `hue` rotation in degrees, additive `brightness` (clamped -1..1, default 0) and Rec.709 luma
     * `saturation` multiplier (clamped 0..2, default 1; 0 grayscale, 1 identity, 2 double). The composite applies
     * un-premultiplied hue rotation, saturation, additive brightness and blur in that order; any non-identity effect
     * routes the layer through a lazy offscreen render target and composite shader. Omitted/`undefined` uses
     * defaults on creation and leaves the current effects unchanged on updates; a provided object replaces effects
     * in place (missing fields default to 0 for blur/hue/brightness and 1 for saturation), and `{}` resets to
     * defaults. Reactions can target `effects:blur`, `effects:hue`, `effects:brightness` or `effects:saturation`.
     */
    effects?: EffectInput;
    /**
     * Optional per-layer outline overlay rendered by the scene wrapper's non-interactive SVG (`pointer-events: none`,
     * `aria-hidden="true"`) from the engine's projected layer box corners, above the canvas and below the debug
     * panel, in both flat and 3D views. `false`/omitted draws no outline; `true` uses defaults (`solid`, `2` CSS px,
     * `#f4f6ff`); an object overrides `color` (`ColorInput` resolved through core colors; gradients sample their
     * midpoint), `thickness` (clamped `1..16` CSS px) and `style` (`solid` border, `dotted` dashed border,
     * `corners` four L brackets). Works identically for every layer type, follows transforms/reactions/size and
     * 3D projection, and ignores hidden layers. On updates `undefined` leaves the current outline unchanged,
     * `false` clears it, and an object replaces it with omitted fields using defaults (`{}` resets to defaults).
     */
    outline?: OutlineInput;
    /**
     * Optional pre-analysis override for this layer. On creation, omitted/`undefined` inherits the analyzer's
     * current pre-analysis; `null` disables onset/beat/lookahead pre-analysis data for the layer. Passed to layer
     * code as `frame.preAnalysis` and used as the default pre-analysis for its waveform window helpers. On
     * updates, `undefined` leaves the current value unchanged, `null` sets the disabled override, and a value
     * sets that override; setting it back to `undefined` after an override does not restore analyzer inheritance
     * (rebuild the layer to restore it).
     */
    preAnalysis?: PreAnalysis | null;
    /**
     * Whether the layer is drawn. On creation, omitted/`undefined` defaults to visible; `false` hides the layer
     * and skips its per-frame update and reactions without disposing it, and `true` shows it again. Changes apply
     * in place; on updates `undefined` leaves the current visibility unchanged.
     */
    visible?: boolean;
    /**
     * Optional explicit numeric draw-order override (`OrderId = number`, finite; lower draws earlier/beneath, higher
     * draws later/above; negative and decimal values allowed). When omitted/`undefined`, order is derived from this
     * component's hidden anchor position among the enclosing `<Scene>` layer components (`0 = bottom-most`). An
     * explicit value overrides position while the layer still occupies a position index; updating it patches the
     * live layer in place without re-registering, resetting config/reactions or remounting. Mixed explicit and
     * position values sort by `(effectiveOrderId, registrationSequence)`; prefer one ownership model per scene.
     */
    orderId?: OrderId;
    /**
     * Snippet rendered inside the layer's context (no wrapper element is added). Put nested `<Reaction>`
     * components (and their optional `<Signal>` children) here so they target this layer by default, or render
     * other content where `<Layer>` is placed.
     */
    children?: Snippet;
};
/**
 * Shared props accepted by the built-in layer wrapper components (`Video`, `Image`, `Level`, `Shape`, `Text`,
 * `Spectrum`, `RadialSpectrum`, `Oscilloscope`, `LookaheadWaveform`, `Psyscope`, `Goniometer`, `SpatialMeters`).
 * Wrappers fix `type` to their built-in layer, narrow `params`/`paint`/`view` to their layer schemas, and omit
 * `type`; every other prop mirrors `<Layer>` and has the same reactive/rebuild semantics. Wrappers delegate to
 * `<Layer>` and add no wrapper DOM beyond its inert hidden anchor.
 */
export type WrapperLayerProps = {
    /**
     * Optional explicit layer id used to target reactions from `<Reaction layer="...">` or `scene.addReaction`.
     * Omitted or colliding ids are auto-generated as `${type}-<n>`. Changing it removes and re-adds the layer.
     */
    id?: string;
    /**
     * Partial layer-owned view options merged over the wrapper's layer view defaults; wrappers narrow this to
     * `PartialConfig<...View>` and wrappers whose layer has no view options (`Video`, `Image`, `SpatialMeters`,
     * `Level`, `Shape`, `Text`) omit the prop. Omitted/`undefined` uses view defaults on creation and leaves the
     * current view unchanged on updates; a provided object updates the live layer in place and re-syncs its
     * spectral analyzer view, and `{}` resets to view defaults.
     */
    view?: Record<string, unknown>;
    /**
     * Partial layer params merged over the wrapper's layer defaults; wrappers narrow this to
     * `PartialConfig<...Params>` from the referenced layer schema. Exposed to layer code as `frame.params`;
     * numeric leaves can be targeted by reactions with `param:<dot.path>`. Omitted/`undefined` uses defaults on
     * creation and leaves the current params unchanged on updates; a provided object updates the live layer in
     * place, and `{}` resets to defaults.
     */
    params?: Record<string, unknown>;
    /**
     * Partial layer paint merged over the wrapper's layer defaults, validated and resolved into color ramps;
     * wrappers narrow this to `PartialConfig<...Paint>` from the referenced layer schema. Exposed as
     * `frame.paint`, numeric leaves can be targeted by reactions with `paint:<dot.path>`. Omitted/`undefined`
     * uses defaults on creation and leaves the current paint unchanged on updates; a provided object updates the
     * live layer in place, and `{}` resets to defaults.
     */
    paint?: Record<string, unknown>;
    /**
     * Engine-owned placement resolved per frame with the anchor-anchored box model: nine point `anchor` names
     * (`ANCHORS`, default `center`), inward-positive `x`/`y` offsets in CSS px or scene-axis `%`, free-layer
     * `width`/`height` (default `100%`) or locked-dimension square `size` (px or `%` of `min(sceneWidth,
     * sceneHeight)`), clockwise `rotation` around the box centre, `mirror`, `opacity` and `blend`. Omitted/
     * `undefined` uses defaults on creation and leaves the current transform unchanged on updates; a provided
     * object replaces the transform in place (missing fields use defaults, normalized with the layer's lock flag),
     * and `{}` resets to defaults. Reactions can target `transform:x/y/width/height/size/scale/scale.x/scale.y/
     * rotation/opacity`; length targets preserve the field's stored unit.
     */
    transform?: Transform;
    /**
     * Optional per-layer post effects: `blur` in CSS pixels (clamped 0..100; the composite caps the applied
     * radius at 60), `hue` rotation in degrees, additive `brightness` (clamped -1..1, default 0) and Rec.709 luma
     * `saturation` multiplier (clamped 0..2, default 1; 0 grayscale, 1 identity, 2 double). The composite applies
     * un-premultiplied hue rotation, saturation, additive brightness and blur in that order; any non-identity effect
     * routes the layer through a lazy offscreen render target and composite shader. Omitted/`undefined` uses
     * defaults on creation and leaves the current effects unchanged on updates; a provided object replaces effects
     * in place (missing fields default to 0 for blur/hue/brightness and 1 for saturation), and `{}` resets to
     * defaults. Reactions can target `effects:blur`, `effects:hue`, `effects:brightness` or `effects:saturation`.
     */
    effects?: EffectInput;
    /**
     * Optional per-layer outline overlay rendered by the scene wrapper's non-interactive SVG (`pointer-events: none`,
     * `aria-hidden="true"`) from the engine's projected layer box corners, above the canvas and below the debug
     * panel, in both flat and 3D views. `false`/omitted draws no outline; `true` uses defaults (`solid`, `2` CSS px,
     * `#f4f6ff`); an object overrides `color` (`ColorInput` resolved through core colors; gradients sample their
     * midpoint), `thickness` (clamped `1..16` CSS px) and `style` (`solid` border, `dotted` dashed border,
     * `corners` four L brackets). Works identically for every layer type, follows transforms/reactions/size and
     * 3D projection, and ignores hidden layers. On updates `undefined` leaves the current outline unchanged,
     * `false` clears it, and an object replaces it with omitted fields using defaults (`{}` resets to defaults).
     */
    outline?: OutlineInput;
    /**
     * Optional pre-analysis override for this layer. On creation, omitted/`undefined` inherits the analyzer's
     * current pre-analysis; `null` disables onset/beat/lookahead pre-analysis data for the layer. Passed to layer
     * code as `frame.preAnalysis` and used as the default pre-analysis for its waveform window helpers. On
     * updates, `undefined` leaves the current value unchanged, `null` sets the disabled override, and a value
     * sets that override; setting it back to `undefined` after an override does not restore analyzer inheritance
     * (rebuild the layer to restore it).
     */
    preAnalysis?: PreAnalysis | null;
    /**
     * Whether the layer is drawn. On creation, omitted/`undefined` defaults to visible; `false` hides the layer
     * and skips its per-frame update and reactions without disposing it, and `true` shows it again. Changes apply
     * in place; on updates `undefined` leaves the current visibility unchanged.
     */
    visible?: boolean;
    /**
     * Optional explicit numeric draw-order override (`OrderId = number`, finite; lower draws earlier/beneath, higher
     * draws later/above; negative and decimal values allowed). When omitted/`undefined`, order is derived from this
     * component's hidden anchor position among the enclosing `<Scene>` layer components (`0 = bottom-most`). An
     * explicit value overrides position while the layer still occupies a position index; updating it patches the
     * live layer in place without re-registering, resetting config/reactions or remounting. Mixed explicit and
     * position values sort by `(effectiveOrderId, registrationSequence)`; prefer one ownership model per scene.
     */
    orderId?: OrderId;
    /**
     * Snippet rendered inside the layer's context (no wrapper element is added). Put nested `<Reaction>`
     * components (and their optional `<Signal>` children) here so they target this layer by default, or render
     * other content where the wrapper is placed.
     */
    children?: Snippet;
};
/**
 * Props for the `<Scene>` component, which mounts a three.js render `Scene` on its `<canvas>` and provides the
 * `KymoSceneContextValue` context to descendant layers and reactions. Requires a browser WebGL context and
 * disposes its renderer, layers and context loss on destroy. Resizes the existing renderer/canvas in place on
 * layout or DPR changes and redraws synchronously without presenting a blank frame; the wrapper fills its parent, so
 * the parent must have a definite size.
 */
export type SceneProps = {
    /**
     * Shared `Analyzer` driving the scene's frame loop and layer data (spectrum, waveform, signals,
     * pre-analysis). Changing it disposes the current render scene and creates a new one on the same canvas;
     * child layers re-register against the new scene.
     */
    analyzer: Analyzer;
    /**
     * Layer registry used to resolve layer types. Defaults to `createDefaultRegistry()` (the twelve built-in
     * layer definitions); pass a custom registry to register additional layers. Changing it disposes and
     * recreates the render scene and re-registers its layers.
     */
    registry?: LayerRegistry;
    /**
     * Optional pre-analysis applied to the analyzer reactively via `analyzer.setPreAnalysis(preAnalysis ?? null)`.
     * The effect reads both this prop and `analyzer`, so when `preAnalysis` is defined, changing either
     * `preAnalysis` or `analyzer` applies it to the current analyzer (`null` clears it and resets trigger crossing
     * state; a value sets it). When `preAnalysis` is `undefined` no call is made and the analyzer's existing
     * value is left untouched. Does not rebuild the scene.
     */
    preAnalysis?: PreAnalysis | null;
    /**
     * Called synchronously with the newly created render `Scene` instance whenever the scene is created or
     * rebuilt (on mount once the canvas and analyzer are available, and again if `analyzer` or `registry`
     * changes). Not called for layer prop updates or on disposal.
     */
    onready?: (scene: Scene) => void;
    /**
     * Floating debug panel overlaid on the canvas: `false`/omitted renders no panel and does no polling, `true`
     * equals default options (`corner: 'topRight'`, expanded, all rows, `layers3D: true`), and `DebugOptions`
     * overrides initial corner (`'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'`), initial `collapsed`,
     * `layers3D` (whether the expanded header renders the `.kymo-debug-layers` 3D toggle button; default `true`,
     * non-boolean resolves to `true`, explicit `false` hides it), per-row boolean `rows` (`fps`, `frameMs`,
     * `renderer`, `layerCount`, `drawCalls`, `triangles`, `textures`, `geometries`, `resolution`, `dpr`, `frames`;
     * `false` hides a row, omitted keys use defaults) and reactive `style`/`class` passthroughs for consumer
     * CSS/custom properties (`--kymo-debug-offset-x`/`--kymo-debug-offset-y`, lengths defaulting to `0px`, applied
     * inward per corner; `--kymo-debug-inset`, default `8px`; `--kymo-debug-bg`, default
     * `rgba(8, 10, 20, 0.32)`; `--kymo-debug-backdrop-filter`, default `blur(12px) saturate(140%)`). The titlebar
     * `.kymo-debug-toggle` button wraps the `Debug` title + caret and toggles collapse by click/keyboard; corner
     * buttons render only expanded (selected corner survives collapse/expand), and collapsed is a compact
     * transparent ghost strip (no border/shadow/backdrop-filter). The panel polls the render `Scene.getStats()`
     * snapshot at ~4 Hz (fps/frame time are the engine's draw-time-smoothed stats, not rAF-measured) and cleans up
     * its timer on destroy. When `layers3D` is true (and `debug` is set), the expanded `.kymo-debug-layers` button
     * (`aria-label`/`title` `3D layers view`, `aria-pressed`) toggles the scene's 3D view and persists `'true'`/
     * `'false'` under `DEBUG_LAYERS_3D_STORAGE_KEY` (`'kymo.debug.layers3d'`) via defensive
     * `readDebugLayers3D`/`writeDebugLayers3D` (in-memory fallback; first open off). In that mode effective 3D is
     * button-on and panel-open (`button && mounted && expanded`), seeded from an explicit `view3d` enabled value
     * otherwise storage; collapsing, `debug={false}` or unmounting turns 3D off without clearing the preference,
     * and expanding/re-enabling restores it. When `layers3D` is false (or `debug` is off), the button is absent and
     * `view3d`'s `enabled` state drives 3D manually independent of the panel. The SVG outline overlay stays visible
     * and projected in 3D. Runtime corner/collapse clicks live in panel state and survive corner switching
     * (offsets are preserved); toggling `debug` false unmounts the panel, and re-enabling remounts it from current
     * props; `corner`/`collapsed` are initial values, while `rows`/`style`/`class` stay reactive while mounted.
     */
    debug?: boolean | DebugOptions;
    /**
     * 3D view configuration (`false`/omitted = flat by default; `true` or `{ enabled: true }` enables 3D;
     * `View3DOptions` overrides `enabled` default `false`, `angle` yaw `-20` (camera left) / pitch `28`, `zoom`
     * clamped `0.25..4` default `1`, `rotate`/`zoomControl` default `true`, `rotateButton` accepting a combo or
     * array of combos (e.g. `['middle', 'shift_left']`; normalized array default `['left']`; combos match DOM
     * button plus exact shift/ctrl/alt set, meta ignored)).
     * In debug-button mode A (`debug` set with `layers3D: true`) an explicit boolean `enabled` seeds/updates the
     * button state while the debug button and menu-open govern runtime 3D; otherwise (`debug` absent/false or
     * `layers3D: false`) this prop's `enabled` state directly drives 3D independent of the panel using no stored
     * preference. Reactive prop changes update config; runtime orbit/zoom is preserved unless the prop's angle or
     * zoom values change.
     */
    view3d?: boolean | View3DOptions;
    /**
     * Called for engine layer `pointerdown` events in both flat and 3D modes, including background misses
     * (`layer: null`, `hits: []`). Receives scene CSS coordinates and the full topmost-first hit stack.
     */
    onlayerpointerdown?: (event: LayerPointerEvent) => void;
    /** Called for engine layer `pointermove` events in both flat and 3D modes, including misses. */
    onlayerpointermove?: (event: LayerPointerEvent) => void;
    /** Called for engine layer `pointerup` events (`pointercancel` maps to `pointerup`). */
    onlayerpointerup?: (event: LayerPointerEvent) => void;
    /** Called when the topmost hovered layer changes to a layer; payload reflects current pointer state. */
    onlayerpointerenter?: (event: LayerPointerEvent) => void;
    /** Called when the topmost hovered layer changes away or the pointer leaves the canvas. */
    onlayerpointerleave?: (event: LayerPointerEvent) => void;
    /**
     * High-level layer move gesture callback (body drags; subscribes the engine move stream only while provided).
     * Receives `LayerInteractionEvent` with start/change/end/cancel phases, 5 CSS px slop, press hit snapshot,
     * start placement, proposed box including soft scene start/centre/end-line snapping, active `guides`, plus
     * `locked`. Kymo never mutates.
     */
    onlayermove?: (event: LayerInteractionEvent) => void;
    /**
     * High-level layer resize gesture callback (edge/corner drags on the topmost hovered layer whose outline has
     * `resizeCursor: true`; subscribes the engine resize stream only while provided). Same payload/cancel rules as
     * `onlayermove`; locked-dimension layers propose square `size` boxes.
     */
    onlayerresize?: (event: LayerInteractionEvent) => void;
    /**
     * Additional CSS class string appended to the wrapper `div`'s base `kymo-scene` class. Defaults to empty.
     */
    class?: string;
    /**
     * Inline CSS style string applied to the wrapper `div`. Defaults to empty; the wrapper is
     * `position: relative; width: 100%; height: 100%; overflow: hidden`, so the scene fills its parent.
     */
    style?: string;
    /**
     * Snippet rendered inside the scene wrapper after the `<canvas>` (which is labelled `Kymo visualizer`). Put
     * `<Layer>`/wrapper components here (each renders one inert hidden anchor and registers through context) or
     * overlay markup; snippets receive the scene context set by `<Scene>`. Layer draw order follows component
     * position (ascending document order of anchors), with an optional per-layer `orderId` prop override.
     */
    children?: Snippet;
};
/**
 * Props for the `<Reaction>` component. Declares one multi-signal reaction targeting a numeric layer property on
 * either the nearest enclosing `<Layer>` or an explicit layer id. Signals come from the optional `signals` array
 * prop and/or child `<Signal>` components; both combine into one ordered signal list (prop entries first in array
 * order, then mounted child entries in registration order). Each signal entry maps independently through its own
 * input/attack/release/curve/output pipeline, the reaction-level `compose` folds the mapped outputs
 * and the reaction-level `mode` combines the composed value with the layer's base value once. Omitted/empty signals
 * with no children register an inert reaction that writes no targets. Every prop and every signal entry is reactive:
 * any change to the reaction props, prop `signals` array/entries or a child `<Signal>` entry tears down and re-adds
 * the reaction, resetting all per-signal follower envelope state. Prop arrays and child entries are
 * treated as immutable registration snapshots and in-place mutation is not tracked; replace the array/entry or use
 * Svelte `$state`. `<Reaction>` renders no DOM wrapper and only runs its `children` snippet.
 */
export type ReactionProps = {
    /**
     * Optional reaction id; omitted generates `reaction-<n>` in the scene. Used for explicit `removeReaction` calls
     * and re-registration identity. Changing it tears down and re-adds the reaction (like any other prop change),
     * resetting all per-signal state.
     */
    id?: string;
    /**
     * Explicit target layer id; omitted targets the nearest enclosing `<Layer>` component via layer context (or
     * registers nothing when neither exists yet). Changing it tears down and re-adds the reaction against the new
     * layer, resetting all per-signal state.
     */
    layer?: string;
    /**
     * Numeric target as a `ReactionTarget`: either a string path or an explicit `{ kind, property }` object
     * (`kind`: `'transform' | 'effects' | 'paint' | 'param'`). String paths are `transform:<property>` (`x`, `y`,
     * `width`, `height`, `size`, `scale`, `scale.x`, `scale.y`, `rotation`, `opacity`; length fields interoperate
     * numerically in their stored px/% unit and unsupported targets for a layer's lock mode are ignored),
     * `effects:blur`/`effects:hue`/
     * `effects:brightness`/`effects:saturation`, `paint:<dot.path>` (numeric leaf in resolved paint, for example
     * `paint:foreground.hue`), or
     * `param:<dot.path>` (numeric leaf in layer params, for example `param:gain`). A string without a recognized
     * prefix is treated as a `param:` path. Object targets are used as-is without parsing. Unknown transform or
     * effects properties are ignored; paint path writes refresh resolved color LUTs. Changing `target` tears down
     * and re-adds the reaction, resetting all per-signal follower envelope state.
     */
    target: ReactionTarget;
    /**
     * How the reaction's composed signal value combines with the target's base value: `'replace'` (default)
     * overrides the base, `'add'` computes `base + composed`, and `'multiply'` computes `base * composed`. Non-finite
     * operands are treated as `0`; the scene still clamps transform opacity to `0..1` and engine effects after
     * reactions (blur `0..100`, brightness `-1..1`, saturation `0..2`). Multiple reactions on one layer apply
     * sequentially in insertion order over the layer's base config.
     * Reaction-level only (distinct from `compose`); changing it tears down and re-adds the reaction, resetting
     * per-signal state. Unknown runtime values fall back to `replace`.
     */
    mode?: ReactionMode;
    /**
     * How the reaction's per-signal mapped outputs combine before `mode` is applied: `'add'` (default) sums them
     * with identity `0`, and `'multiply'` multiplies them with identity `1` (useful for gates). Composition happens
     * after each entry's optional `output` mapping; unknown runtime values fall back to `'add'`. Both operations are
     * commutative, so signal order only affects floating-point association. Empty signals have the compose identity
     * but are inert in `Scene` and write no target. Reaction-level only; changing it tears down and re-adds the
     * reaction, resetting per-signal state.
     */
    compose?: ReactionCompose;
    /**
     * Optional ordered array of signal entries. Each entry has a typed `signal` (`SignalRef`: paramless built-ins
     * accept shorthand strings such as `'energy'`/`'onset'` or `{ name }` objects; `energy` accepts optional
     * `params: { minHz?, maxHz? }` frequency bounds in Hz; custom registered signals use `customSignal(name)` or a
     * declaration-merged `SignalParamsMap` name) plus its own shaping mapping (`input`, `curve`, optional `output`
     * defaulting to `[0, 1]`, `attack`, `release`). Duplicate entries are allowed and
     * independent with separate persistent state. Prop entries come first in array order, followed by mounted child
     * `<Signal>` entries in registration order; omitted/undefined or empty with no children is allowed and leaves an
     * inert reaction that writes no target. Treated as an immutable snapshot at registration and in-place array or
     * entry mutation is not tracked: replace the array/entry or use `$state`. Any change to the array or an entry
     * tears down and re-adds the reaction, resetting all per-signal follower envelope state. Use this
     * array prop when deterministic reorderable ordering matters.
     */
    signals?: ReactionSignal[];
    /**
     * Snippet rendered inside `<Reaction>` (which emits no DOM wrapper of its own); put `<Signal>` child components
     * here to compose signal entries in markup. Child entries register with the nearest `<Reaction>` in
     * mount/registration order and are appended after any `signals` prop entries; reordering mounted keyed children
     * may preserve registration order, so use the `signals` prop or keyed remounts when deterministic order matters.
     * Any child `<Signal>` prop change, mount or unmount updates the combined list and tears down/re-adds the
     * reaction with fresh per-signal state; unmounting the last signal leaves an inert empty-signal reaction (no
     * target writes). No DOM markers or DOM-order introspection are used. Child registration is client-side
     * effect/context driven; SSR emits nothing and adds no reactions, and teardown unregisters children safely even
     * after the parent is disposed.
     */
    children?: Snippet;
};
/**
 * Props for one `<Signal>` child of `<Reaction>`. Mirrors a single core `ReactionSignal` entry: a required typed
 * `SignalRef` plus optional per-signal shaping mapping. `mode` and `compose` stay reaction-level and are not
 * accepted here. `<Signal>` renders no DOM and must be used inside an ancestor `<Reaction>`; calling it outside a
 * reaction context throws a clear initialization error. It registers a stable per-child token with the nearest
 * reaction and keeps its entry reactive to every prop: any prop change updates the entry and tears down/re-adds the
 * parent reaction, resetting all per-signal follower envelope state. Registration is client-side
 * effect/context driven; SSR emits nothing, and unmount teardown unregisters the token safely. Child entry order is
 * registration order (after parent `signals` prop entries).
 */
export type SignalProps = {
    /**
     * Typed signal reference whose per-frame raw value feeds this entry's shaping pipeline. Paramless built-ins
     * accept shorthand strings (`'energy'`, `'onset'`, `'beat'`) or `{ name }` objects; `energy` and `lfo` also
     * accept optional params (`energy`: `{ minHz?, maxHz? }` frequency bounds in Hz, defaults `20`/`20000` when one
     * bound is finite, analyzer default view when neither is finite, bounds clamped to nearest edge band;
     * `bandEnergy` is removed; `lfo`: `{ rate?, shape? }`, stored cycles-per-beat `rate` from `LFO_RATES` with note
     * lengths `1/128`..`8` via `LFO_RATE_OPTIONS`/`lfoRateLabel`, defaults `'1'` (`1/4` note)/`'saw-up'`); custom
     * registered signals use `customSignal(name)` or a declaration-merged `SignalParamsMap` name. Trigger signals
     * (`onset`, `beat`) emit `1` for one pull when the playhead crosses an event and emit nothing while paused.
     * `beatPhase` is removed; use the default `lfo` (`rate: '1'`, `shape: 'saw-up'`) for the same ramp. Changing
     * `signal` tears down and re-adds the parent reaction, resetting all per-signal state.
     */
    signal: SignalRef;
    /**
     * Output bounds applied after the curve; optional pair defaulting to `[0, 1]` (identity on the curved normalised
     * value when omitted). Maps the `0..1` curved value as `low + curved * (high - low)`. Non-finite `low` falls back
     * to `0`, non-finite `high` to `low`, reversed bounds are preserved, and a non-finite result falls back to `0`.
     * Pair only; legacy scalar `to` is retired. Runs after input, attack/release and curve; reaction `compose`
     * combines final mapped outputs after `output`.
     */
    output?: ReactionSignalMap['output'];
    /**
     * Input bounds remapped linearly to `0..1` before attack/release, curve and output; optional pair defaulting to
     * `[0, 1]`. Values outside the bounds clamp to `0` or `1`, a zero-width pair maps to `0`, non-finite low/high fall
     * back to `0`/`1`, and reversed bounds are preserved. Renamed from legacy `range`.
     */
    input?: ReactionSignalMap['input'];
    /**
     * Shaping curve applied after the envelope and before output: any `SignalCurve` control-point/curvature value
     * (default `DEFAULT_SIGNAL_CURVE`, linear identity); malformed runtime values normalise to linear. Legacy strings
     * and cubic-bezier tuples are retired; migrate old data with `migrateSignalMapping`.
     */
    curve?: ReactionSignalMap['curve'];
    /**
     * Rising exponential follower time constant in seconds (`1 - exp(-dt/attack)` per frame while input rises
     * above the current envelope). `0` or omitted when the follower is active means instant rise; the follower
     * stage activates when either `attack` or `release` is set. Per-entry state persists across frames until the
     * reaction re-registers.
     */
    attack?: ReactionSignalMap['attack'];
    /**
     * Falling exponential follower time constant in seconds (`1 - exp(-dt/release)` per frame while input falls
     * below the current envelope). `0` or omitted when the follower is active means instant fall; the follower
     * stage activates when either `attack` or `release` is set. Per-entry state persists across frames until the
     * reaction re-registers.
     */
    release?: ReactionSignalMap['release'];
};
/**
 * Props for the standalone `<CurveEditor>` component, a compact controlled curve editor with only the plot and its
 * X (bottom) and Y (right) axis rulers. `curve` and `bounds` are controlled props; pointer drags and keyboard edits
 * call `onchange`/`onboundschange` with normalised copies. During an active pointer drag or bound scrub an internal
 * draft renders immediately and emits live; on release the draft waits for the parent's props and is discarded if
 * the parent does not update. Double-click empty space adds a point, double-click a point deletes it, drag moves
 * points, bend-handle drag changes segment curvature (holding Shift snaps to the 0.25 grid), endpoint heights are
 * editable when `editableEndpoints` is true, and ruler bound controls edit ascending bounds when `editableBounds`
 * is true. No heading, preset row, probe or extra chrome is rendered; `label`/`description` are accessibility-only.
 */
export type CurveEditorProps = {
    /** Required controlled `SignalCurve`; malformed values normalise to the linear preset for display/editing. */
    curve: SignalCurve;
    /**
     * Optional controlled bounds pair, default `DEFAULT_SIGNAL_CURVE_BOUNDS`. The editor sorts incoming pairs
     * ascending (`low <= high`; output low bottom, output high top; input low left, input high right) and clamps
     * edits to keep `low <= high` with a non-zero span; core `normalizeSignalCurveBounds` still preserves inversion
     * for reaction/migration APIs.
     */
    bounds?: SignalCurveBounds;
    /**
     * When true (and `onboundschange` is supplied) rulers become editable numeric fields with vertical drag-scrub
     * (`ns-resize`, drag up increases the value, drag down decreases it, Shift snaps to quarter steps of the
     * gesture-start span), typing commit/revert and arrow steps; when false (default) rulers are display-only
     * non-focusable labels.
     */
    editableBounds?: boolean;
    /**
     * When true (default) the first and last points' output height `y` is editable by vertical pointer drag
     * (`ns-resize`, x pinned at `0`/`1`) and ArrowUp/Down keyboard steps; endpoints remain undeletable. When false
     * endpoints are locked/display-only with default cursor and no y edit.
     */
    editableEndpoints?: boolean;
    /**
     * Plot aspect ratio (width / height) applied through `--kymo-curve-aspect-ratio`; accepts a positive number
     * (for example `1.5`) or ratio string (`'3 / 2'`). Default `1 / 1`; a direct `--kymo-curve-aspect-ratio` CSS
     * variable in `style` works when this prop is omitted.
     */
    aspectRatio?: number | string;
    /** When true removes tab stops, ignores pointer/keyboard edits and shows default cursors; default `false`. */
    disabled?: boolean;
    /** When true draws a subtle normalised grid inside the plot; default `true`. */
    showGrid?: boolean;
    /** Accessible name for the plot group; default `'Signal curve'`. */
    label?: string;
    /** Optional accessible help text referenced by `aria-describedby`. */
    description?: string;
    /** Additional CSS class appended to the root `.kymo-curve-editor`. */
    class?: string;
    /** Inline CSS style applied to the root element (for overriding `--kymo-curve-*` custom properties). */
    style?: string;
    /** Required callback invoked with a normalised curve copy whenever an edit is emitted (live during drags). */
    onchange: (curve: SignalCurve) => void;
    /** Optional callback for bound commits/scrubs; required in practice for `editableBounds` edits to apply. */
    onboundschange?: (bounds: SignalCurveBounds) => void;
};
/**
 * Props for the `<CurvePreview>` inline SVG component that renders any `SignalCurve` as a Lucide-style icon. Mirrors
 * `@lucide/svelte` icon props (`size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, forwarded SVG attributes,
 * decorative `aria-hidden="true"` by default) without importing an icon package.
 */
export type CurvePreviewProps = Omit<SVGAttributes<SVGSVGElement>, 'viewBox' | 'width' | 'height' | 'fill' | 'stroke' | 'stroke-width' | 'stroke-linecap' | 'stroke-linejoin'> & {
    /** Required curve to preview; normalised with `normalizeSignalCurve` (malformed input renders linear). */
    curve: SignalCurve;
    /** Icon width and height; default `24`. Accepts CSS size strings for `width`/`height` attributes. */
    size?: number | string;
    /** Stroke colour; default `'currentColor'`. */
    color?: string;
    /** Stroke width; default `2`. */
    strokeWidth?: number | string;
    /** When true scales stroke width by `24 / size` for finite positive numeric/numeric-string sizes; default `false`. */
    absoluteStrokeWidth?: boolean;
};
export type { SignalCurve, SignalCurveBounds, SignalCurvePoint, SignalCurveSegment };
/**
 * How `<WaveformSeeker>` renders the buffered zone (`buffered` prop):
 * - `'none'`: no buffered indication anywhere (including the fallback bar).
 * - `'line'`: a thin ~2px vertical edge line at the buffered position (right edge at `1`), never a band.
 * - `'region'`: the full-height shaded buffered background band behind the waveform and the buffered segment of the
 *   fallback bar.
 * - `'waveform'` (default): no block/band; the waveform path is painted in three brightness tiers so buffered-only
 *   peaks form a slightly brighter segment between played and buffered, while the unbuffered tail stays muted. The
 *   fallback bar (no peaks) paints a slightly brighter buffered segment under the played bar.
 */
export type WaveformBufferedMode = 'none' | 'line' | 'region' | 'waveform';
/**
 * Paint roles for `<WaveformSeeker>`. Every color field accepts `ColorInput` (a color string, `Color` or `Gradient`)
 * and resolves through the core OKLCh ramp; gradients map left-to-right across the entire seeker width so the
 * played clip reveals a stable section of the same ramp as playback advances. Explicit fields win, omitted fields
 * fall back to matching `palette` roles where documented, and otherwise the component's `--kymo-waveform-*` CSS
 * custom properties (and their built-in defaults) remain in effect, so existing CSS-variable theming stays
 * backward compatible.
 */
export type WaveformSeekerPaint = {
    /**
     * Unplayed waveform silhouette color or gradient (sampled across the full seeker width). Palette fallback:
     * `wave` only. Omitted: `--kymo-waveform-wave` CSS custom property. Ignored by the fallback bar.
     */
    wave?: ColorInput;
    /**
     * Played waveform and fallback-bar progress color or gradient (sampled across the full seeker width and clipped
     * to the played fraction). Overridden by the top-level `playedGradient` prop when both are provided. Palette
     * fallback: `played`, then `foreground`, then `accent`. Omitted: `--kymo-waveform-played` CSS custom property.
     */
    played?: ColorInput;
    /**
     * Buffered-zone color or gradient (sampled across the full seeker width). Used by the `'line'` marker, the
     * `'region'` band behind the waveform and buffered fallback-bar segment, and as the source paint lightened for
     * the bright `'waveform'` tier; the bright tier falls back to the `wave` role lightened toward white when
     * omitted. Palette fallback: `buffered` only. Omitted: `--kymo-waveform-buffered` CSS custom property (and
     * `--kymo-waveform-buffered-wave` for the bright waveform tier).
     */
    buffered?: ColorInput;
    /**
     * Fallback-bar background track color or gradient (sampled across the full seeker width). Palette fallback:
     * `track`, then `background`. Omitted: `--kymo-waveform-track` CSS custom property.
     */
    track?: ColorInput;
    /**
     * Optional semantic palette supplying role fallbacks when an explicit paint field is omitted (`played` ←
     * `played`/`foreground`/`accent`, `track` ← `track`/`background`, `wave` ← `wave`, `buffered` ← `buffered`).
     * Non-color roles are ignored.
     */
    palette?: Palette;
};
/**
 * Props for the `<WaveformSeeker>` component, a standalone accessible waveform or bar seeker controlled by
 * `peaks`, `duration`, `position` and `buffered`. It renders a horizontal `role="slider"` with pointer drag/click
 * and keyboard seeking (arrow keys, Page Up/Down, Home/End), time readouts and a fallback bar when no peaks are
 * supplied. Colors and gradients can be set with `paint` (using `ColorInput`/`Palette` values) while
 * `--kymo-waveform-*` CSS custom properties and `class`/`style` remain the fallback for solid-color theming.
 */
export type WaveformSeekerProps = {
    /**
     * Normalized waveform peak amplitudes (usually `0..1`; absolute values are used). Omitted, `null` or empty
     * renders a plain seek bar instead of a waveform silhouette. Lists longer than the internal sample budget are
     * bucketed by loudest value so drawing cost stays bounded.
     */
    peaks?: readonly number[] | null;
    /** Total media duration in seconds. Values `<= 0` or non-finite make the seeker disabled and non-interactive. */
    duration?: number;
    /** Current playback position in seconds, clamped to `0..duration` and otherwise treated as `0` when non-finite. */
    position?: number;
    /**
     * Buffered media position in seconds, clamped to `0..duration`; non-finite values are ignored. Rendered
     * according to `bufferedMode` (default `'waveform'`: slightly brighter buffered waveform tier; `'line'`: thin
     * marker at the buffered position; `'region'`: full-height shaded band; `'none'`: no indication).
     */
    buffered?: number;
    /**
     * How the buffered zone renders. Defaults to `'waveform'` (no band; splits the waveform into muted, slightly
     * brighter buffered-only and played tiers, with a brightened fallback-bar segment when peaks are absent).
     * `'line'` draws a thin ~2px vertical marker at the buffered position (hidden at `0`, right edge when fully
     * buffered); `'region'` shows the full-height shaded band; `'none'` renders no buffered indication at all.
     * Reactive; invalid runtime values fall back to `'waveform'`.
     */
    bufferedMode?: WaveformBufferedMode;
    /** Force the seeker into its disabled, non-focusable state even when a duration is available. */
    disabled?: boolean;
    /** Accessible name for the `role="slider"` element. Defaults to `'Audio waveform position'`. */
    label?: string;
    /**
     * Called with the target time in seconds when the user clicks or drags the seeker or uses its keyboard
     * controls. Pointer drags are throttled while moving and always emit a final seek on release; keyboard seeks
     * emit immediately. Required so the seeker stays controlled by the caller's playback state.
     */
    onseek: (seconds: number) => void;
    /**
     * Optional played-waveform and fallback-bar progress color or gradient (`ColorInput = string | Color |
     * Gradient`). Gradients resolve through Kymo's OKLCh ramp honouring stop `at` positions, `hue` and `opacity`,
     * rendering an SVG `<linearGradient>` for waveform paths (clipped to the active fraction) and a CSS
     * `linear-gradient` for the fallback bar, mapped left-to-right across the full seeker width. Omitted (or invalid)
     * falls back to `paint.played` when supplied, otherwise the existing `--kymo-waveform-played` CSS custom property
     * default (solid colour) stays active. Takes precedence over `paint.played`.
     */
    playedGradient?: ColorInput;
    /**
     * Optional color and gradient paint for the waveform and fallback bar regions; see `WaveformSeekerPaint`.
     * Omitted fields and an omitted `paint` prop keep the existing `--kymo-waveform-*` CSS custom property defaults,
     * so existing solid-color theming keeps working. Gradients use the core `Gradient` stops interpolated in OKLCh
     * and sampled along the seeker width.
     */
    paint?: WaveformSeekerPaint;
    /** Additional CSS class appended to the root `.kymo-waveform-seeker` element. */
    class?: string;
    /**
     * Inline CSS style applied to the root element, useful for overriding theme custom properties such as
     * `--kymo-waveform-played`, `--kymo-waveform-wave`, `--kymo-waveform-buffered` or `--kymo-waveform-head`.
     */
    style?: string;
};
/**
 * Reactive options input for `useMediaAnalyzer`. Each field is a static value or a `MaybeGetter` read inside
 * Svelte effects, so getter inputs stay tracked. `context` and `clock` are creation-time inputs whose changes
 * rebuild the analyzer; `fftSize`, `waveformHistorySeconds` and `preAnalysis` update the live analyzer in place.
 */
export type MediaAnalyzerOptionsInput = {
    /**
     * FFT window size for the analyzer's shared Web Audio taps (power of two, clamped by the Web Audio tap to
     * 32..32768; documented view range 2048..32768, default `16384` when omitted). Reactive changes call
     * `analyzer.setAnalysis` in place: the taps resize their FFT buffers and spectrum folding follows the new
     * size without rebuilding the analyzer.
     */
    fftSize?: MaybeGetter<number | undefined>;
    /**
     * Capacity of the rolling time-domain waveform history ring buffer in seconds (default 2.5 when omitted,
     * clamped to at least 0.5). Used by beat/window waveform helpers; changing it updates the analyzer in place
     * and replaces the ring buffer, dropping buffered history.
     */
    waveformHistorySeconds?: MaybeGetter<number | undefined>;
    /**
     * Optional pre-analysis data supplying BPM/beat grid, onsets, lookahead peaks and duration. `undefined` and
     * `null` clear it; changing it calls `analyzer.setPreAnalysis` in place and resets trigger crossing state
     * without rebuilding the analyzer.
     */
    preAnalysis?: MaybeGetter<PreAnalysis | null | undefined>;
    /**
     * Creation-time input; changing it rebuilds the analyzer. Audio context used to create the media element
     * source and analyser nodes. When omitted, `createMediaAnalyzer` creates its own `AudioContext` and closes it
     * on dispose; a supplied context is shared and left open. Pass the same context for a media element across
     * analyzers because browsers allow only one `MediaElementAudioSourceNode` per element.
     */
    context?: MaybeGetter<AudioContext | undefined>;
    /**
     * Creation-time input; changing it rebuilds the analyzer. Playback clock supplying the playhead time in
     * seconds and playing state. When omitted, a smoothed clock follows the media element's `currentTime`,
     * paused/ended/seeking state and playback rate.
     */
    clock?: MaybeGetter<PlaybackClock | undefined>;
};
/**
 * Reactive binding returned by `useMediaAnalyzer`. Both properties are getters that must be read inside a
 * reactive context (template, `$derived`, `$effect`); do not destructure the binding once into static values.
 */
export type MediaAnalyzerBinding = {
    /**
     * Reactive current analyzer, or `null` before a media element exists, during SSR, while clearing on disposal
     * or when creation failed. Changing `media`, `context` or `clock` replaces this with a new analyzer instance
     * (or `null`).
     */
    readonly analyzer: Analyzer | null;
    /**
     * Reactive error from the latest analyzer creation attempt, or `null` when creation succeeded, no media
     * element is available or SSR. Non-`Error` throws are wrapped in `Error`; a successful rebuild clears it.
     */
    readonly error: Error | null;
};
export type { LayerConfig, OrderId };
export type { DebugCorner, DebugOptions, DebugRowKey, DebugRows, NormalizedDebugOptions } from './debug.js';
export type { OutlineInput, OutlineOptions, OutlinePoint, OutlinePrimitive, OutlineScope, OutlineStyle, ResolvedOutline, LayerOutlineGeometry } from '../core/outline.js';
export type { SnapGuide, SnapGuideAxis, SnapGuideSource, SnapGuideTarget, SnapProposalResult } from '../core/manipulation.js';
export type { LayerHit, LayerInteractionEvent, LayerPoint, LayerPointerEvent, LayerPointerEventType, ResolvedView3D, View3DAngle, View3DOptions, View3DRotateBaseButton, View3DRotateButton, View3DRotateModifier, ParsedView3DRotateButton } from '../render/view3d.js';
export type { BuiltinSignalName, CustomSignalRef, EnergySignalParams, ReactionCompose, ReactionMode, ReactionSignal, ReactionSignalMap, ReactionSignalState, ReactionTarget, SignalName, SignalParamsMap, SignalRef };
export type { SpectrumStyle, SpectrumPaint, ResolvedSpectrumPaint, SpectrumParams, SpectrumView } from '../render/layers/spectrum.js';
export type { RadialStyle, RadialPaint, ResolvedRadialPaint, RadialParams, RadialView } from '../render/layers/radial.js';
export type { OscilloscopeStyle, OscilloscopePaint, ResolvedOscilloscopePaint, OscilloscopeParams, OscilloscopeTriggerDirection, OscilloscopeTriggerParams, OscilloscopeView } from '../render/layers/oscilloscope.js';
export type { LookaheadPeakChoice, LookaheadStyle, LookaheadPaint, ResolvedLookaheadPaint, LookaheadParams, LookaheadView } from '../render/layers/lookahead-waveform.js';
export type { PsyscopeChannel, PsyscopeStyle, PsyscopePaint, ResolvedPsyscopePaint, PsyscopeParams, PsyscopeView } from '../render/layers/psyscope.js';
export type { GoniometerStyle, GoniometerPaint, ResolvedGoniometerPaint, GoniometerParams, GoniometerView } from '../render/layers/goniometer.js';
export type { SpatialMetersLabelPlacement, SpatialMetersLabelFormat, SpatialMetersPaint, ResolvedSpatialMetersPaint, SpatialMetersParams } from '../render/layers/spatial-meters.js';
export type { VideoPaint, ResolvedVideoPaint, VideoParams } from '../render/layers/video.js';
export type { ImageFit, ImagePaint, ResolvedImagePaint, ImageParams } from '../render/layers/image.js';
export type { LevelOrientation, LevelPaint, ResolvedLevelPaint, LevelParams } from '../render/layers/level.js';
export type { ShapeKind, ShapePaint, ResolvedShapePaint, ShapeParams } from '../render/layers/shape.js';
export type { TextAlign, TextVerticalAlign, TextPaint, ResolvedTextPaint, TextParams } from '../render/layers/text.js';
