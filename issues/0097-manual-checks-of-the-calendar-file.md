---
status: waiting
priority: 2
area: export, calendar file, accessibility
branch:
created: 2026-11-25
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Manual checks of the calendar file and the print

## Problem

These things need a person: automation has no accounts in calendar programs, can't hear what Orca says, and has no phone. No calendar program has read a file of restlos yet.

Export a plan ("Datei", then "Als Kalenderdatei exportieren…") with a full day, half a day, a run over a weekend with "Zusammenhängende Tage als ein Termin", and public holidays.

- **Imports:** import the file into a new calendar of Google Calendar, Outlook (classic and new), Apple Calendar, Thunderbird and Nextcloud.
  - Are all events there, on the right days, with the right times in the chosen zone, and with the title?
  - Does leave show as busy or out of office, and a holiday as free?
  - What happens on a second import of the same file, and of one with a moved day?
  - Does the advice of the dialog, to delete the calendar and create it anew, give the right result, also in Nextcloud, whose trash bin keeps the events of a deleted calendar?
- **The `X-RESTLOS` properties:** export the calendar from each program again. Does the file still have `X-RESTLOS-SPAN`, `X-RESTLOS-PLAN`, `X-RESTLOS-REVISION` and `X-RESTLOS-PERIOD`? Without them restlos can't read it back as leave from another plan.
- **A large file:** does Google Calendar refuse a file over 1 MB, and does it take one of 900 kB?
- **Orca,** in firefox-esr: does it read the dialog's title and intro once at the opening, the hints and errors of the fields, the preview with "Exportieren", and "Heruntergeladen als …" after each press, also the second one? Is the preview read when "Exportieren" moves the focus to it, in a plan without leave? Does `aria-busy` on the preview cause speech?
- **A source's file:** export a source from its row in "Kalenderquellen" ("Als .ics exportieren…"): one of Pflichturlaub with a half day, a yearly date ("24. Dezember") and a weekly range with an exception, and one of "Nur anzeigen".
  - In each program: are the yearly and the weekly series there with the exception left out, does a half day lie at the half-day times in the chosen zone, does each event have its entry's name, and does a mandatory day show as busy and a note as free?
  - Export it from each program again and read it with "Aus iCal-Datei…": does "Wie exportiert" still show, that is, are `X-RESTLOS-SOURCE` and `X-RESTLOS-TAKE` kept, and do the series still come back as series, also where a program rewrote `UNTIL` as `COUNT`?
  - Orca: is the count of events read after a change of the months, and "Heruntergeladen als …" after "Exportieren"?
- **A phone:** on a touch screen about 375 px wide, open the dialog from "Mehr", set a time with the phone's picker, and export. Does the phone offer to open the file in its calendar, and does that import it?

- **Printing:** print each of the three sheets (Urlaubsübersicht, Jahresband, Monatskacheln) from "Drucken…", and the sheet of each view with Ctrl+P, in Firefox ESR (firefox-esr from the dev shell), in Chromium or Chrome, and on a phone.
  - Does the preview show only the sheet, on A4 in the sheet's orientation, with nothing of the app and no dialog or backdrop? Does a second page of the overview repeat the table's head?
  - With the browser's headers and footers on, is the heading the first part of the title? Does "Als PDF speichern" ("Save as PDF") name the PDF after it?
  - Safari: does Cmd+P fire `beforeprint`? Without it, Cmd+P prints the app's screen there, and "Drucken…" is the way.
  - On paper: are the margins 10 mm, does nothing fall off the page's edge, and do the letters and frames read in black and white?
  - Orca: is "Blatt" read with its description, the count of periods after "Alle" and "Keine", and the alert when no period is ticked?

- **The Typst export:** in "Drucken…", open "Mit Typst als PDF" and download each sheet as "Eine Typst-Datei (.typ)" and as "Ein Typst-Projekt (.zip)".
  - Do Windows Explorer, macOS Finder and a Linux file manager (such as GNOME Files) open the store-only zip natively and unpack all its files, `images/` too when there are images?
  - Following only the steps under "So geht es weiter" for the single file, without help: can a person new to Typst sign in to typst.app, create an empty project, drag the file in, make it the main file with the eye icon and download the PDF?
  - On typst.app: does an empty project with the unpacked project's files and `plan.typ` as the main file compile?
  - Firefox ESR (firefox-esr from the dev shell), from `file://`: do both downloads arrive with their names, the `.typ` file as text and the zip whole?
  - Safari on macOS: does a download keep the space in its name ("Year band_2027.typ"), so that the command in step 3, which quotes the name, names the downloaded file? Playwright's WebKit writes "_" for the space, so the automated tests can't tell.
  - An own template: load the starter's template on the Vorlagen page ("Vorlagen…", "Vorlage laden…"), add a PNG to it, choose it under "Vorlage", and download it as "Eine Typst-Datei (.typ)". On typst.app, in an empty project with the file as the main file: does it fetch `@preview/based` and compile with the image? Does the unpacked "Als Projekt exportieren" zip compile there too, with `images/`?
  - Firefox ESR in a real window, dark scheme, 375 px wide: is there a white strip at the right edge of the dialog's scrolling content with the Typst part open? Headless Firefox ESR showed one, likely its light GTK scrollbar.

## Context

- The file and the dialog: `docs/dev/en/reference/calendar-file.md`; `src/export/ics/`, `src/ui/export/`. A source's export page: `docs/dev/en/reference/calendar-sources.md`, "Export"; `src/ui/plan/sources/ExportPage.svelte`.
- `e2e/ics-export.spec.ts` covers the dialog in Playwright's Chromium, Firefox and WebKit.
- Printing: `docs/dev/en/reference/print.md`; `src/ui/print/`. `e2e/print.spec.ts` checks the sheets under print media in the three engines, with `window.print` replaced, and Chromium's PDF; no engine shows its real print preview there.
- What the programs' documentation says about imports is in issue 0010 (iCal import and export of calendar sources).

## Acceptance criteria

- [ ] A person has imported the file into the five programs, and what each did is noted here. What is wrong has an issue of its own.
- [ ] It is noted which programs keep the `X-RESTLOS` properties.
- [ ] The Orca and the phone checks are done, and their findings are fixed or have issues of their own.
- [ ] The three sheets are printed from Firefox ESR, Chromium and a phone, Safari's Cmd+P is tried, and the margins are measured on paper.
- [ ] The zip is opened on Windows, macOS and Linux, a person has followed the single file's steps on typst.app, an unpacked project has compiled on typst.app, and both downloads have come from Firefox ESR; what failed has an issue of its own.
- [ ] An own template with an image has compiled on typst.app as the single file and as the unpacked project; what failed has an issue of its own.
- [ ] A download from Safari keeps the space in its name, so step 3's quoted command names the file; or an issue says what Safari writes.
- [ ] The dialog's right edge is looked at in a real Firefox ESR window, dark scheme, at 375 px; a white strip there has an issue of its own.

## Notes

Recommendation: start with Google Calendar and Thunderbird; the other programs need an account or a device of their own.
