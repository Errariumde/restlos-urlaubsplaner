<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Notes Detail Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The day detail shows a day's note and its change of required work, and two dialogs edit them; the day cell marks a day that has either.

**Architecture:** A multi-line control and the page-side state come first (the day's note and change fetched from the worker, drafts per date); then the two dialogs with their state classes; then the detail and the cell use them; then the help and reference. The worker part (edits, labels, `byHand`, `dayByHand`) is built.

**Tech Stack:** Svelte 5 runes, TypeScript, ICU catalogs (de, en), Vitest, Playwright, axe.

**Spec:** `docs/superpowers/specs/2026-11-30-notes-design.md` (Flows A, B, E, "The day cell", "Calls", "Calls made while building Plan 1"). Code places: `.superpowers/sdd/wp-notes/plan2-survey.md`.

## Global Constraints

- The page computes nothing about the document: the value "Wie berechnet" and its free part come from `dayByHand`; the cell reads `PlanState.byHand`.
- Labels say what happens; every choice has an always-shown hint and a preset; texts in both catalogs, ICU, no concatenated sentences, gender-neutral German; namespaces `dayNote.*`, `override.*` (`note.*` belongs to the banner notes).
- Sizes in rem; marks up to 16 px may be px; no `{@html}`; free text bidi-isolated (`isolated` in `src/ui/i18n/format.ts`).
- A rule set on screen: no note, change or their controls.
- The detail's first focus stays on the leave bar; the dialogs are mounted only while open.
- Never `--update-snapshots`: a gallery image that changes goes into the issue of Task 4, never updated.
- Docs: reference states facts about what is built; user page and German twin in the same commit; no pointers to reviews, sessions, plans or `docs/superpowers/`; never cite `docs/SPEC.md`; an issue number carries a short description.
- Commands: npm scripts only, never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand; one check, suite or e2e at a time, `free -m` first, no start under 3 GB available; e2e as `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> --project=chromium --project=firefox`, then `--project=webkit --workers=1`.
- Git: `git add` in its own call, then `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call; never `git stash`, `git reset`, `git checkout --`, `git restore`, `git show HEAD:<path> > <path>`; never push, tag, sign or amend.

## Review Focus

1. Undo or redo while the detail is open (keys still work behind a popover): the detail's note and "(von Hand)" follow the state at once, and a late `dayByHand` answer for an older state never overwrites a newer one. Task 1 tests the state class; Task 3 tests it end to end.
2. Escape in the dialog over the popover closes only the dialog, in Chromium, Firefox and WebKit, and focus returns to the opener whose text just changed ("Notiz hinzufügen…" → "Notiz bearbeiten…"). Task 3 tests it.
3. A note pasted with 2050 characters including emoji: the counter says how many are too many, Speichern refuses with the sentence, nothing is cut silently. Task 2 tests it.
4. A plan whose smallest leave unit is ¼: the Soll choice is a select (more than five choices), and the free part offers "Anfang/Ende" for ¼ and ¾ and "Vormittag/Nachmittag" for ½. Task 2 tests it.
5. A draft typed for 3 May, then another file opened, then the same date: no draft from the other plan shows. Task 1 tests it.

---

### Task 1: The multi-line control and the page-side state

**Files:**
- Create: `src/ui/controls/TextArea.svelte`, `src/ui/calendar/by-hand.svelte.ts`, `src/ui/calendar/note-drafts.svelte.ts`
- Modify: `src/ui/state/app.svelte.ts` (`dayByHand(day)` wrapper, as `previewDay` is)
- Modify: `docs/dev/en/reference/controls.md` ("TextArea")
- Test: `tests/ui-dom/calendar/by-hand.test.ts`, `tests/ui-dom/calendar/note-drafts.test.ts`, `tests/ui-dom/state/app.test.ts`

**Interfaces:**
- Produces:
  - `TextArea.svelte` with the props of `TextField` (`label`, `value`, `oninput`, `hint`, `error`, `element`) plus `rows: number` and `counter?: string` (a line below the field, part of `aria-describedby`); the `field-*` look of `control.css`.
  - `app.dayByHand(day: DayNumber): Promise<DayByHand | undefined>` (`undefined` for a rule set or no plan).
  - `class DayByHandState { constructor(load: (day: DayNumber) => Promise<DayByHand | undefined>); get value(): DayByHand | undefined; show(day: DayNumber | undefined, stateKey: unknown): void }` — loads for the day, loads again when `stateKey` (the current `app.state`) changes, ignores an answer for an older day or key.
  - `class NoteDrafts { get(day: DayNumber): string | undefined; set(day: DayNumber, text: string): void; drop(day: DayNumber): void; forDocument(key: unknown): void }` — `forDocument` with another key empties it.

- [x] **Step 1: Write the failing tests:** `DayByHandState` loads for a day; a new `stateKey` loads again; an answer that arrives after a newer `show` is ignored (Review Focus 1); `show(undefined)` clears; a rule set (`load` gives `undefined`) gives `undefined`. `NoteDrafts`: set, get, drop; `forDocument` with the same key keeps, with another empties (Review Focus 5). `app.dayByHand` passes through to the client and gives `undefined` for a rule set.
- [x] **Step 2: Run them.** Expected: FAIL.
- [x] **Step 3: Implement** the three pieces and `TextArea.svelte` (run the Svelte MCP autofixer on it). `controls.md`: a "TextArea" entry with its props and look.
- [x] **Step 4: Run them.** Expected: PASS.
- [x] **Step 5: Check and commit.** `npm run check`, then commit "Add a multi-line field and the page state for a day's note".

### Task 2: The two dialogs

**Files:**
- Create: `src/ui/calendar/NoteDialog.svelte`, `src/ui/calendar/note-dialog.svelte.ts`, `src/ui/calendar/RequiredDialog.svelte`, `src/ui/calendar/required-dialog.svelte.ts`
- Modify: `src/ui/i18n/de.json`, `en.json` (`dayNote.*`, `override.*`, the refusal texts of the edits `note` and `override`)
- Test: `tests/ui/calendar/note-dialog.test.ts`, `tests/ui/calendar/required-dialog.test.ts`

**Interfaces:**
- Consumes: Task 1's `TextArea`, `NoteDrafts`, `DayByHand`.
- Produces:
  - `NoteDialog.svelte` props: `day: DayNumber`, `note: string | undefined`, `drafts: NoteDrafts`, `onsave: (text: string | null) => Promise<boolean | EditFailure>`, `onclose: () => void`.
  - `RequiredDialog.svelte` props: `day: DayNumber`, `byHand: DayByHand`, `minUnit: Units`, `onsave: (required: Units | null, part: Part | undefined) => Promise<boolean | EditFailure>`, `onclose: () => void`.

- [x] **Step 1: Write the failing tests** of the state classes (pure, no DOM):
  - note: no counter under 1800 code points; from 1800 "Noch {n} Zeichen"; over 2000 "{n} Zeichen zu viel", invalid, and save refuses with "Die Notiz darf höchstens 2.000 Zeichen haben." without calling `onsave` (Review Focus 3: 2050 characters with emoji); the text sent is trimmed, an empty text sends `null`; a changed draft is kept on cancel and offered on reopen ("Nicht gespeicherter Entwurf wiederhergestellt."), "Entwurf verwerfen" drops it; a saved text drops the draft; a refusal from `onsave` shows its sentence;
  - required: the choices for `minUnit` 240 are "Wie berechnet (1 Tag)", "Kein Soll (frei)", "½ Tag", "1 Tag" as radios; for `minUnit` 120 the same list with ¼ and ¾ as a select (Review Focus 4); preset "Wie berechnet" without a change, else the change's value; the free part shows only strictly between 0 and 480, worded "Vormittag/Nachmittag" for 240 and "Anfang/Ende des Tages" otherwise, preset from `computed.free` when the computed day is partly free, else "end"; "Wie berechnet" sends `null`; "Änderung entfernen" (only with a change) sends `null`.
- [x] **Step 2: Run them.** Expected: FAIL.
- [x] **Step 3: Implement** the state classes and the two components (`Dialog` with title "Notiz für {date}" / "Soll für {date} ändern", the hints of Flows A and B, Speichern, Abbrechen, "Notiz löschen" / "Änderung entfernen"; focus on the field / the checked radio or the select). Catalog texts as the design drafts them, English twins; refusal texts for `notes`, `overrides`, `text`, `units`, `outsidePeriod` and `fileBytes`. Svelte MCP autofixer on both components.
- [x] **Step 4: Run them.** Expected: PASS.
- [x] **Step 5: Check and commit.** `npm run check`, then commit "Add the dialogs for a day's note and its required work".

### Task 3: The day detail

**Files:**
- Modify: `src/ui/calendar/DayDetail.svelte`, `src/ui/calendar/detail.ts`, `src/ui/calendar/status.ts`, `src/ui/state/app.svelte.ts` (status of the two edits), `src/ui/screens/MainScreen.svelte` (if the detail's props change), the catalogs (`detail.*`, `status.text`)
- Create: `e2e/notes-detail.spec.ts`
- Create: an issue (`waiting`) for the Firefox ESR check of the dialogs over the detail
- Modify: `docs/dev/en/reference/day-detail.md`, `screen-sizes.md` (the hint line results)
- Test: `tests/ui/calendar/status.test.ts`, `tests/ui/calendar/detail.test.ts`

**Interfaces:**
- Consumes: Tasks 1 and 2; `app.edit` with `note` and `override`; step labels `{ kind: "note" | "override"; day; removed }`.

- [x] **Step 1: Write the failing tests:** status texts "Notiz am 3. Mai gespeichert." / "… gelöscht.", "Soll am 3. Mai auf ½ Tag geändert. 12 Tage übrig." (with the problem count when the plan's problems grew), "Änderung am 3. Mai entfernt. …"; undo/redo "Rückgängig: Notiz am 3. Mai." and "Rückgängig: Soll am 3. Mai."; the detail's model gives the Soll line "(von Hand)" when `decidedBy` is the override.
- [x] **Step 2: Run them.** Expected: FAIL.
- [x] **Step 3: Implement:** the note under the date heading (clamped to four lines with `line-clamp`, `white-space: pre-line`, bidi-isolated); "(von Hand)" on the Soll line; one button row at the end ("Notiz hinzufügen…" / "Notiz bearbeiten…", "Soll ändern…"), the same element when its text changes; a dialog mounted only while open; after Speichern the dialog closes, then the result is reported (hint line, or the sheet's live line when the detail is a sheet), focus returns to the opener, the detail shows the result; nothing of this for a rule set. Whether the dialog is drawn inside the popover or sheet or the detail reopens on the day is your call; the e2e decides.
- [x] **Step 4: Run them.** Expected: PASS.
- [x] **Step 5: e2e** `e2e/notes-detail.spec.ts` (German, 1280 px unless named): Flow A (add, edit, delete, empty saves as delete, the cell's undo text, the draft after Escape); Flow B (raise a holiday, lower a day, "Wie berechnet", the free part, the cost after the change); Review Focus 1 (undo with the popover open); Review Focus 2 (Escape closes only the dialog, focus returns, in all three browsers); the dialog over the sheet at 375 px and at 200 % text; a rule set shows no buttons; axe on both dialogs. Run in Chromium and Firefox, then WebKit with `--workers=1`; run also `e2e/detail.spec.ts`, `e2e/touch.spec.ts`, `e2e/keyboard.spec.ts` and fit them.
- [x] **Step 6: Reference and issue.** `day-detail.md`: the note, "(von Hand)", the buttons, the dialogs; `screen-sizes.md`: the new results. The `waiting` issue for the ESR check (Escape and focus of the dialog over the popover in `firefox-esr`), with the steps.
- [x] **Step 7: Check and commit.** `npm run check`, then commit "Show and edit a day's note and its required work in the day detail".

### Task 4: The day cell

**Files:**
- Modify: `src/ui/calendar/DayCell.svelte`, `src/ui/calendar/label.ts`, the catalogs (`day.label`), the cells' data path (where `byHand` reaches the cell)
- Create: an issue (`waiting`) to approve the gallery images the mark and the detail's buttons change
- Modify: `docs/dev/en/reference/day-cell.md`
- Test: `tests/ui/calendar/label.test.ts`, `e2e/notes-detail.spec.ts`

**Interfaces:**
- Consumes: `PlanState.byHand`.

- [x] **Step 1: Write the failing tests:** the label "3. Mai 2027, halber Arbeitstag, Soll von Hand geändert, mit Notiz, …" (the two parts after the day's kind, before the leave; each alone; English twins); never the note's text.
- [x] **Step 2: Run them.** Expected: FAIL.
- [x] **Step 3: Implement** the mark: a right triangle with 6 px legs in the top inline-start corner, `--r-text` with a 1 px `--r-surface` edge on the hypotenuse, `clip-path` or borders, `CanvasText` in forced colours, in both views; the label parts from `byHand`.
- [x] **Step 4: Run them.** Expected: PASS. Extend `e2e/notes-detail.spec.ts`: the mark appears after a note and after a change, goes after delete; the cell's accessible name.
- [x] **Step 5: Gallery.** Run `e2e/gallery.spec.ts` in Chromium and Firefox; don't update. Write the `waiting` issue in the form of issue 0110 (approve the gallery images with the help button): each image that differs, in each browser, with what changed (the mark on the example plan's notes of 7 and 28 May 2027, the detail's button row).
- [x] **Step 6: Reference.** `day-cell.md`: the mark and the label parts.
- [x] **Step 7: Check and commit.** `npm run check`, then commit "Mark a day with a note or a change in the calendar".

### Task 5: Help and glossary

**Files:**
- Modify: `docs/user/en/reference/day-detail.md`, `docs/user/de/reference/day-detail.md`, `docs/user/sync.json`, `docs/dev/en/reference/glossary.md`, `docs/dev/en/explanation/` (the reasons of the design's calls for the detail, the dialogs and the mark, in the page that fits or a new one)

- [x] **Step 1: User help** `day-detail` (en, de): a section on the note (`{#note}`) and one on changing the required work (`{#required}`), each sentence with its dev fact; `npm run help:topics` if anchors change; `npm run help:sync -- de reference/day-detail.md`.
- [x] **Step 2: Glossary:** "Notiz" / "Note", "von Hand geändert" / "changed by hand".
- [x] **Step 3: Explanation:** the reasons: modal dialogs over inline editing, one mark for both, radios up to five choices, the free part asked only between 0 and 1, drafts in page memory.
- [x] **Step 4: e2e** `e2e/help-guides.spec.ts` and `e2e/help-dialogs.spec.ts` in Chromium and Firefox, then WebKit; fit them.
- [x] **Step 5: Check and commit.** `npm run check`, then commit "Explain a day's note and its change of required work in the help".
