<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Tooling work package design

Branch `wp-tooling` from `wp-notes` at `aba7faa`. Issues: 0019 (the growth check of the performance gate is not sensitive enough), 0054 (npm audit reports deepmerge and minimatch in dev tools), 0004 (replace `vitest run --dir tests` with a test exclude), 0021 (move the dev shell to nixos-26.11), 0022 (move the CI runners to ubuntu-26.04), 0106 (the Typst export checked with other Typst versions). Code places: `.superpowers/sdd/choose-2026-12-01/survey.md`, section 2.

## Intent

Keep the project buildable and its gates honest before version 1: CI's runner and the dev shell's NixOS release reach the end of their support (issue 0021: CI warns from 2026-12-01 and fails from 2026-12-16), the performance gate's growth check misses a quadratic step in a new scenario (issue 0019), and `npm audit` reports dev-tool findings (issue 0054). The package has no user-visible change.

## Goals

- The perf gate also fails a scenario whose increment ratio `(work16 − work8) / (work8 − work4)` shows faster than linear growth, beside the existing `work16 / work8 ≤ 2.2` (the maintainer's choice of 2026-11-21 in issue 0019).
- `eslint` is updated past the minimatch finding; the findings that stay are recorded with the reason.
- `npm test` excludes `.direnv/` through Vitest's config, not `--dir`.
- The dev shell runs on `nixos-26.11` with `@playwright/test` matching its `playwright-driver`; CI runs on `ubuntu-26.04` with the matching Nix action; the Typst export is checked with the new shell's Typst and with Typst 0.13.

## Non-goals

- No new npm package, no change to the security rules or the agent permissions.
- No new perf baseline and no new gallery images without the maintainer's approval.
- No user-visible change; no change to the minimum Typst version (0.14).

## Anti-goals

- A gate made sensitive by a limit so tight that existing linear scenarios fail at random.
- A dev shell move whose commits can't be taken onto `main` alone: if the waiting packages aren't merged by 2026-12-16, the maintainer must be able to cherry-pick the move.

## Constraints

- AGENTS.md hard rules: performance (never raise the baseline without approval; `npm run perf -- --update` only after approval), dependencies (exact versions, `npm ci`, `ignore-scripts=true`, `min-release-age=14`; `@playwright/test` matches `playwright-driver`), git, npm usage, `nix` commands alone (CLAUDE.md).
- Agents can't push, so CI changes are verified only when the maintainer pushes.
- The NixOS 26.11 release is set for 2026-12-03 (nixpkgs issue 567567; branch `release-26.11` since 2026-11-24). The flake follows the released `nixos-26.11` channel, so Plan 2 starts on or after that date.

## Approaches

1. **Two plans, the parts without NixOS first** (chosen): Plan 1 (gate, npm, Vitest) can be built now and is independent of the release; Plan 2 (dev shell, CI, Typst) starts with the release. The package stays one hand-off, and Plan 2's commits stay self-contained for a cherry-pick.
2. **Two packages** (perf and npm now, NixOS later): two hand-offs and two reviews for little gain; the maintainer asked for one tooling package before 2026-12-16.
3. **Everything after the release:** idles two days and squeezes the time before 2026-12-16.

## Plan 1: perf gate, npm, Vitest (`tooling-gate`)

- **0019:** each scenario also runs at 4×; the verdict computes the increment ratio `(work16 − work8) / (work8 − work4)` and fails a scenario when it exceeds the new limit or `work16 / work8` exceeds 2.2. The 4× run is separate from the baselined pair: `bySize`, the `Counts` type, `readBaseline` and `--update` keep working on 8× and 16× only, so `baseline.json` never gets a 4× count; `--update` refuses on the new finding as it refuses on `growth`. Edge cases are defined and tested: a ratio when `work8 − work4` is zero or negative, and a negative ratio, are findings of their own, never a pass. The limit is set from the measured increment ratios of all scenarios (the baselined ones and the five without a baseline in issue 0127) with margin, after a check that the new rule catches a quadratic step: issue 0019's `indexOf` loop re-planted in a scratch scenario, measured twice, then removed. The tests of `tests/perf/scenarios.test.ts` that hard-code `[8, 16]` iterate the sizes instead. The docs follow (`AGENTS.md` "Performance", `docs/dev/en/reference/test-strategy.md`, wherever the gate's rule is stated); issue 0019 closes.
- **0054:** `eslint` to the newest version past the minimatch finding that has passed `min-release-age`, following `docs/dev/en/howto/dependency-update.md`; the lockfile reviewed; the findings that stay (typescript-eslint's minimatch, deepmerge) recorded in the issue with the reason (dev tools only, no user input); issue 0054 closes when `npm audit` shows only the recorded ones.
- **0004:** `test.exclude` = Vitest's `configDefaults.exclude` plus `.direnv/**` and `e2e/**` (the Playwright specs must stay out of Vitest), with Vitest's types for the `test` key; the `test` script plain `vitest run`; the same test count before and after; issue 0004 closes.

## Plan 2: NixOS 26.11 (`tooling-nixos`)

- **0021:** `flake.nix` and `flake.lock` to `nixos-26.11`; `@playwright/test` to the new `playwright-driver` version; the Nix version and tarball hash in `.github/actions/nix/action.yml`; `npm run check`, `npm run nixos-release` and the full e2e pass, or each failure is fixed or parked. If Node or Valgrind change, the perf gate fails with `otherEnvironment` until the maintainer approves new entries: measure the counts, write them into a `waiting` issue (or into issue 0127, perf baselines for the notes scenarios, so one approval covers both), and don't write the baseline. Re-measure every scenario's increment ratio with the new Node: `sourceEvents:longRun` reads 3.02 against `INCREMENT_LIMIT` 3.3 because V8's optimizing compiler compiles more functions in its 16× run, so a new V8 can move it; a scenario that trips is read by the reference's rule for a tripped increment ratio, and the limit is raised only with the maintainer's approval. Changed screenshots go into a `waiting` issue in the form of issue 0130 (approve the gallery images with the note mark and the detail's buttons). Firefox ESR stays the target the shell brings; if its major changes, `vite.config.ts` and `browsers-and-file-urls.md` follow.
- **0022:** the four `runs-on` lines to `ubuntu-26.04`; `git grep ubuntu-24.04` empty; issue 0022 waits for the maintainer's push to confirm.
- **0106:** `npm run check` with the new Typst; the built-in templates compiled with Typst 0.13 stop with the version message (a `nix shell` of an older nixpkgs, run alone); `typst-export.md` says which versions were checked and when.
- **Commits:** the flake move and the `@playwright/test` pin are one commit, as `docs/dev/en/howto/dependency-update.md` updates them together; the Nix action and the runner pin are commits of their own. Whether they apply to `main` alone is checked with `git apply --check` in a detached worktree on `main` (nobody commits there); where the lockfile part doesn't apply, the hand-off says how the maintainer redoes the pin on `main`.
- **Done means:** `npm run nixos-release` reports the release as supported (it reads `flake.lock`'s ref and already exits 0 with a warning on 26.05, so its exit code alone proves nothing); the other places that name a version follow (the `flake.nix` comment, `docs/ai-tooling.md`, `typst-export.md`, `build-and-ci.md`, `build-and-ci-choices.md`); `git grep ubuntu-24.04 -- ':!docs/superpowers'` is empty. Plan 2 needs network for `nix flake update` and runs every `nix` command on its own (CLAUDE.md).
- **Closing:** 0106 closes when its three criteria hold; 0021 and 0022 go to `waiting` at the hand-off with what only the maintainer can confirm (the push and CI run on `ubuntu-26.04`, the Dependabot pull request closed, the perf baseline approved).

## Calls

- **Plan 2 waits for the release on 2026-12-03,** not the beta channel: the maintainer waits for it (issue 0021, nixpkgs issue 567567).
- **The 4× count is not written to the baseline:** the ratio needs it, the 5 % rule doesn't; this keeps the baseline unchanged and the approval rule untouched.
- **The perf baseline after the flake move is the maintainer's:** measured and parked, never written by an agent.
- **0022 is done in Plan 2,** beside the flake move, since both meet in CI and only a push verifies them.
- **0004 rides in Plan 1:** a small change in the test config near the gate.
- **0054 closes** when `npm audit` shows only the findings recorded in it with their reason.
- **`npm run check` stays red after the flake move** if Node or Valgrind change (`otherEnvironment`), until the maintainer approves the parked counts; the hand-off says so, and Plan 2's final checks name that one failure.

### Calls made while building Plan 1 (tooling gate)

- **`INCREMENT_LIMIT` is 3.3:** the linear scenarios measured 0.88 to 3.02, two runs within 0.05; a planted quadratic `indexOf` loop measured 3.98 twice, and with a quarter of its work 3.97 while its growth was 1.64, so it fails only the new rule.
- **`sourceEvents:longRun` reads 3.02 because of V8's optimizing compiler,** which compiles more functions in its 16× run; its work items grow linearly. Its 4× input stays, since matching the compile step at 4× would inflate the 4× count.
- **Three scenarios got 4× inputs of their own** (`session:byHandListLimitsPlan`, `settingsCheck:limitsPlan`, `write:compactPlan`); their 8× and 16× inputs stay byte-identical, pinned by tests. `write:compactPlan` measures only the indented write at 4×: issue 0134 (the increment ratio of the compact write scenario reads low) waits for the maintainer.
- **`GROWTH_LIMIT` and `INCREMENT_LIMIT` are raised only with the maintainer's approval,** as the baseline is; the reference says how to read a tripped increment ratio before anything else.
- **typescript-eslint moved to 8.73.0 beside eslint 10.15.0,** by the maintainer's choice, so the tree holds only minimatch 11. minimatch 11 brings `@isaacs/nonrecursive-glob-match`: issue 0136 (approve the transitive package @isaacs/nonrecursive-glob-match) waits for the maintainer, recommending to accept it; the commit is reverted if not.
- **cross-spawn 7.0.6 under eslint stays** until its fix can be installed on 2026-12-13: issue 0135 (npm audit reports cross-spawn under eslint).

### Calls made while building Plan 2 (NixOS 26.11)

- **nixpkgs `ddb397f` (2026-12-02) from the released `nixos-26.11` channel,** taken on 2026-12-03, the day of the announcement. The shell brings Node 24.22.3, npm 11.19.1, Typst 0.15.1, Valgrind 3.27.1, Playwright driver 1.64.1, Firefox ESR 153.8.0esr and Nix 2.35.6. Firefox ESR kept its major, so the build target `firefox153` stays.
- **`stdenv.isLinux` became `stdenv.hostPlatform.isLinux`** in `flake.nix`: 26.11 warns about the old name, and the new one exists in 26.05 too.
- **The maintainer ran the `@playwright/test` install** in the new shell: `npm install` is an "ask" rule for agents, and the driver version must come from the new shell.
- **The tests query compiled documents with `typst eval "query(<label>)" --in file.typ`:** Typst 0.15 deprecates `typst query` with a warning on stderr, which the tests require to be empty. The compile tests therefore need Typst 0.15 or later, while the library and the templates still accept 0.14.
- **`reuse --no-multiprocessing lint`:** REUSE on Python 3.14 starts its workers through a forkserver, which needs a Unix socket that the agent sandbox blocks. One process lints the repository in about 2 s.
- **The maintainer approved all new perf baselines** and ran `npm run perf -- --update` themselves (f0ecd04 records the approval): every entry failed with `otherEnvironment`, since Node and Valgrind changed. For issue 0127 (perf baselines for the note and override edits) they chose that `limitsPlan` holds the 2000 overrides instead of a separate `overridesPlan`. So the call "`npm run check` stays red after the flake move" no longer holds: the check passes at the end of the plan.
- **The increment ratios were re-measured with the new V8:** the highest is 3.01 (`sourceEvents:longRun`), so `INCREMENT_LIMIT` stays 3.3; the test strategy reference records it.
- **Nix 2.35.6 in CI,** with the tarball's SHA-256 matched across three sources, among them a local `nix store prefetch-file` and the official install script.
- **Runners on `ubuntu-26.04`:** the runner-images table lists it without a beta mark, and `ubuntu-latest` points to it (read 2026-12-03). Issue 0022 (move the CI runners to ubuntu-26.04) waits for the first CI run.
- **Typst 0.13.1 (nixos-25.05) and 0.14.2 (the old pin) were checked by hand:** 0.13 stops with the version message, and 0.14 compiles every built-in template. The automated check can't run them, since it needs 0.15 for `typst eval`.
- **Chromium 156 ignores `--enable-features=OverlayScrollbar`:** the overlay scrollbar spec hides the scrollbars through the DevTools protocol (`Emulation.setScrollbarsHidden`), which gives the layout of an overlay scrollbar: scrollbars that take no room.
- **The WebKit of Playwright 1.64 keeps the spaces in a download's name:** the e2e specs expect the same name in all three browsers, and their WebKit workarounds are gone.
- **17 gallery images the new browsers draw differently** (the focus ring and edges of radio buttons and checkboxes, text anti-aliasing) wait in issue 0151 (approve the gallery images the browsers of Playwright 1.64 draw differently), in the form of issue 0130 (approve the gallery images with the note mark and the detail's buttons); no image was replaced.
- **The `branch:` field of the package's issues stays mixed** (`wp-tooling`, `tooling-gate`, `tooling-nixos`): `issues/README.md` allows the plan branch or the package branch.

## Left to the builder

- The increment limit's exact value, from the measurements, with its reason in the reference.
- The order of tasks inside each plan.
- Whether the parked perf counts go into issue 0127 or a new `waiting` issue.

## Hand-off

**Base:** `wp-notes` at `aba7faa`, handed off and not merged yet; `main` is at `785acf5`. Three packages sit on this package's Plan 1 state `dadb96c`: `wp-bundled-rule-sets` and `wp-about` (both handed off) and `wp-colour-schemes` (Plan 3 open on `colour-schemes-builtin`). They move onto this head with `git rebase --rebase-merges --update-refs --onto wp-tooling dadb96c colour-schemes-builtin`, then `npm run check`.

**Head:** the commit that adds this section. The two plans were merged with `--no-ff` (`452cc8b` tooling gate, `9c2699a` tooling nixos), each after its task reviews, a whole-plan review and one fix wave. The package was then reviewed as a whole against its base, and its points are fixed in `e7b0083`; `npm run check` passed there (the perf gate skipped, since nothing it measures changed after it passed with all 43 scenarios within 0.3 % of the baseline at `c7d9267`). The full e2e ran at `c557b3b` (Plan 2's last task) with the nixos-26.11 browsers:
- Chromium and Firefox: 2650 tests, 2508 passed, 64 skipped by their own conditions, 78 failed. 75 of them are gallery images: the 29 per browser of issue 0130 (approve the gallery images with the note mark and the detail's buttons) and the 17 of issue 0151 (approve the gallery images the browsers of Playwright 1.64 draw differently). One help dialog test failed once under load and passed in two reruns; the two overlay scrollbar tests were fixed after the run.
- WebKit with `--workers=1`: 1325 tests, 962 passed, 357 skipped, 6 failed on download names, fixed after the run.
- Every spec changed after that run passes in each browser it runs in: overlay and classic scrollbars, `save`, `ics-export`, and `typst-export` with `typst-templates` again at `e68250a` (Chromium and Firefox 44 passed, WebKit 22 passed). No second full run here: the code is the same apart from those specs, comments and docs, and the colour package's hand-off runs the full e2e on the rebased stack.

### What the package changes

- **Perf gate (issue 0019, the growth check of the performance gate is not sensitive enough):** every scenario also runs at 4×, and a scenario fails when its increment ratio `(work16 − work8) / (work8 − work4)` is over `INCREMENT_LIMIT` 3.3, beside `work16 / work8` over 2.2. A missing count, no growth from 4× to 8× or a shrink from 8× to 16× fail on their own. The 4× count never enters `tests/perf/baseline.json`; `--update` refuses on every growth finding. `AGENTS.md` "Performance", `docs/dev/en/reference/test-strategy.md` (how the limit was set, how to read a tripped ratio, the blind spot of issue 0134) and `scripts/perf-verdict.ts` say so.
- **Vitest (issue 0004, replace `vitest run --dir tests` with a test exclude):** `test.exclude` keeps `e2e/` and `.direnv/` out; the `test` script is plain `vitest run`.
- **eslint (issue 0054, npm audit reports deepmerge and minimatch in dev tools):** eslint 10.15.0 and typescript-eslint 8.73.0, so the tree holds only minimatch 11.
- **Dev shell (issue 0021, move the dev shell to nixos-26.11):** nixpkgs `ddb397f`: Node 24.22.3, Typst 0.15.1, Valgrind 3.27.1, Playwright driver 1.64.1 with `@playwright/test` 1.64.1, Firefox ESR 153.8.0esr (the build target stays `firefox153`), Nix 2.35.6.
- **CI (issue 0022, move the CI runners to ubuntu-26.04):** the Nix action installs Nix 2.35.6 with its tarball hash; every workflow runs on `ubuntu-26.04`.
- **Checks in the new shell:** the tests query compiled documents with `typst eval "query(<label>)" --in file.typ` and so need Typst 0.15 or later (the library still accepts 0.14); REUSE lints with `--no-multiprocessing`; `limitsPlan` holds the 2000 overrides and the maintainer wrote the perf baseline with the new tools (issue 0127, perf baselines for the note, override and exception edits, the list of both, and the nixos-26.11 tools).
- **Typst versions (issue 0106, the Typst export checked with other Typst versions):** Typst 0.13.1 stops every built-in template with the version message, 0.14.2 compiles them; `docs/dev/en/reference/typst-export.md` records both with the nixpkgs revisions.
- **e2e for the Playwright 1.64 browsers:** the overlay scrollbar spec hides Chromium's scrollbars through the DevTools protocol, since Chromium 156 ignores the overlay scrollbar flag; the download name specs expect the same name in all three browsers, since WebKit keeps the spaces now.
- **Docs:** `docs/ai-tooling.md`, `build-and-ci.md`, `build-and-ci-choices.md`, `typst-export.md`, `test-strategy.md` and `roadmap.md` follow the new tools.

### The calls

The design's "Calls" sections hold every call with its reason. Those a reviewer of the squash should know first: the increment limit 3.3 from measured ratios and a planted quadratic step; no 4× count in the baseline; limits and baseline raised only with the maintainer's approval; the tests need Typst 0.15 for `typst eval` while the templates keep 0.14; REUSE in one process because of the agent sandbox; the maintainer's perf approval with `limitsPlan`'s overrides; the e2e changes for the new browsers.

### Landing before 16 December 2026

CI's nixos-26.05 shell fails from 16 December 2026 (issue 0021). The way with the least work is to land this package with the packages below and above it before then.

If only `main` can move in time, these steps take the shell move onto `main` alone. `main` has never run its checks with the new tools, so expect more than this list.
1. **`flake.nix` by hand:** the input `github:NixOS/nixpkgs/nixos-26.11`, both `lib.optionals stdenv.hostPlatform.isLinux`, and the comment "nixpkgs 26.05 was the last release supporting it". Commit `b622c77` doesn't apply there only because `main`'s default shell still lists `typst` at another place.
2. **`flake.lock` from this branch, byte for byte** (`main`'s lock equals the one this package started from), not a new `nix flake update`: `main` then gets nixpkgs `ddb397f`, which the Nix version of step 4 belongs to.
3. **`package.json` and `package-lock.json` of `b622c77`** apply as they are (`@playwright/test` 1.64.1).
4. **Commit `b313b9d`** (the Nix action) applies as it is.
5. **Commit `16e7f3b`** (the runners): the workflows and `build-and-ci.md` apply; `build-and-ci-choices.md` and issue 0022 need the same lines by hand.
6. **`e2e/overlay-scrollbars.spec.ts` from this branch as a whole file:** `main`'s copy equals this package's base, and Chromium 156 ignores the flag it uses.
7. **The perf baseline on `main`:** CI runs the perf gate, which fails with `otherEnvironment` until the maintainer runs `npm run perf -- --update` on `main` and approves it. This branch's baseline doesn't fit `main`'s scenarios.
8. **`main`'s own runs:** `npm run check`, then the e2e with the gallery under Playwright 1.64; `main`'s gallery images are older, so its set of changed images differs from issue 0151's. Agents in the sandbox also need `reuse --no-multiprocessing lint` in `main`'s `check` script.
9. When the stack lands later, its copies of these lines conflict: take the stack's.

### For the maintainer

- **Push and CI:** issues 0021 and 0022: the first CI run on `ubuntu-26.04`, `seed-cache` before `check`; close Dependabot's pull request for the nixos-26.11 move.
- **Approvals:**
  - issue 0151 (17 gallery images the Playwright 1.64 browsers draw differently), together with issue 0130 (58 images of the notes package): until both are approved, `e2e/gallery.spec.ts` fails on 75 images in Chromium and Firefox; CI runs no e2e;
  - issue 0136 (approve the transitive package @isaacs/nonrecursive-glob-match): its option (b) reverts the eslint update and reopens issue 0054;
  - issue 0134 (the increment ratio of the compact write scenario reads low): option 1 now needs a baseline update of its own.
- **Dated:** issue 0135 (npm audit reports cross-spawn under eslint): the fix can be installed from 13 December 2026.
- **`.git/config.lock`:** an empty, read-only lock file from 3 December 2026 23:56 is in the checkout again; it breaks `git config` writes and needs removing outside the sandbox.

### Issues

- **Closed:** 0004, 0019, 0054, 0106, 0127.
- **Waiting:** 0021, 0022, 0134, 0136, 0151.
- **Open:** 0135.

### Next

The stacked packages are rebased onto this head (command under "Base"); expect a conflict in `e2e/help-guides.spec.ts`, which this package and `wp-colour-schemes` both change. The About page's gallery images (issue 0143, approve the gallery images of the About page) were taken with the Playwright 1.59 browsers and are checked again under 1.64 at the colour package's hand-off. Then `wp-colour-schemes` continues at Plan 3 Task 3 and is handed off. After that no new package starts: the maintainer wants a v0.5 release from that state first (decided on 3 December 2026).
