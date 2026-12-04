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
| controls | `--r-control-hover`, `--r-control-edge`, `--r-leave-switch` for a leave switch of the day detail where no leave is taken, which is `--r-border` in "Standard" |
| overlays | `--r-shadow` for the popover's shadow, `--r-backdrop` for the sheet's and the dialog's backdrop |
| day numbers | `--r-on-leave` on a whole day of own leave, `--r-on-share` on a share of leave, own or mandatory, which is `--r-on-leave` in "Standard", `--r-on-mandatory` on a whole day of mandatory leave, `--r-leave-aura` for the halo around digits on leave, which in "Standard" is the surface colour |
| patterns | `--r-day-pattern` for the hatches and dots of the day types |
| paper | `--r-print-paper`, `--r-print-ink`, `--r-print-line`, `--r-print-muted` for the printed sheets ([Paper](print.md#paper)) |

## Colour schemes

A colour scheme gives every colour role one value for light and one for dark mode. The built-in schemes are "Standard" (id `standard`), "High contrast" (id `contrast`) and "Colorblind-friendly" (id `cvd`).

- "Standard" is the block `:root` in `@layer tokens` of `tokens.css`.
- Every other scheme is a block `:root[data-scheme="<id>"]` in the same layer. It overrides colour roles with its own `light-dark()` values, with one colour for both modes, or with `var()` of another role; a role it doesn't set keeps Standard's value. The attribute `data-scheme` on `<html>` selects the scheme; without it the scheme is "Standard". `App.svelte` sets it from the device setting `scheme` ([Settings](settings.md#controls)) in the same `$effect.pre` as `color-scheme`, so the first content already shows the stored scheme, and leaves it out for "standard".
- Only colour roles start with `--r-`. The contrast test reads every `--r-` property of a block as a colour ([Contrast](#contrast)).
- A source with its own colour (`{ "rgb": … }` in the file) keeps it in the file, but the app draws the source like the accent slot of its place in the sources list ([Panel](calendar-sources.md#panel)). That slot follows the scheme like every slot, so the contrast and distance targets of each scheme cover every source line.

### Non-colour properties

What differs per scheme apart from colour is a custom property of its own in the same blocks. `:root` holds Standard's value, a scheme block its own. `DayCell.svelte`, `LeaveBar.svelte` and `DayDetail.svelte` in `src/ui/calendar/` read them:

| Property | What | "Standard" | "High contrast" | "Colorblind-friendly" |
| --- | --- | --- | --- | --- |
| `--text-halo` | the `text-shadow` of text in the text colour on the day's fills: a day number without leave, the day detail's labels on the required-work bar, on the leave bar's switches that aren't pressed and on its blocks of time without work | `none` | 1 px in the surface colour on all four sides | `none` |
| `--on-leave-halo` | the `text-shadow` of a day number on a whole day of own leave and of a pressed leave switch's label | 2 px and 1 px blurred in `--r-leave-aura` | 1 px in `--r-leave-aura` on all four sides | 1 px in `--r-leave-aura` on all four sides |
| `--on-share-halo` | the `text-shadow` of a day number on a share of leave, own or mandatory | as `--on-leave-halo` | as `--text-halo` | 2 px and 1 px blurred in the surface colour |
| `--on-mandatory-halo` | the `text-shadow` of a day number on mandatory leave and of the leave bar's block of mandatory leave | `none` | as `--on-leave-halo` | `none` |
| `--removing-halo` | the `text-shadow` of a day number on own leave, whole or a share, that a drag which removes leave previews, where the digits take the text colour | 2 px and 1 px blurred in the surface colour | as `--text-halo` | as "Standard" |
| `--selection-width` | the width of the selection ring inside the cell, also of a drag's preview ring | `2px` | `3px` | `2px` |
| `--selection-gap` | the gap in the surface colour inside the selection ring | `1px` | `1px` | `1px` |

### High contrast

"High contrast" is for people with low vision. Its neutrals are pure greys, without `--nh` and `--nk`.

| Role | Light mode | Dark mode |
| --- | --- | --- |
| `--r-surface`, also `--r-surface-raised` and `--r-workday` | `oklch(100% 0 0)` | `oklch(0% 0 0)` |
| `--r-surface-sunken` | `oklch(95% 0 0)` | `oklch(17% 0 0)` |
| `--r-border`, also `--r-border-strong` | `oklch(42% 0 0)` | `oklch(72% 0 0)` |
| `--r-text`, also `--r-primary`, `--r-focus`, `--r-selection`, `--r-leave-aura` and `--r-on-share` | `oklch(0% 0 0)` | `oklch(100% 0 0)` |
| `--r-text-muted` | `oklch(38% 0 0)` | `oklch(80% 0 0)` |
| `--r-primary-hover` | `oklch(30% 0 0)` | `oklch(85% 0 0)` |
| `--r-on-primary`, `--r-on-leave`, `--r-on-mandatory`, `--r-mandatory-stripe` | the surface colour | the surface colour |
| `--r-control-hover` | `oklch(92% 0 0)` | `oklch(25% 0 0)` |
| `--r-control-edge` | `oklch(25% 0 0)` | `oklch(72% 0 0)` |
| `--r-weekend` | `oklch(90% 0 0)` | `oklch(28% 0 0)` |
| `--r-holiday` | `oklch(93% 0.07 95)` | `oklch(30% 0.06 95)` |
| `--r-half-required` | `oklch(96% 0 0)` | `oklch(20% 0 0)` |
| `--r-leave-full`, `--r-leave-half` | `oklch(43% 0.135 257)` | `oklch(81% 0.095 245)` |
| `--r-mandatory` | `oklch(40% 0.16 300)` | `oklch(80% 0.11 300)` |
| `--r-leave-switch` | `oklch(90% 0 0)` | `oklch(30% 0 0)` |
| `--r-day-pattern`, opaque | `oklch(35% 0 0)` | `oklch(80% 0 0)` |
| `--r-other-plan` | `oklch(48% 0.21 330)` | `oklch(78% 0.15 340)` |
| `--r-overdraft` | `oklch(42% 0.16 27)` | `oklch(80% 0.11 25)` |
| `--r-today` | `oklch(52% 0.13 52)` | `oklch(80% 0.13 60)` |
| `--r-info-band` | `oklch(94% 0 0)` | `oklch(17% 0 0)` |
| `--r-accent-1` | `oklch(56% 0.117 236)` | `oklch(73.5% 0.117 236)` |
| `--r-accent-2` | `oklch(58.1% 0.158 48)` | `oklch(68.6% 0.17 48)` |
| `--r-accent-3` | `oklch(45% 0.095 105)` | `oklch(90.2% 0.172 105)` |
| `--r-accent-4` | `oklch(50% 0.118 346)` | `oklch(68.9% 0.118 346)` |
| `--r-accent-5` | `oklch(55% 0.114 165)` | `oklch(65.5% 0.13 165)` |
| `--r-accent-6` | `oklch(55% 0 0)` | `oklch(80% 0 0)` |
| `--r-accent-7` | the text colour | the text colour |
| `--r-accent-8` | `oklch(40% 0.094 60)` | `oklch(80% 0.12 77)` |

- Leave is a solid fill and the strongest mark. Mandatory leave is striped with the surface colour, so it reads lighter than leave.
- The day-type fills are light in light mode and dark in dark mode. Their pattern is opaque, and its shape differs per day type.
- Every day number, and every label on the day detail's bars, has a halo against the colour behind it ([Non-colour properties](#non-colour-properties)). The digits and labels on a whole day of leave and of mandatory leave are the surface colour with a halo in the text colour. A share's number is the text colour with its halo in the surface colour.
- The other plan's hue is 340 in dark mode and 330 in light mode.
- Another plan keeps its 2 px dashed border, in its own colour.
- The primary action is the text colour with the surface colour on it.

### Colorblind-friendly

"Colorblind-friendly" is for people with a colour vision deficiency. It takes the Okabe-Ito colours (Okabe and Ito, *Color Universal Design*), darkened or lightened where a mark must reach 3:1. Surfaces, borders, text, the primary action, the weekend and required work ½ keep Standard's values; so do the non-colour properties but the leave halo and the halo on a share ([Non-colour properties](#non-colour-properties)).

| Role | Light mode | Dark mode |
| --- | --- | --- |
| `--r-leave-full`, `--r-leave-half` | `oklch(53.2% 0.131 244)` | `oklch(53.2% 0.131 244)` |
| `--r-on-leave` | `white` | `white` |
| `--r-on-share` | the text colour | the text colour |
| `--r-leave-aura` | the text colour, `oklch(22% …)` | the surface colour, `oklch(21.5% …)` |
| `--r-mandatory` | `oklch(66.7% 0.138 77)` | `oklch(75.3% 0.157 77)` |
| `--r-mandatory-stripe` | 72 % mandatory leave, the rest white | 72 % mandatory leave, the rest white |
| `--r-on-mandatory` | `oklch(22% …)` | `oklch(17% …)` |
| `--r-holiday` | `oklch(94% 0.07 105)` | `oklch(35% 0.07 105)` |
| `--r-focus`, `--r-selection` | the text colour | the text colour |
| `--r-other-plan` | `oklch(37% 0.17 325)` | `oklch(56.5% 0.29 303)` |
| `--r-overdraft` | `oklch(55% 0.145 48)` | `oklch(70.1% 0.15 48)` |
| `--r-today` | `oklch(62.1% 0.169 48)` | `oklch(62.1% 0.169 48)` |
| `--r-accent-1`, sky blue | `oklch(65.9% 0.117 236)` | `oklch(73.5% 0.117 236)` |
| `--r-accent-2`, vermilion | `oklch(62.1% 0.169 48)` | `oklch(62.1% 0.169 48)` |
| `--r-accent-3`, reddish purple | `oklch(55% 0.118 346)` | `oklch(67.9% 0.118 346)` |
| `--r-accent-4`, brown or tan | `oklch(59.2% 0.088 77)` | `oklch(82.5% 0.07 77)` |
| `--r-accent-5`, bluish green | `oklch(62% 0.13 165)` | `oklch(62% 0.13 165)` |
| `--r-accent-6`, yellow | `oklch(50% 0.106 105)` | `oklch(90.2% 0.172 105)` |
| `--r-accent-7`, grey | `oklch(50% 0 0)` | `oklch(65% 0 0)` |
| `--r-accent-8`, ink | `oklch(22% 0 0)` | `oklch(93% 0 0)` |

The neutral values marked `…` take `--nh` and `--nk` as Standard's do ([Neutral surfaces](#neutral-surfaces)).

- Leave is Okabe-Ito's blue with white digits on a whole day. Their halo is crisp, 1 px on all four sides: the text colour in light mode, the surface colour in dark mode. A share's number is the text colour with Standard's blurred halo in the surface colour.
- Mandatory leave is orange with dark digits in both modes. Its second stripe is lighter than the first, not darker as in "Standard".
- The holiday fill is yellow, at 35 % lightness in dark mode.
- Accent 3 is `oklch(55% 0.118 346)` in light mode, darker than Okabe-Ito's 67.9 %.
- Accent 4 is Okabe-Ito's orange darkened to a brown in light mode and paled to a tan in dark mode. It keeps 0.090 ΔE OK from mandatory leave in light mode and 0.113 in dark mode, under normal vision.
- Another plan takes a purple no accent uses: darker than every accent in light mode, a vivid violet in dark mode. Its ΔE OK from each accent and from mandatory leave is at least 0.15 in light mode and 0.11 in dark mode, under normal vision and the three simulations.
- Some pairs of accents come closer than 0.05 ΔE OK under one simulation ([Targets of Colorblind-friendly](#targets-of-colorblind-friendly)). The lanes of such a pair are always told apart by the sources' names in the cell's label and in the day detail. With up to nine sources that each keep the accent slot of their place (`sourceAccent` in `src/ui/calendar/cell-lanes.ts`), they also differ by their line style, which follows the source's place in the sources list (`lineStyle`).
- Overdraft and today are both vermilion, in different forms: the overdraft is text, today a ring. Two accents share a colour with another role, each in a form of its own. Accent 2 has today's vermilion: a source's lane against today's ring. Accent 8 is the ink, the text colour without a tint, which also draws focus and selection: a lane against an outline or a ring. No accent has mandatory leave's orange.

## Mode

The mode is light, dark or automatic. Automatic follows `prefers-color-scheme`, also when it changes while the app is open.

- The main screen's toolbar sets the mode with "Darstellung" ("Color mode"): "Hell", "Dunkel" and "Automatisch" ("Light", "Dark" and "Auto"). It is automatic until the user chooses another. The device remembers the choice ([What is stored where](files.md#what-is-stored-where)), and the next start shows it once the stored settings are read or the wait for them is over. When the wait ends first, the first content is in the automatic mode; a late read may still set the stored one.
- In "Standard" each token in the tables under [Colour roles](#colour-roles) is `light-dark(<light>, <dark>)`. The exceptions are `--r-on-primary`, which is `white` in both modes, `--r-leave-aura`, which is `var(--r-surface)`, `--r-on-share`, which is `var(--r-on-leave)`, `--r-leave-switch`, which is `var(--r-border)`, and the paper's four tokens, which are the same in both modes. A scheme block may also set a role to `var()` of another role, or to one colour for both modes. The mixed colours below and the fills under [Patterns](#patterns) are built from these tokens.
- The mode is `color-scheme` on `<html>`: `light`, `dark`, or `light dark` for automatic (`src/ui/App.svelte`). `light dark` is also the default in `src/ui/styles/base.css`. With `light dark` the browser picks each value by `prefers-color-scheme`, without a script.
- Three colours are `color-mix()` in oklab of other roles and follow the mode with them:
  - `--r-mandatory-stripe`, the second stripe of mandatory leave: in "Standard" 72 % mandatory leave, the rest the text colour ("High contrast" sets it to the surface colour, "Colorblind-friendly" mixes in white);
  - `--r-preview`, the tint of a previewed range: 35 % leave full, the rest transparent;
  - `--r-overdraft-hatch`, the hatch of leave that a drag removes: 55 % overdraft, the rest transparent.
- With `prefers-reduced-motion: reduce`, `src/ui/styles/reset.css` sets `transition-duration` and `transition-delay` to `0s` on every element. A mode switch then starts no transition (`e2e/toolbar.spec.ts`).

## Neutral surfaces

In "Standard" the neutral tokens are grey without hue: the surfaces, borders and text, the control hover fill and edge, working day, weekend, required work ½, the info band, the day numbers' colours and the day pattern.

- A neutral token takes its hue from `--nh` and its chroma from `--nk` times a value of its own: `oklch(<lightness> calc(var(--nk) * <chroma>) var(--nh))`. In light mode `--r-surface-raised` and `--r-on-mandatory` have a chroma of 0 instead, so `--nk` leaves them grey.
- `:root` sets `--nh` and `--nk` to 0, so the neutrals are pure greys. "High contrast" writes its neutrals as `oklch(<lightness> 0 0)`, so `--nh` and `--nk` don't change them. A tint changes only these two numbers.

## Primary action colour

The primary action colour is navy. It fills the primary button and a pressed button, with white text in both modes:

| Token | Light mode | Dark mode |
| --- | --- | --- |
| `--r-primary` | `oklch(37% 0.11 258)` | `oklch(51% 0.1 258)` |
| `--r-primary-hover` | `oklch(31% 0.1 258)` | `oklch(55% 0.1 258)` |
| `--r-on-primary` | `white` | `white` |

The leave blue is `oklch(64% 0.14 252)` in light mode and `oklch(52% 0.13 250)` in dark mode. In both modes the navy is darker and has less chroma.

In dark mode the primary reaches 3:1 on the surface, and white text reaches 4.5:1 on it and on the hover, which is 4 points lighter.

The leave blue is the only blue fill. `--r-leave-full` and `--r-leave-half` fill leave in the day cell, the leave bar, the allowance bar and the legend. Focus and selection draw lines: outlines and rings. The source accents draw lanes and marks.

## Patterns

Day types differ by pattern as well as by colour, never by colour alone. How each day type is drawn is under [Layers](day-cell.md#layers).

The fills `--r-fill-weekend`, `--r-fill-holiday`, `--r-fill-half-required`, `--r-fill-free` and `--r-fill-mandatory` combine a colour with its pattern. The day cells, the day detail's leave bars and the [legend](allowance-display.md#legend) draw the same fills.

## Other plan colour

In "Standard" `--r-other-plan` is `oklch(40% 0.17 320)` in light mode and `oklch(85% 0.12 320)` in dark mode: a purple-magenta, darker than mandatory leave and the accents in light mode and lighter than them in dark mode. Its chroma in dark mode is the most the sRGB gamut holds at that lightness and hue.

## Contrast

`tests/colours/schemes.test.ts` computes the targets of each built-in scheme in both modes, light and dark, and runs in `npm test`. Each ratio is the WCAG 2.2 contrast ratio, unrounded. A scheme with targets fails when `tokens.css` has no block for it.

### Targets of Standard

The targets of "Standard":

- `--r-text`, `--r-text-muted` and `--r-overdraft`, which is also text in the field errors and the alerts of the [New dialog](new-plan.md), reach at least 4.5:1 on `--r-surface`, `--r-surface-sunken` and `--r-workday`.
- `--r-on-primary` reaches at least 4.5:1 on `--r-primary` and `--r-primary-hover`.
- `--r-border-strong`, the border of controls apart from their bottom edge, reaches at least 3:1 on `--r-surface` and `--r-surface-sunken`.
- `--r-focus` and `--r-primary` reach at least 3:1 on `--r-surface`.
- Leave (`--r-leave-full`, `--r-leave-half`), mandatory leave, the other plan, today and the selection reach at least 3:1 on `--r-surface`.
- The day number reaches at least 4.5:1: `--r-on-leave` on the leave blue, `--r-on-share` on `--r-surface`, `--r-on-mandatory` on mandatory leave.
- The accents 1 to 8 reach at least 3:1 on `--r-surface`.
- `--r-other-plan` keeps a ΔE OK (the distance in OKLab) of at least 0.08 from each accent and from mandatory leave, under normal vision.
- Each accent keeps a ΔE OK of at least 0.08 from mandatory leave, under normal vision.

No target in "Standard" covers `--r-border`, `--r-control-edge`, the day-type fills (weekend, holiday, required work ½) or their patterns: they stay below 3:1 on the surface. The day type is shown by fill and pattern together. For them the app relies on "High contrast" as WCAG's conforming alternate version, whose targets cover the borders and the day-type patterns ([Contrast approach](accessibility.md#contrast-approach)).

### Targets of High contrast

The targets of "High contrast":

- `--r-text`, `--r-text-muted` and `--r-overdraft` reach at least 7:1 on `--r-surface`, `--r-surface-sunken` and `--r-workday`; `--r-text` and `--r-text-muted` also on `--r-weekend`, `--r-holiday`, `--r-half-required` and `--r-leave-switch`.
- `--r-on-primary` reaches at least 7:1 on `--r-primary` and `--r-primary-hover`.
- `--r-border`, `--r-border-strong` and `--r-control-edge` reach at least 7:1 on `--r-surface` and `--r-surface-sunken`; `--r-focus` and `--r-primary` on `--r-surface`.
- Leave, mandatory leave, the other plan, today and the selection reach at least 4.5:1 on `--r-surface`. Leave also reaches 4.5:1 on `--r-weekend`, `--r-holiday` and `--r-half-required`.
- The day number reaches at least 7:1: `--r-on-leave` on the leave blue, `--r-on-share` on `--r-surface`, `--r-on-mandatory` on mandatory leave.
- `--r-day-pattern` reaches at least 3:1 on `--r-weekend`, `--r-holiday` and `--r-half-required`. The values reach 7:1.
- The accents 1 to 8 reach at least 4.5:1 on `--r-surface` in light mode and 7:1 in dark mode.
- Every pair of accents keeps a ΔE OK of at least 0.02, as the minimum over normal vision and simulated protanopia, deuteranopia and tritanopia. The pairs under 0.05 are named in the test, and the test fails when a named pair rises to 0.05 or another pair falls under it. In light mode they are accents 1 and 5, 5 and 6, and 3 and 8; in dark mode none. The lanes of such a pair differ as under [Colorblind-friendly](#colorblind-friendly).
- `--r-other-plan` keeps a ΔE OK of at least 0.08 from each accent and from mandatory leave, under normal vision.
- Each accent keeps a ΔE OK of at least 0.08 from mandatory leave, under normal vision.
- Every colour role lies in the sRGB gamut, within 1e-4 per linear channel.

### Targets of Colorblind-friendly

The targets of "Colorblind-friendly":

- `--r-text`, `--r-text-muted` and `--r-overdraft` reach at least 4.5:1 on `--r-surface`, `--r-surface-sunken` and `--r-workday`; `--r-text` and `--r-text-muted` also on `--r-weekend`, `--r-holiday`, `--r-half-required` and `--r-leave-switch`.
- `--r-on-primary` reaches at least 4.5:1 on `--r-primary` and `--r-primary-hover`.
- `--r-border-strong` reaches at least 3:1 on `--r-surface` and `--r-surface-sunken`; `--r-focus` and `--r-primary` on `--r-surface`.
- Leave, mandatory leave, the other plan, today and the selection reach at least 3:1 on `--r-surface`.
- The day number reaches at least 4.5:1: `--r-on-leave` on the leave blue, `--r-on-share` on `--r-surface`, `--r-on-mandatory` on mandatory leave.
- The accents 1 to 8 reach at least 3:1 on `--r-surface`.
- Leave keeps a ΔE OK of at least 0.08 from each accent and from mandatory leave, as the minimum over normal vision and the three simulations.
- Every pair of accents keeps a ΔE OK of at least 0.02, with the same minimum. The pairs under 0.05 are named in the test, as in "High contrast": in light mode accents 1 and 5, 2 and 4, 2 and 6, and 6 and 7; in dark mode 3 and 7, 5 and 7, and 6 and 8. Each named pair comes close under one simulation only. Their lanes differ as under [Colorblind-friendly](#colorblind-friendly).
- `--r-other-plan` keeps a ΔE OK of at least 0.08 from each accent and from mandatory leave, as the minimum over normal vision and the three simulations.
- Each accent keeps a ΔE OK of at least 0.08 from mandatory leave, under normal vision.
- Every colour role lies in the sRGB gamut, within 1e-4 per linear channel.

### Gamut and translucent colours

Some tokens of "Standard" lie outside the sRGB gamut: `--r-today`, the accents 1, 2, 5 and 6 in light mode, and `--r-focus` and `--r-selection` in dark mode. The test maps each colour into the gamut before computing, by lowering its chroma with lightness and hue kept. This approximates how a browser maps the colour into sRGB. A translucent colour is mixed over its background in encoded sRGB first.

axe-core checks the contrast of text in the component gallery, in every built-in scheme, and on the main screens, in both modes ([Test levels](test-strategy.md#test-levels)).
