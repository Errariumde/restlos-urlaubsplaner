// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { calendarYear, monthsIn, shiftedByYear, yearAndJanuary } from "../../../src/engine/counting/period";

const ym = (year: number, month: number) => ({ year, month });

describe("calendarYear", () => {
  it("covers January to December", () => {
    expect(calendarYear(2027)).toEqual({ from: ym(2027, 1), to: ym(2027, 12) });
  });
  it("throws outside the supported years", () => {
    expect(() => calendarYear(1582)).toThrow(RangeError);
    expect(() => calendarYear(10000)).toThrow(RangeError);
  });
});

describe("yearAndJanuary", () => {
  it("covers the year and the following January", () => {
    const period = yearAndJanuary(2027);
    expect(period).toEqual({ from: ym(2027, 1), to: ym(2028, 1) });
    expect(monthsIn(period)).toBe(13);
  });
  it("ends in 9999-01 for 9998", () => {
    expect(yearAndJanuary(9998).to).toEqual(ym(9999, 1));
  });
  it("throws when the January is outside the supported years", () => {
    expect(() => yearAndJanuary(9999)).toThrow(RangeError);
  });
});

describe("shiftedByYear", () => {
  it("moves both ends one year on", () => {
    expect(shiftedByYear({ from: ym(2027, 3), to: ym(2028, 2) })).toEqual({
      from: ym(2028, 3),
      to: ym(2029, 2),
    });
  });
  it("throws when the end leaves the supported years", () => {
    expect(() => shiftedByYear({ from: ym(9998, 1), to: ym(9999, 12) })).toThrow(RangeError);
  });
});

describe("monthsIn", () => {
  it("counts the months inclusively", () => {
    expect(monthsIn({ from: ym(2027, 1), to: ym(2027, 12) })).toBe(12);
    expect(monthsIn({ from: ym(2027, 1), to: ym(2029, 12) })).toBe(36);
    expect(monthsIn({ from: ym(2027, 1), to: ym(2030, 1) })).toBe(37);
  });
  it("throws when a year is outside the supported years", () => {
    expect(() => monthsIn({ from: ym(1582, 1), to: ym(2027, 1) })).toThrow(RangeError);
  });
});
