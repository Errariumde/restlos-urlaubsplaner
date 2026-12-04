---
status: waiting
priority: 3
area: settings, accessibility, browsers
branch:
created: 2026-11-24
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Manual checks of the settings dialog

## Problem

These things in the settings dialog need a person: automation can't hear what Orca says, can't work the native file picker, and has no phone. The Orca checks run in firefox-esr with a new profile, since one of them deletes what restlos stores there, with the UI in German, from the start screen, unless a step says otherwise. "A file" is an export of the dialog ("Exportieren") with other settings than those that apply.

- **Orca and the dialog's description:** press "Einstellungen…". Does Orca read the title "Einstellungen" and then, once, "Gilt auf diesem Gerät, nicht in der Plandatei. Änderungen gelten sofort."? Then take the storage away: in the browser's console of this page, run `indexedDB.open("urlaubsplaner", 99)`, reload and press "Einstellungen…" again. Does the paragraph "Eine neuere Version von restlos hat die Daten dieses Browsers angelegt. …" follow the intro, once? Afterwards run `indexedDB.deleteDatabase("urlaubsplaner")` and reload.
- **Orca and the import page's heading:** in the dialog, press "Importieren…" and pick a file. Once the picker closes, does Orca read "Einstellungen importieren" as a heading of level 3?
- **Orca and a refusal:** press "Importieren…" and pick a plan file (`.urlaub.json`). Once the native picker closes, does Orca read "Das ist keine Datei mit Einstellungen, sondern eine Plandatei oder ein Regelwerk. Öffne sie mit „Datei öffnen“."? It is an alert and takes the focus.
- **Orca and an import that changes the language:** press "EN", press "Export", press "DE", press "Importieren…" and pick that file, then press "Übernehmen". Does Orca read the title "Settings" and then "Settings imported."? Do the same the other way round: are "Einstellungen" and "Einstellungen importiert." read?
- **Orca and the spoken half-day sentence:** set "Vormittag bis" to 13:00 and press Shift+Tab until the focus is on "Tastenkürzel mit einer Taste". Does Orca read "Noch nicht alle Zeiten stimmen. Bis dahin gelten …", with all four times? The live region is there from the opening, and its text is clipped to 1 px.
- **Orca and the recovery copies' box:** with a plan open and one day changed, open the dialog and go with Tab to "Wiederherstellungskopien behalten". Does Orca read the name, "checked" and the hint "restlos behält Änderungen in diesem Browser, …", and not the line on Firefox? Press Space: does it read "Abbrechen", then "Wiederherstellungskopien löschen?" and the text "restlos hat in diesem Browser eine Wiederherstellungskopie. …", once? Press Escape: is the box read as checked? Press Space, then Tab and Enter on "Löschen und ausschalten": is the box read as not checked, and then "Wiederherstellungskopien gelöscht und ausgeschaltet."?
- **Orca and an import that deletes the copies:** turn the box on, change a day and import a file whose `recovery` is `false`. Does Orca read the warning as part of the description of "Übernehmen und Kopien löschen", and after the press the title and "Einstellungen importiert und Wiederherstellungskopien gelöscht."?
- **Orca and the box without storage:** with the storage taken away as in the first check, does Orca read the box as not checked and unavailable, with the paragraph on the storage? Does Space change nothing?
- **Orca and the keys on text buttons:** moved to issue 0112 (manual checks of the help), since it is about the "Hilfe" buttons and the toolbar.
- **Orca and nothing said twice:** in all of the steps above, and after "Exportieren" with and without an invalid half-day time, does Orca read each sentence only once? Two places to listen to: the refusal is an alert that also takes the focus, and the title or heading that takes the focus may be read together with the dialog's description.
- **The native file picker:** in firefox-esr and in Chromium, press "Importieren…" with Enter and cancel the picker with Escape, then with its cancel button. Is the dialog still open, and is the focus on "Importieren…"? Then pick a file: is the focus on "Einstellungen importieren"?
- **A phone:** on a touch screen about 375 px wide, open the dialog from the start screen and from "Mehr" with a plan. Change the mode, set a half-day time with the phone's time picker, press "Exportieren", press "Importieren…" and pick the file, and press "Übernehmen". Does everything fit the width, is each control easy to press, and is the pressed button in view after a message shows?

## Context

- The dialog: `docs/dev/en/reference/settings.md`; `src/ui/settings/SettingsDialog.svelte`, `src/ui/settings/ImportPage.svelte`, `src/ui/settings/RecoveryOffPage.svelte` and `src/ui/half-days/HalfDayTimes.svelte`.
- `e2e/settings-dialog.spec.ts` covers the focus, the roles, the texts of the live line and the widths in Playwright's Chromium, Firefox and WebKit.
- The steps of `npm run orca` don't cover this dialog. They aren't extended here: whoever does the checks follows the steps above.

## Acceptance criteria

- [ ] A person has done the nine Orca checks here, and the findings are fixed or have issues of their own.
- [ ] A person has cancelled and used the native file picker in firefox-esr and in Chromium, and the result is noted here.
- [ ] A person has used the dialog on a phone, and the result is noted here.

## Notes

Recommendation: do the checks in one sitting, together with issue 0085 (manual checks of the Kalenderquellen dialog). Typed times need no check here: in firefox-esr 153.5.1, in a window with the focus, typing 0730 into a time field of this dialog gave `change` at 07:00 and at 07:30. Adding the nine Orca checks to `npm run orca` afterwards is an option if they found something.
