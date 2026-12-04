---
status: done
priority:
area: DayCell, Legend, accessibility
branch: wp-colour-schemes
created: 2026-12-03
closed: 2026-12-03
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Dashed and dotted lanes keep their accent colour in forced colours

## Problem

`docs/dev/en/reference/accessibility.md`, "Forced colours", says the lanes are drawn in `CanvasText`. Only a solid lane is: a dashed or dotted lane (the second and third calendar source) keeps its accent colour, in the day cells and in the legend's lines.

Seen in Playwright's `forcedColors` emulation in Chromium: the gallery's day-cell section, samples "2 Spuren" and "3 Spuren" ("2 lanes", "3 lanes"), with a teal dashed and dotted line; the gallery's allowance section, the legend's "Projektphase" (orange, dashed) and "Kita" (green, dotted); and September 2027 in the month tiles with `openExampleWithLanes` (`e2e/helpers.ts`).

## Context

In `src/ui/calendar/DayCell.svelte` the forced-colours rule `.lane::before { background: CanvasText }` loses to the more specific `.lane.dashed::before` and `.lane.dotted::before` (and their `.column` forms), which draw `--lane-color`. `src/ui/allowance/Legend.svelte` has the same with `.line` against `.line.dashed` and `.line.dotted`. Setting `--lane-color: CanvasText` in the forced-colours block, instead of the background, would keep the line styles.

## Acceptance criteria

- [x] In forced colours every lane and legend line is drawn in `CanvasText`, in its own line style.
- [x] An e2e test reads the computed backgrounds of a dashed and a dotted lane in forced colours.
- [x] The changed gallery images go to the maintainer for approval: issue 0147 (approve the forced-colours images of the day types).

## Notes

Found while checking the day types in forced colours on the branch `colour-schemes-forced`.

Fixed on the same branch: the forced-colours blocks set `--lane-color: CanvasText` on the lane's line and on the legend's line, whose accent now sits on the legend item, so the inline accent no longer wins. `e2e/forced-colours.spec.ts`, "dashed and dotted lanes keep their line style in CanvasText in forced colours", checks both.
