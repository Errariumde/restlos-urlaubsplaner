---
status: open
priority: 3
area: .ics export, iCal import
branch:
created: 2026-11-30
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The iCal reader skips a long event of restlos's own calendar file

## Problem

A plan period can last up to 36 months (`periodMonths` in `src/engine/file/limits.ts`). The calendar file restlos writes for a plan gives a run of days as one event. When a run is longer than 366 days, restlos's own iCal reader skips that event as `tooLong`, since it takes no event over 366 days (`MAX_RANGE_DAYS` in `src/engine/counting/match.ts`, checked in `src/import/ical/read.ts` and `src/import/ical/place.ts`). Read back as an iCal calendar source, the file then lacks those days, though "Urlaub aus anderem Plan…" reads the same file whole through its `X-RESTLOS-SPAN` lines.

Seen on 30 November 2026 in `npm run check`: the property "holds the dates, the titles and the spans that another plan imports, each event with an id of its own" (`tests/export/ics/write.test.ts`, around line 226) failed after 15 runs with `expected [ { reason: 'tooLong', count: 1, … } ] to deeply equal []` for the event titled `T;leave,\2000-01-03½`, on a dense plan of the state BB. fast-check printed `seed: 2070483132` and `path: "14:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:0:1:0:1:2:1:1:1:2:7:7:7:7:7:7:7:8:8:8:8:7:7:7:7:0:0:2:2:2"`; passing `{ seed: 2070483132, path: "…" }` to that `fc.assert` replays it. Most seeds pass, so the check fails only now and then.

## Context

- The run that hit it was leave on more than 366 days in a row, which a real plan rarely has; a long time off that is booked as leave, or a mandatory closure source over a long period, could.
- The reader's limit guards against hostile files; restlos's own file is not one.

## Acceptance criteria

- [ ] restlos's calendar file of any plan within the limits reads back through the iCal reader without a skipped event.
- [ ] The property above passes for the seed and path of 30 November 2026.

## Notes

Options:

- split a run longer than 366 days into events of at most 366 days in the writer, each with its own `UID`;
- let the reader take events up to the plan period's limit;
- leave it and say in the reference that such a run is skipped.

Recommendation: split in the writer, so the reader keeps its limit for files from elsewhere and calendar apps get the same events.
