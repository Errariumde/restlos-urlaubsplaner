---
status: done
priority: 2
area: UI, colours
branch: wp-colour-schemes
created: 2026-12-02
closed: 2026-12-05
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Approve the gallery images of the Standard scheme fixes

## Problem

Two tokens of the scheme "Standard" in `src/ui/styles/tokens.css` changed so that they meet the contrast and distance targets in `docs/dev/en/reference/colors.md`, "Contrast":

- `--r-primary` in dark mode went from `oklch(50% 0.1 258)` to `oklch(51% 0.1 258)`, and `--r-primary-hover` from `oklch(54% 0.1 258)` to `oklch(55% 0.1 258)`. The navy now reaches 3.03:1 on the surface instead of 2.91:1 and stays darker than the dark leave blue at 52 %, and white text reaches 5.77:1 on it and 4.87:1 on the hover.
- `--r-other-plan` went from `oklch(50% 0.17 320)` to `oklch(40% 0.17 320)` in light mode, and from `oklch(75% 0.13 320)` to `oklch(85% 0.12 320)` in dark mode. It keeps its hue and is now darker than mandatory leave and the accents in light mode and lighter than them in dark mode, with a ΔE OK of at least 0.1 from each. This closed issue 0028 (other-plan colour close to a source accent).

The screenshot baselines in `e2e/__screenshots__/` show the old values in 76 files, each image once in Chromium and once in Firefox: 54 of the images of issue 0130 (approve the gallery images with the note mark and the detail's buttons) and 22 more. Agents never replace baselines on their own.

## Context

`npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox` on the branch `colour-schemes-check` failed on 58 images and passed the other 346 tests. These are exactly the 58 images of issue 0130, which already fail against their baselines, so the share Playwright reports is mostly theirs.

That run hides part of the change. `playwright.config.ts` sets no options for `toHaveScreenshot`, so Playwright's default per-pixel colour threshold of 0.2 applies, and it absorbs the navy's 1 point of lightness. The navy is drawn in many places outside the main screens:
- `--r-primary` and `--r-primary-hover` fill `.control.primary` and `.control[aria-pressed="true"]` (`src/ui/controls/control.css`).
- `--r-primary` is the `accent-color` of `src/ui/controls/Checkbox.svelte` and `src/ui/controls/RadioGroup.svelte`.

To find every changed image, the spec ran twice with `toHaveScreenshot: { threshold: 0 }`, a temporary local change to `playwright.config.ts` that was reverted afterwards:
- **New tokens:** 80 images failed, issue 0130's 58 and 22 more.
- **Old `tokens.css`:** only issue 0130's 58 failed, so the 22 change because of the tokens and nothing else.

Each list below gives the pixels that differ and their share of the image, Chromium first, then Firefox:
- **Issue 0130's images:** the screenshots of the two runs, compared pixel by pixel with each other. Chromium drew 13 and 16 edge pixels differently in two runs with the same tokens (`main-tiles-forced-colors`, `main-tiles-1100-light`), so its counts can be off by that much; the counts below for those two images come from a third run.
- **The 22 others:** what Playwright reported at threshold 0 against the baseline.

- **Main screen, light** (`main-tiles-light`, `main-columns-light`, `main-tiles-rtl-light`, `main-columns-rtl-light`, `main-tiles-375-light`, `main-tiles-768-light`, `main-columns-768-light`, `main-tiles-1100-light`, `main-columns-1100-light`, `main-tiles-1920-light`, `main-columns-1920-light`; 11 images): only the other plan's dashed cell border and its lane and legend swatch, now darker.
  - Chromium: 333, 518, 333, 518, 251, 252, 590, 367, 681, 364, 735 pixels (shares 0.00015 to 0.00065).
  - Firefox: 302, 465, 302, 465, 226, 230, 504, 322, 590, 330, 652 pixels (0.00014 to 0.00056).
- **Main screen, dark** (`main-tiles-dark`, `main-columns-dark`, `main-tiles-375-dark`, `main-tiles-768-dark`, `main-columns-768-dark`, `main-tiles-1100-dark`, `main-columns-1100-dark`, `main-tiles-1920-dark`, `main-columns-1920-dark`; 9 images): the navy of the pressed and primary buttons, 1 point lighter, and the other plan's colour, now lighter.
  - Chromium: 10037, 10082, 1208, 9954, 10157, 10071, 10246, 10038, 10285 pixels (shares 0.00085 to 0.01112).
  - Firefox: 9895, 9958, 1185, 9761, 9997, 9915, 10083, 9889, 10096 pixels (0.00084 to 0.01106).
- **`day-cell-light`, `day-cell-rtl-light`, `day-cell-dark`** (3 images): the cells of another plan's days.
  - Chromium: 367 pixels each (share 0.00029).
  - Firefox: 344 pixels each (0.00027).
- **`day-detail-light`, `day-detail-dark`** (2 images): the other plan's colour in the details. `day-detail-dark` also has the navy of its primary buttons.
  - Chromium: 1312 and 6414 pixels (shares 0.00012 and 0.00059).
  - Firefox: 1112 and 6452 pixels (0.00010 and 0.00059).
- **`allowance-light`, `allowance-dark`** (2 images): the legend's swatch for another plan.
  - Chromium: 91 pixels each (share 0.00003).
  - Firefox: 84 pixels each (0.00002).
- **`main-tiles-forced-colors`, `day-cell-forced-colors`:** these don't change, because forced colours replace both tokens.

These 11 images, 22 files in both browsers, still pass at the default threshold and fail only at threshold 0:

- **`controls-dark`:** the whole primary row, the pressed button and icon button, and the checkboxes and radios, all in the lighter navy.
  - Chromium: 30986 pixels (share 0.022). Firefox: 30167 pixels (0.022).
- **`toolbar-dark`:** the pressed buttons of the toolbar.
  - Chromium: 9350 pixels (0.009). Firefox: 9164 pixels (0.009).
- **`file-status-dark`:** the pressed buttons of the toolbar it shows.
  - Chromium: 9353 pixels (0.009). Firefox: 9167 pixels (0.009).
- **`dialog-dark`:** the primary buttons.
  - Chromium: 3795 pixels (0.0037). Firefox: 3669 pixels (0.0036).
- **`popover-dark`:** the primary buttons.
  - Chromium: 3493 pixels (0.0034). Firefox: 3549 pixels (0.0035).
- **`selection-bar-dark`:** the primary and pressed buttons.
  - Chromium: 3307 pixels (0.0032). Firefox: 3278 pixels (0.0032).
- **`dialog-scroll-dark`:** the primary button.
  - Chromium: 1442 pixels (0.0014). Firefox: 1438 pixels (0.0014).
- **`form-dark`:** the radios.
  - Chromium: 480 pixels (0.0003). Firefox: 636 pixels (0.0005).
- **`sheet-dark`:** the checkbox.
  - Chromium: 248 pixels (0.0002). Firefox: 243 pixels (0.0002).
- **`main-columns-375-dark`:** the pressed buttons and another plan's days, which lie in January.
  - Chromium: 1157 pixels (0.0025). Firefox: 1063 pixels (0.0023).
- **`main-columns-375-light`:** another plan's days.
  - Chromium: 379 pixels (0.0008). Firefox: 286 pixels (0.0006).

The gallery is checked only in Chromium and Firefox. `e2e/gallery.spec.ts` skips WebKit.

## Acceptance criteria

- [x] The maintainer has looked at the changed images and decided whether to replace the baselines.
- [x] If yes, the baselines are replaced and `e2e/gallery.spec.ts` passes in Chromium and Firefox.

## Notes

Question: replace the baselines of the images above with the new ones?

Options:

- replace them as they are: issue 0130's 54 images together with issue 0130, and the 22 images that pass within the default threshold explicitly;
- ask for another other-plan colour first, within the targets of `tests/colours/schemes.test.ts`;
- ask for another dark navy first, within the same targets.

Recommendation: replace all 76 images listed above in Chromium and Firefox, after looking at them. Both token changes are needed to meet "Standard"'s targets.
- **The 54 issue 0130 images:** `--update-snapshots=changed` on `e2e/gallery.spec.ts`, together with issue 0130, after a run that fails on exactly those 58.
- **The 22 others:** this doesn't replace them, because they pass within the default threshold. Run the spec once with `toHaveScreenshot: { threshold: 0 }` set temporarily, and update those images by name (`controls-dark`, `toolbar-dark`, `file-status-dark`, `dialog-dark`, `popover-dark`, `selection-bar-dark`, `dialog-scroll-dark`, `form-dark`, `sheet-dark`, `main-columns-375-dark`, `main-columns-375-light`). Otherwise their baselines keep the old navy and the old other-plan colour.

Decision: on 2026-12-05 the maintainer approved the images. The 54 that issue 0130 (approve the gallery images with the note mark and the detail's buttons) holds were replaced with its images. The 22 that pass within Playwright's default threshold keep their baselines, since `--update-snapshots=changed` replaces only failing images; they change by a few pixels of the other plan's colour and the dark navy.
