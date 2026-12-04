<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Print Font Scope Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The embedded print font leaves version 1, two version 2 issues ask about fonts, and the baselines the maintainer approved on 30 November 2026 are written (issues 0073 and 0110).

**Architecture:** Docs and issue changes in Task 1; the perf baseline in Task 2, adding only the 21 new entries; the gallery screenshots in Task 3, replacing only the 62 images issue 0110 lists. No product code changes.

**Tech Stack:** Markdown docs and issues; `npm run perf` (Valgrind); Playwright 1.59.1; `jq`.

**Spec:** `docs/superpowers/specs/2026-11-30-print-font-scope-design.md`

## Global Constraints

- Docs: reference states facts about what is built; explanation gives reasons; no pointers to reviews, sessions, plans, designs or `docs/superpowers/`; docs and code never cite `docs/SPEC.md` (issues may); every issue number carries a short description.
- Spec status lines keep the form the spec status check requires (`npm run check` fails otherwise).
- Issues: the fields of `issues/README.md`, `priority` from 1 (high) to 3 (low); a commit that closes an issue sets `status: done`, `closed:` and `branch:` in the same commit.
- `tests/perf/baseline.json`: only the 21 entries issue 0073 lists are added; no existing entry changes. The commit message records the maintainer's approval of 30 November 2026.
- `e2e/__screenshots__/`: only the 31 images per browser (Chromium, Firefox) that issue 0110 lists are replaced, with `--update-snapshots=changed` on `e2e/gallery.spec.ts`; never `npm run test:e2e:update`.
- Commands: npm scripts only, never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand; one check, suite or e2e at a time, `free -m` first, no start under 3 GB available; e2e as `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- …`.
- Git: `git add` in its own call, then `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call; never `git stash`, `git reset`, `git checkout --`, `git restore`, `git show HEAD:<path> > <path>`; never push, tag, sign or amend.

## Review Focus

1. A doc or open issue still plans the embedded font for version 1 after Task 1: a reader would think it is still coming. Task 1 Step 6 greps for it.
2. An existing perf entry changes in Task 2: that would raise or lower a baseline without approval. Task 2 Step 5 compares every existing entry.
3. A gallery image other than issue 0110's differs before the update in Task 3, for example one the rule sets package changed: replacing it would approve something nobody looked at. Task 3 Step 2 stops on it.
4. `--update-snapshots=changed` touches more files than the 62: Task 3 Step 4 counts and names them.
5. The two new issues read as version 1 work or as calls waiting for the maintainer: Task 1 Step 4 sets their Context and status.

---

### Task 1: The print font leaves version 1, and two version 2 issues

**Files:**
- Modify: `docs/SPEC.md` (status line of "Delivery format", around line 16; status line and the table row "Font for print/PDF" of "Controls, icons and fonts", around lines 232 and 238; status line of "Architecture, technology and tests", around line 266; the size budget sentence, around line 285)
- Modify: `docs/dev/en/explanation/pdf-with-typst.md:13`
- Modify: `issues/0119-the-help-takes-over-a-quarter-of-the-size-budget.md` (the sentence "Version 1 still adds parts …")
- Modify: `issues/0055-move-the-spec-into-the-docs.md:119` (the row "Controls, icons and fonts")
- Create: `issues/0124-version-2-an-embedded-font-for-the-print-view.md`, `issues/0125-version-2-fonts-users-give-to-typst.md` (numbers as the next free ones; check `issues/` first)

**Interfaces:**
- Produces: the two issue numbers and titles, which the hand-off names.

- [x] **Step 1: The spec.**
  - "Delivery format": drop "and the embedded font" from the parts planned for version 1; the version 2 part names the Pro HTML's WASM and its fonts.
  - "Controls, icons and fonts": the status line lists the icons' licence notice and the colour picker as planned for version 1, and "whether the print view gets an embedded font" as planned for version 2; the row "Font for print/PDF" goes (what is built is in `docs/dev/en/reference/controls.md`, "Fonts", and `docs/dev/en/reference/typst-export.md`, "Fonts" — check both say it: the print view uses the app's sans-serif font, the templates use Typst's built-in Libertinus Serif).
  - "Architecture, technology and tests": drop "a font in the size budget" from the version 1 parts; the version 2 part names the Pro HTML's fonts with its PDF made in the page.
  - The size budget sentence: "Standard HTML under 2.5 MB, measured uncompressed, including help and templates."
  - Keep: "No `fetch()` on local files: fonts and WASM are embedded inline", the Pro HTML feasibility test, the threat row of own Typst templates, the licence row of third-party fonts.

- [x] **Step 2: The explanation.** `pdf-with-typst.md:13`: the budget "holds the bundled Typst templates and the help"; add the reason no font is embedded in version 1: Typst has Libertinus Serif built in, which the templates use, the print view uses the app's sans-serif font, and a font would cost size budget; the questions for version 2 are in the two new issues (each with its short description).

- [x] **Step 3: Issues 0119 and 0055.**
  - 0119: the sentence names the parts version 1 still adds without the font (for example the About / Licenses page, which the spec's "Architecture, technology and tests" plans), and that every new help topic adds to both blocks. Status and branch stay.
  - 0055, row "Controls, icons and fonts": the planned parts are the icons' licence notice and the colour picker; add that the font row's built parts are in `controls.md`, "Fonts", and `typst-export.md`, "Fonts", and that the embedded font left version 1 (the two new issues). The row "Delivery format" (line 87, "the embedded fonts and WASM stay as tracking") stays: that is the Pro HTML's.

- [x] **Step 4: The two issues.** Copy `issues/_template.md`; `status: open`, `priority: 3`, `area: print, Typst export`, `created: 2026-11-30`. Each Context says it is version 2 scope and why version 1 has no embedded font. Each has the question, the options and a recommendation in Notes, and acceptance criteria as `- [ ]`.
  - **An embedded font for the print view, or only Typst's:** options — keep the app's sans-serif font in the print view (today); embed one OFL font for the print view (its size against the budget, issue 0119); embed Libertinus Serif so that print and PDF look alike. Recommendation: keep the system font unless the Pro HTML bundles a font for Typst anyway; then the print view of the Pro HTML may use that font at no extra size.
  - **Fonts users give to Typst:** options — none, Typst's built-in fonts only; for the `.typ` export nothing is needed, since the person's own Typst sees the fonts installed on their computer (check `typst-export.md`, "Fonts", for what the bundled templates do); in the Pro HTML, font files the person picks, kept in the plan file as Base64 with a size limit and a licence note, as template images are; or kept per device in the browser's storage. Recommendation: decide with the Pro HTML's feasibility test; lean to fonts in the plan file with a size limit, since a plan file already carries its templates and images.

- [x] **Step 5: Run the check.** `free -m`, then `npm run check:fast`. Expected: exit 0 (the spec status, citation, docs style and link checks pass).

- [x] **Step 6: Grep for what is left.** `grep -rn -i "embedded font\|one font\|a font in the size budget\|font for print" docs/SPEC.md docs/dev docs/user README.md issues/` — every hit is version 2, a general rule, a closed issue (history, unchanged), or one of the two new issues. List the hits in the report.

- [x] **Step 7: Commit.** `npm run check` (perf skips when nothing it measures changed), then commit "Take the embedded print font out of version 1" with the files above.

### Task 2: The perf baselines of issue 0073

**Files:**
- Modify: `tests/perf/baseline.json`
- Modify: `issues/0073-perf-baselines-for-the-edit-scenarios.md`

**Interfaces:**
- Produces: the list of existing scenarios whose count now differs from its entry, with the percentages, for the hand-off.

- [x] **Step 1: Keep a copy.** `cp tests/perf/baseline.json "$TMPDIR/baseline.before.json"`. The 21 names are the ones issue 0073's second acceptance criterion lists.

- [x] **Step 2: Run the update.** `free -m`, then `npm run perf -- --update 2>&1 | tee "$TMPDIR/perf-update.log"`. Expected: "perf: wrote tests/perf/baseline.json". If it prints "not updated" (a scenario grows faster than its input), put the copy back with `cp "$TMPDIR/baseline.before.json" tests/perf/baseline.json`, stop, and report BLOCKED with the growth lines.

- [x] **Step 3: Same tools.** `jq -r '.node, .valgrind'` on both files gives the same two lines. If not, put the copy back, stop and report BLOCKED: counts of another Node or Valgrind are not comparable.

- [x] **Step 4: Add only the new entries.**

```bash
jq -S --indent 2 -s '.[0] as $old | .[1] as $new | $old | .work += ($new.work | with_entries(select($old.work[.key] == null)))' \
  "$TMPDIR/baseline.before.json" tests/perf/baseline.json > "$TMPDIR/baseline.merged.json"
cp "$TMPDIR/baseline.merged.json" tests/perf/baseline.json
```

- [x] **Step 5: Verify the merge.**
  - `jq -r -s '(.[1].work|keys) - (.[0].work|keys) | .[]' "$TMPDIR/baseline.before.json" tests/perf/baseline.json` prints exactly the 21 names, no other.
  - `jq -s '.[0].work as $o | .[1].work as $m | [$o | keys[] | select($o[.] != $m[.])] | length' "$TMPDIR/baseline.before.json" tests/perf/baseline.json` prints `0`.
  - From `$TMPDIR/perf-update.log`, list each existing scenario whose line shows a change against the baseline, with its two percentages, in the report.

- [x] **Step 6: The gate passes.** `npm run perf -- --no-cache`. Expected: "perf: passed".

- [x] **Step 7: Close issue 0073.** `status: done`, `closed: 2026-11-30`, `branch: wp-print-font-scope`; both open criteria checked; a line in Notes: the maintainer approved the 21 entries on 30 November 2026, they were written with `npm run perf -- --update` and only they were added, and the existing entries stayed (name the scenarios whose counts differed and by how much, if any).

- [x] **Step 8: Commit.** `npm run check:fast`, then commit "Write the perf baselines of the edit scenarios" with a body that says: "The maintainer approved these 21 entries on 30 November 2026 (issue 0073, perf baselines for the edit scenarios). Only they were added; the existing entries are unchanged."

### Task 3: The gallery images of issue 0110

**Files:**
- Modify: the 62 files in `e2e/__screenshots__/gallery.spec.ts/` that issue 0110 lists (`<image>-chromium-linux.png` and `<image>-firefox-linux.png`)
- Modify: `issues/0110-approve-the-gallery-images-with-the-help-button.md`

**Interfaces:**
- Consumes: nothing from Tasks 1 and 2.

- [x] **Step 1: The 31 names.** From issue 0110's list: `toolbar-light`, `toolbar-dark`, `toolbar-forced-colors`, `file-status-light`, `file-status-dark`, `controls-light`, `controls-dark`, `controls-forced-colors`, `main-tiles-light`, `main-tiles-dark`, `main-columns-light`, `main-columns-dark`, `main-tiles-forced-colors`, `main-tiles-768-light`, `main-tiles-768-dark`, `main-columns-768-light`, `main-columns-768-dark`, `main-tiles-1100-light`, `main-tiles-1100-dark`, `main-columns-1100-light`, `main-columns-1100-dark`, `main-tiles-1920-light`, `main-tiles-1920-dark`, `main-columns-1920-light`, `main-columns-1920-dark`, `main-tiles-rtl-light`, `main-columns-rtl-light`, `dialog-light`, `dialog-dark`, `day-detail-light`, `day-detail-dark`.

- [x] **Step 2: Run the gallery as it is.** `free -m`, then `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox 2>&1 | tee "$TMPDIR/gallery-before.log"`. Expected: 62 failed, and the images named in the failures (`grep -oE "[a-z0-9-]+-(chromium|firefox)-linux\.png"` on the log, or the diff images under `test-results/`) are exactly the 31 names in each browser. Any other failing image: stop, change nothing, and report BLOCKED with its name and what differs.

- [x] **Step 3: Update the changed images.** `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox --update-snapshots=changed`.

- [x] **Step 4: Count the files.** `git status --short e2e/__screenshots__` lists exactly 62 modified files, the 31 names with `-chromium-linux.png` and `-firefox-linux.png`, and nothing added or deleted. Anything else: report BLOCKED (don't undo with git; say which files).

- [x] **Step 5: The gallery passes.** The command of Step 2 again. Expected: no failure.

- [x] **Step 6: Close issue 0110.** `status: done`, `closed: 2026-11-30`, `branch: wp-print-font-scope`; both criteria checked; a line in Notes: the maintainer approved replacing the baselines as they are on 30 November 2026, keeping the labelled "Hilfe" button.

- [x] **Step 7: Commit.** `npm run check:fast`, then commit "Replace the gallery images with the help button" with the 62 images and the issue, and a body naming the approval of 30 November 2026.
