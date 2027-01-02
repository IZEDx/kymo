# Kymo

Kymo is a standalone audio analysis and visualization toolkit: one shared analyzer per audio source, three.js scenes built from self-contained layers and reusable reactions, in-house pre-analysis, and composable Svelte 5 components. It serves both detailed embedded analysis displays and fullscreen stylistic visualizers and is designed to grow new layers and reactions, including 3D ones, without changing the engine.

**Live demo:** [https://izedx.github.io/kymo/](https://izedx.github.io/kymo/)

It is a single package with four public entries:

| Entry           | Requires                                     | What it provides                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kymo/analysis` | nothing (Node or browser, zero runtime deps) | `analyzeAudio`, cooperative `analyzeAudioAsync`, `parsePreAnalysis`, `serializePreAnalysis`, `openKeyOf`, `KEY_PROFILES` and result/types including `KeyProfile`, `AnalysisProgress` and `AnalyzeAudioAsyncOptions`: multi-resolution peaks, fixed 256-bucket display waveform envelope, onsets, BPM/beat grid, selectable key profile estimate.                                                                                                                                                          |
| `kymo/presets`  | nothing (Node or browser, zero runtime deps) | `GRADIENT_PRESETS`, `PALETTE_PRESETS`, `SIGNAL_CURVE_PRESETS`, `listGradientPresets`/`listPalettePresets`/`listSignalCurvePresets`, `getGradientPreset`/`getPalettePreset`/`getSignalCurvePreset`, `resolveGradientPreset`/`resolvePalettePreset`, `buildSignalCurveIconPath`, `SIGNAL_CURVE_ICON_VIEWBOX`, the direct gradient/palette preset values, `PresetRegistry`/`createDefaultPresetRegistry` and preset metadata types, with no DOM, three.js or Svelte imports.                                 |
| `kymo`          | `three` (peer, not bundled)                  | `createAnalyzer`, `createMediaAnalyzer`, `Scene`, `defineLayer`, `LayerRegistry`, `createDefaultRegistry`, built-in layer definitions, anchor/length transform and manipulation geometry helpers, view/band math, reaction shaping, arbitrary `SignalCurve` model/evaluation/bounds/migration/serialization and icon-path helpers, color/gradient/palette values, preset registry and built-in presets, trigger/beat-lock/waveform helpers, `SmoothedPlaybackClock`, axis tick and opt-in render helpers. |
| `kymo/svelte`   | `three` and `svelte` (peers)                 | `useMediaAnalyzer`, `<Scene>`, `<Layer>`, `<Reaction>`, `<Signal>`, `<CurveEditor>`, `<CurvePreview>`, `<WaveformSeeker>` and typed layer wrappers `<Spectrum>`, `<RadialSpectrum>`, `<Oscilloscope>`, `<LookaheadWaveform>`, `<Psyscope>`, `<Goniometer>`, `<SpatialMeters>`, `<Video>`, `<Image>`, `<Level>`, `<Shape>`, `<Text>`.                                                                                                                                                                      |

Starting points: [docs/architecture.md](docs/architecture.md) (current shape), [docs/extending.md](docs/extending.md) (adding layers/reactions/signals), [docs/decisions.md](docs/decisions.md) (durable choices), [docs/operations/deploy.md](docs/operations/deploy.md) (demo deployment) and [docs/conventions/](docs/conventions/) (project rules).

## Installing

Kymo is not published to npm yet; install it directly from GitHub:

```sh
bun add github:IZEDx/kymo
# or: bun add git+https://github.com/IZEDx/kymo.git
```

`kymo/analysis` and `kymo/presets` have no runtime dependencies and work in Node or the browser. Add `three` for `kymo`, and `three` plus `svelte` for `kymo/svelte` (they are optional peer dependencies).

The built package output in `dist/` is committed on `main` for now so Git installs work without running a build or installing Kymo's dev dependencies (`prepare` does not fail the install when `svelte-kit` is unavailable; Bun blocks the lifecycle script by default and the committed `dist/` is already present). After changing library source, run `bun run build` and commit the rebuilt `dist/` with the source change; the library build output is deterministic. Static Pages output (`build-pages/`) and tool caches stay ignored; local demo builds are served from `.svelte-kit/output` by `vite preview` without a static output directory. For npm publishing, `prepack` still builds `dist/` and runs `publint`, and the `files` whitelist keeps test modules out of the published tarball.

### Local development with `bun link`

To develop against a checkout instead of GitHub:

```sh
# in the kymo checkout
bun link
# in the consumer project
bun link kymo
```

`bun link` serves the checkout's `dist/` output, so run `bun run build` in the checkout after source changes. Plain `bun link kymo` does not edit the consumer's `package.json`; if you used `bun link --save kymo`, remove the `link:kymo` dependency before committing because linked paths are local-only. To switch a consumer back to the GitHub dependency:

```sh
# in the consumer project
bun remove kymo
bun add github:IZEDx/kymo
# optional cleanup in the kymo checkout
bun unlink
```

With `bun link --save kymo`, `bun remove kymo` drops the linked dependency and its lockfile entry before `bun add`
resolves the Git dependency. Plain `bun link kymo` leaves `package.json` and `bun.lock` untouched, and `bun add`
replaces the local symlink in `node_modules/kymo`; either way, neither `package.json` nor `bun.lock` keeps a local link
path after switching back.

## Commands

Use Bun for everything (`bun`, `bunx`, `bun run`).

| Command                                   | Purpose                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| `bun run dev`                             | Start the SvelteKit demo server.                                                           |
| `bun run build`                           | Build the local demo and package the library (`svelte-package` + `publint` into `dist/`).  |
| `bun run build:demo`                      | Build and stamp the local demo for `preview`/e2e in `.svelte-kit/output` (no static copy). |
| `bun run build:pages`                     | Build the static GitHub Pages demo at base `/kymo` into `build-pages/`.                    |
| `bun run preview`                         | Preview the locally built demo from `.svelte-kit/output`.                                  |
| `bun run preview:pages`                   | Serve `build-pages/` locally at `http://127.0.0.1:4174/kymo/`.                             |
| `bun run check:pages`                     | Build and verify direct Pages deep links, redirects, fallback and assets under `/kymo/`.   |
| `bun run deploy:pages`                    | Build, verify and force-update the orphan `gh-pages` branch with `build-pages/`.           |
| `bun run check`                           | Run `svelte-check`.                                                                        |
| `bun run lint`                            | Run ESLint, including the package boundary rules.                                          |
| `bun run format` / `bun run format:check` | Format or check formatting with `bun fmt`.                                                 |
| `bun run docs:check`                      | Run the documentation checker.                                                             |
| `bun run test:unit`                       | Run Bun unit tests with `--isolate`.                                                       |
| `bun run test:e2e`                        | Run Playwright Chromium tests against per-worker previews (build demo once first).         |
| `bun run bench`                           | Run `mitata` benchmarks (not part of the fast gate).                                       |
| `bun run verify`                          | Type check, lint, format check, docs check, unit tests and build.                          |

`bun run test:e2e` is separate from `verify`: it runs Playwright Chromium against a production preview server per
worker from the local demo build; schedule and gates are owned by [docs/conventions/gate.md](docs/conventions/gate.md).
Build the demo once per head with `bun run build:demo` (or `bun run verify`): the preflight rejects a missing or stale
build and prints the Chromium install command (`bunx playwright install chromium`) when the browser is missing. Run
`bun run check:pages` for Pages build changes; `bun run deploy:pages` builds, verifies and force-updates only the
orphan `gh-pages` branch with `build-pages/` (see [docs/operations/deploy.md](docs/operations/deploy.md)). Local demo
builds serve from `.svelte-kit/output` via `vite preview`; Pages routes use trailing-slash `route/index.html`
directories and bare deep links redirect (for example `/kymo/fullscreen` to `/kymo/fullscreen/`).

## Quick usage

### Pre-analysis (Node or browser, JSON-serialisable)

```ts
import { analyzeAudio, KEY_PROFILES, serializePreAnalysis } from 'kymo/analysis';

const input = { sampleRate: 44100, channels: [leftFloat32, rightFloat32] };
const pre = analyzeAudio(input, { peaksPerSecond: [16, 128] });
// pre.peaks.tiers (signed min/max extrema), pre.waveform (256-bucket display envelope),
// pre.onsets, pre.beat { bpm, offset, beats, candidates }, pre.key { tonic, mode, openKey, confidence, profile }
const legacy = analyzeAudio(input, { keyProfile: 'krumhansl-kessler' });
const custom = analyzeAudio(input, {
	keyProfile: {
		id: 'my-profile',
		major: [...KEY_PROFILES.temperley.major],
		minor: [...KEY_PROFILES.temperley.minor]
	},
	keyHarmonicAttenuation: true
});
const json = serializePreAnalysis(pre);
```

`analyzeAudio` runs the whole pipeline synchronously and blocks its calling thread. On a browser main thread or a
latency-sensitive Node server, use the cooperative `analyzeAudioAsync` instead. It returns the exact same
`PreAnalysis` value for the same input and options, while advancing mix, peaks, resampling, onset STFT/detection,
tempo, chroma STFT and key estimation in incremental slices and yielding to the host event loop between slices:

```ts
import { analyzeAudioAsync } from 'kymo/analysis';

const controller = new AbortController();
const pre = await analyzeAudioAsync(input, {
	peaksPerSecond: [16, 128],
	// Optional: slice budget in ms before yielding (default 8; 0 yields after every work unit).
	yieldEveryMs: 8,
	// Optional: progress snapshots with stage + stageProgress + monotonic overall fraction (ends at 'complete').
	onProgress: ({ stage, stageProgress, fraction }) => {
		console.log(stage, Math.round(stageProgress * 100), Math.round(fraction * 100));
	},
	// Optional: cooperative cancellation between slices; rejects with signal.reason or AbortError.
	signal: controller.signal
});
```

The default yield works in both Node and browsers without runtime dependencies or browser globals: it uses
`globalThis.scheduler.yield()` when the host provides it (Chromium) and otherwise a `setTimeout(0)` macrotask. Pass
`yieldTo` to customize the yield (for example `() => new Promise<void>((resolve) => setImmediate(resolve))` in Node
or a browser animation-frame yield). Analysis runs cooperatively on one thread, so on a Node server limit concurrent
analyses with a queue/semaphore and abort stale requests; for true parallel CPU isolation run `analyzeAudio` or
`analyzeAudioAsync` inside `worker_threads` workers. The synchronous `analyzeAudio` remains available and unchanged
for CLI tools, build scripts, workers and callers already off the main thread. Invalid input rejects/throws with the
same `TypeError`/`Error` messages in both APIs.

`pre.waveform` is the display-ready seeker envelope, distinct from the raw signed min/max extrema in
`pre.peaks.tiers`: it is always exactly `256` buckets regardless of duration (below `WaveformSeeker`'s 400-sample
budget, so its loudest-of-N downsampling never runs), where bucket `b` covers mono samples
`floor(b * n / 256)` up to `floor((b + 1) * n / 256)` (exclusive) as linear RMS `sqrt(mean(sample^2))` (empty buckets
`0`), then mapped per track through `0.9 * (rms / maxRms)^0.6` with finite `0..1` values and `0.9` headroom; silence
returns 256 zeros. Use it directly for the seeker; on the four bundled tracks only the loudest bucket (0.39%) reaches
`0.9`, versus 7-74% of buckets at `>= 0.9` with raw `max(|min|, |max|)` magnitudes. Keep `peaks.tiers` for layers
that need signed sample extrema (oscilloscope, lookahead-waveform, psyscope).

```svelte
<script lang="ts">
	import { analyzeAudioAsync } from 'kymo/analysis';
	import { WaveformSeeker } from 'kymo/svelte';
	// `input` is decoded PCM: { sampleRate, channels: Float32Array[] }; analyzeAudio(input) returns the same value.
	const preAnalysis = await analyzeAudioAsync(input);
</script>

<WaveformSeeker
	peaks={preAnalysis.waveform}
	duration={preAnalysis.duration}
	{position}
	onseek={(seconds) => seek(seconds)}
/>
```

Key detection uses selectable profiles (`AnalysisOptions.keyProfile`): the default is `'shaath'`; built-ins are the frozen
`KEY_PROFILES` entries `'krumhansl-kessler'`, `'temperley'` (1999), `'temperley-kostka-payne'` (2007 / MIREX 2005),
`'shaath'` (2011), `'edma'` and `'bgate'`. A custom `KeyProfile` supplies `{ major, minor }` arrays of 12 finite weights
in chromatic order from the tonic (optional `id`/`name`/`source`); invalid ids or profiles fall back to `'shaath'`.
`key.profile` records the resolved built-in id, custom id or `'custom'`. `key.openKey` uses Open Key notation (the
Traktor/Beatport key-label convention: circle-of-fifths numbers 1-12 with `d` for major and `m` for minor; C major =
`1d`, A minor = `1m`), computed by `openKeyOf(tonic, mode)` from the pitch-class table. Serialized `PreAnalysis` data without
`key.profile` parses as `'krumhansl-kessler'` because older versions scored with Krumhansl-Kessler; pass
`keyProfile: 'krumhansl-kessler'` to reproduce the former default.

`keyHarmonicAttenuation` is off by default (`false`/`0`); `true` enables peak-matched attenuation at alpha `0.5` and
positive finite numbers clamp to `0..1`. It attenuates local-maximum peaks at ratios 2/3/5 within 0.35 semitones of a
lower peak (collected down to 20 Hz so sub-55 Hz fundamentals can suppress harmonics), which can reduce harmonic
leakage on harmonic-rich material at extra CPU cost. Temporal median/HPSS, frequency-range restriction and per-frame L2
normalization are intentionally not implemented.

### Analyzer and scene (framework-agnostic)

```ts
import { createMediaAnalyzer, createDefaultRegistry, EmberPalette, Scene } from 'kymo';

const analyzer = createMediaAnalyzer(audioElement, { fftSize: 16384 });
analyzer.setPreAnalysis(pre); // optional; supplies onset/beat signals and lookahead/Psyscope data

const scene = new Scene({
	canvas,
	analyzer,
	registry: createDefaultRegistry()
});
const layer = scene.addLayer({
	type: 'spectrum',
	view: { minHz: 20, maxHz: 20000, bands: 128, weighting: 'a', smoothing: 0.5 },
	paint: { style: 'fill', palette: EmberPalette, grid: { show: true } },
	params: { gain: 1 }
});
layer.addReaction({
	target: 'paint:foreground.hue',
	mode: 'add',
	compose: 'add',
	signals: [
		{
			signal: { name: 'energy', params: { minHz: 20, maxHz: 400 } },
			output: [-30, 30]
		}
	]
});
```

`Scene` requires an explicit registry (`createDefaultRegistry()` registers the twelve built-in types). The built-in
types are `video`, `image`, `level`, `shape`, `text`, `spectrum`, `radial-spectrum`, `oscilloscope`,
`lookahead-waveform`, `psyscope`, `goniometer` and `spatial-meters`. Every layer owns its `params`, `paint` and `view` schemas; the engine owns composition
(transform, effects, visibility, sorted `orderId` render order), lifecycle and reaction runtime. A `Reaction` has one `target`, a
reaction-level `mode` (`replace`, `add`, `multiply`; default `replace`) and `compose` (`add`, `multiply`; default
`add`), and an ordered `signals` array whose entries each carry a `signal` plus per-signal shaping (`input`, `curve`,
optional `output` pair defaulting to `[0, 1]`, `attack`, `release`). Each entry keeps independent follower `envelope`
state; empty signals are inert, and multiple reactions apply sequentially in insertion order.

Render order is strictly ascending effective `orderId` (ties by ascending registration sequence) for every layer type, blend mode (`normal`/`add`/`multiply`/`screen`), effect composite and material (including video with ripple), never sorted by type, role, id or transform `z` (unknown runtime `z` is ignored and `transform:z` reactions are removed). Export `OrderId = number` (finite numbers only; negative/decimal values valid, strings rejected); `orderId?: OrderId` is on `LayerConfig`/`LayerConfigPatch`, accepted by `Scene.addLayer` and patched in place through `LayerHandle.setConfig({ orderId })` (same value is a no-op, `undefined` leaves order unchanged, invalid runtime values are ignored and reported once per layer through the scene error path with layer id without throwing from frames). Omitted on add assigns a scene-local registration sequence from `0` never reused after removal; remove/re-add appends by default or returns to an explicit numeric slot. `Scene.frame()` solves/updates and renders visible layers in sorted order (hidden layers keep their place but skip rendering); `layerIds`, `getOutlines()`/`subscribeOutlines`, effect composites, 3D depth, hit-testing and redraws follow the same cached sorted order. Every layer rig and effect composite is forced transparent; leaf renderables get the unique `renderOrder` range `(index + 1) * LAYER_RENDER_ORDER_STRIDE + clamp(localOrder, 0, 999)` (`LAYER_RENDER_ORDER_STRIDE = 1000`, `LAYER_LOCAL_ORDER_MAX = 999`), effect composite meshes share their layer's base, and every `Group` stays `renderOrder = 0` (three.js derives each item's primary `groupOrder` from ancestor `Group.renderOrder`, so non-zero group order outranks `renderOrder` across direct rigs and composites) so separate opaque/transparent lists, group order and tie-breakers cannot reorder layers. There is no public list-permutation reorder method; patch `orderId` on existing layers or add with explicit values. `SceneOptions.view3D`/`<Scene view3d>` and `Scene.view3D`/`setView3D(input)` configure the 3D view (`View3DOptions = { enabled?, angle?: { yaw?, pitch? }, zoom?, rotate?, zoomControl?, rotateButton? }`, default enabled `false`, yaw `-20` camera-left, pitch `28`, zoom `1` clamped `0.25..4`, `rotate`/`zoomControl` `true`, `rotateButton` accepting a single combo or array of combos (`left`/`middle`/`right` plus `shift_`/`ctrl_`/`alt_` variants; normalized array default `['left']`, exact shift/ctrl/alt match with meta ignored); `rotateView(dyaw,dpitch)` wraps yaw/clamps pitch and `zoomView(factor)` clamps zoom). Enabled 3D tilts/refits the orthographic camera with zoom around the center, offsets visible rigs and effect composites in world z by sorted visible index while keeping strict draw order, and restores the exact 2D camera and `z=0` pixels when disabled; the engine owns canvas drag-orbit (`0.3` deg/px on matching mouse rotate combos with pointer capture; touch/pen never start orbit), wheel zoom (`exp(-deltaY * 0.0015)`), cursor precedence (active `grabbing` > rotate hover/modifier `grab` > opt-in outline resize cursor > existing 3D `zoom-in`/`default`) and `touch-action: none` while enabled with controls; matching camera presses are claimed before layer interaction. `Scene.subscribeLayerMove`/`subscribeLayerResize` emit `LayerInteractionEvent` proposals for host-owned manipulation (see above); `Scene.hitTestAll(x,y)` returns visible layers whose projected box quads contain scene CSS `(x,y)` topmost first (reverse draw order, ties higher registration sequence first; hidden excluded) as `LayerHit` `{ id, type, orderId, corners, localX, localY, u, v, width, height }`, `hitTest(x,y)` returns the topmost hit or `null`, and `subscribeLayerPointer(listener)` emits `LayerPointerEvent` (`type`, `layer`, `hits`, `x`/`y`, client/pointer/modifier fields, `originalEvent`) for `pointerdown`/`move`/`up`/`enter`/`leave` in flat and 3D including misses (`layer: null`, `hits: []`; `pointercancel` maps to `pointerup`; hover transitions emit `pointerleave` before `pointerenter` with current state; canvas `pointerleave` clears hover). All four blend modes are pixel-correct (`multiply`/`screen` use explicit custom blending on straight-alpha materials, avoiding three's premultiplied `MultiplyBlending` warning). `LayerDefinition.role` and automatic backdrop replacement are retired: legacy runtime `role` is dropped/ignored and multiple Video/background layers are ordinary ordered layers. In Svelte, `<Scene>` owns an internal `LayerOrderRegistry` and each `<Layer>`/wrapper emits one inert hidden `<span class="kymo-layer-anchor" hidden aria-hidden="true">` anchor; a client-only `MutationObserver` over the scene root plus coalesced microtask `compareDocumentPosition` reconciliation derives reactive position indices `0..n-1` (first child = bottom-most = rack top row) and patches order via an equality-guarded `setConfig({ orderId })` effect. `<Layer>` registers only on stable `(scene, type, id)` keys and reads order untracked at registration, so recomputed descriptors, keyed component reorders, same-id type swaps, order/position prop changes, wrappers in components/snippets, conditionals and out-of-order mount/unmount never remount/reset config/reactions/resources; multiple and nested scenes have isolated registries, and SSR emits only inert anchors with no browser globals. Optional `orderId` prop on `<Layer>` and all typed wrappers overrides position reactively (effective order = explicit prop else position index; override layers still occupy a position index; mixed values sort by `(effectiveOrderId, registrationSequence)`; prefer one ownership model per scene, no range/offset scheme). Hosts reorder keyed components (drag rows reorder components) with no order sync, no retries and no `orderId` props unless overriding. Migration from `z`/backdrop ordering: drop `transform.z` from serialized configs/presets, remove `transform:z` reactions and any host order-sync/backdrop state, keep keyed components in document order, and let Video reorder anywhere like any layer.

### Layer placement, locked layers and manipulation

`Transform` is an anchor-anchored box in mixed px/percent `Length` units (`number` CSS px, `'N%'` or normalized `'Npx'` strings; derived percentages round to at most 3 decimals and dimensions clamp to at least 1 CSS px). The nine point anchors are `topLeft`, `topCenter`, `topRight`, `leftCenter`, `center` (default), `rightCenter`, `bottomLeft`, `bottomCenter` and `bottomRight`; `fill`/`top`/`bottom`/`left`/`right` are removed (unknown runtime anchors fall back to `center`). `x`/`y` (default `0`) are inward-positive offsets of the layer anchor point from the scene reference point: left/centre columns and top/middle rows use positive right/down, the right column uses positive left and the bottom row positive up. Free layers use `width`/`height` (default `'100%'` each; percent of scene width/height); `LayerDefinition.lockedDimensions` (default `false`; `radial-spectrum` and `goniometer` set it `true`, inspectable through `LayerRegistry.get(type)`/`list()`) switches to a square `size` (default `'100%'` of `min(sceneWidth, sceneHeight)`) and ignores `width`/`height`. `rotation` is clockwise degrees around the box centre, `mirror`/`opacity`/`blend` are unchanged; there is no position clamp so layers may sit off-canvas. `resolveTransform` remains pure; `anchorPoint`, `anchorSigns`, `parseLength`, `formatLength`, `normalizeLength`, `resolveLength`, `convertLength`, `switchAnchor`, `DEFAULT_TRANSFORM` and `DEFAULT_LOCKED_TRANSFORM` export from `kymo`. Reaction length targets (`transform:x`/`y`/`width`/`height`/`size`) preserve the field's stored unit and operate in that unit; `transform:scale`/`scale.x`/`scale.y` stay transient multipliers (free layers accept `width`/`height`, locked layers accept only `size` and total `scale`, ignoring unsupported targets without throwing).

Direct manipulation is a host-owned seam: Kymo exposes no selection state, editing mode, transform mutation or undo stack. `Scene.subscribeLayerMove(listener)`/`subscribeLayerResize(listener)` and `<Scene onlayermove onlayerresize>` emit `LayerInteractionEvent` proposals only while a handler is subscribed (`5` CSS px slop, single active pointer, pointer capture, `start`/`change`/`end`/`cancel`, cancel on pointercancel/lostpointercapture/Escape/layer removal/scene disposal). Events carry `kind`, `phase`, `layerId`, `region`, `pointerId`, `pointerType`, current scene CSS `x`/`y`, the press `hit` snapshot, pre-gesture `start` and proposed `box` (free `anchor`/`x`/`y`/`width`/`height` or locked `anchor`/`x`/`y`/`size`, with soft scene start/centre/end-line snapping and preserved units), active `guides` (`SnapGuide[]`; `[]` when none; `start`/`change`/`end` current proposal, `cancel` last known) and `locked`. The engine never mutates or reverts transforms; write boxes back with `applyProposedBox(transform, event.box, event.locked)` and restore your saved start transform on `cancel`. Pure Node-safe helpers exported from `kymo` (and most from `kymo/svelte`) cover hit regions (`classifyHitRegion`/`hitRegionFromHit`, 8 CSS px edge bands, 12 CSS px corner zones, corners beat edges, tiny/degenerate/edge-on fallback, `enabled:false` -> body), directional resize cursors (`hitRegionCursor`), flat/3D move and resize proposals (`proposeMove`/`proposeResize` plus guide-returning `proposeMoveWithGuides`/`proposeResizeWithGuides`/`snapProposedBoxWithGuides` returning `{ box, guides }` with `SnapGuide = { axis: 'x' | 'y'; position: number; target: 'edgeStart' | 'center' | 'edgeEnd'; source: 'start' | 'center' | 'end' }` and `SnapProposalResult` exported from `kymo`/`kymo/svelte`; inverse projected affine basis, local axes through rotation, pivot-relative resize where left-column LEFT / right-column RIGHT / top-row TOP / bottom-row BOTTOM move `x`/`y` with the opposite edge fixed and other outer edges leave `x`/`y` unchanged, centre-column/row axes never change `x`/`y` and mirror both edges with 2x pointer delta, locked squares derive size candidates per dragged axis, double on centre axes, take the larger corner candidate, follow the anchor pivot perpendicularly, stay square and clamp to 1 CSS px, unit-preserving writes), scene start/centre/end-line snapping (`snapProposedBox`/`snapProposedBoxWithGuides`, ~8 CSS px default tolerance through 3D projection, targets `0`/`size / 2`/`size` per axis, move aligns edges to scene edges and box start/centre/end to scene centre, resize snaps dragged edges with the pivot rule and reports only aligned lines, never clamps, `snap:false`/custom tolerance for host control) and box helpers (`boxFromTransform`, `normalizeProposedBox`, `resolveProposedBox`, `applyProposedBox`, plus constants `LAYER_INTERACTION_SLOP`, `SCENE_SNAP_TOLERANCE`, `RESIZE_EDGE_BAND`, `RESIZE_CORNER_SIZE`, `MIN_BOX_SIZE`). `OutlineOptions.resizeCursor` (default `false`) opts a layer's outline into hover resize regions/cursors with no drawn handles; cursor precedence is active orbit drag, rotate modifier/unmodified-left grab, resize cursor over the topmost opt-in outline, then existing 3D/zoom/default cursors. `View3DOptions.rotateButton` accepts a single combo or array of `left`/`middle`/`right` plus `shift_`/ `ctrl_`/`alt_` variants (invalid entries dropped, omitted/empty -> `['left']`; matching is DOM button plus exact shift/ctrl/alt set with meta ignored); a matching mouse press is claimed by the camera before layer interaction and emits no layer events. The `/manipulation` demo exercises flat/3D pivot-relative move and resize, scene start/centre/end-line snapping with drawn active guide lines and event guide readout, 3D muted scene-bounds outlines, anchor switching, cursor feedback, locked radial sizing and middleware-free rotate combos (`['middle', 'shift_left']`).

Per-layer effects normalize `blur` (0..100 CSS px, default 0), `hue` (degrees, default 0), additive `brightness` (`-1..1`, default 0) and Rec.709 luma `saturation` (`0..2`, default 1; 0 grayscale, 1 identity, 2 double). Any non-identity effect activates a lazy offscreen composite applying 9-tap blur sampling, un-premultiply, hue rotation, saturation then additive brightness, opacity/blend and clamp; `effects:blur`/`effects:hue`/`effects:brightness`/`effects:saturation` reactions override them per frame before final clamping (`{}` resets to defaults).

Signals are shared per analyzer pull and cached by canonical ref: `energy` (optional `minHz`/`maxHz` bounds), `lfo` (optional `rate`/`shape`), `onset`, `beat`, `bpm`, `waveformPeak`, `stereoCorrelation`, `sideEnergy`, `width` and `balance`. `lfo` is a unipolar `0..1` tempo-synced LFO from pre-analysis offset/BPM and playhead: `rate` is stored in cycles per beat from the ordered core table `LFO_RATE_OPTIONS` (note lengths `1/128`..`8`; stored values `'32'`, `'16'`, `'8'`, `'4'`, `'2'`, `'1'`, `'1/2'`, `'1/4'`, `'1/8'`, `'1/16'`, `'1/32'`, default `'1'` = `1/4` note) with mapping `noteLength = 1 / (4 * cyclesPerBeat)` / `cyclesPerBeat = 1 / (4 * noteLength)`. `LFO_RATES` and `LFO_NOTE_LENGTHS` are derived from that table in note-length order; old stored values (`'1/8'`..`'8'`) keep their cycles-per-beat meaning and map to note-length labels `2`..`1/32`, while new stored values add the shorter and longer note lengths. `shape` (`LFO_SHAPES`: `'saw-up'` default, `'saw-down'`, `'triangle'`, `'square'`, `'sine'`, `'random'`). `random` linearly interpolates deterministic per-cycle integer-hash targets (continuous at cycle boundaries, stable across seeks, no mutable state); missing/invalid params fall back to `'1'`/`'saw-up'` and missing/non-positive BPM returns `0`. Export `LFO_RATE_OPTIONS` (`{ rate, label, cyclesPerBeat, noteLength }` entries), `LFO_RATES`, `LFO_NOTE_LENGTHS`, `LFO_SHAPES`, `DEFAULT_LFO_RATE`, `DEFAULT_LFO_SHAPE`, helpers `getLfoRateOption`, `lfoRateLabel`, `lfoRateFactor`, `lfoCyclesPerBeatToNoteLength`, `lfoNoteLengthToCyclesPerBeat` and types `LfoRate`, `LfoNoteLength`, `LfoRateOption`, `LfoShape`, `LfoSignalParams` from `kymo` so UI labels never duplicate the mapping. `beatPhase` and `LayerFrame.beatPhase` are removed with no alias: use `'lfo'` (defaults match the old saw-up beat ramp) or `frame.signal('lfo')` for layers.

Discover the layer catalogue from an explicit registry: `types()` lists registered type keys, `get(type)` returns one
definition and `list()` returns all definitions. Each definition carries metadata (`type`, `name`, `description`,
`cost`, `anchors`, optional `lockedDimensions`), `defaults`/`validate`, optional `paint`/`view` schemas and flat `params` UI metadata
(numeric ranges via `min`/`max`/`step`, toggles via boolean defaults, editable text/URL inputs via string defaults,
and enum/select controls via string defaults plus `options`).
For example, add and reconfigure the built-in `video` layer:

```ts
import { createDefaultRegistry, Scene } from 'kymo';

const registry = createDefaultRegistry();
const video = registry.get('video');
// video.params.src is { label: 'Video URL', default: '' } (editable video-only URL);

const scene = new Scene({ canvas, analyzer, registry });
const layer = scene.addLayer({
	type: 'video',
	params: { src: '/media/backdrop.mp4', ripple: 0.5, speed: 1, strength: 1 }
});
// setConfig re-resolves the provided params over defaults, so pass all params you want to keep:
layer.setConfig({ params: { src: '/media/other.webm', ripple: 0.5, speed: 1, strength: 1 } });
```

`video` is video-only (MP4/WebM or `blob:`/`data:` URLs accepted by `<video>`; images are not rendered). `src` is
optional: omitted, empty, whitespace-only or non-string values resolve to `''`, which renders the procedural
gradient fallback from the paint `gradient`/`tint` ramp. A failed video load (malformed URL, unsupported media,
network or CORS) keeps that gradient fallback and reports once through `Scene` `onError` (or `console.error`). Video is
an ordinary ordered layer (no backdrop role or special sorting; multiple Videos are allowed), so it can sit anywhere by
`orderId` or component position. In Svelte, `<Video src={...} params={...}>` uses the same
layer; an explicit `src` prop overrides `params.src` (including `''` to clear it), while an omitted prop leaves `params.src`
untouched.

Two data-light base primitives cover simple level and shape displays:

- `level` (`<Level>`) reads the analyzer `energy` signal, optionally band-limited to `minHz..maxHz` Hz, applies
  `gain` and an exponential visual `smoothing` time constant (seconds), and draws a full-box meter in `paint.fill`
  over an optional flat `paint.track` (`show`, `color`). `paint.orientation` is `'horizontal'` (left-to-right,
  default) or `'vertical'` (bottom-to-top), and `paint.palette` supplies fill/track role fallbacks. Gradients in
  `paint.fill` map along the fill axis by position. Silent or non-finite input clamps to zero, leaving only the
  optional track. Flat params metadata exposes `gain` (0..4, default 1), `minHz` (0..20000, default 20), `maxHz`
  (0..20000, default 20000) and `smoothing` (0..2, default 0.08).
- `shape` (`<Shape>`) is a data-free anti-aliased filled rectangle or ellipse primitive: `paint.shape` is `'rect'`
  (default) or `'ellipse'`, `paint.fill` is a `ColorInput` gradient sampled left-to-right, `paint.palette` supplies
  a fill fallback, and `params.cornerRadius` rounds rectangle corners in CSS pixels (0..512, default 0; clamped to
  half the shorter box side and ignored by ellipses). Use transforms, paint/param paths and reactions to animate it.

```ts
const level = scene.addLayer({
	type: 'level',
	params: { gain: 1.2, minHz: 40, maxHz: 250, smoothing: 0.12 },
	paint: {
		orientation: 'vertical',
		fill: EmberGradient,
		track: { show: true, color: 'rgba(230, 235, 255, 0.16)' }
	},
	transform: { anchor: 'leftCenter', width: '5%', height: '40%' }
});
const badge = scene.addLayer({
	type: 'shape',
	params: { cornerRadius: 16 },
	paint: { shape: 'rect', fill: RainbowGradient },
	transform: { width: '20%', height: '20%' }
});
```

The built-in `text` layer renders user-supplied text into a cached high-DPI canvas texture tinted by the paint color
or gradient (gradients map left-to-right across the layer box). Params cover `text` (default `''`), `placeholder`
(default `'Text'`, drawn when `text` is blank; blank both to render nothing), `fontFamily`, `fontSize` (4..512 px,
default 48), `fontWeight` (100..900, default 600), `lineHeight` (0.5..4, default 1.2), `letterSpacing`
(-20..100 px, default 0), `maxWidth` (wrapping width fraction 0.05..1, default 0.9), horizontal `align`
(`left`/`center`/`right`, default `center`) and `verticalAlign` (`top`/`middle`/`bottom`, default `middle`). Explicit
newlines are kept, words wrap (overlong words split between codepoints), and text taller than the box clips to the
canvas. Paint owns `foreground` (`ColorInput`, default `#f4f6ff`, with palette fallback roles `foreground`/`text`/
`accent`), `opacity` (0..1 glyph multiplier, default 1, multiplies foreground alpha and transform opacity) and optional
`palette`. Text parameters update live without recreating the layer:

```ts
import { createDefaultRegistry, RainbowGradient, Scene } from 'kymo';

const scene = new Scene({ canvas, analyzer, registry: createDefaultRegistry() });
const title = scene.addLayer({
	type: 'text',
	params: {
		text: 'Now playing',
		fontSize: 56,
		fontWeight: 700,
		maxWidth: 0.8,
		align: 'center',
		verticalAlign: 'middle'
	},
	paint: { foreground: RainbowGradient, opacity: 0.9 },
	transform: { anchor: 'bottomCenter', y: '6%', width: '50%', height: '50%' }
});
title.setConfig({ params: { text: 'Next track' } });
```

In Svelte use `<Text text="Now playing" params={{ fontSize: 56 }} paint={{ foreground: RainbowGradient }} />`; the
wrapper's `text` prop overrides `params.text` only when explicitly provided (including `''` to clear it), and the layer
is also exported as `textDefinition` with `TextParams`/`TextPaint`/`ResolvedTextPaint`/`TextAlign`/`TextVerticalAlign`
types. `TEXT_ALIGNS` and `TEXT_VERTICAL_ALIGNS` list the select options used by the catalogue metadata.

### Image layer and album art

The built-in `image` layer covers album-art covers and general images without a custom layer. It renders an
asynchronously loaded URL image on a textured plane inside the regular transform rig, so anchors, scale, rotation,
mirroring, blend, opacity and per-layer effects behave like every other layer. Params are `src` (default `''`,
trimmed; relative, absolute, `http(s):`, `data:` and `blob:` URLs are accepted), `fit` (`'cover'` default, `'contain'`,
`'fill'`, `'none'`), `radius` (corner radius in CSS px, `0..512`, default `0`), `opacity` (`0..1`, default `1`),
`borderWidth` (`0..100`, default `0`), `shadowBlur` (`0..100`, default `0`) and `shadowOffsetX`/`shadowOffsetY`
(`-100..100`, default `0`, positive Y down like CSS `box-shadow`). Paint owns `borderColor` (default `#ffffff`) and
`shadowColor` (default `#000000` at 60% opacity) plus an optional `palette` for role fallbacks.

```ts
import { createDefaultRegistry, Scene } from 'kymo';

const registry = createDefaultRegistry();
const image = registry.get('image');
// image.params.fit = { label: 'Fit', default: 'cover', options: ['cover', 'contain', 'fill', 'none'] }
// image.params.src = { label: 'Image URL', default: '' }

const scene = new Scene({ canvas, analyzer, registry });
scene.addLayer({
	type: 'image',
	params: {
		src: '/covers/album.jpg',
		fit: 'cover',
		radius: 24,
		opacity: 1,
		borderWidth: 2,
		shadowBlur: 28,
		shadowOffsetY: 14
	},
	paint: { borderColor: 'rgba(255, 255, 255, 0.7)', shadowColor: 'rgba(0, 0, 0, 0.55)' },
	transform: { width: '60%', height: '60%' }
});
```

The Svelte wrapper `<Image src={coverUrl} params={{ radius: 24 }} paint={{ borderColor: '#fff' }}>` mirrors
`<Video>`'s `src` precedence: an explicit `src` prop (including `''`) overrides `params.src`, while an omitted
prop leaves `params.src` untouched; `{}` resets params/paint to defaults. `cover` preserves aspect ratio and crops
overflow, `contain` fits the whole image inside the box with transparent margins, `fill` stretches, and `none` draws
at intrinsic image pixels (1 image pixel = 1 CSS pixel), centered and clipped to the layer box. Rounded corners clip
the image, border and shadow consistently; the drop shadow is drawn outside the rounded box (and is inactive until
`shadowBlur` or an offset is non-zero). Empty `src` renders transparent (or just the configured border/shadow) with no
error. Changing `src` cancels stale loads, disposes the previous texture and detaches its image; load failures report
once through `Scene` `onError` (or `console.error`) and leave the layer empty. The layer never revokes `blob:` URLs:
applications own their object URLs and should revoke them when replacing or unmounting a track. Reactions can target
`param:opacity`, `param:radius`, `param:shadowBlur`, `paint:borderColor.hue`, `paint:shadowColor.opacity` and other
numeric leaves, and the demo `/image` route shows a rounded, shadowed, beat-pulsed album cover.

Reaction signals use the typed `SignalRef`: paramless built-ins and signals with all-optional params (including
`energy` with optional `minHz`/`maxHz` frequency bounds and `lfo` with optional `rate`/`shape`) accept shorthand
strings (`'energy'`, `'lfo'`) or `{ name }` objects with optional `params`; `energy` with no finite bounds measures
default-view energy, while bounds select a band range in the analyzer's default signal view (missing/non-finite
bounds default to `20`/`20000`, reversed bounds act as a range between them, out-of-view bounds clamp to the nearest edge band). `bandEnergy` and `beatPhase` are removed. Required-param signals require `{ name, params }`; custom registered signals are referenced with `customSignal('name')` from `kymo`
or typed literals added by declaration-merging `SignalParamsMap`. Equivalent empty/undefined-only-param refs share
one canonical cache key, handle and trigger state.

### Colors, gradients and palettes

Color-valued props accept `ColorInput = string | Color | Gradient`. Raw strings are shorthand for `{ color }`;
`Color`/`Gradient` objects support `hue` (degrees, OKLCh) and `opacity` (0..1). Gradients are OKLCh-interpolated color
stops only; each layer maps its own data or spatial coordinate to the gradient. Use the `color()` and `gradient()`
factories or plain object literals. Invalid or non-color inputs resolve to the fallback color as an opaque single-stop
ramp: the fallback's alpha, `hue` and `opacity` are not inherited.

Built-in presets are frozen importable values with discoverable metadata. They are also registered by stable
kebab-case id (`GRADIENT_PRESETS`/`PALETTE_PRESETS`); lookup by id or display name returns metadata plus the resolved
value. Paint fields still accept only `ColorInput` values, not preset id strings: resolve a preset first and pass the
returned `Gradient`/`Palette` (or use the direct named export).

For server-side validation or preset catalogues without a DOM, import the preset catalogue from `kymo/presets`; it is a
Node-safe subpath with no three.js, Svelte or browser imports and provides `GRADIENT_PRESETS`, `PALETTE_PRESETS`,
`listGradientPresets`/`listPalettePresets`, `getGradientPreset`/`getPalettePreset`,
`resolveGradientPreset`/`resolvePalettePreset`, the direct preset values, `PresetRegistry`/`createDefaultPresetRegistry`
and the preset metadata types:

```ts
import {
	GRADIENT_PRESETS,
	PALETTE_PRESETS,
	getGradientPreset,
	getPalettePreset,
	listGradientPresets,
	listPalettePresets,
	resolveGradientPreset,
	resolvePalettePreset
} from 'kymo/presets';

const ids = new Set(listGradientPresets().map((preset) => preset.id));
const isValidPreset = (id: string) => ids.has(id) || getPalettePreset(id) !== undefined;
const viridis = resolveGradientPreset('viridis'); // Gradient | undefined
```

```ts
import {
	color,
	gradient,
	RainbowGradient,
	createDefaultPresetRegistry,
	getGradientPreset,
	getPalettePreset,
	listGradientPresets,
	listPalettePresets,
	resolveGradientPreset,
	resolvePalettePreset
} from 'kymo';

const sunset = gradient([color('#fb923c'), { color: '#f43f5e', at: 0.8 }], { hue: 10 });
const stripe = color('#7c8cf8', { hue: -15, opacity: 0.9 });
// Any ColorInput prop accepts a string, Color or Gradient directly:
const paint = { style: 'line', foreground: RainbowGradient }; // or foreground: sunset / stripe

// Enumerate metadata OR resolve an id/name to a value for paint:
const gradients = listGradientPresets(); // readonly GradientPreset[]
const palettes = listPalettePresets(); // readonly PalettePreset[]
const viridis = resolveGradientPreset('viridis'); // Gradient | undefined
const palette = resolvePalettePreset('Brewer Set 2'); // Palette | undefined
const turbo = getGradientPreset('turbo'); // GradientPreset metadata + gradient
const defaultInfo = getPalettePreset('default'); // PalettePreset metadata + palette
// gradients[0] has { id, kind: 'gradient', name, description, category, tags, provenance, gradient }
// palettes[0] has { id, kind: 'palette', name, description, category, tags, provenance, palette }
// Unknown ids/names return undefined. Registry lookup is exact id, case-insensitive id, then display name.

// Custom registry: starts from built-ins, supports custom presets and explicit id overrides:
const presets = createDefaultPresetRegistry().registerGradient(
	{
		id: 'my-glow',
		kind: 'gradient',
		name: 'My Glow',
		description: 'Application-specific accent gradient.',
		category: 'modern',
		tags: ['custom'],
		provenance: { origin: 'kymo', license: 'MIT' },
		gradient: gradient(['#22d3ee', '#a78bfa'])
	},
	// Omit or pass { override: false } to throw on duplicate ids/names; { override: true } replaces the same id.
	{ override: false }
);
const custom = presets.resolveGradient('my-glow');
```

Built-in gradients (direct exports in parentheses):

- `trans` (`TransGradient`), `rainbow` (`RainbowGradient`), `ember` (`EmberGradient`), `viridis` (`ViridisGradient`),
  `magma` (`MagmaGradient`), `inferno` (`InfernoGradient`), `plasma` (`PlasmaGradient`), `cividis`
  (`CividisGradient`), `turbo` (`TurboGradient`), `brewer-blues` (`BrewerBluesGradient`), `brewer-spectral`
  (`BrewerSpectralGradient`), `aurora` (`AuroraGradient`), `pastel-sky` (`PastelSkyGradient`), `neon-dusk`
  (`NeonDuskGradient`) and `soft-rainbow` (`SoftRainbowGradient`).

Built-in palettes (direct exports in parentheses):

- `default` (`DefaultPalette`), `trans` (`TransPalette`), `rainbow` (`RainbowPalette`), `ember` (`EmberPalette`),
  `midnight` (`MidnightPalette`), `daylight` (`DaylightPalette`), `pastel-bloom` (`PastelBloomPalette`), `neon-noir`
  (`NeonNoirPalette`), `aurora-night` (`AuroraNightPalette`), `soft-rainbow` (`SoftRainbowPalette`), `brewer-set2`
  (`BrewerSet2Palette`), `brewer-dark2` (`BrewerDark2Palette`), `brewer-blues` (`BrewerBluesPalette`) and
  `brewer-spectral` (`BrewerSpectralPalette`).

Palette values bundle optional semantic roles such as `background`, `foreground` and `accent` (qualitative Brewer
palettes also expose `series1`-`series8` roles). Layers with a `palette` convenience field resolve explicit role
fields first and otherwise pick palette roles. Applications may pass their own accent/theme colors as ordinary
`ColorInput` values. Exact provenance and licensing for every third-party-derived preset (viridis family, cividis,
turbo and ColorBrewer) is recorded in [CREDITS.md](CREDITS.md).

### Svelte components

The app owns the media element and passes it (or a reactive getter for it) to `useMediaAnalyzer`; the binding
creates, updates and disposes the analyzer with Svelte effects. Read the `analyzer` and `error` binding getters in a
reactive context (for example the template, `$derived(binding.analyzer)` or an effect) instead of destructuring the
binding once into static values:

```svelte
<script lang="ts">
	import { getSignalCurvePreset, RainbowGradient } from 'kymo';
	import { RadialSpectrum, Reaction, Scene, Signal, useMediaAnalyzer } from 'kymo/svelte';

	let audio = $state<HTMLAudioElement | null>(null);
	let fftSize = $state(16384);

	const binding = useMediaAnalyzer(() => audio, {
		fftSize: () => fftSize,
		preAnalysis: () => null
	});
	const analyzer = $derived(binding.analyzer);
	const error = $derived(binding.error);
</script>

<audio bind:this={audio} controls preload="auto" src="/track.mp3"></audio>
{#if error}
	<p role="alert">Analyzer error: {error.message}</p>
{/if}
{#if analyzer}
	<Scene {analyzer}>
		<RadialSpectrum
			view={{ minHz: 20, maxHz: 1500, bands: 96, weighting: 'a' }}
			params={{ radius: 0.32, gain: 1, mirror: true }}
			paint={{ style: 'line', foreground: RainbowGradient, thickness: 4 }}
			transform={{ size: '95%' }}
		>
			<Reaction
				target="transform:scale"
				mode="multiply"
				compose="add"
				signals={[
					{
						signal: 'onset',
						output: [1, 1.12],
						attack: 0.005,
						release: 0.25,
						curve: getSignalCurvePreset('ease')!.curve
					}
				]}
			/>
			<Reaction target="paint:foreground.hue" mode="add" compose="add">
				<Signal
					signal={{ name: 'energy', params: { minHz: 20, maxHz: 400 } }}
					output={[-30, 30]}
				/>
			</Reaction>
		</RadialSpectrum>
	</Scene>
{/if}
```

`MaybeGetter<T> = T | (() => T)` inputs are read inside `$effect`, so reactive inputs stay tracked: changing the media
element, `context` or `clock` rebuilds the analyzer, while `fftSize`, `waveformHistorySeconds` and `preAnalysis`
update it in place. An `AudioContext` created by `createMediaAnalyzer` is closed on setup failure and disposal; a
caller-supplied context is never closed. Browsers allow one `MediaElementAudioSourceNode` per media element, so reuse
the analyzer or pass an existing source node to `createAnalyzer(source)` rather than rebuilding a media analyzer for
the same element. Components are reactive and dispose their `Scene`/WebGL context on destroy. `<Scene>` fills its
parent and resizes the existing renderer/canvas in place on layout or DPR changes, redrawing synchronously so switching
layout around it (for example opening or closing an application sidebar) does not flash a blank frame; give the parent
a definite width/height. `<Scene>` defaults its optional `registry` prop to `createDefaultRegistry()` for custom
layers; core `Scene` requires an explicit `registry` (its constructor throws when missing). Generic `<Layer type="...">` works with any registered definition and wrappers pass typed `params`/`paint`/`view` through to it. Every `<Layer>` (and wrapper) also renders one inert hidden layer anchor and accepts an optional `orderId` override prop; layer draw order follows component position by default (first child bottom-most), with no wrapper element around children and no order UI.

Reactive layer config props are uniform: omitted/`undefined` props use defaults on creation and leave the current
value unchanged on updates; `{}` for `view`/`params`/`paint`/`transform`/`effects` resets to defaults; `null`
`preAnalysis` disables the layer override. Returning `preAnalysis` to `undefined` after setting an override does not
restore inheritance from the analyzer (rebuild the layer to restore it). `<Reaction>` targets its parent layer unless
a `layer` id is given and accepts a string path or `{ kind, property }` target. It takes reaction-level `mode` and
`compose`, an optional `signals` array prop and/or child `<Signal>` components (prop entries first in array order,
then child entries in registration order); `<Reaction>`/`<Signal>` emit no DOM, and `<Signal>` throws outside a
`<Reaction>`. Any change to reaction props, the `signals` array or entries, or a child `<Signal>` tears down and
re-adds the reaction, resetting all per-signal follower `envelope` state; arrays and entries are immutable snapshots
(replace rather than mutate), and empty/omitted signals are inert. See [docs/extending.md](docs/extending.md) for
custom layers, reactions and signals.

### Signal curves, presets and the curve editor

Signal mapping curves are arbitrary `SignalCurve` values: sorted control points with endpoint x fixed at `0`/`1` and all `y` free in `0..1` (up to 64 points, `0.005` min x gap) with one geometric curvature per segment (`-1..1`), evaluated exactly for `u = (x-x0)/(x1-x0)` and `dy = y1-y0` as `p = 1/(1-|k|)` (finite cap 10000), `s = sign(dy)`, `q = k·s`, `v = q >= 0 ? 1 - (1-u)^p : u^p`, `y = y0 + dy·v` (clamped `0..1`; flat segments stay `y0`; positive bends toward `max(y0,y1)`, negative toward `min(y0,y1)`, `|k| -> 1` hugs that endpoint height, equal magnitudes bend symmetrically; `x <= 0` returns first point y and `x >= 1` last point y); `DEFAULT_SIGNAL_CURVE` is linear (`[(0,0),(1,1)]`, curvature `0`). Legacy migration keeps `(0,0)`/`(1,1)` endpoints and `exp`/`log` use curvature `-0.5`/`0.5` for exact `x²`/`2x-x²`. Export from `kymo`: types `SignalCurve`, `SignalCurvePoint`, `SignalCurveSegment`, `SignalCurveBounds`, `SignalCurvePreset`, `LegacySignalCurve`, `LegacySignalMapping`, `SerializedSignalMapping`, `SignalMigrationWarning`, `SignalMappingMigrationResult`; constants `DEFAULT_SIGNAL_CURVE`, `DEFAULT_SIGNAL_CURVE_BOUNDS` (`{ input: [0, 1], output: [0, 1] }`), `SIGNAL_CURVE_MAX_POINTS`, `SIGNAL_CURVE_MIN_POINT_GAP`, `SIGNAL_CURVE_MIGRATION_TOLERANCE`, `SIGNAL_CURVE_CURVATURE_MIN`/`MAX`, `SIGNAL_MAPPING_VERSION`, `SIGNAL_CURVE_ICON_VIEWBOX`; helpers `normalizeSignalCurve`, `evaluateSignalCurve`, `signalCurvesEqual`, `normalizeSignalCurveBounds` (order/inversion/zero spans preserved, finite fallbacks), `buildSignalCurveIconPath`, `migrateSignalMapping` and `serializeSignalMapping` (version 2 expanded curves/bounds). Legacy `range`/`to` and string/tuple curves migrate only through `migrateSignalMapping` (`ease`/`smoothstep` max error `<= 0.01`, cubic-bezier tuples `<= 0.002` after overshoot clamp; warnings limited to `curve-approximated`, `curve-overshoot-clamped`, `unknown-curve`); `smoothing` and `threshold` are owned by QDD and ignored by Kymo (no fold/conversion/warning). Runtime reaction types omit `range`, `to`, `smoothing`, `threshold`, scalar `output` and string/tuple curves.

`SIGNAL_CURVE_PRESETS` (`linear`, `exp`, `log`, `ease`, `smoothstep`, `step`, `gate`, `steep`; frozen metadata, expanded curve and deterministic `iconPath`) exports from `kymo` and `kymo/presets` with `listSignalCurvePresets()` and `getSignalCurvePreset(id)`; there is no active preset matching/selection helper. `<CurvePreview curve={...} size? color? strokeWidth? absoluteStrokeWidth? />` renders any curve as a Lucide-style inline SVG icon (`aria-hidden="true"` by default; pass `role`/`aria-label` to expose it; no Lucide import in `src/lib/**`). `<CurveEditor curve={...} bounds? editableBounds? editableEndpoints? aspectRatio? disabled? showGrid? label? description? class? style? onchange onboundschange? />` renders only the plot and bottom X / right Y rulers (compact defaults: 18px X / 36px Y rulers via `--kymo-curve-x-ruler-size`/`--kymo-curve-y-ruler-size` with `--kymo-curve-ruler-size` kept as X fallback, 10px labels, 4px padding/gap, `--kymo-curve-aspect-ratio` default `1 / 1` plus `aspectRatio` prop accepting numbers/ratio strings such as `3 / 2`, `--kymo-curve-*` variables including `--kymo-curve-crosshair`/`--kymo-curve-crosshair-opacity` default `0.45`, `.kymo-curve-*` classes): double-click empty adds a point (64 cap ignored/announced), double-click interior point deletes (fixed endpoints ignored), single click never adds, drag points (`move`) or bend handles (`ns-resize`; handle at midpoint x and actual curve midpoint y, symmetric up/down bends reaching endpoint heights at extremes), Escape restores drag/scrub start. The `.kymo-curve-crosshair` marker and its arms are non-interactive (`pointer-events: none`) and muted so clicks/drags pass through at the centre and arm tips. `editableEndpoints` (default true) makes endpoint y editable by vertical drag (`ns-resize`, x pinned at `0`/`1`) and ArrowUp/Down while endpoints stay undeletable; `editableBounds` turns ruler endpoint labels into numeric fields (click selects all, Enter commits and blurs the field once, blur commits, invalid text reverts, arrows step 1%/10%, vertical drag up increases/down decreases for both X and Y with `ns-resize`, equal bounds drag apart with a fallback span `max(1, |low|, |high|)`, incoming bounds sorted ascending and edits clamped to `low <= high` non-zero span, output low bottom/high top). Holding Shift while dragging snaps point x/y, endpoint y and bend pointer height to the visible `0.25` grid and bounds drags to quarter steps of the gesture-start span; tab order is plot → endpoints/points → segment sliders → bounds with `aria-live` `.kymo-curve-live` announcements; the `/curve` demo exercises the editor at 3/2 with editable bounds/endpoints toggles, insert-only presets and a live readout.

### Scene debug panel and layer outlines

`<Scene>` accepts `debug?: boolean | DebugOptions` (`DebugOptions = { corner?: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'; collapsed?: boolean; layers3D?: boolean; rows?: Partial<Record<'fps' | 'frameMs' | 'renderer' | 'layerCount' | 'drawCalls' | 'triangles' | 'textures' | 'geometries' | 'resolution' | 'dpr' | 'frames', boolean>>; style?: string; class?: string }`), `view3d?: boolean | View3DOptions`, pointer callback props `onlayerpointerdown`/`onlayerpointermove`/`onlayerpointerup`/`onlayerpointerenter`/`onlayerpointerleave` (each `(event: LayerPointerEvent) => void`, forwarded in both flat and 3D through one engine subscription) and `onlayermove`/`onlayerresize` (`(event: LayerInteractionEvent) => void`, subscribing the engine streams only while provided). `false`/omitted debug renders no panel and starts no timer; `true` uses defaults (`corner: 'topRight'`, expanded, all rows on, `layers3D: true`); explicit row `false` hides that row and omitted keys use defaults; `layers3D: false` hides the 3D toggle button. The floating glass panel sits in the chosen corner above the canvas/outline with a full-titlebar `.kymo-debug-toggle` button wrapping the `Debug` title (`.kymo-debug-title`) and chevron (`.kymo-debug-caret`) (`aria-expanded`, accessible name `Collapse debug panel`/`Expand debug panel`; click or keyboard toggles collapse), four inline-SVG `.kymo-debug-corner` buttons (`aria-pressed`, rendered only while expanded; selected corner survives collapse/expand), a `.kymo-debug-layers` button (`aria-label`/`title` `3D layers view`, `aria-pressed`, expanded only when `layers3D` is true) and a two-column metric grid (`.kymo-debug-body`/`.kymo-debug-rows`) formatted from `Scene.getStats()` (`SceneStats = FrameStats & { layerCount, width, height, pixelRatio, drawingBufferWidth, drawingBufferHeight, drawCalls, triangles, geometries, textures, renderer }`), polled at 4 Hz (`DEBUG_REFRESH_MS = 250`), with `—` placeholders for missing data. Collapsed `[data-collapsed='true']` is a compact ghost strip hugging `Debug` + caret (`min-width: 0`, transparent text-shadow legibility, no border/shadow/backdrop-filter) positioned by corner + offsets; expanded glass defaults are `--kymo-debug-bg` `rgba(8, 10, 20, 0.32)`, `--kymo-debug-border` `rgba(255, 255, 255, 0.14)` and shadow `0 8px 24px rgba(0, 0, 0, 0.24)`. `fps`/`frameMs` are draw-time-smoothed engine stats (`fps = 1000 / drawMs`), not rAF-measured; `renderer` comes from `WEBGL_debug_renderer_info`/masked parameters and counters from renderer info. `corner`/`collapsed` seed state: runtime clicks persist across reactive `rows`/`style`/`class` updates while mounted and reset when `debug` turns false and re-enables. `style` is a reactive inline passthrough and `class` appends to `.kymo-debug-panel`; CSS hooks `--kymo-debug-inset` (`8px`), `--kymo-debug-offset-x`/`-y` (`0px`, applied inward per active corner and preserved across corner changes), `--kymo-debug-bg`, `--kymo-debug-fg` (`#f4f6ff`), `--kymo-debug-border`, `--kymo-debug-radius` (`12px`), `--kymo-debug-font-size` (`11px`) and `--kymo-debug-backdrop-filter` (`blur(12px) saturate(140%)`, unprefixed base rule plus `-webkit-backdrop-filter` fallback under `@supports not (backdrop-filter: blur(1px))`). Export types `DebugCorner`/`DebugOptions`/`DebugRowKey`/`DebugRows`/`NormalizedDebugOptions`, constants/helpers including `DEBUG_LAYERS_3D_STORAGE_KEY = 'kymo.debug.layers3d'`, defensive `readDebugLayers3D`/`writeDebugLayers3D` (in-memory fallback when storage is missing/throws; first open off) and panel icons are inline SVG only (no icon package in `src/lib/**`). 3D defaults off and storage defaults off. `DebugPanel` holds no 3D state: `<Scene>` seeds its button state from an explicit `view3d` enabled boolean/value, otherwise storage, and the expanded `.kymo-debug-layers` button toggles/persists 3D. With the button enabled (debug panel with `layers3D: true`), effective 3D = button on && panel mounted/expanded: collapsing, `debug={false}` or unmounting disables 3D without clearing storage and expanding/re-enabling restores it; with `debug` absent/false or `layers3D: false`, no button exists and `view3d.enabled` drives 3D manually independent of the panel and storage. Reactive `view3d` prop changes apply config while equality guarding preserves runtime orbit/zoom on unrelated rerenders; `<Scene>` drives `Scene.setView3D` from the live effective state. `.kymo-scene` carries `data-debug-3d="true|false"` reflecting effective 3D state and the outline overlay stays visible in 3D.

Every layer supports `outline?: boolean | OutlineOptions` on `Scene.addLayer`/`setConfig` (`LayerConfig`/`LayerConfigPatch`), `<Layer>` and typed wrappers (`WrapperLayerProps`): `false`/omitted draws none, `true` uses defaults, and `OutlineOptions = { color?: ColorInput; thickness?: number; style?: 'solid' | 'dotted' | 'corners'; resizeCursor?: boolean }` overrides fields (defaults `solid`, `2`, `#f4f6ff`, `false`). Defaults are `solid`, `2` CSS px and `#f4f6ff`; thickness clamps `1..16` CSS px, unknown styles fall back to `solid`, and `color` resolves through core `resolveColor` (gradients sample their midpoint as one stroke color). Reactive updates follow the uniform convention: `undefined` leaves the current outline unchanged, `false` clears it, and an object replaces it with omitted fields using defaults (`{}` resets to defaults). The render `Scene` exposes per-frame resolved geometry through `getOutlines(): LayerOutlineGeometry[]` and `subscribeOutlines(listener): () => void` (visible layers only, after anchors/scale/rotation/reactions/resize; no DOM in `Scene` itself) with resolved 2D box fields plus `corners` in projected TL/TR/BR/BL order (equal to the rotated 2D corners when flat, projected through the 3D camera at each layer's depth in 3D; snapshot key includes corners and `scope` so orbit/zoom/resize/3D toggle emit updates). Geometry carries optional `scope` (`'layer'` default or `'scene'`); in 3D only, one muted `scope: 'scene'` entry per visible outlined layer is appended after all layer entries (same `layerId`/source order, same style/thickness/dash, axis-aligned scene-frame corners `(0,0),(W,0),(W,H),(0,H)` in scene CSS px, center/width/height of the scene, `resizeCursor: false`, color muted via `muteOutlineColor` to half-luminance desaturation at `SCENE_OUTLINE_ALPHA_FACTOR` 40% alpha); flat mode, hidden layers and layers without outlines emit none and scene-bounds outlines are never drawn flat. `<Scene>` renders it as a `pointer-events: none`, `aria-hidden="true"` SVG overlay above the canvas and below the debug panel in both flat and 3D; each path carries `data-outline-scope` (`layer`/`scene`) and keyed by scope+layerId. Solid is a closed quad border, dotted a round-capped dashed quad border, and corners four L-shaped corner brackets along adjacent edges (arm `clamp(thickness * 4, 8, 24)` capped at half adjacent edge lengths); all layer types share the same overlay, hidden layers and zero-outline scenes render no SVG/work, and pure helpers (`normalizeOutline`, `outlineBoxCorners`, `outlineSceneCorners`, `outlineQuadPath`, `outlineQuadCornersPath`, `outlineDashArray`, `muteOutlineColor`, `buildOutlinePrimitive(s)`) build absolute-coordinate SVG paths with no path transform and live in `src/lib/core/outline.ts` exported from `kymo`. The `/level` demo enables the debug panel, all three outline styles with runtime toggle/style/visibility/debug controls, two overlapping shapes swapped by reordering their keyed components, drag/zoom/rotate-button/reset controls and view/pointer readouts (hit stack, local `u`/`v`, event log) with stable `data-testid` hooks; outlines stay visible and projected in 3D; the `/manipulation` demo additionally shows muted scene-bounds outlines in 3D and snap guide lines during drags.

### Waveform seeker

`WaveformSeeker` is a standalone controlled waveform (or bar) seeker exported from `kymo/svelte`. It does not own an
audio element or analyzer; the caller supplies normalized peaks and playback state and handles seeks:

```svelte
<script lang="ts">
	import { WaveformSeeker } from 'kymo/svelte';
	let position = $state(0);
	let audio = $state<HTMLAudioElement | null>(null);
</script>

<WaveformSeeker
	peaks={normalizedPeaks}
	{duration}
	{position}
	{buffered}
	onseek={(seconds) => {
		if (audio) audio.currentTime = seconds;
		position = seconds;
	}}
/>
```

`peaks` accepts normalized amplitudes (`readonly number[] | null`; absolute values are used, long lists are bucketed
by loudest value, and `null`/empty renders a plain seek bar). Pass `preAnalysis.waveform` from `kymo/analysis`
directly for display-ready envelopes. `duration`, `position` and `buffered` are in seconds;
`duration <= 0` or `disabled` makes the slider disabled and non-focusable. `buffered` is rendered according to
`bufferedMode?: WaveformBufferedMode` (`'none' | 'line' | 'region' | 'waveform'`, default `'waveform'`):

- `'waveform'` (default): no full-height band; the waveform is painted in three brightness tiers — played clip on
  top, a slightly brighter buffered-only segment between played and buffered derived from the `buffered` or `wave`
  paint/palette (lightened toward white, opacity floor), and the muted unbuffered remainder. When buffered does not
  exceed played there is no separate buffered tier; at `0` none is drawn and at `1` it extends to the right edge.
- `'line'`: a thin ~2px vertical edge marker at the buffered position (hidden at `0`, at the right edge at
  the full duration), using the resolved `buffered` paint/palette color.
- `'region'`: the full-height shaded buffered band behind the waveform and the buffered segment of the fallback bar.
- `'none'`: no buffered indication at all, including the fallback bar.

The fallback bar (no peaks) honors all four modes (brightened waveform-mode segment, line marker, buffered segment, or
none). `onseek(seconds)` is required and receives pointer clicks/drags (drag seeks throttle at 120 ms and always emit a
final seek on release) and keyboard seeks (Arrow keys ±5 s, Shift+Arrow ±30 s, Page Up/Down ±30 s, Home/End). The
component renders a `role="slider"` with `aria-valuemin`/`max`/`now`/`text`, a configurable `label`, time readouts, a
hover time tooltip and responsive SVG peaks (or a fallback bar).

Paint the played waveform with the optional `playedGradient?: ColorInput` prop (`string | Color | Gradient`),
which reuses Kymo's color model and accepts presets directly; it takes precedence over `paint.played`:

```svelte
<script lang="ts">
	import { color, DefaultPalette, RainbowGradient } from 'kymo';
	import { WaveformSeeker } from 'kymo/svelte';
</script>

<WaveformSeeker
	peaks={normalizedPeaks}
	{duration}
	{position}
	{buffered}
	bufferedMode="waveform"
	onseek={seek}
	playedGradient={RainbowGradient}
	paint={{
		wave: '#8b93b5',
		buffered: color('#ffffff', { opacity: 0.12 }),
		track: DefaultPalette.background
	}}
/>
```

`playedGradient` renders an SVG `<linearGradient>` for the played waveform path (clipped to the active fraction) and a
CSS `linear-gradient` for the fallback-bar played segment; stops honour `at` positions plus ramp/stop `hue` and
`opacity`, sampled in OKLCH through Kymo's color ramp and mapped left-to-right across the full seeker width. Omitted
`playedGradient` (or invalid/non-color input) falls back to `paint.played`, then to the existing
`--kymo-waveform-played` CSS custom property, so solid-color usage stays backward compatible. The optional typed
`paint` prop (`WaveformSeekerPaint`) covers the other regions: `wave` (unplayed/muted waveform), `played` (played
waveform and fallback-bar progress), `buffered` (line/region marker, fallback-bar buffered segment and bright-tier
source), `track` (fallback-bar background) and optional `palette` role fallbacks (`played` ←
`played`/`foreground`/`accent`, `track` ← `track`/`background`, `wave` ← `wave`, `buffered` ← `buffered`). Each field
accepts `ColorInput`: solid strings/`Color` values render flat, while `Gradient` stops are sampled into SVG/CSS
gradients. Omitted fields keep the existing CSS-variable theming (`class`, `style` or `--kymo-waveform-wave`,
`--kymo-waveform-played`, `--kymo-waveform-buffered`, `--kymo-waveform-buffered-wave`,
`--kymo-waveform-track`, `--kymo-waveform-head`, `--kymo-waveform-text`, `--kymo-waveform-focus` and
`--kymo-waveform-tooltip-bg`/`text`/`border`). Pure peak/path/paint/gradient/buffered-mode/fraction/key/throttle/time
helpers live in `src/lib/svelte/waveform.ts`.

### Demo routes

The SvelteKit app has plain sample pages (no custom demo framework): `/spectrum`, `/radial`, `/oscilloscope`, `/fullscreen`, `/text`, `/image`,
`/waveform`, `/psyscope`, `/spatial`, `/level`, `/manipulation`, `/curve` and an index at `/`; `/spectrum/`, `/radial/` and `/oscilloscope/` expose live style/thickness controls for the smoothed curve and bar modes. It is hosted at
[https://izedx.github.io/kymo/](https://izedx.github.io/kymo/); see [docs/operations/deploy.md](docs/operations/deploy.md)
for the static build, local `/kymo/` preview and zero-CI `gh-pages` deployment. The root layout is a shared app shell:
a sidebar with home/overview and demo links (active state via `$app/state` `page.url.pathname`) and a sticky player at
the bottom of the sidebar, a scrollable content area, and no back button.

The sidebar player (`src/routes/DemoPlayer.svelte`) owns the controls for the single hidden `<audio preload="auto">`
element (no native controls), so playback and layout persist across client-side demo navigation. It has a track
selector for all four bundled tracks under `static/tracks/` (`demo-audio.ts` maps titles and artists from
[CREDITS.md](CREDITS.md) and resolves URLs through `asset()`), a `WaveformSeeker` in its default `'waveform'`
buffered mode fed by `preAnalysis.waveform` and painted with `playedGradient={RainbowGradient}` for a gradient played
waveform, previous/play-pause/next
buttons (wrapping at the ends), and a volume icon button that toggles
mute plus a slider that expands on hover/focus and stays visible on coarse pointers; mute preserves the previous
volume. The selector also offers `Open local file…`, opening a hidden `audio/*` file input; the selected file
plays through the same shared audio element, waveform seeker, transport and visualizers with its filename as the
current track title and `Local file` as the artist. Its object URL is revoked on replacement or layout unmount, small
files use cached browser pre-analysis, and files above 64 MiB skip pre-analysis with the fallback bar and unavailable
status. Player icons are direct per-icon imports from `@lucide/svelte` per
[docs/conventions/lucide-svelte.md](docs/conventions/lucide-svelte.md); Lucide is a demo dev dependency and is not part
of the library output.

The layout passes the audio element to pages through a typed Svelte context getter
(`src/routes/demo-audio-context.ts`) and exposes the reactive current track, pre-analysis, status, progress and error
through `src/routes/demo-player-context.ts`. Each page renders immediately (no route top-level await), reads the
getters synchronously, calls `useMediaAnalyzer` with its own `fftSize` and reactive `preAnalysis:
() => player.preAnalysis` plus the shared demo `AudioContext` from `src/routes/demo-audio-source.ts` (browsers allow
only one `MediaElementAudioSourceNode` per element, so the demo context caches it and keeps the element routed to the
speakers), reads `analyzer`/`error` reactively, shows a visible alert if `binding.error` is set, and mounts `<Scene>`
once the derived analyzer is ready. Pages that need pre-analysis data before drawing (waveform, psyscope) show a
loading/progress panel and mount `<Scene>` once pre-analysis is ready or unavailable; fullscreen and image mount as
soon as the analyzer is ready and reactions inherit the pre-analysis reactively. Switching tracks updates the shared
audio source and metadata/duration/position/buffered state on the same element, preserves play intent when playing,
aborts the previous cooperative analysis, clears stale pre-analysis and loads the new track's cached pre-analysis
(pages and the sidebar player show loading progress and keep working if it fails). The fullscreen demo fills the
layout content area beside the sidebar with no fixed viewport overlay; its video layer uses `static/backdrop.mp4` and
the radial cover uses `static/pentransgram.png`; the video layer adds LFO-driven `effects:brightness` and
`effects:saturation` reactions plus an `LFO note length` selector showing `LFO_RATE_OPTIONS` labels (`1/128`..`8`). The
`/image` demo uses the same artwork for a rounded, bordered, shadowed album cover with a beat reaction and a `contain` fit sample.

Pre-analysis is decoded and computed once per track URL in the browser by `src/routes/demo-audio.ts` using
`analyzeAudioAsync`, so the demo shell and sidebar player keep rendering and reacting to input while slices yield. The
layout owns the current track's cancellable request (`AbortController` + `onProgress`) and passes
`preAnalysis?.waveform ?? null` straight to the player's `WaveformSeeker`; the shared cache supports
progress listeners and aborting an in-flight decode/analysis when no subscribers remain. The sidebar player shows the
current analysis percentage and bar while loading. The demo root layout (`src/routes/+layout.ts`) sets `export const
ssr = false` because WebGL, Web Audio and browser pre-analysis are client-only.

## Package layout

| Path                      | Contents                                                                                                                                                                                                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/analysis`        | `kymo/analysis`: pure STFT, onsets, tempo/beat tracking, key/chroma, multi-resolution peaks, 256-bucket display waveform envelope, validation.                                                                                                                    |
| `src/lib/core`            | Analyzer/views/signals/waveform ring, reactions (including numeric path targets), transforms, color/gradient/palette model, preset registry and built-in presets, trigger/beat-lock helpers, layer registry/contracts. No DOM/three/Svelte.                       |
| `src/lib/render`          | Web Audio tap/analyzer factories, smoothed media clock, three.js `Scene` engine, opt-in gfx/texture helpers, ticks/grid, built-in layer implementations (twelve types).                                                                                           |
| `src/lib/svelte`          | Svelte 5 components (`Scene`, `Layer`, `Reaction`, `Signal`, `WaveformSeeker`), pure waveform seeker helpers, built-in layer wrappers in `layers/`, `useMediaAnalyzer` rune module, `getter.ts` `MaybeGetter` helper, reaction-signal registry and context hooks. |
| `src/lib/index.ts`        | `kymo` entry re-exporting core + render.                                                                                                                                                                                                                          |
| `src/lib/core/presets.ts` | `kymo/presets`: Node-safe preset values, metadata registry and lookup/resolve helpers backed directly by the pure core preset module.                                                                                                                             |
| `src/routes`              | Demo routes, shared shell layout (sidebar with sticky player, content area), `DemoPlayer.svelte`, `demo-audio.ts`, `demo-player-context.ts`, `demo-audio-context.ts`, `demo-audio-source.ts` and browser-only `+layout.ts`.                                       |
| `docs`                    | Architecture, decisions, conventions, operations, extending guide and templates (`.gitkeep` keeps `docs/specs/` present when no specification is active).                                                                                                         |
| `dist`                    | Generated library package output for `kymo`, `kymo/analysis`, `kymo/presets` and `kymo/svelte`; tracked on `main` for direct GitHub installs (rebuilt by `bun run build`).                                                                                        |
| `build-pages`             | Generated static GitHub Pages demo (`bun run build:pages`); ignored and deployed only to the `gh-pages` branch.                                                                                                                                                   |
| `scripts`                 | Documentation checker, Pages artifact/preview/check/deploy helpers and benchmarks.                                                                                                                                                                                |
| `e2e`                     | Playwright demo smoke tests.                                                                                                                                                                                                                                      |

## Peer dependencies

`three` and `svelte` are peer dependencies marked optional in `peerDependenciesMeta` because npm peer metadata is
package-wide:

- `kymo/analysis` and `kymo/presets` need neither and have no runtime dependencies.
- `kymo` requires `three` (`^0.187.0`, not bundled).
- `kymo/svelte` requires `three` and `svelte` (`^5`).

Kymo has no runtime dependency on `runed` (the getter-input pattern is implemented locally) and no Threlte dependency.

## License and credits

Kymo is licensed under the MIT License; see [LICENSE](LICENSE). Demo track attribution and usage terms plus
third-party color-preset provenance, copyright notices and licenses are in [CREDITS.md](CREDITS.md), with full
third-party license texts and attribution notices in [LICENSES/](LICENSES/).

## Pitfalls

- SvelteKit 3 config lives in `vite.config.ts`; there is no `svelte.config.js`. `src/routes/+layout.ts` sets
  `ssr = false` for browser-only WebGL/Web Audio/pre-analysis; do not remove it without replacing the browser-only
  loading path. Demo pages must not block on top-level `await` for pre-analysis: the layout loads the current track
  cooperatively with `loadDemoPreAnalysisForTrack`/`analyzeAudioAsync`, publishes reactive progress/status/error, and pages render immediately from the shared context.
- `.agents/`, `skills-lock.json` and `scripts/check-docs.ts` are tool-owned/copied metadata; keep them out of formatters, linters and the document map.
- The engine owns transform/effects/visibility, sorted `orderId` render order and lifecycle/reaction runtime. Layers render strictly in ascending effective `orderId` (ties by registration sequence) for every type, blend mode, effect composite and transparent/opaque material; `orderId` is numeric (`OrderId = number`, finite), omitted add uses the scene registration sequence from `0`, and `setConfig({ orderId })` patches in place with no public list-permutation reorder API. There is no `transform.z`, no `transform:z` reaction target, no `LayerDefinition.role`/backdrop replacement and no type/role/z sorting; unknown runtime `z`/`role` are ignored. `<Layer>` emits one inert hidden layer anchor (permitted by the single-canvas contract) and depends only on `(scene, type, id)` for registration; its Scene-owned `LayerOrderRegistry` derives position from anchor document order via client-only observer/coalesced microtask reconciliation, so keyed reorders/same-id type swaps/descriptor recomputes never remount or reset layers. Blend modes `normal`/`add`/`multiply`/`screen` all render pixel-correctly; multiply/screen use custom blending with explicit alpha factors. Layers own their `params`,
  `paint` and `view` defaults/validation/resolution and optional `data.spectrum` request; there is no global paint
  token, mode or direction union. Resolve color inputs to `ResolvedColor` values in the paint schema so path reactions
  and ramp textures stay consistent.
- A layer receives `frame.spectrum` only when it declares `data.spectrum`; non-spectral layers allocate no spectral
  view and use `frame.waveformSnapshot`, `frame.waveformRaw` or `frame.waveformWindow` directly. Custom layers must
  dispose their own GPU resources and should not implement transform/opacity/fps loops themselves.
- Read `useMediaAnalyzer` binding getters reactively (template, `$derived` or effect), not by destructuring once.
- `kymo/analysis` stays Node-safe and dependency-free: `analyzeAudioAsync` must not reference browser globals, and
  its default yield uses `scheduler.yield()` when present or `setTimeout(0)` otherwise (customizable through
  `yieldTo`). Keep sync and async pipelines sharing the same incremental generators so their results stay identical;
  run async tests in Node/Bun and browser/demo coverage.
- `WaveformSeeker` is controlled and decoupled from audio/analyzer state (`peaks`/`duration`/`position`/`buffered`/
  `bufferedMode`/`playedGradient`/`paint`/`onseek`); keep its pure helpers (including OKLCh gradient-paint sampling
  and buffered-mode presentation/brightening) in `src/lib/svelte/waveform.ts`
  and do not add media or icon dependencies to the library component. The demo's local-file track uses an object URL that must be revoked on replacement/unmount, and
  skips pre-analysis above 64 MiB so large files still play with fallback UI. The library's cooperative pre-analysis
  API is `analyzeAudioAsync`; keep the demo loading path on it rather than reintroducing synchronous `analyzeAudio`
  on the browser main thread.
- Demo controls use direct `@lucide/svelte` per-icon imports per `docs/conventions/lucide-svelte.md`; Lucide stays a demo dev dependency and must not be bundled into `dist` or imported from `src/lib/**`.
- `dist/` is tracked on `main` temporarily for direct GitHub installs; never hand-edit it or commit `build-pages/`, `.svelte-kit/`, `test-results/` or `node_modules/`. Rebuild `dist/` with `bun run build` and commit it alongside library changes. Local consumers should link with `bun link`, not commit linked dependency paths.
- Built-ins are `goniometer` and `spatial-meters` (separate layers/wrappers); there is no combined `spatial` layer or
  `SpatialAnalyzer` export. `level` reads the `energy` signal (optionally band-bounded and visually smoothed) and
  `shape` is a data-free rectangle/ellipse shader primitive; neither declares a view schema or spectral data request.
- Loudness analysis/metering is deferred to the backlog; the analyzer signal registry is the extension seam.
- The docs checker keeps a generous 800-line guardrail shared by active specifications and long documents (no lower spec-specific limit; at least 500 lines); split or shorten long documents before tightening it.
