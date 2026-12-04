// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import type { RefusalCode } from "../../../src/engine/file/report.ts";
import { SEVERITY, type Code } from "../../../src/engine/file/severity.ts";
import { LIMITS } from "../../../src/engine/file/limits.ts";
import { entrySentence, refusalSentence, subjectText } from "../../../src/ui/files/entries.ts";
import { formatNumber } from "../../../src/ui/i18n/format.ts";
import type { Catalog, Locale } from "../../../src/ui/i18n/locale.ts";
import type { ListedEntry } from "../../../src/ui/worker/protocol.ts";

const catalogs: Record<"de" | "en", Catalog> = {
  de: JSON.parse(readFileSync("src/ui/i18n/de.json", "utf8")) as Catalog,
  en: JSON.parse(readFileSync("src/ui/i18n/en.json", "utf8")) as Catalog,
};

type Translate = (key: string, args?: Record<string, string | number>) => string;

/**
 * Formats through the real catalogs. A missing key throws, so a sentence can't pass as its key; a missing
 * argument throws too (intl-messageformat's MissingValueError).
 */
function translate(locale: "de" | "en"): Translate {
  return (key, args) => {
    const message = catalogs[locale][key];
    if (message === undefined) throw new Error(`${key} is missing in ${locale}`);
    return String(new IntlMessageFormat(message, locale).format(args));
  };
}

function i18n(locale: "de" | "en"): { t: Translate; locale: Locale } {
  return { t: translate(locale), locale };
}

const LOCALES = ["de", "en"] as const;

/** Each code with the data reading gives it, so every select and argument of its sentence is used. */
const DATA: Partial<Record<Code, readonly Record<string, string | number | readonly string[]>[]>> = {
  missingValue: [{}, { oneOf: ["date", "match"] }],
  invalidValue: [{}, { oneOf: ["slot", "rgb"] }],
  unknownReference: [{ reference: "betrvg" }],
  textTooLong: [{ limit: 200 }, { limit: 2000 }],
  sourceTooLarge: [{ limit: "entriesPerSource" }, { limit: "exceptPerEntry" }],
  templateTooLarge: [{ limit: "typBytes" }],
  personalSourceInRuleSet: [{ type: "otherPlan" }, { type: "needed" }],
  partSuggested: [{ part: "start" }, { part: "end" }],
  imageDropped: ["type", "svg", "imageBytes", "templateImageBytes", "key", "unknown"].map((reason) => ({ reason, name: "logo.svg" })),
};

function entry(code: Code, data?: Record<string, string | number | readonly string[]>): ListedEntry {
  if (code === "checkSkipped") return { code, severity: "info", path: "" };
  const severity = SEVERITY[code];
  if (code === "neverApplies" || code === "leapYearLength" || code === "mixedRangeEnds") return { code, severity: "warning", path: "contract.rules[0]" };
  return (data === undefined ? { code, severity, path: "contract.rules[0]" } : { code, severity, path: "contract.rules[0]", data });
}

const ENGINE_CODES: readonly RefusalCode[] = [
  "notJson", "tooLarge", "limitExceeded", "unknownSchema", "newerSchema", "unknownKind", "settingsFile", "kindMismatch", "invalidCore",
];
const PAGE_CODES = ["notOneFile", "unreadable", "failed", "damagedCopy"] as const;
const LIMIT_KEYS = ["rules", "sources", "templates", "weekEntries", "references", "planDays", "overrides", "notes", "periodMonths", "sourceDays", "somethingNew"];

function expectSentence(text: string): void {
  expect(text.length).toBeGreaterThan(0);
  expect(text).not.toContain("{");
}

describe("entrySentence", () => {
  it("has a sentence for every code of reading and checking", () => {
    for (const locale of LOCALES) {
      for (const code of Object.keys(SEVERITY) as Code[]) {
        for (const data of DATA[code] ?? [undefined]) expectSentence(entrySentence(entry(code, data), i18n(locale)));
      }
    }
  });

  it.each(LOCALES)("names the dropped image and its reason in %s", (locale) => {
    const sentences = ["type", "svg", "imageBytes", "templateImageBytes", "key"].map((reason) => entrySentence(entry("imageDropped", { reason, name: "Logo Firma.svg" }), i18n(locale)));
    for (const sentence of sentences) expect(sentence).toContain("Logo Firma.svg");
    expect(new Set(sentences).size).toBe(5);
  });

  it("names the choices of a missing value", () => {
    const text = entrySentence(entry("missingValue", { oneOf: ["requiredAtMost", "requiredExactly", "mandatory"] }), i18n("en"));
    expect(text).toContain("requiredAtMost");
    expect(text).toContain("requiredExactly");
    expect(text).toContain("mandatory");
  });

  it("writes the length limit of a text as a number of the UI language", () => {
    expect(entrySentence(entry("textTooLong", { limit: 2000 }), i18n("en"))).toContain("2,000");
    expect(entrySentence(entry("textTooLong", { limit: 2000 }), i18n("de"))).toContain("2.000");
  });

  it("writes the count limits of a calendar source as LIMITS has them", () => {
    // The catalogs write the figures into the sentences, so a change of LIMITS must change the texts with it.
    for (const locale of LOCALES) {
      for (const limit of ["entriesPerSource", "exceptPerEntry"] as const) {
        expect(entrySentence(entry("sourceTooLarge", { limit }), i18n(locale))).toContain(formatNumber(LIMITS[limit], locale));
      }
    }
  });

  it("gives each value of a select its own sentence", () => {
    for (const locale of LOCALES) {
      for (const [code, variants] of Object.entries(DATA) as [Code, readonly Record<string, string | number | readonly string[]>[]][]) {
        const texts = variants.map((data) => entrySentence(entry(code, data), i18n(locale)));
        expect(new Set(texts).size).toBe(texts.length);
      }
    }
  });
});

describe("subjectText", () => {
  it("names a subject in the UI language, with its id and date", () => {
    const named = subjectText({ name: { de: "Heiligabend", en: "Christmas Eve" }, id: "christmas-eve" }, i18n("de"));
    // The id stands in parentheses after the name, not as a second item of a list.
    expect(named).toBe("Betrifft: Heiligabend (christmas-eve)");
    expect(subjectText({ name: "Silvester", id: "nye", date: "2027-12-31" }, i18n("en"))).toBe("About: Silvester (nye) and Friday, 31 December 2027");
    expect(subjectText({ id: "nye" }, i18n("en"))).toBe("About: nye");
    const dated = subjectText({ date: "2027-06-14" }, i18n("en"));
    expect(dated).toContain("June");
    expect(dated).toContain("2027");
    expect(subjectText(undefined, i18n("en"))).toBeUndefined();
  });

  it("names every value in both languages", () => {
    for (const locale of LOCALES) expectSentence(subjectText({ name: "Silvester", id: "nye", date: "2027-12-31" }, i18n(locale)) ?? "");
  });
});

describe("open.entry.unknownReference", () => {
  it("quotes the reference with the language's quotation marks", () => {
    expect(entrySentence(entry("unknownReference", { reference: "missing" }), i18n("de"))).toContain("„missing“");
    expect(entrySentence(entry("unknownReference", { reference: "missing" }), i18n("en"))).toContain("“missing”");
  });
});

describe("refusalSentence", () => {
  it("has a sentence for every refusal", () => {
    for (const locale of LOCALES) {
      const t = translate(locale);
      for (const code of [...ENGINE_CODES, ...PAGE_CODES]) expectSentence(refusalSentence({ code }, t));
      expectSentence(refusalSentence({ code: "notJson", data: { line: 3, column: 7 } }, t));
      for (const limit of LIMIT_KEYS) expectSentence(refusalSentence({ code: "limitExceeded", data: { limit } }, t));
    }
  });

  it("says where the JSON syntax error is", () => {
    const t = translate("en");
    const at = refusalSentence({ code: "notJson", data: { line: 3, column: 7 } }, t);
    expect(at).toContain("3");
    expect(at).toContain("7");
    const nowhere = refusalSentence({ code: "notJson" }, t);
    expect(nowhere).not.toContain("3");
    expect(nowhere).not.toContain("7");
  });

  it("writes each count limit as LIMITS has it", () => {
    // The catalogs write the figures into the sentences, so a change of LIMITS must change the texts with it.
    const counts = ["rules", "sources", "templates", "weekEntries", "references", "planDays", "overrides", "notes", "periodMonths", "sourceDays"] as const;
    for (const locale of LOCALES) {
      const t = translate(locale);
      for (const limit of counts) expect(refusalSentence({ code: "limitExceeded", data: { limit } }, t)).toContain(formatNumber(LIMITS[limit], locale));
    }
  });

  it("names the limit that was exceeded", () => {
    for (const locale of LOCALES) {
      const t = translate(locale);
      const texts = LIMIT_KEYS.map((limit) => refusalSentence({ code: "limitExceeded", data: { limit } }, t));
      expect(new Set(texts).size).toBe(texts.length);
      expect(refusalSentence({ code: "limitExceeded", data: { limit: "rules" } }, t)).not.toBe(refusalSentence({ code: "limitExceeded", data: { limit: "periodMonths" } }, t));
    }
  });
});
