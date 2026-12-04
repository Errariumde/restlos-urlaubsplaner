---
status: open
priority: 2
area: colours, settings, file format
branch:
created: 2026-12-02
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Own colour schemes and their editor

## Problem

Version 1 plans own colour schemes besides the built-in ones: a simple editor with one colour per role and mode and a preview on a sample month, duplicating a built-in scheme, the own schemes in the device settings and in the settings export, and a plan file's or rule set's `theme` with the question "Farben aus der Datei verwenden?" ("Use colors from file?"). None of it is built. The roadmap's version 1 names "a simple color editor with one color per role" (`docs/dev/en/explanation/roadmap.md`).

## Context

- The built-in schemes "Standard", "High contrast" and "Colorblind-friendly" are token blocks in `src/ui/styles/tokens.css`, switched by `data-scheme` on `<html>`; the device setting `scheme` holds a scheme's id (`docs/dev/en/reference/colors.md`, "Colour schemes"; `docs/dev/en/reference/settings.md`). An own scheme was planned to write the colour roles with `style.setProperty()`, which beats the token blocks, and to keep the non-colour properties of the built-in scheme it starts from.
- `theme` in plan files and rule sets is stored and written back unchanged, without a defined content (`docs/dev/en/reference/file-format.md`, "Color scheme").
- The contrast test of the schemes computes ratios and colour-vision distances from `tokens.css`; an editor would show warnings only in version 3.

## Acceptance criteria

- [ ] A design settles the editor, the storage, the settings file's keys beside `scheme`, the content of `theme` and the question on opening a file with one.
- [ ] Built as the design says, with the reference pages and the help.

## Notes

- Its spec sections: "Colors, light and dark mode" (user schemes and the editor), "What is stored where" (own color schemes; the question on a file's scheme), "Files: plan file, rule set and settings" (own color schemes in the settings export), "Controls, icons and fonts" (the color picker `<input type="color">`).
- An own scheme starts from a built-in scheme and inherits its non-colour properties: the halos `--text-halo`, `--on-leave-halo`, `--on-share-halo`, `--on-mandatory-halo` and `--removing-halo`, and the selection ring's `--selection-width` and `--selection-gap` (`docs/dev/en/reference/colors.md`, "Non-colour properties"). It sets only the colour roles.
- An editor's preview on a sample month that sets the roles on the preview element, not on `<html>`, must declare the derived properties again on that element: the fills `--r-fill-*` and the mixes such as `--r-preview`, `--r-overdraft-hatch` and `--r-mandatory-stripe`. A custom property that refers to others takes their values where it is declared, on `:root`, so without that the preview would draw the patterns and mixes of the page's scheme.
- `docs/dev/en/reference/colors.md`, "Colorblind-friendly", and the help topic `colors` say that with up to nine sources in their default slots, the lanes of a close pair of accents also differ by line style. Nine follows from `sourceAccent` and `lineStyle` in `src/ui/calendar/cell-lanes.ts` and from the close pairs that `tests/colours/schemes.test.ts` lists for "High contrast" and "Colorblind-friendly": at ten sources, places 4 and 10 share a style and a close pair in "Colorblind-friendly". No test derives the number. An own scheme brings its own close pairs, so this package either derives the number in a test or stops stating it.
