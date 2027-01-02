# Decisions

Durable choices and why they were made. A decision records the reasoning, not the current implementation; when the implementation changes, update the architecture; change a decision only when the decision itself changes.

## In-house pure TypeScript pre-analysis

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** `kymo/analysis` must provide key, BPM/beat grid, onsets and peaks, run in Node and the browser, and stay tree-shakeable and publishable.

**Decision.** Implement onset detection, tempo/beat tracking, key detection and peak extraction in-house as pure TypeScript with no runtime detection dependency. Detection libraries, if ever added, are restricted to `src/lib/analysis`.

**Why.** Essentia.js is AGPL-3.0 and heavy, aubiojs has a GPL-3.0 ambiguity, `web-audio-beat-detector` and `realtime-bpm-analyzer` are browser/realtime BPM-only tools, and the new `@audio/*` packages are too young with an ambiguous additional licence text. In-house code shares one STFT, keeps licence control and matches the JSON result shape directly.

**Alternatives and consequences.** We own detection quality and must prove it with fixture tracks and synthetic signals. Optional external adapters can be added behind the analysis API later.

## Shared analyzer transform and views

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** Multiple scenes and layers need spectrum, waveform, stereo and pre-analysis data without repeating FFTs.

**Decision.** One analyzer per audio source owns the transform configuration (default window 16384, configurable) and one shared analysis pass. One or dual/per-channel FFTs are acceptable; the choice is driven by measured performance. Layers declare their own `view` schema and opt into folded spectral readings via `data.spectrum`; the engine reuses one ref-counted `AnalyzerView` per distinct normalized spectral view and allocates none for non-spectral layers. Mix spectrum comes from the mix tap, not an average of channel spectra; side is `|L - R| / 2`.

**Why.** Native `AnalyserNode` taps, per-bin weighting before peak-in-band folding, one real-time smoothing stage and NaN-safe clamping are proven low-cost patterns. The strict "single FFT call" reading was rejected because the rule is that work which does not need repeating is computed once per source.

**Alternatives and consequences.** An AudioWorklet/custom FFT backend is deferred because it adds packaging and audio-thread deadline risk without measured need. The transform source sits behind an interface so a single-FFT or worklet backend can replace native taps later. Low-frequency resolution remains bounded by the chosen FFT size.

## Native analyser taps, AudioWorklet deferred

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** The analyzer needs spectrum, waveform, loudness and spatial data from one source.

**Decision.** Use native `AnalyserNode` taps (mix plus split left/right) for v1 and pull them on the frame loop. Do not put the base analyzer in an AudioWorklet yet. Leave the transform source and time-domain capture behind interfaces so a future worklet can be added.

**Why.** Native FFT runs in the browser audio engine, needs no worklet bundling/CSP/SAB, and fits a rAF pull model. A JavaScript FFT in the worklet competes for the render quantum deadline.

**Alternatives and consequences.** A future metering-only worklet or a single-complex-FFT worklet backend remains possible. The beat-synced scope needs a rolling time-domain buffer longer than one analysis window; the analyzer owns that buffer.

## Loudness deferred to the backlog

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** Loudness analysis and a loudness meter were considered for v1.

**Decision.** Defer loudness detection and the loudness layer to the backlog. Leave an extensible signal registry and analyzer extension seam so a later loudness meter can request loudness signals computed once by the analyzer.

**Why.** The initial scope deliberately stays smaller. The researched standard is ITU-R BS.1770-5 with EBU R 128 v5.0 (momentary/short-term ungated, integrated gated, 4x oversampled true peak, LRA) and should not be reopened when implemented.

**Alternatives and consequences.** No loudness demo or milestone in v1. When added, use one shared streaming DSP core for offline and live measurements.

## Flexible multi-resolution peaks

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** A seeker or small waveform needs few peaks, while a running lookahead or beat-synced waveform display needs much higher resolution.

**Decision.** Pre-analysis peaks are multi-resolution. The generator accepts requested resolutions/tiers and returns multiple peak tracks; consumers pick the tier they need. Low-resolution and high-resolution tracks can be generated in one ingestion pass.

**Why.** Peak resolution should follow the display use case rather than forcing one global resolution or duplicating decoding.

**Alternatives and consequences.** Increases JSON size only for tiers requested; result schema must describe each tier's rate/shape.

## three.js scene and per-layer effects

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** Kymo needs one-canvas detailed displays and fullscreen stylistic visualizers, extensible to future 3D layers, with reactions that can affect one layer.

**Decision.** One three.js scene/renderer per scene instance; layers are `Object3D` subtrees wrapped in a shared transform rig (anchors/offset/scale/rotation/mirror/opacity/blend, strict sorted draw order). Data is uploaded as small `DataTexture`s and drawn by shaders/geometry; scales and labels use cached high-DPI `CanvasTexture`s. Per-layer pixel effects use lazy `WebGLRenderTarget`s and a composite shader; global post-processing is reserved for scene-wide looks. Shared render helpers are opt-in (ramp/data/wave textures, generic shader materials and GLSL snippets); each layer owns its paint schema and color roles rather than a global paint vocabulary.

**Why.** Global post-processing cannot target one layer; per-layer targets every frame are too expensive; DOM/SVG overlays break the single-canvas contract. Lazy targets keep the simple path cheap while remaining generic.

**Alternatives and consequences.** A future 3D layer can use the same scene/transform contract. The video layer uses a `VideoTexture` and shader plane rather than a DOM video with CSS filters.

## Multiple scenes share CPU data, not GPU resources

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** One or more scenes may use the same analyzer on one page.

**Decision.** Share the analyzer and its analysis frames across scenes. Each scene owns its own WebGL renderer, textures and GPU resources. Dispose everything and call `forceContextLoss()` on unmount; handle context loss and keep scene count within browser context limits.

**Why.** WebGL resources cannot be shared across contexts and browsers cap live contexts around 8 to 16. Sharing CPU analysis avoids duplicate FFT work; sharing video elements avoids duplicate decoding while each context still uploads its own texture.

**Alternatives and consequences.** A single-renderer multi-viewport mode is a later option if many views are needed.

## Svelte components follow Threlte's composable pattern without depending on Threlte

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** `kymo/svelte` should feel like Threlte: composable scene and layer components, context and props, no god component.

**Decision.** Use Svelte 5 runes, `createContext`/context hooks, provider `<Scene>` and child layer/reaction components. Threlte is not a dependency and `@threlte/*` is forbidden by lint. Engine state lives on scene instances. Reusable Svelte-aware helpers use `.svelte.ts` modules with getter inputs (`MaybeGetter<T> = T | (() => T)`) read inside effects, caller-owned media elements passed to `useMediaAnalyzer`, and reactive getter bindings instead of manual `onMount` lifecycle plumbing.

**Why.** Kymo deliberately does not depend on Threlte; its composable style fits Svelte 5 and keeps the core framework-agnostic.

**Alternatives and consequences.** Svelte components stay thin wrappers over core/render. Component tests use Playwright against demo routes rather than a DOM shim for pure logic.

## Package entries, peer metadata and boundaries

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** Kymo ships four entry points from one `svelte-package` build and must keep analysis and presets Node-safe.

**Decision.** Use explicit `exports` for the root, analysis, presets and svelte subpaths with `types` first, `"sideEffects": false`, `three`/`svelte` optional-metadata peers and `publint` in `prepack`. Point `kymo/presets` directly at the pure core preset module so server validation/catalogues avoid the browser root. Split `analysis`, `core`, `render` and `svelte` folders and enforce boundaries with ESLint `no-restricted-imports`/`no-restricted-globals`.

**Why.** The official scaffold plus multi-entry check produced all JS/type files cleanly and `publint` passed. Optional peers let analysis/preset-only Node installs omit three/Svelte; docs state entry requirements; folder-level lint rules stop accidental imports.

**Alternatives and consequences.** Peer metadata is package-wide, so README/API docs must name entry requirements.
Alternative `attw` is optional because `.svelte` internal imports confuse its resolver.

## Tooling: Bun tests, Playwright smoke tests, mitata benchmarks

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** The library needs fast deterministic DSP tests, real browser/WebGL checks and performance measurement.

**Decision.** Use `bun test --isolate` for pure DSP/core/render math, Playwright on demo routes for browser/WebGL
smoke tests, `mitata` for benchmarks outside the fast verify gate, and `bun fmt` / ESLint / `svelte-check` /
`svelte-package` + `publint` in the gate.

**Why.** Matches the project's Bun-first toolchain and avoids a DOM shim for logic that can be pure; real WebGL only
works in a browser. Vitest/jsdom were rejected for v1 as an extra runner and false rendering environment.

**Alternatives and consequences.** Revisit Vitest/Testing Library if component unit tests become painful. Benchmarks
are added with implementation work.

## Two analysis STFT resolutions

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** Pre-analysis needed accurate transient onset timing on noisy material while still resolving close
harmonic intervals for key detection.

**Decision.** `kymo/analysis` uses two STFT resolutions fed from the same resampled mono signal: a short window for
onset/tempo/beat detection and a longer window for chroma/key/tuning estimation.

**Why.** A single window traded off transient timing against frequency resolution in tests: short windows hurt key
on close triads, long windows smeared noisy transients. Both are off the realtime path and share the same resampler
and FFT implementation.

**Alternatives and consequences.** Slightly more pre-analysis CPU than one pass; offline only. Realtime analyzer
still uses one shared FFT configuration.

## Analyzer taps live in render; core stays pure

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** `createAnalyzer`/`createMediaAnalyzer` need browser Web Audio types and global constructors, while the
core analyzer/views/reactions are meant to be Node-safe and lint-restricted from browser globals.

**Decision.** `src/lib/core/analyzer.ts` owns the `Analyzer` and accepts an `AnalyzerTap` interface; the native
`AnalyserNode`/splitter tap and media-element helper live in `src/lib/render/audio.ts` and are exported from `kymo`.
`Scene` also lives in render and requires an explicit `LayerRegistry` (`createDefaultRegistry()` for built-ins).

**Why.** Keeps `core` testable and import-safe without a DOM while still exposing one convenient `kymo` entry. The
explicit registry prevents import-time side effects and lets custom layers be registered without editing the engine.

**Alternatives and consequences.** The browser helper is in the render/svelte-facing half of the package; no runtime
dependency on Svelte or three.js is added to core.

## Beat-synced scope layer (Psyscope style)

- **Date:** 2026-12-19
- **Status:** accepted

**Context.** The goal was a Psyscope-style display: a beat-synced oscilloscope whose time window is one beat of
audio kept in a rolling buffer, using the beat grid.

**Decision.** Include a `psyscope` layer in v1 scope. The analyzer keeps a rolling time-domain buffer of at least one
beat (prefer two beats for headroom), and the layer reads the beat-aligned cycle from pre-analysis BPM/offset as a
beat-locked fixed-coordinate sweep that overwrites in place with optional 16th/triplet subdivision grid. It supports
left/right/mix channel overlays, freezes when stopped and falls back to a free-running milliseconds window when no
beat grid exists or the cycle exceeds history.

**Why.** Psyscope (fx23) is a known beat-synced oscilloscope: its buffer cycle follows tempo/transport so the waveform
stays locked instead of drifting, and it overlays/sums channel traces. One beat at 60 BPM and 48 kHz exceeds a single
AnalyserNode snapshot, so the analyzer must own a rolling history buffer.

**Alternatives and consequences.** Needs a larger analyzer waveform ring buffer and beat-phase read API, plus a demo
configuration to validate alignment and freezing. A later worklet capture can feed the same buffer if snapshot gaps
appear.

## Layer-owned paint, color model, view and path reactions

- **Date:** 2026-12-20
- **Status:** accepted

**Context.** The earlier v1 global paint token (`mode`, `palette` names, `direction`, `opacity`, etc.) and one
universal spectral view did not fit layers with unrelated appearance and data needs; `accent` had no cover-art
source in Kymo.

**Decision.** Each layer owns `params`, `paint` (`defaults`, `validate`, optional `resolve`) and `view`
(`defaults`, `validate`) schemas plus an optional `data.spectrum(view)` request. The engine owns composition, lifecycle
and reactions; it resolves layer-owned config and passes resolved values per frame. Colors are data values
(`string | Color | Gradient`), palettes are semantic role bundles, and pre-configured presets are plain objects
exported from `src/lib/core/presets.ts`; a later built-in preset registry resolves ids/names to those values without
changing paint value resolution, and there is still no `accent` preset. Reactions target numeric leaves via
`param:<dot.path>` and `paint:<dot.path>`; resolved color LUTs refresh after paint overrides. Non-spectral layers
allocate no `AnalyzerView` and use waveform snapshot/raw/window helpers.

**Why.** Layer vocabularies collide when forced into one token (modes, directions, duplicate widths, hardcoded chart
colors). Layer-owned schemas give typed defaults, isolated validation and literal color/gradient values; path
reactions uniformly cover nested fields without engine special cases.

**Alternatives and consequences.** Expanding or folding paint into params, keeping universal `ViewSpec`, and keeping
string palette names/`accent` were rejected because they preserve collisions and global coupling. Layers must resolve
color inputs in their paint resolver and dispose their own resources; shared render/color helpers stay opt-in.

## Svelte media-analyzer wrapper and SSR opt-out

- **Date:** 2026-12-20
- **Status:** accepted

**Context.** Demo pages repeated `createMediaAnalyzer` lifecycle state, `onMount` cleanup and promise pre-analysis plumbing.
**Decision.** Provide `useMediaAnalyzer` in `src/lib/svelte/media-analyzer.svelte.ts` using a local `MaybeGetter<T>`
getter convention (no `runed` dependency), keep media ownership in the demo shell with no element-owning wrapper, and
disable SSR in the demo (`src/routes/+layout.ts` `ssr = false`); cooperative pre-analysis loading is recorded below.
**Why.** Getter inputs read inside effects preserve Svelte reactivity while owning creation/disposal once, and SSR
opt-out keeps WebGL/Web Audio/browser decode off the server.
**Alternatives and consequences.** Adding `runed`, keeping `onMount` per page, using SvelteKit `load`, and keeping SSR
with server-side guards were rejected as extra dependency or duplicated plumbing. Read binding getters reactively;
routes stay client-only. The element-owning wrapper was retired when the demo shell took audio ownership.

## Demo sidebar player, context audio getter and waveform seeker

- **Date:** 2026-12-27
- **Status:** accepted

**Context.** Per-route `<audio>` elements remounted on client navigation (resetting playback and player UI) and the
fullscreen demo used a fixed overlay; a bottom native-controls bar still lacked track selection, seeking and volume.

**Decision.** The root layout (`src/routes/+layout.svelte`) is a responsive shell with sidebar `<nav aria-label="Demos">`
links (`resolve(...)`, active `aria-current="page"`) and a sticky `Audio player` region at the bottom of the sidebar,
plus a bounded scrollable `<main>`. `DemoPlayer.svelte` drives one hidden layout-owned `<audio preload="auto">` (no
native controls): a selector for all four static tracks with base-aware `asset()` URLs and credited titles/artists,
`WaveformSeeker` fed by `preAnalysis.waveform`, wrapping previous/play-pause/next controls, and a
volume icon button toggling mute plus a slider expanded on hover/focus and visible on coarse pointers; mute preserves
the last volume. Demo icons are direct per-icon `@lucide/svelte` imports as a dev-only dependency
(`docs/conventions/lucide-svelte.md`). The layout exposes the audio element via
`src/routes/demo-audio-context.ts` and reactive current track/pre-analysis/status/error via
`src/routes/demo-player-context.ts`; pages read both getters synchronously, call
`useMediaAnalyzer` with their own `fftSize`, shared demo `AudioContext` and `preAnalysis: () => player.preAnalysis`,
alert on `binding.error` and mount `<Scene>` only when ready. `loadDemoPreAnalysis(url)` caches per track URL; track
switching reuses the same element and source node, resets metadata/position/buffered, preserves play intent and
refreshes or clears pre-analysis for graceful fallback. `Open local file…` feeds a selected `audio/*` file through
the same player as a blob object URL (title = filename, artist `Local file`), revoked with its cached pre-analysis on replacement/unmount; local files above 64 MiB skip pre-analysis and show the fallback bar/status. `WaveformSeeker.svelte` is a standalone controlled `kymo/svelte` component (`peaks`, `duration`, `position`, `buffered`, `bufferedMode`, `disabled`, `label`, `onseek`, `playedGradient`, `paint`, `class`, `style`) with pure helpers in `src/lib/svelte/waveform.ts` (OKLCH-sampled gradient paint stops/CSS, buffered presentation/segment and bright-tier paint helpers): SVG peaks or bar fallback, accessible `role="slider"`, pointer click/drag with throttled seeks and final release, keyboard seeking, hover time, readouts and `--kymo-waveform-*` theme variables (omitted-paint fallback); no audio, analyzer or icon dependency. `WaveformBufferedMode` (`none`/`line`/`region`/`waveform`) defaults to `waveform` (muted/slightly-brighter-buffered/played path tiers without a band, using `WAVEFORM_BUFFERED_LIGHTEN = 0.14`, `WAVEFORM_BUFFERED_MIN_OPACITY = 0.56` and an 80% wave/20% white CSS fallback) so buffered-vs-unbuffered reads clearly without a full-height block; `line` is a thin ~2px marker, `region` the opt-in full-height band, and `none` hides buffered UI. The demo player uses the default mode and the `/waveform` showcase shows all four. The fullscreen demo fills the content area beside the sidebar with no fixed viewport overlay.

**Why.** One layout-owned element and shared demo `AudioContext`/source cache keep one analyzer source and playback
state alive across navigation; the sidebar player and controlled seeker stay responsive without coupling the public
component to media elements. Reactive context getters and per-URL pre-analysis let track changes update visuals.

**Alternatives and consequences.** Per-page audio elements, module-level audio state, keeping a native-controls bottom
bar, element-owning analyzer wrappers, renderer-owned waveforms, and fixed fullscreen overlays were rejected for
remounting playback, hidden state, duplicated lifecycle, coupling or scope. Pages must read context synchronously
because context lookup only works during synchronous initialisation. `WaveformSeeker` takes precomputed peaks
and buckets long lists; the demo passes `preAnalysis.waveform` and shows a bar fallback until pre-analysis is
available, and volume/mute reset on reload. Making the full-height buffered band the default or painting it in
`waveform` mode was rejected as visual regression; the slightly brighter buffered waveform tier derives from
buffered/wave paint roles instead of a flat grey block.

## Radial spectrum cover image

- **Date:** 2026-12-20
- **Status:** accepted

**Context.** The radial spectrum's inner disc was transparent/empty and there was no way to place centre artwork.

**Decision.** Add optional `params.cover` URL to the radial-spectrum layer. A textured mesh clipped to the same clamped `radialBaseRadius` circle renders beneath traces/ring, follows the layer subtree transform/effects, and centre-crops the image with aspect-preserving cover fit (`src/lib/render/layers/cover.ts`). Async image loads use stale-load/token guards, dispose superseded textures on URL change/dispose, and report failures through the layer error path while keeping the spectrum functional.
**Why.** Keeping cover inside the radial layer's mesh keeps alignment with `radius` and single-canvas transform/effect contracts; cover fit avoids stretching artwork; explicit texture lifecycle prevents GPU leaks and stale swaps.
**Alternatives and consequences.** DOM image overlays and a separate background layer were rejected for breaking canvas/transform alignment; only URL strings and cover fit are supported initially.

## Spectrum analyzer scale-grid redesign

- **Date:** 2026-12-20
- **Status:** accepted

**Context.** The spectrum grid used sparse preset ticks and hardcoded translucent white lines with edge-colliding
labels, unlike a dense framed desktop analyzer.

**Decision.** Generate major/minor log-frequency ladders (1-2-3-4-6 spacing per decade, compact labels) and evenly
spaced dB ticks with pure helpers in `src/lib/render/ticks.ts`, lay out an inset framed plot with margins and
collision-aware label thinning in `src/lib/render/grid.ts`, and redraw the grid into a cached high-DPI `CanvasTexture`
keyed on size/view/paint. Grid colors, visibility, minor lines, dB step and label sides come from spectrum paint; the
spectrum data quad renders into the same plot rectangle.

**Why.** Dense hierarchy and label/layout rules need pure deterministic math and a cached Canvas2D texture for crisp
text; paint ownership keeps every styling choice configurable rather than hardcoded.

**Alternatives and consequences.** Adding a few hardcoded ticks or DOM/SVG overlays were rejected; the grid stays one
canvas texture and only repaints when its key changes.

## Lookahead waveform stability fixes

- **Date:** 2026-12-20
- **Status:** accepted

**Context.** Lookahead waveform jittered during playback due to nearest-bucket peak resampling, coarse media playhead
updates, and shader/bar aliasing.

**Decision.** Resample multi-resolution peaks continuously in `fillPeakWindow`
(`src/lib/render/layers/lookahead-resample.ts`) by linearly interpolating bucket-center envelopes and fading edges to
zero; smooth media playhead time with `SmoothedPlaybackClock` (`src/lib/render/media-clock.ts`) that extrapolates at
playback rate, corrects small media-clock jitter and snaps on seeks/pauses/loops/rate changes; tighten shader
anti-aliasing with pixel-aware derivatives and aggregate envelope samples across bars.

**Why.** All three contributed: source-bucket snapping produced column pops, irregular `currentTime` steps moved the
whole window, and nearest sampling/subpixel edges shimmered. Fixing each root cause keeps deterministic continuity.

**Alternatives and consequences.** Shader-side direct peak sampling or ignoring the media clock would leave one
artifact source unaddressed. Pure resampling/clock helpers stay unit-tested; per-frame peak resampling remains bounded
and allocation-free.

## Psyscope beat-locked sweep and subdivision grid

- **Date:** 2026-12-20
- **Status:** accepted

**Context.** Psyscope scrolled a continuously moving time window, making kick alignment across beats hard to compare.

**Decision.** Align waveform cycles to pre-analysis BPM/offset (`resolveBeatLock`/`planBeatLockUpdate` in
`src/lib/core/beat-lock.ts`), draw the current cycle left-to-right in fixed phase coordinates while preserving the
previous cycle's trace in not-yet-overwritten pixels, freeze on pause, reset on seek/discontinuities/config changes,
and fall back to the seconds window when BPM is absent or a cycle exceeds ring history. Add fixed beat/
subdivision grid modes `off`, `16ths` (4 per beat), and `triplets` (3 per beat) with paint-owned grid/subdivision/
center-line styles; use left/right/mix independent paint colors. Extend waveform reads with explicit absolute
`startTime`/`endTime` segments.

**Why.** Fixed beat coordinates give a stable left-edge kick reference and persistence avoids blanking at cycle
boundaries; pure alignment/planning helpers separate phase math from GPU/texture state.

**Alternatives and consequences.** Scrolling-window corrections, clearing each beat, or overlaid per-cycle textures
were rejected as unstable or complex. Multi-beat cycles longer than configured ring history intentionally fall back.

## Oscilloscope zero-crossing trigger lock

- **Date:** 2026-12-20
- **Status:** accepted

**Context.** Oscilloscope captured arbitrary waveform phase each frame, so periodic signals slid horizontally.

**Decision.** Add pure zero-crossing trigger helpers in `src/lib/core/trigger.ts` (hysteresis deadband, noise gate,
linear sub-sample interpolation, rising/falling/off modes, configurable trigger horizontal position and raw fallback).
Oscilloscope defaults to rising-zero trigger locking on raw native-rate samples via `waveformRaw` +
`triggerWindow`, keeps an `off` free-running snapshot path, and exposes trigger options under params alongside
gain/window length; paint owns trace/zero-line styling.

**Why.** Hardware-style trigger alignment is computed from raw time-domain samples, not resampled spectral readings,
and a pure helper is deterministic and reusable for future layers.

**Alternatives and consequences.** Cross-correlation, spectral phase alignment and simply freezing the snapshot were
rejected for cost or lack of true lock. Trigger search is bounded by available raw history and falls back finite
without stale content when no crossing qualifies.

## Split spatial analyzer into goniometer and spatial-meters layers

- **Date:** 2026-12-20
- **Status:** accepted

**Context.** The combined `spatial` layer coupled goniometer geometry, meters and hardcoded labels/colors in one box
and wrapper, preventing independent placement and styling.

**Decision.** Replace it with two independent built-ins, `goniometer` (stereo point cloud/curve with ring/axes/
diagonals from paint; own waveform view; `stereoGoniometerPoint` pure mapping) and `spatial-meters` (correlation/
width/balance meters from analyzer signals with cached canvas labels and pure formatting helpers). Replace
`SpatialAnalyzer` with typed `Goniometer` and `SpatialMeters` Svelte wrappers; update the `/spatial` demo to compose
both with independent transforms. Remove the old combined layer/wrapper without alias.

**Why.** Separate data, paint and geometry ownership matches the layer-owned config model and allows independent
composition; both layers remain low-cost and testable through pure helpers.

**Alternatives and consequences.** Keeping section-hiding props or a deprecated alias was rejected to avoid competing
vocabularies in v0. Consumers of `spatial`/`SpatialAnalyzer` must migrate to the two layers/wrappers.

## Tolerant layer schema validation and fallback-only color

- **Date:** 2026-12-22
- **Status:** accepted

**Context.** Layer config arrives from plain JavaScript config and wrappers, and existing behavior included
validator merge, throwing-validator fallback and invalid-color fallback without an explicit decision.

**Decision.** Keep tolerant schema resolution: a validator's returned object overlays the raw input so unknown raw
keys survive into resolved params/paint/view, and a throwing validator falls back to merging raw input over schema
defaults. Keep `resolveColor` fallback-only semantics: invalid or non-color input resolves to the fallback's parsed
color as an opaque single-stop ramp without inheriting fallback alpha, `hue` or `opacity`.

**Why.** Tolerant merging preserves custom fields and best-effort validators in a v0 JavaScript boundary, while
color-only fallback avoids surprising visual changes from fallback modifiers.

**Alternatives and consequences.** Dropping unknown keys, hard-failing on validator throw, or carrying fallback
modifiers are behavior changes that need their own migration decision and updated tests. Callers cannot rely on extra
fields being validated or stripped until then.

## Analyzer sizing and nominal band-count helpers

- **Date:** 2026-12-22
- **Status:** accepted

**Context.** Core analyzer FFT sizes, browser tap limits, `FFT_SIZES`, `bandSpecCount` and exact view band counts were
described inconsistently; tests use small custom FFT sizes and nominal helpers.

**Decision.** Keep the core `Analyzer` flexible: it rounds/clamps `fftSize` to at least `32` and re-syncs from each
raw frame; the browser `WebAudioTap` rounds to a nearest power of two in `32..32768` (default `16384`). Keep
`FFT_SIZES` as documented native convenience metadata (`2048..32768`), keep `bandSpecCount` nominal only (numeric
clamped count, discrete `0`, octave fixed ratio across `1..22000` Hz independent of view bounds), and use
`bandEdges(...).length - 1`, `bandCount(...)` or `ViewReadings.bandCount` for exact per-view counts.

**Why.** Narrowing the core type would break test taps and custom backends; making nominal helpers exact would change
their contract or require extra sample-rate/FFT parameters.

**Alternatives and consequences.** Internal initial-allocation estimates may differ from exact counts until a pull
reallocates folded arrays; consumers needing exact allocation or display counts must ask the edge helpers.

## Reaction pipeline order and legacy curve names

- **Date:** 2026-12-22
- **Status:** superseded by "Signal curve mapping, curve presets and CurveEditor/CurvePreview" (2027-01-01)

**Context.** Reaction curves used established names (`exp`, `log`, `ease`, `smoothstep`) and cubic-bezier tuples;
the extending guide listed the wrong shaping order. The historical decision documented `linear`, `exp` `t²`, `log`
`1 - (1 - t)²`, `ease` `t²(3 - 2t)`, `smoothstep` `t³(6t² - 15t + 10)` and the threshold → `range` → follower →
smoothing → curve → `to` order. Those formulas/order are now the legacy migration baseline only.

## Signals are registration-order with metadata-only kind and dependsOn

- **Date:** 2026-12-22
- **Status:** accepted

**Context.** Custom signal definitions carry `kind` and optional `dependsOn`, which look operational but were never
used for scheduling; cross-signal reads depend on registration order.

**Decision.** Treat `kind` and `dependsOn` as informational metadata in v1 and evaluate custom signals in registration
order. Document that `context.signal(ref)` sees an earlier custom signal's current-frame value and a later custom
signal's previous-frame value (`0` before its first evaluation).

**Why.** This matches existing timing and tests and avoids silently changing evaluation order; topological ordering
needs cycle handling and error semantics that are not designed yet.

**Alternatives and consequences.** Implementing dependency-ordered evaluation later requires cycle diagnostics and
reviews of signal timing; until then layer authors must order signal registrations deliberately.

## Scene registry required and blend modes match rendering support

- **Date:** 2026-12-22
- **Status:** accepted

**Context.** `Scene` already required a registry at runtime but typed it optional, and `overlay` was declared as a
blend mode while runtime fell back to normal blending.

**Decision.** Make `SceneOptions.registry` required in types while keeping the runtime guard; `<Scene>` supplies
`createDefaultRegistry()` when its optional prop is omitted. Support only `normal`, `add`, `multiply` and `screen`
blend modes by removing `overlay` from the public union; unknown runtime values continue to fall back to `normal`.

**Why.** The type surface should match enforced runtime behavior, and an unimplemented literal misleads callers.

**Alternatives and consequences.** Omitting `registry` is a TypeScript-only break for callers that already threw at
runtime. Implementing overlay blending needs its own shader/visual decision and tests; keeping a reserved literal was
rejected.

## Visualizer curve smoothing, fill and retired style options

- **Date:** 2026-12-22 (updated 2026-12-31)
- **Status:** accepted

**Context.** Spectrum, radial-spectrum and oscilloscope curves only linearly interpolated samples, `fill` rendered
nearly indistinguishable from `ghost` in oscilloscope/psyscope, and `smooth`/radial `arrangement` duplicated or
misrepresented other modes; aliases and limits still need documented compatibility.

**Decision.** Smoothed curve styles (`fill`, `line`, `ghost`) in spectrum, radial-spectrum and oscilloscope use shared
monotone cubic Hermite smoothing (`src/lib/render/layers/curve-smoothing.ts`, `CURVE_GLSL`) with harmonic-mean
tangents (zero at sign changes/flats) and Fritsch-Carlson limiting: knots/extrema stay exact, each interval stays
within its endpoint range and cannot overshoot. `fill` always renders a genuine solid region (below the curve, from
the base radius, or between zero and the trace) distinct from translucent `ghost`; psyscope `fill`/`smooth` are solid
aliases and lookahead `auto`, radial `restingRing` (curve modes only), and flat oscilloscope metadata remain as
documented. Remove spectrum/radial/oscilloscope `smooth` and radial `arrangement` from public types, defaults and
controls; legacy `style: 'smooth'` validates to `fill` (spectrum/radial) or `line` (oscilloscope) and radial
`arrangement` is dropped. Radial `bars` draws gapped constant-width strokes using `thickness`, capped to keep the 18%
angular slot gap and ignoring `restingRing`.

**Why.** Monotone cubic keeps peaks/valleys truthful without overshoot while removing visible polyline corners;
genuine fill gives clear mode separation; retiring duplicate options simplifies the API while tolerant validation keeps
persisted configs loading; radial bars replace the redundant `gapped` arrangement.

**Alternatives and consequences.** Catmull-Rom/plain cubic can overshoot extrema; linear interpolation is not smooth;
keeping aliases for the retired visualizer options would preserve confusing duplicate UI and types. Nested metadata
would expand the public metadata type and stays deferred; `restingRing` remains curve-only.

## Video layer rename, failure handling and wrapper src precedence

- **Date:** 2026-12-22 (renamed 2026-12-28)
- **Status:** accepted

**Context.** The built-in video background layer was named `backdrop`, describing its generic background role instead
of the layer; video load failures fell back silently, uploads polled `readyState`, `src` was missing from metadata,
and the wrapper default `src` overwrote `params.src`.

**Decision.** Rename it cleanly to type `'video'`, name `Video`, `videoDefinition`, `VideoParams`/`VideoPaint`/ `ResolvedVideoPaint` and `<Video>` (`mergeVideoParams`), removing the `backdrop` type, exports and wrapper with no alias; the initial generic backdrop role and replacement were later retired (see the layer-ordering decision). Report failed loads once through `onError` while keeping the gradient fallback, include `src` in metadata, use `requestVideoFrameCallback` with a `readyState >= 2` fallback, and let explicit `<Video src>` override `params.src`. **Why and consequences.** `Video` names the layer while `backdrop` stays the generic role; an alias was rejected for a clean break, silent fallback hides bad URLs, forcing `src: ''` breaks `params.src`, and focused tests cover wrapper `src` precedence.

## Media analyzer one-source constraint and failure cleanup

- **Date:** 2026-12-22
- **Status:** accepted

**Context.** `createMediaAnalyzer` leaked a newly created `AudioContext` when setup threw (notably when browsers
reject a second `MediaElementAudioSourceNode` for one media element), and the API does not cache source nodes.

**Decision.** Always close an `AudioContext` created by `createMediaAnalyzer` if setup throws or on disposal, and never close a caller-supplied context. Keep the documented browser constraint that callers create one media analyzer per element or share an existing source via `createAnalyzer(source)`. `useMediaAnalyzer` continues to rebuild on `media`/`context`/`clock` changes and surface browser setup errors through `error`; apps needing stable audio wiring cache the analyzer/context like the demo. **Why.** Fixing the failure leak is safe and non-breaking; internal source caching would introduce a lifecycle and ownership API that applications and the demo already handle explicitly.

**Alternatives and consequences.** Adding internal source reuse or clock-rebuild avoidance is a future API decision
with migration notes. Callers rebuilding wrappers on context/clock changes can see the single-source error until they
share an analyzer or source node.

## Svelte config props, pre-analysis reactivity and reaction re-registration

- **Date:** 2026-12-22
- **Status:** accepted

**Context.** Layer config props mixed `undefined`/`{}` reset behavior across wrappers, `<Scene preAnalysis>` and
`<Reaction>` prop semantics needed clarification, and `ReactionProps.target` was narrower than core.

**Decision.** Use uniform reactive prop semantics: `undefined`/omitted leaves the current value unchanged on updates
(and uses defaults or inherits analyzer pre-analysis on creation); `{}` for `view`/`params`/`paint`/`transform`/
`effects` resets to defaults; `preAnalysis={null}` disables the layer override, and returning it to `undefined` after
an override does not restore analyzer inheritance (rebuild the layer). `<Scene>`'s `preAnalysis` effect reads both
`preAnalysis` and reactive `analyzer`, so a defined override re-applies on analyzer swaps, `undefined` leaves the
analyzer's existing value untouched and `null` clears it. Widen `ReactionProps.target` to `ReactionTarget` (string
path or `{ kind, property }` object) and keep prop-change re-registration, which resets attack/release/smoothing
follower state.

**Why.** One rule is easier to document and avoids omitted wrapper props unexpectedly resetting live config;
re-registering reactions avoids mixing follower state across changed signals/targets before an in-place update API
exists.

**Alternatives and consequences.** Making `undefined` reset all props would change `view`/`preAnalysis`/`visible`
behavior and require migration notes; wrappers must omit undefined props rather than defaulting them to `{}`. A
future in-place reaction update API would change follower-state reset semantics and needs tests.

## Wall-clock draw timing in Scene.frameStats

- **Date:** 2026-12-22
- **Status:** accepted

**Context.** `Scene.frame(now)` used the caller-supplied `now` timestamp for both scene time and `drawMs`, so
synthetic timestamps skewed diagnostics.

**Decision.** Measure `frameStats.drawMs` and derived fps with an internal wall clock around frame work, independent
of the passed `now`; keep the supplied `now` driving scene `time`/`dt` and the analyzer playhead.

**Why.** Tests and host loops need deterministic synthetic timestamps for animation logic while diagnostics should
reflect actual draw cost.

**Alternatives and consequences.** Callers can no longer infer `drawMs` from supplied timestamps, and pure unit
coverage uses the small timing helper; browser/WebGL checks remain the end-to-end validation.

## Multi-signal reactions with reaction-level compose and mode

- **Date:** 2026-12-22
- **Status:** accepted (per-signal fields/state superseded by the signal curve mapping decision, 2027-01-01)

**Context.** The single-signal reaction shape (`signal` plus flat `map` with `mode`) could not combine signals on one
target without stacking reactions, which is order-dependent under `replace` and cannot express a product gate
cleanly. `Scene` also re-parsed targets every frame and assumed one aggregate state per reaction.

**Decision.** Separate target from signals: a `Reaction` is `{ target, mode?, compose?, signals }`, where `signals` is
an ordered `ReactionSignal[]` (each `{ signal, range, curve, to?, attack, release, smoothing, threshold }`) with one
persistent `ReactionSignalState` per entry. Keep `mode` (`replace | add | multiply`, default `replace`) reaction-level
to combine the composed value with the layer base once, and add reaction-level `compose` (`add | multiply`, default
`add`) to fold final mapped outputs after per-signal shaping and `to`. Make `to` optional and default it to `[0, 1]`
(identity). Treat empty `signals` as inert in `Scene` (compose identity from `resolveReaction`); keep duplicate
entries independent and multiple reactions on one layer sequential in insertion order. Replace `ReactionMap`,
`ReactionState`, `createReactionState` and `BandEnergySignalParams` with `ReactionSignalMap`, `ReactionSignal`,
`ReactionSignalState`, `createReactionSignalState`, `resolveReactionSignal` and `composeReactionValues` as a clean
`0.0.1` break with no legacy shape normalization or aliases. `Scene` snapshots the reaction/signals, parses targets
once at add time and reuses a raw-values buffer.

**Why.** One reaction expresses a coherent mapping to one target, gates/products read directly from `compose`, and
per-signal state preserves independent follower/smoothing/hysteresis curves. Reaction-level `mode` avoids
combination-order ambiguity, and optional `to` removes boilerplate for normalized `0..1` outputs.

**Alternatives and consequences.** Stacked single-signal reactions, per-signal `mode`/`compose`, custom reducer
functions, `max`/`min` compose ops, `combine` naming, required `to`, post-compose smoothing, runtime normalization of
legacy shapes and an aggregate reaction state alias were rejected. Custom math belongs in `analyzer.registerSignal`;
sequential multiple-reaction behavior remains for layer overrides. Callers must migrate to the new shape; TypeScript
points at every site.

## Hybrid Svelte Reaction array prop and child Signal component

- **Date:** 2026-12-22
- **Status:** accepted (`<Signal>` mapping props superseded by the signal curve mapping decision, 2027-01-01)

**Context.** The Svelte `<Reaction>` used flat single-signal props, while multi-signal reactions need both
data-driven arrays and composable markup without adding DOM wrappers or fragile DOM ordering.

**Decision.** Support both forms as first-class: `<Reaction>` accepts optional `signals` (`ReactionSignal[]`),
`children`, reaction-level `mode`/`compose`, `target`, `id` and `layer`; `<Signal>` accepts one entry's `signal` plus
`to`/`range`/`curve`/`attack`/`release`/`smoothing`/`threshold` and no `mode`/`compose`/`id`/`children`. Combine prop
entries first in array order, then mounted child entries in registration order through a nearest-`<Reaction>`
reaction-signal context and stable per-child token registry (in-place update on prop change). Render no DOM wrapper
(`<Reaction>` renders its children snippet only); throw `<Signal> must be used inside <Reaction>` outside one; keep
child registration client-side effect-driven and SSR-safe with leak-free teardown; defer/coalesce initial settling so
no partial empty reaction writes targets. Any change to reaction props, the `signals` array/entries or a child entry
tears down and re-adds the reaction, resetting all per-signal state; arrays and entries are immutable snapshots
(replace, do not mutate); prop arrays are the deterministic reordering path, and keyed mounted-child reordering may
preserve registration order.

**Why.** Static/data-driven config stays declarative, markup composition supports mixing/gating examples, and
context-owned registration matches existing scene/layer ownership. Re-registration avoids mixing follower state across
changed entries until an in-place update API exists.

**Alternatives and consequences.** Array-only or child-only APIs, DOM markers/DOM-order introspection, explicit
`order`/`priority` props and context-free global registration were rejected. Consumers must replace arrays instead of
mutating them and expect state reset on any reaction/signal change.

## Merge bandEnergy into energy with optional bounds and canonical cache keys

- **Date:** 2026-12-22
- **Status:** accepted

**Context.** `energy` (full default-view RMS) and `bandEnergy` (`minHz`/`maxHz` RMS over the same view) were two names
for one calculation with different wiring; `bandEnergy` required params even when they equaled the default view, while
`energy` rejected bounds. Equivalent refs such as `'energy'`, `{ name: 'energy' }` and
`{ name: 'energy', params: {} }` also used different cache keys, handles and trigger state.

**Decision.** Remove `bandEnergy` entirely (no alias or deprecated export) and make `energy` accept optional
`minHz`/`maxHz` bounds (`EnergySignalParams`, default `20`/`20000` when one bound is finite). With no finite bounds it
keeps `clamp01(readings.energy)`; with bounds it averages the folded default signal-view bands (independent of layer
`view`), treats reversed bounds as a range between them, clamps out-of-view bounds to the nearest edge band and stays
bit-identical to unbounded `energy` for the full range. Canonicalize `signalRefKey`: omitted, non-object, empty and
undefined-only params collapse to the bare name so equivalent refs share cache entries, `SignalHandle`, trigger
previous-crossing state and keep the first creating ref in `SignalHandle.ref`; non-empty params keep
`<name>:<JSON.stringify(params)>` without sorting keys. `bandEnergy` is no longer reserved, so a custom signal with that
name may be registered.

**Why.** One signal name covers unbounded and band energy with cleaner optional params, and sharing keys/state makes
equivalent refs behave identically. Preserving edge-clamp behavior and key order avoids surprising changes.

**Alternatives and consequences.** Keeping a `bandEnergy` alias/export, returning `0` for bounds entirely outside the
view, sorting param keys, and runtime normalization of legacy refs were rejected. Callers using `bandEnergy` must
switch to `energy` with bounds; `BandEnergySignalParams` is removed.

## Selectable key profiles default Shaath and opt-in harmonic attenuation

- **Date:** 2026-12-22
- **Status:** accepted

**Context.** Hardcoded Krumhansl-Kessler profiles missed same-tonic major/minor separation on harmonic-rich material (a real-track fixture scored C# major by a tiny margin under KK), and applications benchmark different profiles; profile choices and chroma-stage changes were compared on synthetic fixtures and real tracks.

**Decision.** Replace hardcoded KK with six frozen `KEY_PROFILES` (`krumhansl-kessler`, `temperley` 1999,
`temperley-kostka-payne` 2007/MIREX 2005, `shaath`, `edma`, `bgate`), validated custom `KeyProfile` objects, and
default `'shaath'`. Record the resolved id in `KeyEstimate.profile`; `parsePreAnalysis` preserves it and normalizes
legacy keys without `profile` to `'krumhansl-kessler'`. Add opt-in `keyHarmonicAttenuation` (`false`/0 default, `true`
= 0.5, positive finite numbers clamp 0..1) using peak-matched multiplicative attenuation over local maxima (ratios
2/3/5, 0.35 semitone tolerance, lower peaks from 20 Hz so sub-55 Hz fundamentals suppress harmonics). Keep the
disabled path numerically unchanged and intentionally omit temporal median/HPSS, range restriction and per-frame L2.

**Why.** Sha'ath matched or beat KK on synthetic controls and improved real-track results (real-track fixture: KK C#
major 0.0067 vs Sha'ath C# minor 0.309), while peak-matched attenuation raised that confidence to 0.569 and fixed
moderate saw-bass C# minor cases where KK reported C# major without changing default chroma output. The registry makes benchmark profiles explicit and legacy data readable.

**Alternatives and consequences.** Temperley (1999) as default was rejected for weaker control/regression accuracy;
temporal median/HPSS, a 200-1500 Hz range restriction, un-gated per-frame L2 normalization, and NNLS/multi-profile
methods were rejected for now for cost or shifted controls/results but remain follow-up candidates. Callers relying on
the old default pass `keyProfile: 'krumhansl-kessler'`. Attenuation is opt-in because it costs extra CPU and can over-suppress genuinely harmonic timbres.

## Static demo deployment on GitHub Pages

- **Date:** 2026-12-27
- **Status:** accepted

**Context.** The public demo needs a static `/kymo/` Pages build while tracked library output stays in `dist/` and local dev/e2e keep the root base.

**Decision.** Use `@sveltejs/adapter-static` only for Vite `pages` mode: `paths.base = '/kymo'`, `fallback: '404.html'`, `ssr = false`, `prerender = true` and `trailingSlash = 'always'` in the root layout emit `<route>/index.html` route directories into `build-pages/`, so static hosts serve canonical trailing-slash URLs and redirect bare paths with 301. Normal builds (`build:demo`, empty base) use a no-op adapter and are served from `.svelte-kit/output` by `vite preview` and e2e; no `build/` directory is written. `bun run build:pages` runs only `vite build --mode pages` (no `prepack`). `scripts/pages-artifact.ts` owns shared route/file verification used by `scripts/check-pages.ts` and `scripts/deploy-pages.ts`; `scripts/preview-pages.ts` mirrors GitHub Pages directory-index/redirect/404 semantics without extensionless `.html` mapping. `bun run deploy:pages` builds and verifies `build-pages/`, stages it with a temporary `GIT_INDEX_FILE` and `--work-tree`, creates an orphan commit and force-updates only `refs/heads/gh-pages`; `main` stays clean. Route links use `resolve(...)`, static media uses `asset(...)` from `$app/paths`, and `static/.nojekyll` ships in the build; Pages serves `gh-pages` `/ (root)`.
**Why.** Directory-index routes plus a 404 fallback make direct deep links and reloads work without a server while keeping library output and base-less dev/e2e isolated; the base path is a build mode and an orphan branch keeps `main` clean.
**Alternatives and consequences.** GitHub Actions Pages deployment was rejected for CI-only configuration and build-type settings; `adapter-auto` would not produce a deployable static build without environment selection. SSR was rejected because WebGL, Web Audio and browser decode are client-only (`ssr = false`). Runtime base-path detection and hardcoded `/kymo/` links break local dev/e2e or root deployments; force-updating `main` or committing `build-pages/` there was rejected (only `refs/heads/gh-pages`).

## Cooperative async pre-analysis and responsive demo loading

- **Date:** 2026-12-28
- **Status:** accepted

**Context.** Demo pre-analysis of the 394 s track blocked the browser main thread for ~5.9 s after decode, freezing the UI before the waveform appeared; server ingestion also needs non-blocking analysis.

**Decision.** Add `analyzeAudioAsync` beside synchronous `analyzeAudio` over one shared incremental generator pipeline, yielding after `yieldEveryMs` (default 8 ms; 0 per work unit) through `yieldTo` (default `scheduler.yield()` or `setTimeout(0)`), with monotonic `onProgress` stage snapshots, `AbortSignal` cancellation and exact result/error equivalence. The demo loads pre-analysis in the layout with progress/abort, renders immediately without route top-level await, shows loading/progress before mounting pre-analysis scenes, and drops the experimental async compiler flag.
**Why.** Shared generators keep sync and async bit-identical and `kymo/analysis` Node-safe and dependency-free; time-sliced yields keep timers, input and rendering responsive in Node and Chromium.
**Alternatives and consequences.** Library-internal workers were rejected because decoding/inputs vary by host and copies add weight; fixed frame-count slicing was rejected for a time budget. Slices share one thread: servers should bound concurrency or use workers for parallel CPU, and main-thread callers should not use `analyzeAudio`.

## Display-ready waveform envelope in pre-analysis

- **Date:** 2026-12-28
- **Status:** accepted

**Context.** The demo seeker derived amplitudes as `max(|min|, |max|)` from the low-resolution peak tier; on mastered demo tracks 7-74% of buckets saturated at `>= 0.9`, producing a flat clipped block.

**Decision.** Add top-level `PreAnalysis.waveform: number[]` (always 256 fixed buckets, validated as exactly 256 finite `0..1` values) computed from mono-mix linear per-bucket RMS over proportional ranges `floor(b*n/256)..floor((b+1)*n/256)` (empty buckets `0`), normalised per track through `0.9 * (rms / maxRms)^0.6` with `0.9` headroom; silence returns 256 zeros. Pass it directly as `<WaveformSeeker peaks={preAnalysis.waveform}>`; keep signed min/max `peaks.tiers` unchanged.
**Why.** 256 stays under `WaveformSeeker`'s 400-sample budget (no loudest-of-N downsampling), the RMS envelope avoids cancellation and spike saturation, and the curve with headroom keeps quiet sections visible while capping each bundled track at one bucket (0.39%) at `>= 0.9` (median 0.76-0.86, max 0.90, rendered max height 86.4% vs 96% old).
**Alternatives and consequences.** Raw peak magnitudes, changing `WaveformSeeker` downsampling or geometry, a fixed non-normalised amplitude curve, and per-duration bucket counts were rejected. `waveform` is required serialized data: old stored analyses without it fail `parsePreAnalysis` and must be re-analysed.

## Per-layer brightness/saturation effects and LFO signal replacing beatPhase

- **Date:** 2026-12-29
- **Status:** accepted

**Context.** Per-layer effects covered only blur/hue, and `beatPhase` exposed one saw-up beat ramp with no tempo divisions or shapes.

**Decision.** Add `brightness` (additive RGB, clamped `-1..1`, default `0`) and `saturation` (Rec.709 luma mix, clamped `0..2`, default `1`) to `Effects`/`EffectInput`, applied un-premultiplied in the composite after hue rotation as saturation then brightness, with `effects:brightness`/`effects:saturation` reactions. Replace `beatPhase` and `LayerFrame.beatPhase` with `lfo` (`rate` stored in cycles per beat default `'1'` = `1/4` note, `shape` `'saw-up'`/`'saw-down'`/`'triangle'`/`'square'`/`'sine'`/`'random'` default `'saw-up'`, unipolar `0..1`, `0` without positive BPM), whose default matches old `beatPhase`; `random` interpolates a deterministic integer hash per cycle, continuous across boundaries and stable across seeks. Rate options come from one ordered core table `LFO_RATE_OPTIONS` (`{ rate, label, cyclesPerBeat, noteLength }`, note lengths `1/128`..`8`, `noteLength = 1 / (4 * cyclesPerBeat)`, stored values `'32'`, `'16'`, `'8'`, `'4'`, `'2'`, `'1'`, `'1/2'`, `'1/4'`, `'1/8'`, `'1/16'`, `'1/32'`); `LFO_RATES`/`LFO_NOTE_LENGTHS`, validation, `lfoRateFactor`, `lfoRateLabel`, `getLfoRateOption` and `lfoCyclesPerBeatToNoteLength`/`lfoNoteLengthToCyclesPerBeat` derive from it. Storage stays canonical cycles-per-beat strings for backward compatibility: old values `'1/8'`..`'8'` keep their numeric meaning and map to labels `2`..`1/32` (`'1'` remains `1/4` note), while new stored values add shorter/longer note lengths.
**Why.** Generic engine effects avoid per-layer shader code, and one typed tempo-synced signal covers subdivided deterministic LFO shapes; a single note-length table keeps UI labels and persisted values from drifting.
**Alternatives and consequences.** `beatPhase` and `LayerFrame.beatPhase` are removed with no alias; callers use `'lfo'` or `frame.signal('lfo')`. Separate effect metadata/catalogue APIs, stateful/random LFOs, and switching stored `rate` values to note-length strings were rejected for scope, determinism and compatibility with persisted configs; order of `LFO_RATES`/UI options follows note lengths `1/128`..`8` (descending cycles per beat) instead of ascending cycles per beat.

## Radial spectrum seam blending

- **Date:** 2026-12-29
- **Status:** accepted

**Decision.** Blend channel levels and colour ramps across a smoothstep angular band (`RADIAL_SEAM_WIDTH = 0.05` of each half-circle) near both top/bottom joins to a shared 50/50 midpoint, preserving stereo channels away from the seam; bars use the same height blend with unchanged 18% gaps, mirrored by pure helpers in `src/lib/render/layers/radial-helpers.ts`.
**Why.** Only the channel/ramp switch caused the step; a narrow blend keeps stereo separation and frequency orientation.
**Alternatives and consequences.** Hard switching, flattening to mono and remapping the angular coordinate were rejected; only ~5% near the joins blends and curve/bars/radius/mirror/gain/ring/cover behavior stays intact.

## Scene debug panel, styling hooks and per-layer outline overlays

- **Date:** 2026-12-29
- **Status:** accepted

**Context.** Hosts needed live scene telemetry for debugging and lightweight non-destructive layer outlines across all layer types, including offsetting panel chrome away from surrounding app bars without changing corner positioning.

**Decision.** Add `Scene.getStats(): SceneStats` (`FrameStats` plus layer count, CSS/drawing-buffer dimensions, DPR, `WebGLRenderer.info` calls/triangles/geometries/textures and a cached WebGL renderer string from `WEBGL_debug_renderer_info`/masked parameters via exported pure `describeRenderer`/`createSceneStats`); keep `frameStats` unchanged and document `fps` as draw-time-smoothed `1000 / drawMs`. Add `<Scene debug?: boolean | DebugOptions>` with a 4 Hz polled glass panel (`DebugPanel.svelte`) using inline SVG (no icon dependency in `src/lib/**`), rows `fps`/`frameMs`/`renderer`/`layerCount`/`drawCalls`/`triangles`/`textures`/`geometries`/`resolution`/`dpr`/`frames` with `—` placeholders, two-column grid, a full-titlebar `.kymo-debug-toggle` button wrapping `.kymo-debug-title`/`.kymo-debug-caret` (`aria-expanded`, click/keyboard collapse toggle), and separate `.kymo-debug-corner` buttons rendered only while expanded (selected corner survives collapse); collapsed state is a compact ghost strip (`min-width: 0`, transparent background, no border/box-shadow/backdrop-filter, text-shadow legibility), expanded glass defaults to `--kymo-debug-bg: rgba(8, 10, 20, 0.32)` with `--kymo-debug-border: rgba(255, 255, 255, 0.14)` and a soft `0 8px 24px rgba(0, 0, 0, 0.24)` shadow; `corner`/`collapsed` seed state and runtime changes persist while mounted across `rows`/`style`/`class` updates, while `debug={false}` unmounts and re-seeds. `style`/`class` pass through to `.kymo-debug-panel` and `--kymo-debug-inset`/`--kymo-debug-offset-x`/`--kymo-debug-offset-y` apply inward per active corner (positive Y down from top/up from bottom, positive X right from left/left from right) and survive corner switching; `--kymo-debug-backdrop-filter` (default `blur(12px) saturate(140%)`) overrides the panel backdrop filter, with the unprefixed `backdrop-filter` in the base rule and a `-webkit-backdrop-filter` fallback under `@supports not (backdrop-filter: blur(1px))` so lightningcss keeps both; pure option/formatting helpers live in `src/lib/svelte/debug.ts` and export from `kymo/svelte`. Add `outline?: boolean | OutlineOptions` on `LayerConfig`/`LayerConfigPatch`, `<Layer>` and wrappers (`OutlineOptions = { color?: ColorInput; thickness?: number; style?: 'solid' | 'dotted' | 'corners' }`, defaults `solid`/`2` px/`#f4f6ff`, thickness clamped `1..16`, colors resolved through core `resolveColor` with gradient midpoint sampling). `Scene` normalizes it and exposes visible layers' resolved box/rotation through `getOutlines()`/`subscribeOutlines()` with no per-frame work while no outline is active; `<Scene>` renders one `pointer-events: none`, `aria-hidden` SVG overlay above the canvas and below the debug panel using pure helpers in `src/lib/core/outline.ts` (solid/dotted rect, four corner brackets), leaving layer canvas rendering untouched and ignoring hidden layers.

**Why.** Engine-owned snapshots and outline geometry work identically for all layer types, follow transforms/reactions/resize, keep layers free of per-type outline code, and separate debug chrome from visualization without adding icon or UI dependencies. **Alternatives and consequences.** Per-layer overlay canvases/DOM, per-frame React/Svelte DOM writes, guessing fps from rAF, storing outline in each layer's paint/params, and positioning the debug panel with hardcoded top/bottom offsets were rejected. Offsets are corner-relative CSS lengths (not inline top/bottom overrides) so corner switching preserves them; `corner`/`collapsed` prop changes while mounted do not reset runtime panel state (remount/reseed by toggling `debug`), and gradients render as one midpoint-sampled stroke color rather than SVG gradient strokes. A caret-only toggle, keeping corner buttons visible while collapsed (clutter on the ghost strip), and a bordered/shadowed collapsed chip were rejected: the whole titlebar is the toggle hit target, collapsed corners are unrendered rather than hidden so assistive tech/e2e see them absent, and the collapsed strip stays legible over canvas via text-shadow instead of panel chrome.

## Strict sorted render order, z removal and debug 3D layers

- **Date:** 2026-12-30 (ordering/backdrop parts superseded 2026-12-30 by layer ordering via `orderId`)
- **Status:** accepted
  **Decision.** Render every visible layer and effect composite strictly in sorted layer order for all layer types, blend modes, effects and materials (current source: ascending effective `orderId`, ties by registration sequence); remove type/role/`z` sorting and remove `z` from `Transform`/`ResolvedTransform`/`DEFAULT_TRANSFORM`/`resolveTransform`, `transform:z` reactions, Svelte prop docs and demos (extra runtime `z` is ignored). Force all rigs and composites transparent; assign leaf renderables `renderOrder = (index + 1) * 1000 + clamp(userData.localOrder, 0, 999)` (`LAYER_RENDER_ORDER_STRIDE`/`LAYER_LOCAL_ORDER_MAX` exported), effect composite meshes their layer's base order, and keep every `Group` (rigs and layer-owned groups) at `renderOrder = 0` so three.js's primary `groupOrder` sort key (derived from ancestor `Group.renderOrder`) is neutral for every item; a non-zero rig group order outranks `renderOrder` and sorts direct layers relative to effect composites (direct scene children with `groupOrder = 0`) regardless of `orderId`. This keeps opaque/transparent splitting, group order and ties from reordering layers. The initial debug-only 3D view (`setDebug3D`/`debug3D`, outlines hidden while active, effective 3D = mounted+expanded+debug-enabled+stored on) is superseded by the configurable 3D view, projected outlines and layer pointer picking decision below; strict render order, sorted visible-index world-z spacing and exact flat camera/`z = 0` restore remain. **Why and consequences.** Strict renderOrder ranges, forced transparency and neutral Group renderOrder make draw order deterministic for every layer/composite without recreating layers, while the 3D view visualizes order without affecting normal rendering; z/role sorting, transparent insertion order, remounting layers to reorder, CSS/DOM 3D tricks, persisting collapse into the preference and perspective-only 3D views were rejected. `multiply`/`screen` use explicit custom blending with alpha factors so all four blend modes composite pixel-correctly without three's premultiplied multiply warning, `<Layer>` registers only on stable `(scene, type, id)` and recomputes descriptors through `setConfig` in place, migrations drop `transform.z` from types/presets/serialized configs and remove `transform:z` reactions, and stored 3D defaults off.

## Layer ordering via `orderId` and Svelte component position

- **Date:** 2026-12-30
- **Status:** accepted
  **Decision.** Replace imperative list reordering and implicit single-backdrop replacement with numeric `OrderId = number` (finite only; negative/decimals valid, non-finite/non-number rejected), `LayerConfig`/`LayerConfigPatch.orderId`, `Scene.addLayer` orderId and `LayerHandle.setConfig({ orderId })` in-place updates; omitted add uses a scene-local registration sequence from `0` never reused after removal, equal values tie-break by registration sequence, same-value patches no-op, `undefined` leaves order unchanged, invalid runtime values fall back/are ignored and report once per layer through the scene error path with layer id (never throw from frames). Remove `Scene.setLayerOrder` with no alias; sort `layerIds`, frame solve/update/render loops, effect composites, renderOrder, outlines/subscriptions, 3D depth, hit-testing and stats from one cached sorted helper. In Svelte, `<Scene>` owns an internal `LayerOrderRegistry` (survives render-`Scene` rebuilds, isolated per instance) provided by context; each `<Layer>`/wrapper emits one inert hidden `span.kymo-layer-anchor` (`hidden`, `aria-hidden`), registers a stable per-instance token/anchor, reconciles connected anchors by `compareDocumentPosition` on a client-only mutation observer coalesced to a microtask, derives reactive position indices `0..n-1` (first = bottom-most) and patches changed order through a dedicated equality-guarded `setConfig({ orderId })` effect while registration stays keyed only on `(scene, type, id)` with order read untracked. Optional `orderId` prop on `<Layer>` and all wrappers overrides position reactively (effective order = explicit prop else position index; mixed values sort by `(effectiveOrderId, registrationSequence)`, override layers still occupy a position index; recommend one ownership model per scene, no range scheme). Retire `LayerDefinition.role` and automatic backdrop replacement entirely: both are removed from types, definitions, metadata, catalogue and engine; unknown runtime `role` is dropped/ignored and multiple Video layers are ordinary ordered layers. **Why and consequences.** Component position plus numeric `orderId` makes draw order deterministic and synchronous with keyed drag reorders, type swaps, nested components/snippets, multiple/nested scenes and out-of-order mount while preserving config/reactions/resources/GPU state; SSR emits inert anchors with no browser globals; Video reorders anywhere like any layer and hosts own any single-Video policy. Rejected alternatives: host sync/retry loops, layer-index props or list wrapper components, comment-node anchors, document-order guessing without anchors, role-based ordering/replacement and imperative `setLayerOrder` APIs. QDD migrates by deleting all order-sync effects/helpers/tests and `setLayerOrder`/backdrop state and docs, keeping keyed `<Layer>` components in document order with no `orderId` props unless overriding, and confirming same-id type swaps stay in position.

## Configurable 3D view, projected outlines and layer pointer picking

- **Date:** 2026-12-31 · **Status:** accepted
  **Decision.** Add pure `src/lib/render/view3d.ts` constants/types/normalizers (`VIEW3D_DEFAULT_ENABLED = false`, default off; yaw `-20` camera-left, pitch `28`, zoom `1` clamped `0.25..4`, pitch `-85..85`, yaw wrapped `(-180,180]`, finite fallbacks, `rotate`/`zoomControl` default `true`, `rotateButton` `primary`/`middle`/`secondary` mapped to DOM buttons 0/1/2) plus `pointInConvexQuad`/`quadLocalCoordinates`/`view3DCameraDirection`. Replace `Scene.setDebug3D`/`debug3D` with `SceneOptions.view3D`, `get view3D(): ResolvedView3D`, `setView3D(input)`, `rotateView(deltaYaw,deltaPitch)` and `zoomView(factor)`: 3D uses a yaw/pitch orbit orthographic camera refit to canvas+depth, zoom scales padded bounds around the center, offsets visible rigs/effect composites in world z by sorted visible index while keeping strict render order, and disabling restores the exact flat camera and `z=0` pixel-identically; the engine owns canvas pointer/wheel listeners removed on dispose, drag orbit on `rotateButton` (`0.3` deg/px, pointer capture, `preventDefault`, `grabbing` cursor), wheel zoom `exp(-deltaY * 0.0015)` with preventDefault only when enabled and `zoomControl`, cursors `grabbing`/`grab`/`zoom-in`/`default` and `touch-action: none` while enabled with controls. `LayerOutlineGeometry` gains projected TL/TR/BR/BL `corners` (flat rotated corners or orthographic projection at the layer depth; snapshot key includes them); `buildOutlinePrimitive(s)` emits absolute-coordinate quad paths or four edge-aligned L brackets (`clamp(thickness*4, 8, 24)` capped at half adjacent edges) with no path transform, and the SVG overlay stays visible in 3D. Add `Scene.hitTestAll(x,y)`/`hitTest(x,y)` against projected visible layer box quads ordered topmost first (reverse draw order, ties higher registration sequence first; hidden excluded) returning `LayerHit { id, type, orderId, corners, localX, localY, u, v, width, height }`, and `Scene.subscribeLayerPointer(listener)` plus `<Scene>` callback props `onlayerpointerdown`/`move`/`up`/`enter`/`leave` emitting `LayerPointerEvent` (current topmost/miss `layer`, full `hits` stack, scene CSS `x`/`y`, native client/pointer/modifier fields, `originalEvent`) in flat and 3D including misses (`layer: null`, `hits: []`); `pointercancel` maps to `pointerup`, hover identity transitions emit `pointerleave` before `pointerenter` with current pointer state, and canvas `pointerleave` clears hover. `<Scene>` gains `view3d?: boolean | View3DOptions` (default off), equality-guarded prop config snapshots that preserve runtime orbit/zoom on unrelated rerenders, and `DebugOptions.layers3D` (default `true`): `DebugPanel` becomes presentational with no persistence; in debug-button mode A (debug set and `layers3D: true`) the `.kymo-debug-layers` button toggles/persists under `kymo.debug.layers3d` (storage default off, seeded from explicit `view3d` enabled when provided) and effective 3D = button on && panel mounted/expanded (collapse/debug-off disables without clearing storage; expand/re-enable restores; `data-debug-3d` reflects effective state), while mode B (`debug` absent/false or `layers3D: false`) hides the button and lets `view3d.enabled` drive 3D manually independent of the panel and storage. **Why and consequences.** Engine-owned camera/hit-test/pointer projection keeps layers free of interaction code, projected outlines stay truthful in 3D, and pure view/quad helpers plus the config-driven `rotateButton`/controls leave clean seams for future layer-edge drag, move/resize and absolute-pixel positioning without redesigning the pointer pipeline; yaw-left default matches the mirrored old angle, and the modes preserve the legacy debug toggle/collapse/persistence while allowing manual 3D hosts. Rejected: per-layer outline/pointer handlers, hiding outlines in 3D, CSS/DOM 3D transforms, implicit persisted state in manual mode, and perspective-only cameras.

## Anchor-anchored box positioning, mixed units and locked-dimension layers

- **Date:** 2027-01-01
- **Status:** accepted

**Context.** The old `Transform` combined fractional anchor preset boxes with canvas-fraction `offset` and `scale`, coupling position and size, clamping the centre inside the scene and making direct edge/corner manipulation awkward; radial-spectrum and goniometer shapes need square boxes.

**Decision.** Replace presets/offset/scale with an absolute box anchored at exactly nine point anchors (`topLeft`, `topCenter`, `topRight`, `leftCenter`, `center`, `rightCenter`, `bottomLeft`, `bottomCenter`, `bottomRight`, default `center`; `fill`/`top`/`bottom`/`left`/`right` removed, unknown runtime anchors -> `center`). `Length = number | 'N%' | 'Npx'` (numbers are CSS px; px strings normalize on input; derived percentages round to at most 3 decimals): `x`/`y` are inward-positive offsets of the layer anchor point from the scene reference point (left/centre columns and top/middle rows positive right/down; right column and bottom row positive left/up); `width`/`height` resolve against scene width/height (default `100%` each); `rotation`/`mirror` pivot around the box centre; no centre/offset clamp so layers may sit off-canvas; dimensions clamp to at least `1` CSS px. `LayerDefinition.lockedDimensions?: boolean` (default false; `radial-spectrum` and `goniometer` true, inspectable via `LayerRegistry.get`/`list`) switches placement to square `size` (default `100%` of `min(sceneWidth, sceneHeight)`, default centered square equal to the old full-box circle) and drops `width`/`height`; normalization drops wrong-mode fields with the definition lock flag. `switchAnchor` preserves width/height or size and resets x/y to 0; `anchorPoint`/`anchorSigns`/length parse-format-convert helpers export from core/root. Reactions preserve stored units and operate numerically in the field unit (`'10%'` + add 5 -> `'15%'`, `100` + add 10 -> `110`, replace sets the numeric value in the current unit); `transform:scale`/`scale.x`/`scale.y` stay transient multipliers. Free layers accept x/y/width/height plus those scale targets and ignore `size`; locked layers accept x/y/size and only total `scale`, ignoring width/height/scale.x/scale.y without throwing.

**Why.** Direct pixel/percent box sizes make drag/resize math explicit, inward-positive offsets match growth direction from each anchor, and locked squares keep circular/symmetric layers geometrically correct while giving hosts a single `size` control. **Alternatives and consequences.** Preset boxes with offsets/scales, centre clamps, object `{ value, unit }` lengths, CSS-axis signed offsets and aspect-ratio locks for every layer were rejected. Legacy QDD migration maps old presets/offset/scale into x/y/width/height percentages in the host; Kymo does not accept legacy anchors at runtime.

## Layer manipulation events, rotate combos, resize cursors and snapping

- **Date:** 2027-01-01
- **Status:** accepted

**Context.** Hosts need drag-move and edge/corner resize in flat and 3D views without duplicating projection/resize math or fighting camera orbit, while Kymo stays free of selection/editing/document state.

**Decision.** Add pure Node-safe `src/lib/core/manipulation.ts` helpers: hit-region classification (`classifyHitRegion`/`hitRegionFromHit`; 8 CSS px edge bands, 12 CSS px corner zones, corners beat edges, tiny/degenerate/edge-on fallback to body, `enabled: false` -> body), directional resize cursor mapping (`hitRegionCursor`; nearest `ew`/`ns`/`nwse`/`nesw` through rotation and 3D projection), move/resize proposal math (`proposeMove`/`proposeResize`; flat/3D inverse projected affine basis, local axes including rotation/mirror, fixed opposite edge/corner, anchor compensation, unit-preserving writes, min 1px, locked square resize fixing dragged-opposite axes and growing the perpendicular dimension from the anchor growth origin), soft scene-edge snapping (`snapProposedBox`: four scene edges only, ~8 CSS px screen tolerance via projection in 3D, move+resize, never clamps, explicit `snap:false`/tolerance override for consumers) and box helpers (`boxFromTransform`, `normalizeProposedBox`, `resolveProposedBox`, `applyProposedBox`). `OutlineOptions.resizeCursor?: boolean` (default false, normalized and carried on `ResolvedOutline`/`LayerOutlineGeometry`) opts a layer into edge/corner hit regions and cursors; only the topmost hovered layer's outline exposes them and no handles/DOM are drawn. Add `Scene.subscribeLayerMove`/`subscribeLayerResize` and `<Scene onlayermove onlayerresize>`; only wired streams arm gestures (5 CSS px Euclidean slop, single active pointer, capture during started gesture, `start/change/end/cancel`, cancel on pointercancel/lostpointercapture/Escape/layer removal/scene disposal) emitting `LayerInteractionEvent` `{ kind, phase, layerId, region, pointerId, pointerType, x, y, hit, start, box, locked }` with `ProposedBox` free (`anchor,x,y,width,height`) or locked (`anchor,x,y,size`) unions; Kymo never mutates/reverts transforms. Camera arbitration: mouse-only rotate combos are claimed at press before layer interaction and emit no layer events; non-matching presses reach layers; touch/pen never start camera orbit. `rotateButton` accepts one or an array of combos (`left`/`middle`/`right` plus `shift_`/`ctrl_`/`alt_` variants, `primary`/`secondary` renamed with no aliases; invalid entries dropped, empty/omitted -> `['left']`, resolved array), matching DOM button plus exact shift/ctrl/alt set with meta ignored; `setView3D` ends orbit drag when disabled/rotate off/array content changes. Cursor precedence: orbit drag `grabbing` > rotate hover/modifier grab > resize cursor over opt-in outline > existing 3D/zoom/default; no move cursor.

**Why.** Pure math keeps manipulation testable and reusable, the event seam gives hosts accurate proposed boxes without coupling Kymo to QDD state, explicit camera claims avoid orbit-vs-drag conflicts, and opt-in resize cursors avoid visual chrome. **Alternatives and consequences.** Built-in handles/editor/selection/undo, transform mutation on drag, modifier-suspended snapping, snapping guides or layer-to-layer snapping, and `primary`/`secondary` aliases were rejected. `Scene` exposes no selection filtering; QDD filters events to the selected layer and restores its pre-gesture snapshot on cancel. 3D camera claims use mouse buttons only; flat canvas `touch-action` stays host-owned.

## Pivot resize, centre snapping guides and 3D scene-bounds outlines

**Decision.** Resize is anchor-pivot relative per axis: outer-column/row anchors keep the opposite edge fixed and move x/y only when the dragged edge is the anchor edge itself (left-column LEFT, right-column RIGHT, top-row TOP, bottom-row BOTTOM), centre-column/row anchors keep the box centre fixed with symmetric growth (width/height delta = 2 * local pointer delta, x/y never change); locked squares derive size candidates per dragged axis (double on centre-column/row, single on outer), corners pick the larger candidate, perpendicular positioning follows the same anchor-pivot rule, min 1px and square preserved. Snapping targets per axis become scene start edge (`0`), centre (`size / 2`) and end edge (`size`) at ~8 CSS px screen tolerance through 3D projection (non-strict, no clamp, no suspend modifier): move snapping aligns box start/end to scene start/end plus box start/centre/end to scene centre; resize snapping aligns dragged edge(s) to all three targets using the pivot rule (outer opposite fixed, centre width/height = 2 * signed pivot-to-target distance, locked size/position per pivot rule) and emits guides only for lines actually aligned. Add `SnapGuide = { axis: 'x' | 'y'; position; target: 'edgeStart' | 'center' | 'edgeEnd'; source: 'start' | 'center' | 'end' }` and `SnapProposalResult = { box; guides }` with `snapProposedBoxWithGuides`/`proposeMoveWithGuides`/`proposeResizeWithGuides` (plain helpers keep `ProposedBox` returns), and add `guides: SnapGuide[]` to `LayerInteractionEvent` (`start`/`change`/`end` current proposal guides, `cancel` last known guides, `[]` when none). In 3D only, append one muted `scope: 'scene'` `LayerOutlineGeometry` per visible outlined layer after layer entries (same `layerId`/order, source style/thickness/dash, axis-aligned scene-frame corners `(0,0),(W,0),(W,H),(0,H)`, `muteOutlineColor` half-luminance desaturation at 40% alpha, `resizeCursor: false`); flat mode, hidden layers and layers without outlines emit none, and `OutlinePrimitive`/SVG paths carry `scope` (`data-outline-scope`, keyed by scope+layerId), documented in the overlay alongside the `/manipulation` guide lines and 3D scene rectangle.

**Why.** Keeping the anchor pivot fixed matches user expectations for centre and edge-anchored layers, scene-centre snapping plus guide data enables aligned layouts without clamping, and muted 3D scene bounds make the scene frame visible while dragging without changing layer outlines in flat mode; guide-bearing helpers preserve existing `ProposedBox` callers. **Alternatives and consequences.** Rejected fixed opposite-edge resize for centre anchors, snapping only to scene edges, hidden/undocumented guides, drawing scene bounds in flat mode, per-layer outline DOM, and changing `getOutlines()` layer-entry shape/semantics (layer entries stay first and unchanged except the optional `scope` marker); hosts own guide drawing and filtering by `scope`.

## Signal curve mapping, curve presets and CurveEditor/CurvePreview

- **Date:** 2027-01-01
- **Status:** accepted (supersedes curve/pipeline/field parts of the reaction decisions above)

**Context.** Reactions only had five named curves and cubic-bezier tuples plus a smoothing stage and threshold hysteresis, with no curve editing or preview UI; QDD needs compact sidebar embedding and stored user curves.

**Decision.** Replace `ReactionCurve`/`applyCurve` with `SignalCurve` (`points` with endpoint x fixed at `0`/`1` and all `y` free in `0..1`, sorted with `0.005` gap and 64-point cap; one geometric curvature per segment clamped `-1..1`; exact evaluation for `u = (x-x0)/(x1-x0)`, `dy = y1-y0`: flat stays `y0`, else `p = 1/(1-|k|)` capped 10000, `q = k·sign(dy)`, `v = q >= 0 ? 1 - (1-u)^p : u^p`, `y = y0 + dy·v` clamped `0..1`; positive bends toward `max(y0,y1)`, negative toward `min(y0,y1)`, `|k| -> 1` hugs that endpoint height, symmetric `+/-k`, `x <= 0` first y, `x >= 1` last y; ≤8-point linear scan then binary search, no LUT/cubic solver in the frame loop), `evaluateSignalCurve`, `normalizeSignalCurve` (endpoint y clamped not pinned), `signalCurvesEqual`, `SignalCurveBounds`/`normalizeSignalCurveBounds` (inversion preserved for API) and `buildSignalCurveIconPath` (actual endpoint y) in Node-safe `src/lib/core/signal-curve.ts`, exported from `kymo`; frozen presets `linear`/`exp`/`log`/`ease`/`smoothstep`/`step`/`gate`/`steep` in `src/lib/core/signal-curve-presets.ts` re-exported by `kymo/presets` and root with metadata and deterministic icon paths (no matching/selection helper; `exp`/`log` use `k = -/+0.5`, ease/smoothstep refitted to the new bend within `0.01`). `ReactionSignalMap` uses `input`/`curve`/`output` (pairs only)/`attack`/`release`, `ReactionSignalState = { envelope }`, pipeline input → follower → curve → output; retired `range`/`to`/scalar `to`/string+tuple curves/`smoothing`/`threshold` have no runtime paths. `migrateSignalMapping` converts legacy curve shapes (exact linear/exp/log, `0.01` max-error ease/smoothstep presets, `0.002` adaptive tuples with overshoot clamp; legacy curves keep `(0,0)`/`(1,1)` endpoints) and `range`/`to` → `input`/`output`; `smoothing`/`threshold` are owned by hosts and ignored (no fold/conversion/warning); `serializeSignalMapping` writes version 2 expanded curves and v2 input is idempotent. `<CurveEditor>` is a compact controlled plot + bottom X/right Y ruler editor with double-click add/delete, point/bend drag, editable endpoint heights (default true), vertical bounds scrub/cursor for both axes with ascending bounds sorted/clamped, equal-bounds drag apart via a `max(1, |low|, |high|)` fallback span (equal-bounds keyboard steps use the minimum span), bounds Enter commit that blurs the field and emits once without double-commit (blur still commits, Escape cancels), 36px Y ruler, Shift 0.25 grid snap, symmetric bend inverse, `aspectRatio`/`--kymo-curve-aspect-ratio` (3/2 supported), keyboard/a11y model, a muted non-interactive `.kymo-curve-crosshair` marker/arms (`pointer-events: none`, `--kymo-curve-crosshair`/`--kymo-curve-crosshair-opacity` default `0.45`) and `.kymo-curve-*`/`--kymo-curve-*` hooks; `<CurvePreview>` mirrors Lucide icon props for any curve as inline SVG (decorative `aria-hidden` default), with no Lucide import in `src/lib/**`.

**Why and alternatives.** One serializable arbitrary curve model serves reactions, stored curves, editing and icon previews; exact piecewise math is cheaper than a cache at typical point counts; migration is explicit and testable while runtime stays small. Rejected string curves/aliases, per-segment Bezier handles/free tangents, LUT caches, Kymo-side smoothing/threshold shims or conversions, a preset-row component/active matching, and Lucide in the library. `ease`/`smoothstep`/tuple conversions are documented approximations; context evaluation stays exact; editor curve changes reset follower envelope through reaction re-registration (hosts may debounce/commit on pointer-up); QDD owns smoothing/threshold migration and preset button UI. Signal curve mapping is promoted; the shared signal registry refactor is deferred in the architecture backlog.
