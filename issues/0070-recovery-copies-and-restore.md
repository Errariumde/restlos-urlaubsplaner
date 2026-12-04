---
status: open
priority: 2
area: file operations, start screen, settings
branch:
created: 2026-11-22
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Recovery copies and restore

## Problem

A plan with unsaved changes lives only in the tab. When the tab closes or the browser crashes, the changes are gone. The spec plans recovery copies in IndexedDB and a restore page at start, with a setting to turn the copies off (`docs/SPEC.md`, "File operations (editor behavior)", the Restore bullet, and "What is stored where"). None of it is built.

## Context

- The New command already follows a rule the recovery copies must keep: "Don't save" before New discards nothing until Create accepts the new plan. Cancel or Escape in the New dialog keeps the plan on screen as it was, with its changes, and the next New asks again (`docs/dev/en/reference/file-operations.md`, "New").
- The spec's planned Restore bullet and its storage table say that the app's own "Don't save" deletes the recovery copy. Before New, that would delete the copy of a plan that is still on screen with its changes.
- The start screen offers "Neuer Plan", "Datei öffnen" and "Beispiel ansehen" (`docs/dev/en/reference/start-screen.md`). Restore belongs next to New there.

## Acceptance criteria

- [ ] A plan with unsaved changes keeps a recovery copy in IndexedDB, written after each change, as the spec's Restore bullet describes.
- [ ] Saving deletes the copy. "Don't save" deletes it only when the action it was asked for has replaced the plan: for New, when Create accepts the new plan; Cancel in New keeps the copy. A unit or e2e test covers Don't save, then Cancel in New.
- [ ] At start, copies of plans that no tab holds are offered for restore next to "Neuer Plan" on the start screen.
- [ ] The device setting "Recovery copies: off" writes no copies and shows no restore offer.
- [ ] The spec's Restore bullet moves into the reference pages, with the "Don't save" rule above.

## Notes

- Planned as one work package with the device settings, after the calendar sources package.
