<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Work package: documentation rework, phases 3 and 4

As of 2026-11-20. Work package branch: `wp-docs-rework`.

**Base:** `wp-agent-working-mode` at `0fc1994` ("Agents work on their own in work packages until version 1 is done"). It waits for the maintainer's squash merge. After that merge, rebase onto `main` with `<last commit>` = `0fc1994`.

**Design:** `2026-11-14-documentation-rework-design.md` in this folder, "Phases", phases 3 and 4. This document adds only the scope and the calls.

## Scope

- **Plan 1, `docs-phase-3`:** the existing plan `../plans/2026-11-15-documentation-rework-phase-3.md`. Part one (reading the design documents) is done; the findings list waits for decisions. Part two (Tasks 3 to 8) is not started.
- **Plans 2 to 5, phase 4:** built UI behaviour as the design's phase 4 and issue 0055's phase 4 rows say (14 rows, more than the design's list), one move commit and one rewrite commit per page, then stage 2 of the citation rule. Split by page group, each plan on its own branch merged into `wp-docs-rework`:
  - **Plan 2, `docs-phase-4a`:** the calendar views, the day cell, the screen sizes, the start screen and the example plan.
  - **Plan 3, `docs-phase-4b`:** the calendar interaction with "Range rules", the day detail with "Detail view" and "Leave bar", and the calendar's keys.
  - **Plan 4, `docs-phase-4c`:** the allowance display, problems, colours, multilingual support, accessibility, and controls, icons and fonts.
  - **Plan 5, `docs-phase-4d`:** the remaining citations of the spec in code and docs, and stage 2 of the citation rule.
- Phases 5 (help foundation) and 6 (website) are not in this package. They come with the work packages that build the help and the first Pages release.

## Calls

- **The findings are decided by the agent.** The working mode replaces the maintainer's decisions in the phase 3 plan, Task 2 Step 6. Every decision keeps to the reference; a reason on a new explanation page comes from the spec, a repository page or issue, or a finding, and the findings list names the source of each answer.
- **Issue numbers move by one.** Issue 0058 is "Version 1" (from the base). The phase 3 plan's issue "checks before the first publication" becomes 0059; any further new issue takes the next free number.
- **Commits** use plain `git commit`, as `CLAUDE.md` says. The phase 3 plan's `git -c commit.gpgsign=false commit` form is replaced in every dispatch.
- **The question in issue 0038 (keep what matters from the AI design documents) whether `docs/superpowers/` stays** is reserved for the maintainer, since deleting it is theirs. It is parked: the issue gets `status: waiting` with the recommendation to keep the folder, because the work package procedure writes its designs and plans there.

## Plan 1 result: `docs-phase-3`

Merged into `wp-docs-rework` as `46ff549` on 2026-11-21, after task reviews of every task, a final whole-branch review and one fix wave (`84b25da`, `364f606`).

Rulings made during the plan, each with what it costs if wrong:

- Issue numbers moved by one: 0058 is "Version 1", the checks issue is 0059, the logo issue 0060. Cost: a renumber.
- Commits use plain `git commit` as a Bash call of its own. Cost: permission prompts.
- Implementers and reviewers run on Opus at medium effort; re-reviews of small fixes and mechanical parts on Sonnet. Cost: a weaker part needs a fix round.
- Task 8 was split into four parts by destination (reference pages; explanation pages with the new `file-format-choices.md`; how-tos, `ai-tooling.md`, `feasibility.md` and the `perf.js` comment; issues). Cost: more reviews.
- Within Task 8, `npm run check` ran before the last commit of each part, not before every page commit (about 30 runs of 10 minutes saved). Cost: an intermediate commit may fail the docs checks; the tip is green and the squash merge hides it.
- The "Decided" bullet "Three kinds of files": its "(German like the established `.urlaub.json`)" moved to `file-kinds.md` as one Why bullet, and the bullet was cut. Cost: one sentence.
- The cut "License:" table's third-party licences go to no page: each package carries its licence, the build collects them for the planned About page, and the obligations stay as tracking under "Licenses in the build". Cost: one table on `licensing.md` later.
- The hover principle (no control shows only on hover) has no reason: issue 0026's D5 gives its reason for the look of buttons, and the spec's WCAG 1.4.13 reason is for one control. Cost: a missing why.
- Vale (G5-18) is a row of decision record 0001's "Approaches considered" table, the record's home for rejected options. Cost: one moved row.
- The final fix wave took the two must-fix items and every small factual inaccuracy; left as they are: roadmap "Version 3 is only described", the wording ".ics and for a PDF" on `goals-and-scope.md`, the fixed-block sentence on `ui-principles.md`, the `AGENTS.md` link for one plan per file, "small and complete" on `pdf-with-typst.md`, issue 0055's row wording "cut where a page … states them". Cost: wording the maintainer can adjust.

## Plan 2 result: `docs-phase-4a`

Merged into `wp-docs-rework` as `0db0d26` on 2026-11-21, after task reviews of all four tasks, a final review and one fix (`856631e`).

Rulings made during the plan, each with what it costs if wrong:

- Plan 4b's keyboard shortcuts page owns the keys: 4b cuts the spec's "Calendar interaction" sentence on the view switch's focus and the key rows V, W and K as stated on `calendar-views.md`, or replaces that page's key sentences with a link. Cost: one duplicate sentence.
- A wrong fact on a reference page is fixed in the task's fix round even when a reviewer files it as minor. Cost: one more line in a fix commit.
- Each move commit also repoints open issues that cite the moved section for its built text. Cost: none.
- No issue for the 1.5rem-wide week-number target in the month columns: the code chose it on purpose and it meets WCAG 2.5.8's 24 px; `screen-sizes.md` states it. Cost: the maintainer files it if 40 px wide is wanted.
- Plan 4c's `multilingual-support.md` holds the language rule (German for "de" or "de-…"), and `start-screen.md` then links to it. Cost: one moved sentence.
- Plan 4c links "compact toolbar" on `calendar-views.md` to `controls.md` and adds to `screen-sizes.md` that the main screen's width also switches the compact toolbar below 32.5rem. Cost: one sentence.
- One style for quoting UI text across pages is left for later. Cost: uneven quoting.
- The final fix (two links) had no separate re-review: the controller read the three-line diff and `npm run check` resolves the anchor. Cost: a badly worded link sentence.

Left for the end of the work package: a rendered check that the day number never overlaps a lane (`day-cell.md`), through the end-to-end tests.

## Plan 3 result: `docs-phase-4b`

Merged into `wp-docs-rework` as `083e02d` on 2026-11-21, after task reviews of all three tasks (each with one fix round under the plan's rule that every wrong or imprecise fact gets fixed), a final review and one fix wave (`5d84795`).

Rulings made during the plan, each with what it costs if wrong:

- `screen-sizes.md`, "Breakpoints", holds the day detail's sheet threshold, which is measured on the calendar area including its padding; `day-detail.md` links to it. Cost: one moved line.
- When plan 4c moves "Problems", it cuts the spec's "**Detail view:** the day's problems as sentences in the overdraft colour" as stated on `day-detail.md`. Cost: a duplicate sentence.
- The final fix wave took the duplicates (the detail opening on `calendar-views.md`, the selection bar's place, the half-day rule), a key link and two code comments; it had no separate re-review because the controller read every hunk of the seven-line diff. Cost: a badly worded link sentence.

## Plan 4 result: `docs-phase-4c`

Merged into `wp-docs-rework` as `29bf830` on 2026-11-21, after task reviews of all six tasks (each with one fix round), a final review, one fix wave (`9edeae5`) and one wording commit (`4c3303f`).

New issues the moves found: 0061 (borders and day-type fills under 3:1 contrast), 0062 (catalog check misses holiday-data keys absent from the catalogs), 0063 (CSS check skips custom properties with a digit in their name).

Rulings made during the plan, each with what it costs if wrong:

- Issue 0032 (light/dark switch not instant in Firefox ESR) is done, so the colours' evidence sentence was cut; the reduced-motion reset is a plain fact on `colors.md`, "Mode". Cost: one lost observation, which stays in the issue.
- The CSS check is described once, on `controls.md`, "Styles"; its rules have their binding place by purpose: logical properties and no uppercase on `multilingual-support.md`, the colour rule on `colors.md`, the px and rem rules in `AGENTS.md`, "Sizes". Cost: a few links moved.
- `holiday-rules.md`, "Work week and week start", holds the week start; `multilingual-support.md` links. Cost: one sentence.
- The gallery's languages are stated on `multilingual-support.md`, "Pseudo-locales"; `test-strategy.md` links. Cost: one sentence.
- `accessibility.md` doesn't state WCAG AA contrast as built, because `colors.md`, "Contrast", and issue 0061 show it isn't met. Cost: one sentence.
- `accessibility.md`, "Live regions", holds the ARIA facts of the live regions; `screen-sizes.md`, "Hint line", holds what they say. Cost: two sentences.
- `controls.md`, "Dialogs and popovers", holds the popover's and the bottom sheet's behaviour; `day-detail.md` keeps the detail's own facts. Cost: one paragraph.
- The fix wave had no separate re-review; the controller read every hunk and reworded one sentence after it. Cost: a badly worded sentence.

Left for plan 5: `src/ui/screens/MainScreen.svelte:302` still cites the spec for "the allowance is always visible" (now `screen-sizes.md`, "Always in view"), and the comment at `src/ui/styles/tokens.css:49` names a maintainer's ruling instead of the rule itself.

## Plan 5 result: `docs-phase-4d`

Merged into `wp-docs-rework` as `043c8f2` on 2026-11-21, after task reviews of both tasks (Task 1 with one fix round), a final review and one fix wave (`793beec`).

Rulings made during the plan, each with what it costs if wrong:

- Stage 2 exempts, besides `issues/`, `docs/superpowers/` and the spec itself, the three checks of the spec and their four test files, because they name the file they check. Cost: a wider exemption than the design's wording.
- The allowlist allows one citing line per file: `AGENTS.md` (the authority rule) and `docs/dev/en/howto/docs.md` (the move steps, needed while planned parts still move). Cost: a second rule line needs an allowlist change.
- `README.md` points to the developer docs and the roadmap instead of the spec; `docs/ai-tooling.md` drops the spec's row. Cost: one sentence each.
- The "Delivery format" update note waiting in issue 0055 since phase 2 is written into `delivery-format.md`. Cost: none.
- The fix waves of plans 4 and 5 had no separate re-review; the controller read every hunk. Cost: a badly worded sentence.

## Hand-off

**Branch:** `wp-docs-rework`, built on `wp-agent-working-mode` at `0fc1994`. After the maintainer squash-merges `wp-agent-working-mode`, rebase with `git rebase --rebase-merges --update-refs --onto main 0fc1994 wp-docs-rework` (or onto the newest branch built on this one).

**What the package changes:**

- **Phase 3:** five new explanation pages (`roadmap.md`, `goals-and-scope.md`, `ui-principles.md`, `pdf-with-typst.md`, `file-format-choices.md`); the reasons and the rejected alternatives of the spec and the design documents moved there or into the existing explanation pages; the reference, explanation and how-to pages rewritten in their registers; issue 0059 (checks before the first publication) and issue 0060 (logo and icon) filed.
- **Phase 4:** the built UI behaviour moved from `docs/SPEC.md` into thirteen reference pages under `docs/dev/en/reference/`: `calendar-views.md`, `day-cell.md`, `screen-sizes.md`, `start-screen.md`, `calendar-interaction.md`, `day-detail.md`, `keyboard-shortcuts.md`, `allowance-display.md`, `problems.md`, `colors.md`, `multilingual-support.md`, `accessibility.md`, `controls.md`. Every fact was checked against the code; where the code differed, the page states the code. Code comments, tests and open issues cite the pages. Every phase 4 row of issue 0055 (move the spec into the docs) is ticked.
- **Stage 2 of the spec citation rule** is on (`scripts/citation-rules.ts`): outside `issues/`, `docs/superpowers/`, the spec and its checks with their tests, only one line each in `AGENTS.md` and `docs/dev/en/howto/docs.md` may name the spec file.
- **Code:** comments only, apart from the citation check and its tests, one test name, and new end-to-end tests that the day number never overlaps a lane in either view (`e2e/tiles.spec.ts`, `e2e/columns.spec.ts`, `openExampleWithLanes` in `e2e/helpers.ts`).

**Calls:** each plan's rulings are under its "Plan N result" above. At the hand-off, the work package review added: issues 0059 and 0060 are `waiting` because their remaining steps are the maintainer's; the "Built-in help" row of issue 0055 is ticked because its planned parts stay as tracking; the UI principles that bind something are stated on `controls.md` and `colors.md`, and "a feature that isn't built yet is left out" has no reason in the repository and none was invented.

**Parked with status `waiting`:**

- Issue 0038 (keep what matters from the AI design documents): whether `docs/superpowers/` stays. Recommendation: keep it, because the work package procedure writes its designs and plans there.
- Issue 0059 (checks before the first publication): the trademark search and whether a legal check is needed.
- Issue 0060 (logo and icon): how the maintainer's generator script and SVGs come into the repository. Recommendation: the maintainer puts them into the working tree, and an agent commits them with the four generator fixes and the licence lines.

**New issues the package found:** 0061 (borders and day-type fills under 3:1 contrast), 0062 (catalog check misses holiday-data keys absent from the catalogs), 0063 (CSS check skips custom properties with a digit in their name), 0064 (the "+" overlaps the day number in narrow month tiles), 0065 (calendar controls without the button look).

**Checks:** at `d78874b`, `npm run check` passed, and `npm run test:e2e` passed with 658 tests in Chromium and Firefox and 178 in WebKit, none failed (the skipped ones are limited to other browsers).
