<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Colour choices

restlos has three built-in colour schemes: "Standard", "High contrast" and "Colorblind-friendly". Each is a block of colour roles in `tokens.css`, selected by an attribute on `<html>`. A unit test computes each scheme's contrast and distance targets from that file. "Standard" keeps its quiet day types below 3:1, and "High contrast" is WCAG's conforming alternate version for them. The facts are in [Colours](../reference/colors.md) and [Contrast approach](../reference/accessibility.md#contrast-approach).

## Why

- **Two more schemes:** "Standard" is light and quiet on purpose. The day types differ by pale fills and faint patterns, and only leave is a strong colour. That fails two groups. People with low vision need strong contrast to tell a weekend from a working day or to see a border. For people with a colour vision deficiency, leave, mandatory leave, another plan and the eight source colours can collapse into a few look-alikes.
- **An attribute on `<html>` and one token block per scheme:** the colours stay in the token file, where the CSS check guards them. The mode stays `color-scheme` with `light-dark()` values and keeps working unchanged. The print root inherits the scheme. A later own scheme can still write the roles with `style.setProperty()`, which beats both.
- **Non-colour properties in the same blocks:** the halos and the selection ring's width differ per scheme too. Keeping them beside the colours gives one mechanism, and a later own scheme inherits them from the built-in scheme it starts from.
- **A unit test that parses `tokens.css`:** the numbers come from the file the browser reads, and the test runs in `npm test`, so `npm run check` fails on a broken target. A token change can't break a target unseen.
- **"Standard"'s narrowed target:** "Standard" reaches 4.5:1 for text and 3:1 for the boundaries of controls, the focus and the marks that carry the plan: leave, mandatory leave, another plan, overdraft, today and the selection. Its day-type fills, their patterns and the dividers keep their quiet look. The day type is also in each cell's label, the day detail and the legend.
- **"High contrast" as the conforming alternate version:** WCAG 2.2 accepts a Level AA conforming alternate version, reached through an accessibility-supported mechanism and named where users look for it ([Understanding Conformance](https://www.w3.org/WAI/WCAG22/Understanding/conformance), technique [C29](https://www.w3.org/WAI/WCAG22/Techniques/css/C29), a style switcher). The setting is a conforming radio group in the settings dialog. The help names "High contrast" where it explains the day types. So "High contrast" must conform fully: every day number has a halo against its fill, and the selection ring is 3 px wide, with a gap in the surface colour, so it shows on leave and against the dark grid.
- **Leave stays the strongest mark in "High contrast":** a scheme that only darkens the colours would lose the day types and the plan. Leave is a solid fill that stands out from each day-type fill, mandatory leave is striped with the surface, and the day types differ by the shape of an opaque pattern.
- **"High contrast"'s halo of the digits on leave and mandatory leave:** a whole day's digits are in the surface colour. Where they cross from the fill onto the surface or onto a stripe of mandatory leave, they would vanish. A halo in the text colour keeps them readable there.
- **The focus and the selection in the text colour in the new schemes:** the text colour stands out from every fill of the day cells, the leave fill included, in both modes.
- **A share's number in the text colour in the new schemes:** most of a half day's number stands on the surface, not on the leave fill. The digits of a whole day, white or the surface colour, would vanish there. The text colour with a halo in the surface colour reads on the surface, and the halo carries it where the share's fill passes under it.
- **Line styles that follow a source's place in the list:** eight accents can't all reach their contrast target on the surface and stay apart under every simulated colour vision deficiency. The sources' names in the cell's label and in the day detail always tell the lanes of a close pair apart. With the default colours of up to nine sources, their line styles differ too. A colour the user picks in the panel can give two sources of the same line style a close pair. So the accents are chosen to keep every pair as far apart as the palette allows.
- **"Standard"'s other plan differs by lightness:** at the lightness of mandatory leave and the accents, few hues keep a ΔE OK of 0.08 from all of them. In dark mode only blue hues do, and blue is reserved for leave. In light mode hues 323 to 329 do, but by less than 0.01: the best is about 0.089, at hue 326. So in both modes the other plan keeps its hue 320 and differs from them by lightness, which gives a margin and one rule for both modes.
- **"High contrast"'s other plan at hue 340 in dark mode:** at the light mode's hue 330 it would be only 0.080 ΔE OK from mandatory leave in dark mode, at the edge of the 0.08 target.
- **"High contrast"'s primary action in the text colour:** blue belongs to leave, and the text colour reaches 7:1 on the surface in both modes.
- **"Colorblind-friendly"'s halo of the white digits on leave:** in light mode a white halo would vanish where the digits cross onto the surface, so the halo is the text colour there; in dark mode it is the surface colour.
- **"Colorblind-friendly"'s mandatory leave with dark digits:** dark digits need a light background, so the second stripe mixes in white and is lighter than the first.
- **"Colorblind-friendly"'s yellow holiday fill:** orange belongs to mandatory leave. In dark mode the fill is 35 %, not 40 %, so the muted text reaches 4.5:1 on it.
- **"Colorblind-friendly"'s accent 3 at 55 % in light mode:** Okabe-Ito's 67.9 % reaches 3.02:1 on the surface, which passes the 3:1 target by a thin margin. 55 % keeps a wider one.
- **"Colorblind-friendly"'s accent 4 as a brown or tan:** Okabe-Ito's orange is mandatory leave's colour. The 0.08 ΔE OK between each accent and mandatory leave keeps a source's lane, colour radio and legend entry from taking mandatory leave's colour.
- **No automatic `prefers-contrast`:** the scheme is a choice the user makes. macOS's "Increase contrast" asks for stronger borders, not another palette.
- **The scheme isn't on the toolbar:** it is chosen rarely, unlike the mode.
- **The `.typ` export stays independent of the scheme:** its templates are documents the user owns and edits, with their own colours. The browser print follows the scheme, with each scheme's light values.

## Rejected alternatives

- **`style.setProperty()` for the built-in schemes:** it puts colour values into TypeScript, outside the token file and the CSS check.
- **One stylesheet per scheme, swapped:** a single-file build has no stylesheets to swap without inlining them all, and the switch would flash.
- **A script beside the checks for the contrast:** one more command for the same numbers, with no gain over a test.
- **Measuring rendered pixels in Playwright:** slow, it depends on anti-aliasing, and the end-to-end run isn't part of `npm run check`.
- **Darkening "Standard"'s fills and patterns to 3:1:** a trial that hatched the day types strongly looked too heavy next to the leave fills, and "Standard" would lose what makes it calm.
- **Strengthening only "Standard"'s patterns:** still visibly heavier, and still under 3:1 unless they become as strong as the darkened fills.
- **A scheme for colour vision deficiency that relies on colour alone:** where two accents collapse under a simulation, the sources' names keep them apart, and with the default colours their line styles too.
