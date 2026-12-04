---
status: done
priority: 2
area: ui
branch: wp-print-font-scope
created: 2026-11-28
closed: 2026-11-30
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Approve the gallery images with the help button

## Problem

The wide toolbar has a new last group with the button "Hilfe" ("Help") and the icon `help`, and the gallery's icon row in the controls section has the new icon `help` (`circle-help.svg`). The screenshot baselines in `e2e/__screenshots__/` show neither, so `e2e/gallery.spec.ts` fails on 31 images in Chromium and the same 31 in Firefox, 62 in all. Agents never replace baselines on their own.

## Context

`npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox` on the branch `wp-help` fails on 62 images, the 31 below in each browser. Each difference is about 0.01 of the image's pixels. Apart from the new controls and what the list below names for each image, nothing in the images moves.

In the app it differs: at 1280 px and the browser's default text size, the wide toolbar takes a second row for "Hilfe", which it didn't take before the button, so the calendar starts one control row lower. The commit "Fit the e2e tests to the help button and name the missing help block as text" moved an e2e test for it.

The failing images, each in Chromium and in Firefox, with what changed (62 in all):

- `toolbar-light`, `toolbar-dark`, `toolbar-forced-colors`: the wide bar has "Hilfe" with its icon after the language switch, on the bar's second row. The compact bar is unchanged.
- `file-status-light`, `file-status-dark`: the wide bar has "Hilfe" after the language switch, on its second row. The compact bar is unchanged. Both download notes have the button "Mehr dazu" before the close button, which opens the how-to `firefox-saving`, and the setting's new name „Jedes Mal nachfragen, wo eine Datei gespeichert werden soll“ in their text. In the wide frame the buttons sit beside the text; in the narrow frame they sit below it, so that note grows by a row.
- `controls-light`, `controls-dark`, `controls-forced-colors`: the icon row "Symbole" ends with the new icon `help`. They also have a new row "Schaltfläche im Link-Stil" ("Link-style button") after "Hauptschaltfläche", with the `Button` link look of the start screen's "Neu hier? Erste Schritte" in the states Normal, Maus darüber, Beim Drücken, Fokus and Deaktiviert: muted underlined text without border or fill. The rows below it move down, and each image grows from 949 to 1088 px, in Chromium and in Firefox.
- `main-tiles-light`, `main-tiles-dark`, `main-columns-light`, `main-columns-dark`, `main-tiles-forced-colors`: the main screen's toolbar has "Hilfe" after the language switch.
- `main-tiles-768-light`, `main-tiles-768-dark`, `main-columns-768-light`, `main-columns-768-dark`: the same, on the toolbar's third row.
- `main-tiles-1100-light`, `main-tiles-1100-dark`, `main-columns-1100-light`, `main-columns-1100-dark`: the same.
- `main-tiles-1920-light`, `main-tiles-1920-dark`, `main-columns-1920-light`, `main-columns-1920-dark`: the same, at the end of the toolbar's single row.
- `main-tiles-rtl-light`, `main-columns-rtl-light`: the same, in right-to-left text.
- `dialog-light`, `dialog-dark`: the dialog "Datei öffnen" has the "?" (icon button `help`, named "Hilfe zu „Datei öffnen“") at the end of its title row, which makes the row taller by the button's height; below the text it has the new text field "Ordner" and the button "Optionen", which open in the e2e tests of `e2e/help-dialogs.spec.ts`. The dialog grows and stays centred. The images of `dialog-scroll`, a dialog without help, are unchanged.
- `day-detail-light`, `day-detail-dark`: each of the 40 inline day details has the "?" (icon button `help`, named "Hilfe zu „Details für {date}“") at the end of its heading row. The row is as tall as the button, so each detail grows by a few pixels and the image by 204 px, from 6731 to 6935 px in Chromium. Nothing else in a detail moves. These two were run in Chromium only; Firefox shows the same button and will differ the same way.

The gallery is checked only in Chromium and Firefox: `e2e/gallery.spec.ts` skips WebKit, so WebKit has no gallery baselines. A full run at the end of the help work package failed on these 31 images per browser and on no other gallery image.

## Acceptance criteria

- [x] The maintainer has looked at the changed images and decided whether to replace the baselines.
- [x] If yes, the baselines are replaced and `e2e/gallery.spec.ts` passes in Chromium and Firefox.

## Notes

Question: replace the baselines of the images above with the new ones?

Options:

- replace them as they are;
- ask for a change to the toolbar's help group first;
- show "Hilfe" as an icon button without its label in the wide toolbar, which takes less room in the bar.

Recommendation: replace them with `npm run test:e2e:update` once looked at, keeping the labelled button: a labelled "Hilfe" is found without knowing the icon. The only change in each image is the new button or icon, which the built-in help adds on purpose, and in the dialog images the field and the menu button that the tests of the key `?` need.

The maintainer approved replacing the baselines as they are on 30 November 2026, keeping the labelled "Hilfe" button. All 62 images were replaced with `--update-snapshots=changed` on `e2e/gallery.spec.ts` in Chromium and Firefox, after a run of that spec had failed on exactly these images; `npm run test:e2e:update` would have rewritten every screenshot of all three browsers. The gallery passes in Chromium and Firefox.
