---
status: done
priority: 2
area: ui, gallery, accessibility
branch: wp-colour-schemes
created: 2026-12-03
closed: 2026-12-05
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Approve the forced-colours images of the day types

## Problem

The colour schemes work package draws the calendar's marks in forced colours (Windows contrast themes) with system colours of their own (`docs/dev/en/reference/accessibility.md`, "Forced colours"):

- Weekend, holiday, half working day and paid closure keep their patterns, in 1px `GrayText` on `Canvas`, with the day number on a `Canvas` backplate where it crosses a pattern; the legend's swatches draw the same patterns. Before, all of them were plain `Canvas` like a working day.
- The "+" of more than three lanes shows, in `CanvasText` on a `Canvas` square; before, it was missing (issue 0129, the "+" of the lanes is missing in forced colours).
- Dashed and dotted lanes and the legend's dashed and dotted lines are `CanvasText`; before, they kept their accent colour (issue 0146, dashed and dotted lanes keep their accent in forced colours).
- The allowance bar shows the planned share in `Highlight`, the part over the allowance as a hatch of `CanvasText` on `Canvas`, and the tick and its edge in `CanvasText`; before, the planned share was lost (issue 0040, forced colours: day types and the allowance bar).

Two gallery images show these, each in Chromium and Firefox, 4 files in all. Agents never replace baselines on their own.

## Context

`npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox` on the branch `colour-schemes-forced` fails on 58 images and passes the other 346 tests: exactly the 58 images of issue 0130 (approve the gallery images with the note mark and the detail's buttons). The two images below are among them, so at Playwright's default threshold the run doesn't show these changes apart from issue 0130's. Issue 0145 (approve the gallery images of the Standard scheme fixes) leaves both unchanged, because forced colours replace its tokens.

To find what this work package changes, the gallery's screenshots of "the gallery screenshots" and "in forced colours" (43 images per browser) were written to a scratch folder from the code before the package's forced-colours work (commit 62e955e) and compared with the branch's at `threshold: 0`. Only these two images differ, in both browsers; the image sizes stay:

- `day-cell-forced-colors` (1280 × 994): the day types' patterns and backplates in the groups "Soll", "Probleme" and "Notiz oder von Hand geändert" and in the month-column sample; the "+" on the samples "Mehr als 3 Spuren" ("More than 3 lanes"); the dashed and dotted lanes of "2 Spuren", "3 Spuren" and "Mehr als 3 Spuren" in `CanvasText` instead of their accent. 2031 pixels differ in Chromium, 2297 in Firefox.
- `main-tiles-forced-colors` (1280 × 1438): the weekends, holidays and half working days of the example plan with their patterns and backplates; the legend's swatches for weekend, holiday and half working day; the dashed lane of "Urlaub 2026" on 4 and 5 January and its legend line in `CanvasText`; the allowance bar's planned share in `Highlight` with its tick at the allowance's end. 24041 pixels differ in Chromium, 24723 in Firefox.

The overdraft's hatch is in neither image: the gallery's plan in `main-tiles` is under its allowance, and the gallery has no forced-colours image of the allowance section. `e2e/forced-colours.spec.ts` checks the hatch.

Of these, the allowance bar, the lanes in `CanvasText` and the "+" square came last; against the commit before them (2b471ec) 330 and 3037 pixels differ in Chromium and 567 and 3096 in Firefox. The "+" square changes no pixel of the gallery: its "+" samples stand on plain cells in the month tiles, and the square shows only where the "+" lies over the lanes in the month columns.

The gallery has no forced-colours image of the month columns or of the allowance section. `e2e/forced-colours.spec.ts` checks these marks in Chromium and Firefox, in light and dark forced colours. Chromium can draw up to 16 edge pixels of `main-tiles-forced-colors` differently between two runs with the same code (issue 0145), so its counts can be off by that much.

## Acceptance criteria

- [x] The maintainer has looked at the changed images and decided whether to replace the baselines.
- [x] If yes, the baselines are replaced and `e2e/gallery.spec.ts` passes in Chromium and Firefox.

## Notes

Question: replace the baselines of the two images above with the new ones?

Options:

- replace them as they are, together with issue 0130;
- ask for a change first, such as a lighter or sparser pattern, or no backplate behind the day numbers.

Recommendation: look at the two images first, since replacing issue 0130's images with `--update-snapshots=changed` replaces these two with them. Then replace them with issue 0130's: the patterns are what the day types need to be told apart in a contrast theme. Whether they read well in a real contrast theme is issue 0148 (manual checks of the colour schemes).

Decision: on 2026-12-05 the maintainer approved the images. Both were replaced with issue 0130's (approve the gallery images with the note mark and the detail's buttons).
