<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Rule sets from restlos: click-through review

The built page `dist/restlos-urlaubsplaner.html` (branch `bundled-rule-sets-new`, built 2 December 2026), driven by mouse and keyboard in headless Chromium (Playwright's chrome-headless-shell), Playwright's Firefox and Firefox ESR 153.5.1 (WebDriver BiDi), at 1280 × 800, 768 × 1024 and 375 × 740, light and dark, German and English. The clock was fixed at 21 November 2026, so the period starts in 2027. Checked against `docs/dev/en/reference/new-plan.md` ("Rule sets from restlos", "From rule set") and the user help `new-plan`, section `bundled`.

Screenshots are in the reviewer's scratchpad, `…/scratchpad/click-through/shots/`. Their names are `<browser>-<language>-<width>-<mode>-<step>.png`. The scratchpad lies outside the repository and may be gone. Each finding therefore gives the steps to see it again.

No finding is a "must". Three are "should", three are "could".

## Findings

### 1. (should) After a choice, nothing visible changes at 1280 × 800 and at 375 × 740

- **Element and state:** the list page "Welches Regelwerk passt zu dir?" / "Which rule set fits you?", no choice yet, scrolled to the top.
- **Steps:** start screen → "Neuer Plan" → "Regelwerk von restlos". Click any option, for example "Versicherungen (MTV 2026)".
- **What happened:** the radio fills, and that is all. The details section starts at y = 666 px of an 800 px window. The content box ends at about 670 px, so the whole section lies below its edge. Only the scroll shadow above the footer hints at more. The group hint "Unter der Liste stehen die Grundlagen des gewählten Regelwerks. Passt keines, gehe zurück und wähle „Leerer Plan“." is itself cut after its first line. At 375 × 740 the section starts at y = 611 px, also below the box's edge, in both languages. At 768 × 1024 the heading and the first lines of the description show, so this is no problem there.
- **Expected:** a pointer user sees that a choice brings up its basis, without guessing to scroll. One option: on a choice by pointer (not by arrow keys), scroll the content box by `block: "nearest"` just far enough for the details' level-4 heading to show above the footer. Arrow keys would keep today's behaviour, so the group doesn't move under the keyboard. Another option: a short line under the group, such as "Grundlagen von „{name}“ ↓", that only shows with a choice.
- **Browser, width, mode, language:** Chromium and Firefox, 1280 × 800 and 375 × 740, light and dark, de and en.
- **Screenshots:** `chromium-de-1280-detail-5.png` (Versicherungen chosen, nothing new in view), `chromium-de-1280-list.png` (before the choice), `chromium-en-375-dark-04-metall-chosen.png`.

### 2. (should) The description is one long paragraph, and the place line comes last

- **Element and state:** the details section, any choice. Worst case: "Öffentlicher Dienst (TVöD 2025, TV-L 2026, TV-H 2024)".
- **Steps:** the list page at 375 × 740 → choose "Öffentlicher Dienst …" → scroll down through the details.
- **What happened:** the description renders as one paragraph of 14 lines at 1280 px and about 38 lines at 375 px ("Versicherungen (MTV 2026)" in English). "Nicht abgebildet: …", "Nicht geprüft: …", the advice on the work week and the closing warning run together inside it. The details section is 1743 px tall at 375 px for the public sector, and 1051 to 1243 px for the others. The line that matters for the next step, "Das Bundesland wählst du im nächsten Schritt." / "Gilt in Baden-Württemberg; das Bundesland ist damit festgelegt.", comes last, below all the sources. The same holds in English.
- **Expected:** the parts can be scanned. For example, break the description into paragraphs, either at "Nicht abgebildet:", "Nicht geprüft:" and "Arbeitswoche …" or with paragraph breaks in the data. Also move the place line right under the level-4 heading, where it answers "does this fit me?" before the long text.
- **Browser, width, mode, language:** Chromium and Firefox, all three widths, light and dark, de and en.
- **Screenshots:** `chromium-de-1280-light-05-metall-details.png`, `chromium-en-375-dark-05-metall-details.png` (Insurance), `chromium-de-375-dark-links-oeffentlicher-dienst.png`, `chromium-de-375-dark-link-focus.png` (the place line at the very end).

### 3. (should) At a phone's width, "Weiter" without a choice puts the focus on a radio that is out of view

- **Element and state:** the list page, no choice, at 375 × 740.
- **Steps:** "Neuer Plan" → "Regelwerk von restlos" (the focus is on the heading) → Enter, or click "Weiter".
- **What happened:** the error "Wähle ein Regelwerk." / "Choose a rule set." scrolls into view above the footer, as the reference says. The focus goes to the first radio, "Banken (MTV privates Bankgewerbe 2024, …)". That radio sits above the top of the content box, because the focus moves with `preventScroll`. A keyboard user who now presses Space chooses an option they can't see. The arrow keys then move the focus and the view, so the user isn't stuck. At 768 and 1280 px the focused radio stays in view.
- **Expected:** the focused element is in view (WCAG 2.4.7, focus visible). The reference's order (the field's wrapper, then the error) is a deliberate trade-off against the error going out of view. One way to keep both: once the error has been scrolled into view, reveal the radio without moving the error out again, for example by scrolling the box so that the radio sits at its top only when the radio and the error fit in the box together, and otherwise leaving it as today. If neither fits, keep today's behaviour and record the trade-off with its reason in the reference.
- **Browser, width, mode, language:** Chromium, Playwright's Firefox and Firefox ESR, 375 × 740, light and dark, de and en.
- **Screenshots:** `chromium-en-375-dark-03-error.png`, `esr-de-375-dark-error.png`.

### 4. (could) The warning appears three times in nearly the same words, twice on one screen

- **Element and state:** the list page with a choice.
- **Steps:** choose any rule set and read the page from the top.
- **What happened:** the hint-style warning above the list says "Prüfe das Regelwerk an deinem eigenen Arbeitsvertrag und Tarifvertrag. Es gibt keine Gewähr, dass es stimmt, vollständig oder aktuell ist." Every description ends with "Prüfe alles an deinem eigenen Arbeitsvertrag und Tarifvertrag. Es gibt keine Gewähr, dass die Regeln stimmen, vollständig oder aktuell sind." The summary's mark says it a third time. On the details the repetition adds length (finding 2) and teaches the reader to skip the sentence. The UX review accepted this for the description text. This finding is only about how it reads in the built page.
- **Expected:** keep the top warning and the summary mark. When the descriptions are next edited, the generic closing sentence could go in favour of the rule set's specific caveats ("das ist nicht geklärt – prüfe es für deinen Betrieb", "frag deinen Arbeitgeber oder Betriebsrat"). The data's own test asks for the warning in each description, so this needs a decision first. It is not a quick fix.
- **Browser, width, mode, language:** all.
- **Screenshots:** `chromium-de-1280-light-05-metall-details.png`.

### 5. (could) All six options carry the same line "Zuletzt geprüft am 1. Dezember 2026"

- **Element and state:** the list page, no choice.
- **What happened:** every option's description is the identical date. Only "Metall- und Elektroindustrie Baden-Württemberg (MTV 2024)" adds "· Gilt in Baden-Württemberg". At 375 px the six dates add six lines, and the list fills about one and a half screens.
- **Expected:** this is as designed and will differ after later checks. It is noted only because the repetition is what a user sees today. No change is proposed before the dates diverge.
- **Browser, width, mode, language:** all.
- **Screenshots:** `chromium-de-1280-list.png`, `chromium-en-375-dark-02-list.png`.

### 6. (could) Source titles stay German in the English UI

- **Element and state:** the details' "Basis" list, English UI.
- **What happened:** for example "Manteltarifvertrag für das private Versicherungsgewerbe (MTV), § 12 und § 13 Ziff. 1 (web page, opens a new tab)". The versions are translated ("as in force since 3 November 2026"), but the titles are the German document titles, with German „…“ quotes in the Karneval sources.
- **Expected:** keeping the documents' real titles is right, since that is what the linked page shows. An English reader gets no hint of what "Manteltarifvertrag" is. The glossary's English terms could appear once in the description, for example "framework agreement (Manteltarifvertrag)". Optional.
- **Browser, width, mode, language:** all browsers and widths, en.
- **Screenshots:** none (text from the page).

## What worked

- **Ways-in page:** "Regelwerk von restlos" / "Rule set from restlos" sits between "Leerer Plan" and "Aus Regelwerk-Datei…" / "From rule set file…". With a plan on screen it sits between "Plan für den nächsten Zeitraum" and that way, below the unsaved-changes note. The hints read well in both languages. Tab reaches the way, and Enter opens the list.
- **List page:** the heading takes the focus. There is no step line and no language switch. The options are sorted by the UI language's collation (de: Banken … Versicherungen; en: Banks, Carnival, Construction, Insurance, Metal …, Public sector), and none is chosen at the start. Only Metall shows "Gilt in Baden-Württemberg". The arrow keys move through the options and choose them. Tab goes from the chosen radio to the first source link, then to "Abbrechen", "Zurück" and "Weiter". Enter on the heading and on a radio submits the page.
- **Details:** all six rule sets show their name, description, "Grundlagen" / "Basis" with every reference (title link, version, "Zuletzt geprüft am …") and the right place line. Links open a new tab, and the dialog keeps its choice and focus. The link's focus ring shows in dark mode. Link colours are the browser defaults, as elsewhere in the app, with enough contrast in both modes. PageDown scrolls the content box with the focus on a radio, in Chromium and Firefox.
- **Error:** "Wähle ein Regelwerk." / "Choose a rule set." shows below the hint, in view at all three widths. The next choice removes it.
- **Steps:** each of the six rule sets opens. Metall goes to "Schritt 1 von 2: Deine Arbeitszeit" with the state fixed. The other five go to "Schritt 1 von 3: Wo arbeitest du?". Each step's heading takes the focus, and the source line names the rule set. Back between steps keeps the focus on the step heading. The summary's "Regelwerk" row shows "von restlos, zuletzt geprüft am 1. Dezember 2026 – prüfe es an deinem Vertrag" / "from restlos, last checked on 1 December 2026 – check it against your contract" on a line of its own, readable in dark mode and at 375 px. "Plan anlegen" created all six plans, with the contract name as the title and the focus on it.
- **Back and Cancel:** Back on the first step returns to the list with the choice kept and the focus on the chosen radio (Chromium, Firefox, ESR). Back on the list returns to the ways with the focus on "Regelwerk von restlos". The way again keeps the choice. Cancel and Escape on the list close the dialog with the focus back on "Neuer Plan", and the next New starts without a choice. Cancel from a bundled rule set's step leaves no "Deine Angaben vom letzten Mal sind noch da." on "Leerer Plan".
- **Help:** "?" on the list opens the help at "Regelwerke von restlos". Escape returns the focus to the "?" button.
- **"Aus Regelwerk-Datei…":** in Firefox it closes New and opens the file picker. A cancelled picker returns to the ways with the focus on that way. In headless Chromium the File System Access picker can't be driven, so this way was not checked there. The end-to-end tests cover it through the file input.
- No console errors or page errors in any run.

## Not checked

- Firefox ESR's scroll box showed a light scrollbar track in dark mode (`esr-de-375-dark-chosen.png`). It isn't specific to this page, and headless Firefox draws classic scrollbars without a desktop theme, so it may be an artifact of the headless run. A check in a normal ESR window would tell.
- The loading status "Wird geladen …" and a failed open were not provoked in the click-through. The end-to-end tests `e2e/new-bundled.spec.ts` cover both.
- WebKit and screen reader output.
