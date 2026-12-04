// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import {
  NEW_STEPS,
  answersFor,
  parseAllowance,
  periodOf,
  setupOf,
  setupYear,
  stateOptions,
  yearChoices,
  yearsWith,
  endYearChoices,
} from "../../../src/ui/files/new-setup.ts";
import type { CountryMeta } from "../../../src/ui/worker/protocol.ts";

const de: CountryMeta = {
  id: "DE",
  nameKey: "country.DE",
  workWeek: { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 },
  regions: [
    { id: "BY", nameKey: "region.BY" },
    { id: "BE", nameKey: "region.BE" },
  ],
  localRules: [
    { id: "augsburg", regions: ["BY"], nameKey: "a", explanationKey: "ae", sources: [] },
    { id: "berlin-day", regions: ["BE"], nameKey: "b", explanationKey: "be", sources: [] },
    { id: "all", regions: ["BY", "BE"], nameKey: "c", explanationKey: "ce", sources: [] },
  ],
};
const today = { year: 2026, month: 9 };
const eves = { christmasEve: { de: "Heiligabend", en: "Christmas Eve" }, newYearsEve: { de: "Silvester", en: "New Year's Eve" } };

describe("parseAllowance", () => {
  it.each([
    ["30", 14400],
    ["27,5", 13200],
    ["27.5", 13200],
    ["0", 0],
    ["400", 192000],
    [" 30 ", 14400],
    ["27,25", 13080],
    ["27,55", 13224],
  ])("reads %j as %i units", (text, units) => {
    expect(parseAllowance(text)).toEqual({ ok: true, units });
  });

  it.each([
    ["abc", "format"],
    ["", "format"],
    ["+1", "format"],
    ["1.000,5", "format"],
    ["-", "format"],
    ["-1", "range"],
    ["-0,5", "range"],
    ["401", "range"],
    ["400,01", "range"],
    ["400,001", "range"],
    ["27,555", "decimals"],
    ["1,000", "decimals"],
    ["0.125", "decimals"],
  ])("refuses %j as %s", (text, error) => {
    expect(parseAllowance(text)).toEqual({ ok: false, error });
  });
});

describe("setupYear", () => {
  it.each([
    [{ year: 2026, month: 9 }, 2026],
    [{ year: 2026, month: 10 }, 2027],
    [{ year: 2026, month: 12 }, 2027],
    [{ year: 9998, month: 12 }, 9998],
  ])("%j gives %i", (ym, year) => {
    expect(setupYear(ym)).toBe(year);
  });
});

describe("yearsWith", () => {
  it("adds a chosen year outside the years in order, and keeps one inside them once", () => {
    expect(yearsWith([2025, 2026, 2027], 2030)).toEqual([2025, 2026, 2027, 2030]);
    expect(yearsWith([2025, 2026, 2027], 2020)).toEqual([2020, 2025, 2026, 2027]);
    expect(yearsWith([2025, 2026, 2027], 2026)).toEqual([2025, 2026, 2027]);
  });
});

describe("yearChoices", () => {
  it("offers this year −1 to this year +3", () => {
    expect(yearChoices({ year: 2026, month: 11 })).toEqual([2025, 2026, 2027, 2028, 2029]);
    expect(yearChoices({ year: 2026, month: 1 })).toEqual([2025, 2026, 2027, 2028, 2029]);
  });
  it("stays within the years a period may start in", () => {
    expect(yearChoices({ year: 9997, month: 5 })).toEqual([9996, 9997, 9998]);
    expect(yearChoices({ year: 1583, month: 5 })).toEqual([1583, 1584, 1585, 1586]);
  });
});

describe("endYearChoices", () => {
  it("reaches 36 months from the last start year's December", () => {
    expect(endYearChoices({ year: 2026, month: 11 })).toEqual([2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032]);
  });
  it("ends with the last year a period may end in", () => {
    expect(endYearChoices({ year: 9997, month: 5 })).toEqual([9996, 9997, 9998, 9999]);
  });
});

describe("periodOf", () => {
  it("gives a calendar year", () => {
    expect(periodOf({ kind: "calendarYear", year: 2027 })).toEqual({
      ok: true,
      range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
    });
  });
  it("gives a year and January", () => {
    expect(periodOf({ kind: "yearAndJanuary", year: 2027 })).toEqual({
      ok: true,
      range: { from: { year: 2027, month: 1 }, to: { year: 2028, month: 1 } },
    });
  });
  it("accepts custom periods up to 36 months", () => {
    expect(periodOf({ kind: "custom", from: { year: 2027, month: 3 }, to: { year: 2028, month: 2 } }).ok).toBe(true);
    expect(periodOf({ kind: "custom", from: { year: 2027, month: 1 }, to: { year: 2029, month: 12 } }).ok).toBe(true);
  });
  it("refuses more than 36 months", () => {
    expect(periodOf({ kind: "custom", from: { year: 2027, month: 1 }, to: { year: 2030, month: 1 } })).toEqual({
      ok: false,
      error: "tooLong",
    });
  });
  it("refuses an end before the start", () => {
    expect(periodOf({ kind: "custom", from: { year: 2027, month: 5 }, to: { year: 2027, month: 4 } })).toEqual({
      ok: false,
      error: "order",
    });
  });
  it("refuses years out of range", () => {
    expect(periodOf({ kind: "calendarYear", year: 1582 })).toEqual({ ok: false, error: "years" });
    expect(periodOf({ kind: "calendarYear", year: 9999 }).ok).toBe(true);
    expect(periodOf({ kind: "yearAndJanuary", year: 9999 })).toEqual({ ok: false, error: "years" });
    expect(periodOf({ kind: "custom", from: { year: 1582, month: 1 }, to: { year: 1583, month: 1 } })).toEqual({
      ok: false,
      error: "years",
    });
  });
});

describe("answersFor", () => {
  it("presets the answers from the country", () => {
    expect(answersFor(de, today)).toEqual({
      country: "DE",
      state: undefined,
      week: de.workWeek,
      minUnit: 240,
      period: { kind: "calendarYear", year: 2026 },
      allowance: "",
      options: {},
      eves: false,
    });
  });
});

describe("setupOf", () => {
  const full = { ...answersFor(de, today), state: "BY", allowance: "30" };

  it("lists the three steps in order", () => {
    expect(NEW_STEPS).toHaveLength(3);
    expect(NEW_STEPS).toEqual(["place", "workingTime", "periodAndAllowance"]);
  });
  it("puts a missing state on the place step", () => {
    expect(setupOf(answersFor(de, today), de, eves)).toEqual({ ok: false, step: "place", error: "noState" });
  });
  it("puts a state the country doesn't have on the place step", () => {
    expect(setupOf({ ...full, state: "XX" }, de, eves)).toEqual({ ok: false, step: "place", error: "noState" });
  });
  it("puts a wrong allowance on the step of the period and the allowance", () => {
    expect(setupOf({ ...full, allowance: "x" }, de, eves)).toEqual({
      ok: false,
      step: "periodAndAllowance",
      error: "allowanceFormat",
    });
    expect(setupOf({ ...full, allowance: "401" }, de, eves)).toEqual({
      ok: false,
      step: "periodAndAllowance",
      error: "allowanceRange",
    });
    expect(setupOf({ ...full, allowance: "27,555" }, de, eves)).toEqual({
      ok: false,
      step: "periodAndAllowance",
      error: "allowanceDecimals",
    });
  });
  it("puts a wrong period on the step of the period and the allowance", () => {
    const result = setupOf({ ...full, period: { kind: "calendarYear", year: 1500 } }, de, eves);
    expect(result).toEqual({ ok: false, step: "periodAndAllowance", error: "years" });
  });
  it("builds the setup with the local rules that are on and apply to the state", () => {
    const result = setupOf({ ...full, options: { augsburg: true, "berlin-day": true, all: false } }, de, eves);
    expect(result).toEqual({
      ok: true,
      setup: {
        country: "DE",
        state: "BY",
        options: { augsburg: true },
        week: de.workWeek,
        minUnit: 240,
        range: { from: { year: 2026, month: 1 }, to: { year: 2026, month: 12 } },
        allowance: 14400,
      },
    });
  });
  it("adds the labels of the eves", () => {
    const result = setupOf({ ...full, eves: true }, de, eves);
    expect(result.ok && result.setup.eves).toEqual(eves);
  });
});

describe("stateOptions", () => {
  const names: Record<string, string> = { "region.BY": "Bayern", "region.BE": "Berlin", "region.NI": "Niedersachsen", "region.OE": "Österreich-Land" };
  const country: CountryMeta = {
    ...de,
    regions: [
      { id: "NI", nameKey: "region.NI" },
      { id: "OE", nameKey: "region.OE" },
      { id: "BE", nameKey: "region.BE" },
      { id: "BY", nameKey: "region.BY" },
    ],
  };
  it("sorts the states by name in the given language", () => {
    const options = stateOptions(country, (key) => names[key] ?? key, "de");
    expect(options).toEqual([
      { value: "BY", label: "Bayern" },
      { value: "BE", label: "Berlin" },
      { value: "NI", label: "Niedersachsen" },
      { value: "OE", label: "Österreich-Land" },
    ]);
  });
  it("sorts by the names it is given", () => {
    const english: Record<string, string> = { "region.BY": "Bavaria", "region.BE": "Berlin", "region.NI": "Lower Saxony", "region.OE": "Austria-Land" };
    const options = stateOptions(country, (key) => english[key] ?? key, "en");
    expect(options.map((option) => option.value)).toEqual(["OE", "BY", "BE", "NI"]);
  });
});
