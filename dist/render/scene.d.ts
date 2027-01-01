import { Analyzer } from '../core/analyzer.js';
import type { Effects, LayerConfig, LayerHandle, LayerRegistry } from '../core/layer.js';
import { type LayerOutlineGeometry } from '../core/outline.js';
import { type Reaction } from '../core/reactions.js';
import { type LayerHit, type LayerInteractionEvent, type LayerPointerEvent, type ResolvedView3D, type View3DOptions } from './view3d.js';
export { LAYER_LOCAL_ORDER_MAX, LAYER_RENDER_ORDER_STRIDE } from './render-order.js';
/**
 * Construction options for a {@link Scene}. The scene owns one three.js `WebGLRenderer` on `canvas`, one
 * orthographic camera in CSS-pixel coordinates (tilted for the optional 3D view), one animation loop and per-layer GPU
 * effect targets; it shares the supplied analyzer's CPU-side readings.
 */
export type SceneOptions = {
    /**
     * Canvas element the scene's single WebGL renderer draws into; observed with `ResizeObserver`. Give it a CSS
     * layout box (the Svelte wrapper sets `width: 100%; height: 100%`); resizing reuses the same renderer and canvas
     * and redraws synchronously to preserve the last frame.
     */
    canvas: HTMLCanvasElement;
    /** Shared analyzer pulled once per rendered frame; scenes never construct or dispose it. */
    analyzer: Analyzer;
    /**
     * Layer definitions registry; use `createDefaultRegistry()` for the built-ins. Required by the type and enforced
     * at runtime: the constructor throws when it is omitted.
     */
    registry: LayerRegistry;
    /** Start the internal `requestAnimationFrame` loop immediately; defaults to `true`. Set `false` to drive {@link Scene.frame} yourself. */
    autoStart?: boolean;
    /**
     * Device pixel ratio override. When omitted, `window.devicePixelRatio` is clamped to `1..2` (and recomputed on
     * resize); an explicit value is used as-is.
     */
    pixelRatio?: number;
    /**
     * Frame draw-time budget in milliseconds used only for {@link FrameStats.overBudget}; defaults to `1000 / 60`
     * (about 16.7 ms). The scene does not throttle to this budget.
     */
    budgetMs?: number;
    /**
     * Error callback for frame/layer/effect failures and asynchronous layer errors reported through the create
     * context. When omitted, errors are logged with `console.error`; layer-scoped errors are logged only once per
     * layer instance until it is removed.
     */
    onError?: (error: unknown, layerId?: string) => void;
    /**
     * 3D view configuration (`false`/omitted = flat 2D by default; `true` enables defaults; `View3DOptions` overrides
     * `enabled`, `angle`, `zoom`, `rotate`, `zoomControl` and `rotateButton`). The live state can be updated with
     * {@link Scene.setView3D}, {@link Scene.rotateView} and {@link Scene.zoomView}.
     */
    view3D?: boolean | View3DOptions;
};
/** Rolling render statistics exposed by {@link Scene.frameStats}; times are wall-clock measurements of `frame()` work. */
export type FrameStats = {
    /** Total number of frames rendered since construction. */
    frames: number;
    /**
     * Exponentially smoothed frame duration in milliseconds (80% previous + 20% newest, seeded by the first frame),
     * measured with an internal wall clock around the frame work (`nowSeconds()` before and after) and independent of
     * the `now` timestamp passed to {@link Scene.frame}; synthetic/simulated timestamps cannot skew it.
     */
    drawMs: number;
    /** True when the smoothed `drawMs` exceeds the configured `budgetMs`. */
    overBudget: boolean;
    /** Smoothed frames per second derived from `drawMs` (`1000 / drawMs`, or 0 before any draw time is recorded). */
    fps: number;
};
/**
 * Complete engine snapshot read by debug/telemetry consumers through {@link Scene.getStats}. Frame timing fields are
 * the same draw-time-smoothed values as {@link Scene.frameStats} (`fps` is `1000 / drawMs`, not measured from rAF
 * timestamps); renderer counters come from `WebGLRenderer.info`, dimensions are CSS pixels and the drawing buffer is
 * in device pixels.
 */
export type SceneStats = FrameStats & {
    /** Live layer count currently registered in the scene (including hidden layers). */
    layerCount: number;
    /** Scene CSS width in pixels used for the camera/transform coordinates. */
    width: number;
    /** Scene CSS height in pixels used for the camera/transform coordinates. */
    height: number;
    /** Effective device pixel ratio applied to the renderer. */
    pixelRatio: number;
    /** Drawing buffer width in device pixels. */
    drawingBufferWidth: number;
    /** Drawing buffer height in device pixels. */
    drawingBufferHeight: number;
    /** Draw calls reported by the renderer for the last rendered pass. */
    drawCalls: number;
    /** Triangles reported by the renderer for the last rendered pass. */
    triangles: number;
    /** GPU geometries tracked by the renderer (`WebGLRenderer.info.memory.geometries`). */
    geometries: number;
    /** GPU textures tracked by the renderer (`WebGLRenderer.info.memory.textures`). */
    textures: number;
    /** WebGL renderer string from debug info/unmasked renderer when available, otherwise empty. */
    renderer: string;
};
/** Input fields assembled into a {@link SceneStats} snapshot; exposed for pure tests of the stats snapshot shape. */
export type SceneStatsInput = {
    /** Frame timing snapshot (typically {@link Scene.frameStats}). */
    frame: FrameStats;
    /** Live layer count. */
    layerCount: number;
    /** Scene CSS width in pixels. */
    width: number;
    /** Scene CSS height in pixels. */
    height: number;
    /** Effective device pixel ratio. */
    pixelRatio: number;
    /** Drawing buffer width in device pixels. */
    drawingBufferWidth: number;
    /** Drawing buffer height in device pixels. */
    drawingBufferHeight: number;
    /** Renderer draw calls. */
    drawCalls: number;
    /** Renderer triangles. */
    triangles: number;
    /** Renderer geometries. */
    geometries: number;
    /** Renderer textures. */
    textures: number;
    /** Renderer description string. */
    renderer: string;
};
/**
 * Read the WebGL renderer description from a context: prefers `WEBGL_debug_renderer_info`'s
 * `UNMASKED_RENDERER_WEBGL`, falls back to the masked `RENDERER`/`VENDOR` parameters, and returns `''` when no
 * context/string is available. Never throws.
 */
export declare function describeRenderer(gl: unknown): string;
/**
 * Build a normalized {@link SceneStats} snapshot from raw engine readings: non-finite counts clamp to `0`, strings
 * pass through, and frame timing fields are copied unchanged so `Scene.getStats()` matches `frameStats`.
 */
export declare function createSceneStats(input: SceneStatsInput): SceneStats;
/**
 * Normalize per-layer effects from untrusted input: finite/valid fields clamp to their documented ranges with
 * deterministic fallbacks (`blur` `0..100` default `0`, `hue` finite default `0`, `brightness` `-1..1` default `0`,
 * `saturation` `0..2` default `1`).
 */
export declare function normalizeEffects(input: Partial<Effects> | undefined): Effects;
/**
 * Framework-agnostic Kymo rendering engine. Owns one three.js `WebGLRenderer` (antialias, alpha, high-performance,
 * sRGB output, no tone mapping) and an orthographic camera whose coordinate system is CSS pixels with the origin at
 * the bottom-left of the canvas. It shares one {@link Analyzer} across scenes, pulls it once per frame, resolves
 * each layer's multi-signal reactions (per-signal shaping, compose, then reaction-level mode) and transforms, and
 * renders visible layers strictly by ascending `orderId` (ties broken by ascending registration sequence) — no
 * type/role or `z` sorting. It applies generic opacity/blend or lazy per-layer effect render-target composites (blur,
 * hue, brightness, saturation) and renders the main scene once. Every layer and composite mesh is forced transparent,
 * depth-test-free and assigned a unique `renderOrder` range (`(index + 1) * LAYER_RENDER_ORDER_STRIDE + localOrder`)
 * so three.js's opaque-first and tie-breaking sorts cannot reorder layers.
 *
 * Layers are created from an explicit {@link LayerRegistry} through {@link addLayer}; the scene owns their transform
 * rigs, per-layer visuals/effects, error isolation and disposal, while each layer owns its geometry/materials/textures
 * and `dispose()`. Ordering changes in place through `LayerHandle.setConfig({ orderId })` or an explicit `orderId`
 * on add. Per-layer effect
 * render targets and composite materials are lazily allocated the first time any effect is active for a layer,
 * retained for reuse while the layer lives (even when effects deactivate and the composite mesh is removed from the
 * main scene), and disposed on layer removal or scene disposal. The 3D view (`view3D` config, {@link setView3D},
 * {@link rotateView}, {@link zoomView}) tilts the orthographic camera, separates visible layer rigs and effect
 * composites in depth by sorted visible index while preserving strict draw order, and exposes pointer hit-testing and
 * events in both flat and 3D modes. Call {@link dispose} when done: it removes all layers, releases the renderer and
 * force-loses the WebGL context. WebGL
 * context loss pauses frames until restoration; the rAF loop resumes automatically.
 */
export declare class Scene {
    #private;
    /**
     * Create the renderer, camera, resize observer and context-loss listeners, perform an initial resize, and start
     * the animation loop unless `autoStart` is `false`. Throws when `registry` is missing and lets three.js surface
     * WebGL context creation errors.
     */
    constructor(options: SceneOptions);
    /** The canvas element this scene renders into. */
    get canvas(): HTMLCanvasElement;
    /** The shared analyzer pulled on every rendered frame. */
    get analyzer(): Analyzer;
    /** The explicit layer registry this scene resolves layer definitions from. */
    get registry(): LayerRegistry;
    /** Snapshot of the live 3D view configuration (enabled state, camera angle, zoom and controls). */
    get view3D(): ResolvedView3D;
    /** Snapshot of smoothed frame timing and draw count; computed on read, not live-updating state. */
    get frameStats(): FrameStats;
    /**
     * Snapshot of engine frame/GPU statistics for debug panels and telemetry: frame timing (same draw-time-smoothed
     * values as `frameStats`), live layer count, CSS/drawing-buffer dimensions, DPR, renderer draw calls/triangles,
     * GPU geometry/texture counts and the WebGL renderer string. Computed on read; no polling or per-frame allocation
     * while nobody calls it.
     */
    getStats(): SceneStats;
    /**
     * Current per-frame outline geometry snapshot: one `scope: 'layer'` entry per visible layer with an active outline,
     * in ascending effective `orderId` order (ties by registration sequence), using each layer's resolved transform
     * box/rotation (after anchors, scale, reactions and resize) and normalized outline options. `corners` are the
     * box's projected TL/TR/BR/BL corners through the current camera at the layer's 3D depth (equal to the rotated 2D
     * box corners when flat). When 3D is enabled, one muted `scope: 'scene'` entry per visible outlined layer is
     * appended after the layer entries (same `layerId`/source order, axis-aligned scene-frame corners
     * `(0,0),(W,0),(W,H),(0,H)` in scene CSS px, matching style/thickness, muted colour, `resizeCursor: false`); flat
     * mode emits no scene entries. Returns an empty array when no visible layer has an outline.
     */
    getOutlines(): LayerOutlineGeometry[];
    /**
     * All visible layers containing the scene CSS point `(x, y)` (origin top-left, y down), ordered topmost first
     * (reverse draw order: highest effective `orderId` first, ties by higher registration sequence first). Returns an
     * empty array on a miss or after disposal. Hit boxes use the projected visible layer quads at their render depth.
     */
    hitTestAll(x: number, y: number): LayerHit[];
    /** Topmost visible layer hit at the scene CSS point `(x, y)`, or `null` on a miss. */
    hitTest(x: number, y: number): LayerHit | null;
    /**
     * Subscribe to engine layer pointer events (`pointerdown`, `pointermove`, `pointerup`, `pointerenter`,
     * `pointerleave`) fired for both flat and 3D rendering. Listeners fire on every pointer event including misses
     * (`layer: null`, `hits: []`); `pointercancel` is emitted as `pointerup`; hover transitions emit
     * `pointerleave` before `pointerenter` with the current pointer hit state. Returns an idempotent unsubscribe.
     */
    subscribeLayerPointer(listener: (event: LayerPointerEvent) => void): () => void;
    /**
     * Subscribe to high-level layer move gestures (`body` drags on layers after the 5 CSS px slop). Triggered only
     * when a listener is subscribed; the engine never mutates or reverts transforms. Emits `start` when travel crosses
     * `LAYER_INTERACTION_SLOP`, `change` on subsequent moves, `end` on pointerup and `cancel` on
     * pointercancel/lostpointercapture/Escape/layer or scene disposal. Proposed boxes include soft scene
     * start/centre/end-line snapping and preserve stored units; `guides` lists the active snapped scene lines for
     * `start`/`change`/`end` (and the last known guides on `cancel`, `[]` if none). Presses matching a 3D rotate
     * button combo are claimed by the camera and emit no layer events. Returns an idempotent unsubscribe.
     */
    subscribeLayerMove(listener: (event: LayerInteractionEvent) => void): () => void;
    /**
     * Subscribe to high-level layer resize gestures (edge/corner drags on the topmost hovered layer whose outline has
     * `resizeCursor: true`; layers without it classify every hit as `body`). Same phase/slop/single-pointer/capture/
     * cancel rules and no-mutation guarantee as {@link subscribeLayerMove}; locked-dimension layers propose a square
     * `size` box. Returns an idempotent unsubscribe.
     */
    subscribeLayerResize(listener: (event: LayerInteractionEvent) => void): () => void;
    /**
     * Subscribe to outline geometry changes. The listener is called immediately with the current snapshot, then after
     * frames/config changes only when the snapshot actually changes (including becoming empty when the last outline is
     * removed or a layer is hidden). Returns an idempotent unsubscribe function. Consumers can skip all overlay DOM
     * and work while the initial snapshot is empty and no listener call updates it.
     */
    subscribeOutlines(listener: (outlines: LayerOutlineGeometry[]) => void): () => void;
    /** Live layer ids in ascending effective `orderId` order (ties by registration sequence), including hidden layers. */
    get layerIds(): string[];
    /** Whether the internal animation loop is currently scheduled/running. */
    get isRunning(): boolean;
    /**
     * Sync pixel ratio, renderer drawing buffer and camera bounds to the canvas's CSS layout size in place, without
     * replacing the renderer or canvas. Width/height fall back to the canvas attributes (or `300x150` when
     * zero/detached). No-ops when size and pixel ratio are unchanged (avoiding a drawing-buffer reset); when they
     * change and a frame was already rendered, immediately redraws at the new size before returning so the resized
     * buffer is never presented blank or cleared. No-op after disposal. Normally called automatically by the
     * `ResizeObserver`.
     */
    resize(): void;
    /**
     * Replace the 3D view configuration, normalized over defaults (`enabled` defaults `false`, yaw `-20`, pitch `28`,
     * zoom `1`, `rotate`/`zoomControl` `true`, `rotateButton` `'primary'`). Applies the enabled state and camera
     * geometry, refits the active camera and layer depth offsets, updates the canvas cursor/touch-action, emits
     * projected outlines and redraws synchronously when a frame was already rendered. Disabling restores the exact
     * flat 2D camera and `z = 0` (pixel-identical). No-op after {@link dispose}.
     */
    setView3D(input: boolean | View3DOptions): void;
    /**
     * Orbit the 3D camera by adding delta yaw/pitch degrees (finite values only): yaw wraps to `(-180, 180]`, pitch
     * clamps to `-85..85`, the camera refits and already-rendered scenes redraw synchronously with updated outlines.
     * No-op after disposal or for non-finite deltas.
     */
    rotateView(deltaYaw: number, deltaPitch: number): void;
    /**
     * Multiply the 3D orthographic zoom by a positive finite factor, clamped to `0.25..4`, refitting the camera and
     * redrawing already-rendered scenes synchronously with updated outlines. No-op after disposal or for non-positive
     * / non-finite factors.
     */
    zoomView(factor: number): void;
    /**
     * Start the single `requestAnimationFrame` loop. No-op when already running or disposed. Resets the scene time
     * origin and frame delta timer so `frame.time` restarts from zero.
     */
    start(): void;
    /**
     * Stop scheduling frames and cancel any pending animation frame. The last frame's time is kept, so restarting
     * via {@link start} resets scene time; layers, GPU resources and the analyzer are left intact.
     */
    stop(): void;
    /**
     * Create and mount a layer from `config.type`. Generates a unique id (`<type>-<n>` unless `config.id` is free),
     * resolves layer-owned params/paint/view schemas and any shared spectrum view, calls the definition's
     * `create(context)` and requires its `object` to be a traversable three.js `Object3D` (otherwise disposes it and
     * throws). Registers `config.reactions` and returns a {@link LayerHandle}. Throws after disposal or for an
     * unknown layer type. `config.orderId` sets the layer's finite numeric draw-order key (lower draws earlier);
     * omitted/`undefined` assigns the scene-local registration sequence (monotonically increasing from `0`, never
     * reused after removal). Invalid runtime values are ignored (falling back to the default) and reported once
     * through the scene error path with the layer id. The initial transform/effects/visible config is applied to the
     * live layer; later config changes go through `handle.setConfig`.
     */
    addLayer(config: LayerConfig): LayerHandle;
    /**
     * Remove a layer by id (no-op if absent): deletes its reactions, calls the layer instance's `dispose()` (errors
     * are routed through `onError`), disposes any effect render target/material, releases its analyzer spectrum view
     * and detaches the rig from the scene. Remaining layers keep their own `orderId` and registration sequence.
     */
    removeLayer(id: string): void;
    /**
     * Attach a multi-signal {@link Reaction} targeting a layer's transform, effects, resolved paint or resolved params
     * numeric leaf. Each signal entry maps independently (optional `input` bounds defaulting to `[0, 1]` →
     * attack/release follower → `curve` defaulting to linear → optional `output` pair defaulting to `[0, 1]`), the
     * reaction's `compose` folds the mapped outputs, and its `mode`
     * combines the composed value with the layer's base value. The reaction, its parsed target, per-entry states and
     * raw-value buffer are snapshotted once at add so later in-place mutation of the caller's arrays or entries is not
     * observed; an empty `signals` array still registers normally but is inert during frame resolution. Assigns a
     * unique id (`reaction-<n>` unless provided) and returns an unsubscribe function that removes the reaction only if
     * it is still the same entry. Throws for an unknown layer id.
     */
    addReaction(layerId: string, reaction: Reaction): () => void;
    /** Remove a reaction by id; no-op when the id is unknown. */
    removeReaction(id: string): void;
    /**
     * Render one frame at wall-clock time `now` in seconds (defaults to `performance.now() / 1000`). Public so tests
     * and host loops can step deterministically; no-op after disposal. Computes clamped `dt` (0..0.25 s) and scene
     * `time` (`now - start`), pulls the analyzer, skips invisible layers, solves each visible layer's reactions and
     * update hook (isolating per-layer errors through `onError`), renders visible layers strictly in ascending
     * effective `orderId` order (ties by registration sequence; no type/role or `z` sorting), renders layers with
     * active blur/hue/brightness/saturation effects into lazy per-layer targets and composites them in the main
     * scene, and updates smoothed {@link frameStats}. When 3D is enabled, visible layers and their composites receive
     * sorted visible-index depth offsets and the tilted/zoomed camera refits to the stack. `drawMs` is measured with an internal wall clock around the frame work and is independent
     * of the caller-supplied `now`, which only drives scene `time`/`dt` and the analyzer pull. When called
     * externally, rendering errors propagate unless routed through the internal animation loop's catch-all.
     */
    frame(now?: number): void;
    /**
     * Stop and tear down the scene permanently: stop frames, disconnect the resize observer, remove canvas context
     * listeners, remove and dispose every layer and effect target, clear reactions, dispose the composite geometry and
     * renderer, and call `renderer.forceContextLoss()`. The shared analyzer and canvas are not disposed here. Idempotent;
     * the scene cannot be restarted afterwards.
     */
    dispose(): void;
}
