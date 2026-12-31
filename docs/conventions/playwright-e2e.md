# Playwright end-to-end tests

Applies to browser tests against the SvelteKit demo routes in `src/routes`.

## Upstream guidance

The official `playwright-cli` skill from `microsoft/playwright-cli` is installed in `.agents/skills/` and pinned in
`skills-lock.json` (commit `d699ce8a1bab86b75e25caf3c465b821b1ca24a1`). Use it for browser automation and debugging.
Do not install a second conflicting Playwright skill.

## House rules

- `playwright.config.ts` sets `workers: 2`, `fullyParallel: true`, `timeout: 150_000`, a Chromium-only project and
  `trace: 'retain-on-failure'`, and matches `**/*.e2e.{ts,js}`. Explicit
  `test.describe.configure({ mode: 'serial' })` blocks stay serial. Specs import `test`/`expect` from `e2e/fixtures.ts`:
  a worker-scoped fixture starts a fresh production preview for each worker with
  `bun run preview -- --host 127.0.0.1 --port <ephemeral-port> --strictPort --bypass-lock` from `.svelte-kit/output`,
  sets `baseURL` to that worker's origin and stops the server on worker teardown. Servers are never reused; tests must
  not depend on a developer's already-running server. Build the local demo once per head with `bun run build:demo`
  (part of `bun run verify`); e2e never builds inside the server lifecycle. `bun run test:e2e` runs
  `scripts/e2e-preflight.ts` first: it fails fast with the Chromium install command when the Playwright browser is
  missing and rejects a missing or stale demo build stamped by `scripts/demo-build.ts`.
- Test user-visible outcomes through accessible roles, labels and text. Use a test id only where no accessible
  identity exists. Do not damage markup just to make selection easier.
- Kymo has no database or server-side fixture data. Audio fixtures live in `static/` when supplied by the project or
  are generated deterministically for tests; tests that rely on media must reset playback or route state in `finally`.
- The browser suite is separate from the fast `bun run verify` gate. Name `bun run test:e2e` in `README.md`; its
  schedule and gates are owned by [gate.md](gate.md). The static Pages
  build has its own check: `bun run check:pages` runs `scripts/check-pages.ts` against `build-pages/` under
  `/kymo/` for direct route deep links (including 301 trailing-slash redirects), fallback, navigation and every build
  file. Demo routes use canonical trailing-slash URLs (`/spectrum/`, `/radial/`, `/oscilloscope/`, `/fullscreen/`, etc.).
- Every demo route runs inside the shared shell: sidebar `<nav aria-label="Demos">` with active state, a sticky
  `Audio player` region at the bottom of the sidebar containing the single hidden layout-owned `<audio>` (no native
  controls), track selector, accessible waveform seeker slider, previous/play-pause/next buttons and mute/volume
  controls, plus a rendered WebGL canvas (cooperative pre-analysis shows loading/progress status before the waveform
  scene mounts, and the demo responsiveness test checks main-thread heartbeat/long tasks and UI interaction during
  loading). Smoke tests should verify sidebar links and active state, navigation between demos and the index, that the
  same audio element persists across client-side navigation and track switching, track labels/artists/sources update,
  waveform pointer/keyboard seeking updates playback position, local-file selection via the `Open local file…`
  picker uses a generated in-memory WAV fixture and revokes its object URL on replacement, transport and volume/mute
  behavior (stubbing media playback for determinism), canvas visibility and scene detachment/disposal after
  navigation, that `/fullscreen/`
  canvas stays contained inside the content area beside the sidebar, the absence of a bottom player bar and back
  links, narrow/mobile controls staying visible without horizontal overflow, and no console/page errors.
- `e2e/waveform.e2e.ts` mounts `WaveformSeeker` in a Vite fixture to cover its props, accessible slider attributes,
  SVG/fallback rendering, gradient paint in SVG/CSS regions, all four `bufferedMode` renderings (default `waveform`
  three-path tiers with no full-height block/rect outside clip definitions and distinct muted/buffered/played
  brightness, `line` thin edge marker, `region` full-height band, `none`) plus buffered edge cases and fallback-bar
  modes, pointer drag and hover time, keyboard seeking, disabled/empty states and SSR output. Demo routes cover
  integration with the shared player's default `'waveform'` buffered tier (no buffered display selector remains) and
  the `/waveform` four-mode showcase. `e2e/video.e2e.ts` mounts the `<Video>` wrapper with a mock scene
  context to cover its `type: 'video'` registration, `src`/params/paint/transform precedence and reactive updates,
  only the inert hidden layer anchor/SSR output (no video element or wrapper DOM).
- `e2e/debug-outline.e2e.ts` covers the `<Scene debug>` panel (title, full-titlebar toggle wrapping title+caret,
  corner buttons/aria-pressed visible only when expanded, collapse via title text and keyboard with selected corner
  preserved across collapse/expand, collapsed transparent borderless/shadowless/backdrop-less ghost strip hugging
  content under 220px, expanded computed background alpha lower than the old 0.62 with working unprefixed blur,
  two-column rows/values, row filtering, debug on/off, reactive `--kymo-debug-offset-y` offsets measured in all four
  corners and preserved across corner switches, `.kymo-debug-layers` visible only expanded; `layers3D: false` hides
  the button and manual `view3d` drives 3D) and per-layer outlines (solid/dotted/corners across shape and level layers,
  runtime style/toggle/visibility updates, non-blocking pointer events, hidden layers omitted, omitted overlay on
  routes without outlines) plus SSR debug placeholders/no overlay, `layers3D: false`, manual `view3d` and
  `data-debug-3d` markup via the `SceneSsr.svelte` fixture and Vite server (asserting inert hidden layer anchors).
  `e2e/view3d-interaction.e2e.ts` drives `/level/` to cover default-flat 3D via the debug button, outlines visible and
  projecting in 3D, rotate/zoom/rotateButton/reset controls, drag/wheel/cursors/clamps, pointer hit stacks including
  misses/enter/leave/local UV in flat and 3D, and the `view3d-modes-harness.html` fixture for manual `view3d` without
  debug, `layers3D: false` independence from panel collapse/debug-off, explicit prop seeding over storage and
  rerender orbit/zoom preservation. `e2e/strict-order-3d.e2e.ts` uses the `/e2e/fixtures/order-harness.html`
  real-WebGL fixture to prove sorted `orderId` pixels for two radial spectrums and overlapping shapes across
  `setConfig({ orderId })`/remove-re-add, all four blend modes (`normal`/`add`/`multiply`/`screen`) pixel compositing
  with zero console/page errors, effect composites, Video ordering/ripple, multiple Videos coexisting with legacy
  `role` ignored, plus exact flat pixel restore from `setView3D(false)`; it also drives `/level/` to cover the
  persisted 3D layers toggle (first open off, pressed state/storage, outlines remain in 3D, collapse-flat without
  clearing storage, expand/debug-off restore, reload persistence, component-order swap demo), the `debug-harness.html`
  Svelte fixture for collapsed-start-stored-on flat-until-expanded semantics and the `layer-lifecycle-harness.html`
  fixture proving descriptor/spread prop recomputes update config in place without re-registering or reordering
  layers. `e2e/layer-order-svelte.e2e.ts` drives `LayerOrderHarness.svelte`
  to prove hidden inert anchors, document-order reconciliation on keyed reorders without add/remove, conditional/add/
  remove, same-id type swap preserving orderId, `orderId` prop override/mixed ownership, independent/nested scenes,
  Video reordering by component position and SSR anchor output. Pure option/geometry/formatting, localStorage helper
  fallback, engine stats/outlines, `orderId` sorting/ties/defaults/invalid reporting, renderOrder/groupOrder
  sequence (`src/lib/render/render-order.test.ts`), order bookkeeping after remove/re-add, 3D camera/rig-z/fit and
  effect-composite depth stay in `bun test`. The strict-order spec also loads the exact `qdd.visual-preset` v2 fixture
  (`e2e/fixtures/qdd-visual-preset-v2.json`, mapping symbolic paint tokens to kymo gradients and filtering disabled
  reactions like qdd's stage) to verify flat permutations move effect-active Video and all radial-spectrum layers
  above/below the shape by pixel probes, relative radial swaps change output, debug 3D changes and restores the preset
  stack pixel-identically, and dedicated 3D overlaps keep effect composites and direct layers in sorted order with zero
  console/page errors.
- Capture a trace on failure with `trace: 'retain-on-failure'` and keep artifacts local (`test-results`,
  `playwright-report` are ignored); do not upload them unless the project adds CI. Measured on the canvas-heavy
  `e2e/debug-outline.e2e.ts` subset (3 tests, 2 workers): `--trace=off` median 37.6s versus `retain-on-failure` median
  49.1s (~31% overhead). Kymo deliberately keeps `retain-on-failure` with no automatic retries so a first failure
  always leaves a usable trace (measured deviation recorded here per [gate.md](gate.md)).
- Playwright browser alignment: `@playwright/test` `^1.65.1` pins the matching Chromium revision in the persisted
  browser cache. Install it with `bunx playwright install chromium` when the preflight reports it missing; normal e2e
  runs never install browsers over the network. Kymo has no browser storage state or database to reset.
- `e2e/visualizers.e2e.ts` uses the real-WebGL `curve-harness.html` fixture to verify monotone cubic smoothing
  through knots/extrema without overshoot and genuine `fill` vs translucent `ghost`/`line` for spectrum, oscilloscope,
  radial-spectrum and psyscope, radial bars' 18% slot gaps with `thickness`-driven width and gap cap, legacy persisted
  `style: 'smooth'`/`arrangement` configs loading and updating through `Scene` plus `setConfig`, and demo controls on
  `/spectrum/`, `/radial/` and `/oscilloscope/` exposing only the current styles (no `smooth`/`arrangement`).
  `e2e/radial.e2e.ts` keeps the stereo seam continuity and bar seam-blend checks.
- Real WebGL smoke tests cover canvas boot, scene/layer mounting, context release on unmount and absence of console
  errors. Pure DSP, analyzer, geometry, color/trigger/beat-lock and reaction math belongs in `bun test` unit tests
  instead.
