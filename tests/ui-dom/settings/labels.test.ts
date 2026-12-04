// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";
import { settingName, settingValue } from "../../../src/ui/settings/labels.ts";
import type { Settings } from "../../../src/ui/state/settings.svelte.ts";

const catalogs: Record<"de" | "en", Catalog> = { de, en };

const translate =
  (locale: "de" | "en") =>
  (key: string, args?: Record<string, string | number>): string => {
    const message = catalogs[locale][key];
    if (message === undefined) throw new Error(`${key} is missing in ${locale}`);
    return String(new IntlMessageFormat(message, locale).format(args));
  };

const NOW: Settings = {
  language: undefined,
  mode: "auto",
  scheme: "standard",
  view: "tiles",
  weeks: true,
  align: false,
  shortcuts: true,
  recovery: true,
  halves: { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } },
};
const THEN: Settings = {
  language: "de",
  mode: "dark",
  scheme: "contrast",
  view: "columns",
  weeks: false,
  align: true,
  shortcuts: false,
  recovery: false,
  halves: { morning: { from: 420, to: 660 }, afternoon: { from: 690, to: 930 } },
};

describe.each([
  [
    "de",
    {
      language: ["Sprache", "Englisch", "Deutsch"],
      mode: ["Darstellung", "Automatisch", "Dunkel"],
      scheme: ["Farbschema", "Standard", "Hoher Kontrast"],
      view: ["Ansicht", "Kacheln", "Spalten"],
      weeks: ["Kalenderwochen", "an", "aus"],
      align: ["Nach Wochentag ausrichten", "aus", "an"],
      shortcuts: ["Tastenkürzel mit einer Taste", "an", "aus"],
      recovery: ["Wiederherstellungskopien behalten", "an", "aus"],
      halves: ["Halbtagszeiten", "08:00–12:00 und 12:30–16:30", "07:00–11:00 und 11:30–15:30"],
    },
  ],
  [
    "en",
    {
      language: ["Language", "English", "German"],
      mode: ["Color mode", "Auto", "Dark"],
      scheme: ["Color scheme", "Standard", "High contrast"],
      view: ["View", "Tiles", "Columns"],
      weeks: ["Calendar weeks", "on", "off"],
      align: ["Align by weekday", "off", "on"],
      shortcuts: ["Single-key shortcuts", "on", "off"],
      recovery: ["Keep recovery copies", "on", "off"],
      halves: ["Half-day times", "08:00–12:00 and 12:30–16:30", "07:00–11:00 and 11:30–15:30"],
    },
  ],
] as const)("in %s", (locale, texts) => {
  const t = translate(locale);

  it.each(Object.keys(texts) as (keyof Settings)[])("the name and the values of %s", (field) => {
    const [name, now, then] = texts[field];
    expect(settingName(field, t)).toBe(name);
    expect(settingValue(field, NOW, "en", t, locale)).toBe(now);
    expect(settingValue(field, THEN, "de", t, locale)).toBe(then);
  });

  it("the colorblind-friendly scheme", () => {
    expect(settingValue("scheme", { ...NOW, scheme: "cvd" }, "en", t, locale)).toBe(locale === "de" ? "Farbenblind-freundlich" : "Colorblind-friendly");
  });

  it("the light mode", () => {
    expect(settingValue("mode", { ...NOW, mode: "light" }, "en", t, locale)).toBe(locale === "de" ? "Hell" : "Light");
  });
});

it("the rows of the import page", () => {
  const row = (locale: "de" | "en", field: keyof Settings): string => {
    const t = translate(locale);
    return t("settings.import.change", { name: settingName(field, t), from: settingValue(field, NOW, "en", t, locale), to: settingValue(field, THEN, "de", t, locale) });
  };
  expect((["language", "mode", "weeks", "halves"] as const).map((field) => row("de", field))).toEqual([
    "Sprache: jetzt Englisch, danach Deutsch.",
    "Darstellung: jetzt Automatisch, danach Dunkel.",
    "Kalenderwochen: jetzt an, danach aus.",
    "Halbtagszeiten: jetzt 08:00–12:00 und 12:30–16:30, danach 07:00–11:00 und 11:30–15:30.",
  ]);
  expect(row("en", "language")).toBe("Language: now English, then German.");
});
