<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar sources: the Kalenderquellen dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the main screen, "Plan" → "Kalenderquellen…" and the legend's button open a dialog that lists, edits, adds (from an iCal file or another plan) and removes the plan's calendar sources, each action one undoable step.

**Architecture:**
- **The reader** gets the follow-ups that Plan 3 left (Task 1).
- **The worker** gets the re-read rules, a richer group view and the requests for another plan's leave (Task 2).
- **The page:**
  - `src/ui/plan/sources/` holds the dialog's pages, each a component, with their page state in plain `.svelte.ts` modules that the ui-dom tests drive;
  - edits go through `app.edit`, `app.icsAdd` and the new `app.otherPlan…` methods;
  - results go to the dialog's live line and, after the close, to the hint line (Task 3).

**Tech Stack:** TypeScript, Svelte 5, ical.js 2.2.1 (in the worker only), Vitest, Playwright, axe, ICU MessageFormat catalogs.

**Spec:** `docs/superpowers/specs/2026-11-22-calendar-sources-design.md`. The relevant parts:
- Goals 3–6;
- calls 8, 10 (the second entry), 11, 13 and 15;
- the user flow "Kalenderquellen";
- "Amendment: half-day times";
- "Plan 3 result", with its list of what the dialog decides.

The plan's own UX review is `docs/superpowers/specs/2026-11-22-calendar-sources-dialog-ux-review.md` (problems D1–D24). Its recommendations are binding as "Decisions this plan makes" says; their exact texts are in it.

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `calendar-sources-dialog`, made from `wp-calendar-sources`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, and **never `node scripts/…`, not even for a read-only check**.
  - Never `git stash`, `git reset` or `git checkout -- <file>`.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs>`. Every wait for a browser event starts before the action that triggers it. Only Task 8 runs the full `npm run test:e2e`.
  - Run the full check as `nice -n 19 npm run check`. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - Commit on the branch only. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then run, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes, which the controller ticks), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`.
- **Engine and page:**
  - The page computes nothing about the plan itself; the worker does. Counting problems or groups the worker sent is reading, not computing.
  - The page imports from the engine only what `docs/dev/en/reference/architecture.md` lists. `ical.js` stays in the worker.
  - The engine never uses JavaScript `Date`; 1 day = 480 units.
- **Security:**
  - No `{@html}` with data. Names from files are text.
  - The page refuses a picked file over its limit before reading it: an `.ics` over `LIMITS.icsBytes`, a plan over the reader's file limit.
- **i18n:**
  - Every user-visible text goes through both catalogs in the same commit, in ICU MessageFormat with `plural` for counts. No sentence concatenation and no `#`.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary. German uses informal "du".
  - The exact texts are the design's calls 13 and 15 and the UX review's, as the decisions below select.
- **Sizes:** rem for font sizes, spacing, anything that holds text and breakpoints; px only for borders, outlines, shadows and marks up to 16 px. Styles go in `@layer components`, with logical properties.
- **Browsers:** everything works in the Firefox ESR, with native form elements.
- **Accessibility:**
  - Every field has a visible label. Hints and errors are tied to their field with `aria-describedby`, and an invalid field has `aria-invalid="true"`.
  - Each fieldset has a legend, and each page of the dialog a heading.
  - Everything works by keyboard alone, and axe finds no violation.
- **Svelte:** for every new or changed component, look up the Svelte 5 docs with the Svelte MCP server and run its `svelte-autofixer` on the whole file until it reports no issue. `npm run typecheck` is the authority.
- **Screenshots:** new ones only with `--update-snapshots=missing`. Rewrite an existing baseline only when this task's change alters its pixels, read each changed PNG, and name it in the report.
- **REUSE:** every new file gets the SPDX header of its kind, or a `REUSE.toml` entry.
- **Perf:** engine or worker code whose work grows with its input gets a scenario in `tests/perf/scenarios.ts` in the same commit, without a baseline; the scenario joins issue 0073 (perf baselines for the edit scenarios).
- **Docs rule:**
  - A feature commit updates the reference pages its task names. The new page `docs/dev/en/reference/calendar-sources.md` (the dialog) grows task by task.
  - A task that builds a part of `docs/SPEC.md` moves that part with `docs/dev/en/howto/docs.md` in the same commit.
  - Normative statements go to reference pages, and reasons to explanation pages.
  - Nothing outside `issues/` cites `docs/SPEC.md`.
- **Repository text stands on its own:** no pointers to chats, reviews, `docs/superpowers/`, "D" numbers or "Review Focus" items. An issue number always gets a short description next to it.

## Decisions this plan makes

Each one can be undone and keeps to the design.

- **The UX review is adopted** with these exceptions:
  - **D15:** the name preset "{calendar} – {type}" applies only on a second pass over the same file. The first pass keeps the design's preset (`X-WR-CALNAME`, else the file's name).
  - **D23 is not adopted.** The cost of a mandatory-leave add would be a difference the page computes; the result's `{tail}` already shows the allowance left.
  - **D8's "outside the half-day times"** is a reader change, so it goes into Task 1, not the dialog.
- **The kept read and the period** (the "Plan 3 result" list):
  - The dialog is modal, so the period can't change while it is open.
  - A dialog session never re-reads without text a read made before it opened. "Weitere Quelle aus „{file}“…" exists only for a file read in the same dialog session.
- **Refused reads:**
  - A first read with text that is refused drops the kept text and read.
  - A re-read without text that is refused keeps the last successful read and its text. `icsAdd` builds from that read, but the page sends no `icsAdd` until a re-read succeeds again (D2).
- **`from`/`to`** are presented as "Termine aus diesen Monaten", with the hint that regular repeats also apply beyond them (D4).
- **The zero-length timed event** gets the line "Die Uhrzeit passt zu keinem halben Tag." (D8).
- **Another person's plan** (D1): the dialog only explains it. A new issue asks for another person's plan as a source of type "Nur anzeigen".
- **Code layout:** the dialog lives in `src/ui/plan/sources/`, beside `src/ui/plan/PlanSettingsDialog.svelte`. The Plan menu's state stays in `src/ui/plan/commands.svelte.ts`.

## Review Focus

- **A KMK file with school holidays for six years, in a plan for one year.** The months fieldset shows, with the count of events outside it and the hint to import again after extending the plan (Task 6).
- **Widening the months until the read is refused, then narrowing them again.** The old groups stay with the error under the months, "Hinzufügen" sends nothing, and after the narrower re-read the add succeeds (Task 2 session test, Task 6 e2e).
- **Undo of an add from the main screen after the dialog closed.** The hint line says "Rückgängig: Hinzufügen von „{name}“. {tail}", and redo "Wiederholt: …" (Task 3 unit test, Task 5 e2e).
- **A partner's `.urlaub.json` through "Urlaub aus anderem Plan…".** The hint "Für deinen eigenen Urlaub, …" is named by the button and stands on the page before "Hinzufügen". The plan's own file is refused with "Das ist dieser Plan selbst." (Task 7).
- **Keyboard only at 375 px.** Open a row, rename with Enter, press "Nach oben" twice from the second row (the focus stays on a move button), and remove with the confirmation, where Escape cancels and a second Escape closes the dialog (Task 4).

---

### Task 1: The reader's follow-ups

**Files:**
- Modify: `src/import/ical/expand.ts`, `src/import/ical/repeat.ts`, `src/import/ical/read.ts` (only where the suggestion rule lives), `tests/import/ical/repeat.test.ts`, `tests/import/ical/read.test.ts`, `tests/perf/scenarios.ts`, `tests/perf/scenarios.test.ts`, `docs/dev/en/reference/ical-import.md`
- Modify: `issues/0073-perf-baselines-for-the-edit-scenarios.md`, `issues/0079-test-gaps-and-hostile-zone-edges-of-the-ical-reader.md`

**Interfaces:**
- **Consumes:** the reader as merged (`readIcs`, `weeklyOutside`, `SERIES_STEPS`, the suggestion rule).
- **Produces:**
  - weekly ranges from the first calendar year that touches the read window to the series' end;
  - an event that lies wholly before the morning's start, or wholly after the afternoon's end, has no `suggested`;
  - `ics:readLimits` with a weekly series that reaches past the window and a yearly repeat with an `EXDATE` in a later year.

- [x] **Step 1: Write the failing tests:**
  - **The start year:** a weekly series from 1990 with `UNTIL` two years after the window gives ranges only from the window's first year to the `UNTIL`, matching ical.js's iterator in each of those years.
  - **Before and after the full day:** an event 06:00–07:30 and an event 19:30–21:00 with the default half-day times suggest nothing; 08:00–12:00 still suggests `start`, and 12:30–16:30 still suggests `end`.
  - **The scenario:** `tests/perf/scenarios.test.ts` checks that `icsLimits(n)` reaches `weeklyOutside` and the yearly outside-`EXDATE` path. Count calls with a spy, as the existing scenario tests do.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
  - The walk from `DTSTART` stays, for `COUNT` and the end; only the ranges before the window's first year are dropped.
  - The suggestion rule changes in one place.
  - The scenario's mix gains the two kinds. Run `npm run perf`; growth stays under the gate's limit. Report the 8× and 16× counts.
- [x] **Step 4: Docs.**
  - `ical-import.md`: "Suggestions" and the weekly shape; the "Bound" bullet names both step budgets, `REPEAT_STEPS` and the one for the walks over whole weekly series.
  - Issue 0073: a note that the iCal scenario's input now covers weekly series past the window and later-year exceptions, so the baselines can be written.
  - Issue 0079 gains two edges, each with a one-line description:
    - outside the window, a timed `EXDATE` matches on its written day, not its time;
    - a timed weekly series in another zone, read with a narrow window, can fall on the wrong day outside it.
- [x] **Step 5: Run the tests and the check, then commit.** Subject: "Start weekly iCal ranges at the read window and suggest nothing outside the full day".

### Task 2: The worker's reads for the dialog and another plan's leave

**Files:**
- Modify: `src/engine/file/other-plan.ts`, `tests/engine/file/other-plan.test.ts`, `src/ui/worker/protocol.ts`, `src/ui/worker/session.ts`, `src/ui/worker/client.ts`, `src/ui/state/app.svelte.ts`, `tests/ui/worker/session.test.ts`, `tests/ui/worker/client.test.ts`, `tests/ui-dom/state/app.test.ts`, `docs/dev/en/reference/architecture.md` ("Worker"), `docs/dev/en/reference/file-format.md` ("Leave from another plan", only for `selfImport`)
- Modify: `issues/0012-notice-when-a-plan-imports-itself.md` (closed)

**Interfaces:**
- **Consumes:** `importOtherPlan`, `sourceFromIcs`, `Session.edit` with `sourceAdd` and `sourceReplace`, the kept iCal read.
- **Produces:**
  - **`importOtherPlan`** refuses a file whose `id` is `current.id` with `{ code: "selfImport" }`, before it computes anything.
  - **`IcsGroupView`** gains:
    - `times?: IcsTimes`: the first timed event's times, chosen as `offHalf` is, absent for zero-length events;
    - `repeats: boolean`: the group has a simple or an expanded repeat.
  - **`icsRead`:** a first read with text that is refused drops the kept read. A re-read without text that is refused answers `icsRefused` and keeps the last successful read and its text.
  - **`app.icsRead`** takes `zone?: string`, defaulting to the device's zone as today.
  - **Request `otherPlanRead`** `{ id; type: "otherPlanRead"; text: string }` is answered with `{ type: "otherPlanRead"; plan: OtherPlanRef; notices: readonly ImportNotice[]; days: number; existing?: { id: string; name: Text } }` or `{ type: "otherPlanRefused"; refusal: OtherPlanRefusal }`.
    - `days` counts the days of the current plan's computation window that hold a charged span.
    - `existing` is the plan's `otherPlan` source with the same `plan.id`. The read then passes that source's `plan` as `previous`, so `olderRevision` applies.
    - `OtherPlanRefusal` is the reader's `Refusal` codes, `notAPlan` or `selfImport`.
    - The worker keeps the read as it keeps an iCal read, and drops it on the same events.
  - **Request `otherPlanAdd`** `{ id; type: "otherPlanAdd"; setup: { name: string; color: Color }; names: { de: string; en: string } }` builds an `otherPlan` source from the kept read, with an id from the name as `icsAdd` derives it, and applies `sourceAdd`. It is answered with `state`, or with `failed` and `edit`.
  - **Request `otherPlanReplace`** `{ id; type: "otherPlanReplace"; source: string; names }` applies `sourceReplace` with the kept read's `plan` and entries. It is answered as `otherPlanAdd`.
  - **The client:** `Engine.otherPlanRead`, `Engine.otherPlanAdd`, `Engine.otherPlanReplace`.
  - **The app:** `app.otherPlanRead(text)`, `app.otherPlanAdd(setup, names)` and `app.otherPlanReplace(source, names)`, behind the guards of `app.edit`, reporting no status.

- [x] **Step 1: Write the failing tests:**
  - **The engine:** `importOtherPlan` of the plan's own text gives `selfImport`.
  - **The session:**
    - `IcsGroupView.times` and `repeats` for the Outlook fixture;
    - a first read refused with `notIcs` drops the kept read, so a re-read without text is answered `failed`;
    - a re-read refused with `tooManyEvents` keeps the last read, so a following `icsAdd` adds from it;
    - `icsAdd` after an undo, and after a save, adds to the current step;
    - `otherPlanRead` of another plan gives the plan, the notices, `days` and no `existing`;
    - `otherPlanRead` of the plan itself gives `selfImport`;
    - after `otherPlanAdd`, a second read of the same file gives `existing`, and `otherPlanReplace` keeps the source's id, name, colour and place in one undo step labelled `sourceReplace`;
    - an open or a close drops the kept other-plan read.
  - **The add's cost:** the existing test whose assertion is `toBeLessThanOrEqual` asserts the exact cost of one named day.
  - **The client and the app:** as for `icsAdd`.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** Follow the `icsRead`/`icsAdd` pattern in protocol, session, client and app.
- [x] **Step 4: Docs.**
  - `architecture.md`: the requests, the kept reads' lifetime and the refused re-read rule.
  - `file-format.md`: `selfImport`.
  - Close issue 0012 (notice when a plan imports itself) with `status: done`, `closed:` and `branch:`.
- [x] **Step 5: Run the tests and the check, then commit.** Subject: "Read another plan's leave in the worker and keep the last good iCal read".

### Task 3: The result texts of source edits

**Files:**
- Create: `src/ui/plan/sources/results.ts`, `tests/ui/plan/sources/results.test.ts`
- Modify: `src/ui/calendar/status.ts`, `src/ui/calendar/HintLine.svelte`, `src/ui/state/app.svelte.ts`, the catalogs, `tests/ui/calendar/status.test.ts` (or where `statusText` is tested), `tests/ui-dom/state/app.test.ts`, `docs/dev/en/reference/screen-sizes.md` ("Hint line")

**Interfaces:**
- **Consumes:** `StepLabel`, `Status`, `statusText`, the tail that `status.text` builds today.
- **Produces:**
  ```ts
  export type SourceResult =
    | { readonly kind: "added"; readonly name: string; readonly uncovered?: number } // uncovered: days of a needed source still without time off
    | { readonly kind: "replaced" | "removed" | "shown" | "hidden"; readonly name: string }
    | { readonly kind: "renamed"; readonly old: string; readonly name: string }
    | { readonly kind: "moved"; readonly name: string; readonly place: number; readonly count: number };
  export function sourceResultText(result: SourceResult, state: PlanState, i18n: { t: Translate; locale: Locale }): string; // ends with the tail
  ```
  - `Status` gains `{ kind: "source"; result: SourceResult }`. The hint line shows it as text outside its live region, so it isn't announced again.
  - `app.sourceResult(result: SourceResult): void` sets that status. The dialog calls it on close with its last result.
  - Undo and redo of a source step name it: "Rückgängig: {action}. {tail}" with the design's action nouns (call 15), the name in the UI language from the step's `Text`.

- [x] **Step 1: Write the failing tests** in both languages:
  - each `SourceResult` kind, with the texts of call 15 (move, need add) and the UX review's D18 table;
  - an `added` result without `uncovered`, which gives the plain add text;
  - undo and redo of each source step kind;
  - a `source` status that the hint line renders outside `aria-live`.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** Extend `status.text`'s `action` select with the source kinds and a `name` argument; reuse its tail. `uncovered` comes from the caller, which counts the state's `uncoveredNeed` problems naming the source.
- [x] **Step 4: Docs.** `screen-sizes.md`, "Hint line": a source edit's result, and undo and redo of source steps, with example rows.
- [x] **Step 5: Run the tests and the check, then commit.** Subject: "Name source edits in the hint line and give the dialog its result texts".

### Task 4: The Kalenderquellen dialog's list

**Files:**
- Create:
  - `src/ui/plan/sources/SourcesDialog.svelte`, `SourceRow.svelte`, `sources.svelte.ts` (page state);
  - `tests/ui-dom/plan/sources/sources.test.ts`, `e2e/calendar-sources.spec.ts`;
  - `docs/dev/en/reference/calendar-sources.md`.
- Modify:
  - `src/ui/plan/commands.svelte.ts` and the toolbar's Plan and More menus;
  - `src/ui/allowance/Legend.svelte`;
  - the catalogs;
  - `docs/dev/en/reference/controls.md` ("Plan menu"), `allowance-display.md` ("Legend");
  - `docs/SPEC.md` (the source actions of "Multiple calendar sources (iCal)", with the docs how-to).

**Interfaces:**
- **Consumes:** `app.edit` with `sourceRename`, `sourceColor`, `sourceVisible`, `sourceMove` and `sourceRemove`; `PlanMeta.sources`; `SourceResult` and `app.sourceResult`; `Dialog`, `Checkbox`, `RadioGroup`, `TextField`, `Button`.
- **Produces:**
  - `planCommands.sourcesOpen: boolean`, `planCommands.openSources(opener: HTMLElement): void`, `planCommands.closeSources(): void`;
  - `SourcesDialog` with a `page` state: `"list" | "ics" | "other"`. Tasks 5–7 add the pages and their add buttons in the list's add area, which this task leaves empty;
  - the live line, `sources.announce(result: SourceResult)`, keeping the last result for `app.sourceResult` on close;
  - the refusal at the top of the list, `sources.refuse(text: string)`, which takes the focus, for Tasks 5 and 7;
  - the add area's rule for 50 sources (D12): its buttons are disabled with the line that names the limit. Tasks 5 and 7 put their buttons under it.

- [x] **Step 1: Write the failing tests:**
  - **ui-dom (page state):**
    - one open row at a time;
    - a rename commits on Enter and on blur only when changed;
    - Escape restores the name;
    - an empty name shows "Gib einen Namen ein." and sends nothing;
    - the colour radios, with the ninth staying until the dialog closes (D19);
    - after a move, the focus target is the pressed button, or the other one when the pressed one is disabled (D20);
    - the focus after a removal;
    - Escape in the confirmation (D22);
    - the live line texts per action, with none for a colour (D18).
  - **e2e on the example plan,** in Chromium, Firefox and WebKit:
    - open from "Plan" → "Kalenderquellen…", and from the legend's button, which returns the focus to "Details" in the compact sheet;
    - hide and show a source, rename, choose a colour, move, remove and undo it after the close, with the hint line's texts;
    - the Review Focus keyboard walk at 375 px;
    - axe on the open dialog.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement** calls 10 (the second entry), 11 (with sources; the label for no sources comes with Task 5) and the list part of 13, with D18–D20 and D22.
  - The swatch radios are 1.5rem and draw the lane's line style.
  - The "Im Kalender zeigen" hint stands for every type except "Nur anzeigen".
  - At 375 px a collapsed row is two Tab stops, and the open panel stacks.
- [x] **Step 4: Docs.**
  - `calendar-sources.md`: the dialog, the list and the row actions, with the texts.
  - `controls.md` and `allowance-display.md`: the menu entry and the legend's button.
  - The SPEC move.
- [x] **Step 5: Run the tests, the check and the e2e spec, then commit.** Subject: "List, edit and remove calendar sources in the Kalenderquellen dialog".

### Task 5: The iCal import page

**Files:**
- Create:
  - `src/ui/plan/sources/IcsPage.svelte`, `IcsGroups.svelte`, `ics-page.svelte.ts` (the page state: choices by group name, the type, the name and colour presets);
  - `tests/ui-dom/plan/sources/ics-page.test.ts`;
  - e2e fixtures in `e2e/fixtures/` (copies of the reader's KMK and Google fixtures, under their `REUSE.toml` entry).
- Modify: `SourcesDialog.svelte`, `Legend.svelte` (the label for no sources), the catalogs, `e2e/calendar-sources.spec.ts`, `docs/dev/en/reference/calendar-sources.md`, `docs/SPEC.md` (the import bullets of "Multiple calendar sources (iCal)")

**Interfaces:**
- **Consumes:** `app.icsRead`, `app.icsAdd`, `IcsGroupView` (with `times` and `repeats`), `IcsChoice`, `IcsSourceSetup`, `SourceResult`.
- **Produces:**
  - the list's "Aus iCal-Datei…" button with its picker (`accept=".ics,text/calendar"`), the empty paragraph that it names, and "Weitere Quelle aus „{file}“…";
  - `IcsPageState` with `choices: Map<string, { checked: boolean; extent?: IcsExtent; byHand: boolean }>` kept by name for the page's lifetime. Task 6 drives it on re-reads.

- [x] **Step 1: Write the failing tests:**
  - **ui-dom (page state):**
    - all-day groups start checked, timed groups unchecked;
    - "Alle" and "Keine" per list;
    - a hand-chosen extent survives a type change to one without extents and back (D24);
    - the timed lines, the mixed-suggestion line and the zero-length line (D8);
    - "Pflichturlaub" without half days in the plan shows no extent control and the line of D9;
    - no group checked gives "Wähle mindestens eine Gruppe." and no add (D12);
    - on a second pass, the added groups start unchecked with "Schon in „{name}“", and the name preset is "{calendar} – {type}" (D15).
  - **e2e:**
    - the KMK fixture as "Nur anzeigen": the type and "Hinzufügen" only, with the new row focused and the live line's text;
    - the Google fixture as "Freizeit nötig", with the need-add text naming the days without time off;
    - refusals: a file over 5 MB (refused before reading), a non-iCal file, an `.urlaub.json` given to the iCal picker (D17's text), a file with no events the app can add (D12);
    - Escape and "Abbrechen" back to the list with the focus on the opener (D14);
    - undo of the add after the close (Review Focus).
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement** the import page of call 13 without the months, the zone and the half-day times (Task 6), with D2's first-read texts, D8–D15 and D17's `notIcs` text.
  - The page heading "Termine aus „{file}“" takes the focus.
  - The groups are a keyed `{#each}` by name, in the two lists of D10 when both kinds exist.
  - The skipped sum of D11 comes after the name and the colour.
  - The colour preset is the first slot no source uses.
- [x] **Step 4: Docs.** `calendar-sources.md`: the import page; the SPEC move.
- [x] **Step 5: Run the tests, the check and the e2e spec, then commit.** Subject: "Import the groups of an iCal file as a calendar source".

### Task 6: Re-reads: the half-day times, the months and the zone

**Files:**
- Create: `src/ui/plan/sources/HalfDayTimes.svelte`, `ReadWindow.svelte` (the months and the zone), e2e fixture `e2e/fixtures/outlook.ics` (a copy of the reader's), and a multi-year KMK-shaped fixture
- Modify: `IcsPage.svelte`, `ics-page.svelte.ts`, `src/ui/state/app.svelte.ts` (`app.halves`), the catalogs, `tests/ui-dom/plan/sources/ics-page.test.ts`, `e2e/calendar-sources.spec.ts`, `docs/dev/en/reference/calendar-sources.md`

**Interfaces:**
- **Consumes:** `IcsPageState`, `app.icsRead` with `zone`, `from`, `to` and `halves`, and `DEFAULT_HALVES` as `architecture.md` allows the page to import it.
- **Produces:**
  - `app.halves: IcsHalves`, the session's half-day times (`DEFAULT_HALVES` at start), set when four valid times are entered (D7);
  - the coalesced re-read in `ics-page.svelte.ts`: at most one read in flight, only the newest options waiting (D3).

- [x] **Step 1: Write the failing tests:**
  - **ui-dom:**
    - coalescing: three option changes during one read give one more read, with the last options;
    - "Hinzufügen" is disabled while a read runs;
    - after a refused re-read, the old groups stay, the months show "Für diese Monate hat die Datei zu viele Termine. Wähle weniger Monate.", and "Hinzufügen" focuses the first month and sends nothing (D2);
    - after a re-read, the live line text of D6, and choices kept by name, also for a group that went away and came back;
    - new groups following "Alle" or "Keine" (D6);
    - the half-day times' validation, the "Standardzeiten" button, and valid times kept in `app.halves` (D7);
    - the fieldset shown only as D5 says;
    - the months fieldset shown for `expanded` groups or `outsideWindow` skips, with the count line (D4).
  - **e2e:**
    - the multi-year fixture: the months fieldset, its count and its hint (Review Focus);
    - the Outlook fixture as "Freizeit nötig": the half-day times change an extent, the live line says so, and the zone select re-reads.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement:**
  - **The page parts:** D3–D7 and D21 on the import page.
  - **Triggers:** the selects re-read on `change` once the months are valid, and the time fields on `change` once all four are valid.
  - **The first read** sends the preset months as `from` and `to`.
  - **Feedback:** after 0.5 s without an answer, the live line says "Die Datei wird neu gelesen…". The first read on the list page shows "„{file}“ wird gelesen…".
  - **Times** are formatted for the UI language with `Intl.DateTimeFormat`.
- [x] **Step 4: Docs.** `calendar-sources.md`: the re-reads, the half-day times with their session lifetime, the months and the zone.
- [x] **Step 5: Run the tests, the check and the e2e spec, then commit.** Subject: "Read an iCal file again for new half-day times, months or time zone".

### Task 7: Another plan's leave

**Files:**
- Create: `src/ui/plan/sources/OtherPlanPage.svelte`, `tests/ui-dom/plan/sources/other-plan.test.ts`, and e2e fixtures: two small `.urlaub.json` files, one of them an older revision of the other
- Modify: `SourcesDialog.svelte`, the catalogs, `e2e/calendar-sources.spec.ts`, `docs/dev/en/reference/calendar-sources.md`, `docs/SPEC.md` (the other-plan part, if any)

**Interfaces:**
- **Consumes:** `app.otherPlanRead`, `app.otherPlanAdd`, `app.otherPlanReplace`, `SourceResult`.
- **Produces:** the list's "Urlaub aus anderem Plan…" button with its picker (`accept=".json,application/json"`) and D1's hint, which the button names; the other plan's page.

- [x] **Step 1: Write the failing tests:**
  - **ui-dom:**
    - the page for a new plan: the D1 text, the name preset "Urlaub {period}", the colour, the D17 days line, the `outdatedCopyOfCurrent` text, "Hinzufügen";
    - the "Ersetzen" page: D16's line, no name or colour fields, the `olderRevision` text;
    - `differentPlan` never shows.
  - **e2e:**
    - add another plan, with the new row and the live line;
    - read the newer file again, "Ersetzen", and undo;
    - the plan's own file gives "Das ist dieser Plan selbst.";
    - a rule set gives D17's `notAPlan` text.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement** call 13's other-plan page with D1, D16 and D17. The reader's refusals reuse the Open dialog's texts for the same codes.
- [x] **Step 4: Docs.** `calendar-sources.md`: the other plan's page and "Ersetzen".
- [x] **Step 5: Run the tests, the check and the e2e spec, then commit.** Subject: "Add or replace another plan's leave in the Kalenderquellen dialog".

### Task 8: Glossary, issues and the full e2e run

**Files:**
- Modify: `docs/dev/en/reference/glossary.md`, `docs/dev/en/reference/security.md` (if the iCal row of "Threats and countermeasures" isn't there yet), `docs/SPEC.md` (status lines), and issues 0010 (iCal import and export of calendar sources), 0013 (check the source-day limit before adding a source) and 0048 (finer leave steps and the smallest leave unit setting)
- Create: two issues from `issues/_template.md`

**Interfaces:** none new.

- [x] **Step 1: The glossary** gains "Nur anzeigen" / "Show only" (`info`), "Arbeitsfrei wie ein Feiertag" / "Day off like a holiday" (`holiday`) and "Halbtagszeiten" / "Half-day times" with what the dialog does with them. Check that every type's dialog name matches the glossary.
- [x] **Step 2: Issues.**
  - **0013:** close it. Before closing, check its last note (a plan from a rule set over the source-day limit) against New's code. If New doesn't check it, leave 0013 open with that note as its only remaining criterion.
  - **0010:** tick its import criteria.
  - **New issues:**
    - "Another person's plan as a source of type Nur anzeigen";
    - "Entry editing, a source's type change, and a source without a file" (the design's non-goals).
- [x] **Step 3: The SPEC status lines** of "Multiple calendar sources (iCal)" and "Threats and countermeasures" say what is built and where.
- [x] **Step 4: Run** `nice -n 19 npm run check` and the full `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e`. Fix what fails, and report each browser's counts.
- [x] **Step 5: Commit.** Subject: "Name the source types in the glossary and update the calendar sources issues".

### After Task 8: the click-through

The controller runs a headless click-through of the built dialog. It follows the flows of the UX review and the Review Focus at 375 px and at desktop width, with the KMK, Google, Outlook and other-plan fixtures. Its findings go into the final review's fix wave.
