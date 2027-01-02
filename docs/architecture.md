# Architecture

This document describes the system as it is now. Reasons live in [decisions.md](decisions.md) and adopted rules in
[conventions/](conventions/).

## Purpose and boundary

Kymo is a standalone audio analysis and visualization library presented as one package with four public entries:
`kymo/analysis` (Node-safe pre-analysis), `kymo/presets` (Node-safe preset catalogue and registry), `kymo`
(framework-agnostic analyzer plus three.js scene/layer engine) and `kymo/svelte` (composable Svelte 5 components). It
serves both detailed embedded analysis displays and fullscreen stylistic visualizers and is designed to grow new
layers, reactions and 3D visualizers without changing the engine.

It does not decode or fetch audio files, provide a player UI, or depend on Threlte. Loudness measurement is a backlog
item with a deliberate extension seam in the analyzer signal registry.

## Runtime shape

One analyzer per audio source taps the browser Web Audio graph once (mix plus split left/right analysers, shared FFT
configuration, default `fftSize` 16384, native smoothing off). Scenes share that analyzer and its per-frame pull;
each `Scene` owns one three.js `WebGLRenderer`, orthographic camera, frame loop and layer registry entry. Media
elements get a `SmoothedPlaybackClock` by default (`src/lib/render/media-clock.ts`), which extrapolates smooth
playhead time between coarse `HTMLMediaElement.currentTime` updates, absorbs small jitter, and snaps on pauses,
seeks, loops and playback-rate changes. `createMediaAnalyzer` closes an `AudioContext` it created itself if setup
throws or on disposal, and never closes a caller-supplied context. Browsers allow one `MediaElementAudioSourceNode`
per media element and `createMediaAnalyzer` creates a source on every call, so applications share/reuse the analyzer
or pass an existing source to `createAnalyzer(source)`; `useMediaAnalyzer` rebuilds on media/context/clock changes
and surfaces setup errors through its `error` binding.

Per frame:

1. `Analyzer.pull(now)` reads the tap once, folds the shared spectrum into the active `AnalyzerView`s (weighting per
   bin, log-spaced band edges, peak-in-band with interpolation, dB window, real-time smoothing, peaks, history and
   lookahead), appends the rolling time-domain ring buffer and updates built-in and registered signals.
2. `Scene.frame` resolves each layer's reactions against its layer-owned base params/paint plus transform/effects,
   resolves the shared transform rig, and calls the layer instance's `update(frame)` with resolved layer-owned
   `params`/`paint`/`view`, optional spectral readings, pre-analysis, playhead, signals and waveform helpers.
3. Layers with active pixel effects (`effects.blur`/`effects.hue`/`effects.brightness`/`effects.saturation`) render
   to a lazy per-layer `WebGLRenderTarget`; a composite shader applies blur, hue rotation, Rec.709 saturation,
   additive brightness and opacity. All visible layers and effect composites render strictly in ascending effective
   `orderId` order (ties by registration sequence) — never sorted by type, role, id or transform `z` (transform `z`
   is removed). Each layer/composite is forced transparent: leaf renderables in the layer rig get
   `renderOrder = (index + 1) * LAYER_RENDER_ORDER_STRIDE + clamp(userData.localOrder, 0, 999)`
   (`LAYER_RENDER_ORDER_STRIDE = 1000`, `LAYER_LOCAL_ORDER_MAX = 999`), every effect composite mesh shares its
   layer's base order, and every `Group` (the rig and layer-owned groups) keeps `renderOrder = 0`. three.js derives
   each render item's primary `groupOrder` sort key from ancestor `Group.renderOrder`, so non-zero group order would
   outrank `renderOrder` and sort direct layer rigs after effect composite meshes (which are direct scene children with
   `groupOrder = 0`); keeping all groups neutral makes opaque/transparent splitting, group order and ties unable to
   reorder layers, while layer rigs own only local submesh order.
   The main scene is cleared and rendered once per frame. `Scene.frame(now)`
   measures `frameStats.drawMs`/fps with an internal wall clock independent of caller-supplied `now`; `now` still
   drives scene time/dt and the analyzer playhead. `Scene.getStats()` returns a `SceneStats` snapshot
   (`FrameStats` plus `layerCount`, CSS `width`/`height`, `pixelRatio`, drawing-buffer size, `drawCalls`,
   `triangles`, `geometries`, `textures` and the WebGL `renderer` string resolved from
   `WEBGL_debug_renderer_info`/masked parameters at construction); `frameStats` is unchanged and `fps` is
   draw-time-smoothed (`1000 / drawMs`), not rAF-measured. Pure `describeRenderer` and `createSceneStats` helpers
   stay exported from render for unit tests.

Pre-analysis is a plain JSON-serialisable `PreAnalysis` value produced by `analyzeAudio` and cooperative
`analyzeAudioAsync` in `kymo/analysis`: mono-mix multi-resolution signed min/max waveform peaks, a fixed
256-bucket display waveform envelope, onsets, BPM/beat grid, and
key/Open Key estimate. Both APIs share the same incremental generator pipeline (`src/lib/analysis/steps.ts`:
`mix` → `peaks` → `resample` → `onsets` → `tempo` → `chroma` → `key`), so `analyzeAudioAsync` returns the exact same
result as synchronous `analyzeAudio` for identical input and options. `analyzeAudioAsync` advances slices until the
`yieldEveryMs` budget (default `8` ms; `0` yields after every work unit) expires, then yields through `yieldTo`,
which defaults to `globalThis.scheduler.yield()` when available and `setTimeout(0)` otherwise, keeping
`kymo/analysis` Node-safe, dependency-free and free of browser globals. `AnalyzeAudioAsyncOptions` adds
`onProgress` (`{ stage, stageProgress, fraction }` snapshots, stage changes and yields plus a final `'complete'`
event) and standard `AbortSignal` cooperative cancellation (`signal`); invalid input rejects with the same error as
the sync call. Slices run on one thread, so concurrent server analyses share CPU and should be bounded with a
queue/semaphore or run in workers for parallel CPU. It uses two offline STFT resolutions
(short for onsets/tempo, longer for chroma/key/tuning) over one resampled mono signal; the realtime analyzer still
uses one shared FFT configuration. Key estimation scores a tuning-corrected chroma histogram against a selected
major/minor profile: default `'shaath'`, built-ins in frozen `KEY_PROFILES` (`krumhansl-kessler`, `temperley`,
`temperley-kostka-payne`, `shaath`, `edma`, `bgate`), or a validated custom 12-weight `{ major, minor }` profile;
`key.profile` records the resolved id (custom id or `'custom'`). `key.openKey` carries Open Key notation (the
Traktor/Beatport convention: circle-of-fifths numbers 1-12 with `d` for major and `m` for minor; C major = `1d`, A
minor = `1m`), a factual key-labelling mapping computed by `openKeyOf` from the tonic and mode. Opt-in
`keyHarmonicAttenuation` applies peak-matched
multiplicative attenuation (ratios 2/3/5, 0.35 semitone tolerance, lower peaks from 20 Hz) while keeping the disabled
path unchanged; temporal median/HPSS, frequency-range restriction and per-frame L2 normalization are intentionally not
implemented. `parsePreAnalysis` preserves `key.profile` and normalizes legacy key data without it to
`'krumhansl-kessler'`. It is supplied to the analyzer and its playhead drives onset/beat triggers and the tempo-synced
`lfo` signal without touching the audio thread. The demo decodes the supplied track in the browser once and runs
`analyzeAudioAsync` with progress/cancellation; applications may compute and store the same JSON server-side with
either `analyzeAudio` or cooperative `analyzeAudioAsync`. Serialized results validate
through `parsePreAnalysis`; peak tiers expect `max(1, ceil(duration * peaksPerSecond))` buckets, matching the
generator including zero-duration input. `waveform` is always exactly 256 finite `0..1` values computed from
per-bucket mono-mix RMS over proportional sample ranges (`floor(b * n / 256)..floor((b + 1) * n / 256)`, empty
buckets `0`), normalised per track through `0.9 * (rms / maxRms)^0.6`; silence returns 256 zeros. It is the
display-ready envelope for waveform seekers, while `peaks.tiers` keeps signed sample extrema for
oscilloscope/lookahead/psyscope layers.

## Boundaries and where code goes

| Concern or layer | Owns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Lives under                                                                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Analysis         | Pure STFT/FFT, resampling, onset/tempo/beat/key detection, multi-resolution peaks, 256-bucket display waveform envelope, shared incremental sync/async pipeline with progress/yield/abort, JSON validation/serialisation, Open Key helper. No DOM, three.js, Svelte or runtime dependencies.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `src/lib/analysis`                                                                                    |
| Core             | View/band math and schema helpers, analyzer/tap-runner/signal registry, waveform ring buffer and window helpers, pre-analysis sync, reaction shaping and numeric path targets, arbitrary signal curve model/evaluation/migration/bounds/icon paths and curve preset catalogue, anchor-anchored transforms/lengths, pure manipulation geometry/hit-region/cursor/snapping helpers, color/gradient/palette model, preset registry and built-in presets, trigger and beat-lock pure helpers, layer registry/contracts. No DOM, three.js or Svelte.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `src/lib/core`                                                                                        |
| Render           | Web Audio tap/analyzer factories (`createAnalyzer`, `createMediaAnalyzer`), smoothed media clock, three.js `Scene`, opt-in texture/shader/material helpers, axis ticks/grid helpers, lazy per-layer effect composites, built-in layer implementations (video, image, level, shape, text, spectrum, radial-spectrum, oscilloscope, lookahead-waveform, psyscope, goniometer, spatial-meters).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `src/lib/render`                                                                                      |
| Svelte           | `Scene` provider, generic `Layer`, multi-signal `Reaction` and child `Signal` components, controlled `CurveEditor` and `CurvePreview` components with pure curve-editor helpers, controlled `WaveformSeeker` seeker with pure waveform helpers, built-in layer wrappers in `src/lib/svelte/layers` (`Video`, `Image`, `Level`, `Shape`, `Text`, `Spectrum`, `RadialSpectrum`, `Oscilloscope`, `LookaheadWaveform`, `Psyscope`, `Goniometer`, `SpatialMeters`), `useMediaAnalyzer`, getter helper, reaction-signal registry and context hooks.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `src/lib/svelte`                                                                                      |
| Entries          | `kymo` re-exports core + render; `kymo/analysis` re-exports analysis; `kymo/presets` re-exports core presets directly; `kymo/svelte` exports components/context/types.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `src/lib/index.ts`, `src/lib/analysis/index.ts`, `src/lib/core/presets.ts`, `src/lib/svelte/index.ts` |
| Demo             | Plain SvelteKit routes consuming the library under a shared app shell (`/`, `/spectrum`, `/radial`, `/oscilloscope`, `/fullscreen`, `/text`, `/image`, `/waveform`, `/psyscope`, `/spatial`, `/level`, `/manipulation`, `/curve`): sidebar navigation and a sticky bottom-of-sidebar player (`DemoPlayer.svelte`) owning controls for one hidden `<audio>`; four-track selector and waveform seeker; `demo-audio-context.ts` and `demo-player-context.ts` expose the audio getter and reactive track/pre-analysis to pages, which call `useMediaAnalyzer`; `demo-audio.ts` caches pre-analysis per track URL with progress listeners and cooperative cancellation and runs it through `analyzeAudioAsync`; browser-only root layout (`ssr = false`, `prerender = true`, `trailingSlash = 'always'`) whose trailing-slash route directories (`<route>/index.html`) and `404.html` fallback build the static Pages demo under base `/kymo` (`build-pages/`, published from the orphan `gh-pages` branch; see [operations/deploy.md](operations/deploy.md)). | `src/routes`                                                                                          |
| Tooling          | Documentation checker, benchmarks, templates, Playwright specs, shared Pages artifact/preview/check/deploy scripts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `scripts`, `docs/templates`, `e2e`                                                                    |

ESLint flat-config overrides enforce the boundaries: analysis/core cannot import three.js, Svelte, detection libraries
or browser globals; render may use three.js/DOM but not Svelte; Svelte may use Svelte; `@threlte/*` is forbidden
everywhere; detection packages are restricted to analysis. `kymo/analysis` builds with no imports outside the analysis
folder and imports cleanly in Node. `kymo/presets` points directly at `src/lib/core/presets.ts`, which imports only the
pure `paint.ts` value model plus the pure `signal-curve.ts`/`signal-curve-presets.ts` curve modules (re-exporting the
curve preset catalogue and icon path builder alongside gradient/palette presets), so it has no DOM, three.js, Svelte or
browser side effects and imports cleanly in Node for server-side validation and catalogue use.

Build artifacts are separate by purpose: `dist/` is the library package output (`prepack` runs `svelte-kit sync`,
`svelte-package` and `publint`) tracked on `main` for direct GitHub installs; local demo builds (`bun run build:demo`,
also part of `bun run build`) live only in `.svelte-kit/output` for `vite preview` and Playwright e2e; `build-pages/`
is the ignored adapter-static GitHub Pages demo at base `/kymo`, emitted as `<route>/index.html` route directories
plus a `404.html` fallback. See [operations/deploy.md](operations/deploy.md).

## Analyzer, views, signals and waveform data

- `Analyzer` is constructed from an `AnalyzerTap` (render's `WebAudioTap` is the browser implementation). Options:
  `fftSize` (core rounds and clamps to at least `32`; browser `WebAudioTap` rounds to a power of two in `32..32768`,
  default `16384`), `waveformHistorySeconds` (default 2.5), playback `clock`, `preAnalysis`. Each `pull` re-syncs
  `#fftSize` from the raw frame's `fftSize`; `FFT_SIZES` lists native convenience sizes `2048..32768`, not a core
  limit. Changing `waveformHistorySeconds` (including through `setAnalysis`) replaces the waveform ring and discards
  captured history; unchanged settings are no-ops.
- `view(spec)` returns a memoized ref-counted `AnalyzerView` with `ViewReadings` (`bands`/`mix`, `left`, `right`,
  `side`, `peaks`, `history`, `lookahead`, `bandCount`, `minHz`, `maxHz`, `energy`). View specs control range, band
  mapping (count, octave mode or discrete), weighting (`a/b/c/d/468/none`), tilt, dB floor/ceiling, smoothing
  (0..0.95 or `tauSeconds`), peak gravity and output scaling. Weighting curves follow the published IEC 61672-1,
  IEC 537 and ITU-R BS.468-4 magnitude responses. `ViewReadings` carries spectral/indexed data only; use
  the waveform helpers below for time-domain samples. `Analyzer.view` keys normalized views by `viewKey`; internal
  `specCountFor` is only an initial-allocation estimate, while folded `ViewReadings.bandCount` and
  `bandEdges(...).length - 1` give exact per-view counts and arrays reallocate after a pull. `bandSpecCount` is
  nominal only: numeric specs return the clamped rounded count, `'discrete'` returns 0, and octave specs count
  fixed-ratio bands over `1..22000` Hz independent of view bounds.
- Signals are resolved once per pull and cached by canonical reference key: `energy` (with optional
  `minHz`/`maxHz` frequency bounds in Hz), `lfo` (with optional `rate`/`shape`), `onset`, `beat`, `bpm`,
  `waveformPeak`, `stereoCorrelation`, `sideEnergy`, `width` and `balance`. `lfo` is a unipolar `0..1` tempo-synced
  LFO from pre-analysis `offset`/BPM and the analyzer playhead: `rate` is stored in cycles per beat from the ordered
  core table `LFO_RATE_OPTIONS` (note lengths `1/128`..`8`; stored values `'32'`, `'16'`, `'8'`, `'4'`, `'2'`,
  `'1'`, `'1/2'`, `'1/4'`, `'1/8'`, `'1/16'`, `'1/32'`, default `'1'` = `1/4` note) with mapping
  `noteLength = 1 / (4 * cyclesPerBeat)`; `LFO_RATES`/`LFO_NOTE_LENGTHS` derive from the table, and
  `lfoRateLabel`, `lfoRateFactor`, `getLfoRateOption`, `lfoCyclesPerBeatToNoteLength` and
  `lfoNoteLengthToCyclesPerBeat` expose the mapping to consumers. Old stored values (`'1/8'`..`'8'`) keep their
  cycles-per-beat meaning. `shape` is `'saw-up'|'saw-down'|'triangle'|'square'|'sine'|'random'` (default
  `'saw-up'`); missing/invalid params fall back to the defaults and the signal returns `0` for every shape when BPM
  is unavailable/non-positive. `random` linearly
  interpolates deterministic per-cycle integer-hash targets (no `Math.random` or mutable state) and is continuous
  across cycle boundaries, including negative cycle indices. `beatPhase` was removed with no alias; the default
  `lfo` (`rate: '1'`, `shape: 'saw-up'`) matches its old saw ramp. `energy` with no finite bounds is the default-view
  overall mix RMS (`clamp01(readings.energy)`); with finite bounds it is the band RMS over that range in the
  analyzer's default signal view (20 Hz..20 kHz clipped to Nyquist, independent of any layer `view`). A missing or
  non-finite bound defaults to `20`/`20000`, reversed bounds are treated as a range between them, and bounds
  outside the view clamp to the nearest edge band rather than returning `0`; full-range bounds are bit-identical
  to unbounded `energy`. `bandEnergy` was removed with no alias, so a custom signal may be registered under that
  name. `SignalParamsMap` is declaration-mergeable to add literal custom names and typed params. `SignalRef` is
  typed: paramless built-ins and signals whose params are all optional (including `energy`) accept shorthand
  strings (`'energy'`) or `{ name }` objects with optional partial/full `params`; signals with any required param
  require `{ name, params }`; registered custom signals without a merged name are referenced with
  `customSignal(name)`. `signalRefKey` canonicalizes omitted, non-object, empty and undefined-only params to the
  bare name (for example `'energy'`, `{ name: 'energy' }`, `{ name: 'energy', params: {} }` and
  `{ name: 'energy', params: { minHz: undefined } }` share one cache entry, `SignalHandle`, trigger
  previous-crossing state and a `ref` that stays the first creating reference); non-empty params keep
  `<name>:<JSON.stringify(params)>` with original key order preserved (keys are not sorted). Custom signals
  register with `analyzer.registerSignal({name, kind, compute, dependsOn})` and receive a context with readings,
  pre-analysis, playhead and `signal(ref)`. `kind` and `dependsOn` are informational metadata only and do not
  affect ordering; custom signals evaluate in registration order, and `context.signal(ref)` resolves an earlier
  custom signal's current-frame value or a later custom signal's previous-frame value (`0` before its first
  evaluation). Trigger signals emit 1 for one frame when the playhead crosses a pre-analysis event; paused
  playheads emit nothing.
- `Analyzer` owns the rolling `WaveformRing` (mix, left, right; mid/side derived) and exposes the frame helpers used
  by layers:
    - `waveformSnapshot({ channel?, points? })` resamples the latest analyser time-domain snapshot for oscilloscope
      `off` mode or custom scopes; buffers are reused per channel/point count.
    - `waveformRaw({ channel?, seconds? })` returns native-rate newest samples from the ring when filled, falling back
      to the latest snapshot; reused per channel/length. Oscilloscope trigger search uses it.
    - `waveformWindow({ beats?, seconds?, phase?, channel?, points?, preAnalysis?, startTime?, endTime? })` reads the
      rolling ring; with `beats` and positive BPM the window is beat-aligned and reports `beatAligned`; explicit
      absolute `startTime`/`endTime` reads a fixed segment (used by Psyscope's beat cycle) and clamps unavailable
      pre-roll to zero; reports `historySeconds` capacity.
- Layered data ownership: each layer definition declares optional `params`, `paint` and `view` schemas
  (`defaults`, optional `validate`, plus `resolve` for paint) and optional `data: { spectrum?: (view) => SpectralView }`.
  Only layers that read folded bands allocate an `AnalyzerView` through `syncSpectrumView`, receive it as
  `frame.spectrum`, and release it on view change/removal. Shared spectral helpers in `src/lib/core/bands.ts`
  (`spectralViewSchema`, `spectralViewData`, `SpectralView`, `SpectralViewSchema`) stay reusable for spectral layers;
  other layers define their own view fields and read raw/window data through the helpers.

## Colors, paint and reactions

- Color values live in `src/lib/core/paint.ts` and presets plus their registry in `src/lib/core/presets.ts`, exported
  from `kymo` and, for Node-safe server catalogue/validation use, from the direct `kymo/presets` subpath.
  `ColorInput = string | Color | Gradient`. Raw strings are hex (`#rgb`, `#rgba`, `#rrggbb`,
  `#rrggbbaa`) or CSS `rgb()`/`rgba()`; `Color` carries `color`, optional `hue` (degrees) and `opacity`; `Gradient`
  carries ordered stops (string or `Color`, optional `at` position), `hue` and `opacity`, interpolated in OKLCh. A
  `Palette` is a plain semantic role bundle (`background`, `foreground`, `accent` and layer-specific roles). Helpers
  include `color()`, `gradient()`, `resolveColor`, `refreshResolvedColors`, `buildRampLut`, `rampKey`, `sampleColor`,
  `colorCss`, `isColorValue`, `paletteColor` and `pickColorInput`. Invalid or non-color inputs resolve through
  `resolveColor` to the fallback's parsed color as an opaque single-stop ramp; fallback alpha, `hue` and `opacity` are
  not inherited. Preset ids are not color strings and `resolveColor` never performs implicit name lookup.
- Built-in presets are frozen plain `Gradient`/`Palette` values exported directly (`TransGradient`, `RainbowGradient`,
  `EmberGradient`, `ViridisGradient`, `MagmaGradient`, `InfernoGradient`, `PlasmaGradient`, `CividisGradient`,
  `TurboGradient`, `BrewerBluesGradient`, `BrewerSpectralGradient`, `AuroraGradient`, `PastelSkyGradient`,
  `NeonDuskGradient`, `SoftRainbowGradient`; `DefaultPalette`, `TransPalette`, `RainbowPalette`, `EmberPalette`,
  `MidnightPalette`, `DaylightPalette`, `PastelBloomPalette`, `NeonNoirPalette`, `AuroraNightPalette`,
  `SoftRainbowPalette`, `BrewerSet2Palette`, `BrewerDark2Palette`, `BrewerBluesPalette`, `BrewerSpectralPalette`) and
  registered in `GRADIENT_PRESETS`/`PALETTE_PRESETS` with stable kebab-case ids, display names, descriptions,
  categories, tags and provenance metadata (origin, source/url, license and modifications for third-party sets).
  `listGradientPresets()`/`listPalettePresets()`, `getGradientPreset()`/`getPalettePreset()` and
  `resolveGradientPreset()`/`resolvePalettePreset()` query the built-ins; lookup checks exact id, case-insensitive id,
  then case-insensitive display name and returns `undefined` when unknown. The mutable `PresetRegistry` class and
  `createDefaultPresetRegistry()` support custom registration and explicit `{ override: true }` id replacement;
  duplicate ids/names throw and override retains original id order (name collisions with another id still throw).
  Registry metadata lives in `presets.ts`; third-party provenance and license notices are also recorded in
  `CREDITS.md`.
- `LayerDefinition` carries `defaults`/`validate` for params, optional `paint: { defaults, validate?, resolve? }` and
  optional `view: { defaults, validate? }`. `resolveLayerParams`, `resolveLayerPaint` and `resolveLayerView` merge
  validated input over layer defaults. Validation is tolerant: validator output is overlaid on the raw input (unknown
  raw keys survive), and a throwing validator falls back to merging raw input over defaults. A paint resolver
  normalizes color-valued fields to `ResolvedColor` ramps
  (stops, 64-entry LUT, `hue`, `opacity`, cache `key`); built-in schemas accept explicit role fields that override a
  `palette` convenience field. The engine defines no global paint token, paint mode/direction unions or `resolvePaint`;
  each layer owns its style names, widths/thicknesses, gradient mapping and color roles.
- `frame.params`, `frame.paint` and `frame.view` are resolved, validated layer-owned config. Reactions override numeric
  leaves per frame: `transform:<x|y|width|height|size|scale|scale.x|scale.y|rotation|opacity>`,
  `effects:<blur|hue|brightness|saturation>`, `paint:<dot.path>` and `param:<dot.path>` (string or
  `{kind, property}` target; numeric-path helpers
  `readNumericPath`/`writeNumericPath`/`parseReactionTarget`). For
  example `paint:foreground.hue` changes a resolved color's hue leaf and triggers `refreshResolvedColors` so ramp
  textures rebuild, refreshed once after all reactions for the layer. A `Reaction` has `target`, optional `mode`,
  optional `compose` and ordered `signals: ReactionSignal[]`: `mode` (`replace|add|multiply`, default `replace`)
  combines the reaction's composed value with the layer's base value once, and `compose` (`add|multiply`, default
  `add`) folds its ordered signal entries' final mapped outputs. Each `ReactionSignal` is a typed `signal: SignalRef`
  plus its own shaping mapping (`input?: [number, number]`, `curve?: SignalCurve`, `output?: [number, number]` pair
  only, `attack`, `release`; optional bounds default `[0, 1]`, curve defaults `DEFAULT_SIGNAL_CURVE` linear) and its
  own persistent `ReactionSignalState` (`envelope` only). Per-signal shaping order is finite raw signal → `input`
  remap/clamp → attack/release follower → `evaluateSignalCurve` → `output` bounds; reversed bounds and zero input
  spans keep their semantics, non-finite bounds fall back (`input` low 0/high 1, `output` low 0/high low) and malformed
  runtime curves normalise to linear. `range`, `to`, scalar `to`, `smoothing`, `threshold` and string/tuple curves
  are retired from runtime types/evaluation (no alias or shim): `migrateSignalMapping` converts old persisted curve
  shapes (`linear`/`exp`/`log` exact, `ease`/`smoothstep` approximations, cubic-bezier tuples adaptive) and
  `range`/`to` → `input`/`output` with versioned `serializeSignalMapping` (version 2 expanded curves); `smoothing` and
  `threshold` are owned by QDD and ignored by Kymo migration. `compose` combines final mapped outputs after `output`;
  `mode` then applies to the target base. Empty `signals` are inert in `Scene` (no target write, no state mutation) and
  pure `resolveReaction` returns the compose identity (`0` for `add`, `1` for `multiply`); duplicate entries are
  allowed and independent. Multiple reactions on one layer compose sequentially in insertion order over the layer's
  base values. `Scene` snapshots the reaction and its signal entries (copying input/output pairs and normalising a
  curve copy), parses the target once at add time, reuses a per-reaction raw-values buffer, and stores one
  `ReactionSignalState` per signal entry; `setReactable` does not exist.
- Signal curves: `src/lib/core/signal-curve.ts` is pure Node-safe model math used by reactions, the editor and icon
  previews. A `SignalCurve` has sorted control points (`points`, endpoint x fixed at `0`/`1`, endpoint and interior
  `y` in `0..1`, up to 64 points with `0.005` minimum x gap) and one geometric curvature per segment (`-1..1`).
  For a segment `(x0,y0)->(x1,y1)` with `u = (x-x0)/(x1-x0)`, `dy = y1-y0`: flat segments (`dy = 0`) stay `y0`;
  otherwise `p = 1/(1-|k|)` capped finite (`10000` at `|k| = 1`), `s = sign(dy)`, `q = k·s`,
  `v = q >= 0 ? 1 - (1-u)^p : u^p`, `y = y0 + dy·v` (clamped `0..1`). Positive curvature bends toward
  `max(y0,y1)` (higher endpoint height), negative toward `min(y0,y1)` (lower), `|k| -> 1` hugs that endpoint height,
  and `+/-k` displacements around the chord are symmetric; segments stay monotone within endpoint y values. `x <= 0`
  returns first point y, `x >= 1` last point y, non-finite x `0`; ≤8-point linear scan then binary search with no
  allocation, LUT or cubic solver in the frame loop (performance budget 1,000 evaluations of a 16-point curve under
  1 ms). `normalizeSignalCurve` sorts/clamps/caps and copies without pinning endpoint y; `signalCurvesEqual`
  compares normalised copies; `normalizeSignalCurveBounds` preserves order/inversion/zero spans with finite fallbacks;
  `buildSignalCurveIconPath` uses actual endpoint y and generates deterministic SVG `d` paths. Legacy name/tuple
  conversion exists only in `migrateSignalMapping`; error tolerances are `0.01` for `ease`/`smoothstep` and `0.002`
  after overshoot clamping for tuples, and legacy migration yields `(0,0)`/`(1,1)` endpoints. `src/lib/core/signal-curve-presets.ts`
  (re-exported by `src/lib/core/presets.ts` for `kymo/presets` and the `kymo` root) holds the frozen
  `SIGNAL_CURVE_PRESETS` catalogue: migrated `linear`, `exp` (`x²`, k=-0.5), `log` (`2x-x²`, k=+0.5), refitted
  `ease`, `smoothstep` plus `step`, `gate`, `steep`, each with `id`, `name`, `description`, frozen `curve`,
  deterministic `iconPath` and `iconViewBox`; `listSignalCurvePresets`/`getSignalCurvePreset` look up presets. There
  is no active preset matching or selection state (hosts build insert-only preset buttons from the data).
- `Transform`: `src/lib/core/transform.ts` owns the anchor-anchored box model. `ANCHORS` is exactly the nine point
  anchors (`topLeft`, `topCenter`, `topRight`, `leftCenter`, `center`, `rightCenter`, `bottomLeft`, `bottomCenter`,
  `bottomRight`; `fill` and full-row/column names removed, unknown runtime anchors fall back to `center`). Placement
  fields are mixed `Length` values (`number` CSS px, `'N%'` or normalized `'Npx'` strings): inward-positive `x`/`y`
  offsets of the layer anchor point from the matching scene reference point (left/centre columns and top/middle rows
  positive right/down; right column and bottom row positive left/up), free-layer `width`/`height` (default `100%` each,
  percent of scene width/height) and locked-dimension square `size` (default `100%`, percent of
  `min(sceneWidth, sceneHeight)`). `anchorPoint`/`anchorSigns` expose fractional references and inward signs; anchor
  selects the scene reference point, layer anchor point and growth direction; there is no centre/offset clamp so
  layers may sit off-canvas; rotation (degrees clockwise) and mirror pivot around the box centre; opacity and blend
  mode (`normal`, `add`, `multiply`, `screen`; unknown values fall back to normal; `overlay` removed) are generic.
  `resolveTransform(transform, sceneSize, { lockedDimensions?, scaleX?, scaleY? })` resolves percent lengths against
  scene axes, clamps dimensions to at least `1` CSS px after transient reaction scale multipliers, drops wrong-mode
  fields (`size` on free, `width`/`height` on locked), and returns `ResolvedTransform` (`anchor`, `x`, `y`, `width`,
  `height`, `centerX`/`centerY`, `rotation`, `mirrorX`/`mirrorY`, `opacity`, `blend`; no `scaleX`/`scaleY`). Derived
  `%` values round to at most 3 decimals; `parseLength`/`formatLength`/`normalizeLength`/`resolveLength`/
  `convertLength`/`switchAnchor` are pure helpers exported from `kymo`. `DEFAULT_TRANSFORM` is `center` anchor, zero
  offsets, `width`/`height: 100%`, rotation 0, no mirror, opacity 1, blend `normal`; `DEFAULT_LOCKED_TRANSFORM` is
  `center`, zero offsets, `size: 100%`. `LayerDefinition.lockedDimensions?: boolean` (default false) marks square-box
  layers; `radial-spectrum` and `goniometer` set it true (inspectable through `LayerRegistry.get`/`list`), normalize to
  `size` only, and resolve square boxes centered by default (same visible circle as the old full box). Reactions
  targeting `transform:x`/`y`/`width`/`height`/`size` preserve the stored field unit and operate numerically in that
  unit (`'10%'` plus add `5` becomes `'15%'`; `100` plus add `10` becomes `110`; replace sets the numeric value in the
  current unit; derived `%` rounded to 3 decimals). Free layers accept `x`/`y`/`width`/`height` plus transient
  `scale`/`scale.x`/`scale.y` multipliers and ignore `size`; locked layers accept `x`/`y`/`size` and only total
  `scale` (ignoring `width`/`height`/`scale.x`/`scale.y`) without throwing; rotation/opacity keep their semantics. `z`
  stays removed and draw order is strict `orderId` order.

## Rendering and layers

- Built-in layer definitions live with their three.js implementations in `src/lib/render/layers` and are registered
  explicitly by `createDefaultRegistry()`; `Scene` requires an explicit registry (`SceneOptions.registry` is required
  by types and the constructor throws if omitted; `<Scene>` supplies `createDefaultRegistry()` by default).
  `LayerRegistry` is the discoverable catalogue (`types()`, `get(type)`, `has(type)`, `list()`) and built-in
  definitions are also exported by name. A definition supplies metadata, `defaults`/`validate`, optional
  `paint`/`view`/`data` schemas, `params` metadata and `create(context)` returning `{object, update, dispose}`.
  `LayerParamMeta` is flat numeric/boolean/string UI metadata (numeric `min`/`max`/`step`, boolean toggle defaults,
  string text/URL defaults such as video `src: ''`, and string `options` arrays marking select/enum controls such
  as text `align`/`verticalAlign` and image `fit`); nested schema objects (such as oscilloscope `trigger`) are
  schema-owned but not represented there. The engine wraps `object` in its transform rig and owns
  opacity/effects/blend and strict `orderId` render order; layers own their geometry, materials, textures and data
  uploads. `OrderId = number` (finite; negative/decimals valid, strings rejected) is exported from core/`kymo`;
  `LayerConfig`/`LayerConfigPatch` carry optional `orderId`, `Scene.addLayer` accepts it, and
  `LayerHandle.setConfig({ orderId })` updates order in place (same value no-op, `undefined` unchanged, invalid runtime
  values ignored and reported once per layer through `onError`/fallback log with the layer id). Omitted on add assigns
  a scene-local registration sequence from `0` never reused after removal; equal orderIds tie-break by ascending
  sequence. `layerIds`, `getOutlines()`/`subscribeOutlines`, `frame()` solve/update/render iteration, renderOrder,
  effect composites, 3D depth, hit-testing and stats all derive from the cached sorted order; hidden layers keep their place
  and skip rendering. There is no public list-permutation reorder method; callers patch per-layer `orderId` or add with
  explicit values. `LayerDefinition.role` and automatic backdrop replacement are retired (legacy runtime `role` is
  dropped; multiple Video/role-tagged layers coexist). All
  four blend modes are pixel-correct: `multiply` and `screen` use `THREE.CustomBlending` with explicit RGB/alpha
  factors on straight-alpha materials, avoiding three's premultiplied `MultiplyBlending` warning while
  `normal`/`add` use three's standard modes.
- Shared render helpers in `src/lib/render/gfx.ts` are opt-in: `createViewTexture`, `createWaveTexture`,
  `createRampTexture` (uploads LUT only when the resolved ramp key changes), `createShaderMaterial`,
  `createFrameUniforms`, `updateFrameUniforms`, `applyBlendMode`, `applyMaterialState`, `disposeObject` and GLSL
  snippets `VERTEX_SHADER`, `RAMP_GLSL`, `DATA_GLSL`, `LINE_GLSL`; `src/lib/render/layers/curve-smoothing.ts` owns the
  pure monotone cubic helpers and `CURVE_GLSL` shared by spectrum, radial-spectrum and oscilloscope. There is no
  monolithic paint material/GLSL blob.
- Built-ins:
    - `video` (type `video`, name `Video`, cost `medium`, anchor metadata `center`; hidden muted looping
      `<video>` → `VideoTexture` or animated procedural gradient fallback; ripple/speed/strength/source params;
      paint gradient/tint; an ordinary ordered layer with no backdrop role or special treatment, so it and multiple
      videos follow the same `orderId`/component-position rules as every layer). `src` is an
      optional editable video-only URL (metadata `{ label: 'Video URL', default: '' }`); validation trims strings and maps omitted,
      blank and non-string input to `''`, which renders the procedural gradient. Video load errors (malformed URL,
      unsupported media, network/CORS) disable the video, keep the gradient fallback and report once through
      `context.onError` (or `console.error` when no reporter is wired); texture uploads use
      `requestVideoFrameCallback` when available with a per-frame `readyState >= 2` fallback.
    - `image` (type `image`, name `Image`, cost `low`, point-anchor metadata including `center`/corners; async URL image on a transformed
      plane; params `src` optional trimmed URL, `fit` `cover` default/`contain`/`fill`/`none`, `radius` `0..512`,
      `opacity` `0..1`, `borderWidth` `0..100`, `shadowBlur` `0..100`, `shadowOffsetX`/`shadowOffsetY` `-100..100`;
      paint `borderColor`/`shadowColor` ramps with palette roles; pure fit math in `src/lib/render/layers/image-fit.ts`;
      shader draws aspect-preserving fit clipping, rounded-corner mask, inside border and outside drop shadow on a
      shadow-padded quad; empty `src` renders transparent without creating an image or error, stale loads cancel,
      textures/loaded images are disposed on source change/dispose, crossOrigin is `anonymous` for non-`data:`/`blob:`
      URLs, and load failures report once through the layer error path; no spectral request/view).
    - `spectrum` (spectral data view; styles `fill`, `line`, `ghost`, `bars`; `fill` draws a genuine solid fill
      below the curve plus a full-opacity line, `ghost` a faint 35% fill with a 90% line, `line` a stroke only, and
      `bars` one vertical bar per band with an 18% gap ignoring `thickness`; curve styles smooth band values with the
      shared monotone cubic (Fritsch-Carlson) helper in `src/lib/render/layers/curve-smoothing.ts` and shader
      `CURVE_GLSL`, preserving knots/extrema without overshoot; peaks; optional cached high-DPI scale grid drawn in an
      inset plot rectangle with log-frequency major/minor ticks, compact frequency labels, dB lines/labels at
      configurable step on both/left/right sides, responsive label thinning; spectrum data is drawn into the same
      plot rectangle; grid colors/visibility/minor opacity/db step come from paint; legacy `style: 'smooth'`
      validates as `fill`).
    - `radial-spectrum` (spectral view; stereo split left/right halves plus mix around a circle; styles `fill`,
      `line`, `ghost`, `bars`; curve styles use the shared monotone cubic smoothing and draw a genuine solid fill /
      line / 35% ghost fill, with `thickness` as stroke width; `bars` draws constant-width radial strokes of
      `thickness` CSS px inside each band slot, capped to keep the 18% angular gap, and ignores `restingRing`;
      radius/mirror/gain params; left/right channel levels and colour ramps blend across a smoothstep angular band
      near the top/bottom joins to a shared 50/50 seam midpoint while stereo separation stays intact away from the
      seam, with pure angular/seam/bar helpers in `src/lib/render/layers/radial-helpers.ts` matching the shader;
      `lockedDimensions: true` square transform sizing (default centered `size: 100%`); optional `cover` image URL rendered as a textured mesh clipped to the same clamped inner radius, centre-cropped
      aspect-preserving cover fit, beneath traces/ring, follows layer transform/effects; async image texture lifecycle
      disposes stale loads/textures and reports errors through the layer error path; resting-ring paint is drawn only
      in curve modes; legacy `style: 'smooth'` validates as `fill` and a legacy `arrangement` key is dropped).
    - `oscilloscope` (no spectral view; raw time-domain snapshot or zero-crossing trigger lock via `triggerWindow`
      from `src/lib/core/trigger.ts`; default rising/falling crossing search with hysteresis/noise gate/level and
      configurable horizontal trigger position, `off` free-running mode, centred raw fallback when no crossing
      qualifies; styles `fill`, `line`, `ghost` all trace a shared monotone cubic curve through the waveform so knots
      and extrema are preserved without overshoot; `fill` draws a genuine solid fill between the zero line and curve
      plus the trace line, `ghost` a 95% line with 25% fill, `line` the stroke only; legacy `style: 'smooth'`
      validates as `line`; paint color/zero-line styling; params metadata exposes flat `gain` and `windowSeconds`;
      nested `trigger` fields stay schema-owned and absent from `LayerParamMeta`).
    - `lookahead-waveform` (multi-resolution peak tiers; continuous peak-envelope resampling through
      `fillPeakWindow` in `src/lib/render/layers/lookahead-resample.ts` using bucket-center linear interpolation and
      edge fades, not nearest-bucket snapping; BPM grid, onset markers and playhead; shader anti-aliasing uses
      pixel-aware derivatives and bars aggregate envelope samples; paint style/color/grid/onsets/playhead/baseline).
      Peak tier choice `low`/`high`/`auto`/positive number treats `auto` as an alias for `high` (highest-resolution
      tier); `playheadFraction` validates `0..1` but effective rendering clamps it to `0..0.95`.
    - `psyscope` (beat-locked fixed-coordinate sweep from pre-analysis BPM/offset using pure `beat-lock.ts` planning
      and `waveformWindow` absolute cycle segments; current cycle draws in place and persists the previous trace in
      the not-yet-overwritten region until overwritten, without clearing at natural cycle boundaries; seek/discontinuity
      and config changes reset; pause freezes; optional `off`/`16ths` (4 per beat)/`triplets` (3 per beat) fixed grid;
      no BPM or a cycle longer than ring history falls back to the rolling seconds window without beat grid; channels
      left/right/mix and separate color/gradient paint roles; styles `fill`, `smooth`, `line`, `ghost`, where `fill`
      and `smooth` are compatibility aliases with identical rendering).
    - `goniometer` (`lockedDimensions: true` square transform sizing; stereo vectorscope point cloud/curve from left/right `waveformWindow` samples mapped with
      `stereoGoniometerPoint`; ring/axes/diagonals/points/curve from paint; no correlation/width/balance meters;
      own `windowSeconds`/`points` view and `radius` param).
    - `spatial-meters` (independent correlation/width/balance meter layer reading analyzer signals `stereoCorrelation`,
      `width`, `balance`; no spectral view; cached high-DPI canvas labels with placement/format options; paint
      background/track/fill/labels, inset and thickness; own show flags in params).
    - `level` (no spectral or waveform view; reads the analyzer `energy` signal, optionally bounded by `minHz`/`maxHz`
      in the default signal view, with `gain` and exponential `smoothing` follower in pure `level-helpers.ts`; renders
      a `horizontal` left-to-right or `vertical` bottom-to-top anti-aliased shader meter with optional flat track and
      fill gradient sampled along the fill axis; silent/non-finite input clamps to zero and draws only the track).
    - `shape` (no spectral view or analyzer data; data-free anti-aliased rectangle with clamped `cornerRadius` CSS px
      or inscribed ellipse rendered by a signed-distance shader quad with fill gradient sampled left-to-right; pure
      `clampShapeCornerRadius` in `shape-helpers.ts`; intended for transform/reaction composition).
    - `text` (type `text`, cost `low`, no spectral view or data request; user-supplied `params.text` or
      `placeholder` rendered as a white glyph mask in a cached high-DPI `CanvasTexture` on a unit quad, tinted by the
      resolved `paint.foreground` ramp mapped left-to-right across the box with `paint.opacity` multiplying glyph and
      transform alpha; params cover `text`, `placeholder`, `fontFamily`, `fontSize`, `fontWeight`, `lineHeight`,
      `letterSpacing`, `maxWidth`, horizontal `align` and `verticalAlign`; pure wrapping/layout helpers in
      `src/lib/render/layers/text-layout.ts` preserve explicit newlines, wrap words inside the centered `maxWidth`
      fraction, split overlong words between codepoints and position lines; canvas/DPR/typography/content changes
      redraw in place on the same texture while paint changes only update the ramp; both blank text and placeholder
      hide the mesh, and all owned resources are disposed).
- Effects: per-layer `blur` (CSS px, clamped `0..100`, default `0`), `hue` (degrees, default `0`), `brightness`
  (additive RGB offset, clamped `-1..1`, default `0`) and `saturation` (Rec.709 luma-mix multiplier, clamped `0..2`,
  default `1`; `0` grayscale, `1` identity, `2` double). Any non-identity value past the `0.001` activation threshold
  (`|brightness| > 0.001` or `|saturation - 1| > 0.001`) uses a lazy per-layer render target rendered with the same
  camera/rig and a composite shader: 9-tap blur, un-premultiply, hue rotation, saturation (`mix(vec3(luma), rgb,
uSaturation)`), additive brightness (`rgb += vec3(uBrightness)`), opacity/blend and final clamp. Inactive layers
  render directly; effect targets/materials are lazily allocated and retained for reuse while the layer lives, then
  disposed on layer removal or scene disposal. Text/grids/labels use cached high-DPI `CanvasTexture`s keyed on size,
  config and resolved paint color keys; dynamic data uses `DataTexture`s and shaders; tick/layout helpers are pure
  (`ticks.ts`, `grid.ts`).
- Lifecycle: `ResizeObserver` + DPR sizing, one rAF loop, per-layer error isolation (`context.onError`/scene
  callback), `webglcontextlost` pausing and restore handling, and `dispose()` which explicitly releases layer
  resources and calls `renderer.forceContextLoss()`. `Scene.resize()` reuses the existing renderer and canvas,
  skips no-op notifications when CSS size and DPR are unchanged, and synchronously redraws the last frame timestamp
  after a size/DPR change resets the drawing buffer, so resizing (such as an animating application sidebar) never
  presents a blank/cleared frame and stopped scenes keep their last visual.
- Outlines and debug telemetry: `LayerConfig.outline?: boolean | OutlineOptions` (`LayerConfigPatch` too) is
  normalized by `normalizeOutline` in `src/lib/core/outline.ts` (`false`/omitted off; `true` defaults `solid`,
  `2` CSS px, `#f4f6ff`; object overrides `color` via `resolveColor` with gradient midpoint sampling,
  `thickness` clamped `1..16`, `style` `solid`/`dotted`/`corners` and `resizeCursor?: boolean` default `false`;
  `undefined` updates leave it unchanged, `false` clears, objects replace with omitted fields using defaults).
  `Scene.getOutlines()` and `Scene.subscribeOutlines(listener)` expose per-frame resolved geometry
  (`LayerOutlineGeometry`: optional `scope` `'layer'` default or `'scene'`, source `layerId`/`type`, resolved 2D box
  fields center/width/height/rotation, projected TL/TR/BR/BL `corners`, style, thickness, color, `resizeCursor`) for
  visible layers only; corners are the rotated box in flat mode and are projected through the current camera at the
  layer's depth in 3D (the snapshot key includes corners and scope, so orbit/zoom/resize/3D toggle emit updates).
  In 3D only, one muted `scope: 'scene'` entry per visible outlined layer is appended after all layer entries (same
  `layerId`/source order, corners `(0,0),(W,0),(W,H),(0,H)` as the axis-aligned scene frame in scene CSS px,
  center/width/height of the scene, rotation `0`, same `style`/`thickness`/dash treatment, color muted by
  `muteOutlineColor` to half-luminance desaturation and 40% alpha, `resizeCursor: false`); flat mode, hidden layers
  and layers without an outline emit none. `Scene` tracks an active outline count so idle frames do no overlay work
  and listeners fire only when the snapshot changes (immediate initial snapshot plus updates, including removal).
  `Scene` itself renders no DOM; `<Scene>` in `src/lib/svelte/Scene.svelte` renders the canvas, inert hidden
  per-layer anchors, the non-interactive `aria-hidden` SVG overlay (`pointer-events: none`, above canvas and below
  debug; visible in flat and 3D) using pure `buildOutlinePrimitive(s)` absolute-coordinate paths in
  `src/lib/core/outline.ts` (`outlineBoxCorners`, `outlineSceneCorners`, `outlineQuadPath`, `outlineQuadCornersPath`
  for solid/dotted quads and edge-aligned four L brackets, `outlineDashArray`, round-capped dotted dash,
  `muteOutlineColor`, `SCENE_OUTLINE_ALPHA_FACTOR`/`SCENE_OUTLINE_MUTE_RATIO`) with no per-path transform; paths
  expose `data-outline-scope` (`layer`/`scene`, keyed by scope+layerId) and scene-bound paths only exist while 3D is
  active (debug 3D toggle on, panel expanded, or manual `view3d.enabled`). The `<Scene debug>` panel
  (`debug?: boolean | DebugOptions`) polls `Scene.getStats()` at 4 Hz (`DEBUG_REFRESH_MS = 250`, timer disposed
  with the panel/scene) and formats `fps`, `frameMs`, `renderer`, `layerCount`, `drawCalls`, `triangles`,
  `textures`, `geometries`, `resolution`, `dpr` and `frames`, with `'—'` placeholders, two-column grid rows,
  and collapse state. The `.kymo-debug-header` holds a `.kymo-debug-toggle` button wrapping `.kymo-debug-title`
  ("Debug") and `.kymo-debug-caret` that fills the titlebar and toggles collapse by click or keyboard
  (`aria-expanded`, `aria-label` Collapse/Expand debug panel); separate `.kymo-debug-corner` buttons
  (`aria-pressed`) in `.kymo-debug-corners` render only while expanded, and the selected corner is preserved
  across collapse/expand. Collapsed `[data-collapsed='true']` is a compact ghost strip (`min-width: 0`, transparent
  background, no border/box-shadow/backdrop-filter, text-shadow legibility) still positioned by corner + offsets.
  Expanded defaults are `--kymo-debug-bg: rgba(8, 10, 20, 0.32)`, `--kymo-debug-border:
rgba(255, 255, 255, 0.14)` and `box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24)`. `corner` (`topRight` default),
  `collapsed` (`false` default) and `layers3D` (`true` default; non-boolean -> `true`) seed panel state; runtime
  collapse/corner changes persist while mounted across reactive `rows`/`style`/`class` options, and toggling
  `debug={false}` unmounts/reseeds the panel. Expanded controls hold `.kymo-debug-layers` (`aria-label`/`title`
  `3D layers view`, `aria-pressed`) only when `layers3D` is true; `DebugPanel.svelte` owns no 3D state/persistence.
  `<Scene>` owns the 3D button state seeded from an explicit `view3d` enabled boolean/value, otherwise defensive
  `readDebugLayers3D()`/`writeDebugLayers3D()` under `DEBUG_LAYERS_3D_STORAGE_KEY = 'kymo.debug.layers3d'` (in-memory
  fallback; first open off). Debug-button mode A (`debug` set and `layers3D: true`): the button toggles/persists 3D
  and effective 3D is button-on && panel-open (mounted && expanded), so collapsing/debug-off/unmount disables 3D
  without clearing storage, expanding/re-enabling restores it, and outlines remain visible. Manual mode B (`debug`
  absent/false or `layers3D: false`): no button, and the `<Scene view3d>` prop's own `enabled` state (default off)
  controls 3D independent of panel mount/collapse without storage; reactive prop changes apply config while
  unrelated rerenders keep runtime orbit/zoom (equality-guarded prop config snapshots).
- 3D view and pointer picking: `src/lib/render/view3d.ts` owns constants/types/normalizers (`VIEW3D_*`: default
  enabled `false`, yaw `-20` camera-left, pitch `28`, zoom `1` clamped `0.25..4`, pitch `-85..85`, yaw wrapped
  `(-180,180]`, `rotate`/`zoomControl` default `true`; `rotateButton` accepts one `View3DRotateButton` or an array of
  combos and normalizes to a non-empty array defaulting `['left']` with invalid entries dropped; combo vocabulary is
  base buttons `left`/`middle`/`right` (DOM 0/1/2) plus `shift_left`/`ctrl_left`/`alt_left` and matching middle/right
  variants; matching requires the DOM button and exact shift/ctrl/alt set with meta ignored; helpers
  `normalizeRotateButtons`, `parseView3DRotateButton`, `rotateButtonToDomButton`, `rotateButtonMatchesEvent`,
  `view3DMatchesRotateButton`, `rotateModifiersActive`, `rotateButtonListsEqual`) and pure geometry helpers
  (`pointInConvexQuad`, `quadLocalCoordinates`, `view3DCameraDirection`).
  `SceneOptions.view3D` defaults flat; `Scene.view3D` returns a snapshot of `ResolvedView3D`, `setView3D(input)`
  normalizes over defaults (ending an active orbit drag when disabled, rotate off, or the rotateButton array changes
  content), `rotateView(dyaw,dpitch)` wraps/clamps, and `zoomView(factor)` clamps. 3D tilts/refits the orthographic
  camera from yaw/pitch with zoom scaling bounds around the center, offsets visible rigs/effect composites in world z
  by sorted visible index (`spacing = min(0.24 * min(W,H), 1.1 * min(W,H) / (count - 1))` around 0) while keeping
  strict render order, and restores the exact flat camera and `z = 0` when disabled (pixel-identical). The engine
  owns canvas pointer/wheel listeners (removed on dispose): drag orbit on a matching mouse rotate combo (`0.3` deg/px,
  pointer capture, `grabbing` cursor, `preventDefault`; touch/pen never start camera orbit), wheel zoom
  (`exp(-deltaY * 0.0015)`, preventDefault only when enabled with `zoomControl`) and `touch-action: none` while
  enabled with controls (restored otherwise). Cursor precedence (highest first): active orbit drag `grabbing`; 3D
  rotate hover grab (configured modifier combo held over the scene, or persistent `grab` when config includes
  unmodified `left`); resize cursor over the topmost hovered layer whose outline has `resizeCursor: true`; else
  existing flat `default` / 3D `zoom-in` (when zoomControl) / `default`. `Scene.hitTestAll(x,y)` returns every
  visible layer whose projected box quad contains scene CSS `(x,y)` ordered topmost first (reverse draw order, ties
  by higher registration sequence; hidden excluded), with `LayerHit` `{ id, type, orderId, corners, localX, localY,
u, v, width, height }`; `hitTest(x,y)` returns the topmost hit or `null`. `Scene.subscribeLayerPointer(listener)`
  emits `LayerPointerEvent` (`type`, `layer`, `hits`, scene `x`/`y`, native client/pointer/modifier fields and
  `originalEvent`) for `pointerdown`/`move`/`up`/`enter`/`leave` in both flat and 3D including misses
  (`layer: null`, `hits: []`); `pointercancel` maps to `pointerup`; hover identity transitions emit `pointerleave`
  before `pointerenter` with current pointer state; canvas `pointerleave` clears hover. `<Scene>` forwards
  `onlayerpointerdown`/`move`/`up`/`enter`/`leave` callback props through one subscription. `.kymo-scene` carries
  `data-debug-3d="true|false"` for the effective 3D state.
- Layer manipulation seam: pure Node-safe helpers in `src/lib/core/manipulation.ts` (exported from `kymo` and
  `kymo/svelte`) own hit-region classification (`classifyHitRegion`/`hitRegionFromHit`; 8 CSS px perpendicular edge
  bands, 12 CSS px corner zones, corners beat edges, tiny/degenerate/edge-on quads fall back to body and
  `enabled: false` forces body), resize cursor mapping (`hitRegionCursor`; nearest `ew`/`ns`/`nwse`/`nesw` through
  rotation/3D projection), move/resize placement proposals (`proposeMove`/`proposeResize` plus guide-returning
  `proposeMoveWithGuides`/`proposeResizeWithGuides`; flat and 3D inverse projected affine basis, local axes through
  rotation, unit-preserving px/% writes, min 1 CSS px), pivot-relative resize per axis (left-column anchors: LEFT
  changes x with opposite end fixed, RIGHT leaves x unchanged; right-column anchors: RIGHT changes x with start fixed,
  LEFT leaves x unchanged; centre-column: x never changes, both edges mirror around the fixed horizontal centre,
  width delta = 2 * local pointer delta; top-row: TOP changes y with bottom fixed, BOTTOM leaves y unchanged;
  bottom-row: BOTTOM changes y with top fixed, TOP leaves y unchanged; middle-row: y never changes, top/bottom mirror,
  height delta = 2 * delta; locked squares derive size candidates per dragged axis doubling on centre-column/row axes
  and single on outer axes, corners take the larger candidate, perpendicular positioning follows the anchor pivot,
  min 1px and square preserved), soft scene start/centre/end-line snapping (`snapProposedBox` /
  `snapProposedBoxWithGuides`; targets `0`, `size / 2`, `size` per axis, ~8 CSS px default tolerance converted through
  projection in 3D, never clamps, no suspend modifier; move snapping aligns box start/end to scene start/end and box
  start/centre/end to scene centre; resize snapping aligns dragged edges to all three targets using the pivot rule
  with outer anchors fixing opposite edges, centre anchors width/height = 2 * signed pivot-to-target distance and
  locked squares deriving size/position per pivot rule; only actually aligned lines emit guides), `SnapGuide`
  (`{ axis: 'x' | 'y', position, target: 'edgeStart' | 'center' | 'edgeEnd', source: 'start' | 'center' | 'end' }`)
  and `SnapProposalResult` (`{ box, guides }`) types, and box helpers (`boxFromTransform`, `normalizeProposedBox`,
  `resolveProposedBox`, `applyProposedBox`, `isLockedProposedBox`, constants `LAYER_INTERACTION_SLOP` `5`,
  `SCENE_SNAP_TOLERANCE` `8`, `RESIZE_EDGE_BAND` `8`, `RESIZE_CORNER_SIZE` `12`, `MIN_BOX_SIZE` `1`; plain helpers keep
  `ProposedBox` return compatibility). `Scene.subscribeLayerMove(listener)` and
  `Scene.subscribeLayerResize(listener)` (plus `<Scene onlayermove onlayerresize>` callback props); a gesture is armed
  only when a matching listener is wired and a primary press hits a layer (body -> move, resize region on an outline
  with `resizeCursor: true` -> resize; layers without `resizeCursor` classify every hit as body). After 5 CSS px
  Euclidean slop the engine captures the pointer and emits `LayerInteractionEvent` `{ kind, phase: start|change|end|cancel,
layerId, region, pointerId, pointerType, x, y, hit (press LayerHit snapshot), start, box, guides, locked }` where
  `start`/`box` are `ProposedBox` unions (`anchor`/`x`/`y`/`width`/`height` free or `anchor`/`x`/`y`/`size` locked)
  with snapping and preserved units and `guides` is `SnapGuide[]` (`start`/`change`/`end` carry that proposal's
  guides, `cancel` keeps the last known guides, `[]` when none). A single active pointer owns the gesture (second
  pointers are ignored, including camera claim); clicks within slop emit no interactions; `cancel` fires on
  pointercancel, lostpointercapture, Escape, layer removal or scene disposal; presses matching a camera rotate combo
  are claimed by the camera and emit no layer events. The engine never mutates or reverts transforms (consumer owns
  commit/cancel restore), and raw pointer events keep firing unchanged.

## Svelte and demos

- `Scene.svelte` creates/disposes the render `Scene` in an effect and provides a reactive context (`scene` getter,
  `analyzer`, `useKymoScene`, `useKymoAnalyzer`). Its `preAnalysis` effect reads both `preAnalysis` and reactive
  `analyzer`: a defined pre-analysis override re-applies on analyzer swaps, `null` clears it, and `undefined` leaves
  the analyzer's existing value untouched. `<Scene>` also owns one internal `LayerOrderRegistry`
  (`src/lib/svelte/layer-order.svelte.ts`) provided via internal context, independent of render-`Scene` rebuilds and
  isolated per Scene instance; it attaches a client-only `MutationObserver` (`childList`, `subtree`) to the scene root
  and coalesces document-order reconciliation into a microtask, sorting registered anchors with
  `compareDocumentPosition` and assigning reactive position indices `0..n-1`. Every `<Layer>` (all typed wrappers
  delegate to it) emits one inert hidden `<span class="kymo-layer-anchor" hidden aria-hidden="true">` alongside its
  children; the component instance owns a stable token/anchor, registers it on mount and unregisters on destroy, and
  uses a dedicated equality-guarded effect to send changed effective order through `LayerHandle.setConfig({ orderId })`.
  `Layer.svelte` registers a layer only when the stable `(scene, type, id)` keys change (equality-guarded so
  descriptor/spread prop recomputation, keyed moves, same-id type swaps or order changes cannot tear down/re-add it or
  alter list order; it reads order untracked at registration), pushes all reactive config/descriptor updates through
  `LayerHandle.setConfig` in place, disposes only on unmount/key change, and provides a layer context to children.
  Optional `orderId` prop on `<Layer>` and every wrapper overrides position reactively (effective `orderId` = explicit
  prop if given else position index; mixed values sort by `(effectiveOrderId, registrationSequence)`, recommend one
  ownership model per scene). Keyed component order is draw order (first child = bottom-most = first rack row), with
  no host sync or remounts needed; wrappers inside components/snippets, nested/multiple scenes and out-of-order
  mount/unmount work by anchors, and SSR emits inert anchors without touching DOM globals. `Scene` itself renders no
  DOM. `<Scene>` adds `onlayermove`/`onlayerresize` callback props that subscribe the engine streams only while
  provided (no tracking/capture without a handler), and `<Scene view3d>` accepts single or array rotate combos with
  content-equal array comparison preserving runtime orbit/zoom on unrelated rerenders. Reactive config props are uniform: `undefined`/omitted leaves
  the current value unchanged on updates (and uses defaults or inherits analyzer pre-analysis on creation); `{}` for
  `view`/`params`/`paint`/`transform`/`effects` resets to defaults; `preAnalysis={null}` disables the layer override,
  and returning it to `undefined` after an override does not restore analyzer inheritance (rebuild the layer).
  `Reaction.svelte` targets its parent layer or an explicit `layer` id, accepts a string path or `{ kind, property }`
  object `ReactionTarget`, and combines an optional `signals` array prop with child `<Signal>` components
  (`Signal.svelte`, exported from `kymo/svelte`) into one ordered core reaction: prop entries first in array order,
  then mounted child entries in registration order. `mode` and `compose` are reaction-level (no flat `signal` or
  mapping props on `<Reaction>`); `<Signal>` mirrors one entry's `signal` plus shaping props (`input`, `curve`,
  optional `output` pair default `[0, 1]`, `attack`, `release`) and has no `mode`/`compose`/`id`/`children`.
  `<Signal>` registers a stable token with the nearest
  `<Reaction>` through the reaction context, updates its entry in place on prop changes, and throws
  `<Signal> must be used inside <Reaction>` outside one. Neither component emits a DOM wrapper (`<Reaction>` renders
  its children snippet); child registration is client-side effect-driven and SSR-safe. Any change to reaction props,
  the `signals` array/entries or a child `<Signal>` entry tears down and re-adds the reaction, resetting all
  per-signal follower `envelope` state; arrays and entries are immutable registration snapshots (replace
  them instead of mutating), prop entries precede child entries, reordering mounted keyed children preserves
  registration order, and initial child registration settles before any reaction is added so a partial/empty
  reaction never writes targets. Empty or omitted signals with no children are allowed and inert; teardown
  unregisters children safely without leaks. Core primitives and helpers stay at the root of `src/lib/svelte/`; the
  twelve built-in layer wrappers live in `src/lib/svelte/layers/` with a local
  `index.ts` barrel. Thin wrappers type their `params`/`paint`/`view` props from each layer definition and pass them
  through to `<Layer type="...">`; layers without view options omit the `view` prop. `Video`'s, `Image`'s and
  `Text`'s `src`/`text` props override their `params` fields only when explicitly provided (including explicit `''`
  to clear; omitted leaves the param intact).
- `WaveformSeeker.svelte` is a standalone controlled seeker exported from `kymo/svelte`: props `peaks`
  (normalized amplitudes), `duration`, `position`, `buffered`, `bufferedMode` (`WaveformBufferedMode = 'none' |
'line' | 'region' | 'waveform'`, default `'waveform'`), `disabled`, `label`, required `onseek`, optional
  `playedGradient` (`ColorInput`) and `paint` (`WaveformSeekerPaint` with `wave`/`played`/`buffered`/`track`
  `ColorInput` fields plus optional `palette` role fallbacks), `class` and `style`. Pure helpers in `src/lib/svelte/waveform.ts` normalize/bucket peaks, build the
  mirrored SVG path, resolve paint inputs through the core OKLCh ramp into sampled gradient stops/CSS, resolve
  buffered mode presentation/segments and brighten the buffered waveform tier, and convert
  pointer/time fractions, resolve keyboard targets, throttle drag seeks and format clocks. It renders a `role="slider"`
  with pointer click/drag and keyboard seeking, time readouts, hover time, a fallback bar when peaks are absent, and
  SVG `<linearGradient>`/CSS gradient paint for supplied `ColorInput` gradients (solid colors and omitted paint fields
  fall back to `--kymo-waveform-*` CSS custom properties). Buffered display defaults to `'waveform'` (muted/slightly
  brighter buffered-only/played waveform tiers with no full-height block and a brightened fallback-bar segment;
  `'line'` is a thin ~2px edge marker at the buffered position, `'region'` the full-height shaded band, and `'none'`
  renders nothing; the fallback bar honors all four modes). It has no audio-element, analyzer or icon dependency.
- `CurveEditor.svelte` is a compact controlled editor exported from `kymo/svelte` (pure interaction math in
  `src/lib/svelte/curve-editor.ts`): props `curve` (required `SignalCurve`), `bounds` (default identity; editor sorts
  incoming pairs ascending `low <= high` while core `normalizeSignalCurveBounds` still preserves inversion),
  `editableBounds` (default false; requires `onboundschange` or falls back display-only), `editableEndpoints`
  (default true; endpoint y editable by vertical drag/keyboard with x pinned, endpoints still undeletable), `aspectRatio`
  (positive number or ratio string, default `1 / 1`, applied as `--kymo-curve-aspect-ratio`), `disabled`, `showGrid`
  (default true), `label` (`'Signal curve'`), `description`, `class`, `style`, required `onchange` and optional
  `onboundschange`. It renders only the plot and its bottom X input ruler and right Y output ruler (no title, preset
  row, probe or extra chrome); double-click empty adds a point (64 cap ignored/announced), double-click an interior
  point deletes it (locked/fixed endpoints ignored/announced), single click never adds, point drag moves with `move`
  cursor, editable endpoint drag moves y (`ns-resize`), bend-handle drag changes segment curvature with `ns-resize`
  using the symmetric inverse (handle at midpoint x and evaluated curve midpoint y; up/down bends symmetric, extremes
  reach max/min endpoint height), Shift snaps point x/y, endpoint y and bend pointer height to the `0.25` grid and
  bounds drag to quarter gesture-start span steps, and Escape restores gesture-start curve/bounds. Equal bounds drag
  apart using a fallback span of `max(1, |low|, |high|)` so low can drag down and high can drag up; keyboard steps
  on equal bounds move by the minimum span. Bounds edit inside
  ruler endpoint fields when enabled (click selects all, Enter commits and blurs the field once without
  double-commit, blur commits, invalid text reverts and announces,
  arrows step 1%/10%, vertical drag for both X and Y `ns-resize` scrubs with up increasing and down decreasing,
  ascending `low <= high` and minimum span enforced with no zero spans emitted; Y ruler is 36px so 3+ digit labels
  fit, top=high/bottom=low). The `.kymo-curve-crosshair` marker and its `::before`/`::after` arms are
  `pointer-events: none` (clicks and drags pass through to plot hit-testing at the centre and arm tips) and muted
  via `--kymo-curve-crosshair`/`--kymo-curve-crosshair-opacity` (default `0.45`). Keyboard/a11y model: focusable plot
  `role="group"` with crosshair moved by arrows and
  Enter/Space inserting, points/endpoints `role="button"` (endpoints `aria-roledescription="curve endpoint"`),
  segment controls `role="slider"` with `aria-valuetext` (`bowed up`/`bowed down`/`straight`), bounds inputs
  labelled `Input low`/`Input high`/`Output low`/`Output high`, `aria-live="polite"` `.kymo-curve-live`
  announcements and visible `:focus-visible` outlines; tab order plot → points → segments → bounds. Controlled drag
  drafts render immediately and emit live; on release drafts wait for parent props and discard if the parent does not
  update. Styling uses `.kymo-curve-*` classes,
  `data-disabled`/`data-editable-bounds`/`data-editable-endpoints`/`data-editable-endpoint`/`data-fixed`/`data-active`
  attributes and `--kymo-curve-*` CSS variables (compact defaults: `--kymo-curve-x-ruler-size`/`--kymo-curve-ruler-size`
  18px, `--kymo-curve-y-ruler-size` 36px, 10px labels, 4px padding/gap, `--kymo-curve-aspect-ratio` default `1 / 1`
  with non-square 3/2 layout, 96px minimum inline plot size, `--kymo-curve-crosshair-opacity` `0.45`); no icon package
  or external font is imported.
- `CurvePreview.svelte` renders any `SignalCurve` as an inline SVG stroke path using `buildSignalCurveIconPath`,
  mirroring Lucide icon props (`curve`, `size` default 24, `color` `'currentColor'`, `strokeWidth` 2,
  `absoluteStrokeWidth` scaling by `24 / size`, forwarded SVG attributes, `class`/`style` and decorative
  `aria-hidden="true"` unless accessibility props are supplied; explicit `aria-hidden` wins; SSR-safe, no CSS or icon
  package needed). Hosts loop `SIGNAL_CURVE_PRESETS`/`listSignalCurvePresets()`, render `<CurvePreview
curve={preset.curve} />` in their own buttons and insert `preset.curve` on click; no preset matching or active
  highlight state exists.
- `useMediaAnalyzer(media, options)` is a `.svelte.ts` rune module implementing the local `MaybeGetter<T>` getter
  convention without `runed`: it accepts static values or getters, read inside effects so reactive inputs stay
  tracked. Creation-time inputs (`media`, `context`, `clock`) rebuild/dispose the analyzer; `fftSize`,
  `waveformHistorySeconds` and `preAnalysis` update it in place. It returns reactive `analyzer`/`error` getters. The
  library ships no element-owning analyzer wrapper; applications own their media element and pass it (or a getter) to
  `useMediaAnalyzer`.
- Demo routes: `/` overview, `/spectrum`, `/radial`, `/oscilloscope`, `/fullscreen`, `/text`, `/image`, `/waveform`,
  `/psyscope`, `/spatial`, `/level`, `/manipulation`, `/curve`. The `/curve` route demonstrates the compact
  `CurveEditor` with editable-bounds toggle, insert-only preset previews and a live mapping readout. The
  `/manipulation` route demonstrates flat and 3D layer
  move/resize through `onlayermove`/`onlayerresize` writing proposed boxes back into reactive transforms (with Escape
  cancel restore), pivot-relative resize, selected-outline `resizeCursor` hover cursors, scene start/centre/end-line
  snapping with active guide lines positioned from `event.guides` and an event guide readout, muted 3D scene-bounds
  outlines, anchor switching, a locked-dimension `RadialSpectrum` resized by square `size`, 3D orbit combos
  (`middle+shift_left` array default) with camera-claim suppression, modifier grab cursor and live readouts; `/level`
  keeps its debug/outline/order/3D controls with the updated rotate-combo selector (including `middle+shift_left`).
  The spectrum/radial/oscilloscope routes expose reactive style and thickness
  controls (no removed `smooth`/`arrangement` controls; radial also offers band count for inspecting gapped bars).
  The `/text` route shows gradient, palette and energy-reacted text layers, `/image` shows rounded,
  shadowed image samples and `/level` shows level/shape primitives plus the `<Scene debug>` panel, an outline demo
  (solid shape, dotted horizontal level, runtime-controlled corners/solid/dotted vertical level with toggle, style
  select, visibility and debug on/off/offset/row controls) and two overlapping shapes swapped by reordering their
  keyed components plus 3D rotate/zoom/rotate-button/reset controls and view/pointer readouts, with stable
  `data-testid` hooks; the debug panel's 3D layers toggle, projected outlines in 3D and pointer callbacks are wired
  through the real component route. The root layout
  (`src/routes/+layout.svelte`) is a responsive app shell with a sidebar containing the brand, the
  `<nav aria-label="Demos">` links (active state from `$app/state` `page.url.pathname` with `aria-current="page"`) and
  a sticky player at the bottom of the sidebar, plus a bounded scrollable `<main>` content area. The player
  (`src/routes/DemoPlayer.svelte`) owns controls for the single hidden `<audio preload="auto">` element (no native
  controls): a selector for all four tracks in `static/tracks/` (metadata via `DEMO_TRACKS` with base-aware `asset()`
  URLs; see [CREDITS.md](../CREDITS.md)) plus an `Open local file…` option backed by a hidden `audio/*` input,
  `WaveformSeeker` fed by `preAnalysis.waveform` in its default `'waveform'` buffered mode, previous/play-pause/next
  transport wrapping at the ends, and a volume icon button that toggles mute plus a slider expanded on hover/focus
  and visible on coarse pointers; mute preserves the previous volume. The `/waveform` route shows a four-mode
  `WaveformSeeker` showcase. Demo chrome imports
  icons per-icon from `@lucide/svelte` as a dev dependency (see
  [conventions/lucide-svelte.md](conventions/lucide-svelte.md)); the library bundle has no icon dependency. The layout
  exposes the audio element as a live getter through `createContext<() => HTMLAudioElement | null>()` in
  `src/routes/demo-audio-context.ts` and current track/pre-analysis/status/progress/error through
  `src/routes/demo-player-context.ts`; pages render immediately (no route top-level await), read both getters
  synchronously, call `useMediaAnalyzer` with their own `fftSize`, reactive `preAnalysis: () => player.preAnalysis`
  and the shared demo `AudioContext` from `src/routes/demo-audio-source.ts`, read `analyzer`/`error` reactively, show
  a visible alert on analyzer errors, and mount `<Scene>` when the analyzer is ready. Pages that draw from
  pre-analysis (waveform, psyscope) show a loading/progress panel and mount `<Scene>` once pre-analysis is ready or
  unavailable; other routes mount once the analyzer is ready and pick up pre-analysis reactively. The sidebar player
  shows the current analysis percentage and progress bar while loading. The shared demo context caches the single
  `MediaElementAudioSourceNode` per media element (browsers reject a second source node for the same element) and keeps
  the element connected to the speakers while no page owns an analyzer. Switching tracks updates the same element's
  source, resets metadata/position/buffered, preserves play intent, aborts the previous cooperative request, clears
  stale pre-analysis and refreshes it for the new track; pages show loading/unavailable status and fall back without
  pre-analysis. A selected local file uses a blob object URL as the same track flow, with the filename as title and
  `Local file` as artist; its object URL and cached pre-analysis entry are released on replacement or layout unmount,
  and files above 64 MiB skip pre-analysis with the fallback bar/status. This keeps one audio element and playback state alive across SvelteKit client-side
  navigation.
- The fullscreen demo root fills the layout content area beside the sidebar (the layout grid gives the stage a
  definite height; there is no fixed viewport overlay). Its `Video` layer uses `static/backdrop.mp4` and the radial
  spectrum cover uses `static/pentransgram.png`. Its reactions use `signals` arrays for the energy-driven
  video/spectrum mappings, LFO-driven `effects:brightness`/`effects:saturation` reactions and a child `<Signal>` for
  the speed onset pulse; the fullscreen stage also renders an `LFO note length` selector from `LFO_RATE_OPTIONS`
  (note-length labels with stored cycles-per-beat values) driving the brightness LFO. The psyscope demo drives its
  mix hue through a single-entry `signals` array. The `/image`
  demo shows the same `static/pentransgram.png` artwork as a
  rounded, bordered, shadowed `cover` album cover with a beat scale reaction plus a wide `contain` sample.
- `src/routes/demo-audio.ts` caches one browser decode/analyze task per track URL, runs `analyzeAudioAsync` with
  progress listeners and abortable in-flight work, and the layout passes `preAnalysis?.waveform ?? null` straight to
  the player seeker; the
  layout owns the cancellable request and publishes reactive pre-analysis progress/status/data while pages render
  immediately and consume it. The demo root layout (`src/routes/+layout.ts`) sets `export const ssr = false` for
  browser-only WebGL/Web Audio/pre-analysis.

## Accepted limitations

- Pre-analysis supplies mono-mix multi-resolution peaks and a fixed 256-bucket display waveform envelope only;
  per-channel peak tiers are a future extension.
- Cooperative `analyzeAudioAsync` yields slices on the caller's thread; it does not spawn workers. Concurrent analyses
  share CPU and large peak/mono allocations remain single allocations inside a slice.
- Key detection is profile-based (default Sha'ath; selectable built-in/custom profiles) and can fail on
  modulation/percussion-heavy material; confidence is reported and overrides or custom profiles can be supplied by the
  application. Opt-in peak-matched harmonic attenuation is available; temporal median/HPSS, frequency-range
  restriction and per-frame L2 normalization are intentionally not implemented.
- Live loudness analysis/metering is deferred (backlog); the signal registry is the extension seam.
- The waveform ring buffer is fed from native time-domain snapshots; a metering worklet is deferred.
- Radial cover accepts a URL string and implements centre-cropped cover fit only (no `contain`/ImageBitmap input yet);
  the standalone `image` layer covers general covers with `contain`/`fill`/`none`, radius, border and shadow.
- Psyscope cycles longer than the configured waveform ring history fall back to the free-running seconds window;
  increasing `waveformHistorySeconds` is the extension for long multi-beat windows.
- Oscilloscope triggering searches raw time-domain samples within the available history/window; when no crossing
  qualifies it uses a finite centred raw fallback.
- `three` and `svelte` are optional-metadata peers because npm metadata is package-wide; README states which entry
  requires them.
- `WaveformSeeker` takes precomputed normalized peaks (it does not decode or analyze audio) and buckets long peak lists
  to a bounded sample count; the demo passes `preAnalysis.waveform` (256 buckets, below the seeker budget) and shows
  a fallback bar until pre-analysis is available.
- Layer manipulation is an event/helper seam only: Kymo exposes no selection state, editing mode, transform mutation
  or undo stack (hosts filter events to selected layers and own document writes/cancel restore). Soft snapping applies
  only to scene start/centre/end lines with no suspend modifier in the built-in path (pure helpers accept `snap: false`
  or a custom tolerance); guide data is exposed but Kymo draws no guides or handles itself, and there are no drawn
  resize handles, rotation handles, layer-to-layer snapping or aspect-ratio lock outside locked-dimension layers.
- Signal curve evaluation is exact per frame with no lookup-table cache; migration approximations for `ease`,
  `smoothstep` and cubic-bezier tuples are bounded (`0.01` / `0.002` after overshoot clamping), and there is no
  active preset matching/selection helper. Legacy signal-mapping migration is a temporary helper for QDD persisted
  presets (`smoothing`/`threshold` are handled by QDD, not Kymo).
- The docs checker keeps a generous 800-line guardrail shared by active specifications and long documents (no lower
  spec-specific limit; at least 500 lines); split or shorten long documents before tightening it.

## Backlog

Planned and deferred features; none are implemented yet:

- **Native rotation reaction mode.** Add a built-in rotation/hue-rotation reaction mode so applications driving
  rotation or hue targets do not reimplement wrap-aware angle composition.
- **Shared signal registry refactor (deferred, out of scope for now).** Export a public Node-safe Kymo signal
  catalogue covering built-in and registered custom signal names, human labels, param schemas and defaults, plus
  list/introspection on `Analyzer`: today `registerSignal` stores a private per-analyzer map with no list, and
  signal names/labels/param schemas live only in QDD's mirror, so QDD cannot validate or build its signal source
  selector / Add signal UI from Kymo without a hardcoded list.
