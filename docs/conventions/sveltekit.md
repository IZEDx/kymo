# SvelteKit

Applies to the SvelteKit 3 demo application and Svelte 5 library code.

## Upstream guidance

The official skills `svelte-core-bestpractices` and `svelte-code-writer` from `sveltejs/ai-tools` are installed in
`.agents/skills/` and pinned in `skills-lock.json` (commit `32e081d9b0e5f444bbdfda1cdad6a67a57275692`). They own
rune usage, reactivity and component patterns. The Svelte MCP server and `svelte-check` are the reference for current
framework behaviour; when a skill example invokes `npx`, use the project's Bun commands instead.

## House rules

- SvelteKit 3 uses `vite.config.ts`; do not add a `svelte.config.js`. The scaffold enables runes mode for project files
  in `vite.config.ts`. Use runes only: `$state`, `$derived`, `$props`, `$bindable`, `{@render children()}`; no
  `export let`, `$:` or `<slot />`.
- `src/routes/+layout.ts` sets `export const ssr = false` because the routes rely on WebGL, Web Audio and browser
  decode; do not remove it without replacing that browser-only path. Demo pages do not await pre-analysis at top
  level: the root layout owns one cancellable `loadDemoPreAnalysisForTrack` (`analyzeAudioAsync`) request per current
  track with `AbortController` + `onProgress`, updates reactive status/progress/data (and the sidebar player's
  percentage/bar), and pages render the shell immediately and consume the shared context. Pages that draw from
  pre-analysis show a loading/progress panel and mount `<Scene>` once pre-analysis is ready or unavailable.
  `demo-audio.ts` caches one decode/analyze task per track URL, supports progress listeners and aborts the shared task
  when its last subscriber cancels; keep the shared `<audio>`/`MediaElementAudioSourceNode` context wiring intact.
  Do not reintroduce synchronous `analyzeAudio` on the browser main thread, duplicated loading state, or
  `onMount`/manual alive flags.
- The demo root layout is the shared shell: a sidebar with the brand, accessible `<nav aria-label="Demos">` links to
  `/` (Overview) and every demo (`Spectrum`, `Fullscreen`, `Text`, `Image`, `Waveform`, `Psyscope`, `Spatial`,
  `Level`) using SvelteKit
  `resolve(...)`, visible focus styles and active state from `$app/state` `page.url.pathname` via
  `aria-current="page"`; a sticky `Audio player` region at the bottom of the sidebar (`DemoPlayer.svelte`) with the
  track selector, `WaveformSeeker` (default `'waveform'` buffered mode), previous/play-pause/next controls and
  volume/mute controls; and a bounded scrollable `<main>` content area. The `/waveform` route shows all four
  `WaveformSeeker` buffered modes (`waveform` marked default) in a showcase. The `/level` route also demonstrates the
  `<Scene debug>` panel, all three per-layer outline styles with runtime toggle/style/visibility/debug controls and two
  overlapping shapes swapped by reordering their keyed components (component position drives draw order; the panel's
  3D layers toggle adds automatic ordering/depth coverage)
  (`data-testid` hooks). Do not add a bottom player bar, per-page audio elements or back links; the index
  overview does not duplicate the sidebar demo links. The player lists all four tracks in `static/tracks/` using
  base-aware `asset()` URLs and credited names/artists from `CREDITS.md`, plus an `Open local file…` option backed by a
  hidden `audio/*` file input; icons are direct per-icon `@lucide/svelte` imports per
  `docs/conventions/lucide-svelte.md` (demo-only dev dependency).
- The layout owns the single hidden `<audio preload="auto">` element (no native controls) and passes it to pages
  through a typed Svelte `createContext<() => HTMLAudioElement | null>()` getter
  (`src/routes/demo-audio-context.ts`), set from reactive state bound with `bind:this`. It also exposes reactive
  current-track/pre-analysis/status/progress/error getters through `src/routes/demo-player-context.ts`; pages read
  both getters synchronously during initialisation. Each page calls `useMediaAnalyzer(audio, options)`
  itself with its `fftSize`, reactive `preAnalysis: () => player.preAnalysis` and the shared demo `AudioContext` from
  `src/routes/demo-audio-source.ts`, reads `binding.analyzer`/`binding.error` reactively (for example with `$derived`),
  shows a visible alert when `binding.error` is set, and conditionally mounts `<Scene>` once the analyzer is ready.
  The shared demo context caches the one `MediaElementAudioSourceNode` allowed per media element and keeps the element
  connected to the speakers between page analyzers. Switching tracks reuses that element and source node, updates
  metadata/duration/position/buffered, preserves play intent, clears stale pre-analysis and loads the per-track cache
  (`loadDemoPreAnalysisForTrack` in `demo-audio.ts`); pages show loading/unavailable status and fall back without
  pre-analysis. A selected local file uses the filename as title and `Local file` as artist; its blob object URL and
  cached pre-analysis entry are revoked on replacement or layout unmount, and local files above 64 MiB skip
  pre-analysis with the fallback bar/status. The volume slider expands on hover/focus and stays visible on coarse
  pointers; mute preserves the previous volume. The fullscreen demo fills the layout content area beside the sidebar
  without a fixed viewport overlay.
- The demo is also built as a static GitHub Pages project site at base `/kymo/` (`vite build --mode pages` with
  `@sveltejs/adapter-static` into `build-pages/`). Keep `paths.base` empty for normal `dev`/`build:demo`/`preview`/
  e2e/library builds, and set `/kymo` only in pages mode. Local demo builds (`bun run build:demo`) are served from
  `.svelte-kit/output` by `vite preview` and do not write a static site directory. Reference files from `static/` with
  `asset(...)` from `$app/paths` and route links with `resolve(...)` (with canonical trailing slashes); never hardcode
  root-relative `/...` asset URLs. The root layout sets `prerender = true`, `ssr = false`, and `trailingSlash` to
  `'always'`, so every Pages route is a `<route>/index.html` directory with a `404.html` fallback; `static/.nojekyll`
  ships in the artifact. Keep `build:pages` separate from `prepack` so the tracked library output in `dist/` stays
  separate. `bun run preview:pages` serves `build-pages/` under `/kymo/` with real GitHub Pages static semantics
  (exact files, directory index, 301 trailing-slash redirects, `404.html` fallback); `bun run check:pages` builds and
  verifies direct deep links, redirects, fallback, navigation and assets; `bun run deploy:pages` builds and
  force-updates only the orphan `gh-pages` branch from a temporary index so `main` stays clean.
- Absolute imports use `#lib/...`, declared in the `imports` map in `package.json`. Do not use `$lib` or add a second
  alias.
- Keep `src/routes` a thin showcase/demo surface. The first version has no server data API; if server routes are added,
  follow SvelteKit's concern-local `server/` or `*.server.ts` boundary and validate remote inputs at the boundary.
  Do not introduce `#lib/server` as a second application layer.
- `$derived` computes values; `$effect` talks to the outside world (a canvas, a timer, an element). State that owns a
  lifetime is a class or rune module in `.svelte.ts`. Contexts come from Svelte's `createContext<T>()` and keep live
  links through getters rather than copied values. Getter-input helpers live in `.svelte.ts` modules, resolve their
  `MaybeGetter<T>` inputs inside effects, and return reactive getter bindings that consumers read reactively rather
  than destructure once. Do not add `runed`; the local convention lives in `src/lib/svelte/getter.ts`.
- Element setup and teardown use `{@attach}` and cleanup functions; a browser event followed reactively uses
  `createSubscriber` rather than a copied `$state` value.
- Component libraries expose composable provider + child components, not one component that accepts a whole scene as a
  config object. Engine state belongs to the scene instance, never a module singleton.
- Run `bun run check` after changing a `.svelte` file and run the production build after moving a route or library file.
