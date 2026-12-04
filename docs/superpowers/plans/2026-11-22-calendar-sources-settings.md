<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar sources: the Plan settings dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the main screen, "Plan" → "Planeinstellungen…" edits the open plan's name, place, work week, smallest leave unit, period and allowance as one undoable step.

**Architecture:**
- **The worker.** It sends the plan's terms in its meta, answers `setupData` on the plan's own engine, and checks a settings edit's consequences for the page.
- **The dialog.** `src/ui/plan/PlanSettingsDialog.svelte` reuses New's step fields and sends one `settings` edit through `app.edit`.
- **The toolbar** gets a "Plan" menu.
- **The hint line** names settings steps after undo and redo.

**Tech Stack:** TypeScript, Svelte 5, Vitest, Playwright, axe, ICU MessageFormat catalogs.

**Spec:** `docs/superpowers/specs/2026-11-22-calendar-sources-design.md`. The relevant parts are:
- Goals 1 and 2;
- calls 10 (only "Planeinstellungen…"), 12 and 15 (the settings rows);
- "Plan 1 result", with its notes for the next plans;
- the user flow "Plan settings".

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `calendar-sources-settings`, made from `wp-calendar-sources`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, and **never `node scripts/…`, not even for a read-only check**.
  - Never `git stash`, `git reset` or `git checkout -- <file>`.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs>`. Every wait for a browser event starts before the action that triggers it. Only Task 4 runs the full `npm run test:e2e`.
  - Run the full check as `nice -n 19 npm run check`. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - Commit on the branch only. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then run, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`.
- **Engine and page:**
  - The page computes nothing about the plan itself; the worker does.
  - The page imports from the engine only what `docs/dev/en/reference/architecture.md` lists.
- **Security:** no `{@html}` with data.
- **i18n:**
  - Every user-visible text goes through both catalogs in the same commit, in ICU MessageFormat with `plural` for counts. No sentence concatenation and no `#`.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary. German uses informal "du".
  - Take the exact texts from the design's calls 12 and 15.
- **Sizes:** rem for font sizes, spacing, anything that holds text and breakpoints; px only for borders, outlines, shadows and marks up to 16 px. Styles go in `@layer components`, with logical properties.
- **Browsers:** everything works in the Firefox ESR, using native form elements.
- **Accessibility:**
  - Every field has a visible label. Hints and errors are tied to their field with `aria-describedby`, and an invalid field has `aria-invalid="true"`.
  - Each fieldset has a legend.
  - Everything works by keyboard alone, and axe finds no violation.
- **Svelte:** for every new or changed component, look up the Svelte 5 docs with the Svelte MCP server and run its `svelte-autofixer` on the whole file until it reports no issue. `npm run typecheck` is the authority.
- **Screenshots:** new ones only with `--update-snapshots=missing`. Rewrite an existing baseline only when this task's change alters its pixels, read each changed PNG, and name it in the report.
- **REUSE:** every new file gets the SPDX header of its kind.
- **Docs rule:**
  - A feature commit updates the reference pages its task names.
  - Normative statements go to reference pages, and reasons to explanation pages.
  - Nothing outside `issues/` cites `docs/SPEC.md`.
- **Repository text stands on its own:** no pointers to chats, reviews, `docs/superpowers/` or "Review Focus" items. An issue number always gets a short description next to it.

## Decisions this plan makes

Each one can be undone and keeps to the design.

- **The plan's terms in the meta.** `PlanMeta` gains `terms: { country: string; state: string | undefined; options: Readonly<Record<string, boolean>>; week: readonly WorkWeekEntry[] }`. The dialog presets from it and from `meta.name`, `meta.period`, `meta.allowance` and `meta.minUnit`.
- **`setupData` on the plan's engine.** The main engine answers `setupData` as New's fresh engine does. The dialog asks for it when it opens, and its stage shows "Wird geladen …" after 300 ms, as New's does.
- **The consequences come from the worker.** A request `settingsCheck { edit }` answers `{ outside: number; offUnit: readonly DayNumber[] }` without changing the plan:
  - `outside`: the leave days the edit would leave outside the period;
  - `offUnit`: the leave days that wouldn't fit the new unit, at most 4, with a count.

  The design's "counts from `PlanState`" falls short because `PlanState` doesn't carry the whole leave list. This keeps "the page computes nothing about the plan".
- **The dialog's code** lives in `src/ui/plan/`, beside `src/ui/files/`, because it edits a plan rather than a file. It reuses New's field components from `src/ui/files/new/` through props, without copies.
- **One menu entry.** This plan puts only "Planeinstellungen…" in the "Plan" menu. "Kalenderquellen…" comes with its dialog, because the UI shows no control for a feature that isn't built.

## Review Focus

- **A plan from a rule set with two week entries.** The dialog shows the week of the entry valid on the period's first day and the line about the change. Applying without touching the week keeps both entries. A changed weekday gives one entry (Task 3).
- **A shorter period with leave outside it.** The warning names the count before "Übernehmen". After it, the leave stays and the problems list shows it with "Urlaub entfernen" (Task 3).
- **Undo of the settings.** Ctrl+Z after "Übernehmen" restores every field. The hint line says "Rückgängig: Planeinstellungen. {tail}", and redo says "Wiederholt: …" (Task 2, Task 3).
- **A state change.** The local rules shown follow the new state. The edit sends `options` together with `state`, as the edit model requires (Task 3).
- **The example plan.** The dialog works on it too. The edits then make it a changed plan whose Save is "Save as own file", as for any change (Task 3).

---

### Task 1: The worker's terms, `setupData` on the plan's engine, and `settingsCheck`

**Files:**
- Modify: `src/ui/worker/protocol.ts`, `src/ui/worker/session.ts`, `src/ui/worker/client.ts`, `tests/ui/worker/session.test.ts`, `tests/ui/worker/client.test.ts`, `docs/dev/en/reference/architecture.md` (the request list)

**Interfaces:**
- **Consumes:**
  - `applyEdit` and `PlanEdit`, from `src/engine/file/edit.ts`;
  - the session's `metaOf` and its `setupData` answer for New.
- **Produces:**
  - `PlanMeta.terms`, as in the decisions above;
  - `{ id; type: "settingsCheck"; edit: Extract<PlanEdit, { kind: "settings" }> }`, answered with `{ type: "settingsCheck"; outside: number; offUnit: readonly DayNumber[]; offUnitCount: number }`;
  - `Engine.setupData()` on an open plan's engine;
  - `Engine.settingsCheck(edit): Promise<{ outside: number; offUnit: readonly DayNumber[]; offUnitCount: number }>`.

- [x] **Step 1: Write the failing tests.** In the session:
  - `meta.terms` for the example and for a rule set plan with two week entries;
  - `setupData` answered by an open plan's session;
  - `settingsCheck` for a shorter period, with the right count of leave days outside;
  - `settingsCheck` for a coarser unit, giving the first four days and the count;
  - `settingsCheck` not changing the history.

  In the client: the two requests.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** `settingsCheck` runs `applyEdit` on the current file and counts on the result, as the counting does. A refused edit answers `failed` with `edit`, like `edit` does.
- [x] **Step 4: Run the tests and the check, then commit.** Subject: "Send the plan's terms and the consequences of a settings edit to the page".

### Task 2: The undo and redo texts of edits

**Files:**
- Modify:
  - `src/ui/state/app.svelte.ts`, or wherever the hint line's undo text is built (find `status.text` and the text "Rückgängig.");
  - the catalogs;
  - `tests/ui-dom/state/app.test.ts`;
  - `docs/dev/en/reference/screen-sizes.md`, "Hint line".

**Interfaces:**
- **Consumes:** `app.lastStep: StepLabel | undefined`, from the edit model.
- **Produces:**
  - after an undo or a redo of a settings step, the hint line says "Rückgängig: Planeinstellungen. {tail}" / "Wiederholt: Planeinstellungen. {tail}";
  - after a successful settings edit, it says "Planeinstellungen geändert. {tail}";
  - a leave step keeps its built text.

  The source kinds' texts come with the Kalenderquellen dialog.

- [x] **Step 1: Write the failing unit tests** for the three texts in both languages, and one showing that a leave undo keeps "Rückgängig. {tail}".
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** The texts use ICU `select` on the step's kind, so the source kinds can be added later as cases. Check how `{tail}` (`status.text`) is built today and reuse it.
- [x] **Step 4: Run them, run the check, update "Hint line", and commit.** Subject: "Name the settings in the hint line after an edit, an undo and a redo".

### Task 3: The Plan menu and the Plan settings dialog

**Files:**
- Create:
  - `src/ui/plan/PlanSettingsDialog.svelte`;
  - `src/ui/plan/settings.ts` (the answers ↔ edit logic, pure);
  - `tests/ui/plan/settings.test.ts`;
  - `e2e/plan-settings.spec.ts`;
  - `docs/dev/en/reference/plan-settings.md`.
- Modify:
  - `src/ui/screens/Toolbar.svelte`;
  - `src/ui/screens/MainScreen.svelte` (or `App.svelte`, wherever dialogs mount);
  - `src/ui/files/new/PlaceStep.svelte`, `WorkingTimeStep.svelte`, `PeriodFields.svelte`, only where a prop is needed;
  - the catalogs;
  - `docs/dev/en/reference/controls.md` (the toolbar group, the More menu, the dialog table, "One primary button per area");
  - `docs/dev/en/reference/screen-sizes.md`, only if the toolbar's wrapping changes;
  - `issues/0048-…`;
  - `docs/SPEC.md` ("Finer granularity", the sentence on the contract dialog, and its status line).

**Interfaces:**
- **Consumes:**
  - Task 1's `meta.terms`, `Engine.setupData`, `Engine.settingsCheck` (through an `app` method you add, such as `app.settingsCheck(edit)`);
  - `app.edit(edit, names)`;
  - New's `PlaceStep`, `WorkingTimeStep` and `PeriodFields`;
  - `parseAllowance`, `periodOf` and `weekOn` from `new-setup.ts` and `new-bases.ts`.
- **Produces:**
  - `settingsAnswers(meta, country, today): SettingsAnswers`;
  - `settingsEdit(answers, meta, country): { ok: true; edit } | { ok: false; field; error }`, which gives `{ kind: "settings", … }` with only the changed fields, `options` always with `state`, and `week` only when a weekday changed;
  - the dialog `PlanSettingsDialog` with the props `{ open: boolean; opener: HTMLElement | undefined; onclose(): void }`.

- [x] **Step 1: Write the failing unit tests** in `tests/ui/plan/settings.test.ts`:
  - **The presets** from the example's meta.
  - **`settingsEdit`:**
    - it gives only the changed fields;
    - a state change carries its options;
    - an unchanged week leaves `week` out;
    - an empty allowance gives the allowance error, a 37-month period the period error, and an empty name the removal of the name.
  - **A rule set plan with two week entries:** the preset is the entry valid on the period's first day.

- [x] **Step 2: Write the failing e2e tests** in `e2e/plan-settings.spec.ts`, on the example and on a plan file opened through the input:
  - **The menu:** "Plan" → "Planeinstellungen…" opens the dialog with the focus on its heading. On the compact toolbar (375 px) the entry is in "Mehr".
  - **Each field changed and applied:**
    - the toolbar heading after a new name;
    - the holidays after a state change, such as 15 August in Bayern;
    - the required work after a week change;
    - the period's months after a period change;
    - the allowance panel after an allowance change.
  - **The hint line** says "Planeinstellungen geändert. …".
  - **Ctrl+Z** restores everything, with "Rückgängig: Planeinstellungen. …".
  - **Cancel and Escape** change nothing.
  - **"Übernehmen" with nothing changed** closes the dialog and adds no undo step.
  - **A shorter period** shows the warning line with the count before "Übernehmen". After it, the leave shows in the problems list.
  - **A coarser unit** on a plan with half days shows the unit warning with dates.
  - **A rule set plan with two week entries** shows the change line.
  - **"Speichern unter"** after an edit writes the new allowance and name.
  - **The dialog's state:** `setupData` stalled shows "Wird geladen …" after 300 ms, and a failed `setupData` shows its alert with Cancel only.
  - **axe** finds no violation in the dialog. At 375 px there is no horizontal scroll.

- [x] **Step 3: Run them to verify they fail.**

- [x] **Step 4: Implement.**
  - The dialog is a `Dialog` with one `form` and four fieldsets, in the order of call 12, with the actions Cancel and "Übernehmen".
  - When an answer changes, the dialog calls `settingsCheck`, debounced to the end of the input, and shows the warnings in the `role="status"` region that "Übernehmen" names in `aria-describedby`.
  - "Übernehmen" sends the edit with the source names `{ de, en }` (here only the plan's own name, for the label), closes the dialog, and gives the focus back to the opener.
  - The toolbar button "Plan" sits in the file group after "Datei". It opens a menu named "Planbefehle" with "Planeinstellungen…". It is pressed while the menu is open, and each command closes the menu first, as the File menu's commands do.

- [x] **Step 5: Run them to verify they pass,** in all three browsers, together with `e2e/toolbar.spec.ts` and `e2e/start.spec.ts`. Rewrite the toolbar baselines only if the new button changes their pixels, and read each one.

- [x] **Step 6: Docs and commit.**
  - `plan-settings.md` describes the dialog as built: fields, presets, actions, warnings, the rule set week, undo and focus.
  - `controls.md` covers the menu and the dialog.
  - Issue 0048's Plan settings criterion is ticked, with the values offered.
  - `SPEC.md`: the sentence on the contract dialog in "Finer granularity" now names only the calendar key that is still missing, and its status line says so.

  Subject: "Edit the plan's terms in a Plan settings dialog".

### Task 4: Glossary, issues and the full e2e run

**Files:**
- Modify: `docs/dev/en/reference/glossary.md` (if the dialog adds a term), `issues/0067-…` (human checks), `docs/dev/en/explanation/file-operations-choices.md` or a fitting explanation page (the reasons: one form with "Übernehmen" rather than live edits, and the consequences checked by the worker)

- [x] **Step 1: The reasons** go into the explanation page, each with a link to `plan-settings.md`.
- [x] **Step 2: Issue 0067 (manual checks of opening and saving files)** gets one human check in its style: (r) Orca reads the warning line that "Übernehmen" names when the focus reaches "Übernehmen".
- [x] **Step 3: Run the full e2e suite:** `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e`. Expected: PASS in Chromium, Firefox and WebKit. Repeat a timed-out test alone before you count it as a failure.
- [x] **Step 4: Run the check and commit.** Subject: "Record the reasons of the Plan settings dialog and add its human check".

### After Task 4: the click-through

Before the final review, an agent drives the Plan settings dialog in headless Chromium and Firefox:
- at 1280 × 800, and at 375 × 740 with a coarse pointer;
- with the keyboard alone;
- with screenshots, which it reads.

It follows the design's call 12 and the flow "Plan settings". Its findings go into the final review's fix wave.
