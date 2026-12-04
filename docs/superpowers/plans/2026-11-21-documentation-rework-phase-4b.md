<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Documentation rework, phase 4b Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the built behaviour of the spec's "Calendar interaction" (with "Range rules", "Detail view" and "Leave bar") and the built keys of "Built-in help" into three new reference pages, and point every citation at them.

**Architecture:** one task per page, each with a move commit (unchanged built text, citations, open issues repointed, issue 0055 row) and a rewrite commit (reference register, every fact checked against the code), as `docs/dev/en/howto/docs.md` describes. Planned parts stay in the spec as tracking.

**Tech Stack:** Markdown, the docs checks (`npm run check`); facts are checked against `src/ui/calendar/`, `src/ui/state/` and the end-to-end tests under `e2e/`.

**Spec:** `docs/superpowers/specs/2026-11-14-documentation-rework-design.md`, "Phases", phase 4, with the scope in `docs/superpowers/specs/2026-11-20-documentation-rework-phases-3-and-4.md` (plan 3).
- The binding destinations are the rows of `issues/0055-move-the-spec-into-the-docs.md` for "Calendar interaction" (`calendar-interaction.md` with "Range rules" as a heading; "Detail view" and "Leave bar" as headings of `day-detail.md`) and "Built-in help" (the calendar's keys, V, W and K: `keyboard-shortcuts.md`).
- The move steps are in `docs/dev/en/howto/docs.md`; the style rules in `docs/dev/en/reference/documentation-style.md`; project rules in `AGENTS.md`.

**Calls made in this plan:**
- **Three tasks in this order:** the calendar interaction, the day detail, the keyboard shortcuts. The keyboard page comes last because it links to the other two.
- **Where each key is stated:** `calendar-interaction.md`, "Keyboard", holds the binding description of the keys in the calendar grid; `day-detail.md`, "Leave bar", holds the bar's keys; `keyboard-shortcuts.md` is the overview table, one row per built key with a short action and a link to the page that describes it. `calendar-views.md` holds what switching the view and the alignment does to the focused day; `calendar-interaction.md` links to it instead of repeating it, and the V, W and K sentences on `calendar-views.md` become links to `keyboard-shortcuts.md` (Task 3).
- **The hint line:** `screen-sizes.md`, "Hint line", holds where it sits and what it says after a change; `calendar-interaction.md` links to it for the drag's feedback.
- **The bottom sheet and the popover:** `day-detail.md` states how the detail opens and behaves; `screen-sizes.md` states at which width the sheet is used. Link, don't repeat.
- **Planned and staying:** in the detail, setting notes and changing the required work; in the key table, Ctrl+S, Ctrl+O, ? and catching a file dropped anywhere on the page; the help chapters (phase 5). Whether matching `event.key` with an `event.code` fallback is built is decided by the code (`src/ui/state/keys.ts`, `src/ui/calendar/keyboard.svelte.ts`).
- **Headings are fixed here**, because code comments will cite them by name: see each task's Interfaces block.

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `docs-phase-4b`. Don't switch branches, and don't create branches or worktrees. No task builds the app or runs e2e; changed e2e files are comments only.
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
  - The same commit updates every citation of the moved text, repoints every open issue that cites the section for text that moved, and ticks the section's row in issue 0055 (`[ ]` to `[x]`, " (new)" dropped from the path).
  - The commit body lists every allowed edit, every cut with the place that states its fact, and every split.
- **Cutting duplicates:** a sentence, bullet or table row whose fact a reference page, a how-to or a hard rule in `AGENTS.md` already states is cut instead of moved. Each cut is listed in the body with the place that states it.
- **Rewrite commits:**
  - Reference register: indicative, terse, no rationale, no second person; must, must not and may as defined on the style page.
  - Check every fact against the code and the end-to-end tests that pin it. When the code does something else, the page states what the code does, and the body lists the case. Never change code toward the spec.
  - A reason clause ("so that …", "because …") goes to `docs/dev/en/explanation/ui-principles.md` only if the moved text gives it and only together with a statement in that page's top part that it explains; otherwise it is cut.
  - A wrong or imprecise fact found by a review is fixed in the task's fix round, whatever severity the review gives it.
  - Developer pages use relative links; the repository root is `../../../../` from `docs/dev/en/reference/`.
- **Citations of the new pages** have the form `docs/dev/en/reference/<page>.md, "<heading>"`, with a heading from the task's Interfaces block. Code comments keep their wording otherwise.
- **No spec pointers in moved text:** a page never points to a spec section, by name or by "see below". The citation check sees only the file name.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`, and code other than the comments named in a task.

## Review Focus

1. **Planned work moved as built.** Candidates: notes and changing the required work in the detail ("Right-click = detail view … with half day, note and change of required work"); Ctrl+S, Ctrl+O and ? in the key table; the file drop; an equivalent full-size control for leave bar parts below ¼ (issue 0049, leave bar parts below ¼ are under the target size). Each task checks its candidates against `src/ui/`.
2. **A stated fact the code contradicts.** The range rules (setting, removing, the H placement, 24 December, partly covered days, the week click over the ISO week), the edge autoscroll, the selection mode and its bar, the keyboard moves at month and period edges, the detail's lines and their words, the popover and sheet behaviour, the leave bar's parts for each `minUnit` (the cap of 32 parts), the 2.75rem minimum switch width, the 10 px drag threshold, the names of switches and fixed blocks. Each rewrite checks them against `src/ui/calendar/` (`gestures.svelte.ts`, `keyboard.svelte.ts`, `grid-nav.ts`, `detail.ts`, `leave-switch.ts`, `LeaveBar.svelte`, `DayDetail.svelte`, `SelectionBar.svelte`, `WeekNumber.svelte`) and `src/ui/state/`, and the catalogs.
3. **A fact in two binding places.** The keys across `calendar-interaction.md`, `day-detail.md`, `keyboard-shortcuts.md` and `calendar-views.md`; the hint line across `calendar-interaction.md` and `screen-sizes.md`; the cost and the leave on a day across `day-detail.md`, `day-cell.md` and `counting-model.md`. The calls above say which page holds what; the others link.
4. **A spec pointer left in moved text,** such as "see below", "see the next item", "(see Problems)" or "the month view's colours". Each rewrite step greps for them.
5. **A citation left pointing at a moved section,** in code, tests and open issues. Each move step greps the whole repository for the section's names.

---

### Task 1: The calendar interaction

**Files:**
- Create: `docs/dev/en/reference/calendar-interaction.md`
- Modify: `docs/SPEC.md` ("Calendar interaction": the Mouse, Touch, Keyboard and Range rules bullets); `issues/0055-move-the-spec-into-the-docs.md`; the comments at `e2e/allowance.spec.ts:168`, `e2e/autoscroll.spec.ts:4`, `e2e/keyboard.spec.ts:4`, `e2e/partly-covered.spec.ts:4`, `e2e/status.spec.ts:4`, `e2e/touch.spec.ts:4`, `src/ui/calendar/HintLine.svelte:6`, `MonthColumns.svelte:167`, `SelectionBar.svelte:6`, `WeekNumber.svelte:7` and `:20`, `gestures.svelte.ts:4`, `grid-nav.ts:4`, `keyboard.svelte.ts:4`, `status.ts:4`, `src/ui/screens/MainScreen.svelte:225`, `src/ui/state/app.svelte.ts:40`; the open issues 0048 (a calendar key for finer leave steps, and the smallest leave unit in the contract dialog) and 0052 (the hint after H on a partly free day says "leave full")
- Read, to check facts: `src/ui/calendar/gestures.svelte.ts`, `keyboard.svelte.ts`, `grid-nav.ts`, `range.ts` (the one range function), `pointer.ts`, `SelectionBar.svelte`, `WeekNumber.svelte`, `HintLine.svelte`, `status.ts`, `src/ui/state/`; `e2e/keyboard.spec.ts`, `e2e/touch.spec.ts`, `e2e/autoscroll.spec.ts`, `e2e/partly-covered.spec.ts`, `e2e/status.spec.ts`, and `tests/ui/calendar/range.test.ts`, `grid-nav.test.ts`, `status.test.ts`

**Interfaces:**
- Produces: `calendar-interaction.md` with the H1 `# Calendar interaction` and the H2 headings `## Mouse`, `## Touch`, `## Keyboard`, `## Range rules` and `## Single-pointer alternatives`. Tasks 2 and 3 link to them.

- [x] **Step 1: Move commit.**
  - Move the built text of the Mouse, Touch, Keyboard and Range rules bullets unchanged under the headings above; "**Range rules**" becomes `## Range rules`, and the WCAG 2.5.7 bullet becomes `## Single-pointer alternatives`. "Right-click = detail view (see below), with half day, note and change of required work for this date" splits: the right-click that opens the detail moves; the note and the change of required work stay as planned.
  - The "Detail view" and "Leave bar" bullets stay in the spec for Task 2.
  - Update the citations listed under Files, then run `git grep -n -E 'Calendar interaction|Range rules' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` and update every other hit that cites the spec; repoint the open issues listed under Files for the moved text.
  - The "Calendar interaction" row in issue 0055 stays open until Task 2 moves the detail; note in the row that the mouse, touch, keyboard and range rules moved.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the calendar interaction out of the spec".
- [x] **Step 2: Rewrite commit.**
  - Rewrite `calendar-interaction.md` in reference register. Check each fact against the files under "Read", including every case listed in Review Focus 2 for this page.
  - The drag's feedback in the hint line links to `screen-sizes.md#hint-line`; the view and alignment switch's effect on the focused day links to `calendar-views.md` (see "Calls made in this plan").
  - "so that swiping to scroll and dragging to select don't collide" is a reason: cut it, unless `ui-principles.md` takes it with a statement.
  - Run `git grep -n -E 'SPEC|[Tt]he spec|see (below|above|the next item)' docs/dev/en/reference/calendar-interaction.md`. Expected: no output.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the calendar interaction for its quadrant"; the body lists the facts checked and every case where the code differed.

### Task 2: The day detail and the leave bar

**Files:**
- Create: `docs/dev/en/reference/day-detail.md`
- Modify: `docs/SPEC.md` ("Calendar interaction": the Detail view and Leave bar bullets; the status line); `issues/0055-move-the-spec-into-the-docs.md`; the comments at `e2e/detail.spec.ts:4` and `:138`, `src/gallery/sections/detail-situations.ts:4`, `src/ui/calendar/DayDetail.svelte:6`, `LeaveBar.svelte:6`, `detail.ts:4`, `leave-switch.ts:4`; the open issues 0049 (leave bar parts below ¼ are under the target size), 0050 (leave bar names in whole days on a partly free day) and 0053 (duplicated helpers and wasted work in the leave bar and the range rules)
- Read, to check facts: `src/ui/calendar/DayDetail.svelte`, `detail.ts`, `LeaveBar.svelte`, `leave-switch.ts`, `gestures.svelte.ts` (opening the detail), `src/ui/i18n/de.json` and `en.json` (the detail's words); `e2e/detail.spec.ts`, `tests/ui/calendar/detail.test.ts` and `leave-switch.test.ts`; `src/gallery/sections/detail-situations.ts`

**Interfaces:**
- Consumes: `calendar-interaction.md` from Task 1 (the range rules the "Ganzer Tag" checkbox follows).
- Produces: `day-detail.md` with the H1 `# Day detail` and the H2 headings `## Detail view`, `## Opening and closing` and `## Leave bar`, the last with the H3 headings `### Parts`, `### Switches`, `### Fixed blocks`, `### Widths`, `### Names`, `### Keyboard` and `### Touch and mouse`. Task 3 links to `#keyboard` of this page.

- [x] **Step 1: Move commit.**
  - Move the built text of the "Detail view" and "Leave bar" bullets unchanged under the headings above; their bold labels become the headings.
  - Planned and staying: setting notes and changing the required work in the detail; an equivalent full-size control for parts below ¼ (issue 0049). The section's status line names what remains as planned for version 1.
  - Update the citations listed under Files, then run `git grep -n -E 'Detail view|Leave bar' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` and update every other hit that cites the spec; repoint the open issues listed under Files for the moved text.
  - Tick the "Calendar interaction" row in issue 0055, naming both pages.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the day detail and the leave bar out of the spec".
- [x] **Step 2: Rewrite commit.**
  - Rewrite `day-detail.md` in reference register. Check each fact against the files under "Read", including every case listed in Review Focus 2 for this page. Quote the detail's words from the catalogs in both languages where the moved text quotes German.
  - At which width the detail is a popover or a bottom sheet links to `screen-sizes.md#breakpoints`; the sheet's own live line links to `screen-sizes.md#hint-line`.
  - "a hover tooltip that holds actions fails WCAG 1.4.13 and can't be reached reliably by keyboard" is a reason: cut it, unless `ui-principles.md` takes it with a statement.
  - Run `git grep -n -E 'SPEC|[Tt]he spec|see (below|above|the next item)' docs/dev/en/reference/day-detail.md`. Expected: no output.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the day detail for its quadrant"; the body lists the facts checked and every case where the code differed.

### Task 3: The keyboard shortcuts

**Files:**
- Create: `docs/dev/en/reference/keyboard-shortcuts.md`
- Modify: `docs/SPEC.md` ("Built-in help": the "**Keyboard shortcuts**" table and the paragraph after it); `docs/dev/en/reference/calendar-views.md` (the V, W and K sentences); `issues/0055-move-the-spec-into-the-docs.md`; the open issues 0039 (off switch for single-letter shortcuts) and 0048 for the moved text
- Read, to check facts: `src/ui/state/keys.ts`, `src/ui/calendar/keyboard.svelte.ts`, `src/ui/screens/MainScreen.svelte` (V, W, K), `src/ui/calendar/LeaveBar.svelte` (the bar's keys); `e2e/keyboard.spec.ts`, `e2e/toolbar.spec.ts`

**Interfaces:**
- Consumes: `calendar-interaction.md#keyboard` (Task 1), `day-detail.md#keyboard` (Task 2), `calendar-views.md`.
- Produces: `keyboard-shortcuts.md` with the H1 `# Keyboard shortcuts` and the H2 headings `## Calendar`, `## Views` and `## Matching keys`.

- [x] **Step 1: Move commit.**
  - Move the built rows of the key table unchanged: arrow keys, Home / End, Ctrl+Home / Ctrl+End, PageUp / PageDown, Space / H, Shift + click or Shift + arrow key and Ctrl+Z / Ctrl+Y under `## Calendar`; V, W and K under `## Views`. Ctrl+S, Ctrl+O and ? stay as planned.
  - From the paragraph after the table, move what is built (decide by `src/ui/state/keys.ts` and `keyboard.svelte.ts` whether keys match `event.key` with an `event.code` fallback) under `## Matching keys`; the menu-only commands, the reserved browser keys, the Save and Open buttons and the file drop stay as planned.
  - The "Built-in help" status line drops "the keys of the calendar, V, W and K" from its built list; the row in issue 0055 notes that the keys moved and stays open for the chapters (phase 5).
  - Repoint the open issues listed under Files for the moved text, and run `git grep -n -E 'Built-in help|shortcut table' -- ':!docs/SPEC.md' ':!docs/superpowers' ':!issues'` for other citations.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Move the built keyboard shortcuts out of the spec".
- [x] **Step 2: Rewrite commit.**
  - Rewrite `keyboard-shortcuts.md` as the overview the calls describe: one row per key with a short action and a link to the page and heading that describe it. Check every row against the files under "Read", including what a key does in the month columns and outside the plan period.
  - On `calendar-views.md`, replace the sentences that name the V, W and K keys with a link to `keyboard-shortcuts.md#views`; keep what switching does to the focused day.
  - Cut a key description from `calendar-interaction.md` only if it repeats this page word for word; the binding description stays there (see "Calls made in this plan").
  - Run `git grep -n -E 'SPEC|[Tt]he spec' docs/dev/en/reference/keyboard-shortcuts.md`. Expected: no output.
  - Run `nice -n 19 npm run check`. Expected: PASS. Commit with the subject "Rewrite the keyboard shortcuts for their quadrant"; the body lists the facts checked and every case where the code differed.
