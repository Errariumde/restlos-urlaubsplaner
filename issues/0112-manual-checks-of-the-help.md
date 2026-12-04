---
status: waiting
priority: 3
area: help, accessibility, browsers
branch:
created: 2026-11-28
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Manual checks of the help

## Problem

These things in the help dialog need a person: automation can't hear what Orca or VoiceOver says, has no Android phone and doesn't look at the dev server's overlay. The Orca checks run in firefox-esr with a new profile and the UI in German, from the start screen of the built file (`npm run build`, then `dist/restlos-urlaubsplaner.html`), unless a step says otherwise. "Wide" means a window of about 1280 px at the default text size, where the toolbar shows "Als eigene Datei speichern" and "Hilfe" as text buttons.

- **Orca on opening the help:** press "Hilfe". Does Orca read the dialog, named "Hilfe", and then the heading "Inhalt", level 2? The focus moves twice on opening: the dialog first focuses its first button that can act, "Schließen", and then the page's title. Does Orca read "Schließen" before "Inhalt", or cut it off? Reading "Inhalt" last is required; a "Schließen" read in full in between is a finding to note here.
- **Orca after "Zurück" to a page left by "Inhalt":** in the help, follow „Tastenkürzel“, scroll to the end of the topic with the arrow keys, press Tab until the focus is on "Inhalt" and press Enter, then go to "Zurück" and press Enter. Does Orca read the button "Inhalt" once the topic shows again, and is the topic at the place it was scrolled to? Nothing announces the change of page there, only the button: say here whether that is enough to know where one is.
- **Orca with `?` in browse mode and in focus mode:** close the help. On the start screen in browse mode (Orca+A switches), press `?`. Does the help open? Close it, switch to focus mode and press `?` again. Then press "Beispiel ansehen", move the focus to a day of the calendar grid (Tab until a day has it) and press `?` in focus mode, and then in browse mode if Orca lets the grid stay in it. Write each result here. The results decide the sentence "may not pass the help's key to the page" in the topic `keyboard-shortcuts` (`docs/user/en/reference/keyboard-shortcuts.md`, `docs/user/de/reference/keyboard-shortcuts.md`) and the "Screen readers" item of `docs/dev/en/reference/help.md`, "The key `?`": keep it, make it "doesn't pass", or drop it.
- **Orca and the keys on text buttons:** a text button that a key presses has the key as its hover title and in `aria-keyshortcuts`, and the title becomes its description. On the start screen, press Tab until the focus is on "Hilfe". Does Orca read "Hilfe", "Schaltfläche" and the key "?" ("Fragezeichen") only once? Then, in a wide window, press "Beispiel ansehen" and press Tab until the focus is on "Als eigene Datei speichern". Does Orca read the button and "Strg+S" only once? Go on to the toolbar's "Hilfe": is "?" read only once? A key read twice, once as the description and once as the shortcut, is a finding.
- **Orca on the tutorial from the start screen:** on the start screen, press Tab until the focus is on "Neu hier? Erste Schritte", the button with the link look under the three ways. What does Orca read on it: its text, its role, anything more? Press Enter. Does Orca read the dialog "Hilfe" and then the tutorial's title "Dein erster Plan", heading level 2? Read the first step, "Einen Plan anlegen", in browse mode, then press Escape: is the focus on "Neu hier? Erste Schritte" again? Press Tab until the focus is on "Neuer Plan", press Enter and follow the step's four items with Orca. Can each label the step names be found where the focus is, and does the main screen show the plan's calendar once the dialog closes? Write what Orca reads on the button and on the title here, and each label that couldn't be found.
- **VoiceOver and Safari with the help over another dialog:** on a Mac, in Safari with VoiceOver on, open the example, then "Plan" → "Planeinstellungen…", and press the dialog's "?" ("Hilfe zu „Planeinstellungen“"). Does VoiceOver read "Hilfe" and the topic's title "Planeinstellungen", and do VO+arrow keys stay inside the help, not in Plan settings below it? Close the help with Escape: is Plan settings still open, with the focus on its "?"?
- **Orca on the help over Plan settings:** in a wide window, press "Beispiel ansehen", then "Plan" → "Planeinstellungen…". Press Tab until the focus is on the dialog's "?" in its title row. Does Orca read "Hilfe zu „Planeinstellungen“" and "Schaltfläche"? Press Enter. Does Orca read the dialog "Hilfe" and then the heading "Planeinstellungen", level 2, and do the arrow keys in browse mode stay inside the help? Press Escape. Does Orca read "Hilfe zu „Planeinstellungen“" again, with Plan settings still open below it, and not the main screen?
- **The Android back gesture:** on an Android phone in Chrome, open the built file or the Pages version, press "Hilfe", follow „Tastenkürzel“, then make the back gesture. The whole help closes, not only the page, since Chromium sends the gesture to the top dialog as a close request; this is accepted for version 1. Does the help close in one gesture, with the focus on "Hilfe" and the page still the start screen? A gesture that leaves the page or closes nothing is a finding.
- **The dev server's error overlay for a broken help page:** run `npm run gallery` (the dev server lists the help plugin too) and open the address it prints. Add the line `<b>broken</b>` after the title of `docs/user/en/reference/privacy.md` and save. Does the error overlay show a message that names `docs/user/en/reference/privacy.md`, its line and raw HTML? Next to it, the overlay shows the stale sync hash of `docs/user/de/reference/privacy.md`, and it may show a twin difference between the two pages: the edit changed only the English page, so they are expected, not a finding. Remove the line again and save: does the overlay go and the page reload? Don't commit the broken page.

## Context

- The help: `docs/dev/en/reference/help.md`, "The dialog", "Entry points" and "The key `?`"; `src/ui/help/HelpDialog.svelte`, `src/ui/help/HelpBar.svelte`, `src/ui/controls/Dialog.svelte`.
- `e2e/help-guides.spec.ts` covers the tutorial's button on the start screen, its place in the Tab order and the focus back on it after Escape.
- `e2e/help.spec.ts` covers the focus, "Zurück", "Inhalt", "Weiterlesen", the key `?` and the phone width in Playwright's Chromium, Firefox and WebKit, and `e2e/help-dialogs.spec.ts` the "?" of each dialog and of the day detail, "Mehr dazu" and one Escape closing only the help. Playwright's Firefox is not the ESR.
- The steps of `npm run orca` don't cover the help. They aren't extended here: whoever does the checks follows the steps above.
- The check of the keys on text buttons moved here from issue 0087 (manual checks of the settings dialog), since it is about the "Hilfe" buttons and the toolbar.

## Acceptance criteria

- [ ] A person has done the six Orca checks, and the findings are fixed or have issues of their own.
- [ ] What Orca reads on "Neu hier? Erste Schritte" and on the tutorial's title is noted here, and the tutorial's first step, followed with Orca, ends on the main screen with the plan's calendar.
- [ ] The sentence on browse mode in the topic `keyboard-shortcuts` and in `docs/dev/en/reference/help.md` matches what Orca did.
- [ ] A person has done the VoiceOver and Safari check, and the result is noted here.
- [ ] A person has done the Android and dev server checks, and the results are noted here.

## Notes

Recommendation: do the Orca checks in one sitting with issue 0087 (manual checks of the settings dialog). All the checks can be done now: every dialog has its "?".

The Firefox ESR's Escape on two stacked dialogs needs no person: automation covered it on Firefox 153.5.1esr, headless through WebDriver BiDi, on the built file with the UI in German. It opened the example, "Plan" → "Planeinstellungen…" and the dialog's "?", by pointer clicks. The first Escape closed only the help: Plan settings stayed open, with the focus on its "?". The second Escape closed Plan settings. A later ESR version that changes how Escape closes dialogs is worth the same check again.
