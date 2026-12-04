<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# About: the brand files and the favicon – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the logo, the icon and their generator into the repository with the four fixes of issue 0060 (logo and icon) and the artwork licence, and give the built page the icon as its favicon.

**Architecture:** The maintainer's generator (`.superpowers/sdd/logo-inbox/make-brand.mjs`, untracked) is split into a pure drawing module `scripts/brand.ts`, a TrueType outline reader `scripts/brand-font.ts` and a thin entry `scripts/make-brand.js` behind `npm run brand`. It writes four SVGs into `src/ui/brand/`. A Vite plugin reads the icon and adds it as a `data:` favicon to the page.

**Tech Stack:** Node 24 ESM scripts with `--import ./scripts/ts-hooks.js`, TypeScript, Vitest, Vite plugins, Playwright, REUSE.

**Spec:** `docs/superpowers/specs/2026-12-02-about-design.md` ("The brand files", "The favicon", "Plans" item 1). Read it before starting.

## Global Constraints

- Branch `about-brand`, in the main checkout `/home/ai/Projekte/restlos-urlaubsplaner`. Commit only on this branch; never on `main`; never push, tag or sign; don't switch branches or create worktrees.
- Commit with `git add …` in one Bash call and a plain `git commit -m "…" -m "…"` in a Bash call of its own (`.claude/settings.json` turns signing off). End each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Run tools only through npm scripts (`npm run …`), never `npx`, not even `npx --no-install`. Type check with `npm run typecheck`.
- Run a `nix` command on its own, never inside `&&`, `;` or a pipe.
- `npm run check:fast` before each commit of a task, `npm run check` before its last commit. One check or test suite at a time on the computer; long e2e runs with `nice -n 19 taskset -c 0-3`.
- The drawing is fixed: only the four fixes may change the generator's output (spec, "The brand files").
- Colours: ink `#16324f`, main sail `#d9694a`, front sail `#eab676`, water and marks `#1f7a8c`; the dark variant's wordmark is the paper `#f7f7f4`.
- Licences: SVGs CC-BY-SA-4.0, scripts and tests EUPL-1.2, docs CC-BY-4.0; `reuse lint` must pass.
- No new npm package. Lexend comes only from `nix build --no-link --print-out-paths --inputs-from . nixpkgs#lexend`.
- `.superpowers/sdd/logo-inbox/` is the maintainer's: read it, never change or delete it.
- Repository text stands on its own: no pointers to chats or sessions; a reference such as "issue 0060" gets a short description next to it.

## Review Focus

- **The port changes the drawing:** reading the font through a `DataView` instead of a `Buffer`, or a changed loop, shifts a glyph or a day box. Task 1 compares the new files with the maintainer's after normalising both (Step 7).
- **IDs collide across files:** the icon and the logo inlined on one page later. Task 1's test asserts that no ID of the icon is an ID of the logo.
- **The SPDX text inside the drawing module:** a literal SPDX licence line naming CC-BY-SA-4.0 in `scripts/brand.ts` would make REUSE read the script as CC-BY-SA-4.0. Task 1 wraps it in `REUSE-IgnoreStart`/`REUSE-IgnoreEnd` and checks `reuse spdx` (Step 9).
- **The favicon's URL breaks out of its attribute:** a `"`, `#` or `<` left raw in the `href`. Task 2's test decodes the URL back to the file's text and finds none of them raw.
- **The CSP blocks the favicon:** Task 2's e2e test opens the built page in the three browsers and fails on any CSP violation.

---

### Task 1: The generator and the four SVGs

**Files:**
- Create: `scripts/brand.ts`, `scripts/brand-font.ts`, `scripts/make-brand.js`, `src/ui/brand/restlos-icon.svg`, `src/ui/brand/restlos-logo.svg`, `src/ui/brand/restlos-logo-light.svg`, `src/ui/brand/restlos-logo-dark.svg`, `LICENSES/CC-BY-SA-4.0.txt`
- Modify: `package.json` (script `brand`), `AGENTS.md` (licensing rule, commands), `CONTRIBUTING.md` (licence of contributions), `docs/dev/en/reference/repository-files.md` (the CONTRIBUTING row), `docs/dev/en/reference/licensing.md` (rows), `docs/dev/en/reference/controls.md` (new section "Logo and icon" after "Icons"), `issues/0060-logo-and-icon.md`
- Test: `tests/scripts/brand.test.ts`

**Interfaces:**
- Produces, in `scripts/brand.ts`:
  - `interface Outline { readonly d: string; readonly left: number; readonly right: number }` — the wordmark's path data and its horizontal extent.
  - `num(value: number): string` — rounded to two decimals, without trailing zeros or a trailing dot.
  - `iconSvg(): string` — the whole text of `restlos-icon.svg`, with the SPDX comment and a final line break.
  - `logoSvg(name: Outline, wordmark: string): string` — the whole text of a logo file; `wordmark` is the name's `fill`: `"currentColor"`, `"#16324f"` or `"#f7f7f4"`.
  - `BRAND_DIR = "src/ui/brand"` and `brandFiles(name: Outline): ReadonlyMap<string, string>` — file name to text, exactly `restlos-icon.svg`, `restlos-logo.svg` (`currentColor`), `restlos-logo-light.svg` (`#16324f`), `restlos-logo-dark.svg` (`#f7f7f4`).
- Produces, in `scripts/brand-font.ts`: `outline(font: Uint8Array, text: string, size: number, tracking: number): Outline` — the generator's TrueType reader, reading through a `DataView`, numbers through `num`.
- Produces: `src/ui/brand/restlos-icon.svg`, which Task 2 reads.

- [x] **Step 1: Write the failing tests** in `tests/scripts/brand.test.ts`

```ts
const NAME: Outline = { d: "M0 0L10 0L10 10Z", left: 0, right: 10 };
const ids = (svg: string) => [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);

it("rounds to two decimals without trailing zeros", () => {
  expect([29.650000000000002, 3.8, 4.5, 0.6, -2, 12, 105.5].map(num)).toEqual(["29.65", "3.8", "4.5", "0.6", "-2", "12", "105.5"]);
});
it("prefixes every clip path id with its file and uses each one", () => {
  for (const [prefix, svg] of [["restlos-icon-c", iconSvg()], ["restlos-logo-c", logoSvg(NAME, "currentColor")]] as const) {
    expect(ids(svg).length).toBeGreaterThan(0);
    for (const id of ids(svg)) {
      expect(id.startsWith(prefix)).toBe(true);
      expect(svg).toContain(`url(#${id})`);
    }
  }
  expect(ids(iconSvg()).filter((id) => ids(logoSvg(NAME, "currentColor")).includes(id))).toEqual([]);
});
it("writes no number with more than two decimals or a trailing zero", () => {
  for (const svg of [iconSvg(), logoSvg(NAME, "currentColor")]) {
    expect(svg).not.toMatch(/\d\.\d{3,}/);
    expect(svg).not.toMatch(/\d\.\d*0(?![\d])/);
  }
});
it("starts each file with its SPDX comment, CC-BY-SA-4.0", () => { /* both: /^<!--\nSPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors\nSPDX-License-Identifier: CC-BY-SA-4.0\n-->\n<svg / and a final "\n" */ });
it("makes the four files, the logos differing only in the wordmark's fill", () => {
  const files = brandFiles(NAME);
  expect([...files.keys()]).toEqual(["restlos-icon.svg", "restlos-logo.svg", "restlos-logo-light.svg", "restlos-logo-dark.svg"]);
  const logo = files.get("restlos-logo.svg")!;
  expect(files.get("restlos-logo-light.svg")).toBe(logo.replace('fill="currentColor"', 'fill="#16324f"'));
  expect(files.get("restlos-logo-dark.svg")).toBe(logo.replace('fill="currentColor"', 'fill="#f7f7f4"'));
  expect(logo.match(/currentColor/g)).toHaveLength(1);
});
it("keeps the committed files as the generator writes them", () => {
  // For each committed file in BRAND_DIR: the SPDX comment, prefixed ids, the variant rule above
  // (the committed light and dark logos equal the committed logo with the fill replaced), viewBox "0 0 64 64" for the icon and "0 -30 560 210" for the logos.
});
```

Write the two bodies left as comments with the assertions they name.

- [x] **Step 2: Run the tests and see them fail**

Run: `npm test -- tests/scripts/brand.test.ts`
Expected: FAIL, `scripts/brand.ts` doesn't exist.

- [x] **Step 3: Port the drawing into `scripts/brand.ts`**

Take `icon()`, `logo()`, `monthPage()`, `ship()`, `shipEdge()`, `waves()`, `line()` and the colour and path constants from `.superpowers/sdd/logo-inbox/make-brand.mjs` with the same geometry. The four fixes:
1. `clip(prefix)` numbers per file from 1: `restlos-icon-c1`, `restlos-logo-c1` …; no module-level counter that one file's run leaves for the next.
2. The SPDX comment before `<svg`, exactly as Step 1's test says. Put `// REUSE-IgnoreStart` and `// REUSE-IgnoreEnd` around the line that holds it, as `scripts/build/help/topics.ts` does.
3. `logoSvg`'s `wordmark` parameter is the name path's `fill`.
4. Every computed number through `num`, and the constant path strings and attribute literals written without trailing zeros (`"M33.5 9C41 20 46.5 32 49 43H33.5Z"`, `width="3.8"`, `stroke-width="4.5"`, `rx=".6"` becomes `rx="0.6"`).

No `node:` import in this module: it only builds strings. A header comment says what the module draws and points to `docs/dev/en/reference/controls.md`, "Logo and icon".

- [x] **Step 4: Port the outline reader into `scripts/brand-font.ts`**

`outline()` as in the generator, over a `DataView` of `font` (big-endian reads), its numbers through `num`. It throws on a font without a cmap format 4 and on a compound glyph, as now.

- [x] **Step 5: Write `scripts/make-brand.js` and the npm script**

Usage header as the other scripts have: `npm run brand -- <path to Lexend-Medium.ttf>`, and how to get the font: `nix build --no-link --print-out-paths --inputs-from . nixpkgs#lexend`, then `<out>/share/fonts/truetype/lexend/lexend/Lexend-Medium.ttf`. It reads the font, calls `outline(font, "restlos", 46, 0.46)`, and writes each entry of `brandFiles` into `BRAND_DIR`; without an argument it prints the usage and exits with 1. `package.json`: `"brand": "node --import ./scripts/ts-hooks.js scripts/make-brand.js"`.

- [x] **Step 6: Get the font and generate the files**

Run, as a command of its own: `nix build --no-link --print-out-paths --inputs-from . nixpkgs#lexend`
Then: `ls <out>/share/fonts/truetype/lexend/lexend/Lexend-Medium.ttf` and `npm run brand -- <that path>`
Expected: four files in `src/ui/brand/`.

- [x] **Step 7: Compare with the maintainer's files**

Write a throwaway script under `.superpowers/sdd/scratch/` (git-ignored; never under `logo-inbox/`) that reads `logo-inbox/restlos-icon.svg` and `logo-inbox/restlos-logo.svg`, normalises them (every number through the same rounding as `num`, `id="cN"` and `url(#cN)` to the file's prefix, the SPDX comment added), and compares with `src/ui/brand/restlos-icon.svg` and `restlos-logo.svg`.
Expected: identical texts. Any difference is a porting bug: fix the port, don't change the drawing.

- [x] **Step 8: Run the tests**

Run: `npm test -- tests/scripts/brand.test.ts`
Expected: PASS.

- [x] **Step 9: Licences**

Run `reuse download CC-BY-SA-4.0`. It fetches from GitHub; if the sandbox refuses the host, run it again with that host allowed. Then `reuse lint` passes, and in `reuse spdx` the entries of `scripts/brand.ts` say `EUPL-1.2` only and those of `src/ui/brand/*.svg` `CC-BY-SA-4.0`.

- [x] **Step 10: Docs and the issue**

- `AGENTS.md`, "Licensing (REUSE)": after "templates/examples: MIT-0;" add "artwork (the logo and the icon in `src/ui/brand/`): CC-BY-SA-4.0;". Under "Environment", "Commands": `npm run brand -- <font>` regenerates the logo and the icon from Lexend Medium.
- `CONTRIBUTING.md` and its row in `repository-files.md`: artwork CC-BY-SA-4.0 in the licence of contributions.
- `licensing.md`, "Licenses": the generator under source code (EUPL-1.2); a row "Artwork: the logo and the icon (`src/ui/brand/*.svg`) | `CC-BY-SA-4.0` | SPDX header in the file"; a sentence that the wordmark is drawn from the outlines of Lexend Medium (`OFL-1.1`), which only the generator reads, so no font file ships.
- `controls.md`, a section "Logo and icon" after "Icons": the four files and what each is for (the icon, the logo with the wordmark in `currentColor`, its light and dark variants with fixed wordmark colours), the colours, the generator and `npm run brand`, the font's source, and the rules the generator keeps: IDs prefixed per file, the SPDX comment, numbers with at most two decimals. Its uses: the favicon (Task 2) and, later, the About page.
- `issues/0060-logo-and-icon.md`: tick the criteria on the SVGs and the script, the licence text and `reuse lint`, the `AGENTS.md` line and the variants; add under "Notes" what this plan did and what is left (the uses).

- [x] **Step 11: Check and commit**

Run: `npm run check` (this task's only commit, so the full check).
Expected: passes.

```bash
git add scripts/brand.ts scripts/brand-font.ts scripts/make-brand.js src/ui/brand LICENSES/CC-BY-SA-4.0.txt package.json AGENTS.md CONTRIBUTING.md docs/dev/en/reference/repository-files.md docs/dev/en/reference/licensing.md docs/dev/en/reference/controls.md issues/0060-logo-and-icon.md tests/scripts/brand.test.ts
```
```bash
git commit -m "Add the logo, the icon and their generator" -m "The generator draws the icon, the logo and its light and dark variants into src/ui/brand/, with clip-path IDs per file, SPDX headers, CC-BY-SA-4.0 and numbers rounded to two decimals; the drawing is the maintainer's, unchanged. Part of issue 0060 (logo and icon).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: The favicon

**Files:**
- Modify: `scripts/build/html.ts`, `scripts/build/vite-restlos.ts`, `e2e/shell.spec.ts`, `docs/dev/en/reference/architecture.md` ("Single-file build"), `docs/dev/en/reference/security.md` ("Content Security Policy", the `img-src` item), `docs/dev/en/reference/controls.md` ("Logo and icon"), `issues/0060-logo-and-icon.md`
- Test: `tests/scripts/favicon.test.ts`

**Interfaces:**
- Consumes: `src/ui/brand/restlos-icon.svg` (Task 1).
- Produces: `insertFavicon(html: string, svg: string): string` in `scripts/build/html.ts`; `ICON_FILE = "src/ui/brand/restlos-icon.svg"` and the plugin `favicon()` in `scripts/build/vite-restlos.ts`, listed in `restlos()` only.

- [x] **Step 1: Write the failing tests** in `tests/scripts/favicon.test.ts`

```ts
const PAGE = `<html><head><meta charset="utf-8"><title>restlos</title></head><body><script type="module">a()</script></body></html>`;
const SVG = readFileSync(ICON_FILE, "utf8");

it("adds one SVG icon link at the end of the head", () => {
  const html = insertFavicon(PAGE, SVG);
  expect(html.match(/<link\b/g)).toHaveLength(1);
  expect(html).toContain('<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,');
  expect(html.indexOf("<link")).toBeGreaterThan(html.indexOf("<title>"));
  expect(html.indexOf("<link")).toBeLessThan(html.indexOf("</head>"));
});
it("carries the icon's text, with nothing raw that could end the attribute or the URL", () => {
  const href = /href="data:image\/svg\+xml,([^"]*)"/.exec(insertFavicon(PAGE, SVG))![1]!;
  expect(decodeURIComponent(href)).toBe(SVG);
  expect(href).not.toMatch(/[<>"#\s]/);
});
it("changes no CSP hash", () => { expect(scriptHashes(insertFavicon(PAGE, SVG))).toEqual(scriptHashes(PAGE)); });
it("fails on a page without a head's end", () => { expect(() => insertFavicon("<html><body></body></html>", SVG)).toThrow(/<\/head>/); });
```

- [x] **Step 2: Run them and see them fail**

Run: `npm test -- tests/scripts/favicon.test.ts`
Expected: FAIL, `insertFavicon` isn't exported.

- [x] **Step 3: Implement `insertFavicon` and the plugin**

`insertFavicon` puts the link right before `</head>`, the SVG through `encodeURIComponent`, and throws an `Error` naming `</head>` when the page has none. `favicon()` follows `exampleData()`: `transformIndexHtml` with `order: "post"`, reading `${root}/${ICON_FILE}`, so it runs in the build and on the dev server. Add it to `restlos()` after `ruleSetData()`; not to `restlosGallery()`. Update the file's header comment, which lists what the plugins do.

- [x] **Step 4: Run the tests**

Run: `npm test -- tests/scripts/favicon.test.ts`
Expected: PASS.

- [x] **Step 5: The e2e test**

In `e2e/shell.spec.ts`, a test "the page carries the icon as its favicon": `openApp(page)`; exactly one `link[rel="icon"]`, with `type` `image/svg+xml` and an `href` starting with `data:image/svg+xml,`, whose decoded text contains `viewBox="0 0 64 64"`; then `expectNoPageProblems(page)`, which fails on any CSP violation.

Run: `npm run build`, then `nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/shell.spec.ts`
Expected: the build's size line is about 6 KB above the previous 2018.6 KB; the shell tests pass in Chromium, Firefox and WebKit.

- [x] **Step 6: Docs and the issue**

- `architecture.md`, "Single-file build": a bullet "Favicon": the `favicon` plugin adds the icon as `<link rel="icon">` with a percent-encoded `data:` URL, in the build and on the dev server; Firefox and Chromium show it, WebKit keeps its default.
- `security.md`: the `img-src data: blob:` item notes that it also covers the favicon.
- `controls.md`, "Logo and icon": the icon is the page's favicon.
- `issues/0060-logo-and-icon.md`: tick the favicon in the uses criterion's notes (the criterion stays open for About, the landing page, the docs header and the manifest).

- [x] **Step 7: Check and commit**

Run: `npm run check`
Expected: passes.

```bash
git add scripts/build/html.ts scripts/build/vite-restlos.ts e2e/shell.spec.ts tests/scripts/favicon.test.ts docs/dev/en/reference/architecture.md docs/dev/en/reference/security.md docs/dev/en/reference/controls.md issues/0060-logo-and-icon.md
```
```bash
git commit -m "Give the page the icon as its favicon" -m "The build and the dev server add the icon as an SVG favicon from a data: URL, which the CSP's img-src already allows. Part of issue 0060 (logo and icon).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
