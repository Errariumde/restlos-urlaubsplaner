// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days.ts";
import type { EventPlace, HolidayEvent, LeaveEvent } from "../../../src/engine/export/ics-events.ts";
import { DEFAULT_HALVES } from "../../../src/engine/file/ics.ts";
import { placeEvents } from "../../../src/export/ics/place.ts";
import { safeText } from "../../../src/export/text.ts";
import { calendarName, defaultTitle, ICS_TYPE, icsFileName, makeIcs, maxTitleLength, titleOf } from "../../../src/ui/export/ics-file.ts";
import type { IdCrypto } from "../../../src/ui/export/ids.ts";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";
import type { IcsExport } from "../../../src/ui/worker/protocol.ts";

const { crypto } = globalThis as unknown as { readonly crypto: IdCrypto };

const catalogs: Record<"de" | "en", Catalog> = {
  de: JSON.parse(readFileSync("src/ui/i18n/de.json", "utf8")) as Catalog,
  en: JSON.parse(readFileSync("src/ui/i18n/en.json", "utf8")) as Catalog,
};
const i18nOf = (locale: "de" | "en") => ({
  locale,
  t: (key: string, args?: Record<string, string | number>): string => {
    const message = catalogs[locale][key];
    return message === undefined ? key : String(new IntlMessageFormat(message, locale).format(args));
  },
});
const LOCALES = ["de", "en"] as const;

const DAY = dayFromIso("2027-05-03");
const span = (from: number, to: number) => ({ date: DAY, from, to, kind: "leave" as const });
const whole: LeaveEvent = { kind: "leave", first: DAY, last: DAY, spans: [span(0, 480)] };
const partial = (place: EventPlace, share: number): LeaveEvent => ({
  kind: "leave", first: DAY, last: DAY, position: { from: 0, to: share }, share, place, spans: [span(0, share)],
});
const holiday: HolidayEvent = { kind: "holiday", first: DAY + 3, last: DAY + 3, ruleId: "ascension", nameKey: "holiday.ascension-day", substitute: false };
const YEAR = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
const YEARS = { from: { year: 2027, month: 7 }, to: { year: 2028, month: 1 } };

const points = (text: string): number => [...text].length;

describe("titleOf", () => {
  it.each<["de" | "en", LeaveEvent | HolidayEvent, string]>([
    ["de", whole, "Anna – Urlaub"],
    ["de", { ...whole, position: { from: 0, to: 240 } }, "Anna – Urlaub"],
    ["de", partial("morning", 240), "Anna – Urlaub (½, vormittags)"],
    ["de", partial("afternoon", 120), "Anna – Urlaub (¼, nachmittags)"],
    ["de", partial("start", 360), "Anna – Urlaub (¾, ab Tagesbeginn)"],
    ["de", partial("end", 255), "Anna – Urlaub (17/32, bis Tagesende)"],
    ["de", partial("middle", 45), "Anna – Urlaub (3/32)"],
    ["de", holiday, "Christi Himmelfahrt"],
    ["en", whole, "Anna – Urlaub"],
    ["en", partial("morning", 240), "Anna – Urlaub (½, morning)"],
    ["en", partial("afternoon", 120), "Anna – Urlaub (¼, afternoon)"],
    ["en", partial("start", 360), "Anna – Urlaub (¾, from the start of the day)"],
    ["en", partial("end", 255), "Anna – Urlaub (17/32, until the end of the day)"],
    ["en", partial("middle", 45), "Anna – Urlaub (3/32)"],
    ["en", holiday, "Ascension Day"],
  ])("in %s gives %o the title %s", (locale, event, title) => {
    expect(titleOf(event, " Anna – Urlaub\n", i18nOf(locale))).toBe(title);
  });

  it.each(["{share}", "<b>x</b>", "'{'", "a{b, select, other {x}}", "#"])("takes the title %s as it is", (title) => {
    for (const locale of LOCALES) expect(titleOf(partial("middle", 240), title, i18nOf(locale))).toBe(`${title} (½)`);
  });

  it("makes the field's text safe", () => {
    expect(titleOf(whole, "‮A\r\nB\0\ud800", i18nOf("de"))).toBe("A B�");
  });
});

describe("maxTitleLength", () => {
  it.each(LOCALES)("in %s leaves room for every place and share, and one code point more wouldn't", (locale) => {
    const i18n = i18nOf(locale);
    const max = maxTitleLength(i18n);
    const longest = (length: number): number => {
      let most = 0;
      for (const place of ["morning", "afternoon", "start", "end", "middle"] as const) {
        for (let share = 1; share < 480; share++) most = Math.max(most, points(titleOf(partial(place, share), "😀".repeat(length), i18n)));
      }
      return Math.max(most, points(calendarName("😀".repeat(length), YEARS, i18n)));
    };
    expect(longest(max)).toBe(100);
    expect(longest(max + 1)).toBe(101);
    expect(max).toBe({ de: 74, en: 63 }[locale]);
  });

  it.each(LOCALES)("in %s every holiday's name fits", (locale) => {
    for (const [key, text] of Object.entries(catalogs[locale])) {
      if (key.startsWith("holiday.")) expect(safeText(text)).toBe(text);
    }
  });
});

describe("the names", () => {
  it.each<["de" | "en", boolean, string]>([["de", false, "Urlaub"], ["de", true, "Urlaub (Beispiel)"], ["en", false, "Leave"], ["en", true, "Leave (example)"]])(
    "in %s, example %s, the title is preset to %s",
    (locale, example, title) => expect(defaultTitle(example, i18nOf(locale))).toBe(title),
  );

  it("the calendar's name is the safe title with the period's years", () => {
    for (const locale of LOCALES) {
      expect(calendarName(" Anna\n", YEAR, i18nOf(locale))).toBe("Anna 2027");
      expect(calendarName("Anna", YEARS, i18nOf(locale))).toBe("Anna 2027–2028");
    }
  });

  it.each<[string, string]>([
    ["Urlaub", "Urlaub_2027-2028.ics"],
    ["Anna – Urlaub", "Anna - Urlaub_2027-2028.ics"],
    ["", "restlos_2027-2028.ics"],
    ["///", "restlos_2027-2028.ics"],
    ["../../etc/passwd", "etc-passwd_2027-2028.ics"],
    ['a/b\\c:d*e?f"g<h>i|j', "a-b-c-d-e-f-g-h-i-j_2027-2028.ics"],
    ["a\0b\r\nc‮d", "ab cd_2027-2028.ics"],
    ["CON", "CON__2027-2028.ics"],
    ["😀", "restlos_2027-2028.ics"],
    ["a\ud800b", "a-b_2027-2028.ics"],
    ["x".repeat(500), `${"x".repeat(100)}_2027-2028.ics`],
  ])("the file of %j is %s", (title, name) => expect(icsFileName(title, YEARS)).toBe(name));

  it("the file's name names one year once", () => expect(icsFileName("Urlaub", YEAR)).toBe("Urlaub_2027.ics"));
});

describe("makeIcs", () => {
  const plan = { id: "plan-1", revision: 7, period: YEAR };
  const placed = placeEvents(plan, [partial("morning", 240), holiday], DEFAULT_HALVES, "Europe/Berlin");
  const made: IcsExport = { plan, placed, zone: "Europe/Berlin", leftOut: 0, unsaved: false };
  const now = Date.UTC(2026, 10, 25, 12, 34, 56, 789);

  it("makes the file of one moment", async () => {
    const i18n: { locale: "de" | "en"; t: ReturnType<typeof i18nOf>["t"] } = i18nOf("de");
    const making = makeIcs({ made, title: "Urlaub", now, crypto, i18n });
    // A switch of the language after the press changes nothing.
    Object.assign(i18n, i18nOf("en"));
    const file = await making;
    expect(file.name).toBe("Urlaub_2027.ics");
    expect(file.fixed).toBe(true);
    const lines = file.text.split("\r\n");
    expect(lines).toContain("X-WR-CALNAME:Urlaub 2027");
    expect(lines).toContain("X-RESTLOS-ZONE:Europe/Berlin");
    expect(lines.filter((line) => line === "DTSTAMP:20261125T123456Z")).toHaveLength(2);
    expect(lines.filter((line) => /^(UID|SUMMARY):/.test(line))).toEqual([
      "UID:ec99124e-1f10-836e-ff96-f90bafcc23ca",
      "SUMMARY:Urlaub (½\\, vormittags)",
      expect.stringMatching(/^UID:[0-9a-f-]{36}$/),
      "SUMMARY:Christi Himmelfahrt",
    ]);
  });

  it("without WebCrypto, two files differ only in their ids", async () => {
    const random: IdCrypto = { getRandomValues: (array) => crypto.getRandomValues(array) };
    const [first, second] = await Promise.all([0, 1].map(() => makeIcs({ made, title: "Urlaub", now, crypto: random, i18n: i18nOf("de") })));
    expect([first!.fixed, second!.fixed]).toEqual([false, false]);
    expect(first!.text).not.toBe(second!.text);
    const rest = (text: string): string => text.replace(/^UID:.*$/gm, "UID");
    expect(rest(first!.text)).toBe(rest(second!.text));
  });

  it("is calendar text in UTF-8", () => expect(ICS_TYPE).toBe("text/calendar;charset=utf-8"));
});
