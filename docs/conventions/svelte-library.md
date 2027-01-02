# Svelte library package

Applies to this SvelteKit 3 / Svelte 5 library package and its public entry points.

## Upstream guidance

Shares the official `svelte-core-bestpractices` and `svelte-code-writer` skills from `sveltejs/ai-tools` with the
SvelteKit convention; they are installed once in `.agents/skills/` and pinned in `skills-lock.json`.

## House rules

- The scaffold was created with the official `sv create` library template and the demo routes stay in `src/routes`.
  Library code stays in `src/lib`. Use `sv add` for official add-ons; do not build a custom demo framework.
- Public entries are explicit subpaths in `package.json` `exports`, backed by `src/lib/**/index.ts` (or, for a pure
  standalone module, the module file directly):
    - `kymo` (`src/lib/index.ts`) is the framework-agnostic analyzer, scene and three.js rendering entry.
    - `kymo/analysis` (`src/lib/analysis/index.ts`) is the Node-safe pre-analysis entry. It exports `types` then
      `default` and must have no DOM, three.js, Svelte or detection-library imports outside its allowed folder. Keep
      both synchronous `analyzeAudio` and cooperative `analyzeAudioAsync` (shared incremental generator pipeline,
      `yieldEveryMs`/`yieldTo`/`onProgress`/`signal` options, exact equal results, same validation errors); the
      async path must stay Node/browser-safe without browser globals or runtime dependencies (default yield
      `globalThis.scheduler.yield()` fallback `setTimeout(0)`).
    - `kymo/presets` (`src/lib/core/presets.ts`) is the Node-safe preset catalogue and registry entry for server-side
      validation/catalogues. It exports `types` then `default`, is backed directly by the pure core preset module
      (whose only imports are the pure paint value model and the pure signal-curve/signal-curve-presets modules), and
      must have no DOM, three.js or Svelte imports or side effects. It re-exports `SIGNAL_CURVE_PRESETS`,
      `listSignalCurvePresets`/`getSignalCurvePreset`, `buildSignalCurveIconPath`, `SIGNAL_CURVE_ICON_VIEWBOX` and
      `SignalCurvePreset` alongside gradient/palette presets.
    - `kymo/svelte` (`src/lib/svelte/index.ts`) is the Svelte component entry. It exports `types`, `svelte` and
      `default`.
      Keep the root `types` and `svelte` fallback fields, `"sideEffects": false`, and the `dist` `files` whitelist
      excluding tests.
- `prepack` runs `svelte-kit sync && svelte-package && publint`; `publint` belongs in the gate. `attw` is optional
  because it reports ESM-only/CJS and `.svelte` internal-resolution warnings that are expected for this package.
- The generated package output in `dist/` is tracked on `main` for now so `github:IZEDx/kymo` and Git URL installs
  work without Kymo's devDependencies, and so `bun link` consumers use the current build. `bun run build` regenerates
  it deterministically (`vite build && prepack`); after changing `src/lib/**`, exports or package metadata, rebuild
  and commit `dist/` with the change rather than hand-editing it. The committed tree mirrors the full `svelte-package`
  output (including emitted test modules and the copied asset), while the package `files` whitelist still excludes
  `dist/**/*.test.*` and `dist/**/*.spec.*` from npm tarballs. Local demo builds are served from `.svelte-kit/output`
  by `vite preview`; only the static Pages demo (`build-pages/`) and tool caches are written as ignored output. Keep
  `dist` ignored by Prettier, ESLint, `docs:check` and unit-test discovery even though Git tracks it. Keep `prepare`
  safe when installed from Git without devDependencies (`svelte-kit sync || echo ''`), and keep `prepack` as the npm
  publishing path; see `README.md` for install, local `bun link`, and switching back commands without committing
  linked dependency paths.
- `three` and `svelte` are peer dependencies, not bundled dependencies. Both are marked optional in
  `peerDependenciesMeta` so `kymo/analysis` and `kymo/presets` can be installed and imported in Node without them; the
  README and the API docs state that `kymo` and `kymo/svelte` require `three`, and `kymo/svelte` requires `svelte`.
  Matching dev dependencies (`three`, `@types/three`, `svelte`) are installed for local checks.
- Boundary layout: `src/lib/analysis` and `src/lib/core` are Node-safe/framework-agnostic (no three.js, no Svelte, no
  browser globals); `src/lib/render` may import three.js but not Svelte; `src/lib/svelte` may import Svelte, core and
  render. Built-in layer wrapper components live in `src/lib/svelte/layers/`; core Svelte primitives and helpers
  (`Scene.svelte`, `Layer.svelte`, `Reaction.svelte`, `Signal.svelte`, `CurveEditor.svelte`, `CurvePreview.svelte`,
  `WaveformSeeker.svelte`, `reaction-signals.ts`, `curve-editor.ts`, `context.ts`, `types.ts`, `getter.ts`,
  `media-analyzer.svelte.ts`, `waveform.ts`, `index.ts`) stay at the root of `src/lib/svelte/`. ESLint flat-config overrides in `eslint.config.js` enforce this with `no-restricted-imports` and
  `no-restricted-globals`; detection libraries are forbidden outside `src/lib/analysis`.
- `WaveformSeeker` is a standalone controlled seeker exported from `kymo/svelte` with props `peaks`, `duration`,
  `position`, `buffered`, `bufferedMode`, `disabled`, `label`, required `onseek`, optional `playedGradient?:
ColorInput` and `paint` (`WaveformSeekerPaint`: `wave`, `played`, `buffered`, `track` `ColorInput` fields and
  optional `palette` role fallbacks), `class` and `style`; `playedGradient` takes precedence over `paint.played` and
  omitted fields fall back to `--kymo-waveform-*` CSS custom properties. `bufferedMode` is the exported
  `WaveformBufferedMode = 'none' | 'line' | 'region' | 'waveform'` from `src/lib/svelte/types.ts` and defaults to
  `'waveform'`: no full-height block; paints muted/slightly-brighter-buffered/played waveform tiers (buffered tier
  slightly lightened from `buffered` or `wave` paint/palette with opacity floored, played clipped on top, no
  buffered tier when buffered does not exceed played), while `'line'` is a thin ~2px vertical buffered edge marker
  (hidden at `0`, right edge at `1`, resolved buffered paint/palette), `'region'` keeps the full-height shaded band,
  and `'none'` renders no buffered indication; the fallback bar honors all four modes. Keep its pure peak normalization/bucketing, SVG path, paint
  input selection, OKLCH-ramp gradient sampling (SVG stop/CSS helpers), buffered presentation/segment/brightening
  helpers, fraction/time, keyboard target, drag throttle and clock helpers in `src/lib/svelte/waveform.ts`, test them
  with `bun test`, and test rendered accessibility/pointer/keyboard/disabled/gradient/buffered-mode/SSR behavior
  through Playwright fixtures. It has no audio-element, analyzer or icon dependency, keeps `--kymo-waveform-*` CSS
  custom properties as the fallback when `paint` fields are omitted (so existing solid-color theming is backward
  compatible), renders supplied gradients as sampled SVG `<linearGradient>` stops/CSS `linear-gradient` across the
  full seeker width, and doubles as a fallback seek bar when `peaks` is empty.
- `CurveEditor.svelte` is a compact controlled editor exported from `kymo/svelte` (props `curve`, `bounds`,
  `editableBounds` default false, `editableEndpoints` default true, `aspectRatio` default `1 / 1`, `disabled`,
  `showGrid` default true, `label`, `description`, `class`, `style`, required `onchange`, optional `onboundschange`)
  rendering only the plot plus bottom X and right Y rulers; pure interaction/hit-testing/edit/label/bounds/path/snap/
  aspect helpers live in `src/lib/svelte/curve-editor.ts` and export from `kymo/svelte` alongside `CurveEditorProps`.
  Keep keyboard/a11y (`role="group"` plot, point/endpoint `role="button"`, segment `role="slider"`, bound inputs,
  `aria-live` `.kymo-curve-live`), double-click add/delete, drag point/bend, editable endpoint heights (`ns-resize`,
  x pinned), Escape restore, ruler bounds editing (click-select/type/Enter commit that blurs once without
  double-commit, blur commit, revert/steps, vertical up-increase/down-decrease drag with `ns-resize`, equal bounds
  drag apart with fallback span `max(1, |low|, |high|)` and min-span keyboard steps, ascending bounds sorted and
  clamped `low <= high` with min span, Y low bottom/high top, 36px Y ruler fitting 3+ digit labels), Shift 0.25 grid
  snap for points/endpoints/bend/bounds, symmetric curve bend geometry, controlled draft discard on release, a muted
  non-interactive `.kymo-curve-crosshair` (`pointer-events: none` on the marker and arms, clicks/drags pass through)
  and `--kymo-curve-*`/`.kymo-curve-*` hooks (`--kymo-curve-x-ruler-size`, `--kymo-curve-y-ruler-size`,
  `--kymo-curve-aspect-ratio`, `--kymo-curve-crosshair`, `--kymo-curve-crosshair-opacity` default `0.45`,
  data-editable-endpoints) aligned with the docs. `CurvePreview.svelte` (`CurvePreviewProps` exported) renders any `SignalCurve` with `buildSignalCurveIconPath`
  as a Lucide-style inline SVG (`curve`, `size`, `color`, `strokeWidth`, `absoluteStrokeWidth`, forwarded SVG
  attributes, default decorative `aria-hidden="true"`, explicit wins, SSR-safe); neither component imports Lucide or
  another icon package into `src/lib/**`, and there is no preset-row component or active preset matching helper.
- `<Layer>` registration lifecycle depends only on the stable `(scene, type, id)` keys; equality-guarded registration plus an in-place `$effect` calling `buildLayerConfigPatch`/`LayerHandle.setConfig` means recomputed descriptor/spread/param/paint/transform props update the live layer without removing/re-adding it or changing order. Unmount/key change disposes via `onDestroy`; children receive the reactive handle context. Every `<Layer>` (all typed wrappers delegate to it) emits one inert hidden `<span class="kymo-layer-anchor" hidden aria-hidden="true">` alongside its children; this is the only DOM a layer/wrapper renders (wrappers add no wrapper element) and the single-canvas contract permits these inert anchors. `<Scene>` creates one internal `LayerOrderRegistry` per component instance and provides it through internal context (not `useKymoScene`), surviving render-`Scene` rebuilds and isolated per Scene/nested Scene. A Layer owns a stable per-instance token/anchor, registers it on mount/unregisters on destroy, and reads a reactive position index `0..n-1` derived by the registry: a client-only `MutationObserver` (`childList: true`, `subtree: true`) on the scene root schedules coalesced microtask reconciliation that sorts connected registered anchors inside the root with `compareDocumentPosition` (document order, never effect/mount order). A dedicated equality-guarded `$effect` patches effective order changes through `handle.setConfig({ orderId })` only when the value changes; the registration effect reads order untracked and depends only on `(scene, type, id)`, so keyed moves, same-id type swaps, descriptor recomputes, nested components/snippets and out-of-order mount/unmount never remount/reset config/reactions/resources. Optional `orderId?: OrderId` on `<Layer>`/`LayerProps`/`WrapperLayerProps` overrides position reactively (effective `orderId` = explicit prop if given else position index; override layers still occupy a position index; mixed values sort by `(effectiveOrderId, registrationSequence)`; recommend one ownership model per scene and no range/offset scheme). Keyed component order is draw order (first child = bottom-most / rack first row), with no host order sync or imperative reorder API. SSR emits only the inert hidden anchors and touches no `window`/`document`/`MutationObserver`; client registration/hydration orders layers.
- `<Scene>` owns its `LayerOrderRegistry`, binds the `.kymo-scene` root for the observer, and renders the canvas, inert layer anchors, optional outline SVG and debug panel with no order/state UI. `<Scene>` exposes `debug?: boolean | DebugOptions` (`DebugOptions = { corner?: 'topLeft'|'topRight'|'bottomLeft'|'bottomRight', collapsed?: boolean, layers3D?: boolean, rows?: Partial<Record<DebugRowKey, boolean>>, style?: string, class?: string }`), `view3d?: boolean | View3DOptions` and pointer callback props (`onlayerpointerdown`/`move`/`up`/`enter`/`leave` receiving `LayerPointerEvent`), and renders the internal `DebugPanel.svelte` overlay. Export `DebugCorner`, `DebugOptions`, `DebugRowKey`, `DebugRows`, `NormalizedDebugOptions` types and the pure helpers/constants (`DEBUG_CORNERS`, `DEBUG_CORNER_LABELS`, `DEBUG_ROW_KEYS`, `DEBUG_ROW_LABELS`, `DEFAULT_DEBUG_CORNER`, `DEFAULT_DEBUG_ROWS`, `DEBUG_REFRESH_MS`, `DEBUG_PLACEHOLDER`, `DEBUG_LAYERS_3D_STORAGE_KEY`, `normalizeDebugOptions`, `formatDebugValue`, `readDebugLayers3D`, `writeDebugLayers3D`) from `src/lib/svelte/index.ts`; keep them pure in `src/lib/svelte/debug.ts`. Defaults: corner `topRight`, collapsed `false`, `layers3D` `true`, all rows on (`fps`, `frameMs`, `renderer`, `layerCount`, `drawCalls`, `triangles`, `textures`, `geometries`, `resolution`, `dpr`, `frames`), `'—'` placeholders, 4 Hz polling of `Scene.getStats()`, stored 3D preference default off. Root `.kymo-debug-panel` carries `data-testid`, `data-corner` and `data-collapsed`; expanded header `.kymo-debug-header` holds `.kymo-debug-toggle` (real button wrapping `.kymo-debug-title` "Debug" + `.kymo-debug-caret`, fills titlebar, `aria-expanded`, accessible name `Collapse debug panel`/`Expand debug panel`, click/keyboard toggle) plus `.kymo-debug-controls` holding `.kymo-debug-layers` (`aria-label`/`title` `3D layers view`, `aria-pressed`, inline SVG layers icon, rendered only when expanded and `options.layers3D` is true) and `.kymo-debug-corners`/`.kymo-debug-corner` separate buttons (`aria-pressed`), all rendered only when expanded; selected corner survives collapse/expand. `DebugPanel` is presentational for 3D (props `layers3D`, `onlayers3dtoggle`, `onopenchange`; no persistence or engine writes): `<Scene>` seeds its button state from explicit `view3d` enabled or defensive `readDebugLayers3D()` (default off, memory fallback) and writes via `writeDebugLayers3D()` under `kymo.debug.layers3d`. In debug-button mode A (`debug` set and `layers3D: true`) effective 3D = button-on && panel open (mounted+expanded): `DebugPanel` collapse/debug-off/unmount disables 3D without clearing storage and expanding/re-enabling restores it, driving `Scene.setView3D`; the outline overlay stays visible in 3D. In manual mode B (`debug` absent/false or `layers3D: false`) the `.kymo-debug-layers` button is absent and `view3d.enabled` (default off) drives 3D independent of the panel and without storage; reactive view3d changes apply config with equality guarding so unrelated rerenders keep runtime orbit/zoom. `Scene.view3D` is the live source; `.kymo-scene` carries `data-debug-3d="true|false"`. Collapsed `[data-collapsed='true']` is a compact ghost strip (`min-width: 0`, transparent background, no border/box-shadow/backdrop-filter, text-shadow legibility) hugging title+caret. Expanded glass defaults: `--kymo-debug-bg: rgba(8, 10, 20, 0.32)`, `--kymo-debug-border: rgba(255, 255, 255, 0.14)`, `--kymo-debug-fg: #f4f6ff`, `--kymo-debug-radius: 12px`, `--kymo-debug-font-size: 11px`, shadow `0 8px 24px rgba(0, 0, 0, 0.24)`. `corner`/`collapsed` seed initial panel state (runtime clicks persist while mounted across reactive `rows`/`style`/`class` changes; disabling/unmounting reseeds), `style`/`class` pass through to `.kymo-debug-panel`, and `--kymo-debug-inset`/`--kymo-debug-offset-x`/`--kymo-debug-offset-y` move the panel inward per corner, and `--kymo-debug-backdrop-filter` (default `blur(12px) saturate(140%)`, with `-webkit-backdrop-filter` fallback only under `@supports not (backdrop-filter: blur(1px))`) sets the panel backdrop filter (disabled when collapsed). Panel icons are inline SVG only; no icon package in `src/lib/**`. `.kymo-scene` carries `data-debug-3d="true|false"` for the effective 3D layers state.
- Per-layer outlines are `outline?: boolean | OutlineOptions` on `LayerConfig`/`LayerConfigPatch`, `<Layer>`/`LayerProps` and `WrapperLayerProps` (wrappers inherit through `...rest`), typed by core `OutlineInput`/`OutlineOptions`/`OutlineStyle`/`ResolvedOutline` re-exported from `src/lib/svelte/types.ts`. Omitted/`undefined` updates leave live outline unchanged; `false` clears it; `true` uses defaults (`solid`, `2` CSS px, `#f4f6ff`); an object replaces it with omitted fields defaulting. Render through the `<Scene>` SVG overlay from `Scene.getOutlines()`/`subscribeOutlines()` (projected TL/TR/BR/BL `corners` in flat and 3D; 3D appends muted `scope: 'scene'` scene-frame entries per visible outlined layer with `muteOutlineColor`, same style/thickness, never in flat), never per-layer DOM or canvas code, with `pointer-events: none` and `aria-hidden="true"`; pure option/geometry helpers (`outlineBoxCorners`, `outlineSceneCorners`, `outlineQuadPath`, `outlineQuadCornersPath`, `outlineDashArray`, `muteOutlineColor`, `buildOutlinePrimitive(s)`) live in `src/lib/core/outline.ts` and emit absolute-coordinate paths without a transform attribute (SVG paths expose `data-outline-scope` layer/scene). Export `LayerHit`, `LayerPoint`, `LayerPointerEvent`, `LayerPointerEventType`, `View3DOptions`, `View3DAngle`, `ResolvedView3D`, `View3DRotateButton` types and `VIEW3D_*` constants/normalizers from the appropriate public entries; `<Scene>` forwards pointer callbacks in both flat and 3D.
- Pure logic is tested with `bun test --isolate` inside `src/`; browser and WebGL behaviour is tested with Playwright
  on the demo routes. Tests must not require a DOM shim for pure analysis/core logic. Benchmarks use `mitata` in a
  command kept out of the fast verify gate once benchmarks exist.
- Reusable Svelte-aware helpers live in `.svelte.ts` rune modules (for example
  `src/lib/svelte/media-analyzer.svelte.ts`). Accept `MaybeGetter<T> = T | (() => T)` inputs and resolve them inside
  `$effect`/`$derived` so caller state stays reactive; keep the helper in `src/lib/svelte/getter.ts` rather than
  adding `runed` or another runtime dependency. Bindings expose reactive getters (`analyzer`, `error`), and docs tell
  consumers to read them in a reactive context rather than destructuring the binding once into static values. The
  Svelte entry ships no media-element-owning analyzer wrapper component: consumers own their `<audio>`/`<video>`
  element and pass it (or a live getter) to `useMediaAnalyzer`; the demo shell demonstrates a layout-owned element
  passed to pages through a context getter.
- Layer-owned config types flow into wrappers: component props type `params`, `paint` and `view` from each layer
  definition using `PartialConfig`, which keeps `Color`, `Gradient` and `Palette` values whole; wrappers for layers
  without view options omit the `view` prop. Color inputs accept `string | Color | Gradient`; presets are frozen
  importable objects from `kymo` or the Node-safe `kymo/presets` subpath (`TransGradient`, `RainbowGradient`,
  `EmberGradient`, `TransPalette`, `RainbowPalette`, `EmberPalette`, `DefaultPalette` and the extended built-in set),
  not implicit palette-name strings in paint fields. Consumers may enumerate or look up metadata with
  `listGradientPresets`/`listPalettePresets` and `getGradientPreset`/`getPalettePreset`/`resolveGradientPreset`/
  `resolvePalettePreset`, or create custom/overriding registries with `PresetRegistry`/`createDefaultPresetRegistry`.
- Reactive layer config props have uniform semantics: omitted/`undefined` props use defaults (or inherit analyzer
  pre-analysis for an omitted `preAnalysis`) on creation and leave the current value unchanged on updates; `{}` for
  `view`/`params`/`paint`/`transform`/`effects` resets to defaults; `preAnalysis={null}` disables the layer override;
  returning `preAnalysis` to `undefined` after an override does not restore analyzer inheritance (rebuild the layer).
  Wrappers must destructure config props without defaulting them to `{}`; `Video`'s and `Image`'s `src` props
  override `params.src` only when explicitly provided (explicit `''` clears it), and `Text`'s `text` prop follows the
  same rule for `params.text`. `<Scene>`'s `preAnalysis` effect reads both
  `preAnalysis` and `analyzer`, so a defined override re-applies on analyzer swaps, `undefined` leaves the analyzer's
  existing value untouched and `null` clears it.
- `<Reaction>` targets accept `ReactionTarget` string paths or `{ kind, property }` objects. Its props are `id`,
  `layer`, `target`, reaction-level `mode` and `compose`, optional `signals` array and `children`; there are no flat
  `signal`/mapping props. Prop `signals` entries come first in array order, followed by mounted child `<Signal>`
  entries in registration order. Any change to reaction props, the `signals` array/entries or a child entry removes
  and re-adds the reaction, resetting all per-signal follower `envelope` state (an in-place reaction update API is
  deferred); arrays and entries are immutable registration snapshots (replace them rather than mutating, with
  `input`/`output` pairs copied and `curve` normalised by `combineReactionSignals`). `<Reaction>` renders no DOM
  wrapper and only runs its `children` snippet.
- `<Signal>` (`Signal.svelte`, exported as `Signal` from `kymo/svelte`) registers one `ReactionSignal` entry with
  the nearest `<Reaction>` through the reaction context and a stable per-child token, updating its entry in place
  on prop changes. Its props are `signal` plus optional `input`, `curve`, `output`, `attack` and `release` (no
  `mode`/`compose`/`id`/`children`); optional `input`/`output` default to `[0, 1]` and `curve` defaults to the linear
  preset; retired `range`/`to`/`smoothing`/`threshold` and string/tuple curves are rejected by types. It renders no DOM,
  throws `<Signal> must be used inside <Reaction>` outside a reaction, and unregisters on teardown without leaks.
  Child registration is client-side effect-driven and SSR-safe; initial child settling is deferred/coalesced so no
  partial or empty reaction writes targets. Reordering mounted keyed children may preserve registration order, so
  use the `signals` prop or keyed remounts when deterministic order matters. Empty/omitted signals with no children
  are allowed and inert.
- `useMediaAnalyzer` reads `media`, `context` and `clock` reactively and rebuilds the analyzer when they change,
  updating `fftSize`/`waveformHistorySeconds`/`preAnalysis` in place and exposing setup errors through `error`. Because
  browsers allow only one `MediaElementAudioSourceNode` per media element, applications share/reuse the analyzer or
  pass an existing source to `createAnalyzer(source)`; do not expect internal source caching. `createMediaAnalyzer`
  closes its own-created `AudioContext` on setup failure/disposal and never closes a supplied context.
- Reaction signals use the typed `SignalRef` union from core: paramless built-ins and signals whose params are all
  optional (including `energy` with optional `minHz`/`maxHz` bounds) accept shorthand strings or `{ name }` objects
  with optional `params`; required-param signals require `{ name, params }`; custom signals use `customSignal(name)`.
  `bandEnergy` is removed (a custom signal with that name may be registered). `SignalParamsMap` is
  declaration-mergeable for custom literal names; equivalent refs canonicalize to one cache key, handle and trigger
  state (first ref kept in `SignalHandle.ref`, key order preserved for non-empty params). `Reaction.svelte` and
  `Signal.svelte` share `ReactionProps`/`SignalProps` from `src/lib/svelte/types.ts`, and reaction-signal context
  types/hooks live in `src/lib/svelte/context.ts`.
- Exported public types, context helpers and Svelte component props carry JSDoc hover documentation grounded in
  implementation behaviour: what each value controls, its effect, units and ranges, defaults, constraints,
  interactions, reactivity/rebuild semantics and callback/snippet timing rather than restated names. This includes
  `<Reaction>`/`<Signal>` props, reaction-signal context helpers, `CurveEditor`/`CurvePreview` props and type
  re-exports (shaping order, optional `output` default `[0, 1]`, `compose`/`mode`, energy bounds, curve model and
  editor keyboard/pointer semantics, registration/reset/SSR semantics). Shared prop types live in
  `src/lib/svelte/types.ts`; component-specific props are documented directly on the component's `$props()` type
  (inline JSDoc survives `svelte-package` into the generated `.svelte.d.ts`, so inspect `dist/` after `bun run
build`). Layer-owned schema types keep their JSDoc at their source declaration and remain documented through the
  re-exports in `src/lib/svelte/types.ts`.
- After changing exports, entry files or package metadata, run `bun run build`, inspect `dist` and `publint` output,
  not only `svelte-check`, and commit the rebuilt deterministic `dist/` with the source change.

## Pitfalls

- `types` must be the first condition in each export object, and every exported path must exist in `dist` after
  `svelte-package` runs. `svelte-package` transpiles per file and does not bundle.
- The `svelte` condition is for the Svelte component entry; plain JS entries use `types` and `default`.
- `svelte-package` transpiles per file; write relative imports with their `.js` extension in source (especially
  Node-safe entries such as `kymo/analysis` and `kymo/presets`) so the built `dist` imports directly in Node ESM.
- Peer metadata is package-wide, not per export. Optional peers still have to be documented as required for the
  entries that import them.
- `dist/` is tracked generated output: never hand-edit it, and do not add other generated directories (`build-pages/`,
  `.svelte-kit/`, `test-results/`, `node_modules/`, logs) to Git. A local `bun link` dependency and any absolute or
  `link:` path are local-only and must not be committed.
