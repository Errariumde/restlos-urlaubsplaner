<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Tooling Gate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The perf gate also fails a scenario whose increment ratio shows faster than linear growth (issue 0019), `npm test` excludes through Vitest's config (issue 0004), and `eslint` is updated past the minimatch finding (issue 0054).

**Architecture:** The verdict gains the increment ratio over a third run at 4×, kept apart from the baselined 8×/16× pair so the baseline file doesn't change; the limit is set from measurements after proving it catches a quadratic step; the test config and one dev dependency change on their own.

**Tech Stack:** Node scripts in TypeScript (`scripts/perf.js`, `scripts/perf-verdict.ts`), Valgrind Cachegrind, Vitest, ESLint, npm.

**Spec:** `docs/superpowers/specs/2026-12-01-tooling-design.md` ("Plan 1", "Calls"). Code places: `.superpowers/sdd/choose-2026-12-01/survey.md` section 2 and `.superpowers/sdd/choose-2026-12-01/design-check.md`.

## Global Constraints

- Never raise or rewrite `tests/perf/baseline.json`; never `npm run perf -- --update` (the maintainer approves baselines). The 4× count is never written to the baseline.
- The gate keeps `work16 / work8 ≤ 2.2` (`GROWTH_LIMIT`) and adds the increment ratio `(work16 − work8) / (work8 − work4)`; a scenario fails when either trips (the maintainer's choice of 2026-11-21 in issue 0019).
- Dependencies: only packages in `docs/dev/en/reference/dependencies.md`; exact versions; `npm ci`; `.npmrc` keeps `ignore-scripts=true` and `min-release-age=14`; follow `docs/dev/en/howto/dependency-update.md`.
- Docs: reference states facts about what is built; explanation gives reasons; no pointers to reviews, sessions, plans or `docs/superpowers/`; docs never cite `docs/SPEC.md`; an issue number carries a short description.
- Commands: npm scripts only, never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand; one check, suite or perf run at a time, `free -m` first, no start under 3 GB available.
- Git: `git add` in its own call, then `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call; never `git stash`, `git reset`, `git checkout --`, `git restore`, `git show HEAD:<path> > <path>`; never push, tag, sign or amend.

## Review Focus

1. A scenario whose fixed cost dominates at 4×, so `work8 − work4` is small and the ratio jumps although the code is linear: the limit must not fail it. Task 3 measures every scenario and sets the limit with margin; Task 2 tests a linear input with a large fixed cost.
2. `npm run perf -- --update` after this plan writes a baseline of the same shape as today (8× and 16× per scenario, no 4×) and still refuses on any growth or increment finding. Task 2 tests it.
3. A scenario that throws or is refused at 4× (an input built for the larger sizes): the gate must report it, not crash or skip it. Task 2's scenarios test runs every scenario at 4×.
4. `npm test` after the exclude runs the same test files as before, none from `e2e/` or `.direnv/`. Task 1 compares the counts.
5. The eslint update flags existing code or pulls in a package outside `dependencies.md`: `npm run lint` passes unchanged, or the fix is minimal and named; the lockfile diff stays in eslint's tree. Task 4 checks both.

---

### Task 1: The Vitest exclude

**Files:**
- Modify: `package.json` (`"test": "vitest run --dir tests"`), `vite.config.ts` (or the Vitest config the project uses)
- Modify: `issues/0004-replace-vitest-dir-flag.md` (close)

- [x] **Step 1: Count the tests today.** `npm test` → note the number of test files and tests.
- [x] **Step 2: Change** the `test` script to plain `vitest run` and set `test.exclude` to `[...configDefaults.exclude, ".direnv/**", "e2e/**"]` (`configDefaults` from `vitest/config`), with Vitest's types for the `test` key so `npm run typecheck` passes.
- [x] **Step 3: Count again.** `npm test` → the same numbers as Step 1 (Review Focus 4); `npm run typecheck` passes.
- [x] **Step 4: Close issue 0004** (`status: done`, `closed:` the commit's day, `branch: wp-tooling`, criteria checked); the docs that state the `test` script (`docs/dev/en/reference/` — find it) follow.
- [x] **Step 5: Check and commit.** `npm run check:fast`, then commit "Exclude the e2e and direnv folders through the Vitest config".

### Task 2: The increment ratio

**Files:**
- Modify: `scripts/perf-verdict.ts`, `scripts/perf.js`, `tests/scripts/perf-verdict.test.ts`, `tests/perf/scenarios.test.ts`

**Interfaces:**
- Produces (in `scripts/perf-verdict.ts`):
  - `export const RATIO_SIZE = 4;` — the extra run, not baselined; `SIZES` stays `[8, 16]`.
  - `export const INCREMENT_LIMIT: number` — provisional `3`; Task 3 sets the measured value.
  - `Finding` gains `{ readonly kind: "increment"; readonly scenario: string; readonly ratio: number }` and `{ readonly kind: "incrementInvalid"; readonly scenario: string; readonly work: readonly [number, number, number] }` (work at 4×, 8×, 16×).
  - `verdict(measured: Counts, baseline: Counts | undefined, atRatioSize: Readonly<Record<string, number>>)` — `Counts` and the baseline shape are unchanged.

- [x] **Step 1: Write the failing tests** in `tests/scripts/perf-verdict.test.ts`:
  - linear `[100, 200, 400]` (4×, 8×, 16×) → no increment finding;
  - linear with a large fixed cost `[1040, 1080, 1160]` → no finding (ratio 2);
  - quadratic `[16, 64, 256]` → `increment` with `ratio` 4 (and the scenario fails);
  - `work8 === work4`, `work8 < work4`, and `work16 < work8` → `incrementInvalid` each, failing;
  - a scenario failing growth and increment gets both findings;
  - a missing 4× count for a measured scenario fails (no silent pass).
- [x] **Step 2: Run them.** `npm test -- tests/scripts/perf-verdict.test.ts` → FAIL.
- [x] **Step 3: Implement** the findings in `verdict`; in `scripts/perf.js` run each scenario at `RATIO_SIZE` too, pass the counts as `atRatioSize`, print the ratio in the per-scenario line, give both new findings a sentence, and refuse `--update` on `increment` and `incrementInvalid` as on `growth`; `readBaseline`, `bySize` and the written baseline keep 8× and 16× only.
- [x] **Step 4: Scenarios test:** the size loops of `tests/perf/scenarios.test.ts` iterate `[RATIO_SIZE, ...SIZES]` instead of hard-coded `[8, 16]`, so every scenario is proven to run at 4× (Review Focus 3); a scenario that can't must be fixed in its input builder.
- [x] **Step 5: Run them.** `npm test -- tests/scripts/perf-verdict.test.ts tests/perf/scenarios.test.ts` → PASS.
- [x] **Step 6: The baseline's shape** (Review Focus 2): a test (in `perf-verdict.test.ts` or a new `tests/scripts/perf-update.test.ts` if `perf.js` exposes the writer) proves the written baseline has exactly `node`, `valgrind` and `work` with pairs; if the writer isn't testable without running Valgrind, state in the report how `--update` was checked by reading the code, and don't run `--update`.
- [x] **Step 7: Check and commit.** `npm run check:fast`, then commit "Fail a scenario whose increments grow faster than linear".

### Task 3: The limit, measured

**Files:**
- Modify: `scripts/perf-verdict.ts` (`INCREMENT_LIMIT`), `scripts/perf.js` (header comment), `AGENTS.md` ("Performance"), `docs/dev/en/reference/test-strategy.md` (the Performance row), any other page that states the gate's rule (`git grep -n "2.2" -- docs AGENTS.md`), `issues/0019-sensitivity-of-the-growth-check.md` (close)

**Interfaces:**
- Consumes: Task 2's `RATIO_SIZE`, `INCREMENT_LIMIT`, the `increment` finding, the ratio in the per-scenario line.

- [x] **Step 1: Measure.** `npm run perf -- --no-cache` → record every scenario's increment ratio (all baselined scenarios and the five without a baseline in issue 0127, perf baselines for the notes scenarios); the run may fail only on the five `noBaseline` notices or on Task 2's provisional limit.
- [x] **Step 2: Prove it catches a quadratic step.** Re-plant issue 0019's quadratic `indexOf` loop in one scenario's code path in the working tree only (or a scratch scenario), `npm run perf -- --no-cache` twice → both runs report `increment` for it with a ratio near 4; remove the plant and confirm `git status` shows no trace of it. Record the two ratios.
- [x] **Step 3: Set `INCREMENT_LIMIT`** between the largest linear ratio of Step 1 plus a margin for the measured repeatability (counts repeat to within 0.1 %, 1 % for `write:limitsPlan`) and well below Step 2's ratios; write the measured spread and the reason as the constant's comment. If no value separates them with margin, stop and report (BLOCKED) instead of choosing.
- [x] **Step 4: Run again.** `npm run perf -- --no-cache` → passes apart from the five `noBaseline` notices (Review Focus 1).
- [x] **Step 5: Docs:** `AGENTS.md` "Performance", `test-strategy.md`'s Performance row and the header comment of `scripts/perf.js` state both rules and the 4× run; the limit's value and how it was found go into the reference (`test-strategy.md` or the page the gate's reference lives on), the reason into an explanation page if one covers the gate. Close issue 0019 with its criteria checked.
- [x] **Step 6: Check and commit.** `npm run check`, then commit "Set the increment limit from measured ratios and state both growth rules".

### Task 4: The eslint update

**Files:**
- Modify: `package.json`, `package-lock.json`, `issues/0054-npm-audit-reports-deepmerge-and-minimatch-in-dev-tools.md`, `docs/dev/en/reference/dependencies.md` (if it records versions)

- [x] **Step 1: Follow `docs/dev/en/howto/dependency-update.md`** for `eslint` (and `@eslint/js` if the how-to or eslint's release ties them): the newest version past the minimatch finding that has passed `min-release-age=14`; exact version; the install through npm with the registry as the only network host.
- [x] **Step 2: Review the lockfile diff:** only eslint's tree changes, no package outside `dependencies.md` (Review Focus 5); `npm ci` reinstalls cleanly.
- [x] **Step 3: Lint.** `npm run lint` → passes; if a new rule behaviour flags existing code, the smallest fix, named in the report.
- [x] **Step 4: Audit.** `npm audit` → only the findings that stay (typescript-eslint's minimatch, deepmerge, or whatever remains); record each in issue 0054 with the reason (dev tools only, no user input reaches them) and close it.
- [x] **Step 5: Check and commit.** `npm run check`, then commit "Update eslint past the minimatch finding".
