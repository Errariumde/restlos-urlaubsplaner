---
status: open
priority: 3
area: print, wall sheets
branch:
created: 2026-11-26
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Tiny shares and a fourth source read badly on paper

## Problem

Two rare cases lose information on the printed wall sheets, while the screen shows them:

- **Clipped letters:** on a day with own and mandatory leave of tiny shares, such as 1/32 each, a month tile's cell of 7.5 × 6.2 mm has the day and both letters on its first line and both amounts on its second ("1/32 1/32" at 6 pt), which is wider than the cell. The cell cuts what doesn't fit. In the year band the same day nearly fills the cell's 20.6 mm. A day with one such share fits.
- **"Wk n" cut in the year band:** with calendar weeks on and the English UI, a Monday with a share written with a slash (such as 1/32) has the weekday "Mon", the amount and its letter on the cell's one line at 7 pt. The week's "Wk n" at the cell's end then no longer fits, and the cell cuts it.
- **A source's number on a third line in a month tile:** a month tile's cell has two lines. On a day with a slashed share, whose amount takes the second line, the number of a calendar source whose run starts that day can wrap onto a third line, which the cell cuts.
- **A fourth source:** a day draws the lines of up to three calendar sources, as the screen's lanes do. A fourth source of the day isn't drawn on paper, although the legend lists it.

## Context

`src/ui/print/PaperDay.svelte` (the letters, `overflow: hidden`) and `src/ui/print/marks.ts`; the lanes come from `periodCellLanes` in `src/ui/calendar/cell-lanes.ts`. The reference states the three lanes in `docs/dev/en/reference/print.md`, "Marks without colour".

## Acceptance criteria

- A day with both kinds of leave in shares down to 1/32 keeps every letter readable in both wall sheets, checked by a test of the worst case.
- In the year band with calendar weeks and the English UI, a Monday with a slashed share keeps "Wk n" whole, checked by a test.
- In a month tile, a day with a slashed share and a source run starting on it keeps the source's number inside the cell, checked by a test.
- A fourth source of a day is shown on paper in some form, such as its number, or the reference states why not.

## Notes

Options for the letters: a smaller text for shares, or one combined mark such as "U+P" when both kinds are partial.
