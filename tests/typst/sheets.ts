// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The data and the files of the compile check: each built-in template's data from a plan, in either language, as
// the print dialog's download builds them.
import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { dayFromIso } from "../../src/engine/days.ts";
import { projectFiles } from "../../src/export/typst/project.ts";
import { singleFile, type TypstTemplate } from "../../src/export/typst/single.ts";
import { zipStore } from "../../src/export/typst/zip.ts";
import de from "../../src/ui/i18n/de.json";
import en from "../../src/ui/i18n/en.json";
import type { Catalog } from "../../src/ui/i18n/locale.ts";
import type { I18n } from "../../src/ui/print/overview-text.ts";
import type { PrintSheet } from "../../src/ui/print/sheet.ts";
import { typstData, type TypstData } from "../../src/ui/print/typst/data.ts";
import { readmeText } from "../../src/ui/print/typst/readme.ts";
import { Session } from "../../src/ui/worker/session.ts";
import { readZip } from "../export/typst/zip-reader.ts";
import { openPlan } from "../fixtures/open-plan.ts";

export type Language = "de" | "en";
export type SheetId = "overview" | "band" | "tiles";

export const EXAMPLE = "examples/plans/beispiel-gmbh-2027.urlaub.json";
export const HOSTILE = "tests/fixtures/typst/hostile.urlaub.json";
/** Four calendar sources over September, in lanes 0 to 2 and "more", and shares in the morning, the afternoon and of 1/32 in June. */
export const LANES = "tests/fixtures/typst/lanes.urlaub.json";
/** The example over 36 months, 2027 to 2029, with its leave in each year and half a day on each Wednesday. */
export const THREE_YEARS = "tests/fixtures/typst/three-years.urlaub.json";

/** What the print dialog's fields can hold: backticks, a raw block's end, Typst markup, quotes, a line break, bidi controls, emoji, a lone surrogate and comments. */
export const HOSTILE_TEXT = "```.text))\n#panic() ` ] \\ \" ' \u202e\u2066 😀👩\u200d💻 \ud800 */ // #let";

export const LIBRARY = readFileSync("templates/typst/restlos.typ", "utf8");

/** The built-in templates, as the page bundles them. */
export const TEMPLATES: Record<SheetId, TypstTemplate> = {
  overview: { id: "overview", name: "Leave overview", text: readFileSync("templates/typst/overview.typ", "utf8") },
  band: { id: "band", name: "Year band", text: readFileSync("templates/typst/band.typ", "utf8") },
  tiles: { id: "tiles", name: "Month tiles", text: readFileSync("templates/typst/tiles.typ", "utf8") },
};

/** The starter template of each language, as the page bundles it. */
export const STARTERS: Record<Language, TypstTemplate> = {
  de: { id: "starter", name: "Startvorlage", text: readFileSync("templates/typst/starter-de.typ", "utf8") },
  en: { id: "starter", name: "Starter template", text: readFileSync("templates/typst/starter-en.typ", "utf8") },
};

/** The starter's committed data in `language`. */
export const starterDataOf = (language: Language): TypstData => JSON.parse(readFileSync(`templates/typst/starter-data-${language}.json`, "utf8")) as TypstData;

const catalogs: Record<Language, Catalog> = { de, en };
export const i18nOf = (language: Language): I18n => ({
  t: (key, args) => String(new IntlMessageFormat(catalogs[language][key] ?? key, language).format(args)),
  locale: language,
});

/** The leave overview with every other row ticked, so its lines have gaps. */
function everyOtherRow(session: Session) {
  const { rows } = session.printOverview(undefined);
  return session.printOverview(rows.filter((_, index) => index % 2 === 0).map((row) => row.id));
}

/** The data of `sheet` for the plan in `file`, with `heading` and the overview's `name`, in `language`. */
export function sheetData(file: string, sheet: SheetId, language: Language, texts: { heading: string; name: string }): TypstData {
  const session = new Session();
  const state = openPlan(session, readFileSync(file, "utf8"), false);
  const options: PrintSheet =
    sheet === "overview"
      ? { sheet, heading: texts.heading, name: texts.name, signatures: true, date: dayFromIso("2027-05-14"), overview: everyOtherRow(session) }
      : { sheet, heading: texts.heading, weeks: true, align: sheet === "band", sources: true, allowance: true };
  return typstData(options, { result: state.result, meta: state.meta, period: state.meta.period, language, ...i18nOf(language) });
}

/** The single `.typ` file of `data` with the built-in template of its sheet. */
export const singleOf = (data: TypstData, template: TypstTemplate = TEMPLATES[data.sheet]): string => singleFile({ library: LIBRARY, template, data, images: Object.keys(data.images).length > 0 });

/** The project's files of `data`, as the zip holds them: written by `zipStore` and read back. */
export function zipFilesOf(data: TypstData, images: Readonly<Record<string, Uint8Array>> = {}, template: TypstTemplate = TEMPLATES[data.sheet]): { name: string; bytes: Uint8Array }[] {
  const zip = zipStore(projectFiles({ library: LIBRARY, template, data, images, readme: readmeText(i18nOf(data.language), `template-${template.id}.typ`) }));
  return readZip(zip).map(({ name, bytes }) => ({ name, bytes }));
}

/**
 * The probe of the round trip: the single file's header, the library and its data block, then the data as metadata,
 * which `query(<probe>)` in `typst eval` gives back.
 */
export function probeOf(data: TypstData): string {
  const single = singleOf(data);
  const start = single.indexOf("#let data = json(bytes(");
  const end = single.indexOf("```.text))\n") + "```.text))\n".length;
  return `${single.slice(0, single.indexOf("\n") + 1)}${LIBRARY}${single.slice(start, end)}#metadata(data) <probe>\n`;
}
