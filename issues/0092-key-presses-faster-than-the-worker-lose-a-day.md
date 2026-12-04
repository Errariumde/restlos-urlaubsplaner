---
status: open
priority: 3
area: calendar, keyboard
branch:
created: 2026-11-24
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Key presses faster than the worker lose a day

## Problem

Focus a day, Space, focus the next day, Space, with no time in between: now and then a day stays unplanned. While a change is on its way to the worker the calendar ignores input (`applying`), and a press that comes then is lost without a word.

## Context

- Measured on 2026-11-24 with scripted presses, 40 days a run. At 0 ms spacing: Chromium lost 4 of 40 with the recovery copies off and 0 of 40 with them on (1 of 20 and 1 of 5 in two other runs with them on). WebKit lost 3 of 40 with them on and 1 of 40 with them off. At 20 ms WebKit lost 1 of 40 once, with them off. Firefox lost none. At 40 ms no browser lost any.
- It happens with the copies off too, so their writing isn't the cause. The copy always equals what is on screen.
- `src/ui/calendar/keyboard.svelte.ts`, `docs/dev/en/reference/file-operations.md` ("Save", "Input waits").

## Acceptance criteria

- [ ] A press during a running change is carried out after it, or the user is told that it did nothing.

## Notes

Hardly reachable by hand; assistive technology and key macros could.
