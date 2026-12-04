---
status: open
priority: 2
area: UI, accessibility
branch:
created: 2026-11-24
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Dialogs at 200 % text on a phone's width

## Problem

With a root font size of 32px at 375 and 320 px, dialogs scroll sideways and cut texts. Sizes are the content's scroll width and its width in view.

- **Plan settings:** 672 px in 309 px at 375 px and in 254 px at 320 px, in German and English. In German the heading "Planeinstellungen" takes 393 px and is cut at both widths.
- **Settings dialog, controls:**
  - German: 336 px in 309 px at 375 px and in 254 px at 320 px, with and without a half-day error. The checkbox label "Kalenderwochen" and the heading "Halbtagszeiten" are the widest. The button row and "Standardzeiten" are wider than the content's column (257 and 277 px in 245 px at 375 px).
  - German at 320 px, also: the headings "Einstellungen" (305 px in 254 px) and "Einstellungen sichern", "Automatisch", the label of the shortcuts, "Exportieren" and the half-day error reach past the column or the dialog's edge.
  - English: no sideways scroll at 375 px. At 320 px it is 283 px in 254 px with a half-day error, because of "Default times"; without an error there is none.
- **Settings dialog, heading:** in firefox-esr 153.5.1 at 375 px, "Einstellungen" also loses its last letter.
- **Settings dialog, import page:** no sideways scroll of the content. In German at 320 px "Übernehmen" sticks out of the dialog's left edge by 27 px, and the heading "Einstellungen" is cut.
- **Settings dialog, confirmation page** of the recovery copies, German at 320x800, WebKit: when it opens, its text is wholly out of view. The heading takes four lines (177 to 417 px), the text starts at 449 px, below the fold; only the heading and the two buttons show, with the focus on "Abbrechen". "Abbrechen" sticks out of the content's column to the left. At 375 px the first line or two of the text show. Chromium and Firefox weren't measured.
- **Settings dialog, import page with the warning** that the copies are deleted ("Übernehmen und Kopien löschen"), German, WebKit: the warning is out of view in the same way.
- **Open dialog, page for a copy:** in German and English at 375 and 320 px the file's name in the heading is cut, and at 800 px high the buttons leave two or three lines of text in view (`e2e/restore.spec.ts`). At 667 px high, with a copy with changes, German shows none of the text at both widths: only the cut heading and the three buttons are in view, with the focus on "Änderungen wiederherstellen", so nobody can see what the choice is. English shows one line at 375 px (WebKit). At 320 px, in German, the primary button reaches past the dialog's end (620 px in 565 px, Chromium), and "Abbrechen" sticks out to the left. Seen in Chromium (320 px), Firefox (both) and WebKit (375 px), in screenshots of 2026-11-25.
- **More menu**, German at 375 and 320 px, 800 px high: it is 1034 px tall and doesn't scroll. By keyboard "Einstellungen…" takes the focus out of view, at 945 to 1017 px in Chromium and 1445 to 1517 px in Firefox; WebKit scrolls it into view.
- **Dialog of the calendar file** (`src/ui/export/IcsDialog.svelte`), Chromium, 2026-11-25: in German its heading "Als Kalenderdatei exportieren" is cut at 320 px and reaches the edge at 375 px, and at 320 px "Schließen" sticks out of the content's column to the left. After an export at 800 px high the live line leaves almost nothing of the content in view. Nothing in the content scrolls sideways. The More menu has one more button since, so it is taller than measured above. In firefox-esr 153.5.1 at 320x600 with the 32px root, 2026-11-26: after an export the primary button "Exportieren" is cut by the dialog's end, the heading loses its last letters ("Kalenderd…", "exportiere…"), and the content has no room left. At 800 px high both buttons are in view in Playwright's three browsers.
- **More menu at the normal text size,** German, 320x800: the mode switch reaches past the menu's end, and the menu is almost as high as the window. It is a popover there only with a fine pointer.
- **Kalenderquellen dialog** (`src/ui/plan/sources/SourcesDialog.svelte`), 2026-11-26, in Playwright's three browsers and firefox-esr 153.5.1, German and English, light and dark, at 375 and 320 px. The page itself doesn't scroll sideways, but the dialog cuts at its right edge:
  - the refusals `notOwnIcs` ("„…“ ist kein Urlaubsexport von restlos …") and `brokenOwnIcs` ("„…“ ist ein Urlaubsexport von restlos, aber …");
  - the button "Urlaub aus anderem Plan…", 457 px wide in a dialog of 311 px;
  - the refusal's button ("Als iCal-Datei hinzufügen…", then named "Aus iCal-Datei…");
  - in German, the note on the iCal page that a file is a leave export of restlos (`sources.ics.ownExport`) and that page's heading;
  - in German at 320 px, "Hinzufügen" and the notice of changed events on the page for another plan's leave.
  - the export page ("Als .ics exportieren…"), firefox-esr 153.5.1 with a 32 px root, 2026-11-26: at 375 px the select "Zeitzone für Termine mit Uhrzeit" is 384 px wide, wider than the dialog, so its right edge and arrow are cut, and "Monat" breaks inside the word; at 320 px the dialog's content scrolls sideways (359 px in 242 px), "Exportieren" sticks out 14 px past the dialog's left edge, and the title shows only "Kalenderqu". The page itself doesn't scroll sideways, and every control is reachable by Tab.
- **Start screen:** in German at 320 px its stack takes 280 px in 256 px.

At 1280 px all is fine.

## Context

- Measured on 2026-11-24 in Playwright's Chromium, Firefox and WebKit, with `document.documentElement.style.fontSize = "32px"`; the three agree on the sizes above.
- WCAG 2.2, 1.4.4 (Resize Text) and 1.4.10 (Reflow).
- `src/ui/controls/Dialog.svelte` (heading, content, actions), `src/ui/controls/Checkbox.svelte`, `src/ui/settings/SettingsDialog.svelte`, `src/ui/half-days/HalfDayTimes.svelte`. In the settings dialog the half-day fields already change to one column, and the footer's messages are at most 25dvh high (`e2e/settings-dialog.spec.ts`).
- The other dialogs weren't measured.

## Acceptance criteria

- [ ] With a root font size of 32px at 375 px, no dialog scrolls sideways and no text is cut, in German and English.
- [ ] The confirmation page, the import warning and the page for a copy show their text when they open, and every entry of the More menu can be brought into view by keyboard and pointer.
- [ ] A test covers it for every dialog and the More menu.

## Notes

Options: let long words break (`overflow-wrap: anywhere`, or `hyphens: auto` with the page's language), let the actions' buttons shrink, and cap the headings' size at narrow widths.

- **Settings dialog, "Farbschema"**, German at 375x800 with the 32px root, Chromium and Firefox, light and dark, 2026-12-04: no sideways scroll, but the description of "Farbenblind-freundlich" breaks "unterscheidbar" inside the word without a hyphen, as "unterscheidba" / "r bleiben.". The description column is about 190 px wide, and the settings dialog's `overflow-wrap: anywhere` breaks a long German word at any letter. `hyphens: auto` with `lang` set would break it at a syllable where the browser has a German dictionary.

In the settings dialog's footer, a message without the focus that is higher than 25dvh can be scrolled by keys only in browsers that make a scrolling box focusable: Chromium and Firefox do, WebKit doesn't.
