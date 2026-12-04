---
status: waiting
priority: 2
area: ui, accessibility
branch:
created: 2026-12-03
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Manual checks of the colour schemes

## Problem

These things of the colour schemes need a person: Playwright only emulates forced colours, with its own system colours, and a real Windows contrast theme or Firefox's contrast control picks other ones. The checks run in a real Windows contrast theme, once light (for example "Desert") and once dark (for example "Night sky"), or in Firefox: Settings → General → "Website contrast", set "Override colors" to "Custom", press "Manage Colors…" and set "Text" to black and "Background" to white for the light pass, then "Text" to white and "Background" to black for the dark pass (the labels as in Firefox ESR 153 in English). Open the built file (`npm run build`, then `dist/restlos-urlaubsplaner.html`) with the UI in German and press "Beispiel ansehen" ("View example") on the start screen.

- **The day types:** in the month tiles, look at January 2027. Do the weekends (2 and 3 January) show a thin diagonal hatch, New Year's Day (1 January) dots, and a working day such as 11 January (a Monday) a plain cell? Is each day number readable on its backplate?
- **The half working day:** go to December 2027 and look at 24 December. Does its work block stay plain and its free part show the weekend's hatch? Is the day number readable?
- **Leave stays the strongest mark:** do the planned days of the example (such as the stretch in August 2027, or 7 and 8 January next to the weekend) stand out in the highlight colour more than any hatch or dots, with their day numbers in the highlight's text colour?
- **The allowance bar:** press "Plan" → "Planeinstellungen…" ("Plan settings…"), set the allowance under "Zeitraum und Kontingent" ("Period and allowance") to 5 days and press "Übernehmen" ("Apply"), so that the warning line "… Tage über dem Kontingent" ("… days over the allowance") shows below the bar. Does the bar show the planned share in the highlight colour, the part over the allowance as a hatch in the text colour, the tick at the allowance's end and the bar's edge?
- **The lanes and the "+":** save these lines as `probe.ics`:

  ```text
  BEGIN:VCALENDAR
  VERSION:2.0
  PRODID:-//restlos//manual-check//EN
  BEGIN:VEVENT
  UID:probe-1
  DTSTAMP:20261203T000000Z
  DTSTART;VALUE=DATE:20270916
  DTEND;VALUE=DATE:20270917
  SUMMARY:Probe
  END:VEVENT
  END:VCALENDAR
  ```

  Press "Plan" → "Kalenderquellen…" ("Calendar sources…"), then "Aus iCal-Datei…" ("From an iCal file…"), pick `probe.ics` in the file dialog, choose "Nur anzeigen" ("Show only") and press "Hinzufügen" ("Add"). Do this three times, picking `probe.ics` in the file dialog each time. From the second time on, the dialog says "„Probe“ enthält vielleicht schon Termine aus dieser Datei." ("“Probe” may already hold events from this file."): that note doesn't block adding and isn't a finding.

  A lane's line style comes from its source's place in the list, cycling solid, dashed, dotted. The example already has "Projektphase" (first, solid) and "Urlaub 2026" (second, dashed, only on 4 and 5 January 2027), so the three "Probe" sources are dotted, solid and dashed. On 16 September 2027 the cell then shows "Projektphase" solid in the first lane, the first "Probe" dotted in the second and the second "Probe" solid in the third; the third "Probe" makes the "+".

  - In the month tiles: does 16 September 2027 show these three lanes in the text colour, and a "+" in its top corner at the inline end? Do 4 and 5 January 2027 show the dashed lane of "Urlaub 2026"?
  - In the month columns (the toolbar's "Ansicht" ("View") group, button "Spalten" ("Columns")): does 16 September 2027 show the three lanes at the cell's inline end and the "+" clear of them? The "+" stands on a square of the background colour that covers the top of the first two lanes: do their line styles still read below it?
  - Do the legend's calendar lines keep their line styles: "Projektphase" solid, "Urlaub 2026" dashed, the first "Probe" dotted?
- **The legend:** do the legend's swatches for weekend, holiday and half working day show the same patterns as the cells? (The example has no paid closure, so its legend has no swatch for it.)

- **The hint under forced colours:** with "Hoher Kontrast" chosen, press "Datei" ("File") → "Einstellungen…" ("Settings…") while the contrast theme is on. Below the scheme's group, after "Gilt hell und dunkel." ("Applies in light and dark mode."), a second line says "Dein System-Kontrastdesign ersetzt gerade diese Farben." ("Your system's contrast theme replaces these colors right now."). It has the same look as the line above it, with no icon or frame. Does it stand out enough to be read as the reason why choosing a scheme changes nothing? If not, it could take the look of the dialog's storage notice, a framed line with an icon.

### The built-in colour schemes

These checks need no contrast theme: turn it off, or leave Firefox's "Website contrast" at "Automatic". Open the built file and the example as above. Choose a scheme with "Datei" ("File") → "Einstellungen…" ("Settings…"), group "Farbschema" ("Color scheme") under "Anzeige" ("Display"), and the mode with "Hell", "Dunkel" ("Light", "Dark") in the group "Darstellung" ("Color mode") above it.

- **Orca reads the group:** in the Firefox ESR with Orca on, open the settings dialog and press Tab until the focus is on a radio of "Farbschema". Does Orca say the group's name "Farbschema", the radio's name, such as "Standard", its description, such as "Ruhige Farben mit hellen Flächen für die Tagesarten.", and the group's hint "Gilt hell und dunkel."? Press the down arrow twice. Does Orca say "Hoher Kontrast" and then "Farbenblind-freundlich", each with its description, and does the app behind the dialog change its colours at each press? Press Tab once: does Orca say "Mehr dazu: Farbschema", a button?
- **"Hoher Kontrast" on a real screen:** choose "Hoher Kontrast", close the dialog and look at January 2027 in the month tiles, once in "Hell" and once in "Dunkel". Do the weekends show a dark hatch, the holidays (1 and 6 January) dots, and the working days a plain white or black cell? Do the planned leave days (7 and 8 January) stand out as solid blue more than any pattern? Move the focus to 11 January with the arrow keys and press Shift+Right: is the selection ring clear on both days, 11 and 12 January? Press Escape to end the selection.
- **Digits over "Hoher Kontrast"'s hatch, for low vision:** in the same view, look at the day numbers of the weekends (2, 3, 9, 10, 16 and 17 January) and of the holidays (1 and 6 January). The digits are in the text colour with a 1 px outline in the surface colour, over the dark hatch or dots. Next to the plain digits of the working days they look like an outline font. Do they read well enough at a normal distance, in both modes? If not, the options are a heavier weight for those digits, or a hatch that leaves the corner with the number free.
- **"Farbenblind-freundlich" on a real screen:** choose "Farbenblind-freundlich" and look at January 2027 in both modes. Is planned leave a clear blue with white digits, the holidays a pale yellow, and is 27 December 2027, a day of mandatory leave, orange with dark digits? Is a source's lane, such as the one of "Projektphase" on 16 September 2027, told apart from leave?
- **A half day:** in each scheme and mode, move the focus to 12 January 2027 with the arrow keys and press H, so that it holds half a day of leave. Is its number as easy to read as the numbers of 11 and 13 January beside it? Press Ctrl+Z afterwards.
- **A printout of each scheme:** for each scheme, in "Dunkel", press "Datei" ("File") → "Drucken…" ("Print…"), choose "Jahresband (A4 quer)", press "Drucken…" and print to paper. Is the paper white with black text, nothing printed dark, and is planned leave a light blue share? Does "Hoher Kontrast" print its weekends and holidays as letters, not as a solid grey? Do the three printouts differ only in the colour of leave, mandatory leave and the calendar lines?

## Context

- What is built: `docs/dev/en/reference/accessibility.md`, "Forced colours"; `src/ui/calendar/DayCell.svelte`, `src/ui/allowance/Legend.svelte`, `src/ui/allowance/AllowanceBar.svelte`.
- `e2e/forced-colours.spec.ts` checks in Playwright's Chromium and Firefox, with the `forcedColors` emulation in light and dark, that the day types draw different patterns that don't use `Highlight`, that planned leave is `Highlight`, that the legend's swatches draw what the cells draw, that the "+" draws in `CanvasText`, that dashed and dotted lanes and legend lines draw in `CanvasText`, and that the allowance bar's planned share is `Highlight` and its overdraft, tick and edge `CanvasText`. WebKit forces no colours and skips them. The gallery's forced-colours images are issue 0147 (approve the forced-colours images of the day types).

## Acceptance criteria

- [ ] A person has done the checks of the contrast themes in a light and a dark contrast theme, and the findings are fixed or have issues of their own.
- [ ] A person has done the checks of the built-in colour schemes, with Orca, on a real screen in both modes and on paper, and the findings are fixed or have issues of their own.

## Notes

Recommendation: do the checks in one sitting, light first, then dark; a screenshot of January and of the allowance bar in each helps if something looks wrong.
