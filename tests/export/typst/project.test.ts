// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { projectFiles, utf8 } from "../../../src/export/typst/project";
import type { TypstFileData } from "../../../src/export/typst/single";
import { zipStore } from "../../../src/export/typst/zip";
import { readZip } from "./zip-reader";

const LIBRARY = "#let rl-t(data, key) = key\n";
const TEMPLATE = {
  id: "band",
  name: "Year band",
  text: '#import "restlos.typ": *\n// restlos-template: api=1 typst=0.14 sheet=band name=Year band\n#let sheet(data: none, body) = body\n',
};
/** The writers' data, with a heading as the templates' data has one. */
type Data = TypstFileData & { readonly heading: string };

const DATA: Data = { api: 1, sheet: "band", heading: "Urlaub `2027` ä\ud800", images: {} };
const README = { name: "README.txt", text: "Steps\n\n1. Unpack.\n2. Watch.\n" } as const;

/** Node's `TextEncoder` and `TextDecoder`, which the project's lib types lack. */
const node = globalThis as unknown as {
  TextEncoder: new () => { encode(text: string): Uint8Array };
  TextDecoder: new (label: string, options: { fatal: boolean }) => { decode(bytes: Uint8Array): string };
};
const decode = (bytes: Uint8Array): string => new node.TextDecoder("utf-8", { fatal: true }).decode(bytes);
const textOf = (files: readonly { name: string; bytes: Uint8Array }[], name: string): string => decode(files.find((file) => file.name === name)!.bytes);

describe("projectFiles", () => {
  it("gives the files in their order", () => {
    const files = projectFiles({ library: LIBRARY, template: TEMPLATE, data: DATA, images: {}, readme: README });
    expect(files.map((file) => file.name)).toEqual(["plan.typ", "template-band.typ", "restlos.typ", "data.json", "README.txt"]);
  });

  it("puts the images after the data, by key, and names them in the data", () => {
    const png = Uint8Array.of(0x89, 0x50, 0x4e, 0x47);
    const files = projectFiles({ library: LIBRARY, template: TEMPLATE, data: DATA, images: { stamp: png, logo: Uint8Array.of(1) }, readme: { name: "LIESMICH.txt", text: "Los" } });
    expect(files.map((file) => file.name)).toEqual(["plan.typ", "template-band.typ", "restlos.typ", "data.json", "images/logo", "images/stamp", "LIESMICH.txt"]);
    expect(files[5]!.bytes).toEqual(png);
    expect((JSON.parse(textOf(files, "data.json")) as TypstFileData).images).toEqual({ logo: { path: "images/logo" }, stamp: { path: "images/stamp" } });
  });

  it("writes plan.typ, the template, the library and the data", () => {
    const files = projectFiles({ library: LIBRARY, template: TEMPLATE, data: DATA, images: {}, readme: README });
    expect(textOf(files, "plan.typ")).toBe('#import "restlos.typ": *\n#import "template-band.typ": sheet\n#let data = json("data.json")\n#show: sheet.with(data: data)\n');
    expect(textOf(files, "template-band.typ")).toBe(TEMPLATE.text);
    expect(textOf(files, "restlos.typ")).toBe(LIBRARY);
    expect(textOf(files, "data.json")).toBe(`${JSON.stringify({ ...DATA, heading: "Urlaub `2027` ä\ufffd" }, null, 2)}\n`);
  });

  it("writes the README with CRLF line endings", () => {
    const files = projectFiles({ library: LIBRARY, template: TEMPLATE, data: DATA, images: {}, readme: { name: "README.txt", text: "a\nb\r\nc\n" } });
    expect(textOf(files, "README.txt")).toBe("a\r\nb\r\nc\r\n");
  });

  it("gives files that zip and read back", () => {
    const files = projectFiles({ library: LIBRARY, template: TEMPLATE, data: DATA, images: { logo: Uint8Array.of(1, 2, 3) }, readme: README });
    expect(readZip(zipStore(files)).map(({ name, bytes }) => ({ name, bytes }))).toEqual(files);
  });

  it.each<[string, string]>([
    ["a line 1 that differs", TEMPLATE.text.replace("*\n", "rl-t\n")],
    ["another sheet", TEMPLATE.text.replace("sheet=band", "sheet=tiles")],
  ])("throws for a template with %s", (_, text) => {
    expect(() => projectFiles({ library: LIBRARY, template: { ...TEMPLATE, text }, data: DATA, images: {}, readme: README })).toThrow();
  });
});

describe("utf8", () => {
  it("encodes as TextEncoder does, with U+FFFD for a lone surrogate", () => {
    for (const text of ["", "abc", "ä½€", "😀x", "a\ud800b", "\udc00", "\ud83d"]) expect(utf8(text)).toEqual(new node.TextEncoder().encode(text));
  });
});
