<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar sources and plan settings: design

**Work package:** `wp-calendar-sources`, built on `wp-new-plan` at `48f5a2d`. That branch waits for the maintainer's merge.

## Intent and why

The main screen is the plan editor, but it can edit only leave. Everything else in a plan is fixed when the file opens:
- the allowance;
- the period;
- the work week;
- the local rules;
- the smallest leave unit;
- the calendar sources.

A user who typed the wrong allowance in New, or whose contract changes, has to start over. The calendar sources are worse off: version 1 promises several sources imported from iCal, such as school holidays, a partner's leave or a Kita's closing days, each with its own name, type and colour. Today only the example has any.

This package makes the main screen edit the plan itself:
- a **Plan settings** dialog for the plan's terms;
- a **Kalenderquellen** dialog for the calendar sources, with an **iCal import** and the import of another plan's leave;
- **New's calendar step**, so that a new plan gets its sources at once.

It works toward issue 0058 (version 1). The roadmap's version 1 lists "several calendar sources at the same time, imported from iCal" and "a work week … per contract, with validity". The SPEC sections "Multiple calendar sources (iCal)" and "Work week with validity" are planned for version 1.

## Sources

- `docs/SPEC.md`, "Multiple calendar sources (iCal)", "Work week with validity", "Finer granularity", "Threats and countermeasures" (the iCal row) and "Test strategy" (the iCal row).
- `docs/dev/en/reference/file-format.md`: "Calendar sources", "Types", "Entries", "Time off needed", "Leave from another plan" and "Limits".
- `docs/dev/en/reference/new-plan.md`, `file-operations.md`, `controls.md`, `screen-sizes.md`, `allowance-display.md` ("Legend"), `day-cell.md` ("Layers") and `colors.md`.
- `docs/dev/en/reference/dependencies.md`: `ical.js` is approved "with the iCal import" and is not installed yet.
- The issues:
  - 0010 (iCal import and export of calendar sources): the import part;
  - 0012 (notice when a plan imports itself);
  - 0013 (check the source-day limit before adding a source);
  - 0048 (finer leave steps and the smallest leave unit setting): its Plan settings criterion.
- The New package's design, `2026-11-21-new-plan-design.md`: P20 (the calendar step) and "For later packages".

## Goals

1. **One edit model for the whole plan.** An edit of the allowance, the period, the work week, the local rules, the unit, the contract name or the sources is one step of the same undo history as a leave edit: Ctrl+Z, the toolbar's Undo and the hint line's "Rückgängig." work across both kinds. Saving writes all of it, and the plan counts as changed until then.
2. **Plan settings.** A dialog edits the contract name, the place (state and local rules), the work week, the smallest leave unit, the period and the allowance. "Übernehmen" ("Apply") applies everything as one step. The dialog reuses New's controls and steps' fields.
3. **Kalenderquellen.** A dialog lists the plan's sources in their order. For each it can rename, choose a palette colour, hide or show, move up or down and remove. It adds a source from an iCal file or from another plan file. Each action is one undo step.
4. **The iCal import.** A file goes through a preview. The result is one new source with one type, which the user chooses once from five types, each explained. "Urlaub aus anderem Plan" isn't one of them, because an `.ics` can't say what kind of leave it holds.
   - The events are grouped by name, and each group is a checkbox, so twelve "Schulferien" events are one decision.
   - Each group gets an extent where the type has one: a full day, a half day in the morning or a half day in the afternoon.
   - All-day groups start checked. Groups with timed events start unchecked with a reason, because their meaning for the plan is the user's to decide.
   - Simple repeats become a `match`, and the rest is expanded for a period shown only when needed.
   - `EXDATE` becomes `except`.
   - Unsupported events are listed as skipped.
   - The entries are stored; the `.ics` file is not kept.
5. **Another plan's leave.** A `.urlaub.json` becomes a source of type "Urlaub aus anderem Plan" through `importOtherPlan`, with its notices shown. A plan importing itself is refused (issue 0012).
6. **Limits before adding.** Every add is checked against the reader's limits: 50 sources, 2000 entries per source, and 50,000 source days in the computation window. A source that would break one is not added, and the dialog says why (issue 0013).
7. **New's calendar step.** On New's last step (Empty and from a rule set), a checkbox "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien" ("Then add calendar sources, for example school holidays") makes "Plan anlegen" open Kalenderquellen on the new plan.

## Non-goals

- **Editing entries.** Adding days by clicking, changing an entry's share or part, and creating a source without a file are later work. An issue keeps them.
- **Changing a source's type after the import.** The entry fields differ per type, so the user removes the source and imports again. The same issue keeps it.
- **"Update source".** The re-import with a diff preview stays in issue 0010.
- **The `.ics` export.** It belongs to the exports package.
- **Own colours.** The page draws only the eight palette slots, so the dialog offers those. A file's own `rgb` colour is kept and shown by its position, as today.
- **Day rules, templates and the colour scheme.** Editing them is later work.
- **A work week with several validity periods.** The settings edit one week for the whole period, as New does. A plan from a rule set keeps the rule set's entries until a weekday changes, as in New.
- **Downloading calendars.** The app fetches nothing. The user saves the `.ics` first.

## Anti-goals

- **No edit may lose leave silently.** A shorter period keeps the leave outside it, and the plan reports `leaveOutsidePeriod` as a file would. A coarser unit keeps the leave that doesn't fit.
- **No import may guess a meaning.** Every group's type is the user's choice. Nothing is preselected except "nicht übernehmen" for groups the import can't place.
- **No second editor.** The calendar view stays the one plan editor. The dialogs edit what the calendar can't show.

## Constraints

- **Offline, single HTML.** `ical.js` is bundled. The app has no network access (CSP `connect-src 'none'`).
- **Integer days in the engine.** `src/engine/` uses day numbers, never `Date`, and ESLint enforces it there.
- **Limits.** An iCal file is at most 5 MB (`docs/SPEC.md`, the iCal threat row). The design adds 10,000 events per file, matching the reader's other limits in scale. A source has at most 2000 entries and every entry at most 400 `except` dates.
- **Names are text.** Names from iCal are shown as text, never as HTML, and stay unchanged in both UI languages.
- **Performance.** Engine code that processes input of variable size gets a perf scenario. The perf gate counts instructions, so the iCal reader and the edit model's recompute each get a scenario.
- **Browsers.** The Firefox ESR is the floor. The file picker opens inside the click.
- **Text.** Catalogs in both languages, the glossary terms, and German with "du".
- **Docs.** Reference pages describe what is built. Moves out of `docs/SPEC.md` follow the docs how-to.

## Approaches

### The edit model

1. **The history holds whole plan files.**
   - Every step holds an immutable `PlanFile`, with the leave in `plan.days`. A leave edit makes a new file that shares everything but `days`. A settings or source edit makes a new file that shares the untouched parts.
   - Undo and redo move along the list.
   - The worker rebuilds `input` and `meta` only when the contract, the sources or the plan's range or allowance differ from the step it leaves. A leave-only step recomputes from the cached input, as today.
   - `changed` compares the current file with the saved one, part by part.
2. **Two histories,** one for leave and one for settings. Undo would need a merged order of both, so this is more state for the same behaviour.
3. **A command log with inverse operations.** Every edit needs its inverse, which is code for each kind where a snapshot needs none.

**Chosen: 1.** It keeps the undo order of what the user did, costs a pointer per step thanks to the shared structure, and needs no inverse code. The cost if wrong is memory: 200 steps of a plan at its limits each share all but the edited part.

### Where the sources live on screen

1. **A dialog "Kalenderquellen".** It is reached from a new "Plan" menu in the toolbar (the More menu on the compact toolbar) and from a button at the end of the legend. The legend stays as it is, a list of what the calendar shows.
2. **The legend becomes the editor**, with buttons on each item. That crowds the panel, which is about the allowance, and its bottom sheet on a phone.
3. **A side area of its own beside the calendar.** This means a fourth layout region at four widths, for a list the user edits rarely.

**Chosen: 1.** The dialog has room for the import's preview, and a dialog is the pattern for editing that the app already has (New, the open dialog). The legend's button is the path from what the user sees to where it is changed.

### Where the iCal reader runs

1. **In the worker, in a module of its own, `src/import/ical/`,** outside `src/engine/`.
   - It parses with `ical.js`, uses `Intl` only to place timed events on a day in the import's time zone, and returns day numbers and candidates.
   - The engine builds the source's entries from the candidates and the user's choices.
2. **Inside `src/engine/`:** that would break the no-`Date` rule, because time zones need `Intl`, and it would put a parser package into the engine.
3. **On the page:** big files would block the page, and the page computes nothing about the plan.

**Chosen: 1.** `architecture.md` gets the module and its allowed imports.

### New's calendar step

1. **A checkbox on New's last step,** "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien". "Plan anlegen" creates the plan and then opens Kalenderquellen. The import then runs against a real plan, with its range and its limits, and "Plan anlegen" stays the one primary.
2. **A second button "Anlegen und Kalender hinzufügen…"**: two buttons that both create, and Enter takes only one. At 375 px four buttons wrap.
3. **A fourth step inside New** that imports before the plan exists. The import's limit checks and its repeat expansion need the plan, so the step would have to rebuild them on answers that may still change.

**Chosen: 1** (the UX review's R18 changed it from 2).

## Calls

### Engine and worker

1. **History.** `Opened.history` becomes `PlanFile[]`, with the same 200 steps. `apply(changes)` for leave stays, and it builds the new file with the new `days`.
   - A new request `edit { edit: PlanEdit }` covers everything else. It answers `state`, or `failed` with a reason when the edit is refused.
   - `PlanEdit` is a discriminated union:
     - `settings`: name, state, options, week, `minUnit`, range, allowance, any of them;
     - `sourceRename`, `sourceColor`, `sourceVisible`, `sourceMove`;
     - `sourceRemove`;
     - `sourceAdd`, with a built source.
2. **Checks per edit,** on the edited file, as the reader would check it:
   - **Settings:**
     - the period is at most 36 months;
     - the allowance is 0 to 400 days and a whole number of units;
     - the unit is one the leave bar can offer;
     - the week has seven weights in units;
     - the state is one of the country's regions.
   - **An added source:** at most 50 sources, at most 2000 entries, and source days that still fit the computation window. A shorter or moved period also checks the source days.
   - A refused edit changes nothing. Its reason names the limit, so the dialog can show it.
3. **The recompute.** `planInput(file)` and `metaOf(file)` run again when the step's contract, sources, range or allowance differ from the last computed one. The engine's `planInput` already does all of it, so no new counting code is needed.
4. **`changed`** compares the current step's file with the saved file: `plan.days`, `plan.range`, `plan.allowance`, `contract` and `sources`, using the writer's canonical form. A settings edit that returns to the saved values counts as unchanged.
5. **The settings edit's week** writes one entry from the period's first day, as New does. While the user changes no weekday, the plan keeps its entries.
6. **The iCal reader,** `src/import/ical/read.ts`, runs in the worker.
   - **Its API:** `readIcs(text, { zone, range, from?, to?, halves })`, where `halves` holds the half-day times (see "Amendment: half-day times"). It returns `{ groups: IcsGroup[]; skipped: IcsSkip[] }` or a refusal: `tooLarge`, `tooManyEvents` or `notIcs`.
   - **A group** is the events of one `SUMMARY`. It carries their dates as day numbers with their parts and suggested shares, its simple repeats as `match` candidates, and its expanded dates.
   - **Rules:**
     - `DTSTART;VALUE=DATE` with an exclusive `DTEND`, a missing `DTEND` (one day), multi-day events and `DURATION` are supported.
     - A timed event is placed on its day in the import's zone. It suggests "½ start" when it ends by the morning's end, "½ end" when it starts at the afternoon's start or later, and a full day when it covers the whole full day; any other has no suggestion.
     - `RRULE`: weekly on given weekdays, and yearly on a date, each with `UNTIL` or `COUNT`, become a `match`. Anything else is expanded for the import period and marked so.
     - `EXDATE` becomes `except`.
     - `RECURRENCE-ID` overrides and `RDATE` are expanded.
     - `VTODO`, `VJOURNAL` and events without a date are skipped with a reason.
   - **Limits:** 5 MB, 10,000 events, and the expansion stops at the import period.
7. **Building the source.** `sourceFromIcs(groups, choices, setup)` in `src/engine/file/` builds one `FileSource` of the chosen type from the checked groups, each with its extent (full day, half in the morning, half in the afternoon), mapped to `required` for `holiday` and `take` for `mandatory` and `needed`. It checks the entries and `except` limits, and gives the source a free id.
8. **Another plan.** The worker reads the file with `importOtherPlan(text, current)`. A file whose `id` is the current plan's is refused with `selfImport` (issue 0012). The notices `differentPlan`, `olderRevision` and `outdatedCopyOfCurrent` show in the dialog before the add.
   - When a source of type `otherPlan` with the same `plan.id` exists, the page offers "Ersetzen" ("Replace") instead of adding. Ersetzen reads the file with that source as `previous`, so `differentPlan` and `olderRevision` apply. Then it replaces the source's `plan` and entries in one edit, keeping its id, name, colour and place.
8a. **The next period from the edited plan.** `next` builds from the current step's file, not from the file as opened. A corrected allowance, week or source then carries over without a save first. `new-plan.md`, "Next period", says so.
8b. **Merged steps.** Consecutive renames of the same source merge into one undo step, and so do consecutive colour edits of the same source. A colour or visibility edit needs no recompute.
9. **Perf scenarios:**
   - `ics:readLimits`, a file at 10,000 events;
   - `edit:settingsLimitsPlan`, a settings edit on a plan at its limits;
   - `edit:sourceAddLimits`, an add up to the source-day limit.

   Their baselines are the maintainer's call, so they go into an issue with `status: waiting`.

### UI

10. **The "Plan" menu.**
    - A toolbar button "Plan" opens a menu named "Planbefehle" ("Plan commands") with "Planeinstellungen…" ("Plan settings…") and "Kalenderquellen…" ("Calendar sources…"). It sits in the file group, after "Datei", and is pressed while the menu is open.
    - Each command closes the menu, gives the focus to "Plan", and opens its dialog with "Plan" as the opener.
    - On the compact toolbar both entries go into the More menu, after the file entries, and "Mehr" is the opener.
11. **The legend's button.**
    - The legend ends with a text button "Kalenderquellen bearbeiten…" ("Edit calendar sources…"). With no sources it reads "Kalenderquelle hinzufügen…" ("Add calendar source…") and shows although the legend lists nothing.
    - In the compact bar's sheet, the button closes the sheet first. The focus goes back to "Details" when Kalenderquellen closes.
12. **The Plan settings dialog.**
    - **The form:** one form with fieldsets in New's order:
      1. **Name:** the contract name, a `TextField`, which may be empty;
      2. **Arbeitsort:** the country as text, the state, and that state's local rules, as New's place fields;
      3. **Arbeitszeit:** the week's seven `RadioGroup`s and the unit, New's working-time fields;
      4. **Zeitraum und Kontingent:** New's `PeriodFields` and the allowance.
    - **The week preset:** the entry valid on the period's first day. When the plan has more than one week entry in its period, a line says "Die Arbeitswoche ändert sich am {date}. Änderst du hier einen Tag, gilt deine Woche für den ganzen Zeitraum." ("The work week changes on {date}. If you change a day here, your week applies to the whole period.").
    - **No "from the rule set" marks.** A reopened file can't tell which values came from a rule set, and the plan's copy belongs to the plan.
    - **The actions:** Cancel and "Übernehmen" (primary). "Übernehmen" applies every change as one edit and closes the dialog. With nothing changed, it closes without an edit.
    - **Errors** show under their fields as in New, and the focus goes to the first one.
    - **Warnings:** one `role="status"` region above the actions, which "Übernehmen" names in `aria-describedby`, holds up to two lines:
      - "{count, plural, one {Ein Tag mit Urlaub liegt} other {# Tage mit Urlaub liegen}} dann außerhalb des Zeitraums. Er bleibt im Plan und steht unter „Probleme“, wo du ihn entfernen kannst." ("{count} days with leave then lie outside the period. They stay in the plan and are listed under "Problems", where you can remove them.");
      - "{count} Tage haben Urlaub, der nicht in die neue Einheit passt: {dates}. Er bleibt, bis du ihn änderst." ("{count} days have leave that doesn't fit the new unit: {dates}. It stays until you change it."). {dates} is up to three dates, then "und {n} weitere" ("and {n} more").

      The page counts both from `PlanState`, without computing the plan. An issue asks for a problem kind for leave finer than the unit.
13. **The Kalenderquellen dialog.** Its pages are the list, the iCal import and the other plan's page.
    - **The heading and the live line:**
      - The heading takes the focus on open.
      - A polite live line (`role="status"`) sits under the heading. It is empty on open and states each action's result with the allowance left.
      - When the dialog closes, the hint line shows the last action's result as text, without announcing it again.
    - **The add buttons** sit under the live line, before the rows: "Aus iCal-Datei…" ("From an iCal file…") and "Urlaub aus anderem Plan…" ("Leave from another plan…"). Each opens the picker inside its click.
      - After an iCal add, "Weitere Quelle aus „{file}“…" ("Another source from "{file}"…") reuses the file read for the dialog's lifetime.
      - With no sources, a paragraph that "Aus iCal-Datei…" names in `aria-describedby` says: "Noch keine Kalenderquellen. Schulferien gibt es als iCal-Datei (.ics), zum Beispiel bei der Kultusministerkonferenz für jedes Bundesland. Speichere die Datei und wähle sie hier. Du kannst das auch später über „Plan“ → „Kalenderquellen…“ tun." ("No calendar sources yet. School holidays are available as iCal files (.ics), for example from the Standing Conference of the Ministers of Education for each state. Save the file and choose it here. You can also do this later through "Plan" → "Calendar sources…".")
    - **A row:**
      - the lane line in the source's colour and style;
      - a checkbox labelled with the name, "Im Kalender zeigen" ("Show in calendar"), with the type on a second line;
      - a disclosure button "Bearbeiten" ("Edit", `aria-expanded`), named "„{name}“ bearbeiten" for screen readers. Only one row is open at a time.
      - For every type except "Nur anzeigen", the checkbox's hint says "Auch ausgeblendet zählt sie weiter: Soll, Kosten und Probleme bleiben." ("Even when hidden it still counts: required work, cost and problems stay.").
    - **The open panel:**
      - **The name field.** It commits on Enter or on leaving it, as one edit, only when the text changed. Escape restores the old text and keeps the dialog open. An empty name shows "Gib einen Namen ein." ("Enter a name.") and keeps the old one. A rename stores a plain text name; when the name had several languages, the hint says "Ersetzt den Namen in allen Sprachen." ("Replaces the name in every language.").
      - **The colour.** A `RadioGroup` of eight swatch radios, each 1.5rem with the lane's line style, named "Farbe 1" … "Farbe 8" ("Colour 1" … "Colour 8"). A source with an own colour gets a ninth radio, "Eigene Farbe aus der Datei" ("Own colour from the file"), which goes once another is chosen.
      - **"Nach oben" and "Nach unten"** ("Move up", "Move down"), with the hint "Die Reihenfolge bestimmt, welche Quelle im Tag oben liegt, und ihre Linienart." ("The order decides which source lies on top in a day, and its line style."). The focus stays on the pressed button; when it becomes disabled, it moves to the other move button.
      - **"Entfernen"** ("Remove"). The panel's actions give way to "„{name}“ entfernen? Du kannst es danach im Plan rückgängig machen." ("Remove "{name}"? You can undo it in the plan afterwards.") with "Entfernen" and "Abbrechen", and the focus goes to "Abbrechen". After the removal, the focus goes to the next row's checkbox, else the previous row's, else "Aus iCal-Datei…". Cancel restores the panel and focuses "Bearbeiten".
    - **The iCal import page:**
      - the file's name;
      - a notice when a source of the same name exists: "„{name}“ enthält vielleicht schon Termine aus dieser Datei." ("{name} may already hold events from this file.");
      - **"Was bedeuten diese Termine?"** ("What do these events mean?"), a `RadioGroup` without a preselection, with a hint per option:
        - "Nur anzeigen" / "Show only" (`info`): "Zeigt die Tage im Kalender und zählt nichts. Zum Beispiel Schulferien oder der Urlaub deines Partners." / "Shows the days in the calendar and counts nothing. For example school holidays or your partner's leave.";
        - "Freizeit nötig" / "Time off needed" (`needed`): "An diesen Tagen musst du frei haben, zum Beispiel wenn die Kita schließt. Die App zeigt, wo dir dafür noch Urlaub fehlt." / "You must be free on these days, for example when the Kita closes. The app shows where you still need leave for it.";
        - "Arbeitsfrei wie ein Feiertag" / "Day off like a holiday" (`holiday`): "Senkt dein Soll an diesen Tagen, Urlaub kostet dort nichts. Zum Beispiel ein Feiertag, den die App nicht kennt." / "Lowers your required work on these days, so leave there costs nothing. For example a holiday the app doesn't know.";
        - "Bezahlte Betriebsruhe" / "Paid closure" (`paidClosure`): "Dein Arbeitgeber schließt, du arbeitest nicht und brauchst keinen Urlaub." / "Your employer closes; you don't work and need no leave.";
        - "Pflichturlaub" / "Mandatory leave" (`mandatory`): "Dein Arbeitgeber legt Urlaub auf diese Tage. Er wird von deinem Kontingent abgezogen." / "Your employer sets leave on these days. It is charged to your allowance.";
      - **the groups.** Each group is a checkbox labelled with its name, then "{count} Termine · {first} – {last}" ("{count} events · {first} – {last}"), with "Alle" and "Keine" ("All", "None") above them.
        - Where the type has an extent, each checked group has an "Umfang" ("Extent") `RadioGroup`: "Ganzer Tag", "Halber Tag, vormittags", "Halber Tag, nachmittags" ("Full day", "Half day, morning", "Half day, afternoon"). The half options show for "Pflichturlaub" only where the plan's unit allows them.
        - All-day groups start checked. Timed groups start unchecked with "Termine mit Uhrzeit – prüfe, ob du dafür frei brauchst." ("Events with a time – check whether you need time off for them."). A group spanning noon also says "Uhrzeit {from}–{to} passt zu keinem halben Tag." ("The time {from}–{to} fits no half day.").
      - **"Unregelmäßige Wiederholungen eintragen"** ("Fill in irregular repeats"), only when a group has expanded repeats. It has a first and a last month as in `PeriodFields`, preset to the plan period with 60 days on either side, and the hint "Gilt nur für Termine, die sich unregelmäßig wiederholen. Verlängerst du den Plan später, importiere die Datei noch einmal." ("Applies only to events that repeat irregularly. If you extend the plan later, import the file again.").
      - **"Zeitzone für Termine mit Uhrzeit"** ("Time zone for events with a time"), only when a group has timed events. It is preset to the browser's zone. A change of the period or the zone reads the file again and keeps every group's choices by name.
      - **the skipped list**;
      - **the new source's name**, preset to `X-WR-CALNAME`, else the file's name;
      - **its colour,** preset to the first slot no source uses;
      - **the actions:** "Abbrechen" ("Cancel"; Escape does the same, and the focus returns to "Aus iCal-Datei…") and "Hinzufügen" ("Add"). Without a type, "Hinzufügen" shows "Wähle aus, was die Termine bedeuten." ("Choose what the events mean.").
    - **Another plan's page:**
      - the plan's name, preset to "Urlaub {period}" as New names it;
      - the colour;
      - the notices;
      - "Hinzufügen", or "Ersetzen" with "Diesen Plan zeigt schon „{name}“." ("{name} already shows this plan.") when it is already a source.
    - **Refusals** show at the top with the focus on them, and say what to do:
      - "Die Quelle hätte {count} Einträge, erlaubt sind 2000. Wähle weniger Gruppen oder einen kürzeren Zeitraum für Wiederholungen." ("The source would have {count} entries; 2000 are allowed. Choose fewer groups or a shorter period for repeats.");
      - "Ein Plan hat höchstens 50 Kalenderquellen. Entferne zuerst eine." ("A plan has at most 50 calendar sources. Remove one first.");
      - "Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen. Wähle weniger Gruppen oder einen kürzeren Zeitraum für Wiederholungen." ("For this period the calendar sources would hold too many days. Choose fewer groups or a shorter period for repeats.");
      - "Die Datei ist größer als 5 MB." ("The file is larger than 5 MB.");
      - "Das ist keine iCal-Datei (.ics)." ("This isn't an iCal file (.ics).");
      - "Das ist dieser Plan selbst." ("That is this plan itself.").
    - **The narrow layout:** at 375 px a collapsed row is two Tab stops, and the open panel stacks its controls.
    - **Drops:** a file dropped while the dialog is open is ignored, as during every modal dialog other than the Open dialog.
14. **New's calendar step.**
    - New's last step, in Empty and from a rule set, gets the checkbox "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien" ("Then add calendar sources, for example school holidays"). "Plan anlegen" stays the only primary.
    - When the box is checked, Create opens Kalenderquellen on the new plan, with the focus on "Aus iCal-Datei…".
    - Closing it gives the focus to the toolbar's heading, and only then is the resting text announced.
    - The resting text shows while the plan has no leave change to undo or redo. Source and settings edits don't end it.
    - The next period's page doesn't get the box, because that plan copies the sources.
15. **Result texts.** They name the action as a noun and end with the existing tail `status.text` ("6 Tage übrig." / "3½ Tage über dem Kontingent."). In the dialog they go to its live line; after the dialog and after undo and redo, to the hint line.

    | Case | German | English |
    | --- | --- | --- |
    | settings | "Planeinstellungen geändert. {tail}" | "Plan settings changed. {tail}" |
    | undo / redo | "Rückgängig: {action}. {tail}" / "Wiederholt: {action}. {tail}" | "Undone: {action}. {tail}" / "Redone: {action}. {tail}" |
    | actions | "Planeinstellungen", "Hinzufügen von „{name}“", "Entfernen von „{name}“", "Umbenennen von „{old}“", "Farbe von „{name}“", "Anzeige von „{name}“", "Reihenfolge der Kalenderquellen", "Ersetzen von „{name}“" | "plan settings", "adding "{name}"", "removing "{name}"", "renaming "{old}"", "colour of "{name}"", "showing "{name}"", "order of calendar sources", "replacing "{name}"" |
    | a move in the dialog | "„{name}“ steht jetzt an Stelle {n} von {count}." | ""{name}" is now in place {n} of {count}." |
    | an added need source | "„{name}“ hinzugefügt. {count, plural, one {Ein Tag braucht} other {# Tage brauchen}} noch Freizeit. {tail}" | "Added "{name}". {count} days still need time off. {tail}" |

    Undo of a leave edit keeps its built text. The glossary gains "Nur anzeigen" / "Show only" (`info`) and "Arbeitsfrei wie ein Feiertag" / "Day off like a holiday" (`holiday`).

### Docs

16. **New reference pages:** `plan-settings.md` and `calendar-sources.md`. `file-format.md` keeps the format, and `architecture.md` gets the edit model and the iCal module.
17. **Moves out of `docs/SPEC.md`:**
    - "Multiple calendar sources (iCal)": the import and the source actions go to `calendar-sources.md`. "Update source", "Editing and export" and the type change stay as tracking.
    - "Work week with validity": the one-week edit goes to `plan-settings.md`. The validity periods stay as tracking.
    - "Threats and countermeasures", the iCal row: it goes to the security reference with the limits.

## Scope per plan

1. **`calendar-sources-edits`: the edit model.** Calls 1 to 5 and the edit perf scenarios. Unit tests:
   - undo across leave and settings;
   - `changed` returning to unchanged;
   - each check's refusal;
   - the recompute after each kind;
   - `next` and `save` writing the edited file.
2. **`calendar-sources-settings`: the Plan settings dialog.** Calls 10 (the first entry), 12 and 15.
   - E2e: each field, Cancel, the warnings, undo and redo, Save as writing the edits, and a rule set plan.
   - Issue 0048's Plan settings criterion is ticked.
3. **`calendar-sources-ical`: the iCal reader and the source builder.** Calls 6, 7 and 9, with `ical.js` installed by the dependency how-to.
   - Unit tests on hand-written files in the shapes Google, Outlook, Thunderbird and the KMK export.
   - Fuzzing with fast-check, if it is approved; otherwise random inputs from a seeded generator.
4. **`calendar-sources-dialog`: Kalenderquellen.** Calls 8, 10 (the second entry), 11, 13 and 15.
   - Issues 0012 and 0013 are closed.
   - E2e: each action, the import of each file shape, another plan, the limits, undo and the narrow layout.
5. **`calendar-sources-new`: New's calendar step.** Call 14 and the resting text's new condition, with e2e from New to an imported source.

Each plan has a flow and UX review before its UI tasks and a click-through before its final review, as the New package had.

## Issues

- **Waiting for the maintainer:**
  - a new issue for the perf baselines of the three new scenarios;
  - a new issue if fast-check is not approved, asking for it.
- **Kept for later:**
  - a new issue for entry editing, the type change and creating a source without a file;
  - a new issue for a problem kind for leave finer than the plan's unit.

  Issue 0010 keeps "Update source" for iCal and the export.
- **Closed by this package:**
  - 0012 (notice when a plan imports itself);
  - 0013 (check the source-day limit before adding a source).
- **Ticked:** 0048's Plan settings criterion.
- **Partly ticked:** 0010's import criteria.

## What's left to the builder

- The catalog keys and the exact wording beyond the texts above, through the UI texts how-to and the glossary.
- The layout of the two dialogs at each width.
- The `PlanEdit` shapes and the reasons of a refused edit.
- How `IcsGroup` carries its candidates.

## User flows

The flows were drawn first, then checked by a UX review (`2026-11-22-calendar-sources-ux-review.md`, beside this design, problems R1–R25) and a builder check. The calls above hold their results.

### Plan settings

```mermaid
flowchart TD
  M["Main screen"] -->|"Plan → Planeinstellungen… (More on the compact toolbar)"| S["Plan settings: Name · Arbeitsort · Arbeitszeit · Zeitraum und Kontingent; focus on the heading"]
  S -->|"Cancel, Escape"| M
  S -->|"Übernehmen, nothing changed"| M
  S -->|"Übernehmen with an error"| E["Errors under the fields; focus on the first"] --> S
  S -->|"changes that move leave out or don't fit the unit"| W["Warning lines above the actions, named by Übernehmen"] --> S
  S -->|"Übernehmen, valid"| A["One edit, dialog closes; hint line: Planeinstellungen geändert. … übrig."]
  A -->|"Ctrl+Z / Rückgängig"| U["Rückgängig: Planeinstellungen. … übrig."]
```

### Kalenderquellen

```mermaid
flowchart TD
  M["Main screen"] -->|"Plan → Kalenderquellen…, or the legend's button"| L["List: heading, live line, add buttons, rows (checkbox + Bearbeiten)"]
  L -->|"Show/hide, Bearbeiten: name, colour, up, down"| L1["One edit each (renames and colours merge); the live line says the result"] --> L
  L -->|"Bearbeiten → Entfernen → confirm (focus on Abbrechen)"| L1
  L -->|"Aus iCal-Datei… (picker in the click)"| P{Picked?}
  P -->|cancelled| L
  P -->|"refused: too large, not iCal, too many events"| R["Refusal at the top of the list, focus on it"] --> L
  P -->|read| I["Import: meaning (5 types, no preselection) · groups (Alle/Keine, extent) · irregular repeats and zone only when needed · skipped · name · colour"]
  I -->|"Abbrechen, Escape"| L
  I -->|"Hinzufügen, refused by a limit"| IR["Reason at the top, focus on it"] --> I
  I -->|"Hinzufügen"| L2["New row, focus on it; live line: hinzugefügt …; Weitere Quelle aus „file“…"] --> L
  L -->|"Urlaub aus anderem Plan… (picker in the click)"| O{File}
  O -->|"this plan itself"| OR["Das ist dieser Plan selbst."] --> L
  O -->|"already a source"| OE["Page: name, colour, notices, Ersetzen"] --> L2
  O -->|"new"| OP["Page: name, colour, notice, Hinzufügen"] --> L2
  L -->|"Escape, Schließen"| M2["Main screen; hint line shows the last result as text"]
```

### New's calendar step

```mermaid
flowchart LR
  N3["New, last step: box Danach Kalenderquellen hinzufügen"] -->|"Plan anlegen, box unchecked"| LD["Landing"]
  N3 -->|"Plan anlegen, box checked"| C["Create, then Kalenderquellen, focus on Aus iCal-Datei…"]
  C -->|"Schließen, Escape"| LD2["Landing: focus on the toolbar heading; resting text announced now"]
```

## Plan 1 result: `calendar-sources-edits`

Merged into `wp-calendar-sources` as `8816bab` on 2026-11-22. All three tasks were reviewed and approved. A final review followed, with one fix wave of two commits (`6463d22`, `206a544`) and a scoped re-review. `npm run check` passed with 2057 tests; the full e2e suite passed in Task 3, and the affected specs again after the fix wave.

Rulings made during the plan, each with what it costs if wrong:

- **The step label's name is `Text` (`{ de, en }`), sent by the page**, because the worker knows no UI language. Cost: one field type.
- **Renames and colour edits of one source merge into one undo step**, but not across an undo or a save. A merge back to the value before it drops the step. Cost: one more undo step if wrong.
- **`changed`** compares the parts by reference first, then by the writer's canonical form. Cost: a slower state answer on big plans, measured as negligible on the leave path.
- **An edit that changes nothing adds no step.** Cost: none.
- **Added, replaced and recoloured sources go through the reader's own source check** (write, then read back). They are refused with the reason `source` when the reader drops or reports anything. Cost: one write and read per add.
- **An empty source name is refused with `name`,** in an add as in a rename, although the reader accepts `""` when it loads a file. Cost: an iCal import must always give a name.
- **The reason of a refused edit is the field `edit` of the `failed` answer**, not `reason`, because `sourceDays` exists in both the build failures and the edit failures. Cost: none.
- **A selection's hint is cleared by undo, redo and an edit, not by a leave apply.** Cost: one hint state.
- **The second expansion of the sources** on an add or a range edit is accepted: `applyEdit` checks the source days, and `planInput` expands them again. Cost: a constant factor on a rare edit.
- **`app.edit` refuses while a save runs, a file opens or New is open**, where `app.apply` waits. Cost: an edit from a dialog during a save is dropped.

For the next plans:

- **The iCal plan** stores an added source as the reader read it back (sorted entries, no unknown keys), before untrusted sources arrive.
- **The settings dialog** always sends `options` together with `state`: a state change alone is refused when the plan's local rules don't apply in the new state.
- **The UI plans:**
  - `app.edit`'s `false` means busy, failed or dead;
  - `app.lastStep` outlives a save;
  - a successful edit replaces the hint line's text.
- **Issue 0073 (perf baselines for the edit scenarios)** waits for the maintainer.

## Plan 2 result: `calendar-sources-settings`

Merged into `wp-calendar-sources` as `dea3962` on 2026-11-22. Four tasks were reviewed and approved; Task 3 needed one fix round. A headless click-through and a final review followed, then one fix wave of three commits (`09111f1`, `650513f`, `b6bb8f0`) and a scoped re-review. `npm run check` passed. The full e2e suite passed after Task 4, and the affected specs passed again after the fix wave.

Changes to the calls above, each with what it costs if wrong:

- **Call 12, warnings.**
  - There are three lines, not two: a week, state or local-rule change that puts leave on days off gets the third line, "… liegen dann auf freien Tagen und kosten kein Kontingent mehr. …". Nothing turns into a problem silently. Cost: one recompute in the worker per check.
  - The lines sit in a fixed area directly above the actions, not at the end of the scrolling form, so "Übernehmen" can't be pressed without them in view. Cost: one optional footer slot in `Dialog`.
  - They count only what the edit changes, so leave already outside the period isn't counted again. They depend on the period, the unit, the week, the state and the options alone, so an invalid allowance doesn't hide them. Cost: none.
- **Call 12, the 24 and 31 December box.** The dialog doesn't show it, because the plan's day rules are not edited here. Cost: one more control later.
- **Call 12, the name hint.** When the plan's name has different German and English texts, the name hint adds "Ersetzt den Namen in allen Sprachen.", as for a source rename. Cost: one hint.
- **Call 10, the compact "Mehr" menu.** "Planeinstellungen…" sits apart from the file commands with a small gap. Cost: none.
- **The edit's fields.** `settingsEdit` sends only what changed, `state` and `options` always together, and nothing when nothing changed. Cost: none, because the session drops no-op edits too.
- **The dialog's open state and opener** live with the Plan menu's commands (`src/ui/plan/commands.svelte.ts`). The dialog mounts beside the New dialog. Cost: moving one state.
- **Error focus.** After a refused "Übernehmen", the field's wrapper, with its hint and its error, scrolls into view. New uses the same helper. Cost: none.

Left, with the reason:

- **The Plan menu holds one entry** until the Kalenderquellen plan adds "Kalenderquellen…".
- **A name over the limit is refused only after "Übernehmen".** `maxlength` counts UTF-16 units, not the code points the limit counts.
- **The local rules make the dialog long.** This is issue 0075 (the local rules make the Plan settings dialog long), a design call shared with New's step 1.
- **While no state is chosen, the warning check leaves out the week too.** This is a rare path, and the warning comes back once a state is chosen.

Issues opened:
- 0074 (problem kind for leave finer than the plan's unit);
- 0075 (the local rules make the Plan settings dialog long).

For the next plans:
- **Status texts.** The `edited` status and the undo and redo texts select on the step's `action`. The Kalenderquellen plan adds the source kinds as cases, with a `name` argument.
- **`app.edit`** sets `edited` only for a settings edit today.

## Amendment: half-day times (2026-11-22)

The maintainer moved a simple form of the clock-time mapping into version 1, because an export that writes half days as all-day events shows them as full days to everyone who reads the calendar. `docs/SPEC.md` ("Multiple calendar sources (iCal)", ".ics export", "Finer granularity") and issue 0010 (iCal import and export of calendar sources) record it.

The maintainer's rules:

- **Two defaults.** The morning runs 08:00–12:00 and the afternoon 12:30–16:30. The full day is derived: from the morning's start to the afternoon's end.
- **Editable in both dialogs.** The import and the export dialog both edit them. Changed times are remembered on the device as a device setting, never in the plan.
- **The export:**
  - full days are all-day events by default, with a checkbox for the full day's times;
  - half days are timed;
  - other shares get proportional times on the morning and afternoon blocks.
- **Later:** a default mapping the user can change, and times changed by hand for single days.

What changes in this package:

- **Call 6, the reader.** It takes `halves: { morning: { from: number; to: number }; afternoon: { from: number; to: number } }`, in minutes after midnight, and suggests extents from them as call 6 now says. The noon hint of call 13 names the times that fit no half: "Uhrzeit {from}–{to} passt zu keinem halben Tag." stays.
- **Call 13, the iCal import page.** It gains a fieldset **"Halbtagszeiten"** ("Half-day times"), shown only when a group has timed events, after "Zeitzone für Termine mit Uhrzeit":
  - the fields "Vormittag von", "bis", "Nachmittag von" and "bis" ("Morning from", "to", "Afternoon from", "to"), each an `<input type="time">` with a 5-minute step;
  - the line "Ganzer Tag: {from}–{to}" ("Full day: {from}–{to}");
  - the hint "Termine mit Uhrzeit werden danach als ganzer oder halber Tag vorgeschlagen. Dieses Gerät merkt sich die Zeiten." ("Events with a time are suggested as a full or half day from these. This device remembers the times.");
  - the errors "Das Ende muss nach dem Beginn liegen." ("The end must be after the start.") and "Der Vormittag muss vor dem Nachmittag enden." ("The morning must end before the afternoon.").

  A valid change reads the file again, as a change of the period or the zone does. Every group keeps its checkbox and any extent the user chose by hand; the other extents follow the new suggestions.
- **Where the times are kept.** Until the settings and recovery package stores device settings, the times last for the session in the app's state. That package keeps them as a device setting and in `.einstellungen.json`. Cost if wrong: the user types them again after a reload until then.
- **Scope per plan:**
  - plan 3 (`calendar-sources-ical`) builds the reader with `halves`;
  - plan 4 (`calendar-sources-dialog`) builds the fieldset and the session state;
  - the export rules belong to the exports package, with the same setting.

## Plan 3 result: `calendar-sources-ical`

Merged into `wp-calendar-sources` as `d157f38` on 2026-11-22. All five tasks were reviewed and approved:
- Task 2 needed one fix round: a crafted `VTIMEZONE` could make ical.js expand without bound, and the window check ran after the conversion.
- Task 3 needed two: overrides escaped the step budget, the repeat code had to move out of `read.ts`, and old weekday series cost steps for their age. A finding on `BYMONTH` shifts was withdrawn after a check against the real ical.js.

A final review followed, with one fix wave of six commits (`c5260ec` … `657b2a1`) and a scoped re-review. `npm run check` passed with 2258 tests. The e2e specs that open files passed in Chromium, Firefox and WebKit after Task 5. No UI or worker file changed after that.

The maintainer decided during the plan: the size budget is 2.5 MB, measured uncompressed. Compressing parts of the file stays possible later, but the budget counts every part at its uncompressed size. That is in issue 0077 (the size budget is nearly used up), now closed, and in `architecture.md` "Single-file build". The file is 589,872 bytes with `ical.js`.

Rulings made during the plan, each with what it costs if wrong:

- **A file's `VTIMEZONE`s count for one read only**, then they're cleared. Cost: zones leaking between reads.
- **Errors:** an event that throws inside ical.js is skipped as `badDate`; only a failed parse gives `notIcs`. Cost: one skip reason.
- **Two extra imports:** the reader also imports `MAX_RANGE_DAYS` and `computationWindow` from the counting code, so each limit has one source. `architecture.md` lists both. Cost: a boundary rule to tighten later.
- **The repeat code lives in its own modules** (`repeat.ts`, `expand.ts`, `place.ts`), and `read.ts` keeps the two passes. Cost: none.
- **Old daily and weekday series start next to the window**, so a calendar with years of history reads within the step budget. Cost: one more start rule to keep exact; the match tests compare with ical.js's iterator.
- **The builder ignores clock times:** the extent the user chooses decides every entry's weight, and clock times are never stored in a plan file. Cost: none.
- **A yearly repeat keeps all its `EXDATE`s**, not only those in the window, because its match reaches past the window. Cost: none.
- **A weekly series with an end gets a range for each year it touches**, when its walk reaches the end within the budget. Otherwise it is expanded in the window and its group marked `expanded`. Cost: more entries per weekly series.
- **The perf scenario `ics:readLimits` came one commit after the reader**, because the plan split the reader over two tasks. Cost: one commit without a scenario.

Issues opened:
- 0076 (licence notices of svelte and intl-messageformat in the built HTML, which now also asks for a check on ical.js's notice);
- 0077 (the size budget is nearly used up), closed by the maintainer's decision;
- 0078 (one invalid `RRULE` value refuses the whole iCal file);
- 0079 (test gaps and hostile-zone edges of the iCal reader).

Issue 0073 (perf baselines for the edit scenarios) now lists four scenarios.

For the next plans:

- **Plan 4 (`calendar-sources-dialog`) starts with a reader task**, since the final review allows no second fix wave:
  - Weekly ranges start at the first calendar year that touches the read window and run on to the series' end, not from `DTSTART`. Past years never serve a plan, and long-running series would otherwise push real imports past `LIMITS.entriesPerSource`.
  - The "Bound" bullet of `ical-import.md` names the second step budget, the one for the walks over whole weekly series.
  - `ics:readLimits` gains a weekly series that reaches past the window and a yearly repeat with an `EXDATE` in a later year. Until then, the baselines of issue 0073 wait, and the task adds a note saying so to that issue.
  - Issue 0079 gains two edges:
    - outside the window, a timed `EXDATE` matches on its written day, not its time;
    - a timed weekly series in another zone, read with a narrow window, can fall on the wrong day outside it.
- **The dialog decides:**
  - whether a refused read keeps its text: today it does for every refusal, but only `tooManyEvents` can turn into a success on a re-read;
  - that a period change (an undo, a redo, a settings edit) re-reads the kept text, because `icsAdd` builds from the read as it was made;
  - that `from`/`to` set the read window but don't clip matches, which reach past it; the dialog must not present them as "only these months";
  - what the hint says for a zero-length timed event, which gets `suggested` but no `times`.
- **Session tests** for a refused read that keeps its text, for `icsAdd` after an undo or a save, and a strict assertion on the added source's cost, come with the dialog plan.
- **Bundle:** the built HTML carries ical.js's MPL-2.0 notice through `/*! … */` legal comments in the worker build.

## Plan 4 result: `calendar-sources-dialog`

Merged into `wp-calendar-sources` as `a380d50` on 2026-11-23. All eight tasks were reviewed and approved:
- Task 4 needed one fix round, the Svelte autofixer on two changed components; it changed no code.
- Task 5 needed one, which fixed the reference's type table.
- Task 6 needed two. In the first, a re-read could outlive the showing of the page that started it. In the second, a success that came before a refusal was lost.

A flow and UX review came before the UI tasks (`2026-11-22-calendar-sources-dialog-ux-review.md`, decisions D1–D24). A headless click-through followed the tasks, in Chromium, Firefox and WebKit at 375 px and 1280 × 800, and in firefox-esr through WebDriver BiDi. A final review came next, then one fix wave of five commits (`f519f54` … `b393fb2`) and a scoped re-review. `npm run check` passed with 2387 tests. After the fix wave, the specs the fix wave affects passed in all three engines. The full e2e suite fails only on the 30 gallery images of the main screen, which wait for the maintainer's snapshot update.

Changes to the calls above, each with what it costs if wrong:

- **Call 13, another plan's days line.** "N Tage davon liegen im Zeitraum dieses Plans" counts the days of this plan's period that have charged leave. It doesn't count the computation window: days outside the period change nothing in this plan. Cost: one count.
- **Call 13, too many entries.** A refused add says "mehr als 2.000 Einträge", without the count. The refusal carries no count, and the page computes nothing. Issue 0083 (refusal texts for an iCal source over the entry limits) holds the options. Cost: one text.
- **Call 13, the timed lines (D8).** The lines come from the reader's group view. "Termine mit Uhrzeit, zum Beispiel {from}–{to}, darum nicht ausgewählt." shows while the group is unchecked. Once it is checked, the line ends after the times. A zero-length event and a timed multi-day event share "Die Uhrzeit passt zu keinem halben Tag.", because the view can't tell them apart. Cost: a text choice.
- **Clock times** are formatted with `Intl.DateTimeFormat` for the UI language, with a two-digit hour and minute. Cost: one helper.
- **Picking.**
  - While a picked file is read, the whole add area is disabled.
  - An answer from an earlier opening, or from an earlier pick, changes nothing.
  - Cost: none.
- **The live line.**
  - A change of page empties it.
  - The hint line after the close still shows the list's last result.
  - Cost: none.
- **An import page without groups.** "Hinzufügen" moves the focus to the first month field and says nothing about groups, since wider months are what can bring groups. Cost: none.
- **The half-day times** last for the session in the app's state (`app.halves`), as the amendment says. Cost: none.
- **The spec moves of Tasks 4 to 6** removed the bullets and wrote the reference text in one commit each. They didn't move the text unchanged first. Cost: the maintainer reviews rewritten text in one diff instead of two.

Left, with the reason:

- **Groups sort as text:** "Dienst 1, Dienst 10, …, Dienst 2". Fixing it is a change in the reader.
- **There is no "Ersetzen" at 50 sources.** Every add button is disabled at the limit, although a replace adds no source.
- **The lane-line CSS is copied** in `SourceRow.svelte`, `ColorSlots.svelte`, `Legend.svelte` and `DayCell.svelte`. A shared file would keep the four from drifting.
- **`ics-page.svelte.ts` is long.** The time-field and month helpers could move to a module of their own. This is a pure refactor.
- **The worker's lookup of the previous revision** returns its result by changing an outer object. Fixing that is a refactor of `importOtherPlan`.
- **The other plan's source ids** fall back to `calendar` for a name without letters or digits.
- **A second pass may check a group that an earlier add already took**, which gives a duplicate. D15 (a second pass over the same file) only starts such groups unchecked.
- **"Ersetzen" with a file of the same revision** makes an undo step that changes nothing.
- **WebKit draws seconds** in the half-day time fields. Their values are `HH:MM`, and an e2e test checks the values. The page also refuses a value that has seconds.
- **The sheet's status line ignores** which statuses the hint line announces. The sheet closes before the dialog opens.
- **Test gaps:**
  - one assertion never shown failing;
  - no test of an empty last outcome after a success;
  - no DOM check that "Hinzufügen" is disabled during a read;
  - the e2e checks the undo of "Ersetzen" only by its label.
- **Slow tests:** one session test needs a 30-second timeout, and a lint test timed out under e2e load.

Issues:
- **Opened:**
  - 0080 (another person's plan as a "Nur anzeigen" source);
  - 0081 (the other plan's page says a list shows where a file is broken);
  - 0082 (entry editing, the type change and a source without a file);
  - 0083 (refusal texts for an iCal source over the entry limits);
  - 0084 (a refused source edit in the Kalenderquellen dialog states nothing);
  - 0085 (manual checks of the Kalenderquellen dialog), `waiting`: the Orca check of the dialog, and whether typing a time in firefox-esr changes the field's value.
- **Closed:** 0012 (notice when a plan imports itself) and 0013 (check the source-day limit before adding a source).
- **Ticked:** issue 0010's import criteria, apart from "Update source" and remembering the half-day times.
- **Noted:** issue 0048 (finer leave steps and the smallest leave unit setting) notes what this package built.
- **Perf:** issue 0073 (perf baselines for the edit scenarios) now lists five scenarios, with `otherPlanRead:limitsPlan`.

For the next plans:

- **Plan 5 (`calendar-sources-new`) starts with a carry task** from the fix wave's re-review:
  - "Hinzufügen" checks for a group at all before it checks the meaning, as `calendar-sources.md` "Adding" states. Today the code asks for the meaning first, so a page that shows no events asks what they mean. The e2e step changes with it.
  - The add buttons keep the focus while a pick reads, for example through `aria-disabled`. Today a focused button becomes disabled, and the focus drops to the page.
  - An add that started in an earlier opening changes neither the page, the focus nor the live line of the current one.
  - Issue 0085 gains an Orca check: a radio group's error now describes both the fieldset and each radio, and may be read twice.
- **Waiting for the maintainer:**
  - the 30 gallery images;
  - the baselines of issue 0073;
  - the manual checks of issue 0085.

## Plan 5 result: `calendar-sources-new`

Merged into `wp-calendar-sources` as `73edd05` on 2026-11-23. A flow and UX review came first (`2026-11-23-calendar-sources-new-ux-review.md`, problems P1–P9 and decisions N1–N10, all adopted). All four tasks were reviewed and approved without a fix round. A headless click-through followed, in Chromium, Firefox and WebKit at 375 px and 1280 × 800, and in firefox-esr through WebDriver BiDi. It found no high or medium problem. A final review came next, then one fix wave of two commits (`0eaf5b2`, `dea27c5`) and a scoped re-review. `npm run check` passed. The affected e2e specs passed in all three engines.

Changes to the calls above, each with what it costs if wrong:

- **Call 14, the next period's page** gets the box too, with its own hint: a copied iCal source keeps only the months read at its import. Issue 0086 (a copied iCal source says when it has no events in the new period) holds the rest. Cost: one box.
- **Call 14, the resting text.**
  - It shows until the plan's first leave change, a booking, and undoing that booking doesn't bring it back.
  - A calendar source result doesn't displace it. Undo, redo and the settings status show in its place while they last.
  - It is announced a frame after the last modal dialog closes (`src/ui/controls/modals.svelte.ts`).
  - Cost: none.
- **Call 14, the hand-over.**
  - The main screen's `createdPlans` effect opens Kalenderquellen with the toolbar's heading as the opener.
  - The opening shows "Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist.", with the rule set's source count after a Create from a rule set.
  - At 50 sources the title takes the focus, and the paragraph describes the dialog.
  - Cost: none.
- **The box's state** lasts for one New run, also through "Aus Regelwerk…" and a failed Create. Cancel, a fresh New and a run that the browser left over drop it. Cost: none.
- **Call 13, adding** asks for other months before the meaning when no groups remain. While a picked file is read, the add buttons keep the focus (`aria-disabled`). Cost: none.
- **Tests:** the ui-dom tests have no DOM, so every check that needs a mounted component is an e2e test. Cost: slower tests.

Left, with the reason:

- **On the next period's page of a plan with 50 sources** the box still offers sources. Kalenderquellen then opens with the add buttons disabled and the focus on the title. Hiding the box would need a text of its own.
- **One e2e test failed once in Chromium:** "the box on the last step opens Kalenderquellen after Create". It passed in six re-runs, and it follows the wait rule. Watch it, and open an issue if it comes back.
- **Small test gaps:**
  - two state tests that couldn't fail before the change;
  - no test of Back from a rule set's first step;
  - the earlier-opening guard is untested on other-page's "Ersetzen";
  - a hand-written wait loop in `other-plan.test.ts`;
  - one test runs three rule set Creates.
- **Tidying:**
  - a redundant status check in `announcesResting`;
  - `created.ts` types its own `{ t, locale }`;
  - `modals.test.ts` asserts an absolute count.

Issues:
- **Opened:** 0086 (a copied iCal source says when it has no events in the new period).
- **Extended:** 0085 (manual checks of the Kalenderquellen dialog), with two Orca checks: a radio group's error read twice, and the `aria-disabled` add button with `aria-busy`.

For the package hand-off:

- **The maintainer approved two steps for the hand-off:**
  - write the baseline entries of the five scenarios in issue 0073 (perf baselines for the edit scenarios), with the existing entries unchanged and the new values named in the commit;
  - update the gallery's main-screen screenshots after the agent has read and listed every changed image, with the maintainer approving the permission prompt.

## Hand-off

`wp-calendar-sources` is ready for the maintainer's review. It is built on `wp-new-plan` at `48f5a2d`, which waits for its own merge. All five plans are merged with `--no-ff`:
- `8816bab`, the edit model;
- `dea3962`, Plan settings;
- `d157f38`, the iCal reader;
- `a380d50`, Kalenderquellen;
- `73edd05`, New's calendar step.

A fresh review of the whole package against its base found no defect in the code and no integration problem between the plans. Its findings were in the records:
- the spec's status lines;
- two criteria of issue 0010 (iCal import and export of calendar sources) ticked too early;
- a stale import list in `architecture.md`;
- reasons that stood only in this design.

They were fixed in `5e437f9`, `e5c3693` and `f20c068`, and a scoped re-review confirmed them.

The first full e2e run then failed once in Chromium: Enter on the focused "Aus iCal-Datei…" opened no file chooser. The same failure had shown once before, in New's calendar step. An investigation found two causes:
- **A test race.** Chromium could confirm Playwright's file-chooser interception only after the Enter had already opened the picker. Two tests now start the wait before a round trip to the page (`3fae681`).
- **A real defect.** The file input's `cancel` event, fired when its picker closes without a file, bubbled up to the dialog. The dialog took it for Escape, so cancelling the picker closed Kalenderquellen. A dialog now ignores every `cancel` that bubbles up from inside it (`96f680b`, `73a1263`), and an e2e test pins it.

Before the fix, 2 to 3 of 30 repeated runs failed. After it, none of 60 did. A review approved the fix.

At `73a1263`:
- `npm run check` passes with 2426 tests;
- `npm run test:e2e` passes: Chromium and Firefox 1157 passed with 55 skipped, WebKit 366 passed with 240 skipped;
- the built file is 675,372 bytes, 25.8 % of the 2.5 MB budget.

### What the package changes

- **One undo history for every edit of an open plan:** leave, the plan's terms and calendar sources, in the worker, as whole plan files.
- **The toolbar's Plan menu:**
  - "Planeinstellungen…" edits the name, place, work week, smallest leave unit, period and allowance as one step, with warnings for the leave the change moves;
  - "Kalenderquellen…" opens the sources dialog, as does the legend's button.
- **The Kalenderquellen dialog:**
  - it lists the sources to show or hide, rename, recolour, reorder and remove;
  - it imports chosen groups of an iCal file (ical.js, in the worker only), with the months to read, the time zone and the half-day times of the session;
  - it adds or replaces another plan's leave.
- **New:**
  - a box on the last step and on the next period's page opens Kalenderquellen after Create;
  - the hint line's resting text waits until no dialog is open, and only the first leave change ends it.
- **A lint rule** keeps the iCal reader out of the page, outside the worker.
- **Perf scenarios** for every new path that grows with its input. Five have baselines, written with the maintainer's approval.
- **Gallery images:** the main screen's 30 images show the legend's new button, updated with the maintainer's approval.

### Calls the package made

Each plan's result above lists its calls with what each costs if wrong:
- the size budget of 2.5 MB measured uncompressed, decided by the maintainer;
- the half-day times as session state until the settings package;
- the days line counting this plan's period;
- the resting text's rule;
- the box on the next period's page;
- every check of a mounted component as an e2e test, because the ui-dom tests have no DOM.

### Waiting for the maintainer

- **Issue 0073** (perf baselines for the edit scenarios): the two scenarios `session:sourceMoveLimits` and `settingsCheck:limitsPlan`.
- **Issue 0085** (manual checks of the Kalenderquellen dialog):
  - Orca on the dialog, with the rows' fieldset, the extent selects, the live line, a radio group's error and the `aria-disabled` add buttons;
  - typing a time in firefox-esr;
  - importing real exports from Google, Outlook and Thunderbird.
- **Issues 0059** (checks before the first publication) **and 0067** (manual checks of opening and saving files), from earlier packages.

### Opened for later

0074 to 0084 and 0086, each with its description in the plan results above. 0076 (licence notices in the built HTML) also asks for a check of ical.js's notice, which the build now carries.

### For the next package

The settings and recovery package keeps the half-day times as a device setting and in `.einstellungen.json`, and the glossary's "Halbtagszeiten" changes with it.
