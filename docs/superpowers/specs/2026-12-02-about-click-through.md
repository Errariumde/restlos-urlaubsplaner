<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# About page: click-through review

The built page `dist/restlos-urlaubsplaner.html` (branch `about-page` at c255dda, built 2 December 2026, 2105.0 KB of 2560 KB), driven by mouse and keyboard through Playwright's library API in headless Chromium 147.0.7727.15 (chrome-headless-shell) and Playwright's Firefox 148.0.2, at 1280 × 800 and 375 × 740, light and dark (emulated `prefers-color-scheme` with the mode on automatic, and the toolbar's "Dunkel" button on the main screen), once with forced colours, in German and English. Firefox ESR wasn't used. Checked against `docs/dev/en/reference/about.md` ("The page") and `docs/dev/en/reference/help.md` ("The dialog").

Screenshots are in the reviewer's scratchpad (`…/scratchpad/ct/shots/`), named `<browser>-<language>-<width>-<mode>-<step>.png`. The scratchpad lies outside the repository and may be gone, so each finding gives the steps to see it again.

No finding is a "must" or a "should". Four are "could".

## Findings

### 1. (could) "Fehler melden" leads to the issue list, not to a bug form

- **Element and state:** the About page, the line "Fehler melden: github.com/errariumde/restlos-urlaubsplaner/issues (Webseite, öffnet einen neuen Tab)" / "Report a bug: …/issues (web page, opens a new tab)".
- **Steps:** start screen → "Hilfe" → scroll to the end of the Contents page → "Version, Feiertagsdaten und Lizenzen" → read the sixth line under the logo.
- **What happened:** the link goes to `{repository}/issues`, which is GitHub's list of issues. To report a bug, the user still has to find "New issue" and then pick the bug template. The label is honest, since the URL is shown, but "Fehler melden" promises a step it doesn't take.
- **Expected:** optional: link to `{repository}/issues/new/choose` (or straight to the bug template, `…/issues/new?template=bug.yml`), and show that URL as the text. The template already says where the version is ("Hilfe → Über restlos"), which makes a direct link to it a short path. The reference's item 8 and its e2e check (`a[href$="/issues"]`) would change with it.
- **Browser, width, mode, language:** all.
- **Screenshots:** `chromium-de-1280-light-2-about-top.png`.

### 2. (could) An open licence text can only be closed at its top, up to 14 000 px away

- **Element and state:** any open licence text at 375 × 740; worst case ical.js (MPL 2.0, 14 112 px tall in Chromium, 14 256 px in Firefox) and the EUPL (10 680 px).
- **Steps:** About page at 375 px → "Lizenztext von ical.js (Englisch)" → scroll to the end of the text.
- **What happened:** nothing at the end closes the text or leads back to its summary. A pointer user scrolls back through about 23 screens to close it, or uses "Inhalt"/"Zurück", which leave the page. The keyboard is fine: Tab from the summary jumps past the text, and Shift+Tab from the next link comes back to the summary.
- **Expected:** optional, as the native `<details>` is otherwise right: a sticky summary (`position: sticky; inset-block-start: 0` with the dialog's background) would keep "close" in reach while reading. Check that it doesn't cover the anchor-scrolled headings of the help's other pages (it only applies inside `.about-page`).
- **Browser, width, mode, language:** Chromium and Firefox, 375 × 740 (also 1280 × 800, with shorter texts), all modes and languages.
- **Screenshots:** `chromium-de-375-light-open5-b.png`, `firefox-en-375-dark-open5-a.png`.

### 3. (could) At 375 px the hard-wrapped licence texts leave stray fragments

- **Element and state:** the EUPL and MPL texts, open, at 375 × 740.
- **Steps:** About page at 375 px → open "Lizenztext der EUPL 1.2 (Englisch)", and separately "Lizenztext von ical.js (Englisch)".
- **What happened:** nothing is cut and nothing scrolls sideways (`scrollWidth` equals `clientWidth` for the `<pre>` and the content box in both browsers). Since the texts keep their own line breaks at about 75 characters, many of their lines break once more at about 40, leaving one-word lines: in the EUPL "…(to the extent / such / use is covered…", "…to do the following, / for / the duration…". The MPL's continuation lines alternate between indented and flush ("means each individual or legal entity / that creates, contributes to / the creation of…"). Its title underline "=====…" breaks with a lone "=" on a second line in Firefox.
- **Expected:** the design chose not to reflow the texts, so as not to break the MPL's structure; this is that cost as seen on a phone. Optional: reflow only the EUPL, whose structure doesn't depend on indents (join lines inside a paragraph), or accept it. No change is needed for the "=" row.
- **Browser, width, mode, language:** Chromium and Firefox, 375 × 740, all modes and languages.
- **Screenshots:** `chromium-de-375-light-open0-a.png`, `chromium-de-375-light-open0-b.png`, `firefox-en-375-dark-open5-a.png`.

### 4. (could) "Logo und Symbol" can be read as the interface's icons

- **Element and state:** the licence list under "Lizenz", the item "Logo und Symbol: CC BY-SA 4.0" / "Logo and icon: CC BY-SA 4.0".
- **Steps:** About page → scroll to the list under "Du darfst diese Datei weitergeben…".
- **What happened:** "Symbol" / "icon" is the app's icon (favicon), but the same page lists Lucide, the interface's icons, under "Enthaltene Software" with "Lizenz: ISC AND MIT". A reader can take the two lines as contradicting each other.
- **Expected:** optional wording: "Logo und App-Symbol:" / "Logo and app icon:" (with the `ui-texts` how-to).
- **Browser, width, mode, language:** all, de and en.
- **Screenshots:** `chromium-de-375-light-s2.png`, `firefox-en-375-dark-s2.png`.

## What worked

- **Finding the page:** Help from the start screen, from the main screen's toolbar at 1280 px and from "Mehr" → "Hilfe" at 375 px. The Contents page ends with "Über restlos" / "About restlos" and its one link, after "Hintergrund", in the style of the quadrants' headings.
- **First screen at 375 px:** the version is at y = 285–309 px in a box ending at 616 px, with the data status, the newer-data line and the source link above the fold too. At 1280 px everything down to "Fehler melden" shows.
- **Logo:** 185 × 70 px at 375 px, 192 × 72 px at 1280 px. The wordmark takes the text colour, `oklch(0.93 0 0)` in dark mode, both through emulated `prefers-color-scheme` and the toolbar's "Dunkel" button. It reads well in both modes and under forced colours.
- **Keyboard:** the title has the focus on opening. Tab goes through the two links, the EUPL summary, the EUPL languages link, the four licence links, each component's summary and ical.js's source link, then "Zurück", "Inhalt", "Schließen". Enter opens a summary, Space closes and opens it again, and the focus stays on it. "Zurück" focuses the About link at its old scroll position; "Inhalt" (Space) opens the Contents page, and "Zurück" from there focuses "Inhalt" as the reference says. Escape closes the help and returns the focus to "Hilfe" (start screen) or the toolbar's help button. The focus ring on a summary is clearly visible.
- **"Weiterlesen":** after a topic, "Weiterlesen: Dein erster Plan" stays after a visit to the About page.
- **Long content:** no sideways scrolling anywhere, also with long names such as `@formatjs/icu-messageformat-parser 3.5.22` and the EUPL languages URL, which wrap.
- **Texts:** they read naturally in both languages and match the help's other pages ("(Webseite, öffnet einen neuen Tab)", the heading levels and sizes of a topic). The German summaries say "(Englisch)", the English UI says "License". No console error or page error in either browser.
