<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Tooling NixOS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The dev shell runs on `nixos-26.11` with `@playwright/test` matching its `playwright-driver`, CI runs on `ubuntu-26.04` with the matching Nix action, and the Typst export is checked with the new Typst and with Typst 0.13 (issues 0021, 0022, 0106).

**Architecture:** One commit moves the flake and the Playwright pin together; the session then restarts inside the new shell, so every later check runs with the new tools; the Nix action and the runner pin follow as commits of their own; the perf counts and any changed screenshots are measured and parked for the maintainer.

**Tech Stack:** Nix flakes, GitHub Actions, npm, Playwright, Valgrind, Typst.

**Spec:** `docs/superpowers/specs/2026-12-01-tooling-design.md` ("Plan 2", "Calls", the calls made while building Plan 1). Code places: `.superpowers/sdd/choose-2026-12-01/survey.md` section 2, `.superpowers/sdd/choose-2026-12-01/design-check.md`.

## Global Constraints

- Start on or after 2026-12-03, from the released `nixos-26.11` channel (nixpkgs issue 567567), not the beta.
- Every `nix` command runs on its own, never in a compound command (CLAUDE.md); `nix flake update` needs network.
- `@playwright/test` must match the dev shell's `playwright-driver` version exactly (AGENTS.md "Dependencies"); follow `docs/dev/en/howto/dependency-update.md`.
- Never write `tests/perf/baseline.json` (`npm run perf -- --update` needs the maintainer's approval); never `--update-snapshots` (changed images wait in a `waiting` issue); `GROWTH_LIMIT` and `INCREMENT_LIMIT` are raised only with the maintainer's approval.
- The flake/Playwright commit, the Nix action commit and the runner commit each apply to `main` alone, checked with `git apply --check` in a detached worktree on `main` (nobody commits there; remove it afterwards).
- Commands: npm scripts only, never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand; one check, suite, perf or e2e at a time, `free -m` first; e2e as `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- …`, WebKit with `--workers=1`.
- Git: `git add` in its own call, then `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call; never `git stash`, `git reset`, `git checkout --`, `git restore`; never push, tag, sign or amend.

## Review Focus

1. A check run after the flake commit but still in the old shell reports the old tools as passing: every check after Task 1 names the Node, Valgrind, Typst and Playwright versions it ran with, and they match the new shell. Task 2 verifies it first.
2. A new `playwright-driver` changes e2e behaviour or screenshots in one engine only: the full e2e runs in all three browsers, WebKit separately; each changed image is listed, none updated. Task 5.
3. A new V8 moves `sourceEvents:longRun` (3.02) over `INCREMENT_LIMIT` 3.3: every scenario's increment ratio is re-measured and a trip is read by the reference's rule, not fixed by raising the limit. Task 3.
4. The new Firefox ESR has another major than the build target `firefox153` (`vite.config.ts:19`): the target and `docs/dev/en/reference/browsers-and-file-urls.md` follow. Task 2.
5. A commit that doesn't apply to `main` alone (the lockfile differs from `main`): the hand-off says how the maintainer redoes it there. Task 4.

---

### Task 1: The flake and the Playwright pin

**Files:**
- Modify: `flake.nix` (`inputs.nixpkgs.url`, the comment naming the release), `flake.lock`, `package.json` (`@playwright/test`), `package-lock.json`

- [x] **Step 1: Confirm the release** is out (the `nixos-26.11` channel announced as released, nixpkgs issue 567567); if not, stop (BLOCKED).
- [x] **Step 2: Move the input** to `github:NixOS/nixpkgs/nixos-26.11` and run `nix flake update` alone.
- [x] **Step 3: Read the new versions** with `nix` commands run alone (e.g. `nix eval --raw .#devShells.x86_64-linux.default…` or `nix develop --command node --version` as one `nix` command): Node, Valgrind, Typst, `playwright-driver`, Firefox ESR, Nix; write them into the report.
- [x] **Step 4: Pin `@playwright/test`** to the `playwright-driver` version exactly, by `dependency-update.md` (registry `registry.npmjs.org` only); review the lockfile diff (only Playwright's tree).
- [x] **Step 5: Commit** the four files as one commit "Move the dev shell to nixos-26.11 and pin Playwright to its driver". Don't run `npm run check` yet: this shell still has the old tools.
- [x] **Step 6: Hand-over point.** Report DONE with the versions; the controller asks the maintainer to restart Claude Code inside the new `nix develop` (direnv reload), which only a person can do. Tasks 2–5 run after that restart.

### Task 2: Checks in the new shell

**Files:**
- Modify: `vite.config.ts` and `docs/dev/en/reference/browsers-and-file-urls.md` only if the Firefox ESR major changed; the pages that name versions (`docs/ai-tooling.md`, `docs/dev/en/reference/typst-export.md`, `docs/dev/en/reference/build-and-ci.md`, `docs/dev/en/explanation/build-and-ci-choices.md`, wherever `git grep` finds the old ones)

- [x] **Step 1: Verify the shell** (Review Focus 1): `node --version`, `valgrind --version`, `typst --version`, the Playwright driver version and `firefox-esr --version` match Task 1's report; if not, stop (BLOCKED: the session is still in the old shell).
- [x] **Step 2: `npm ci`**, then `npm run nixos-release` → it reports `nixos-26.11` as supported (its exit code alone proves nothing).
- [x] **Step 3: `npm run check:fast`** → passes, or each failure is fixed (a Typst or lint change) or parked in an issue.
- [x] **Step 4: Firefox ESR** (Review Focus 4): if the major isn't 153, the build target and the browsers reference follow.
- [x] **Step 5: Version names in the docs** follow the new shell.
- [x] **Step 6: Commit** "Follow the nixos-26.11 tools in the build target and the docs" (skip if nothing changed).

### Task 3: The perf counts with the new tools

**Files:**
- Modify: `issues/0127-perf-baselines-for-the-note-and-override-edits.md` or a new `waiting` issue

- [x] **Step 1: `npm run perf -- --no-cache`** → if Node or Valgrind changed, it fails with `otherEnvironment` and still checks growth and the increment ratio.
- [x] **Step 2: Record** every scenario's 8× and 16× counts and its increment ratio (Review Focus 3); a scenario over 3.3 is read by the reference's rule for a tripped increment ratio and reported, never fixed by raising the limit.
- [x] **Step 3: Park the baseline** for the maintainer: the counts, the versions, and the command (`npm run perf -- --update` after approval), in issue 0127 (perf baselines for the notes scenarios) so one approval covers the five new scenarios and the new environment, or in a new `waiting` issue if 0127's scope doesn't fit; `tests/perf/baseline.json` stays untouched.
- [x] **Step 4: Commit** "Record the perf counts with the nixos-26.11 tools for the maintainer".

### Task 4: CI on ubuntu-26.04

**Files:**
- Modify: `.github/actions/nix/action.yml` (the Nix version and the tarball's SHA-256), `.github/workflows/check.yml`, `.github/workflows/seed-cache.yml` (two lines), `.github/workflows/dependency-review.yml` (`runs-on: ubuntu-24.04` → `ubuntu-26.04`), `issues/0022-move-ci-runners-to-ubuntu-26-04.md`

- [x] **Step 1: The Nix action:** the Nix version the new nixpkgs ships and its release tarball's SHA-256 (from the release's published checksum), as the action's comment requires; commit "Install the Nix of nixos-26.11 in CI".
- [x] **Step 2: The runners:** the four `runs-on` lines; `git grep ubuntu-24.04 -- ':!docs/superpowers'` empty (the pages that name the runner follow); commit "Run CI on ubuntu-26.04".
- [x] **Step 3: Apply to `main` alone** (Review Focus 5): in a detached worktree on `main` (`git worktree add --detach <dir> main`, run outside the sandbox if it refuses), `git apply --check` each of the three commits' patches (Task 1's, Step 1's, Step 2's) in order; record which apply; remove the worktree.
- [x] **Step 4: Issue 0022** gets `status: waiting` with what only the maintainer's push shows (`seed-cache` and `check` pass on `ubuntu-26.04`).

### Task 5: Typst, e2e and the issues

**Files:**
- Modify: `docs/dev/en/reference/typst-export.md`, `issues/0106-the-typst-export-checked-with-other-typst-versions.md`, `issues/0021-move-the-dev-shell-to-nixos-26-11.md`, a new `waiting` issue if screenshots changed

- [x] **Step 1: Typst 0.13:** compile each built-in template's single file with Typst 0.13 from an older nixpkgs (`nix shell github:NixOS/nixpkgs/<rev>#typst --command typst compile …`, one `nix` command) → each stops with the version message; if not, the library changes so it does, or an issue holds it.
- [x] **Step 2: `typst-export.md`** says which Typst versions were checked and when; issue 0106 closes with its criteria checked.
- [x] **Step 3: Full e2e** (Review Focus 2): Chromium and Firefox, then WebKit `--workers=1`; the 29 gallery images of issue 0130 (approve the gallery images with the note mark and the detail's buttons) are expected to fail; any other changed image goes into a new `waiting` issue in issue 0130's form, none updated; a behaviour change is fixed or parked.
- [x] **Step 4: Issue 0021** gets `status: waiting` with what only the maintainer can confirm (the push and CI run, the Dependabot pull request closed, the perf baseline approved in Task 3's issue).
- [x] **Step 5: Check and commit.** `npm run check` → passes apart from the perf gate's `otherEnvironment` (named in the report) if Node or Valgrind changed; commit "Check the Typst export with Typst 0.13 and the new shell, and park what the maintainer confirms".
