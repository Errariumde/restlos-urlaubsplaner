---
status: open
priority: 3
area: import, iCal
branch:
created: 2026-11-22
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Test gaps and hostile-zone edges of the iCal reader

## Problem

The iCal reader (`src/import/ical/`) and the source built from it have gaps in their tests and edges where a hostile or unusual file gives a wrong result. None of them makes a read take unbounded time or memory.

- **Stored form:** no test checks that `sourceReplace` stores the source in the form the reader reads back (its entries unsorted), and none that `sourceColor` stores the colour as read.
- **Fuzz generators:** the fuzz test (`tests/import/ical/fuzz.test.ts`) has no generators for `VTIMEZONE` rules, nor for pairs of `DTSTART` and `DTEND` years.
- **Zone offsets:** `ZONE_MARGIN_DAYS` (two days, `src/import/ical/place.ts`) assumes that no zone moves a clock further, while `TZOFFSETTO` accepts offsets up to 99:59. A hostile zone then gives a wrong `outsideWindow` or `tooLong`. A later fix: `weightOf` in `src/import/ical/read.ts` rejects a part with an offset of 24 hours or more.
- **`validUntil` near New Year:** for a yearly repeat with a UTC `UNTIL`, `lastYear` in `src/import/ical/repeat.ts` compares the raw fields of `UNTIL` with those of a zoned `DTSTART`, so `validUntil` can be one year off when the `UNTIL` lies next to New Year, beyond the window.
- **Normalised dates:** for `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30`, `ical.js`'s iterator gives 2 March, a date the rule doesn't name; RFC 5545 ignores the date a year doesn't have. `walk` ignores only dates that `ical.js` keeps beyond their month.
- **Zone checked in the window only:** a timed simple repeat, such as a weekly series in another zone, is checked against the zone in the read window only, and its occurrences and `EXDATE`s outside the window count on the days they are written on. A short or narrow window can miss a clock change that moves the occurrences of other weeks onto the wrong day, and an `EXDATE` written as UTC for a series in a `TZID` can lie on another day than its occurrence.
- **Timed `EXDATE` outside the window:** outside the read window, a timed `EXDATE` of a simple repeat matches the occurrence that starts on the day it is written on, not at its time, so an `EXDATE` whose time differs from the occurrence's still removes it.
- **Entry types:** `weight()` in `sourceFromIcs` (`src/engine/file/ics-source.ts`) returns `object`, and the source is cast `as FileSource`, so the compiler doesn't check the shapes of the entries.

## Context

- [iCal import](../docs/dev/en/reference/ical-import.md) describes the reader and the source.
- The tests are in `tests/import/ical/` and `tests/engine/file/ics-source.test.ts`.

## Acceptance criteria

- [ ] Tests cover the stored form of `sourceReplace` and `sourceColor`.
- [ ] The fuzz test generates `VTIMEZONE` rules and `DTSTART` and `DTEND` year pairs.
- [ ] A zone part with an offset of 24 hours or more isn't used, as [iCal import](../docs/dev/en/reference/ical-import.md) then states.
- [ ] `validUntil` from a UTC `UNTIL` is the year of the last occurrence in the zone of `DTSTART`, with a test next to New Year.
- [ ] A date that `ical.js` normalises into the next month is ignored, with a test.
- [ ] The zone edges of simple timed repeats outside the window are decided and stated in the reference.
- [ ] `sourceFromIcs` builds typed entries without a cast.
