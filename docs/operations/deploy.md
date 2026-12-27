# Demo deployment

The package is built into `dist/`, which is also tracked on `main` for now so direct GitHub installs work without
building; the SvelteKit demo under `src/routes` is deployed as a static GitHub Pages project site at
[https://izedx.github.io/kymo/](https://izedx.github.io/kymo/). The site uses the base path `/kymo/` and is published
from an orphan `gh-pages` branch with no CI.

## Build and local preview

| Command                 | Purpose                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `bun run build`         | Build the demo at the root base path and package the library (`svelte-package` + `publint` into `dist/`).                          |
| `bun run build:pages`   | Build the static demo for GitHub Pages with `paths.base = '/kymo'` and `@sveltejs/adapter-static` into `build-pages/` only.        |
| `bun run preview:pages` | Serve the existing `build-pages/` output at `http://127.0.0.1:4174/kymo/` with GitHub Pages-style resolution and fallback.         |
| `bun run check:pages`   | Rebuild `build-pages/` and run the Playwright check in `scripts/check-pages.ts` for routes, fallback and all files under `/kymo/`. |
| `bun run deploy:pages`  | Build, verify and force-update the orphan `gh-pages` branch on the remote with only the contents of `build-pages/`.                |

`build:pages` runs `vite build --mode pages`; it does not run `prepack`, so the tracked library package output in
`dist/` is unaffected. `bun run build` regenerates `dist/` deterministically through `svelte-package` and runs
`publint`; commit the rebuilt `dist/` alongside library source changes and never hand-edit it. The committed tree
mirrors full `svelte-package` output, while npm tarballs still exclude `dist` test modules through the `files`
whitelist; `prepack` remains the npm publish path. The mode sets `paths.base = '/kymo'` in `vite.config.ts`; normal
`dev`, `build`, `preview` and `test:e2e` keep the empty base path and root-relative URLs. Set `PORT` when starting
`bun run preview:pages` to choose another local port.

The static build prerenders a shell for every route, writes `404.html` fallback for unknown deep links, and copies
`static/.nojekyll` into the output so GitHub Pages does not run Jekyll. All static media, audio, image and favicon
URLs go through `asset(...)` from `$app/paths` (or are Vite-imported assets), and route links use `resolve(...)` from
`$app/paths`, so each URL includes `/kymo/` in the Pages build.

## Deploying to GitHub Pages

`bun run deploy:pages` runs `scripts/deploy-pages.ts`. It builds `build-pages/`, verifies the required markers
(`index.html`, `404.html`, `.nojekyll`, prerendered route shells, `_app/immutable/` assets, video/image files and all
demo tracks), then creates an orphan commit from `build-pages/` using a temporary `GIT_INDEX_FILE` and
`--work-tree build-pages`. It force-updates only `refs/heads/gh-pages` on the selected remote with
`git push --force` and never changes the `main` index or working tree, never commits demo build output to `main`, and
never writes git config or credentials. Commit messages include the source commit and UTC build timestamp.

Use `bun run deploy:pages -- --dry-run` to build, verify and prepare the orphan commit without pushing. Use
`bun run deploy:pages -- --remote <name-or-url>` to target another remote, such as a local bare repository for testing.

For GitHub HTTPS remotes, the script uses `GITHUB_TOKEN` or `GH_TOKEN` when set, otherwise `gh auth token` when
available, passing the token only to the push subprocess as an in-memory `Authorization: basic ...` extra header with
credential helpers disabled. If no token is available it falls back to ambient git authentication. Secrets are never
printed or written to disk or `.git/config`.

Repository Pages settings must deploy from a branch: Settings -> Pages -> Build and deployment -> Deploy from a
branch -> `gh-pages` / `(root)`. There is no CI pipeline; publishing is an explicit local command.
