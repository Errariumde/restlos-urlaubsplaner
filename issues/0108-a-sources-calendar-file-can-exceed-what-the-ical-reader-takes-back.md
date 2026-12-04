---
status: open
priority: 2
area: export, import
branch:
created: 2026-11-27
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A source's calendar file can exceed what the iCal reader takes back

## Problem

The worker bounds a source's calendar file only by the entries its read-back gives (`readBackEntries` in `src/engine/export/source-events.ts`): at most the smaller of `LIMITS.icsEvents` and `LIMITS.entriesPerSource`, 2,000. The iCal reader has further budgets ([Limits](../docs/dev/en/reference/ical-import.md#limits) and [Bound](../docs/dev/en/reference/ical-import.md#bound)):

- `REPEAT_STEPS` (250,000) bounds the steps of all repeats of a read; beyond it the whole read is refused with `tooManyEvents`.
- `SERIES_STEPS` (25,000) bounds the walk over one weekly series; a series beyond it is expanded into single days.
- `LIMITS.sourceDays` (50,000) bounds the kept spans; beyond it the read is refused with `tooManyEvents`.
- `LIMITS.entriesPerSource` bounds the entries the added source holds.

A file the export writes can therefore be refused when it is added again "Wie exportiert". A concrete input: a source of 2,000 weekly entries, each on Monday to Friday over three years of the chosen months. The export counts 2,000 entries and writes the file; on the way back each series walks about 780 occurrences, together about 1.5 million steps, far over `REPEAT_STEPS`, so the read is refused. This follows from the documented budgets and has not been run yet.

## Context

The worker's bound is described in [A source's file, Its events](../docs/dev/en/reference/calendar-file.md#its-events) and [Worker](../docs/dev/en/reference/architecture.md#worker), "A source's calendar file". Both now say that a source's file reads back as long as it stays within the reader's budgets.

## Acceptance criteria

- [ ] The worker refuses a source's export whose file the iCal reader would refuse or expand beyond its budgets, or the export page says before the download that such a file may not read back.
- [ ] A test exports a source of many long weekly entries and reads the file back with the iCal reader: either the export is refused, or the read-back adds the source with the same entries.
- [ ] A perf scenario of the bound's check with many long weekly entries, growing with the input, if the check walks the series.
- [ ] The reference pages say what is built.

## Notes

- **Options:**
  - Bound the export by the reader's budgets: count the steps a read-back of the file would take, with the reader's own step rules, and refuse with `tooManyEvents` beyond `REPEAT_STEPS`, `LIMITS.sourceDays` or `LIMITS.entriesPerSource`. The round trip then holds for every file the export gives, at the cost of a step count in the worker that must follow the reader's.
  - Say so on the export page: the file is written, and a note says that a file with many long repeats may be too large to add again. Less code, but the page promises less and the person finds out only on the read-back.
- **Recommendation:** bound the export by the reader's budgets, by calling the reader's own step count on the events rather than a second copy of its rules, so the two can't drift.
