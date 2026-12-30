# Layer ordering via `orderId` and Svelte component position

This is an active design specification for replacing imperative list reordering with per-layer `orderId` values and
position-derived Svelte wrapper ordering. It is not implemented yet; current behaviour is described in
`docs/architecture.md`, `docs/extending.md`, `docs/conventions/svelte-library.md`, `README.md` and the source files
named below.

## Problem

Commit `15c94cc` made rendering deterministic: every visible layer and effect composite draws strictly in the `Scene`
layer list (Map insertion) order, blend modes composite correctly, `transform.z` and `transform:z` reactions are gone,
`<Layer>` registers only on stable `(scene, type, id)` keys and updates live config through `setConfig`, and the debug
panel has a persisted 3D layers view. Those parts stay.

The replacement for `transform.z`, `Scene.setLayerOrder(ids)`, is a drop-in patch that bypasses the reactive flow and
pushes order bookkeeping onto every host:

- `src/lib/render/scene.ts` stores layers in `#layers: Map<string, LiveLayer>` and derives draw order only from Map
  insertion order. `setLayerOrder(ids)` rebuilds the Map in the requested order, validates a strict permutation and
  immediately refreshes render orders, outlines and redraws. `addLayer` uses `orderId`-free configs, `#configure`
  cannot update order, and `removeLayer`/re-add moves a layer to the end.
- `src/lib/svelte/Layer.svelte` owns registration on `(scene, type, id)`. A keyed component reorder moves components
  without re-registering them, and no layer prop expresses order, so `<Layer>` cannot tell `Scene` that siblings moved.
- `src/lib/core/layer.ts` has no order field on `LayerConfig`, `LayerConfigPatch` or `LayerHandle`; the only reorder
  seam is `Scene.setLayerOrder`.
- Hosts therefore duplicate the kymo layer list as an id order, compute a signature that includes both `id` and `type`,
  wait for registration effects to settle, retry across flushes when `setLayerOrder` throws during mount/unmount, and
  call it after every reorder or type swap. QDD's visual stage is the concrete example: its stage-order helper exists
  only to mirror document order into kymo, and its tests assert `setLayerOrder` calls. That is architecturally wrong
  developer experience for a declarative Svelte library.
- A same-id type change exposes the design flaw directly: `<Layer>` removes and re-adds the layer on the new type, Map
  order places it at the end, and the host must detect the `(id, type)` change and resync order. Order is a property of
  where the component sits in the tree, not of which internal Map slot the engine happened to register it in.

## Desired outcome

Layers carry an explicit numeric `orderId`. Kymo draws layers strictly by ascending `orderId`, with a stable
registration-sequence tie-break for equal values; effects, blends, outlines, reactions, debug 3D depth and stats follow
that same order. Core/imperative consumers get a default `orderId` from registration order; Svelte wrappers derive their
`orderId` from their position among the enclosing `<Scene>`'s layer children and update it granularly when components
move, mount or unmount. `Scene.setLayerOrder` is removed, and hosts like QDD have zero order wiring: they key layer
components by id in document order and dragging rows just changes component order.

## Goals and non-goals

In scope:

- `orderId` on `LayerConfig`/`LayerConfigPatch`, `LayerHandle.setConfig`, `Scene.addLayer` and the effective-order
  contract in `Scene` (`layerIds`, frame solve/render loop, `getOutlines()`/`subscribeOutlines`, debug 3D depth,
  renderOrder, effect composites and redraws).
- A Scene-owned Svelte layer-order registry with an inert per-layer DOM anchor that derives position across arbitrary
  components, snippets, keyed lists, conditionals and multiple scenes without sibling-index access.
- Granular order updates through `setConfig`-like behaviour: no unmount/remount, no reset of props/params/reactions/GPU
  resources, no re-registration on a pure reorder; type swaps keeping id keep position.
- Removing `Scene.setLayerOrder` from the public API and types, updating demos, harnesses, tests and docs, and
  migrating QDD off order sync after this lands.
- Tests and browser/e2e coverage for ordering, reorders, type swaps, edge cases and SSR.

Non-goals for this change:

- Implementing the design or changing source/`dist/` in this specification commit.
- Reintroducing `transform.z`, `transform:z` reactions, backdrop-role sorting or string order tokens.
- A numeric order UI, layer stack panel or z-index control in kymo or QDD. Existing rack/list drag reordering is the
  UI; it reorders components.
- Per-layer submesh ordering changes (`userData.localOrder` stays in-layer only).
- Changing blend math, effect math, outlines, reactions, debug panel controls or the 3D layers preference.
- A Svelte list/rack helper component or an explicit index prop API; wrappers keep their current composable shape.
- Changing `Scene`'s single-canvas contract beyond adding inert, non-visual anchor nodes for layer components (see open
  questions).

## Evidence in current code

- `src/lib/render/scene.ts`: `#layers` Map insertion order drives `layerIds`, `getOutlines()`, `#refreshLayerRenderState`,
  `frame()` solve/render loops, `#applyRenderOrder`, `#visibleLayerCount`, `#layerDebugZ`/`#applyCamera` in 3D mode and
  `removeLayer`. `setLayerOrder(ids)` validates a strict permutation and rebuilds the Map; `addLayer`/`#configure`
  have no order field. `LayerConfig.orderId` does not exist. `getStats().layerCount` is `#layers.size`.
- `src/lib/core/layer.ts`: `LayerConfig` has `id`, `type`, `params`, `view`, `paint`, `transform`, `effects`,
  `outline`, `reactions`, `preAnalysis` and `visible`; `LayerConfigPatch = Partial<Omit<LayerConfig, 'id' | 'type'>>`;
  `LayerHandle` exposes `setConfig`, reaction methods and `remove`; `LayerFrame` has no order field.
- `src/lib/svelte/Layer.svelte`: a registration `$effect` keyed on `(scene, type, id)` calls `scene.addLayer` with
  `untrack`ed initial props; a second `$effect` builds a `LayerConfigPatch` with `buildLayerConfigPatch` and calls
  `current.setConfig(patch)`; `onDestroy` removes the layer; the component renders only `{@render children?.()}` (no DOM).
- `src/lib/svelte/Scene.svelte` and `src/lib/svelte/context.ts`: `<Scene>` creates/disposes the render `Scene` in an
  effect, provides reactive `scene`/`analyzer` getters, renders `children` inside `.kymo-scene` after the canvas, and
  owns the outline overlay and `DebugPanel`. `Layer.svelte` has no sibling-position information from Svelte.
- `src/lib/svelte/layers/*.svelte`: the twelve typed wrappers forward props to `<Layer>` and render no DOM of their
  own; generic `<Layer>` is the single registration point.
- `src/lib/svelte/layer-config.ts`: `buildLayerConfigPatch` maps reactive props to `LayerConfigPatch` and omits
  `undefined` values.
- `e2e/fixtures/order-harness.ts` and `e2e/strict-order-3d.e2e.ts` call `scene.setLayerOrder`; `src/routes/level/+page.svelte`
  swaps two shapes with `scene.setLayerOrder(ids)`; `docs/conventions/playwright-e2e.md` and `README.md` document the
  imperative API. QDD's visual stage wraps keyed `<Layer>` components in an order-sync effect that waits on `tick()`,
  retries, and calls `setLayerOrder`; its stage-order tests exist around that seam.

## Proposed design

The concrete names and edge-case rules below are recommendations for review; the items that need Emma's decision are
repeated in "Open questions".

### `orderId`: type, values and defaults

- **Types.** Add `export type OrderId = number` (finite numeric draw-order key; lower values draw earlier/beneath,
  higher draw later/above) in `src/lib/core/layer.ts`/`kymo`. Add `orderId?: number` with JSDoc to `LayerConfig`;
  `LayerConfigPatch = Partial<Omit<LayerConfig, 'id' | 'type'>>` then includes `orderId`, and `LayerHandle.setConfig`
  accepts it. `LayerFrame` is unchanged.
- **Type and allowed values.** `OrderId` is a finite JavaScript number, exported as a type from `kymo` (core). Negative
  values, zero and positive decimals are valid; only `NaN`, `Infinity` and `-Infinity` are invalid, as are runtime
  non-numbers. Strings are rejected on purpose: `orderId` is a sort key, not identity (`id` already exists), and
  lexicographic string ordering (`"10" < "2"`) is surprising and makes inserting between two layers painful. Finite
  numbers give a total order and allow midpoint insertion (`(a + b) / 2`) without renumbering.
- **Semantics.** Draw order is ascending `orderId`: lower draws earlier/beneath, higher draws later/above. Svelte
  positions use `0, 1, 2, ...` in document order, so the first child is bottom-most and later children draw above.
- **Default.** When `orderId` is omitted/`undefined` on `Scene.addLayer`, the layer receives the scene-local
  registration sequence: a monotonically increasing integer assigned at add time (starting at `0`), counting every
  `addLayer` call and never reused after removal. This preserves the current core contract that new layers append to
  the top and remove/re-add appends to the end, while making the sequence a derived default rather than the storage
  order itself.
- **Updates.** `LayerHandle.setConfig({ orderId })` updates the live layer's order in place. Omitted/`undefined`
  leaves the current order unchanged (uniform reactive patch semantics). `orderId` is not resettable to "default" by
  passing `undefined`; callers can supply an explicit numeric value. Existing config, reactions, outlines, effects,
  analyzer view and GPU resources stay attached.
- **Invalid runtime values.** TypeScript accepts `number`. At runtime, an invalid `orderId` (non-number or
  non-finite) is treated as omitted: `addLayer` uses the default registration sequence and `setConfig` leaves the
  current order unchanged, and the scene reports the invalid value once through its existing error path
  (`SceneOptions.onError` or the fallback log) with the layer id. No frame-loop throw and no silent NaN sort; this
  matches tolerant layer schema validation and reaction target handling.
- **Effective order.** A layer's effective order key is `(effectiveOrderId, registrationSequence)`. Equal `orderId`s
  are allowed and resolved by ascending registration sequence (the earlier-added layer draws first). If an explicit
  `orderId` is later updated, the tie-break registration sequence stays fixed; floats that differ only by rounding are
  distinct keys as found. In pure Svelte scenes position-derived orderIds are unique integers, so ties only arise from
  intentional explicit duplicates.
- **`Scene.layerIds`** returns live ids in effective draw order (all live layers, including hidden ones), not Map
  insertion order. There is no separate public sort/order getter; hidden layers keep their place in the order and are
  skipped for rendering exactly as today.

### Public core `Scene` API

- `Scene.addLayer(config)` accepts `orderId?: number`. An explicit value sets the effective order immediately; an
  omitted value assigns the next registration sequence integer. Adding a layer with `role: 'backdrop'` still removes
  the existing backdrop-role layer first as metadata replacement only; it has no order effect.
- `LayerHandle.setConfig(patch)` accepts `orderId?: number` (through `LayerConfigPatch`). Updating it invalidates the
  scene's cached ordered list, refreshes `layerIds`, outline subscription order, `renderOrder`/debug depth for visible
  layers, and redraws when the scene has already rendered. A change to the same effective value is a no-op. Order
  patches do not re-create the layer or reset its state.
- `Scene.removeLayer(id)` removes from the Map as today; remaining layers keep their `orderId` and registration
  sequence. Re-adding the same id without `orderId` gets a fresh higher default registration sequence (appends); with
  an explicit `orderId` it returns to that numeric slot.
- **`Scene.setLayerOrder(ids)` is removed** from the `Scene` class, types, JSDoc, examples, demo and tests, with no
  deprecated alias. No public replacement reorder method is added: ordering is driven by per-layer `orderId` patches
  (`LayerHandle.setConfig` in Svelte) or by adding with an explicit `orderId`. Internal sorting/order bookkeeping may
  keep private helpers (`#orderedLayers`/comparator/invalidation), but nothing public exposes a list-permutation API.
  A caller holding a list of ids converts it to explicit `orderId` values (`setConfig({ orderId: index })`), and
  Svelte hosts reorder components instead.
- **Scene internals.** The `#layers` Map remains the id-indexed storage and registration record. A derived, cached
  ordered array supplies the frame solve/render iteration and every order-sensitive read; it is invalidated on
  add/remove and effective-order changes. Sorting is stable by `(effectiveOrderId, registrationSequence)` and never
  sorts by type, role, id or insertion order as a primary key. Order-only patch bursts from Svelte reconciliation are
  coalesced into one ordered-list refresh, outline emission and synchronous redraw; the public contract is immediate
  observable order after the patch/batch settles, not N intermediate redraws.
- **Removed behaviour.** Keep strict content order (no role/z sorting), all four blend modes, effect composite order,
  `transform` without `z`, debug 3D, outlines and debug panel as they are. Replace only the order source and the
  reorder API.

### Ordering guarantees and integration points

For every frame and every consumer, the sorted effective order is the single source of truth:

1. **Frame solve and update.** `Scene.frame()` iterates visible layers in sorted order for reaction resolution and
   `update(frame)`, so per-frame side effects occur in draw order. Reactions remain attached per layer and sequential
   within a layer in reaction insertion order; layer order does not affect reaction composition within one layer.
2. **Rendering and blends.** Visible layers render in sorted order. Every rig and effect composite receives
   `renderOrder = (visibleIndex + 1) * LAYER_RENDER_ORDER_STRIDE + clamp(localOrder, 0, 999)` computed from the sorted
   visible index; forced transparency, reset `groupOrder`, blend modes (`normal`/`add`/`multiply`/`screen`) and the
   per-layer effect composite order (`blur`/`hue`/`brightness`/`saturation` composite mesh carries the same base order)
   are unchanged. Hidden layers are skipped and do not consume a visible index; sorting visible layers preserves the
   relative order of all visible layers.
3. **Outlines.** `getOutlines()` and `subscribeOutlines()` return outline geometry in sorted order; an order-only
   change that reorders outlined layers changes the snapshot key and notifies listeners immediately. The `<Scene>` SVG
   overlay renders paths in that order.
4. **Debug 3D.** `setDebug3D(true)` offsets visible rigs and effect composites in depth by sorted visible index (same
   spacing/fit math) while draw order stays sorted; `false` still restores exact 2D pixels. `getStats().layerCount`
   remains total live layers; debug rows keep their format and no order row/UI is added.
5. **Layer ids and lifecycle.** `layerIds` is sorted effective order; add/remove/re-add rules above; disposal still
   releases all resources. `Scene.dispose()` clears order caches; Svelte registry teardown disconnects its observer.

Any future feature that reads or renders layers must use the same sorted order helper; no consumer may iterate the raw
Map when order matters.

## Svelte wrapper ordering mechanism

Svelte 5 does not expose a component's sibling index or parent fragment position, and keyed `{#each}` reorders move
existing instances without re-running mount or prop effects. Layer wrappers also render no DOM today, so there is no
sibling position even in markup. Pure runes/context alone therefore cannot detect a keyed move. The chosen mechanism
is a Scene-owned anchor registry fed by one inert DOM anchor per mounted `<Layer>`:

### Anchor and registry

- `<Scene>` creates one internal `LayerOrderRegistry` per component instance (independent of render `Scene` rebuilds on
  `analyzer`/`registry` changes) and provides it through an internal context to its subtree. It does not add public
  context fields unless needed for docs/tests; `useKymoScene` stays as is.
- Every `<Layer>` (all typed wrappers delegate to it) renders exactly one inert anchor node at its position alongside
  its children. The anchor is a hidden, zero-footprint element such as
  `<span class="kymo-layer-anchor" hidden aria-hidden="true" data-kymo-layer-anchor bind:this={anchor}></span>`; it
  has no layout, pointer, focus or accessibility role and is removed with the component. Wrappers still render no
  wrapper element around their children; only this internal anchor is added. (The existing single-canvas contract must
  be amended in implementation to permit inert anchor nodes; they are not visual overlays.)
- On mount, the component registers its anchor with the nearest registry under a stable per-instance token. It
  unregisters on destroy. The token survives `type` and `id` changes on the same component instance because it is
  owned by the component instance, not the registration effect.
- The registry observes DOM child-list mutations under its Scene root (`MutationObserver` with `childList: true`,
  `subtree: true`, created in a client effect only, disconnected on Scene unmount). This catches keyed `{#each}`
  moves, add/remove, conditional swaps and moving an ancestor subtree containing anchors. It also listens for
  register/unregister directly.
- Reconciliation collects the registry's registered anchors still connected inside its Scene root, sorts them by
  document position using `compareDocumentPosition` (document order, not mount/effect order), and assigns each a
  position index `0..n-1`. Reconciliation is coalesced into a microtask so a multi-node keyed reorder produces one
  pass; the Scene-owned registry updates a reactive per-token order value.
- Each `<Layer>` reads its token's position-derived orderId reactively and has a dedicated `$effect` that calls
  `handle.setConfig({ orderId })` only when the value actually changes (equality-guarded, like the config effect). The
  registration effect continues to depend only on `(scene, type, id)`: it passes the current derived orderId on
  `scene.addLayer` (reading it untracked so order is not a registration dependency), then order changes flow through
  `setConfig`. Order updates never rerun registration, never reset config/reactions and never remount the layer.
- Initial mount may run child effects in arbitrary order. The marker DOM exists before effects; registration passes a
  synchronous provisional index if available and the coalesced reconciliation applies the final document-order
  indices before the next frame/outline presentation. Because the render `Scene` sorts by orderId, not by validation
  of a complete permutation, there is no throw window while layers mount or unmount—unlike `setLayerOrder`, partial
  intermediate sets are valid.

### Why this handles the edge cases

- **Dynamic keyed lists and drag reorders.** Reordering a keyed `{#each}` moves existing anchor nodes in the DOM; the
  observer fires and reconciliation assigns new indices. Components keep their state/resources; only layers whose
  index changed receive `setConfig({ orderId })`. The list order becomes draw order with no host bookkeeping.
- **Unkeyed lists.** Svelte reuses components in place and updates their props; anchors stay in DOM position, so order
  follows rendered position. Item data swaps do not cause remounts.
- **Add/remove/conditional/empty children.** Only mounted layers have anchors. Removing a layer unregisters it and
  shifts later indices down; adding inserts and shifts up; an empty scene has zero anchors/layers. `{#if}` blocks
  mount/unmount normally (with the usual kymo behavior that auto ids and layer instances are recreated unless a
  stable `id` is supplied).
- **Type or id swaps keeping position.** Changing `type` with the same id (or same key) tears down and re-adds the
  layer instance through the registration effect while the anchor and token persist; the re-added layer is created
  with the same position-derived orderId, so it never jumps to the Map end. Changing `id` also re-adds with the same
  order; keyed list id changes remount the component at the target position, which yields the same order.
- **Wrappers inside components and snippets.** A layer nested inside another component or snippet renders its anchor
  wherever that component/snippet is rendered, so document order matches render-tree order. A snippet rendered twice
  creates two component instances/anchors/layers with distinct positions. Reactive config changes inside a child
  component still update props in place and never touch ordering.
- **Out-of-order mount/unmount.** Mount, effect and teardown order do not matter; reconciliation always derives order
  from current DOM positions among registered anchors. Removing one of several layers in arbitrary order recomputes
  contiguous indices.
- **Multiple and nested scenes.** Each `<Scene>` provides its own registry scoped to its subtree; layers use the
  nearest context. Anchors of different scenes never mix; a layer inside a nested `<Scene>` belongs to the nested
  scene only. Rebuilding a render `Scene` after an `analyzer`/`registry` change keeps the registry/anchors and
  re-registers children with their current order.
- **Hidden layers.** `visible={false}` layers still have anchors and positions, so hiding/showing does not change
  order; they are skipped for rendering/outline geometry as today.
- **SSR and hydration.** `<Layer>` emits the hidden anchor in SSR output; no `window`/`document`/`MutationObserver`
  access runs at module scope or during SSR, effects do not run on the server and no layer is registered. Hydration
  preserves the marker nodes; client registration/reconciliation then orders layers. Existing SSR fixtures should
  assert markers are inert and no errors occur. Scene creation remains client-only as today (`ssr = false` in the
  demo).
- **Nested `<Layer>` components.** A layer rendered inside another layer's children is ordered by its anchor's
  document position (after the parent's anchor); this natural document order is documented rather than special-cased.
  `<Reaction>`/`<Signal>` still render no DOM and do not affect anchor order.
- **Mixing Svelte and imperative layers.** Calling `scene.addLayer` imperatively inside a Svelte scene uses the
  registration-sequence default or an explicit `orderId`; position-managed Svelte layers use `0..n-1`. Document that
  mixing models is deterministic per snapshot but explicit numeric interleaving with position-managed wrappers can
  shift when wrappers mount/unmount; use one ownership model per scene or place imperative layers with explicit
  values outside the wrapper range. An optional override prop is discussed below.

### Alternatives considered

- **Keep `setLayerOrder` and document host sync.** Rejected: it duplicates list state in every host, requires tick/retry
  choreography, and makes a same-id type swap special-cased in host signatures. It also cannot be driven by a keyed
  Svelte reorder without host effects.
- **Add an `order`/`index` prop to `<Layer>` and wrappers.** Rejected as the primary mechanism: every host must pass
  `index` from its own list, which reintroduces host bookkeeping and still needs a prop update on keyed moves (and is
  error-prone with nested components/snippets). It is also an override that conflicts with automatic position order.
- **Require a dedicated `<LayerList>`/rack component or explicit ordering callback.** Rejected: layers are composable
  children of `<Scene>` (mixed with conditionals, components, snippets and reactions); a constrained list API would
  split the component model.
- **DOM-order introspection without anchors (querying child elements).** Rejected: wrappers render no DOM today and
  arbitrary child components may render their own wrappers; there is no reliable node to identify a layer. A single
  owned anchor per layer is the minimal explicit marker.
- **Comment-node anchor created manually.** Possible in principle, but getting a bound node without an element requires
  fragile Svelte internals. A hidden `span` with `hidden`/`aria-hidden` is stable, SSR-safe and easy to test.
- **MutationObserver only on direct children / Svelte compiler hooks.** Rejected: moving an ancestor component subtree
  or nested snippets would be missed; subtree observation plus document-position comparison is robust. Depending on
  Svelte internal fragment APIs is fragile across Svelte 5 releases.
- **Optional Svelte `orderId` prop override.** Not recommended for the first pass. Core `LayerConfig.orderId` remains
  the escape hatch for imperative consumers and exotic relative placement; adding an explicit prop to `<Layer>` and
  all wrappers would need precedence rules against position management (should the anchor still count in position
  indices? what happens when the prop is removed?) and invites the same manual-order bookkeeping this spec removes.
  Reconsider only if a real Svelte use case cannot be expressed by component position (see open questions).

## QDD migration checklist (after kymo implementation lands)

QDD can deploy its current `15c94cc`-based build with `setLayerOrder` as a working stopgap before this refactor lands.
After the kymo release containing this spec:

1. Remove all order sync calls and bookkeeping from the visual stage: the order-sync effect, the `(id, type)` order
   signature, the `tick()` retry loop, `syncStageLayerOrder`/`hasStageLayerSet`/signature helpers, and the
   `StageOrderScene` seam.
2. Delete the stage-order unit tests and adjust e2e assertions that call `setLayerOrder` or inspect order sync; assert
   pixels/outline/3D depth after keyed component reorders instead.
3. Keep rendering `stageLayers` with keyed `{#each ... (layer.id)}` `<Layer>` components in document order. Dragging
   rack rows only reorders the visual document array/components; no `orderId` props, no numeric order state, no
   `scene.setLayerOrder` calls and no extra order UI.
4. Confirm a same-id type replacement stays in its document position without resync (the old same-id type-change
   resync test becomes a regression test for position-derived ordering).
5. Keep rack semantics: first row/first id is bottom-most, later rows draw above (matches ascending document order).
   Outlines, reactions, effects, debug 3D and stats follow automatically.
6. Remove the `scene` reference only if it was kept solely for order sync; keep `onready` for any other needs (debug
   panel wiring is internal to `<Scene>`). Run QDD unit checks and its e2e suite after the dependency bump.

## Relationship to other documents

- **Rotation reaction mode** (`docs/specs/rotation-reaction-mode.md`) is independent and remains active; neither spec
  depends on the other. Reactions still target layers by id and compose in per-layer insertion order; layer draw order
  is unchanged by reaction modes. Both specs touch the same living docs (`docs/architecture.md`, `docs/decisions.md`,
  `docs/extending.md`, `README.md`), so whichever lands second rebases its edits.
- **Existing decision "Strict render order, setLayerOrder, z removal and debug 3D layers"** in `docs/decisions.md` is
  partly superseded by this spec: strict content order, `transform.z` removal, blend fixes, stable-key `<Layer>`
  registration and debug 3D stay, while the `Scene.setLayerOrder` imperative reorder API and Map-insertion-only
  ordering are replaced by `orderId` plus Svelte position ordering. Per the document strategy, this specification
  commit does not rewrite the current-behaviour architecture/decisions text; implementation updates
  `docs/decisions.md` (record the new decision and supersession), `docs/architecture.md`, `docs/extending.md`,
  `docs/conventions/svelte-library.md`, `docs/conventions/playwright-e2e.md`, `README.md`, `AGENTS.md`, demo routes
  and harnesses, then deletes this specification.
- **Document map:** active specifications are listed in `AGENTS.md`; `docs/architecture.md`'s Backlog notes the
  planned ordering change. The spec commit only adds this file and updates those active-spec/backlog references, not
  current-behaviour claims.

## Acceptance criteria and verification

When implemented, the feature is accepted when:

- `OrderId`, `LayerConfig.orderId`, `LayerConfigPatch.orderId` and `LayerHandle.setConfig({ orderId })` exist and are
  typed/exported; `Scene.addLayer` accepts `orderId`; `Scene.setLayerOrder` is absent from the runtime and types with
  no alias/export. Types reject string/NaN-intended usage at compile time where possible and keep `orderId` mutable
  only through `setConfig`/add.
- Pure/unit tests prove: ascending numeric sort including negative/decimal values; default registration sequence
  assigns higher values on later adds and never reuses values after removal; equal orderIds tie-break by registration
  sequence; invalid runtime values fall back/report once without throwing or corrupting order; `setConfig({ orderId })`
  updates in place preserving identity/config/reactions/outlines/resources and is a no-op for the same value; remove
  and re-add with/without explicit order behaves as specified; `layerIds`, `getOutlines()`, renderOrder sequence,
  effect composite order, debug 3D rig/composite depth and frame update order all follow sorted order; hidden layers do
  not consume visible renderOrder indices.
- Svelte component/Playwright fixture tests prove: keyed `{#each}` reorder changes draw order reactively without
  unmount/remount or config/reaction reset; add/remove/conditional/empty children work; same-id type change keeps
  position; wrappers inside components/snippets and multiple/nested scenes behave independently; out-of-order
  mount/unmount and arbitrary teardown order reconcile correctly; SSR renders inert anchors with no errors and
  hydration registers/orders layers; DOM anchor nodes are hidden, aria-hidden and do not affect layout, pointer events
  or accessibility.
- Browser/WebGL e2e: overlapping layers and two radial spectrums reorder correctly by pixels when Svelte component
  order changes; effects/blends composite in sorted order; outline overlay path order and debug 3D depth follow order;
  `/level` demos reorder via component order (no `setLayerOrder`); existing strict-order/blend/debug-3D coverage stays
  green after harness migration.
- Docs and demo migration: architecture, decisions (including superseding the `setLayerOrder` portion of the 2026-12-30
  decision), extending, Svelte/Playwright conventions, README, AGENTS and demo fixtures/scripts describe the
  `orderId`/position model and contain no stale `setLayerOrder` API references; QDD checklist above can be executed
  with zero order wiring; active spec is deleted after promotion.
- Verification commands from the repository root when implementing: `bun run test:unit`, `bun run check`,
  `bun run lint`, `bun run format:check`, `bun run docs:check`, `bun run verify`, plus `bun run build` and commit
  deterministic rebuilt `dist/` with the implementation commit (library source, types and exports change); run
  `bun run test:e2e` because browser/WebGL rendering and demo fixtures change. This specification commit is docs-only:
  only `bun run docs:check` and formatting checks on touched docs are required.

## Open questions

Decisions needed before implementation; each has a recommendation above:

1. **Hidden DOM anchor.** Accept one inert `hidden`/`aria-hidden` `<span class="kymo-layer-anchor">` per mounted `<Layer>`
   as the only reliable way to know sibling order across keyed components/snippets (updating the "no DOM" and
   single-canvas-contract wording to permit anchors)? Alternatives are an explicit index/order prop (host bookkeeping) or
   a dedicated list component; both were rejected.
2. **Numeric-only `orderId`.** Confirm finite numbers only (negative/decimal allowed, strings rejected) rather than a
   string key or branded id-based ordering. Should `orderId` be exported as `OrderId` and should `LayerFrame` also
   expose the effective orderId (currently not proposed)?
3. **Invalid `orderId` handling.** Keep tolerant ignore-and-report-once semantics for non-finite/non-number runtime
   values, or throw from `Scene.addLayer`/`setConfig` for invalid values? The spec recommends tolerant, matching layer
   validation and the no-throw-from-frame/effect rule.
4. **Svelte `orderId` prop override.** Confirm no `orderId` prop on `<Layer>`/wrappers in the first pass (core
   `LayerConfig.orderId` remains the imperative escape hatch), or should wrappers expose an optional explicit override
   for exotic placements and how should it interact with position indices and removal?
5. **Explicit `orderId` mixing with position-managed layers.** Is documenting deterministic tie-breaks and advising
   one ownership model per scene sufficient, or do you want a reserved range/offset scheme for imperative layers added
   to a Svelte scene?
