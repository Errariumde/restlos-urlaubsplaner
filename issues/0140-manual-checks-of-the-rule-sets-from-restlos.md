---
status: waiting
priority: 2
area: New dialog, accessibility
branch:
created: 2026-12-02
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Manual checks of the rule sets from restlos

## Problem

These things on the list of the rule sets from restlos in the New dialog need a person: automation can't hear what Orca says and has no phone. The Orca checks run in firefox-esr with a new profile and the UI in German, from the start screen of the built file (`npm run build`, then `dist/restlos-urlaubsplaner.html`). `npm run orca` prints the general procedure (starting Orca, the log, browse and focus mode); whoever does the checks follows the steps below for this page.

- **Orca on opening the list:** press "Neuer Plan", then "Regelwerk von restlos". Does Orca read the heading "Welches Regelwerk passt zu dir?" and the warning "Prüfe das Regelwerk an deinem eigenen Arbeitsvertrag und Tarifvertrag. Es gibt keine Gewähr, dass es stimmt, vollständig oder aktuell ist."?
- **Orca on the group:** press Tab until the focus is on the first radio, "Banken (…)", then press the down arrow through the group. Does Orca read each rule set's name with its line "Zuletzt geprüft am …" (for "Metall- und Elektroindustrie Baden-Württemberg (MTV 2024)" with "· Gilt in Baden-Württemberg"), and nothing of the details below the list? Details read on every arrow press are a finding.
- **Orca on the error:** press Zurück, then "Regelwerk von restlos" again, so that nothing is chosen, and press "Weiter". Does Orca read the error "Wähle ein Regelwerk." with the first radio, which has the focus?
- **Orca on the sources:** choose a rule set with the arrow keys and press Tab. Does the focus reach the first source link of the details, and does Orca read its title with "(Webseite, öffnet einen neuen Tab)"?
- **A phone:** on a phone (a narrow touch screen) in its browser, open the built file or the Pages version, press "Neuer Plan", then "Regelwerk von restlos". Choose a rule set by touch: does the view scroll so that the details' heading, the rule set's name, shows? Then go back to the ways, open the list again and press "Weiter" without a choice: does the error "Wähle ein Regelwerk." show in view?

## Context

- The list page: `docs/dev/en/reference/new-plan.md`, "Rule sets from restlos"; `src/ui/files/new/BundledPage.svelte`.
- `e2e/new-bundled.spec.ts` covers the names and their checked lines as accessible names and descriptions, the details after a choice, the scroll to the details' heading after a click and none after the arrow keys, the error and its focus, also at 375 × 740, the source links, Back, Create and a failed open, in Playwright's Chromium, Firefox and WebKit. It runs axe on the list at 320 and 1280 px, light and dark. Playwright's Firefox is not the ESR, and touch input isn't covered.

## Acceptance criteria

- [ ] A person has done the four Orca checks, and the findings are fixed or have issues of their own.
- [ ] A person has done the phone check, and the result is noted here.

## Notes

Recommendation: do the Orca checks in one sitting with issue 0112 (manual checks of the help).
