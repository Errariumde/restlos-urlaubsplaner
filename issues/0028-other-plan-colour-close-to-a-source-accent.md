---
status: done
priority:
area: UI
branch: wp-colour-schemes
created: 2026-11-04
closed: 2026-12-02
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Other-plan colour close to a source accent

## Problem

`--r-accent-3` (hue 350) and `--r-other-plan` (hue 320) look alike. In the example plan the source "Leave 2026" (type "Leave from another plan") has the slot `accent-3`, so on 4 and 5 January 2027 its dashed lane and the dashed other-plan border of the same cells are hard to tell apart.

## Context

- Tokens: `src/ui/styles/tokens.css` (day types and accents 1–8).
- The day cell draws other-plan days with a dashed border (layer 3) and every visible source as a lane (layer 4), other-plan sources included (`src/ui/calendar/cell-lanes.ts`, `DayCell.svelte`).
- Found while building the month tiles on the UI branch.

## Acceptance criteria

The maintainer decides, then one of these holds:

- the other-plan hue is moved far enough from every accent that a border and a lane on the same cell are told apart, or
- other-plan sources are left out of the lanes (the border and the cell label already show them), and `docs/dev/en/reference/day-cell.md`, "Layers", says so.

## Notes

The colour alone is not the only cue: the lane is a 3 px line at the bottom, the border runs round the cell. The two still read as one dashed shape on small cells.

## Resolution

The first criterion holds in substance: the colour moved away from every accent by lightness, and its hue 320 stayed. `--r-other-plan` is now `oklch(40% 0.17 320)` in light mode and `oklch(85% 0.12 320)` in dark mode. At the lightness of mandatory leave and the accents, only blue hues keep a ΔE OK of 0.08 from all of them in dark mode, and blue is reserved for leave. In light mode hues 323 to 329 do, but by less than 0.01 (the best is about 0.089, at hue 326). So both modes move by lightness, for a margin and one rule. Its smallest ΔE OK under normal vision is 0.1755 to accent 3 and 0.1076 to mandatory leave in light mode, and 0.1113 to accent 3 and 0.1400 to mandatory leave in dark mode. `tests/colours/schemes.test.ts` keeps it at 0.08 or more against every accent and mandatory leave (`docs/dev/en/reference/colors.md`, "Other plan colour").
