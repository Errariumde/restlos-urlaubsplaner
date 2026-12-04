<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Typst Templates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a plan carries its own Typst templates. In the print dialog's Typst part, the page "Vorlagen…" loads a template file, adds images to it, exports it as a project, removes it, and downloads the starter. The "Vorlage" select lets a person download a sheet with an own template, with a warning that a template from a file can read files beside it.

**Architecture:**
- **The plan file already stores templates** (`templates[]`, `src/engine/file/read-templates.ts`).
  - This plan makes adding, replacing, removing and changing a template's images plan edits in the worker, each one undo step.
  - The page gets each template's metadata with the plan's state, and its text and images on request.
- **The reader's image rules follow issue 0009 (template images and the `.typ` export):**
  - it checks magic bytes and refuses dangerous SVG;
  - an image that fails drops only itself, with a report code of its own.
- **Loading a `.typ` file is a pure function on the page** (`src/ui/print/typst/load.ts`). It reads the header, the limits and the portability calls, and its result is the edit sent to the worker.
- **The writers of plan 6 stay.** An own template reaches them as a `TypstTemplate` with a safe key and its images as `TypstFileData.images`.
- **The starter** is a built-in template with commented lines, in German and English. It comes as a project zip with the example plan's data, committed and checked against the builder.

**Tech Stack:** TypeScript, Svelte 5 (runes), Vitest, fast-check, Playwright 1.59.1, Typst 0.14.2 (dev shell), `@preview/based` 0.2.0 (vendored test fixture; the import line of an exported file with images).

**Spec:** `docs/superpowers/specs/2026-11-25-exports-design.md`:
- calls 16 and 17;
- the "Amendment: one sheet, the leave overview and the Typst delivery": calls 23, 24 (the "Vorlage" select), 26 (the zip), 29 (the starter, "Loading a template") and 30 (images), with its texts table (`typ.template`, `typ.templateBuiltIn`, `typ.templateSheet`, `typ.portability`, `typ.addImages`) and the author's flow;
- "Scope per plan, from plan 5", item 7;
- the "Plan 6 result", whose last two lists this plan starts with and settles.

Also:
- `docs/superpowers/specs/2026-11-25-exports-ux-check.md`: Q14, Q15, H3, the "Vorlagen" page under "Dialogs", and the texts `typ.foreign`, `typ.api`, `typ.load`, `typ.starter` and `typ.refused`, which the amendment didn't replace.
- `docs/SPEC.md`, "Own templates: workflow and help", items 1, 2, 5 and 6.
- Issue 0009 (template images and the `.typ` export), its open criterion and its note on dropping only the image.

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `typst-templates`, made from `wp-exports`. Don't switch branches, and don't create branches or worktrees.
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
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes, which the controller ticks), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`. Never `--update-snapshots` in any form: a gallery image that changes is a finding to report.
- **Engine and page:** the page computes nothing about the plan itself; the worker and the plan's result do. Template edits are plan edits in the worker, each one undo step. No engine code touches storage. The engine uses day numbers, never `Date`.
- **Node-safe modules:** `src/export/typst/`, `src/ui/print/typst/load.ts` and the data builder import no `.svelte` or `.svelte.ts` module and use no DOM, so the perf gate and the Typst tests can load them. Types may be imported from anywhere; `src/export/**` imports nothing from `src/ui/**`, types included.
- **Security (AGENTS.md):**
  - Data reaches Typst only as JSON: a `.json` file, or in a `.typ` a raw block of ASCII-only JSON without a backtick, checked before writing.
  - Images in a `.typ` come only as Base64 decoded by `@preview/based`. Images reach only Typst; this plan shows none on the page, and an SVG is never inserted into the page as markup.
  - No `{@html}` with data, no `eval`/`new Function`, no network. Size limits on every file read.
- **i18n:**
  - Every user-visible text goes through both catalogs in the same commit, in ICU MessageFormat with `plural` for counts. Don't put sentences together from separate keys, and don't use `#`: pass the formatted count as an argument. Every key is used through a literal `i18n.t("…")`.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary. German uses informal "du".
  - **Honest labels:** no label or text says or suggests that restlos makes a PDF in the Typst part.
- **Sizes:** rem for font sizes, spacing, anything that holds text and breakpoints; px only for borders, outlines, shadows and marks up to 16 px. Styles go in `@layer components`, with logical properties.
- **Browsers:** everything works in the Firefox ESR, with native form elements.
- **Accessibility:**
  - Every field has a visible label. Hints and errors are tied to their field with `aria-describedby`, and an invalid field has `aria-invalid="true"`.
  - Everything works by keyboard alone and at 375 px, and axe finds no violation.
- **Svelte:** for every new or changed component, look up the Svelte 5 docs with the Svelte MCP server and run its `svelte-autofixer` on the whole file until it reports no issue. `npm run typecheck` is the authority; the editor's diagnostics may be stale.
- **REUSE:** every new file gets the SPDX header of its kind, or a `REUSE.toml` entry. Templates and the starter's data are MIT-0 through `REUSE.toml`, since a template's first line must be its import.
- **Docs rule:**
  - A feature commit updates the reference pages its task names, and any other page it makes false.
  - Normative statements go to reference pages, and reasons to explanation pages.
  - Nothing outside `issues/` cites `docs/SPEC.md`. A task that builds a part of a spec section moves that part in the same commit (`docs/dev/en/howto/docs.md`), and the status line changes with it.
- **Repository text stands on its own:** no pointers to chats, reviews, `docs/superpowers/`, "Q", "P", "R" or "H" numbers or "Review Focus" items. An issue number always gets a short description next to it.
- **Performance:** engine code that processes input of variable size gets a scenario in `tests/perf/scenarios.ts` in the same commit; its missing baseline goes into issue 0073 (perf baselines for the edit scenarios) as the earlier ones did.

## Decisions this plan makes

These settle what the design and the Plan 6 result leave open. Each can be undone.

- **Plan 6's residuals:** they go into Task 1's first commit.
  - `rl-text` is inline again: plain text through `rl-field`, made safe as before.
  - `rl-wrap` stays the block for a heading or name that stands alone, and the built-in templates use it there.
  - typst-export.md says both, and names the U+200B between the characters of an overwide word.
  - pdf-with-typst.md's sentence on the size budget says that the templates are bundled.
- **The api check:** a template's `api` must equal the data's. The writers already require it, and `rl-check` changes from "or later" to equality. Only a breaking change raises the version, so data of a later api isn't safe for an older template. typst-export.md and the library's comment say the same.
- **Images in the reader** (issue 0009's note, ux-check Q15):
  - **An image drops only itself,** with the new Warning `imageDropped` and `data.reason`:
    - `type`: the bytes don't start with the type's magic bytes. PNG starts `89 50 4E 47 0D 0A 1A 0A`, JPEG `FF D8 FF`. An SVG is UTF-8 text without a NUL whose first tag after an optional XML declaration, comments and whitespace is `<svg`.
    - `svg`: an SVG holding, case-insensitively, `<!DOCTYPE`, `<!ENTITY`, `<image`, `<script`, `<foreignObject`, or an `href`/`xlink:href` or `url(` whose target doesn't start with `#`.
    - `imageBytes`: over 1 MB decoded.
    - `templateImageBytes`: the image that takes the template's total over 2 MB. That image and every later one drop.
    - `key`: its key is the same as an earlier image's key.
  - **`templateTooLarge` keeps only `typBytes`.** Malformed images (a missing field, bad Base64, an unknown type) still drop their template, since that is a broken file, not a refused picture.
- **The image key** is `imageKey(name: string): string` in `src/engine/file/image-key.ts`:
  1. NFKD, with combining marks removed.
  2. Every character outside `[A-Za-z0-9._-]` becomes `_`, then runs of `_` become one.
  3. Leading dots and `_` are trimmed, and the result is cut to 100 characters.
  4. A base name (before the first dot) that is a Windows device name (`con`, `prn`, `aux`, `nul`, `com1`–`com9`, `lpt1`–`lpt9`, any case) gets a leading `_`.
  5. Empty becomes `image`.

  The key is what a template names in `rl-image(data, key)`, what the zip's `images/{key}` uses, and what the Vorlagen page shows. "Bilder hinzufügen…" stores the image with `name` = its key, so a stored name is its own key.
- **`rl-image` with an unknown key** draws a framed box with the key in it, sized as asked, instead of stopping. A dropped image then shows where it belongs, and the template still compiles.
- **The template's key for Typst:** `typstTemplateKey(id: string): string` in `src/ui/print/typst/own.ts` gives the id itself when it matches `TEMPLATE_ID`, else `t-` + `hash(id)` (`src/engine/hash.ts`, 16 hexadecimal digits). A loaded template gets `crypto.randomUUID()`, which matches.
- **The edits** (`PlanEdit` in `src/engine/file/edit.ts`):
  - `{ kind: "templateAdd"; template: Template }`;
  - `{ kind: "templateReplace"; id; typ; api; typst; name }`, which keeps id, origin and images;
  - `{ kind: "templateRemove"; id }`;
  - `{ kind: "templateImages"; id; images: readonly TemplateImage[] }`, which replaces the template's whole image list.

  Each is one undo step labelled with the template's name (`StepLabel` kinds `templateAdd`, `templateReplace`, `templateRemove`, `templateImages`). The worker checks each edited template as the reader would: a template the reader would drop, or one of whose images it would drop, is refused (`EditFailure` `"template"`), as is a 21st template (`"templates"`) and an unknown id (`"unknownTemplate"`). `changed` counts template edits.
- **What the page sees:**
  - `PlanMeta.templates`: one `TemplateMeta { id; name; api; typst; sheet: SheetKind | undefined; imageKeys: readonly string[]; imageBytes: number; typBytes: number; calls: readonly string[] }` per template, in the plan's order. `sheet` is read from line 2 with `templateHeader`, and is undefined when the header is missing or wrong. `calls` holds the portability calls. They come with every state, small enough at 20 templates.
  - The text and the images come by the worker request `template(id)`, which answers `{ typ; images }` or undefined, only for a download.
- **Loading a file** (`loadTemplate(text: string, fileName: string): LoadedTemplate | LoadRefusal` in `src/ui/print/typst/load.ts`, node-safe):
  - **Size:** the file is read only up to `LIMITS.typBytes` + 1 bytes, and anything larger is refused (`large`).
  - **The text:** a UTF-8 BOM is stripped and CRLF becomes LF.
  - **The header:** line 1 must be exactly `#import "restlos.typ": *` and line 2 a template header (`templateHeader`). Otherwise it is refused (`notTemplate`, the text that sends the person to the starter).
  - **The api:** above `TYPST_API`, refused (`api`, `typ.api`). The Typst minimum isn't compared, since the person's Typst may be newer. The stored `typst` is `">=" + header.typst`.
  - **The name** is the header's name. When the file name doesn't end `.typ`, the file is refused (`notTemplate`).
  - **Portability:** `calls` lists, in order of first appearance and each once, the calls that read files outside the library: `#import`/`import` other than line 1, `include`, `read(`, `json(` other than `json(bytes(`, `image(` and `csv(`/`yaml(`/`toml(`/`xml(`/`cbor(`. A template with calls still loads, and the page shows `typ.portability` with them, joined by the locale's list format.
  - **Same name:** a plan template whose name is the loaded name (compared in NFC) is replaced after an inline confirmation ("Ersetzen" / "Abbrechen", focus on "Abbrechen"). The replacement keeps its images and id.
  - **The 21st template** is refused before the file is read (`count`).
- **The warning on templates from a file** (call 17, ux-check H3): `typ.foreign` shows under the "Vorlage" select whenever an own template is chosen, whatever its origin. Any template text runs code in the person's Typst, and a stored one can be changed outside the app, so "who loaded it" is no safe line. It is a paragraph that the select names in `aria-describedby`, not a live region.
- **The "Vorlage" select:**
  - It shows only when the plan has an own template.
  - Its options are "Eingebaut: {sheet}" for the chosen sheet, then each own template by name, in the plan's order. A template whose api isn't `TYPST_API`, or whose header is missing, shows as a disabled option. Its reason is the option's text after the name, in parentheses, from `typ.unusable`.
  - Choosing an own template sets "Blatt" to its sheet, and `typ.templateSheet` says so in a line under the select.
  - Choosing another "Blatt" while an own template of another sheet is chosen sets the select back to built in.
  - The choice is kept per plan on screen, with the dialog's other choices. A removed template, or one undone away, sets it back to built in.
- **The download with an own template:**
  - The template is `{ id: typstTemplateKey(id), name, text: typ }`.
  - Its images go into `TypstFileData.images`: `{base64}` in the single file, `{path}` and bytes in the zip.
  - `typ.oneHint`'s `images` select is `yes` when the template has images.
  - The file name is `{safeBase(safeText(template name))}_{years}` with `.typ` or `.zip`, so two own templates don't share a name.
- **The Vorlagen page** is a page of the print dialog (as the Kalenderquellen dialog has pages), opened by "Vorlagen…" (`typ.templates`) in the Typst details, after the select.
  - **The page:**
    - Its heading "Vorlagen" takes the focus.
    - The live line comes under it.
    - The add area holds "Vorlage laden…" (`typ.load`, a file input with `accept=".typ"`) and "Startvorlage herunterladen" (`typ.starter`).
    - Then the rows follow, or the text for no templates (`typ.none`).
    - "Zurück" (`typ.back`) and Escape return to the dialog's main page, with the focus on "Vorlagen…".
  - **A row** has:
    - the name;
    - a line with the sheet, "Typst ab {version}", the api state and the image count (`typ.rowFacts`);
    - the portability notice when `calls` isn't empty;
    - three buttons: "Bilder hinzufügen…" (a file input, `accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml"`, multiple), "Als Projekt exportieren" (`typ.exportProject`) and "Entfernen" (`typ.remove`).
  - **Removing:** the removal has an inline confirmation, with the focus on "Abbrechen". After a removal, the focus goes to the next row's name, else the previous row's, else "Vorlage laden…".
  - **Adding images:**
    - Each picked file is checked on the page by type, extension, size and `imageProblem` (Task 1, so the page can name the file), then keyed by `imageKey(file name)`.
    - A key that clashes with another picked file is refused, with the files named. A key that is already the template's replaces that image.
    - The result is one `templateImages` edit, and the live line names what was added.
    - The worker's check (the reader's image rules) refuses a bad image, and the page names it.
  - **Exporting a row** writes the project zip of that template with the current plan's data for its sheet. The dialog's current choices for that sheet apply, and for the overview its ticked rows, with the same no-row rule as the press. An unusable template has no export button.
  - **Results:** the live line states each result (`typ.result`: loaded, replaced, removed, images added, exported).
  - **Refusals:** an alert under the live line, with the focus on it (`typ.refused`, extended by `api`, `type`, `svg`, `key` and `clash`).
  - **The starter** is the project zip of `templates/typst/starter-de.typ` or `starter-en.typ`, by the page's language, with the committed data `templates/typst/starter-data-de.json` or `-en.json`. The data is the example plan's overview with every row ticked. The zip is named `Startvorlage.zip` / `Starter-template.zip`, and its template file is `template-starter.typ`.
- **The starter's files:**
  - **The starter template:** about 40 commented lines. Line 2 is `// restlos-template: api=1 typst=0.14 sheet=overview name=Startvorlage` (`name=Starter template` in English).
    - It rebuilds the overview with the library's blocks: heading, name, `rl-leave-table`, signatures.
    - It marks with `HIER ÄNDERN` / `CHANGE HERE` the places for a personnel number, a department and a substitute.
    - Its comments show the three common mistakes: `#` in markup, a missing `data:`, and a comma in `.with(…)`.
  - **The starter's data** is generated by `npm run reference:typst`, which already writes typst-data.md. Its date is fixed at the first day of the example plan's period, so the committed files don't change with the day they are made. A test checks that the committed files equal what `typstData` gives for the example plan today, so they can't drift.
  - Both starters compile in the compile test, in their own language, as the single file and the zip.
- **Out of this plan:**
  - The help pages: the help package, which uses this plan's reference.
  - Thumbnails of images: images reach only Typst.
  - Compiling a template in the app: Pro.

## Review Focus

- **A hostile template or image file:**
  - a `.typ` of 600 KB, a binary file named `.typ`, one with a BOM or CRLF, a header with `api=2`, a missing line 1;
  - a PNG named `.svg`, an SVG with `<image href="file:///etc/passwd">`, `<!DOCTYPE`, `xlink:href="http://…"` or `style="background:url(http://…)"`, an SVG with a NUL;
  - a 1.5 MB JPEG, image names `con.png`, `Ä.png` and `A.png` (same key), and `../x.png`.

  Each is refused, or drops only itself, with a message that names it. Nothing reaches Typst outside the JSON, and nothing is shown on the page (Task 1 reader vectors, Task 2 load vectors, Task 4 page tests).
- **Undo across the dialog:** load, add images, remove, then undo each with the dialog closed and open. The rows, the select and the kept choice follow. A removed or undone template that was chosen goes back to built in. The hint line names each step (Tasks 2 and 5).
- **The same numbers with an own template:** an own overview template downloaded as the single file and as the zip compiles offline, with its image through the vendored `based` and through `images/`. It shows the heading, the rows and the image (Task 5 compile and e2e).
- **A file from elsewhere:**
  - a plan or rule set with a template whose id holds `"` or a space;
  - images whose names clash after mapping;
  - an `api` 2 template;
  - 20 templates.

  It opens; the rows show each template's state; the download works or says why not; the export never writes an unsafe name (Tasks 1, 2 and 5).
- **The page among the dialog's rules:**
  - focus after each action;
  - Escape on the page;
  - a pick while another read runs;
  - a press of an export with no row ticked;
  - the worker dying while the page is open;
  - keyboard only at 375 px and 32 px root;
  - axe;
  - no text that promises a PDF (Tasks 4 and 5).

---

### Task 1: The reader's image rules and plan 6's residuals

**Files:**
- Create: `src/engine/file/image-key.ts`, `src/engine/file/image-check.ts`
- Modify: `src/engine/file/read-templates.ts`, `templates/typst/restlos.typ` (`rl-text`, `rl-check`, `rl-image`), `templates/typst/overview.typ`, `templates/typst/band.typ`, `templates/typst/tiles.typ` (where they relied on `rl-text` as a block), `src/ui/i18n/de.json`, `src/ui/i18n/en.json` (`open.entry.imageDropped`, `open.entry.templateTooLarge` without the image limits)
- Modify docs: `docs/dev/en/reference/file-format.md` ("Templates", the codes table, "Limits", the drop list), `docs/dev/en/reference/typst-export.md` ("The library": `rl-text`, `rl-wrap`, `rl-check`, `rl-image`), `docs/dev/en/explanation/pdf-with-typst.md` (the size budget), issue 0009 (its note: decided)
- Test: `tests/engine/file/image-key.test.ts`, `tests/engine/file/image-check.test.ts`, `tests/engine/file/read-templates.test.ts` (extend), `tests/typst/compile.test.ts` (extend), `tests/perf/scenarios.ts` (a scenario)

**Interfaces:**
- Produces:
  - `imageKey(name: string): string`
  - `imageProblem(image: TemplateImage, bytes: Uint8Array): "type" | "svg" | undefined` in `image-check.ts`, the magic-byte and SVG checks on decoded bytes
  - `decodeBase64(data: string): Uint8Array` in `image-check.ts`, without `atob` (the engine runs in Node too)
  - the report code `imageDropped` with `data.reason: "type" | "svg" | "imageBytes" | "templateImageBytes" | "key"`

- [x] **Step 1: The first commit, plan 6's residuals.**
  - Write the compile test `"rl-text is inline: two calls stay on one line"`: a template body `Vor #rl-text(data, "heading") nach.`, queried by a `<rl-inline>` marker's position, puts the three parts on one line.
  - `"rl-check refuses data of another api"`: data with `api: 2` against a template of api 1 stops with `typ.check.field`'s message.
  - `"rl-image with an unknown key draws a box with the key"`: a template asking for `rl-image(data, "missing.png", width: 3cm)` compiles, and its query finds the key's text.
  - Run both to see them fail, then change `rl-text` and `rl-check`, and use `rl-wrap` in the built-in templates where a heading or name stands alone.
  - Update typst-export.md and pdf-with-typst.md, run the check, and commit "Keep rl-text inline and the api check exact".
- [x] **Step 2: Write the key tests** (`image-key.test.ts`):
  - `imageKey("Logo Firma.PNG") === "Logo_Firma.PNG"`;
  - `imageKey("Ä.png") === "A.png"`;
  - `imageKey("../x.png") === "x.png"`;
  - `imageKey("con.png") === "_con.png"`;
  - `imageKey("COM1.jpg") === "_COM1.jpg"`;
  - `imageKey("😀") === "image"`;
  - `imageKey("a".repeat(150) + ".png").length === 100`;
  - a fast-check property: every result matches `/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$|^_[A-Za-z0-9._-]{1,99}$/` and `imageKey(imageKey(x)) === imageKey(x)`.
- [x] **Step 3: Write the check tests** (`image-check.test.ts`):
  - a PNG's bytes with type PNG pass;
  - a JPEG's bytes with type PNG give `"type"`;
  - an SVG `<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>` passes, also after `<?xml …?>` and a comment;
  - each of `<!DOCTYPE svg>`, `<!ENTITY`, `<image href="x.png"/>`, `<IMAGE`, `<script>`, `<foreignObject>`, `href="http://a"`, `xlink:href='file:///x'`, `style="fill:url(http://a)"` gives `"svg"`;
  - `href="#a"` and `url(#g)` pass;
  - an SVG with a NUL gives `"type"`, and so does text whose first tag is `<html`.
- [x] **Step 4: Extend the reader tests** (`read-templates.test.ts`):
  - **Drops:** each failing image drops only itself, with `imageDropped` and its reason; the template stays with the other images.
  - **Totals:** images of 0.9 MB, 0.9 MB and 0.9 MB keep the first two and drop the third (`templateImageBytes`). A 1.2 MB image drops itself (`imageBytes`).
  - **Keys:** `Ä.png` after `A.png` drops the second (`key`).
  - **Broken files still drop the template:** a missing `data` or bad Base64 drops the template as before.
  - **`templateTooLarge`** comes only for a `typ` over 512 KB.
- [x] **Step 5: Run them to see them fail,** then build `image-key.ts`, `image-check.ts` and the reader changes. The reader decodes each image once to check it.
- [x] **Step 6:** A perf scenario `readTemplates:images`: a plan file with 20 templates, each with SVG images up to the limits, through the reader. Add its missing baseline to issue 0073 (perf baselines for the edit scenarios).
- [x] **Step 7: Messages and docs.** In both catalogs, `open.entry.imageDropped` is a `select` on `reason` naming the image (`{name}`) and what happened, and `templateTooLarge` keeps only its `typBytes` text. Update file-format.md and issue 0009's note.
- [x] **Step 8:** Run `npm test` on the changed tests, then `nice -n 19 npm run check`. Commit "Drop only the template image that fails its check".

### Task 2: Template edits in the worker and loading a file

**Files:**
- Create: `src/ui/print/typst/load.ts`
- Modify: `src/engine/file/edit.ts` (the four edits, `EditFailure` `template`, `templates`, `unknownTemplate`), `src/ui/worker/protocol.ts` (`TemplateMeta`, `PlanMeta.templates`, `StepLabel`, the request `template`), `src/ui/worker/session.ts`, `src/ui/worker/client.ts`, `src/ui/worker/serve.ts`, `src/ui/state/app.svelte.ts` (`templateEdit`, `template(id)`), the catalogs (`status.text`'s `undo`/`redo` cases and a `template` result case: "Vorlage „{name}“ geladen." and its siblings)
- Modify docs: `docs/dev/en/reference/architecture.md` (the worker's requests), `docs/dev/en/reference/undo.md` or the page that lists the step labels, wherever they are (find it with `grep -rn sourceReplace docs/dev/en/reference`)
- Test: `tests/engine/file/edit.test.ts` (extend), `tests/ui/worker/session.test.ts` (extend), `tests/ui/print/typst/load.test.ts`, `tests/perf/scenarios.ts` (loading a 512 KB template)

**Interfaces:**
- Consumes: `templateHeader`, `lfLines`, `TEMPLATE_IMPORT` (plan 6), `imageKey`, the reader's template check (Task 1).
- Produces:
  - `PlanEdit` kinds `templateAdd | templateReplace | templateRemove | templateImages` (as in the decisions).
  - `TemplateMeta` (as in the decisions) and `PlanMeta.templates: readonly TemplateMeta[]`.
  - `app.templateEdit(edit: TemplateEdit, name: string): Promise<boolean | EditFailure>`, with `TemplateEdit = Extract<PlanEdit, { kind: \`template${string}\` }>`, one undo step labelled with `name`.
  - `app.template(id: string): Promise<{ typ: string; images: readonly TemplateImage[] } | undefined>`.
  - `loadTemplate(text: string, fileName: string): LoadedTemplate | LoadRefusal`, with:
    - `LoadedTemplate = { name; api; typst; typ; sheet: SheetKind; calls: readonly string[] }`;
    - `LoadRefusal = { refused: "large" | "notTemplate" | "api" }`.
  - `templateCalls(typ: string): string[]`, used by the worker for `TemplateMeta.calls` and by `loadTemplate`.

- [x] **Step 1: Write the edit tests:**
  - an add appears in the written file, and undo removes it;
  - a replace keeps id, origin and images;
  - a remove;
  - an images change replaces the list;
  - a 21st add gives `"templates"`;
  - an add with an image the reader would drop gives `"template"`;
  - an unknown id gives `"unknownTemplate"`;
  - each step's label names the template;
  - `changed` turns true after each edit and false after undoing back to the opened file.
- [x] **Step 2: Write the session tests:**
  - `PlanMeta.templates` lists id, name, api, typst, sheet, image keys and sizes, and `calls` of a template with `#image("x.png")`;
  - a template without a header has `sheet` undefined;
  - `template(id)` answers the text and images, and undefined for an unknown id.
- [x] **Step 3: Write the load tests:**
  - the starter's text (Task 3 isn't built yet, so use the built-in overview with its header) loads as `sheet: "overview"`, `typst: ">=0.14"`, no calls;
  - with a BOM, with CRLF;
  - `api=2` gives `api`;
  - no line 1, an empty file, and a file named `x.txt` give `notTemplate`;
  - 512 KB + 1 byte gives `large`;
  - `templateCalls` of `#import "a.typ"\n#include "b.typ"\n#read("c")\n#json("d.json")\n#json(bytes("{}"))\n#image("e.png")\n#csv("f")` gives `["import", "include", "read", "json", "image", "csv"]`;
  - line 1's import is no call;
  - a fast-check property: `loadTemplate` never throws on any string.
- [x] **Step 4: Run them to see them fail,** then build `edit.ts`'s kinds (each validated through the reader's `readTemplates` on the written template list), the session's meta and request, the client and app methods, and `load.ts`.
- [x] **Step 5:** Two perf scenarios, `templateEdit:add`, an add to a plan with 19 templates at their limits, and `templateLoad:large`, `loadTemplate` and `templateCalls` on a 512 KB text. Add their baselines to issue 0073.
- [x] **Step 6:** The status texts in both catalogs, the docs, then the check. Commit "Make template changes plan edits with undo".

### Task 3: The starter

**Files:**
- Create: `templates/typst/starter-de.typ`, `templates/typst/starter-en.typ`, `templates/typst/starter-data-de.json`, `templates/typst/starter-data-en.json`
- Modify: `scripts/typst-reference.js` (also writes the starter data), `REUSE.toml` (MIT-0 for the four files), `src/ui/print/typst/templates.ts` (`TYPST_STARTERS: Readonly<Record<"de" | "en", TypstTemplate>>` with id `starter`, and the data as `?raw`), `docs/dev/en/reference/typst-export.md` ("The templates": the starter), `docs/dev/en/reference/build-and-ci.md` (what `reference:typst` writes)
- Test: `tests/typst/compile.test.ts` (both starters, both outputs), `tests/ui/print/typst/starter.test.ts`

**Interfaces:**
- Consumes: `typstData`, `projectFiles`, `zipStore`, `readmeText` (plan 6); the example plan `examples/plans/beispiel-gmbh-2027.urlaub.json`.
- Produces: `TYPST_STARTERS`, `STARTER_DATA: Readonly<Record<"de" | "en", string>>` (the JSON text), `starterFile(language: "de" | "en", t: Translate, locale: Locale): TypstFile` in `src/ui/print/typst/download.ts`.

- [x] **Step 1: Write the tests:**
  - **`starter.test.ts`:** the committed data equals `typstData` for the example plan's overview with every row ticked, in each language (the same path the reference script takes);
  - `starterFile("de", …)` is a zip named `Startvorlage.zip` with `plan.typ`, `template-starter.typ`, `restlos.typ`, `data.json` and `LIESMICH.txt`;
  - each starter's line 2 is its header, read by `templateHeader`.
  - **Compile tests:**
    - each starter compiles offline in its language as the zip and as the single file;
    - its query finds the heading and the overview's sum;
    - each has `HIER ÄNDERN` (de) or `CHANGE HERE` (en) at least three times, and between 30 and 60 lines.
- [x] **Step 2: Run them to see them fail,** then write the starters (comments in the file's language; the three mistakes as commented examples, never as live code), the script change (run it with `npm run reference:typst`), `templates.ts` and `starterFile`.
- [x] **Step 3:** The docs, REUSE, then the check. Commit "Ship a starter template with the example plan's data".

### Task 4: The Vorlagen page

**Files:**
- Create: `src/ui/print/TemplatesPage.svelte`, `src/ui/print/templates-page.svelte.ts`, `src/ui/print/TemplateRow.svelte`, `src/ui/print/typst/own.ts`
- Modify: `src/ui/print/typst/download.ts` (`typstFile` with an own template)
- Modify: `src/ui/print/PrintDialog.svelte` (the page switch and "Vorlagen…"), `src/ui/print/print-dialog.svelte.ts` (the page state, the kept choice), the catalogs (`typ.templates`, `typ.load`, `typ.starter`, `typ.none`, `typ.back`, `typ.rowFacts`, `typ.exportProject`, `typ.remove`, `typ.removeConfirm`, `typ.replaceConfirm`, `typ.addImages`, `typ.result`, `typ.refused`, `typ.portability`, `typ.api`)
- Modify docs: `docs/dev/en/reference/print.md` (the page, as calendar-sources.md describes its pages), `docs/dev/en/reference/typst-export.md` ("Own templates": loading, images, keys, export, the starter)
- Test: `tests/ui-dom/print/templates-page.test.ts`, `e2e/typst-templates.spec.ts`, `e2e/a11y.spec.ts` (the page as a state)

**Interfaces:**
- Consumes: `app.templateEdit`, `app.template`, `PlanMeta.templates` (Task 2); `loadTemplate`, `templateCalls`; `imageKey` (Task 1); `starterFile` (Task 3); `typstFile`'s zip path; `download`; the dialog's press rules (plan 6: `#act`, `waiting`, the no-row alert, `HeldKey`).
- Produces:
  - `PrintDialogState.page: "main" | "templates"`, `openTemplates()`, `closeTemplates()`;
  - `typstTemplateKey(id: string): string` and `ownTemplate(meta: TemplateMeta, stored: { typ: string; images: readonly TemplateImage[] }): { template: TypstTemplate; images: Readonly<Record<string, Uint8Array>> }` in `src/ui/print/typst/own.ts`, which keys the images with `imageKey`;
  - `typstFile(sheet: PrintSheet, output: TypstOutput, input: TypstInput, own?: { meta: TemplateMeta; stored: { typ: string; images: readonly TemplateImage[] } }): TypstFile` in `download.ts`, which builds both outputs and the own template's file name (Decisions, "The download with an own template"). The row's export calls it with `"zip"`.

- [x] **Step 1: Write the dom tests:**
  - "Vorlagen…" opens the page with the focus on its heading; "Zurück" and Escape return with the focus on "Vorlagen…";
  - loading the built-in overview's text as a file adds a row, and the live line says "„Urlaubsübersicht“ geladen." (or what `typ.result` says);
  - loading it again asks to replace, with the focus on "Abbrechen", and "Ersetzen" replaces it;
  - a refused file shows the alert with the focus on it;
  - a 21st load is refused before reading;
  - images:
    - adding `logo.png` and `Logo.png` refuses the clash and names both;
    - adding a PNG named `.svg` is refused by the worker's check, and the page names it;
  - removing asks first, then the focus goes to the next row, the previous row, or "Vorlage laden…";
  - a template with `#image("x.png")` shows `typ.portability` with "image";
  - an api 2 template from a file shows its reason and no export button;
  - "Startvorlage herunterladen" downloads `Startvorlage.zip`;
  - the export of an overview template with no row ticked shows the dialog's alert and downloads nothing;
  - a pick while another runs does nothing (the add area is `aria-busy` and its buttons `aria-disabled`);
  - with a worker that died while the page is open, the dialog's engine alert shows and no button changes or downloads anything;
  - `typstTemplateKey('a "b')` is `t-` and 16 hexadecimal digits, and a UUID stays itself; `typstFile` with an own template in a zip names its file `template-{key}.typ` and puts its images under `images/{key}`.
- [x] **Step 2: Write the e2e** (`typst-templates.spec.ts`, all engines):
  - load a template file through the file input, then add a PNG;
  - export it as a project, unzip it with `zip-reader`, compile `plan.typ` in Chromium with the dev shell's Typst offline, and query the heading;
  - undo with Ctrl+Z while the page is open: the row goes, and the live line and hint line name the step;
  - at 375 px with a 32 px root, every button is reachable and nothing scrolls sideways.
- [x] **Step 3: Run them to see them fail,** then build the page, the row and the state, following calendar-sources.md's rules for pages, the live line, refusals and the add area.
- [x] **Step 4:** a11y, the autofixer on every changed component, the docs, then the check and the e2e specs typst-templates, typst-export, print, a11y and gallery in all three engines. Commit "Load, export and remove own Typst templates on the Vorlagen page".

### Task 5: The "Vorlage" select and the download with an own template

**Files:**
- Modify: `src/ui/print/PrintDialog.svelte` (the select, `typ.templateSheet`, `typ.foreign`), `src/ui/print/print-dialog.svelte.ts` (the choice, its reset rules, the press passing the chosen template to `typstFile`), the catalogs (`typ.template`, `typ.templateBuiltIn`, `typ.templateSheet`, `typ.foreign`, `typ.unusable`)
- Modify docs: `docs/dev/en/reference/print.md`, `docs/dev/en/reference/typst-export.md` ("Downloads" with an own template, names), `docs/SPEC.md` ("Own templates: workflow and help": items 1, 2, 5 and 6 move to typst-export.md, and the status line), issue 0055's row (moving the spec into the docs), issue 0009 (its last criterion ticked: images reach only Typst), issue 0097 (manual checks: an own template on typst.app)
- Test: `tests/ui-dom/print/print-dialog.test.ts` (extend), `tests/ui-dom/print/typst-download.test.ts` (extend), `tests/typst/compile.test.ts` (an own template with an image, both outputs), `e2e/typst-templates.spec.ts` (extend)

**Interfaces:**
- Consumes: everything above.
- Produces: `PrintDialogState.template: "builtIn" | string` (an own template's id).

- [x] **Step 1: Write the dom tests:**
  - **When the select shows:** without own templates, there is no select. With one, the options are "Eingebaut: Urlaubsübersicht" and the template's name.
  - **Choosing:** a band template sets "Blatt" to Jahresband, and `typ.templateSheet` says so. `typ.foreign` shows, and the select names it in `aria-describedby`.
  - **Resets:** choosing Monatskacheln afterwards sets the select back to built in. Removing the chosen template, or undoing its load, sets it back too.
  - **Unusable templates:** an api 2 template is a disabled option with its reason.
  - **The hint:** with images, `typ.oneHint` names the package.
  - **The download name:** "Herunterladen" downloads `{template name}_2027.typ`.
- [x] **Step 2: Write the compile test** "an own template with an image compiles in both outputs":
  - a fixture template that shows `rl-image(data, "logo.png")` and the overview's rows, with `tests/fixtures/typst/logo.png` as its image;
  - written through `typstFile` with the own template, and compiled offline with the vendored `based` and as the unpacked zip;
  - the query finds the heading, the sum and the image's marker;
  - the same template with the image dropped compiles and shows the key's box.
- [x] **Step 3: Extend the e2e:**
  - choose the loaded template, download the single file, check its raw block with `checkRawJson`, and compile it in Chromium;
  - the single file holds the `based` import line only with images.
- [x] **Step 4: Run them to see them fail,** then build the select, the reset rules and the warning, with the press fetching the chosen template by `app.template(id)` before it calls `typstFile`. The fetch is one more pending answer, under the press's rules: "Herunterladen" stays unavailable while it is on its way.
- [x] **Step 5:** a11y, the autofixer, the docs with the SPEC move, the issues, then the check and the e2e specs in all three engines. Commit "Download a sheet with an own Typst template".
