---
status: open
priority: 3
area: calendar sources, iCal
branch:
created: 2026-11-26
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A weekly series read back exports as days

## Problem

A source's file writes a `range` between two `fixed` dates with `weekdays` as one weekly series per year (`docs/dev/en/reference/calendar-file.md`, "Repeats"). "Aus iCal-Datei…" reads such a series back as one entry per year: a `range` between two `once` dates with `weekdays` (`docs/dev/en/reference/ical-import.md`, "Simple repeats"). Exporting the read-back source again writes that entry as single events for its days, not as a series. The days, shares and parts stay the same; only the calendar shows several events where it showed one series.

## Context

- `sourceEvents` in `src/engine/export/source-events.ts` makes a weekly series only of a range whose ends are both `fixed`.
- `e2e/calendar-sources.spec.ts`, "each type comes back as exported into another plan", expects the days.

## Acceptance criteria

- [ ] A `range` between two `once` dates of one year with `weekdays` also becomes a weekly series, or the reference says why it stays single events.

## Notes
