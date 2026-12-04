<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Print View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Drucken…" in the Datei and Mehr menus opens a dialog where the person chooses one sheet: the leave overview, the year band or the month tiles. It prints that sheet through the browser. Ctrl+P prints the sheet of the current view.

**Architecture:**
- **The engine** turns the plan's charged leave into the overview's rows: stretches per kind, partial days, and what is left after each row. The worker answers the dialog with them, and with the printable lines for the ticked rows.
- **The page** mounts one sheet in a print root, a direct child of `body`, that only print media shows. A class on `<html>` and an injected `@page` rule exist only while a sheet is mounted.
- **The dialog** owns its sheet while it is open. Without it, `beforeprint` mounts the sheet of the view.

**Tech Stack:** TypeScript, Svelte 5 (runes), Vitest, fast-check, Playwright 1.59.1.

**Spec:** `docs/superpowers/specs/2026-11-25-exports-design.md`:
- calls 14 and 15;
- the "Amendment: one sheet, the leave overview and the Typst delivery", with calls 21 and 22, its texts and its flows;
- "Scope per plan, from plan 5", item 5.

Also `docs/superpowers/specs/2026-11-25-exports-ux-check.md`: the print dialog under "Dialogs", the sheets' sketches and "Without background colours", and the texts `print.*` that the amendment doesn't replace.

`docs/SPEC.md`: "PDF: variants" (its browser print row), "Colors, light and dark mode" (the print palette) and "View 2: Month columns" (the print switches for alignment and weeks).

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `print-view`, made from `wp-exports`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, and **never `node scripts/…`, not even for a read-only check**. When no npm script fits, report NEEDS_CONTEXT instead of finding another way.
  - Never `git stash` (not even `git stash list`), `git reset`, `git checkout -- <file>`, `git restore` or `git show HEAD:<path> > <path>`. To show RED, write the tests first and run them; never put a file back to its last commit.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> [--project=<chromium|firefox|webkit>] [-g "<title>"]`. `npm run test:e2e -- <spec>` reaches only the WebKit run, so don't use it for one spec. Every wait for a browser event starts before the action that triggers it.
  - Run the full check as `nice -n 19 npm run check`, in the background, since it can take more than ten minutes. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - Commit on the branch only. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then run, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes, which the controller ticks), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`. Never `--update-snapshots` in any form: this plan changes no gallery image and adds none.
- **Engine and page:** the page computes nothing about the plan itself; the worker does. No engine code touches storage.
- **i18n:**
  - Every user-visible text goes through both catalogs in the same commit, in ICU MessageFormat with `plural` for counts. Don't put sentences together from separate keys, and don't use `#`: pass the formatted count as an argument. Every key is used through a literal `i18n.t("…")`.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary. German uses informal "du".
- **Sizes:** rem for font sizes, spacing, anything that holds text and breakpoints; px only for borders, outlines, shadows and marks up to 16 px. Styles go in `@layer components`, with logical properties.
- **Browsers:** everything works in the Firefox ESR, with native form elements.
- **Accessibility:**
  - Every field has a visible label. Hints and errors are tied to their field with `aria-describedby`, and an invalid field has `aria-invalid="true"`.
  - Everything works by keyboard alone and at 375 px, and axe finds no violation.
- **Svelte:** for every new or changed component, look up the Svelte 5 docs with the Svelte MCP server and run its `svelte-autofixer` on the whole file until it reports no issue. `npm run typecheck` is the authority; the editor's diagnostics may be stale.
- **REUSE:** every new file gets the SPDX header of its kind, or a `REUSE.toml` entry.
- **Docs rule:**
  - A feature commit updates the reference pages its task names, and any other page it makes false.
  - Normative statements go to reference pages, and reasons to explanation pages.
  - Nothing outside `issues/` cites `docs/SPEC.md`. A task that builds a part of a spec section moves that part in the same commit (`docs/dev/en/howto/docs.md`), and the status line changes with it.
- **Repository text stands on its own:** no pointers to chats, reviews, `docs/superpowers/`, "Q", "P" or "R" numbers or "Review Focus" items. An issue number always gets a short description next to it.


## Decisions this plan makes

- **What the browser check found** (before this plan; Chromium's headless shell with `page.pdf`, Playwright's Firefox 148 and Firefox ESR 153.5.1 over BiDi `browsingContext.print`, WebKit under print media):
  - **The events:** `beforeprint` and `afterprint` fire around a print in Chromium and Firefox, and a sheet mounted synchronously in `beforeprint` reaches the PDF, with the class and `@page`. WebKit fires neither on `window.print()`.
  - **So the two paths:**
    - **The dialog** mounts its sheet while it is open, before it calls `window.print()`, and `afterprint` leaves a sheet the dialog owns.
    - **Ctrl+P** mounts in `beforeprint` and removes in `afterprint`, with the next input as a fallback. Firefox fires `afterprint` once it has copied the page, while its preview is still open, so removing then is safe.
  - **Page size:** `@page` from the injected style sets size and orientation, and Firefox honours it even over the print call's own paper. Chromium's PDF honours it only with `preferCSSPageSize: true`, which the e2e tests pass.
  - **Paper:** backgrounds are off by default. Text, borders and SVG fills print; a background alone doesn't. `thead` repeats without script, and the light scheme applies.
  - **Testing:** in Firefox, `window.print()` blocks until the preview closes, and headless it never returns. So the e2e tests stub `window.print` and check the sheet under print media, and Chromium's `page.pdf` checks the pages and sizes.
  - **Left to a person** (issue 0097, manual checks of the calendar file):
    - the real previews in Firefox ESR and Chrome;
    - whether Safari fires `beforeprint` on Cmd+P (without it, Ctrl+P there prints the app's screen);
    - margins on paper.
- **The overview's rows** (`src/engine/export/overview.ts`):
  - **Runs:** one run per kind ("leave", "mandatory") over the period's days. A run takes every day with charged units of its kind. It bridges days whose required work is 0. Any other day of the period ends it.
  - **Edges and order:** rows are cut at the period's edges. They are sorted by first day, "leave" before "mandatory".
  - **Id:** a row's id is `{kind}:{first day}`.
  - **Partial days:** a day of a row whose charged spans of that kind don't make up the day's work is partial. Each gapless run of that kind's spans on the day is one note, with its share (`to − from`) and its place, as `placeOf` gives it. `placeOf` is exported from `ics-events.ts` for that.
  - **Left:** a row's `left` is the allowance minus the cost (`evaluation.cost`) of every period day up to the row's last day.
  - **Printable lines:** they are computed in the engine from the ticked ids. A gap line carries the summed units of the unticked rows before or between printed rows, and the `left` of the last of them. No gap line follows the last printed row. The sum is per kind.
- **The worker request:** `printOverview(ticked: readonly string[] | undefined)` answers rows, lines, sums and the plan's totals; `undefined` means all rows. A tick change asks again, and only the newest answer counts, as for the calendar file.
- **The year band and the month tiles:** they render from the plan's result on the page, as the calendar views do, so `beforeprint` can mount them synchronously. They reuse the pure helpers of `src/ui/calendar/` (`periodMonths`, `columnRows`, `tileWeeks`, `isoWeek`, `kindOf`, `holidayName`, `dayLeave`), and no interactive component.
- **Ctrl+P:**
  - Not taken over: `keys.ts` gets no print shortcut.
  - Without an open print dialog, `beforeprint` mounts the sheet of the view: the year band for the month columns view, the month tiles for the tiles view. The app's weeks, alignment and shown sources apply, the allowance is off, and the heading is the plan's default.
  - `afterprint`, or the next pointer or key input, removes the sheet.
- **The dialog's choices:**
  - Kept for the plan on screen like the calendar file's (reset when `app.shows` changes): the sheet, the heading, the name, the ticked rows, the signature lines, weeks, alignment, sources and the allowance.
  - The heading's preset is "Urlaubsübersicht {years}" for the overview and the check's heading for the wall sheets.
  - The sheet's preset is the one last printed, else the view's.
- **The Typst part of the dialog** ("Mit Typst als PDF") is plan 6. This plan leaves no placeholder for it.
- **Ids:** the dialog is `print`, with id `print-dialog`. The print root is `<section class="print-root" aria-hidden="true">`.

## Review Focus

- **Nothing prints blank, and nothing of the app prints:**
  - with the dialog open, after it closed, with Ctrl+P in each view;
  - with a dialog or popover in the top layer;
  - in a dark scheme and forced colours (Tasks 2 and 3).
- **The overview's arithmetic:**
  - Übrig, gap lines and the sums hold for random plans with own and mandatory leave, part-time days, shares down to 1/32 and days with both kinds;
  - the last line's Übrig equals the totals' remaining when the last row is printed (property test, Task 1).
- **The period's edges and New Year:** a stretch over the period's end, mandatory leave over Christmas, a 36-month plan (Task 1, and the sheets in Task 2).
- **Paper:** each sheet's page size and orientation, the table header on page 2, no background colour needed to read a mark, black and white (Tasks 2 and 3, from the engines' PDFs where Playwright makes them).
- **The dialog among the app's modal rules:** Escape, focus back to the menu button, a double press of Drucken…, no row ticked, keyboard only, 375 px, axe (Task 3).

---

### Task 1: The overview's rows

**Files:**
- Create: `src/engine/export/overview.ts`, `tests/engine/export/overview.test.ts`
- Modify:
  - `src/engine/export/ics-events.ts`: export `placeOf`;
  - `src/ui/worker/protocol.ts`, `session.ts`, `client.ts`, `src/ui/state/app.svelte.ts`, and their tests;
  - `tests/perf/scenarios.ts` and issue 0073 (perf baselines for the edit scenarios).
- Docs: a new reference page `docs/dev/en/reference/print.md` ("The leave overview": rows, partial days, left, gap lines, sums), `architecture.md` (the worker request), the glossary ("Urlaubsübersicht | Leave overview").

**Interfaces:**
- **Produces:**
  - `overviewRows(result: PlanResult): OverviewPlan`, with `OverviewPlan { rows: readonly OverviewRow[]; totals: { allowance; planned; remaining } }`;
  - `OverviewRow { id: string; kind: "leave" | "mandatory"; first: DayNumber; last: DayNumber; units: Units; partial: readonly { day: DayNumber; share: Units; place: EventPlace }[]; left: Units }`;
  - `overviewLines(plan: OverviewPlan, ticked: ReadonlySet<string>): { lines: readonly (OverviewRow | { kind: "gap"; units: Units; left: Units })[]; sum: { leave: Units; mandatory: Units } }`;
  - `Engine.printOverview(ticked?: readonly string[]): Promise<PrintOverview>` and `app.printOverview(ticked)`, both returning undefined like `app.icsEvents`.

- [x] **Step 1: Write the failing tests:** every overview decision above, and the property line of Review Focus.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests and `npm run check`, then commit.** Subject: "Compute the rows of the leave overview".

### Task 2: The print root and the wall sheets

**Files:**
- Create: `src/ui/print/` (the print root, the mount rules and the title; `YearBandSheet.svelte`, `MonthTilesSheet.svelte` and their pure layout helpers), the unit tests under `tests/ui/print/` and `tests/ui-dom/print/`, and `e2e/print.spec.ts`.
- Modify:
  - `src/ui/App.svelte`: the print root, and `app.printTitle` before the window's title while a sheet is mounted;
  - the print palette tokens and the `@media print` rules;
  - `scripts/css-rules.ts` only if a print rule needs an allowance it lacks.
- Docs: `print.md` (the print root, the mount rules, Ctrl+P, the two wall sheets, the marks without colour), `controls.md` and `multilingual-support.md` where they speak of print CSS. Move the spec's "View 2: Month columns" print switches and the "Colors" print palette into reference, and change their status lines.

**Interfaces:**
- **Consumes:** the plan's result on the page (`app.state.result`, `meta`) and the device settings `weeks`, `align` and `view`.
- **Produces:** `PrintSheet = { sheet: "overview" | "band" | "tiles"; heading: string; … }` options, and a `print` controller with `mount(sheet)`, `unmount()` and `mounted`, which the dialog in Task 3 uses.

- [x] **Step 1: Write the failing tests:**
  - unit tests of the layout helpers and the mount rules;
  - e2e in the three engines:
    - Ctrl+P (a `beforeprint` event) in each view;
    - print media shows only the sheet;
    - the light scheme in a dark theme;
    - Chromium's `page.pdf` with each sheet's page size and orientation;
    - no app UI on paper with a dialog open.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check` and `print.spec.ts`, `columns.spec.ts`, `tiles.spec.ts` and `gallery.spec.ts` in the three engines, then commit.** Subject: "Print the year band and the month tiles".

### Task 3: The dialog and the leave overview

**Files:**
- Create: `src/ui/print/PrintDialog.svelte`, `print-dialog.svelte.ts`, `OverviewSheet.svelte`, and their unit tests.
- Modify:
  - `src/ui/screens/Toolbar.svelte` (`toolbar.print` in both menu snippets);
  - `src/ui/export/commands.svelte.ts` (open and close the print dialog) and `src/ui/App.svelte`;
  - `src/ui/i18n/de.json` and `en.json`;
  - `e2e/print.spec.ts`, `e2e/a11y.spec.ts`, `e2e/toolbar.spec.ts`.
- Docs:
  - `print.md` (the dialog: its parts, choices, focus and announcements; the overview sheet), `controls.md` (the menus);
  - the spec's "PDF: variants" browser print row, moved, with its status line;
  - issue 0097 (manual checks of the calendar file): the three sheets printed from Firefox ESR, Chromium and a phone;
  - a new issue, waiting: filling an employer's fillable PDF form (pdf-lib, a new package) and a CSV of the overview's rows.

**Interfaces:**
- **Consumes:** `app.printOverview` (Task 1) and the print controller (Task 2).

- [x] **Step 1: Write the failing tests:**
  - unit tests for each state of the dialog;
  - e2e in the three engines:
    - from both menus;
    - each sheet;
    - the row list with Alle and Keine and its count;
    - no row ticked;
    - gap lines on paper;
    - the signature lines;
    - a double press;
    - `window.print` called once per press inside the click;
    - focus after printing and after closing;
    - keyboard only at 375 px;
    - axe.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check` and `print.spec.ts`, `toolbar.spec.ts`, `a11y.spec.ts`, `ics-export.spec.ts` and `gallery.spec.ts` in the three engines, then commit.** Subject: "Print the leave overview from the Drucken dialog".
