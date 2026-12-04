// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { ruleSetNote } from "../../../src/ui/allowance/rule-set-note.ts";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";

const catalogs: Record<"de" | "en", Catalog> = {
  de: JSON.parse(readFileSync("src/ui/i18n/de.json", "utf8")) as Catalog,
  en: JSON.parse(readFileSync("src/ui/i18n/en.json", "utf8")) as Catalog,
};

const t =
  (locale: "de" | "en") =>
  (key: string, args?: Record<string, string | number>): string => {
    const message = catalogs[locale][key];
    return message === undefined ? key : String(new IntlMessageFormat(message, locale).format(args));
  };

// The note in the place of the allowance (docs/dev/en/reference/rule-sets.md, "The rule set on screen").
describe("ruleSetNote", () => {
  it("names the preview year and the way to a plan", () => {
    expect(ruleSetNote({ previewYear: 2027, state: "BY" }, t("de"))).toEqual([
      "Ein Regelwerk hat keinen Zeitraum, kein Kontingent und keinen Urlaub. Der Kalender zeigt, wie viel an jedem Tag des Jahres 2027 zu arbeiten ist.",
      "Einen eigenen Plan legst du mit „Neuer Plan…“ → „Aus Regelwerk-Datei…“ an.",
    ]);
    expect(ruleSetNote({ previewYear: 2027, state: "BY" }, t("en"))).toEqual([
      "A rule set has no period, allowance or leave. The calendar shows how much work each day of 2027 has.",
      "To make your own plan, choose “New plan…” → “From rule set file…”.",
    ]);
  });

  it("says what a rule set without a state shows, before the way to a plan", () => {
    expect(ruleSetNote({ previewYear: 2028, state: undefined }, t("de"))).toEqual([
      "Ein Regelwerk hat keinen Zeitraum, kein Kontingent und keinen Urlaub. Der Kalender zeigt, wie viel an jedem Tag des Jahres 2028 zu arbeiten ist.",
      "Ohne Bundesland zeigt der Kalender nur die bundesweiten Feiertage; ein neuer Plan fragt nach dem Bundesland.",
      "Einen eigenen Plan legst du mit „Neuer Plan…“ → „Aus Regelwerk-Datei…“ an.",
    ]);
    expect(ruleSetNote({ previewYear: 2028, state: undefined }, t("en"))[1]).toBe(
      "Without a state the calendar shows only the nationwide holidays; a new plan asks for the state.",
    );
  });
});
