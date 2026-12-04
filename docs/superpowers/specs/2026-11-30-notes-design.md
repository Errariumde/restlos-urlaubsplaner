<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Notes and days changed by hand: design of the work package `wp-notes`

**Base:** `wp-print-font-scope` at `2d1d35c`, which waits for the maintainer's merge with the packages below it.

## Intent

A person who plans their own leave wants to remember something about a day ("Arzttermin 14 Uhr", "Kita zu"), to correct the required work of one day the rules get wrong for them (a shift swap, a half day the employer granted, a public holiday they work), and to tell a "Freizeit nötig" source that it doesn't need time off on one day. Later they want to find these entries again and clean them up.

The file format, the reader, the writer and the counting of `plan.notes` and `plan.overrides` are built (`docs/dev/en/reference/file-format.md`, "Plan"; `src/engine/counting/required.ts`); so is `except` on a source's match entries. No edit writes any of them, and the page shows notes nowhere. This package adds the editing, the display and the list, and closes issue 0043 (dismiss a time-off need for one day).

The spec gives one line each: "Calendar interaction" (the detail "with note and change of required work for this date"), "File operations (editor behavior)" ("a list shows all notes and all manual changes … each to jump to or delete"), "How a day's required work comes about" and "Problems" (dismissing a time-off need adds the date to the entry's exceptions). Everything else is decided here.

## Goals

- A note per day: add, edit, delete from the day detail; shown in the detail and marked in the day cell.
- A change of one day's required work ("von Hand geändert"): set, change, remove from the day detail; shown in the detail and marked in the day cell.
- "An diesem Tag nicht nötig" on a time-off need's problem, in the problems list and in the detail.
- A list "Notizen und von Hand geänderte Tage" with every note, every change and every exception of a "Freizeit nötig" source, each to jump to (in the period) and to remove.
- Every edit one undo step with its own label; the hint line says what happened.

## Non-goals

- Notes or changes in an export: the calendar file, the print and the Typst data keep leaving them out, as today (`calendar-file.md`; the export page already says notes aren't in). Notes in the print go into an issue for later.
- Issue 0074 (problem kind for leave finer than the plan's unit), issue 0071 (a click on a day without work gives no feedback), bulk deletion, search in notes.
- Notes or changes in a rule set: a rule set has no plan (`file-format.md`); with a rule set on screen the detail offers neither.
- Rich text, links or formatting in notes.

## Anti-goals

- A draft lost by a slip: Escape or an outside click must never throw away typed text silently.
- A change of required work that hides: a day pinned by hand must be visible in the cell, the detail and the list, since it ignores later rule changes.
- A text that claims more than happens: "ausblenden" for what removes a need, "nur für dich" for what is saved in a shared file.
- The page computing the document: the worker decides the computed value, the list's rows and the labels.

## Constraints

- Counting model: 480 units per day; an override is absolute (0 … 480 units), replaces every layer of the day (`required.ts`, the override is the whole stage), may raise or lower, and has a `part` ("start" or "end", default "end") that says where the free time lies. The reader keeps an override that isn't a multiple of `minUnit` and warns.
- Limits (`src/engine/file/limits.ts`): 2000 notes, 2000 overrides, one per date each; a note of 1 to 2000 code points; 400 `except` dates per match entry. A file over these limits is refused, or loses the source (`except`); an edit must never write one.
- `except` exists only on match entries; a single-date entry is removed instead (`file-format.md`, "Time off needed"). Issue 0014: `except` is written neither sorted nor without duplicates; edits here write it sorted and unique.
- The worker drops an edit whose terms equal the step before (`sameTerms`), reuses the counting input while its parts match (`sameInputParts`), and marks a plan changed from leave and terms (`#changed`); none of the three looks at `plan.notes` or `plan.overrides` today (`src/ui/worker/session.ts`).
- The day detail: a popover (20rem) or a bottom sheet; its first focus is the first enabled control; Escape and an outside click close it; it doesn't scroll (`controls.md`). A modal dialog hides open popovers before it opens (`src/ui/controls/modals.svelte.ts`).
- UI rules: labels say what happens; every choice has an always-shown hint and a preset; texts in both catalogs, ICU, gender-neutral German; sizes in rem (marks up to 16 px may be px); no `{@html}`; free text bidi-isolated (`isolated` in `src/ui/i18n/format.ts`, issue 0102). The catalog namespace `note.*` belongs to the banner notes.
- Performance: an edit over lists of variable size gets a perf scenario in the same commit.

## Approaches

- **A: edit inline in the day detail.** One click less, but the popover closes on Escape and on an outside click (a draft lost or saved by accident), doesn't scroll, has no multi-line field, and a field above the leave bar takes its first focus.
- **B (chosen): the detail shows the note and the change, and two buttons open small modal dialogs** with Speichern and Abbrechen. Explicit commit, room for a multi-line field and always-shown hints, the same in popover and sheet; the detail's first focus stays on the leave bar.
- **C: edit only in the list.** Contradicts the spec's detail "with note and change of required work".

## User flows

### Flow A: a note for a day

1. The day detail (right-click, Ctrl+click on macOS, long press, Enter, the context-menu key or a problem row) shows the note right under the date heading, clamped to four lines, line breaks kept, bidi-isolated; the full text stays in the accessibility tree.
2. At the end of the detail, one row of buttons: "Notiz hinzufügen…" or "Notiz bearbeiten…", and "Soll ändern…". They come after the leave bar, so the first focus stays there. The opener keeps its element when its text changes, so focus can return to it.
3. The dialog "Notiz für Mo., 3. Mai 2027": a multi-line field "Notiz" with the focus, and the always-shown hint "Wird mit dem Plan gespeichert. Steht nicht im Kalender-Export, nicht im Druck und nicht im Regelwerk." From 1800 code points a counter "Noch {n} Zeichen", announced politely and debounced; over 2000 "{n} Zeichen zu viel", the field invalid, and Speichern refuses with "Die Notiz darf höchstens 2.000 Zeichen haben." No `maxlength`. Buttons: "Speichern", "Abbrechen", and when a note exists "Notiz löschen".
4. Speichern: the text is trimmed at both ends; an empty text deletes the note. The dialog closes, the detail shows the result, focus returns to the opener, the hint line says "Notiz am 3. Mai gespeichert." or "Notiz am 3. Mai gelöscht.", the cell's mark appears or goes, and undo reads "Rückgängig: Notiz am 3. Mai.".
5. Escape and Abbrechen change nothing. A changed draft stays in page memory for that date until the page closes; reopening the dialog shows it with "Nicht gespeicherter Entwurf wiederhergestellt." and a button "Entwurf verwerfen". No confirmation dialog.

### Flow B: change the required work of one day

1. "Soll ändern…" opens "Soll für Mo., 3. Mai 2027 ändern" with the choice "Soll":
   - radios when there are at most five choices (every plan whose smallest leave unit is ½ or 1 day), a select with the same options above that;
   - first "Wie berechnet (1 Tag)" with the value the rules give (from the worker), then "Kein Soll (frei)", the multiples of the plan's smallest leave unit, and "1 Tag";
   - preset: the current state ("Wie berechnet" without a change); focus on the checked radio or the select;
   - always-shown hint: "„Wie berechnet“ folgt den Regeln, auch wenn sie sich ändern. Ein fester Wert ersetzt für diesen Tag alle Regeln."
2. For a fixed value strictly between 0 and 1 day, a second choice "Freie Zeit": for ½ "Frei ist der Vormittag" / "Frei ist der Nachmittag", otherwise "Frei ist der Anfang des Tages" / "Frei ist das Ende des Tages"; preset: the computed day's free part when it is partly free, else the end (the file's default); hint "Bestimmt, welcher Teil des Tages frei ist und welchen Teil Urlaub kostet."
3. When a change exists: a button "Änderung entfernen". "Wie berechnet" and Speichern does the same.
4. Speichern: the detail shows the new Soll with "(von Hand)" on its line, the reason "Von Hand geändert: ½ Tag" and the cost after the change; the hint line says "Soll am 3. Mai auf ½ Tag geändert. 12 Tage übrig." (with the problem count appended when the change makes a problem) or "Änderung am 3. Mai entfernt. …"; undo reads "Rückgängig: Soll am 3. Mai.".
5. Raising (a public holiday worked) and lowering are both allowed. Own leave on a day whose Soll drops shows the problems that already exist for it.

### Flow C: the list

1. The Plan menu and the compact More menu: "Notizen und von Hand geänderte Tage…" (not with a rule set on screen).
2. A dialog with the entries under month headings (level 3, "Mai 2027"), one row per entry, sorted by date, then note, change, exception; the entries outside the plan's period under their own heading "Außerhalb des Planzeitraums" at the end. Each row:
   - the date as a button that jumps to the day: the dialog closes, the calendar scrolls, the day's detail opens (as a problem row does); outside the period no jump, the date as text;
   - the content: "Notiz: {first line}" (the worker cuts it at about 100 code points with "…", bidi-isolated), "Soll: ½ Tag (wie berechnet: 1 Tag)" (without "wie berechnet" outside the period), or "Ausnahme: „{source}“ braucht an diesem Tag keine Freizeit";
   - a button "Entfernen", named "Notiz am 3. Mai entfernen", "Änderung am 3. Mai entfernen" or "Ausnahme am 3. Mai entfernen".
3. Remove: one undo step; the row goes; focus goes to the row in its place, else the last row, else the dialog's heading; the dialog's live line says what was removed.
4. Empty: "Keine Notizen und keine von Hand geänderten Tage. Beides legst du in den Details eines Tages an."
5. The worker builds the rows when the dialog opens and after each removal; up to 2000 notes, 2000 changes and the exceptions; no virtualisation.

### Flow D: a time-off need not needed on one day (issue 0043)

1. The problem "An diesem Tag brauchst du noch frei." in the problems list and in the detail's problems: a button "An diesem Tag nicht nötig", named "Freizeit am 3. Mai nicht nötig".
2. It adds the date to `except` of every match entry of the problem's sources that covers the day, sorted and unique, and removes a single-date entry of that date; one edit for all sources, one undo step. The problem goes; the hint line says "Freizeit am 3. Mai nicht mehr nötig: Ausnahme in „{source}“ eingetragen." (the plural form lists the sources).
3. An entry that already has 400 exceptions refuses the whole edit: "„{source}“ hat schon 400 Ausnahmen. Entferne eine in „Notizen und von Hand geänderte Tage“."
4. The list of Flow C shows the exceptions, including those imported with an iCal series (they are exceptions too); a removed single-date entry can't be listed, and undo is its way back.

### Flow E: keyboard, screen reader, phone

- The dialogs are modal; Escape closes only the dialog; focus returns to the opener; the detail stays open behind the dialog and shows the result after Speichern. Whether the dialog is drawn inside the detail's popover or sheet (a dialog inside a popover keeps it open in current browsers) or the detail reopens on the same day after the dialog closes is the builder's call; both must pass the same e2e in Chromium, Firefox and WebKit, and the Firefox ESR check goes into a manual-check issue.
- On a phone the dialog opens over the sheet; its content scrolls between title and buttons; it is tested at 375 px with 200 % text (issue 0088). While the detail is a bottom sheet, the results of Flows A, B and D go to the sheet's own live line, as the leave bar's do (`day-detail.md`, the sheet), since the page behind it is inert.
- The list's dialog gets a live line of its own (the `Dialog` component has none yet).
- The day cell's name gets "Soll von Hand geändert" and "mit Notiz" after the day's kind and before the leave, never the note's text.
- A rule set on screen: no note, change or exception controls; the worker refuses the edits for a rule set.

## The day cell

- One mark for "a note or a change by hand on this day": a right triangle with 6 px legs filling the cell's top inline-start corner (free in the month tiles, where the number is centred, and in the padding of the month columns; the "+" keeps the top inline-end corner, issue 0064). Colour `--r-text` with a 1 px `--r-surface` edge on the hypotenuse; drawn with `clip-path` or borders, not a gradient; in forced colours `CanvasText`. The gallery shows it next to a ¼ leave share at the start.
- The name: "3. Mai 2027, halber Arbeitstag, Soll von Hand geändert, mit Notiz, …" / "…, half working day, required work changed by hand, with note, …".

## The worker and the engine

- **Edits** in `PlanEdit` (`src/engine/file/edit.ts`), each one undo step:
  - `note`: a day and a text, or no text to delete; refused with `notes` when it would add the 2001st note, with `text` when the text has more than 2000 code points after trimming, and outside the period when it adds;
  - `override`: a day, a value in units or none to remove, and the free part; refused with `overrides` at the 2001st, with `units` outside 0 … 480;
  - `needException`: a day and the problem's source ids; adds the date to `except` (sorted, unique) of every covering match entry and removes covering single-date entries; refused with `except` when an entry would get its 401st date;
  - `needExceptionRemove`: a source id and a day; removes the date from that source's entries' `except`.
  Removing a note or a change outside the period is allowed (the list offers it).
  - **File size:** 2000 notes of 2000 code points can pass the reader's 10 MB limit (`LIMITS.fileBytes`; multi-byte characters and escaped line breaks grow in JSON). The `note` edit, and the others for the same reason, are refused with `fileBytes` when the written file would be larger than the limit and larger than before, as the template edits are (`edit.ts`, the `fileBytes` refusal); a plan already over the limit accepts an edit that doesn't make it larger.
- **Session:** `sameTerms` and `#changed` cover `plan.notes` and `plan.overrides`, `sameInputParts` covers the overrides (notes don't feed the counting), so an edit is a step, marks the plan changed and counts with the new override; `#changed` must not reuse a result that ignores the notes. Step labels for each edit with the date (and the source names for exceptions); undo and redo texts as in Flows A–D.
- **What the page gets:** the day's result carries the note's text, the change (value and part) and the value and free part the rules give without the change; the cells' data carry whether a day has a note or a change; a request builds the list's rows. `PlanMeta` doesn't carry the notes.
- **Refusals** get texts in both catalogs; issue 0083's `except` text is this one.
- **Perf scenarios:** a note edit, an override edit and an exception edit on a plan at the limits, and building the list's rows; the shape `limitsPlan` gets overrides beside its notes, and the note scenario uses full-length notes with multi-byte characters, since the size check writes the whole file.

## Docs and tracking

- Reference: `day-detail.md` (the note, the "(von Hand)" mark, the buttons, the dialogs), `day-cell.md` (the mark and the name), `problems.md` (the action), a new page for the list (`notes-and-changes.md` or a section of `file-operations.md`), `controls.md` (the menu entry), `screen-sizes.md` (the hint line results), `file-format.md` (the sentence "No control of the app writes an override" goes), `architecture.md` (the edits), the glossary ("Notiz" / "Note", "von Hand geändert" / "changed by hand", "Ausnahme" / "exception").
- Explanation: a page or section with the reasons of this design's calls.
- User help: the topic `day-detail` (note and change), the topic `problems` or wherever the problems are explained (the action), the list (a new topic or a section), in English and German.
- The spec: the four lines move into reference; the status lines of "Calendar interaction", "File operations (editor behavior)", "How a day's required work comes about" and "Problems" follow; issue 0055 gets the rows.
- Issues: 0043 closes; new issues for notes in the print and the Typst data, for the gallery sections of the new dialogs, the list and the cell mark (their baselines need the maintainer), and the Firefox ESR check of the dialogs over the detail (status `waiting`).

## Tests

- Engine: each edit and refusal, the limits, `except` sorted and unique, the round trip through the writer and the reader; properties where the arbitraries allow.
- Worker: steps, labels, `changed`, the counting after an override, undo and redo, the list's rows, the refusals for a rule set.
- Page: the dialogs' states (counter, refusal, draft kept and discarded, radios or select, free part shown and preset), the hint line texts.
- e2e (German, 1280 px unless named): Flows A to D end to end, both languages for the texts that matter; the dialog over the popover and over the sheet (375 px, 200 % text); Escape, focus return, the detail showing the result; the cell mark and name; the list's jump and remove with its focus; the dismissal saved and read back without the problem; axe on the dialogs and the list at 320 and 1280 px, light and dark.

## Plans

1. **`notes-engine`:** the four edits with their refusals, the session's change detection, labels and counting, the day result's and cells' new fields, the list's request, the perf scenarios, and the reference of the edits and the file format.
2. **`notes-detail`:** the detail's note, "(von Hand)" and buttons, the two dialogs with the counter, drafts and choices, the cell mark and name, the hint line and undo texts, the rule set guard, the help topic `day-detail`, the reference of the detail and the cell, and the e2e of Flows A, B and E.
3. **`notes-list`:** the list dialog and its menu entries, "An diesem Tag nicht nötig" in the problems list and the detail, the help for both, the spec moves and the issues, and the e2e of Flows C and D with axe.

## Calls

- **Modal dialogs from the detail** (approach B), for the reasons under "Approaches".
- **One cell mark for a note or a change,** in the top inline-start corner: a change pins a day against later rule changes, so it must show as well as a note; the label and the detail say which.
- **The note shows under the date heading** in the detail, clamped to four lines; the buttons sit at the end so the first focus stays on the leave bar.
- **Radios up to five choices, a select above;** "Wie berechnet" first, so the value the rules give and a fixed value of the same size stay apart.
- **The free part is asked only between 0 and 1 day,** worded with "Vormittag"/"Nachmittag" for ½, preset from the computed day; it decides which part of the leave costs and whether a need at one end is covered.
- **Drafts stay in page memory per date,** never in the file; no confirmation dialog on Escape.
- **"An diesem Tag nicht nötig"** names what the action does to the source, not "ausblenden"; the list shows every exception of a "Freizeit nötig" source, imported or not, since the file can't tell them apart and both are exceptions.
- **The list is named "Notizen und von Hand geänderte Tage"**, the term `saveRuleSet.staysPlan` already uses; "Änderungen" alone means unsaved changes.
- **No export carries notes or changes** in this package; the note dialog's hint says so.
- **Every edit of this package checks the file size,** as template edits do: notes can pass the 10 MB limit, and an edit must never write a file the reader refuses.
- **Catalog namespaces** `dayNote.*`, `override.*`, `byHand.*` (the list), `needException.*`; `note.*` stays the banner notes'.

### Calls made while building Plan 1 (notes engine)

- **One day's note, change and computed value come through the request `dayByHand`; `PlanState.byHand` carries only the days that have a note or a change:** 2000 notes of up to 2000 code points would otherwise travel with every state. The list's rows come through `byHandList`.
- **A note edit keeps the counting result,** with its undo and redo: notes aren't counting input, and a recompute at the limits is the costliest part of a step.
- **An override written without `part` compares equal to the same value with the default part,** so setting a hand-written file's value again makes no step.
- **`needExceptionRemove` takes only "Freizeit nötig" sources and refuses with `sourceDays`** when giving the day back would take the sources over their limit; `needException` takes only them too.
- **A part other than "start" or "end" is refused with `units`.**
- **The `except` refusal carries the full source's id** (`EditError.sourceId`, passed through the worker), so the page can name the source when an edit names several; `app.edit` returns it only for an edit typed as `needException`, so the page holds that edit in its narrowed type.
- **A list row of a note is its first line after trimming, cut at 100 code points, with a `cut` flag;** the page adds "…".
- **`limitsPlan` keeps no overrides:** adding them raised existing perf scenarios over their baselines; the shapes `overridesPlan` and `fullNotesPlan` feed the new scenarios, whose baselines issue 0127 (perf baselines for the notes scenarios) holds. The list's scenario builds the list 300 times per run, so its own cost dominates the count.

### Calls made while building Plan 2 (notes detail)

- **With a popover, the dialog opens beside it; the popover hides while the dialog is open and shows again on the same day** (the design's "the detail reopens"): the help's `showModal()` from the dialog's "?" hides any popover that isn't its ancestor, so a dialog drawn inside the popover would lose the detail with it. Over the sheet the dialog is drawn inside, since the sheet is a dialog.
- **The detail's button row is skipped by the first-focus search** (`data-not-first`), so a day without a leave bar keeps the popover itself as its first focus.
- **A popover detail taller than the window scrolls** (the detail's own box, not the shared popover).
- **An edit that makes no step says nothing in the hint line;** no "removed" for what wasn't there.
- **The result is said again after the dialog closes,** since the first report lands while the page behind the dialog is inert; issue 0128 (Firefox ESR check of the dialogs over the day detail) has the Orca step that checks it isn't heard twice.
- **A restored draft's line is part of the note field's description:** a screen reader reads a focused field's description; a dialog's description is often skipped when the focus goes straight to a field.
- **The free part's preset is an existing change's part, then the computed free part, then the end,** so editing a change keeps where its free time lies.
- **A press of a button before the day's value has loaded marks both buttons unavailable and opens the dialog when the value comes;** another day, a closed detail or a failed load forgets the press, so no dialog opens after the person has moved on.
- **The hint line names a Soll of 0 as the dialog does,** "Kein Soll (frei)".
- **The mark sits on the cell's very corner and paints above today's and the selection's ring, below the focus outline;** on today in forced colours its legs merge with the ring and its `Canvas` edge sets it apart.
- **Drafts empty when another plan or a rule set is on screen** (keyed by the shown document), not only on another file.
- **The help's anchor for the change is `by-hand`;** `required` already belongs to the section on required work.
- **The gallery images the mark and the detail's buttons change** (27 per browser) wait for the maintainer in issue 0130 (approve the gallery images with the note mark and the detail's buttons); issue 0129 (the lanes' "+" missing in forced colours) holds an older gap found on the way.

### Calls made while building Plan 3 (notes list)

- **"An diesem Tag nicht nötig" is named "An diesem Tag nicht nötig, 3. Mai" ("Not needed on this day, 3 May"),** not "Freizeit am 3. Mai nicht nötig": an accessible name contains the visible text (the `Button` component's `label`, as "Urlaub entfernen, 3. Jan." beside it in the problems list), so speech input finds the button by what it shows.
- **In the problems list a time-off need's row has the jump and the action on two lines;** after a dismissal the focus goes to the row now in its place, to its own "An diesem Tag nicht nötig" when it has one, so several needs can be dismissed in turn; a refusal keeps the focus on the button.
- **In the detail the focus goes to the detail itself after a dismissal:** its problems have no heading, and the button goes with the problem.
- **The list shows at most 2000 exception rows, those inside the plan period first, then those outside, and a line names how many more there are;** notes and changes are all listed. Exceptions outside the period count toward an entry's 400, so the refusal at 400 must lead to a list that holds them. A first call left them out as without effect, and the plan's final review showed the dead end it made.
- **The list's dialog is mounted in the main screen,** where the jump to a day lives; it closes without taking the focus back, then the day's detail opens with the focus in it.
- **A removal from the list is said once, in the dialog's own live line;** the hint line shows it without saying it again.
- **Every remove button has a name of its own:** an exception's names its source, and a date carries its year outside the plan period or when the same day and month occur in another year. The date buttons of a note and a change on the same day share a name, since both open the same day.
- **A dismissal's result names the date and the sources without saying whether an exception was written or a single-date entry removed** ("Freizeit am 3. Mai für „Kita“ nicht mehr nötig."), so it is true either way.
- **Undo and redo texts that end with a date drop their own full stop when the date ends with one** (issue 0132, a double full stop after an abbreviated month, closed).
- **The help topic `notes-and-changes` explains the list and the dismissal;** the list dialog's "?" opens it. The action has no "?" of its own; the detail's "?" opens `day-detail`, which links to it.
- **Notes and changes in the print and the Typst data** wait in issue 0131 (notes and changes by hand in the print and the Typst data).

## Left to the builder

- The module and component names, as long as the reference names the files.
- The exact texts within the style rules; the drafts above show their content.
- Whether the dialog is drawn inside the detail or the detail reopens (Flow E), with the same tests.
- The shape of the list request and of the new fields of the day result and the cells.
- The order of the plans' tasks.

## Hand-off

**Base:** `wp-print-font-scope` at `2d1d35c`, which waits for the maintainer's merge with the packages below it (`wp-calendar-sources`, `wp-settings-recovery`, `wp-exports`, `wp-help`, `wp-rule-sets`). After those merges, `wp-notes` is rebased with `git rebase --rebase-merges --update-refs --onto main 2d1d35c wp-notes`.

**Head:** the commit that adds this section. The three plans were merged with `--no-ff` (`77318c9` notes engine, `b74067a` notes in the day detail, `bcf3bbe` notes list), each after its final review and one fix wave; the package was then reviewed as a whole against its base, and its seven Minor points are fixed in `736e3ec`, `5b5878f` and `472b3a5`. `npm run check` passed with 5342 tests; its perf gate passed, with the five notes scenarios that have no baseline yet (issue 0127). `npm run test:e2e` at `472b3a5`: Chromium and Firefox 2528 passed, 64 skipped by their own conditions, 58 failed, which are exactly the 29 gallery images per browser that issue 0130 lists; then WebKit with `--workers=1`: 967 passed, none failed, 358 skipped.

### What the package changes

- **A day's note and a change of its required work by hand:** the day detail shows the note under its heading and "(von Hand)" on its Soll line; "Notiz hinzufügen…"/"Notiz bearbeiten…" and "Soll ändern…" open two dialogs (a counter from 1800 code points to the limit of 2000, drafts kept in page memory, the Soll as choices with the free part between 0 and 1 day); the cell marks such a day with one corner triangle and names it; the legend names the mark.
- **The list "Notizen und von Hand geänderte Tage…"** in the Plan and More menus: every note and change and at most 2000 need exceptions, those inside the plan period first, under month headings, each to jump to or remove.
- **"An diesem Tag nicht nötig"** on a time-off need's problem, in the problems list and the detail: the date goes into the `except` of every needed source of the problem (a single-date entry goes); refused at 400 exceptions per entry, naming the source.
- **The engine edits** `note`, `override`, `needException` and `needExceptionRemove` with their limits, refusals and step labels; undo and redo cover all four.
- **Docs:** the help topics `day-detail` (note, change by hand) and `notes-and-changes`, the glossary, `notes-choices.md`, the reference pages; the spec's notes lines moved into the reference.

### The calls

The design's "Calls" and the calls made while building Plans 1–3 above stand. The package review's seven Minor points were taken: a refused dismissal says why; the legend names the mark (the lanes' "+" waits in issue 0133); the 400 limit is described per entry; `edit:needExceptionRemoveLimits` measures taking an exception back; a removal's result carries the year as its button does; "Soll: frei" replaces the doubled "Kein Soll"; the new English keys use straight apostrophes.

### For the maintainer

- **Approvals:** issue 0127 (perf baselines for the notes scenarios: five scenarios without a baseline, measured with `npm run perf -- --update` after approval) and issue 0130 (approve the gallery images with the note mark and the detail's buttons: 29 images per browser, listed with what changed).
- **Manual check:** issue 0128 (Firefox ESR check of the note and required-work dialogs over the day detail, with an Orca step).
- **`.git/config.lock`** (an empty, read-only file) is still in the checkout and needs removing outside the sandbox.
- **NixOS 26.11:** the release moved to 3 December 2026 (branch-off of `release-26.11` on 24 November); the tooling package with issue 0021 (move the dev shell to NixOS 26.11) follows this one and takes the new dates.

### Issues

- **Closed:** 0043 (dismiss a time-off need for one day), 0132 (a double full stop after an abbreviated month in undo and redo texts), 0018 (error list of a refused other plan: `wontfix` as a duplicate of issue 0081, the other plan's refusal `invalidCore` points to a list that isn't there).
- **Opened:** 0127 (perf baselines for the notes scenarios), 0128 (Firefox ESR check of the dialogs over the day detail), 0129 (the lanes' "+" is missing in forced colours), 0130 (approve the gallery images with the note mark and the detail's buttons), 0131 (notes and changes by hand in the print and the Typst data), 0133 (the legend has no entry for the lanes' "+").
- **Updated:** 0025 (browser behaviour left untested by the feasibility run: `waiting`, every open point needs a person), 0055 (move the spec into the docs: the rows of the four moved lines), 0083 (refusal texts for an iCal source over the entry limits: the `except` text), 0014 (file-format follow-ups: the `except` line).

### Next

The tooling package (issues 0019, 0021, 0022 and 0054) comes next, after the NixOS 26.11 release on 3 December 2026 and before CI fails on 16 December 2026. Then the next package is chosen as `docs/dev/en/howto/work-packages.md` says ("Choose").
