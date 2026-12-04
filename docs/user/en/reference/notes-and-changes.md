<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Notes and days changed by hand

The dialog {ui:byHand.title} lists the plan's notes, its days changed by hand and the exceptions of its time-off needs. From there each one can be shown in the calendar or removed. {ui:toolbar.byHand} in the menu {ui:toolbar.plan}, or in {ui:toolbar.more} on the compact toolbar, opens it. A rule set on screen has no such entry.

The [day detail](day-detail) adds notes and changes by hand. A time-off need's problem adds exceptions ([Exceptions](#exceptions)).

{ui:dialog.close} and Escape close the dialog. The focus goes back to the button that opened it.

## Rows {#rows}

The rows stand under the months of the plan period, by date. On one date the note comes first, then the change, then the exceptions. Rows outside the plan period follow under {ui:byHand.outside}.

Each row shows the date with the weekday, what the entry holds and the button {ui:byHand.remove}:

- **Note:** the first line of the note, with "…" when more follows.
- **Change by hand:** the required work set by hand, and in the plan period the value the rules give the day without it.
- **Exception:** the name of the time-off need that asks for no time off on that day.

The dialog shows at most 2,000 exceptions, those in the plan period first. A line below the rows says how many more the plan holds. Notes and changes are always all shown.

Without notes, changes and exceptions, the dialog says so.

## Showing a day {#jump}

In the plan period, the date is a button. It closes the dialog, scrolls the day into view and opens its detail. Outside the plan period, the date is text.

## Removing {#remove}

{ui:byHand.remove} removes the entry of its row as one change and one undo step. Screen readers hear which entry it removes, such as the note on 3 May. After the removal, the focus goes to {ui:byHand.remove} of the next row, else of the row before, else to the dialog's title.

A line in the dialog says what was removed. The hint line shows it too, without saying it again to screen readers. When a removal isn't possible, the line says why, and the entry stays.

## Exceptions {#exceptions}

An exception is a date on which a calendar source with the meaning "Time off needed" asks for no time off. The plan then reports no problem for that need on that day. Exceptions come from an iCal import of a series with exceptions, from the problems, or from the plan file as written elsewhere.

**{ui:needException.dismiss}:** a time-off need's problem offers this button in the allowance panel and in the day detail ([Problems](calendar#problems)). It takes the day out of every time-off need of the problem, as one change and one undo step. An entry of a need whose only date is that day goes instead. The hint line names the needs that no longer ask for time off on that day.

Each entry of a need has at most 400 exceptions. When the entry that covers the day is at that limit, the button changes nothing, and the hint line names the need. Removing one of that entry's exceptions in this dialog makes room, also one outside the plan period. A row doesn't show which entry its exception belongs to: removing an exception of another entry of the same need makes no room.

Removing an exception gives the day back to its need. When the day doesn't cover the time off the need asks for, the need reports its problem again. A need's entry that the button removed doesn't show here. Undo brings it back.
