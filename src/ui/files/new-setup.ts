// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { calendarYear, monthsIn, yearAndJanuary } from "../../engine/counting/period.ts";
import type { PlanPeriod, YearMonth } from "../../engine/counting/types.ts";
import { MAX_YEAR, MIN_YEAR, type Weekday } from "../../engine/days.ts";
import type { NewSetup } from "../../engine/file/new.ts";
import type { Text } from "../../engine/file/types.ts";
import { LIMITS } from "../../engine/file/limits.ts";
import { UNITS_PER_DAY, type Units } from "../../engine/weight.ts";
import type { CountryMeta } from "../worker/protocol.ts";

/** The most days of allowance the setup accepts. */
const MAX_ALLOWANCE_DAYS = LIMITS.allowanceDays;

/** The error codes of `setupOf` for the errors of `parseAllowance`. */
const ALLOWANCE_ERRORS = { format: "allowanceFormat", range: "allowanceRange", decimals: "allowanceDecimals" } as const;

/** The smallest leave unit the setup starts with: half a day. */
const DEFAULT_MIN_UNIT: Units = UNITS_PER_DAY / 2;

/** The most decimal places the allowance takes: hundredths of a day. */
const ALLOWANCE_DECIMALS = 2;

/** Digits with an optional decimal comma or point, and a minus sign only to tell a number below 0. */
const ALLOWANCE_FORMAT = /^(-?)(\d+)(?:[.,](\d+))?$/;

/**
 * Reads the allowance in days: digits with an optional decimal comma or point and at most two decimal places,
 * spaces at the ends ignored, no thousands separator. The value is in units, rounded to the nearest unit, and lies
 * in 0..400 days. A number with a minus sign or over 400 days is `range`, one with more decimal places `decimals`,
 * anything else that isn't such a number `format`.
 */
export function parseAllowance(text: string): { ok: true; units: Units } | { ok: false; error: "format" | "range" | "decimals" } {
  const match = ALLOWANCE_FORMAT.exec(text.trim());
  if (match === null) return { ok: false, error: "format" };
  const [, sign = "", wholeText = "", fraction = ""] = match;
  const whole = Number(wholeText);
  const over = whole > MAX_ALLOWANCE_DAYS || (whole === MAX_ALLOWANCE_DAYS && /[1-9]/.test(fraction));
  if (sign !== "" || over) return { ok: false, error: "range" };
  if (fraction.length > ALLOWANCE_DECIMALS) return { ok: false, error: "decimals" };
  const scale = 10 ** fraction.length;
  const hundredths = whole * scale + (fraction === "" ? 0 : Number(fraction));
  return { ok: true, units: Math.round((hundredths * UNITS_PER_DAY) / scale) };
}

/** The year a new plan starts in: this year until September, the next from October, never beyond the last preset year. */
export function setupYear(today: YearMonth): number {
  const year = today.month >= 10 ? today.year + 1 : today.year;
  return Math.min(year, MAX_YEAR - 1);
}

/** The years from `first` to `last` that lie within `MIN_YEAR` and `top`. */
function yearsBetween(first: number, last: number, top: number): number[] {
  const years: number[] = [];
  for (let year = Math.max(first, MIN_YEAR); year <= Math.min(last, top); year++) years.push(year);
  return years;
}

/** `years` with `chosen` added in order, so a year chosen outside them still shows in a year select. */
export function yearsWith(years: readonly number[], chosen: number): number[] {
  return years.includes(chosen) ? [...years] : [...years, chosen].sort((a, b) => a - b);
}

/**
 * The years the period step offers for a preset and for a custom period's first month: this year −1 to this year
 * +3, as far as a period may start (the year and the January after must both be readable).
 */
export function yearChoices(today: YearMonth): number[] {
  return yearsBetween(today.year - 1, today.year + 3, MAX_YEAR - 1);
}

/**
 * The years for a custom period's last month: from the first of `yearChoices` to the year that holds the 36th month
 * after December of its last, as far as `MAX_YEAR`.
 */
export function endYearChoices(today: YearMonth): number[] {
  const lastStart = today.year + 3;
  const lastEnd = lastStart + Math.floor((12 + LIMITS.periodMonths - 2) / 12);
  return yearsBetween(today.year - 1, lastEnd, MAX_YEAR);
}

export type PeriodChoice =
  | { kind: "calendarYear" | "yearAndJanuary"; year: number }
  | { kind: "custom"; from: YearMonth; to: YearMonth };

/** The months of a choice, or why they aren't a period: a year out of range, the end before the start, or too many months. */
export function periodOf(
  choice: PeriodChoice,
): { ok: true; range: PlanPeriod } | { ok: false; error: "years" | "order" | "tooLong" } {
  try {
    if (choice.kind !== "custom") {
      const range = choice.kind === "calendarYear" ? calendarYear(choice.year) : yearAndJanuary(choice.year);
      return { ok: true, range };
    }
    const range: PlanPeriod = { from: choice.from, to: choice.to };
    const months = monthsIn(range);
    if (months < 1) return { ok: false, error: "order" };
    if (months > LIMITS.periodMonths) return { ok: false, error: "tooLong" };
    return { ok: true, range };
  } catch (error) {
    if (error instanceof RangeError) return { ok: false, error: "years" };
    throw error;
  }
}

/** What the reader has entered in the steps of New. */
export interface NewAnswers {
  country: string;
  state: string | undefined;
  week: Record<Weekday, Units>;
  minUnit: Units;
  period: PeriodChoice;
  /** The allowance as typed, in days. */
  allowance: string;
  /** Local rules by id. */
  options: Record<string, boolean>;
  eves: boolean;
}

/** The presets of a country: its standard work week, half days, the plan year, no allowance, no rules. */
export function answersFor(country: CountryMeta, today: YearMonth): NewAnswers {
  return {
    country: country.id,
    state: undefined,
    week: { ...country.workWeek },
    minUnit: DEFAULT_MIN_UNIT,
    period: { kind: "calendarYear", year: setupYear(today) },
    allowance: "",
    options: {},
    eves: false,
  };
}

export type NewStep = "place" | "workingTime" | "periodAndAllowance";

/** The steps of New, in order: where the reader works, their working time, and the period with the allowance. */
export const NEW_STEPS: readonly NewStep[] = ["place", "workingTime", "periodAndAllowance"];

/** The states of a country as select options, by name in the UI language (`name` gives it, `locale` sorts). */
export function stateOptions(
  country: CountryMeta,
  name: (key: string) => string,
  locale: string,
): { value: string; label: string }[] {
  return country.regions
    .map((region) => ({ value: region.id, label: name(region.nameKey) }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
}

/**
 * The period and the allowance of the answers, or the first error with the step that holds it, `periodAndAllowance`:
 * the codes of `setupOf` for the period and for the allowance.
 */
export function periodAndAllowanceOf(
  choice: PeriodChoice,
  allowanceText: string,
): { ok: true; range: PlanPeriod; allowance: Units } | { ok: false; step: "periodAndAllowance"; error: string } {
  const period = periodOf(choice);
  if (!period.ok) return { ok: false, step: "periodAndAllowance", error: period.error };
  const allowance = parseAllowance(allowanceText);
  if (!allowance.ok) return { ok: false, step: "periodAndAllowance", error: ALLOWANCE_ERRORS[allowance.error] };
  return { ok: true, range: period.range, allowance: allowance.units };
}

/**
 * The worker's setup for the answers. A failure names the step that holds the error and a code: on `place`,
 * `noState` when the country has states and none of them is chosen, also for an id that isn't one of them; on
 * `periodAndAllowance`, `years`, `order` or `tooLong` for the period, `allowanceFormat`, `allowanceRange` or
 * `allowanceDecimals` for the allowance. Of the local rules only those that are on and apply to the chosen state go in.
 */
export function setupOf(
  answers: NewAnswers,
  country: CountryMeta,
  eveLabels: { christmasEve: Text; newYearsEve: Text },
): { ok: true; setup: NewSetup } | { ok: false; step: NewStep; error: string } {
  if (country.regions.length > 0 && !country.regions.some((region) => region.id === answers.state)) {
    return { ok: false, step: "place", error: "noState" };
  }
  const checked = periodAndAllowanceOf(answers.period, answers.allowance);
  if (!checked.ok) return checked;
  const options: Record<string, boolean> = {};
  for (const rule of country.localRules) {
    const applies = answers.state !== undefined && rule.regions.includes(answers.state);
    if (answers.options[rule.id] === true && applies) options[rule.id] = true;
  }
  return {
    ok: true,
    setup: {
      country: answers.country,
      state: answers.state,
      options,
      week: { ...answers.week },
      minUnit: answers.minUnit,
      range: checked.range,
      allowance: checked.allowance,
      ...(answers.eves ? { eves: eveLabels } : {}),
    },
  };
}
