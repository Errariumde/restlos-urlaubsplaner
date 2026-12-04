---
status: done
priority:
area: ui, accessibility
branch: wp-colour-schemes
created: 2026-11-08
closed: 2026-12-03
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Forced colours: day types and the allowance bar

## Problem

In forced colours (Windows contrast themes, Firefox's contrast control set to custom colours) the browser replaces the tokens with system colours. Planned days and pressed buttons draw their own Highlight and HighlightText, but two things are still lost:

- Working day, weekend, holiday, half working day and paid closure look the same: Canvas with CanvasText digits. Only the label tells them apart, so the calendar's main information is missing for sighted users of a contrast theme.
- The allowance bar loses its fill: planned leave against the allowance isn't visible (seen in Chromium's emulation).

## Context

- `src/ui/calendar/DayCell.svelte`, the `@media (forced-colors: active)` block; `src/ui/allowance/AllowanceBar.svelte`; the legend's swatches in `src/ui/allowance/Legend.svelte`, which draw the day types as the cells do and lose them in the same way.
- `e2e/gallery.spec.ts`, "in forced colours": screenshots of the controls, the toolbar, the day cells and the main screen in Chromium and Firefox, with Playwright's `forcedColors` emulation.
- `docs/dev/en/reference/accessibility.md`, "Forced colours" (what is built); `docs/SPEC.md`, "Accessibility" (the day types and the allowance bar).

## Acceptance criteria

- [x] In forced colours, weekend, holiday, half working day and paid closure can be told apart from a working day and from each other, with system colours only (for example patterns in CanvasText or GrayText), and planned leave stays the strongest mark.
- [x] The allowance bar shows the planned share and an overdraft in forced colours.
- [x] The legend's swatches show the same day types as the cells.
- [ ] The forced-colour screenshots show both; checked once in a real contrast theme (Windows or Firefox's contrast control). The changed images wait for the maintainer in issue 0147 (approve the forced-colours images of the day types), the check in a real contrast theme in issue 0148 (manual checks of the colour schemes).

## Notes

Decided on 2026-11-07, when the UI was reviewed: fix the digits on planned days and the labels of pressed buttons first, the day types later. A trial that hatched weekends and holidays in system colours looked too heavy next to the leave fills.

Built on the branch `colour-schemes-forced`: the day types keep patterns of 1 px `GrayText` on `Canvas`, the allowance bar draws the planned share in `Highlight` and the overdraft as a hatch of `CanvasText` (`docs/dev/en/reference/accessibility.md`, "Forced colours"). Closed with the last criterion open: the images and the check in a real contrast theme wait in issues 0147 and 0148, which need the maintainer or a person.
