---
status: open
priority: 2
area: calendar sources, import
branch:
created: 2026-11-23
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Another person's plan as a source of type "Nur anzeigen"

## Problem

A couple who both use restlos can't show the partner's leave in their own plan from the partner's `.urlaub.json`. "Urlaub aus anderem Plan…" in the Kalenderquellen dialog is only for one's own leave that another plan already counts: its days cost nothing in the plan that holds the source, so a partner's plan would silently free the user's working days. The dialog explains this and points to an iCal file with "Nur anzeigen", but restlos has no `.ics` export yet, so the partner has no file to send.

## Context

- `docs/dev/en/reference/calendar-sources.md`, "Leave from another plan", has the hint that says what the button is for.
- `importOtherPlan` in `src/engine/file/other-plan.ts` already computes the spans a plan charged.

## Acceptance criteria

- A plan file can be added as a source of type `info` whose entries are the days the other plan charged, as `date` entries.
- The dialog offers it in a way that can't be mistaken for "Urlaub aus anderem Plan…".

## Notes

Once the `.ics` export of issue 0010 (iCal import and export of calendar sources) exists, the partner can also export an iCal file; this path still saves a step.
