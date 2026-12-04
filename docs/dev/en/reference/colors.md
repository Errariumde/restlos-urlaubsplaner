<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Colours

Every colour of the UI is a token in `src/ui/styles/tokens.css`. Outside that file the styles use only these tokens, `transparent`, `currentColor` and system colours.

## Colour roles

A colour role is a custom property `--r-<role>` on `:root`. The roles of the calendar:

| Role | Token |
| --- | --- |
| working day | `--r-workday` |
| weekend | `--r-weekend` |
| holiday | `--r-holiday` |
| required work ½ | `--r-half-required` |
| leave full | `--r-leave-full` |
| leave half | `--r-leave-half` |
| mandatory leave | `--r-mandatory` |
| other plan | `--r-other-plan` |
| overdraft | `--r-overdraft` |
| today | `--r-today` |
| focus | `--r-focus` |
| selection | `--r-selection` |
| info band | `--r-info-band` |
| accent 1 to 8, the colours of calendar sources | `--r-accent-1` to `--r-accent-8` |

Leave full and leave half have the same blue in each mode. Focus and selection have the same values.

The roles of the surfaces, the text and the controls:

| Group | Tokens |
| --- | --- |
| surfaces | `--r-surface`, `--r-surface-raised`, `--r-surface-sunken` |
| borders | `--r-border`, `--r-border-strong` |
| text | `--r-text`, `--r-text-muted` |
| primary action | `--r-primary`, `--r-primary-hover`, `--r-on-primary` |
| controls | `--r-control-hover`, `--r-control-edge` |
| overlays | `--r-shadow` for the popover's shadow, `--r-backdrop` for the sheet's and the dialog's backdrop |
| day numbers | `--r-on-leave` on leave, `--r-on-mandatory` on mandatory leave, `--r-leave-aura` for the halo around digits on leave, which is the surface colour |
| patterns | `--r-day-pattern` for the hatches and dots of the day types |
| paper | `--r-print-paper`, `--r-print-ink`, `--r-print-line`, `--r-print-muted` for the printed sheets ([Paper](print.md#paper)) |

## Colour schemes

A colour scheme gives every colour role one value for light and one for dark mode. The app has one scheme, "Standard": the values in `tokens.css`.

## Mode

The mode is light, dark or automatic. Automatic follows `prefers-color-scheme`, also when it changes while the app is open.

- The main screen's toolbar sets the mode with "Darstellung" ("Color mode"): "Hell", "Dunkel" and "Automatisch" ("Light", "Dark" and "Auto"). It is automatic until the user chooses another. The device remembers the choice ([What is stored where](files.md#what-is-stored-where)), and the next start shows it once the stored settings are read or the wait for them is over. When the wait ends first, the first content is in the automatic mode; a late read may still set the stored one.
- Each token in the tables under [Colour roles](#colour-roles) is `light-dark(<light>, <dark>)`. The exceptions are `--r-on-primary`, which is `white` in both modes, `--r-leave-aura`, which is `var(--r-surface)`, and the paper's four tokens, which are the same in both modes. The mixed colours below and the fills under [Patterns](#patterns) are built from these tokens.
- The mode is `color-scheme` on `<html>`: `light`, `dark`, or `light dark` for automatic (`src/ui/App.svelte`). `light dark` is also the default in `src/ui/styles/base.css`. With `light dark` the browser picks each value by `prefers-color-scheme`, without a script.
- Three colours are `color-mix()` in oklab of other roles and follow the mode with them:
  - `--r-mandatory-stripe`, the second stripe of mandatory leave: 72 % mandatory leave, the rest the text colour;
  - `--r-preview`, the tint of a previewed range: 35 % leave full, the rest transparent;
  - `--r-overdraft-hatch`, the hatch of leave that a drag removes: 55 % overdraft, the rest transparent.
- With `prefers-reduced-motion: reduce`, `src/ui/styles/reset.css` sets `transition-duration` and `transition-delay` to `0s` on every element. A mode switch then starts no transition (`e2e/toolbar.spec.ts`).

## Neutral surfaces

The neutral tokens are grey without hue: the surfaces, borders and text, the control hover fill and edge, working day, weekend, required work ½, the info band, the day numbers' colours and the day pattern.

- A neutral token takes its hue from `--nh` and its chroma from `--nk` times a value of its own: `oklch(<lightness> calc(var(--nk) * <chroma>) var(--nh))`. In light mode `--r-surface-raised` and `--r-on-mandatory` have a chroma of 0 instead, so `--nk` leaves them grey.
- `:root` sets `--nh` and `--nk` to 0, so the neutrals are pure greys. A tint changes only these two numbers.

## Primary action colour

The primary action colour is navy. It fills the primary button and a pressed button, with white text in both modes:

| Token | Light mode | Dark mode |
| --- | --- | --- |
| `--r-primary` | `oklch(37% 0.11 258)` | `oklch(50% 0.1 258)` |
| `--r-primary-hover` | `oklch(31% 0.1 258)` | `oklch(54% 0.1 258)` |
| `--r-on-primary` | `white` | `white` |

The leave blue is `oklch(64% 0.14 252)` in light mode and `oklch(52% 0.13 250)` in dark mode. In both modes the navy is darker and has less chroma.

The leave blue is the only blue fill. `--r-leave-full` and `--r-leave-half` fill leave in the day cell, the leave bar, the allowance bar and the legend. Focus and selection draw lines: outlines and rings. The source accents draw lanes and marks.

## Patterns

Day types differ by pattern as well as by colour, never by colour alone. How each day type is drawn is under [Layers](day-cell.md#layers).

The fills `--r-fill-weekend`, `--r-fill-holiday`, `--r-fill-half-required`, `--r-fill-free` and `--r-fill-mandatory` combine a colour with its pattern. The day cells, the day detail's leave bars and the [legend](allowance-display.md#legend) draw the same fills.

## Contrast

In both modes, against `--r-surface`:

- `--r-text` and `--r-text-muted` reach at least 4.5:1, also against `--r-surface-sunken` and the working-day colour.
- `--r-overdraft`, also used as text in the field errors and the alerts of the [New dialog](new-plan.md), reaches at least 4.5:1.
- `--r-border-strong`, the border of controls apart from their bottom edge, reaches at least 3:1, also against `--r-surface-sunken`.
- The leave blue reaches at least 3:1. The day number on it, in `--r-on-leave`, reaches about 5:1.
- `--r-border` and the colours of weekend, holiday and required work ½ stay below 3:1, and so do `--r-primary` and `--r-control-edge` in dark mode.

axe-core checks the contrast of text in the component gallery and on the main screens in both modes ([Test levels](test-strategy.md#test-levels)). Issue 0061 (borders and day-type fills under 3:1 contrast) tracks the colours below 3:1.
