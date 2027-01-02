# AGENTS.md

Kymo is a standalone audio analysis and visualization library presented as a single package with four entries:
Node-safe pre-analysis (`kymo/analysis`), Node-safe preset catalogue (`kymo/presets`), a framework-agnostic
analyzer/scene/three.js rendering engine (`kymo`) and composable Svelte 5 components (`kymo/svelte`). It serves both
detailed embedded analysis displays and fullscreen stylistic visualizers, and must stay extensible for future layers
and 3D visualizers. See
[docs/architecture.md](docs/architecture.md) for the current system shape.

## Start here

- [docs/meta/doc-strategy.md](docs/meta/doc-strategy.md) owns the document contract, ownership, update triggers and the
  specification lifecycle.
- [docs/architecture.md](docs/architecture.md) is the current shape of the system and where code belongs.
- [docs/decisions.md](docs/decisions.md) records durable decisions and rejected alternatives.
- [docs/conventions/](docs/conventions/) holds the adopted technical conventions, which are authoritative here:
    - [docs/conventions/bun.md](docs/conventions/bun.md)
    - [docs/conventions/sveltekit.md](docs/conventions/sveltekit.md)
    - [docs/conventions/svelte-library.md](docs/conventions/svelte-library.md)
    - [docs/conventions/three-webgl.md](docs/conventions/three-webgl.md)
    - [docs/conventions/lucide-svelte.md](docs/conventions/lucide-svelte.md)
    - [docs/conventions/gate.md](docs/conventions/gate.md)
    - [docs/conventions/playwright-e2e.md](docs/conventions/playwright-e2e.md)
    - [docs/conventions/docs-check.md](docs/conventions/docs-check.md)
- [docs/extending.md](docs/extending.md) is the guide for adding layers, reactions and signals, with templates in
  `docs/templates/`.
- [docs/operations/deploy.md](docs/operations/deploy.md) owns build artifact classes (`dist/` library package vs
  `build-pages/` static demo), local `/kymo/` preview/check, Pages trailing-slash deep links/fallback and zero-CI
  GitHub Pages deployment from the orphan `gh-pages` branch.
- `docs/specs/` holds active specifications only; [rotation reaction mode](docs/specs/rotation-reaction-mode.md) is
  active and not yet implemented. A finished specification is promoted and deleted; there is no archive or completed
  folder and no status list to maintain.
- [README.md](README.md) is the human command reference and package overview.

## Current work

All v1 and follow-up work is implemented: in-house pre-analysis, the shared analyzer/views/signals/reactions engine
(including layer-owned `params`/`paint`/`view` schemas, the color/gradient/palette value model, importable presets and
their metadata registry with a Node-safe `kymo/presets` subpath for server-side validation/catalogues, path-based
reactions and multi-signal reactions with reaction-level `mode`/`compose`, merged `energy` optional bounds, and the
tempo-synced `lfo` signal with ordered note-length rate options replacing the retired `beatPhase`), per-layer
`blur`/`hue`/`brightness`/`saturation`
effects, three.js rendering with the twelve built-in layers (`video`, `image`, `level`,
`shape`, `text`, `spectrum`, `radial-spectrum`, `oscilloscope`, `lookahead-waveform`, `psyscope`, `goniometer`,
`spatial-meters`), a discoverable layer catalogue with flat `params` UI metadata (including the video layer's
video-only `src` URL and validation/fallback, the image layer's `src`/`fit` controls and `options` select metadata),
in-place `Scene` resize redraw without a blank frame, composable Svelte components (`Reaction` with `signals` arrays and child
`<Signal>`, `useMediaAnalyzer`, the standalone controlled `WaveformSeeker` with paint props/OKLCH played gradients and
buffered display modes (`waveform` default, `line`, `region`, `none`), typed layer wrappers including `<Text>`), a
shared demo shell with sidebar navigation and a sticky sidebar player (four-track selector, default-waveform
waveform seeker fed by the fixed 256-bucket `PreAnalysis.waveform` display envelope, transport, volume/mute) whose
single hidden audio element is passed through Svelte context, cooperative
`analyzeAudioAsync` demo pre-analysis with cancellable progress state, a `<Scene debug>` floating stats panel backed by
`Scene.getStats()`/`SceneStats` with corner/collapse/row controls and `style`/`class`/CSS-variable styling hooks, and
per-layer `outline` overlays driven by `Scene.getOutlines()`/`subscribeOutlines()` with projected corners and pure
`src/lib/core/outline.ts` resolution/SVG geometry helpers, numeric `orderId` draw ordering with Svelte component-position
anchors, a configurable 3D view (`Scene.view3D`/`setView3D`/`rotateView`/`zoomView`, default off, yaw `-20`/pitch `28`/zoom `1`,
drag orbit + wheel zoom, `rotate`/`zoomControl`/`rotateButton` config) with outlines projected in 3D, engine hit-testing
(`hitTest`/`hitTestAll`, topmost-first `hits`) and canvas pointer events (`subscribeLayerPointer`, `<Scene>` pointer callback
props) in flat and 3D, the debug panel's persisted 3D layers toggle (`.kymo-debug-layers`, `kymo.debug.layers3d`,
`DebugOptions.layers3D`), the anchor-anchored box positioning model (nine point anchors, mixed px/% `Length`,
inward-positive offsets, locked-dimension `size` on radial-spectrum/goniometer, unit-preserving unit-aware reaction
targets), pure Node-safe manipulation helpers (hit regions/cursors, flat/3D pivot-relative move/resize proposals,
scene start/centre/end-line snapping with `SnapGuide` results, box helpers), opt-in outline `resizeCursor` hover
cursors, rotate-button combo arrays with modifier matching/camera arbitration, high-level `layerMove`/`layerResize`
event streams (`subscribeLayerMove`/`subscribeLayerResize`, `<Scene onlayermove onlayerresize>`) with guide payloads,
3D-only muted scene-bounds outlines per visible outlined layer, the `/manipulation` demo (guide lines and 3D
scene bounds), the arbitrary signal curve model and mapping (pure Node-safe `src/lib/core/signal-curve.ts` with
free endpoint heights, sorted control points and geometric per-segment curvature `p = 1/(1-|k|)`,
`v = q >= 0 ? 1 - (1-u)^p : u^p`; exact evaluation; bounds coercion; legacy curve migration/serialization; frozen
`src/lib/core/signal-curve-presets.ts` catalogue `linear`/`exp`/`log`/`ease`/`smoothstep`/`step`/`gate`/`steep` plus
deterministic SVG icon paths exported from `kymo` and `kymo/presets`; reactions using
`input`/`curve`/`output`/`attack`/`release` with `ReactionSignalState` holding only `envelope`; compact controlled
`<CurveEditor>` (editable endpoints default on, ascending bounds, vertical bounds scrub including equal-bounds
drag apart, Enter commits and blurs bounds, Shift grid snap, muted non-interactive crosshair, aspect-ratio
prop/CSS variable) and Lucide-style `<CurvePreview>` from `kymo/svelte` with pure helpers in
`src/lib/svelte/curve-editor.ts`; and the `/curve` demo with a 3/2 editor, insert-only preset previews and toggles),
tests and benchmarks. All
completed specifications, including this signal curve mapping round, the positioning/manipulation round, the
type-surface compatibility decisions, the multi-signal reaction and `energy` refactor and layer ordering, have been
promoted into the architecture, decisions, conventions and guides and deleted. The active specification is
[rotation reaction mode](docs/specs/rotation-reaction-mode.md), not implemented yet. The demo is also built as
a static GitHub Pages project site at `https://izedx.github.io/kymo/` with base path `/kymo/`, published from the orphan
`gh-pages` branch by `bun run deploy:pages`; see [docs/operations/deploy.md](docs/operations/deploy.md). The generated
library package output in `dist/` is tracked on `main` for now so consumers can install directly from GitHub; run
`bun run build` and commit deterministic `dist/` alongside library source changes. Local demo builds are served from
`.svelte-kit/output` by `vite preview`; only the static Pages demo (`build-pages/`, route directories with
`trailingSlash = 'always'` and `404.html` fallback) is written as a static demo artifact. Loudness and per-channel
peaks remain backlog extensions via the documented seams.

## How to work

- Use `bun`, `bunx` and `bun run` for everything; no npm, npx, pnpm or yarn.
- Follow [docs/conventions/gate.md](docs/conventions/gate.md) for checks, e2e and review; commands are in
  [README.md](README.md). Run `bun run build` after moving or exporting files because `svelte-check` alone does not
  catch broken package output. After changing library source, exports or package metadata, commit the rebuilt
  deterministic `dist/` with the source change so direct GitHub installs match `main`.
- Read the convention that owns the area before changing it. Update documents with the change that makes them true,
  following the update rules in the document strategy.
- Update `package.json` `exports`, peer metadata and the package conventions together when entry points change.
- Tool-owned metadata (`.agents/`, `skills-lock.json`) and the copied `scripts/check-docs.ts` are excluded from
  formatters, linters and the document map.
- Retired documents are deleted; never create archive or completed folders. Git history is the record.
- Ask when requirements, edge cases or architecture are unclear. A question costs a turn; a wrong guess costs a rewrite.

## Pitfalls

- SvelteKit 3 uses `vite.config.ts`; do not add `svelte.config.js`. `src/routes/+layout.ts` sets
  `export const ssr = false` because WebGL, Web Audio and browser pre-analysis are client-only. Keep demo loading on
  the layout's cooperative `analyzeAudioAsync` path (`loadDemoPreAnalysisForTrack` with `AbortController` and
  `onProgress`); pages render immediately without route top-level `await` and read pre-analysis/progress from the
  shared context. Do not reintroduce synchronous `analyzeAudio` on the browser main thread or Svelte's experimental
  async compiler flag only for route loading.
- The demo shell layout owns the sidebar and the single persistent hidden `<audio preload="auto">` in the sticky player
  at the bottom of the sidebar, passed to pages via the live context getter in `src/routes/demo-audio-context.ts`.
  `src/routes/DemoPlayer.svelte` owns the selectable four-track list plus `Open local file…` picker,
  `WaveformSeeker` using the default `'waveform'` buffered mode, transport buttons and volume/mute controls; the
  `/waveform` route also renders a four-mode `WaveformSeeker` showcase; `src/routes/demo-player-context.ts` exposes the
  current track and reactive pre-analysis status/progress/data/error. Local files play through the same shared audio
  element and use an object URL revoked on replacement/unmount; pre-analysis is skipped above 64 MiB with fallback
  UI. Pages render immediately, read both context getters synchronously, call `useMediaAnalyzer` themselves with the
  shared demo `AudioContext` from `src/routes/demo-audio-source.ts` (one cached `MediaElementAudioSourceNode` per
  element) and `preAnalysis: () => player.preAnalysis`, show a visible alert on `binding.error`, and mount `<Scene>`
  once the analyzer is ready (waveform/psyscope also wait for ready-or-unavailable pre-analysis and show
  progress/loading UI). Switching tracks reuses the same element and source node, aborts the previous pre-analysis
  request, refreshes metadata/duration/waveform/pre-analysis/progress, and preserves play intent. The fullscreen demo
  stays inside the layout content area beside the sidebar (no fixed viewport overlay). Do not reintroduce per-page
  audio elements, a bottom player bar, a back button, or an element-owning analyzer wrapper component; the library
  exposes `useMediaAnalyzer` only.
- `#lib` is the only library alias (declared in `package.json` `imports`); do not use `$lib` or add another alias.
- `WaveformSeeker` is a public controlled component
  (`peaks`/`duration`/`position`/`buffered`/`bufferedMode`/`playedGradient`/`paint`/`onseek`) with pure helpers in
  `src/lib/svelte/waveform.ts` (including OKLCH gradient-paint sampling into SVG/CSS stops, top-level
  `playedGradient?: ColorInput` taking precedence over `paint.played`, the `WaveformSeekerPaint` roles
  `wave`/`played`/`buffered`/`track` plus `palette` fallbacks with CSS custom properties as the omitted-paint fallback,
  and buffered-mode presentation/brightening helpers); keep it independent of audio elements, analyzers and icons.
  `bufferedMode` defaults to `'waveform'` (no full-height band; muted, slightly brighter buffered-only and played
  tiers plus a brightened fallback-bar segment), `'line'` is a thin ~2px vertical buffered edge marker (hidden at
  `0`, right edge at `1`), `'region'` is the full-height shaded band, and `'none'` renders no buffered indication;
  the fallback bar honors all four modes. Export `WaveformBufferedMode` from `src/lib/svelte/types.ts`, keep the
  default `'waveform'` without a full-height block, and test both helpers and component harness/SSR. Demo controls use direct
  per-icon `@lucide/svelte` imports as a dev dependency per `docs/conventions/lucide-svelte.md`; never import Lucide
  or another icon package from `src/lib/**` or bundle it into `dist`.
- Demo static asset URLs (audio, video, images) must use `asset(...)` from `$app/paths` and route links must use
  `resolve(...)` from `$app/paths`; never hardcode root-relative `/...` asset paths. `paths.base` stays empty for
  normal `dev`/`build:demo`/`preview`/`e2e`/library builds and becomes `/kymo` only in Vite `pages` mode
  (`bun run build:pages`). Local demo builds (`bun run build:demo`, also run by `bun run build`) have no static
  output directory and are served from
  `.svelte-kit/output` by `vite preview`; `scripts/demo-build.ts` stamps the build inputs so
  `scripts/e2e-preflight.ts` fails fast on a missing or stale build before Playwright starts. E2E never builds inside
  its server lifecycle: `bun run test:e2e` uses the prebuilt demo build (built once per head, reused from `verify`),
  Playwright `workers: 2`/`fullyParallel: true` with explicit serial `test.describe` blocks preserved, Chromium only
  and `trace: 'retain-on-failure'`. Specs import `test`/`expect` from `e2e/fixtures.ts`, whose worker-scoped fixture
  starts a fresh `vite preview` per worker on an ephemeral loopback port and never reuses a running server
  (`--bypass-lock` allows parallel previews), setting `baseURL`; there is no dev server. `src/routes/page.svelte.e2e.ts`
  and all `e2e/*.e2e.ts` specs import the fixture. Pages builds write `build-pages/` and skip `prepack`, keeping
  library `dist/` output separate. `src/routes/+layout.ts` sets `trailingSlash = 'always'`; Pages routes are
  `<route>/index.html` directories so static hosts serve `/kymo/<route>/` directly and redirect `/kymo/<route>` with
  301, while unknown paths use `404.html`. `bun run check:pages` uses the same static semantics through
  `scripts/preview-pages.ts` and verifies direct deep links, redirects, fallback, navigation and files under `/kymo/`;
  `scripts/pages-artifact.ts` owns shared route/artifact checks. `bun run deploy:pages` builds, verifies and
  force-updates only `refs/heads/gh-pages` with the contents of `build-pages/`; keep deployment zero-CI and never
  commit demo output (`build-pages/`, `.svelte-kit/`) to `main` or write credentials into `.git/config`. The library
  package output `dist/` is the intentional exception tracked on `main` for GitHub installs.
- `three` and `svelte` are optional-metadata peers; the core and analysis folders must stay free of three.js/Svelte and
  the analysis folder must stay free of browser globals. The ESLint overrides enforce this. `analyzeAudioAsync` shares
  the incremental generator pipeline with `analyzeAudio` so both return exact equal results; its default yield uses
  `globalThis.scheduler.yield()` or `setTimeout(0)` (Node/browser-safe) with `yieldTo` override, `onProgress` and
  `AbortSignal` cancellation. Keep `kymo/analysis` dependency-free and test async equivalence/progress/cancellation in
  Node/Bun plus browser demo responsiveness. Pre-analysis carries both signed min/max `peaks.tiers` (leave their
  layer/lookahead semantics unchanged) and top-level `waveform: number[]` (exactly 256 finite `0..1` values, validated
  by `parsePreAnalysis`): per-bucket mono-mix RMS over proportional ranges mapped through
  `0.9 * (rms / maxRms)^0.6` with 256 zeros for silence. Keep it at 256 buckets (below `WaveformSeeker`'s 400 budget);
  the demo passes `preAnalysis.waveform` directly to `WaveformSeeker` instead of deriving peaks from `peaks.tiers`.
- Demo chrome uses direct per-icon imports from `@lucide/svelte` as a dev dependency per
  [docs/conventions/lucide-svelte.md](docs/conventions/lucide-svelte.md); keep Lucide out of `src/lib/**` and the
  published `dist/` bundle and do not add shadcn or another icon package.
- `dist/` is tracked on `main` temporarily for installs directly from GitHub (`github:IZEDx/kymo` or a Git URL) and
  for local `bun link` development. `bun run build` regenerates it deterministically via `svelte-package` and
  `publint`; never hand-edit `dist/` or commit `build-pages/`, `.svelte-kit/`, `test-results/`, `node_modules/` or
  logs. Keep `dist` ignored by Prettier, ESLint, `docs:check` and unit-test discovery even though Git tracks it. Keep
  `prepare` safe for Git installs without devDependencies (`svelte-kit sync || echo ''`), and keep `prepack` as the
  npm publish build/publint path; the `files` whitelist excludes `dist` test modules from npm tarballs. Consumers
  should use `bun link` locally and must not commit linked dependency paths.
- `svelte-package` transpiles per file, not bundling; every exported path must exist under `dist` and `types` must be
  the first condition in each export entry.
- Do not add a `runed` dependency. Svelte-aware helpers use local `.svelte.ts` modules and the `MaybeGetter<T>` getter
  convention in `src/lib/svelte/getter.ts`; `useMediaAnalyzer` returns reactive getters that consumers must read
  reactively (not destructure once into static values).
- `<Scene>` keeps the single canvas contract: the only DOM in `src/lib/svelte/Scene.svelte` is the `<canvas>`, the
  non-interactive `aria-hidden` SVG outline layer (`pointer-events: none`, above canvas, below debug; visible in both
  flat and 3D views), the `<Scene debug>` panel and layer-emitted inert hidden
  `<span class="kymo-layer-anchor" hidden aria-hidden="true">` anchor markers (one per mounted `<Layer>`; no layout,
  pointer, focus or accessibility role). Never draw layer-specific outlines in individual layers or add icon-package
  imports to `src/lib/**`. `outline?: boolean | OutlineOptions` lives on `LayerConfig`, `LayerConfigPatch`, `<Layer>` and
  `WrapperLayerProps` (`false`/omitted off, `true` defaults `solid`/`2` px/`#f4f6ff`, object overrides
  `color`/`thickness` clamped `1..16`/`style` `solid`|`dotted`|`corners`/`resizeCursor` default `false`, gradients
  sample midpoint; `undefined` updates leave it unchanged, `false` clears, object replaces with defaults). The engine exposes
  `getOutlines()`/`subscribeOutlines()` using resolved transform boxes/rotations and projected TL/TR/BR/BL `corners`
  (flat corners or orthographic 3D projection at the layer's depth; snapshot key includes corners and scope),
  ignoring hidden layers; pure option/geometry helpers in `src/lib/core/outline.ts` (`outlineBoxCorners`,
  `outlineQuadPath`, `outlineQuadCornersPath`, `outlineDashArray`, `outlineSceneCorners`, `muteOutlineColor`,
  `buildOutlinePrimitive(s)`, `SCENE_OUTLINE_ALPHA_FACTOR`/`SCENE_OUTLINE_MUTE_RATIO`) build absolute-coordinate SVG
  paths with no transform attribute and export from `kymo`. Geometry entries carry optional `scope` (`'layer'`
  default, `'scene'` for 3D-only scene bounds) and `buildOutlinePrimitive`/SVG paths expose `scope` as
  `data-outline-scope`; in 3D only, `getOutlines()` appends one muted `scope: 'scene'` entry per visible outlined
  layer after all layer entries (same `layerId`/order, axis-aligned scene-frame corners `(0,0),(W,0),(W,H),(0,H)` in
  scene CSS px, same style/thickness/dash, muted colour via `muteOutlineColor`, `resizeCursor: false`, center/size of
  the scene frame), and emits none in flat mode or for hidden/no-outline layers. `resizeCursor: true` only opts into
  hover resize regions/cursors (8 CSS px edge bands, 12 CSS px corner zones, corners beat edges,
  tiny/degenerate/edge-on body; no drawn handles/DOM); geometry carries the flag.
- Positioning model: `src/lib/core/transform.ts` owns the nine point anchors (`ANCHORS`: `topLeft`, `topCenter`,
  `topRight`, `leftCenter`, `center`, `rightCenter`, `bottomLeft`, `bottomCenter`, `bottomRight`; default `center`;
  `fill`/`top`/`bottom`/`left`/`right` removed, unknown runtime anchors -> `center`), mixed `Length` values (`number`
  CSS px, `'N%'`, normalized `'Npx'`), inward-positive `x`/`y` offsets, free `width`/`height` (default `100%` each)
  and locked square `size` (default `100%` of `min(sceneW,sceneH)`); percent bases are scene width for x/width, height
  for y/height; derived percentages round to <=3 decimals; resolved dimensions clamp >=1 CSS px; no position clamp
  so layers may sit off-canvas; rotation/mirror around the box centre. `DEFAULT_TRANSFORM` is centered full scene,
  `DEFAULT_LOCKED_TRANSFORM` centered `size: 100%`; `resolveTransform(input, scene, { lockedDimensions?, scaleX?,
scaleY? })` returns `ResolvedTransform` without `scaleX`/`scaleY`; `normalizeTransform`/`switchAnchor`/`anchorPoint`/
  `anchorSigns`/`parseLength`/`formatLength`/`normalizeLength`/`resolveLength`/`convertLength` are exported from core
  and root. `LayerDefinition.lockedDimensions?: boolean` (default false; `radial-spectrum` and `goniometer` true,
  inspectable via `LayerRegistry.get`/`list`) selects `size` and drops `width`/`height` during normalization.
  Reactions on `transform:x/y/width/height/size` preserve the stored field unit and operate numerically in it
  (`'10%'` + add 5 -> `'15%'`; `100` px + add 10 -> `110`; replace sets numeric value in current unit);
  `transform:scale`/`scale.x`/`scale.y` are transient multipliers; free layers ignore `size`; locked layers accept
  only x/y/size plus total `scale` and ignore width/height/scale.x/scale.y without throwing.
- Manipulation seam: pure Node-safe helpers in `src/lib/core/manipulation.ts` (exported from `kymo`, most also from
  `kymo/svelte`) own `classifyHitRegion`/`hitRegionFromHit`, `hitRegionCursor`, `proposeMove`/`proposeResize`
  (flat/3D inverse projected affine basis, local axes through rotation, unit-preserving writes, min 1px),
  `proposeMoveWithGuides`/`proposeResizeWithGuides`/`snapProposedBoxWithGuides` (same plus `SnapGuide[]` results;
  plain helpers keep `ProposedBox` returns for compatibility). Resize is anchor-pivot relative per axis:
  left-column anchors resize from LEFT changes x with opposite end fixed and RIGHT leaves x unchanged; right-column
  RIGHT changes x with start fixed and LEFT leaves x unchanged; centre-column x never changes and both edges mirror
  around the fixed horizontal centre (width delta = 2 * local pointer delta); top-row TOP changes y with bottom
  fixed and BOTTOM leaves y unchanged; bottom-row BOTTOM changes y with top fixed and TOP leaves y unchanged;
  middle-row y never changes and top/bottom drags mirror symmetrically (height delta = 2 * delta). Locked squares
  derive size candidates per dragged axis (double on centre-column/row, single on outer axes), corners pick the
  larger candidate, perpendicular positioning follows the same anchor-pivot rule, min 1px and square preserved.
  Snapping targets per axis are scene start edge (`0`), centre (`size/2`) and end edge (`size`), ~8 CSS px screen
  tolerance through 3D projection, non-strict no clamp/no suspend modifier. Move snapping aligns start/end edges to
  start/end as before and box start/centre/end to scene centre; resize snapping aligns dragged edge(s) to all three
  targets per axis using the pivot rule (centre anchors width/height = 2 * signed pivot-to-target distance, outer
  anchors opposite fixed, locked size per pivot rule) and emits only guides whose box line actually landed on the
  target. `SnapGuide = { axis: 'x'|'y', position, target: 'edgeStart'|'center'|'edgeEnd', source:
'start'|'center'|'end' }` (`SnapProposalResult = { box, guides }`). Also `boxFromTransform`/`normalizeProposedBox`/
  `resolveProposedBox`/`applyProposedBox`, constants `LAYER_INTERACTION_SLOP` (5), `SCENE_SNAP_TOLERANCE` (8),
  `RESIZE_EDGE_BAND` (8), `RESIZE_CORNER_SIZE` (12), `MIN_BOX_SIZE` (1). `Scene.subscribeLayerMove`/
  `subscribeLayerResize` and `<Scene onlayermove onlayerresize>` arm tracking only while a handler is subscribed,
  apply 5 CSS px slop, single active pointer, capture during started gesture, emit `LayerInteractionEvent` (`kind`,
  `phase: start|change|end|cancel`, `layerId`, `region`, `pointerId`, `pointerType`, scene `x`/`y`, press `hit`,
  `start`/`box` free-or-locked `ProposedBox` union with snapping, `guides` (`start`/`change`/`end` carry that
  proposal's guides; `cancel` keeps the last known guides; `[]` when none), `locked`), cancel on
  pointercancel/lostpointercapture/Escape/layer removal/scene disposal, and never mutate/revert transforms (no
  selection/editing/undo state). Camera arbitration: matching mouse rotate combos are claimed at press before layer
  events; non-matching presses reach layers; touch/pen never start camera orbit. The `/manipulation` demo draws
  active snap guide lines/readouts and shows 3D muted scene-bounds outlines.
- 3D rotate/cursor policy: `view3d.ts` `View3DRotateButton` values are `left`/`middle`/`right` plus `shift_`/`ctrl_`/
  `alt_` variants (`primary`/`secondary` renamed with no aliases); `View3DOptions.rotateButton` accepts one combo or
  array, normalizes to non-empty array (invalid dropped, omitted/empty -> `['left']`), and matches DOM button plus
  exact shift/ctrl/alt set (meta ignored). A change in array content ends active orbit drag in `setView3D`; cursor
  precedence is active orbit `grabbing` > configured modifier/unmodified-left rotate grab > opt-in outline resize
  cursor > existing 3D `zoom-in`/default. The `/level` demo uses the updated combo selector; `/manipulation`
  demonstrates flat/3D pivot-relative move/resize, centre/edge snapping with drawn guide lines and event guide
  readouts, 3D muted scene-bounds outlines, anchor switch, locked radial resize, rotate combos, modifier cursor and
  Escape cancel restore.
- `Scene.getStats()` (`SceneStats = FrameStats & { layerCount, width, height, pixelRatio, drawingBufferWidth,
drawingBufferHeight, drawCalls, triangles, geometries, textures, renderer }`) reads draw-time-smoothed fps/frame
  time plus three renderer info; `frameStats` is unchanged. `debug?: boolean | DebugOptions` on `<Scene>` (default
  off/omitted; `true` = `corner:'topRight'`, expanded, all `rows` on) shows the ~4 Hz polled panel with rows
  `fps`/`frameMs`/`renderer`/`layerCount`/`drawCalls`/`triangles`/`textures`/`geometries`/`resolution`/`dpr`/
  `frames`; a row with no data shows `—`. The header's `.kymo-debug-toggle` button wraps `.kymo-debug-title`
  ("Debug") and `.kymo-debug-caret`, fills the titlebar (`flex: 1`) and toggles collapse on click or keyboard
  (`aria-expanded`, `aria-label` "Collapse debug panel"/"Expand debug panel"); the corner group
  `.kymo-debug-corners`/`.kymo-debug-corner` (separate buttons with `aria-pressed`) is rendered only when expanded,
  while selected corner state survives collapse/expand. Collapsed `.kymo-debug-panel[data-collapsed='true']` is a
  compact ghost strip hugging the title+caret with `min-width: 0`, transparent background, no border, no
  box-shadow and no backdrop-filter (text shadow keeps it legible over the canvas), still positioned by
  corner+offsets. Expanded defaults are a more transparent glass (`--kymo-debug-bg: rgba(8, 10, 20, 0.32)`,
  `--kymo-debug-border: rgba(255, 255, 255, 0.14)`, default shadow `0 8px 24px rgba(0, 0, 0, 0.24)`).
  `corner`/`collapsed` seed initial panel state (runtime clicks persist while mounted and survive reactive
  `rows`/`style`/`class` updates; disabling/unmounting reseeds), `style` is a reactive inline style passthrough and
  `class` appends to `.kymo-debug-panel`. `DebugOptions` includes `layers3D` (default `true`; non-boolean -> `true`,
  explicit `false` hides the button). `DebugPanel` holds no own 3D state/persistence: `<Scene>` owns `button3DOn`
  (seeded by explicit `view3d` boolean/`enabled`, else `readDebugLayers3D()` default off; runtime `.kymo-debug-layers`
  toggles it and writes `'true'`/`'false'` under `DEBUG_LAYERS_3D_STORAGE_KEY = 'kymo.debug.layers3d'` via defensive
  in-memory fallback). Mode A (`debug` with `layers3D: true`): expanded header shows `.kymo-debug-layers` (`aria-label`/
  `title` `3D layers view`, `aria-pressed`); effective 3D = button on && panel open (mounted && expanded), so
  collapsing/debug-off/unmount disables 3D without clearing storage and expanding/re-enabling restores it (outlines
  stay visible). Mode B (`debug` absent/false or `debug.layers3D: false`): no button; `view3d` prop `enabled` (default
  off) drives 3D manually, independent of panel mount/collapse and without storage. Engine config lives in
  `src/lib/render/view3d.ts` (default off, yaw `-20` left, pitch `28`, zoom `1` clamped `0.25..4`, pitch `-85..85`,
  yaw wrapped `(-180,180]`, `rotate`/`zoomControl` default `true`, `rotateButton` normalized combo array default
  `['left']` with base buttons `left`/`middle`/`right` -> DOM 0/1/2 and `shift_`/`ctrl_`/`alt_` variants matching exact
  shift/ctrl/alt sets with meta ignored) with `Scene.view3D`/`setView3D`/`rotateView`/`zoomView`; mouse drag rotates
  (±0.3 deg/px, touch/pen never orbit) with pointer capture, wheel zooms (`exp(-deltaY * 0.0015)`), cursor precedence
  (orbit `grabbing` > rotate hover/modifier `grab` > outline resize cursor > 3D `zoom-in`/default), `touch-action` set
  to `none` while enabled with controls; enabled 3D tilts/refits and offsets visible rigs plus effect composites in world
  z by sorted visible index while keeping strict draw order, off restores exact flat camera and `z = 0` pixel-identical.
  `Scene.hitTest`/`hitTestAll` hit-test projected visible layer boxes (`LayerHit`: `id`, `type`, `orderId`, projected
  `corners`, `localX`/`localY`, `u`/`v`, `width`/`height`; `hitTestAll` topmost-first reverse draw order, ties higher
  registration sequence first); `subscribeLayerPointer` and `<Scene>` `onlayerpointerdown`/`move`/`up`/`enter`/`leave`
  fire flat and 3D including misses (`layer: null`, `hits: []`), `pointercancel` as `pointerup`, hover transitions emit
  leave before enter with current state; engine attaches/removes canvas listeners on construct/dispose. Documented CSS hooks/key selectors: `.kymo-debug-panel` root with
  `data-collapsed`/`data-corner`, `.kymo-debug-header`, `.kymo-debug-toggle`, `.kymo-debug-title`,
  `.kymo-debug-caret`, `.kymo-debug-controls`/`.kymo-debug-corners`/`.kymo-debug-corner` (expanded only),
  `.kymo-debug-layers` (expanded only), `.kymo-scene` root `data-debug-3d="true|false"`, `.kymo-debug-body`/`.kymo-debug-rows`/`.kymo-debug-row`/`.kymo-debug-label`/`.kymo-debug-value`; `--kymo-debug-inset`
  (default `8px`), `--kymo-debug-offset-x`/`--kymo-debug-offset-y` (lengths, default `0px`, applied inward per corner
  so positive y moves down from top corners and up from bottom corners and positive x moves right from left corners
  and left from right corners; preserved across runtime corner switches), `--kymo-debug-bg` (default
  `rgba(8, 10, 20, 0.32)`), `--kymo-debug-fg` (`#f4f6ff`), `--kymo-debug-border` (default
  `rgba(255, 255, 255, 0.14)`), `--kymo-debug-radius` (`12px`), `--kymo-debug-font-size` (`11px`), and
  `--kymo-debug-backdrop-filter` (default `blur(12px) saturate(140%)`; unprefixed `backdrop-filter` in the base
  rule plus a `-webkit-backdrop-filter` fallback in `@supports not (backdrop-filter: blur(1px))` so minifiers keep
  both). Export debug
  types/helpers from `kymo/svelte`, never import Lucide or other icon packages into `src/lib/**` (panel uses inline SVG).
- Layers own their `params`, `paint` (`defaults`, `validate`, optional `resolve`) and `view` schemas plus optional
  `data.spectrum`; the engine owns transform/effects/visibility, lifecycle and reaction runtime. There is no global
  paint token, `PaintToken`, `resolvePaint`, universal `ViewSpec`/`defaultView`, `setReactable`, implicit string
  preset lookup in paint resolution or built-in `accent` preset. Colors are `ColorInput = string | Color | Gradient`,
  palettes are role bundles, and presets are frozen importable objects plus the metadata registry in
  `src/lib/core/presets.ts`. `frame.spectrum` is only populated for layers that
  declare a spectrum data request; others use waveform helpers.
- Reactions are multi-signal (`target`, reaction-level `mode`/`compose`, ordered `signals` entries with per-entry
  shaping/state); empty signals are inert and multiple reactions apply sequentially. Each `ReactionSignalMap` has
  `input?: [number, number]` (renamed from `range`), `curve?: SignalCurve` (arbitrary control points + per-segment
  curvature), `output?: [number, number]` (pair only, renamed from `to`), `attack?` and `release?`; pipeline order is
  finite raw signal → `input` remap/clamp → attack/release follower (`envelope` only in `ReactionSignalState`) →
  `evaluateSignalCurve` → `output` bounds. `range`, `to`, scalar `to`, string/tuple curves, `smoothing` and
  `threshold` are retired from runtime types/evaluation; `migrateSignalMapping` migrates legacy curve names/tuples
  (`curve-approximated`/`curve-overshoot-clamped`/`unknown-curve`) and `range`/`to` → `input`/`output` only —
  `smoothing` and `threshold` are owned by QDD (never folded, converted or warned by Kymo). `serializeSignalMapping`
  writes version 2 expanded curves/bounds; `Scene` snapshots and normalises each signal's curve copy at
  `addReaction`. `<Reaction>` takes `signals` and/or child `<Signal>` (no flat signal/mapping props), `<Signal>`
  takes `signal` + `input`/`curve`/`output`/`attack`/`release`, neither emits DOM, and any reaction/signal change
  re-adds the reaction resetting per-signal `envelope`. `bandEnergy` is removed; `energy` takes optional
  `minHz`/`maxHz` bounds, and canonical signal ref keys share cache/handles/trigger state.
- Signal curves and Svelte components: `DEFAULT_SIGNAL_CURVE` is linear `[(0,0),(1,1)]`/`[0]`; model invariants are
  endpoint x fixed at `0`/`1` with free endpoint y in `0..1`, sorted strictly increasing `x` (gap `0.005`, 2..64
  points), interior `y` in `0..1`, curvature clamped `-1..1`, exact geometric segment evaluation:
  `u = (x-x0)/(x1-x0)`, `dy = y1-y0`; flat (`dy = 0`) stays `y0`; else `p = 1/(1-|k|)` capped finite (10000 at
  `|k| = 1`), `s = sign(dy)`, `q = k·s`, `v = q >= 0 ? 1 - (1-u)^p : u^p`, `y = y0 + dy·v`. Positive curvature
  bends toward `max(y0,y1)`, negative toward `min(y0,y1)`, `|k| -> 1` hugs that endpoint height, equal magnitudes
  are symmetric, and segments stay monotone within endpoint y values. `x <= 0` returns first y, `x >= 1` returns
  last y, non-finite x returns `0`, ≤8-point linear scan then binary search, no LUT/cubic solver in the frame loop.
  `normalizeSignalCurve` clamps endpoint y `0..1` without pinning; `isWellFormedCurve` accepts free endpoint y.
  `normalizeSignalCurve`, `evaluateSignalCurve`, `signalCurvesEqual`, `normalizeSignalCurveBounds`
  (order/inversion/zero spans preserved, finite fallbacks only; editor UI sorts ascending separately),
  `buildSignalCurveIconPath` (actual endpoint y), `migrateSignalMapping`, `serializeSignalMapping`,
  `DEFAULT_SIGNAL_CURVE_BOUNDS`, `SIGNAL_CURVE_*`/`SIGNAL_MAPPING_VERSION` constants and types/helpers export from
  `kymo`; `SIGNAL_CURVE_PRESETS`/`listSignalCurvePresets`/`getSignalCurvePreset`/`buildSignalCurveIconPath` and
  `SignalCurvePreset` also export from `kymo/presets` (`exp`=`x²` k=-0.5, `log`=`2x-x²` k=+0.5, ease/smoothstep
  refitted to the new bend within `0.01`, migration keeps `(0,0)`/`(1,1)` endpoints). Preset `iconPath`s are
  deterministic outputs of `buildSignalCurveIconPath` (24×24, padding 3, 24 samples); there is no preset
  matching/active-selection helper or preset-row component (QDD builds insert-only preset buttons).
  `<CurveEditor>` is controlled (`curve`, `bounds`, `editableBounds` default false, `editableEndpoints` default
  true, `aspectRatio` default `1 / 1` accepting positive number or ratio string, `disabled`, `showGrid` default
  true, `label`, `description`, `class`, `style`, required `onchange`, optional `onboundschange`) with only plot +
  bottom X + right Y rulers; `editableBounds` requires `onboundschange` (else display-only), sorts incoming bounds
  ascending (`low <= high`), top=high/bottom=low and left=low/right=high, clamps edits to ascending non-zero span.
  Double-click empty adds, double-click interior point deletes (fixed endpoints ignored/announced), single click
  never adds, point drag `move`, editable endpoint drag `ns-resize` vertical y only with x pinned, bend drag
  `ns-resize` changes curvature (symmetric analytic inverse, handle at segment midpoint x and actual curve midpoint
  y), Escape restores drag/scrub start. Equal bounds drag apart with a fallback span `max(1, |low|, |high|)` (low
  down, high up) and keyboard steps use the minimum span when the span is zero. Shift drag snaps point x/y, endpoint
  y and bend pointer height to the 0.25 grid and bounds drag to quarter gesture-start span steps; bounds drag is
  vertical for both axes (`ns-resize`, up increases, down decreases) and bounds edit inside rulers (click selects
  all, Enter commits and blurs the field once without double-commit, blur commits, invalid text reverts
  `Invalid bounds, reverted`, arrows step 1%/10%). A11y: plot `role="group"`
  `aria-roledescription="curve editor"` tabindex 0 crosshair + Enter/Space add; the `.kymo-curve-crosshair` marker
  and its arms are `pointer-events: none` and visually muted (`--kymo-curve-crosshair`/`--kymo-curve-crosshair-opacity`
  default `0.45`) so clicks/drags pass through; points/endpoints `role="button"`
  (endpoints `aria-roledescription="curve endpoint"`), segments `role="slider"` (value text `bowed up`, `bowed down`
  or `straight`), bound inputs `Input low`/etc; live region `.kymo-curve-live`. CSS hooks/classes/variables per
  docs (`--kymo-curve-*` including `--kymo-curve-x-ruler-size` default 18px, `--kymo-curve-y-ruler-size` default
  36px, `--kymo-curve-aspect-ratio`; `.kymo-curve-*`; data-bound/data-fixed/data-active/data-editable-endpoint,
  data-disabled/data-editable-bounds/data-editable-endpoints); no title/preset row/extra chrome and no icon package
  imports in `src/lib/**`. `<CurvePreview>` takes `curve`, `size` (24), `color` (`currentColor`), `strokeWidth`
  (2), `absoluteStrokeWidth` (false) plus forwarded SVG attrs (owned svg attrs not overridden), `aria-hidden="true"`
  by default unless role/aria-label/labelledby supplied (explicit wins), SSR-safe. Pure
  interaction/formatting/label/path/bounds/snap/aspect helpers live in `src/lib/svelte/curve-editor.ts` and export
  from `kymo/svelte`; `/curve/` demo shows a 3/2 editor, editable bounds/endpoints toggles, insert-only preset
  previews and live mapping.
- `beatPhase` is removed from `SignalParamsMap`, `BUILTIN_SIGNAL_NAMES`, the analyzer and `LayerFrame` (no alias; use
  `'lfo'` default rate `'1'`/shape `'saw-up'` or `frame.signal('lfo')`). `lfo` takes optional `rate` stored in
  cycles per beat (`LFO_RATE_OPTIONS`/`LFO_RATES`, note lengths `1/128`..`8`; default `'1'` = `1/4` note) and
  `shape` (`LFO_SHAPES` `'saw-up'`/`'saw-down'`/`'triangle'`/`'square'`/`'sine'`/`'random'`, default `'saw-up'`),
  returns `0` without positive BPM, and `random` interpolates a fixed deterministic per-cycle integer hash (no
  `Math.random` or mutable state). The single source of truth is the ordered core table `LFO_RATE_OPTIONS`
  (`rate` stored cycles per beat, `label` note length, computed `noteLength`/`cyclesPerBeat`, note length
  `L = 1 / (4 * cyclesPerBeat)`); `LFO_RATES`, `LFO_NOTE_LENGTHS`, validation, `lfoRateFactor` and
  `lfoRateLabel` derive from it. Old stored values (`'1/8'`..`'8'`) keep their cycles-per-beat meaning and map to
  labels `2`..`1/32`; new stored values are `32` (`1/128`), `16` (`1/64`), `4` (`1/16`), `2` (`1/8`), `1` (`1/4`),
  `1/2` (`1/2`), `1/4` (`1`), `1/8` (`2`), `1/16` (`4`) and `1/32` (`8`). Keep `LFO_RATE_OPTIONS`,
  `LFO_RATES`, `LFO_NOTE_LENGTHS`, `LFO_SHAPES`, `DEFAULT_LFO_RATE`, `DEFAULT_LFO_SHAPE`,
  `getLfoRateOption`, `lfoRateLabel`, `lfoRateFactor`, `lfoCyclesPerBeatToNoteLength`,
  `lfoNoteLengthToCyclesPerBeat` and the Lfo types exported from the root.
- Rendering order is strictly ascending effective `orderId` for every layer type, blend mode, effect composite and
  material, with ties resolved by ascending scene registration sequence — never sorted by type, role, id or transform
  `z` (transform `z` and `transform:z` reactions are removed; unknown runtime `z` properties are ignored). `OrderId`
  is a finite numeric type (negative/decimals valid, strings rejected) exported from core/`kymo`; `LayerConfig`/
  `LayerConfigPatch` carry optional `orderId`, `Scene.addLayer` accepts it, and `LayerHandle.setConfig({ orderId })`
  updates order in place (same value no-op, `undefined` leaves order unchanged, invalid runtime values ignored and
  reported once per layer through the scene error path with the layer id; never throw from frames). Omitted on add
  assigns a scene-local registration sequence from `0` that never reuses values after removal; remove/re-add appends
  by default or returns to an explicit numeric slot. `Scene.frame()` solves/updates and renders visible layers in
  sorted order; every rig and effect composite is forced transparent. Leaf renderables get the unique
  `renderOrder = (index + 1) * LAYER_RENDER_ORDER_STRIDE + clamp(localOrder, 0, 999)` range
  (`LAYER_RENDER_ORDER_STRIDE = 1000`, `LAYER_LOCAL_ORDER_MAX = 999`, hidden layers skipped), effect composite
  meshes share their layer's base order, and every `Group` (rigs and layer-owned groups) stays `renderOrder = 0`
  because three.js derives each item's primary `groupOrder` from ancestor `Group.renderOrder`; non-zero group order
  outranks `renderOrder` and sorts direct rigs relative to effect composites regardless of `orderId`. Pure
  `applyLayerRenderOrder` in `src/lib/render/render-order.ts` owns this invariant. `layerIds`, `getOutlines()`/
  `subscribeOutlines`, effect composites, 3D depth, stats, hit-testing and redraws all follow that same sorted order.
  `Scene.setLayerOrder` is removed with no alias; `LayerDefinition.role` and automatic backdrop replacement are
  retired (legacy runtime `role` is ignored/dropped), Video and multiple Videos are ordinary ordered layers.
  Blend modes `normal`/`add`/`multiply`/`screen` are all pixel-correct (multiply and screen use explicit custom
  blending on straight-alpha materials, avoiding three's premultiplied MultiplyBlending warning).
  `<Layer>` (and every typed wrapper) emits one inert hidden `span.kymo-layer-anchor`; `<Scene>` owns an internal
  `LayerOrderRegistry` provided via context (survives render `Scene` rebuilds, independent per Scene, client-only
  `MutationObserver` `childList`/`subtree` over its root, `compareDocumentPosition` sort, coalesced microtask
  reconciliation). Each Layer instance keeps a stable token/anchor, derives a reactive position index `0..n-1`
  (first = bottom-most, later draws above) and patches `setConfig({ orderId })` in a dedicated equality-guarded effect
  only when effective order changes; the registration effect depends only on stable `(scene, type, id)` keys and
  reads order untracked, so descriptor recomputes, keyed reorders, same-id type swaps and order/position moves never
  remount/reset config/reactions/resources. Optional `orderId` prop on `<Layer>` and all wrappers overrides position
  (effective `orderId` = explicit prop if given else position index; sort by effective orderId then registration
  sequence; override layers still occupy a position index; recommend one ownership model per scene, no range/offset
  scheme). Multiple/nested scenes have isolated registries; SSR emits only the inert anchors and touches
  no DOM globals; wrappers/nested components/snippets keep document order by construction. Hosts reorder keyed
  components (rack top row = first component = bottom-most); no host order sync or `orderId` props are needed unless
  overriding. Internal `LayerOrderRegistry` lives in `src/lib/svelte/layer-order.svelte.ts`.
- Visualizer curve styles: spectrum/radial/oscilloscope `fill`/`line`/`ghost` curves use shared monotone cubic smoothing
  (`src/lib/render/layers/curve-smoothing.ts`, `CURVE_GLSL`; exact knots/extrema, no overshoot); `fill` is a genuine
  solid region distinct from translucent `ghost`. Spectrum/radial/oscilloscope `smooth` and radial `arrangement` are
  removed from types/defaults/controls (legacy `style: 'smooth'` validates to `fill` for spectrum/radial and `line`
  for oscilloscope; radial `arrangement` is dropped). Radial `bars` uses `thickness` as gapped constant-width strokes
  capped at the 18% angular slot gap and ignores `restingRing`; spectrum `bars` ignore `thickness`. Demo routes
  `/radial/` and `/oscilloscope/` complement `/spectrum/` for mode/thickness controls.
- Per-layer effects are `blur` (`0..100` CSS px, default `0`), `hue` (degrees, default `0`), `brightness` (`-1..1`,
  default `0`, additive RGB after saturation) and `saturation` (`0..2`, default `1`, Rec.709 luma mix; `0` grayscale,
  `1` identity, `2` double). Non-identity effects activate the lazy composite; `effects:blur`/`hue`/`brightness`/
  `saturation` reactions are clamped by final normalization. Keep the composite order un-premultiplied hue rotation →
  saturation → additive brightness → opacity/blend/clamp and update `Effects`/`EffectInput` docs with ranges/defaults.
- Built-in layer types are `video`, `image`, `level`, `shape`, `text`, `spectrum`, `radial-spectrum`,
  `oscilloscope`, `lookahead-waveform`, `psyscope`, `goniometer` and `spatial-meters`. There is no combined `spatial`
  layer or `SpatialAnalyzer` wrapper. `image` renders a URL image with `cover`/`contain`/`fill`/`none` fit, rounded
  corners, border and outside drop shadow; empty `src` renders nothing, load failures report once through the layer
  error path, and `blob:` URLs stay caller-owned. `level` reads the `energy` signal (optional `minHz`/`maxHz` bounds,
  `gain`, `smoothing`) and renders a horizontal/vertical meter with fill/track paint; `shape` is a data-free
  anti-aliased rectangle/ellipse primitive with `cornerRadius` and fill paint; `text` renders user-supplied text
  (with placeholder, wrapping, alignment and typography params) as a cached canvas-mask shader tinted by
  `paint.foreground`. None of the four declares a view or spectral data request. `radial-spectrum` and `goniometer`
  set `lockedDimensions: true` (`radial-spectrum` square default gives the same visible circle as the old full box;
  both expose `size` placement). Keep their wrapper prop docs aligned
  with their layer schema types. The radial spectrum blends left/right channel levels and colour ramps across a
  smoothstep angular band at the top/bottom joins (shared 50/50 seam midpoint, stereo separation preserved away from
  the seam; pure `src/lib/render/layers/radial-helpers.ts` constants/formulas match the shader) while bars keep their
  18% gap-capped thickness strokes and the same height blend.
- The docs checker ceiling is a deliberately generous guardrail (800 lines) shared by active specifications and long
  documents (no lower spec-specific limit; at least 500 lines); split or shorten long documents before tightening it
  rather than treating it as a target.

## Prohibitions

- Do not add Threlte or other `@threlte/*` dependencies; follow its composable component style with plain Svelte 5.
- Do not import detection libraries (key/BPM/onset) outside `src/lib/analysis`; `kymo/analysis` uses in-house pure
  TypeScript and has no runtime dependencies.
- Do not make `analysis` or `core` import three.js, Svelte or browser globals; do not make `render` import Svelte.
- Do not bundle peer dependencies (`three`, `svelte`) into `dist`, and do not claim a peer is required for
  `kymo/analysis`.
- Do not implement the loudness feature in v1; keep the analyzer signal-extension seam open for the backlog.
- Do not put tool-owned metadata or imported skills into the document map, formatters or linters.
