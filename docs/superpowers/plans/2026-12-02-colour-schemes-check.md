<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Colour schemes: the contrast check – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A unit test computes the contrast ratios and colour-vision distances of the colour roles in `src/ui/styles/tokens.css` against targets per scheme; "Standard" meets its targets after two token fixes (the primary navy in dark mode, the other-plan colour).

**Architecture:** `tests/colours/colour-math.ts` holds the pure colour maths (oklch to sRGB, gamut mapping by chroma, WCAG luminance and contrast, mixing in encoded sRGB, the Viénot and Brettel simulations, ΔE OK); `tests/colours/tokens.ts` parses the scheme blocks of `tokens.css`; `tests/colours/schemes.test.ts` states the targets and checks them. Plan 3 adds the two new schemes' blocks and targets to the same test.

**Tech Stack:** TypeScript, Vitest; no new package.

**Spec:** `docs/superpowers/specs/2026-12-02-colour-schemes-design.md` ("Targets of the check", "The schemes" for "Standard", the calls after the design review, "Plans" item 1) and its research `docs/superpowers/specs/2026-12-02-colour-schemes-research.md` (section 3, the formulas and matrices). Read both before starting.

## Global Constraints

- Branch `colour-schemes-check`, in the main checkout `/home/ai/Projekte/restlos-urlaubsplaner`. Commit only on this branch; never on `main`; never push, tag or sign; don't switch branches or create worktrees.
- Commit with `git add …` in one Bash call and a plain `git commit -m "…" -m "…"` in a Bash call of its own. End each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Run tools only through npm scripts (`npm run …`), never `npx`, not even `npx --no-install`. Type check with `npm run typecheck`.
- `npm run check:fast` before each commit of a task, `npm run check` before its last commit; one check or test suite at a time.
- Colours only in `src/ui/styles/tokens.css`. No new package; the tests declare Node functions in `tests/node-fs.d.ts`.
- Contrast ratios are never rounded; a translucent colour is mixed in encoded sRGB before its ratio is computed; ΔE OK is the Euclidean distance in OKLab, as the minimum over normal vision and the protan, deutan and tritan simulations where a target says so.
- Gallery baselines are the maintainer's: agents never replace an existing image. Images that change because a token changed are listed in a `waiting` issue in the form of issue 0130 (approve the gallery images with the note mark and the detail's buttons).
- Repository text stands on its own; a reference such as "issue 0028" gets a short description next to it.

## Review Focus

- **`calc(var(--nk) * …)` and `var(--nh)` in "Standard"'s neutrals:** the parser must resolve them with the file's own `--nk` and `--nh` (0 today), not skip the token. Task 1's parser test feeds a line with both.
- **A token that isn't a plain `light-dark(oklch(…), oklch(…))`:** `color-mix()`, `white`, `var(--r-surface)`, gradients. The parser resolves `white`, `black` and `var(--r-…)` of a parsed role, skips the derived `color-mix()` and fill tokens by name, and fails on anything else, so a new token form can't slip past. Task 1 tests each case.
- **Out-of-gamut values:** the maths lowers chroma in steps until the colour is in gamut, keeping lightness and hue, as CSS does; a test pins one of "Standard"'s known out-of-gamut accents.
- **The alpha of `--r-day-pattern`:** mixed over its fill in encoded sRGB; a test pins the research's 1.3:1 for "Standard"'s weekend pattern.
- **A target that the test can't reach because a token is missing:** the test fails naming the token, never passes silently.

---

### Task 1: The colour maths and the token parser

**Files:**
- Create: `tests/colours/colour-math.ts`, `tests/colours/tokens.ts`
- Test: `tests/colours/colour-math.test.ts`, `tests/colours/tokens.test.ts`

**Interfaces:**
- Produces, in `tests/colours/colour-math.ts`:
  - `type Rgb = readonly [number, number, number]` (encoded sRGB, 0–1); `interface Oklch { readonly l: number; readonly c: number; readonly h: number; readonly alpha?: number }` (`l` 0–1).
  - `oklchToLinear(colour: Oklch): Rgb`, `inGamut(colour: Oklch, tolerance?: number): boolean`, `gamutMap(colour: Oklch): Oklch` (lower `c` by 0.002 until in gamut), `toSrgb(colour: Oklch): Rgb` (gamut-mapped, encoded).
  - `luminance(rgb: Rgb): number` (WCAG 2.2), `contrast(a: Rgb, b: Rgb): number` (lighter over darker, unrounded).
  - `mixSrgb(top: Rgb, alpha: number, bottom: Rgb): Rgb` (in encoded sRGB, as `in srgb` draws a translucent colour).
  - `type Vision = "normal" | "protan" | "deutan" | "tritan"`; `simulate(rgb: Rgb, vision: Vision): Rgb` (Viénot for protan and deutan, Brettel for tritan, on linear RGB, from the research's section 3).
  - `deltaEOk(a: Rgb, b: Rgb, vision?: Vision): number`; `minDeltaE(a: Rgb, b: Rgb): number` (the minimum over the four visions).
- Produces, in `tests/colours/tokens.ts`:
  - `type Scheme = "standard" | "contrast" | "cvd"`; `type Mode = "light" | "dark"`.
  - `readSchemes(css: string): ReadonlyMap<Scheme, ReadonlyMap<string, { readonly light: Oklch; readonly dark: Oklch }>>` — `standard` from the `:root` block in `@layer tokens`, the others from `:root[data-scheme="…"]` blocks over it (a role a scheme block doesn't set comes from `standard`); resolves `var(--nk)`, `var(--nh)` and `calc()` products with them, `white`, `black` and `var(--r-<role>)` of a role already read; skips by name the derived tokens (`--r-mandatory-stripe`, `--r-overdraft-hatch`, `--r-preview`, `--r-fill-*`) and non-colour properties; throws on any other value, naming the property.

- [x] **Step 1: Write the failing tests**

`tests/colours/colour-math.test.ts`:
```ts
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as unknown as Rgb;
it("gives WCAG's extremes and known ratios", () => {
  expect(contrast(hex("#000000"), hex("#ffffff"))).toBeCloseTo(21, 10);
  expect(contrast(hex("#0072b2"), toSrgb({ l: 0.995, c: 0, h: 0 }))).toBeCloseTo(5.11, 2);   // research, table 1: against the light surface
  expect(contrast(hex("#0072b2"), hex("#ffffff"))).toBeCloseTo(5.19, 2);   // against white
  expect(contrast(hex("#e69f00"), toSrgb({ l: 0.995, c: 0, h: 0 }))).toBeCloseTo(2.22, 2);
});
it("converts oklch to the research's hex values", () => { /* #0072B2 ↔ oklch(53.2% 0.131 244) within 0.005 per channel; white and black exact */ });
it("maps an out-of-gamut colour by lowering chroma only", () => {
  const out = { l: 0.55, c: 0.18, h: 45 };           // Standard's light --r-today
  expect(inGamut(out)).toBe(false);
  const mapped = gamutMap(out);
  expect(inGamut(mapped)).toBe(true);
  expect([mapped.l, mapped.h]).toEqual([0.55, 45]);
  expect(mapped.c).toBeLessThan(0.18);
});
it("mixes a translucent colour in encoded sRGB", () => { /* mixSrgb(black, 0.5, white) gives [0.5, 0.5, 0.5] */ });
it("simulates colour vision deficiencies", () => {
  // the research's closest Okabe-Ito pairs: deutan green–purple ≈ 0.079, protan blue–purple ≈ 0.090,
  // tritan orange–purple ≈ 0.084 (each within 0.005); normal orange–vermilion ≈ 0.156
});
```

`tests/colours/tokens.test.ts`:
```ts
it("reads Standard's roles from tokens.css", () => {
  const schemes = readSchemes(readFileSync("src/ui/styles/tokens.css", "utf8"));
  const std = schemes.get("standard")!;
  expect(std.get("--r-leave-full")).toEqual({ light: { l: 0.64, c: 0.14, h: 252 }, dark: { l: 0.52, c: 0.13, h: 250 } });
  expect(std.get("--r-text")!.light).toEqual({ l: 0.22, c: 0, h: 0 });   // calc(var(--nk) * 0.012) with --nk 0
  expect(std.get("--r-on-primary")).toEqual({ light: WHITE, dark: WHITE });
  expect(std.get("--r-leave-aura")).toEqual(std.get("--r-surface"));
  expect(std.get("--r-day-pattern")!.light.alpha).toBe(0.14);
  expect(std.has("--r-preview")).toBe(false);
});
it("lets a scheme block override roles and inherit the rest", () => {
  // a made-up css with :root { --r-text: light-dark(oklch(22% 0 0), oklch(93% 0 0)); --r-surface: … }
  // and :root[data-scheme="contrast"] { --r-text: light-dark(oklch(0% 0 0), oklch(100% 0 0)); }:
  // contrast's --r-text is the override, its --r-surface standard's
});
it("refuses a value it can't read, naming the property", () => { /* --r-x: hsl(10 50% 50%) throws /--r-x/ */ });
```

Write the bodies left as comments with the assertions they name.

- [x] **Step 2: Run them and see them fail**

Run: `npm test -- tests/colours/`
Expected: FAIL, the modules don't exist.

- [x] **Step 3: Implement both modules** from the research's section 3 (Ottosson's matrices, the WCAG 2.2 formula, the DaltonLens matrices). Each module's header says what it computes and names the sources (Ottosson's OKLab post, WCAG 2.2's relative luminance, libDaltonLens).

- [x] **Step 4: Run them**

Run: `npm test -- tests/colours/`
Expected: PASS.

- [x] **Step 5: Check and commit**

Run: `npm run check`. Expected: passes.

```bash
git add tests/colours/colour-math.ts tests/colours/tokens.ts tests/colours/colour-math.test.ts tests/colours/tokens.test.ts
```
```bash
git commit -m "Compute contrast and colour-vision distances of the colour tokens" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Standard's targets and its two fixes

**Files:**
- Create: `tests/colours/schemes.test.ts`, `issues/0145-approve-the-gallery-images-of-the-standard-scheme-fixes.md` (only if images change)
- Modify: `src/ui/styles/tokens.css` (`--r-primary`, `--r-primary-hover` in dark mode; `--r-other-plan`), `docs/dev/en/reference/colors.md` ("Contrast"), `docs/dev/en/reference/test-strategy.md` (the test levels: the colours' contrast test), `issues/0028-other-plan-colour-close-to-a-source-accent.md`, `issues/0061-borders-and-day-type-fills-under-3-1-contrast.md`

**Interfaces:**
- Consumes: Task 1's modules.
- Produces: `tests/colours/schemes.test.ts` with a target table per scheme that Plan 3 extends: `const TARGETS: Record<Scheme, readonly Target[]>`, where a `Target` names its foreground role(s), its background role(s), the mode(s), and a minimum ratio or a minimum ΔE OK with its vision set; one `it` per target and mode, its name saying the roles and the number, so a failure reads as "--r-primary on --r-surface, dark: 2.91 < 3".

- [x] **Step 1: Write the targets of "Standard"** from the design's table ("Targets of the check", the "Standard" column): text and overdraft 4.5 on `--r-surface`, `--r-surface-sunken` and `--r-workday`; `--r-on-primary` 4.5 on `--r-primary` and `--r-primary-hover`; `--r-border-strong` 3 on `--r-surface` and `--r-surface-sunken`; `--r-focus` and `--r-primary` 3 on `--r-surface`; leave, mandatory leave, another plan, today, selection 3 on `--r-surface`; `--r-on-leave` 4.5 on the leave blue, `--r-on-mandatory` 4.5 on mandatory leave; accents 3 on `--r-surface`; another plan against each accent and against mandatory leave, ΔE OK ≥ 0.08 under normal vision; every value gamut-mapped first.

- [x] **Step 2: Run it and see it fail** on exactly the known misses

Run: `npm test -- tests/colours/schemes.test.ts`
Expected: FAIL on `--r-primary` on `--r-surface` in dark mode (about 2.91) and on another plan against accent 3 (issue 0028), and on nothing else. If another target fails, report it before changing tokens: it is a fact the design didn't know.

- [x] **Step 3: Fix the two tokens**

- `--r-primary` and `--r-primary-hover` in dark mode: raise the lightness, hue and chroma kept, until the primary reaches 3:1 on the surface and white on both still reaches 4.5:1; the hover stays visibly different from the primary (about 4 points of lightness, as now).
- `--r-other-plan`: move its hue in both modes, lightness and chroma kept as far as the gamut allows, until it reaches ΔE OK ≥ 0.08 against every accent and mandatory leave and still 3:1 on the surface. Keep it a purple-to-magenta family if the target allows, so it still reads as "another plan" next to the legend's swatch; record the chosen hue and the distances in the commit message.

- [x] **Step 4: Run it**

Run: `npm test -- tests/colours/`
Expected: PASS.

- [x] **Step 5: The images**

Run: `npm run build:gallery`, then `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts --project=chromium --project=firefox`. Expected: besides the 58 images of issue 0130, the images that show a primary button in dark mode or another plan's colour fail. Don't replace any baseline. List them in `issues/0145-approve-the-gallery-images-of-the-standard-scheme-fixes.md` (`status: waiting`, `branch: wp-colour-schemes`), in the form of issue 0130: each image's name, per browser, and what changed (the navy's lightness, the other plan's hue) with the pixel share Playwright reports. If no image changes, don't create the issue.

- [x] **Step 6: Docs and issues**

- `colors.md`, "Contrast": the targets of "Standard" as the test states them, per mode, with the test's path; that `--r-border`, the day-type fills and their patterns have no target in "Standard" (the day type is shown by fill and pattern; issue 0061's decision follows with the scheme "High contrast", which this package adds later); the out-of-gamut tokens and that the test maps them as the browser does.
- `test-strategy.md`, the test levels: a row or bullet for the colours' contrast test (`tests/colours/schemes.test.ts`), what it computes and that it runs in `npm test`.
- Issue 0028 (other-plan colour close to a source accent): the first criterion holds (the other-plan hue moved, with its distances); `status: done`, `closed: 2026-12-02`, `branch: wp-colour-schemes`.
- Issue 0061 (borders and day-type fills under 3:1 contrast): tick "A unit test computes the ratios …"; a note that "Standard"'s target is now stated and tested, and that the decision on the day types follows with the scheme "High contrast" in this package.

- [x] **Step 7: Check and commit**

Run: `npm run check`. Expected: passes.

```bash
git add tests/colours/schemes.test.ts src/ui/styles/tokens.css docs/dev/en/reference/colors.md docs/dev/en/reference/test-strategy.md issues/0028-other-plan-colour-close-to-a-source-accent.md issues/0061-borders-and-day-type-fills-under-3-1-contrast.md
```
(plus the new issue 0145 if Step 5 created it)
```bash
git commit -m "Test Standard's contrast and fix the dark navy and the other-plan colour" -m "<the chosen values and their ratios and distances>. Closes issue 0028 (other-plan colour close to a source accent).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
