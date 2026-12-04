---
status: done
priority: 2
area: file operations, start screen, settings
branch: wp-settings-recovery
created: 2026-11-22
closed: 2026-11-25
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Recovery copies and restore

## Problem

A plan with unsaved changes lived only in the tab. When the tab closed or the browser crashed, the changes were gone. The copies in IndexedDB and the setting that turns them off are built (`docs/dev/en/reference/file-operations.md`, "Recovery copies"; `docs/dev/en/reference/settings.md`, "Recovery"). The start screen lists, restores and discards them (`docs/dev/en/reference/start-screen.md`, "Recovery copies"). A file's open offers a copy of its plan (`docs/dev/en/reference/file-operations.md`, "The page for a copy").

## Context

- The New command already follows a rule the recovery copies must keep: "Don't save" before New discards nothing until Create accepts the new plan. Cancel or Escape in the New dialog keeps the plan on screen as it was, with its changes, and the next New asks again (`docs/dev/en/reference/file-operations.md`, "New").
- "Don't save" deletes the recovery copy only once the plan is replaced or closed, so before New it keeps the copy of a plan that is still on screen with its changes. After a download it goes back to the downloaded text (`docs/dev/en/reference/file-operations.md`, "Recovery copies").
- The start screen offers "Neuer Plan", "Datei öffnen" and "Beispiel ansehen" (`docs/dev/en/reference/start-screen.md`). The copies are above its buttons.

## Acceptance criteria

- [x] A plan with unsaved changes keeps a recovery copy in IndexedDB, written after each change.
- [x] Saving through a handle deletes the copy. A download keeps one with the downloaded text, until the downloaded file is opened. "Don't save" deletes it, or after a download goes back to the downloaded text, only when the action it was asked for has replaced the plan: for New, when Create accepts the new plan; Cancel in New keeps the copy. A unit or e2e test covers Don't save, then Cancel in New.
- [x] At start, copies of plans that no tab holds are offered for restore on the start screen, above its buttons.
- [x] The device setting "Recovery copies: off" deletes the copies and writes none.
- [x] With it off, there is no restore offer.
- [x] The writing and deleting of the copies is in the reference pages, with the "Don't save" rule above.
- [x] The rest of the spec's Restore bullet, the list and the restore, moves into the reference pages.

## Notes

- The checks that need a person are issue 0093 (manual checks of the recovery copies).
- Planned as one work package with the device settings, after the calendar sources package.
