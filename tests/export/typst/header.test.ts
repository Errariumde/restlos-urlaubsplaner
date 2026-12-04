// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fileHeader, safeTemplateName, templateHeader } from "../../../src/export/typst/header";

const anyName = fc.oneof(
  fc.string({ unit: "binary", maxLength: 80 }),
  fc.array(fc.integer({ min: 0, max: 0xffff }), { maxLength: 80 }).map((units) => String.fromCharCode(...units)),
  fc.constantFrom("a\nb", "a\r\nb", "x\u2028y", "*/ //", "Urlaub ½ 2027", "\u202eabc", "é"),
);

const TEMPLATE = `#import "restlos.typ": *
// restlos-template: api=1 typst=0.14 sheet=overview name=Leave overview
#let sheet(data: none, body) = body
`;

describe("safeTemplateName", () => {
  it.each<[string, string]>([
    ["Leave overview", "Leave overview"],
    ["Urlaubsübersicht (A4) 2027!", "Urlaubsübersicht A4 2027"],
    ["a\nb\r\nc", "abc"],
    ["fiche_congés-v2.1", "fiche_congés-v2.1"],
    ["\u202edrow", "drow"],
    ["é", "é"],
    ["😀", ""],
  ])("makes %j into %j", (name, safe) => {
    expect(safeTemplateName(name)).toBe(safe);
  });

  it("keeps only letters, decimal digits, space, dot, underscore and hyphen, and is idempotent", () => {
    fc.assert(
      fc.property(anyName, (name) => {
        const safe = safeTemplateName(name);
        expect(safe).toMatch(/^[\p{L}\p{Nd} ._-]*$/u);
        expect(safeTemplateName(safe)).toBe(safe);
      }),
      { seed: 20261127, numRuns: 500 },
    );
  });
});

describe("fileHeader", () => {
  it("writes the file's header with the safe name", () => {
    expect(fileHeader({ api: 1, typst: "0.14", sheet: "band", name: "Year band\n#evil" })).toBe("// restlos-file: api=1 typst=0.14 sheet=band name=Year bandevil");
  });

  it("gives one line of allowed characters for any name", () => {
    fc.assert(
      fc.property(anyName, fc.constantFrom("overview", "band", "tiles"), (name, sheet) => {
        const header = fileHeader({ api: 1, typst: "0.14", sheet, name });
        expect(header).not.toMatch(/[\n\r\u0085\u2028\u2029]/u);
        expect(header).toMatch(/^\/\/ restlos-file: api=1 typst=0\.14 sheet=(overview|band|tiles) name=[\p{L}\p{Nd} ._-]*$/u);
      }),
      { seed: 20261127, numRuns: 500 },
    );
  });
});

describe("templateHeader", () => {
  it("reads the header on a template's second line", () => {
    expect(templateHeader(TEMPLATE)).toEqual({ api: 1, typst: "0.14", sheet: "overview", name: "Leave overview" });
    expect(templateHeader(TEMPLATE.replaceAll("\n", "\r\n"))).toEqual({ api: 1, typst: "0.14", sheet: "overview", name: "Leave overview" });
    expect(templateHeader(TEMPLATE.replace("api=1 typst=0.14 sheet=overview", "api=2 typst=0.14.2 sheet=tiles"))).toEqual({ api: 2, typst: "0.14.2", sheet: "tiles", name: "Leave overview" });
  });

  it.each<[string, string]>([
    ["no header", '#import "restlos.typ": *\n#let sheet(data: none, body) = body\n'],
    ["the header on line 1", TEMPLATE.split("\n").slice(1).join("\n")],
    ["a file's header", TEMPLATE.replace("restlos-template:", "restlos-file:")],
    ["an unknown sheet", TEMPLATE.replace("sheet=overview", "sheet=letter")],
    ["no api", TEMPLATE.replace("api=1 ", "")],
    ["an api that isn't a number", TEMPLATE.replace("api=1", "api=x")],
    ["an api of 0", TEMPLATE.replace("api=1", "api=0")],
    ["a Typst version without a minor", TEMPLATE.replace("typst=0.14", "typst=1")],
    ["the fields in another order", TEMPLATE.replace("api=1 typst=0.14", "typst=0.14 api=1")],
    ["no name", TEMPLATE.replace(" name=Leave overview", "")],
    ["a name with nothing safe in it", TEMPLATE.replace("name=Leave overview", "name=😀")],
    ["a name with a character that isn't safe", TEMPLATE.replace("name=Leave overview", "name=Leave/overview")],
    ["an empty text", ""],
  ])("rejects %s", (_, text) => {
    expect(templateHeader(text)).toBeUndefined();
  });
});
