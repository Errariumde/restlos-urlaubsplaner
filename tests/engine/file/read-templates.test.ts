// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { readFile } from "../../../src/engine/file/read";
import { minimal } from "./helpers";

const read = (extra: Record<string, unknown>) => readFile(minimal(extra));
const codes = (result: ReturnType<typeof readFile>) => (result.ok ? result.report.map((e) => `${e.code}@${e.path}`) : [`refused:${result.refusal.code}`]);
const fileOf = (result: ReturnType<typeof readFile>) => {
  if (!result.ok) throw new Error("refused: " + result.refusal.code);
  return result.file;
};
const reportOf = (result: ReturnType<typeof readFile>) => {
  if (!result.ok) throw new Error("refused: " + result.refusal.code);
  return result.report;
};
const template = (extra: Record<string, unknown> = {}) => ({ id: "t1", name: { de: "Kalender", en: "Calendar" }, api: 1, typst: ">=0.13", typ: "#let x = 1", ...extra });
/** A PNG of `bytes` bytes, a multiple of 3 from 9: its eight magic bytes, then zeros. */
const png = (bytes: number, name = "logo.png") => ({ name, type: "image/png", data: `iVBORw0KGgoA${"A".repeat(((bytes - 9) / 3) * 4)}` });
/** Node's `btoa`, which the project's lib types lack. */
const btoa = (binary: string): string => (globalThis as unknown as { btoa(binary: string): string }).btoa(binary);
/** A PNG of exactly `bytes` bytes, at least 8: its magic bytes, then zeros. */
const pngOf = (bytes: number, name: string) => ({ name, type: "image/png", data: btoa(`\x89PNG\r\n\x1a\n${"\0".repeat(bytes - 8)}`) });
/** An SVG of `bytes` bytes, at least 60, padded with spaces. */
const svg = (bytes: number, name = "a.svg") => {
  const text = '<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>';
  return { name, type: "image/svg+xml", data: btoa(text.padEnd(bytes, " ")) };
};
const SUBJECT = { id: "t1", name: { de: "Kalender", en: "Calendar" } };
/** The report entry of the image at `index` of the first template, dropped for `reason`. */
const dropped = (index: number, name: string, reason: string) => ({ code: "imageDropped", path: `templates[0].images[${String(index)}]`, dropped: `templates[0].images[${String(index)}]`, data: { reason, name }, subject: SUBJECT });
const MB = 1_048_576;

describe("templates", () => {
  it("loads a template with two PNG images", () => {
    const images = [png(30), png(30, "b.png")];
    const result = read({ templates: [template({ images })] });
    expect(codes(result)).toEqual([]);
    expect(fileOf(result).templates).toEqual([template({ images })]);
  });
  it("accepts typ of 524288 bytes and rejects 524289", () => {
    expect(codes(read({ templates: [template({ typ: "a".repeat(524_288) })] }))).toEqual([]);
    const result = read({ templates: [template({ typ: "a".repeat(524_289) })] });
    expect(codes(result)).toEqual(["templateTooLarge@templates[0]"]);
    expect(fileOf(result).templates).toEqual([]);
  });
  it("counts typ in UTF-8 bytes", () => {
    expect(codes(read({ templates: [template({ typ: "ä".repeat(262_144) })] }))).toEqual([]);
    expect(codes(read({ templates: [template({ typ: "ä".repeat(262_145) })] }))).toEqual(["templateTooLarge@templates[0]"]);
    expect(codes(read({ templates: [template({ typ: "😀".repeat(131_072) })] }))).toEqual([]);
    expect(codes(read({ templates: [template({ typ: `${"😀".repeat(131_072)}a` })] }))).toEqual(["templateTooLarge@templates[0]"]);
  });
  it("counts an image's name and the Typst versions in characters (code points)", () => {
    expect(codes(read({ templates: [template({ typst: "😀".repeat(200), images: [{ ...png(30), name: "😀".repeat(200) }] })] }))).toEqual([]);
    expect(reportOf(read({ templates: [template({ images: [{ ...png(30), name: "😀".repeat(201) }] })] }))).toEqual([
      { code: "invalidValue", path: "templates[0].images[0].name", dropped: "templates[0]", subject: { id: "t1", name: { de: "Kalender", en: "Calendar" } } },
    ]);
    expect(reportOf(read({ templates: [template({ typst: "😀".repeat(201) })] }))).toEqual([
      { code: "invalidValue", path: "templates[0].typst", dropped: "templates[0]", subject: { id: "t1", name: { de: "Kalender", en: "Calendar" } } },
    ]);
  });
  it("keeps an image of 1 MB and drops only an image of 1 MB + 1 byte decoded", () => {
    expect(codes(read({ templates: [template({ images: [png(1_048_575)] })] }))).toEqual([]);
    const large = pngOf(MB + 1, "x.png");
    const result = read({ templates: [template({ images: [large, png(30, "b.png")] })] });
    expect(reportOf(result)).toEqual([dropped(0, "x.png", "imageBytes")]);
    expect(fileOf(result).templates[0]?.images).toEqual([png(30, "b.png")]);
  });
  it("counts padding when decoding the size", () => {
    expect(codes(read({ templates: [template({ images: [{ name: "x.png", type: "image/png", data: "iVBORw0KGgo=" }] })] }))).toEqual([]);
  });
  it.each([
    ["an image of type image/gif", { name: "x.gif", type: "image/gif", data: "QQ==" }, "invalidValue", "type"],
    ["data that is not Base64", { name: "x.png", type: "image/png", data: "not base64!" }, "invalidValue", "data"],
    ["data of a wrong length", { name: "x.png", type: "image/png", data: "QQ=" }, "invalidValue", "data"],
    ["data that is not a string", { name: "x.png", type: "image/png", data: 5 }, "invalidValue", "data"],
    ["an image without a name", { type: "image/png", data: "QQ==" }, "missingValue", "name"],
  ])("drops the template for %s", (_name, image, code, key) => {
    const result = read({ templates: [template({ images: [image] }), template({ id: "t2" })] });
    expect(reportOf(result)).toEqual([{ code, path: `templates[0].images[0].${key}`, dropped: "templates[0]", subject: { id: "t1", name: { de: "Kalender", en: "Calendar" } } }]);
    expect(fileOf(result).templates.map((t) => t.id)).toEqual(["t2"]);
  });
  it("drops the template of an image without data", () => {
    const result = read({ templates: [template({ images: [{ name: "x.png", type: "image/png" }] })] });
    expect(reportOf(result)).toEqual([{ code: "missingValue", path: "templates[0].images[0].data", dropped: "templates[0]", subject: { id: "t1", name: { de: "Kalender", en: "Calendar" } } }]);
    expect(fileOf(result).templates).toEqual([]);
  });
  it.each([
    ["no id", { id: undefined }],
    ["no name", { name: undefined }],
    ["a fractional api", { api: 1.5 }],
    ["api 0", { api: 0 }],
    ["no typst", { typst: undefined }],
    ["no typ", { typ: undefined }],
    ["images not a list", { images: {} }],
  ])("drops a template with %s", (_name, extra) => {
    const result = read({ templates: [template(extra)] });
    expect(codes(result)).toHaveLength(1);
    expect(fileOf(result).templates).toEqual([]);
  });
  it("reports unknown fields", () => {
    expect(codes(read({ templates: [template({ colour: 1 })] }))).toEqual(["unknownField@templates[0].colour"]);
  });
  it("reports an unknown field of an image", () => {
    const images = [{ ...png(30, "x.png"), alt: "x" }];
    expect(codes(read({ templates: [template({ images })] }))).toEqual(["unknownField@templates[0].images[0].alt"]);
  });
  it("reports origin of a template in a rule set as unknown and drops it", () => {
    const result = read({ templates: [template({ origin: "set-1" })] });
    expect(codes(result)).toEqual(["unknownField@templates[0].origin"]);
    expect(fileOf(result).templates[0]).not.toHaveProperty("origin");
  });
  it("keeps the first of two templates with the same id", () => {
    const result = read({ templates: [template(), template({ typ: "other" })] });
    expect(codes(result)).toEqual(["duplicateId@templates[1].id"]);
    expect(fileOf(result).templates.map((t) => t.typ)).toEqual(["#let x = 1"]);
  });
  it("refuses 21 templates", () => {
    const templates = Array.from({ length: 21 }, (_, i) => template({ id: `t${String(i)}` }));
    expect(read({ templates })).toMatchObject({ ok: false, refusal: { code: "limitExceeded", path: "templates", data: { limit: "templates" } } });
  });
});

describe("template images", () => {
  const NINE_TENTHS = 943_719; // 0.9 MB, a multiple of 3

  it("keeps images of 0.9 MB and 0.9 MB and drops a third one and every later one (templateImageBytes)", () => {
    const images = [png(NINE_TENTHS, "a.png"), png(NINE_TENTHS, "b.png"), png(NINE_TENTHS, "c.png"), png(30, "d.png")];
    const result = read({ templates: [template({ images })] });
    expect(reportOf(result)).toEqual([dropped(2, "c.png", "templateImageBytes"), dropped(3, "d.png", "templateImageBytes")]);
    expect(fileOf(result).templates[0]?.images?.map((image) => image.name)).toEqual(["a.png", "b.png"]);
  });
  it("keeps images of exactly 2 MB together", () => {
    const images = [pngOf(MB, "a.png"), pngOf(MB, "b.png"), pngOf(9, "c.png")];
    const result = read({ templates: [template({ images })] });
    expect(reportOf(result)).toEqual([dropped(2, "c.png", "templateImageBytes")]);
    expect(fileOf(result).templates[0]?.images?.map((image) => image.name)).toEqual(["a.png", "b.png"]);
  });
  it("drops an image of 1.2 MB alone (imageBytes) and doesn't count it", () => {
    const images = [png(1_258_293, "big.png"), png(NINE_TENTHS, "a.png"), png(NINE_TENTHS, "b.png")];
    const result = read({ templates: [template({ images })] });
    expect(reportOf(result)).toEqual([dropped(0, "big.png", "imageBytes")]);
    expect(fileOf(result).templates[0]?.images?.map((image) => image.name)).toEqual(["a.png", "b.png"]);
  });
  it("drops an image whose key an earlier image has (key)", () => {
    const result = read({ templates: [template({ images: [png(30, "A.png"), png(30, "Ä.png"), png(30, "B.png")] })] });
    expect(reportOf(result)).toEqual([dropped(1, "Ä.png", "key")]);
    expect(fileOf(result).templates[0]?.images?.map((image) => image.name)).toEqual(["A.png", "B.png"]);
  });
  it("compares keys ignoring case: `Logo.png` after `logo.png` drops (key)", () => {
    const result = read({ templates: [template({ images: [png(30, "logo.png"), png(30, "Logo.png"), png(30, "LOGO.PNG.")] })] });
    expect(reportOf(result)).toEqual([dropped(1, "Logo.png", "key"), dropped(2, "LOGO.PNG.", "key")]);
    expect(fileOf(result).templates[0]?.images?.map((image) => image.name)).toEqual(["logo.png"]);
  });
  it("compares keys only with the images it keeps", () => {
    const result = read({ templates: [template({ images: [{ ...png(30, "A.png"), type: "image/jpeg" }, png(30, "Ä.png")] })] });
    expect(reportOf(result)).toEqual([dropped(0, "A.png", "type")]);
    expect(fileOf(result).templates[0]?.images?.map((image) => image.name)).toEqual(["Ä.png"]);
  });
  it.each([
    ["a JPEG named as a PNG", { name: "x.png", type: "image/png", data: "/9j/4AAQ" }, "type"],
    ["a PNG named as an SVG", { name: "x.svg", type: "image/svg+xml", data: "iVBORw0KGgo=" }, "type"],
    ["an SVG with a NUL", { name: "x.svg", type: "image/svg+xml", data: btoa('<svg xmlns="http://www.w3.org/2000/svg">\u0000</svg>') }, "type"],
    ["an SVG with an image of a file", { name: "x.svg", type: "image/svg+xml", data: btoa('<svg xmlns="http://www.w3.org/2000/svg"><image href="file:///etc/passwd"/></svg>') }, "svg"],
    ["an SVG with a DOCTYPE", { name: "x.svg", type: "image/svg+xml", data: btoa('<!DOCTYPE svg><svg xmlns="http://www.w3.org/2000/svg"/>') }, "svg"],
    ["an SVG with a link elsewhere", { name: "x.svg", type: "image/svg+xml", data: btoa('<svg xmlns="http://www.w3.org/2000/svg"><use xlink:href="http://a/b#c"/></svg>') }, "svg"],
    ["an SVG with a style that loads", { name: "x.svg", type: "image/svg+xml", data: btoa('<svg xmlns="http://www.w3.org/2000/svg" style="background:url(http://a)"/>') }, "svg"],
  ])("drops only %s, and the template stays with its other images", (_, image, reason) => {
    const result = read({ templates: [template({ images: [png(30, "a.png"), image, svg(60, "b.svg")] }), template({ id: "t2" })] });
    expect(reportOf(result)).toEqual([dropped(1, image.name, reason)]);
    const file = fileOf(result);
    expect(file.templates.map((one) => one.id)).toEqual(["t1", "t2"]);
    expect(file.templates[0]?.images?.map((one) => one.name)).toEqual(["a.png", "b.svg"]);
  });
  it("reports an image's drop as an Error, also of a template it drops for another reason", () => {
    const result = read({ templates: [template({ api: 0, images: [{ name: "x.png", type: "image/png", data: "/9j/4AAQ" }] })] });
    expect(codes(result)).toEqual(["invalidValue@templates[0].api", "imageDropped@templates[0].images[0]"]);
    expect(fileOf(result).templates).toEqual([]);
  });
  it.each([
    ["a missing data", { name: "x.png", type: "image/png" }, "missingValue", "data"],
    ["bad Base64", { name: "x.png", type: "image/png", data: "iVBORw0KGgo" }, "invalidValue", "data"],
    ["an unknown type", { name: "x.gif", type: "image/gif", data: "R0lG" }, "invalidValue", "type"],
  ])("still drops the template for %s, a broken file", (_, image, code, key) => {
    const result = read({ templates: [template({ images: [png(30), image] }), template({ id: "t2" })] });
    expect(reportOf(result)).toEqual([{ code, path: `templates[0].images[1].${key}`, dropped: "templates[0]", subject: SUBJECT }]);
    expect(fileOf(result).templates.map((one) => one.id)).toEqual(["t2"]);
  });
  it("drops only a JPEG of 1.5 MB (imageBytes)", () => {
    const jpeg = { name: "photo.jpg", type: "image/jpeg", data: btoa(`\xff\xd8\xff\xe0${"\0".repeat(1_572_864 - 4)}`) };
    const result = read({ templates: [template({ images: [jpeg, png(30, "b.png")] })] });
    expect(reportOf(result)).toEqual([dropped(0, "photo.jpg", "imageBytes")]);
    expect(fileOf(result).templates[0]?.images).toEqual([png(30, "b.png")]);
  });
  it("gives templateTooLarge only for a typ over 512 KB", () => {
    const result = read({ templates: [template({ typ: "a".repeat(524_289), images: [pngOf(MB + 1, "x.png")] })] });
    expect(reportOf(result)).toEqual([
      { code: "templateTooLarge", path: "templates[0]", dropped: "templates[0]", data: { limit: "typBytes" }, subject: SUBJECT },
      dropped(0, "x.png", "imageBytes"),
    ]);
  });
});

describe("theme", () => {
  it.each([[null], [{}], [{ "accent-1": "#336699" }], [{ a: { b: [1, 2, { c: null }] } }]])("keeps %j unchanged", (theme) => {
    const result = read({ theme });
    expect(codes(result)).toEqual([]);
    expect(fileOf(result).theme).toEqual(theme);
  });
  it("reads a missing theme as null without a report entry", () => {
    const result = readFile(JSON.stringify({ schema: "restlos/1", kind: "ruleSet", id: "x", revision: 1, contract: { region: { country: "DE" }, week: [{ from: "2020-01-01", required: { mon: "1", tue: "1", wed: "1", thu: "1", fri: "1", sat: "0", sun: "0" } }], rules: [] } }));
    expect(codes(result)).toEqual([]);
    expect(fileOf(result).theme).toBeNull();
  });
  const nested = (levels: number): unknown => {
    let value: unknown = {};
    for (let i = 1; i < levels; i++) value = { a: value };
    return value;
  };
  it("keeps an object nested 32 levels deep", () => expect(codes(read({ theme: nested(32) }))).toEqual([]));
  it.each([
    ['{"colors":{"__proto__":{"polluted":true}}}'],
    ['{"constructor":{"prototype":{"polluted":true}}}'],
    ['{"a":[1,{"b":{"prototype":2}}]}'],
  ])("replaces %s, which holds a prototype key, by null", (json) => {
    const result = readFile(minimal({ theme: JSON.parse(json) as unknown }));
    expect(reportOf(result)).toEqual([{ code: "invalidValue", path: "theme", dropped: "theme" }]);
    expect(fileOf(result).theme).toBeNull();
  });
  it.each([["an array", []], ["a string", "dark"], ["a number", 3], ["an object nested 33 levels deep", nested(33)]])("replaces %s by null", (_name, theme) => {
    const result = read({ theme });
    expect(reportOf(result)).toEqual([{ code: "invalidValue", path: "theme", dropped: "theme" }]);
    expect(fileOf(result).theme).toBeNull();
  });
});
