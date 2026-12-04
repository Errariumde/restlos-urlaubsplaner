<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Built-in colour schemes and contrast: design

Branch `wp-colour-schemes` from `wp-about` at `62f52c6`. Issues: 0061 (borders and day-type fills under 3:1 contrast), 0040 (forced colours: day types and the allowance bar), 0129 (the "+" of the lanes is missing in forced colours), 0028 (other-plan colour close to a source accent). Spec: "Colors, light and dark mode" (the schemes besides "Standard" and their print palettes), "What is stored where" (the active colour scheme), "Files: plan file, rule set and settings" (the scheme in the settings export), "Accessibility" (forced colours), "Built-in help" (the chapter "Colors", in part), "Architecture, technology and tests" (the test row "Colors: contrast of the schemes").

The research with its sources and computed values is `2026-12-02-colour-schemes-research.md` beside this design.

## Base

`wp-about` is handed off and waits for the maintainer; it sits on `wp-bundled-rule-sets` (`aa03c55`), which sits on `wp-tooling` at `dadb96c`, which isn't handed off: its Plan 2 (`tooling-nixos`, the dev shell on NixOS 26.11) starts with the release on 3 December 2026 and must land before CI fails on 16 December 2026.

- **The pause:** on or after 2026-12-03 this package pauses for `tooling-nixos` at the end of a task, with every task's work committed.
- **The rebase** after `wp-tooling`'s hand-off: `git rebase --rebase-merges --update-refs --onto wp-tooling dadb96c <newest branch>`, where `<newest branch>` is an open plan branch of this package if there is one, else `wp-colour-schemes`; `--update-refs` moves `wp-bundled-rule-sets`, `wp-about` and `wp-colour-schemes` with it. Then `npm run check` in the new dev shell.

## Intent

restlos has one colour scheme, "Standard". It is light and quiet on purpose: the day types differ by pale fills and faint patterns, and only leave is a strong colour. That works for many people and fails two groups: people with low vision, who need strong contrast to tell a weekend from a working day or to see a border, and people with a colour vision deficiency, for whom leave, mandatory leave, another plan and the eight source colours can collapse into a few look-alikes. Version 1 plans two more built-in schemes for them, "High contrast" and "Color vision deficiency".

Four open issues touch the same tokens: "Standard"'s borders and day-type fills are under 3:1 (issue 0061), forced colours lose the day types and the allowance bar's fill (issue 0040) and the "+" of a fourth lane (issue 0129), and the other-plan colour is close to a source accent (issue 0028). No test computes any contrast today.

## Goals

- The device setting "Farbschema" ("Color scheme") offers "Standard", "Hoher Kontrast" ("High contrast") and a scheme for colour vision deficiency; the choice applies at once, in light and dark mode, on screen and in the browser print, is stored on the device, follows other tabs and travels in the settings export.
- "High contrast" reaches 7:1 for text and at least 3:1 for every border, mark and day-type pattern the calendar needs; "Color vision deficiency" keeps leave, mandatory leave, another plan and the source accents apart under protanopia, deuteranopia and tritanopia.
- A unit test computes the contrast ratios and colour-vision distances of every scheme from `tokens.css`, against targets stated per scheme, so a token change can't break them unseen.
- Forced colours show the day types, the allowance bar's planned share and overdraft, and the "+" of a fourth lane.
- The help gets a topic on colours, in both languages.

## Non-goals

- Own colour schemes, their editor, duplicating a built-in scheme, the plan file's `theme` and "Use colors from file?": a later package. The token mechanism chosen here must not stand in their way.
- Following `prefers-contrast: more` automatically: the scheme is a choice the user makes; macOS's "Increase contrast" means stronger borders, not a different palette.
- A contrast check in the colour editor (version 3).
- Changing "Standard"'s look beyond the fixes below.

## Anti-goals

- "High contrast" that is merely darker: its day types must still be told apart, and leave must stay the strongest mark.
- A colour vision scheme that relies on colour alone: where two accents collapse under a simulation, their line styles differ.
- Colours outside `tokens.css`, or a second mechanism beside the colour roles.

## Constraints

- `AGENTS.md`: colours only in `src/ui/styles/tokens.css` (the CSS check enforces it); rem sizes; Firefox ESR; UI texts through the catalogs; user help in both languages; no new package; reference before code; gallery images are the maintainer's (new or changed ones wait in an issue in the form of issue 0130, approve the gallery images with the note mark and the detail's buttons).
- The mode stays `color-scheme` on `<html>` with `light-dark()` values (`docs/dev/en/reference/colors.md`, "Mode").
- The print root takes every role's light value and the four paper tokens (`docs/dev/en/reference/print.md`, "Paper"); marks never depend on colour alone there.
- The settings file has a fixed set of keys (`docs/dev/en/reference/file-format.md`, "Device settings"); a new key needs its reader, its writer and the import page's handling of an older file without it.

## Approaches

**How a scheme is applied:**

1. **An attribute on `<html>` and one token block per scheme** (chosen): `data-scheme="contrast"` or `"cvd"` on the root, set by `App.svelte` beside `color-scheme`; `tokens.css` has a block `:root[data-scheme="contrast"] { … }` that overrides the roles with their own `light-dark()` values. "Standard" has no attribute. Colours stay in the token file, the mode keeps working unchanged, the print root inherits the scheme, and a later own scheme can still write the properties with `style.setProperty()`, which beats both.
2. **`style.setProperty()` for the built-in schemes too:** puts colour values into TypeScript, outside the token file and the CSS check, and every mode switch would keep working only because the values are `light-dark()` strings in code.
3. **One stylesheet per scheme, swapped:** a single-file build has no stylesheets to swap without inlining them all, and the switch would flash.

**How the contrast is checked:**

1. **A unit test that parses `tokens.css`** (chosen): it reads each scheme's roles (`light-dark(oklch(…), oklch(…))`, with `--nk` and `--nh` set to the file's values), converts them to sRGB, and computes WCAG ratios and ΔE OK distances, also under simulated protanopia, deuteranopia and tritanopia (the research's matrices). It runs in `npm test`, so `npm run check` fails on a broken target.
2. **A script beside the checks:** one more command for the same numbers, with no gain over a test.
3. **Measuring rendered pixels in Playwright:** slow, depends on anti-aliasing, and the e2e run isn't part of `npm run check`.

**What "Standard" must reach (issue 0061):**

1. **Narrow "Standard"'s target to WCAG's and let "High contrast" be the conforming alternate version** (chosen): "Standard" keeps 4.5:1 for text and 3:1 for controls' boundaries, focus, and the marks that carry the plan (leave, mandatory leave, another plan, overdraft, today, selection), and its day-type fills, their patterns and the dividers keep their quiet look; the day type is also in each cell's label, the day detail and the legend, and WCAG 2.2 accepts a conforming alternate version reachable by a conforming mechanism, which the setting is. "High contrast" meets 3:1 for the day types.
2. **Darken "Standard"'s fills and patterns to 3:1:** a trial that hatched the day types strongly looked too heavy next to the leave fills (issue 0040's notes), and "Standard" would lose what makes it calm.
3. **Strengthen only "Standard"'s patterns:** still visibly heavier, and still under 3:1 unless they become as strong as option 2.

## The schemes

The research's tables hold the proposed values with their ratios and distances. The builder takes them as the starting point and lets the test decide: a value may move when the test shows a target missed, and the change is recorded in the design's calls.

- **Ids and names:** `standard` "Standard"; `contrast` "Hoher Kontrast" / "High contrast"; `cvd` with a name the UX review settles (the intent: a scheme for colour vision deficiency, named so that people who need it recognise it, for example "Farbenblind-freundlich" / "Colorblind-friendly"). The names are catalog texts.
- **High contrast:** surfaces pure white and black; text at least 7:1; one border colour for `--r-border` and `--r-border-strong`, at least 7:1; leave a solid fill at least 4.5:1 against the surface and against each day-type fill, with its digits at least 7:1; mandatory leave striped with the surface, so it reads lighter than leave; day-type fills light, with an opaque pattern ink of at least 7:1 against them, so the pattern's shape tells the types apart, and every day number with a halo in the surface colour, so the digits stay readable where they cross the pattern; another plan as a 2 px dashed border; focus and selection in the text colour, the selection ring 3 px with a 1 px surface gap, so a selected cell stands out from the black grid and a ring on leave stays visible; accents at least 4.5:1 (light) and 7:1 (dark).
- **Color vision deficiency:** the Okabe-Ito colours (leave `#0072B2` with white digits, mandatory leave orange, overdraft and today vermilion in different forms, focus and selection in the text colour), darkened or lightened where a line must reach 3:1, and their variants where eight accents, another plan and leave need more distinct colours than the palette has. Another plan takes a colour no accent uses. A lane's line style follows the source's place in the list (`lineStyle` in `src/ui/calendar/cell-lanes.ts`), not its accent, so the accents are chosen to keep every pair as far apart as the palette allows. In light mode the leave halo is the text colour, since a white halo vanishes on the surface.
- **Not colours:** the widths, gaps and halos that differ per scheme (another plan's border width, the selection ring's width and gap, the day numbers' halo, the print pattern's stroke) are custom properties of their own in the same scheme blocks of `tokens.css`, which the components read; `tokens.css` already holds scales that aren't colours. A later own scheme starts from a built-in scheme and keeps its non-colour properties.
- **Sources with an own colour** (`{ "rgb": … }` in a file, `docs/dev/en/reference/file-format.md`) keep it in every scheme: it is the file's explicit choice; the check covers the slots only, and the help says so. (Superseded: the app draws the slot of the source's place; see the calls of Plan 3.)
- **Standard:** unchanged but for two fixes: `--r-primary` in dark mode reaches 3:1 against the surface (today 2.9:1), and `--r-other-plan` moves far enough from every accent and from mandatory leave to meet the distance target (issue 0028), in both modes.
- **Print:** each scheme prints its light values and the shared paper tokens. "High contrast"'s opaque pattern prints as a 0.25 mm stroke, so it doesn't print as solid grey; "Color vision deficiency" prints a full leave day's digits white without a halo and a split day's digits in ink on a paper halo, as "Standard" does.

## Targets of the check

The test states these per scheme and mode, each as a ratio against the named background, computed without rounding:

| Target | Standard | High contrast | Color vision deficiency |
| --- | --- | --- | --- |
| `--r-text`, `--r-text-muted`, `--r-overdraft` (also used as text) on the surfaces | 4.5 | 7 | 4.5 |
| `--r-on-primary` on `--r-primary` and `--r-primary-hover` | 4.5 | 7 | 4.5 |
| `--r-border-strong`, `--r-focus`, `--r-primary` on the surface | 3 | 7 (`--r-border` too) | 3 |
| leave, mandatory leave, another plan, today, selection on the surface | 3 | 4.5 | 3 |
| day number on leave and on mandatory leave | 4.5 | 7 | 4.5 |
| day-type pattern ink on its fill | none | 3 (the values reach 7) | none |
| accents on the surface | 3 | 4.5 light, 7 dark | 3 |
| leave against each accent and against mandatory leave, ΔE OK, minimum over normal vision and the three simulations | none | none | 0.08 |
| every pair of accents, ΔE OK, same minimum | none | 0.02, with the pairs under 0.05 named | 0.02, with the pairs under 0.05 named |
| another plan against each accent and mandatory leave, ΔE OK, normal vision (and the simulations in the colour vision scheme) | 0.08 | 0.08 | 0.08 |
| every token in the sRGB gamut, within 1e-4 | no: the test gamut-maps "Standard"'s few out-of-gamut tokens by lowering chroma, as CSS does, before computing | yes | yes |

The named pairs are the known look-alikes under a simulation: sources are also told apart by their line style, which follows their place in the list, by their names in the cell's label and in the day detail, and in print by their numbers. A translucent pattern's ratio is computed after mixing in encoded sRGB, as the browser draws it (`in srgb`).

## The setting

- **Field:** `scheme` in the device settings, the id of a scheme: `"standard"`, `"contrast"` or `"cvd"`, default `"standard"`; own schemes will add their ids and a list of their own later, so the key stays an id; stored with the others, followed by other tabs like `mode`, applied before the first content shows like `mode`.
- **Settings dialog:** "Farbschema" ("Color scheme") in the fieldset "Anzeige" ("Display"), after "Darstellung" ("Color mode"): a radio group with the three schemes, each with a one-line description of whom it serves; it applies at once. Its help target is the new colours topic.
- **Settings file:** the key `scheme` with those values; an older file without it is read as the import page treats a missing field today; `docs/dev/en/reference/file-format.md`, "Device settings", gains the row.
- **Not on the toolbar:** the scheme is chosen rarely, unlike the mode; the toolbar keeps its mode switch.

## Forced colours

- **Day types (issue 0040):** in forced colours the weekend, holiday, half working day and paid closure keep their patterns, drawn in `CanvasText` (or `GrayText` where `CanvasText` would read as leave), so they are told apart from a working day and from each other with system colours only; planned leave stays the strongest mark (`Highlight`). The legend's swatches draw the same.
- **The allowance bar (issue 0040):** the planned share in `Highlight`, the overdraft as a hatch of `CanvasText`, the allowance's tick in `CanvasText`.
- **The "+" of a fourth lane (issue 0129):** `forced-color-adjust: none` and `CanvasText`, as the mark of a note does.
- `docs/dev/en/reference/accessibility.md`, "Forced colours", gains the rows; the forced-colours gallery images change and wait for the maintainer.

## The help

A new user topic `colors` (reference) in both languages: the mode (light, dark, automatic, where it is set), the three schemes and whom each serves, where the scheme is set, that the scheme also applies to the browser print but not to the `.typ` export, that a source's own colour stays, and that Windows contrast themes override the app's colours. The settings topic and the calendar topic's day types link to it, so someone who can't tell the day types apart learns that "High contrast" exists. Own schemes aren't mentioned until they exist.

## Gallery and tests

- **Gallery:** a scheme parameter beside locale and mode (`standard`, `contrast`, `cvd`), so axe runs on every section in every scheme; screenshots of the day cells, the controls and the month tiles in the two new schemes, light and dark; the images wait in a `waiting` issue.
- **Unit tests:** the contrast and distance test; the setting's reader and writer; the settings file with and without `scheme`.
- **e2e:** choosing a scheme in the settings dialog changes `data-scheme` and the computed colour of a leave day at once, survives a reload, and follows another tab; the print view takes the scheme's light values; axe on the main screen in each scheme.
- **UX review** before the settings task and a click-through in headless Chromium and Firefox after the UI tasks, as for every new UI.

## Docs

- **Reference:** `colors.md` ("Colour schemes" with the three schemes and the mechanism, "Contrast" with the targets per scheme and the test), `accessibility.md` (the contrast approach: "High contrast" is the conforming alternate version for the day types' contrast, reached through the setting, which itself meets WCAG 2.2 AA, and named in the help), `settings.md` (the control and the field), `file-format.md` (the key), `print.md` (the print palette per scheme), `accessibility.md` (forced colours, the alternate version), `test-strategy.md` (the contrast test), `files.md` ("What is stored where").
- **Explanation:** the reasons of the three approaches and of the narrowed target in a fitting explanation page (`ui-principles.md` or a new `colour-choices.md`).
- **Spec moves** as `docs/dev/en/howto/docs.md` says, with issue 0055's rows.

## Plans

1. **`colour-schemes-check`:** the token parser and the contrast and distance test with "Standard"'s targets; "Standard"'s two fixes (`--r-primary` in dark mode, `--r-other-plan`); issue 0061 settled and 0028 closed; `colors.md`, "Contrast", and `test-strategy.md`. No UI change apart from the two tokens.
2. **`colour-schemes-forced`:** forced colours for the day types, the allowance bar and the "+" (issues 0040, 0129), with their images in a `waiting` issue.
3. **`colour-schemes-builtin`:** the two schemes' tokens with their targets in the test, `data-scheme`, the setting (state, storage, following tabs, settings file, dialog), the print rules, the gallery's scheme parameter with its images, the help topic, the UX review and the click-through, the docs and the spec's moves.

## Calls

- **The base is `wp-about` at `62f52c6`,** the newest package that waits for the maintainer; this package needs nothing of `tooling-nixos`.
- **A small package:** the built-in schemes and the contrast work; own schemes, their editor and the file's `theme` are the next colour package.
- **An attribute and token blocks,** for the reasons under "Approaches".
- **"Standard" keeps its quiet day types,** with "High contrast" as WCAG's conforming alternate version, for the reasons under "Approaches"; issue 0061 closes with that target written down and tested.
- **The test parses `tokens.css`,** so the numbers come from the file the browser reads.
- **No automatic `prefers-contrast`,** since the scheme is a deliberate choice.
- **The scheme isn't on the toolbar,** since it is chosen rarely.
- **Issue 0028 is settled by moving the other-plan colour** in "Standard", not by leaving other-plan sources out of the lanes: the lane carries the source's identity and number, and a distance target in the test keeps the colours apart.

### Calls made after the design review

A fresh agent reviewed this design against the repository and WCAG 2.2. Its points and their outcomes:

- **Non-colour differences per scheme** are custom properties in the scheme blocks of `tokens.css` (see "The schemes"), so there is one mechanism, and a later own scheme inherits them from the built-in scheme it starts from.
- **Day numbers over "High contrast"'s patterns** get a halo in the surface colour on every day type; the selection ring there is 3 px with a 1 px surface gap, so leave stays the strongest mark and a selected cell stands out from the grid.
- **Line styles follow a source's place in the list,** not its accent (`lineStyle(index % 3)` in `src/ui/calendar/cell-lanes.ts`): the targets no longer rest on a pairing of accents and line styles; every pair of accents has a floor, with the known look-alikes named.
- **Another plan takes a colour no accent uses** in every scheme; the research's colour vision palette, which gave another plan and accent 3 the same purple, is changed by the builder under the test's target.
- **"Standard"'s out-of-gamut tokens** (`--r-today`, accents 1, 2, 5 and 6 in light mode, `--r-focus` and `--r-selection` in dark mode) stay as they are; the test gamut-maps them before computing, as the browser does.
- **`--r-overdraft` is text too,** so its target is 4.5:1 (7:1 in "High contrast"), as `colors.md`, "Contrast", already says; `--r-on-primary` keeps 4.5:1 on `--r-primary` and `--r-primary-hover`, which move together.
- **Sources with an own colour** keep it; the help says so. (Superseded; see the calls of Plan 3.)
- **The `.typ` export stays scheme-independent:** its templates are documents the user owns and edits, with their own colours (`templates/typst/restlos.typ`); "a print palette for each scheme" is the browser print's. The spec's line moves with that reading.
- **The settings key stays an id,** so own schemes can add theirs and a list of their own without changing its type.
- **WCAG's conforming alternate version:** conformance requirement 1 accepts a Level AA conforming alternate version reached through an accessibility-supported mechanism, which must meet the success criteria itself, and users must be made aware of it (Understanding Conformance; technique C29, a style switcher). So "High contrast" must conform fully (the halo and the ring above), the setting is a conforming control in the settings dialog, the help names it where the day types are explained, and `accessibility.md` states the approach. Issue 0061 closes on its second option with the reason written down: "Standard"'s day types rely on the alternate version, which reaches 3:1.
- **Own colour schemes** get an issue now (issue 0144, own colour schemes and their editor), so the rest of the spec's colour section has a home.
- **The settings reference's count of fields** grows by one in `settings.md` and `file-format.md`.

### Calls made while building Plan 1 (the contrast check)

Plan 1 (`colour-schemes-check`) was merged with `--no-ff` after its task reviews, a whole-plan review and one fix wave.

- **The test's maths and parser** live under `tests/colours/`: the colour maths with the research's matrices, a parser that reads every `--r-*` colour role of `tokens.css` and throws on a value it can't read, and `schemes.test.ts` with one test per foreground, background and mode, named so that a failure reads as "--r-primary on --r-surface, dark: 2.906 < 3". Tests pin the translucent mix (Standard's weekend pattern at 1.32:1 light, 1.44:1 dark) and Brettel's two branches.
- **The dark navy** is `oklch(51% 0.1 258)`, its hover `oklch(55% 0.1 258)`: 3.03:1 on the surface, white 5.77:1 and 4.87:1 on them. 52 % would have reached the dark leave blue's lightness and broken issue 0026's D15 (the navy is darker and greyer than the leave blue, so a filled button never looks like a leave day).
- **The other-plan colour moved by lightness, not hue:** light `oklch(40% 0.17 320)`, dark `oklch(85% 0.12 320)` (0.12 is the gamut's limit there). In dark mode only blue hues, which leave owns, clear every accent and mandatory leave at the old lightness; in light mode hues 323–329 clear them by less than 0.01 (best about 0.089 at hue 326), besides the blue band and a marginal red at hues 11–12. Moving by lightness gives a margin (smallest ΔE OK 0.108 light, 0.111 dark) and one rule for both modes. Issue 0028 is closed.
- **Issue 0061 stays open** until "High contrast" exists in Plan 3: its decision rests on that scheme as the conforming alternate version.
- **Images:** the two token changes alter 76 gallery files: 54 of those issue 0130 (approve the gallery images with the note mark and the detail's buttons) already holds, and 22 that pass only within Playwright's default per-pixel threshold of 0.2. Issue 0145 (approve the gallery images of the Standard scheme fixes) lists them, found by runs with a temporary threshold of 0.
- **No full e2e run for this plan:** it changes two token values and tests; the gallery runs above cover the visible effect, and the full run comes after Plan 3 and at the hand-off.
- **A plan error:** Plan 1's first test paired the research's 5.11 for `#0072B2` with white; 5.11 is against the light surface, 5.19 against white. The plan is corrected.

### Calls made while building Plan 2 (forced colours)

Plan 2 (`colour-schemes-forced`) was merged with `--no-ff` after its task reviews, a whole-plan review and one fix wave.

- **The day types' patterns sit on a `::before` layer** of the cell, in `GrayText` on `Canvas`, below every other mark and without pointer events: `forced-color-adjust: none` on the cell itself would be inherited by its digits, lanes and outline. Each component defines its patterns once (`--hatch`, `--dots`); the digits stand on a `Canvas` backplate.
- **The "+" of a fourth lane stands on a `Canvas` square:** with every lane in `CanvasText` it ran into them in the month columns. The square covers the tops of the first two lanes there; issue 0148 (manual checks of the colour schemes) has a person check whether their line styles still read.
- **Dashed and dotted lanes** kept their accent colour in forced colours (issue 0146, found while building); they now draw in `CanvasText` in their own line style, and the legend's accent moved to its list item so the forced-colours rule wins.
- **WebKit skips the forced-colours tests by browser:** it matches the media query but forces no colours; Chromium and Firefox assert that the emulation works, so a broken one fails instead of skipping.
- **Images:** only `day-cell-forced-colors` and `main-tiles-forced-colors` change (issue 0147, approve the forced-colours images of the day types); both are among issue 0130's already. Normal-mode images are unchanged at a threshold of 0.
- **Issues 0040 and 0129 closed;** the check in a real contrast theme waits in issue 0148. The spec's "Accessibility" keeps only its status line until Plan 3 moves the section.
- **No full e2e run for this plan:** the forced-colours spec ran in the three browsers and the gallery comparison covered the images; the full run comes after Plan 3.

### Calls made while building Plan 3 (the built-in schemes)

Plan 3 (`colour-schemes-builtin`) was merged with `--no-ff` after a UX review before it, its task reviews, a click-through in headless Chromium and Firefox after its UI tasks, a whole-plan review and one fix wave.

- **The pause and the rebase:** the plan paused after Task 2 on 3 December 2026 for `tooling-nixos` and was rebased onto `wp-tooling` after that package's hand-off, as "Base" says, without conflicts; `npm run check` passed in the new dev shell. It was rebased once more after `wp-tooling` renumbered its gallery issue to 0151 (approve the gallery images the browsers of Playwright 1.64 draw differently), since `wp-bundled-rule-sets` already used 0137.
- **No preview swatch per option** in the settings: a nested `data-scheme` would need every derived property declared again; choosing applies at once and repaints the app behind the dialog. Issue 0144 (own colour schemes and their editor) records what an editor's preview needs.
- **axe in the new schemes in the locale `de` only:** colours don't depend on the locale; "Standard" keeps all four locales.
- **The values** started from the research and moved where the test demanded; `colors.md` holds the final tables. "High contrast" gained the role `--r-leave-switch` and crisp 1 px halos on the day detail's labels and the leave digits. In "Colorblind-friendly" accent 2 is today's vermilion (a lane against a ring), and accent 4 is a darker brown and paler tan made from Okabe-Ito's orange, at least 0.08 ΔE OK from mandatory leave in both modes, a target the test now holds for every scheme; its light-mode margins to accent 2 and accent 3 are small (about 0.01).
- **A share of own leave** (a half day) draws its number in the text colour with a halo in the surface colour in the two new schemes, through the role `--r-on-share` and the property `--on-share-halo`; in "Standard" both point to the whole day's values, so it looks as before. The click-through found the whole day's white digits hollow on a half day's surface.
- **The setting:** `RadioGroup` gained an optional `note`, so the forced-colours hint is part of the group's description; the list of scheme ids lives in `src/ui/state/schemes.ts`, which the settings re-export, so the gallery imports it without Svelte's runes. WebKit's radios don't wrap with the arrow keys, so the e2e test doesn't rely on the wrap.
- **The help target:** the group had no help of its own; a "Mehr dazu" button below it opens `colors#schemes`. The calendar topic's pointer is in the indicative, as reference pages are by the style rules.
- **Print needs no code:** the sheets print the day types as letters in ink and fill only shares of leave, so no pattern, halo or white digit reaches the paper; "The schemes"' print bullet (a 0.25 mm stroke, "Colorblind-friendly"'s digits) has nothing to act on. `print.md`, "Paper", says which roles reach the paper and that the `.typ` export is independent of the scheme.
- **Sources with an own colour:** the calls above that they "keep it in every scheme" rested on a wrong reading of the code. The app draws a source in the accent slot of its place in the list (`sourceAccent` in `src/ui/calendar/cell-lanes.ts`), which follows the scheme; the reference and the help say so, and issue 0150 (a source's own colour is drawn as a slot that follows the scheme) is closed. Drawing own colours in every scheme belongs to issue 0144.
- **The click-through's other findings:** the weekend digits over "High contrast"'s hatching and the forced-colours hint's plain look wait for a person in issue 0148 (manual checks of the colour schemes); a long German word breaking without a hyphen at 375 px with a 32 px root went to issue 0088 (dialogs at 200 % text on a phone's width); the primary navy beside "Colorblind-friendly"'s leave blue stays, as the reference keeps "Standard"'s primary colour there.
- **Images:** the 12 new images per browser and `about-forced-colors` in Chromium (text anti-aliasing) wait in issue 0149 (approve the gallery images of the built-in colour schemes); no existing image name changed.
- **Issue 0061 closed** on its second option; issue 0152 (the forced close of the help fails at random in Chromium) records an e2e test that timed out once under load in two long runs.
- **Left as they are:** "Colorblind-friendly"'s optional margins (light accent 3, dark other plan), a forced-colours assertion that a system colour wins, the print test's background colours, the gallery spec's fixed list of schemes, and the British "colour" on older English user pages.

## Left to the builder

- The exact token values, starting from the research and checked by the test.
- The exact UI texts, through the `ui-texts` how-to and the UX review.
- Whether the token parser lives in the test file or in a module under `tests/`.
- The order of the tasks within each plan.

## Hand-off

**Base:** `wp-about` at `93fccf3`, handed off and not merged yet. Below it are `wp-bundled-rule-sets` (`b82d09c`), `wp-tooling` (`55be715`, handed off) and `wp-notes` (`aba7faa`). `main` is at `785acf5`. The package started on `wp-about` at `62f52c6` and moved with the stack twice, as "Base" says. Neither move had conflicts.

**Head:** the commit that adds this section. The three plans were merged with `--no-ff`: `433043c` (contrast check), `489302f` (forced colours) and `42d78c9` (built-in schemes). Each one came after its task reviews, a whole-plan review and one fix wave. Plan 3 also had a UX review before it and a click-through in headless Chromium and Firefox after its UI tasks. The package was then reviewed as a whole against its base, and its points are fixed in `3aad5a4`, `1e6d170` and `56c827f`. A scoped review of those fixes found three small points. Two were wording slips in `colour-choices.md`, fixed in `c7d7b9a`. The third, that the number of sources with distinct line styles has no test, is a note in issue 0144 (own colour schemes and their editor). `npm run check` passed on the tree of this commit: 6023 unit tests. The perf gate skipped, since nothing it measures changed after its last pass; the package changes no engine code. The full e2e ran at `0a36359`:
- **Chromium and Firefox:** 2926 tests. 2760 passed (1405 in Chromium, 1355 in Firefox), 64 were skipped by their own conditions, and 102 failed.
  - 75 are the gallery images of issue 0130 (approve the gallery images with the note mark and the detail's buttons) and issue 0151 (approve the gallery images the browsers of Playwright 1.64 draw differently): exactly 0151's list, 33 in Chromium and 42 in Firefox.
  - 25 are the images of issue 0149 (approve the gallery images of the built-in colour schemes): the 24 new images of the two schemes, which have no baseline, and `about-forced-colors` in Chromium.
  - The last two were the legend test of `e2e/calendar-sources.spec.ts`, in both browsers. Plan 2 moved a source's accent from the legend's line to its list item, and the test still looked for it on the line. It is fixed in `1e6d170`.
- **WebKit** with `--workers=1`, at `56c827f`: 1465 tests, none failed. The machine restarted during the run, after 1395 tests (942 passed, 453 skipped). The remaining five specs then ran on their own: `tiles`, `toolbar`, `touch`, `typst-export` and `typst-templates`, 78 tests, 72 passed and 6 skipped.
- **The specs the hand-off fixes touch** pass again in all three browsers at `56c827f`: `e2e/colour-schemes.spec.ts` (Chromium and Firefox 36 passed, WebKit 14 passed and 4 skipped by its own conditions) and `e2e/calendar-sources.spec.ts` (Chromium and Firefox 80 passed, WebKit 40 passed).

### What the package changes

- **The contrast check** (Plan 1): `tests/colours/` parses every `--r-*` colour role of `src/ui/styles/tokens.css`. It tests contrast and ΔE OK distance for each scheme, mode, foreground and background, under normal vision and with Brettel's simulated colour vision deficiencies. Before computing, it approximates how a browser maps a colour into sRGB. "Standard" changes in two tokens: the dark `--r-primary` and `--r-other-plan`, which moves by lightness. That closes issue 0028 (the other plan's colour close to a source accent). Issue 0061 (borders and day-type fills under 3:1 contrast) is closed on its second option: "High contrast" is WCAG's conforming alternate version, so "Standard" keeps its quiet day types.
- **Forced colours** (Plan 2):
  - The day types draw as `GrayText` patterns on a `::before` layer, and their digits stand on a `Canvas` backplate.
  - The allowance bar shows its planned share in `Highlight`, and its overdraft, tick and edge in `CanvasText`.
  - The "+" stands on a `Canvas` square.
  - Dashed and dotted lanes, and the legend's lines, draw in `CanvasText` in their own line style.
  
  This closes issues 0040 (forced colours for the day types and the allowance bar), 0129 (the "+" is missing in forced colours) and 0146 (dashed and dotted lanes keep their accent in forced colours).
- **The built-in schemes** (Plan 3):
  - **Tokens:** "High contrast" (`contrast`) and "Colorblind-friendly" (`cvd`) are `:root[data-scheme]` blocks in `tokens.css`. Their non-colour differences are custom properties without the `--r-` prefix: halos, the selection ring and patterns. Two roles are new: `--r-on-share` (a half day's number) and `--r-leave-switch`.
  - **The setting:** `scheme` is in the settings dialog. It is a radio group with a forced-colours note and a "Mehr dazu" button. It is stored on the device, follows other tabs and is part of the settings file. The ids are listed in `src/ui/state/schemes.ts`.
  - **Print:** the browser print inherits the scheme. The `.typ` export stays independent of it.
  - **The gallery** takes a `scheme` parameter, with 12 new images per browser.
  - **The help** has the topic `colors` (English and German), with pointers from the calendar and settings topics.
  - **A source's colour:** a source draws in the accent slot it was given, or else the slot of its place in the list, and that slot follows the scheme (issue 0150, a source's own colour is drawn as a slot that follows the scheme).
- **The hand-off fixes:**
  - The reasons left the colour reference for `docs/dev/en/explanation/colour-choices.md`.
  - The docs say exactly what line styles guarantee: the sources' names always tell two lanes apart. Line styles do too, but only with the default colours of up to nine sources.
  - The removing preview takes the scheme's halo through `--removing-halo`: crisp in "High contrast", and Standard's blurred halo elsewhere.
  - "Colorblind-friendly"'s `--r-leave-aura` is tied to "Standard"'s values by a test.
  - "High contrast"'s border target includes `--r-control-edge`.
- **Docs:** the developer docs gain `docs/dev/en/reference/colors.md` and `docs/dev/en/explanation/colour-choices.md`, and `accessibility.md`, `print.md`, `settings.md`, `file-format.md` and `test-strategy.md` follow. The user docs (English and German) gain the reference `colors` and updates to `settings` and `calendar`. The spec's colour and accessibility sections moved into reference (issue 0055, move the spec into the docs).

### The calls

The design's "Calls" sections hold every call with its reason. These are the ones a reviewer of the squash should know first:
- "Standard" keeps its quiet day types, and "High contrast" is the conforming alternate version.
- The schemes are an attribute with token blocks, and their non-colour differences are custom properties.
- The test reads `tokens.css` itself.
- There is no automatic `prefers-contrast`, and the scheme isn't on the toolbar.
- The other plan's colour moved by lightness.
- Line styles follow a source's place in the list.
- Sources draw in slots that follow the scheme. Own colours in every scheme belong to issue 0144 (own colour schemes and their editor).
- The `.typ` export doesn't depend on the scheme.
- The setting has no preview swatch for each option.

### For the maintainer

- **Approvals:** until these are approved, `e2e/gallery.spec.ts` fails on 100 images in Chromium and Firefox. CI runs no e2e.
  - Issue 0130 (58 images of the notes package), together with issue 0151 (17 images the Playwright 1.64 browsers draw differently).
  - Issue 0149: the 24 new images, and `about-forced-colors` in Chromium.
  - Inside issue 0130's images, issue 0145 (approve the gallery images of the Standard scheme fixes) and issue 0147 (approve the forced-colours images of the day types) say what this package changes. Issue 0145 also lists 22 images that pass within Playwright's default threshold. Replacing issue 0130's images with `--update-snapshots=changed` replaces the changed images of both issues with them.
  - Issue 0143 (approve the gallery images of the About page): under the Playwright 1.64 browsers, nine of its ten images pass. `about-forced-colors` in Chromium differs in the anti-aliasing of its text, which issue 0149 describes.
- **Manual checks:** issue 0148 (manual checks of the colour schemes) covers a real contrast theme, the weekend digits over "High contrast"'s hatching, the forced-colours note's plain look and the "+" square over the lanes.
- **Open:** issue 0144 (own colour schemes and their editor) is the next colour package. Issue 0152 (the forced close of the help fails at random in Chromium) records a test that timed out under load. Issue 0088 (dialogs at 200 % text on a phone's width) has a note about a long German word in the settings.
- **Landing before 16 December 2026:** this package doesn't touch the dev shell. `wp-tooling`'s hand-off has the steps.
- **`.git/config.lock`:** an empty, read-only lock file from 3 December 2026 23:56 was in the checkout before the restart on 4 December 2026. The sandbox now covers that path, so whether it is still there can only be seen outside it. If it is, it breaks `git config` writes and needs removing.

### Issues

- **Closed:** 0028, 0040, 0061, 0129, 0146, 0150.
- **Waiting:** 0145, 0147, 0148, 0149.
- **Open:** 0144, 0152.
- **Updated:** 0055 (spec sections moved), 0088 (a note), 0143 (the check under Playwright 1.64).

### Next

No new package starts. The maintainer wants a v0.5 release from this state first (decided on 3 December 2026). How the stack reaches GitHub for that release is theirs to decide.
