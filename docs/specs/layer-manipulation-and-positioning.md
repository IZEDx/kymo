# Layer manipulation and positioning

This is an active **design specification** for the next round after Kymo `f9a66b6` and QDD `dfabd9f`. It is **not
implemented** yet. Emma's answers to the pre-specification questions and the seven follow-up questions are recorded
here as decided behaviour and chosen API shapes; there are no remaining open questions. Current behaviour is
described in `docs/architecture.md`, `docs/extending.md` and the source files named below.

## Problem and desired outcome

Kymo exposes projected layer outlines, flat and 3D hit-testing (`Scene.hitTest` / `hitTestAll`) and canvas pointer
events (`subscribeLayerPointer`, `<Scene>` `onlayerpointer*`), and QDD uses them for hover and click-to-open hints
in its visuals sidebar. Hosts now need to drag a layer body to move it and drag an edge or corner to resize it, in
both the flat and 3D views, without fighting the 3D camera orbit or duplicating projection maths.

The current placement model cannot express this cleanly. `Transform` is an anchor preset box multiplied by a scale
factor and shifted by canvas-fraction offsets, so absolute pixel position and explicit size are awkward, anchors
couple position and size, and the layer centre is clamped inside the canvas. Direct manipulation also needs a
placement model where dragging an edge changes width or height directly and the opposite edge stays put.

The outcome:

- Kymo replaces `anchor` + `offset` + `scale` with an absolute anchor-anchored box (`x`, `y`, `width`, `height` in
  mixed px/% units) whose anchor selects the origin, positioning pivot and growth direction; rotation and mirror
  always pivot around the box centre; layers may sit off-canvas.
- QDD owns manipulation state, selection, document mutation, presets, migration and its sidebar UI. Kymo supplies
  pure geometry/placement/projection helpers plus a high-level layer move/resize event stream, cursor feedback for
  configured 3D rotate buttons and opt-in outline edge/corner resize cursors. Kymo never mutates transforms on its
  own and exposes no editing mode.
- The 3D camera orbit no longer competes with layer drags: presses matching a configured rotate button combo belong
  to the camera alone, and QDD configures middle-drag and Shift+left-drag for orbit.

## Scope and non-goals

Kymo work in this change:

- Positioning refactor: `Transform`, `ResolvedTransform`, `DEFAULT_TRANSFORM`, `resolveTransform` and anchor
  helpers in `src/lib/core/transform.ts`; reactions and rig application in `src/lib/render/scene.ts`; layer
  config/handle types in `src/lib/core/layer.ts`; `<Layer>`/wrapper JSDoc and prop types in `src/lib/svelte/types.ts`
  and `src/lib/svelte/Scene.svelte`.
- 3D rotate buttons: additive `rotateButton` combos and modifier variants in `src/lib/render/view3d.ts`, normalized
  to an array; primary/secondary renamed to left/right; default remains the old behaviour (`['left']`).
- Outline resize cursor: `resizeCursor?: boolean` on `OutlineOptions` in `src/lib/core/outline.ts`, normalized and
  used by the engine/Svelte cursor policy; no handle drawing or DOM handles.
- Pure exported core helpers for hit-region classification, move and resize proposals (flat and 3D), scene-edge
  soft snapping, unit conversion and anchor switching.
- High-level layer interaction events (`layerMove`, `layerResize`) with start/change/end/cancel phases, 5 CSS px
  slop, single active pointer, proposed placement box, cancel signalling and camera-arbitration suppression. Fired
  only when a consumer wires them; no mutation if unwired.
- Tests, benchmarks if a hot path changes, demo surface, documentation and deterministic rebuilt `dist/`.

QDD work in its own repository (separate change, not implementation here):

- Canvas gesture wiring and selection filtering, the visual stage's `view3d` rotate-button config, selected-outline
  `resizeCursor`, Position drawer fields with multi-unit `NumberField`, visual document/preset version bump and
  legacy transform migration, placement/catalogue/controls updates, `kymo-dependency` updates and e2e coverage.

Explicit non-goals for the Kymo first pass:

- A Kymo editing mode, selection state, gesture-driven transform mutation, layer-scoped keyboard nudge/resize,
  built-in handle rendering or DOM handle buttons, undo/redo, a general snapping engine (layer-to-layer or guides),
  aspect-ratio lock, constraints beyond the minimum-size proposal, rotation handles, skew, 3D rotation axes, or a
  built-in Svelte editor (a later layer on top of `Scene`, not now).
- Touch multi-finger orbit or a touch gesture policy beyond forwarding primary-contact pointer events; QDD chooses
  its touch strategy.
- Changing existing raw `LayerPointerEvent` payloads or existing reaction mode semantics.

## Evidence in current code

### Kymo at `f9a66b6`

- **Transform model** (`src/lib/core/transform.ts`). `ANCHORS` has fourteen fractional canvas-box presets (`fill`,
  corners, full rows/columns `top`/`bottom`/`left`/`right`, `center`, edge centres `topCenter`/`bottomCenter`/
  `leftCenter`/`rightCenter`). `Transform` fields are `anchor`, `offset` (canvas fractions, positive y up),
  `scale` (number or `{ x, y }`, clamped `0.05..8`), `rotation` (degrees clockwise around the box centre), `mirror`,
  `opacity` (`0..1`) and `blend`. `DEFAULT_TRANSFORM` is `fill`, zero offset, scale `{ x: 1, y: 1 }`, rotation `0`,
  no mirror, opacity `1`, `normal`. `resolveTransform(transform, { width, height })` returns `ResolvedTransform`
  with unrotated/unmirrored top-left `x`/`y` (CSS pixels, y down), `width`/`height`, clamped `centerX`/`centerY`,
  `rotation`, `mirrorX`/`mirrorY`, signed `scaleX`/`scaleY` and `opacity`/`blend`. It computes
  `scaledWidth = preset.width * scaleX`, clamps `centerXFrac = clamp(preset.x + preset.width / 2 + offsetX, 0, 1)`
  (and similarly y with `- offsetY`) and derives pixels from the clamped centre. Anchor presets couple position
  and size; the centre clamp prevents dragging a layer off-canvas.
- **Layer config, reactions and rendering** (`src/lib/core/layer.ts`, `src/lib/render/scene.ts`).
  `LayerConfig`/`LayerConfigPatch` accept `transform?: Transform`; `Scene.addLayer` and `LayerHandle.setConfig`
  clone/normalize it. `#solveLayer` copies base offset/scale/rotation/opacity/mirror/anchor into a mutable state,
  applies reactions in insertion order (`transform:scale`, `scale.x`, `scale.y`, `x`, `y`, `rotation`, `opacity`),
  rebuilds a `Transform` and calls `resolveTransform` with the scene size. The rig gets
  `position = (centerX, height - centerY, depthZ)`, `scale = (width * mirror sign, height * mirror sign, 1)` and
  `rotation.z = -rotation`; `ResolvedTransform` is passed to layer `update(frame)` as `frame.transform`. `<Layer>`
  accepts `transform?: Transform`; a provided prop replaces the live transform with missing fields reset to
  defaults, so QDD's reactive document is the current authority for placement.
- **3D configuration and camera** (`src/lib/render/view3d.ts`, `src/lib/render/scene.ts`). `View3DOptions` has
  `enabled` (default `false`), `angle` (yaw `-20`, pitch `28`), `zoom` clamped `0.25..4`, `rotate` and
  `zoomControl` default `true`, and `rotateButton` (`primary`/`middle`/`secondary`, default `primary`, mapped to DOM
  buttons `0`/`1`/`2`). In 3D the orthographic camera orbits the canvas centre and layer rigs/effect composites are
  offset in world z by sorted visible index. `setView3D` ends an active rotate drag when the view is disabled or
  `rotateButton` changes.
- **Hit-testing and pointer events** (`src/lib/render/view3d.ts`, `src/lib/render/scene.ts`). `hitTestAll(x, y)`
  tests visible layers in reverse draw order (topmost first; equal `orderId` uses higher registration sequence
  first) against each projected box quad, solves clamped `u`/`v` and returns `LayerHit { id, type, orderId,
corners, localX, localY, u, v, width, height }`; `corners` are projected TL/TR/BR/BL scene CSS pixels, `localX`/
  `localY` are CSS pixels from the box's top-left, `width`/`height` are resolved box CSS pixels. `hitTest` returns
  the first hit or `null`; hidden layers are excluded and the hit region is the box quad, not painted alpha.
  `Scene.subscribeLayerPointer` emits `LayerPointerEvent` for `pointerdown`/`pointermove`/`pointerup`/
  `pointerenter`/`pointerleave` (`pointercancel` maps to `pointerup`), with topmost `layer` or `null`, full
  `hits`, scene CSS `x`/`y`, `clientX`/`clientY`, `pointerId`, `pointerType`, `button`, `buttons`, modifier flags
  and `originalEvent`. Hover identity changes emit `pointerleave` before `pointerenter`. `<Scene>` forwards these
  through `onlayerpointerdown` and siblings. The camera drag currently starts on any matching `pointerdown` when
  `view3D.enabled && view3D.rotate` and no drag is active, even over a layer, after pointer callbacks fire.
  Wheel zoom (`exp(-deltaY * 0.0015)`) applies only when 3D and `zoomControl` are enabled. Canvas cursor is
  `grabbing` during a camera drag, otherwise `default` in flat mode, `grab` when 3D `rotate`, `zoom-in` when only
  `zoomControl`, else `default`; `touch-action` is `none` only while 3D with either control is enabled.
- **Outlines and overlay** (`src/lib/core/outline.ts`, `src/lib/svelte/Scene.svelte`). `OutlineOptions` has
  `color` (gradients sampled at midpoint), `thickness` clamped `1..16` and `style` of `solid`/`dotted`/`corners`.
  `Scene.getOutlines()`/`subscribeOutlines` emit visible outlined layers in draw order as `LayerOutlineGeometry`
  (`layerId`, `type`, `centerX`, `centerY`, `width`, `height`, `rotation`, projected corners, style, thickness,
  color); `buildOutlinePrimitive(s)` builds absolute-coordinate SVG paths (closed quad for `solid`/`dotted`, four
  L brackets for `corners`, arm `clamp(thickness * 4, 8, 24)` capped at half the edge, dotted dash for `dotted`).
  `<Scene>` renders one `aria-hidden`, `pointer-events: none` SVG `.kymo-outline-overlay` at `z-index: 3` above the
  canvas and below the debug panel (`z-index: 5`) in both flat and 3D views; it has no handles, hit regions or
  pointer listeners.
- **Svelte and package surfaces** (`src/lib/svelte/types.ts`, `src/lib/svelte/index.ts`, `package.json`).
  `<Layer>`/wrappers accept `transform` and `outline`; `<Scene>` accepts `view3d`, `debug` and the five pointer
  callbacks. Exports include `LayerHit`, `LayerPoint`, `LayerPointerEvent`, `LayerPointerEventType`,
  `ResolvedView3D`, `View3DOptions`, `View3DRotateButton`, outline types and `VIEW3D_*` constants/helpers from
  `kymo/svelte`; `Transform`, `ResolvedTransform`, `ANCHORS`, `presetBox`, `resolveTransform`, `normalizeOutline`
  and `buildOutlinePrimitive(s)` from the root entry. There is no manipulation event, helper, cursor option or
  editing surface today. `dist/` is tracked on `main` and must be rebuilt deterministically with library changes.

### QDD at `dfabd9f`

QDD's visuals stage (`visual-stage.svelte`) renders Kymo `<Scene>` with `debug={stageDebugOptions(...)}`, maps its
v2 visual document layers into keyed `<Layer>` components in document order, passes `transform={layer.transform}`
and `outline={layerOutline(layer.id, outlineState)}`, and wires the five pointer callbacks. `canvasPress:
CanvasLayerPress | null` is a local variable set from `layerPressFrom` on primary-button pointerdown over a
layer; `layerClickFrom` returns the layer id only for a matching `pointerup` with travel within
`CANVAS_CLICK_SLOP = 5` CSS px; `hoveredLayerId` reads `event.layer?.id ?? null`. Hover down/up handlers return
early while `sidebarOpen` is false. `stageDebugOptions` returns `false` with the sidebar closed and otherwise
options without `layers3D`, so Kymo stays in debug-button mode A and 3D is toggled via the debug panel. QDD does
not pass a `view3d` prop today, so the active rotate button is Kymo's default `'primary'`.

QDD's outline helper (playback/visual `outline.ts`) returns `false` when the sidebar is closed; otherwise the
selected layer is white `#ffffff` dotted thickness `4`, a hovered layer is the live cover accent (fallback
`#fafafa`) in corner brackets thickness `2`, and another hovered layer keeps its weaker preview while a different
layer is selected. There are no handle or resize-cursor treatments today. The stage route derives
`sidebarOpen = panel === 'visuals'`, holds hover/selection/layer-open tokens, clears hover on sidebar close, ignores
canvas clicks for playback/fullscreen while the sidebar is open, and turns a canvas selection into a layer-open
request; the visual rack switches to the Layers tab and opens that layer's page.

QDD's placement/serialization surfaces:

- `document.ts` owns visual document v2 (`VISUAL_DOCUMENT_VERSION = 2`); its strict transform schema mirrors
  Kymo's `anchor` picklist from `ANCHORS`, `offset` `-1..1` (`OFFSET_LIMIT`), `scale` `0.05..8`
  (`SCALE_MIN..SCALE_MAX`), finite `rotation`, `mirror`, opacity `0..1` and blend. Strict writes refuse unknown
  keys/values; stored reads strip unknown keys and fall back per field. Only version 2 is accepted; anything else
  reads as `null` and resets to `defaultVisualDocument()` in memory without rewriting the column. Legacy migrations
  exist for old cover/backdrop types, `beatPhase`, `transform.z`, layer `role` and retired paint styles.
- `preset.ts` defines `{ format: 'qdd.visual-preset', version: 2, visuals }`; `readPreset` strictly validates both
  wrapper and document and accepts only version 2.
- `placement.ts` (playback/placement) duplicates `ANCHORS`, the fourteen `PRESETS` boxes, `OFFSET_LIMIT`,
  `SCALE_MIN` and `SCALE_MAX` server-side for v1 geometry and v2 validation; `controls.ts` owns `newVisualLayer`
  and per-type default anchors (`next-up` starts at `bottomRight`), and the catalogue lists supported anchors.
- `layer-config.svelte`'s Position drawer exposes Anchor, Blend, Offset X/Y, Scale X/Y, Rotation, Opacity and
  Mirror X/Y; setters omit defaults from the stored transform and call `replace({ transform: next })`. No
  undo/redo stack exists in QDD's playback code.
- `NumberField.svelte` and its helpers in controls (`number-field.ts`) render one numeric value with an optional
  static `suffix` and emit plain numbers; there is no multi-unit mode or unit-change event yet.
- QDD e2e specs cover outlines, hover/selection styles, debug/3D toggle persistence, Position fields and preset/JSON
  round trips; manipulation needs new coverage. `kymo-dependency.test.ts` imports `resolveTransform`, `Anchor`,
  `OutlineInput`, `LayerPointerEvent`, `View3DOptions` and related types from the pinned Kymo build.

## Chosen positioning model

### Transform shape, units and defaults

The placement is an absolute box anchored at one of the nine 3x3 point anchors. Decided public shape:

```ts
type PointAnchor =
	| 'topLeft'
	| 'topCenter'
	| 'topRight'
	| 'leftCenter'
	| 'center'
	| 'rightCenter'
	| 'bottomLeft'
	| 'bottomCenter'
	| 'bottomRight';

// Number = CSS pixels; percentage string = percent of the scene axis (px strings are normalized on input).
type Length = number | `${number}%` | `${number}px`;

type Transform = {
	anchor?: PointAnchor; // selects origin, positioning reference and growth direction; default 'center'
	x?: Length; // inward-positive offset of the layer's anchor point from the scene reference point; default 0
	y?: Length; // inward-positive vertical offset; default 0
	width?: Length; // free-layer box width; default '100%'
	height?: Length; // free-layer box height; default '100%'
	size?: Length; // locked-dimension square side (replaces width/height); default '100%'
	rotation?: number; // degrees, positive clockwise around the box centre; default 0
	mirror?: boolean | { x?: boolean; y?: boolean }; // around the box centre; default false
	opacity?: number; // 0..1; default 1
	blend?: BlendMode; // default 'normal'
};
```

Units are mixed per field: each of `x`, `y`, `width`, `height` and `size` is independently px or %. Percent bases are
scene dimensions: `x` and `width` percentages resolve against scene width, `y` and `height` percentages against
scene height; for locked-dimension layers `size` percentages resolve against `min(sceneWidth, sceneHeight)`. Pixel
lengths stay fixed when the scene resizes; percent lengths track the scene size. `scale`, `offset` and the
fractional preset boxes are removed from the model. Mirror is stored as explicit flags, not folded into a signed
scale factor. Free layers carry `width`/`height` and ignore/drop `size`; locked-dimension layers carry `size` and
ignore/drop `width`/`height` (normalization uses the definition's `lockedDimensions` flag). Derived percentage
values are rounded to at most 3 decimals; all resolved box dimensions clamp to a minimum of 1 CSS px. Length
parsing/normalization accepts finite numbers (CSS px), `'N%'` strings and `'Npx'` strings (normalized to a number);
non-finite or unparseable input falls back to the field default.

`DEFAULT_TRANSFORM` is `anchor: 'center'`, `x: 0`, `y: 0`, `width: '100%'`, `height: '100%'`, rotation `0`, no
mirror, opacity `1`, blend `'normal'`, which fills the scene exactly. Locked layers default to `anchor: 'center'`,
`x: 0`, `y: 0`, `size: '100%'`, resolving to the largest centered square (`min(sceneWidth, sceneHeight)`), which
gives radial/goniometer the same visible circle as their old `fill` box. `fill` is removed as an anchor: the same
full-scene placement is `width: 100%`, `height: 100%` with `x = 0`, `y = 0` (centre is the default and most natural
for scaling around the centre). `point` helper `anchorPoint(anchor)` returns fractional `{ x, y }` in `{ 0, 0.5, 1 }`;
`switchAnchor(transform, anchor)` keeps `width`/`height` or `size` and resets `x`/`y` to `0`. A raw anchor change
with non-zero offsets reinterprets those offsets inward from the new anchor.

### Anchor semantics and the inward-positive sign convention

The anchor selects the scene reference point, the matching layer anchor point and which way width and height grow
from that point. It is not a preset box and does not scale the layer; size comes only from `width`/`height` (or
`size`). Decided canonical nine anchors; `fill`, `top`, `bottom`, `left`, `right` are removed (legacy names exist
only in QDD migration), and unknown runtime anchors fall back to `'center'`.

`x`/`y` are offset of the layer anchor point from the scene reference point and are **inward-positive**:

- Columns: `topLeft`/`leftCenter`/`bottomLeft` have `+x` = right; `topCenter`/`center`/`bottomCenter` have `+x` =
  right; `topRight`/`rightCenter`/`bottomRight` have `+x` = left (inward from the scene right edge).
- Rows: `topLeft`/`topCenter`/`topRight` have `+y` = down; `leftCenter`/`center`/`rightCenter` have `+y` = down;
  `bottomLeft`/`bottomCenter`/`bottomRight` have `+y` = up (inward from the scene bottom edge).
- Formally `ax = rx + sx * dx`, `ay = ry + sy * dy` with `(rx, ry) = (col * sceneWidth, row * sceneHeight)`,
  `sx = +1` for left/centre columns and `-1` for right, `sy = +1` for top/middle rows and `-1` for bottom. `dx`/`dy`
  are the resolved `x`/`y` lengths.

| Anchor         | `col,row`       | `sx, sy` | Layer anchor point | Width grows | Height grows | `+x` | `+y` |
| -------------- | --------------- | -------- | ------------------ | ----------- | ------------ | ---- | ---- |
| `topLeft`      | `0, 0`          | `+1,+1`  | top-left           | right       | down         | right | down |
| `topCenter`    | `0.5, 0`        | `+1,+1`  | top-centre         | both        | down         | right | down |
| `topRight`     | `1, 0`          | `-1,+1`  | top-right          | left        | down         | left | down |
| `leftCenter`   | `0, 0.5`        | `+1,+1`  | left-centre        | right       | both         | right | down |
| `center`       | `0.5, 0.5`      | `+1,+1`  | centre             | both        | both         | right | down |
| `rightCenter`  | `1, 0.5`        | `-1,+1`  | right-centre       | left        | both         | left | down |
| `bottomLeft`   | `0, 1`          | `+1,-1`  | bottom-left        | right       | up           | right | up   |
| `bottomCenter` | `0.5, 1`        | `+1,-1`  | bottom-centre      | both        | up           | right | up   |
| `bottomRight`  | `1, 1`          | `-1,-1`  | bottom-right       | left        | up           | left | up   |

At `x = 0`, `y = 0` the layer's anchor point coincides with the scene's matching reference point. A 100px square
with `topLeft` anchor at `x = 0, y = 0` that switches to `bottomRight` at `x = 0, y = 0` renders inside at the
scene bottom-right, growing left/up from there, with width/height preserved (anchor switching helper resets x/y to
0).

### Resolution maths

`resolveTransform(transform, { width, height }, { lockedDimensions?, scaleX?, scaleY? })` resolves the box for the
current scene size:

1. Resolve scene reference point `(rx, ry)` from the anchor's fractional column/row (`0`, `0.5` or `1`) times scene
   width/height, and its inward signs `(sx, sy)`.
2. Resolve lengths: for free layers `w = resolveLength(width, sceneWidth, '100%')`,
   `h = resolveLength(height, sceneHeight, '100%')`; for locked layers `s = resolveLength(size, min(sceneWidth,
   sceneHeight), '100%')` and `w = h = s`. `dx = resolveLength(x, sceneWidth, 0)`,
   `dy = resolveLength(y, sceneHeight, 0)`; non-finite values fall back to field defaults and sizes clamp to at least
   1 CSS px after transient reaction scale multipliers (`scaleX`/`scaleY`, default `1`, applied to the resolved
   dimension; locked layers use `scaleX` for the square).
3. Layer anchor point is `(ax, ay) = (rx + sx * dx, ry + sy * dy)`. The unrotated/unmirrored top-left follows the
   anchor's growth direction: left column -> `left = ax`, centre column -> `left = ax - w / 2`, right column ->
   `left = ax - w`; top row -> `top = ay`, middle row -> `top = ay - h / 2`, bottom row -> `top = ay - h`. Centre
   is `(left + w / 2, top + h / 2)`.
4. There is **no centre or offset clamp**: a layer may sit partly or fully off-canvas in any direction. Rotation
   and mirror are applied around the box centre. `ResolvedTransform` carries the resolved pixel box (`x`, `y`,
   `width`, `height`, `centerX`, `centerY`), `anchor`, `rotation`, `mirrorX`/`mirrorY`, `opacity` and `blend`; the
   old unsigned `scaleX`/`scaleY` fields are retired with scale (the rig already uses width/height times mirror sign).

`resolveTransform` remains pure and shared by every layer; the scene applies it to the rig and passes the resolved
transform to `update(frame)` as before. A percent box recalculates on scene resize; a px box keeps its pixel
values relative to the scene origin, which can push it outside a smaller scene (allowed by design, and visible when
QDD's sidebar resizes the stage).

### Dimension-locked layers

`LayerDefinition.lockedDimensions?: boolean` (default `false`, exposed on definitions and inspectable through
`LayerRegistry.get(type)`/`list()`) marks layers whose shape requires a square box. `radial-spectrum` and
`goniometer` set it to `true`; free layers keep `width`/`height`. Locked transforms normalize to `size` only and
drop `width`/`height`; free transforms drop `size`. `LayerHandle.setConfig` and `<Layer transform>` normalize with
the definition's lock flag. Locked resolution uses `size` against `min(sceneWidth, sceneHeight)` and yields a square
box; the default `{ anchor: 'center', x: 0, y: 0, size: '100%' }` resolves to the largest centered square, matching
the old `fill` circle for radial/goniometer. Locked resizing keeps the square 1:1 with a 1px minimum; any edge or
corner drag resizes the square, the opposite edge/corner stays fixed for dragged axes, and the perpendicular
dimension grows from the anchor's growth origin.

### Reactions and units

`transform:rotation` and `transform:opacity` keep their current semantics. The transform target set is
`transform:x`, `transform:y`, `transform:width`, `transform:height`, `transform:size`, `transform:scale`,
`transform:scale.x` and `transform:scale.y`. Length fields (x/y/width/height/size) preserve their stored unit on
reaction writes: numeric reaction values operate in the field's current unit (a `%` field stays `%`: `'10%'` plus
`add 5` becomes `'15%'`; `100px` plus `add 10` becomes `110`; `replace` sets the numeric value in the current unit;
derived `%` strings round to at most 3 decimals). `transform:scale`, `transform:scale.x` and `transform:scale.y`
remain transient multipliers (default `1`) and never write stored width/height/size. Free layers accept geometry
targets `x`, `y`, `width`, `height`, `scale`, `scale.x`, `scale.y` and treat `size` as inert/unsupported; locked
layers accept `x`, `y`, `size` and only total `scale` (treating `width`, `height`, `scale.x`, `scale.y` as
inert/unsupported). Unsupported targets are ignored without throwing in frames. Final resolved width/height/size
clamp to at least 1 CSS px.

## Chosen manipulation API

### Ownership split

QDD owns manipulation: the gesture state that decides which layer is selected, which moves/resizes should reach
its document, drag persistence, undo (later) and its sidebar. Kymo owns hit geometry, projection, cursor feedback,
camera arbitration, snapping and emitting already-translated proposals. Kymo exposes **no** manipulation mode,
selection state, transform mutation or editor component. If a consumer wires no layer move/resize handler,
nothing changes on drag: the engine keeps emitting its existing raw pointer events and leaves transforms alone. A
future built-in Kymo Svelte editor could be built on top of `Scene` later; it is not part of this round.

### Pure exported helpers

Core pure helpers (Node-safe, no three/Svelte imports, exported from `kymo`) provide the geometry seams hosts can
also use directly:

- **Hit-region classification**: from a `LayerHit`/projected corners and `u`/`v`, classify `body`, four edges
  (`n`/`e`/`s`/`w`) and four corners (`nw`/`ne`/`se`/`sw`) using screen-pixel bands, with rotated/3D projected
  quads, corner priority over edges, and a body fallback for tiny or edge-on quads. Corner/edge regions are only
  available when the layer's outline enables `resizeCursor` (see below); otherwise every hit is `body`.
- **Move proposal**: from start box, pointer delta, hit geometry, scene size and anchor, produce a new box with the
  grabbed point following the pointer. Flat mode moves in scene CSS pixels (right/down) and converts the delta
  into each field's unit; 3D mode maps the screen delta through the inverse of the layer plane's projected affine
  basis so the grabbed point stays under the pointer in the layer's local plane. It preserves the field's stored
  unit (px stays px, % stays %) unless a caller asks to convert.
- **Resize proposal**: from start box, region, pointer position and hit geometry, produce a new box with the
  opposite edge/corner fixed in scene space (see resize semantics below). It preserves rotation and mirror flags,
  works in the layer's local axes (unrotating the pointer around the fixed point) so rotated layers resize along
  their own edges, flips local axis signs under mirror so dragging the visually outer edge grows the visual box,
  clamps width/height to a minimum of 1 CSS px, and in 3D solves in the layer's local plane with projected
  feedback.
- **Scene-edge soft snapping**: given a proposed box, scene size, anchor and tolerance (default 8 CSS px), snap the
  box edges that come within tolerance of the matching scene edges (left/right/top/bottom) to those edges; never
  clamp, so the pointer can leave the snap zone and continue off-canvas. Applied to both move and resize proposals,
  in flat and 3D (scene edge lines mapped into the layer's local plane / compared through projection so tolerance
  stays in screen CSS pixels). Scene edges only: no layer-to-layer, centre-line or guide snapping.
- **Unit and anchor helpers**: parse/format `Length`, convert px <-> % against scene dimensions, resolve lengths,
  and switch anchor by resetting `x`/`y` to 0 while keeping `width`/`height`.

Exact helper names and module split follow the existing core style (and are part of the naming review in open
question 5); no helper throws from a frame loop and all tolerate non-finite input.

### High-level `layerMove` and `layerResize` events

When a consumer subscribes, the engine observes canvas pointer events, classifies presses on a hit layer, applies
the 5 CSS px slop and emits already-translated proposed placements. It never writes a transform. Proposed payload
and surface (labelled chosen shape; exact names/payload details are open question 5):

```ts
// Proposed event surface; phases, slop, cancel semantics and no-mutation rule are decided.
type LayerInteractionKind = 'move' | 'resize';
type LayerInteractionPhase = 'start' | 'change' | 'end' | 'cancel';
type HitRegion = 'body' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

type ProposedFreeBox = {
	anchor: PointAnchor;
	x: Length;
	y: Length;
	width: Length;
	height: Length;
};
type ProposedLockedBox = {
	anchor: PointAnchor;
	x: Length;
	y: Length;
	size: Length;
};
type ProposedBox = ProposedFreeBox | ProposedLockedBox;

type LayerInteractionEvent = {
	kind: LayerInteractionKind;
	phase: LayerInteractionPhase;
	layerId: string;
	region: HitRegion;
	pointerId: number;
	pointerType: string;
	x: number; // current scene CSS pointer position
	y: number;
	hit: LayerHit; // press hit geometry (snapshot at press)
	start: ProposedBox; // placement snapshot before the gesture
	box: ProposedBox; // proposed placement including snapping
	locked: boolean; // true when the layer uses locked-dimension size
};

// On Scene: subscribeLayerMove(listener), subscribeLayerResize(listener) returning unsubscribe.
// On <Scene>: onlayermove, onlayerresize props with the same event payload.
```

Phase semantics:

- Pressing on a layer arms a gesture for the first eligible pointer; nothing is emitted while travel stays within
  `5` CSS px (shared constant `CANVAS_CLICK_SLOP` equivalent, named in Kymo, flat and 3D identical, Euclidean
  distance from press point). A click that releases within slop emits no move/resize event; QDD's existing click
  selection/open-page path keeps working from raw pointer events and sees no drag.
- `start` is emitted when travel first exceeds 5 CSS px, carrying the proposed box for the current pointer position
  and the pre-gesture `start` snapshot. `change` is emitted for subsequent pointer moves with fresh proposals.
  `end` is emitted on successful release (`pointerup`) with the final proposed box. `cancel` is emitted on
  `pointercancel`, `lostpointercapture`, `Escape`, or scene/layer disposal; the consumer restores its `start`
  snapshot for cancel, while Kymo does not mutate or revert anything itself.
- One active pointer owns a gesture: a second pointer is ignored (no events and no camera claim) until the first
  finishes or cancels. The engine captures the active pointer on the canvas during a started gesture so moves
  outside the canvas keep arriving, and releases capture on end/cancel. Wheel zoom remains available and unchanged
  during editing. When no move/resize listener is subscribed the engine never tracks, captures or mutates; Kymo
  never mutates or reverts transforms in any case (cancellation revert is the consumer's responsibility).
- Touch and pen primary contact may drive layer events like a mouse primary press; `pointerType` is forwarded so
  QDD can choose its touch strategy. Camera rotate combos are mouse-button/modifier combos only: touch has no
  middle button and no modifier keys, so touch never starts a camera rotate. Flat canvas `touch-action` stays as
  today; a host enabling touch manipulation sets `touch-action: none` on the scene/canvas via CSS (3D already sets
  it when controls are enabled).
- Camera arbitration: a press matching a configured 3D rotate button combo is claimed by the camera before layer
  interaction starts; that pointer emits no `layerMove`/`layerResize` events for the whole gesture (one press, one
  owner). Existing raw `LayerPointerEvent` callbacks keep firing as today for compatibility. Presses that do not
  match a rotate combo leave the camera alone and can drive layer events.

QDD subscribes to both streams, filters to `layerId === selectedLayerId`, writes the event's `box` into its
document transform on `start`/`change`/`end`, and restores the pre-gesture transform snapshot on `cancel`. Because
Kymo emits only after the 5 px threshold, drags do not also open the sidebar or select; QDD's click branch remains
the only selection path. Kymo does not need selection state to do this, and unselected layers still send raw pointer
events for hover/click; QDD can additionally gate the engine's events by filtering or by subscribing lazily.

### Resize semantics

Resize changes `width`/`height` directly and is relative to the anchor/pivot:

- Opposite edge/corner stays fixed in scene space. An edge drag changes one dimension and compensates the anchor
  coordinate when the moved edge includes the anchor point; a corner drag changes both dimensions and compensates
  `x`/`y` for whichever of the resized edges include the anchor point.
- Example: a `topLeft` layer at `x = 100px`, `y = 100px` with width `200px`, height `100px`; dragging its left edge
  outward by 30px yields `x = 70px`, `width = 230px` (right edge unchanged); dragging its top edge upward by 20px
  yields `y = 80px`, `height = 120px` (bottom edge unchanged). A right/bottom edge drag changes width/height only.
  For `bottomRight` or `center`, the same fixed-opposite rule compensates the opposite sides accordingly.
- Rotation is always around the box centre and does not change during resize; rotation and mirror flags are
  preserved. Mirror is handled visually: handle/region identity follows the projected quad and dragging a visual
  edge outward always grows the visual box even when local axes are flipped.
- Flat resize computes in the layer's local axes (inverse-rotate the pointer delta around the fixed opposite
  point) so rotated layers resize along their own edges and the opposite corner/edge stays fixed in scene space.
  Corner drags move both edges; unit conversion writes back in the field's stored unit (px or %) and snapping may
  adjust the dragged edge.
- 3D resize works in the layer's local plane with the opposite edge/corner fixed in scene space. The pointer is
  mapped through the inverse projected plane basis to local coordinates; the proposed box is converted back to
  placement units and projected for outline/cursor feedback each step. Edge-on or degenerate axes fall back to no
  resize (body move) or the non-degenerate axis rather than producing non-finite values; minimum width/height is
  1 CSS px. The same flat/3D regions and cursors apply.

## 3D rotate buttons and cursor policy

`View3DOptions.rotateButton` accepts one combo or an array of combos (a single value is normalized to a one-element
array; invalid entries are dropped; an empty/all-invalid result or omission falls back to the default). Combos are
button names plus optional modifier prefixes:

- Buttons: `left`, `middle`, `right` (renamed from `primary`/`secondary`; DOM mapping `left = 0`, `middle = 1`,
  `right = 2`).
- Modifier variants for each button: `shift_left`, `ctrl_left`, `alt_left`, `shift_middle`, `ctrl_middle`,
  `alt_middle`, `shift_right`, `ctrl_right`, `alt_right` (meta stays out to keep the list small and predictable).
- Default remains equivalent to the old default `'primary'`: normalized to `['left']`.
- A press matches when the DOM button matches and the required modifier set (shift/ctrl/alt) exactly equals the
  pressed shift/ctrl/alt set (so `shift_left` matches Shift held with Ctrl/Alt not held; meta is ignored rather than
  blocking a match). A single value is accepted and normalized to a one-element array; invalid entries are dropped;
  an empty/all-invalid/omitted config becomes `['left']`. The exported combo type and normalized
  `ResolvedView3D.rotateButton` are arrays.

QDD sets `rotateButton: ['middle', 'shift_left']` for its stage: middle-button drag orbits, Shift+left drag orbits,
plain left drag on a layer manipulates, and a press matching either combo belongs only to the camera. Kymo's
`setView3D` still ends an active rotate drag when the view is disabled or the rotate-button configuration changes.

Cursor policy: with 3D enabled and `rotate` true, holding a configured modifier switches the canvas cursor to
`grab` while the pointer is over the scene (and `grabbing` during an active orbit drag). An unmodified configured
combo keeps the existing hover `grab` only when the configuration includes `left` (the old default); QDD's
`['middle', 'shift_left']` therefore shows `grab` on Shift hold and leaves the default/zoom cursor otherwise.
Flat mode keeps existing flat cursor behaviour. Camera arbitration happens at press time before layer interaction
starts; the raw pointer event still fires as today.

## Outline `resizeCursor` and cursor precedence

`OutlineOptions` gains `resizeCursor?: boolean` (default `false`), normalized onto `ResolvedOutline` and carried in
the engine's outline/cursor state. It is opt-in feedback for the hovered layer's outline and draws no handles:
Kymo adds no SVG handle shapes, no DOM handles and no editing mode. When the topmost hovered layer's outline has
`resizeCursor: true`, hovering near its projected edges or corners classifies a resize region and sets the canvas
cursor to the matching resize cursor; the hit zones are geometric, derived from projected corners and a screen-px
band (proposal: 8 CSS px band perpendicular to each edge, corner zone 12 CSS px from each corner; corners win over
edges; tiny or degenerate quads fall back to body and no resize). The edge direction of the projected (rotated or
3D) quad maps to the nearest of `ew-resize`, `ns-resize`, `nwse-resize` and `nesw-resize`; mapping is continuous
through rotation and 3D projection rather than fixed to screen axes. A layer without `resizeCursor` classifies every
hit as body (move only in a consumer) and never shows resize cursors; body hovering keeps the existing cursor (no
new move cursor is drawn by Kymo in the first pass).

Cursor precedence, highest first: active gesture cursor (e.g. `grabbing` during orbit), rotate-button/modifier grab
cursor when a configured combo is active or the old default `left` applies, resize cursor over a layer with
`resizeCursor` enabled, then existing 3D/default/zoom cursors. Release restores the cursor determined by the same
priority. QDD enables `resizeCursor: true` only on the selected layer's outline; hover keeps its accent corner style
without resize cursor, and QDD filters `layerMove`/`layerResize` events to the selected layer, so only the selected
layer moves or resizes.

## QDD consumer impact

QDD changes in its own repository, separate from the Kymo implementation:

- **Canvas interaction** (playback/visual `canvas-interaction.ts` and `visual-stage.svelte`): keep click selection
  using `CanvasLayerPress`/`layerClickFrom` and `CANVAS_CLICK_SLOP`; add a QDD-owned gesture/commit path (in
  `canvas-interaction.ts` or the stage) that subscribes to Kymo's `layerMove`/`layerResize` (via
  `onlayermove`/`onlayerresize` or `Scene` subscriptions). Filter events to `layerId === selectedLayerId`; on
  `start`/`change`/`end` patch that layer's document transform with the proposed `anchor`/`x`/`y`/`width`/`height`
  (keeping rotation/mirror/opacity/blend), letting `ChainPersistence` debounce the settled write; on `cancel`
  restore the saved start transform. Do not start a document write on raw pointerdown; no move/resize events fire
  for a click within slop, so selection only happens on click. Ignore gestures when the sidebar is closed or the
  selected layer no longer exists; handle scene/layer removal by treating an active gesture as cancelled.
- **Stage wiring** (playback/visual `visual-stage.svelte`): pass a `view3d` prop with
  `rotateButton: ['middle', 'shift_left']` while keeping the debug panel's 3D control working (Kymo applies prop
  config while debug-button mode A still controls effective enabled; verify collapsing/expanding the debug panel,
  closing the sidebar, and switching 2D/3D mid-gesture). Pass `resizeCursor: true` only on the selected outline,
  subscribe to move/resize callbacks, and keep existing hover/click callbacks.
- **Outline helper** (playback/visual `outline.ts` and its tests): selected keeps white dotted thickness `4` and
  adds `resizeCursor: true`; hover keeps the live accent `corners` thickness `2` with no resize cursor; cleared
  layers return `false`. Update stage e2e assertions that expect selected `data-outline-style="dotted"` so they stay
  compatible with the added option (no new outline visual is drawn).
- **Position drawer** (playback/visual layers rack `layer-config.svelte`): replace Anchor/Offset/Scale with the
  point-anchor selector and X/Y/Width/Height px-or-% fields, keeping Rotation, Opacity, Mirror X/Y and Blend.
  Setters omit default values (default transform is `center`, `0`, `0`, `100%`, `100%`) and call
  `replace({ transform: next })`; unit-aware fields update only the edited field and preserve the other fields'
  units. Candidate starting values from legacy layer defaults map through the migration below.
- **`NumberField` multi-unit design** (QDD controls, not Kymo work): QDD's NumberField accepts an optional list of
  alternative units, for example `['px', '%']`. Both units then show inside the field: the selected/current unit is
  highlighted directly behind the digits, and the other unit(s) are muted and separated by `/`. Clicking the units
  cycles them. In multi-unit mode the field accepts a string of value plus unit and emits it that way on change and
  on unit cycle (for example `'120px'` or `'10%'`). It also exposes a `changeUnit` event so QDD can translate the
  value when the unit changes using the current scene dimensions (for example `100px` width becomes `10%` in a
  1000px-wide scene, and the reverse for a percent-to-pixel switch). Single-unit numeric fields keep their existing
  number API.
- **Document and preset migration** (playback/visual `document.ts`, `preset.ts`, playback/placement
  `placement.ts`, `controls.ts`, catalogue): bump QDD's visual document version and preset version (for example v3)
  so strict writes accept only the new transform shape; stored reads migrate the old v2 transform and uploaded v2
  presets to the new shape before validation, and old values must not be lost. Legacy transform conversion is exact
  in percentages without needing a canvas size: map each old anchor preset box to the 3x3 point anchor with the same
  grid position (old `fill` -> `center`, `topLeft` -> `topLeft`, `top` -> `topCenter`, `left` -> `leftCenter`,
  `center` -> `center`, `bottomRight` -> `bottomRight`, and so on). From the old preset box, offset and scale compute
  the old fractional box: `centreX = preset.x + preset.width / 2 + offset.x`,
  `centreY = preset.y + preset.height / 2 - offset.y`, `wFrac = preset.width * scaleX`,
  `hFrac = preset.height * scaleY`, then `left = centreX - wFrac / 2`, `top = centreY - hFrac / 2`. Set `width =
wFrac * 100%`, `height = hFrac * 100%`, and derive `x`/`y` as the layer anchor-point fraction minus the chosen
  anchor's scene reference fraction: for `topLeft` `x = left * 100%`, `y = top * 100%`; for `center` `x = (centreX
    - 0.5) * 100%`, `y = (centreY - 0.5) * 100%`; for `topRight` `x = (left + wFrac - 1) * 100%`, `y = top * 100%`;
and similarly for the other anchors. Reproduce or consciously drop the old centre-in-canvas clamp (new model
allows off-canvas; QDD should document the choice and test it). Update `placement.ts`constants (nine point anchors, length helpers
and validation bounds) without importing Kymo/browser code, update`controls.ts`/catalogue anchors metadata and
`newVisualLayer`defaults for the new point anchors and default full-scene transform, and update`kymo-dependency.test.ts` to pin the new public surface (`Transform`, `Length`, point anchor type,
`resolveTransform`, new helper/event/cursor types and `View3DRotateButton` arrays).
- **Deferred**: undo/redo is not part of this change; QDD can add a history stack later using the start/change/end/
  cancel boundaries, coalescing one entry per drag gesture. Fallback/touch/preset UX beyond the above stays QDD's
  design.
- **QDD e2e and unit coverage**: flat body drag, edge/corner resize with fixed-opposite and rotated/mirrored
  layers, 3D move/resize with orbit on middle and Shift+left, slop click-versus-drag (drag never opens or changes
  sidebar selection), selected-only manipulation and resize cursors, multi-unit field unit cycling and changeUnit
  translation, preset/document migration round trips, persistence settle after release, and cancel restoration.

## Acceptance criteria and verification (when implemented later)

Kymo implementation is accepted when:

- Transform/types/docs/tests cover the new model: default transform fills the scene; all nine anchors at `x=y=0`
  place the layer anchor at the scene reference point and grow width/height in the documented directions; px and %
  fields mix per field and resolve against the correct scene axis; percent boxes track scene resize while px boxes
  stay fixed; off-canvas layers resolve without clamping; rotation/mirror pivot around the box centre; anchor
  switching keeps width/height and resets x/y to 0; non-finite values fall back safely; width/height below 1 CSS px
  clamp/fallback; `fill` and old scale/offset fields are documented as removed.
- Reactions cover the decided mapping from open question 2, with existing rotation/opacity behaviour unchanged and
  updated tests and documentation for x/y/scale/width/height targets.
- Pure helper tests cover hit-region classification (body/edges/corners, rotated and 3D quads, tiny/edge-on
  fallbacks), move proposals (unit preservation, 3D inverse projection), resize proposals (fixed opposite
  edge/corner for all anchors, anchor compensation, rotation, mirror, minimum size, 3D local-plane resize), scene
  edge soft snapping (move and resize, tolerance, off-canvas continuation, 3D projection) and unit/anchor helpers.
- Engine/Svelte tests cover `layerMove`/`layerResize` phase semantics (`start` only after 5 CSS px, `change`, `end`,
  `cancel` on pointercancel/lost capture/Escape/disposal, click emits none), single active pointer, pointer capture,
  no mutation without a listener, camera-rotate press suppression (one press one owner), raw pointer events
  unchanged, `rotateButton` array/modifier normalization and default `['left']`, cursor precedence in flat and 3D,
  `outline.resizeCursor` default false and opt-in resize cursor over edges/corners in rotated/3D projected quads.
- `view3d.ts`/`types.ts`/`Scene.svelte` JSDoc and `docs/architecture.md`, `docs/decisions.md`, `docs/extending.md`,
  `README.md` and demo routes are updated for the chosen model, helper/event/rotate-button/resize-cursor surface;
  the demo exercises flat and 3D move/resize/cursors (and the debug 3D toggle remains usable); the active
  specification is deleted after promotion.
- Verification commands: `bun run check`, `bun run lint`, `bun run format:check`, `bun run docs:check`,
  `bun run test:unit`, `bun run build` (rebuilding and committing deterministic `dist/`, checking `publint`), and
  affected Playwright specs via `bun run test:e2e` per `docs/conventions/gate.md`; QDD runs its own unit/e2e suite
  separately in its repository.

## Decided follow-ups

Emma's answers to the seven follow-up questions are folded into the sections above:

1. Inward-positive `x`/`y` from the anchor reference (all nine cases and sign table above); anchor switching keeps
   size and resets `x`/`y` to `0`.
2. Reactions preserve field units on writes and operate in the field's current unit; `transform:x/y/width/height/size`
   are geometry targets, `transform:scale`/`scale.x`/`scale.y` remain transient multipliers; locked layers use
   `size` plus only total `scale`.
3. Canonical nine point anchors (`topLeft`, `topCenter`, `topRight`, `leftCenter`, `center`, `rightCenter`,
   `bottomLeft`, `bottomCenter`, `bottomRight`), default `center`; `fill`/`top`/`bottom`/`left`/`right` are removed
   from Kymo's type (legacy names only in QDD migration; unknown runtime anchors fall back to `center`).
4. `Length` is a number (CSS px) or `'N%'` string (px strings normalized on input); percent bases are scene width for
   `x`/`width`, scene height for `y`/`height`, and `min(sceneWidth, sceneHeight)` for locked `size`; derived
   percentages round to ~3 decimals; minimum box size 1 CSS px; aspect-ratio locking applies only to locked-dimension
   layers.
5. High-level event names/payload/capture as specified (`subscribeLayerMove`/`subscribeLayerResize`,
   `<Scene onlayermove onlayerresize>`, `LayerInteractionEvent` with `locked` and free/locked proposed-box union).
6. `resizeCursor` zones and precedence as specified (8 CSS px edge band, 12 CSS px corner zone, corners beat edges,
   tiny/edge-on fallback, no handles, no move cursor, precedence active gesture > rotate grab > resize cursor >
   existing 3D/default/zoom cursors).
7. Snapping as specified (scene edges only, ~8 CSS px tolerance, move + resize, flat + 3D, never clamps, **no**
   suspend modifier in the built-in path; pure helpers allow explicit overrides).
