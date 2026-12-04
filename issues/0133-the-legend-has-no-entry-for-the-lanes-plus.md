---
status: open
priority: 3
area: ui
branch:
created: 2026-12-01
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The legend has no entry for the lanes' "+"

## Problem

A day cell has up to three lanes of calendar sources; a source that finds no free lane shows a "+" in the cell's top corner instead (`docs/dev/en/reference/day-cell.md`, "Layers"). The legend at the end of the allowance panel (`docs/dev/en/reference/allowance-display.md`, "Legend") names every other mark the calendar draws, including the corner triangle of a note or required work changed by hand, but not the "+". The user calendar page says so: the legend names the marks the calendar draws, apart from the "+" of the lanes.

## Context

The legend's marks come from `legendOf` in `src/ui/allowance/legend.ts`, which reads the day results only. Whether a day shows a "+" depends on how the lanes of a month are packed (`monthCellLanes` in `src/ui/calendar/cell-lanes.ts`, `packLanes` in `src/ui/calendar/lanes.ts`): a run takes the lane "more" when lanes 0 to 2 are taken by other runs on one of its days, which a count of the sources per day doesn't tell. So a legend entry is more than one line in `legendOf`: it needs the packed lanes of the period, which `MonthColumns.svelte` and `MonthTiles.svelte` compute for their own view.

## Acceptance criteria

- The legend names the "+" with a swatch that draws it as the cell does, in both catalogs, shown while a cell in the plan period has one; or the decision to leave it out is recorded in the explanation of the allowance display.
- The user calendar page (`docs/user/en/reference/calendar.md` and its German twin) and the legend's reference say what is built.

## Notes

Options:

- (a) add a legend mark "more" computed from the packed lanes: `periodCellLanes` over the period's months once, shared by the calendar view and the legend (both views pack the same runs per month, only the joins differ), with a perf check for the legend's derivation on a plan at its limits;
- (b) add a mark "more" that `legendOf` derives from a day with more than three visible sources, which misses a "+" that packing makes on a day with three or fewer;
- (c) leave the "+" out and explain why: the cell's label and the day detail name every source of the day.

Recommendation: (a), since the legend promises to name what the calendar draws and the lanes are computed already; take issue 0129 (the "+" of the lanes is missing in forced colours) into the same change, so the swatch and the cell agree in forced colours.
