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
- The demo sets `experimental: { async: true }` in `vite.config.ts` to allow component top-level `await` (currently
  used for `loadDemoPreAnalysis()`), with `export const ssr = false` in `src/routes/+layout.ts` because the routes rely
  on WebGL, Web Audio and browser decode. Do not use `onMount`, manual `.then`/`.catch`/`alive` flags or duplicated
  loading state for demo pre-analysis; await the cached promise at component top level and render status from the
  resolved value. Keep the async flag/SSR opt-out documented as removable if a future Svelte version changes it.
- The demo root layout is the shared shell: a sidebar with accessible `<nav aria-label="Demos">` links to `/`
  (Overview) and every demo (`Spectrum`, `Fullscreen`, `Waveform`, `Psyscope`, `Spatial`) using SvelteKit
  `resolve(...)`, visible focus styles, and active state from `$app/state` `page.url.pathname` via
  `aria-current="page"`; a bounded scrollable `<main>` content area; and a persistent bottom player bar owning the
  single native `<audio controls preload="auto">` element (`DEMO_AUDIO_URL`). Do not add per-page audio elements or
  back links; the index overview does not duplicate the sidebar demo links.
- Pass the layout audio element to pages through a typed Svelte `createContext<() => HTMLAudioElement | null>()`
  getter (`src/routes/demo-audio-context.ts`), set from reactive state bound with `bind:this`. Each page reads the
  getter synchronously during initialisation before any top-level `await`, calls `useMediaAnalyzer(audio, options)`
  itself with its `fftSize`/`preAnalysis` options and the shared demo `AudioContext` from
  `src/routes/demo-audio-source.ts`, reads `binding.analyzer`/`binding.error` reactively (for example with
  `$derived`), shows a visible alert when `binding.error` is set, and conditionally mounts `<Scene>` once the analyzer
  is ready. The shared demo context caches the one `MediaElementAudioSourceNode` allowed per media element and keeps
  the element connected to the speakers between page analyzers. The fullscreen demo fills the layout content area
  between the sidebar and player bar without a fixed viewport overlay.
- The demo is also built as a static GitHub Pages project site at base `/kymo/` (`vite build --mode pages` with
  `@sveltejs/adapter-static` into `build-pages/`). Keep `paths.base` empty for normal dev, build and e2e/library
  builds, and set `/kymo` only in pages mode. Reference files from `static/` with `asset(...)` from `$app/paths` and
  route links with `resolve(...)`; never hardcode root-relative `/...` asset URLs. Prerender a shell for every route
  with `prerender = true` alongside `ssr = false`, publish `static/.nojekyll` and the `404.html` fallback, and keep
  `build:pages` separate from `prepack` so `dist/` stays a library output. `bun run preview:pages` serves
  `build-pages/` under `/kymo/`; `bun run check:pages` builds and verifies routes, fallback and assets under that
  base; `bun run deploy:pages` builds and force-updates only the orphan `gh-pages` branch from a temporary index so
  `main` stays clean.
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
