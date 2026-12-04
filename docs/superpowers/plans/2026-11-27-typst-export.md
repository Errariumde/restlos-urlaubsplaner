<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Typst Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the print dialog gets the closed details "Mit Typst als PDF". There the person chooses between one `.typ` file (preset) and a Typst project `.zip`, sees the next steps, and downloads the chosen sheet's data with a built-in template. Typst outside the app turns either into a PDF.

**Architecture:**
- **The data builder** runs on the page from what the sheets already use: the overview's worker answer, the plan's result and the dialog's choices. It turns them into the data interface `api` 1, a JSON object that also carries its texts in the UI language.
- **Writers in `src/export/typst/`:** pure functions with no UI, Svelte or DOM imports. They make:
  - the ASCII-only JSON of the single file's raw block, checked before writing;
  - the single `.typ`;
  - the store-only zip of the project.
- **The templates** are Typst files under `templates/typst/`: the library `restlos.typ` and one template per sheet. The page bundles them as text.
- **A Vitest suite compiles them** with the dev shell's Typst, offline, in both languages and both outputs.

**Tech Stack:** TypeScript, Svelte 5 (runes), Vitest, fast-check, Playwright 1.59.1, Typst 0.14.2 (dev shell), `@preview/based` 0.2.0 (only a vendored test fixture and the import line of an exported file with images).

**Spec:** `docs/superpowers/specs/2026-11-25-exports-design.md`:
- the "Amendment: one sheet, the leave overview and the Typst delivery", calls 23 to 30 with its texts table (`typ.*`) and flows;
- "Scope per plan, from plan 5", item 6;
- "Issues, from plan 5";
- "Not checked";
- the "Plan 5 result", whose last list this plan starts with.

Also `docs/SPEC.md`:
- "PDF: variants": the `.typ` row and "Typst version";
- the security table's row "Data in Typst";
- the test strategy's row "PDF/Typst";
- the CI job `templates`.

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `typst-export`, made from `wp-exports`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - The dev shell's `typst` (0.14.2) may be run directly, as `typst compile` or `typst query`, on files under the repository or the session's scratchpad, while writing templates.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, and **never `node scripts/…`, not even for a read-only check**. When no npm script fits, report NEEDS_CONTEXT instead of finding another way.
  - Never `git stash` (not even `git stash list`), `git reset`, `git checkout -- <file>`, `git restore` or `git show HEAD:<path> > <path>`. To show RED, write the tests first and run them; never put a file back to its last commit.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> [--project=<chromium|firefox|webkit>] [-g "<title>"]`. `npm run test:e2e -- <spec>` reaches only the WebKit run, so don't use it for one spec. Every wait for a browser event starts before the action that triggers it.
  - Run the full check as `nice -n 19 npm run check`, in the background, since it can take more than ten minutes. It must pass before every commit.
- **Packages:** never add, remove or update an npm package.
  - The only Typst package is `@preview/based` 0.2.0. It appears only as the vendored fixture and in the import line of an exported file with images.
  - Typst never downloads anything: every compile in tests passes `--package-cache-path` and `--package-path`, both pointing into the fixture or an empty temporary folder. When a compile wants the network, stop and report.
- **Commits:**
  - Commit on the branch only. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then run, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes, which the controller ticks), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`. Never `--update-snapshots` in any form: this plan changes no gallery image and adds none.
- **Engine and page:** the page computes nothing about the plan itself; the worker and the plan's result do. The data builder only formats and selects, as the browser sheets do. No engine code touches storage.
- **Node-safe modules:** `src/export/typst/` and the data builder import no `.svelte` or `.svelte.ts` module and use no DOM, so the perf gate and the Typst tests can load them. Types may be imported from anywhere.
- **i18n:**
  - Every user-visible text goes through both catalogs in the same commit, in ICU MessageFormat with `plural` for counts. That includes the zip's README and every text a template shows, which comes through the data's `texts`. Don't put sentences together from separate keys, and don't use `#`: pass the formatted count as an argument. Every key is used through a literal `i18n.t("…")`.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary. German uses informal "du".
  - **Honest labels:** no label or text says or suggests that restlos makes a PDF in the Typst part. Something is downloaded, and Typst makes the PDF.
- **Sizes:** rem for font sizes, spacing, anything that holds text and breakpoints; px only for borders, outlines, shadows and marks up to 16 px. Styles go in `@layer components`, with logical properties.
- **Browsers:** everything works in the Firefox ESR, with native form elements.
- **Accessibility:**
  - Every field has a visible label. Hints and errors are tied to their field with `aria-describedby`, and an invalid field has `aria-invalid="true"`.
  - Everything works by keyboard alone and at 375 px, and axe finds no violation.
- **Svelte:** for every new or changed component, look up the Svelte 5 docs with the Svelte MCP server and run its `svelte-autofixer` on the whole file until it reports no issue. `npm run typecheck` is the authority; the editor's diagnostics may be stale.
- **REUSE:**
  - Every new file gets the SPDX header of its kind, or a `REUSE.toml` entry.
  - Templates are MIT-0 through a `REUSE.toml` entry, since a template's first line must be its import.
  - The vendored `based` is MIT, with its licence text under `LICENSES/`.
- **Docs rule:**
  - A feature commit updates the reference pages its task names, and any other page it makes false.
  - Normative statements go to reference pages, and reasons to explanation pages.
  - Nothing outside `issues/` cites `docs/SPEC.md`. A task that builds a part of a spec section moves that part in the same commit (`docs/dev/en/howto/docs.md`), and the status line changes with it.
- **Repository text stands on its own:** no pointers to chats, reviews, `docs/superpowers/`, "Q", "P" or "R" numbers or "Review Focus" items. An issue number always gets a short description next to it.

## Decisions this plan makes

- **Where the code lives:**
  - The data builder and its schema go in `src/ui/print/typst/` (`data.ts`, `schema.ts`). They reuse `paperDay`, `paperLegend`, `markParts` and the overview's text helpers, so paper and Typst show the same marks and numbers.
  - The writers go in `src/export/typst/`: `json.ts`, `header.ts`, `single.ts`, `zip.ts`, `project.ts`. The ESLint rule keeps `src/export` free of UI imports.
  - The templates go in `templates/typst/`: `restlos.typ`, `overview.typ`, `band.typ`, `tiles.typ`. Their ids are `overview`, `band` and `tiles`, the sheet names.
- **The data, `api` 1** (call 30). Field names are fixed here, and the schema adds one description per field:
  - `api: 1`, `sheet`, `language` ("de" or "en"), `heading` (as typed), `period: {from, to}`, `texts`, `images`, and one of `overview` or `wall`.
  - **A date** is `{iso, text}`, for example `{"iso": "2027-05-14", "text": "14.05.2027"}`. **An amount** is `{units, text}`, with 480 units per day and the text in the app's day format.
  - **`overview`:**
    - `name`, `date` (Stand), `signatures`;
    - `lines`: rows `{kind: "leave"|"mandatory", from, to, days, note, left}` and gaps `{kind: "gap", days, left}`, where `note` is the Hinweis text, "" without one;
    - `sum: {leave, mandatory, text}`;
    - `allowance: {allowance, planned, remaining, over, text}`.
    - The `text` fields hold the sheet's resolved sentences, so a template needn't build them.
  - **`wall`:**
    - `weeks`, `align`, `weekStart` (ISO weekday 1 to 7) and `allowance` (as above, or `null` with the switch off);
    - `months: [{year, month, days}]`, each day `{date, weekday, week, off, holiday, frame, marks, sources}`:
      - `week` is the ISO week number on a week's first day, else 0;
      - `holiday` is the holiday's name, "" without one;
      - `frame` is "none", "leave" or "mandatory";
      - `marks` are `[{letter, share, slashed}]` from `markParts`;
      - `sources` are the legend numbers of the day's printed sources;
    - `legend: {marks: [{letter, name}], calendars: [{number, name}]}`.
  - **`texts`:**
    - the static labels the sheets use, under their catalog keys (`sheet.*`). A `select` message is resolved per value as `{key}.{value}`, for example `sheet.overview.col.from`;
    - `sheet.weekday.1` to `.7` and `sheet.month.1` to `.12` from `Intl` in the data's language;
    - `sheet.name.overview`, `.band` and `.tiles`;
    - `typ.check.sheet` and `typ.check.field` with their `{name}` placeholders left in, the only texts that keep any. A test checks that they have no `plural` or `select`.
  - **`images`** is `{}` for the built-in templates. An entry is `{path: "images/{key}"}` in the zip and `{base64: "…"}` in the single file.
- **The library, `restlos.typ`:**
  - **Every function takes `data` first,** also `rl-t(data, key, ..args)`, which fills `{name}` placeholders from named arguments. This is a departure from call 29's `rl-t("key")`: one rule for all `rl-` functions, and no state or context in an author's markup.
  - **The other functions:**
    - `rl-check(data, sheet:, api:)` and `rl-field(data, path)`, which stop with `typ.check.*`;
    - `rl-image(data, key, decode: none, ..args)`;
    - `rl-leave-table(data)`, `rl-year-band(data)`, `rl-month-tiles(data)` and `rl-legend(data)`;
    - `rl-debug-grid()`.
  - **The version check:** the library's first statement is `#assert(sys.version >= version(0, 14, 0), message: …)`. The message is one fixed bilingual sentence, "restlos: braucht Typst 0.14 oder neuer / needs Typst 0.14 or later", because no data is read yet.
- **The template's shape:**
  - **Line 1** is exactly `#import "restlos.typ": *`.
  - **Line 2** is `// restlos-template: api=1 typst=0.14 sheet={id} name={English name}`, with the names "Leave overview", "Year band" and "Month tiles".
  - **The template** defines `sheet(data: none, body)`. It calls `rl-check` first and sets the page (A4, portrait or landscape as the browser sheet).
- **The single file's parts** (call 25):
  1. **Header:** `// restlos-file: api=1 typst=0.14 sheet={id} name={safe name}`. The key `restlos-file` differs from `restlos-template`, so plan 7's loader can tell a downloaded file from a template.
  2. **The library.**
  3. **Only with images:** `#import "@preview/based:0.2.0": base64` and `#let rl-image = rl-image.with(decode: base64.decode)`.
  4. **The template** from its line 2 on. The writer checks line 1 and throws an internal error when it is different.
  5. **The data block:** `#let data = json(bytes(` + three backticks + `json`, a line break, the JSON on one line, a line break, three backticks + `.text))`.
  6. **`#show: sheet.with(data: data)`.**

  The safe name keeps `[\p{L}\p{Nd} ._-]` and drops everything else.
- **The JSON writer:**
  - `asciiJson(value)` is compact `JSON.stringify` with every UTF-16 code unit outside 0x20–0x7E, and every backtick, written as `\uXXXX`, in lowercase hex. Its output has no line break.
  - `checkRawJson(text)` throws unless the text is only 0x20–0x7E and has no backtick.
  - The zip's `data.json` is ordinary UTF-8 JSON, indented by two spaces, for authors to read.
- **The zip** (call 26):
  - `zipStore(files)`:
    - method 0 with CRC-32 (the IEEE polynomial, from a table);
    - DOS date 1980-01-01 00:00;
    - no directory entries, no extra fields, no data descriptor, no Zip64;
    - names checked to printable ASCII without `\`, `..` or a leading `/`.
  - Contents in this order: `plan.typ`, `template-{id}.typ`, `restlos.typ`, `data.json`, `images/{key}` …, then `LIESMICH.txt` or `README.txt`.
  - `plan.typ` is: `#import "restlos.typ": *`, `#import "template-{id}.typ": sheet`, `#let data = json("data.json")`, `#show: sheet.with(data: data)`.
  - The README comes from the catalog (`typ.readme.*`), with CRLF line endings for Windows editors.
- **File names:**
  - `{safeBase(safeText(heading))}_{years}.typ` and `.zip`, as `icsFileName` builds them, with `yearsOf(period, "-")`.
  - A download has the type `text/plain;charset=utf-8` or `application/zip`.
  - `download` in `src/ui/files/writing.ts` takes a `Blob` part (text or bytes).
- **The Typst tests run in Vitest** (`tests/typst/`), so `npm run check` and the CI shell run them. `typst` moves into the CI shell's package list in `flake.nix`, the same nixpkgs pin, so `build-and-ci.md` says so.
- **The compile check:**
  - **What compiles:** every template × de/en × single/zip, built from `examples/plans/beispiel-gmbh-2027.urlaub.json` and from a hostile fixture plan. Each compile passes `--root` (the folder) and the package flags of the Global Constraints, and must give a PDF with no error and no warning on stderr.
  - **The round trip:** the probe file holds parts 1, 2 and 5 plus `#metadata(data) <probe>`. `typst query … "<probe>" --field value --one` must give back exactly the builder's object.
- **The vendored `based`:**
  - It lives in `tests/fixtures/typst/packages/preview/based/0.2.0/`, copied unchanged from `/tmp/claude-1001/typst-cache/preview/based/0.2.0/`, the copy Typst 0.14.2 fetched from `packages.typst.org`.
  - `dependencies.md` records its version, licence, source and the SHA-256 of each file.
  - A test compiles a single file with a PNG through it (the fixture template `tests/fixtures/typst/image.typ` uses `rl-image`), and the same project as a zip with `images/`.
- **Typst 0.15.1 and 0.13:** the dev shell pins 0.14.2, so neither runs here. A new issue, open, holds both checks: compile with the newest release after the next dev shell update, and see the version message under 0.13. The design's "or parks that check with a reason" allows it.
- **The dialog's Typst part** (call 24):
  - **The details** come after the sheet's controls and before the footer, closed.
  - **Kept for the plan on screen,** like the dialog's other choices: whether it is open, and the output, preset "one".
  - **No "Vorlage" select** (plan 7).
  - **Its parts:**
    - the intro;
    - the radio group `typ.what` with `typ.one`/`typ.oneHint` and `typ.zip`/`typ.zipHint`, each hint tied to its option with `aria-describedby`;
    - "So geht es weiter" (`typ.next`), with the chosen output's steps as an `<ol>`, one key per step. The single file's last step names `github.com/typst/typst` as the source of the Typst program, as text and not a link;
    - `typ.privacy` under the single file's steps;
    - `typ.data`;
    - the button "Herunterladen";
    - the live line `typ.done`.
  - **The press** follows the rules of "Drucken…":
    - inside the click;
    - unavailable for a moment while the overview's newest answer is pending and a row is ticked;
    - with no row ticked: the alert and the focus on the rows;
    - once per press.
  - **After the download,** the focus stays on "Herunterladen". The download sets the sheet preset as a print does.
  - **The bundled templates** are `?raw` imports in `src/ui/print/typst/templates.ts`.
- **Issue 0009** (template images and the `.typ` export): its first two criteria are built by this plan, the delivery and `rl-image`. Tick them with an "As built" sentence. The help and the reader's image checks stay for plan 7 and the help package.

## Review Focus

- **Hostile text reaches Typst only as data:** heading, name, holiday and source names with backticks, three backticks, `#`, `]`, `\`, quotes, line breaks, bidi controls, emoji, lone surrogates, `*/` and `//`. The file compiles, and the query gives every text back exactly (Task 2 fuzz, Task 3 probe).
- **Offline:** without an image, a single file compiles with nothing but Typst 0.14. With one, it needs only `based` (Task 3).
- **The same numbers:** the Typst sheet shows the browser sheet's numbers, the same rows, gap lines, sums, Übrig and marks. That includes shares down to 1/32, a day with both kinds and a 36-month plan (Task 1 against the paper helpers, Task 3 compile).
- **A zip that tools accept:** CRCs, sizes, offsets and names hold, with no directory entries. It downloads from `file://` in the three engines (Task 2 reader test, Task 4 e2e; native unpacking on Windows, macOS and Linux goes to issue 0097, manual checks).
- **The dialog among the app's rules:**
  - the download inside the click;
  - no row ticked;
  - a pending answer;
  - the focus staying;
  - a double press and a held Enter;
  - keyboard only at 375 px, and axe;
  - no text that promises a PDF (Task 4).

---

### Task 1: The data interface

**Files:**
- Create:
  - `src/ui/print/typst/data.ts` and `schema.ts`;
  - `tests/ui/print/typst/data.test.ts` and `schema.test.ts`;
  - `docs/dev/en/reference/typst-data.md`, the field reference generated from the schema between two marker comments;
  - the npm script `reference:typst`, which rewrites that part.
- Modify:
  - first, what the Plan 5 result's last list names. With the dialog scrolled down, a press with no row ticked brings the rows' legend into view along with the alert (`src/ui/print/PrintDialog.svelte`, e2e at 375 px with a 32 px root). Issue 0104 (tiny shares and a fourth source read badly on paper) gets its two cases: the year band cuts "Wk n" on a Monday with a slashed share and an English weekday, and a month tile can wrap a source's number to a third line that the cell cuts;
  - `src/ui/i18n/de.json` and `en.json`, only if a static sheet label is still missing;
  - `tests/perf/scenarios.ts`: `typstData:longRun`, the builder over a 36-month plan with many stretches, both sheets. Its baseline goes into issue 0073 (perf baselines, waiting for the maintainer).
- Docs:
  - `typst-data.md`: purpose, `api`, the date and amount shapes, `texts`, `images`, then the generated table of every field (path, type, description);
  - `print.md` links to it.

**Interfaces:**
- **Consumes:**
  - `PrintOverview` (`src/ui/worker/protocol.ts`), `OverviewSheet` and `WallSheet` (`src/ui/print/sheet.ts`);
  - `paperDay`, `paperLegend` and `markParts` (`src/ui/print/marks.ts`);
  - the text helpers of `src/ui/print/overview-text.ts`;
  - `bandPages` and `tilePages` (`src/ui/print/wall.ts`) for the months;
  - `PlanResult` and `PlanMeta`.
- **Produces:**
  - `typstData(sheet: PrintSheet, input: { result: PlanResult; meta: PlanMeta; period: PlanPeriod; language: "de" | "en"; t: Translate; locale: Locale }): TypstData`;
  - the types `TypstData`, `TypstDate`, `TypstAmount`, `TypstLine` and `TypstDay`;
  - `TYPST_SCHEMA` (a tree of `{path, type, description}`), `checkTypstData(value): readonly string[]` (the paths that break the schema, empty when it holds), and `renderReference(schema): string`.

- [x] **Step 1: Write the failing tests:**
  - every field of Decisions for one overview and one wall sheet of the example plan, in German and English;
  - `checkTypstData` gives `[]` for the builder's output and names the path for a broken copy;
  - `texts` holds every `sheet.*` key the browser sheets use (from the catalogs), the select values, the weekday and month names, and the two `typ.check.*` texts with placeholders and no `plural` or `select`;
  - a property test: for random plans with own and mandatory leave, shares down to 1/32 and a day with both kinds, the overview's `lines`, `sum` and `allowance` units and texts equal what `OverviewSheet` prints (the same helpers), and each wall day's `marks` equal `markParts` of `paperDay`;
  - `renderReference(TYPST_SCHEMA)` equals the part between the markers in `typst-data.md`;
  - the residual's e2e, and the perf scenario's own test in `tests/perf/scenarios.test.ts`.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests and `npm run check`, then commit.** The residuals' commit comes first: "Bring the rows' legend into view with the alert". Then: "Build the data the Typst templates read".

### Task 2: The single file and the zip

**Files:**
- Create:
  - `src/export/typst/json.ts`, `header.ts`, `single.ts`, `zip.ts` and `project.ts`;
  - `tests/export/typst/` (one test file per module, and `zip-reader.ts`, a test-only reader that checks every header against the central directory);
  - `docs/dev/en/reference/typst-export.md`: "The single file", "The project zip" and "Text safety".
- Modify:
  - **The security rule's new wording** (call 27), word for word:
    - in `AGENTS.md`'s hard rule "Security": "data reaches Typst only as JSON: a `.json` file, or in a `.typ` a raw block of ASCII-only JSON without a backtick, checked before writing; images in a `.typ` only as Base64 decoded by `@preview/based`";
    - in `docs/dev/en/reference/security.md`, the row "Data in Typst", moved from `docs/SPEC.md`'s security table with its status line changed;
  - `src/ui/i18n/de.json` and `en.json`: the README's keys `typ.readme.*`, with steps 1 to 4 of call 26, the paragraph on new data and typst.app, and the warning that a template can read every file in its folder and, through a symbolic link, beyond it.

**Interfaces:**
- **Consumes:** `TypstData` (Task 1).
- **Produces:**
  - `asciiJson(value: unknown): string` and `checkRawJson(text: string): void`;
  - `safeTemplateName(name: string): string`, `templateHeader(text: string): { api: number; typst: string; sheet: SheetKind; name: string } | undefined` and `fileHeader(input): string`;
  - `singleFile({ library, template, data, images }: { library: string; template: { id: string; name: string; text: string }; data: TypstData; images: boolean }): string`;
  - `crc32(bytes: Uint8Array): number` and `zipStore(files: readonly { name: string; bytes: Uint8Array }[]): Uint8Array`;
  - `projectFiles({ library, template, data, images, readme }): { name: string; bytes: Uint8Array }[]`, where `images` maps a key to its bytes and `readme` is `{ name: "LIESMICH.txt" | "README.txt"; text: string }`.

- [x] **Step 1: Write the failing tests:**
  - **The single file:** the exact text of a small single file, as a test vector of all six parts with and without images; a template whose line 1 differs throws.
  - **The JSON:**
    - `asciiJson` vectors: `ä` gives `ä`, `😀` gives `😀`, a backtick gives ```, DEL gives `\u007f`, U+2028 is escaped, and a lone surrogate stays escaped;
    - fast-check: for any JSON value with any strings, the output passes `checkRawJson`, has no line break, and `JSON.parse` gives back an equal value;
    - `checkRawJson` throws on a backtick, a line break or `é`.
  - **The header:** fast-check, so any name gives a header line without a line break and only allowed characters, and `safeTemplateName` is idempotent. `templateHeader` reads the built-in header and rejects a missing or malformed one.
  - **The zip:**
    - `crc32("123456789")` is `0xCBF43926`;
    - `zipStore` passes `zip-reader.ts` for zero, one and many files and for a 1 MB file;
    - the names in order, the fixed date, method 0 and no directory entries;
    - names with non-ASCII characters, `..` or a leading `/` throw.
  - **The project:** `projectFiles` gives the decided order and `plan.typ`'s exact text. The README has CRLF line endings, and its text is the catalog's in each language.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests and `npm run check`, then commit.** Subject: "Write the Typst export as one file or a project zip".

### Task 3: The library, the templates and the compile check

**Files:**
- Create:
  - `templates/typst/restlos.typ`, `overview.typ`, `band.typ` and `tiles.typ`. They lay out as the browser sheets do: the overview's table with its repeating header, gap lines, sum, allowance block, footnote and signature lines; the year band and the month tiles with the paper marks and the legend. They use only the library;
  - `tests/typst/compile.test.ts`, with the helpers it needs under `tests/typst/`;
  - `tests/fixtures/typst/hostile.urlaub.json`: a plan whose heading, name, holiday and source names hold the Review Focus's characters;
  - `tests/fixtures/typst/image.typ` and a small PNG;
  - `tests/fixtures/typst/packages/preview/based/0.2.0/` (Decisions);
  - the field reference's pointer from `restlos.typ`'s header comment to `typst-data.md`.
- Modify:
  - `REUSE.toml`: the templates as MIT-0, and the fixture's `based` as MIT. Run `reuse download MIT` if `LICENSES/MIT.txt` is missing;
  - `flake.nix`: `typst` into the CI shell's packages;
  - `docs/dev/en/reference/dependencies.md`: `@preview/based` 0.2.0 as a Typst package of an exported file with images, with the vendored fixture's source, licence and SHA-256 sums;
  - `build-and-ci.md` and `test-strategy.md`, with the spec's test-strategy row "PDF/Typst" and the CI job `templates` moved and their status lines changed;
  - `file-format.md`: the example `typst` value becomes `">=0.14"`;
  - `docs/SPEC.md`'s "Typst version", moved into `typst-export.md` with the lower bound 0.14 and call 28's reasons in a sentence each, its status line changed;
  - `docs/SPEC.md`'s "View 2: Month columns": the Typst templates' switches for alignment and weeks (`wall.align`, `wall.weeks`) are built, so its remaining lines move into `print.md`'s "The wall sheets" or `typst-export.md`, and its status line changes;
  - a new issue, open: the compile check with Typst 0.15.1 after the next dev shell update, and the version message under Typst 0.13.
- Docs: `typst-export.md` gets "The library" (each `rl-` function, its arguments and its stop messages), "The templates" (shape, header, the built-in three) and "The compile check".

**Interfaces:**
- **Consumes:** `typstData` (Task 1), and `asciiJson`, `singleFile`, `projectFiles` and `zipStore` (Task 2).
- **Produces:** the four template texts, which Task 4 imports with `?raw`.

- [x] **Step 1: Write the failing tests** in `tests/typst/compile.test.ts`:
  - every built-in template × de/en × single/zip from the example plan compiles, with stderr empty;
  - the same for the hostile plan, plus the probe round trip of the Decisions;
  - the PDF's first page is A4 in the sheet's orientation. Read it with `typst query` on a `<rl-page>` metadata the library emits, or from the PDF's MediaBox;
  - with `data.sheet` set to another sheet, compiling stops with `typ.check.sheet`'s text in the data's language; with a field removed, it stops with `typ.check.field` naming the path;
  - `image.typ` compiles as a single file through the vendored `based`, and as a zip with `images/`;
  - each template's lines 1 and 2 are exactly the Decisions' lines.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** Look at the PDFs as images: compile with `typst compile --format png` and look at the pages. They must read like the browser sheets: no clipped text, and marks without colour.
- [x] **Step 4: Docs; run the tests and `npm run check`, then commit.** Subject: "Compile the built-in Typst templates in both languages".

### Task 4: The Typst part of the print dialog

**Files:**
- Create: `src/ui/print/typst/templates.ts` (the `?raw` imports and the template list), `src/ui/print/typst/download.ts` (one press: data, writer, name, type), their unit tests, and `e2e/typst-export.spec.ts`.
- Modify:
  - `src/ui/print/PrintDialog.svelte` and `print-dialog.svelte.ts` (the details, the output choice, the press);
  - `src/ui/files/writing.ts` (`download` takes a `Blob` part);
  - `src/ui/i18n/de.json` and `en.json` (the `typ.*` texts of the design's table, with the steps as one key each);
  - `e2e/a11y.spec.ts`.
- Docs:
  - `print.md`: "The Typst part", with its parts, choices, the press, focus and announcements;
  - `typst-export.md`: downloads and names;
  - `docs/dev/en/explanation/pdf-with-typst.md`: why one file and a zip, why Base64 through `based`, and why ASCII JSON in a raw block;
  - the spec's "PDF: variants" row for the `.typ` export moved, with its status line changed;
  - issue 0009 (template images and the `.typ` export): criteria 1 and 2 ticked with "As built";
  - issue 0097 (manual checks): a store-only zip opened natively on Windows, macOS and Linux; a person following the single file's steps on typst.app; typst.app with an unpacked project; and the downloads from Firefox ESR.

**Interfaces:**
- **Consumes:** everything above, the dialog's `waiting` and its no-row alert, `HeldKey`, and `icsFileName`'s pattern.

- [x] **Step 1: Write the failing tests:**
  - **Unit tests:**
    - the download's name, type and bytes for each sheet and output;
    - the choice and the open details kept per plan on screen, and reset when the shown plan changes;
    - the press while waiting, with no row ticked, once per press.
  - **e2e in the three engines:**
    - the details are closed at first, and opening them doesn't move the focus;
    - the hints are always visible and described;
    - the steps follow the choice;
    - a download of each output for each sheet, from `file://` (bytes read in the test: the zip through `tests/export/typst/zip-reader.ts`, the `.typ` against `checkRawJson` on its block);
    - the downloaded single file compiles with the dev shell's Typst (Chromium only);
    - the live line and the focus after the download;
    - a double press and a held Enter download once;
    - no row ticked;
    - keyboard only at 375 px with a 32 px root;
    - axe;
    - no text in the details contains "PDF erstellen" or "create a PDF".
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check`, `npm run build` (the size gate) and `typst-export.spec.ts`, `print.spec.ts`, `a11y.spec.ts` and `gallery.spec.ts` in the three engines, then commit.** Subject: "Download the chosen sheet as a Typst file or project".
