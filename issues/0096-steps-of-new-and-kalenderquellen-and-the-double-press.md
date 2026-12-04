---
status: open
priority: 3
area: New, calendar sources, controls
branch:
created: 2026-11-25
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The steps of New and Kalenderquellen and the double press

## Problem

The second press of a double one does nothing when a dialog opened or went on to another page (`docs/dev/en/reference/calendar-interaction.md`, "Double press"). `Dialog` knows the pages of the dialogs that pass it `page`. New and the Kalenderquellen dialog pass none, so a double press on "Weiter" in New can reach the next step's button, and on the last step but one it can create the plan before its last step was read. The same holds for the pages of Kalenderquellen.

## Context

- `src/ui/controls/Dialog.svelte` (`page`, `pageCounts`), `src/ui/controls/double-press.ts`.
- `page` also scrolls the content to its top, before the owner moves the focus. New and Kalenderquellen move their focus themselves.
- Seen by reading the code while the rule was extended to dialogs.

## Acceptance criteria

- [ ] A double press on a button that leads to another step of New or another page of Kalenderquellen doesn't press a button of that step or page. An e2e test covers it in the three engines.
- [ ] The focus and the scroll position on each step are as before.

## Notes

- Found at the end of the package that built the recovery copies (issue 0070, recovery copies and restore).
