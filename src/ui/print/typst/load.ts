// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Loading a template file on the page (docs/dev/en/reference/typst-export.md, "Own templates"): its size, its first
// lines and the calls that read files outside the library. Node-safe: no DOM and no Svelte, so the worker, the perf
// gate and the tests load it too.
import { LIMITS, utf8Length } from "../../../engine/file/limits.ts";
import { lfLines, templateHeader, templateHeaderLine, TYPST_API, type Header, type SheetKind } from "../../../export/typst/header.ts";
import { TEMPLATE_IMPORT } from "../../../export/typst/single.ts";

/** A template file that loads: what the `templateAdd` or `templateReplace` edit stores, and its portability calls. */
export interface LoadedTemplate {
  /** The header's name. */
  readonly name: string;
  readonly api: number;
  /** The lowest Typst version, as stored: `">=0.14"`. */
  readonly typst: string;
  /** The text without a byte order mark, with LF line endings. */
  readonly typ: string;
  readonly sheet: SheetKind;
  readonly calls: readonly string[];
}

/**
 * Why a file doesn't load: over `LIMITS.typBytes` (`large`); not a template, by its name or its first two lines
 * (`notTemplate`); the main file `plan.typ` of a project zip (`project`); for a later data version than the app's
 * (`api`); or with a header name over `LIMITS.shortText` code points or with a character `safeTemplateName` drops
 * (`name`).
 */
export interface LoadRefusal {
  readonly refused: "large" | "notTemplate" | "project" | "api" | "name";
}

/** A line of a project's `plan.typ` that imports its template, as `projectFiles` writes it. */
const PROJECT_IMPORT = /^#import "template-[^"\n]*\.typ": sheet$/mu;

/**
 * The header of a template the writers take, read as they read it (`checkedTemplate`): line 1 exactly the library's
 * import and line 2 a template header (`templateHeader`), CRLF as LF. Undefined otherwise, also for a text that starts
 * with a byte order mark.
 */
export function templateHead(typ: string): Header | undefined {
  return lfLines(typ).startsWith(`${TEMPLATE_IMPORT}\n`) ? templateHeader(typ) : undefined;
}

/** The calls that read a file, each with the name `templateCalls` gives it. */
const CALL = /(?<![\p{L}\p{N}_.-])(?:(import|include)\s*"|(read|json|image|csv|yaml|toml|xml|cbor|plugin|bibliography|pdf\.attach|pdf\.embed)\()/gu;
/** What `json(` reads when it reads no file: bytes in the template. */
const FROM_BYTES = /\s*bytes\(/y;

/**
 * A reader of where Typst's comments are in a text, moved forward only: `//` to the end of the line, other than
 * after a `:` as in a link, and `/* … *\/`, nested. A `//` or `/*` inside a quoted string on one line is no comment.
 * In markup a `"` is a quote mark, not a string, so a comment after one on the same line counts as code. The reader
 * knows no raw span and no string over several lines: a `//` in a raw span such as `` `//` ``, or in a string after
 * a line break, starts a comment for it, and a call after it on that line is missed. The list is a notice for the
 * person, not a safety check: it can hold a call too many or miss one.
 */
class Comments {
  #at = 0;
  #line = false;
  #depth = 0;
  #string = false;
  readonly #text: string;

  constructor(text: string) {
    this.#text = text;
  }

  /** Whether the character at `to`, at or after the last one asked for, stands in a comment. */
  inComment(to: number): boolean {
    const text = this.#text;
    while (this.#at < to) {
      const char = text[this.#at];
      const next = text[this.#at + 1];
      const opens = char === "/" && next === "*";
      const closes = char === "*" && next === "/";
      if (this.#line) {
        if (char === "\n") this.#line = false;
        this.#at++;
      } else if (this.#depth > 0) {
        if (opens) this.#depth++;
        else if (closes) this.#depth--;
        this.#at += opens || closes ? 2 : 1;
      } else if (this.#string) {
        if (char === '"' || char === "\n") this.#string = false;
        this.#at += char === "\\" ? 2 : 1;
      } else if (char === "/" && next === "/" && text[this.#at - 1] !== ":") {
        this.#line = true;
        this.#at += 2;
      } else if (opens) {
        this.#depth = 1;
        this.#at += 2;
      } else {
        if (char === '"') this.#string = true;
        this.#at++;
      }
    }
    return this.#line || this.#depth > 0;
  }
}

/**
 * The calls of `typ` that read files outside the library, in the order of their first appearance and each once:
 * `import` and `include` of a quoted path, other than line 1's import of the library, and `read(`, `json(` other
 * than `json(bytes(`, `image(`, `csv(`, `yaml(`, `toml(`, `xml(`, `cbor(`, `plugin(`, `bibliography(`,
 * `pdf.attach(` and `pdf.embed(`. A name joined to a letter, digit, `_`, `-` or `.` before it is another name, such
 * as the library's `rl-image(`. A call inside a `//` or a `/* *\/` comment is none. CRLF counts as LF. The list
 * is a notice and can miss a call that `Comments` takes for a comment.
 */
export function templateCalls(typ: string): string[] {
  const text = lfLines(typ);
  const from = text.startsWith(`${TEMPLATE_IMPORT}\n`) || text === TEMPLATE_IMPORT ? TEMPLATE_IMPORT.length : 0;
  const comments = new Comments(text);
  const found = new Set<string>();
  for (const match of text.matchAll(CALL)) {
    const at = match.index;
    if (at < from || comments.inComment(at)) continue;
    const name = (match[1] ?? match[2]) as string;
    if (name === "json") {
      FROM_BYTES.lastIndex = at + match[0].length;
      if (FROM_BYTES.test(text)) continue;
    }
    found.add(name);
  }
  return [...found];
}

/**
 * The template in `text`, a file named `fileName`, or why it doesn't load. A text over `LIMITS.typBytes` in UTF-8 is
 * `large`. A UTF-8 byte order mark goes and CRLF becomes LF. A file whose name doesn't end in `.typ`, in any case, is
 * `notTemplate`. After the library's import on line 1, a header line whose name holds a character `safeTemplateName`
 * drops is `name`, or `api` for a later data version; a file without a header line that imports a `template-….typ`
 * as a project's `plan.typ` does is `project`; any other file whose first line isn't the library's import or whose
 * second isn't a template header (`templateHeader`) is `notTemplate`. A header for a later data version than
 * `TYPST_API` is `api`, and a name over `LIMITS.shortText` code points `name`. The Typst version isn't compared, since
 * the person's Typst may be newer. Never throws.
 */
export function loadTemplate(text: string, fileName: string): LoadedTemplate | LoadRefusal {
  if (utf8Length(text) > LIMITS.typBytes) return { refused: "large" };
  if (!fileName.toLowerCase().endsWith(".typ")) return { refused: "notTemplate" };
  const typ = lfLines(text.startsWith("\uFEFF") ? text.slice(1) : text);
  const header = templateHead(typ);
  if (header === undefined) {
    const imports = typ.startsWith(`${TEMPLATE_IMPORT}\n`);
    const line = imports ? templateHeaderLine(typ) : undefined;
    if (line !== undefined) return { refused: line.api > TYPST_API ? "api" : "name" };
    return { refused: imports && PROJECT_IMPORT.test(typ) ? "project" : "notTemplate" };
  }
  if (header.api > TYPST_API) return { refused: "api" };
  if ([...header.name].length > LIMITS.shortText) return { refused: "name" };
  return { name: header.name, api: header.api, typst: `>=${header.typst}`, typ, sheet: header.sheet, calls: templateCalls(typ) };
}
