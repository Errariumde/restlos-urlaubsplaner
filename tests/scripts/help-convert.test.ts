// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { convertPage, type ConvertContext } from "../../scripts/build/help/convert.ts";
import type { Inline } from "../../src/ui/help/tree.ts";
import de from "../../src/ui/i18n/de.json";
import en from "../../src/ui/i18n/en.json";
import { TYPST_SCHEMA, type SchemaNode } from "../../src/ui/print/typst/schema.ts";

const PATH = "docs/user/en/reference/x.md";
// The header of a help page, which REUSE must not read as this file's own.
// REUSE-IgnoreStart
const SPDX = "<!--\nSPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors\nSPDX-License-Identifier: CC-BY-4.0\n-->\n";
// REUSE-IgnoreEnd

// A context that has no way to read a file: the converter sees only the page's text.
const CONTEXT: ConvertContext = {
  language: "en",
  catalog: {
    "a.label": "Neuer Plan",
    "a.quote": "Kalender''s",
    "a.arg": "{n} Tage",
    "a.plural": "{n, plural, one {# Tag} other {# Tage}}",
  },
  actions: new Set(["save"]),
  groups: new Set(["calendar"]),
  external: new Set(["https://typst.app/"]),
  typst: TYPST_SCHEMA,
};

/** The page's lines after the SPDX comment and a title, converted. */
function convert(...lines: string[]): ReturnType<typeof convertPage> {
  return convertPage({ path: PATH, text: `${SPDX}\n# Title\n\n${lines.join("\n")}\n` }, CONTEXT);
}

/** The errors of a page with the given lines, which start on line 8 (after the comment, the title and a blank line). */
function errors(...lines: string[]): string[] {
  return convert(...lines).errors;
}

/** An error at the given line of the test page. */
function at(line: number): unknown {
  return expect.stringMatching(new RegExp(`^docs/user/en/reference/x\\.md:${String(line)}: \\S`));
}

const text = (value: string) => ({ kind: "text", text: value }) as const;
const code = (value: string) => ({ kind: "codeSpan", text: value }) as const;

describe("convertPage", () => {
  it("drops the SPDX comment and takes the title from the level-1 heading", () => {
    const expected = {
      id: "x",
      quadrant: "reference",
      title: "Title",
      body: [{ kind: "paragraph", children: [text("Text.")] }],
    };
    const source = `${SPDX}\n# Title\n\nText.`;
    for (const variant of [source, source.replaceAll("\n", "\r\n"), `\uFEFF${source}`]) {
      const result = convertPage({ path: PATH, text: variant }, CONTEXT);
      expect(result.errors).toEqual([]);
      expect(result.topic).toEqual(expected);
    }
  });

  it("takes the quadrant and the id from the path, and refuses a path outside the pattern", () => {
    const page = `${SPDX}\n# Title\n\nText.\n`;
    expect(convertPage({ path: "docs/user/en/howto/plan-a-bridge-day.md", text: page }, CONTEXT).topic).toMatchObject({
      id: "plan-a-bridge-day",
      quadrant: "howto",
    });
    for (const path of ["docs/user/en/guides/x.md", "docs/user/de/reference/x.md", "docs/dev/en/reference/x.md", "docs/user/en/reference/X.md"]) {
      const result = convertPage({ path, text: page }, CONTEXT);
      expect(result.errors).toEqual([expect.stringMatching(new RegExp(`^${path.replaceAll(".", "\\.")}:1: \\S`))]);
      expect(result.topic).toBeUndefined();
    }
  });

  it("converts every node kind", () => {
    const result = convert(
      "## Section {#section}",
      "",
      "**strong**, *em* and `code`.",
      "",
      "### Sub {#sub}",
      "",
      "- one",
      "- two",
      "",
      "3. three",
      "",
      "   more",
      "4. four",
      "",
      "| A | B |",
      "| --- | --- |",
      "| a1 | b1 |",
      "| a2 | b2 |",
      "",
      "```typst",
      "#let x = 1",
      "```",
      "",
      "{shortcuts:calendar}",
      "",
      "[t](other), [t](other#a), [t](#own) and [t](https://typst.app/).",
      "",
      "Press {ui:a.label} in {ui:a.quote}",
      "or {shortcut:save}.",
    );
    expect(result.errors).toEqual([]);
    expect(result.topic?.body).toEqual([
      { kind: "heading", level: 2, anchor: "section", children: [text("Section")] },
      {
        kind: "paragraph",
        children: [
          { kind: "strong", children: [text("strong")] },
          text(", "),
          { kind: "em", children: [text("em")] },
          text(" and "),
          { kind: "codeSpan", text: "code" },
          text("."),
        ],
      },
      { kind: "heading", level: 3, anchor: "sub", children: [text("Sub")] },
      {
        kind: "list",
        ordered: false,
        start: 1,
        tight: true,
        items: [[{ kind: "paragraph", children: [text("one")] }], [{ kind: "paragraph", children: [text("two")] }]],
      },
      {
        kind: "list",
        ordered: true,
        start: 3,
        tight: false,
        items: [
          [
            { kind: "paragraph", children: [text("three")] },
            { kind: "paragraph", children: [text("more")] },
          ],
          [{ kind: "paragraph", children: [text("four")] }],
        ],
      },
      {
        kind: "table",
        head: [[text("A")], [text("B")]],
        rows: [
          [[text("a1")], [text("b1")]],
          [[text("a2")], [text("b2")]],
        ],
      },
      { kind: "code", text: "#let x = 1", language: "typst" },
      { kind: "shortcuts", group: "calendar" },
      {
        kind: "paragraph",
        children: [
          { kind: "link", topic: "other", children: [text("t")] },
          text(", "),
          { kind: "link", topic: "other", anchor: "a", children: [text("t")] },
          text(", "),
          { kind: "link", topic: "x", anchor: "own", children: [text("t")] },
          text(" and "),
          { kind: "external", href: "https://typst.app/", children: [text("t")] },
          text("."),
        ],
      },
      {
        kind: "paragraph",
        children: [
          text("Press "),
          { kind: "ui", text: "Neuer Plan" },
          text(" in "),
          { kind: "ui", text: "Kalender's" },
          text(" or "),
          { kind: "key", action: "save" },
          text("."),
        ],
      },
    ]);
    expect(result.facts.placeholders).toEqual([
      { value: "shortcuts:calendar", line: 31 },
      { value: "ui:a.label", line: 35 },
      { value: "ui:a.quote", line: 35 },
      { value: "shortcut:save", line: 36 },
    ]);
    expect(result.facts.headings).toEqual([
      { level: 1, line: 6 },
      { level: 2, anchor: "section", line: 8 },
      { level: 3, anchor: "sub", line: 12 },
    ]);
    expect(result.facts.links).toEqual([
      { topic: "other", line: 33 },
      { topic: "other", anchor: "a", line: 33 },
      { topic: "x", anchor: "own", line: 33 },
    ]);
  });

  it("refuses raw HTML, images, block quotes, rules, strikethrough and hard breaks", () => {
    expect(errors("<div>x</div>")).toEqual([at(8)]);
    expect(errors("Text", "<!-- note -->")).toEqual([at(9)]);
    expect(errors("<!-- note -->")).toEqual([at(8)]);
    expect(errors("Text", "a <br> b")).toEqual([at(9)]);
    expect(errors("![alt](picture.png)")).toEqual([at(8)]);
    expect(errors("> quoted", "> more")).toEqual([at(8)]);
    expect(errors("Text", "", "---")).toEqual([at(10)]);
    expect(errors("Text", "~~gone~~")).toEqual([at(9)]);
    expect(errors("Text  ", "next")).toEqual([at(8)]);
    expect(errors("    indented code")).toEqual([at(8)]);
  });

  it("reports the same lines for a page with CRLF line endings", () => {
    const source = `${SPDX}\n# Title\n\nText\n<div>x</div>\n\n![alt](picture.png)\n`;
    const lf = convertPage({ path: PATH, text: source }, CONTEXT).errors;
    expect(lf).toEqual([at(9), at(11)]);
    expect(convertPage({ path: PATH, text: source.replaceAll("\n", "\r\n") }, CONTEXT).errors).toEqual(lf);
  });

  it("refuses an SPDX comment after the title as raw HTML", () => {
    expect(errors(SPDX.trimEnd())).toEqual([expect.stringMatching(/^docs\/user\/en\/reference\/x\.md:8: raw HTML/)]);
  });

  it("refuses an HTML comment as the first block with one error", () => {
    const page = convertPage({ path: PATH, text: "<!-- note -->\n\n# Title\n\nText.\n" }, CONTEXT);
    expect(page.errors).toEqual([expect.stringMatching(/^docs\/user\/en\/reference\/x\.md:1: raw HTML/)]);
  });

  it("keeps the line inside a paragraph after a code span and for a link that wraps", () => {
    expect(errors("Text `a", "b` and", "![alt](picture.png)")).toEqual([at(10)]);
    expect(errors("Text", "[a", "b](files.md)")).toEqual([at(9)]);
    const result = convert("Text", "[a", "b](other)");
    expect(result.facts.links).toEqual([{ topic: "other", line: 9 }]);
  });

  it("refuses links that are not topic IDs or allowed URLs", () => {
    for (const target of ["../reference/files.md", "files.md", "https://example.org/", "mailto:a@b"]) {
      expect(errors("Text", `[x](${target})`)).toEqual([
        expect.stringMatching(/^docs\/user\/en\/reference\/x\.md:9: .*link by topic ID.*add the URL to the allowlist/),
      ]);
    }
  });

  it("refuses placeholders it can't resolve", () => {
    for (const placeholder of ["{ui:missing}", "{ui:a.arg}", "{ui:a.plural}", "{shortcut:nope}", "{typo:x}", "{#bad id}", "{typst:fields}"]) {
      expect(errors("Text", `See ${placeholder} here.`)).toEqual([at(9)]);
    }
    expect(errors("{shortcuts:nope}")).toEqual([at(8)]);
    expect(errors("Text {shortcuts:calendar}")).toEqual([at(8)]);
    expect(errors("## Heading {#Bad}")).toEqual([at(8)]);
    expect(errors("## Heading {#bad id}")).toEqual([at(8)]);
    expect(errors("## One {#plan}", "", "### Two {#other}", "", "## Three {#plan}")).toEqual([
      expect.stringMatching(/^docs\/user\/en\/reference\/x\.md:12: an anchor "\{#plan\}" that this page has on line 8 too; give each heading its own anchor\.$/),
    ]);
    expect(errors("Text", "See {ui:constructor} here.")).toEqual([expect.stringMatching(/:9: .*catalog doesn't have/)]);
  });

  it("{typst:fields} becomes the schema's table in the page's language", () => {
    const context: ConvertContext = { ...CONTEXT, language: "de", catalog: de };
    const result = convertPage({ path: "docs/user/de/reference/x.md", text: `${SPDX}\n# Titel\n\n{typst:fields}\n` }, context);
    expect(result.errors).toEqual([]);
    expect(result.facts.placeholders).toEqual([{ value: "typst:fields", line: 8 }]);
    const table = result.topic?.body[0];
    if (table?.kind !== "table") throw new Error("no table");
    expect(table.head).toEqual([[text("Pfad")], [text("Typ")], [text("Beschreibung")]]);
    const [path, type, description] = table.rows[0]!;
    expect(path).toEqual([{ kind: "codeSpan", text: "api" }]);
    expect(type).toEqual([{ kind: "codeSpan", text: "integer" }]);
    const plain = (cell: Inline[]): string => cell.map((node) => (node.kind === "text" || node.kind === "codeSpan" ? node.text : "")).join("");
    expect(description).toEqual([text("Die Version der Datenschnittstelle. Werte: "), code("1"), text(".")]);
    expect(plain(description!)).toMatch(/Werte: 1\.$/);
    const rows = new Map(table.rows.map((row) => [plain(row[0]!), row]));
    expect(rows.size).toBe(table.rows.length);
    expect(plain(rows.get("wall.allowance")![1]!)).toBe("object | null");
    expect(plain(rows.get("wall.months")![1]!)).toBe("list[object]");
    expect(rows.get("overview.lines[].from")![2]).toEqual([text("Der erste Tag des Zeitraums. Nur bei "), code("kind"), text(" "), code("leave"), text(" oder "), code("mandatory"), text(".")]);
    expect(rows.get("sheet")![2]).toEqual([text("Das Blatt, für das die Daten sind. Werte: "), code("overview"), text(", "), code("band"), text(" und "), code("tiles"), text(".")]);
  });

  it("refuses {typst:fields} inside text, another {typst:} value and a catalog without the table's texts", () => {
    expect(errors("Text {typst:fields}")).toEqual([at(8)]);
    expect(errors("{typst:other}")).toEqual([at(8)]);
    expect(errors("{typst:fields}")).toEqual([expect.stringMatching(/^docs\/user\/en\/reference\/x\.md:8: .*"help\.typst\.[a-z]+".*en catalog/)]);
  });

  it("refuses {typst:fields} in a list item", () => {
    const context: ConvertContext = { ...CONTEXT, catalog: en };
    const result = convertPage({ path: PATH, text: `${SPDX}\n# Title\n\n- {typst:fields}\n` }, context);
    expect(result.errors).toEqual([expect.stringMatching(/^docs\/user\/en\/reference\/x\.md:8: a field table inside a list/)]);
  });

  it("refuses a table message that doesn't hold each of its arguments once, naming it and the language", () => {
    for (const [key, message] of [
      ["help.typst.only", "Only with {values}."],
      ["help.typst.only", "Only with {field} {field} {values}."],
      ["help.typst.values", "Values."],
    ] as const) {
      const context: ConvertContext = { ...CONTEXT, catalog: { ...en, [key]: message } };
      const result = convertPage({ path: PATH, text: `${SPDX}\n# Title\n\n{typst:fields}\n` }, context);
      expect(result.topic).toBeUndefined();
      expect(result.errors).toEqual([expect.stringMatching(new RegExp(`^docs/user/en/reference/x\\.md:8: .*"${key.replaceAll(".", "\\.")}" in the en catalog`))]);
    }
  });

  it("refuses a table message that doesn't parse or takes an argument the table doesn't give, with the page's line", () => {
    for (const [key, message] of [
      ["help.typst.only", "Only with {field} {values."],
      ["help.typst.values", "Values: {values} {extra}."],
      ["help.typst.path", "Path {"],
    ] as const) {
      const context: ConvertContext = { ...CONTEXT, catalog: { ...en, [key]: message } };
      const result = convertPage({ path: PATH, text: `${SPDX}\n# Title\n\n{typst:fields}\n` }, context);
      expect(result.topic).toBeUndefined();
      expect(result.errors).toEqual([expect.stringMatching(new RegExp(`^docs/user/en/reference/x\\.md:8: .*"${key.replaceAll(".", "\\.")}" in the en catalog.*fix the message in src/ui/i18n/en\\.json`))]);
    }
  });

  it("a field without a description in the page's language fails", () => {
    const field: SchemaNode = { path: "a.b", type: "string", description: { en: "B.", de: "B." } };
    const schema: SchemaNode = { path: "", type: "object", description: { en: "", de: "" }, fields: [{ path: "a", type: "object", description: { en: "A.", de: "A.", fr: "A." }, fields: [field] }] };
    const context: ConvertContext = { ...CONTEXT, language: "fr", typst: schema };
    const result = convertPage({ path: "docs/user/fr/reference/x.md", text: `${SPDX}\n# Titre\n\n{typst:fields}\n` }, context);
    expect(result.topic).toBeUndefined();
    expect(result.errors).toEqual([expect.stringMatching(/^docs\/user\/fr\/reference\/x\.md:8: .*"a\.b".*"fr"/)]);
  });

  it("a field with an empty description in the page's language fails", () => {
    const schema: SchemaNode = { path: "", type: "object", description: { en: "", de: "" }, fields: [{ path: "a", type: "string", description: { en: "A.", de: "" } }] };
    const context: ConvertContext = { ...CONTEXT, language: "de", catalog: de, typst: schema };
    const result = convertPage({ path: "docs/user/de/reference/x.md", text: `${SPDX}\n# Titel\n\n{typst:fields}\n` }, context);
    expect(result.topic).toBeUndefined();
    expect(result.errors).toEqual([expect.stringMatching(/^docs\/user\/de\/reference\/x\.md:8: .*"a".*"de"/)]);
  });

  it("refuses placeholders in the wrong shape, naming the right one", () => {
    for (const [found, right] of [
      ["{UI:a.label}", "{ui:a.label}"],
      ["{ ui:a.label }", "{ui:a.label}"],
      ["{Shortcut:help.open}", "{shortcut:help.open}"],
      ["{Shortcuts:calendar}", "{shortcuts:calendar}"],
    ] as const) {
      const result = errors("Text", `See ${found} here.`);
      expect(result).toEqual([at(9)]);
      expect(result[0]).toContain(`"${found}"`);
      expect(result[0]).toContain(right);
    }
    expect(errors("`{UI:x}` and { und }")).toEqual([]);
  });

  it("leaves braces in code and plain prose alone", () => {
    const result = convert("`{ui:a.label}` and { und }", "", "```", "#let x = {1}", "```");
    expect(result.errors).toEqual([]);
    expect(result.topic?.body).toEqual([
      { kind: "paragraph", children: [{ kind: "codeSpan", text: "{ui:a.label}" }, text(" and { und }")] },
      { kind: "code", text: "#let x = {1}" },
    ]);
    expect(result.facts.placeholders).toEqual([]);
  });

  it("wants one level-1 heading, first, of plain text", () => {
    const page = (text: string) => convertPage({ path: PATH, text: `${SPDX}\n${text}\n` }, CONTEXT).errors;
    expect(page("Text.")).toEqual([at(1)]);
    expect(page("# One\n\n# Two")).toEqual([at(8)]);
    expect(page("Text.\n\n# Title")).toEqual([at(8)]);
    expect(page("# A **x** title")).toEqual([at(6)]);
    expect(errors("#### Deep")).toEqual([at(8)]);
  });
});
