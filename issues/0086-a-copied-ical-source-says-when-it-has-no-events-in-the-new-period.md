---
status: open
priority: 3
area: calendar sources, new plan
branch:
created: 2026-11-23
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A copied iCal source says when it has no events in the new period

## Problem

A source made from an iCal file holds only the events of the months read at the import; regular repeats go on. The next period's plan, and a plan from a rule set, copy the sources as they are. A copied source of single events, such as last year's school holidays, then has no event in the new period. Its row in the Kalenderquellen dialog and the calendar's legend still show it as before, so nothing tells the user that the source is empty for this plan and that the file needs adding again.

The next period's page says so once, in the hint of its box for calendar sources (`new.nextPeriod.sourcesHint`), but only at Create, and the plan keeps the empty source afterwards.

## Context

- The box and its hint: `docs/dev/en/reference/new-plan.md`, "Next period".
- The rows and the legend: `docs/dev/en/reference/calendar-sources.md`, "Rows"; the entries and how they expand over the computation window: `docs/dev/en/reference/file-format.md`, "Calendar sources".
- Issue 0010 (iCal import and export of calendar sources) plans "Update source", which reads a new file into an existing source.

## Options

1. **A notice in the row:** when a source has no day in the plan's computation window, its row says so, for example "Keine Termine in diesem Zeitraum. Füge die Datei für den neuen Zeitraum noch einmal hinzu." The worker would send each source's number of days in the window, so the page only reads a count. The legend could leave out such a source, or mark it the same way.
2. **"Update source" of issue 0010:** the row offers to read a new file into the source, replacing its entries and keeping its name, colour and meaning. That fixes the source, but it doesn't tell the user that it is empty.

## Recommendation

Option 1 first, as a small change: it states the problem where the user sees the source. Once issue 0010's "Update source" exists, the notice offers it as the way to fix the source.

## Acceptance criteria

- A source without a day in the plan's computation window says so in its row, in both languages, tied to the row's checkbox with `aria-describedby`.
- The legend doesn't show such a source as if it had days.
- Tests cover a copied source of single events in the next period's plan, and a source with a regular repeat, which keeps its days.

## Notes
