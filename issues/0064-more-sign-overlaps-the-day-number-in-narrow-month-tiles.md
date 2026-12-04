---
status: open
priority: 3
area: DayCell, month tiles
branch:
created: 2026-11-21
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The "+" overlaps the day number in narrow month tiles

## Problem

In the month tiles, a day with more calendar sources than three lanes shows a "+" in the top corner at the inline end (`docs/dev/en/reference/day-cell.md`, "Layers", item 4). The day number sits centred at the top of the same cell. In a narrow cell the "+" lies over a two-digit day number.

Measured with the example plan and three more Info sources, so 16 September 2027 has three lanes and a "+" (`openExampleWithLanes` in `e2e/helpers.ts`), month tiles, `en-GB`, window 800 px tall. The figures are the same in Chromium, Firefox and WebKit: the "+" box starts this far inside the text box of "16" (the range of `.number`):

| Window width | Cell width | Overlap |
| --- | --- | --- |
| 552 px (narrowest tiles, two per row) | 28.0 px | 4.1 px |
| 873 px (the same beside the sidebar) | 28.1 px | 4.1 px |
| 1280 px | 34.7 px | 0.8 px |
| 1453 px (four per row, beside the sidebar) | 29.6 px | 3.3 px |
| 1920 px | 46.3 px | none, 5 px apart |

The lanes themselves never overlap the number: the e2e tests "the day number never overlaps a lane" in `e2e/tiles.spec.ts` and `e2e/columns.spec.ts` check that.

## Context

The "+" is 8 px square at 3 px from the cell's top and inline-end edges (`.more` in `src/ui/calendar/DayCell.svelte`). A two-digit number at 0.78rem is about 14 px wide, centred in the cell, so cells under about 40 px leave no room for both. The reference says where the "+" sits but not that it keeps clear of the number.

## Acceptance criteria

- [ ] The "+" keeps clear of the day number in the month tiles at every width the tiles reach, in both languages, for example by moving it below the number or to the block end beside the lanes.
- [ ] `day-cell.md` states that the day number never overlaps the "+".
- [ ] An e2e check like `numbersOverLanes` in `e2e/helpers.ts` compares the "+" with the number at 552 and 1280 px.

## Notes

The month columns were not measured for the "+": there it shares the inline end with the lanes and the week marker.
