# Documentation strategy

This document says what each document owns, how a fact moves, and how specifications end. It is about the documents
themselves, not about the application.

## Authority and one owner

Facts are written once, in the document that owns them. Everything else links to that document. A second copy is a
defect because the copies will drift.

The repository's `AGENTS.md` and the documents it designates as authoritative, plus `docs/conventions/*`, always win
over global agent guidance or templates. Among local documents, the ownership table below resolves conflicts.

## What owns what

| Document                    | Owns                                                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AGENTS.md`                 | How to work here: entry points, pitfalls, prohibitions, document map and project-wide working agreements.                                                                       |
| `README.md`                 | The human entry point, setup, commands and package usage notes.                                                                                                                 |
| `docs/meta/doc-strategy.md` | This contract: ownership, update triggers, specification lifecycle and documentation rules.                                                                                     |
| `docs/architecture.md`      | What exists now: boundaries, runtime shape, where new code belongs, accepted limitations and deferred backlog. No history.                                                      |
| `docs/conventions/`         | The repository's adopted technical conventions: Bun, SvelteKit, Svelte library packaging, three.js/WebGL, Lucide icons, the verification gate, Playwright and the docs checker. |
| `docs/decisions.md`         | Durable decisions and their rationale, including rejected alternatives worth remembering.                                                                                       |
| `docs/specs/`               | Active specifications only; `.gitkeep` keeps the folder present when none exist. Unfinished multi-commit changes go here.                                                       |
| `docs/extending.md`         | Guide for adding layers, reactions and signals, with minimal templates in `docs/templates/`.                                                                                    |
| `docs/operations/deploy.md` | Static demo hosting: `/kymo/` base, Pages build/preview/check commands, zero-CI `gh-pages` branch deploy and Pages settings.                                                    |

## Update triggers

| When this changes                                               | Update                                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------- |
| A boundary, runtime component, data flow or accepted limitation | `docs/architecture.md`; add a decision if the reason is not obvious |
| A durable choice with non-obvious alternatives                  | `docs/decisions.md`                                                 |
| A recurring way of writing or organising code                   | The owning file in `docs/conventions/`                              |
| A command, dependency or package peer                           | `README.md` and the convention that owns it                         |
| A deployment, hosting or production operations setting          | `docs/operations/deploy.md` and `README.md`                         |
| A specification finishes                                        | Promote its durable outcome, then delete the specification          |

## Specifications

Use a specification when a change spans more than one commit, has competing approaches, changes a boundary, or needs
decisions recorded before code. A small fix does not need one.

- Active specifications are Markdown files directly in `docs/specs/`, named after the outcome. Every `.md` file there
  is a specification; do not put a README, template, index or finished work there. `.gitkeep` keeps the folder present
  only while no specification is active.
- A specification is rewritten as understanding changes. It is working material, not a promise.
- Useful sections are: problem, desired outcome, scope and non-goals, evidence with file paths, chosen approach and
  alternatives, acceptance criteria and verification, open questions.
- A specification finishes by promoting, not archiving: put current behaviour into `docs/architecture.md`, durable
  rules into the owning convention, rationale into `docs/decisions.md`, update commands/operations, then delete the
  specification in the same change. Git keeps the working history.

## Writing rules

- Use repository-relative paths and exact commands. Name commands that exist. Do not rely on line numbers, which move.
- A document must stand on its own. Do not point at agent scratch directories, global configuration or paths outside
  the repository, and do not copy secrets.
- Prefer a link and a short statement of ownership over a summary that will go stale.
- Write present tense for current state and clear tense for decisions. Do not leave placeholder text such as "TBD"
  in a document that claims to describe the system.
- Retired documents are deleted, not archived or moved to a completed folder.
- Tool-owned metadata (`.agents/skills/`, `skills-lock.json`) is not documentation. Imported skills
  are third-party guidance pinned in `skills-lock.json`; keep them out of the document map and out of project
  formatters and linters.

## Keeping it true

`bun run docs:check` runs `scripts/check-docs.ts`. It checks that inline-code paths exist (except ignored URLs,
package names, aliases and generated/tool-owned paths), that relative Markdown links resolve, that `bun run` commands
name scripts in `package.json`, that live documents under `docs/` are mapped in `AGENTS.md`, and that documents stay
under the line ceiling. The 800-line ceiling is shared by active specifications and long documents; active
specifications have no lower spec-specific limit (the ceiling is at least 500 and nothing lower). Split or shorten long
documents before tightening it. Missing paths inside `docs/specs/` are warnings because a specification may name files
it will add; missing paths elsewhere are errors. Generated paths such as `dist/` stay excluded from path checks even
though `dist/` is tracked on `main` for direct GitHub installs; it remains generated package output rather than
documentation.
