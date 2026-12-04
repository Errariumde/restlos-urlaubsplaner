---
status: done
priority: 2
area: ui, gallery
branch: wp-colour-schemes
created: 2026-11-30
closed: 2026-12-05
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Approve the gallery images with the note mark and the detail's buttons

## Problem

Two changes of the notes work package reach the gallery's screenshots:

- A day with a note or with required work changed by hand has a mark in its top inline-start corner: a right triangle with 6 px legs in the text colour, with a 1 px edge in the surface colour along its long side (`docs/dev/en/reference/day-cell.md`, "Marks"). The built-in example plan `examples/plans/beispiel-gmbh-2027.urlaub.json` has notes on 7 and 28 May 2027, so those two cells have the mark on the main screen. The day-cell section has a new group for it.
- The day detail of a day in a plan's period has the buttons "Notiz hinzufügen…" ("Add note…") and "Soll ändern…" ("Change required work…") at its end, and "(von Hand)" ("(by hand)") on the Soll line of a day whose required work was changed by hand (`docs/dev/en/reference/day-detail.md`).

The screenshot baselines in `e2e/__screenshots__/` show neither, so `e2e/gallery.spec.ts` fails on 27 images in Chromium and the same 27 in Firefox, 54 in all. Agents never replace baselines on their own.

## Context

`npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox` on the branch `notes-detail` failed on 54 images and passed the other 324 tests. The failing images, each in Chromium and in Firefox, with what changed:

- `main-tiles-light`, `main-tiles-dark`, `main-columns-light`, `main-columns-dark`, `main-tiles-375-light`, `main-tiles-375-dark`, `main-tiles-768-light`, `main-tiles-768-dark`, `main-columns-768-light`, `main-columns-768-dark`, `main-tiles-1100-light`, `main-tiles-1100-dark`, `main-columns-1100-light`, `main-columns-1100-dark`, `main-tiles-1920-light`, `main-tiles-1920-dark`, `main-columns-1920-light`, `main-columns-1920-dark`, `main-tiles-rtl-light`, `main-columns-rtl-light`, `main-tiles-forced-colors` (21 images): only the mark on the cells of 7 and 28 May 2027, at the top inline-start corner, in `CanvasText` in forced colours. 16 to 36 pixels differ in each; the image sizes stay. The images `main-columns-375-light` and `main-columns-375-dark` don't change: at 375 px the month columns show January to March, and May lies outside the screenshot.
- `day-cell-light`, `day-cell-dark`, `day-cell-rtl-light`, `day-cell-forced-colors` (4 images): a new group "Notiz oder von Hand geändert" ("Note or changed by hand") after "Probleme", with the mark on a ¼ leave share at the start, a half working day, a cell with the "+" of more than three lanes, a cell with the problem box, a full day of leave, a selected cell and today's cell (the mark lies above the selection ring and today's ring, with its surface edge between it and the ring's colour); and a fourth row in the group "In den Monatsspalten" with the mark beside the problem box. Each image grows from 855 to 994 px. The rows above don't change. In `day-cell-dark` about 0.15 of the pixels differ: the 139 px the image grows by count as different, and the dark mode fills them with its dark background; the groups above the new one are unchanged. In `day-cell-forced-colors` the "+" doesn't show, as in the baseline before: issue 0129 (the "+" of the lanes is missing in forced colours).
- `day-detail-light`, `day-detail-dark` (2 images): each detail of a day in a plan's period has the two buttons at its end, and the details of days changed by hand in the gallery's situations have "(von Hand)" on their Soll line. The image grows from 6935 to 8450 px, and every detail below the first moves down, which makes 0.06 to 0.24 of the pixels differ.

The branch `notes-list` adds "An diesem Tag nicht nötig" ("Not needed on this day") to a time-off need's problem (`docs/dev/en/reference/problems.md`), which changes more images; the same run in Chromium and Firefox then fails on 29 images per browser, 58 in all:

- `allowance-light`, `allowance-dark` (2 images, new to this list): the panel's problem "4. Juni: An diesem Tag brauchst du noch frei." has the jump on one line and the button "An diesem Tag nicht nötig" below it, in the style of the row's jump. The image grows from 2633 to 2658 px in Chromium, and everything below the problems list moves down.
- `day-detail-light`, `day-detail-dark`: the detail of a day with an uncovered time-off need has the button "An diesem Tag nicht nötig" below the problem's sentence. The image grows once more, from 8450 to 8494 px in Chromium.

The package's last round adds the corner mark to the legend at the end of the allowance panel: "Notiz oder von Hand geändert" ("Note or changed by hand", `docs/dev/en/reference/allowance-display.md`, "Legend"), with the cell's triangle as its swatch, after "Halber Arbeitstag" and before the calendars. The same run then fails on the same 29 images per browser, 58 in all; in 17 of them per browser the legend changes too:

- `main-tiles-light`, `main-tiles-dark`, `main-columns-light`, `main-columns-dark`, `main-tiles-1100-light`, `main-tiles-1100-dark`, `main-columns-1100-light`, `main-columns-1100-dark`, `main-tiles-1920-light`, `main-tiles-1920-dark`, `main-columns-1920-light`, `main-columns-1920-dark`, `main-tiles-rtl-light`, `main-columns-rtl-light`, `main-tiles-forced-colors` (15 images): the example plan's notes on 7 and 28 May 2027 give its legend the new entry, which takes one row of the legend's grid, so the rows below it move down. The images at 375 and 768 px don't show the legend: there it is in the details sheet.
- `allowance-light`, `allowance-dark` (2 images): the gallery's legend shows every mark and now ends its marks with the new entry.

The gallery is checked only in Chromium and Firefox: `e2e/gallery.spec.ts` skips WebKit, so WebKit has no gallery baselines.

The e2e tests "the mark in the calendar" in `e2e/notes-detail.spec.ts` check in Chromium, Firefox and WebKit that the mark touches neither the day number, the problem box nor the "+" in both views at 1280, 552 and 375 px, in light, dark and forced colours, that it has the text and surface colours there (`CanvasText` and `Canvas` in forced colours), and that no ring paints over it, with a selected day and today among the marked days.

## Acceptance criteria

- [x] The maintainer has looked at the changed images and decided whether to replace the baselines.
- [x] If yes, the baselines are replaced and `e2e/gallery.spec.ts` passes in Chromium and Firefox.

## Notes

Question: replace the baselines of the images above with the new ones?

Options:

- replace them as they are;
- ask for a change to the mark first, such as its size or its corner;
- ask for a change to the day detail's buttons first;
- ask for a change to the layout of "An diesem Tag nicht nötig" in the problems list or the detail first;
- ask for a change to the legend's entry for the mark first, such as its name or its swatch.

Recommendation: replace them with `--update-snapshots=changed` on `e2e/gallery.spec.ts` in Chromium and Firefox, after a run that fails on exactly these images. The mark, its legend entry and the buttons are what the notes work package adds on purpose; nothing else in the images moves.

Decision: on 2026-12-05 the maintainer approved the images. The baselines were replaced with `--update-snapshots=changed` in Chromium and Firefox, together with those of issues 0151 (approve the gallery images the browsers of Playwright 1.64 draw differently), 0149 (approve the gallery images of the built-in colour schemes), 0147 (approve the forced-colours images of the day types) and 0145 (approve the gallery images of the Standard scheme fixes).
