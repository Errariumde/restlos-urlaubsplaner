// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import de from "../../../../src/ui/i18n/de.json";
import en from "../../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../../src/ui/i18n/locale.ts";
import { readmeText } from "../../../../src/ui/print/typst/readme.ts";

const catalogs: Record<"de" | "en", Catalog> = { de, en };
const tOf = (language: "de" | "en") => (key: string, args?: Record<string, string | number>) => String(new IntlMessageFormat(catalogs[language][key] ?? key, language).format(args));

describe("readmeText", () => {
  it.each<["de" | "en", string]>([
    ["de", "LIESMICH.txt"],
    ["en", "README.txt"],
  ])("writes the catalog's README in %s as %s", (language, name) => {
    const readme = readmeText({ t: tOf(language), locale: language }, "template-starter.typ");
    expect(readme.name).toBe(name);
    expect(readme.text).toBe(
      [
        catalogs[language]["typ.readme.title"],
        "",
        catalogs[language]["typ.readme.step1"],
        catalogs[language]["typ.readme.step2"],
        catalogs[language]["typ.readme.step3"],
        catalogs[language]["typ.readme.step4"],
        "",
        catalogs[language]["typ.readme.more"],
        "",
        catalogs[language]["typ.readme.folder"],
        "",
        tOf(language)("typ.readme.back", { file: "template-starter.typ" }),
        "",
      ].join("\n"),
    );
  });

  it.each([
    ["de", "Zurück in restlos: Öffne „Drucken…“, dann „Mit Typst als PDF“ und „Vorlagen…“, und lade template-starter.typ mit „Vorlage laden…“. Danach wählst du die Vorlage unter „Vorlage“ in „Mit Typst als PDF“.\n"],
    ["en", "Back in restlos: open “Print…”, then “As a PDF with Typst” and “Templates…”, and load template-starter.typ with “Load template…”. Then you choose the template under “Template” in “As a PDF with Typst”.\n"],
  ] as const)("ends in %s with the way back into restlos for the template's file", (language, end) => {
    expect(readmeText({ t: tOf(language), locale: language }, "template-starter.typ").text.endsWith(`\n\n${end}`)).toBe(true);
  });

  it.each(["en-XA", "en-XB"] as const)("names the README of the pseudo-locale %s as the English one", (locale) => {
    expect(readmeText({ t: tOf("en"), locale }, "template-starter.typ").name).toBe("README.txt");
  });

  it.each(["de", "en"] as const)("numbers the four steps and names the commands and files in %s", (language) => {
    const { text } = readmeText({ t: tOf(language), locale: language }, "template-starter.typ");
    expect(text).toMatch(/^1\. .*\n2\. .*typst watch plan\.typ.*\n3\. .*plan\.pdf.*\n4\. .*(HIER ÄNDERN|CHANGE HERE)/mu);
    expect(text).toContain("data.json");
    expect(text).toContain("typst.app");
    expect(text).not.toMatch(/\r/u);
  });
});
