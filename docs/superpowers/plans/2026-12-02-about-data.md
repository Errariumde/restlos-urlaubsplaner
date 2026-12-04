<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# About: the data block and its checks – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The build writes the `about` JSON data block (version, repository, data status of the holiday rules, restlos's licence, every bundled component's licence text, the logo), checks the list of components against the page's and the worker's bundles and checks the worker's `ical.js` notice. The page can read the block.

**Architecture:** `scripts/build/about/` holds the list of components (`components.ts`), the collector that reads `package.json` files, licence files and the holiday data (`collect.ts`), and the Vite plugin (`plugin.ts`). The engine worker's plugin hands its chunk's module IDs to the About plugin, which compares both bundles with the list in `generateBundle`. `src/ui/about/data.ts` reads the block in the page. No UI change.

**Tech Stack:** TypeScript, Vite 8 plugins (rolldown), Vitest, Node `node:fs/promises` through the build's own declarations.

**Spec:** `docs/superpowers/specs/2026-12-02-about-design.md` ("The data block", the calls after the design review, "Plans" item 2). Read it before starting.

## Global Constraints

- Branch `about-data`, in the main checkout `/home/ai/Projekte/restlos-urlaubsplaner`. Commit only on this branch; never on `main`; never push, tag or sign; don't switch branches or create worktrees.
- Commit with `git add …` in one Bash call and a plain `git commit -m "…" -m "…"` in a Bash call of its own. End each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Run tools only through npm scripts (`npm run …`), never `npx`, not even `npx --no-install`. Type check with `npm run typecheck`.
- `npm run check:fast` before each commit of a task, `npm run check` before its last commit; one check or test suite at a time; `npm run check` takes several minutes, so wait for it.
- No new npm package. The project has no `@types/node`: the build declares the Node functions it uses in `scripts/build/node-fs.d.ts`, the tests in `tests/node-fs.d.ts`; add a declaration there when you need one more.
- `src/` never imports from `scripts/` or Node modules (ESLint); `scripts/` may import types from `src/`.
- Exact values: block id `about`; known licences `MIT`, `ISC`, `BSD-3-Clause`, `MPL-2.0`; components in this order: `@formatjs/fast-memoize`, `@formatjs/icu-messageformat-parser`, `@formatjs/icu-skeleton-parser`, `clsx`, `ical.js`, `intl-messageformat`, `svelte`, then Lucide (1.60.0, `ISC AND MIT`, `src/ui/icons/LICENSE.txt`); `ical.js` is the worker's, the six others the page's; repository `https://github.com/errariumde/restlos-urlaubsplaner`.
- A package counts as bundled exactly when one of its files is among a chunk's module IDs (`esm-env` isn't: its constants are folded in).
- The check against the bundles runs in the app's build only, not in the gallery's or on the dev server.
- Repository text stands on its own: no pointers to chats or sessions; a reference such as "issue 0076" gets a short description next to it.

## Review Focus

- **A nested `node_modules`:** a module ID such as `…/node_modules/a/node_modules/b/x.js` belongs to `b`, not `a`. Task 1's test of `packageOf` pins it.
- **A Windows-style or virtual module ID:** `\0virtual:restlos-worker` and IDs without `node_modules` are no package. Task 1's test pins both; backslash paths count like slashes.
- **A package with two licence files, or a licence file in a subfolder only:** two matches fail, a subfolder doesn't count. Task 1's test builds both in a temporary folder.
- **The block carrying `</script>`:** a licence text holding `</script>` or `<!--` must not end the element. Task 2's test of `embedAbout` pins it.
- **The worker built before the check runs:** `generateBundle` runs after the worker's `load`; when the module IDs are missing anyway, the build fails with a message instead of passing. Task 2's test of `bundleProblems` with `undefined` worker IDs pins it.

---

### Task 1: The list of components and the collector

**Files:**
- Create: `src/ui/about/types.ts`, `scripts/build/about/components.ts`, `scripts/build/about/collect.ts`, `src/ui/icons/LICENSE.txt`
- Modify: `package.json` (the `repository` field), `scripts/build/node-fs.d.ts` (if a declaration is missing)
- Test: `tests/scripts/about-collect.test.ts`

**Interfaces:**
- Produces, in `src/ui/about/types.ts` (types only):
  ```ts
  export interface AboutComponent { readonly name: string; readonly version: string; readonly licence: string; readonly text: string; readonly source?: string }
  export interface HolidayStatus { readonly country: string; readonly nameKey: string; readonly first: string; readonly last: string }
  export interface AboutData {
    readonly version: string; readonly repository: string;
    readonly holidays: readonly HolidayStatus[];
    readonly licence: { readonly id: string; readonly text: string };
    readonly components: readonly AboutComponent[];
    readonly logo: string;
  }
  ```
- Produces, in `scripts/build/about/components.ts`: `type Bundle = "page" | "worker"`; `PACKAGES: readonly { readonly name: string; readonly bundle: Bundle }[]` (the seven, in the order of Global Constraints); `LUCIDE = { name: "Lucide", version: "1.60.0", licence: "ISC AND MIT", file: "src/ui/icons/LICENSE.txt" } as const`; `KNOWN_LICENCES: ReadonlySet<string>`.
- Produces, in `scripts/build/about/collect.ts`:
  - `sourceUrl(repository: unknown): string | undefined` — `package.json`'s `repository` (a string or `{ url }`) as `https://host/owner/name`: drops `git+`, a trailing `.git` and a trailing `/`, turns `git://` and `ssh://git@` into `https://`; anything else gives `undefined`.
  - `packageOf(moduleId: string): string | undefined` — the package after the last `node_modules/` segment (`@scope/name` or `name`), backslashes read as slashes; `undefined` without one.
  - `readComponent(root: string, name: string): Promise<AboutComponent>` — reads `node_modules/<name>/package.json` and the package's one licence file; throws an `Error` naming the package when the licence isn't known, when there's no licence file or more than one, or when an `MPL-2.0` package has no `sourceUrl`.
  - `holidayStatus(files: readonly { readonly country: string; readonly nameKey: string; readonly sources: Readonly<Record<string, { readonly checked: string }>> }[]): HolidayStatus[]` — per file, the oldest and the newest `checked`, in the files' order.
  - `collectAbout(root: string): Promise<AboutData>` — the whole block: `version` and `repository` (through `sourceUrl`) from `<root>/package.json`; `holidays` from every `*.json` in `<root>/src/data/holidays/`, sorted by file name; `licence` `{ id: "EUPL-1.2", text: <root>/LICENSES/EUPL-1.2.txt }`; `components` the seven packages, then Lucide's entry from its file; `logo` the text of `<root>/src/ui/brand/restlos-logo.svg`. Throws when `repository` has no `sourceUrl`.

- [x] **Step 1: Get Lucide's licence file**

In a scratch folder under `.superpowers/sdd/scratch/` (git-ignored), run `npm pack lucide-static@1.60.0 --offline` (the npm cache holds it; without `--offline` it needs `registry.npmjs.org`), unpack `package/LICENSE` from the tarball with `tar`, and copy it unchanged to `src/ui/icons/LICENSE.txt`. Nothing is installed. It must start with "ISC License" and name Feather's MIT licence; if it doesn't, stop and report.

- [x] **Step 2: Write the failing tests** in `tests/scripts/about-collect.test.ts`

```ts
it("normalises repository URLs", () => {
  expect(sourceUrl("git+https://github.com/kewisch/ical.js.git")).toBe("https://github.com/kewisch/ical.js");
  expect(sourceUrl({ type: "git", url: "git+https://github.com/errariumde/restlos-urlaubsplaner.git" })).toBe("https://github.com/errariumde/restlos-urlaubsplaner");
  expect(sourceUrl("git://github.com/a/b.git")).toBe("https://github.com/a/b");
  expect(sourceUrl("ssh://git@github.com/a/b.git")).toBe("https://github.com/a/b");
  expect(sourceUrl("https://github.com/a/b/")).toBe("https://github.com/a/b");
  for (const odd of [undefined, 3, "github:a/b", "file:../x", { url: 1 }]) expect(sourceUrl(odd)).toBeUndefined();
});
it("finds the package of a module id", () => {
  expect(packageOf("/r/node_modules/svelte/src/index.js")).toBe("svelte");
  expect(packageOf("/r/node_modules/@formatjs/fast-memoize/lib/index.js")).toBe("@formatjs/fast-memoize");
  expect(packageOf("/r/node_modules/a/node_modules/b/x.js")).toBe("b");
  expect(packageOf("C:\\r\\node_modules\\clsx\\dist\\clsx.mjs")).toBe("clsx");
  for (const id of ["/r/src/ui/main.ts", "\0virtual:restlos-worker"]) expect(packageOf(id)).toBeUndefined();
});
it("reads every listed package with a known licence and its text", async () => {
  for (const { name } of PACKAGES) {
    const c = await readComponent(".", name);
    expect(c.name).toBe(name);
    expect(c.version).toBe(JSON.parse(readFileSync(`node_modules/${name}/package.json`, "utf8")).version);
    expect(KNOWN_LICENCES.has(c.licence)).toBe(true);
    expect(c.text.length).toBeGreaterThan(500);
  }
  expect((await readComponent(".", "ical.js")).source).toBe("https://github.com/kewisch/ical.js");
  expect((await readComponent(".", "svelte")).source).toBeUndefined();
});
it("refuses a package without one licence file, with an unknown licence, or MPL without a source", async () => {
  // In a mkdtempSync folder: node_modules/x/package.json { name, version, license } and its files.
  // No licence file → throws /x.*licence file/; LICENSE and LICENSE.md → throws /x.*more than one/;
  // a LICENSE only in node_modules/x/docs/ → throws as having none; license "GPL-3.0-only" → throws /x.*GPL-3.0-only/;
  // license "MPL-2.0" without repository → throws /x.*source/. A NOTICE beside LICENSE is added after the text, after a blank line.
});
it("gives each country's oldest and newest checked date", () => {
  expect(holidayStatus([{ country: "DE", nameKey: "country.DE", sources: { a: { checked: "2026-10-18" }, b: { checked: "2026-12-01" }, c: { checked: "2026-11-02" } } }]))
    .toEqual([{ country: "DE", nameKey: "country.DE", first: "2026-10-18", last: "2026-12-01" }]);
});
it("collects the whole block from the repository", async () => {
  const data = await collectAbout(".");
  expect(data.version).toBe(JSON.parse(readFileSync("package.json", "utf8")).version);
  expect(data.repository).toBe("https://github.com/errariumde/restlos-urlaubsplaner");
  expect(data.holidays.map((h) => h.country)).toEqual(["DE"]);
  expect(data.licence).toEqual({ id: "EUPL-1.2", text: readFileSync("LICENSES/EUPL-1.2.txt", "utf8") });
  expect(data.components.map((c) => c.name)).toEqual([...PACKAGES.map((p) => p.name), "Lucide"]);
  expect(data.components.at(-1)).toEqual({ name: "Lucide", version: "1.60.0", licence: "ISC AND MIT", text: readFileSync("src/ui/icons/LICENSE.txt", "utf8") });
  expect(data.logo).toBe(readFileSync("src/ui/brand/restlos-logo.svg", "utf8"));
});
```

Write the body left as comments with the assertions it names.

- [x] **Step 3: Run the tests and see them fail**

Run: `npm test -- tests/scripts/about-collect.test.ts`
Expected: FAIL, the modules don't exist.

- [x] **Step 4: Implement `types.ts`, `components.ts` and `collect.ts`, and add `repository` to `package.json`**

`package.json`: `"repository": { "type": "git", "url": "git+https://github.com/errariumde/restlos-urlaubsplaner.git" }`. Licence files: in the package's own folder only, names matching `/^licen[cs]e(\.(md|txt))?$/i`; `NOTICE` files `/^notice(\.(md|txt))?$/i`. Each module's header comment says what it does and points to `docs/dev/en/reference/about.md` (Task 2 writes it). `components.ts` says, beside `PACKAGES`, that a new bundled package fails the build until it is listed here.

- [x] **Step 5: Run the tests**

Run: `npm test -- tests/scripts/about-collect.test.ts`
Expected: PASS.

- [x] **Step 6: Check and commit**

Run: `npm run check`. Expected: passes (`reuse lint` treats `LICENSE.txt` as a licence file).

```bash
git add src/ui/about/types.ts scripts/build/about tests/scripts/about-collect.test.ts src/ui/icons/LICENSE.txt package.json scripts/build/node-fs.d.ts
```
```bash
git commit -m "Collect the licence texts and facts of the About page" -m "A list of the bundled components, read with their licence files from node_modules, the data status of the holiday rules and restlos's own licence. Part of issue 0076 (licence notices of svelte and intl-messageformat in the built HTML).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: The plugin and its checks

**Files:**
- Create: `scripts/build/about/plugin.ts`, `docs/dev/en/reference/about.md`
- Modify: `scripts/build/vite-restlos.ts`, `docs/dev/en/reference/architecture.md` ("Single-file build"), `docs/dev/en/reference/licensing.md`, `issues/0076-licence-notices-of-svelte-and-intl-messageformat-in-the-built-html.md`
- Test: `tests/scripts/about-block.test.ts`

**Interfaces:**
- Consumes: `collectAbout`, `packageOf` (Task 1); `PACKAGES`, `Bundle` (Task 1); `insertDataBlock`, `utf8Length` from `scripts/build/html.ts`.
- Produces, in `scripts/build/about/plugin.ts`:
  - `ABOUT_BLOCK_ID = "about"`.
  - `embedAbout(html: string, data: AboutData): string` — the block through `insertDataBlock`, compact JSON.
  - `bundleProblems(page: readonly string[], worker: readonly string[] | undefined): string[]` — one line per difference between the list and the bundles' packages (through `packageOf`), each naming the package and the bundle: listed but not bundled, bundled but not listed; one line when `worker` is `undefined`. Empty when they agree.
  - `hasIcalNotice(code: string): boolean` — the code holds a `/*!` comment that starts with `ical.js` and names "Mozilla Public License, v. 2.0" (a line break and ` * ` may stand between "Mozilla" and "Public").
  - `aboutBlock(options?: { readonly workerModuleIds?: () => readonly string[] | undefined }): Plugin` — `transformIndexHtml` (`order: "post"`, build and dev server) inserts `embedAbout(html, await collectAbout(root))`; in the build it logs `About data block: <n> KB`. With `workerModuleIds`, `generateBundle` (`order: "post"`) gathers the module IDs of the bundle's chunks and fails the build with every line of `bundleProblems` joined.
- Modifies `engineWorker()` in `scripts/build/vite-restlos.ts`: it takes `options?: { readonly onModuleIds?: (ids: readonly string[]) => void }`, calls it with the chunk's `moduleIds`, and fails the build when `hasIcalNotice(chunk.code)` is false.

- [x] **Step 1: Write the failing tests** in `tests/scripts/about-block.test.ts`

```ts
const PAGE = `<html><head><meta charset="utf-8"></head><body><script type="module">a()</script></body></html>`;
const ids = (...names: string[]) => names.map((n) => `/r/node_modules/${n}/index.js`);
const PAGE_IDS = ids("@formatjs/fast-memoize", "@formatjs/icu-messageformat-parser", "@formatjs/icu-skeleton-parser", "clsx", "intl-messageformat", "svelte");

it("embeds the block compactly, and nothing in it can end the element", async () => {
  const data = { ...(await collectAbout(".")), logo: "</script><!-- x" };
  const html = embedAbout(PAGE, data);
  // the block's text: no "<", no "\n"; JSON.parse gives `data`; still two <script elements; scriptHashes unchanged
});
it("agrees when the bundles hold exactly the listed packages", () => {
  expect(bundleProblems([...PAGE_IDS, "/r/src/ui/main.ts", "\0x"], ids("ical.js"))).toEqual([]);
});
it("names a package bundled but not listed, and one listed but not bundled", () => {
  const problems = bundleProblems([...PAGE_IDS.filter((id) => !id.includes("clsx")), ...ids("left-pad")], ids("ical.js", "clsx"));
  expect(problems).toHaveLength(3);
  // one line names clsx and the page (listed, not bundled), one left-pad and the page (bundled, not listed),
  // one clsx and the worker (bundled, not listed)
});
it("fails without the worker's module ids", () => {
  expect(bundleProblems(PAGE_IDS, undefined)).toEqual([expect.stringMatching(/worker/)]);
});
it("finds the ical.js notice as the minifier keeps it", () => {
  const notice = /\/\*![\s\S]*?\*\//.exec(readFileSync("src/import/ical/read.ts", "utf8"))![0];
  expect(hasIcalNotice(`var a=1;${notice}var b=2;`)).toBe(true);
  expect(hasIcalNotice("var a=1;/*! other licence */")).toBe(false);
  expect(hasIcalNotice(notice.replace("Mozilla", "Other"))).toBe(false);
});
```

Write the body left as a comment with the assertions it names.

- [x] **Step 2: Run the tests and see them fail**

Run: `npm test -- tests/scripts/about-block.test.ts`
Expected: FAIL, `scripts/build/about/plugin.ts` doesn't exist.

- [x] **Step 3: Implement the plugin and wire it**

`restlos()` creates a closure variable for the worker's module IDs, passes a setter to `engineWorker({ onModuleIds })` and a getter to `aboutBlock({ workerModuleIds })`; `restlosGallery()` lists `aboutBlock()` without options. The About plugin comes after `ruleSetData()` and before `helpBlocks()` in both lists. The error message of a failed check says to add the package to `PACKAGES` in `scripts/build/about/components.ts` after checking its licence, or to remove a package no longer bundled. Update the header comment of `vite-restlos.ts`, which lists the plugins.

- [x] **Step 4: Run the tests**

Run: `npm test -- tests/scripts/about-block.test.ts`
Expected: PASS.

- [x] **Step 5: Build and look at the block**

Run: `npm run build`
Expected: the log has `About data block: …` (about 60 KB) and the page's size line about that much above the previous 2026.0 KB; the build passes the bundle check. Then make the check fail once on purpose: remove `clsx` from `PACKAGES`, run `npm run build`, see it fail naming `clsx` and the page, and restore the file (`git diff` shows no change in it afterwards).

- [x] **Step 6: Docs and the issue**

- New `docs/dev/en/reference/about.md` (reference, CC-BY-4.0 header, the docs style): "The data block" (the id, each field and where it comes from, the logo's text, compact JSON through `insertDataBlock`, in the app, the dev server and the gallery, the size report); "Components" (the list, what counts as bundled, a package's entry, Lucide's, the known licences, the source URL of an MPL-2.0 package); "Checks" (the bundle check in the app's build only, the `ical.js` notice check in the worker's build, the collector's errors, on the dev server in the error overlay). The page itself comes in Plan 3; say nothing about it yet.
- `architecture.md`, "Single-file build": the `about` block beside the others, with a link to `about.md`; the "Licence notices" bullet names the notice check.
- `licensing.md`: the `ical.js` row no longer calls the other notices open; a section "In the built HTML" says that the `about` block carries the licence text of every bundled component and of Lucide, with a link to `about.md`.
- Issue 0076 (licence notices of svelte and intl-messageformat in the built HTML): tick the criteria this task meets (the check; `licensing.md`); add under "Notes" that the block carries the notices and that the About page, which shows them, closes the issue.

- [x] **Step 7: Check and commit**

Run: `npm run check`. Expected: passes.

```bash
git add scripts/build/about/plugin.ts scripts/build/vite-restlos.ts tests/scripts/about-block.test.ts docs/dev/en/reference/about.md docs/dev/en/reference/architecture.md docs/dev/en/reference/licensing.md issues/0076-licence-notices-of-svelte-and-intl-messageformat-in-the-built-html.md
```
```bash
git commit -m "Embed the About data block and check it against the bundles" -m "The build writes the about block with the licence texts of every bundled component, fails when the page's or the worker's bundle holds a package the list doesn't name or lacks one it names, and fails when the worker loses the notice of ical.js. Part of issue 0076 (licence notices of svelte and intl-messageformat in the built HTML).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: Reading the block in the page

**Files:**
- Create: `src/ui/about/data.ts`
- Modify: `docs/dev/en/reference/about.md` (a section "Reading")
- Test: `tests/ui-dom/about/data.test.ts`

**Interfaces:**
- Consumes: `AboutData` and its parts from `src/ui/about/types.ts` (Task 1).
- Produces, in `src/ui/about/data.ts`: `aboutData(): AboutData | undefined` — parses `#about` on its first call and keeps the result, also `undefined`; `isAboutData(value: unknown): value is AboutData` — every field of `AboutData` with its type, `source` optional; `holidays` dates as `YYYY-MM-DD`; anything else false. A local `ABOUT_BLOCK_ID = "about"` with a comment naming `ABOUT_BLOCK_ID` in `scripts/build/about/plugin.ts`, as `src/ui/help/data.ts` does for its prefix.

- [x] **Step 1: Write the failing tests** in `tests/ui-dom/about/data.test.ts`, in the form of `tests/ui-dom/help/data.test.ts` (a stubbed `document`, a fresh module per test, `console.error` spied)

```ts
const DATA: AboutData = {
  version: "1.0.0", repository: "https://github.com/errariumde/restlos-urlaubsplaner",
  holidays: [{ country: "DE", nameKey: "country.DE", first: "2026-10-18", last: "2026-12-01" }],
  licence: { id: "EUPL-1.2", text: "EUPL text" },
  components: [{ name: "ical.js", version: "2.2.1", licence: "MPL-2.0", text: "MPL text", source: "https://github.com/kewisch/ical.js" }, { name: "svelte", version: "5.57.2", licence: "MIT", text: "MIT text" }],
  logo: "<svg/>",
};
it("reads and keeps the block", …);                      // page({ about: JSON.stringify(DATA) }) → DATA; a changed block later → still DATA; no console.error
it("gives undefined with one error for a missing block", …);         // console.error once, its text names "#about"
it("gives undefined with one error for a block that isn't JSON", …);
it("refuses data of the wrong shape", () => {
  // isAboutData: DATA true; false for: null, [], DATA without `logo`, version 1, a holiday's `first` "18.10.2026",
  // a component without `text`, a component with `source: 3`, `components` not an array
});
```

- [x] **Step 2: Run them and see them fail**

Run: `npm test -- tests/ui-dom/about/data.test.ts`
Expected: FAIL, `src/ui/about/data.ts` doesn't exist.

- [x] **Step 3: Implement `src/ui/about/data.ts`**

Log as `src/ui/help/data.ts` does: the message as text first, then an `Error` with it. A malformed block logs "The #about data block isn't the About data." once.

- [x] **Step 4: Run them**

Run: `npm test -- tests/ui-dom/about/data.test.ts`
Expected: PASS.

- [x] **Step 5: Docs**

`about.md`, a section "Reading": `aboutData` in `src/ui/about/data.ts` parses the block on its first call and keeps the result; the guard takes only data of the block's shape; a missing or malformed block gives `undefined` and logs one error naming the block.

- [x] **Step 6: Check and commit**

Run: `npm run check`. Expected: passes.

```bash
git add src/ui/about/data.ts tests/ui-dom/about/data.test.ts docs/dev/en/reference/about.md
```
```bash
git commit -m "Read the About data block in the page" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
