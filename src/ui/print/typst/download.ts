// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The download of the print dialog's Typst part (docs/dev/en/reference/typst-export.md, "Downloads"): one press makes
// the chosen sheet's data, writes it with the sheet's built-in template as one `.typ` file or as a project zip, and
// names the file; the same with an own template of the plan; and the starter's project zip.
import type { PlanPeriod } from "../../../engine/counting/types.ts";
import { imageKey } from "../../../engine/file/image-key.ts";
import { textFor } from "../../../engine/file/text.ts";
import type { TemplateImage } from "../../../engine/file/types.ts";
import { safeText } from "../../../export/text.ts";
import { projectFiles } from "../../../export/typst/project.ts";
import { singleFile, type TypstFileData } from "../../../export/typst/single.ts";
import { zipStore } from "../../../export/typst/zip.ts";
import type { Translate } from "../../calendar/label.ts";
import type { Locale } from "../../i18n/locale.ts";
import { fileYears, safeBase } from "../../files/names.ts";
import type { TemplateMeta } from "../../worker/protocol.ts";
import type { PrintSheet, SheetKind } from "../sheet.ts";
import { typstData, type TypstInput } from "./data.ts";
import { ownTemplate } from "./own.ts";
import { readmeText } from "./readme.ts";
import { STARTER_DATA, TYPST_LIBRARY, TYPST_STARTERS, TYPST_TEMPLATES } from "./templates.ts";

/** What the Typst part downloads: one `.typ` file, or a Typst project as a `.zip`. */
export type TypstOutput = "one" | "zip";

/** The type of the single `.typ` file's download, and of the zip's. */
export const TYP_TYPE = "text/plain;charset=utf-8";
export const ZIP_TYPE = "application/zip";

/** The sheet's name in the language of `t`, "Jahresband". */
export function sheetName(sheet: SheetKind, t: Translate): string {
  if (sheet === "overview") return t("sheet.name.overview");
  return sheet === "band" ? t("sheet.name.band") : t("sheet.name.tiles");
}

/**
 * The name of the download: `SheetName_Years.typ` or `.zip`, such as "Jahresband_2027.typ". Not the heading: both wall
 * sheets share one, and its preset already holds the years.
 */
export const typstFileName = (sheet: SheetKind, period: PlanPeriod, output: TypstOutput, t: Translate): string =>
  `${safeBase(sheetName(sheet, t))}_${fileYears(period, "-")}.${output === "one" ? "typ" : "zip"}`;

/**
 * The name of the download with the own template `meta`: its name in `language` made safe (`safeText`, then
 * `safeBase`), `_`, the period's years and `.typ` or `.zip`, such as "Mein Antrag_2027.typ", so two own templates
 * don't share a name.
 */
export const ownFileName = (meta: Pick<TemplateMeta, "name">, period: PlanPeriod, output: TypstOutput, language: string): string =>
  `${safeBase(safeText(textFor(meta.name, language)))}_${fileYears(period, "-")}.${output === "one" ? "typ" : "zip"}`;

export interface TypstFile {
  readonly name: string;
  readonly type: string;
  /** The single file's text, or the zip's bytes. */
  readonly part: string | Uint8Array;
}

/** An own template of the plan with its stored text and images, which `typstFile` writes in place of the built-in one. */
export interface OwnTemplate {
  readonly meta: TemplateMeta;
  readonly stored: { readonly typ: string; readonly images: readonly TemplateImage[] };
}

/**
 * The file of `sheet` with its options in `output`, from the plan's result and in the language of `input`. With
 * `own`, the own template writes it, whose sheet must be `sheet`'s: its images go into the single file as Base64 and
 * into the zip under `images/{key}`, and the file is named after the template, `{name}_{years}`, so two own templates
 * don't share a name.
 */
export function typstFile(sheet: PrintSheet, output: TypstOutput, input: TypstInput, own?: OwnTemplate): TypstFile {
  const data = typstData(sheet, input);
  const { template, images } = own === undefined ? { template: TYPST_TEMPLATES[sheet.sheet], images: {} } : ownTemplate(own.meta, own.stored);
  const name = own === undefined ? typstFileName(sheet.sheet, input.period, output, input.t) : ownFileName(own.meta, input.period, output, input.language);
  if (output === "one") {
    const base64 = Object.fromEntries((own?.stored.images ?? []).map((image) => [imageKey(image.name), { base64: image.data }]));
    const hasImages = Object.keys(base64).length > 0;
    return { name, type: TYP_TYPE, part: singleFile({ library: TYPST_LIBRARY, template, data: { ...data, images: base64 }, images: hasImages }) };
  }
  const readme = readmeText({ t: input.t, locale: input.locale }, `template-${template.id}.typ`);
  return { name, type: ZIP_TYPE, part: zipStore(projectFiles({ library: TYPST_LIBRARY, template, data, images, readme })) };
}

/**
 * The starter's project zip in `language`: the starter template as `template-starter.typ` with its committed data, the
 * README of `t` and `locale`, named by `typ.starterFile` ("Startvorlage.zip").
 */
export function starterFile(language: "de" | "en", t: Translate, locale: Locale): TypstFile {
  const data = JSON.parse(STARTER_DATA[language]) as TypstFileData;
  const readme = readmeText({ t, locale }, `template-${TYPST_STARTERS[language].id}.typ`);
  return { name: t("typ.starterFile"), type: ZIP_TYPE, part: zipStore(projectFiles({ library: TYPST_LIBRARY, template: TYPST_STARTERS[language], data, images: {}, readme })) };
}
