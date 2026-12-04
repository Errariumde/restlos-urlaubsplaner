<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Rule sets from restlos: flow and UX review

Reviewed: `2026-12-01-bundled-rule-sets-design.md`, checked against the New reference, the user help `new-plan`, `WaysPage.svelte`, `RadioGroup.svelte` and the six files in `examples/rules/`.

## Findings from research

1. **No preset when the answer matters.** GOV.UK: a preset radio makes users miss the question and submit wrong answers. Content revealed under an option should be short, and screen readers don't reliably announce it. https://design-system.service.gov.uk/components/radios/ [opened]
2. **Warnings for real consequences, worded as one concrete sentence.** https://design-system.service.gov.uk/components/warning-text/ [opened]
3. **Boxes that stand apart get skipped.** Making content stand out often backfires. https://www.nngroup.com/articles/banner-blindness-old-and-new-findings/ [opened]
4. **A warning that looks the same every time stops being read.** Attention drops fast. Warnings whose content varies hold attention longer. https://aisel.aisnet.org/misq/vol42/iss2/3 [search result only]
5. **Presets elsewhere are bare lists.** Google Calendar's regional holidays are a checkbox list with no description (https://support.google.com/calendar/answer/13748345 [opened]). absentify picks by country and region and says it checks regularly, but names no source and shows no date (https://absentify.com/docs/de/roles/hr_admins/settings/public-holidays [opened]). Personio leaves keeping custom calendars current to admins (https://support.personio.de/hc/en-us/articles/22919070507037 [search result only]). Showing the basis and a checked date goes beyond common practice.
6. **Template pickers describe the selected item beside the list** (Word 2013's New screen). https://www.microsoft.com/en-us/microsoft-365/blog/?p=826 [search result only]

## Recommendations

**1. (should) Ways that differ by their nouns.** "Regelwerk von restlos" and "Aus Regelwerk…" differ only in "von restlos". New users don't know the word "Regelwerk"; they think of their agreement or trade.
- New way: "Regeln eines Tarifvertrags" ("Rules of a collective agreement"). Hint: "restlos bringt Regelwerke für einige Tarifverträge und Branchen mit, zum Beispiel öffentlicher Dienst, Banken und Baugewerbe. Vor der Wahl siehst du, worauf sie beruhen." ("restlos comes with rule sets for some collective agreements and trades, for example the public sector, banks and construction. Before you choose, you see what they rest on.")
- Existing way: "Aus Regelwerk-Datei…" ("From rule set file…"), with the same hint. Help, reference and e2e tests change to match.
- Keep "Regelwerk von restlos" as the glossary term. The order, after "Leerer Plan", is right.

**2. (should) Carnival is not an agreement.** `karneval-rheinland` is a "Vorschlag" for company practice, and a plan takes exactly one rule set. So the hint says "Tarifverträge und Branchen", and the help section `bundled` adds: "Ein Plan übernimmt genau ein Regelwerk." ("A plan takes exactly one rule set.")

**3. (must) The details region is neither live nor the radios' description.** The design says "a region the group's choice describes". The public sector's details come to about 940 characters plus five references. As a description or a live region they would be read out on every arrow key, and the links in them couldn't be reached.
- Make the details a plain section after the group, headed by the chosen rule set's name (level 4). Screen reader users then reach it with H, and sighted users who have scrolled can tell what it belongs to.
- Give each radio a short `description` (RadioGroup has it): "Zuletzt geprüft am {date}" ("Last checked on {date}"), using the oldest `checked`. Rule sets with a state add "· Gilt in {state}" ("· Applies in {state}"). The age and the skipped place step are then heard while comparing.

**4. (should) Plan for about five screens at 375 px.** Estimate, assuming about 430 px of content, 24 px lines and 38 characters per line:

| Part | Lines |
| --- | --- |
| Warning | 8 |
| Six options (the banks' name takes 3) | 14 |
| Description | 25 |
| Five references | about 36 |
| **Total** | **about 87, about 2,100 px** |

That is acceptable, because only one rule set's details show. After a tap the details sit below the fold, so the group hint should say: "Was das gewählte Regelwerk abdeckt, steht unter der Liste." ("What the chosen rule set covers is shown below the list.")

**5. (must) A short warning, repeated where the user decides.** Every description already ends with "Prüfe alles … keine Gewähr …". A long box at the top repeats it and gets skipped (findings 3 and 4).
- Top, as the fieldset's description, in the plain hint style, not a coloured banner: "Prüfe das Regelwerk an deinem Arbeits- und Tarifvertrag. restlos gibt keine Gewähr, dass es stimmt, vollständig oder aktuell ist." ("Check the rule set against your employment contract and collective agreement. restlos gives no guarantee that it is correct, complete or up to date.")
- On the last step, the summary row "Regelwerk" gets the mark "von restlos, zuletzt geprüft am {date}; prüfe es an deinem Vertrag" ("from restlos, last checked on {date}; check it against your contract"), right before "Plan anlegen".
- No confirmation checkbox: users click through it like any other.

**6. (should) Drop the "Fassung:" label.** The version texts are written to follow it: "vom … in der Fassung …", "Urteil vom 8. August 2003". "Fassung: Urteil vom …" is wrong, and "Fassung: … in der Fassung" says it twice. Show the version as a plain line under the title; this also saves lines. Write "Zuletzt geprüft am" rather than "Geprüft am".

**7. (should) Use the place step's links again.** There each source shows "(Webseite, öffnet einen neuen Tab)" and has `rel="noreferrer"`. Use the same component and text, so screen reader users hear that a tab opens. Marking PDFs belongs in an issue for all source links.

**8. (must) Failure, loading and errors next to "Weiter".** At 375 px "Weiter" is four screens below the top, so an alert placed up there goes unseen.
- Put the alert and "Wird geladen …" in the Dialog's `footer`, as Plan settings does. Keep the focus on "Weiter", and clear the alert when the choice changes.
- Split the text by cause:
  - Refusal or report entry, where trying again can't help: "„{name}“ lässt sich wegen eines Fehlers in restlos nicht öffnen. Wähle ein anderes Regelwerk oder gehe zurück." ("“{name}” can't be opened because of an error in restlos. Choose another rule set or go back.")
  - Dead worker: the existing `new.setupFailed` (reload).
- The design stops the ways-in page's worker at "Weiter" but doesn't say who starts the next one. Back after a failure must start a fresh worker for Empty's setup data.

**9. (should) Changing the choice while loading.** The radios stay usable. A change, or Back, stops the loading worker and drops its answer, so the steps never open for a rule set that is no longer chosen.

**10. (could) Rule sets without a state.** Five of the six have none, and carnival covers more than one state. In place of "Gilt in {state}", the details say: "Das Bundesland wählst du im nächsten Schritt." ("You choose the state in the next step.")

**11. (could) A way out on the page.** No preset is right (finding 1), and "Wähle ein Regelwerk." matches the place step's error. A user whose agreement isn't listed needs to see that Back is the way out. Group hint: "Ist deins nicht dabei, gehe zurück und wähle „Leerer Plan“." ("If yours isn't listed, go back and choose “Empty plan”.")

**12. (could) Heading.** "Welches Regelwerk passt zu dir?" ("Which rule set fits you?") asks the user's question and matches "Wie willst du anfangen?".

## What fits today's New

These follow the built rule-set path:
- Back from the list, with the focus on the way.
- Back from the first step, with the focus on the chosen radio and without "Wähle das Regelwerk noch einmal".
- Cancel and Escape.
- The source line.
- The step count: Metall-Elektro BW shows "Schritt 1 von 2", the others three steps.
- The help anchors.

Skipping the open dialog is right: there is no report to show. The reference should add that the list page has no language switch, as a rule set's steps have none.
