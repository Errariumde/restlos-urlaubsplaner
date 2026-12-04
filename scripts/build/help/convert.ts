// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The help converter: one help page's Markdown, parsed with markdown-it, becomes a topic of the closed help tree,
// and every construct outside the subset is an error with the page's file and line
// (docs/dev/en/reference/help.md, "The Markdown"). It reads no file: the caller passes the page and the context.

import { IntlMessageFormat } from "intl-messageformat";
import MarkdownIt, { type Token } from "markdown-it";
import type { Block, HelpTopic, Inline, Quadrant } from "../../../src/ui/help/tree.ts";
import type { SchemaNode } from "../../../src/ui/print/typst/schema.ts";
import { PAGE, USER_DOCS } from "./paths.ts";
import { fieldsTable } from "./typst-fields.ts";

export interface PageSource {
  /** From the repository root: `docs/user/<language>/<quadrant>/<topic>.md`. */
  path: string;
  text: string;
}

export interface ConvertContext {
  /** The page's language, such as `en`. */
  language: string;
  /** That language's catalog, `src/ui/i18n/<language>.json`. */
  catalog: Readonly<Record<string, string>>;
  /** The shortcut actions that `{shortcut:<action>}` may name. */
  actions: ReadonlySet<string>;
  /** The shortcut groups that `{shortcuts:<group>}` may name. */
  groups: ReadonlySet<string>;
  /** The allowed `https:` URLs, matched exactly after markdown-it's normalisation. */
  external: ReadonlySet<string>;
  /** The schema of the Typst data, whose fields `{typst:fields}` lists. */
  typst: SchemaNode;
}

/** What the set checks compare across pages and languages. */
export interface PageFacts {
  headings: { level: 1 | 2 | 3; anchor?: string; line: number }[];
  /** Topic links; a same-page `#anchor` names the page's own topic. */
  links: { topic: string; anchor?: string; line: number }[];
  /**
   * The placeholders in order, such as `ui:start.newPlan`, `shortcut:save`, `shortcuts:calendar` and `typst:fields`,
   * each with its line.
   */
  placeholders: { value: string; line: number }[];
}

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SPDX = /^<!--\n(SPDX-[A-Za-z-]+: .*\n)+-->\n?$/;
// The licence line of a help page, which REUSE must not read as this file's own.
// REUSE-IgnoreStart
const LICENCE = "SPDX-License-Identifier: CC-BY-4.0\n";
// REUSE-IgnoreEnd
const PLACEHOLDER = /\{(#|[a-z]+:)[^}]*\}/g;
// A `{ui:` or `{shortcut:` in another case or with spaces, which PLACEHOLDER doesn't take.
const WRONG_SHAPE = /\{\s*(ui|shortcuts?)\s*:([^}]*)\}?/gi;
const HEADING_ANCHOR = /\s*\{#([^}]*)\}\s*$/;
const SHORTCUTS = /^\{shortcuts:([^}]*)\}$/;
const TYPST = /^\{typst:([^}]*)\}$/;
const TOPIC_LINK = /^([a-z0-9]+(?:-[a-z0-9]+)*)?(?:#([a-z0-9]+(?:-[a-z0-9]+)*))?$/;
// The literal element of intl-messageformat's message AST (`TYPE.literal` of @formatjs/icu-messageformat-parser).
const LITERAL = 0;

const parser = new MarkdownIt("default", { html: true, linkify: false, typographer: false });

/** The source line of a block token, counted from 1. */
function lineOf(token: Token | undefined): number {
  return (token?.map?.[0] ?? 0) + 1;
}

/** Appends text, joined to a text node before it. */
function pushText(out: Inline[], text: string): void {
  if (text === "") return;
  const last = out.at(-1);
  if (last?.kind === "text") last.text += text;
  else out.push({ kind: "text", text });
}

class Converter {
  readonly errors: string[] = [];
  readonly facts: PageFacts = { headings: [], links: [], placeholders: [] };
  title: string | undefined;
  #titled = false;
  #seenBlock = false;
  #i: number;
  /** The source line of the inline token being converted, advanced by its line breaks. */
  #line = 1;
  /** The source of the inline token being converted, and how far its code spans have been found in it. */
  #source = "";
  #sourceAt = 0;

  readonly path: string;
  readonly id: string;
  readonly context: ConvertContext;
  readonly tokens: Token[];

  constructor(path: string, id: string, context: ConvertContext, tokens: Token[], start: number) {
    this.path = path;
    this.id = id;
    this.context = context;
    this.tokens = tokens;
    this.#i = start;
  }

  error(line: number, what: string): void {
    this.errors.push(`${this.path}:${String(line)}: ${what}.`);
  }

  /** The page's blocks up to the end, or the blocks up to a token of type `until`, which is consumed. */
  blocks(until?: string, list?: { loose: boolean }): Block[] {
    const out: Block[] = [];
    const top = until === undefined;
    while (this.#i < this.tokens.length) {
      const token = this.tokens[this.#i]!;
      if (token.type === until) {
        this.#i++;
        return out;
      }
      const index = this.#i;
      const block = this.block(token, top, list);
      if (block !== undefined) out.push(block);
      // A refused HTML comment as the first block is one error, raw HTML, and not also a block before the title.
      const firstComment = index === 0 && token.type === "html_block" && token.content.startsWith("<!--");
      if (top && !firstComment && !(token.type === "heading_open" && token.tag === "h1")) this.#seenBlock = true;
    }
    return out;
  }

  block(token: Token, top: boolean, list: { loose: boolean } | undefined): Block | undefined {
    const line = lineOf(token);
    switch (token.type) {
      case "heading_open":
        return this.heading(token, top);
      case "paragraph_open": {
        if (list !== undefined && !token.hidden) list.loose = true;
        const inline = this.tokens[this.#i + 1]!;
        this.#i += 3;
        const alone = inline.children?.length === 1 && inline.children[0]?.type === "text" ? inline.content.trim() : "";
        const typst = TYPST.exec(alone);
        if (typst !== null) return this.typstFields(typst[1]!, line, top);
        const only = SHORTCUTS.exec(alone);
        if (only !== null) {
          const group = only[1]!;
          this.facts.placeholders.push({ value: `shortcuts:${group}`, line });
          if (this.context.groups.has(group)) return { kind: "shortcuts", group };
          this.error(line, `an unknown shortcut group "${group}"; name a group of the shortcut table`);
          return undefined;
        }
        return { kind: "paragraph", children: this.inline(inline, line) };
      }
      case "bullet_list_open":
      case "ordered_list_open":
        return this.list(token);
      case "table_open":
        return this.table();
      case "fence": {
        this.#i++;
        const language = token.info.trim().split(/\s+/)[0] ?? "";
        const text = token.content.endsWith("\n") ? token.content.slice(0, -1) : token.content;
        return language === "" ? { kind: "code", text } : { kind: "code", text, language };
      }
      case "code_block":
        this.error(line, "an indented code block; write a fenced block with ``` instead");
        break;
      case "html_block":
        this.error(line, "raw HTML, which the help doesn't take; write Markdown, and keep the SPDX comment the page's first block");
        break;
      case "hr":
        this.error(line, "a horizontal rule, which the help doesn't take; start a section with a heading instead");
        break;
      case "blockquote_open":
        this.error(line, "a block quote, which the help doesn't take; write a paragraph instead");
        break;
      default:
        this.error(line, `a "${token.type}" block, which the help doesn't take; keep to the subset of the help Markdown`);
    }
    this.skip();
    return undefined;
  }

  /** The table of `{typst:<value>}` alone in a paragraph outside a list: the Typst data's fields, for the value `fields`. */
  typstFields(value: string, line: number, top: boolean): Block | undefined {
    const { catalog, language, typst } = this.context;
    this.facts.placeholders.push({ value: `typst:${value}`, line });
    if (!top) {
      this.error(line, "a field table inside a list; put {typst:fields} alone in a paragraph outside the list");
      return undefined;
    }
    if (value !== "fields") {
      this.error(line, `an unknown placeholder "{typst:${value}}"; write {typst:fields} for the table of the Typst data's fields`);
      return undefined;
    }
    let lacking: string | undefined;
    // A message that doesn't parse, or takes an argument the table doesn't give, is broken like one that leaves an
    // argument out: the error names it with the page's line rather than end the build with formatjs's stack.
    let broken: string | undefined;
    const t = (key: string, args?: Record<string, unknown>): string => {
      const message = Object.hasOwn(catalog, key) ? catalog[key] : undefined;
      if (message === undefined) {
        lacking ??= key;
        return "";
      }
      try {
        return String(new IntlMessageFormat(message, language).format(args));
      } catch {
        broken ??= key;
        return "";
      }
    };
    const table = fieldsTable(typst, language, t);
    if ("missing" in table) {
      this.error(line, `a field "${table.missing}" of the Typst data without a description in "${language}"; add it to the field's descriptions in src/ui/print/typst/schema.ts`);
      return undefined;
    }
    broken ??= "broken" in table ? table.broken : undefined;
    if (lacking !== undefined) {
      this.error(line, `a field table whose text "${lacking}" the ${language} catalog doesn't have; add the key to src/ui/i18n/${language}.json`);
    } else if (broken !== undefined) {
      this.error(line, `a field table whose message "${broken}" in the ${language} catalog doesn't hold each of its arguments exactly once; fix the message in src/ui/i18n/${language}.json`);
    } else if (!("broken" in table)) return { kind: "table", ...table };
    return undefined;
  }

  /** Steps over the token at the cursor, and over everything up to its closing token if it opens one. */
  skip(): void {
    let depth = 0;
    do {
      depth += this.tokens[this.#i]!.nesting;
      this.#i++;
    } while (depth > 0 && this.#i < this.tokens.length);
  }

  heading(token: Token, top: boolean): Block | undefined {
    const line = lineOf(token);
    const level = Number(token.tag.slice(1));
    const inline = this.tokens[this.#i + 1]!;
    if (!top || level > 3) {
      this.skip();
      this.error(line, top ? `a level-${String(level)} heading; use levels 1 to 3` : "a heading inside a list; put it outside the list");
      return undefined;
    }
    this.#i += 3;
    let anchor: string | undefined;
    const last = inline.children?.at(-1);
    const match = last?.type === "text" ? HEADING_ANCHOR.exec(last.content) : null;
    if (last !== undefined && match !== null) {
      last.content = last.content.slice(0, match.index);
      const earlier = this.facts.headings.find((heading) => heading.anchor === match[1]);
      if (!ID.test(match[1]!)) this.error(line, `an anchor "{#${match[1]!}}" that isn't lower case with hyphens; write it as {#lower-case-words}`);
      else if (earlier !== undefined) this.error(line, `an anchor "{#${match[1]!}}" that this page has on line ${String(earlier.line)} too; give each heading its own anchor`);
      else anchor = match[1];
    }
    const children = this.inline(inline, line);
    const depth = level as 1 | 2 | 3;
    this.facts.headings.push(anchor === undefined ? { level: depth, line } : { level: depth, anchor, line });
    if (depth !== 1) return anchor === undefined ? { kind: "heading", level: depth, children } : { kind: "heading", level: depth, anchor, children };
    if (this.#titled) this.error(line, "a second level-1 heading; a page has one title, so make this a level-2 heading");
    else if (this.#seenBlock) this.error(line, "a title after other text; start the page with its level-1 heading");
    else if (anchor !== undefined || !children.every((child) => child.kind === "text")) {
      this.error(line, "a title with markup, a placeholder or an anchor; write the level-1 heading as plain text");
    } else this.title = children.map((child) => child.text).join("");
    this.#titled = true;
    return undefined;
  }

  list(token: Token): Block {
    const ordered = token.type === "ordered_list_open";
    const start = ordered ? Number(token.attrGet("start") ?? "1") : 1;
    const spacing = { loose: false };
    const items: Block[][] = [];
    this.#i++;
    while (this.tokens[this.#i]?.type === "list_item_open") {
      this.#i++;
      items.push(this.blocks("list_item_close", spacing));
    }
    this.#i++; // the list's closing token
    return { kind: "list", ordered, start, tight: !spacing.loose, items };
  }

  table(): Block {
    const head: Inline[][] = [];
    const rows: Inline[][][] = [];
    let inHead = false;
    let rowLine = 1;
    let row: Inline[][] = [];
    for (this.#i++; this.#i < this.tokens.length && this.tokens[this.#i]!.type !== "table_close"; this.#i++) {
      const token = this.tokens[this.#i]!;
      if (token.type === "thead_open") inHead = true;
      else if (token.type === "thead_close") inHead = false;
      else if (token.type === "tr_open") {
        row = [];
        rowLine = lineOf(token);
      } else if (token.type === "tr_close") {
        if (inHead) head.push(...row);
        else rows.push(row);
      } else if (token.type === "inline") row.push(this.inline(token, token.map === null ? rowLine : lineOf(token)));
    }
    this.#i++;
    return { kind: "table", head, rows };
  }

  /** The inline nodes of an inline token whose text starts on the given line. */
  inline(token: Token, line: number): Inline[] {
    this.#line = line;
    this.#source = token.content;
    this.#sourceAt = 0;
    const children = token.children ?? [];
    const cursor = { i: 0 };
    return this.inlines(children, cursor);
  }

  inlines(children: Token[], cursor: { i: number }, until?: string): Inline[] {
    const out: Inline[] = [];
    while (cursor.i < children.length) {
      const child = children[cursor.i]!;
      cursor.i++;
      if (child.type === until) return out;
      switch (child.type) {
        case "text":
          this.text(child.content, out);
          break;
        case "softbreak":
          pushText(out, " ");
          this.#line++;
          break;
        case "hardbreak":
          this.error(this.#line, "a hard line break, which the help doesn't take; start a new paragraph or a list instead");
          pushText(out, " ");
          this.#line++;
          break;
        case "strong_open":
          out.push({ kind: "strong", children: this.inlines(children, cursor, "strong_close") });
          break;
        case "em_open":
          out.push({ kind: "em", children: this.inlines(children, cursor, "em_close") });
          break;
        case "code_inline":
          out.push({ kind: "codeSpan", text: child.content });
          this.#line += this.codeSpanBreaks(child.markup);
          break;
        case "link_open": {
          const line = this.#line;
          this.link(child, this.inlines(children, cursor, "link_close"), out, line);
          break;
        }
        case "image":
          this.error(this.#line, "an image, which the help doesn't take; describe it in words instead");
          break;
        case "html_inline":
          this.error(this.#line, "raw HTML, which the help doesn't take; write Markdown instead");
          break;
        case "s_open":
          this.error(this.#line, "strikethrough, which the help doesn't take; leave the text out instead");
          out.push(...this.inlines(children, cursor, "s_close"));
          break;
        default:
          this.error(this.#line, `"${child.type}" text, which the help doesn't take; keep to the subset of the help Markdown`);
      }
    }
    return out;
  }

  /**
   * The line breaks inside the next code span of the source, whose content markdown-it gives with spaces for them.
   * The span opens with a run of exactly `markup`'s backticks that no backslash escapes, and closes with the next run
   * of that length, where a backslash is literal.
   */
  codeSpanBreaks(markup: string): number {
    const run = `\`{${String(markup.length)}}(?!\`)`;
    const open = new RegExp(`(?<![\\\\\`])${run}`, "g");
    const close = new RegExp(`(?<!\`)${run}`, "g");
    open.lastIndex = this.#sourceAt;
    const start = open.exec(this.#source);
    if (start === null) return 0;
    close.lastIndex = start.index + markup.length;
    const end = close.exec(this.#source);
    if (end === null) return 0;
    this.#sourceAt = end.index + markup.length;
    return this.#source.slice(start.index, end.index).split("\n").length - 1;
  }

  /** A link whose text starts on the given line. */
  link(token: Token, children: Inline[], out: Inline[], line: number): void {
    const href = token.attrGet("href") ?? "";
    if (href.startsWith("https:") && this.context.external.has(href)) {
      out.push({ kind: "external", href, children });
      return;
    }
    const match = TOPIC_LINK.exec(href);
    if (match !== null && href !== "") {
      const topic = match[1] ?? this.id;
      const anchor = match[2];
      if (anchor === undefined) {
        this.facts.links.push({ topic, line });
        out.push({ kind: "link", topic, children });
      } else {
        this.facts.links.push({ topic, anchor, line });
        out.push({ kind: "link", topic, anchor, children });
      }
      return;
    }
    this.error(line, `a link to "${href}"; link by topic ID, as in [text](privacy) or [text](privacy#anchor), or add the URL to the allowlist`);
    out.push(...children);
  }

  /** Text with its placeholders resolved. */
  text(text: string, out: Inline[]): void {
    let from = 0;
    for (const match of text.matchAll(PLACEHOLDER)) {
      this.wrongShapes(text.slice(from, match.index));
      pushText(out, text.slice(from, match.index));
      from = match.index + match[0].length;
      const node = this.placeholder(match[1]!, match[0].slice(1 + match[1]!.length, -1));
      if (node !== undefined) out.push(node);
    }
    this.wrongShapes(text.slice(from));
    pushText(out, text.slice(from));
  }

  /** An error for each `{ui:` or `{shortcut:` in text that isn't a placeholder. */
  wrongShapes(text: string): void {
    for (const match of text.matchAll(WRONG_SHAPE)) {
      const right = `{${match[1]!.toLowerCase()}:${match[2]!.trim()}}`;
      this.error(this.#line, `a placeholder in the wrong shape, "${match[0]}"; write it as ${right}, in lower case without spaces`);
    }
  }

  placeholder(prefix: string, value: string): Inline | undefined {
    const { catalog, language, actions } = this.context;
    if (prefix === "ui:") {
      this.facts.placeholders.push({ value: `ui:${value}`, line: this.#line });
      const message = Object.hasOwn(catalog, value) ? catalog[value] : undefined;
      if (message === undefined) {
        this.error(this.#line, `a label "${value}" that the ${language} catalog doesn't have; name a key of src/ui/i18n/${language}.json`);
        return undefined;
      }
      try {
        const format = new IntlMessageFormat(message, language);
        if (format.getAst().every((element) => Number(element.type) === LITERAL)) return { kind: "ui", text: String(format.format()) };
      } catch {
        // An invalid message is refused like one with arguments; the catalog check names the fault.
      }
      this.error(this.#line, `a label "${value}" whose ${language} message takes arguments; name a label of plain text`);
      return undefined;
    }
    if (prefix === "shortcut:") {
      this.facts.placeholders.push({ value: `shortcut:${value}`, line: this.#line });
      if (actions.has(value)) return { kind: "key", action: value };
      this.error(this.#line, `an unknown shortcut action "${value}"; name an action of the shortcut table`);
      return undefined;
    }
    if (prefix === "shortcuts:") {
      this.facts.placeholders.push({ value: `shortcuts:${value}`, line: this.#line });
      this.error(this.#line, `a shortcut overview "{shortcuts:${value}}" inside text; put it alone in a paragraph`);
      return undefined;
    }
    if (prefix === "typst:") {
      this.facts.placeholders.push({ value: `typst:${value}`, line: this.#line });
      this.error(this.#line, `a field table "{typst:${value}}" inside text; put {typst:fields} alone in a paragraph`);
      return undefined;
    }
    if (prefix === "#") this.error(this.#line, `an anchor "{#${value}}" outside a heading's end; put the anchor at the end of a level-2 or level-3 heading`);
    else this.error(this.#line, `an unknown placeholder "{${prefix}${value}}"; write {ui:<key>}, {shortcut:<action>}, {shortcuts:<group>} or {typst:fields}`);
    return undefined;
  }
}

/** Converts one help page. The topic comes only with no errors; the facts come always. */
export function convertPage(page: PageSource, context: ConvertContext): { topic?: HelpTopic; facts: PageFacts; errors: string[] } {
  const path = PAGE.exec(page.path);
  if (path === null || path[1] !== context.language) {
    return {
      facts: { headings: [], links: [], placeholders: [] },
      errors: [
        `${page.path}:1: a help page outside ${USER_DOCS}/${context.language}/<quadrant>/<topic>.md; put it in tutorials, howto, reference or explanation, named in lower case with hyphens.`,
      ],
    };
  }
  const quadrant = path[2] as Quadrant;
  const id = path[3]!;
  const text = page.text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const tokens = parser.parse(text, {});
  const first = tokens[0];
  const spdx = first?.type === "html_block" && SPDX.test(first.content) && first.content.includes(LICENCE);
  const converter = new Converter(page.path, id, context, tokens, spdx ? 1 : 0);
  const body = converter.blocks();
  if (converter.facts.headings.every((heading) => heading.level !== 1)) {
    converter.error(1, "a page without a title; start it with one level-1 heading, \"# Title\"");
  }
  const { errors, facts, title } = converter;
  if (errors.length > 0 || title === undefined) return { facts, errors };
  return { topic: { id, quadrant, title, body }, facts, errors };
}
