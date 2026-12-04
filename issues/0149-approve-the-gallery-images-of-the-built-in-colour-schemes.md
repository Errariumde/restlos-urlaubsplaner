---
status: done
priority: 2
area: ui, gallery
branch: wp-colour-schemes
created: 2026-12-04
closed: 2026-12-05
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Approve the gallery images of the built-in colour schemes

## Problem

The component gallery shows the built-in colour schemes "High contrast" (`contrast`) and "Colorblind-friendly" (`cvd`) with the URL parameter `scheme` (`docs/dev/en/reference/colors.md`, "Colour schemes"; `docs/dev/en/reference/test-strategy.md`, "Test levels"). Without the parameter the scheme is "Standard", so every existing link and image name stays. `e2e/gallery.spec.ts` screenshots three sections in both new schemes and both modes, in German: 12 new images per browser, 24 in all. They have no baseline yet, so each fails with "A snapshot doesn't exist". Agents never write baselines on their own.

## Context

`npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox` on the branch `colour-schemes-builtin` failed on 100 images and passed the other 458 tests; axe passed on every section in every scheme. The failures, per browser:

- **Known before:** the 29 images of issue 0130 (approve the gallery images with the note mark and the detail's buttons) and those of issue 0151 (approve the gallery images the browsers of Playwright 1.64 draw differently), 4 in Chromium and 13 in Firefox: 75 in all.
- **New, without a baseline,** each in Chromium and Firefox (12 per browser), named `<section>-<scheme>-<mode>.png`:
  - `day-cell-contrast-light`, `day-cell-contrast-dark`, `day-cell-cvd-light`, `day-cell-cvd-dark`: every day cell group in the scheme: the day types with their patterns (in "High contrast" the dark patterns and strong borders on weekend, holiday, half working day and closure), leave, mandatory leave and leave from another plan, the lanes of the calendar sources, the states, the problem box, the corner mark and the month columns' rows.
  - `controls-contrast-light`, `controls-contrast-dark`, `controls-cvd-light`, `controls-cvd-dark`: the buttons, icon buttons, segmented buttons and checkboxes in their states, with the focus rings, in the scheme's colours.
  - `main-tiles-contrast-light`, `main-tiles-contrast-dark`, `main-tiles-cvd-light`, `main-tiles-cvd-dark`: the main screen with the example plan in month tiles, with the allowance panel and its legend, at 1280 px.
- **An existing image that changed,** in Chromium only: `about-forced-colors` (the About page in the help dialog under forced colours). The text from "Hilfe" and the heading "Über restlos" to the end of the scrolling body is anti-aliased differently, as in `help-forced-colors` of issue 0151 (approve the gallery images the browsers of Playwright 1.64 draw differently). Nothing moves, no colour changes and the image keeps its size; 2422 pixels differ, ratio 0.01, all on the glyphs' edges. A second run gave the same count. The test opens the scheme "Standard", which sets no `data-scheme`, so the gallery's new parameter doesn't reach this image.

- **A share's number in the new images:** in "High contrast" and "Colorblind-friendly" the day number on a share of leave is drawn in the text colour with a halo in the surface colour, no longer in the digits of a whole day (`docs/dev/en/reference/colors.md`, "Non-colour properties"). The new `day-cell` images show it, and the `main-tiles` images wherever the example plan has a share. A run after that change failed on the same 100 images and passed the same 458 tests; no image of "Standard" changed.

The gallery is checked only in Chromium and Firefox: `e2e/gallery.spec.ts` skips WebKit, so WebKit has no gallery baselines.

## Acceptance criteria

- [x] The maintainer has looked at the new images and the changed one and decided whether to write their baselines.
- [x] If yes, the baselines are written and the 24 new tests pass in Chromium and Firefox.

## Notes

Question: write the baselines of the 24 new images, and replace the baseline of `about-forced-colors` in Chromium?

Options:

- write and replace them as they are;
- ask for a change to a scheme's colours or patterns first;
- ask for other sections in the new schemes, or fewer.

Recommendation: write the new ones with `npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox --update-snapshots=missing --grep "other colour schemes .*, (contrast|cvd), (light|dark)$"`, after a run that fails on exactly the images above. Playwright matches `--grep` against the project, file, describe and test titles joined by spaces, and with `--list` in place of `--update-snapshots=missing` this pattern lists exactly the 12 tests per browser. Replace `about-forced-colors` after looking at its diff, with `npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --update-snapshots=changed --grep "in forced colours about"`, which lists exactly that test. The new images show what the colour schemes package adds on purpose.

Decision: on 2026-12-05 the maintainer approved the images. The 24 new baselines are committed, and `about-forced-colors` in Chromium was replaced. Three of the new images, `day-cell-contrast-light` in Chromium and Firefox and `day-cell-contrast-dark` in both browsers, were written again first: the preview of a drag that removes leave now has "High contrast"'s crisp 1 px halo on its digits (`--removing-halo`), which the first images were taken before.
