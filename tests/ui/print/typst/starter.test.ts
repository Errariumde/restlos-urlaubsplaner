// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The starter template's files (docs/dev/en/reference/typst-export.md, "The templates"): the committed data is what
// the data builder gives for the example plan today, and each starter's first lines are a template's.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { templateHeader } from "../../../../src/export/typst/header.ts";
import { loadTemplate } from "../../../../src/ui/print/typst/load.ts";
import { starterData, starterDataPath } from "../../../../scripts/typst-starter.ts";

const NAMES = { de: "Startvorlage", en: "Starter template" } as const;

describe.each(["de", "en"] as const)("the starter in %s", (language) => {
  const text = readFileSync(`templates/typst/starter-${language}.typ`, "utf8");

  it("has committed data equal to the example plan's overview with every row ticked, as the builder gives it", () => {
    const committed = readFileSync(starterDataPath(language), "utf8");
    expect(committed, "the committed starter data differs from the builder's: run npm run reference:typst").toBe(starterData(language));
    const data = JSON.parse(committed) as { sheet: string; language: string; heading: string; overview: { name: string; lines: unknown[] } };
    expect(data).toMatchObject({ sheet: "overview", language, overview: { name: "" } });
    expect(data.heading).toBe(language === "de" ? "Urlaubsübersicht 2027" : "Leave overview 2027");
  });

  it("has the library's import on line 1 and its header on line 2", () => {
    expect(text.split("\n").slice(0, 2)).toEqual(['#import "restlos.typ": *', `// restlos-template: api=1 typst=0.14 sheet=overview name=${NAMES[language]}`]);
    expect(templateHeader(text)).toEqual({ api: 1, typst: "0.14", sheet: "overview", name: NAMES[language] });
  });

  it("loads as an own template, without calls that read other files", () => {
    expect(loadTemplate(text, `starter-${language}.typ`)).toMatchObject({ name: NAMES[language], sheet: "overview", calls: [] });
  });
});
