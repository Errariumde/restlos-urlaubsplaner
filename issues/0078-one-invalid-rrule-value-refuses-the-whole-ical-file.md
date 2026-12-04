---
status: open
priority: 2
area: import, iCal
branch:
created: 2026-11-22
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# One invalid RRULE value refuses the whole iCal file

## Problem

`ical.js` checks the values of an `RRULE` while it parses the text. One value it rejects, such as `BYMONTH=13`, makes `ICAL.parse` throw, and the reader refuses the whole file as `notIcs`. An export of 500 events with one broken repeat then imports nothing, although every other event could be read.

## Context

- `parse` in `src/import/ical/read.ts` calls `ICAL.parse` on the whole text; `readIcs` turns its throw into the refusal `notIcs`.
- [iCal import](../docs/dev/en/reference/ical-import.md), "Occurrences", states the current behaviour.

## Acceptance criteria

- [ ] A file whose only fault is an `RRULE` value that `ical.js` rejects is read: the event with that rule is skipped as `badDate`, and the other events are kept.
- [ ] A text that isn't a calendar is still refused as `notIcs`.
- [ ] The recovery stays within the reader's limits: it reads the text a bounded number of times, and a hostile file can't make it parse once for each of its lines.
- [ ] [iCal import](../docs/dev/en/reference/ical-import.md) states the new behaviour, with a test for it.

## Notes

Options:
- check each `RRULE` line before parsing and replace a line `ical.js` would reject, so that its event is skipped as `badDate`;
- or parse again without the line that made the parse fail, a bounded number of times.

Recommendation: check the `RRULE` lines before parsing; one pass over the text, and no second parse.
