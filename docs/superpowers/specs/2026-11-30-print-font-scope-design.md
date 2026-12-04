<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Print font scope: design of the work package `wp-print-font-scope`

**Package:** `wp-print-font-scope`, from `wp-rule-sets` at `e50aeb3`. A small package the maintainer asked for on 29 and 30 November 2026, done right after the rule sets package without the "Choose" step.

## Intent

The spec plans "one embedded OFL font, only for Typst or the print view" for version 1. In version 1 the only user of such a font would be the print view, which uses the browser's sans-serif system font today; Typst has Libertinus Serif built in, and the bundled `.typ` templates use only it (`docs/dev/en/reference/typst-export.md`, "Fonts"). The real need for a bundled font is the Pro HTML's Typst as WebAssembly in version 2, which has no system fonts. A font costs size budget, which the help already takes a quarter of (issue 0119, the help takes over a quarter of the size budget). So the font leaves version 1, and two questions about fonts go to version 2.

The maintainer also approved, on 30 November 2026, two baselines that waited for them: the gallery images with the help button (issue 0110) and the perf baselines of the edit scenarios (issue 0073). They are done here.

## Scope

1. **The font leaves version 1** in every place that plans it for version 1:
   - `docs/SPEC.md`, the status lines of "Delivery format", "Controls, icons and fonts" and "Architecture, technology and tests" ("a font in the size budget"), the row "Font for print/PDF" of "Controls, icons and fonts", and the size budget sentence of "Architecture, technology and tests" ("including help, templates and one font");
   - `docs/dev/en/explanation/pdf-with-typst.md`, the sentence that the budget "is planned to hold one font as well";
   - issue 0119, which counts "the embedded font" among the parts version 1 still adds to the budget; only that sentence changes, and the issue stays open without a branch;
   - issue 0055 (move the spec into the docs), whose row for "Controls, icons and fonts" lists the embedded font among the planned parts.
   The parts about fonts in the Pro HTML (its feasibility test, the threat row of own Typst templates, "No `fetch()` on local files: fonts and WASM are embedded inline") and the licence row for third-party fonts stay: they are version 2, or rules that hold for any embedded file.
2. **Two version 2 issues:**
   - whether the print view gets an embedded font of its own, or only Typst has one (Libertinus Serif, built in);
   - whether users can give Typst their own fonts, and if so how.
3. **Issue 0073:** the perf baselines of the 21 scenarios it lists, from `npm run perf -- --update`, with the 17 existing entries left exactly as they are.
4. **Issue 0110:** the 31 gallery images per browser it lists, replaced as they are.

Issues 0073 and 0110 are set to `in-progress` with `branch: wp-print-font-scope` in the design's commit.

Not in this package: issue 0060 (logo and icon), which goes into the About / Licenses package; issue 0123 (a settings e2e test fails on the live line's no-break space).

## Calls

- **The spec's row "Font for print/PDF" goes, and the status lines keep a version 2 note:** what is built is already in reference (`controls.md`, "Fonts": the print view uses the app's sans-serif font; `typst-export.md`, "Fonts": the templates use Typst's built-in Libertinus Serif), and the spec holds no built parts. The status lines name whether the print view gets an embedded font, and the fonts of the Pro HTML's Typst, as planned for version 2, so nothing reads as dropped without a trace.
- **The two font issues are `open`, not `waiting`, priority 3:** they are version 2 scope, which each states in its Context, and a font is no call AGENTS.md reserves for the maintainer. Each states the question, the options and a recommendation; the person who plans version 2 decides.
- **The gallery update runs only on the gallery spec, in Chromium and Firefox, with `--update-snapshots=changed`,** not `npm run test:e2e:update`: that script rewrites every screenshot of all three browsers whether it changed or not, and the approval covers the images issue 0110 lists. First `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox` must fail on exactly those 31 images per browser, the same check the rule sets hand-off made on its full run; then the same command with `--update-snapshots=changed`; after it, `git status` shows exactly those 62 files and the gallery spec passes. Any other changed image, for example one the rule sets package changed on screen, stops the task and goes back to the maintainer.
- **Only the 21 new perf entries are added:** `npm run perf -- --update` rewrites every entry with the current counts, but issue 0073 asks for "only these twenty-one new entries" with "the existing entries unchanged", and changing an existing value needs its own approval. The task copies `tests/perf/baseline.json` first, runs the update, and writes into the copy the 21 new entries from the written file (with `jq`, keys sorted as the script sorts them), then puts the merged copy in place. A growth failure ("not updated") stops the task. Where an existing scenario's count now differs from its entry, the task reports the numbers, and the hand-off names them for the maintainer; the entries stay. `npm run perf -- --no-cache` must pass with the merged file. The commit message records the maintainer's approval of 30 November 2026, as the perf gate asks.
- **Both baseline issues close with the approval date** in the commit that writes their baselines.

### Calls made while building the plan

- **`controls.md` says the print view sets no font of its own:** its "Fonts" spoke only of the UI, and the spec's row, which said what the print view uses, is gone; one sentence keeps the fact in reference.
- **Citations name `typst-export.md`'s "Typst version" and its "Fonts" bullet,** since the page has no "Fonts" heading.
- **Six existing perf scenarios drifted and keep their entries:** `read:manyDroppedEntries` +1.8 % / +1.3 %, `readAndCompute:limitsPlan` −0.8 % / +3.9 %, `check:earlyEasterRanges` −1.4 % / −0.2 %, `check:calendarRangesOffWeekday` +2.6 % / −0.4 %, `write:limitsPlan` +1.1 % / +1.1 %, `icsSource:readLimits` +2.6 % / +3.5 % (8× / 16×), all inside the gate's 5 %; changing an entry needs its own approval.
- **The three rule set plans get their checkboxes ticked here,** as `CLAUDE.md` asks; they were left open when that package was handed off.
- **Issue 0126 (the iCal reader skips a long event of restlos's own calendar file)** was opened when a random property of the calendar file writer failed once in `npm run check`; the code is older than this package, and the check passed on the next run.

## Plans

One plan, `print-font-scope-work` (`docs/superpowers/plans/2026-11-30-print-font-scope.md`), with three tasks: the font out of version 1 with the two issues; the perf baselines; the gallery baselines.

## Left to the builder

- The issue numbers and titles of the two new issues, their area, and their options.
- The exact wording of the changed status lines and sentences, within the docs style rules and the spec status check.

## Hand-off

**Base:** `wp-rule-sets` at `e50aeb3`, which waits for the maintainer's merge with the packages below it (`wp-calendar-sources`, `wp-settings-recovery`, `wp-exports`, `wp-help`). After those merges, `wp-print-font-scope` is rebased with `git rebase --rebase-merges --update-refs --onto main e50aeb3 wp-print-font-scope`.

**Head:** the commit that adds this section. The one plan was merged with `--no-ff` (`9fb4e81`) after its final review and one fix wave; the package was then reviewed as a whole against its base, and its three Minor points are fixed in this commit. `npm run check` passed with 5172 tests in 188 files; its perf gate passed in Task 2 with the merged baseline and skipped after it. `npm run test:e2e` at `6f1a004` passed in full: 2490 tests in Chromium and Firefox, none failed, 64 skipped by their own conditions; then WebKit with `--workers=1`, 920 passed, none failed, 357 skipped. With issue 0110's images replaced, it is the first full run since the help package without a failure.

### What the package changes

- **The embedded print font leaves version 1:** the spec's status lines of "Delivery format", "Controls, icons and fonts" and "Architecture, technology and tests" name the print view's font and the Pro HTML's fonts as version 2; the row "Font for print/PDF" is gone, since `controls.md` ("Fonts") and `typst-export.md` ("Typst version", "Fonts") say what is built; the size budget counts the help and the templates. `pdf-with-typst.md` gives the reason, and issues 0119 (the help takes over a quarter of the size budget) and 0055 (move the spec into the docs) follow.
- **Two version 2 issues:** 0124 (version 2: an embedded font for the print view) and 0125 (version 2: fonts users give to Typst), each with options and a recommendation.
- **The approved baselines:** the 21 perf entries of issue 0073 (perf baselines for the edit scenarios), with the 17 existing entries unchanged, and the 62 gallery images of issue 0110 (approve the gallery images with the help button), replaced as they are; both issues are closed with the approval date of 30 November 2026.
- **Progress marks:** the step checkboxes of this package's plan and of the three rule set plans are ticked.

### The calls

The design's "Calls" and the calls made while building the plan above stand. The package review's three Minor points were taken:

- **Issue 0073's note names all six drifted scenarios,** `write:limitsPlan` included, and says the others stayed within 1 %.
- **Issue 0110's note names the command** that replaced the images and why it was not `npm run test:e2e:update`.
- **Issue 0124's first criterion** lets the choice be made with the Pro HTML's feasibility test or when the standard HTML's size budget is next weighed.

### For the maintainer

- **Perf drift:** six existing scenarios count up to 3.9 % more than their entries (listed under the plan's calls), inside the gate's 5 %. Refreshing those entries needs your approval; nothing waits on it.
- **Issue 0126** (the iCal reader skips a long event of restlos's own calendar file): a random property of the calendar file writer fails now and then; `npm run check` can fail on it until the writer splits long runs. The seed that replays it is in the issue.

### Issues

- **Closed:** 0073 (perf baselines for the edit scenarios), 0110 (approve the gallery images with the help button).
- **Opened:** 0124 (version 2: an embedded font for the print view), 0125 (version 2: fonts users give to Typst), 0126 (the iCal reader skips a long event of restlos's own calendar file).
- **Updated:** 0055 (move the spec into the docs: the row of "Controls, icons and fonts"), 0119 (the help takes over a quarter of the size budget: the parts version 1 still adds).

### Next

The next package is chosen as `docs/dev/en/howto/work-packages.md` says ("Choose"). The About / Licenses package takes the logo (issue 0060, logo and icon) with the files in `.superpowers/sdd/logo-inbox/`.
