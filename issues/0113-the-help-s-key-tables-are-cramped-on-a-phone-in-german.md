---
status: open
priority: 3
area: help
branch:
created: 2026-11-28
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The help's key tables are cramped on a phone in German

## Problem

At 375 px window width, with the UI in German and the default text size, the first table of the topic `keyboard-shortcuts` ("Kalender") doesn't fit the help dialog. Its column "Taste" takes about two thirds of the width, since a key name such as „Pfeil nach rechts“ doesn't break inside its key box. The column "Aktion" keeps one or two words per line, and the table is wider than the dialog: its group scrolls sideways, and the ends of words such as „Monatsspalten“ sit outside the box until the reader scrolls. The tables "Ansichten", "Datei" and "Hilfe" fit. In English the same table fits, since „Right arrow“ is shorter.

The reference allows this: a wide table scrolls sideways in a focusable group (`docs/dev/en/reference/help.md`, "Rendering"). It is still hard to read on a phone.

## Context

- Seen in Playwright's Chromium at 375 × 800 px, light and dark, opening the help from the start screen and following „Tastenkürzel“.
- The table: `src/ui/help/HelpShortcuts.svelte` and `src/ui/help/HelpKeys.svelte`; the key names come from the shortcut table (`src/ui/state/shortcut-table.ts`) and the catalogs.
- `e2e/help.spec.ts`, "fits a phone and 200 % text", relies on this table overflowing at 200 % text to test the sideways scroll. A fix needs another overflowing table for that test, such as a long code block.

## Acceptance criteria

- [ ] At 375 px and the default text size, the German table "Kalender" fits the dialog, or its column "Aktion" is at least as wide as the column "Taste".
- [ ] At 200 % text, a table that doesn't fit still scrolls sideways in its focusable group.

## Notes

Options: let the arrow keys share one key box with arrows as their text and the full names as their accessible name; stack each row's keys above its action below a width in rem; allow a key name to break between its words.
