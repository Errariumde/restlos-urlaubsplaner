<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Screen sizes

The main screen adapts its layout to two widths (`src/ui/screens/MainScreen.svelte`):

- **The calendar area** sets the layout of the [calendar views](calendar-views.md). The views read it with container queries on the `calendar` container, which measure its inner width, not the window's.
- **The main screen** sets the allowance layout: a sidebar or a bar at the top.

## Breakpoints

All breakpoints are in rem, as the ["Sizes" hard rule](../../../../AGENTS.md#hard-rules) requires. The px values hold at the browser's default text size, where 1rem is 16 px. A larger text size moves every breakpoint to a wider window.

| Breakpoint | px at the default text size |
| --- | --- |
| 32.5rem | 520 px |
| 50rem | 800 px |
| 68.75rem | 1100 px |

The day detail is a bottom sheet when the calendar area is narrower than 32.5rem (`DETAIL_SHEET_BELOW` in `src/ui/screens/MainScreen.svelte`). This width includes the area's padding, unlike the inner width that the container queries measure. The [day detail](day-detail.md#opening-and-closing) names its other conditions for the sheet.

The main screen's width also switches the toolbar: below 32.5rem it is the [compact toolbar](controls.md#more-menu).

The table below reads each width as the calendar area's for the two view columns, and as the main screen's for the allowance column.

| Width | Month tiles | Month columns | Allowance |
| --- | --- | --- | --- |
| ≥ 1100 px | 4 months per row | all columns that fit, at least 13; more scroll sideways | sidebar at the inline end |
| 800–1099 px | 3 per row | scroll sideways | sidebar at the inline end |
| 520–799 px | 2 per row | 6 columns visible | compact bar at the top, expandable |
| < 520 px | 1 per row | 3 columns visible | compact bar at the top, details as a bottom sheet |

- The month columns' day column stays at the inline start at every width.
- The sidebar is 20rem wide; the calendar area takes the rest of the width.
- With the sidebar shown, the calendar area is narrower than the main screen by the sidebar and its own padding. A main screen of 1100 px therefore shows the views of the 520–799 px row.
- The expanded details of the compact bar take at most half the window's height and scroll inside the bar.

## Always in view

The allowance and the hint line stay in view while the page scrolls:

- **Compact bar:** the bar and the hint line under it stick to the top of the window. The calendar's cells and the month columns' day column scroll under them.
- **Sidebar:** the sidebar sticks to the top of the window. When its content is taller than the window, the sidebar scrolls itself. The hint line sticks to the top of the window above the calendar area.
- **Selection mode:** the selection bar sticks to the bottom of the window, and the hint line moves into it.
- **Engine alert:** while the engine's alert shows ([Live regions](accessibility.md#live-regions)), it sticks with the hint line: below the compact bar and its hint line, or below the hint line at the top of the calendar area beside the sidebar. In the selection mode it sits there without the hint line. It starts below a wrapped hint line. It lies over the calendar and takes no room in the layout, so the calendar does not move when it appears or goes. A day reached with the keyboard scrolls to below it.

## Status line

The toolbar's status line ([File operations, Unsaved state](file-operations.md#unsaved-state)) follows the plan's title and period in the toolbar's title block. The title block wraps: on a wide toolbar the line usually fits on the title's row; on the compact toolbar it moves to its own row under the title. A file's name breaks anywhere when it is wider than the toolbar. The toolbar scrolls with the page, so the status line is not always in view.

## Download note

The [download note](file-operations.md#download-note) sits under the toolbar at every width, in the flow, not in the sticky region of [Always in view](#always-in-view). When it appears it pushes the calendar down once; it appears only once in a page session, after the first download. Its text wraps, and its close button stays at the inline end.

## First-save note

The [first-save note](file-operations.md#first-save-note) takes the download note's place under the toolbar, in the flow, at every width, while a new plan was never saved. It never shows together with the download note. Its text wraps, and its button "Speichern…" stays at the inline end, or moves below the text when the row is too narrow for both.

## Hint line

The hint line has room for one line of text (`src/ui/calendar/HintLine.svelte`). A longer text grows over the calendar and does not push it down. The calendar does not move when the text wraps during a drag. A day reached with the keyboard scrolls to below the whole text and above the selection bar. Dates and amounts in the hint line do not break inside.

After every change, by keyboard, mouse or touch, the hint line states the result (`src/ui/calendar/status.ts`). The result is quiet: muted text, no band, not bold. A preview has a band and bold text. The result names one of the following, then the allowance left:

| Change | German | English |
| --- | --- | --- |
| One day | "15. Jan.: ganzer Tag Urlaub. 6 Tage übrig." | "15 Jan: leave full. 6 days left." |
| Several days | "5 Tage geändert. 6 Tage übrig." | "5 days changed. 6 days left." |
| Undo | "Rückgängig. 6 Tage übrig." | "Undone. 6 days left." |
| Redo | "Wiederholt. 6 Tage übrig." | "Redone. 6 days left." |

Past the allowance, the result ends with "3½ Tage über dem Kontingent." or "3½ days over the allowance." instead of the days left. The texts come from the catalog key `status.text`.

When H changes nothing because the plan's smallest leave unit has no half days ([Units](counting-model.md#units)), the hint line says "In diesem Plan gibt es keine halben Tage." or "This plan has no half days." (`noHalfDays` in `src/ui/calendar/status.ts`, catalog key `hint.noHalfDays`).

After a save, the hint line names the saved file: "Gespeichert als {name}." or "Saved as {name}.", and after a download "Heruntergeladen als {name}." or "Downloaded as {name}." (`saved` in `src/ui/calendar/status.ts`, catalog keys `status.saved` and `status.downloaded`; [File operations, Save](file-operations.md#save)).

- The result stays until the next preview or change replaces it. No timer removes it.
- A language switch renders the result again in the new language.
- Outside the bottom sheets and the engine error's alert line, the hint line is the main screen's one [live region](accessibility.md#live-regions). Screen readers announce every result, also the same text twice in a row.
- A bottom sheet makes the rest of the page inert ([Dialogs and popovers](controls.md#dialogs-and-popovers)). The bottom sheets of the allowance details and the day detail each have a [live line](accessibility.md#live-regions) of their own. The line is empty when the sheet opens and states the result of each change made while the sheet is open.

## Tap targets

On a touch device (`pointer: coarse`), tap targets are at least 2.5rem tall, 40 px at the default text size:

- controls, and the allowance panel's jump buttons (`src/ui/controls/control.css`, `src/ui/allowance/AllowancePanel.svelte`);
- day cells in both views (`src/ui/calendar/DayCell.svelte`);
- week numbers.

Width:

- An icon-only control is 2.5rem wide.
- In the month tiles, a week number fills a column 2.5rem wide.
- In the month columns, a week number's target is 1.5rem wide, 24 px at the default text size.
