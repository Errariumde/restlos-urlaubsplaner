---
status: open
priority: 3
area: UI, controls
branch:
created: 2026-11-21
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar controls without the button look

## Problem

`docs/dev/en/explanation/ui-principles.md` states "Nothing that doesn't look like a button is one, and no control shows only on hover". Three controls in the calendar area are buttons without the shared look of `src/ui/controls/control.css` (border, raised fill, bottom edge):

- The week numbers (`src/ui/calendar/WeekNumber.svelte`): a small bold number on the weekend fill, no border; the border ring and the raised fill appear only on hover.
- The switches of the leave bar in the day detail (`src/ui/calendar/LeaveBar.svelte`).
- The rows of the problems list in the allowance panel, which look like links (`src/ui/allowance/AllowancePanel.svelte`).

`docs/dev/en/reference/controls.md` states their looks as they are built. No control shows only on hover: each is visible without it. But the week numbers in particular don't look like buttons until the pointer is on them, which fits the first half of the principle only loosely.

## Context

Found while giving the UI principles a binding place in reference, at the end of the work package that moved the spec's UI sections into reference pages.

## Acceptance criteria

- [ ] Either the principle names these calendar controls as its exceptions, with the reason (for example the room in a calendar cell), or the controls get a look that reads as a control without hover.
- [ ] `docs/dev/en/reference/controls.md` and `docs/dev/en/explanation/ui-principles.md` agree with the result.

## Notes

- Options: (a) narrow the principle to the controls outside the calendar grid and the panels, and state why the week numbers, the leave bar's switches and the problem rows look different; (b) give the week numbers a thin border at rest, which costs room in the narrow tiles and columns; (c) leave both and accept the loose fit.
- Recommendation: (a). The leave bar's switches and the problem rows already read as controls (segments and links); only the week numbers are in doubt, and a border at rest would crowd the narrow week column that the screen sizes allow.
