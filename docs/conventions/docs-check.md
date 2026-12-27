# Documentation check

Applies to keeping `AGENTS.md`, `README.md` and documents under `docs/` truthful.

## House rules

- `scripts/check-docs.ts` is this repository's copy of the documentation checker; it is excluded from formatters and
  linters. `bun run docs:check` is part of the verification gate.
- The checker validates backticked paths, relative Markdown links and `bun run` script names in `AGENTS.md`,
  `README.md` and every Markdown file under `docs/`. Every live document under `docs/` must be named in the document
  map in `AGENTS.md`. Active specifications in `docs/specs/` are represented by the `docs/specs/` map entry rather
  than individually; `.gitkeep` keeps that folder present while no active `.md` specification exists.
- Missing paths inside `docs/specs/` are warnings for future active specifications because a plan names files before
  they exist; missing paths elsewhere are errors. Retired documents are deleted, never archived or moved to a
  completed folder.
- The 800-line ceiling is shared by active specifications and long documents; active specifications have no lower
  spec-specific limit (the ceiling is at least 500 and nothing lower). Split or shorten long documents before
  tightening it.
- Paths in backticks must be repository-relative (or otherwise ignored by the checker: URLs, package names, aliases
  and absolute URL paths). Put line references in prose instead of appending them to a path. Tool-owned metadata
  (`.agents/`, `skills-lock.json`) and generated directories (`dist/`, `build-pages/`, `.svelte-kit/`,
  `node_modules/`) are excluded from path checks and are not documentation. `dist/` remains excluded as generated
  package output even though it is tracked on `main` for direct GitHub installs.
- The check is static: it proves paths and commands exist, not that a statement is true. Verification and review own
  the rest.
