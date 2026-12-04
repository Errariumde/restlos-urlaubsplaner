// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The field table of `{typst:fields}`: one row per field of the Typst data's schema, in the page's language
// (docs/dev/en/reference/help.md, "Placeholders"). The print schema stays free of the help tree.

import type { Inline } from "../../../src/ui/help/tree.ts";
import type { SchemaNode } from "../../../src/ui/print/typst/schema.ts";

/** Formats a catalog message of the page's language. */
export type Translate = (key: string, args?: Record<string, unknown>) => string;

// The first of the characters that stand for a message's arguments while it is formatted, so that the text can be
// split there and an argument become code spans. Characters of the Private Use Area, which no catalog message holds.
const SENTINEL = 0xe000;
const CODE = /`([^`]+)`/g;

/** Appends text, joined to a text node before it. */
function pushText(out: Inline[], text: string): void {
  if (text === "") return;
  const last = out.at(-1);
  if (last?.kind === "text") last.text += text;
  else out.push({ kind: "text", text });
}

/** A description's text, with each `…` a code span, as the schema writes field names and values. */
function described(text: string, out: Inline[]): void {
  let from = 0;
  for (const match of text.matchAll(CODE)) {
    pushText(out, text.slice(from, match.index));
    out.push({ kind: "codeSpan", text: match[1]! });
    from = match.index + match[0].length;
  }
  pushText(out, text.slice(from));
}

const typeOf = (field: SchemaNode): string => `${field.type}${field.item ? `[${field.item.type}]` : ""}${field.nullable ? " | null" : ""}`;

/** The fields below `schema` in the reference page's order: an object's fields, then a list's or a map's item. */
function fieldsOf(schema: SchemaNode, all: SchemaNode[]): void {
  if (schema.path !== "") all.push(schema);
  for (const field of schema.fields ?? []) fieldsOf(field, all);
  if (schema.item) fieldsOf(schema.item, all);
}

/** A message's arguments by name, each as the inline nodes it stands for. */
type Arguments = Readonly<Record<string, Inline[]>>;

/**
 * Formats a message through `format` with each argument as a sentinel, then splits the text there, so an argument's nodes
 * stand where the message puts it. False, with nothing added to `out`, when the message doesn't hold each argument
 * exactly once.
 */
function withCode(format: (args: Record<string, unknown>) => string, args: Arguments, out: Inline[]): boolean {
  const names = Object.keys(args);
  const sentinels = names.map((_, index) => String.fromCodePoint(SENTINEL + index));
  const text = format(Object.fromEntries(names.map((name, index) => [name, sentinels[index]])));
  const pieces = text.split(new RegExp(`([${sentinels.join("")}])`, "u"));
  const found = pieces.filter((piece) => sentinels.includes(piece));
  if (found.length !== names.length || new Set(found).size !== names.length) return false;
  for (const piece of pieces) {
    const index = sentinels.indexOf(piece);
    const nodes = index < 0 ? [{ kind: "text", text: piece } as const] : args[names[index]!]!;
    for (const node of nodes) {
      if (node.kind === "text") pushText(out, node.text);
      else out.push(node);
    }
  }
  return true;
}

/** The values as a list of the page's language, each value a code span and the list's words text. */
function valueList(format: Intl.ListFormat, values: readonly (string | number)[]): Inline[] {
  return format.formatToParts(values.map(String)).map((part): Inline => (part.type === "element" ? { kind: "codeSpan", text: part.value } : { kind: "text", text: part.value }));
}

/**
 * The table of every field below `schema`: its path, its type and its description in `language`, with the values
 * it takes and the sibling it depends on. So that the build fails rather than show an empty or wrong cell,
 * `missing` is the path of the first field without a description in `language`, or with an empty one, and `broken`
 * the key of a message that doesn't hold each of its arguments exactly once.
 */
export function fieldsTable(schema: SchemaNode, language: string, t: Translate): { head: Inline[][]; rows: Inline[][][] } | { missing: string } | { broken: string } {
  const fields: SchemaNode[] = [];
  fieldsOf(schema, fields);
  const lacking = fields.find((field) => !Object.hasOwn(field.description, language) || field.description[language] === "");
  if (lacking !== undefined) return { missing: lacking.path };
  const and = new Intl.ListFormat(language, { type: "conjunction" });
  const or = new Intl.ListFormat(language, { type: "disjunction" });
  const rows: Inline[][][] = [];
  for (const field of fields) {
    const description: Inline[] = [];
    described(field.description[language]!, description);
    if (field.values !== undefined) {
      pushText(description, " ");
      if (!withCode((args) => t("help.typst.values", args), { values: valueList(and, field.values) }, description)) return { broken: "help.typst.values" };
    }
    if (field.only !== undefined) {
      pushText(description, " ");
      const args = { field: [{ kind: "codeSpan", text: field.only.field } as const], values: valueList(or, field.only.values) };
      if (!withCode((parts) => t("help.typst.only", parts), args, description)) return { broken: "help.typst.only" };
    }
    rows.push([[{ kind: "codeSpan", text: field.path }], [{ kind: "codeSpan", text: typeOf(field) }], description]);
  }
  const head = [t("help.typst.path"), t("help.typst.type"), t("help.typst.description")].map((text): Inline[] => [{ kind: "text", text }]);
  return { head, rows };
}
