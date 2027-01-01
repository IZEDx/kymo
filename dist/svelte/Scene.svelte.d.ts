import type { Analyzer } from '../core/analyzer.js';
import { Scene as KymoScene } from '../render/scene.js';
import { type View3DOptions } from '../render/view3d.js';
import type { LayerInteractionEvent, LayerPointerEvent } from '../render/view3d.js';
import type { PreAnalysis } from '../analysis/index.js';
import type { LayerRegistry } from '../core/layer.js';
import type { Snippet } from 'svelte';
import { type DebugOptions } from './debug.js';
type View3DProp = boolean | View3DOptions;
type $$ComponentProps = {
    /**
     * Shared `Analyzer` driving the scene's frame loop and layer data. Changing it disposes the current
     * render scene and creates a new one on the same canvas; child layers re-register against the new scene.
     */
    analyzer: Analyzer;
    /**
     * Layer registry used to resolve layer types. Defaults to `createDefaultRegistry()` (the twelve built-in
     * layer definitions); pass a custom registry to add custom layers. Changing it disposes and recreates
     * the render scene and re-registers its layers.
     */
    registry?: LayerRegistry;
    /**
     * Optional pre-analysis applied reactively to the analyzer via
     * `analyzer.setPreAnalysis(preAnalysis ?? null)`. The effect reads both this prop and `analyzer`, so while
     * `preAnalysis` is defined, changing either `preAnalysis` or `analyzer` applies it to the current analyzer
     * (including after an analyzer swap); `null` clears it and resets trigger crossing state. When
     * `preAnalysis` is `undefined` no call is made and the analyzer's existing value is left untouched. Does
     * not rebuild the scene.
     */
    preAnalysis?: PreAnalysis | null;
    /**
     * Called synchronously with the new render `Scene` instance whenever it is created or rebuilt (on mount
     * and after an `analyzer`/`registry` change); not called for layer prop updates or on disposal.
     */
    onready?: (scene: KymoScene) => void;
    /**
     * Floating debug panel overlaid on the canvas: `false`/omitted renders no panel and starts no timer, `true`
     * shows default options (`corner: 'topRight'`, expanded, all metric rows), and `DebugOptions` overrides
     * `corner` (`'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'`), initial `collapsed`, `layers3D`
     * (whether the expanded header renders the `.kymo-debug-layers` 3D toggle button; default `true`), a
     * per-row boolean `rows` map (`fps`/`frameMs`/`renderer`/`layerCount`/`drawCalls`/`triangles`/`textures`/
     * `geometries`/`resolution`/`dpr`/`frames`, explicit `false` hides a row) and reactive `style`/`class`
     * passthroughs for custom CSS/custom properties such as `--kymo-debug-offset-x`/`--kymo-debug-offset-y`,
     * `--kymo-debug-bg` (default `rgba(8, 10, 20, 0.32)`) or `--kymo-debug-backdrop-filter` (default
     * `blur(12px) saturate(140%)`). The header's `.kymo-debug-toggle` button wraps the `Debug` title and caret
     * and toggles collapse (click/keyboard; `aria-expanded`); corner buttons render only expanded and the
     * selected corner survives collapse/expand, while collapsed is a compact transparent ghost strip without
     * border, shadow or backdrop-filter. The panel polls the render `Scene.getStats()` snapshot at ~4 Hz;
     * `corner`/`collapsed` seed initial panel state and runtime corner/collapse clicks stay local (surviving
     * reactive `rows`/`style`/`class` updates while mounted, with offsets preserved across corner switches).
     * When `layers3D` is true (mode A), the expanded `.kymo-debug-layers` button (`aria-label`/`title`
     * `3D layers view`, `aria-pressed`) toggles 3D and persists under `DEBUG_LAYERS_3D_STORAGE_KEY`
     * (`'kymo.debug.layers3d'`); effective 3D is button-on and panel-open (collapsing, `debug={false}` or
     * unmounting disables 3D without clearing the preference; expanding/re-enabling restores it); the
     * `view3d` prop seeds the button state only when it explicitly provides `enabled`. When `layers3D` is
     * false or `debug` is disabled (mode B), the button is hidden and `view3d`'s own `enabled` state drives 3D
     * under manual control independent of the panel. Toggling `debug` false unmounts the panel; re-enabling
     * remounts it from current props.
     */
    debug?: boolean | DebugOptions;
    /**
     * 3D view configuration (`false`/omitted = flat by default; `true` or `{ enabled: true }` enables the
     * angled 3D view; `View3DOptions` overrides `angle { yaw?, pitch? }` default yaw `-20` (camera left) /
     * pitch `28`, `zoom` `0.25..4` default `1`, `rotate` and `zoomControl` default `true`, and `rotateButton`
     * as a single `View3DRotateButton` or array of combos (for example `['middle', 'shift_left']`; normalized
     * array default `['left']`); combos match DOM button plus exact shift/ctrl/alt set, meta ignored). In debug-button mode A (default with
     * `debug`) an explicit boolean `enabled` seeds the button state and the button/menu-open govern runtime
     * 3D; otherwise (`debug` absent or `debug.layers3D === false`) this prop's `enabled` drives 3D directly.
     * Reactive changes apply config while preserving runtime orbit/zoom unless the prop's angle/zoom values
     * change. Outlines stay visible and are projected through the 3D camera.
     */
    view3d?: View3DProp;
    /** Called for engine layer `pointerdown` events (flat or 3D, including misses with `layer: null`, `hits: []`). */
    onlayerpointerdown?: (event: LayerPointerEvent) => void;
    /** Called for engine layer `pointermove` events (including misses). */
    onlayerpointermove?: (event: LayerPointerEvent) => void;
    /** Called for engine layer `pointerup` events (`pointercancel` is emitted as `pointerup`). */
    onlayerpointerup?: (event: LayerPointerEvent) => void;
    /** Called when the topmost hovered layer changes to a layer (payload reflects current pointer state). */
    onlayerpointerenter?: (event: LayerPointerEvent) => void;
    /** Called when the topmost hovered layer changes away or the pointer leaves the canvas. */
    onlayerpointerleave?: (event: LayerPointerEvent) => void;
    /** Called for high-level layer move gestures (subscribes the engine move stream only when provided; proposed boxes, no mutation). */
    onlayermove?: (event: LayerInteractionEvent) => void;
    /** Called for high-level layer resize gestures (subscribes the engine resize stream only when provided; proposed boxes, no mutation). */
    onlayerresize?: (event: LayerInteractionEvent) => void;
    /**
     * Additional CSS class string appended to the wrapper `div`'s base `kymo-scene` class. Defaults to
     * empty.
     */
    class?: string;
    /**
     * Inline CSS style string applied to the wrapper `div`. Defaults to empty; the wrapper is
     * `position: relative; width: 100%; height: 100%; overflow: hidden`, so the scene fills its parent.
     */
    style?: string;
    /**
     * Snippet rendered inside the scene wrapper after the `<canvas>` (labelled `Kymo visualizer`). Put
     * `<Layer>`/wrapper components here (they emit only one inert hidden anchor and register through context) or
     * overlay markup; snippets receive the scene context set by `<Scene>`. Layer draw order follows component
     * position (ascending document order of anchors), with an optional per-layer `orderId` prop override.
     */
    children?: Snippet;
};
declare const Scene: import("svelte").Component<$$ComponentProps, {}, "">;
type Scene = ReturnType<typeof Scene>;
export default Scene;
