<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Documentation rework, phase 4a Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the built behaviour of the calendar views, the day cell, the screen sizes and the start screen out of `docs/SPEC.md` into four new reference pages, and point every citation of those sections at the new pages.

**Architecture:** one task per page. Each task makes two commits, as `docs/dev/en/howto/docs.md` describes: a move commit with the unchanged built text, every citation update and the ticked row of issue 0055 (move the spec into the docs), then a rewrite commit that turns the moved text into reference and checks every fact against the code. Planned parts stay in the spec as tracking.

**Tech Stack:** Markdown, the docs checks (`npm run check`); facts are checked against the Svelte UI under `src/ui/` and its end-to-end tests under `e2e/`.

**Spec:** `docs/superpowers/specs/2026-11-14-documentation-rework-design.md`, "Phases", phase 4, with the scope in `docs/superpowers/specs/2026-11-20-documentation-rework-phases-3-and-4.md`.
- The binding destinations are the rows of `issues/0055-move-the-spec-into-the-docs.md` for "View 1: Month tiles", "View 2: Month columns", "Day cell: what is shown how", "Screen sizes", "First start", the bundled example of "File operations (editor behavior)" and the "View example" part of "Built-in help".
- The move steps are in `docs/dev/en/howto/docs.md`; the style rules in `docs/dev/en/reference/documentation-style.md`; project rules in `AGENTS.md`.

**Calls made in this plan:**
- **Phase 4 is split into four plans** on their own branches, each merged into `wp-docs-rework`: 4a (this plan: views, day cell, screen sizes, start screen), 4b (calendar interaction, the day detail, the keyboard shortcuts), 4c (allowance display, problems, colours, multilingual support, accessibility, controls), 4d (the remaining citations and stage 2 of the citation rule).
- **One task per page with both commits.** The move and its rewrite are reviewed together; a reviewer who rejects the rewrite sends back only the rewrite commit's part.
- **The two wireframes are cut, not moved.** They draw the planned toolbar ("Profile", "Load · Save · Export") and an allowance panel that differs from the built one; the planned commands are tracked in "File operations (editor behavior)" and "First start". The cut is listed in the move commit's body.
- **"Problems" has no page yet** (plan 4c). `day-cell.md` states the filled box of a day with a problem without a link; plan 4c adds the link.
- **The hint line text of "Screen sizes" stays on `screen-sizes.md`.** It describes where the hint line sits and what it says at each width; plan 4b links to it from the calendar interaction page instead of moving it again.
- **Headings are fixed here**, because code comments will cite them by name: see each task's Interfaces block.

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `docs-phase-4a`. Don't switch branches, and don't create branches or worktrees. No task builds the app or runs e2e; changed e2e files are comments only.
- **Subagents:** implementers and reviewers run on Opus at medium effort; scoped re-reviews of small fixes may run on Sonnet. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`).
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, no `node scripts/…` calls.
  - Keep commands simple, one tool each. Run the full check as `nice -n 19 npm run check`.
- **Packages:** never add, remove or update one.
- **`nice -n 19 npm run check`** must pass before every commit.
- **Commits:**
  - On the branch, never on `main`. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call, then commit as its own Bash call in exactly this form: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences without prefixes.
- **SPDX headers:** every new page starts with the CC-BY-4.0 HTML comment that `docs/dev/en/howto/docs.md` has.
- **Repository text stands on its own:** no pointers to chats, sessions, reviews or `docs/superpowers/`; an issue number always gets a short description; no "Ruling …".
- **Move commits:**
  - Built text moves unchanged. The only edits allowed are the ones `npm run check` demands, and splitting a sentence, bullet or table row that mixes built and planned parts, with as few word changes as possible.
  - The status line decides what is built; where it is unclear, check the code under `src/ui/`.
  - Planned text stays in the spec, and its status line names what remains. A section with no text left gets ``Status: moved to `<path>`.``; a section with only planned text left gets `Status: planned for version N.` with the lowest version from its old line.
  - The same commit updates every citation of the moved text and ticks the section's row in issue 0055 (`[ ]` to `[x]`, " (new)" dropped from the path).
  - The commit body lists every allowed edit, every cut with the place that states its fact, and every split.
- **Cutting duplicates:** a sentence, bullet or table row whose fact a reference page, a how-to or a hard rule in `AGENTS.md` already states is cut instead of moved. Each cut is listed in the body with the place that states it.
- **Rewrite commits:**
  - Reference register: indicative, terse, no rationale, no second person; must, must not and may as defined on the style page.
  - Check every fact against the code and the end-to-end tests that pin it. When the code does something else, the page states what the code does, and the body lists the case. Never change code toward the spec.
  - A reason clause ("so that …", "because …") goes to `docs/dev/en/explanation/ui-principles.md` only if the moved text gives it; otherwise it is cut.
  - Developer pages use relative links; the repository root is `../../../../` from `docs/dev/en/reference/`.
- **Citations of the new pages** have the form `docs/dev/en/reference/<page>.md, "<heading>"`, with a heading from the task's Interfaces block. Code comments keep their wording otherwise.
- **No spec pointers in moved text:** a page never points to a spec section, by name or by "see below". The citation check sees only the file name.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`, and code other than the comments named in a task.

## Review Focus

1. **Planned work moved as built.** Candidates: storing "Align by weekday" and the calendar weeks in the device settings, and the templates' switches (View 2); the sources list with each source's colour and line style (Day cell); Open file, New and its steps, and the rule sets offered as templates (First start); "Save as own file" (View example); the HTML self-copy (version 3). Each task checks its candidates against `src/ui/`.
2. **A stated fact the code contradicts.** The breakpoints and the 20rem sidebar (`src/ui/state/width.ts`, `src/ui/screens/MainScreen.svelte`), the 40 px tap target (`src/ui/controls/control.css`), "up to three lanes" and the "+" pattern (`src/ui/calendar/cell-lanes.ts`, `lanes.ts`), calendar weeks on by default, up to 37 rows when aligned by weekday (`src/ui/calendar/months.ts`), the repeated month row, the shared context menu of both views (`src/ui/calendar/gestures.svelte.ts`), the example plan's contents (`examples/plans/beispiel-gmbh-2027.urlaub.json`).
3. **A fact in two binding places.** `screen-sizes.md` against the "Sizes" hard rule in `AGENTS.md` (rem, the width limits in `src/ui/state/width.ts`); `start-screen.md` against `docs/dev/en/reference/files.md` and `file-format.md` on the example files. The rewrite links instead.
4. **A spec pointer left in moved text,** such as "see Problems", "see Delivery format", "see First start" or "see File operations". Each rewrite step greps for them.
5. **A citation left pointing at a moved section.** Each move step greps the whole repository for the section's names.

---

### Task 1: The calendar views

**Files:**
- Create: `docs/dev/en/reference/calendar-views.md`
- Modify: `docs/SPEC.md` ("View 1: Month tiles", "View 2: Month columns"); `issues/0055-move-the-spec-into-the-docs.md`; the comments at `e2e/columns.spec.ts:4`, `src/ui/calendar/MonthColumns.svelte:6` and `:180`, `src/ui/calendar/MonthTiles.svelte:6`, `src/ui/calendar/months.ts:4` and `:79`
- Read, to check facts: `src/ui/calendar/MonthTiles.svelte`, `MonthColumns.svelte`, `months.ts`, `WeekNumber.svelte`, `gestures.svelte.ts`, `keyboard.svelte.ts`, `src/ui/state/app.svelte.ts`; `e2e/columns.spec.ts`, `e2e/toolbar.spec.ts`

**Interfaces:**
- Produces: `calendar-views.md` with the H1 `# Calendar views` and the H2 headings `## Month tiles`, `## Month columns`, `## Align by weekday` and `## Calendar weeks`. Plan 4b links to it.

- [x] **Step 1: Move commit.**
  - Move the built text of "View 1: Month tiles" and "View 2: Month columns" unchanged under the headings above. "**Option "Align by weekday":**" and "**Calendar weeks:**" become the headings `## Align by weekday` and `## Calendar weeks`; their bold labels go.
  - Cut the two wireframes (see "Calls made in this plan").
  - Planned and staying in the spec: storing both settings in the device settings, and the year band template's and the print templates' switches. "View 1" gets ``Status: moved to `docs/dev/en/reference/calendar-views.md`.``; "View 2" keeps what remains as planned.
  - Update the citations listed under Files, then run `git grep -n -E 'View 1|View 2|Month tiles"|Month columns"|Align by weekday|Calendar weeks' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` and update every other hit that cites the spec.
  - Tick both rows in issue 0055.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the calendar views out of the spec".
- [x] **Step 2: Rewrite commit.**
  - Rewrite `calendar-views.md` in reference register. Check each fact against the files under "Read": the week start from the country data, tiles per row, the repeated month names row and that screen readers skip it, the shared selection, keyboard and context menu, that switching keeps focus and scroll position, the rows when aligned by weekday, the toggle in the view menu, the calendar-week column and marker, the default, the labels "KW" and "Wk" from the catalogs.
  - "Good for planning individual weeks", "Good for an overview of 13 months" and "as the model for the year band PDF" are reasons or plans: cut them, and list them in the body.
  - Run `git grep -n -E 'SPEC|[Tt]he spec|see (below|above|Delivery format|First start|File operations)' docs/dev/en/reference/calendar-views.md`. Expected: no output.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the calendar views for their quadrant"; the body lists the facts checked and every case where the code differed.

### Task 2: The day cell

**Files:**
- Create: `docs/dev/en/reference/day-cell.md`
- Modify: `docs/SPEC.md` ("Day cell: what is shown how"); `issues/0055-move-the-spec-into-the-docs.md`; the comments at `e2e/partly-covered.spec.ts:5`, `src/ui/calendar/DayCell.svelte:6`, `src/ui/calendar/cell-lanes.ts:4`, `src/ui/calendar/day-leave.ts:4`, `src/ui/calendar/lanes.ts:4`, `src/ui/styles/tokens.css:67`
- Read, to check facts: `src/ui/calendar/DayCell.svelte`, `day-leave.ts`, `cell-lanes.ts`, `lanes.ts`, `label.ts`, `src/ui/styles/tokens.css`, `src/ui/i18n/en.json` (the cell labels); `e2e/partly-covered.spec.ts`

**Interfaces:**
- Produces: `day-cell.md` with the H1 `# Day cell` and the H2 headings `## Layers` (the numbered list, kept as five numbered items: background, fill, border, lanes, overlay) and `## Always shown`. Plan 4c adds a link from the problem box sentence to `problems.md`.

- [x] **Step 1: Move commit.**
  - Move the built text unchanged under the headings above. Planned and staying in the spec: the sources list that shows each source's colour and line style; split the sentence in layer 4 that names it.
  - The section keeps a status line naming the sources list as planned for version 1.
  - Update the citations listed under Files, then run `git grep -n -E 'Day cell' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` and update every other hit that cites the spec.
  - Tick the row in issue 0055.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the day cell out of the spec".
- [x] **Step 2: Rewrite commit.**
  - Rewrite `day-cell.md` in reference register. Check each fact against the files under "Read": the diagonal split and where the work block lies, a holiday calendar's free day counting as a holiday and its label, the fill rules for own and mandatory leave and their shares, the label wording (quote the English catalog strings; the German example may stay as a second quote), the dashed border of "Leave from another plan", the lanes (surface band, vertical at the right edge in month columns, joining, packing per month, line styles, up to three lanes and the "+" pattern), the overlay, and the problem box.
  - "A cell in the month columns is only about 75 px wide on desktop, so a fixed ranking of the layers applies" carries a reason: keep the fact that the layers have a fixed order; cut the width and the "so".
  - The problem box sentence loses "(see Problems)" and has no link (see "Calls made in this plan").
  - Run `git grep -n -E 'SPEC|[Tt]he spec|see (below|above|Problems)' docs/dev/en/reference/day-cell.md`. Expected: no output.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the day cell for its quadrant"; the body lists the facts checked and every case where the code differed.

### Task 3: The screen sizes

**Files:**
- Create: `docs/dev/en/reference/screen-sizes.md`
- Modify: `docs/SPEC.md` ("Screen sizes"); `issues/0055-move-the-spec-into-the-docs.md`; the comments at `e2e/allowance.spec.ts:92`, `src/ui/allowance/AllowancePanel.svelte:260`, `src/ui/calendar/SheetStatus.svelte:6`, `src/ui/controls/control.css:81`, `src/ui/screens/MainScreen.svelte:351` and `:423`, `src/ui/state/width.ts:5`
- Read, to check facts: `src/ui/state/width.ts`, `src/ui/screens/MainScreen.svelte`, `src/ui/calendar/MonthTiles.svelte`, `MonthColumns.svelte`, `HintLine.svelte`, `SheetStatus.svelte`, `SelectionBar.svelte`, `src/ui/allowance/AllowancePanel.svelte`, `src/ui/controls/control.css`, `src/ui/i18n/de.json` and `en.json` (the hint line results); `e2e/narrow.spec.ts`, `e2e/allowance.spec.ts`, `e2e/status.spec.ts`; the "Sizes" hard rule in `AGENTS.md`

**Interfaces:**
- Produces: `screen-sizes.md` with the H1 `# Screen sizes` and the H2 headings `## Breakpoints` (the two widths, rem, and the table), `## Always in view` (the sticky allowance and hint line), `## Hint line` (its room, growth, the results after a change, the live region, the bottom sheet's own line) and `## Tap targets`. Plan 4b links to `## Hint line`.

- [x] **Step 1: Move commit.**
  - Move the whole section unchanged under the headings above; it is implemented.
  - Set its status line to ``Status: moved to `docs/dev/en/reference/screen-sizes.md`.``
  - Update the citations listed under Files, then run `git grep -n -E 'Screen sizes' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` and update every other hit that cites the spec.
  - Tick the row in issue 0055.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the screen sizes out of the spec".
- [x] **Step 2: Rewrite commit.**
  - Rewrite `screen-sizes.md` in reference register. Check each fact against the files under "Read": both widths and what switches on each, the 20rem sidebar, every breakpoint in px and rem and its row of the table, the phone default, the sticky positions, the hint line's room and growth, the result texts (quote the catalog strings in both languages as the moved text does), "no timer", the language switch, the one polite live region, the bottom sheet's own live line, and the 40 × 40 px tap target.
  - The "Sizes" hard rule in `AGENTS.md` states rem for breakpoints and width limits; link to it instead of restating the rule, and keep only this page's values.
  - Reason clauses ("because the sidebar takes its width from the calendar area and a rule on the calendar area would be circular", "so that it looks different from a preview", "so it stays true") go: cut them, since `ui-principles.md` doesn't hold layout reasons.
  - Run `git grep -n -E 'SPEC|[Tt]he spec|see (below|above)' docs/dev/en/reference/screen-sizes.md`. Expected: no output.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the screen sizes for their quadrant"; the body lists the facts checked and every case where the code differed.

### Task 4: The start screen and the example plan

**Files:**
- Create: `docs/dev/en/reference/start-screen.md`
- Modify: `docs/SPEC.md` ("First start", "File operations (editor behavior)", "Built-in help"); `issues/0055-move-the-spec-into-the-docs.md`; the comment at `scripts/build/vite-restlos.ts:136`
- Read, to check facts: `src/ui/screens/` (the start screen), `src/ui/App.svelte`, `src/ui/state/app.svelte.ts`, `scripts/build/vite-restlos.ts`, `examples/plans/beispiel-gmbh-2027.urlaub.json`, `examples/rules/beispiel-gmbh.regeln.json`, `src/ui/i18n/en.json` (`start.*`, the example note); `docs/dev/en/reference/files.md`, `docs/dev/en/reference/file-format.md`; the start screen's end-to-end tests under `e2e/`

**Interfaces:**
- Produces: `start-screen.md` with the H1 `# Start screen` and the H2 headings `## Start screen` and `## Example plan`.

- [x] **Step 1: Move commit.**
  - "First start": move the built part, that the start screen offers "View example", under `## Start screen`. Open file, New and its steps, the HTML self-copy and the rule sets offered as templates stay as planned. Split item 1 of the numbered list as the global constraints allow.
  - "File operations (editor behavior)": its built part is that only the bundled example opens. If no sentence of the section states it beyond the status line, move nothing; the start screen text states it. The section's status line keeps its planned list.
  - "Built-in help": move the "**View example:**" paragraph's built text under `## Example plan`; its bold label goes. "'Save as own file' turns it into an own plan file" stays as planned. The section's status line drops "View example" from its built list.
  - Update the citation at `scripts/build/vite-restlos.ts:136`, then run `git grep -n -E 'View example|First start' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` and update every other hit that cites the spec.
  - Issue 0055: tick "First start" and "File operations (editor behavior)" once their built parts are on the page. In the "Built-in help" row, note that "View example" moved to `docs/dev/en/reference/start-screen.md`; the row stays open for the keys (plan 4b) and the chapters (phase 5).
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the start screen and the example plan out of the spec".
- [x] **Step 2: Rewrite commit.**
  - Rewrite `start-screen.md` in reference register. Check each fact against the files under "Read": what the start screen shows, which file "View example" opens and how the build embeds it, the example's rule set, region, work week, allowance, period, day rules, sources and leave, and the note that changes to the example are not saved.
  - Link to `files.md` or `file-format.md` for what a plan file and a rule set are, instead of restating them.
  - Run `git grep -n -E 'SPEC|[Tt]he spec|see (below|above|File operations|First start)' docs/dev/en/reference/start-screen.md`. Expected: no output.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the start screen for its quadrant"; the body lists the facts checked and every case where the code differed.
