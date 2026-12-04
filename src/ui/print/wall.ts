// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The pages of the two wall sheets (docs/dev/en/reference/print.md, "The year band" and "The month tiles"), from the
// calendar views' month and week layout.
import type { PlanPeriod } from "../../engine/counting/types.ts";
import type { DayNumber, Weekday } from "../../engine/days.ts";
import { columnRows, offsetInWeek, periodMonths, tileWeeks, type MonthBlock, type TileWeek } from "../calendar/months.ts";

/** Months per page of the year band, and of the month tiles (3 columns of 5). */
export const BAND_MONTHS = 13;
export const TILE_MONTHS = 15;
/** Tiles side by side in a row of a page. */
export const TILE_COLUMNS = 3;

/** The year band's month head: with the year when the period spans more than one calendar year, else the month alone. */
export const bandMonthHead = (period: PlanPeriod): "monthYear" | "month" => (period.from.year !== period.to.year ? "monthYear" : "month");

/** One page of the year band: its months as columns and its rows, as `columnRows` gives them. */
export interface BandPage {
  readonly months: readonly MonthBlock[];
  readonly rows: readonly (readonly (DayNumber | null)[])[];
  /** With alignment, the day of the first row: a day that starts a week, for the rows' weekday names. */
  readonly firstRowDay: DayNumber;
}

export interface TileMonth {
  readonly month: MonthBlock;
  readonly weeks: readonly TileWeek[];
}

/** `items` in pieces of `size`, the last one shorter. */
function pieces<T>(items: readonly T[], size: number): T[][] {
  const all: T[][] = [];
  for (let start = 0; start < items.length; start += size) all.push(items.slice(start, start + size));
  return all;
}

/**
 * The year band's pages: 13 months each, the rest on the next page. Without alignment a page has 31 rows, one per
 * day of the month; with it, as many weekday rows as its months need.
 */
export function bandPages(period: PlanPeriod, align: boolean, weekStart: Weekday): BandPage[] {
  return pieces(periodMonths(period), BAND_MONTHS).map((months) => ({
    months,
    rows: columnRows(months, align, weekStart),
    firstRowDay: months[0]!.first - offsetInWeek(months[0]!.first, weekStart),
  }));
}

/** The month tiles' pages: 15 months each, with their week rows. */
export function tilePages(period: PlanPeriod, weekStart: Weekday): TileMonth[][] {
  return pieces(
    periodMonths(period).map((month) => ({ month, weeks: tileWeeks(month, weekStart) })),
    TILE_MONTHS,
  );
}

/** A page's tiles in rows of 3, the last one shorter: the page breaks only between two rows. */
export function tileRows(page: readonly TileMonth[]): TileMonth[][] {
  return pieces(page, TILE_COLUMNS);
}
