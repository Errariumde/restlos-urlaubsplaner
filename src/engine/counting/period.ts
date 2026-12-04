// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { assertYear } from "../days";
import type { PlanPeriod } from "./types";

/** January to December of `year`. Throws a RangeError when `year` is outside MIN_YEAR..MAX_YEAR. */
export function calendarYear(year: number): PlanPeriod {
  assertYear(year);
  return { from: { year, month: 1 }, to: { year, month: 12 } };
}

/** January of `year` to the following January. Throws a RangeError when either year is out of range. */
export function yearAndJanuary(year: number): PlanPeriod {
  assertYear(year);
  assertYear(year + 1);
  return { from: { year, month: 1 }, to: { year: year + 1, month: 1 } };
}

/** The same months one year later. Throws a RangeError when a year is out of range. */
export function shiftedByYear(range: PlanPeriod): PlanPeriod {
  assertYear(range.from.year);
  assertYear(range.to.year);
  assertYear(range.from.year + 1);
  assertYear(range.to.year + 1);
  return {
    from: { year: range.from.year + 1, month: range.from.month },
    to: { year: range.to.year + 1, month: range.to.month },
  };
}

/** The months of `range`, both ends inclusive. Throws a RangeError when a year is out of range. */
export function monthsIn(range: PlanPeriod): number {
  assertYear(range.from.year);
  assertYear(range.to.year);
  return (range.to.year - range.from.year) * 12 + (range.to.month - range.from.month) + 1;
}
