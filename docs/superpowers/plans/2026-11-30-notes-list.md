<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Notes List Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A list "Notizen und von Hand geänderte Tage" shows every note, every change and the exceptions of time-off needs, each to jump to and to remove; "An diesem Tag nicht nötig" dismisses a time-off need for one day (issue 0043); the spec's four lines move into reference.

**Architecture:** The list's data and the result texts first (the worker's rows bounded, `app.byHandList`, the statuses of the exception edits and the `except` refusal); then the list dialog with its menu entries; then the action on a time-off need's problem in the problems list and the detail; then the help, the reference, the spec moves and the issues.

**Tech Stack:** Svelte 5 runes, TypeScript, ICU catalogs (de, en), Vitest, Playwright, axe, the perf gate.

**Spec:** `docs/superpowers/specs/2026-11-30-notes-design.md` (Flows C and D, "Docs and tracking", the calls made while building Plans 1 and 2). Code places: `.superpowers/sdd/wp-notes/plan3-survey.md`.

## Global Constraints

- The page computes nothing about the document: the rows, the labels and the refusals come from the worker.
- Labels say what happens; every choice has an always-shown hint; texts in both catalogs, ICU, no concatenated sentences, gender-neutral German; namespaces `byHand.*` (the list) and `needException.*`; `note.*` belongs to the banner notes.
- A rule set on screen: no list entry, no action.
- Sizes in rem; no `{@html}`; free text bidi-isolated (`isolated`).
- Never `--update-snapshots`: changed gallery images go into issue 0130 (approve the gallery images with the note mark and the detail's buttons), never updated.
- Engine/worker code over input of variable size keeps its perf scenario; no baseline written (issue 0127, perf baselines for the notes scenarios).
- Docs: reference states facts about what is built; explanation gives reasons; user page and German twin in the same commit; no pointers to reviews, sessions, plans or `docs/superpowers/`; docs and code never cite `docs/SPEC.md` (issues may); an issue number carries a short description.
- Commands: npm scripts only, never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand; one check, suite or e2e at a time, `free -m` first, no start under 3 GB available, no build while an e2e runs; e2e as `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> --project=chromium --project=firefox`, then `--project=webkit --workers=1`.
- Git: `git add` in its own call, then `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call; never `git stash`, `git reset`, `git checkout --`, `git restore`, `git show HEAD:<path> > <path>`; never push, tag, sign or amend.

## Review Focus

1. Removing the last row of a month, of the list, and the only row: the focus goes to the next row, else the previous one, else the dialog's heading, and the live line says what went. Task 2 tests it.
2. A jump from the list to a day in another month: the dialog closes without taking the focus back, the calendar scrolls, the day's detail opens with the focus in it. Task 2 tests it.
3. "An diesem Tag nicht nötig" on a problem whose sources include one whose entry already has 400 exceptions: nothing changes, and the sentence names that source. Task 3 tests it.
4. A plan with exceptions on thousands of dates: the list shows at most 2000 exception rows inside the period and says how many more there are; it opens without hanging. Task 1 tests the rows, Task 2 the line.
5. After "An diesem Tag nicht nötig" in the detail, the problem disappears: the focus goes somewhere sensible in the detail (the problems heading or the detail itself), not to the body. Task 3 tests it.

---

### Task 1: The list's data and the result texts

**Files:**
- Modify: `src/ui/worker/session.ts` (`byHandList`), `src/ui/worker/protocol.ts`, `src/ui/worker/client.ts`, `src/ui/state/app.svelte.ts` (`byHandList()`, the status of the exception edits, the `except` refusal), `src/ui/calendar/status.ts`, the catalogs, `tests/perf/scenarios.ts`, `issues/0127-perf-baselines-for-the-note-and-override-edits.md` (if the scenario's text changes)
- Modify: `docs/dev/en/reference/architecture.md` ("Worker"), `docs/dev/en/reference/screen-sizes.md` (the results)
- Test: `tests/ui/worker/session.test.ts`, `tests/ui/calendar/status.test.ts`, `tests/ui-dom/state/app.test.ts`

**Interfaces:**
- Produces:
  - `byHandList` answers `{ rows: readonly ByHandRow[]; moreExceptions: number }`: the exception rows only for dates inside the plan's period, at most 2000 (the first in date order), `moreExceptions` the count of the rest inside the period; notes and overrides unchanged (all of them).
  - `app.byHandList(): Promise<{ rows: readonly ByHandRow[]; moreExceptions: number } | undefined>` (`undefined` for a rule set or no plan).
  - Status texts: "Freizeit am 3. Mai nicht mehr nötig: Ausnahme in „{source}“ eingetragen." (plural form with the sources as an ICU list), "Ausnahme am 3. Mai in „{source}“ entfernt.", "Notiz am 3. Mai entfernt." / "Änderung am 3. Mai entfernt." when removed from the list; undo/redo texts for `needException` and `needExceptionRemove`; the `except` refusal "„{source}“ hat schon 400 Ausnahmen. Entferne eine in „Notizen und von Hand geänderte Tage“." as a status the hint line shows.

- [x] **Step 1: Write the failing tests:** the worker's rows with exceptions inside and outside the period, more than 2000 inside (2000 rows, `moreExceptions` right), and none; the status texts with one and with two sources (German and English); the undo texts; `app.byHandList` passes through and gives `undefined` for a rule set; the refusal's status names the source from `sourceId`.
- [x] **Step 2: Run them.** Expected: FAIL.
- [x] **Step 3: Implement.** The perf scenario `session:byHandListLimitsPlan` keeps measuring the list's own cost with the new bound (adjust its input so the 2000 cap is reached at the measured sizes or say why not).
- [x] **Step 4: Run them.** Expected: PASS. `npm run perf -- --no-cache`: passes growth.
- [x] **Step 5: Reference.** `architecture.md`: the bounded rows; `screen-sizes.md`: the new results.
- [x] **Step 6: Check and commit.** `npm run check`, then commit "Bound the list's exception rows and say what the exception edits did".

### Task 2: The list dialog

**Files:**
- Create: `src/ui/plan/ByHandDialog.svelte`, `src/ui/plan/by-hand-list.svelte.ts`
- Modify: `src/ui/screens/Toolbar.svelte` (the Plan menu and the compact More menu), `src/ui/plan/commands.svelte.ts`, `src/ui/screens/MainScreen.svelte` (where the dialog is mounted or the jump callback comes from), the catalogs (`byHand.*`)
- Create: `e2e/notes-list.spec.ts`
- Modify: `e2e/plan-settings.spec.ts` (its exact menu lists), other specs that list the Plan menu
- Test: `tests/ui-dom/plan/by-hand-list.test.ts`

**Interfaces:**
- Consumes: Task 1's `app.byHandList()` and statuses; `MainScreen`'s `showProblem(day)` (closes compact details, scrolls, focuses, opens the detail); `Dialog`'s `returnFocus` prop.

- [x] **Step 1: Write the failing tests** of the state class: rows grouped under month headings ("Mai 2027"), the out-of-period rows under "Außerhalb des Planzeitraums" at the end; each row's text ("Notiz: {first line}" with "…" when `cut`, "Soll: ½ Tag (wie berechnet: 1 Tag)" or "Soll: Kein Soll (frei) (wie berechnet: …)", "Ausnahme: „{source}“ braucht an diesem Tag keine Freizeit"), the remove button's name ("Notiz am 3. Mai entfernen", "Änderung am 3. Mai entfernen", "Ausnahme am 3. Mai entfernen"); the edit each remove sends; the focus target after a removal (Review Focus 1); the empty text; the line "{n} weitere Ausnahmen im Planzeitraum werden nicht gezeigt." when `moreExceptions` > 0.
- [x] **Step 2: Run them.** Expected: FAIL.
- [x] **Step 3: Implement** the dialog (title "Notizen und von Hand geänderte Tage", level-3 month headings, a date button that closes the dialog with `returnFocus={false}` and then jumps; outside the period the date as text; a live line as the sources dialog has it, with `announced()` and `announces()`), the menu entry "Notizen und von Hand geänderte Tage…" in the Plan menu and the compact More menu (not for a rule set), the rows reloaded after each removal. Svelte MCP autofixer on the component.
- [x] **Step 4: Run them.** Expected: PASS.
- [x] **Step 5: e2e** `e2e/notes-list.spec.ts` (German, 1280 px unless named): the example plan's rows (notes, the override, the exception of 28 Dec 2027); a jump to another month (Review Focus 2); remove a note, a change, an exception, and the last row (Review Focus 1); the empty text; at 375 px; axe at 1280 and 375 px, light and dark; the menu entry absent with a rule set on screen. Fit `e2e/plan-settings.spec.ts` and any spec that lists the Plan or More menu. Chromium and Firefox, then WebKit `--workers=1`.
- [x] **Step 6: Check and commit.** `npm run check`, then commit "List the notes, changes and exceptions of the plan, each to jump to or remove".

### Task 3: "An diesem Tag nicht nötig"

**Files:**
- Modify: `src/ui/allowance/AllowancePanel.svelte` (the problem row of `uncoveredNeed`: a jump button and an action button, in all its mounts), `src/ui/allowance/problems.ts`, `src/ui/calendar/DayDetail.svelte` (the action in the detail's problems), the catalogs (`needException.*`)
- Create: issue (`open`) for notes in the print and the Typst data
- Modify: `e2e/notes-list.spec.ts` or a new `e2e/need-exception.spec.ts`, `e2e/problems.spec.ts`
- Test: `tests/ui/allowance/problems.test.ts` (or where problem rows are tested)

**Interfaces:**
- Consumes: Task 1's statuses and the refusal; `app.edit` with `{ kind: "needException"; day; sourceIds }` held in its narrowed type (so the refusal's `sourceId` is typed).

- [x] **Step 1: Write the failing tests:** the `uncoveredNeed` row gives a jump and an action "An diesem Tag nicht nötig" named "Freizeit am 3. Mai nicht nötig"; other problem kinds keep their one button; the action sends `needException` with the problem's `sourceIds`.
- [x] **Step 2: Run them.** Expected: FAIL.
- [x] **Step 3: Implement** in the problems list (sidebar, inline, sheet) and in the detail's problems (`data-not-first`; after the problem goes, the focus goes to the detail's problems heading or the detail itself — Review Focus 5); a refusal shows its sentence with the source's name (Review Focus 3).
- [x] **Step 4: Run them.** Expected: PASS.
- [x] **Step 5: e2e:** Flow D in the problems list and in the detail on the example plan's 12 Nov 2027 ("Kita", a single-date entry the action removes) and on a weekly needed source (the exception written); the problem gone, the hint line's text, undo brings it back; saved through the handle and read back without the problem; the refusal at 400 exceptions naming the source; both languages for the action's text. Fit `e2e/problems.spec.ts`. Chromium and Firefox, then WebKit `--workers=1`.
- [x] **Step 6: The issue** for notes in the print and the Typst data (version 1 or later, options, recommendation), priority 3.
- [x] **Step 7: Check and commit.** `npm run check`, then commit "Dismiss a time-off need for one day from the problems".

### Task 4: Help, reference, spec moves and issues

**Files:**
- Create: `docs/dev/en/reference/notes-and-changes.md` (or a section of `file-operations.md`), `docs/user/en/reference/notes-and-changes.md` and the German twin (or sections of existing topics — choose and say why)
- Modify: `docs/dev/en/reference/problems.md`, `controls.md` (the menu entry), `docs/dev/en/explanation/notes-choices.md` (the list's and the dismissal's reasons), `docs/dev/en/reference/glossary.md` ("Ausnahme" / "exception"), `docs/user/*/reference/` problems help (the action), `docs/user/help.json` (order), `docs/user/sync.json`, `src/ui/help/topics.ts` (generated)
- Modify: `docs/SPEC.md` ("How a day's required work comes about", "File operations (editor behavior)" bullet "Notes and manual changes", "Calendar interaction" "with note and change of required work for this date", "Problems", and their status lines), `issues/0055-move-the-spec-into-the-docs.md` (the rows)
- Modify: `issues/0043-dismiss-a-time-off-need-for-one-day.md` (close), `issues/0083-*.md` (the `except` text), `issues/0014-*.md` (the `except` line: the edits write it sorted and unique), `issues/0130-*.md` (any new changed gallery images)

- [x] **Step 1: Reference and explanation:** the list (rows, groups, jump, remove, the bound, the live line), the action on a time-off need, the menu entry; the reasons (the list's name, the exceptions shown though imported ones look the same, the bound, the action's wording).
- [x] **Step 2: User help** (en, de): the list and the action, each sentence with its dev fact; `npm run help:topics`; `npm run help:sync -- de <page>`; the list dialog's and the action's "?" targets.
- [x] **Step 3: The spec moves** following `docs/dev/en/howto/docs.md`: the four lines leave the spec, the status lines say what is left; issue 0055's rows.
- [x] **Step 4: Issues:** 0043 `done` with `closed: 2026-11-30` (or the day of the commit) and `branch: wp-notes`, its criteria checked; 0083's `except` text done (close it if that was all, else note it); 0014's `except` line; 0130 with the gallery images this plan changes (run `e2e/gallery.spec.ts` in Chromium and Firefox, never update).
- [x] **Step 5: e2e:** the help guides and dialogs specs in Chromium and Firefox, then WebKit; fit them.
- [x] **Step 6: Check and commit.** `npm run check`, then commit "Explain the list and the dismissal, and move the spec's notes lines into the reference".
