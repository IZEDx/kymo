# Demo deployment

The package is published from the library build in `dist/`; the SvelteKit demo under `src/routes` is deployed as a
static GitHub Pages project site at [https://izedx.github.io/kymo/](https://izedx.github.io/kymo/). The site uses the
base path `/kymo/`.

## Build and local preview

| Command                 | Purpose                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `bun run build`         | Build the demo at the root base path and package the library (`svelte-package` + `publint` into `dist/`).                          |
| `bun run build:pages`   | Build the static demo for GitHub Pages with `paths.base = '/kymo'` and `@sveltejs/adapter-static` into `build-pages/` only.        |
| `bun run preview:pages` | Serve the existing `build-pages/` artifact at `http://127.0.0.1:4174/kymo/` with GitHub Pages-style resolution and fallback.       |
| `bun run check:pages`   | Rebuild `build-pages/` and run the Playwright check in `scripts/check-pages.ts` for routes, fallback and all files under `/kymo/`. |

`build:pages` runs `vite build --mode pages`; it does not run `prepack`, so the published package output in `dist/`
is unaffected. The mode sets `paths.base = '/kymo'` in `vite.config.ts`; normal `dev`, `build`, `preview` and
`test:e2e` keep the empty base path and root-relative URLs. Set `PORT` when starting `bun run preview:pages` to
choose another local port.

The static build prerenders a shell for every route, writes `404.html` fallback for unknown deep links, and copies
`static/.nojekyll` into the artifact so GitHub Pages does not run Jekyll. All static media, audio, image and favicon
URLs go through `asset(...)` from `$app/paths` (or are Vite-imported assets), and route links use `resolve(...)` from
`$app/paths`, so each URL includes `/kymo/` in the Pages build.

## GitHub Pages workflow

`.github/workflows/pages.yml` runs on pushes to `main` and manually through `workflow_dispatch`. It installs
dependencies with `bun install --frozen-lockfile`, runs `bun run build:pages`, verifies the artifact markers, uploads
only `build-pages/` through `actions/upload-pages-artifact`, and deploys it with `actions/deploy-pages` in the
`github-pages` environment. The workflow uses `actions/configure-pages`, `actions/upload-pages-artifact` and
`actions/deploy-pages` with `contents: read`, `pages: write`, `id-token: write` and the `pages` concurrency group.

Repository Pages settings must use GitHub Actions as the source (`build_type=workflow`). The workflow does not enable
or configure Pages itself.
