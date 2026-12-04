<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar views

The main screen shows the plan's period in one of two views: month tiles or month columns. The toolbar's view switch ("Kacheln" and "Spalten", "Tiles" and "Columns") chooses the view, as does a key ([Keyboard shortcuts](keyboard-shortcuts.md#views)). The month tiles are the default.

Both views:

- start each week on the week start of the plan's country data, Monday for Germany (`src/data/holidays/de.json`);
- share the selection, the keyboard handling and the pointer and touch gestures (`src/ui/calendar/keyboard.svelte.ts`, `src/ui/calendar/gestures.svelte.ts`);
- open the same [day detail](day-detail.md#opening-and-closing).

Switching the view keeps the focused day. An open day detail closes first. The new view scrolls the focused day into view, and the day keeps the keyboard focus if the old grid or the day detail had it.

## Month tiles

One tile per month of the period. A tile is a calendar sheet:

1. a title row with the month and the year;
2. a row of weekday abbreviations;
3. one row per week, with an empty cell for each day outside the month.

A row holds 1 to 4 tiles, by the width of the calendar area ([Breakpoints](screen-sizes.md#breakpoints)).

## Month columns

One column per month of the period and one row per day of the month, 1 to 31. A month with fewer days leaves its last rows empty.

How many months are visible at once depends on the width of the calendar area ([Breakpoints](screen-sizes.md#breakpoints)).

- **Header row:** names each month. When the period spans more than one calendar year, each header names the year too.
- **Day column:** the row headers, headed "Tag" or "Day". It stays at the inline start while the months scroll sideways.
- **Cells:** every cell shows its day number and its weekday abbreviation.
- **Foot row:** a row after the last row repeats the month names. Screen readers skip it.

## Align by weekday

The checkbox "Nach Wochentag ausrichten" ("Align by weekday") turns the alignment on and off. It is off by default. The toolbar shows it only while the month columns show; in the [compact toolbar](controls.md#more-menu) it sits in the "Mehr" ("More") menu. The calendar has no control of its own for it.

Aligned, the rows are weekday positions, counted from the week start:

- Each month moves down so that its first day lies on its weekday's row. Every weekday lies on the same rows in every month.
- The day column shows the weekday abbreviations instead of the day numbers, headed "Wochentag" or "Weekday".
- The number of rows is the most that any month needs: the offset of its first day plus its length, at most 37 (6 and 31).

The key that turns the alignment on and off in the month columns ([Keyboard shortcuts](keyboard-shortcuts.md#views)) keeps the focused day as a view switch does. The reason for the alignment is in [UI principles](../explanation/ui-principles.md#why).

## Calendar weeks

Both views show ISO 8601 calendar weeks. A week has the number of its Thursday, whatever the week start.

- **Month tiles:** a narrow column at the inline start of each tile, headed "KW" or "Wk".
- **Month columns:** a marker in the cell of each week's first day. The period's first day carries the marker of the week that runs into it.

Each week number has the accessible name "Kalenderwoche n" or "Week n". The checkbox "Kalenderwochen" ("Calendar weeks") in the toolbar shows and hides them in both views, as does a key ([Keyboard shortcuts](keyboard-shortcuts.md#views)). In the [compact toolbar](controls.md#more-menu) the checkbox sits in the "Mehr" ("More") menu. It is on by default.

The device remembers the view and both checkboxes' settings; the plan file doesn't hold them ([What is stored where](files.md#what-is-stored-where)).
