# three.js and WebGL rendering

Applies to the three.js rendering engine in `src/lib/render`, the scene/layer Svelte components and demo WebGL pages.

## Upstream guidance

No suitable upstream agent skill is published for three.js. This is the local convention for three.js peer packaging,
WebGL context lifecycle and limits, scene/layer composition, data textures, per-layer effects, 2D helpers and tests.
Follow the installed three.js release and `@types/three` for API details.

## House rules

- `three` (`^0.187.0`) is a peer dependency and a dev dependency; `@types/three` matches it in dev dependencies. Never
  bundle three.js into a library entry. Threlte is not a dependency; if that changes it must be an explicit decision.
- The pure analyzer, view, signal, reaction, color/palette, trigger and beat-lock helpers live in `src/lib/core` with
  no three.js imports. Layering nodes, materials, data/ramp textures, media clock and effects live in
  `src/lib/render`. `src/lib/index.ts` re-exports the public core and render API.
- One `WebGLRenderer` and one canvas per scene instance by default. Do not create a renderer per layer or per card.
  Share the analyzer frame and other CPU-side data; do not share three.js materials, geometries or textures between
  different renderers.
- Own the scene lifecycle: `ResizeObserver`, device-pixel-ratio sizing, one animation loop per scene, stopping on
  unmount. Dispose geometries, materials, textures, render targets and the renderer, and call
  `renderer.forceContextLoss()` when releasing a scene context. Handle context loss by pausing/rebuilding instead of
  freezing.
- Resize in place without recreating the renderer or canvas. three.js resets the canvas drawing buffer on every
  `setSize`/`setPixelRatio` call, so update them only when CSS size or device pixel ratio actually changed, skip no-op
  `ResizeObserver` notifications, and redraw synchronously with the last frame timestamp after a real change to avoid
  presenting a blank or black frame while layout animates.
- Browsers cap live WebGL contexts at roughly 8 to 16 (commonly 16 in Chrome) and drop the oldest context past the
  cap. Keep scenes few, expose context counts in development diagnostics, and prefer a single renderer with viewports
  when a page later needs many independent views.
- The engine owns the one frame loop, clock, size and transform rig. A layer owns its `Object3D`, geometry/materials,
  optional layer-owned `params`/`paint`/`view` schemas and update hook. Position relative to anchors, offset, scale,
  rotation, mirroring, opacity and blend are applied generically by the engine, never reimplemented per layer. Anchors are engine-wide fractional canvas boxes (whole canvas, full-width half-height edge rows, full-height
  half-width edge columns, quarter corners, center middle-half box and edge-centre middle-column/row boxes);
  layers never reinterpret anchor names or derive anchor boxes from their content. Definitions (schema,
  defaults/validators/resolvers, anchors, cost, paint/view options, optional `data.spectrum` request) stay separate
  from browser implementations.
- Drive visuals from data textures and shader uniforms: upload band/history data as small `DataTexture`s once per view
  per frame and sample/deform in shaders or instanced meshes. Do not rebuild geometry per bar or per frame. Color
  values (`ColorInput = string | Color | Gradient`) resolve through the pure core color model to a ramp/LUT; render
  helpers (`createRampTexture`, `RAMP_GLSL`, `DATA_GLSL`, `createShaderMaterial`, frame uniforms) are opt-in per
  shader. Presets are importable objects, not palette-name lookups, and there is no global paint token or mode/direction
  union.
- Pure helper modules own deterministic math: color resolution (`src/lib/core/paint.ts`), trigger detection
  (`src/lib/core/trigger.ts`), beat-lock/sweep planning (`src/lib/core/beat-lock.ts`), waveform ring/read helpers
  (`src/lib/core/waveform.ts`), tick/grid layout (`src/lib/render/ticks.ts`, `src/lib/render/grid.ts`),
  peak-envelope resampling (`src/lib/render/layers/lookahead-resample.ts`), image/cover fit and stereo-meter mapping
  (`src/lib/render/layers/image-fit.ts`, `src/lib/render/layers/cover.ts`,
  `src/lib/render/layers/spatial-helpers.ts`), level-meter conversion/smoothing and shape corner clamping
  (`src/lib/render/layers/level-helpers.ts`, `src/lib/render/layers/shape-helpers.ts`), text wrapping/layout
  (`src/lib/render/layers/text-layout.ts`) and the smoothed playback clock
  (`src/lib/render/media-clock.ts`). Unit-test these rather than duplicating resampling/AA/trigger math in shaders or
  components; media-element playhead jitter belongs in the shared smoothed clock, not per-layer extrapolation.
- Per-layer effects (blur, generic hue, additive brightness, Rec.709 luma saturation) use a lazy per-layer
  `WebGLRenderTarget` and a composite shader that also applies opacity/blend/transform. Allocate targets/materials on
  first active effect, retain them for reuse while the layer lives even when effects deactivate, and dispose them on
  layer removal or scene disposal. Global post-processing is reserved for scene-wide looks; avoid an always-on render
  target per layer. Pure colour effects prefer ramp/texture uniforms over a post pass.
- 2D-style content: dynamic curves, scopes, rings and bars use shader geometry, triangle strips or instancing; thick
  lines use triangle-strip quads or `Line2`/`LineMaterial`, not core `Line` line width. Axes, grids and labels render
  into a cached high-DPI `CanvasTexture` and rebuild only when size/configuration/resolved paint keys change (include
  all paint colors/opacity and view range in the key). User text follows the same cached-canvas pattern: keep a white
  glyph mask keyed on box size, DPR, content, typography and alignment, tint it through the resolved foreground ramp in
  the shader so paint color/gradient/opacity updates do not repaint the canvas, and dispose the canvas texture,
  material and geometry with the layer. No DOM/SVG visual overlays where the single-canvas contract matters. The
  allowed exceptions live in the `<Scene>` wrapper, not layer rendering: the non-interactive `aria-hidden` SVG
  outline layer driven by engine-resolved `getOutlines()`/`subscribeOutlines()` geometry (pure projected-corner paths in
  `src/lib/core/outline.ts`, visible in flat and 3D; 3D also appends muted scene-bounds paths per visible outlined
  layer, flat omits them), the `<Scene debug>` stats panel (inline SVG chrome only; no
  Lucide/icon package in `src/lib/**`) and one inert hidden `<span class="kymo-layer-anchor" hidden
aria-hidden="true">` per mounted `<Layer>` used only as the document-position signal for Svelte order (no layout,
  pointer, focus or a11y role). The overlay exceptions use CSS above the canvas (outline below debug) and must never
  capture pointer events or alter layer rendering.
  `Scene.getStats()` is the debug data seam: frame stats remain wall-clock draw-time-smoothed (`fps = 1000 / drawMs`)
  and renderer counters/string come from `WebGLRenderer.info` and `WEBGL_debug_renderer_info`; the panel polls it at
  `DEBUG_REFRESH_MS` (250 ms) instead of per-frame DOM writes. `DebugOptions.layers3D` (default true) controls the
  expanded `.kymo-debug-layers` toggle (`aria-label`/`title` `3D layers view`, `aria-pressed`) persisted under
  `DEBUG_LAYERS_3D_STORAGE_KEY = 'kymo.debug.layers3d'` with defensive in-memory fallback; with the button enabled
  effective 3D requires button-on + panel mounted/expanded (`debug` off/collapse disables without clearing storage);
  with `layers3D: false` or no debug prop, `<Scene view3d>` enabled drives 3D manually. Outlines stay visible in 3D and
  muted scene-bounds outlines appear only while effective 3D is enabled.
- Media cover images load as textures through a stale-load token, clip within the layer's own geometry, use
  aspect-preserving fit (`cover`/`contain`/`fill`/`none` in the standalone `image` layer, cover fit in radial), and
  dispose superseded/failed textures and detach their image sources instead of leaking; report load failures once
  through the layer error path. The general image layer uses `crossOrigin = 'anonymous'` for non-`data:`/`blob:` URLs,
  renders empty `src` cleanly, treats `blob:` URLs as caller-owned (never revoking them), and keeps its rounded-corner,
  border and outside drop-shadow rendering in its own shader on a padded quad inside the engine transform rig.
- The built-in video layer uses a hidden muted looping inline `<video>` with `crossOrigin="anonymous"` and a
  `VideoTexture` on a background mesh so shaders can distort it. Treat the video URL as an optional editable `src`
  string param: trim it and normalize omitted/blank/non-string input to `''` so an empty `src` renders the procedural
  fallback without
  creating a video element or reporting an error. Sync uploads with `requestVideoFrameCallback` when available,
  falling back to per-frame `readyState >= 2` updates, respect same-origin/CORS, and leave fetching/transcoding to the
  application. Report a video load error once through the layer error path while keeping the procedural fallback
  rendering. Do not filter the whole canvas with CSS for a per-layer effect.
- Draw order is strictly ascending effective `orderId` (ties by ascending registration sequence) for every layer
  type, blend mode, effect composite and material; there is no transform `z` (removed from
  `Transform`/`ResolvedTransform`/`DEFAULT_TRANSFORM`/`resolveTransform` and `transform:z` reactions; unknown runtime
  `z` ignored) and no type/role/id sorting. `OrderId = number` (finite numbers; negative/decimal valid, strings
  rejected) lives on `LayerConfig`/`LayerConfigPatch`, `Scene.addLayer` and `LayerHandle.setConfig({ orderId })`
  (in-place, same-value no-op, `undefined` unchanged, invalid runtime values ignored and reported once per layer via
  the scene error path with layer id; never throw from frames). Omitted add assigns the scene-local registration
  sequence from `0` never reused after removal; remove/re-add appends by default or returns to an explicit numeric
  slot. `Scene.frame()` solves/updates and renders visible layers in sorted order; every rig/composite is forced
  transparent and leaf renderables in the layer rig get
  `renderOrder = (index + 1) * LAYER_RENDER_ORDER_STRIDE + clamp(userData.localOrder, 0, 999)`
  (`LAYER_RENDER_ORDER_STRIDE = 1000`, `LAYER_LOCAL_ORDER_MAX = 999`, hidden layers skipped), with effect composite
  meshes sharing their layer's base order. Every `Group` in the rig (the rig itself and layer-owned groups) must stay
  at `renderOrder = 0`: three.js reads ancestor `Group.renderOrder` into each render item's primary `groupOrder` sort
  key, so a non-zero group order outranks `renderOrder` and sorts direct layer rigs relative to effect composites
  (direct scene children with `groupOrder = 0`) regardless of layer `orderId`. Pure `applyLayerRenderOrder` in
  `src/lib/render/render-order.ts` enforces that invariant; `layerIds`, outlines/subscriptions, debug 3D depth and
  redraws follow the same cached sorted helper. There is no public list-permutation reorder method; patch `orderId` or
  add with an explicit value. Video and multiple Videos are ordinary ordered layers (the backdrop role and automatic
  replacement are retired; legacy runtime `role` is ignored/dropped).
- The 3D view (`src/lib/render/view3d.ts`; `Scene.view3D`/`setView3D`/`rotateView`/`zoomView`, default enabled
  `false`, yaw `-20` camera-left, pitch `28`, zoom `1` clamped `0.25..4`, `rotate`/`zoomControl` default `true`,
  `rotateButton` `primary`/`middle`/`secondary` -> DOM 0/1/2) tilts/refits the orthographic camera with zoom scaling
  bounds around the center and offsets visible rigs plus effect composites in world z by sorted visible index
  (`spacing = min(0.24 * min(W,H), 1.1 * min(W,H) / (count - 1))`, centered on 0) while preserving render order;
  effect targets render flat with a dedicated 2D camera so only the composite mesh carries depth. Turning it off
  restores the exact flat camera (`position (0,0,1000)`, identity rotation, `0..W` × `0..H`, near `0.1`, far `5000`)
  and `z = 0` so normal 2D output is pixel-identical; resizing refits the 3D camera. The engine owns canvas pointer
  and `passive: false` wheel listeners (removed on dispose): drag orbit on the configured button with pointer capture,
  wheel zoom `exp(-deltaY * 0.0015)` and preventDefault only when enabled with `zoomControl`, cursors
  `grabbing`/`grab`/`zoom-in`/`default` and `touch-action: none` while enabled with controls. Outlines remain visible
  and project through the 3D camera at each layer's depth.
- Pointer picking is engine-owned: `Scene.hitTestAll(x,y)` returns visible layers whose projected box quads contain
  scene CSS `(x,y)` topmost first (reverse draw order, ties by higher registration sequence; pure convex-quad/affine
  helpers in `src/lib/render/view3d.ts`), `hitTest(x,y)` returns the topmost hit or `null`, and `subscribeLayerPointer`
  emits pointer down/move/up/enter/leave (misses included with `layer: null`, `hits: []`; `pointercancel` as
  `pointerup`; hover leave-before-enter; canvas leave clears hover) in both flat and 3D. `<Scene>` forwards optional
  pointer callback props; hit metadata includes projected corners, local CSS px and `0..1` `u`/`v`. Keep this
  projection/hit path reusable for future layer-edge drag, move/resize and absolute-pixel positioning; do not bake
  hit logic into individual layers.
- Blend modes are limited to the engine-supported `normal`, `add`, `multiply` and `screen` modes; unknown runtime
  values fall back to `normal`. Do not declare unimplemented blend names in public types. `normal`/`add` use three's
  standard modes; `multiply` and `screen` use `THREE.CustomBlending` with explicit RGB and alpha factors on
  straight-alpha materials (never `THREE.MultiplyBlending`, which three only supports with `premultipliedAlpha = true`
  and otherwise logs WebGL state errors and renders like normal). Pixel tests cover all four modes with no console
  errors.
- Tests: pure transform/view/effect math with injected time and plain data under `bun test --isolate`; real WebGL smoke
  tests through Playwright on the demo routes. Do not simulate WebGL in jsdom. Measure frame work with `mitata` once
  render code exists.
