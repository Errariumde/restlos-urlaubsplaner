<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Accessibility

What the app gives assistive technology. How axe, the ARIA snapshots and the Orca check test it is under [Test levels](test-strategy.md#test-levels).

## Contrast and focus

- **Contrast:** the targets of each built-in scheme in both modes are under [Contrast](colors.md#contrast); how they meet WCAG 2.2 is under [Contrast approach](#contrast-approach).
- **Keys:** the calendar grid's keys are under [Keyboard](calendar-interaction.md#keyboard), the leave bar's under [Keyboard](day-detail.md#keyboard).
- **Focus:** an element with `:focus-visible` has a solid outline in `--r-focus`, in both modes.
  - By default and on controls, the outline is 2px wide, 2px outside the element (`src/ui/styles/base.css`, `src/ui/controls/control.css`).
  - On a day cell it is 3px wide, 1px outside the cell (`src/ui/calendar/DayCell.svelte`).
  - On a switch of the leave bar it is 3px wide and lies inside the switch (`src/ui/calendar/LeaveBar.svelte`).
  - In forced colours the default outline is `Highlight`.
  - The grids themselves and the day detail's container have no outline when focused (`.tiles:focus` in `src/ui/calendar/MonthTiles.svelte`, `.columns:focus` in `src/ui/calendar/MonthColumns.svelte`, `.detail:focus` in `src/ui/calendar/DayDetail.svelte`).

## Contrast approach

The app meets the contrast criteria of WCAG 2.2 Level AA (1.4.3 Contrast (Minimum) and 1.4.11 Non-text Contrast) as follows ([Colour choices](../explanation/colour-choices.md)):

- **"Standard":** text reaches 4.5:1, and the boundaries of controls, the focus and the marks of the plan reach 3:1: leave, mandatory leave, another plan, overdraft, today and the selection. Its day-type fills, their patterns, `--r-border` and `--r-control-edge` stay below 3:1. The day type is also in each cell's [label](#day-labels), the day detail and the legend.
- **"High contrast":** the conforming alternate version for the contrast of the day types. Text reaches 7:1, borders 7:1, and each day-type pattern at least 3:1 on its fill. Every day number has a halo against what lies behind it, and the selection ring is 3 px with a 1 px gap in the surface colour ([High contrast](colors.md#high-contrast)). `tests/colours/schemes.test.ts` checks its targets ([Targets of High contrast](colors.md#targets-of-high-contrast)).
- **The mechanism:** the radio group "Farbschema" ("Color scheme") in the settings dialog ([Settings](settings.md#controls)). It is reached and used like every other control of the dialog, and its choice applies at once.
- **Named in the help:** the help topic `colors` describes the schemes, and the topic `calendar` names "High contrast" after its list of day types, for day types that are hard to tell apart ([Topics](help.md#topics)).
- **"Colorblind-friendly":** meets the targets of "Standard", and keeps leave, the accents, mandatory leave and another plan apart under simulated colour vision deficiencies ([Targets of Colorblind-friendly](colors.md#targets-of-colorblind-friendly)).
- **Forced colours** replace every scheme's colours ([Forced colours](#forced-colours)).

## Modal dialogs

The [sheet and the dialog](controls.md#dialogs-and-popovers) are modal `<dialog>` elements opened with `showModal()`: the page behind them is inert, and the focus stays in them until they close. Each has an accessible name; the dialog's is its heading. When they close, the focus goes back to the element that opened them.

The [open dialog](file-operations.md#opening) is such a dialog, named by its heading, the file's name. Its progress bar is named "Fortschritt beim Öffnen" ("Progress of opening"); while reading it has no value, while checking its value is the number of steps done. For a [recovery copy](file-operations.md#restoring-a-copy) the heading is "„{name}“ wiederherstellen" ("Restore “{name}”"). The [page for a copy](file-operations.md#the-page-for-a-copy) keeps the file's heading; its text describes each of its buttons, so the focus that moves to one announces it. Escape is Cancel while the file opens, on that page and where the list offers Cancel, otherwise OK.

## Day labels

Each day cell has an accessible label, the catalog key `day.label` (`cellLabel` in `src/ui/calendar/label.ts`). It is also the [day cell's](day-cell.md) tooltip. The English pattern:

```text
{date}, {kind, select, workday {working day} weekend {weekend} holiday {holiday {name}} halfRequired {half working day} halfRequiredHoliday {half working day, {name}} free {day off} other {working day}}, {override, select, yes {required work changed by hand, } other {}}{note, select, yes {with note, } other {}}{leave}{hasCost, select, yes {, costs {cost}} other {}}{hasSources, select, yes {, calendars {sources}} other {}}{problemCount, plural, =0 {} one {, problem: {problems}} other {, problems: {problems}}}
```

The parts, in this order:

1. **Date:** weekday, day, month and year, such as "Friday, 7 May 2027" or "Freitag, 7. Mai 2027".
2. **Day type:** by the required work. A day with part of a day of required work is a half working day, whatever the part. A holiday adds its name, as under [Layers](day-cell.md#layers).
3. **By hand:** "required work changed by hand" ("Soll von Hand geändert") on a day whose required work the plan sets by hand, then "with note" ("mit Notiz") on a day with a note, as under [Marks](day-cell.md#marks). The label never reads out the note's text.
4. **Leave:** own and mandatory leave with their amounts and where they lie, as under [Layers](day-cell.md#layers), then "leave from another plan". The items are joined as a list in the UI language. A day without leave says "no leave" ("kein Urlaub").
5. **Cost:** "costs" and the amount, only when the day costs leave.
6. **Calendars:** "calendars" and the names of the sources whose lanes the cell draws, as under [Layers](day-cell.md#layers).
7. **Problems:** the day's problem sentences, as under [Day cell](problems.md#day-cell).

| Day | English | German |
| --- | --- | --- |
| full leave | "Friday, 7 May 2027, working day, leave full, costs 1" | "Freitag, 7. Mai 2027, Arbeitstag, ganzer Tag Urlaub, kostet 1" |
| holiday | "Tuesday, 9 February 2027, holiday Shrove Tuesday, no leave" | "Dienstag, 9. Februar 2027, Feiertag Faschingsdienstag, kein Urlaub" |
| half working day | "Friday, 24 December 2027, half working day, no leave" | "Freitag, 24. Dezember 2027, halber Arbeitstag, kein Urlaub" |
| changed by hand, with a note | "Monday, 3 May 2027, half working day, required work changed by hand, with note, leave ¼, at the start of the day, costs ¼" | "Montag, 3. Mai 2027, halber Arbeitstag, Soll von Hand geändert, mit Notiz, ¼ Tag Urlaub, am Anfang des Tages, kostet ¼" |

## Calendar grid

Each [calendar view](calendar-views.md) is one element with the role `grid`, named "Kalender" ("Calendar"), with `aria-multiselectable="true"` (`src/ui/calendar/MonthTiles.svelte`, `src/ui/calendar/MonthColumns.svelte`).

- **Day cells:** each day is a `gridcell` with its [day label](#day-labels) (`src/ui/calendar/DayCell.svelte`). The leave state is part of the label and has no attribute of its own.
- **Selection:** a cell in the selection has `aria-selected="true"`.
- **Tab stop:** the grid is one Tab stop ([Keyboard](calendar-interaction.md#keyboard)). The focused day's cell has `tabindex="0"`, every other day cell and the grid itself `tabindex="-1"`. The empty slots have no `tabindex`.
- **Empty slots:** the slots before the first and after the last day of a month are empty grid cells. Every day cell sits under its column header.
- **Month tiles:** each month is a `rowgroup` named by its heading, a level-2 heading in the first row's column header. The next row holds the column headers: the week column's, then the weekdays. Each week row starts with a row header that holds the [calendar week's](calendar-views.md#calendar-weeks) button. The week column's header and the row headers show only while calendar weeks show.
- **Month columns:** the first row holds the day column's header and a column header per month. Each further row starts with a row header: the day number, or the weekday when aligned by weekday. The foot row is hidden from screen readers.

## Reading order

The main screen's document order (`src/ui/screens/MainScreen.svelte`):

1. the toolbar;
2. the [note](screen-sizes.md#notes), if any;
3. without the sidebar, the compact bar and the hint line; with it, the hint line ([Breakpoints](screen-sizes.md#breakpoints));
4. the calendar, in `main`;
5. the sidebar, an `aside` named "Kontingent" ("Allowance");
6. an open day detail;
7. in the selection mode, the selection bar, which holds the hint line then.

The sidebar is a Tab stop while it scrolls itself.

## Live regions

The main screen has these live regions. Each is a `div` with `aria-live="polite"` and `aria-atomic="true"` ([UI principles](../explanation/ui-principles.md)).

- **Hint line:** holds the hint line's text: the preview of a gesture, the result of a change, why H did nothing, that a copy was restored or a recovery copy failed ([Hint line](screen-sizes.md#hint-line)), or once a new plan's resting text ([Calendar interaction, First steps](calendar-interaction.md#first-steps)). It is rendered in one place only (`src/ui/calendar/HintLine.svelte`). The selection bar's prompt lies beside it, outside the live region.
- **Revision note:** holds the [revision note](file-operations.md#revision-notes) or the [other-tab note](file-operations.md#other-tab-note), an element with the role `note` and a decorative icon, or nothing (`src/ui/files/RevisionNote.svelte`). It is there as long as the main screen. The visible note is its content, so it is in the accessibility tree once. The close button is beside it. Its text goes in a frame after the screen is in place and the last modal dialog has closed and given the focus back, so that it is announced. A change of the language announces it again.
- **Live line of a bottom sheet:** `src/ui/calendar/SheetStatus.svelte`, in the bottom sheets of the allowance details and the day detail. The More menu's sheet has none. What it says is under [Hint line](screen-sizes.md#hint-line).

The settings dialog has a live line of the same form. It says an invalid half-day time, the storage lost or a newer version's switch of the recovery copies found while the dialog is open, an export, an import, that the recovery copies are deleted and turned off, and that there are more of them than were shown ([Settings, Live line](settings.md#live-line)). Its text about an invalid time is visually hidden, since the dialog shows it at the fields. Why a picked file isn't read, and that turning the recovery copies off or on or an import failed, is a paragraph with the role `alert`, which takes the focus ([Settings, Refusals](settings.md#refusals)).

The [Kalenderquellen dialog](calendar-sources.md#dialog) states each action's result in a `status` region under its title. Why a picked file isn't taken is an alert under it, which takes the focus; when another way fits the file, such as "Als iCal-Datei hinzufügen…" for a calendar that isn't a leave export, its button follows the alert outside it, and the alert's sentence describes the button.

The Kalenderquellen dialog's [export page](calendar-sources.md#export) says what that dialog says after an export in the dialog's live line, and its preview is a `status` region of its own with `aria-busy` while an answer is on its way, so a screen reader hears the count of events after each change of the months, the times or the zone. Its months show their errors as the iCal import page's do, and "Exportieren" takes the focus to what is invalid, or to the preview when there is nothing to export.

The [dialog of the calendar file](calendar-file.md#the-dialog) has a live line of the same form. It says an invalid half-day time, visually hidden, and after each export the file's name, that the file is over 1 MB, and that its ids are random. That the events couldn't be computed, or that the worker died in the words of the engine error below, is a paragraph with the role `alert`. It doesn't take the focus, which stays where it was. The preview is no live region. It describes "Exportieren" ("Export"), has `aria-busy` while an answer is on its way, and takes the focus when there is nothing to export.

The toolbar's status line, the download note and the first-save note are not live regions; after a save the hint line says the file's name ([File operations, Unsaved state](file-operations.md#unsaved-state)).

Every second message, in each of these regions, ends with a no-break space (`announced` in `src/ui/calendar/status.ts`). The same text twice in a row is therefore a change of the text.

The main screen's engine error is a paragraph with the role `alert` in the sticky region ([Always in view](screen-sizes.md#always-in-view), `src/ui/calendar/EngineAlert.svelte`). It is there only while `engineError` in `src/ui/state/app.svelte.ts` is set:

- **Failed:** a change, a preview or a request of the dialog of the calendar file failed in the engine: "Das hat wegen eines Fehlers in restlos nicht geklappt." or "That didn't work because of an error in restlos." (catalog key `main.engineFailed`). The next successful change removes it; a later request of that dialog that works doesn't.
- **Dead:** the engine's worker died: "restlos funktioniert wegen eines Fehlers nicht mehr. Lade die Seite neu; nicht gespeicherte Änderungen gehen dabei verloren." or "restlos stopped working because of an error. Reload the page; unsaved changes are lost." (catalog key `main.engineDead`). While the browser holds the [recovery copy](file-operations.md#recovery-copies) of the plan for certain and copies are on, the text says instead that the changes can be restored after the reload. When a change was waiting for its copy or its worker at the death, it adds that the latest may be missing (`recovery.afterDeath`). It stays until a file or the example is opened, or the plan is closed.
- **Each failure again:** every failure shown inserts the paragraph again (`engineErrorCount`), so a second failure with the same text is announced too. Failures after the worker died add nothing.
- **Bottom sheets:** the bottom sheets of the allowance details and the day detail make the rest of the page inert. While one is open, it shows the same paragraph with the role `alert` of its own, below its live line (`src/ui/calendar/SheetStatus.svelte`).

The start screen's error is a paragraph with the role `alert` ([Start screen](start-screen.md#start-screen)). Its paragraph with the role `status` is always there, outside the dialogs, and says what there is to restore and what became of a copy ([Status line](start-screen.md#status-line)). Every second message ends with a no-break space there too. The dialog that turns the recovery copies off has a live line and an alert like those of the settings dialog.

## Forced colours

In forced colours (Windows contrast themes) the browser replaces the tokens with system colours. The app sets these colours itself:

| Element | Forced colours |
| --- | --- |
| borders, by default | `CanvasText` (`src/ui/styles/base.css`) |
| control border | `ButtonText` (`src/ui/controls/control.css`) |
| pressed control (`aria-pressed="true"`) | `HighlightText` on `Highlight` (`src/ui/controls/control.css`) |
| form field border, also with an error | `FieldText` (`src/ui/controls/control.css`) |
| weekend in a day cell | a 135° hatch of 1px `GrayText` lines on `Canvas`, the day number on a `Canvas` backplate |
| holiday in a day cell | dots of `GrayText` on `Canvas`, the day number on a `Canvas` backplate |
| half working day in a day cell | its free part as the weekend or, on a holiday, as the holiday; its work block `Canvas`; the day number on a `Canvas` backplate |
| paid closure in a day cell | a cross hatch of 1px `GrayText` lines on `Canvas`, the day number on a `Canvas` backplate |
| own leave in a day cell, whole or a share | `Highlight` |
| mandatory leave in a day cell | stripes of `Highlight` and `Canvas` |
| preview of a drag that sets leave | `Highlight` |
| day number on full own leave, full mandatory leave or a preview | `HighlightText` on `Highlight`, without the halo |
| preview of a drag that removes leave | a hatch of `Canvas` and `CanvasText`, the day number in `CanvasText` on `Canvas` |
| lanes | `CanvasText`, each in its own line style: solid, dashed or dotted |
| the "+" of more than three lanes | `CanvasText` on a `Canvas` square with a 1px `Canvas` edge, which keeps it apart from the lanes in the month columns, where the square covers the top of the first two lanes |
| today's ring | `CanvasText` |
| selection ring and preview ring | 3px of `Highlight` |
| the problem box on the day number | as under [Day cell](problems.md#day-cell) |
| the mark of a note or a change by hand | `CanvasText` with a `Canvas` edge, as under [Marks](day-cell.md#marks) |
| legend swatches | as in the day cells, the day types with their patterns; another plan's border in `CanvasText` (`src/ui/allowance/Legend.svelte`) |
| legend lines of the calendars | `CanvasText`, in the calendar's line style |
| allowance bar | the planned share `Highlight`; the part over the allowance a 135° hatch of `CanvasText` and `Canvas`; the tick and the track's edge `CanvasText` on a `Canvas` track (`src/ui/allowance/AllowanceBar.svelte`) |
| the day detail's calendar marks | `CanvasText` (`src/ui/calendar/DayDetail.svelte`) |
| the leave bar's own leave | `Highlight`; a pressed switch's text in `HighlightText`, without its shadow (`src/ui/calendar/LeaveBar.svelte`) |
| the leave bar's mandatory leave | a 2px outline in `CanvasText`, inside the part |

The day cell rows are in `src/ui/calendar/DayCell.svelte`.
