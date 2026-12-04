---
status: done
priority: 2
area: ui, gallery
branch: wp-colour-schemes
created: 2026-12-02
closed: 2026-12-05
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Approve the gallery images of the About page

## Problem

The component gallery has a new section `about`: the help dialog on its About page "Über restlos" (`docs/dev/en/reference/about.md`), with fixed sample data from `src/gallery/sections/about-sample.ts` so that its images don't change with each release, holiday data check or dependency update. `e2e/gallery.spec.ts` takes five screenshots of it in each browser. The section had no baselines, so its ten images are new; agents only write new baselines, they never approve them.

## Context

The new images, all in `e2e/__screenshots__/gallery.spec.ts/`, were written in the About package by `npm run build:gallery` and then `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox --update-snapshots=missing`. No existing image changed. The copyright line, added later in the package, changed the six images of the page's top, which were written again the same way; the four images of its end stayed the same.

- `about-light-chromium-linux.png`, `about-light-firefox-linux.png`: the section in German in the light mode, 1280 × 800 px. The dialog named "Hilfe" (as a label) shows the top of the About page: the title "Über restlos" with the focus ring, the logo with its wordmark in the text colour, the subtitle, "Version 1.2.3", "Feiertage in Deutschland: Quellen geprüft zwischen dem 2. März 2026 und dem 16. November 2026", the note on newer holiday data, the link to the source, "Fehler melden:" with the link "github.com/errariumde/restlos-urlaubsplaner/issues/new/choose (Webseite, öffnet einen neuen Tab)", the heading "Lizenz", the licence sentence, the copyright line "© 2026 Die Autorinnen und Autoren von restlos-urlaubsplaner", and the top half of the closed "Lizenztext der EUPL 1.2 (Englisch)" at the scroll cue, below which the rest of the page lies. The bar shows "Zurück", "Inhalt" and "Schließen". Chromium breaks the bug report link after "restlos-", Firefox after "issues/new/".
- `about-dark-chromium-linux.png`, `about-dark-firefox-linux.png`: the same in the dark mode; the logo's wordmark is light, in the dark mode's text colour.
- `about-forced-colors-chromium-linux.png`, `about-forced-colors-firefox-linux.png`: the same in forced colours (light); the wordmark is in `CanvasText` and the links in the system's link colour. Chromium draws the summary "Lizenztext der EUPL 1.2 (Englisch)" in the link colour too, Firefox in the text colour. The logo's image keeps its own colours.
- `about-end-light-chromium-linux.png`, `about-end-light-firefox-linux.png`: the page scrolled to its end in the light mode: the link to the EUPL's languages, the sentence on passing the file on, the list of licences with "Logo und App-Symbol von restlos: CC BY-SA 4.0" as its third item, the heading "Enthaltene Software", and the two sample components: "sample-parser 2.0.1" with "Lizenz: MPL-2.0", "Quellcode:" and the link "example.org/sample-parser", and "sample-icons 0.5.0" with "Lizenz: ISC AND MIT", each with its closed licence text.
- `about-end-dark-chromium-linux.png`, `about-end-dark-firefox-linux.png`: the same in the dark mode.

The gallery is checked only in Chromium and Firefox: `e2e/gallery.spec.ts` skips WebKit, so WebKit has no gallery baselines.

`src/gallery/Gallery.svelte` now sets `color-scheme` and `dir` in `$effect.pre`, before its content mounts, so the About page reads its text colour after the mode applies. No other section reads the colour or the direction when it mounts, so no other image should change; the images of issue 0130 (approve the gallery images with the note mark and the detail's buttons) can't show a change, because they fail already.

The same run fails on the 58 images of issue 0130, which wait for the maintainer too; they don't show the About page.

The images were written with the Playwright 1.59 browsers. Under the Playwright 1.64 browsers of the nixos-26.11 dev shell (issue 0021, move the dev shell to nixos-26.11), the full e2e run of the colour schemes package compared them again. Nine of the ten pass. `about-forced-colors-chromium-linux.png` fails: the text from "Hilfe" to the end of the scrolling body is anti-aliased differently, nothing moves and no colour changes. Issue 0149 (approve the gallery images of the built-in colour schemes) describes that difference and recommends a command that replaces only this image. Approving this issue and replacing that one image can happen in the same sitting.

## Acceptance criteria

- [x] The maintainer has looked at the ten images and approved them or asked for changes.
- [x] If approved, they stay as the baselines and `e2e/gallery.spec.ts` passes on them in Chromium and Firefox.

## Notes

Question: keep the ten new images as the baselines of the About section?

Options:

- keep them as they are;
- ask for a change to the About page first, such as the logo's size or the order of its lines.

Recommendation: keep them. They show the page as `docs/dev/en/reference/about.md` describes it, its top in both modes and in forced colours and its end in both modes; the axe check of the section passes in every locale and mode.

Decision: on 2026-12-05 the maintainer approved the ten images. Nine stay as they are; `about-forced-colors-chromium-linux.png` was replaced with the anti-aliasing of the Playwright 1.64 browsers, as issue 0149 (approve the gallery images of the built-in colour schemes) recommended.
