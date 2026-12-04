// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The README of the Typst project zip (docs/dev/en/reference/typst-export.md, "The project zip"), in the page's
// language. No Svelte module and no DOM, so Node can load it.
import { textLanguage, type Locale } from "../../i18n/locale.ts";
import type { I18n } from "../overview-text.ts";

/**
 * The README's name and text, with LF line endings; `projectFiles` writes them with CRLF. The name follows the
 * language of `locale`: pass the translator's `{t, locale}`, whose `locale` is the language of `t`, so name and text
 * agree. It ends with the way back into restlos for `template`, the template's file in the zip, such as
 * `template-starter.typ`.
 */
export function readmeText({ t, locale }: I18n, template: string): { name: "LIESMICH.txt" | "README.txt"; text: string } {
  const text = [
    t("typ.readme.title"),
    "",
    t("typ.readme.step1"),
    t("typ.readme.step2"),
    t("typ.readme.step3"),
    t("typ.readme.step4"),
    "",
    t("typ.readme.more"),
    "",
    t("typ.readme.folder"),
    "",
    t("typ.readme.back", { file: template }),
    "",
  ].join("\n");
  return { name: readmeName(locale), text };
}

/** The README's name in the language of `locale`. */
export const readmeName = (locale: Locale): "LIESMICH.txt" | "README.txt" => (textLanguage(locale) === "de" ? "LIESMICH.txt" : "README.txt");
