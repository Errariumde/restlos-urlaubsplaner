---
status: done
priority: 3
area: DayCell, accessibility
branch: wp-colour-schemes
created: 2026-11-30
closed: 2026-12-03
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The "+" of the lanes is missing in forced colours

## Problem

A day with more calendar sources than three lanes shows a "+" in the top corner at the inline end (`docs/dev/en/reference/day-cell.md`, "Layers", item 4). In forced colours the "+" doesn't show: the cell keeps its three lanes, but nothing says that a fourth source is there. Only the label names it.

Seen in Playwright's `forcedColors` emulation in Chromium and Firefox: the gallery's day-cell section, sample "Mehr als 3 Spuren" ("More than 3 lanes"), image `day-cell-forced-colors` in `e2e/__screenshots__/gallery.spec.ts/`; and 16 September 2027 in the month tiles with the example and three more Info sources (`openExampleWithLanes` in `e2e/helpers.ts`), at 375 px.

## Context

`.more` in `src/ui/calendar/DayCell.svelte` draws the "+" as two `linear-gradient` backgrounds in `--r-text`. The forced-colours block of that file sets `forced-color-adjust: none` on the fill, the ring and the lanes, not on `.more`, so the browser drops its background images. The mark of a note or a change by hand (`.by-hand`, same file) sets `forced-color-adjust: none` and draws in `CanvasText`.

## Acceptance criteria

- [x] In forced colours the "+" shows in `CanvasText`, in both calendar views.
- [x] `docs/dev/en/reference/accessibility.md`, "Forced colours", has a row for it.
- [x] The changed gallery image goes to the maintainer for approval, as baselines always do: issue 0147 (approve the forced-colours images of the day types).

## Notes

Found on the branch `notes-detail` while checking the mark of a note in forced colours.
