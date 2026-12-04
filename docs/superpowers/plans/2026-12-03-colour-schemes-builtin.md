<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Colour schemes: the built-in schemes – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The device setting "Farbschema" ("Color scheme") offers "Standard", "Hoher Kontrast" ("High contrast") and "Farbenblind-freundlich" ("Colorblind-friendly"); the two new schemes meet their targets in the contrast test, apply at once on screen and in the browser print, and the help, the gallery and the docs know them.

**Architecture:** Each new scheme is a block `:root[data-scheme="contrast"]` or `:root[data-scheme="cvd"]` in `src/ui/styles/tokens.css` that overrides the colour roles with its own `light-dark()` values and sets the few non-colour properties that differ per scheme; `App.svelte` sets `data-scheme` on `<html>` beside `color-scheme`, from the device setting `scheme`. The contrast test (`tests/colours/schemes.test.ts`) gets each scheme's targets.

**Tech Stack:** CSS custom properties with `light-dark()`, Svelte 5, Vitest, Playwright with axe, ICU catalogs.

**Spec:** `docs/superpowers/specs/2026-12-02-colour-schemes-design.md` ("The schemes", "Targets of the check", "The setting", "The help", "Gallery and tests", "Docs", "Plans" item 3, and the calls made while building Plans 1 and 2); the values to start from: `docs/superpowers/specs/2026-12-02-colour-schemes-research.md` (section 1 for "Colorblind-friendly", section 2 for "High contrast", section 4 for print).

## Global Constraints

- Branch `colour-schemes-builtin`, in the main checkout `/home/ai/Projekte/restlos-urlaubsplaner`. Commit only on this branch; never on `main`; never push, tag or sign; don't switch branches or create worktrees.
- Commit with `git add …` in one Bash call and a plain `git commit -m "…" -m "…"` in a Bash call of its own. End each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Run tools only through npm scripts (`npm run …`), never `npx`. `npm run check:fast` before each commit of a task, `npm run check` before its last; one check or test suite at a time; e2e with `nice -n 19 taskset -c 0-3`.
- Colours only in `src/ui/styles/tokens.css`; px only for borders, outlines, shadows, patterns and marks up to 16 px; rem otherwise.
- Ids `standard`, `contrast`, `cvd`; names and descriptions as under "Texts" below, through the catalogs (`ui-texts` how-to), German with "du"; English with US spelling ("color").
- Non-colour properties of a scheme don't start with `--r-`: the test's parser reads every `--r-` property as a colour.
- A source with its own colour (`{ "rgb": … }`) keeps it in every scheme.
- Svelte components: run the Svelte MCP server's autofixer on each changed component.
- Gallery baselines are the maintainer's: never replace one, never commit a new one; new and changed images are listed in `issues/0149-approve-the-gallery-images-of-the-built-in-colour-schemes.md` (`status: waiting`, in the form of issue 0130, approve the gallery images with the note mark and the detail's buttons).
- Repository text stands on its own; a reference such as "issue 0061" gets a short description next to it. Each task updates the reference page of what it builds in the same commit.

## Texts

The UX review settled these; the `ui-texts` how-to picks the keys.

| What | German | English |
| --- | --- | --- |
| Group label | Farbschema | Color scheme |
| Group hint | Gilt hell und dunkel. | Applies in light and dark mode. |
| `standard` | Standard — Ruhige Farben mit hellen Flächen für die Tagesarten. | Standard — Calm colors with pale fills for the day types. |
| `contrast` | Hoher Kontrast — Wenn du schlecht siehst: kräftige Ränder, dunkle Muster auf den Tagesarten und Schrift mit stärkstem Kontrast. | High contrast — If you have low vision: strong borders, dark patterns on the day types and text at the highest contrast. |
| `cvd` | Farbenblind-freundlich — Wenn du Rot und Grün oder Blau und Gelb schwer unterscheidest: Farben, die dabei unterscheidbar bleiben. | Colorblind-friendly — If red and green or blue and yellow look alike to you: colors that stay apart. |
| Hint while forced colours are on | Dein System-Kontrastdesign ersetzt gerade diese Farben. | Your system's contrast theme replaces these colors right now. |

In each option the part before the dash is its label, the rest its always-shown description.

## Review Focus

- **A stored or imported scheme this version doesn't know** (a later own scheme's id): read as "standard", the import page lists it as an invalid field like any other, nothing else is lost. Task 3 tests the store and the file.
- **Arrow keys in the scheme group:** each press applies a scheme at once; the focus stays on the radio while `data-scheme` changes; the dialog doesn't re-render its page. Task 3's e2e test.
- **Forced colours with a new scheme chosen:** forced colours win, the day types stay apart (Plan 2's patterns), and the group shows its hint. Task 3's e2e test runs the forced-colours check with `data-scheme="contrast"`.
- **Printing in "High contrast" from dark mode:** the print takes the scheme's light values, its pattern prints as a thin stroke, not solid grey. Task 5's e2e test.
- **A scheme change while the About page is open in another tab:** the logo's wordmark colour follows (`AboutPage.svelte` rereads the text colour on a mode change; it must on a scheme change too). Task 3.

---

### Task 1: "High contrast"

**Files:**
- Modify: `src/ui/styles/tokens.css` (the block `:root[data-scheme="contrast"]`; the non-colour properties' Standard values in `:root`), `src/ui/calendar/DayCell.svelte` (the halo on every day number, the selection ring), and any other component that draws the selection ring or a day number on a day-type fill (`git grep -- '--r-selection\|--r-leave-aura'`), `tests/colours/tokens.ts`, `tests/colours/schemes.test.ts`, `docs/dev/en/reference/colors.md` ("Colour schemes": the mechanism, the non-colour properties, "High contrast"; "Contrast": its targets)
- Test: `tests/colours/schemes.test.ts`, `e2e/colour-schemes.spec.ts` (create)

- [x] **Step 1: Reshape the test's targets and add "High contrast"'s.** `Target` becomes a discriminated union with no empty case: a ratio of foregrounds on backgrounds; a ΔE OK floor between roles, under normal vision or the minimum over normal vision and the three simulations; every pair of the accents with a floor and an explicit list of the pairs allowed under 0.05 (a new pair under 0.05 fails, a listed pair that rises above it fails too, so the list stays true); every role in the sRGB gamut within 1e-4. `readSchemes` reports a scheme without its own block, and a scheme with targets but no block fails. Add the "High contrast" column of the design's targets table, both modes.
- [x] **Step 2: Run** `npm test -- tests/colours/` → FAIL: no `contrast` block.
- [x] **Step 3: The token block.** Start from the research's section 2 tables (roles and accents), in `oklch()`; `--r-border` equals `--r-border-strong`; `--r-day-pattern` opaque; `--r-mandatory-stripe` the surface colour, so mandatory leave reads lighter than leave; focus and selection the text colour; another plan keeps the 2 px dashed border it has in Standard, in its own colour. Move a value only where the test shows a target missed, and say so in the report with the numbers.
- [x] **Step 4: The non-colour properties.** In `:root` with Standard's values and in the block with "High contrast"'s: the day number's halo (Standard: on leave only, as today; "High contrast": in the surface colour on every day number), the selection ring's width and gap (Standard: as today; "High contrast": 3 px with a 1 px gap in the surface colour). `DayCell.svelte` reads them; Standard's look doesn't change.
- [x] **Step 5: Run** `npm test -- tests/colours/` → PASS, both schemes; Standard's numbers unchanged.
- [x] **Step 6: e2e.** `e2e/colour-schemes.spec.ts`: with `document.documentElement.dataset.scheme = "contrast"` set in the page (the setting comes in Task 3), in light and dark: a weekend's day number has a text shadow in the surface colour, a selected cell's ring is 3 px with the gap, a leave day's computed fill is the scheme's leave colour; with the attribute removed, all three are Standard's again. Run in Chromium and Firefox; look at a scratch screenshot of the month tiles in both modes (leave the strongest mark, weekend and holiday told apart by their patterns, the digits readable).
- [x] **Step 7: Docs.** `colors.md`: "Colour schemes" (the mechanism: the attribute, the blocks, the non-colour properties and their names; "High contrast"'s roles), "Contrast" (its targets).
- [x] **Step 8: Check and commit.** `npm run check`; commit "Add the colour scheme High contrast".

### Task 2: "Colorblind-friendly"

**Files:**
- Modify: `src/ui/styles/tokens.css` (the block `:root[data-scheme="cvd"]`), `tests/colours/schemes.test.ts`, `docs/dev/en/reference/colors.md`, `e2e/colour-schemes.spec.ts`

- [x] **Step 1: The targets:** the "Color vision deficiency" column of the design's targets table, both modes, in `schemes.test.ts`.
- [x] **Step 2: Run** → FAIL: no `cvd` block.
- [x] **Step 3: The token block.** Start from the research's section 1 ("Proposed roles", the accents, the variants). Another plan takes a colour no accent uses (the research gives it accent 3's purple; change one of them). The research's orange–purple pair is 0.006 under the tritan simulation in light mode, under the floor of 0.02: move colours until every pair reaches 0.02, keeping each slot's hue family where the test allows. In light mode the leave halo is the text colour; `--r-on-leave` is white. Record every value moved from the research, with the numbers, in the report.
- [x] **Step 4: Run** → PASS, all three schemes.
- [x] **Step 5: e2e:** the spec's checks for `data-scheme="cvd"`: a leave day's fill is the scheme's leave colour, its digits white, the halo the text colour in light mode.
- [x] **Step 6: Docs:** `colors.md`, "Colour schemes" ("Colorblind-friendly"'s roles, the pairs allowed under 0.05 and why lanes are still told apart: line style by place in the list, names in the label and the detail), "Contrast" (its targets).
- [x] **Step 7: Check and commit.** `npm run check`; commit "Add the colour scheme Colorblind-friendly".

### Task 3: The setting

**Files:**
- Modify: `src/ui/state/settings.svelte.ts` (`scheme` in `Settings`, `DEFAULTS` "standard", `VALID`, `FOLLOWED`), `src/ui/state/app.svelte.ts` (a `scheme` accessor beside `mode`), `src/ui/App.svelte` (`data-scheme` in the same `$effect.pre` as `color-scheme`; none for "standard"), `src/ui/settings/file.ts` (writes `scheme`), `src/ui/settings/labels.ts`, `src/ui/settings/SettingsDialog.svelte` (the radio group after "Darstellung" in "Anzeige", with the hint and the forced-colours hint), `src/ui/about/AboutPage.svelte` (rereads the text colour on a scheme change), `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `docs/dev/en/reference/settings.md`, `docs/dev/en/reference/file-format.md` ("Device settings": the key and the field count), `docs/dev/en/reference/files.md` ("What is stored where"), `docs/user/en/reference/settings.md` and `docs/user/de/reference/settings.md` (the bullet in "Display", the scheme in the lists of what follows other tabs and what lasts only until reload without storage)
- Test: the unit tests of the settings state and the settings file (`git grep -l readSettings -- tests`), `e2e/colour-schemes.spec.ts`, the e2e spec of the settings dialog

- [x] **Step 1: Unit tests first:** the default is "standard"; "contrast" and "cvd" are valid, anything else (`"x-1"`, `null`, a number) isn't and reads as "standard"; the settings file writes `scheme`, reads it, lists an unknown id as invalid, and an older file without it leaves the device's value as a missing field does today; another tab's change of `scheme` is followed.
- [x] **Step 2: Run** → FAIL. **Step 3: Implement** the state, the file, the labels and `data-scheme`. **Step 4: Run** → PASS.
- [x] **Step 5: The control.** A `RadioGroup` (`src/ui/controls/RadioGroup.svelte`, each option's description as its accessible description) labelled "Farbschema" with the group hint, after "Darstellung"; it applies at once; while `(forced-colors: active)` matches, the forced-colours hint shows (follow the media query's changes). Texts as under "Texts", through the `ui-texts` how-to. Help target: the settings topic's "Display" section for now (Task 4 points it to the colours topic).
- [x] **Step 6: e2e first, then make it pass:** in `e2e/colour-schemes.spec.ts`, choosing "Hoher Kontrast" in the settings dialog sets `data-scheme="contrast"` and changes a leave day's computed fill at once; the arrow keys move through the three schemes, each applied at once, the focus staying on the radio; the choice survives a reload and shows before the first content (no frame of Standard: read `data-scheme` from a `DOMContentLoaded`-time script or the first paint, as the mode's e2e test does); a second tab follows; with `forcedColors: "active"` and "Hoher Kontrast" the day types keep their patterns and the hint shows; axe passes on the main screen and on the open settings dialog in each scheme, light and dark. Chromium and Firefox; WebKit as the suite runs it.
- [x] **Step 7: Docs** as listed under Files.
- [x] **Step 8: Check and commit.** `npm run check`; commit "Choose the colour scheme in the settings".

### Task 4: The help topic "colors"

**Files:**
- Create: `docs/user/en/reference/colors.md`, `docs/user/de/reference/colors.md`
- Modify: `docs/user/en/reference/calendar.md`, `docs/user/de/reference/calendar.md` ("Day cells", after the backgrounds; "Lanes"), `docs/user/{en,de}/reference/settings.md` (the link), the help topic module (`npm run help:topics`), `src/ui/settings/SettingsDialog.svelte` (the group's help target), the help's sync records (`npm run help:sync -- de colors` and for each changed German page)

- [x] **Step 1: The topic,** English first, by `docs/dev/en/howto/docs.md` and the documentation style: the mode (light, dark, automatic, where it is set); the three schemes, whom each serves and what changes; where the scheme is set; that it applies to the browser print, not to the `.typ` export; that a source's own colour stays; that a system contrast theme (Windows, Firefox's contrast setting) replaces the app's colours. The German page at the same path in the same commit.
- [x] **Step 2: The pointers.** In `calendar.md`, "Day cells", after the backgrounds: "If the day types are hard to tell apart, choose the color scheme {ui:…contrast} in the settings: it draws them with strong patterns ([Colors](colors))." / "Kannst du die Tagesarten schwer unterscheiden, wähle in den Einstellungen das Farbschema {ui:…contrast}: Es zeichnet sie mit kräftigen Mustern ([Farben](colors))."; under "Lanes": "If source colors look alike, the color scheme {ui:…cvd} helps." / "Sehen sich Farben von Quellen ähnlich, hilft das Farbschema {ui:…cvd}." (`{ui:…}` with the catalog keys of Task 3, as the help's UI references are written). `settings.md`, "Display": the link to the topic.
- [x] **Step 3:** `npm run help:topics`; the "Farbschema" group's help target becomes the colours topic; `npm run help:sync` for each German page checked against its English page.
- [x] **Step 4: Run** the help's checks (`npm run check:fast`) and the help e2e spec (`nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/help.spec.ts --project=chromium`) → PASS; the "Farbschema" group's help button opens the colours topic (add the assertion to the help or settings e2e spec).
- [x] **Step 5: Check and commit.** `npm run check`; commit "Explain the colour schemes in the help".

### Task 5: Print

**Files:**
- Modify: `src/ui/styles/tokens.css` (the print pattern's stroke as a non-colour property), `src/ui/print/PrintRoot.svelte` or the print styles that draw the day types and the leave digits (find them from `docs/dev/en/reference/print.md`), `docs/dev/en/reference/print.md` ("Paper": the palette per scheme), `docs/user/{en,de}/reference/print.md` if they describe the print's colours
- Test: `e2e/colour-schemes.spec.ts` (or the print e2e spec)

- [x] **Step 1: e2e first:** with `page.emulateMedia({ media: "print" })` and the print view open, from dark mode: in "High contrast" the print root's leave fill is the scheme's light leave colour and a weekend's pattern line is thin (the computed gradient's stroke as the property sets it, 0.25 mm); in "Colorblind-friendly" a full leave day's digits are white with no text shadow and a split day's digits are ink with a paper halo; in "Standard" nothing changes.
- [x] **Step 2: Run** → FAIL. **Step 3: Implement:** each scheme prints its light values and the shared paper tokens (the print root already takes the light values; check that `data-scheme` reaches it); "High contrast"'s opaque pattern prints as a 0.25 mm stroke; "Colorblind-friendly"'s full leave digits white without a halo, split days as in Standard. **Step 4: Run** → PASS (Chromium and Firefox); look at a scratch PDF or print-emulated screenshot of each scheme.
- [x] **Step 5: Docs:** `print.md`, the palette per scheme.
- [x] **Step 6: Check and commit.** `npm run check`; commit "Print the colour schemes".

### Task 6: The gallery

**Files:**
- Modify: `src/gallery/params.ts` (`scheme` in `Combination`, the parameter optional with "standard" as default so every existing URL and image name stays), `src/gallery/Gallery.svelte` (sets `data-scheme`; the overview lists the new schemes' links), `e2e/gallery.spec.ts`, the gallery's params unit test
- Create: `issues/0149-approve-the-gallery-images-of-the-built-in-colour-schemes.md`

- [x] **Step 1: Unit test first:** `combinationFrom("?section=controls&locale=de&mode=dark&scheme=contrast")` has `scheme: "contrast"`; without `scheme` it is "standard"; an unknown scheme gives `undefined`; `searchFor` leaves `scheme` out for "standard". **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [x] **Step 5: The gallery spec:** axe on every section in "contrast" and "cvd", both modes, in the locale `de` only (colours don't depend on the locale; the four locales stay for "Standard"); screenshots `day-cell`, `controls` and `main-tiles` in both new schemes and both modes (`<section>-<scheme>-<mode>.png`, 12 per browser).
- [x] **Step 6: Run** `npm run build:gallery`, then `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox`: axe passes everywhere; the new screenshots fail for want of a baseline (and issue 0130's 58 as before). Don't commit the PNGs Playwright writes for them; delete those untracked files after listing them.
- [x] **Step 7: Issue 0149** (`status: waiting`, `branch: wp-colour-schemes`): the 12 new images per browser, what each shows, how to make them (`--update-snapshots` for exactly these names), and any existing image that changed.
- [x] **Step 8: Check and commit.** `npm run check`; commit "Show the colour schemes in the gallery".

After Task 6 the controller runs the click-through in headless Chromium and Firefox; Task 7 takes its findings.

### Task 7: Docs, spec moves and issues

**Files:**
- Modify: `docs/dev/en/reference/accessibility.md` (the contrast approach: "High contrast" as WCAG's conforming alternate version for the day types' contrast, reached through the setting, which itself conforms, named in the help), `docs/dev/en/reference/test-strategy.md` (the gallery in three schemes), `docs/dev/en/explanation/ui-principles.md` (the reasons of the design's three approaches and of the narrowed target for "Standard", or a new `docs/dev/en/explanation/colour-choices.md`; "the focus and selection rings are blue lines" holds in "Standard" only), `docs/SPEC.md` ("Colors, light and dark mode", "Accessibility", "Built-in help", the test strategy table's colour and gallery rows, moved by `docs/dev/en/howto/docs.md` with issue 0055's rows), `issues/0055-move-the-spec-into-the-docs.md`, `issues/0061-borders-and-day-type-fills-under-3-1-contrast.md` (closed), `issues/0148-manual-checks-of-the-colour-schemes.md`, `issues/0144-own-colour-schemes-and-their-editor.md`, and whatever the click-through's findings name

- [x] **Step 1: The click-through's findings** that the controller hands over: fix each or park it in an issue, as the controller's brief says.
- [x] **Step 2: Reference and explanation** as listed.
- [x] **Step 3: Spec moves** by the docs how-to: the built-in schemes and their print palette move; own schemes, their editor and the device settings export of own schemes stay as tracking (issue 0144, own colour schemes and their editor); the status lines say what is left; issue 0055's rows.
- [x] **Step 4: Issues.** 0061 `status: done`, `closed:`, `branch: wp-colour-schemes`, its resolution naming the second option (Standard's day types rely on "High contrast" as the conforming alternate version, which reaches 3:1 and is tested). 0148 gains the checks only a person can do for the new schemes: Orca reading the "Farbschema" group with its descriptions, the two schemes on a real screen in both modes, a printout of each scheme. 0144 notes that an own scheme starts from a built-in one and inherits its non-colour properties, and that an editor's preview on a sample month needs the derived properties (`--r-fill-*`, the mixes) declared again on the preview element.
- [x] **Step 5: Check and commit.** `npm run check`; commit "Move the colour schemes into the reference and close the contrast issue".
