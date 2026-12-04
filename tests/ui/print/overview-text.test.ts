// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days.ts";
import type { OverviewRow } from "../../../src/engine/export/overview.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";
import { allowanceText, cellDate, rowLabel, sumText, type I18n } from "../../../src/ui/print/overview-text.ts";

const catalogs: Record<"de" | "en", Catalog> = { de, en };
const i18nOf = (locale: "de" | "en"): I18n => ({
  t: (key, args) => String(new IntlMessageFormat(catalogs[locale][key] ?? key, locale).format(args)),
  locale,
});
const DE = i18nOf("de");
const EN = i18nOf("en");

const day = (iso: string): number => dayFromIso(iso);
const may = (from: string, to: string, units: number, partial: OverviewRow["partial"] = [], kind: OverviewRow["kind"] = "leave"): OverviewRow => ({
  id: `${kind}:${String(day(from))}`,
  kind,
  first: day(from),
  last: day(to),
  units,
  partial,
  left: 0,
});

describe("a row's label", () => {
  it("is one sentence with the dates, the days, the kind and the partial days", () => {
    const row = may("2027-05-10", "2027-05-14", 2160, [{ day: day("2027-05-14"), share: 240, place: "morning" }]);
    expect(rowLabel(row, DE)).toBe("10.05.–14.05.2027: 4½ Tage, Urlaub, 14.05.: ½ vormittags");
    expect(rowLabel(row, EN)).toBe("10/05–14/05/2027: 4½ days, leave, 14/05: ½ morning");
  });

  it("names a single day once, joins several notes as a list, and has every place", () => {
    const one = may("2027-12-24", "2027-12-24", 240, [{ day: day("2027-12-24"), share: 240, place: "afternoon" }], "mandatory");
    expect(rowLabel(one, DE)).toBe("24.12.2027: ½ Tag, Pflichturlaub, 24.12.: ½ nachmittags");
    const notes = may("2027-05-10", "2027-05-11", 600, [
      { day: day("2027-05-10"), share: 360, place: "start" },
      { day: day("2027-05-11"), share: 120, place: "end" },
      { day: day("2027-05-11"), share: 120, place: "middle" },
    ]);
    expect(rowLabel(notes, DE)).toBe("10.05.–11.05.2027: 1¼ Tage, Urlaub, 10.05.: ¾ ab Tagesbeginn, 11.05.: ¼ bis Tagesende und 11.05.: ¼ (Tagesmitte)");
  });

  it("gives the first date its year when the row runs into the next year, and shares down to 1/32", () => {
    const row = may("2027-12-30", "2028-01-03", 15);
    expect(rowLabel(row, DE)).toBe("30.12.2027–03.01.2028: 1/32 Tag, Urlaub");
    expect(rowLabel(row, EN)).toBe("30/12/2027–03/01/2028: 1/32 day, leave");
  });
});

describe("the sheet's texts", () => {
  it("the sum is per kind only when both kinds are printed", () => {
    expect(sumText({ lines: [], sum: { leave: 2160, mandatory: 0 } }, DE)).toBe("Summe: 4½");
    expect(sumText({ lines: [], sum: { leave: 2160, mandatory: 480 } }, DE)).toBe("Summe: 5½ (Urlaub 4½, Pflichturlaub 1)");
    expect(sumText({ lines: [], sum: { leave: 2160, mandatory: 480 } }, EN)).toBe("Total: 5½ (leave 4½, mandatory leave 1)");
  });

  it("the allowance block says it is the person's own planning, and how far over the allowance", () => {
    expect(allowanceText({ allowance: 14400, planned: 13440, remaining: 960 }, DE)).toBe("Kontingent 30 · Geplant 28 · Übrig 2 (laut eigener Planung)");
    expect(allowanceText({ allowance: 14400, planned: 14640, remaining: -240 }, DE)).toBe("Kontingent 30 · Geplant 30½ · ½ Tag über dem Kontingent (laut eigener Planung)");
    expect(allowanceText({ allowance: 14400, planned: 15360, remaining: -960 }, EN)).toBe("Allowance 30 · Planned 32 · 2 days over the allowance (as planned by me)");
  });

  it("a table date is the full date in numbers", () => {
    expect(cellDate(day("2027-05-10"), DE)).toBe("10.05.2027");
    expect(cellDate(day("2027-05-10"), EN)).toBe("10/05/2027");
  });
});
