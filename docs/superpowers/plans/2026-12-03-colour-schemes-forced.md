<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Colour schemes: forced colours – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In forced colours (Windows contrast themes, Firefox's contrast control) the day types stay apart, the allowance bar shows the planned share and an overdraft, and the "+" of a fourth lane shows (issues 0040 and 0129).

**Architecture:** The forced-colours blocks of `src/ui/calendar/DayCell.svelte`, `src/ui/allowance/Legend.svelte` and `src/ui/allowance/AllowanceBar.svelte` set `forced-color-adjust: none` on the parts that carry the information and draw them with system colours only: thin patterns on `Canvas` for the day types, `Highlight` for planned leave, a `CanvasText` hatch for the overdraft.

**Tech Stack:** Svelte 5 scoped CSS, Playwright's `forcedColors` emulation, axe.

**Spec:** `docs/superpowers/specs/2026-12-02-colour-schemes-design.md` ("Forced colours", "Plans" item 2). Issues 0040 (forced colours: day types and the allowance bar) and 0129 (the "+" of the lanes is missing in forced colours) hold the criteria. Read them before starting.

## Global Constraints

- Branch `colour-schemes-forced`, in the main checkout `/home/ai/Projekte/restlos-urlaubsplaner`. Commit only on this branch; never on `main`; never push, tag or sign; don't switch branches or create worktrees.
- Commit with `git add …` in one Bash call and a plain `git commit -m "…" -m "…"` in a Bash call of its own. End each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Run tools only through npm scripts (`npm run …`), never `npx`. `npm run check:fast` before each commit of a task, `npm run check` before its last; one check or test suite at a time; e2e with `nice -n 19 taskset -c 0-3`.
- Svelte components: run the Svelte MCP server's autofixer on each changed component.
- In forced colours only system colours (`Canvas`, `CanvasText`, `GrayText`, `Highlight`, `HighlightText`, `ButtonText`, `ButtonFace`, `Field`, `FieldText`, `LinkText`), never tokens; elsewhere only tokens (the CSS check). px only for borders, patterns and marks up to 16 px.
- Planned leave stays the strongest mark (`Highlight` fill); the day types' patterns are thin and light enough not to read as leave (issue 0040's notes: a heavy hatch looked too strong next to the leave fills).
- Gallery baselines are the maintainer's: never replace one. Changed images go into a `waiting` issue in the form of issue 0130 (approve the gallery images with the note mark and the detail's buttons).
- Repository text stands on its own; a reference such as "issue 0040" gets a short description next to it.

## Review Focus

- **A day type that only differs by colour in forced colours:** weekend, holiday, half working day (both halves), paid closure and a working day must each look different from the others in the forced-colours screenshot of the day-cell section. Task 1's e2e test reads each cell's computed `background-image` in forced colours and asserts five distinct values, the working day's `none`.
- **A pattern that hides the day number:** the digits keep `CanvasText` on `Canvas` (a backplate) or stay clear of the pattern, in both calendar views. Task 1 checks the month columns too.
- **The allowance bar in forced colours at an overdraft:** the planned share, the part over the allowance and the tick are all visible. Task 2's e2e test sets a plan over its allowance.
- **Dark contrast themes:** `Canvas` is black and `CanvasText` white in Windows' dark themes; patterns in `GrayText` must still show. Task 1's e2e test also runs with `colorScheme: "dark"` and `forcedColors: "active"`.
- **The legend draws what the cells draw:** the legend's swatches use the same forced-colours patterns. Task 1 compares their computed backgrounds with the cells'.

---

### Task 1: The day types, the legend and the "+"

**Files:**
- Modify: `src/ui/calendar/DayCell.svelte` (its `@media (forced-colors: active)` block), `src/ui/allowance/Legend.svelte` (the same block), `docs/dev/en/reference/accessibility.md` ("Forced colours": rows for the day types, the legend's swatches and the "+"), `issues/0129-the-more-sign-is-missing-in-forced-colours.md`
- Test: `e2e/forced-colours.spec.ts` (create)

- [x] **Step 1: Write the failing e2e test** `e2e/forced-colours.spec.ts`

```ts
test.use({ locale: "de-DE", viewport: { width: 1280, height: 800 } });
for (const colorScheme of ["light", "dark"] as const) {
  test(`the day types differ in forced colours, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active", colorScheme });
    // open the example (openExampleFromStart), then in the month tiles pick one cell of each kind
    // (a working day, a weekend, a holiday, a half working day such as 24 December, a paid closure if the
    // example has one, else the gallery's day-cell section) by its data-day and read
    // getComputedStyle(cell).backgroundImage: five distinct values, the working day's "none"
    // and none of them containing the Highlight colour; a planned day's fill is Highlight
  });
}
test("the + of a fourth lane shows in forced colours", async ({ page }) => {
  // openExampleWithLanes (e2e/helpers.ts), forcedColors "active": the .more element of 16 September 2027
  // has a computed background-image that isn't "none" and forced-color-adjust "none"
});
test("the legend's swatches draw the day types as the cells do", async ({ page }) => {
  // forced colours: each legend swatch's computed background-image equals its day type's cell value from the first test
});
```

Write the bodies left as comments with the assertions they name; use the helpers of `e2e/helpers.ts` and end each test with `expectNoPageProblems(page)`.

- [x] **Step 2: Run it and see it fail**

Run: `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/forced-colours.spec.ts --project=chromium`
Expected: FAIL: the day types' backgrounds are all replaced (one value), the "+" has no background.

- [x] **Step 3: Implement**

In the forced-colours block of `DayCell.svelte`: `forced-color-adjust: none` on the cell's day-type background; weekend a thin 135° hatch, holiday dots, the half working day's required half a 135° hatch, paid closure a cross hatch, each 1 px in `GrayText` on `Canvas`, the geometry as in the normal modes (`tokens.css`, the `--r-fill-*` patterns); the digits keep `CanvasText` with a `Canvas` backplate where they cross a pattern. `.more` gets `forced-color-adjust: none` and its two bars in `CanvasText`, as `.by-hand` does. In `Legend.svelte`'s forced-colours block, the day types' swatches draw the same patterns. Repeat no pattern definition three times: share them where the component structure allows (for example custom properties defined once in each component's forced-colours block). Run the Svelte autofixer on both components.

- [x] **Step 4: Run the tests**

Run: `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/forced-colours.spec.ts` (all three browsers)
Expected: PASS. Look at a forced-colours screenshot of the month tiles and the day-cell gallery section in light and dark (scratch screenshots, not baselines) and check that leave still reads as the strongest mark and the patterns are thin.

- [x] **Step 5: Docs and the issue**

`accessibility.md`, "Forced colours": rows for the day types (their patterns in `GrayText` on `Canvas`), the legend's day-type swatches (as the cells) and the "+" (`CanvasText`); the sentence "The day types have no colours of their own in forced colours …" changes to name only the allowance bar as still open (Task 2 closes it). Issue 0129: both criteria but the image ticked; the image goes to Task 2's issue.

- [x] **Step 6: Check and commit**

Run: `npm run check`. Expected: passes.

```bash
git add src/ui/calendar/DayCell.svelte src/ui/allowance/Legend.svelte e2e/forced-colours.spec.ts docs/dev/en/reference/accessibility.md issues/0129-the-more-sign-is-missing-in-forced-colours.md
```
```bash
git commit -m "Tell the day types apart and show the + in forced colours" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: The allowance bar, the images and the issues

**Files:**
- Create: `issues/0146-approve-the-forced-colours-images-of-the-day-types.md`, `issues/0147-manual-checks-of-the-colour-schemes.md`
- Modify: `src/ui/allowance/AllowanceBar.svelte` (a forced-colours block), `docs/dev/en/reference/accessibility.md`, `docs/dev/en/reference/allowance-display.md` (the bar in forced colours, if it describes the bar's look), `e2e/forced-colours.spec.ts`, `issues/0040-forced-colours-day-types-and-allowance-bar.md`, `issues/0129-the-more-sign-is-missing-in-forced-colours.md`

- [x] **Step 1: Write the failing e2e test**

In `e2e/forced-colours.spec.ts`: "the allowance bar shows the plan in forced colours": with a plan over its allowance (the helpers' edited example, or leave added through the UI until the warning line shows), `forcedColors: "active"`: the planned part's computed background is `Highlight` (not transparent), the part over the allowance has a non-`none` background image, and the tick has a non-transparent background or border; in light and dark.

- [x] **Step 2: Run it and see it fail**

Run: `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/forced-colours.spec.ts --project=chromium`
Expected: FAIL on the planned part.

- [x] **Step 3: Implement** in `AllowanceBar.svelte` a forced-colours block: `forced-color-adjust: none` on the track's parts; the planned share in `Highlight`, the overdraft a hatch of `CanvasText` on `Canvas`, the tick in `CanvasText`, the track's edge in `CanvasText`. Run the Svelte autofixer.

- [x] **Step 4: Run the tests**

Run: `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/forced-colours.spec.ts` (all three browsers)
Expected: PASS.

- [x] **Step 5: The images**

Run: `npm run build:gallery`, then `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox`. The forced-colours images of the day cells and the month tiles (and any other forced-colours image that shows the allowance bar or the legend) fail; issue 0130's 58 fail on purpose. Never replace a baseline. List the changed ones in `issues/0146-approve-the-forced-colours-images-of-the-day-types.md` (`status: waiting`, `branch: wp-colour-schemes`), in the form of issue 0130, with what changed in each. If an image already in issue 0130 or issue 0145 (approve the gallery images of the Standard scheme fixes) changes too, say so.

- [x] **Step 6: The manual checks**

`issues/0147-manual-checks-of-the-colour-schemes.md` (`status: waiting`, in the form of issue 0140, manual checks of the rule sets from restlos): what only a person can check now: the day types, the allowance bar and the "+" in a real Windows contrast theme (light and dark) or Firefox's contrast control set to custom colours, from the built file, with exact steps (open the example, look at the weekends, a holiday, 24 December, the allowance bar after planning over the allowance, 16 September 2027 with four sources). Say that the checks of the two built-in schemes are added when they are built.

- [x] **Step 7: Docs and issues**

`accessibility.md`, "Forced colours": the allowance bar's row; nothing left open there. `allowance-display.md`: the bar in forced colours, if the page describes the bar's look. Issue 0040: criteria ticked but the real contrast theme (issue 0147) and the images (issue 0146); `status: done`, `closed: 2026-12-03`, `branch: wp-colour-schemes`, with a note that the manual check and the images wait in those issues. Issue 0129: the image criterion points to issue 0146; `status: done`, `closed: 2026-12-03`, `branch: wp-colour-schemes`.

- [x] **Step 8: Check and commit**

Run: `npm run check`. Expected: passes.

```bash
git add src/ui/allowance/AllowanceBar.svelte e2e/forced-colours.spec.ts docs/dev/en/reference/accessibility.md docs/dev/en/reference/allowance-display.md issues/0040-forced-colours-day-types-and-allowance-bar.md issues/0129-the-more-sign-is-missing-in-forced-colours.md issues/0146-approve-the-forced-colours-images-of-the-day-types.md issues/0147-manual-checks-of-the-colour-schemes.md
```
```bash
git commit -m "Show the allowance bar in forced colours" -m "Closes issue 0040 (forced colours: day types and the allowance bar) and issue 0129 (the + of the lanes is missing in forced colours); their images and the check in a real contrast theme wait in issues 0146 and 0147.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
