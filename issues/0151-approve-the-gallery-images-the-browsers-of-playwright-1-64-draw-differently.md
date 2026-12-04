---
status: done
priority: 3
area: ui, gallery
branch: wp-colour-schemes
created: 2026-12-04
closed: 2026-12-05
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Approve the gallery images the browsers of Playwright 1.64 draw differently

## Problem

The move of the dev shell to nixos-26.11 (issue 0021, move the dev shell to nixos-26.11) raised `@playwright/test` from 1.59.1 to 1.64.1 with the shell's `playwright-driver`, and with it the browser builds: Chromium is 156.0.8078.4. The new builds draw some form controls and some text differently, so `e2e/gallery.spec.ts` fails on 17 images that no change of the app touched: 4 in Chromium and 13 in Firefox. Agents never replace baselines on their own.

These come on top of the 29 images per browser of issue 0130 (approve the gallery images with the note mark and the detail's buttons), which still fail for the reasons listed there.

## Context

`npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox` on the branch `tooling-nixos` failed on 75 images and passed the other 303 tests: 33 in Chromium and 42 in Firefox. 58 of them are the images of issue 0130 (approve the gallery images with the note mark and the detail's buttons). The other 17, with what changed; each image keeps its size, and fewer than 0.01 of its pixels differ:

- **Chromium,** `form-light`, `form-dark`, `form-forced-colors` (3 images): the focus ring of the focused radio button in the groups "Ganze Tage / Halbe Tage" and "halb / ganz" is round, following the button's circle; in the baseline it is a square around the button. 276 to 286 pixels differ in each, all on the two focused radio buttons.
- **Chromium,** `help-forced-colors` (1 image): the text in the help dialog's scrolling body, from the topic's heading "Beispielthema" to the list at its end, is anti-aliased differently. Nothing moves and no colour changes; 1801 pixels differ, all on the glyphs' edges.
- **Firefox,** `form-light`, `form-dark`, `form-forced-colors` (3 images): the radio buttons' circles and dots in the groups "Ganze Tage / Halbe Tage" and "halb / ganz" have slightly different edges. 168 pixels differ in each.
- **Firefox,** `controls-light`, `controls-dark`, `controls-forced-colors` (3 images): the checkboxes in the row of "Kalenderwochen" states (normal, checked, focused, disabled) have slightly different edges. 14 to 19 pixels differ in each.
- **Firefox,** `toolbar-light`, `toolbar-dark`, `toolbar-forced-colors` (3 images): the checkboxes "Kalenderwochen" and "Nach Wochentag ausrichten" in the toolbar have slightly different edges. 7 to 11 pixels differ in each.
- **Firefox,** `file-status-light`, `file-status-dark` (2 images): the same toolbar checkboxes, in the file status section. 7 to 10 pixels differ in each.
- **Firefox,** `sheet-light`, `sheet-dark` (2 images): the checkbox "Kalenderwochen" in the sheet has slightly different edges. 4 pixels differ in each.

The gallery is checked only in Chromium and Firefox: `e2e/gallery.spec.ts` skips WebKit, so WebKit has no gallery baselines.

## Acceptance criteria

- [x] The maintainer has looked at the changed images and decided whether to replace the baselines.
- [x] If yes, the baselines are replaced and `e2e/gallery.spec.ts` passes in Chromium and Firefox, together with the images of issue 0130 (approve the gallery images with the note mark and the detail's buttons) or after them.

## Notes

Question: replace the baselines of the 17 images above with the new ones?

Options:

- replace them as they are;
- first give the radio buttons a focus ring of their own, so it doesn't depend on how a browser draws `outline` around a radio button;
- keep the old ones and accept the failures until the next browser update.

Recommendation: replace them with `--update-snapshots=changed` on `e2e/gallery.spec.ts` in Chromium and Firefox, in the same run as the images of issue 0130 (approve the gallery images with the note mark and the detail's buttons), after a run that fails on exactly these 75 images. The changes come from the browsers' own drawing of form controls and text; the app's styles didn't change.

Decision: on 2026-12-05 the maintainer approved the images. The 17 baselines were replaced with `--update-snapshots=changed` in Chromium and Firefox, in the same run as the images of issue 0130 (approve the gallery images with the note mark and the detail's buttons).
