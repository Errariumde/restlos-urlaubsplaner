<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Help sources Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Markdown help pages in `docs/user/<language>/` become a checked, closed help tree that the build embeds as one data block per language. The first topic is `privacy` in English and German.

**Architecture:** A converter in `scripts/build/help/` parses each page with markdown-it at build time into the typed tree of `src/ui/help/tree.ts`, and refuses everything outside it. A set builder checks all pages together: twins, links, order, aliases and sync hashes. The same code runs in a Vite plugin, which fails the build and inserts `help-en` and `help-de`, and in `scripts/check-help.js`, which is part of `npm run check`. `npm run help:topics` writes the typed topic IDs, and `npm run help:sync` records a checked translation.

**Tech Stack:** TypeScript, Vite 8 plugins, markdown-it 15.0.3 (build only), intl-messageformat (already installed), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-help-design.md`, sections "Sources", "The Markdown", "The checks", "Topic IDs", "Build and data", and "Plans" item 1.

## Global Constraints

- **The security rule:** no `{@html}` with data, no `eval`/`new Function`, no network access at runtime (CSP `connect-src 'none'`). The help is data, rendered later by Svelte from the closed tree. Raw HTML in a page fails.
- **Packages:** only those in `docs/dev/en/reference/dependencies.md`. markdown-it 15.0.3 is approved ("parses the help Markdown", not in the HTML). No `@types/markdown-it`; a local declaration covers the API used, as `scripts/build/node-crypto.d.ts` does for Node.
- **Licences:** EUPL-1.2 for code; CC-BY-4.0 for help pages and docs; JSON files that can't carry comments get a `REUSE.toml` entry; `reuse lint` must pass.
- **Help pages:**
  - They live at `docs/user/<language>/<quadrant>/<topic>.md`. The quadrants are `tutorials`, `howto`, `reference` and `explanation`.
  - The topic ID is the file name. It is unique across the quadrants, and a retired one is never reused.
  - English is the source; German is required at the same path and changes in the same commit.
  - User pages link to each other by topic ID, `[Text](topic)` or `[Text](topic#anchor)`.
- **Style rules (`documentation-style.md`):**
  - Reference pages are indicative and impersonal, with no second person.
  - German uses `du`, gender-neutral wording without gender characters, and `z. B.` with a non-breaking space.
  - The cut words are left out.
  - One idea per sentence: English about 15–20 words, German at most about 20.
- **Repository text:**
  - It stands on its own.
  - An issue number always carries a short description.
  - Docs and code never cite `docs/SPEC.md`. Only the docs how-to's move steps and issues may.
  - A task that builds a part of the spec moves that part into reference in the same commit (`docs/dev/en/howto/docs.md`, steps 5–8).
- **Commands:**
  - Only npm scripts: `npm run …`, `npm test -- <file>`, `npm install`.
  - Never `npx` in any form: no `npm exec`, no `node_modules/.bin`, no `node scripts/…` typed by hand.
  - `npm run check` must exit 0 before each commit.
- **Git:**
  - Work on the branch `help-sources` in `/home/ai/Projekte/restlos-urlaubsplaner`.
  - Run `git add` in a call of its own, then a plain `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in another. Never sign, push or tag.
  - Never `git stash` (not even `git stash list`), `git reset`, `git checkout --`, `git restore`, or `git show HEAD:<path> > <path>`.
- **Never:**
  - `npm run perf -- --update`;
  - touching `tests/perf/baseline.json` or `.claude/`;
  - deleting anything in `docs/superpowers/`.
- **Error lines:** every check error is one line, `path:line: what it is; what to do instead.`, as `scripts/docs-rules.ts` writes them. `line` is 1-based and comes from the block token's `map`.

## Review Focus

1. **Line endings:** a German page saved with Windows line endings (CRLF), or with a byte order mark, still gets its SPDX comment dropped and hashes the same as with LF. Its error lines still point at the right line. Task 1 and Task 2.
2. **Missing twins:** a German page that is missing, or a German page without an English source, gives one error naming the missing path. It must not crash the twin check. Task 2.
3. **Dev-docs links:** a link written as dev docs write them, `[x](../reference/files.md)` or `[x](files.md)`, is refused with "link by topic ID". It is never resolved as a file. Task 1.
4. **Catalog messages:** a `{ui:key}` whose message holds an ICU escape (`''`) resolves to the formatted text. One with an argument or a plural is refused. Task 1.
5. **Braces inside code:** braces in code spans and code blocks, such as Typst's `#let x = {…}` or `{ui:x}` quoted as code, are left alone. Plain braces in prose ("{ und }") pass, and only `{word:…}` and `{#…}` shapes outside code count as placeholders. Task 1.

---

### Task 1: The converter and the help tree

**Files:**
- Create:
  - `scripts/build/help/markdown-it.d.ts`
  - `src/ui/help/tree.ts`
  - `scripts/build/help/convert.ts`
  - `docs/dev/en/reference/help.md`
  - `docs/dev/en/explanation/help-choices.md`
- Modify:
  - `package.json`, `package-lock.json`: the controller has run `npm install --save-dev --save-exact markdown-it@15.0.3` before this task; the working tree holds the change, and this task commits it.
  - `docs/dev/en/reference/dependencies.md`: markdown-it's row, "Installed" becomes "yes".
  - `docs/SPEC.md`, "Built-in help": the parts this task builds move to `help.md`.
  - Issue 0055, its "Built-in help" row.
- Test: `tests/scripts/help-convert.test.ts`

**Interfaces:**
- Produces, in `src/ui/help/tree.ts` (types only, no imports):

```ts
export type Quadrant = "tutorials" | "howto" | "reference" | "explanation";
export type Inline =
  | { kind: "text"; text: string }
  | { kind: "strong"; children: Inline[] }
  | { kind: "em"; children: Inline[] }
  | { kind: "codeSpan"; text: string }
  | { kind: "link"; topic: string; anchor?: string; children: Inline[] }
  | { kind: "external"; href: string; children: Inline[] }
  | { kind: "ui"; text: string }
  | { kind: "key"; action: string };
export type Block =
  | { kind: "heading"; level: 2 | 3; anchor?: string; children: Inline[] }
  | { kind: "paragraph"; children: Inline[] }
  | { kind: "list"; ordered: boolean; start: number; tight: boolean; items: Block[][] }
  | { kind: "table"; head: Inline[][]; rows: Inline[][][] }
  | { kind: "code"; text: string; language?: string }
  | { kind: "shortcuts"; group: string };
export interface HelpTopic { id: string; quadrant: Quadrant; title: string; body: Block[] }
export interface HelpData { topics: Record<string, HelpTopic>; order: string[]; aliases: Record<string, string> }
```

- Produces, in `scripts/build/help/convert.ts`:

```ts
export interface PageSource { path: string; text: string } // path from the repository root, "docs/user/en/reference/privacy.md"
export interface ConvertContext {
  language: string;                       // "en", "de"
  catalog: Readonly<Record<string, string>>; // that language's src/ui/i18n/<language>.json
  actions: ReadonlySet<string>;           // shortcut actions; empty until plan 2 adds the table
  groups: ReadonlySet<string>;            // shortcut groups; empty until plan 2
  external: ReadonlySet<string>;          // allowed https: URLs, exact match after markdown-it's normalisation
}
export interface PageFacts {
  headings: { level: 1 | 2 | 3; anchor?: string; line: number }[];
  links: { topic: string; anchor?: string; line: number }[]; // topic "" never: a same-page "#a" gets the page's own id
  placeholders: string[];                 // "ui:start.newPlan", "shortcut:save", "shortcuts:calendar", in order
}
export function convertPage(page: PageSource, context: ConvertContext): { topic?: HelpTopic; facts: PageFacts; errors: string[] };
```

`convertPage` takes the quadrant and the id from the path. A path outside the pattern is one error, with no topic.

- [x] **Step 1: Write the failing tests** in `tests/scripts/help-convert.test.ts`. Use a small context with a catalog `{ "a.label": "Neuer Plan", "a.quote": "Kalender''s", "a.arg": "{n} Tage", "a.plural": "{n, plural, one {# Tag} other {# Tage}}" }`, actions `{"save"}`, groups `{"calendar"}`, external `{"https://typst.app/"}`. Each test converts a page at `docs/user/en/reference/x.md`:
<!-- REUSE-IgnoreStart -->

  - `"drops the SPDX comment and takes the title from the level-1 heading"`: the comment `<!--\nSPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors\nSPDX-License-Identifier: CC-BY-4.0\n-->\n\n# Title\n\nText.` gives the topic `{ id: "x", quadrant: "reference", title: "Title", body: [{ kind: "paragraph", children: [{ kind: "text", text: "Text." }] }] }` and no errors. It also works with CRLF line endings and with a leading U+FEFF.

<!-- REUSE-IgnoreEnd -->
  - `"converts every node kind"`: one page holds:
    - `##` and `###` headings with `{#id}`, whose anchors become `anchor`;
    - `**strong**`, `*em*` and `` `code` ``;
    - a bullet list and a numbered list starting at 3 (`start: 3`), tight and loose;
    - a GFM table with a head row and two body rows;
    - a fenced block with `typst`;
    - `{shortcuts:calendar}` alone in a paragraph;
    - `[t](other)`, `[t](other#a)`, `[t](#own)` (topic `"x"`) and `[t](https://typst.app/)`;
    - `{ui:a.label}`, `{ui:a.quote}` (text `Kalender's`) and `{shortcut:save}`.

    Assert the exact tree, and `facts.placeholders` in order.
  - `"refuses raw HTML, images, block quotes, rules, strikethrough and hard breaks"`: each gives exactly one error, of the form `docs/user/en/reference/x.md:<line>: …`, with the line of the construct. A second HTML comment after the first block is raw HTML too.
  - `"refuses links that are not topic IDs or allowed URLs"`: `[x](../reference/files.md)`, `[x](files.md)`, `[x](https://example.org/)`, `[x](mailto:a@b)`. Each error says to link by topic ID or to add the URL to the allowlist. No file is read.
  - `"refuses placeholders it can't resolve"`: `{ui:missing}`, `{ui:a.arg}`, `{ui:a.plural}`, `{shortcut:nope}`, `{shortcuts:nope}`, `{typo:x}`, `{#bad id}` in prose, and an anchor with upper case `{#Bad}`. Each gives one error.
  - `"leaves braces in code and plain prose alone"`: `` `{ui:a.label}` `` stays a `codeSpan` with that text, and a fenced block holding `#let x = {1}` stays as it is. Prose `{ und }` stays text, with no errors.
  - `"wants one level-1 heading, first, of plain text"`: a page without one, with two, with text before it, or with `**x**` in it gives one error each. `####` gives one error.

- [x] **Step 2: Run the tests and see them fail.** Run `npm test -- tests/scripts/help-convert.test.ts`. They fail with `convertPage` missing.

- [x] **Step 3: Write `markdown-it.d.ts` and `tree.ts`, then implement `convertPage`.** `markdown-it.d.ts` declares the default export class: a constructor with `(preset?: "default" | "commonmark" | "zero", options?: { html?: boolean; linkify?: boolean; typographer?: boolean })` and `parse(src: string, env: object): Token[]`. It also declares `Token` with the fields `type`, `tag`, `attrs`, `map`, `nesting`, `children`, `content`, `markup`, `info`, `hidden` and `attrGet(name)`.
  - **The parser:** `new MarkdownIt("default", { html: true, linkify: false, typographer: false })`, imported from the package root.
  - **Normalising:** CRLF and CR become LF, and a leading U+FEFF goes before parsing.
<!-- REUSE-IgnoreStart -->

  - **The SPDX comment:** dropped only when it is the first `html_block`, its text matches `/^<!--\n(SPDX-[A-Za-z-]+: .*\n)+-->\n?$/`, and it names `SPDX-License-Identifier: CC-BY-4.0`.

<!-- REUSE-IgnoreEnd -->
  - **Placeholders:** they are found in `text` tokens only, never in `code_inline` or `fence`.
  - **The patterns:**
    - `{ui:<key>}`, `{shortcut:<action>}`, `{shortcuts:<group>}` (alone in a paragraph);
    - a trailing `{#<id>}` with `<id>` matching `/^[a-z0-9]+(-[a-z0-9]+)*$/` on headings;
    - anything else matching `/\{(#|[a-z]+:)[^}]*\}/` is an error.
  - **`{ui:}` texts:** checked with `new IntlMessageFormat(message, language).getAst()`, allowing only literal elements, and resolved with `.format()`.
  - **Soft breaks** become one space.

- [x] **Step 4: Run the tests and see them pass.** Run `npm test -- tests/scripts/help-convert.test.ts`: all pass.

- [x] **Step 5: Write `help.md` and `help-choices.md`, and move the built part of the spec.**
  - **`docs/dev/en/reference/help.md`** gets the sections "Sources" and "The Markdown", from the design's sections of the same name, as normative reference: the layout, the subset table, the placeholders and the SPDX exception. It says which syntax a later plan builds, and doesn't describe it as built.
  - **`docs/dev/en/explanation/help-choices.md`** says why:
    - the help is a second modal named "Hilfe";
    - markdown-it feeds a closed tree, rather than a hand-written parser or HTML with `{@html}`;
    - the data blocks are uncompressed.

    Take the reasons from the design's "Approaches" and "Calls".
  - **The spec:** move the "Help syntax" sentences on `{ui:catalog.key}` and `{#id}`, and the parser sentences of "Build" up to the help tree, following `docs/dev/en/howto/docs.md` steps 5–8: one commit with the unchanged text and the status line, then the rewrite in the next commit. Update the status line of "Built-in help".
  - **Code comments** cite `docs/dev/en/reference/help.md`, never the spec.

- [x] **Step 6: Check and commit.** `npm run check` exits 0, then two commits as the move steps say:
  - the first: markdown-it, the declaration, the tree, the converter, its test, `dependencies.md` and the unchanged moved text;
  - the second: the rewrite of the moved text and `help-choices.md`.

### Task 2: The help set: twins, links, order, sync and topic IDs

**Files:**
- Create:
  - `scripts/build/help/build.ts`
  - `scripts/build/help/sync.ts`
  - `scripts/build/help/topics.ts`
  - `scripts/build/help/links.ts`
- Modify: `docs/dev/en/reference/help.md` (sections "The checks", "Translations" and "Topic IDs"); `docs/SPEC.md` "Built-in help" (the sync file and "Topic IDs" move).
- Test:
  - `tests/scripts/help-build.test.ts`
  - `tests/scripts/help-sync.test.ts`
  - `tests/scripts/help-topics.test.ts`

**Interfaces:**
- Consumes: `convertPage`, `PageSource`, `ConvertContext` and `PageFacts` (Task 1); `HelpData` (Task 1).
- Produces:

```ts
// scripts/build/help/links.ts
export const EXTERNAL_LINKS: readonly string[]; // empty in this plan
// scripts/build/help/sync.ts
export function englishHash(text: string): string; // SHA-256 hex of the text with CRLF/CR as LF and no leading U+FEFF
export function checkSync(pages: readonly PageSource[], syncJson: string): { errors: string[]; warnings: string[] };
export function recordSync(syncJson: string, language: string, page: string, englishText: string): string; // page "reference/privacy.md"
// scripts/build/help/build.ts
export const APP_LANGUAGES: readonly ["de", "en"];
export interface HelpInput { pages: readonly PageSource[]; helpJson: string; syncJson: string; catalogs: Readonly<Record<string, Readonly<Record<string, string>>>>; actions: ReadonlySet<string>; groups: ReadonlySet<string> }
export function buildHelp(input: HelpInput): { data: Record<string, HelpData>; errors: string[]; warnings: string[] };
// scripts/build/help/topics.ts
export const TOPICS_FILE: "src/ui/help/topics.ts";
export function topicsModule(english: HelpData): string;
```

- **`sync.json`:** `{ "de": { "reference/privacy.md": "<hex>" } }`. The key is the path below the language folder. It is written with two-space indent, sorted keys and a final newline.
- **`help.json`:** `{ "order": ["privacy"], "aliases": {} }`.
- **`buildHelp`:**
  - It converts every page of every language that has pages.
  - **Errors:**
    - every error of the pages;
    - a topic ID twice within one language (across quadrants);
    - an English page without its German twin, or a German page without its English source;
    - a link or anchor that doesn't resolve in the same language;
    - `help.json` that isn't valid, has an order that doesn't list every English topic exactly once, or has an alias that names a current topic, chains, or points to a missing one;
    - the twin check: the English and the German page differ in their heading levels and anchors, their topic links (topic and anchor), or their placeholders, each compared as an ordered list;
    - the sync errors.
  - **Warnings:** a further language (not `de`) with a missing page or a stale hash. A further language gets no data.
  - **`data`** holds one `HelpData` per app language.
- **`topicsModule`** writes a module that starts with the SPDX header (EUPL-1.2) and the line `// Generated by \`npm run help:topics\` from docs/user/en/; don't edit.`. It exports `type HelpTopicId` as the union of the ids in `order`'s order, and `const HELP_TOPICS = { <id>: { quadrant: "<q>", anchors: [<anchors in page order>] } } as const`. It also exports `type HelpAnchor<T extends HelpTopicId> = (typeof HELP_TOPICS)[T]["anchors"][number]`.

- [x] **Step 1: Write the failing tests.**
  - **`help-sync.test.ts`:**
    - `"hashes the English text with LF line endings"`: the hash of `"a\r\nb"`, of `"﻿a\nb"` and of `"a\nb"` is the same.
    - `"fails a German page whose recorded hash is stale or missing"`: one error per page, naming `docs/user/de/<path>` and `npm run help:sync -- de <path>`.
    - `"passes a German-only change"`: the German text differs, and the recorded hash matches the English one.
    - `"warns, not fails, for a further language"`: `fr`.
    - `"records a hash with sorted keys and a final newline"`: the exact JSON text after `recordSync`.
  - **`help-build.test.ts`:** small in-memory sets of pages with a catalog `{}`.
    - `"builds the data of both app languages"`: one topic in `en` and `de` gives `data.en.topics.x.title` and `data.de.topics.x.title`, and `order` and `aliases` as given.
    - `"fails a missing twin either way"`: one error each, naming the missing path.
    - `"fails a topic ID used twice across quadrants"`.
    - `"fails links and anchors that don't resolve in the same language"`: an anchor that exists only in the English twin fails in German too, through the twin check.
    - `"compares the twins' headings, anchors, topic links and placeholders"`: four pairs, each differing in one of these, give one error each. A pair that differs only in prose passes.
    - `"checks the order and the aliases"`: a missing id, a listed id that doesn't exist, an id twice, an alias to a missing topic, an alias that is a current topic, and an alias chain each give one error.
  - **`help-topics.test.ts`:**
    - `"writes the topic IDs and anchors in order"`: the exact module text for two topics.
    - `"is current for the pages in docs/user/en"`: built from the real `docs/user/`, the module equals the file at `TOPICS_FILE`. Skip it while that file doesn't exist; Task 3 creates it.

- [x] **Step 2: Run the tests and see them fail.** Run `npm test -- tests/scripts/help-sync.test.ts tests/scripts/help-build.test.ts tests/scripts/help-topics.test.ts`.

- [x] **Step 3: Implement `links.ts`, `sync.ts`, `build.ts` and `topics.ts`** with the signatures above. `buildHelp` passes `new Set(EXTERNAL_LINKS)` as `external`.

- [x] **Step 4: Run the tests and see them pass.**

- [x] **Step 5: Write the docs and move the spec text.** `help.md` gets:
  - "The checks", the list from the design;
  - "Translations", `sync.json` and when a hash is recorded;
  - "Topic IDs", `help.json`, the aliases and the generated module.

  Move the spec's sentences on the sync file and "Topic IDs" with the move steps.

- [x] **Step 6: Check and commit** as in Task 1: the code and the unchanged move first, then the rewrite.

### Task 3: The commands, the check and the first topic

**Files:**
- Create:
  - `scripts/help-sync.js`
  - `scripts/help-topics.js`
  - `scripts/check-help.js`
  - `scripts/build/help/sources.ts`
  - `docs/user/help.json`
  - `docs/user/sync.json`
  - `docs/user/en/reference/privacy.md`
  - `docs/user/de/reference/privacy.md`
  - `src/ui/help/topics.ts` (generated)
- Modify:
  - `package.json` (scripts);
  - `REUSE.toml`;
  - `README.md` (a privacy section);
  - `AGENTS.md` ("Environment", the commands);
  - `docs/dev/en/reference/build-and-ci.md`;
  - `docs/dev/en/howto/docs.md` (step 10);
  - `docs/dev/en/reference/help.md` ("Commands");
  - `docs/SPEC.md` "Privacy";
  - issue 0055, its "Privacy" row.
- Test:
  - `tests/scripts/help-sources.test.ts`;
  - the skipped test of Task 2, which now runs.

**Interfaces:**
- Consumes: `buildHelp`, `HelpInput`, `recordSync`, `englishHash`, `topicsModule`, `TOPICS_FILE` and `APP_LANGUAGES` (Task 2).
- Produces:

```ts
// scripts/build/help/sources.ts — reads the inputs from the repository; used by the three commands and the Vite plugin
export function readHelpInput(root: string): Promise<HelpInput>; // every .md under docs/user/<language>/, help.json, sync.json, the two app catalogs; actions and groups empty
```

- **`npm run help:topics`:** `node --import ./scripts/ts-hooks.js scripts/help-topics.js`. It writes `TOPICS_FILE` when it differs, and says which, as `scripts/typst-reference.js` does. It refuses to write while `buildHelp` reports errors.
- **`npm run help:sync -- <language> <page>…`:** `scripts/help-sync.js`. For each page below `docs/user/en/` it records the English hash for that language. It refuses a page that doesn't exist in both languages.
- **`scripts/check-help.js`:** runs `buildHelp` on the tracked or new, not ignored, files under `docs/user/` (as `scripts/check-docs.js` lists them). It prints each error and each warning. It fails when an error remains or `TOPICS_FILE` isn't what `topicsModule` writes, and it says to run `npm run help:topics`. It joins `npm run check` after `check-docs.js`.
- **`docs/user/help.json`:** `{ "order": ["privacy"], "aliases": {} }`. **`docs/user/sync.json`:** the German privacy page's hash, recorded with the command.
- **`REUSE.toml`:** `docs/user/*.json` as CC-BY-4.0, with the project's copyright line.

- [x] **Step 1: Write the failing test** `tests/scripts/help-sources.test.ts`, `"reads the real help sources without errors"`: `readHelpInput(".")` then `buildHelp` gives no errors, `data.en.topics.privacy.quadrant === "reference"`, and `data.de.topics.privacy.title` is the German title.

- [x] **Step 2: Run it and see it fail.** Run `npm test -- tests/scripts/help-sources.test.ts`.

- [x] **Step 3: Write the privacy topic in both languages.**
  - **The source of the facts:**
    - the spec's "Privacy" section;
    - `docs/dev/en/reference/files.md` ("What is stored where", "Recovery copy", "Revision record");
    - `docs/dev/en/reference/settings.md`;
    - `docs/dev/en/reference/security.md`.
  - **It says:**
    - restlos needs no account, has no tracking and makes no network access;
    - the plan stays in the browser and in the files the person saves;
    - what the browser keeps: the device settings, the revision record and the recovery copies, with when a copy is made and that the copies can be switched off in the settings;
    - that in Chrome and Edge other HTML files opened from the computer can read them.
  - **It leaves out** the GitHub Pages sentence: it stays in the spec as tracking.
  - **Style:** a reference page, impersonal. The German page has the same headings, anchors and links.
  - **Labels** use `{ui:…}` keys that exist, such as the settings switch for the recovery copies; look them up in `src/ui/i18n/en.json`.
  - **Anchors:** give each `##` section one.

- [x] **Step 4: Write `sources.ts`, the three commands and the package scripts.** Then run `npm run help:sync -- de reference/privacy.md` and `npm run help:topics`.

- [x] **Step 5: Run the test and see it pass,** together with the now-running staleness test of Task 2: `npm test -- tests/scripts/help-sources.test.ts tests/scripts/help-topics.test.ts`.

- [x] **Step 6: Write the docs, README and AGENTS lines, and move "Privacy".**
  - **`README.md`:** a "Privacy" section of a few sentences, linking `docs/user/en/reference/privacy.md`.
  - **`AGENTS.md`'s command list** names `npm run help:topics` and `npm run help:sync -- <language> <page>`.
  - **`build-and-ci.md`** names the new step of `npm run check`.
  - **The docs how-to's step 10** adds: after someone has checked the German page, run `npm run help:sync -- de <page>`.
  - **`help.md`** gets "Commands".
  - **The spec's "Privacy":** the help and README parts are built. Its status line keeps the GitHub Pages sentence as planned, so the move steps apply. Tick issue 0055's "Privacy" row.

- [x] **Step 7: Check and commit.** Deliberately break the German page (remove its anchor) and run `npm run check`: it fails with the twin check's line. Restore the page, run `npm run check` again until it exits 0, then commit (move first, then rewrite, as before).

### Task 4: The data blocks in the build, the dev server and the gallery

**Files:**
- Create:
  - `scripts/build/help/plugin.ts`
  - `src/ui/help/data.ts`
- Modify: `scripts/build/vite-restlos.ts` (`restlos()` and `restlosGallery()` list the plugin); `docs/dev/en/reference/help.md` ("Build and data"); `docs/dev/en/reference/architecture.md` (the build plugins and the data blocks); `docs/SPEC.md` "Built-in help" (the data block sentences move).
- Test:
  - `tests/scripts/help-block.test.ts`
  - `tests/ui-dom/help/data.test.ts` (or the folder the ui-dom tests use for `document`)

**Interfaces:**
- Consumes: `readHelpInput` (Task 3); `buildHelp` (Task 2); `insertDataBlock` and `utf8Length` (`scripts/build/html.ts`).
- Produces:

```ts
// scripts/build/help/plugin.ts
export const HELP_BLOCK_PREFIX: "help-";                       // ids "help-de", "help-en"
export function embedHelp(html: string, data: Record<string, HelpData>): string; // one block per app language, compact JSON
export function helpBlocks(): Plugin;                           // "restlos:help-data"
// src/ui/help/data.ts
export function helpData(language: "de" | "en"): HelpData | undefined; // parses the page's block once per language and keeps it; undefined and one console.error when it is missing or not JSON
```

- **The plugin:**
  - It is a `transformIndexHtml` with `order: "post"`, like `exampleData()`, so the CSP hashes skip the blocks.
  - In the build and on the dev server it runs `readHelpInput(config.root)` and `buildHelp`.
  - With errors it throws one `Error` whose message holds all error lines. The build fails, and the dev server shows its overlay.
  - It prints the warnings with `config.logger.warn`.
  - In the build it logs the two blocks' sizes in KB with `config.logger.info`.
  - **The dev server:** `configureServer` adds `docs/user` to the watcher and sends a full reload when a file under it changes.

- [x] **Step 1: Write the failing tests.**
  - **`help-block.test.ts`:**
    - `"embeds one block per app language before </body>"`, using the real sources;
    - `"can't end its script element"`, with a topic text holding `</script><!--`, which comes back equal after `JSON.parse`;
    - `"gets no CSP hash"`, as `tests/scripts/example-block.test.ts` checks it;
    - `"fails with every error line"`: `buildHelp` errors become one thrown message holding each line.
  - **`data.test.ts`:**
    - `"reads and keeps a language's block"`: two calls parse once; check by changing the block's text between the calls.
    - `"is undefined for a missing or broken block"`.

- [x] **Step 2: Run them and see them fail.**

- [x] **Step 3: Implement `plugin.ts` and `data.ts`, and add `helpBlocks()` to `restlos()` and `restlosGallery()`,** after `exampleData()`.

- [x] **Step 4: Run the tests and see them pass,** then `npm run build`. The output names the help blocks' sizes, and `dist/restlos-urlaubsplaner.html` holds `id="help-de"` and `id="help-en"`. `npm run build:gallery` passes too.

- [x] **Step 5: Check the failure path by hand.** Put raw HTML into the English privacy page, run `npm run build`, and see it fail with that page's line. Restore the page.

- [x] **Step 6: Write the docs and move the spec text.**
  - **`help.md`** gets "Build and data":
    - the block ids and what they hold;
    - that the page reads a block on first use;
    - that the blocks are uncompressed;
    - the size report;
    - the dev server's reload.
  - **`architecture.md`** names the plugin beside the example data.
  - **The spec:** move the "Build" sentences on the data blocks and the size, with the move steps.

- [x] **Step 7: Check and commit.** Run `npm run check`, and run `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/shell.spec.ts --project=chromium` in the background, with a log under `$TMPDIR`. The shell spec checks the built page, including its size limit and the inline scripts. Then commit as before.
