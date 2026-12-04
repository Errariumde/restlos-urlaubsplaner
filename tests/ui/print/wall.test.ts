// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { dayFromYmd, weekdayOf } from "../../../src/engine/days.ts";
import { bandMonthHead, bandPages, tilePages, tileRows } from "../../../src/ui/print/wall.ts";

const months = (count: number) => {
  const to = 2027 * 12 + count - 1;
  return { from: { year: 2027, month: 1 }, to: { year: Math.floor(to / 12), month: (to % 12) + 1 } };
};

describe("the year band's month head", () => {
  it("names the year only when the period spans more than one calendar year", () => {
    expect(bandMonthHead(months(12))).toBe("month");
    expect(bandMonthHead({ from: { year: 2027, month: 4 }, to: { year: 2028, month: 3 } })).toBe("monthYear");
  });
});

describe("the year band's pages", () => {
  it("puts a year on one page with a row per day of the month", () => {
    const pages = bandPages(months(12), false, "mon");
    expect(pages).toHaveLength(1);
    expect(pages[0]!.months).toHaveLength(12);
    expect(pages[0]!.rows).toHaveLength(31);
    expect(pages[0]!.rows[0]![0]).toBe(dayFromYmd(2027, 1, 1));
    // 31 February doesn't exist.
    expect(pages[0]!.rows[30]![1]).toBeNull();
  });

  it("puts 13 months on a page and the rest on the next: a 36-month plan has three", () => {
    expect(bandPages(months(13), false, "mon").map((page) => page.months.length)).toEqual([13]);
    const pages = bandPages(months(36), false, "mon");
    expect(pages.map((page) => page.months.length)).toEqual([13, 13, 10]);
    expect(pages[1]!.months[0]!.first).toBe(dayFromYmd(2028, 2, 1));
    expect(pages[2]!.months.at(-1)!.last).toBe(dayFromYmd(2029, 12, 31));
  });

  it("aligned by weekday, starts every page's rows on the week start, at most 37 rows", () => {
    for (const weekStart of ["mon", "sun"] as const) {
      for (const page of bandPages(months(36), true, weekStart)) {
        expect(weekdayOf(page.firstRowDay)).toBe(weekStart);
        expect(page.rows.length).toBeLessThanOrEqual(37);
        page.months.forEach((month, column) => {
          const row = page.rows.findIndex((cells) => cells[column] === month.first);
          expect(row).toBeGreaterThanOrEqual(0);
          expect((month.first - page.firstRowDay - row) % 7).toBe(0);
        });
      }
    }
  });
});

describe("the month tiles' pages", () => {
  it("puts 15 months on a page: a year on one, a 36-month plan on three", () => {
    expect(tilePages(months(12), "mon").map((page) => page.length)).toEqual([12]);
    expect(tilePages(months(36), "mon").map((page) => page.length)).toEqual([15, 15, 6]);
  });

  it("gives each month its week rows, at most six", () => {
    for (const page of tilePages(months(36), "sun")) {
      for (const { month, weeks } of page) {
        expect(weeks.length).toBeLessThanOrEqual(6);
        expect(weeks.flatMap((week) => week.cells).filter((day) => day !== null)).toHaveLength(month.last - month.first + 1);
      }
    }
  });

  it("puts a page's tiles in rows of three, in order", () => {
    const [page] = tilePages(months(14), "mon");
    const rows = tileRows(page!);
    expect(rows.map((row) => row.length)).toEqual([3, 3, 3, 3, 2]);
    expect(rows.flat()).toEqual(page);
  });
});
