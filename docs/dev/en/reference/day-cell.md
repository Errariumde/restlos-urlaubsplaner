<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Day cell

A day cell shows one day of the calendar in both [calendar views](calendar-views.md). Its accessible label, also its tooltip, says in words what the cell draws (`src/ui/calendar/label.ts`).

## Layers

A cell draws five layers in a fixed order (`src/ui/calendar/DayCell.svelte`):

1. **Background:** the day's required work.
   - A working day has the working-day colour.
   - A weekend has the weekend colour with a hatch, a holiday the holiday colour with dots.
   - A day off for another reason, such as a paid closure, has the weekend colour with a crossed hatch.
   - A partly free day is split along the cell's diagonal, from the start corner to the end corner. The work block has the working-day colour. It lies at the start unless the free time lies at the start. The free time has the holiday's dots on a holiday, and a hatch otherwise.
   - A day that a holiday calendar frees, wholly or in part, is a holiday like a public holiday. The label names it after the calendar's entry, or after the calendar when the entry has no name. A public holiday on the same day gives its own name instead.
   - A holiday with the full day of required work is a working day.
2. **Fill:** the day's own and mandatory leave (`src/ui/calendar/day-leave.ts`).
   - Own leave is blue; mandatory leave has stripes.
   - A kind fills the cell when it is the day's only leave and no work is left.
   - Otherwise each share lies on the diagonal where the engine placed it in the day. Its area is its share of the cell: the edge of a ½ share is the middle, ¼ at the start is a small corner.
   - Own leave beside mandatory leave shows both. Own leave shows only where no mandatory leave lies.
   - Half a day of mandatory leave alone leaves the other half on the background.
   - The label names each kind with its amount and where it lies: "leave half, morning", "leave ¼, at the start of the day", "mandatory leave half, afternoon". In German: "halber Tag Urlaub, vormittags".
3. **Border:** a dashed border in the other-plan colour on a day with leave from a source of type "Leave from another plan". That leave costs nothing.
4. **Lanes:** one thin bar for each visible calendar source that covers the day (`src/ui/calendar/cell-lanes.ts`, `src/ui/calendar/lanes.ts`).
   - Each bar lies on a thin band in the surface colour, drawn only on the source's days.
   - In the month tiles the lanes lie at the bottom of the cell and the day number at the top. In the month columns the lanes stand vertically at the inline end and the day number sits at the inline start. The day number never overlaps a lane.
   - Consecutive days of a source join into one bar. In the month tiles a bar does not join across the end of a week row.
   - Lanes are packed per month. A run of consecutive days ends at the month's edge. The runs take their place in the order of the plan's sources, then by first day. Each run gets the lowest lane that no overlapping run uses.
   - A cell has up to three lanes. A run that finds no free lane is not drawn: its days show a "+" in the top corner at the inline end.
   - Each source has a colour and a line style. The colour is the source's accent from the palette, or the accent of its place in the plan's [sources](file-format.md#calendar-sources). The line style follows its place in the plan's sources: solid, dashed, dotted, then solid again.
   - The cell's label names the sources of its lanes, "+" included: "calendars School holidays". The day detail lists every source of the day and adds the names of its entries: "School holidays: Autumn break".
5. **Overlay:** today's ring, the keyboard focus outline, the selection ring, the hover ring and the preview of a drag.

## Marks

A day with a note or with required work set by hand has a mark in its top corner at the inline start (`PlanState.byHand`, `src/ui/calendar/DayCell.svelte`).

- The mark is a right triangle with 6 px legs in the text colour, with a 1 px edge in the surface colour along its long side. In forced colours it is `CanvasText` with a `Canvas` edge.
- It looks the same in both calendar views. A note and a change by hand on the same day share one mark.
- It lies above the overlay's rings (item 5 under [Layers](#layers)): today's ring, the selection ring and a drag's preview ring paint under it, so it stays whole in every state. Along its legs it borders the outside of the cell, and its surface edge parts it from the ring's colour on its long side. The keyboard focus outline lies outside the cell. On today in forced colours, the mark's legs merge with today's ring, both `CanvasText`; only the `Canvas` edge on its long side sets the mark apart.
- The "+" of the lanes keeps the top corner at the inline end. In the month tiles the day number is centred; in the month columns it starts after the cell's padding. The mark touches neither.
- The label says which of the two the day has, after the day type: "required work changed by hand, with note" ("Soll von Hand geändert, mit Notiz"), as under [Day labels](accessibility.md#day-labels). The note's text shows only in the [day detail](day-detail.md).
- The reasons for one mark and its place are in [Notes and changes by hand, The day cell](../explanation/notes-choices.md#the-day-cell).

## Always shown

Every cell shows its day number. In the month columns the cell also shows its weekday abbreviation; the month tiles name the weekdays in their weekday row. The day detail shows everything else.

A day with a problem has its day number on a [filled box](problems.md#day-cell).
