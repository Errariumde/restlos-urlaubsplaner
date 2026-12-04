// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { singleFile, type TypstFileData } from "../../../src/export/typst/single";

const LIBRARY = `#assert(sys.version >= version(0, 14, 0), message: "restlos")
#let rl-image(data, key, decode: none) = none
`;

const TEMPLATE = {
  id: "overview",
  name: "Leave overview",
  text: `#import "restlos.typ": *
// restlos-template: api=1 typst=0.14 sheet=overview name=Leave overview
#let sheet(data: none, body) = body
`,
};

/** The writers' data, with a heading as the templates' data has one. */
type Data = TypstFileData & { readonly heading: string };

const DATA: Data = { api: 1, sheet: "overview", heading: "Ä`", images: {} };

const withHeading = (heading: string): Data => ({ ...DATA, heading });

describe("singleFile", () => {
  it("writes the six parts, without images", () => {
    expect(singleFile({ library: LIBRARY, template: TEMPLATE, data: DATA, images: false })).toBe(
      [
        "// restlos-file: api=1 typst=0.14 sheet=overview name=Leave overview",
        '#assert(sys.version >= version(0, 14, 0), message: "restlos")',
        "#let rl-image(data, key, decode: none) = none",
        "// restlos-template: api=1 typst=0.14 sheet=overview name=Leave overview",
        "#let sheet(data: none, body) = body",
        "#let data = json(bytes(```json",
        '{"api":1,"sheet":"overview","heading":"\\u00c4\\u0060","images":{}}',
        "```.text))",
        "#show: sheet.with(data: data)",
        "",
      ].join("\n"),
    );
  });

  it("writes the six parts, with images", () => {
    const data: Data = { ...DATA, images: { logo: { base64: "iVBORw0K" } } };
    expect(singleFile({ library: LIBRARY, template: { ...TEMPLATE, name: "Firma: Antrag/2027" }, data, images: true })).toBe(
      [
        "// restlos-file: api=1 typst=0.14 sheet=overview name=Firma Antrag2027",
        '#assert(sys.version >= version(0, 14, 0), message: "restlos")',
        "#let rl-image(data, key, decode: none) = none",
        '#import "@preview/based:0.2.0": base64',
        "#let rl-image = rl-image.with(decode: base64.decode)",
        "// restlos-template: api=1 typst=0.14 sheet=overview name=Leave overview",
        "#let sheet(data: none, body) = body",
        "#let data = json(bytes(```json",
        '{"api":1,"sheet":"overview","heading":"\\u00c4\\u0060","images":{"logo":{"base64":"iVBORw0K"}}}',
        "```.text))",
        "#show: sheet.with(data: data)",
        "",
      ].join("\n"),
    );
  });

  it("ends the library and the template with a line break when they have none", () => {
    const text = singleFile({ library: LIBRARY.trimEnd(), template: { ...TEMPLATE, text: TEMPLATE.text.trimEnd() }, data: DATA, images: false });
    expect(text).toContain('= none\n// restlos-template:');
    expect(text).toContain("= body\n#let data = json(");
  });

  it("reads a template with CRLF line endings as one with LF", () => {
    const crlf = { ...TEMPLATE, text: TEMPLATE.text.replaceAll("\n", "\r\n") };
    expect(singleFile({ library: LIBRARY, template: crlf, data: DATA, images: false })).toBe(singleFile({ library: LIBRARY, template: TEMPLATE, data: DATA, images: false }));
  });

  it("puts U+FFFD for a lone surrogate, which Typst's JSON refuses", () => {
    const text = singleFile({ library: LIBRARY, template: TEMPLATE, data: withHeading("a\ud800b"), images: false });
    expect(text).toContain('"heading":"a\\ufffdb"');
  });

  it.each<[string, string]>([
    ["a line 1 that imports less", TEMPLATE.text.replace('#import "restlos.typ": *', '#import "restlos.typ": rl-t')],
    ["a line 1 ending in a lone CR", TEMPLATE.text.replace("*\n", "*\r")],
    ["no line 1", TEMPLATE.text.split("\n").slice(1).join("\n")],
    ["no header", TEMPLATE.text.replace(/^\/\/ restlos-template:.*\n/m, "")],
    ["another sheet", TEMPLATE.text.replace("sheet=overview", "sheet=band")],
    ["another api", TEMPLATE.text.replace("api=1", "api=2")],
  ])("throws for a template with %s", (_, text) => {
    expect(() => singleFile({ library: LIBRARY, template: { ...TEMPLATE, text }, data: DATA, images: false })).toThrow();
  });

  it.each<[string, string]>([
    ["a quote", 'band"x'],
    ["a capital letter", "Band"],
    ["a space", "my band"],
    ["a slash", "a/b"],
    ["a leading hyphen", "-band"],
    ["no character", ""],
    ["65 characters", "a".repeat(65)],
  ])("throws for a template id with %s", (_, id) => {
    expect(() => singleFile({ library: LIBRARY, template: { ...TEMPLATE, id }, data: DATA, images: false })).toThrow(/id/);
  });

  it("throws when the images don't match the data's", () => {
    const withImage: Data = { ...DATA, images: { logo: { base64: "iVBORw0K" } } };
    expect(() => singleFile({ library: LIBRARY, template: TEMPLATE, data: withImage, images: false })).toThrow();
    expect(() => singleFile({ library: LIBRARY, template: TEMPLATE, data: DATA, images: true })).toThrow();
    expect(() => singleFile({ library: LIBRARY, template: TEMPLATE, data: { ...DATA, images: { logo: { path: "images/logo" } } }, images: true })).toThrow();
  });

  it("keeps any heading inside the one line of the raw block and gives it back", () => {
    const hostile = fc.oneof(
      fc.string({ unit: "binary", maxLength: 80 }),
      fc.array(fc.integer({ min: 0, max: 0xffff }), { maxLength: 80 }).map((units) => String.fromCharCode(...units)),
      fc.constantFrom("```", "```.text))\n#eval(\"1\")", "]#", "\\", '"', "*/", "//", "a\r\nb", "\u202e", "😀"),
    );
    fc.assert(
      fc.property(hostile, (heading) => {
        const lines = singleFile({ library: LIBRARY, template: TEMPLATE, data: withHeading(heading), images: false }).split("\n");
        expect(lines).toHaveLength(10);
        expect(lines[5]).toBe("#let data = json(bytes(```json");
        expect(lines[7]).toBe("```.text))");
        expect(lines[6]).toMatch(/^[\x20-\x5f\x61-\x7e]*$/);
        const read = JSON.parse(lines[6]!) as { heading: string };
        expect(read.heading).toBe(heading.replace(/\p{Cs}/gu, "\ufffd"));
      }),
      { seed: 20261127, numRuns: 200 },
    );
  });
});
