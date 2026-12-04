---
status: waiting
priority: 2
area: day detail, dialogs, accessibility
branch:
created: 2026-11-30
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Firefox ESR check of the note and required work dialogs over the day detail

## Problem

The note dialog and the required work dialog are modal dialogs over the day detail's bottom sheet, which stays open behind them, or in place of its popover, which hides while the dialog is open and shows again when it closes (`docs/dev/en/reference/day-detail.md`, "Note and required work by hand"). The e2e tests (`e2e/notes-detail.spec.ts`) check Escape and the focus in Playwright's Chromium, Firefox and WebKit, but Playwright's Firefox is not the Firefox ESR, and no other part of the app hides a popover for a dialog and shows it again. A person has to check it in `firefox-esr` from the dev shell.

## Context

Steps, in `firefox-esr` with the built app (`npm run build`, then open `dist/restlos-urlaubsplaner.html`), German UI, window about 1280 px wide:

1. "Beispiel ansehen". Right-click 3 May 2027. The popover "Details für Montag, 3. Mai 2027" opens.
2. Press Tab until "Notiz hinzufügen…" has the focus, then Enter. Expected: the dialog "Notiz für Montag, 3. Mai 2027" opens, the popover hides; the field "Notiz" has the focus.
3. Type "Test", press Escape once. Expected: only the dialog closes; the popover shows again next to 3 May; "Notiz hinzufügen…" has the focus with its focus ring.
4. Enter again. Expected: the field shows "Test" and "Nicht gespeicherter Entwurf wiederhergestellt.". Press Escape twice quickly. Expected: the first press closes the dialog; the second closes the popover and the focus goes to the cell of 3 May.
5. Open the popover again, "Notiz hinzufügen…", type "Test", click "Speichern". Expected: the dialog closes, the popover shows "Test" under the date, "Notiz bearbeiten…" has the focus, the hint line says "Notiz am 3. Mai gespeichert.".
6. "Soll ändern…". Expected: the checked radio "Wie berechnet (1 Tag)" has the focus. Press `?`: the help opens over the dialog; Escape closes the help and the focus is on the dialog's "?". Escape again: only the dialog closes, the popover shows again, the focus is on "Soll ändern…".
7. Repeat 2 to 6 at a calendar area narrower than 32.5rem, such as a window about 375 px wide (the detail is then a bottom sheet), and check that the result shows in the sheet's line below its content.
8. With Orca on (`npm run orca` prints the general steps): after step 5, is "Notiz am 3. Mai gespeichert." read after the dialog closed? In step 4, is "Nicht gespeicherter Entwurf wiederhergestellt." read with the field?

## Acceptance criteria

- Each expected result above holds in the Firefox ESR, or a new issue describes what differs.

## Notes

- The Firefox ESR turns a second Escape without a click or key in between into a forced close of the dialog (fixed for the owner in issue 0107, a forced close of a dialog asks its owner twice); step 4 checks that it doesn't close the detail with the dialog.
