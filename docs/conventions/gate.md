# Verification gate

Owns when checks, e2e and review run in kymo. The command list lives in [README.md](../../README.md); this convention
sets gate schedule, budgets, evidence and kymo's browser overrides. No upstream agent skill exists for this module;
this convention and the project scripts are the guidance.

## Commands and budgets

- `bun run verify` is the full final-head gate for code changes: check, lint, format:check, docs:check, test:unit and
  build (demo build plus `prepack`/publint). Measured ~9.5–13.5m (569–811s); budget 15m, stop and report beyond 22m
  or if a command hangs.
- Fast targeted checks: `bun run docs:check`, `bun run format:check`, `bun run check`, `bun run test:unit` (431–438
  tests in 13.6–29s), `bun run build` when library source/exports/package metadata change and `dist/` must be rebuilt.
- `bun run check:pages` rebuilds `build-pages/` and checks the static Pages artifact (measured 126–179s, budget 4m);
  it is required for changes to the Pages build, base path or demo static assets and as part of deploy verification.
- `bun run test:e2e` is Playwright against the built preview server in the single default Chromium browser; its suite
  has 47 tests across 7 spec files. Budget 15m for a full run (measure and adjust on first runs); stop and report
  beyond 22m.

## Change classes

| Change class       | During work                                                                                                       | Final-head merge gate                                                           |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Docs/comments      | `bun run format:check` on touched files; `bun run docs:check` when docs/links change                              | Same; no unit, build or e2e                                                     |
| Tests-only         | Affected test file(s) via `bun run test:unit`; `bun run check`/`bun run format:check` if test source changes      | Full unit suite plus check/format; build or e2e only when runner/config changes |
| Small UI           | Affected unit tests; live Playwright or affected e2e spec for visible behaviour                                   | `bun run verify` plus affected e2e specs on Chromium                            |
| Logic              | Affected unit tests; `bun run check`, `bun run format:check`; `bun run build` when build changes                  | `bun run verify` plus affected e2e specs when a surface changes                 |
| Core/rendering/API | Affected unit tests; live Playwright or affected individual e2e specs; type/format checks                         | `bun run verify` plus affected e2e specs on Chromium                            |
| Dependency bump    | Changelog/lockfile diff; affected tests, `bun run check`, `bun run build`; live e2e for runtime/rendering changes | `bun run verify` plus affected e2e specs for runtime/browser or major bumps     |

## E2E pipeline and deploy

- During implementation: live Playwright or individual affected specs (for example `e2e/strict-order-3d.e2e.ts`); the
  suite runs in the single default Chromium browser.
- At merge: only affected e2e specs on Chromium; the full suite is not a merge or review gate.
- Before deploy (finalization): run the full-suite e2e, the final-head `bun run verify`, and `bun run check:pages`
  when the Pages artifact is being published; then `bun run deploy:pages`; see [docs/operations/deploy.md](../operations/deploy.md).
  Deployment is the finalization gate.
- Local overrides: Chromium only (no Firefox project in `playwright.config.ts`); `bun run check:pages` is the extra
  static-Pages gate; commit deterministic rebuilt `dist/` with library source changes. Kymo has no CI workflow.

## Evidence and review

- Evidence is keyed by commit hash: record command, pass/fail, duration and log/artifact path in the branch hand-off.
  Reuse green evidence on the same commit; a new commit invalidates the full gate, reruns affected checks and then
  the final-head gate once. Never rerun a green gate on an unchanged commit.
- Review is the lead's call based on risk. When chosen, run one review at the final head on the diff and green
  evidence; the reviewer runs targeted probes for uncertainty, not a repeat of `bun run verify` or `bun run test:e2e`.
- Blocking findings are correctness, regression, failing required gates, security/data/contract risk or missing
  behaviour tests. Non-blocking findings are wording, hint, comment, doc nits, style, naming or optional refactors.
  Nits never fail review and never start a worker, e2e run or re-review cycle; bundle them into an open fix pass or
  record a follow-up.
- Re-review checks only the blocking delta and new evidence. Cap review at two rounds per branch; a third round
  returns to the lead for a decision.

## Parallel work, stop rules and reporting

- Use extra worktrees only for genuinely independent, independently mergeable branches with disjoint files/contracts
  and one owner per branch. Avoid stacking follow-ups on unmerged work or a serial pile waiting on one gate; agree
  shared-file changes first.
- Run one full e2e at a time on the host; edits and targeted checks may overlap. Suppress duplicate full suites from
  worker, reviewer and lead on the same commit.
- Diagnose a failure, then allow at most one retry; never retry a full suite blindly. Stop and report when a gate
  exceeds 1.5x its budget or hangs. Use an advisory ~90m branch budget to trigger a scope decision.
- Report ready-to-merge evidence, blockers after one diagnosed retry or budget overrun, scope decisions and round end.
  Do not send routine "e2e running" or "re-reviewing" statuses.
