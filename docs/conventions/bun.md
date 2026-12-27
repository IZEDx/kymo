# Bun

Applies to package management, scripts, scripts run as CLIs and the unit test runner in this repository.

## Upstream guidance

The official Bun skill endpoint `https://bun.sh/docs/.well-known/skills/bun/SKILL.md` returned 404 on 2026-12-19, so
the maintained fallback `bun-cli` skill from `dmythro/agent-skills` is installed in `.agents/skills/bun-cli` and
pinned in `skills-lock.json` (commit `405a6b72d92ad2b34072f4a1b31af942f1c83305`).

## House rules

- Use `bun`, `bunx`, and `bun run` for package management, scripts and local CLIs. The lockfile is `bun.lock`. Do not
  use npm, npx, pnpm or yarn.
- A local CLI invoked from a script runs as `bunx --bun --no-install <cli>` so it resolves the installed version and
  cannot fetch a separate copy that cannot see this project's dependencies. `vite`, `svelte-kit`, `svelte-check`,
  `eslint`, `playwright` and `publint` are run this way where a script invokes them directly.
- Bun is both runtime and package manager. Keep one Bun version pinned through the installed toolchain; do not repeat
  it in CI or docs.
- `bun fmt` formats the tree (reading `.prettierrc` and the Svelte Prettier plugin). `bun fmt --check` is the
  formatting gate. `prettier` is not a second formatting strategy.
- Unit tests use `bun test --isolate` in `src/`. The isolate flag gives each test file a fresh module registry so
  module-level caches and analysis state cannot leak between files. Put a `[test]` block in `bunfig.toml` only if a
  preload or discovery rule is needed.
- `scripts/check-docs.ts` is a copied project resource, excluded from formatting and linting like the tool-owned
  metadata in `.agents/` and `skills-lock.json`.
- Prefer web-standard APIs in code shared with the browser. Keep Bun-specific APIs on the server or scripting side,
  not inside `src/lib/analysis`, `src/lib/core` or `src/lib/render`.
