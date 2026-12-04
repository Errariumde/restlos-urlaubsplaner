---
status: done
priority:
area: ui, accessibility
branch: wp-help
created: 2026-11-07
closed: 2026-11-28
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Off switch for single-letter shortcuts

## Problem

V (switch view), W (align by weekday) and K (calendar weeks) work from anywhere on the main screen except in fields that take text input and while a bottom sheet is open: with nothing focused, and with the focus on a toolbar button. WCAG 2.1.4 (Character Key Shortcuts) asks that shortcuts of a single printable key can be turned off or remapped, unless they work only while a component has the focus. Speech input users, for example, can trigger them by accident when a spoken word starts with one of these letters. The help key `?` from the spec's shortcut table will be one more.

## Context

- `src/ui/state/keys.ts` (`shortcut`) and the key handler in `src/ui/screens/MainScreen.svelte`, which skips fields that take text input (`takesText`: text fields, select elements and editable content) and does nothing while a bottom sheet is open.
- `docs/dev/en/reference/keyboard-shortcuts.md`, "Views" (V, W and K).
- `docs/dev/en/reference/keyboard-shortcuts.md`, "Help" (the key `?`), and `docs/dev/en/reference/files.md`, "What is stored where" (device settings).
- Kept global on purpose: they only change the display, never the plan, and they work wherever the user is on the main screen.

## Acceptance criteria

- [x] The device settings have a switch "Single-letter shortcuts" (on by default), stored and exported like the other device settings.
- [x] With it off, V, W, K and `?` do nothing; Ctrl and Cmd shortcuts and the keys inside the calendar (Space, H, Delete, arrows) still work.
- [x] The help's shortcut overview mentions the switch.
- [x] An e2e test turns it off and checks that V changes nothing.

## Notes

Decided on 2026-11-07, when the UI was reviewed: keep the keys global and add the switch with the device settings, rather than limiting them to the calendar's focus.

The switch is now "Tastenkürzel mit einer Taste" ("Single-key shortcuts"). With it off, `?` does nothing either, and the "Hilfe" buttons still open the help (`docs/dev/en/reference/keyboard-shortcuts.md`, "Help"; `e2e/help.spec.ts`). The help topic `keyboard-shortcuts` lists every key from the shortcut table and has a section on the switch, which names the keys it turns off and the keys that stay (`docs/user/en/reference/keyboard-shortcuts.md`, "Single-key shortcuts").
