# Layer manipulation and positioning

This is an active **pre-specification** for the next round after Kymo `f9a66b6` and QDD `dfabd9f`. It is **not
implemented**. It is rewriteable working material: the goal is to lay out the design space, options, trade-offs and
open questions for Emma, not to settle the positioning refactor or the public API yet. Everything under "Proposed" and
"Recommended" is a proposal for review; the open questions at the end are the decisions needed before implementation.

## Problem and desired outcome

Kymo now exposes projected layer outlines, flat and 3D hit-testing (`Scene.hitTest` / `hitTestAll`) and canvas pointer
events (`subscribeLayerPointer`, `<Scene>` `onlayerpointer*`), and QDD uses them for hover and click-to-open hints in
its visuals sidebar. The next step is direct manipulation of a layer on the canvas:

- drag a layer body to move it, drag an edge or corner to resize it, in both the flat view and the 3D view;
- make the feedback coherent with hover and selection, hit zones, cursors and the 3D camera's own drag gesture;
- replace the current anchor + offset + scale placement model with a model that can also express absolute pixel
  position, size and/or scale, without making 3D, reactions or QDD presets ambiguous;
- keep Kymo the engine and QDD a consumer: Kymo should provide the clean geometry/gesture seams, while QDD owns its
  document, settings UI, preset migration, history and sidebar flow.

The outcome should let a host such as QDD drag a layer on the stage to reposition it and resize it from its edges or
corners, while keeping the layer's document as the single source of truth and keeping 3D camera orbit usable without
fighting the same pointer gesture.

## Scope and non-goals

In scope for this pre-specification:

- Evidence from Kymo `f9a66b6` and QDD `dfabd9f` that bounds the problem.
- Design space for gesture ownership, live preview/commit, pointer capture, flat/3D drag and resize math, handle
  visuals, constraints and the 3D camera button policy.
- Candidate positioning models (anchor/offset/scale versus absolute box and unit choices), migration and QDD impact.
- A tentative direction, acceptance criteria for a later implementation, and open questions for Emma.

Not in scope for this document:

- Implementing any engine, Svelte, demo, test or QDD change, or changing `dist/`.
- Deciding the positioning model, public names, or whether anchors survive. Those are open questions.
- A multi-layer selection model, grouping, rotation handles, skew, 3D rotation axes, keyframes, snapping engines or
  undo/redo implementation. They may be mentioned as extension points only.
- Changing existing pointer event payloads or 3D defaults in this spec commit.

## Evidence in current code

### Kymo at `f9a66b6`

**Transform model** (`src/lib/core/transform.ts`). `ANCHORS` has fourteen fractional canvas-box presets (`fill`,
corners, full rows/columns, `center`, edge centres). `Transform` fields are `anchor`, `offset` (fractions of canvas,
positive y is up), `scale` (number or `{ x, y }`, clamp `0.05..8`), `rotation` (degrees, positive clockwise around
the box centre), `mirror`, `opacity` (`0..1`) and `blend`. `DEFAULT_TRANSFORM` is `fill`, zero offset, scale `{ x: 1,
y: 1 }`, rotation `0`, no mirror, opacity `1`, `normal`.

`resolveTransform(transform, { width, height })` returns `ResolvedTransform`: anchor, unrotated/unmirrored top-left
`x`/`y` in CSS pixels (y down), `width`/`height` (scaled, positive), `centerX`/`centerY` (pixel centre clamped inside
the canvas), `rotation`, `mirrorX`/`mirrorY`, signed `scaleX`/`scaleY` (sign folds mirror), `opacity` and `blend`.
The box maths is: `scaledWidth = preset.width * scaleX`, `scaledHeight = preset.height * scaleY`; `centerXFrac =
clamp(preset.x + preset.width / 2 + offsetX, 0, 1)` and `centerYFrac = clamp(preset.y + preset.height / 2 - offsetY,
0, 1)`; then pixels are derived from the centre and scaled size. The API's offset y is up while canvas/resolved y is
down. The centre is always clamped inside the canvas, so a layer cannot have its centre dragged fully off-canvas even
though its box can extend outside. Anchor presets couple position and size: `center` means the middle 50% box, so a
layer's size always depends on the chosen preset and scale multiplier.

**Layer config, reactions and rendering** (`src/lib/core/layer.ts`, `src/lib/render/scene.ts`). `LayerConfig` /
`LayerConfigPatch` accept `transform?: Transform`; `Scene.addLayer` and `LayerHandle.setConfig` clone/normalize it per
frame/render. `#solveLayer` starts from the layer's base transform, copies offset/scale/rotation/opacity/mirror/anchor
into a mutable state, applies registered reactions in insertion order, rebuilds a `Transform` and calls
`resolveTransform` with the current scene width/height. `transform:scale` sets both `scaleX`/`scaleY`, `scale.x`/`.
scale.y` set one axis, `transform:x` / `transform:y` mutate `offsetX`/`offsetY` (canvas fractions today), `rotation`
mutates `rotation`, `opacity` clamps after each reaction. The render rig gets `position = (centerX, height - centerY,
depthZ)`, `scale = (width * mirror sign, height * mirror sign, 1)`, `rotation.z = -rotation`. `ResolvedTransform` is
also passed to layer `update(frame)` as `frame.transform`, with `frame.width`, `frame.height` and `frame.aspect`.
`<Layer>` accepts `transform?: Transform`; a provided prop replaces the live transform and omitted fields reset to
defaults, so QDD's reactive document is currently the authority for placement.

**3D configuration and camera** (`src/lib/render/view3d.ts`, `src/lib/render/scene.ts`). `View3DOptions` has
`enabled` (default `false`), `angle` (`yaw` default `-20`, `pitch` default `28`), `zoom` default `1` clamped
`0.25..4`, `rotate` default `true`, `zoomControl` default `true` and `rotateButton` (`primary`/`middle`/`secondary`,
default `primary`, mapped to DOM buttons `0`/`1`/`2`). `ResolvedView3D` is exposed by `Scene.view3D`;
`setView3D`, `rotateView` and `zoomView` update it live. In 3D, the orthographic camera orbits around the canvas
centre, the layer rigs and effect composites are offset in world z by sorted visible index
(`#layerDepthZ` / `#layerDepthSpacing`), and disabling restores the exact flat camera and `z = 0`. `setView3D` ends an
active rotate drag when the view is disabled or `rotateButton` changes.

**Hit-testing and pointer events** (`src/lib/render/view3d.ts`, `src/lib/render/scene.ts`). `hitTestAll(x, y)` checks
visible layers in reverse draw order (topmost first; equal `orderId` uses higher registration sequence first), tests
the projected box quad with `pointInConvexQuad`, solves `u`/`v` with `quadLocalCoordinates`, clamps them to `0..1`,
and returns `LayerHit { id, type, orderId, corners, localX, localY, u, v, width, height }`. `corners` are projected
TL/TR/BR/BL scene CSS pixels (rotated 2D box corners in flat mode; orthographic projection at the layer's depth in
3D); `localX`/`localY` are CSS pixels from the box's top-left; `width`/`height` are the resolved box CSS pixels.
`hitTest` returns the first hit or `null`. Hidden layers are excluded; the hit region is the transformed box quad, not
the layer's painted pixels or content alpha.

`Scene.subscribeLayerPointer` emits `LayerPointerEvent` for `pointerdown`, `pointermove`, `pointerup`,
`pointerenter`, `pointerleave`; `pointercancel` is emitted as `pointerup`. The payload includes topmost `layer` (or
`null` on a miss), full topmost-first `hits`, scene CSS `x`/`y`, `clientX`/`clientY`, `pointerId`, `pointerType`,
`button`, `buttons`, shift/ctrl/alt/meta flags and `originalEvent`. Hover identity changes emit `pointerleave` before
`pointerenter`; leaving the canvas emits `pointerleave` with `hits: []`. `<Scene>` forwards these through
`onlayerpointerdown`, `onlayerpointermove`, `onlayerpointerup`, `onlayerpointerenter` and
`onlayerpointerleave`. The engine owns canvas listeners and removes them on dispose.

The camera drag currently starts on any `pointerdown` matching `rotateButton` when `view3D.enabled && view3D.rotate`
and no drag is active, **even when the pointer is over a layer**: pointer listeners are emitted first, then the
engine captures the pointer on the canvas and pans by `0.3` degrees CSS pixel per drag delta on `pointermove`. There
is no layer manipulation gesture, no hit-region classification beyond the hit stack, and no way for a consumer to
claim the press before the camera starts. Wheel zoom (`exp(-deltaY * 0.0015)`) and `preventDefault` apply only when
3D is enabled and `zoomControl` is true. The engine sets canvas cursor to `grabbing` during a camera drag, otherwise
`default` in flat mode, `grab` when 3D `rotate`, `zoom-in` when only 3D `zoomControl`, else `default`; canvas
`touch-action` is `none` while 3D is enabled with either control.

**Outlines and overlay** (`src/lib/core/outline.ts`, `src/lib/svelte/Scene.svelte`). `OutlineOptions` has `color`
(`ColorInput`, gradients sampled at midpoint), `thickness` clamped `1..16` CSS px and `style` of `solid`, `dotted`
or `corners`. `Scene.getOutlines()`/`subscribeOutlines` emit `LayerOutlineGeometry` for visible outlined layers in
draw order: `layerId`, `type`, `centerX`, `centerY`, `width`, `height`, `rotation`, projected TL/TR/BR/BL `corners`,
`style`, `thickness`, `color`. `buildOutlinePrimitive(s)` creates absolute-coordinate SVG paths with no transform
attribute: a closed quad for `solid`/`dotted`, four edge-aligned L brackets for `corners` (arm length
`clamp(thickness * 4, 8, 24)` capped at half the adjacent edge), dashed dots for `dotted`. `<Scene>` renders one
`aria-hidden` SVG `.kymo-outline-overlay` with `pointer-events: none`, `z-index: 3`, above the canvas and below the
debug panel (`z-index: 5`), in both flat and 3D views. It carries no handles, hit regions or pointer listeners; the
snapshot key includes projected corners, so orbit/zoom/resize updates are emitted.

**Svelte and package surfaces** (`src/lib/svelte/types.ts`, `src/lib/svelte/index.ts`, `package.json`). `<Layer>` /
wrappers accept `transform` and `outline`; `<Scene>` accepts `view3d`, `debug` and the five pointer callbacks. Exports
include `LayerHit`, `LayerPoint`, `LayerPointerEvent`, `LayerPointerEventType`, `ResolvedView3D`, `View3DOptions`,
`View3DRotateButton`, outline types and `VIEW3D_*` constants/helpers from `kymo/svelte`; `Transform`,
`ResolvedTransform`, `ANCHORS`, `presetBox`, `resolveTransform`, `normalizeOutline` and `buildOutlinePrimitive(s)` are
available from the root entry. There is no manipulation prop, helper or event today. `dist/` is tracked and must be
rebuilt with library source changes when an implementation lands.

### QDD at `dfabd9f`

QDD's visuals stage (`visual-stage.svelte`) renders Kymo `<Scene>` with `debug={stageDebugOptions(sidebarOpen,
navbarHeight)}`, maps its v2 visual document layers into keyed `<Layer>` components in document order, passes
`transform={layer.transform}` and `outline={layerOutline(layer.id, outlineState)}`, and wires
`onlayerpointermove`, `onlayerpointerenter`, `onlayerpointerleave`, `onlayerpointerdown` and `onlayerpointerup`.
`canvasPress: CanvasLayerPress | null` is a plain local variable across pointer moves; hover/down/up handlers return
early while `sidebarOpen` is false. `stageDebugOptions` returns `false` when the sidebar is closed and otherwise an
options object without `layers3D`; Kymo's default therefore puts `<Scene>` in debug-button mode A, where the debug
panel's 3D button and panel-open state govern runtime 3D. QDD does not pass a `view3d` prop to `<Scene>` today, so
3D orbit on the QDD stage is currently enabled only through that debug button, with Kymo's default `rotateButton:
'primary'`.

QDD's canvas interaction seam is QDD's playback/visual `canvas-interaction.ts`:

- `CANVAS_CLICK_SLOP = 5` CSS pixels of pointer travel still treated as a click rather than a drag.
- `CanvasLayerPress = { pointerId, layerId, x, y }`, created by `layerPressFrom(event)` only for a primary-button
  (`button === 0`) `pointerdown` with a non-null `event.layer`. It does not keep `type`, `orderId`, `corners`,
  `localX`/`localY`, `u`/`v`, `width`/`height`, or whether the press was on a body or an edge/corner handle. This is
  the first concrete gap for drag and resize: the press record must carry the hit geometry (or a derived hit region)
  for the gesture to compute a move or resize.
- `layerClickFrom(press, event)` returns the layer id only for a `pointerup` with the same `pointerId`, a non-null
  layer with the same id, and pointer travel `<= CANVAS_CLICK_SLOP` from the press point; it rejects drags/releases
  off the layer/other pointers/non-up events. The press is not consumed by it (its comment explicitly names a future
  drag/resize pass as the same record's consumer), so this module is the natural seam for a
  idle/hover/pressed/moving/resizing state machine.
- `hoveredLayerId(event)` reads `event.layer?.id ?? null`; `LayerOpenRequest = { layerId, token }` is the one-shot
  canvas-to-sidebar request whose token retriggers duplicate ids.

The route page (QDD's stage route `+page.svelte`) derives `sidebarOpen = panel === 'visuals'`, holds
`hoveredLayerId`, `selectedLayerId` and `layerOpenRequest`, clears hover when the sidebar closes, ignores canvas
clicks for playback/fullscreen while `sidebarOpen` is true, and turns a canvas selection into
`layerOpenRequest = { layerId, token++ }`. The visual rack (`visual-rack/index.svelte` and `layers-view.svelte`)
consumes that token, switches to the Layers tab (with an unsaved-JSON discard guard while Settings is dirty), opens
that layer's page and clears the selected layer when navigating back or leaving the Layers tab. The sidebar's
`onhover` / `onselect` callbacks feed the outline state back into the stage. `layerOutline` in QDD
QDD's playback/visual `outline.ts` returns `false` when the sidebar is closed; otherwise selected wins with white
(`#ffffff`) dotted thickness `4`, and a hovered layer uses the live cover accent (fallback `#fafafa`) in corner
brackets (`corners`) thickness `2`; another hovered layer still gets its weaker preview when a different layer is
selected. Selection and hover currently have no handle treatment, so a resize-handle design must add or coordinate
a third visual state without colliding with the selected dotted outline or hover corner brackets.

QDD's transform UI and serialization are the consumer impact to track:

- QDD's playback/visual `document.ts` owns visual document v2 (`VISUAL_DOCUMENT_VERSION = 2`). Its `transform`
  schema is a strict object mirroring Kymo's fields: `anchor` picklist from `ANCHORS`, `offset` `{ x?, y? }` with
  each value in `-1..1` (`OFFSET_LIMIT`), `scale` number or object in `0.05..8` (`SCALE_MIN..SCALE_MAX`), finite
  `rotation`, `mirror` boolean/object, opacity `0..1`, blend picklist. Strict writes (`parseVisualDocumentInput`)
  refuse unknown keys (including unknown transform keys) and invalid values; stored reads
  (`parseStoredVisualDocument`) clean unknown keys and fall back per field. Only version 2 is accepted; anything else
  reads as `null` and falls back to `defaultVisualDocument()` in memory. Legacy migrations already exist for cover/
  backdrop types, `beatPhase`, `transform.z`, layer `role` and retired paint styles, but not for a new placement
  model.
- QDD's playback/visual `preset.ts` defines the export preset `{ format: 'qdd.visual-preset', version: 2,
visuals }`; `readPreset` strictly validates both the wrapper and the inner document and accepts only version 2.
  QDD's `placement.ts` duplicates `ANCHORS`, the fractional preset boxes, `OFFSET_LIMIT`, `SCALE_MIN`
  and `SCALE_MAX` server-side for the v1 chain geometry and v2 document bounds; QDD's playback/visual
  `controls.ts` owns `newVisualLayer` and per-type default anchors (for example `next-up` starts at `bottomRight`), and
  the catalogue lists each type's supported `anchors`. Changing Kymo's placement model changes all of these plus the
  QDD kymo dependency test (`kymo-dependency.test.ts`) which imports `resolveTransform`, `Anchor`, `OutlineInput`,
  `LayerPointerEvent`, `View3DOptions` and related types.
- The Position drawer in QDD's `layer-config.svelte` (under layers/visual-rack) exposes Anchor, Blend,
  Offset X/Y (bounded by `OFFSET_LIMIT`, step `0.01`), Scale X/Y (`SCALE_MIN..SCALE_MAX`, step `0.01`), Rotation
  (`-360..360`, step `1`), Opacity (`0..1`, step `0.01`) and Mirror X/Y. Each setter omits default values from the
  stored transform and calls `replace({ transform: next })`; the rack saves through `playback.actions.saveChain(
'visual', { version: 2, layers })`. `ChainPersistence` (`persist.svelte.ts`) updates the session immediately and
  coalesces writes after `SETTLE_MS = 400`, so a drag that updates the document produces a stream of session edits
  with a settled write. There is no undo/redo stack in QDD's playback code today; any history for manipulation is
  net-new QDD work (or explicitly deferred).
- QDD e2e coverage lives in its visuals-stage.spec.ts, visuals-layers.spec.ts, visuals-rack.spec.ts and
  visuals-clipboard.spec.ts specs with shared helpers in visuals-support.ts; current tests cover outlines, selected vs
  hovered styles, debug panel/3D toggle persistence, position fields and preset/JSON round trips. Direct
  manipulation will need new e2e coverage rather than only pure helper tests.

## Layer manipulation design space

### Who owns gestures

| Option                                              | Shape                                                                                                                                                                                                                                                                         | Strengths                                                                                                                                                                                          | Costs and risks                                                                                                                                                                                                        |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Consumer-owned                                      | Host uses `LayerHit` / `LayerPointerEvent` plus exported pure Kymo helpers (hit region from corners/u/v, pure move/resize transforms, handle point helpers) and commits through `<Layer transform>` or `LayerHandle.setConfig`                                                | Smallest engine surface; host owns selection, sidebar and document; preserves QDD's current seam and styling freedom; no engine gesture state to reconcile with reactions                          | Every host repeats pointer capture, cancel, cursors, slop, 3D/camera arbitration and handle hit zones; 3D camera conflict is left to each host; handles need host-drawn DOM/SVG; easy for flat/3D behaviour to diverge |
| Engine-owned manipulation mode                      | `<Scene>` / `Scene` option enables manipulation; engine classifies body vs handles, owns active gesture, pointer capture, cursors, slop/threshold and emits start/change/end (and cancel) with layer hit/region and proposed transform                                        | One consistent flat/3D implementation; engine can suppress its own camera drag on claimed presses; testable pure core plus one browser path; handles and cursors match hit testing by construction | New public API and state machine; must integrate with controlled vs uncontrolled transforms, reactions, visibility/removal and Svelte reactivity; risk of over-coupling the engine to host UI                          |
| Hybrid engine gesture state with controlled commits | Engine owns press capture/classification/threshold/preview state and optional handle overlay, but never mutates the layer's stored config silently; it emits proposed changes (or applies an ephemeral preview transform) and the host commits via controlled props/callbacks | Best split for QDD: engine solves 3D/camera/cursor/capture consistently, host keeps document/presets/history; preview can be smooth without persisting every move                                  | More API concepts (enabled, selected layer, preview vs commit, cancel); must define what happens if the host rejects or delays a commit; extra engine state to reset on scene/layer changes                            |

A fourth variant, "engine mutates the layer directly inside a gesture", is effectively uncontrolled and contradicts
QDD's reactive `<Layer transform={layer.transform}>` source of truth: the next document update would overwrite the
gesture or the engine would overwrite the document. If engine-owned gestures are chosen, controlled commits (hybrid)
are cleaner than silent mutation.

### State, reactivity and commit model

Today `<Layer transform>` is declared by the host and replaces the live transform in place; `LayerHandle.setConfig`
is the imperative equivalent, and `Scene` resolves reactions over the base transform every frame. The single source
of truth must remain the host document if presets, undo and multi-consumer sync matter. Design choices:

- **Controlled transform**: each drag/resize step produces a new transform from the host or from an engine event and
  the host updates its state/prop. Simple, deterministic, serializable; a Svelte host can update local state per
  pointer move (session state is local, persistence is debounced), but a host that saves every move could thrash.
  The engine must not keep a second persistent transform that shadows the prop.
- **Uncontrolled transform**: engine owns the live transform, emits changes and exposes a readback. Smooth for
  simple consumers, but clashes with declarative `<Layer transform>`, reactions, presets and external changes;
  not recommended for the primary model.
- **Ephemeral preview + commit**: engine or host keeps a transient preview transform during `moving`/`resizing`
  and commits once on `pointerup` (or emits throttled changes plus a final commit). Preview needs a defined reset
  path on cancel, layer removal, scene rebuild, selection change or a competing prop update; the outline/hit test
  must follow the preview immediately. Useful if per-move document writes are too expensive or persistence must be
  one write per gesture.
- **Commit semantics**: start snapshot (base transform, hit geometry, pointer position), change deltas relative to
  the snapshot (avoid accumulation drift/clamps drifting across moves), and end with the final transform. A
  `cancel` path (Escape, `pointercancel`, lost capture, scene dispose, visibility change) should either restore the
  start snapshot or report the last committed state; decide explicitly rather than leaving partial edits.

Reactions add a wrinkle: the visible transform may be the base transform after reactions (`transform:x/y/scale/...`
in `#solveLayer`). Manipulation should edit the base transform, but hit geometry and resize visuals can reflect the
reacted transform. If a reaction drives scale or position, a drag changes the base while the reaction still adds its
value each frame; previews must use the same resolution path so what the user sees matches what is committed.

### Drag and resize math (flat and 3D)

The existing hit geometry (`LayerHit`) gives enough information for pure manipulation helpers:

- **Hit region**: classify a point against the hit quad's corners and local `u`/`v` (or `localX`/`localY`) with
  configurable screen-pixel handle radii for corners and edge midpoints, and body fallback. Corner IDs follow
  TL/TR/BR/BL through rotation and mirror; in 3D the projected quad may skew/foreshorten but remains the visible
  region. Degenerate/edge-on quads need a fallback (no resize or nearest edge) and very small boxes need a minimum
  hit separation.
- **Body move**: the pointer delta in scene CSS pixels must map to the chosen transform space. In flat mode there
  are two coherent options: move the box centre in canvas/world x/y (after accounting for the layer's rotation, the
  delta maps straight to canvas pixels and then to the placement model's units) or move along the layer's local
  rotated axes (drag feels aligned with the layer; rotated layers move diagonally on canvas). In 3D, a screen delta
  maps to canvas x/y through the inverse of the layer's projected plane (orthographic projection of a fixed-depth
  plane is affine, derivable from the projected corner basis) or equally to local axes; using the inverse projected
  basis keeps the pointer under the grabbed point, while world axes feel predictable. Clamps in the current model
  (`center` inside canvas) will stop motion at edges unless the positioning refactor widens or removes them.
- **Resize**: a corner drag moves two edges; an edge drag moves one. The natural semantics fix the opposite
  corner/edge (or centre as an option) and change width/height (in a box model) or scale (in the existing anchor +
  scale model, where the new size divides by the anchor box's fractional size). With rotation, compute in the
  layer's local box space (inverse-rotate the pointer around the fixed opposite point), not screen axes. With
  mirror, local axes are flipped: handle identity and drag sign must account for `mirrorX`/`mirrorY` so dragging the
  visually right edge outward always grows the visual box. Resizing around a fixed opposite corner/edge also moves
  the centre by half the size delta (or the full delta for one edge), which is why a box model with explicit
  position and size is simpler than inverting anchor + offset + scale.
- **3D resize**: projected lengths foreshorten with yaw/pitch and differ per axis; resizing in the layer's local
  plane before projection avoids inverting a possibly ill-conditioned projection. A practical method solves the new
  local size from the pointer's position in the layer plane (or the ratio along the projected edge basis) and keeps
  the opposite edge/corner fixed in world/canvas space. Edge-on quads (one axis nearly collapsed) should clamp or
  disable that axis; handle visuals stay constant screen px even as zoom changes. Propagation of depth/order and
  projection after each resize step must use the same camera/depth path as `hitTestAll` and `getOutlines`.
- **Rotation and mirror**: both currently pivot around the box centre; keep that pivot unless a future pivot option is
  decided. Resizing should preserve rotation and mirror flags, and a mirrored layer's scale sign remains hidden in
  `ResolvedTransform.scaleX/scaleY` while visual size stays positive.
- **Constraints**: optional minimum/maximum pixel or fraction size, aspect-ratio lock, snapping to canvas edges/
  centre/other layer edges, and off-canvas allowance each need a home. They can be pure helper options used by the
  host or engine options; clamping in `resolveTransform` (scale `.05..8`, centre in canvas) already exists and may
  fight drag expectations if unchanged.

### Click, slop, selection and pointer lifecycle

QDD's current click model treats travel `<= 5` CSS px as a selection click and anything larger as "not a click"
(today its comment says a drag or camera rotate, though the canvas only has selection until manipulation lands).
With direct manipulation, the same press must distinguish:

- click/select/open-layer-page (`pointerup` within slop on the same layer and pointer),
- drag onset (cross threshold, then move/resize until release),
- camera orbit when the press belongs to the camera (3D button policy below),
- empty-canvas press (clear selection or no-op; neither QDD playback click nor double-click fullscreen runs while the
  sidebar is open).

The 5 px threshold can stay CSS pixels in both flat and 3D and should be a named option/helper constant rather than
scattered; compare Euclidean distance from press to current pointer, and make drag begin only after crossing it so a
click never nudges a layer. Pointer capture during a move/resize keeps events coming when the pointer leaves the
canvas or crosses other layers; release happens on `pointerup`, `lostpointercapture`, `pointercancel`, Escape, or
scene/layer disposal. The engine currently emits `pointercancel` as `pointerup`; a manipulation API should expose a
distinct cancel/finish signal (or event property) so a cancelled gesture is not committed as a successful drag.
Multi-pointer and touch/pen need an explicit policy: one active pointer owns the gesture (ignore or cancel another);
`pointerType` is already in the payload; flat mode currently has no `touch-action` override, while 3D sets
`touch-action: none` when controls are enabled, so touch drags may be stolen by browser panning unless a host or
engine sets it. Touch lacks middle/secondary mouse buttons, which interacts with the 3D orbit policy.

### Handle visuals and hit zones

Options for drawing manipulation feedback:

- **Extend per-layer outline styling**: add a handle-bearing style or options to `OutlineOptions` (for example a
  selected outline with corner/edge handles or an explicit `handles` flag/geometry). Pros: one SVG overlay, one
  subscription, projected corners already drive it. Cons: `OutlineOptions` is currently a generic static decoration
  with only `solid`/`dotted`/`corners`; selection chrome and hover chrome are caller-controlled per layer, and
  coordinate styles need clear rules (does `corners` mean L brackets or resize handles?). QDD's selected dotted
  outline could collide with handles if handled poorly.
- **Separate manipulation overlay/geometry**: engine exposes handle geometry (projected handle centres, hit radii,
  edge midpoints) and/or a separate non-interactive overlay layer; hosts can draw handles in Kymo or their own DOM.
  Pros: clean separation of decoration from editing, no style collision with `OutlineOptions`; host CSS/theming
  freedom. Cons: another surface and another overlay/z-index contract; if the host draws DOM, it must align with
  projected coordinates and the engine's stacking.
- **Consumer-drawn DOM/CSS**: QDD positions handles in its own overlay using engine geometry. Most styling
  freedom and accessible DOM buttons are possible, but duplicates projection and pointer plumbing and must sit above
  the canvas yet below debug/sidebar chrome without intercepting unintended pointer events.

The existing outline overlay is `pointer-events: none`, `aria-hidden="true"`, z-index `3`, with debug panel `5`;
handle visuals should stay non-interactive (hit-testing from geometry, not DOM events) or use deliberate DOM controls
with accessible labels. Handles should be constant screen CSS pixels regardless of layer scale/3D zoom so they remain
usable; hit zones should be larger than the visual mark and touch targets larger still (for example a small visual
square/dot plus a larger invisible hit radius, exact sizes open). 3D handles project to the quad corners/edge
midpoints; edge-on or tiny projected quads need fallbacks, and handles must not be hidden by `overflow: hidden` when
they sit outside the scene edge. Selected vs hover states need a clear visual hierarchy (for example hover only
outlines, selected shows handles and outline, active drag feedback); keyboard focus/hover should not make handles
flicker. Because hit zones are geometric, hidden/occluded layers and topmost-first hits must stay consistent with
`hitTestAll`.

### Constraints, keyboard, accessibility and history

- **Constraints and snapping**: minimum/maximum size, aspect lock (Shift while resizing is a common modifier),
  canvas-edge/centre snapping and layer-to-layer alignment can be pure options; decide whether they are engine
  defaults, host-owned modifiers or deferred. Snapping needs tolerance in screen pixels so it feels constant across
  zoom/3D depth, and it should not fight QDD's document updates.
- **Keyboard and accessibility**: canvas drag is inherently pointer-oriented. QDD's sidebar numeric fields remain the
  accessible path; optional keyboard nudge/resize (arrows, Shift for larger steps, Escape to cancel) on a focused
  selected layer would be a later enhancement, not a prerequisite. Handles drawn in DOM could be accessible buttons,
  while SVG overlay handles are inert. Decide whether the spec commits to keyboard manipulation or explicitly leaves
  it to sidebar controls for the first pass.
- **Undo/redo**: Kymo has no history; QDD has no undo/redo stack today. History and gesture coalescing (one undo
  entry per drag, not per pointer move) belong to the host; Kymo should emit start/commit/cancel boundaries so a host
  can record one entry. If QDD wants undo now, it is separate work from the engine API.

## Positioning refactor design space

This section is deliberately **pre-specification**: it maps the shapes and trade-offs, not a final model. The
current model answers "which fractional canvas box preset, shifted by fractions, scaled relative to that preset";
the desired model must also express absolute pixel position, width/height and/or scale cleanly enough for direct
manipulation and QDD settings.

### Why the current model strains

- `anchor` couples position and size: selecting `center` is the middle 50% box, so changing a layer's size from a
  corner means converting pixels back into a preset-relative scale and compensating offset for the fixed opposite
  corner. Direct manipulation would need inverse maths through `presetBox` and `scale`.
- `offset` is a canvas fraction with y up, while `ResolvedTransform` and pointer coordinates are CSS pixels y down;
  absolute pixel placement would either be a second coordinate system in the same fields or require new fields.
- The centre is clamped inside the canvas, so a layer cannot be placed fully off-canvas and drag release at the edge
  behaves differently from absolute editors.
- `scale` is relative to the anchor preset's fractional box, not absolute size; `transform:scale` reactions multiply
  it, and `transform:x`/`transform:y` reactions shift canvas fractions. Any refactor must say what those reactions
  mean in the new model and what happens to existing presets/reactions.
- Fractions are responsive across canvas resizes while pixels are fixed; neither choice alone satisfies both
  "survives resolution changes" (QDD's v2 document comment and v1 geometry rationale) and "place exactly at 40 px,
  size 320 x 180 px".

### Candidate model shapes

Names, units, defaults and nesting below are illustrative and **not decided**. They are sketches to compare, not an
API proposal to implement as written.

**Option A: additive fields on `Transform`.** Keep `anchor`/`offset`/`scale` and add absolute position/size fields
that take precedence when present:

```ts
// Illustrative only; precedence and units are undecided.
type Transform = {
	anchor?: Anchor;
	offset?: { x?: number; y?: number };
	scale?: number | { x?: number; y?: number };
	position?: { x: number; y: number; unit?: 'px' | 'fraction' };
	size?: { width: number; height: number; unit?: 'px' | 'fraction' };
	rotation?: number;
	mirror?: boolean | { x?: boolean; y?: boolean };
	opacity?: number;
	blend?: BlendMode;
};
```

Strengths: additive for TypeScript consumers, old payloads keep working, easy initial migration, QDD can add fields
without a discriminated union. Costs: two placement stories coexist forever unless precedence rules are tight; a
layer can carry contradictory `anchor` + `offset` + `scale` + `position` + `size`; reactions targeting `x`/`y` and
`scale` need a rule for which representation they mutate; serialization grows a legacy/current shape mix; direct
manipulation still has to decide which fields it writes.

**Option B: discriminated placement mode.** Keep shared transform fields and make placement an explicit choice:

```ts
// Illustrative only; names and shape are undecided.
type TransformCommon = {
	rotation?: number;
	mirror?: boolean | { x?: boolean; y?: boolean };
	opacity?: number;
	blend?: BlendMode;
};
type AnchorPlacement = {
	placement?: 'anchor';
	anchor?: Anchor;
	offset?: { x?: number; y?: number };
	scale?: number | { x?: number; y?: number };
};
type BoxPlacement = {
	placement: 'box';
	box: { x: number; y: number; width: number; height: number; unit: 'px' | 'fraction' };
};
type Transform = TransformCommon & (AnchorPlacement | BoxPlacement);
```

Strengths: one unambiguous placement representation at runtime; validation can reject mixed fields; reactions and
docs can state behaviour per mode; box mode maps directly to resize handles and exact pixel values. Costs: a breaking
TypeScript shape and QDD schema change; migrating old presets requires choosing a conversion (anchor/offset/scale to
fractional box is exact without knowing canvas pixels; pixel conversion needs a reference size or stays fractional);
two modes mean two mental models unless anchors are retired or converted on first edit; discriminated unions can be
awkward in Svelte prop updates and strict serialized schemas.

**Option C: normalized box model with anchors as creation helpers.** One primary geometry: a box (top-left x/y and
width/height, or centre + size) in an explicit unit, with `anchor` retained only as a creation/reset helper that
produces a box:

```ts
// Illustrative only; origin, units and centre-vs-corner are undecided.
type PlacementBox = {
	x: number;
	y: number;
	width: number;
	height: number;
	unit: 'px' | 'fraction';
};
type Transform = {
	box?: PlacementBox; // omitted uses defaults or a creation preset resolved to a box
	rotation?: number;
	mirror?: boolean | { x?: boolean; y?: boolean };
	opacity?: number;
	blend?: BlendMode;
};
```

Strengths: one coordinate system for manipulation and settings; dragging a handle edits width/height directly and
moving edits x/y; animations/reactions can target box values; QDD can store a stable box; anchors become a UX
shortcut (New layer starts at `bottomRight`'s fractional box) rather than runtime semantics. Costs: the largest
break from current `Transform` / `resolveTransform` / QDD v2 schema; choosing x/y/width/height versus centre+size and
origin/y direction is the main design decision; `scale` as a transform multiplier versus box width/height needs an
explicit story because `transform:scale` reactions exist; existing callers passing `{ anchor: 'center' }` need a
migration path and compatibility strategy.

**Variants within any option:**

- **Origin and axes**: top-left origin with y-down CSS pixels is natural for pointer/DOM coordinates and matches
  `ResolvedTransform.x`/`y`; centre-based placement is natural for the current rotation/mirror pivot and lets
  resizing stay centred; current API offset y-up is the odd one out. Pick one canonical runtime convention and keep
  any legacy y-up conversion at the old-field boundary.
- **Size representation**: `x/y/width/height` gives exact size and fixed opposite-corner resize; `centerX/centerY/
width/height` or `x/y/scale` gives simpler camera/rotation symmetry or keeps scale factors; `width/height` with a
  separate `scale` multiplier creates ambiguity unless defined as `baseSize * scale` or folded into rig scale.
- **Units and responsiveness**: fixed CSS pixels are exact and match drag deltas but do not scale when the canvas
  resizes; canvas fractions/percentages survive resize and match QDD's v1 rationale; mixed units (per field or per
  box) give flexibility at the cost of two code paths and ambiguous arithmetic; a `fit`/auto-scale mode could rescale
  boxes on scene resize. A canonical recommendation is needed for whether a 1280x720 layout keeps pixel positions on
  a 1920x1080 stage or scales them.
- **Off-canvas and clamps**: the current centre clamp keeps a layer reachable; an absolute editor may allow full
  off-canvas placement or clamp with a margin. Min/max size bounds (pixels and/or scale) and whether scale clamping
  stays `0.05..8` must be defined for the new model.
- **Scene resize**: on `resize()`, a fractional box recalculates naturally; a pixel box stays put relative to the
  top-left (or centre), which can push it outside a smaller canvas; auto-scale would need a reference canvas size
  stored or chosen at layout time. QDD's sidebar shrinks the stage when opened (`sidebarOpen` changes canvas width),
  so responsive versus fixed-pixel behaviour is immediately visible there.
- **Rotation/mirror pivot**: keeping the box centre as pivot preserves current rig behaviour; making the top-left or
  a configurable origin the pivot is a new feature with broad consequences for outlines, hit tests and layer content.
- **Scale reactions**: `transform:scale`, `scale.x`, `scale.y`, `transform:x`, `transform:y` are public reaction
  targets; in a box model either x/y map to position units, scale multiplies size, and new targets (for example
  width/height) might be added, or old targets become aliases with unit-dependent semantics. This affects QDD's
  reaction target list and saved presets, so it needs an explicit compatibility answer.

### Comparison

| Model                 | Expresses px + fractions          | Manipulation/resize fit                                                                      | Reactions fit                                                                               | Legacy/QDD migration                                                                                   | Verdict for now                                                     |
| --------------------- | --------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| A. Additive fields    | Yes, if precedence defined        | Needs precedence and two code paths; resize writes new fields, old fields become inert/stale | Existing targets can keep old fields; new targets needed for absolute size unless mapped    | Easiest additive parse; QDD strict schema grows optional fields; risk of contradictory state           | Low immediate breakage, high long-term ambiguity                    |
| B. Discriminated mode | Yes, explicit per mode            | Box mode is direct; anchor mode still needs inverse scale maths unless only legacy           | Mode-aware rules; old targets preserved in anchor mode, new ones in box mode                | Two schemas/migration; QDD strict document and presets need mode conversion; TS breaking               | Explicit and safe, but doubles the model if anchors stay long       |
| C. Normalized box     | Yes via box unit (or mixed units) | Best: drag/resize edits box directly, origin/units unambiguous                               | Clean if transform:scale maps to a size multiplier and x/y to box position (needs decision) | Largest breaking change; anchors become creation presets; QDD document/preset migration and UI rewrite | Cleanest end state, but largest migration and needs Emma's decision |

If anchors are kept as a runtime responsive option, Option B is the cleanest way to keep two mental models from
mixing; if anchors become creation helpers only, Option C is the simplest editing model. Option A is tempting for
compatibility but risks making every later feature answer precedence questions.

### Compatibility, presets and documentation impact

- **Kymo surfaces**: changing `Transform`/`ResolvedTransform`/`resolveTransform`/`DEFAULT_TRANSFORM` touches
  `LayerConfig`, `LayerHandle.setConfig`, `<Layer>`/wrapper props, `LayerFrame.transform`, `Scene` rig application,
  outline/hit geometry, `docs/architecture.md`, `docs/extending.md`, `README.md`, demo routes/controls and tests.
  `ANCHORS`/`presetBox` may remain exported for creation helpers even if runtime placement changes. Any exported
  type/helper change is a breaking change for consumers and must be documented; `dist/` is rebuilt and committed
  after library source changes, and `publint`/type builds must pass.
- **QDD**: `document.ts` transform schema, `placement.ts` duplicated constants, `controls.ts` default anchors and
  layer catalogue `anchors`, `layer-config.svelte` Position drawer, preset format/version in `preset.ts`, clipboard
  snippets, render mapping in `visual-stage.svelte`, and tests including `kymo-dependency.test.ts` all reference the
  current model. QDD's v2 visual document and v2 preset are strict on write and only accept version 2; adding a new
  placement model requires either additive fields inside v2 with lenient stored-read migration (keeping preset
  version 2), or a new document/preset version with an explicit migration path (old presets would otherwise be
  rejected). Stored queues that read as `null` currently reset to the default document in memory without rewriting
  the column, so a version bump has real data-loss risk if not migrated.
- **Legacy migration**: an anchor/offset/scale transform can be converted exactly to a fractional box for a given
  canvas size; without canvas size the fractional box can still be computed (preset box scaled and shifted), which
  preserves responsiveness. Converting old data to fixed pixels requires a reference canvas size (QDD's stage size
  at migration time or a documented default), or keeping the converted model fractional until a user edits in pixels.
  Decide whether old fields remain accepted on input, emitted on output, deprecated with an alias, or removed in a
  breaking release, and what QDD's stored-read migrations do.
- **Creation presets**: QDD adds new layers at layer-specific anchors (`next-up` `bottomRight`, spectrum `fill`
  etc.) and layer definitions declare supported `anchors` metadata. If anchors become creation helpers, QDD can map
  those to an initial box or fractional placement; if anchors remain a runtime option, layer metadata still applies.
- **Demo and docs**: any new Kymo manipulation API needs a demo surface (pointer readout, 3D toggle, outline/handles
  and transform controls already exist around the demo routes), JSDoc in `src/lib/core/transform.ts`,
  `src/lib/core/outline.ts`, `src/lib/render/view3d.ts`, `src/lib/svelte/types.ts` and the owning docs. The active spec
  records the decision; finished outcomes are promoted into `docs/architecture.md`/`docs/decisions.md` and this
  document is deleted.

## 3D interaction policy

Current behaviour is the main conflict: with 3D enabled and `rotateButton: 'primary'` (the default), a primary drag
anywhere—including on a layer that should move or resize—starts the camera orbit, after the pointerdown callback has
already fired. Both layers and the camera would react to the same drag unless a policy separates them.

Options:

- **Host switches `rotateButton` in edit mode.** QDD can pass a reactive `view3d` config whose `rotateButton` becomes
  `middle` (or `secondary`) while the visuals sidebar is open and returns to `primary` when it closes;
  `setView3D` already ends an active drag when the button changes. Primary drag on a layer can then be offered to
  manipulation, while middle/secondary orbits anywhere; primary drag on empty canvas is free for selection or
  nothing. This requires no new engine gesture semantics if the host owns manipulation, but QDD must pass `view3d`
  explicitly (today it only gets 3D via the debug button) and must reconcile that with debug-button mode A. Middle
  drag needs `preventDefault`/context-menu handling on secondary, and touch has no middle button.
- **Engine edit policy / manipulation mode.** Add an engine manipulation/edit option that claims a press when it
  starts on a layer body or handle: the camera orbit is skipped for that pointerdown and the manipulation gesture
  owns it; primary drag on empty canvas still orbits (or does nothing if configured); non-conflicting buttons or a
  modifier orbit anywhere. This keeps the default view-mode behaviour (primary orbits anywhere when manipulation is
  off) while giving a clean edit-mode rule without hosts juggling buttons. It needs a new option (`rotateButton:
'none'` or a manipulation/editing policy) and a defined interaction with `setView3D`, pointer capture and wheel
  zoom.
- **Modifier or explicit mode.** Hold a modifier (for example Alt/Space) or switch a dedicated orbit/edit mode
  button for camera rotation in 3D. Predictable and touch-friendly if the mode button is used, but modifier
  discoverability is weaker and a mode toggle adds host UI; the canvas already has a 3D toggle in the debug panel.
- **Separate mode flags** (view vs edit): explicit `editing` boolean plus `rotateButton` reassignment. Not mutually
  exclusive with the above; a policy option is the smallest engine primitive that supports both.

**Recommended clean policy (proposal):** one pointerdown has one owner chosen at press time from the hit region and
the active mode. In an editing context (manipulation enabled and the layer selected or the sidebar open), primary on
a handle resizes, primary on a layer body moves, primary on empty canvas does nothing beyond selection clearing (no
camera orbit on a layer press), and orbit uses a non-conflicting button (middle/secondary by default) or the
configured `rotateButton` reassigned to middle while editing. In view mode (manipulation disabled / no edit context),
keep today's default where `rotateButton` orbits anywhere. Flat mode: primary drag on a layer moves, primary drag on
empty does nothing or clears selection; wheel/zoom behaviour is unchanged. This can be implemented either by QDD
switching `rotateButton` (no engine change) or, preferably for consistency and touch, by an engine manipulation
policy that skips camera drag for a claimed press and exposes a future `rotateButton: 'none'`/policy option.

Cursors must follow the same region/owner resolution rather than one global canvas cursor: body `move`/`grab`/
`grabbing` while moving; directional resize cursors mapped to the projected edge normal/tangent (rotated/3D edges
choose the nearest of `ew`/`ns`/`nwse`/`nesw`, with a neutral fallback for ambiguous/edge-on quads); camera `grab`/
`grabbing` for orbit; `default`/selection otherwise. Restore the configured cursor after the gesture and after
view changes. Slop: keep the existing 5 CSS px click threshold for selection/open-page and use crossing it as drag
onset; make the threshold a shared constant or option and test flat and 3D separately. Whether the engine owns the
threshold (recommended if engine owns gesture state) or supplies it to consumer helpers is part of the ownership
decision. Pointer capture, `pointercancel` cancel vs finish, ignoring/killing secondary pointers, and touch/pen
policy (one-finger edit versus orbit, two-finger orbit) must be specified with the policy. Wheel zoom remains
available during editing unless a host explicitly captures it.

## QDD consumer impact

If Kymo adds a manipulation mode and/or positioning fields, QDD changes are concrete:

- **Canvas interaction seam** (QDD's playback/visual `canvas-interaction.ts` and its test): `CanvasLayerPress`
  must retain hit geometry—`type`, `orderId`, `corners`, `localX`, `localY`, `u`, `v`, `width`, `height` (or the
  `LayerHit` plus a classified `HitRegion`)—in addition to `pointerId`, `layerId`, and press `x`/`y`. The module
  becomes (or delegates to) a small gesture state machine: idle → hover (via `hoveredLayerId`) → pressed (store hit,
  start point, button, pointer id, start transform snapshot) → moving/resizing after slop threshold → committed or
  cancelled on release/cancel/Escape/lost capture. `layerClickFrom` remains the click branch that produces
  `LayerSelect`/open request; movement beyond slop must never also open the sidebar or trigger a select. Pressing
  empty canvas (no hit) should not create a manipulation press and must not trigger playback/fullscreen while the
  sidebar is open.
- **Outline and handle coordination** (QDD's playback/visual `outline.ts` and `OutlineInput` use):
  `layerOutline` currently maps selected to white dotted thickness 4 and hover to accent corners thickness 2, and
  returns `false` to clear. Adding handles either needs a Kymo outline option that composes with selected styling
  (for example selected keeps its outline plus separate handle geometry) or a separate manipulation overlay so
  selected/hover styles do not collide with handle drawing. Update `outline.test.ts` and the stage e2e assertions
  that currently expect `data-outline-style="dotted"` for selected layers.
- **Visual stage wiring** (QDD's `visual-stage.svelte`): subscribe to manipulation
  callbacks/events alongside the existing pointer callbacks, pass selection/edit context and reactive `view3d`
  configuration if using the button-switch policy, and convert each gesture change into a new layer `transform`.
  Because QDD currently omits `view3d` and uses `stageDebugOptions` with Kymo's debug-button mode A, explicitly
  controlling 3D/rotate policy will need either a QDD `view3d` prop with `debug` configured so mode A does not fight
  it (`layers3D: false` or coordinated state) or reliance on the debug panel's own 3D state; this interaction must be
  tested, including collapsing/expanding the debug panel, closing the sidebar, and switching 2D/3D while a gesture
  or selection exists.
- **Illustrative Kymo consumer API sketch** (not decided, no names fixed): a host might opt into an engine
  gesture/manipulation mode on `<Scene>` and/or import pure helpers:

```ts
// Illustrative only; names, types and event shapes are undecided.
type ManipulationOptions = {
	enabled?: boolean;
	selectedLayerId?: string | null;
	handles?: boolean | 'selected' | 'always';
	slopPx?: number;
};
type ManipulationEvent = {
	phase: 'start' | 'change' | 'end' | 'cancel';
	layerId: string;
	region: 'body' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
	pointerId: number;
	x: number;
	y: number;
	hit: LayerHit;
	// proposed transform/box (shape depends on the positioning model)
};
```

```svelte
<!-- Illustrative only; prop names are not decided. -->
<Scene
	{analyzer}
	{registry}
	view3d={viewConfig}
	manipulation={{ enabled: sidebarOpen, selectedLayerId }}
	onmanipulationstart={...}
	onmanipulationchange={...}
	onmanipulationend={...}
/>
```

The alternative is pure helpers exported from Kymo (hit-region classification, flat/3D move and resize transforms,
handle point generation, slop/threshold helpers) with QDD keeping the gesture state machine above; that preserves
QDD's existing seam but duplicates generic 3D/cursor/capture work.

- **Settings sidebar** (QDD layer-config.svelte): the Position drawer's Anchor/Blend/Offset X/Y/Scale X/Y fields
  become whatever the chosen model needs—for example absolute X/Y, width/height or position/scale, unit selection
  (px versus fraction/percent), aspect lock, and possibly a reset to an anchor preset; keep Blend, Rotation, Opacity
  and Mirror where they belong. Setters must omit defaults per the new model and still call
  `replace({ transform: next })`; `NumberField` bounds/steps and overridden/reset behavior need model-specific
  ranges. If anchors remain creation presets, QDD's layer catalogue anchors/defaults and `newVisualLayer` need a
  mapping from preset to initial placement.
- **Document, presets and clipboard** (QDD document.ts, preset.ts, placement.ts, controls.ts, document-ops.ts):
  update the strict transform schema and bounds, keep stored-read cleanup/migrations for old anchor/offset/scale
  fields (and legacy `z`/role/etc.), update `parseVisualDocumentInput` strict-write rules, and decide whether the
  visual document version and `PRESET_VERSION` stay 2 (additive fields plus migration) or bump with a migration
  path. `placement.ts` constants are imported server-side by the validation boundary, so they must track the new
  model without importing browser/three code. Clipboard snippets validate through the same document parser; old
  copied layers/reactions must either migrate or fail with a clear message. `kymo-dependency.test.ts` should pin the
  new public surface, and `document.test.ts`/`preset.test.ts`/`placement.test.ts`/`controls.test.ts` need migration
  and round-trip coverage.
- **Selection, open request and undo**: QDD's `openLayerFromCanvas`/`LayerOpenRequest` token flow should fire only
  from the click branch; a drag/resize must not open or close the sidebar or clear the current page mid-gesture.
  `ChainPersistence` can accept session updates per move and debounce the final write, but a host-side single-commit
  path may be cleaner; decide whether a drag records one historical document snapshot. No undo/redo exists today, so
  either add QDD history for manipulation or explicitly defer undo.
- **E2E**: existing visuals-stage/layers/rack/clipboard specs cover outlines, debug 3D toggle, Position fields and
  presets; add QDD browser tests for flat drag move, corner/edge resize with fixed-opposite and rotated/mirrored
  layer, 3D drag move/resize with orbit on the non-conflicting button, click versus drag slop (including no sidebar
  open on drag), handle hover/selected visuals, preset round-trip/migration of old transforms, and persistence after
  release. Kymo's demo browser and unit tests should cover the engine seam in flat and 3D if Kymo owns gestures.

## Recommended tentative direction

Everything here is a proposal for Emma's review, not a decision:

1. **Positioning**: move toward an explicit box model (origin and unit decided with Emma), with anchors kept as
   creation/reset helpers and a clear migration from anchor/offset/scale; if two runtime models must coexist, prefer a
   discriminated placement mode over silent additive precedence. Define units/resize semantics before API naming.
2. **Manipulation ownership**: engine-owned gesture state with controlled commits and exported pure geometry helpers
   is the cleanest fit for QDD: Kymo already owns hit-testing, projection, camera, cursors and pointer capture, and
   QDD keeps the document/presets/sidebar/undo as source of truth. QDD's `canvas-interaction.ts` remains the
   selection/press/report seam that translates engine or helper events into document updates.
3. **3D policy**: make one pointerdown one owner. While editing, primary on a layer/handle manipulates; camera orbit
   uses middle/secondary or an explicit policy (and the engine can later accept `rotateButton: 'none'`/edit-aware
   rotation). In view mode keep the current primary-anywhere default. Keep the 5 px CSS click slop shared across
   flat/3D; capture pointers for the gesture; expose cancel distinctly from finish.
4. **Handles**: keep handles non-interactive hit geometry with constant screen-size visuals, separate from
   `OutlineOptions` styling or as a clearly composed option so QDD's selected/hover outlines do not collide; render
   above the canvas and below debug chrome, projected in 3D with edge-on/zoom fallbacks.
5. **Sequence**: decide positioning units/model and gesture ownership first, then implement Kymo pure helpers/tests,
   then the engine or Svelte seam, then QDD document/migration/UI/e2e; promote outcomes to architecture/decisions and
   delete this spec when complete.

## Acceptance criteria and verification (when implemented later)

- Positioning behaviour is specified by tests for defaults, units/origin, clamping/min-size, rotation/mirror,
  scene resize, reactions and legacy migration; every existing or intentionally changed type/export is documented
  and type-tested.
- Flat and 3D manipulation tests cover: body drag and edge/corner resize with fixed opposite and rotated/mirrored
  layers; constant screen-px handle hit zones and visual sizes across zoom; slop click versus drag; pointer capture,
  pointercancel/cancel, secondary pointer, touch/pen policy; 3D orbit button policy and cursor transitions; hidden/
  removed/occluded layer safety; no drag/resize mutation when disabled.
- QDD integration proves selection/open-sidebar still happens only on click, drag/resize updates the document and
  persists once settled, 3D editing and debug panel modes do not conflict, old stored documents and presets migrate
  without data loss, and Position controls edit the new model. Add affected Flat/3D Playwright coverage to Kymo demo
  if the engine/API changes.
- Docs and package: update `docs/architecture.md`, `docs/decisions.md`, `docs/extending.md`, `README.md`, JSDoc and
  Svelte prop docs; run `bun run format:check`, `bun run docs:check`, `bun run check`, `bun run lint`,
  `bun run test:unit`, `bun run build` (rebuilding deterministic `dist/` when library source/exports change), and
  affected e2e via `bun run test:e2e`; follow `docs/conventions/gate.md` for the final-head gate and review.
- Delete this specification after promoting the durable outcome; QDD is a separate consumer repo with its own tests
  and release gate.

## Open questions for Emma

Decisions needed before implementation. Each lists options and a tentative recommendation; none is final yet.

1. **Positioning model and units.** Should the new model be an absolute box (`x/y/width/height`), centre + size, or
   `x/y/scale`; in CSS pixels, canvas fractions/percent, or mixed units? Options: (a) box with explicit unit/hybrid,
   (b) fixed CSS px box, (c) responsive fractional box only, (d) keep anchor/offset/scale and add absolute fields.
   Recommendation: a box model with an explicit unit, defaulting responsive if QDD presets must survive viewport
   changes, with pixel values available for exact placement.
2. **Origin, y direction and pivot.** Top-left origin with y-down CSS pixels (matching `ResolvedTransform` and
   pointer coords) versus centre origin/y-up (matching current API offset and rotation pivot) versus a configurable
   pivot. Recommendation: top-left/y-down for placement data, keep rotation/mirror around the box centre.
3. **Scene/canvas resize and off-canvas.** Should a layer keep fixed CSS pixels, scale with fractions, or auto-fit on
   canvas resize; and may its centre/box leave the canvas (current clamp keeps the centre inside)? Recommendation:
   define responsive versus fixed per unit, allow off-canvas with an optional clamp, and state min/max size bounds.
4. **Anchors' fate.** Do anchors remain a runtime placement mode, become creation/reset presets that produce a box,
   or stay alongside absolute placement as a legacy option? Recommendation: creation/reset presets only if the box
   model is adopted; otherwise an explicit discriminated mode rather than silent additive precedence.
5. **Legacy compatibility and migration.** Should old anchor/offset/scale transforms and reactions (`transform:x/y`,
   `transform:scale`, etc.) remain accepted, be aliased with new units, or be removed in a breaking change? How
   should QDD convert existing v2 documents/presets (fractional box is exact without canvas size; pixel conversion
   needs a reference)? Recommendation: exact fractional conversion on stored read, keep old reaction targets with
   documented meanings, bump only with a migration path.
6. **Manipulation ownership and API.** Should Kymo own the gesture state machine with controlled commits, export
   pure helpers only while QDD owns gestures, or offer both? What should the public surface be (Scene props/events,
   pure helpers, handle geometry, cancel/commit signals)? Recommendation: engine-owned gesture state with
   controlled commits plus exported pure geometry helpers; QDD keeps document/persistence/history.
7. **3D button and edit-mode policy.** When editing, should camera orbit move to middle/secondary (via QDD switching
   `rotateButton`), should the engine skip camera drag on layer/handle presses, should orbit require a modifier or
   explicit mode, or should `rotateButton` allow `'none'`? What happens on flat empty-canvas primary drag?
   Recommendation: one press one owner—editing edits layers with primary, orbit uses a non-conflicting button or
   policy, view mode keeps primary-anywhere; include a future `'none'`/edit-aware option.
8. **Click slop and selection flow.** Keep QDD's 5 px threshold for click versus drag, flat and 3D? Should the
   threshold live in the engine or helpers; should drag start only after crossing it and should click still open the
   layer sidebar? Recommendation: shared 5 px CSS threshold, drag onset after crossing, click/open request only from
   the click branch.
9. **Handle visuals and hit zones.** Extend `OutlineOptions` with handle styles, add a separate manipulation overlay,
   or let consumers draw handles; how do QDD selected white dotted and accent corner hover coexist with handles;
   how large are visual handles and hit zones (including touch)? Recommendation: non-interactive constant-screen-px
   handles/geometry separate from or composable with outline styling, larger hit zones than visuals, touch target
   policy explicit.
10. **Resize semantics and constraints.** Resize from opposite corner/edge (recommended) or centre; when and how are
    aspect lock, min/max size, rotation/mirror handling and snapping applied? Recommendation: fixed opposite
    corner/edge with local-space resize, Shift aspect lock as an option, min/max sizes in the new model, snapping
    deferred or pure helper options.
11. **3D resize specifics.** Resize in the layer's local plane with projected-handle feedback (recommended), or
    screen-axis resize; how to handle edge-on/foreshortened axes, depth/order and constant handle size with zoom?
    Should 3D manipulation use the same handles/cursors in flat and 3D?
12. **Pointer/touch/multi-pointer semantics.** One active pointer vs multi-pointer; `pointercancel`/lost capture/
    Escape should cancel/revert (recommended) or finish; touch/pen one-finger edit vs orbit and two-finger orbit; is
    wheel zoom always active during editing? What about flat `touch-action`?
13. **Scope of extras: keyboard, accessibility, undo.** Should the first pass include keyboard nudge/resize,
    accessible DOM handles, snapping and undo/redo, or leave them to sidebar controls and host history? Recommendation:
    keep Kymo's first pass pointer manipulation plus host-accessible sidebar fields; define start/commit/cancel
    boundaries so QDD can add undo later.
14. **QDD preset/UI migration expectations.** Should QDD keep visual document and preset version 2 with additive
    fields/migration (recommended if feasible), or bump to a new version with explicit migration; must old stored
    queues and uploaded presets keep loading, and which Position fields should QDD expose? Should `kymo-dependency`
    and QDD e2e migrate in the same change?
15. **API and naming.** What should the public names be for the placement fields, units, hit regions, manipulation
    config/events and handle geometry; should `ANCHORS`/`presetBox`/`resolveTransform` remain exported unchanged,
    gain new helpers, or be replaced? (Can be settled after the model/ownership decisions; avoid naming before those
    are fixed.)
