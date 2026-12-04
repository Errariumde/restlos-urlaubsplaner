// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The Typst part's download (docs/dev/en/reference/typst-export.md, "Downloads"): for each sheet and output, the
// file's name, type and bytes. Here, since the templates come in through Vite's `?raw`.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { IntlMessageFormat } from "intl-messageformat";
import { afterAll, describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days.ts";
import { encodeBase64 } from "../../../src/engine/file/image-check.ts";
import type { TemplateImage } from "../../../src/engine/file/types.ts";
import { templateHeader } from "../../../src/export/typst/header.ts";
import { checkRawJson } from "../../../src/export/typst/json.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";
import type { PrintSheet } from "../../../src/ui/print/sheet.ts";
import { typstData, type TypstInput } from "../../../src/ui/print/typst/data.ts";
import { TYP_TYPE, ZIP_TYPE, ownFileName, starterFile, typstFile, typstFileName } from "../../../src/ui/print/typst/download.ts";
import { STARTER_DATA, TYPST_LIBRARY, TYPST_STARTERS, TYPST_TEMPLATES } from "../../../src/ui/print/typst/templates.ts";
import type { TemplateMeta } from "../../../src/ui/worker/protocol.ts";
import { Session } from "../../../src/ui/worker/session.ts";
import { readZip } from "../../export/typst/zip-reader.ts";
import { emptyFolder, evaluate, removeFolders, typst, writeFiles } from "../../typst/typst.ts";
import { openPlan } from "../../fixtures/open-plan.ts";
import example from "../../../examples/plans/beispiel-gmbh-2027.urlaub.json?raw";

const catalogs: Record<"de" | "en", Catalog> = { de, en };
const session = new Session();
const state = openPlan(session, example, true);
const inputOf = (language: "de" | "en"): TypstInput => ({
  result: state.result,
  meta: state.meta,
  period: state.meta.period,
  language,
  t: (key, args) => String(new IntlMessageFormat(catalogs[language][key] ?? key, language).format(args)),
  locale: language,
});

const SHEETS: Record<PrintSheet["sheet"], PrintSheet> = {
  overview: { sheet: "overview", heading: "Urlaubsübersicht 2027", name: "Alex", signatures: true, date: dayFromIso("2027-05-14"), overview: session.printOverview(undefined) },
  band: { sheet: "band", heading: "Urlaub 2027", weeks: true, align: false, sources: true, allowance: true },
  tiles: { sheet: "tiles", heading: "Urlaub 2027", weeks: true, align: false, sources: true, allowance: false },
};

const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);

describe("the name", () => {
  it("is the sheet's name in the UI language made safe and the period's years, so the sheets don't share one", () => {
    const period = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
    const t = inputOf("de").t;
    expect(typstFileName("band", period, "one", t)).toBe("Jahresband_2027.typ");
    expect(typstFileName("tiles", period, "one", t)).toBe("Monatskacheln_2027.typ");
    expect(typstFileName("overview", period, "zip", t)).toBe("Urlaubsübersicht_2027.zip");
    expect(typstFileName("band", { ...period, to: { year: 2028, month: 3 } }, "one", inputOf("en").t)).toBe("Year band_2027-2028.typ");
  });
});

/** The sheet's name in the catalog of `language`, which names its file. */
const nameOf = (sheet: PrintSheet["sheet"], language: "de" | "en"): string => catalogs[language][`sheet.name.${sheet}`]!;

describe.each(["overview", "band", "tiles"] as const)("the download of %s", (sheet) => {
  it.each(["de", "en"] as const)("as one .typ file in %s: the library, the template and the data in a raw block", (language) => {
    const file = typstFile(SHEETS[sheet], "one", inputOf(language));
    expect(file.type).toBe(TYP_TYPE);
    expect(file.name).toBe(`${nameOf(sheet, language)}_2027.typ`);
    if (typeof file.part !== "string") throw new Error("not text");
    expect(file.part.startsWith(`// restlos-file: api=1 typst=0.14 sheet=${sheet} name=${TYPST_TEMPLATES[sheet].name}\n`)).toBe(true);
    expect(file.part).toContain(TYPST_LIBRARY);
    expect(file.part).not.toContain('#import "@preview/based');
    const json = /^#let data = json\(bytes\(```json\n(.*)\n```\.text\)\)$/m.exec(file.part)?.[1] ?? "";
    expect(() => checkRawJson(json)).not.toThrow();
    expect(JSON.parse(json)).toEqual(JSON.parse(JSON.stringify(typstData(SHEETS[sheet], inputOf(language)))));
    expect(file.part.endsWith("#show: sheet.with(data: data)\n")).toBe(true);
  });

  it.each([
    ["de", "LIESMICH.txt"],
    ["en", "README.txt"],
  ] as const)("as a project zip in %s: its files in order, the data and the README in the language", (language, readme) => {
    const file = typstFile(SHEETS[sheet], "zip", inputOf(language));
    expect(file.type).toBe(ZIP_TYPE);
    expect(file.name).toBe(`${nameOf(sheet, language)}_2027.zip`);
    if (typeof file.part === "string") throw new Error("not bytes");
    const files = readZip(file.part);
    expect(files.map((one) => one.name)).toEqual(["plan.typ", `template-${sheet}.typ`, "restlos.typ", "data.json", readme]);
    expect(text(files[1]!.bytes)).toBe(TYPST_TEMPLATES[sheet].text);
    expect(text(files[2]!.bytes)).toBe(TYPST_LIBRARY);
    expect(JSON.parse(text(files[3]!.bytes))).toEqual(JSON.parse(JSON.stringify(typstData(SHEETS[sheet], inputOf(language)))));
    expect(text(files[4]!.bytes)).toContain(language === "de" ? "Typst-Projekt aus restlos" : "Typst project from restlos");
  });
});

describe("the name with an own template", () => {
  it("is the template's name in the UI language made safe and the period's years", () => {
    const period = { from: { year: 2027, month: 1 }, to: { year: 2028, month: 3 } };
    expect(ownFileName({ name: { de: "Mein Antrag", en: "My request" } }, period, "one", "de")).toBe("Mein Antrag_2027-2028.typ");
    expect(ownFileName({ name: "A/B: C" }, period, "zip", "en")).toBe("A-B- C_2027-2028.zip");
  });
});

describe("an own template with an image", () => {
  afterAll(removeFolders);
  const TEMPLATE = readFileSync("tests/fixtures/typst/own.typ", "utf8");
  const LOGO = readFileSync("tests/fixtures/typst/logo.png");
  const IMAGE: TemplateImage = { name: "logo.png", type: "image/png", data: encodeBase64(LOGO) };
  const metaOf = (images: readonly TemplateImage[]): TemplateMeta => ({
    id: "0f0961ad-cf29-420c-8637-f4fdf5ad76c4",
    name: "Own overview",
    api: 1,
    typst: ">=0.14",
    sheet: "overview",
    imageKeys: images.map((image) => image.name),
    imageBytes: images.length * LOGO.length,
    typBytes: TEMPLATE.length,
    calls: [],
  });

  /** The file of `output` written by `typstFile` with the own template, in a new folder as `plan.typ` or the unpacked zip. */
  function folderOf(output: "one" | "zip", images: readonly TemplateImage[]): string {
    const file = typstFile(SHEETS.overview, output, inputOf("de"), { meta: metaOf(images), stored: { typ: TEMPLATE, images } });
    expect(file.name).toBe(`Own overview_2027.${output === "one" ? "typ" : "zip"}`);
    const folder = emptyFolder();
    writeFiles(folder, typeof file.part === "string" ? [{ name: "plan.typ", bytes: file.part }] : readZip(file.part));
    return folder;
  }

  /** Compiles `plan.typ` in `folder` offline, with the vendored `based` for the single file, and queries `selector`. */
  function compiled(folder: string, output: "one" | "zip", selector: string): unknown[] {
    const packages = output === "one" ? undefined : null;
    const run = typst(folder, "plan.typ", [join(folder, "plan.pdf")], packages);
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
    const query = evaluate(folder, "plan.typ", `query(${selector})`, packages);
    expect(query.stderr).toBe("");
    return JSON.parse(query.stdout) as unknown[];
  }

  it.each(["one", "zip"] as const)("compiles as %s and shows the heading, the sum and the image", (output) => {
    const folder = folderOf(output, [IMAGE]);
    const wraps = compiled(folder, output, "<rl-wrap>") as { value: { text: string } }[];
    expect(wraps.map((wrap) => wrap.value.text)).toContain("Urlaubsübersicht 2027");
    const texts = compiled(folder, output, "<rl-text>") as { value: { path: string; text: string } }[];
    expect(texts.map((one) => one.value.path)).toEqual(["overview.sum.text"]);
    expect(texts[0]!.value.text).toMatch(/^Summe: /);
    expect(compiled(folder, output, "image")).toHaveLength(1);
  }, 60_000);

  it.each(["one", "zip"] as const)("compiles as %s with the image dropped, and shows the key's box in its place", (output) => {
    const folder = folderOf(output, []);
    expect(compiled(folder, output, "image")).toHaveLength(0);
    const texts = compiled(folder, output, "<rl-text>") as { value: { path: string; text: string } }[];
    expect(texts.map((one) => one.value)).toContainEqual({ path: "images.logo.png", text: "logo.png" });
  }, 60_000);
});

describe("the bundled templates", () => {
  it("are the library and a template per sheet whose header names it", () => {
    expect(TYPST_LIBRARY).toMatch(/^\/\/ restlos\.typ: the helper library/);
    for (const id of ["overview", "band", "tiles"] as const) {
      expect(TYPST_TEMPLATES[id].id).toBe(id);
      expect(templateHeader(TYPST_TEMPLATES[id].text)).toEqual({ api: 1, typst: "0.14", sheet: id, name: TYPST_TEMPLATES[id].name });
    }
  });
});

describe("the starter", () => {
  it.each([
    ["de", "Startvorlage", "Startvorlage.zip", "LIESMICH.txt"],
    ["en", "Starter template", "Starter-template.zip", "README.txt"],
  ] as const)("in %s is a project zip of the starter template with the committed data", (language, name, fileName, readme) => {
    const { t } = inputOf(language);
    const file = starterFile(language, t, language);
    expect(file).toMatchObject({ name: fileName, type: ZIP_TYPE });
    if (typeof file.part === "string") throw new Error("not bytes");
    const files = readZip(file.part);
    expect(files.map((one) => one.name)).toEqual(["plan.typ", "template-starter.typ", "restlos.typ", "data.json", readme]);
    expect(TYPST_STARTERS[language]).toMatchObject({ id: "starter", name });
    expect(text(files[1]!.bytes)).toBe(TYPST_STARTERS[language].text);
    expect(text(files[2]!.bytes)).toBe(TYPST_LIBRARY);
    expect(text(files[3]!.bytes)).toBe(STARTER_DATA[language]);
    expect(templateHeader(TYPST_STARTERS[language].text)).toEqual({ api: 1, typst: "0.14", sheet: "overview", name });
    // The README ends with the way back: the starter's template file, loaded on the Vorlagen page.
    expect(text(files[4]!.bytes)).toMatch(language === "de" ? /lade template-starter\.typ mit „Vorlage laden…“\. Danach wählst du die Vorlage unter „Vorlage“ in „Mit Typst als PDF“\.\r\n$/u : /load template-starter\.typ with “Load template…”\. Then you choose the template under “Template” in “As a PDF with Typst”\.\r\n$/u);
  });
});
