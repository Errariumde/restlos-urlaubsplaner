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

# The iCal import page ignores the file's zone

## Problem

"Aus iCal-Datei…" starts its zone select at the device's zone, also when the file names its zone in `X-RESTLOS-ZONE`, as a source's file of restlos does once an event has a time (`docs/dev/en/reference/calendar-file.md`, "A source's file"). A timed event of such a file, read back on a device in a zone far from the one of the export, can land on the neighbouring day. The share is unaffected, since it comes from `X-RESTLOS-TAKE`.

## Context

- The import page's months and zone: `docs/dev/en/reference/calendar-sources.md`, "Months and zone"; its state is `IcsPageState` in `src/ui/plan/sources/ics-page.svelte.ts`.
- The property tests in `tests/export/ics/source-file.test.ts` export and read back in the same zone, so they can't show it.

## Acceptance criteria

- [ ] Reading back a source's file in a zone other than the export's gives the days of the export, or the page tells the reader the file's zone.

## Notes

Options:

1. **Preset the zone from the file:** for a calendar with `X-RESTLOS-SOURCE` and a known `X-RESTLOS-ZONE`, the page starts at that zone; when it differs from the zone of the first read, the worker reads once more with it.
2. **Tell the reader the file's zone:** a line under the zone select names the file's zone, and the person chooses.

Recommendation: option 1, the preset. The file says which zone its times are meant in, and the second read costs only for such files.
