// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { LIMITS } from "../../../../src/engine/file/limits.ts";
import { loadTemplate, templateCalls, templateHead } from "../../../../src/ui/print/typst/load.ts";

/** The built-in leave overview, a template with its header. */
const OVERVIEW = readFileSync("templates/typst/overview.typ", "utf8");
const IMPORT = '#import "restlos.typ": *';
const header = (api = 1) => `// restlos-template: api=${String(api)} typst=0.14 sheet=band name=Mein Band`;

describe("loadTemplate", () => {
  it("loads the built-in overview as an overview for Typst 0.14 and later, without calls", () => {
    expect(loadTemplate(OVERVIEW, "overview.typ")).toEqual({ name: "Leave overview", api: 1, typst: ">=0.14", typ: OVERVIEW, sheet: "overview", calls: [] });
  });

  it("strips a byte order mark and turns CRLF into LF", () => {
    expect(loadTemplate(`\uFEFF${OVERVIEW}`, "a.typ")).toMatchObject({ typ: OVERVIEW, sheet: "overview" });
    expect(loadTemplate(OVERVIEW.replaceAll("\n", "\r\n"), "a.typ")).toMatchObject({ typ: OVERVIEW, sheet: "overview" });
    expect(loadTemplate(`\uFEFF${IMPORT}\r\n${header()}\r\n`, "B.TYP")).toEqual({ name: "Mein Band", api: 1, typst: ">=0.14", typ: `${IMPORT}\n${header()}\n`, sheet: "band", calls: [] });
  });

  it("refuses a template for a later data version (api)", () => {
    expect(loadTemplate(`${IMPORT}\n${header(2)}\n`, "a.typ")).toEqual({ refused: "api" });
  });

  it.each([
    ["no first line", `${header()}\n`, "a.typ"],
    ["another first line", `#import "other.typ": *\n${header()}\n`, "a.typ"],
    ["no header", `${IMPORT}\n#let x = 1\n`, "a.typ"],
    ["only the first line", IMPORT, "a.typ"],
    ["an empty file", "", "a.typ"],
    ["a file named x.txt", OVERVIEW, "x.txt"],
    ["binary bytes", "\u0000\u0089PNG\r\n\u001a\n", "x.typ"],
  ])("refuses %s (notTemplate)", (_, text, name) => {
    expect(loadTemplate(text, name)).toEqual({ refused: "notTemplate" });
  });

  it("loads 512 KB and refuses 512 KB and 1 byte (large)", () => {
    const text = `${IMPORT}\n${header()}\n`;
    const at = (bytes: number) => text + "a".repeat(bytes - text.length);
    expect(loadTemplate(at(LIMITS.typBytes), "a.typ")).toMatchObject({ sheet: "band" });
    expect(loadTemplate(at(LIMITS.typBytes + 1), "a.typ")).toEqual({ refused: "large" });
    // Counted in UTF-8 bytes.
    expect(loadTemplate(text + "ä".repeat(LIMITS.typBytes / 2), "a.typ")).toEqual({ refused: "large" });
  });

  it("refuses a header name over 200 code points (name)", () => {
    const named = (name: string) => `${IMPORT}\n// restlos-template: api=1 typst=0.14 sheet=band name=${name}\n`;
    expect(loadTemplate(named("ä".repeat(LIMITS.shortText)), "a.typ")).toMatchObject({ name: "ä".repeat(LIMITS.shortText) });
    expect(loadTemplate(named("ä".repeat(LIMITS.shortText + 1)), "a.typ")).toEqual({ refused: "name" });
  });

  it.each(["Antrag (Team Ost)", "Urlaub 🌴", "A/B", "A\\B", "a:b", "x*y?", "Q&A"])("refuses the header name %j, with a character a header name can't hold (name)", (name) => {
    expect(loadTemplate(`${IMPORT}\n// restlos-template: api=1 typst=0.14 sheet=band name=${name}\n`, "a.typ")).toEqual({ refused: "name" });
  });

  it("loads a header name of letters, digits, spaces, dots, underscores and hyphens", () => {
    expect(loadTemplate(`${IMPORT}\n// restlos-template: api=1 typst=0.14 sheet=band name=Urlaubsantrag Müller_2.0-b\n`, "a.typ")).toMatchObject({ name: "Urlaubsantrag Müller_2.0-b" });
  });

  it("refuses a project's plan.typ, which imports its template.typ beside it (project)", () => {
    const plan = `${IMPORT}\n#import "template-starter.typ": sheet\n#let data = json("data.json")\n#show: sheet.with(data: data)\n`;
    expect(loadTemplate(plan, "plan.typ")).toEqual({ refused: "project" });
    expect(loadTemplate(plan.replaceAll("\n", "\r\n"), "plan.typ")).toEqual({ refused: "project" });
    expect(loadTemplate(`#import "other.typ": *\n#import "template-starter.typ": sheet\n`, "plan.typ")).toEqual({ refused: "notTemplate" });
  });

  it("lists the template's calls", () => {
    expect(loadTemplate(`${IMPORT}\n${header()}\n#image("logo.png")\n`, "a.typ")).toMatchObject({ calls: ["image"] });
  });

  it("never throws", () => {
    fc.assert(
      fc.property(fc.string({ unit: "binary" }), fc.string(), (text, name) => {
        loadTemplate(text, name);
        loadTemplate(`${IMPORT}\n${text}`, `${name}.typ`);
      }),
    );
  });
});

describe("templateHead", () => {
  it("reads the header only after line 1's import of the library, with CRLF as LF", () => {
    expect(templateHead(`${IMPORT}\n${header()}\n`)).toEqual({ api: 1, typst: "0.14", sheet: "band", name: "Mein Band" });
    expect(templateHead(`${IMPORT}\r\n${header()}`)).toMatchObject({ sheet: "band" });
    expect(templateHead(`\uFEFF${IMPORT}\n${header()}`)).toBeUndefined();
    expect(templateHead(`#import "x.typ": *\n${header()}`)).toBeUndefined();
    expect(templateHead(`${IMPORT}\n#let x = 1`)).toBeUndefined();
    expect(templateHead(IMPORT)).toBeUndefined();
  });
});

describe("templateCalls", () => {
  it("lists each call that reads a file once, in the order of its first appearance", () => {
    const typ = '#import "a.typ"\n#include "b.typ"\n#read("c")\n#json("d.json")\n#json(bytes("{}"))\n#image("e.png")\n#csv("f")';
    expect(templateCalls(typ)).toEqual(["import", "include", "read", "json", "image", "csv"]);
    expect(templateCalls(`${typ}\n#image("g.png")\n#yaml("h")\n#toml("i")\n#xml("j")\n#cbor("k")`)).toEqual(["import", "include", "read", "json", "image", "csv", "yaml", "toml", "xml", "cbor"]);
  });

  it("takes line 1's import of the library for no call, but the same import on another line", () => {
    expect(templateCalls(`${IMPORT}\n#let x = 1`)).toEqual([]);
    expect(templateCalls(`${IMPORT}\r\n${IMPORT}`)).toEqual(["import"]);
  });

  it("lists plugin, bibliography, pdf.attach and pdf.embed", () => {
    expect(templateCalls('#plugin("p.wasm")\n#bibliography("b.bib")\n#pdf.attach("a.txt")\n#pdf.embed("e.txt")')).toEqual(["plugin", "bibliography", "pdf.attach", "pdf.embed"]);
    expect(templateCalls("my-plugin(x) + x.pdf.attach(y) + attach(z)")).toEqual([]);
  });

  it("skips calls in line comments and block comments, nested ones too, but not after them", () => {
    expect(templateCalls('#let x = 1 // image("a.png")\n#read("b")')).toEqual(["read"]);
    expect(templateCalls('/* image("a.png")\n  read("b") */ #csv("c")')).toEqual(["csv"]);
    expect(templateCalls('/* outer /* inner */ image("a.png") */ #toml("t")')).toEqual(["toml"]);
    expect(templateCalls('// a line /* that opens no block\n#yaml("y")')).toEqual(["yaml"]);
  });

  it("takes // in a string or a link for no comment", () => {
    expect(templateCalls('#link("https://example.org") #image("a.png")')).toEqual(["image"]);
    expect(templateCalls('#let s = "a // b"; #read("r")')).toEqual(["read"]);
    expect(templateCalls('Siehe https://example.org #xml("x")')).toEqual(["xml"]);
  });

  it("misses a call after a raw span holding // and after a string's line break, which Typst still runs", () => {
    expect(templateCalls('`//` #read("x.txt")')).toEqual([]);
    expect(templateCalls('#let s = "abc\n// " + read("x.txt")')).toEqual([]);
  });

  it("takes code without # for a call too, and a json of bytes for none", () => {
    expect(templateCalls("{\n  let d = json( bytes(x))\n  let i = image(\"x.png\")\n}")).toEqual(["image"]);
  });

  it.each([
    ["the library's rl-image", 'rl-image(data, "logo")'],
    ["another name ending in a call's name", "my_read(x) + reader(x) + x.json(y)"],
    ["a line that is only a comment", '  // #image("x.png")'],
    ["an import word in text", "Wir importieren nichts. import the data"],
  ])("takes %s for no call", (_, typ) => {
    expect(templateCalls(typ)).toEqual([]);
  });
});
