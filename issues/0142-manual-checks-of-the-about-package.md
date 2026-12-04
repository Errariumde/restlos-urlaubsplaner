---
status: waiting
priority: 3
area: About page, favicon, accessibility
branch:
created: 2026-12-02
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Manual checks of the About package

## Problem

These things of the About package need a person: a headless browser may never request the favicon, so automation can't see whether the tab shows it; automation can't hear what Orca says and has no phone.

- **The favicon in firefox-esr:** build the app (`npm run build`), then open `dist/restlos-urlaubsplaner.html` from disk in `firefox-esr` from the dev shell with a new profile. Does the tab show the icon, a ship on a month page, instead of the browser's default icon?
- **The favicon in Chromium:** open the same file from disk in Chromium. Does the tab show the icon?

The Orca checks of the About page run in firefox-esr with a new profile and the UI in German, from the start screen of the built file (`npm run build`, then `dist/restlos-urlaubsplaner.html`). `npm run orca` prints the general procedure (starting Orca, the log, browse and focus mode); whoever does the checks follows the steps below for this page.

- **Orca on the way in:** press "Hilfe", then go to the end of the Contents page and press the link "Version, Feiertagsdaten und Lizenzen". Does Orca read the heading "Über restlos" first, which has the focus, and nothing of the logo? Press "Zurück": does Orca read the link "Version, Feiertagsdaten und Lizenzen" again, which has the focus?
- **Orca on the headings:** on the About page, in browse mode, move from heading to heading with H. Does Orca read "Über restlos" at level 2, "Lizenz" and "Enthaltene Software" at level 3, and each component, such as "ical.js 2.2.1", at level 4?
- **Orca on a summary:** press Tab until the focus is on "Lizenztext von ical.js (Englisch)". Does Orca read it with its state, collapsed (in German such as "reduziert" or "eingeklappt")? Press Enter: does the text open below it, and does Orca say that it is expanded? Press Space: does it close again, and does Orca say that it is collapsed? A summary that Enter or Space doesn't open and close, or a state that Orca doesn't read, is a finding.
- **Orca on a link:** press Tab until the focus is on the link after "Fehler melden:". Does Orca read "github.com/errariumde/restlos-urlaubsplaner/issues/new/choose (Webseite, öffnet einen neuen Tab)"?
- **A phone:** on a phone (a narrow touch screen) in its browser, open the built file or the Pages version, press "Hilfe", then the link "Version, Feiertagsdaten und Lizenzen" at the end of the Contents page. Do the logo, the version and the line "Feiertage in Deutschland: Quellen geprüft …" show in the first screen, without sideways scrolling? Then tap "Lizenztext von @formatjs/icu-messageformat-parser (Englisch)": does the text open below it and wrap within the screen, so that nothing scrolls sideways?

## Context

- The favicon: `docs/dev/en/reference/architecture.md`, "Favicon"; `favicon` in `scripts/build/vite-restlos.ts`.
- `e2e/shell.spec.ts`, the test "the page carries the icon as its favicon", checks in Playwright's Chromium, Firefox and WebKit that the page has exactly one `<link rel="icon">` of type `image/svg+xml` whose `data:` URL holds the icon, and that no page error or CSP violation fires. It doesn't check that a tab shows the icon. Playwright's Firefox is not the ESR.
- The About page: `docs/dev/en/reference/about.md`, "The page"; `src/ui/about/AboutPage.svelte`.
- `e2e/about.spec.ts` covers the way from the Contents page to the About page and back with the focus on the title and then on the link, a licence text opened with Enter and closed with Space, the links' new tab and their note, the wordmark's colour after the system's switch to dark and on opening after "Darstellung" was set to "Dunkel", and 320 px with 200 % text and every licence text open without sideways scrolling of the box or the page, in Playwright's Chromium, Firefox and WebKit. It runs axe on the page at 320 and 1280 px, light and dark, and once with forced colours. Playwright's Firefox is not the ESR, and touch input isn't covered.

## Acceptance criteria

- [ ] A person has done the two favicon checks, and the result is noted here.
- [ ] A person has done the four Orca checks, and the findings are fixed or have issues of their own.
- [ ] A person has done the phone check, and the result is noted here.

## Notes

Recommendation: do the Orca checks in one sitting with issue 0112 (manual checks of the help) and issue 0140 (manual checks of the rule sets from restlos).
