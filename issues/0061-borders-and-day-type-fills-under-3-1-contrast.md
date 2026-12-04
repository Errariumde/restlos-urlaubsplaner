---
status: done
priority: 2
area: UI, colours
branch: wp-colour-schemes
created: 2026-11-21
closed: 2026-12-04
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Borders and day-type fills under 3:1 contrast

## Problem

The contrast target decided for the colours is: text tokens at least 4.5:1, borders and day-type fills at least 3:1, each against their surface. The text tokens meet it. Several borders and fills of the scheme "Standard" in `src/ui/styles/tokens.css` don't, against `--r-surface` (ratios computed from the oklch values). The table shows the values before the contrast test of the colour schemes; since then `--r-primary` in dark mode reaches 3:1:

| Token | Light | Dark |
| --- | --- | --- |
| `--r-border` | 1.5:1 | 1.6:1 |
| `--r-weekend` | 1.3:1 | 1.2:1 |
| `--r-holiday` | 1.3:1 | 1.7:1 |
| `--r-half-required` | 1.1:1 | 1.1:1 |
| `--r-primary` | 10.4:1 | 2.9:1 |
| `--r-control-edge` | 9.9:1 | 2.1:1 |

`--r-border-strong` (4.4:1 or more) and the leave blue (3.2:1 or more) meet it. axe-core checks only the contrast of text, so no test catches the others.

## Context

Found while moving "Colors, light and dark mode" out of the spec into `docs/dev/en/reference/colors.md`; its "Contrast" section states the ratios as built. The day types also differ by pattern, but `--r-day-pattern` is the text colour at about 14 % opacity, so the patterns are faint too.

## Acceptance criteria

- [x] Either the tokens reach the target in both modes, with the day types still told apart, or the target is narrowed to what WCAG 2.2 success criterion 1.4.11 (non-text contrast) asks, and the reason is written down.
- [x] `docs/dev/en/reference/colors.md`, "Contrast", states the result.
- [x] A unit test computes the ratios of the tokens the target names, so a token change can't break it unseen.

## Notes

- Options: darken the day-type colours and `--r-border` (changes the calendar's look a lot); narrow the target to the boundaries of controls and to graphics needed to understand the day, which WCAG asks for, keeping dividers and fills light; or strengthen only the patterns.
- Recommendation: narrow the target to the WCAG requirement, raise the patterns' contrast so the day types are told apart at 3:1, and keep the dividers light. A divider is not a control's boundary.
- The target of the scheme "Standard" is now stated in `docs/dev/en/reference/colors.md`, "Contrast", and tested in `tests/colours/schemes.test.ts`: it has no target for `--r-border`, `--r-control-edge`, the day-type fills or their patterns. The decision on the day types follows with the scheme "High contrast" in this colour work.
- `--r-primary` in dark mode is now `oklch(51% 0.1 258)` and reaches 3.03:1 on the surface (hover `oklch(55% 0.1 258)`; white text on both 4.5:1 or more).

## Resolution

The second option: the target of "Standard" is narrowed to what WCAG 2.2 asks. "Standard" reaches 4.5:1 for text and 3:1 for the boundaries of controls, the focus and the marks of the plan; its day-type fills, their patterns, `--r-border` and `--r-control-edge` keep their quiet look below 3:1. Its day types rely on "High contrast" as WCAG's conforming alternate version, reached through the setting "Farbschema" ("Color scheme") and named in the help: there each day-type pattern reaches at least 3:1 on its fill (the values reach 7:1), and borders reach 7:1. `tests/colours/schemes.test.ts` checks both schemes' targets. The approach is in `docs/dev/en/reference/accessibility.md`, "Contrast approach", the targets in `docs/dev/en/reference/colors.md`, "Contrast", and the reasons, with the rejected options, in `docs/dev/en/explanation/colour-choices.md`.
