---
status: open
priority: 2
area: calendar sources, UI
branch:
created: 2026-11-23
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Entry editing, a source's type change, and a source without a file

## Problem

The Kalenderquellen dialog adds a source only from a file, an `.ics` file or another plan's `.urlaub.json`, and after that changes only its name, colour, place in the list and visibility. Three things are missing:

- **Editing entries:** adding days to a source by clicking in the calendar, removing them, and changing an entry's share or part.
- **Changing a source's type after the import:** the entry fields differ per type (`required` for `holiday`, `take` for `mandatory` and `needed`, none for `info` and `paidClosure`), so today the user removes the source and imports the file again.
- **A source without a file:** a new, empty source the user fills by hand, for example a Kita closure nobody publishes as a calendar.

## Context

- `docs/dev/en/reference/calendar-sources.md` describes the dialog as built: its rows, the iCal import page and the page for leave from another plan.
- The entry fields per type: `docs/dev/en/reference/file-format.md`, "Types".
- The edit model in `src/engine/file/edit.ts` already refuses a source over the reader's limits (`sources`, `entries`, `except`, `sourceDays`) for the edits it has; new edits of entries go through the same checks.
- The calendar view stays the one plan editor: clicking days into a source belongs there, not in a second editor inside the dialog.

## Acceptance criteria

- Entries of a source can be added, removed and changed (share and part where the type has them), with undo, and an edit over the reader's limits is refused with a message.
- A source's type can be changed. Where the new type has entry fields the old one lacks, the user chooses their values; where it lacks fields the old one has, the dialog says what is dropped.
- A source can be created without a file and then filled by editing entries.
- A rule set never gets the personal types `otherPlan` and `needed`, as the file format requires.

## Notes

"Update source", the re-import with a preview of the differences, stays in issue 0010 (iCal import and export of calendar sources).
