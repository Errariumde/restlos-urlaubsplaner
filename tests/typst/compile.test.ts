// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The compile check (docs/dev/en/reference/typst-export.md, "The compile check"): every built-in template in both
// languages, as one file and as a project zip, with the dev shell's Typst, offline.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { templateHeader } from "../../src/export/typst/header.ts";
import { BAND_MONTHS, TILE_MONTHS } from "../../src/ui/print/wall.ts";
import type { TypstData } from "../../src/ui/print/typst/data.ts";
import { EXAMPLE, HOSTILE, HOSTILE_TEXT, LANES, STARTERS, THREE_YEARS, TEMPLATES, i18nOf, starterDataOf, probeOf, sheetData, singleOf, zipFilesOf, type Language, type SheetId } from "./sheets.ts";
import { emptyFolder, evaluate, removeFolders, typst, writeFiles } from "./typst.ts";

afterAll(removeFolders);

// A hang guard, not a time limit: a compile of 36 months with its queries takes seconds, more on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

const SHEETS: readonly SheetId[] = ["overview", "band", "tiles"];
const LANGUAGES: readonly Language[] = ["de", "en"];
const OUTPUTS = ["single", "zip"] as const;
type Output = (typeof OUTPUTS)[number];

/** The page's size in mm of each sheet: A4, landscape for the year band. */
const PAPER: Record<SheetId, { width: number; height: number }> = {
  overview: { width: 210, height: 297 },
  band: { width: 297, height: 210 },
  tiles: { width: 210, height: 297 },
};

const EXAMPLE_TEXTS = { heading: "Urlaub 2027", name: "Alex Muster" };
const HOSTILE_TEXTS = { heading: HOSTILE_TEXT, name: HOSTILE_TEXT };

/** Writes `data` as the single file `plan.typ` or as the unpacked project zip into a new folder; its main file is `plan.typ`. */
function folderOf(data: TypstData, output: Output, images: Readonly<Record<string, Uint8Array>> = {}, template = TEMPLATES[data.sheet]): string {
  const folder = emptyFolder();
  if (output === "single") writeFiles(folder, [{ name: "plan.typ", bytes: singleOf(data, template) }]);
  else writeFiles(folder, zipFilesOf(data, images, template));
  return folder;
}

/** Compiles `plan.typ` in `folder` to a PDF; `packages` as in `typst`. */
const compile = (folder: string, packages?: string | null) => typst(folder, "plan.typ", [join(folder, "plan.pdf")], packages);

/** The values of the metadata labelled `label` in `plan.typ`. */
function queryOf<T>(folder: string, label: string): T[] {
  const run = evaluate(folder, "plan.typ", `query(${label}).map((element) => element.value)`, null);
  expect(run.stderr).toBe("");
  return JSON.parse(run.stdout) as T[];
}

interface PageMark {
  readonly width: number;
  readonly height: number;
  readonly page: number;
}

/** The metadata of `plan.typ` that `selector` finds, in the document's order, each with its label. */
function elementsOf(folder: string, selector: string): { readonly label: string; readonly value: unknown }[] {
  const run = evaluate(folder, "plan.typ", `query(${selector})`, null);
  expect(run.stderr).toBe("");
  return JSON.parse(run.stdout) as { label: string; value: unknown }[];
}

/** The page sizes the library emits as `<rl-page>`, without the page numbers. */
const sizesOf = (folder: string): { width: number; height: number }[] => queryOf<PageMark>(folder, "<rl-page>").map(({ width, height }) => ({ width, height }));

describe.each([
  ["the example plan", EXAMPLE, EXAMPLE_TEXTS],
  ["the hostile plan", HOSTILE, HOSTILE_TEXTS],
] as const)("the built-in templates with %s", (_, file, texts) => {
  describe.each(SHEETS)("%s", (sheet) => {
    it.each(LANGUAGES.flatMap((language) => OUTPUTS.map((output) => [language, output] as const)))("compiles in %s as %s, on A4 in the sheet's orientation", (language, output) => {
      const folder = folderOf(sheetData(file, sheet, language, texts), output);
      const run = compile(folder, null);
      expect(run.stderr).toBe("");
      expect(run.status).toBe(0);
      const sizes = sizesOf(folder);
      expect(sizes.length).toBeGreaterThan(0);
      for (const size of sizes) expect(size).toEqual(PAPER[sheet]);
    });
  });
});

describe("the sources' lines and the shares", () => {
  const dayOf = (data: TypstData, iso: string) => {
    if (data.sheet === "overview") throw new Error("not a wall sheet's data");
    const day = data.wall.months.flatMap((month) => month.days).find((one) => one.date.iso === iso);
    if (!day) throw new Error(`no day ${iso}`);
    return day;
  };

  it.each((["band", "tiles"] as const).flatMap((sheet) => LANGUAGES.map((language) => [sheet, language] as const)))("of %s in %s: lanes 0 and 1 over a run, lane 2, more, and shares of the morning, the afternoon and 1/32", (sheet, language) => {
    const data = sheetData(LANES, sheet, language, EXAMPLE_TEXTS);
    // 13 September 2027 is a Monday: A goes on in lane 0, B in lane 1 since the 10th.
    expect(dayOf(data, "2027-09-13").sources).toEqual([
      { number: 1, lane: 0, start: sheet === "tiles" },
      { number: 2, lane: 1, start: sheet === "tiles" },
    ]);
    expect(dayOf(data, "2027-09-15").sources.map((source) => source.lane)).toEqual([0, 1, 2]);
    expect(dayOf(data, "2027-09-16").sources).toContainEqual({ number: 4, lane: "more", start: true });
    expect(dayOf(data, "2027-06-07").shares).toEqual([{ kind: "own", from: 0, to: 240 }]);
    expect(dayOf(data, "2027-06-08").shares).toEqual([{ kind: "own", from: 240, to: 480 }]);
    expect(dayOf(data, "2027-06-09").shares).toEqual([{ kind: "own", from: 0, to: 15 }]);
    if (data.sheet !== "overview") expect(data.wall.legend.calendars.map((calendar) => calendar.style)).toEqual(["solid", "dashed", "dotted", "solid"]);
    const run = compile(folderOf(data, "single"), null);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
  });
});

describe("a plan of 36 months", () => {
  it.each(SHEETS.flatMap((sheet) => LANGUAGES.flatMap((language) => OUTPUTS.map((output) => [sheet, language, output] as const))))("compiles %s in %s as %s on the pages the browser's sheet has, each A4 in the sheet's orientation", (sheet, language, output) => {
    const data = sheetData(THREE_YEARS, sheet, language, EXAMPLE_TEXTS);
    const folder = folderOf(data, output);
    const run = compile(folder, null);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    // One query for the page marks and the legends: each query compiles the document again.
    const elements = elementsOf(folder, "selector(<rl-page>).or(<rl-legend>)");
    const marks = elements.filter((element) => element.label === "<rl-page>").map((element) => element.value as PageMark);
    for (const { width, height } of marks) expect({ width, height }).toEqual(PAPER[sheet]);
    if (data.sheet === "overview") {
      // The table's start and its end: it runs over several pages.
      expect(marks.map((mark) => mark.page)[0]).toBe(1);
      expect(marks.at(-1)!.page).toBeGreaterThan(1);
    } else {
      // The browser's pages: 13 months a page of the year band, 15 of the month tiles (`src/ui/print/wall.ts`).
      const pages = Math.ceil(data.wall.months.length / (sheet === "band" ? BAND_MONTHS : TILE_MONTHS));
      const each = Array.from({ length: pages }, (_, index) => index + 1);
      // A mark at the start and one at the end of each page's block: no block runs over onto another page.
      expect(marks.map((mark) => mark.page)).toEqual(each.flatMap((page) => [page, page]));
      // The head's legend is on every page.
      expect(elements.filter((element) => element.label === "<rl-legend>").map((element) => (element.value as { page: number }).page)).toEqual(each);
    }
  });

  it("has 36 months with leave in each of its years", () => {
    const data = sheetData(THREE_YEARS, "band", "en", EXAMPLE_TEXTS);
    if (data.sheet === "overview") throw new Error("not a wall sheet's data");
    expect(data.wall.months).toHaveLength(36);
    for (const year of [2027, 2028, 2029]) expect(data.wall.months.some((month) => month.year === year && month.days.some((day) => day.frame !== "none"))).toBe(true);
  });
});

interface Shown {
  readonly path: string;
  readonly text: string;
}

describe("what the PDF shows", () => {
  const shownOf = (data: TypstData): Shown[] => {
    const folder = folderOf(data, "single");
    expect(compile(folder, null).stderr).toBe("");
    return queryOf<Shown>(folder, "<rl-text>");
  };
  /** The texts `rl-wrap` set: the heading and the overview's name. */
  const wrappedOf = (data: TypstData): string[] => {
    const folder = folderOf(data, "single");
    expect(compile(folder, null).stderr).toBe("");
    return queryOf<{ text: string }>(folder, "<rl-wrap>").map((wrap) => wrap.text);
  };

  it.each(LANGUAGES)("the leave overview in %s: the heading, the name and the sum", (language) => {
    const data = sheetData(EXAMPLE, "overview", language, EXAMPLE_TEXTS);
    if (data.sheet !== "overview") throw new Error("not the overview's data");
    const wrapped = wrappedOf(data);
    expect(wrapped).toContain("Urlaub 2027");
    expect(wrapped).toContain("Alex Muster");
    expect(shownOf(data)).toContainEqual({ path: "overview.sum.text", text: data.overview.sum.text });
  });

  it.each((["band", "tiles"] as const).flatMap((sheet) => LANGUAGES.map((language) => [sheet, language] as const)))("%s in %s: the heading and each month's head with its year", (sheet, language) => {
    const data = sheetData(THREE_YEARS, sheet, language, EXAMPLE_TEXTS);
    if (data.sheet === "overview") throw new Error("not a wall sheet's data");
    expect(wrappedOf(data)).toContain("Urlaub 2027");
    const shown = shownOf(data);
    const heads = shown.filter((one) => one.path === "wall.months[].text").map((one) => one.text);
    expect(heads).toEqual(data.wall.months.map((month) => month.text));
    expect(heads).toContain(language === "de" ? (sheet === "band" ? "Feb. 2028" : "Februar 2028") : sheet === "band" ? "Feb 2028" : "February 2028");
  });

  it("the month tiles: a week number for each week row, and nothing for week 0", () => {
    const data = sheetData(EXAMPLE, "tiles", "de", EXAMPLE_TEXTS);
    if (data.sheet === "overview") throw new Error("not a wall sheet's data");
    const weeks = (shown: readonly Shown[]) => shown.filter((one) => one.path === "wall.months[].days[].week").map((one) => one.text);
    expect(weeks(shownOf(data)).slice(0, 5)).toEqual(["53", "1", "2", "3", "4"]);
    const noWeeks = { ...data, wall: { ...data.wall, months: data.wall.months.map((month) => ({ ...month, days: month.days.map((day) => ({ ...day, week: 0 })) })) } };
    expect(weeks(shownOf(noWeeks))).toEqual([]);
  });
});

interface Wrap {
  readonly room: number;
  readonly width: number;
  readonly widest: number;
  readonly broken: boolean;
}

describe("a long heading and name", () => {
  /** 100 code points without a space. */
  const LONG = `${"Ü".repeat(10)}${"x".repeat(90)}`;

  it.each(SHEETS.flatMap((sheet) => LANGUAGES.map((language) => [sheet, language] as const)))("of %s in %s break inside the word and stay within their room", (sheet, language) => {
    const data = sheetData(EXAMPLE, sheet, language, { heading: LONG, name: LONG });
    const folder = folderOf(data, "single");
    const run = compile(folder, null);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    const wraps = queryOf<Wrap>(folder, "<rl-wrap>");
    const long = wraps.filter((wrap) => wrap.broken);
    // The heading on every page, and on the overview the name too: in its head and on its signature line.
    expect(long.length).toBeGreaterThanOrEqual(sheet === "overview" ? 3 : 1);
    for (const wrap of long) expect(wrap.width).toBeGreaterThan(wrap.room);
    // No piece that can't break is wider than its room: the text stays within it, as the browser's paper wraps it.
    for (const wrap of wraps) expect(wrap.widest).toBeLessThanOrEqual(wrap.room + 0.01);
    // On the wall sheets the heading's room ends before the allowance line: less than the page's 277 or 190 mm.
    if (sheet !== "overview") for (const wrap of long) expect(wrap.room).toBeLessThan(PAPER[sheet].width - 20 - 4);
  });

  it.each(SHEETS)("of ordinary words on %s break only at spaces", (sheet) => {
    const data = sheetData(EXAMPLE, sheet, "de", { heading: "Urlaubsübersicht für das ganze Team der Abteilung Nord und Süd im Jahr 2027 mit allen Zeiträumen", name: "Alex Muster" });
    const folder = folderOf(data, "single");
    expect(compile(folder, null).stderr).toBe("");
    const wraps = queryOf<Wrap>(folder, "<rl-wrap>");
    expect(wraps.length).toBeGreaterThan(0);
    expect(wraps.filter((wrap) => wrap.broken)).toEqual([]);
  });
});

describe("the round trip of the data", () => {
  it.each(SHEETS.flatMap((sheet) => LANGUAGES.map((language) => [sheet, language] as const)))("gives the hostile plan's data of %s in %s back exactly", (sheet, language) => {
    const data = sheetData(HOSTILE, sheet, language, HOSTILE_TEXTS);
    const folder = emptyFolder();
    writeFiles(folder, [{ name: "probe.typ", bytes: probeOf(data) }]);
    const run = evaluate(folder, "probe.typ", "{ let found = query(<probe>); assert.eq(found.len(), 1); found.first().value }", null);
    expect(run.stderr).toBe("");
    expect(JSON.parse(run.stdout)).toEqual(data);
  });

  it("holds the hostile texts, made safe", () => {
    const data = sheetData(HOSTILE, "band", "en", HOSTILE_TEXTS);
    expect(data.heading).toContain("```.text))");
    expect(JSON.stringify(data)).toContain("😀");
  });
});

describe("the checks of the library", () => {
  /** Compiles `data`, changed by `edit`, as a project, whose `data.json` the writers don't check. */
  function compileChanged(data: TypstData, edit: (json: Record<string, unknown>) => void): { status: number | null; stderr: string } {
    const folder = folderOf(data, "zip");
    const json = JSON.parse(readFileSync(join(folder, "data.json"), "utf8")) as Record<string, unknown>;
    edit(json);
    writeFiles(folder, [{ name: "data.json", bytes: JSON.stringify(json) }]);
    return compile(folder, null);
  }

  it.each(SHEETS.flatMap((sheet) => LANGUAGES.map((language) => [sheet, language] as const)))("stops %s for another sheet's data with typ.check.sheet in %s", (sheet, language) => {
    const other = sheet === "overview" ? "band" : "overview";
    const run = compileChanged(sheetData(EXAMPLE, sheet, language, EXAMPLE_TEXTS), (json) => { json.sheet = other; });
    const t = i18nOf(language).t;
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain(t("typ.check.sheet", { sheet: t(`sheet.name.${sheet}`) }));
  });

  it("stops a template whose rl-check names no sheet with the library's sentence", () => {
    const text = '#import "restlos.typ": *\n// restlos-template: api=1 typst=0.14 sheet=overview name=No sheet\n#let sheet(data: none, body) = {\n  rl-check(data)\n  body\n}\n';
    const folder = folderOf(sheetData(EXAMPLE, "overview", "de", EXAMPLE_TEXTS), "single", {}, { id: "overview", name: "No sheet", text });
    const run = compile(folder, null);
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain("restlos: rl-check braucht sheet: / rl-check needs sheet:");
  });

  /** A field each template reads, by sheet. */
  const REMOVED: Record<SheetId, [string, (json: Record<string, unknown>) => void]> = {
    overview: ["overview.sum", (json) => { delete (json.overview as Record<string, unknown>).sum; }],
    band: ["wall.legend", (json) => { delete (json.wall as Record<string, unknown>).legend; }],
    tiles: ["wall.months", (json) => { delete (json.wall as Record<string, unknown>).months; }],
  };

  it.each(LANGUAGES)("rl-check refuses data of another api in %s", (language) => {
    const run = compileChanged(sheetData(EXAMPLE, "overview", language, EXAMPLE_TEXTS), (json) => { json.api = 2; });
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain(i18nOf(language).t("typ.check.api", { api: 1, data: 2 }));
  });

  it.each(SHEETS.flatMap((sheet) => LANGUAGES.map((language) => [sheet, language] as const)))("stops %s without a field with typ.check.field naming its path in %s", (sheet, language) => {
    const [path, remove] = REMOVED[sheet];
    const run = compileChanged(sheetData(EXAMPLE, sheet, language, EXAMPLE_TEXTS), remove);
    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain(i18nOf(language).t("typ.check.field", { path, api: 1 }));
  });
});

/** The Base64 of `bytes`, as the page writes an image into the single file. */
function base64Of(bytes: Uint8Array): string {
  const digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let text = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const [a = 0, b = 0, c = 0] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const group = (a << 16) | (b << 8) | c;
    text += [18, 12, 6, 0].map((shift, k) => (k <= bytes.length - i ? digits[(group >> shift) & 63] : "=")).join("");
  }
  return text;
}

describe("a template with an image", () => {
  const PNG = readFileSync("tests/fixtures/typst/logo.png");
  const TEMPLATE = { id: "overview", name: "Image", text: readFileSync("tests/fixtures/typst/image.typ", "utf8") };
  const base = sheetData(EXAMPLE, "overview", "de", EXAMPLE_TEXTS);

  it("compiles as a single file through the vendored based", () => {
    const data = { ...base, images: { "logo.png": { base64: base64Of(PNG) } } };
    const run = compile(folderOf(data, "single", {}, TEMPLATE));
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
  });

  it("compiles as a project zip with images/", () => {
    const files = zipFilesOf(base, { "logo.png": PNG }, TEMPLATE);
    expect(files.map((one) => one.name)).toContain("images/logo.png");
    const folder = folderOf(base, "zip", { "logo.png": PNG }, TEMPLATE);
    const run = compile(folder, null);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
  });
});

/** A test template of the overview sheet whose `sheet` lays out `body`, a Typst code block's content. */
const ownTemplate = (name: string, body: string) => ({
  id: "own",
  name,
  text: `#import "restlos.typ": *\n// restlos-template: api=1 typst=0.14 sheet=overview name=${name}\n#let sheet(data: none, body) = {\n  rl-check(data, sheet: "overview", api: 1)\n  set page(paper: "a4", margin: 10mm)\n  set text(font: "Libertinus Serif")\n${body}\n  body\n}\n`,
});

describe("the library's inline text and its stand-in image", () => {
  const data = sheetData(EXAMPLE, "overview", "de", EXAMPLE_TEXTS);

  it("rl-text is inline: two calls stay on one line", () => {
    // A mark after each part: on one line all of them have the same height on the page.
    const template = ownTemplate("Inline", '  let mark = context [#metadata(here().position().y.mm()) <rl-inline>]\n  [Vor#mark #rl-text(data, "heading")#mark und #rl-text(data, "overview.name", weight: "bold") nach.#mark]');
    const folder = folderOf(data, "single", {}, template);
    const run = compile(folder, null);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    const heights = queryOf<number>(folder, "<rl-inline>");
    expect(heights).toHaveLength(3);
    expect(new Set(heights).size).toBe(1);
    expect(queryOf<Shown>(folder, "<rl-text>")).toEqual([
      { path: "heading", text: "Urlaub 2027" },
      { path: "overview.name", text: "Alex Muster" },
    ]);
  });

  it("rl-image with an unknown key draws a box with the key", () => {
    const folder = folderOf(data, "single", {}, ownTemplate("Missing image", '  rl-image(data, "missing.png", width: 3cm)'));
    const run = compile(folder, null);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    expect(queryOf<Shown>(folder, "<rl-text>")).toContainEqual({ path: "images.missing.png", text: "missing.png" });
  });
});

describe("the built-in templates' first lines", () => {
  const NAMES: Record<SheetId, string> = { overview: "Leave overview", band: "Year band", tiles: "Month tiles" };

  it.each(SHEETS)("of %s are the library's import and the template's header", (sheet) => {
    const { text } = TEMPLATES[sheet];
    expect(text.split("\n").slice(0, 2)).toEqual(['#import "restlos.typ": *', `// restlos-template: api=1 typst=0.14 sheet=${sheet} name=${NAMES[sheet]}`]);
    expect(templateHeader(text)).toEqual({ api: 1, typst: "0.14", sheet, name: NAMES[sheet] });
  });

  it.each(SHEETS)("of %s mark the places to change", (sheet) => {
    expect(TEMPLATES[sheet].text).toContain("// HIER ÄNDERN / CHANGE HERE:");
  });
});

describe("the starter", () => {
  it.each(LANGUAGES.flatMap((language) => OUTPUTS.map((output) => [language, output] as const)))("compiles in %s as %s, with the heading and the sum", (language, output) => {
    const data = starterDataOf(language);
    if (data.sheet !== "overview") throw new Error("not the overview's data");
    const folder = folderOf(data, output, {}, STARTERS[language]);
    const run = compile(folder, null);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    expect(sizesOf(folder)[0]).toEqual(PAPER.overview);
    expect(queryOf<{ text: string }>(folder, "<rl-wrap>").map((wrap) => wrap.text)).toContain(data.heading);
    expect(queryOf<{ path: string; text: string }>(folder, "<rl-text>")).toContainEqual({ path: "overview.sum.text", text: data.overview.sum.text });
  });

  it.each(LANGUAGES.flatMap((language) => [true, false].map((signatures) => [language, signatures] as const)))("in %s draws the signature lines only with overview.signatures (%s)", (language, signatures) => {
    const data = starterDataOf(language);
    if (data.sheet !== "overview") throw new Error("not the overview's data");
    const named = { ...data, overview: { ...data.overview, name: "Alex Muster", signatures } };
    const folder = folderOf(named, "zip", {}, STARTERS[language]);
    const names = queryOf<{ text: string }>(folder, "<rl-wrap>").filter((wrap) => wrap.text === "Alex Muster");
    expect(names).toHaveLength(signatures ? 2 : 1);
  });

  it.each([
    ["de", "HIER ÄNDERN"],
    ["en", "CHANGE HERE"],
  ] as const)("in %s marks at least three places to change and has 30 to 60 lines", (language, mark) => {
    const { text } = STARTERS[language];
    expect(text.split(mark).length - 1).toBeGreaterThanOrEqual(3);
    const lines = text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
    expect(lines).toBeGreaterThanOrEqual(30);
    expect(lines).toBeLessThanOrEqual(60);
  });
});
