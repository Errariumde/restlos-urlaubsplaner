---
status: open
priority: 3
area: calendar file, iCal
branch:
created: 2026-11-25
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A device time zone that Intl doesn't know

## Problem

A browser can report a time zone that `Intl` doesn't take, for example `Etc/Unknown`. The iCal import and the dialog of the calendar file preselect it. It then counts as UTC, and nothing says so: in Germany the events are one or two hours off.

## Context

- `deviceZone` and `zoneOptions` in `src/ui/i18n/zones.ts`; `app.icsRead` in `src/ui/state/app.svelte.ts`.
- `src/import/ical/zone.ts`, where an unknown zone counts as UTC (`docs/dev/en/reference/calendar-file.md`, "Times").

## Acceptance criteria

- [ ] With a device zone that `Intl` doesn't know, the import and the export either preselect a known zone and show which, or say that the times count in UTC.
- [ ] A test covers both with such a zone.

## Notes

The zone select shows only when an event has a time.
