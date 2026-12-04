// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The months of the pages that read or write a calendar file for some months: the iCal import page and a source's
// export page share the month selects (`ReadWindow.svelte`), and both export pages warn about a large file the same
// way (docs/dev/en/reference/calendar-sources.md, "Months and zone").
import type { PlanPeriod, YearMonth } from "../../engine/counting/types.ts";
import { MAX_DAY, MAX_YEAR, MIN_DAY, MIN_YEAR, dayFromYmd, daysInMonth, ymdFromDay } from "../../engine/days.ts";

/** Google Calendar takes files up to 1 MB. */
export const LARGE_BYTES = 1_000_000;

/** Why the months show an error: the first after the last, or a re-read refused for too many events. */
export type MonthsError = "order" | "tooMany";

/** What the month selects and the zone select of a page show and change (`ReadWindow.svelte`). */
export interface MonthsWindow {
  /** The months show. */
  readonly monthsShown: boolean;
  readonly from: YearMonth;
  readonly to: YearMonth;
  readonly years: readonly number[];
  readonly monthsError: MonthsError | undefined;
  readonly monthsMessage: string | undefined;
  /** The first month shows as invalid, with the line that describes it as its error. */
  readonly noneError: boolean;
  /** The line under the months that counts the events outside them. */
  readonly outsideLine: string | undefined;
  /** The zone shows. */
  readonly zoneShown: boolean;
  readonly zone: string;
  setMonth(end: "from" | "to", part: "year" | "month", value: number): void;
  setZone(zone: string): void;
}

/** The days the months start before and after the plan period, as the plan's computation window has them. */
const MARGIN_DAYS = 60;

/** The months a read starts with: the plan period with `MARGIN_DAYS` on either side, in whole months. */
export function presetMonths(period: PlanPeriod): { from: YearMonth; to: YearMonth } {
  const first = ymdFromDay(Math.max(MIN_DAY, dayFromYmd(period.from.year, period.from.month, 1) - MARGIN_DAYS));
  const last = ymdFromDay(Math.min(MAX_DAY, dayFromYmd(period.to.year, period.to.month, daysInMonth(period.to.year, period.to.month)) + MARGIN_DAYS));
  return { from: { year: first.year, month: first.month }, to: { year: last.year, month: last.month } };
}

export const monthIndex = (month: YearMonth): number => month.year * 12 + month.month;

/**
 * The years the month selects offer: ten on either side of the months a read of `period` starts with, and those of
 * `from` and `to`.
 */
export function yearsAround(period: PlanPeriod | undefined, from: YearMonth, to: YearMonth): readonly number[] {
  const preset = period === undefined ? { from, to } : presetMonths(period);
  const first = Math.max(MIN_YEAR, Math.min(preset.from.year - 10, from.year));
  const last = Math.min(MAX_YEAR, Math.max(preset.to.year + 10, to.year));
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}
