<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Typst export

The files of the Typst export: one `.typ` file that Typst compiles alone, or a Typst project as a `.zip`. Both hold a template, the helper library `restlos.typ` and the [Typst data](typst-data.md) of one printed sheet. Typst outside the app makes the PDF. The library, the built-in templates and the check that compiles them are on this page too.

## Downloads

The print dialog's [Typst part](print.md#the-typst-part) downloads one file per press. The standard HTML adds no Typst of its own: the person compiles the file with `typst compile`, `typst watch` or on typst.app.

- **Modules:** `src/ui/print/typst/download.ts` makes the file: `typstFile(sheet, output, input, own)` builds the data with `typstData` and writes it with the sheet's built-in template, or with `own` an own template of the plan ([Own templates](#own-templates)), `"one"` with `singleFile` and `"zip"` with `projectFiles` and `zipStore`, the README from `readmeText` with the translator's `{t, locale}` and the name of the template's file in the zip. `src/ui/print/typst/templates.ts` bundles the library, the three templates and the starters with their data as text (Vite's `?raw`); `starterFile` makes the starter's zip ([The templates](#the-templates)).
- **Images:** the built-in templates have none, so the single file has no `based` import and the zip no `images/`. An own template's images go into the single file's data as `{base64}` by key, with the `based` import, and into the zip under `images/{key}`.
- **Names:** with an own template, `ownFileName(meta, period, output, language)`: the template's name in the UI language made safe (`safeText`, then `safeBase`), `_`, the years and `.typ` or `.zip`, such as "Mein Antrag_2027.typ". With a built-in template, `typstFileName(sheet, period, output, t)`: the sheet's name in the UI language (`sheet.name.{sheet}`) made a safe file base (`safeBase`), `_`, the period's calendar years with `-` between the first and the last, such as `2027` or `2027-2028`, and `.typ` or `.zip`: "Jahresband_2027.typ", "Monatskacheln_2027.typ", "Urlaubsübersicht_2027.zip", "Year band_2027.typ". The heading is not in the name, since both wall sheets share one heading and its preset already holds the years; it stays inside the file.
- **Types:** `text/plain;charset=utf-8` for the `.typ` file and `application/zip` for the zip.
- **The download:** `download` in `src/ui/files/writing.ts`, with the text or the bytes as the Blob's part, inside the press.

## Writers

- **Modules:** `src/export/typst/`: `json.ts`, `header.ts`, `single.ts`, `zip.ts` and `project.ts`. They are pure functions without a clock. They import nothing from `src/ui/`, which ESLint's `no-restricted-imports` forbids for all of `src/export/`, and are type-checked without the DOM types. Of the rest of `src/export/` they import `wellFormed` (`src/export/text.ts`), and ESLint forbids them the iCal reader and the calendar file writer's `place.ts` and `clock.ts`.
- **Data:** the writers take the data as `TypstFileData`, which names only `api`, `sheet` and `images`. `TypstData` from `src/ui/print/typst/data.ts` has that shape.
- **Template:** `{id, name, text}`. `id` names the template's file in the zip, `name` goes into the single file's header, and `text` is the template's Typst source. `id` is a small letter or a digit, then up to 63 small letters, digits and hyphens (`^[a-z0-9][a-z0-9-]{0,63}$`); `checkedTemplate` throws for any other, so an id can't end `plan.typ`'s import string or make a file name that Windows refuses.
- **Internal errors:** each writer throws an `Error` and writes nothing when its input breaks a rule of this page. These are faults of the app, not of the plan.

## The template's first lines

- **Line endings:** `templateHeader` and `checkedTemplate` read CRLF as LF, so a template saved with CRLF line endings holds. The single file holds the template's lines with LF; the zip holds the template as it is.
- **Line 1:** exactly `#import "restlos.typ": *`. `checkedTemplate` in `single.ts` throws for any other first line, a lone CR included.
- **Line 2:** the header `// restlos-template: api=1 typst=0.14 sheet={id} name={name}`. `templateHeader(text)` in `header.ts` gives `{api, typst, sheet, name}`, or `undefined` when the line is missing or has another form:
  - `api` is a positive integer without leading zeros;
  - `typst` is a version with two or three parts, such as `0.14`;
  - `sheet` is `overview`, `band` or `tiles`;
  - `name` is not empty and is its own safe name ([Text safety](#text-safety)).
- **Fit:** the header's `api` and `sheet` must be the data's. `checkedTemplate` throws otherwise.

## The single file

`singleFile({library, template, data, images})` in `single.ts` gives the text of the single file. Its parts, in this order, each ending in a line break:

1. **Header:** `// restlos-file: api={api} typst={typst} sheet={sheet} name={name}`, written by `fileHeader` in `header.ts`. `api`, `typst` and `sheet` come from the template's header, `name` is the template's `name` made safe. The key `restlos-file` differs from the template's `restlos-template`.
2. **The library:** `restlos.typ` as it is.
3. **Images:** only with `images` true, the two lines `#import "@preview/based:0.2.0": base64` and `#let rl-image = rl-image.with(decode: base64.decode)`.
4. **The template:** its text from line 2 on.
5. **The data:** `#let data = json(bytes(` and three backticks and `json`, a line break, the data's JSON on one line, a line break, and three backticks and `.text))`. The JSON is written by `asciiJson` ([Text safety](#text-safety)).
6. **The application:** `#show: sheet.with(data: data)`.

- **Images:** `images` is true exactly when the data's `images` has an entry, and every entry is `{base64}`. `singleFile` throws otherwise.

## The project zip

`projectFiles({library, template, data, images, readme})` in `project.ts` gives the project's files, and `zipStore(files)` in `zip.ts` the bytes of the zip.

- **Files, in this order:**
  1. `plan.typ`: the four lines `#import "restlos.typ": *`, `#import "template-{id}.typ": sheet`, `#let data = json("data.json")` and `#show: sheet.with(data: data)`;
  2. `template-{id}.typ`: the template's text as it is;
  3. `restlos.typ`: the library;
  4. `data.json`: the data as UTF-8 JSON, indented by two spaces, with a final line break;
  5. `images/{key}`: each image's bytes, by key in code unit order;
  6. the README: `LIESMICH.txt` in German, `README.txt` in English.
- **Images in the data:** `images` maps a key to the image's bytes. `data.json` names each as `{"path": "images/{key}"}`, whatever the data's `images` held.
- **README:** `readmeText({t, locale}, template)` in `src/ui/print/typst/readme.ts` gives its name and its text from the catalog keys `typ.readme.*`: a title; four numbered steps (unpack the zip into a new, empty folder; run `typst watch plan.typ` in it; open `plan.pdf` in a PDF viewer that reloads the file after every change; change the template, the file whose name starts with `template-`, where `HIER ÄNDERN` or `CHANGE HERE` stands); a paragraph on new data (download a new project, unpack it into a new folder and copy only its `data.json` into the author's folder) and on typst.app (upload the unpacked files to an empty project and make `plan.typ` the main file; uploading them uploads the leave to another service); the warning about the project's folder; and last the way back into restlos (`typ.readme.back`), which names `template`, the template's file in the zip, such as `template-starter.typ`: load it with "Vorlage laden…" on the Vorlagen page, then choose it under "Vorlage" in "Mit Typst als PDF". `readmeName(locale)` gives the name alone, for the dialog's step that names the README. The name follows the language of `locale`; the caller passes the translator's `{t, locale}`, whose `locale` is the language of `t`, so name and text agree. The pseudo-locales get the English name. `projectFiles` writes it with CRLF line endings.
- **Text files:** UTF-8 without a byte order mark.

### The zip's form

- **Method:** 0, stored, with the CRC-32 of zip (polynomial `0xEDB88320`, reflected, from a table). `crc32(bytes)` gives it.
- **Date:** every entry has the DOS date 1980-01-01 and the time 00:00.
- **Records:** a local header and the data per file, then the central directory in the same order, then the end record. The local header and the directory entry hold the same version (1.0), flags (0), method, date, time, CRC, sizes and name.
- **Not used:** directory entries, extra fields, comments, data descriptors, Zip64 and encryption. External attributes are 0.
- **Names:** printable ASCII (0x20–0x7E), not empty, without `\`, the characters Windows refuses in a name (`:*?"<>|`) or `..`, and without a leading or trailing `/`. A name occurs once.
- **Limits:** below Zip64's sentinels: at most 65,534 files, and the central directory starts before offset `0xffffffff` and is smaller than that. `zipStore` throws for a name or a size outside these.

## Text safety

- **Raw block:** `asciiJson(value)` in `json.ts` is the compact `JSON.stringify` of the value with every UTF-16 code unit outside 0x20–0x7E, and every backtick, written as `\uXXXX` in lowercase hex. A character above U+FFFF becomes its two escaped code units. The text holds only printable ASCII, no backtick and no line break, so no data can close the raw block or start Typst code.
- **Check:** `checkRawJson(text)` throws unless the text holds only 0x20–0x7E and no backtick. `singleFile` runs it on the JSON before it writes the file.
- **Well-formed:** Typst's JSON reader refuses an escaped lone surrogate. `wellFormedStrings(value)` replaces each lone surrogate in the data's strings and keys with U+FFFD, for the single file and for `data.json`. The data's texts from the plan or the dialog's fields are already safe text ([Typst data](typst-data.md#shapes)), so no control or bidirectional control character and no line break reaches Typst from them.
- **Header name:** `safeTemplateName(name)` in `header.ts` is the name in NFC with only letters, decimal digits, space, `.`, `_` and `-` kept (`[\p{L}\p{Nd} ._-]`). The header stays one line, and the function is idempotent.
- **Zip names:** the names are fixed or come from the template's id and the images' keys. `zipStore` checks every name ([The zip's form](#the-zips-form)).
- **Folder:** a template can read every file in its project folder, and through a symbolic link files outside it. The README says to unpack each project into a new, empty folder.
- **Verification:** `tests/export/typst/` holds test vectors of the JSON, the header, the single file and the project's files, and fast-check properties with hostile texts: the JSON passes the check, has no line break and reads back equal, every name gives a one-line header, and any heading stays in the raw block's line and reads back. `tests/export/typst/zip-reader.ts` reads every zip of the tests and checks each local header against the central directory, each CRC with its own bitwise CRC-32, and the offsets and sizes.

## Typst version

- **Pin:** the dev shells pin Typst through `flake.lock`; it is 0.15.1. `npm run check` compiles with it ([The compile check](#the-compile-check)).
- **Lowest version:** 0.14. Every header names it as `typst=0.14`, and the library's first statement stops an older Typst with "restlos: braucht Typst 0.14 oder neuer / needs Typst 0.14 or later".
- **Why not lower:** the overlay of a PDF page as an image needs Typst 0.14, which added PDF pages as images.
- **Newer releases:** Typst 0.15 removed `.decode`, `path`, `pattern` and `pdf.embed`, so the library and the templates use none of them. They read data with `json(path)` or `json(bytes)` and write paths without backslashes.
- **Fonts:** the templates use only Libertinus Serif, which is built into the Typst binary, and name no fallback. The PDF is the same on every computer wherever Libertinus Serif covers the text. For a character it lacks, such as an emoji, Typst falls back to a font on the computer or on typst.app, and with none the character shows as an empty box. The [compile check](#the-compile-check) passes `--ignore-system-fonts`, so no font of the computer stands in there: it compiles the text as a computer without such fonts does, and a font family that Typst doesn't have is a warning that fails it. Typst 0.14 and 0.15 give no warning for a single character the font lacks.

## The library

`templates/typst/restlos.typ`, MIT-0. Its header comment names the [field reference](typst-data.md#fields). Every name it defines starts with `rl-`, or with `_rl-` for its own helpers, so a template's names can't clash with it. Every function but `rl-debug-grid` takes the data first.

- **Version check:** its first statement is `#assert(sys.version >= version(0, 14, 0), message: …)` with the fixed sentence of [Typst version](#typst-version).
- **Stops:** a stop is a failed `assert`, so Typst prints its message after `assertion failed:` and makes no PDF. The texts come from the data's `texts` in its language; when the data has no texts, a fixed sentence in both languages takes their place.
- **`rl-field(data, path, api: 1)`:** the value at `path`, fields joined by `.` and list items by their index from 0, such as `"overview.lines.0.days"`. A field whose value is `null` is there. Without the field it stops with `typ.check.field`, `{path}` the path and `{api}` the `api` argument.
- **`rl-t(data, key, ..args)`:** the text of `key` from the data's `texts`, each `{name}` replaced by the named argument's value. Without the key it stops with `typ.check.field` and the path `texts.{key}`.
- **`rl-check(data, sheet: none, api: 1)`:** a template's first call. It stops:
  - without `sheet`, with "restlos: rl-check braucht sheet: / rl-check needs sheet:";
  - without data, with "restlos: keine Daten / no data";
  - when `api` is missing, with `typ.check.field` and the path `api`;
  - when `api` isn't the `api` argument, with `typ.check.api`, `{api}` the argument and `{data}` the data's version. The versions must be equal: only a breaking change raises the version, so data of a later version isn't safe for an older template;
  - without `sheet`, `language`, `texts` or `images`, with `typ.check.field`;
  - when the data's `sheet` isn't the argument `sheet`, with `typ.check.sheet`, `{sheet}` the text `sheet.name.{sheet}` of the template's sheet.
- **`rl-wrap(value)`:** the text `value` as a block, for a heading or a name that stands alone. It breaks at its spaces and, inside a word wider than its line, between any two of its characters, as the browser's sheets break a long word (`overflow-wrap: anywhere`): it puts a U+200B (zero width space) between the characters of such a word. Other words break only at spaces. The built-in templates set the heading and the leave overview's name, in its head and on its signature line, with it.
- **`rl-text(data, path, ..style)`:** the text at `path`, as `rl-field` reads it, inline and set with the named arguments of Typst's `text`, such as `rl-text(data, "heading", size: 16pt)`. The value is set as plain text, never read as markup. It breaks as the line around it breaks, only at spaces, so two calls and the text between them stay on one line when they fit.
- **`rl-image(data, key, decode: none, ..args)`:** the image `key` of the data's `images`, with the other arguments passed to Typst's `image`. A `{path}` entry is read as a file, a `{base64}` entry through `decode`, which the single file sets to `based`'s decoder. For a key the data lacks it draws a framed box with the key in it, of the `width` and `height` asked for, so the template still compiles and shows where the image belongs. It stops with "restlos: ein Bild in Base64 braucht @preview/based / an image in Base64 needs @preview/based" for Base64 without `decode`. Library blocks never call it; only a template does.
- **`rl-leave-table(data)`:** the leave overview's table ([The leave overview sheet](print.md#the-leave-overview-sheet)): the columns `sheet.overview.col.*`, a head that repeats on every page, lines that never split, and gap lines in grey italics. Its rows are as high as the paper's: text in lines of 1.3 em, 1.2 mm above and below it, and the line under the row, so the table takes as many pages as on the paper.
- **`rl-year-band(data, head: none)`:** the year band's pages ([The year band](print.md#the-year-band)), 13 months each, with `head` above each page's table. With `wall.align` the rows are weekday positions from `wall.weekStart`.
- **`rl-month-tiles(data, head: none)`:** the month tiles' pages ([The month tiles](print.md#the-month-tiles)), 15 months each in rows of 3, with `head` above each page's tiles.
- **`rl-legend(data)`:** the wall sheets' legend: each letter in its frame with its name, then each calendar source's line in its `style` with its `text`. The frame follows the mark's `kind`.
- **`rl-debug-grid()`:** a grid of 10 mm for laying out a template, as `set page(foreground: rl-debug-grid())`.
- **`<rl-page>`:** a `metadata` labelled `<rl-page>` holds the page's width and height in whole mm and its number, for `query(<rl-page>)` in `typst eval`. The year band and the month tiles put one at the start of each of their pages, before the head, and one at the end of the page's months; `rl-leave-table` puts one at the table's start and one at its end.
- **`<rl-text>`:** `rl-text`, the month heads, the month tiles' week numbers and the box of a missing image, with the path `images.{key}` and the key, put a `metadata` labelled `<rl-text>` beside the text they show: `{path, text}`, the field's path with `[]` for a list's items, such as `wall.months[].text`, and the text.
- **`<rl-legend>`:** `rl-legend` puts the number of its page into a `metadata` labelled `<rl-legend>`.
- **`<rl-wrap>`:** `rl-wrap` puts a `metadata` labelled `<rl-wrap>` after its text: `{text, room, width, widest, broken}`, the text, the width it has, the text's width on one line and the width of its widest piece that can't break, in mm, and whether it broke a word.
- **Print colours:** `rl-ink` (black), `rl-grid-colour` (60 % white), the colour of the grid's lines, and `rl-muted` (40 % white), the print tokens of [Paper](print.md#paper).

### The days of a wall sheet

The blocks draw a day as the browser's sheets do ([Marks without colour](print.md#marks-without-colour)), from the data alone:

- **Shares:** each span of `shares` is filled where it lies in the day, across the cell and under the text, in the paper's colours: own leave in the light leave blue at 45 % and mandatory leave in the mandatory violet at 35 %. The letters and the share's amount keep them apart without colour.
- **Source lines:** each source of `sources` draws a line of 0.35 mm in its lane, 0.15 mm, 0.75 mm or 1.35 mm from the cell's inline end in the year band and from its bottom in the month tiles, in the `style` of its calendar in the legend: solid, dashed or dotted. A source in the lane `"more"` draws no line. A day shows the numbers of the sources whose `start` is true.
- **Weeks:** the band shows `sheet.week.{week}` in a day's cell where `week` isn't 0 and `wall.weeks` is true; the tiles' week column shows the `week` of each row's first day in the month, and nothing where it is 0.
- **Month heads:** each month's head is its `text`.

What still differs from the browser's sheets, and why:

- **Line colour:** every source line is black. The data names no colours, and the line style and the number keep the sources apart on any printer.
- **Holiday names:** a name too long for its cell is cut at the cell's edge without an ellipsis, which Typst has no setting for.
- **Light text:** a day without required work is in `rl-muted`, at the normal weight, since Libertinus Serif has no light weight.
- **A share with a slash in a month tile:** the day's letters stand beside the day of the month and all its amounts take the second line, also the amount of a share without a slash, which the browser keeps beside its letter.
- **Font:** Libertinus Serif, a serif, where the browser uses the app's sans-serif font ([Typst version](#typst-version)).

## The templates

`templates/typst/overview.typ`, `band.typ` and `tiles.typ`, and the starters with their data, MIT-0 through `REUSE.toml`, because a template's first line must be its import.

- **Shape:** line 1 and line 2 as [The template's first lines](#the-templates-first-lines) state, then a comment on the sheet, then `sheet(data: none, body)`. It calls `rl-check` first, sets the page and the text, and lays out the sheet with the library alone: no other import, file or package.
- **Markers:** each place an author is meant to change is marked by a comment `// HIER ÄNDERN / CHANGE HERE: …`, the words the README's step 4 names.
- **The built-in three:**

| Template | Header name | Paper | Contents |
| --- | --- | --- | --- |
| `overview.typ` | Leave overview | A4 portrait, margin 10 mm | the heading (16 pt), the name (12 pt), `period.text` and `overview.stand`; `rl-leave-table`; the sum, the allowance block and the footnote kept together; with `overview.signatures` the four signature lines in two columns |
| `band.typ` | Year band | A4 landscape, margin 10 mm | `rl-year-band` with a head of the heading (14 pt), the allowance line and `rl-legend` on every page |
| `tiles.typ` | Month tiles | A4 portrait, margin 10 mm | `rl-month-tiles` with the same head |

- **Sizes:** the browser sheets' sizes in mm and pt ([The wall sheets](print.md#the-wall-sheets)), with Libertinus Serif at 10 pt on the overview and 7 pt on the wall sheets.
- **The starter:** `templates/typst/starter-de.typ` and `starter-en.typ`, the template an author begins an own template with, in the file's language (`TYPST_STARTERS` in `src/ui/print/typst/templates.ts`, id `starter`).
  - **Header:** `// restlos-template: api=1 typst=0.14 sheet=overview name=Startvorlage`, in English `name=Starter template`.
  - **Contents:** between 30 and 60 lines that rebuild the leave overview on A4 portrait with the library's blocks: the heading and the name (`rl-wrap`), `period.text` and `overview.stand`, rows for a personnel number and a department, `rl-leave-table`, the sum (`rl-text`) and, as the built-in overview with `overview.signatures`, four signature lines with the substitute's name, whose lines lie on one baseline in each row. A comment names the page set-up and one the place of the allowance block and the footnote, which the starter leaves out. It reads no other file.
  - **Comments:** in plain words in the file's language. `HIER ÄNDERN` or `CHANGE HERE` marks the personnel number, the department and the substitute. The last comment shows three common mistakes, each wrong and then right, never as code that runs: `#` in markup, a missing `data:`, and a missing comma in `.with(…)`.
  - **Data:** `templates/typst/starter-data-de.json` and `-en.json` (`STARTER_DATA`), the data of `examples/plans/beispiel-gmbh-2027.urlaub.json`'s leave overview with every row ticked, the heading preset `print.overview.headingDefault`, no name, the signature lines, and the date fixed at the first day of the plan's period, so the files don't change with the day they are made. They are JSON indented by two spaces with a final line break, as `data.json` of the project zip. `npm run reference:typst` writes them (`scripts/typst-starter.ts`), and a test checks that the committed files equal what it gives.
  - **The download:** `starterFile(language, t, locale)` in `src/ui/print/typst/download.ts` gives the project zip ([The project zip](#the-project-zip)) of the starter of `language` with its data, the template file `template-starter.typ` and the README of `t` and `locale`. Its name is `typ.starterFile`: `Startvorlage.zip`, in English `Starter-template.zip`. The print dialog passes the UI language as `language` (`textLanguage` in `src/ui/i18n/locale.ts`): the German starter in German, the English one in every other language.

## Own templates

A plan file stores its own templates in `templates` ([Templates](file-format.md#templates)). The worker changes them by plan edits, and the page loads a template file.

- **Edits:** `applyEdit` in `src/engine/file/edit.ts` takes `templateAdd` with the whole template, `templateReplace` with its `id` and the new `typ`, `api`, `typst` and `name`, which keeps its id, `origin`, images and place, `templateRemove` with its `id`, and `templateImages` with its `id` and the new image list, which replaces the whole list. The edited template is written as the file writes it and read back with the reader's `readTemplates`. A template the reader would drop, one with any report entry, a dropped image included, and one whose id another template has is refused with `template`. A 21st template is refused with `templates`, and an id the plan doesn't have with `unknownTemplate`. An add, a replace or an images change after which the file, written without indentation (`compactBytes` in `src/engine/file/write.ts`), would have more than 10 MB in UTF-8 (`LIMITS.fileBytes`) and more than before is refused with `fileBytes`, so a saved file opens again. Neither a removal nor an edit that doesn't make a file already over the limit larger is refused for it. A field the reader doesn't know doesn't reach the plan.
- **What the page sees:** `PlanMeta.templates` has one `TemplateMeta` per template, in the plan's order: `id`, `name`, `api`, `typst`, `sheet` from the header on line 2, undefined when it is missing or malformed, when line 1 isn't exactly `#import "restlos.typ": *`, as the writers require, a byte order mark before it included (`templateHead`), or when the header's `api` isn't the template's `api` field, since the writers compare the header's with the data's, `imageKeys` (`imageKey` of each image's name), `imageBytes`, the images' decoded bytes together, `typBytes`, the text's bytes in UTF-8, and `calls`. The text and the images come only on request (`template`, [Architecture, Worker](architecture.md#worker)).
- **Loading a file:** `loadTemplate(text, fileName)` in `src/ui/print/typst/load.ts` gives `{name, api, typst, typ, sheet, calls}` or a refusal `{refused}`:
  - `large`: the text has more than 524,288 bytes in UTF-8 (`LIMITS.typBytes`);
  - `notTemplate`: the file name doesn't end in `.typ`, in any case, line 1 isn't exactly `#import "restlos.typ": *` or line 2 isn't a template header (`templateHead`, which reads both lines as the writers do, CRLF as LF), and none of the cases below applies;
  - `project`: line 1 is the library's import, line 2 no header line, and a line imports a `template-….typ` as `sheet`, as a project zip's `plan.typ` does ([The project zip](#the-project-zip));
  - `api`: the header's `api` is above the data's (`TYPST_API`), also for a header line whose name holds a character a header name can't hold. The Typst version isn't compared;
  - `name`: the header's name has more than 200 code points (`LIMITS.shortText`), or line 2 has the header's form (`templateHeaderLine` in `header.ts`) but its name holds a character `safeTemplateName` drops. The grammar of the header stays: such a header is no template header for the writers.

  So the single file, whose line 1 is its header ([The single file](#the-single-file)), is `notTemplate`. A UTF-8 byte order mark is dropped and CRLF becomes LF before the lines are read; `typ` is that text. `name` is the header's name, `sheet` its sheet, and `typst` is `>=` and the header's version. It never throws.
- **Calls:** `templateCalls(typ)` in the same module lists the calls that read files outside the library, in the order of their first appearance and each once: `import` and `include` followed by a quoted path, other than an exact `#import "restlos.typ": *` on line 1, and `read(`, `json(` other than `json(bytes(`, `image(`, `csv(`, `yaml(`, `toml(`, `xml(`, `cbor(`, `plugin(`, `bibliography(`, `pdf.attach(` and `pdf.embed(`. A name joined to a letter, digit, `_`, `-` or `.` before it is another name, such as the library's `rl-image(`. A call inside a comment has none: a `//` comment to the end of its line, other than `//` after a `:` as in a link, and a `/* */` comment, nested ones included. A `//` or `/*` inside a quoted string on one line starts no comment; since a `"` in markup is a quote mark, a comment after one on the same line is scanned as code. The scan knows no raw span and no string over several lines, so a `//` in a raw span or in a string after its line break is taken for a comment, and a call after it on that line is missed. The list is a notice for the person, not a safety check: it can hold a call too many or miss one. CRLF counts as LF.
- **Node-safe:** `load.ts` imports no `.svelte` module and uses no DOM, so the worker, the perf gate and the tests load it.
- **The page:** the print dialog's [Vorlagen page](print.md#the-vorlagen-page) loads a template file, adds images, exports a template as a project, removes it and downloads the starter. Each change is one of the edits above, labelled with the template's name.
- **Images from the page:** a picked image's type comes from its extension (`.png`, `.jpg`, `.jpeg`, `.svg`, in any case); the page reads at most 1 MB and 1 byte of it, checks it with `imageProblem` and stores it with `name` its key (`imageKey` of the file name) and its bytes as Base64 (`encodeBase64` in `src/engine/file/image-check.ts`), so a stored name is its own key. A key equal to one of the template's replaces that image; a key equal to another picked file's or to one of the template's ignoring case only is refused; all images together may have 2 MB (`LIMITS.templateImageBytes`).
- **The key for Typst:** `typstTemplateKey(id)` in `src/ui/print/typst/own.ts` gives the id itself when it matches `TEMPLATE_ID`, as a loaded template's `crypto.randomUUID()` does, else `t-` and the 16 hexadecimal digits of `hash(id)` (`src/engine/hash.ts`), so an id with a quote or a space never reaches a file name or `plan.typ`'s import string.
- **The writers' template:** `ownTemplate(meta, stored)` in `own.ts` gives `{id: typstTemplateKey(meta.id), name, text: stored.typ}` with the name in English or the plain name, and the images' decoded bytes by their keys.
- **The download with an own template:** `typstFile(sheet, output, input, {meta, stored})` writes the sheet's data with the own template, whose sheet is the sheet's. The single file holds the images as Base64 and the `based` import only when there are images; the zip holds `template-{key}.typ` and `images/{key}`. The file is named by `ownFileName` ([Downloads](#downloads)), so two own templates don't share a name. The page's export writes the zip with the dialog's current choices for the template's sheet; the Typst part's "Vorlage" select ([The Typst part](print.md#the-typst-part)) writes the chosen output with the template it chooses.
- **Which templates the writers take:** `templateUnusable(meta)` in `own.ts` gives `header` when `meta.sheet` is undefined, `newer` or `older` when its `api` is above or below `TYPST_API`, else undefined; `usableTemplate(templates, id)` gives the template `id` only when the writers take it.

### Workflow

What the app gives the author of a template. The help's how-to `typst-templates`, on writing an own template and loading it, explains the way to the person.

- **The starter:** "Startvorlage herunterladen" on the Vorlagen page downloads the starter's project zip, a commented template with the example plan's data ([The templates](#the-templates)). A row's "Als Projekt exportieren" and "Ein Typst-Projekt (.zip)" in the Typst part write a project with the data of the plan on screen.
- **Working locally:** in the unpacked folder, `typst watch plan.typ` compiles again after each change (`typ.zipStep2` and the README). The template's header names the Typst version it needs.
- **The way back:** the project zip's README ends with the way back into restlos: load its `template-….typ` with "Vorlage laden…" on the Vorlagen page, then choose it under "Vorlage" in "Mit Typst als PDF" (`typ.readme.back`, with the template's file in the zip). The starter's comment on its first lines says to keep line 1 and on line 2 to change only the name after `name=`, with the characters a header name may hold.
- **Loading a finished template:** "Vorlage laden…" checks the file with `loadTemplate` ([Own templates](#own-templates)): its first two lines, and its `api`, which may not be above the data's. The Typst version isn't compared. The template is stored in the plan and written with its plan file ([Templates](file-format.md#templates)).
- **The built-in templates as a start:** "Ein Typst-Projekt (.zip)" with "Eingebaut: {sheet}" chosen downloads the sheet's built-in template as `template-{sheet}.typ` with the library and the data.

## Overlay on a PDF form

What Typst does that the overlay section of the help's how-to `typst-templates` (anchor `overlay`) uses to lay the data over a PDF form. Each fact names its source. The documentation read was Typst's documentation at typst.app for version 0.15.1, on 29 November 2026. There is none there for 0.14, and the changelog of 0.15.0, released on 15 June 2026, lists no change to these points, so they hold for 0.14.

- **A PDF as an image:** `image` takes the format `"pdf"`. Its argument `page` is the number of the PDF's page that is embedded and has an effect only for PDF files; its default is 1. The PDF can't be protected by a password (`image`).
- **Since 0.14.0:** the changelog of Typst 0.14.0, released on 24 October 2025, lists PDFs as images as a new feature ([Typst version](#typst-version)).
- **Behind the page:** the content of `page`'s `background` is placed behind the page's body; the content of its `foreground` lies over the body (`page`).
- **Placing a field:** a `place` call at the top level places its content in the text area of the current page, where its alignment puts it, and `dx` and `dy` move it from there (`place`).
- **Compiled:** on 29 November 2026, the dev shell's Typst 0.14.2 compiled a template from the starter with the how-to's `set page(…)` line of step 2, a PDF made by Typst as its background, and a `place` call with `rl-text`.

## The compile check

`tests/typst/compile.test.ts` runs the dev shell's `typst` from Vitest, so `npm run check` runs it, locally and in CI.

- **Offline:** every run passes `--root` (the file's folder), `--ignore-system-fonts`, an empty `--package-cache-path` and a `--package-path` that is either empty or `tests/fixtures/typst/packages`, and runs without the environment's `TYPST_*` variables, so a `TYPST_FONT_PATHS` can't add fonts. An unknown font family is a warning, and a package outside the fixture would need the network, so both fail the check.
- **What compiles:** each built-in template, in German and English, as the single file and as the unpacked project zip, from `examples/plans/beispiel-gmbh-2027.urlaub.json` and from `tests/fixtures/typst/hostile.urlaub.json` with hostile heading and name. Each gives a PDF with nothing on stderr, and the page's `<rl-page>` is A4 in the sheet's orientation.
- **The hostile plan:** its holiday and source names hold backticks, a raw block's end, `#`, `]`, `\`, quotes, a line break, bidirectional controls, emoji, a lone surrogate, `*/` and `//`; its leave has shares of 1/32 and 31/32 and a day with both kinds.
- **36 months:** `tests/fixtures/typst/three-years.urlaub.json` is the example over 2027 to 2029, with its leave in each year and half a day on each Wednesday. Each built-in template compiles from it in German and English as both outputs: the year band and the month tiles on as many pages as the browser's sheets, 13 and 15 months a page, with the start and the end of each page's months on that page, each page with its own head and legend, and the leave overview's table over several pages. Each of these tests compiles once and runs one query, for `<rl-page>` and `<rl-legend>` together.
- **Long texts:** a heading and a name of 100 code points without a space break inside the word on every sheet, and no piece of them that can't break is wider than its room (`<rl-wrap>`); on the wall sheets the heading's room ends before the allowance line. A heading of ordinary words breaks no word.
- **The starter:** each starter compiles in its language from its committed data, as the single file and as the unpacked project zip, on A4 portrait; its `<rl-wrap>` marks hold the heading and its `<rl-text>` marks the sum text.
- **What the PDF shows:** the `<rl-wrap>` marks hold the heading and the leave overview's name, the `<rl-text>` marks the leave overview's sum text, each month's head of the 36 months in order with the year, and the month tiles' week numbers, none for week 0.
- **Lines and shares:** `tests/fixtures/typst/lanes.urlaub.json` has four calendar sources over September and shares in June. The data holds two sources in lanes 0 and 1 over a run, a source in lane 2, one in `"more"`, the three line styles and shares of the morning, the afternoon and 1/32, and both wall sheets compile with them in German and English.
- **The round trip:** a probe of the single file's header, the library and the data block, with `#metadata(data) <probe>`. In `typst eval`, `query(<probe>)` finds exactly one, and its value is exactly the builder's object, for each sheet and language.
- **The checks:** a template whose `rl-check` names no sheet stops with the library's sentence; the data with another `sheet` stops with `typ.check.sheet` in the data's language; the data of `api` 2 stops a template of `api` 1 with `typ.check.api`; the data without a field a template reads stops with `typ.check.field` naming its path.
- **Inline text:** in a test template, the line `Vor #rl-text(data, "heading") und #rl-text(data, "overview.name", weight: "bold") nach.` stays on one line: marks after its parts lie at the same height.
- **An own template:** `tests/ui-dom/print/typst-download.test.ts` writes the fixture template `tests/fixtures/typst/own.typ` through `typstFile` with the own template and `tests/fixtures/typst/logo.png` as its image, as the single file and as the unpacked zip, and compiles each as above, the single file with the vendored `based`. The queries find the heading (`<rl-wrap>`), the sum (`<rl-text>`) and one `image` element; with the image dropped, both compile, show no image and hold the key's box (`<rl-text>` with `images.logo.png`). The test sits with the UI's tests, where the templates' `?raw` imports type-check.
- **Images:** the fixture template `tests/fixtures/typst/image.typ` shows `tests/fixtures/typst/logo.png` through `rl-image`, as a single file through the vendored `based` and as a project zip with `images/logo.png`. A test template that asks for `rl-image(data, "missing.png", width: 3cm)` compiles, and its `<rl-text>` marks hold the key.
- **Headers:** each built-in template's lines 1 and 2 are exactly as stated, and `templateHeader` reads them.
- **Typst version of the check:** the dev shell's, 0.15.1 since 3 December 2026. The queries run through `typst eval`, so the check needs Typst 0.15 or later.
- **Other versions, by hand:** on 3 December 2026, the single file of each built-in template and of each starter, in German and English, from the example plan or the starter's committed data, was compiled with `typst compile --ignore-system-fonts` from two older nixpkgs revisions. With Typst 0.14.2 (nixpkgs `da6dc0e7b26060f2f71ce3ef7088fb56ee44fa36`), each gave a PDF with nothing on stderr. With Typst 0.13.1 (nixpkgs `ac62194c3917d5f474c1a844b6fd6da2db95077d`, branch nixos-25.05), each stopped at the library's first statement with the version message of [Typst version](#typst-version) and made no PDF.
