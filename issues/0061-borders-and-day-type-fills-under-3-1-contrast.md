---
status: open
priority: 2
area: UI, colours
branch:
created: 2026-11-21
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Borders and day-type fills under 3:1 contrast

## Problem

The contrast target decided for the colours is: text tokens at least 4.5:1, borders and day-type fills at least 3:1, each against their surface. The text tokens meet it. Several borders and fills of the scheme "Standard" in `src/ui/styles/tokens.css` don't, against `--r-surface` (ratios computed from the oklch values):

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

- [ ] Either the tokens reach the target in both modes, with the day types still told apart, or the target is narrowed to what WCAG 2.2 success criterion 1.4.11 (non-text contrast) asks, and the reason is written down.
- [ ] `docs/dev/en/reference/colors.md`, "Contrast", states the result.
- [ ] A unit test computes the ratios of the tokens the target names, so a token change can't break it unseen.

## Notes

- Options: darken the day-type colours and `--r-border` (changes the calendar's look a lot); narrow the target to the boundaries of controls and to graphics needed to understand the day, which WCAG asks for, keeping dividers and fills light; or strengthen only the patterns.
- Recommendation: narrow the target to the WCAG requirement, raise the patterns' contrast so the day types are told apart at 3:1, and keep the dividers light. A divider is not a control's boundary.
