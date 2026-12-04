<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Rule set editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A rule set (`.regeln.json`) opens for editing in the calendar, without plan and allowance, with a preview year that is never saved; its settings, sources and templates are edited in a rule set mode of the existing dialogs; Save writes a new revision of the same rule set, Save as a new one.

**Architecture:** The worker holds a rule set on screen as a plan file whose plan is empty, with the preview year kept in the session outside the history; one view function gives the computation and `PlanMeta` the preview year's period, and Save writes the file back as a rule set. `PlanMeta` gains a document kind, and the page branches on it: the open dialog's "Regelwerk bearbeiten", the toolbar, a rule set panel in the place of the allowance, the calendar's input paths that book leave, the day detail, Plan settings, the sources dialog and a Vorlagen dialog.

**Tech Stack:** Svelte 5 runes, TypeScript, ICU catalogs, Vitest (unit and jsdom), Playwright e2e with axe.

**Spec:** `docs/superpowers/specs/2026-11-29-rule-sets-design.md`: "Flow B: a rule set is changed", "Flow E", "The rule set on screen" (In the worker, On the page, Rule set settings, Sources and templates, Save and Save as), "Docs and tracking", "Tests", "Calls" and "Calls made while building Plan 1". Plans 1 and 2 are built: `docs/dev/en/reference/rule-sets.md`.

## Global Constraints

- Branch `rule-set-editing` in `/home/ai/Projekte/restlos-urlaubsplaner`; don't switch branches or create worktrees.
- A rule set is never written with `plan`, `ruleSet`, `origin`, `otherPlan` or `needed` sources. Save keeps the `id` and raises `revision` by 1; Save as gives a new `id` and revision 1.
- The preview year is never written, never an undo step, never a change.
- No leave reaches a rule set: every input path that books leave does something else for a rule set, and `app.apply`/`app.preview` refuse a rule set as a safety net.
- A rule set on screen has no recovery copy and no revision record or note (the design's call; an issue keeps the gap).
- The page computes nothing about the document: the worker gives the rule set's state.
- Every picker opens inside the click or key press that asks for it, before any `await`.
- Texts in both catalogs, ICU, no concatenated sentences, gender-neutral German; labels that say what happens; every choice has a hint that is always shown. German texts as the design gives them; English as their translations there.
- User help: English and German in the same commit; `npm run help:topics`; `npm run help:sync -- de <page>`; user pages link by topic ID; every help sentence has its fact in the dev reference in the same commit.
- Docs: reference states facts about what is built; explanation gives reasons; no pointers to reviews, sessions, plans or `docs/superpowers/`; never cite `docs/SPEC.md`; every issue number gets a short description.
- Sizes in rem (px only for borders, outlines, shadows and marks up to 16 px). No `{@html}`. No new gallery sections; never `--update-snapshots`.
- Commands: `npm run check:fast` between a task's commits, `npm run check` before its last; one check, suite or e2e at a time, `free -m` first, no start under 3 GB available. e2e only as `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> --project=chromium --project=firefox`, and `--project=webkit --workers=1` separately. npm scripts only: never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand.
- Git: `git add <files>` in its own call, then `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call. Never push, tag, sign or amend; never `git stash` (not even `git stash list`), `git reset`, `git checkout --`, `git restore`, `git show HEAD:<path> > <path>`.

## Review Focus

1. **A rule set saved after edits opens again as the same rule set:** same `id`, revision + 1, no `plan`, no personal sources, the edits in it; a plan made from the old revision then updates from it as `newer`. Pinned in Task 2 and Task 7.
2. **Leave through any path on a rule set:** a click, Space, H, Shift+arrows, a drag, the week buttons, the selection bar: nothing books, and the hint line says what a press does. Pinned in Task 4 and Task 7.
3. **A rule set without a state:** the calendar shows only the nationwide holidays, the panel says so, Regelwerkseinstellungen offers "Kein Bundesland" first and a state can be cleared again. Pinned in Task 1, Task 5 and Task 7.
4. **The preview year:** changing it recomputes, adds no undo step, doesn't mark the file changed, isn't saved; a year over the source-day limit keeps the old year and says why. Pinned in Task 2 and Task 4.
5. **Unsaved changes of a rule set:** Close, Open and New ask first with the rule set's text, and the browser's leave-page question stands; there is no recovery copy. Pinned in Task 3 and Task 7.

---

### Task 1: The settings edit for a rule set

**Files:**
- Modify: `src/engine/file/edit.ts` (the `settings` edit, `editedRegion`, the week entry's `from`)
- Test: `tests/engine/file/edit.test.ts`
- Docs: `docs/dev/en/reference/plan-settings.md` or the page that states the `settings` edit (grep `settings` edit in `docs/dev/en/reference/`)

**Interfaces:**
- Produces: the `settings` edit gains `readonly state?: string | null` — `null` removes the state and the local rules (a region of the country alone) — and `readonly weekFrom?: DayNumber` — the `from` of the one week entry a changed week becomes; without it, the period's first day as now. The engine can't tell a rule set document from a plan (both are plan files to it), so it applies `state: null` to any file; the worker (Task 2) refuses `state: null` for a plan with `state`.

- [x] **Step 1: Write the failing tests** — `settings with state null leaves the country alone` (`contract.region` is `{ country }`, no options); `weekFrom sets the week entry's from` (one entry with that `from`); without `weekFrom` the period's first day as before.
- [x] **Step 2: Run them to verify they fail** — `npm test -- tests/engine/file/edit.test.ts`.
- [x] **Step 3: Implement** in `edit.ts`; update `PlanEdit`'s doc comment, saying that `state: null` is for a rule set and that the worker keeps it from a plan.
- [x] **Step 4: Run them to verify they pass**, `npm run typecheck`.
- [x] **Step 5: Docs** — the reference sentence of the `settings` edit.
- [x] **Step 6: Check and commit** — `npm run check`, commit "Let the settings edit clear the state and date the week".

---

### Task 2: The rule set in the worker

**Files:**
- Modify: `src/ui/worker/session.ts`, `src/ui/worker/protocol.ts`
- Test: `tests/ui/worker/session.test.ts` (`describe("a rule set on screen")`)
- Docs: `docs/dev/en/reference/architecture.md` ("Worker"), `docs/dev/en/reference/rule-sets.md` (a section "## The rule set on screen": the worker's part)

**Interfaces:**
- Consumes: Task 1's `state: null` and `weekFrom`; `planInput` with a region without a state (Plan 1); `writeFile`, `prepareSave`, `toRuleSet` is not used (the rule set's own parts are written as they are).
- Produces:
  ```ts
  // PlanMeta gains
  readonly kind: "plan" | "ruleSet";
  readonly previewYear?: number;   // for a rule set
  readonly revision: number;       // if not there yet: the file's revision as opened or last saved
  // requests
  | { readonly id: number; readonly type: "edit"; … }            // as now; for a rule set the session refuses range, allowance and the other-plan edits
  | { readonly id: number; readonly type: "previewYear"; readonly year: number }  // answered with state, or failed with edit "sourceDays"
  ```
  The open of a rule set's text for editing: the existing open path reads the file; a new request (or a flag on the existing accept, following the `plan`/`create` pattern) turns the worker's read rule set into the document. The rule set document is a `PlanFile` whose `plan` is empty (allowance 0, no leave, overrides or notes) with a fixed period in the history; the session keeps `#previewYear` in `Opened`, and one view function gives `planInput`, `PlanMeta` and `icsRead`'s window the preview year's period (1 January to 31 December). Its default: the year New's year select defaults to (`new-bases.ts` or where it is computed). A year change recomputes, adds no step and leaves `changed`; a year whose source days exceed `LIMITS.sourceDays` keeps the old year and answers `failed` with `edit: "sourceDays"`; the open checks the default year the same way.
  Save of a rule set: the history's file converted back to a `RuleSetFile` (`kind: "ruleSet"`, no `plan`, `ruleSet`, `origin`s or personal sources), with `prepareSave` raising the revision, or a new `id` and revision 1 for Save as; `writeFile` writes it. Requests that mean a plan (`ruleSetRead`, `ruleSetCheck`, `ruleSetUpdate`, `ruleSetText`, `otherPlanRead/Add/Replace`, `printOverview`, the calendar file's `icsEvents`, `next`, `fingerprint`/`snapshot` for the revision record and recovery copies) are refused for a rule set with `failed`. A `settings` edit for a rule set gets `weekFrom` the first week entry's `from` and refuses `range` and `allowance`; a `settings` edit with `state: null` for a plan is refused with `state` before `applyEdit`, since the reader refuses a plan without its country's state.

- [x] **Step 1: Write the failing tests** — open `examples/rules/beispiel-gmbh.regeln.json` for editing: `PlanMeta.kind` `"ruleSet"`, its period the default preview year, allowance 0, no leave; `previewYear(2028)`: the period moves, no undo step, `changed` false; a rule set without a state computes nationwide holidays only (`examples/rules/oeffentlicher-dienst.regeln.json`, 1 May a holiday, 6 January not); a sources edit then `save`: the written text reads back as kind `ruleSet`, same `id`, revision + 1, the source in it, no `plan`; Save as: new `id`, revision 1; a `settings` edit with a changed weekday: one week entry with the first entry's `from`; `state: null`: the region of the country alone, and for a plan refused with `state`; `range` refused; the plan-only requests refused; a year over the source-day limit refused (build a rule set with a source of many overlapping ranges).
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement** the document kind, the view function, the preview year, the save, the refusals.
- [x] **Step 4: Run them to verify they pass**, `npm run typecheck`.
- [x] **Step 5: Docs.**
- [x] **Step 6: Check and commit** — `npm run check`, commit "Hold a rule set for editing in the worker, with a preview year that is never saved".

---

### Task 3: Opening, saving and closing a rule set on the page

**Files:**
- Modify: `src/ui/files/OpenDialog.svelte`, `src/ui/state/app.svelte.ts` (an accept for editing, separate from `#accept`, that shares the screen, file and leave parts and skips recovery copies and the revision look-ups; Save and Save as of a rule set), `src/ui/state/file.ts` or `src/ui/files/names.ts` (the rule set's save names), `src/ui/worker/client.ts`, the catalogs
- Test: `tests/ui-dom/state/app.test.ts`, `tests/ui/files/names.test.ts`, the open dialog's tests

**Interfaces:**
- Consumes: Task 2's worker requests and `PlanMeta.kind`, `revision`.
- Produces: `app.acceptRuleSet(withoutParts: boolean)` (or the accept with a mode), `app.previewYear(year): Promise<boolean | EditFailure>`; `saveName` for a rule set `{base}.rev{N}.regeln.json`, Save as `ruleSetName(contract name)`; the save picker's type "Regelwerk" for both.

The open dialog of a rule set (Flow B): the notice "Diese Datei ist ein Regelwerk. Mit „Plan damit anlegen“ machst du daraus deinen Urlaubsplan. „Regelwerk bearbeiten“ ändert die Regeln selbst, für alle, die das Regelwerk bekommen."; buttons "Abbrechen", "Regelwerk bearbeiten" and primary "Plan damit anlegen"; with an Error "Ohne diese Teile bearbeiten" and "Plan ohne diese Teile anlegen", and the notice's added sentence "Speicherst du das Regelwerk, fehlen diese Teile auch in den Plänen, die daraus aktualisiert werden."; within a New run as now (no editing). "Regelwerk bearbeiten" keeps the picked file's handle with the early write permission; "Ohne diese Teile bearbeiten" keeps none. Save and Save as as the design's "Save and Save as" says; after Save the hint line says "Als Revision {n} gespeichert."; the download note and the status line as for a plan; no first-save note. The unsaved-changes prompt says "Dieses Regelwerk hat ungespeicherte Änderungen." for a rule set, before Close, Open and New; the browser's leave-page question as for a plan. No recovery copy is written or offered for a rule set, and the revision record isn't read or written.

- [x] **Step 1: Write the failing tests** — the open dialog's buttons and notice for a rule set, with and without an Error, and not within a New run; `acceptRuleSet` puts the rule set on screen with its handle (and without after "Ohne diese Teile"); no recovery copy and no revision look-up after it; Save through the handle with revision + 1, the picker's name and type without a handle; Save as with `ruleSetName`; the prompt's rule set text; `previewYear` passing to the worker.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Run them to verify they pass**, `npm run typecheck`.
- [x] **Step 5: Docs** — `docs/dev/en/reference/file-operations.md` ("Rule sets": the notice and buttons, editing; Save and Save as of a rule set; the prompt), `docs/dev/en/reference/files.md` (a rule set on screen has no recovery copy and no revision record), `rule-sets.md`.
- [x] **Step 6: e2e of the touched specs** — the open specs (`e2e/open*.spec.ts`, `e2e/new-rule-set.spec.ts`): fit them to the new notice and button.
- [x] **Step 7: Check and commit** — `npm run check`, commit "Open a rule set for editing, and save it as a new revision or a new rule set".

---

### Task 4: The main screen for a rule set

**Files:**
- Create: `src/ui/allowance/RuleSetPanel.svelte` (the panel's note, the nationwide sentence, the way out, the legend, "Kalenderquellen…")
- Modify: `src/ui/screens/MainScreen.svelte`, `src/ui/screens/Toolbar.svelte` (heading, "Regelwerk, Revision {n}" and the select "Vorschaujahr" with its hint in the place of the period; the File menu without print, calendar file and the two plan commands; the menu "Regelwerk" with "Regelwerkseinstellungen…" and "Kalenderquellen…" ("Vorlagen…" comes with its dialog in Task 6); the More menu likewise; the window title), the calendar's input paths (`src/ui/calendar/gestures.svelte.ts`, the key handling, the week buttons, `SelectionBar`), `src/ui/state/app.svelte.ts` (`apply`/`preview` refuse a rule set; `nextBasis` false for a rule set), the day detail (`DayDetail.svelte`: no leave bar, cost or problems for a rule set), `HintLine`/`status.ts` (the resting text and the text for H and the range keys), the legend's place, the catalogs
- Test: the dom tests of the toolbar, the panel and the calendar's gestures and keys; `tests/ui-dom/state/app.test.ts`

**Interfaces:**
- Consumes: `PlanMeta.kind`, `previewYear`, `revision`; `app.previewYear(year)` (Task 3).
- Produces: `RuleSetPanel`; the rule set branches of the main screen.

The page as the design's "On the page" and Flow B steps 3 to 5 and Flow E say: the heading; the toolbar's "Regelwerk, Revision {n}" and "Vorschaujahr" (the years and default of New's year select, the hint "Nur zur Ansicht, wird nicht gespeichert."; a refused year keeps the select and puts the reason into the hint line); the panel's note in the sidebar and sheet ("Ein Regelwerk hat keinen Zeitraum, kein Kontingent und keinen Urlaub. Der Kalender zeigt, wie viel an jedem Tag des Jahres {year} zu arbeiten ist.", without a state "Ohne Bundesland zeigt der Kalender nur die bundesweiten Feiertage; ein neuer Plan fragt nach dem Bundesland.", then "Einen eigenen Plan legst du mit „Neuer Plan…“ → „Aus Regelwerk…“ an."), the legend and "Kalenderquellen…"; the compact bar's one line "Regelwerk – ohne Urlaub und Kontingent", which opens the sheet; a click, Enter or Space on a day opens its day detail; H and the range keys put "Ein Regelwerk hat keinen Urlaub. Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist." into the hint line; the selection mode, the week buttons' leave and the selection bar are off; the resting text "Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist."; New's ways-in page without "Plan für den nächsten Zeitraum".

- [x] **Step 1: Write the failing tests** — for each input path a rule set test that no `apply` or `preview` goes to the worker and the hint line or the day detail follows; `app.apply` and `app.preview` refuse a rule set; the toolbar's rule set parts and menus; the panel's texts with and without a state; the day detail without leave bar, cost and problems.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement** (Svelte MCP autofixer on each changed component).
- [x] **Step 4: Run them to verify they pass**, `npm run typecheck`.
- [x] **Step 5: Docs** — `rule-sets.md` ("The rule set on screen": the page), `controls.md` (the menus), `calendar-interaction.md` (a rule set's input), `day-detail.md`, `new-plan.md` (the ways-in page with a rule set on screen), `screen-sizes.md` if the compact bar is stated there, the glossary ("Vorschaujahr" / "Preview year", "Regelwerk bearbeiten" / "Edit rule set").
- [x] **Step 6: e2e of the touched specs** — the toolbar, calendar and day detail specs that list menu entries or count controls.
- [x] **Step 7: Check and commit** — `npm run check`, commit "Show a rule set on the main screen, without leave or allowance".

---

### Task 5: Regelwerkseinstellungen and the sources dialog in the rule set mode

**Files:**
- Modify: `src/ui/plan/PlanSettingsDialog.svelte`, `src/ui/plan/settings.ts`, the state `Select` (a real first option "Kein Bundesland"), `src/ui/plan/sources/SourcesDialog.svelte`, `src/ui/plan/sources/ics-page.svelte.ts` (meanings), the read window and the export months, the catalogs
- Test: `tests/ui/plan/settings.test.ts`, the sources dialog's dom tests

**Interfaces:**
- Consumes: Task 1's `state: null` and `weekFrom` (the worker adds `weekFrom`), `PlanMeta.kind`, `previewYear`.

As the design's "Rule set settings" and "Sources and templates" say: titled "Regelwerkseinstellungen"; name, place, working time, smallest leave unit; the state's first choice "Kein Bundesland" with its hint, local rules only with a state; the week preset from the entry valid on 1 January of the preview year, and for more than one entry the line "Das Regelwerk hat {count} Arbeitswochen mit Datum. Änderst du einen Wochentag, gilt die geänderte Woche für alle Tage."; no period and allowance, no warnings; one `settings` edit, "Rückgängig: Regelwerkseinstellungen". The sources dialog without "Urlaub aus anderem Plan…" and the iCal meaning "Benötigte Freistellung"; the read window and a source's export months from the preview year; texts that address the employee in the third person.

- [x] **Step 1: Write the failing tests** — the settings answers and edit for a rule set (no period or allowance, `state: null` from "Kein Bundesland", the week line for two entries); the sources dialog's rule set mode (no other-plan way, no `needed` meaning, the window from the preview year, the third-person texts).
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement** (Svelte MCP autofixer).
- [x] **Step 4: Run them to verify they pass**, `npm run typecheck`.
- [x] **Step 5: Docs** — `plan-settings.md` (the rule set mode), `calendar-sources.md` (the rule set mode), `rule-sets.md`; the status texts of the undo label.
- [x] **Step 6: e2e of the touched specs** — `e2e/plan-settings.spec.ts`, `e2e/calendar-sources.spec.ts`.
- [x] **Step 7: Check and commit** — `npm run check`, commit "Edit a rule set's settings and sources in a rule set mode".

---

### Task 6: The Vorlagen dialog, the help and the docs

**Files:**
- Create or modify: a templates-only mode of `src/ui/print/PrintDialog.svelte` or a small `TemplatesDialog.svelte` over `TemplatesPage.svelte` (titled "Vorlagen", "Schließen" in the place of "Zurück", rows without "Als Projekt exportieren"), opened from the menu "Regelwerk" and the More menu as "Vorlagen…" (the entries are added here); the save dialog's top hint (`saveRuleSet.hint`) now points to editing; the user pages that say restlos can't edit rule sets (`files`, `new-plan`, `day-rules`, `plan-settings`, `calendar-sources`, `settings`, `part-time`, `part-time-counting`, the how-to `share-rules`), the help topic `rule-sets` (a section `## Edit a rule set {#edit}`), the dev pages, the explanation `rule-set-choices.md`, `docs/SPEC.md` ("File operations (editor behavior)": the "Open" row's rule set sentence and the row "Save as" for a rule set move into `file-operations.md` and `rule-sets.md`, the status line keeps the double-click of the installed web app and the list of notes and manual changes), issue 0055's rows, a new issue for the recovery copy and the revision note of a rule set on screen (with two devices that each save a revision 4), issue 0120 (the rule set screen's gallery sections)
- Test: the print dialog's or the new dialog's dom tests; `e2e/help-guides.spec.ts` for the how-to's new steps

The save dialog's top hint: "Das gibt ein neues Regelwerk. Für eine neue Fassung eines Regelwerks, das du schon weitergegeben hast, öffne es und wähle „Regelwerk bearbeiten“." (the design's Flow A). The how-to `share-rules`: its decision now leads to editing for a new version: open the rule set, "Regelwerk bearbeiten", change it, Save; colleagues update from the new revision. The new issue: status `open`, priority 3, area files.

- [x] **Step 1: Write the failing tests** — the Vorlagen dialog alone: title, "Schließen", no project export, loading a template as an edit of the rule set.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement** the dialog and the hint (Svelte MCP autofixer).
- [x] **Step 4: Help and docs** — every user sentence with its dev fact; `npm run help:topics`, `npm run help:sync` for each German twin.
- [x] **Step 5: Run the tests**, `npm run typecheck`, the help e2e.
- [x] **Step 6: Check and commit** — `npm run check`, commit "Edit a rule set's templates, and explain editing a rule set".

---

### Task 7: e2e of editing a rule set

**Files:**
- Create: `e2e/rule-set-editing.spec.ts`

Tests, in German, at 1280 px unless named: Flow B end to end (open `beispiel-gmbh.regeln.json` with `stubFilePicker`, "Regelwerk bearbeiten", the heading, "Regelwerk, Revision 1", the panel's note, a day's detail on click; add a source by iCal; change the smallest leave unit in "Regelwerkseinstellungen"; Save through the handle: the written text is a rule set with the same `id`, revision 2, the source, no `plan`; the hint line "Als Revision 2 gespeichert."); then the example plan updated from that text shows `newer` rows (Review Focus 1); a rule set without a state (`oeffentlicher-dienst`): the nationwide sentence, "Kein Bundesland" in the settings; every leave input path books nothing (Review Focus 2); the preview year: change, no undo, the window title without a change mark; the prompt before Close with unsaved changes (Review Focus 5); "Ohne diese Teile bearbeiten" with a broken rule set: no handle, Save opens the picker; keyboard: the open dialog's buttons, the menu "Regelwerk"; compact 375 px: the bar's line and the sheet; axe on the rule set screen and Regelwerkseinstellungen at 320 and 1280 px, light and dark.

- [x] **Step 1: Write the spec.**
- [x] **Step 2: Run it** in Chromium and Firefox, then WebKit with `--workers=1`; all pass.
- [x] **Step 3: Check and commit** — `npm run check`, commit "Test editing a rule set end to end".
