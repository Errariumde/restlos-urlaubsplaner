---
status: done
priority: 2
area: calendar sources, settings
branch: ics-read-back
created: 2026-11-26
closed: 2026-11-26
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The iCal import page and another tab's half-day times

## Problem

Half-day times that another tab sets reach this tab, and the iCal import page shows them in its fields. Its groups can still come from a read with the old times, so the fields, the "Ganzer Tag" line and what "Hinzufügen" adds disagree:

1. **A pick under way:** tab 1 opens Kalenderquellen and picks an `.ics` file; before the answer, tab 2 sets "Nachmittag bis" to 17:30 in Einstellungen. The page shows 17:30 in its fields and its line, but the groups come from the read with 16:30. The page's effect that reads again is mounted only while the page shows, and the fields before and after are equal, so it doesn't read again.
2. **"Weitere Quelle aus …":** after an add the list shows; tab 2 changes the times; tab 1 presses "Weitere Quelle aus „Kita.ics“…". The page shows the new times over the kept read with the old ones, without a new read.
3. **A field with an error:** the user empties "Vormittag bis", then another tab sets new times. There is no new read, and the "Ganzer Tag" line names the new times while the groups stay those of the old ones.

The reference (`docs/dev/en/reference/calendar-sources.md`, "Half-day times": "Times that another tab sets show in the fields and the file is read again with them") is false in these cases.

## Context

- `src/ui/plan/sources/ics-page.svelte.ts` (`#pick`, `#enter`, `halvesChanged`, `fullDayLine`), `src/ui/plan/sources/IcsPage.svelte` (the effect), `src/ui/plan/sources/SourcesDialog.svelte` (which mounts the page).
- Before other tabs' half-day times reached this tab, none of this could happen: both dialogs are modal.

## Acceptance criteria

- The page reads again when the times of its kept read differ from the times that apply, on entering the page and after a pick under way.
- With a field in error, the line says which times apply until the fields are valid, as the settings dialog does.
- DOM tests for the three cases.

## Notes

The plan that reads restlos's own calendar files back changes the same page and takes this first.
