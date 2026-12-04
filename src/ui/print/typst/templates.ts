// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The Typst library and the built-in templates as the page bundles them (docs/dev/en/reference/typst-export.md,
// "Downloads"), and the starter template with its data in each language: their text, through Vite's `?raw`.
import type { TypstTemplate } from "../../../export/typst/single.ts";
import type { SheetKind } from "../sheet.ts";
import band from "../../../../templates/typst/band.typ?raw";
import overview from "../../../../templates/typst/overview.typ?raw";
import library from "../../../../templates/typst/restlos.typ?raw";
import starterDataDe from "../../../../templates/typst/starter-data-de.json?raw";
import starterDataEn from "../../../../templates/typst/starter-data-en.json?raw";
import starterDe from "../../../../templates/typst/starter-de.typ?raw";
import starterEn from "../../../../templates/typst/starter-en.typ?raw";
import tiles from "../../../../templates/typst/tiles.typ?raw";

/** The helper library `restlos.typ`. */
export const TYPST_LIBRARY: string = library;

/** The built-in template of each sheet, with the English name of its header. */
export const TYPST_TEMPLATES: Readonly<Record<SheetKind, TypstTemplate>> = {
  overview: { id: "overview", name: "Leave overview", text: overview },
  band: { id: "band", name: "Year band", text: band },
  tiles: { id: "tiles", name: "Month tiles", text: tiles },
};

/** The starter template of each language, the commented overview a person begins an own template with. */
export const TYPST_STARTERS: Readonly<Record<"de" | "en", TypstTemplate>> = {
  de: { id: "starter", name: "Startvorlage", text: starterDe },
  en: { id: "starter", name: "Starter template", text: starterEn },
};

/** The starter's data in each language, as the text of its JSON file: the example plan's leave overview. */
export const STARTER_DATA: Readonly<Record<"de" | "en", string>> = { de: starterDataDe, en: starterDataEn };
