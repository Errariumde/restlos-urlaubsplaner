// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { shiftedByYear } from "../../engine/counting/period.ts";
import type { PlanPeriod, WorkWeekEntry, YearMonth } from "../../engine/counting/types.ts";
import { MAX_YEAR, WEEKDAYS, dayFromYmd, daysInMonth, type Weekday } from "../../engine/days.ts";
import type { NextSetup, PersonalSetup } from "../../engine/file/new.ts";
import type { Text } from "../../engine/file/types.ts";
import { UNITS_PER_DAY, type Units } from "../../engine/weight.ts";
import type { CountryMeta, RuleSetMeta } from "../worker/protocol.ts";
import {
  NEW_STEPS,
  answersFor,
  periodAndAllowanceOf,
  periodOf,
  type NewAnswers,
  type NewStep,
  type PeriodChoice,
} from "./new-setup.ts";

/** The steps of New → From rule set: all of New's without a state in the rule set, else only the working time and the period. */
export function ruleSetSteps(meta: RuleSetMeta): readonly NewStep[] {
  return meta.state === undefined ? NEW_STEPS : ["workingTime", "periodAndAllowance"];
}

/** The week that applies on `day`: the newest entry that starts on or before it, else the first entry's. */
export function weekOn(entries: RuleSetMeta["week"], day: number): Record<Weekday, Units> {
  let found: WorkWeekEntry | undefined;
  for (const entry of entries) {
    if (entry.from <= day && (found === undefined || entry.from >= found.from)) found = entry;
  }
  const entry = found ?? entries[0];
  if (entry === undefined) throw new RangeError("A rule set has at least one week entry");
  return { ...entry.required };
}

const firstDayOf = (range: PlanPeriod): number => dayFromYmd(range.from.year, range.from.month, 1);
const lastDayOf = (range: PlanPeriod): number =>
  dayFromYmd(range.to.year, range.to.month, daysInMonth(range.to.year, range.to.month));

/** The day number of the first week entry that starts after the first day of `range` and no later than its last day. */
export function laterWeekChange(entries: RuleSetMeta["week"], range: PlanPeriod): number | undefined {
  const first = firstDayOf(range);
  const last = lastDayOf(range);
  return entries.find((entry) => entry.from > first && entry.from <= last)?.from;
}

/**
 * The presets of New → From rule set: those of the country, with the rule set's state, local rules and smallest
 * leave unit, and the week of the rule set on the first day of the default period.
 */
export function ruleSetAnswers(meta: RuleSetMeta, country: CountryMeta, today: YearMonth): NewAnswers {
  const answers = answersFor(country, today);
  const period = periodOf(answers.period);
  // A default period that fails its checks has no first day; the country's week stands in until the step's check
  // reports the period.
  const week = period.ok ? weekOn(meta.week, firstDayOf(period.range)) : answers.week;
  return {
    ...answers,
    state: meta.state,
    options: { ...meta.options },
    minUnit: meta.minUnit,
    week,
    eves: false,
  };
}

/** How the line on a rule set's smallest leave unit names it: whole days, half days, or another fraction of a day. */
export function unitKind(units: Units): "whole" | "half" | "other" {
  if (units === UNITS_PER_DAY) return "whole";
  return units === UNITS_PER_DAY / 2 ? "half" : "other";
}

const sameWeek = (a: Record<Weekday, Units>, b: Record<Weekday, Units>): boolean => WEEKDAYS.every((day) => a[day] === b[day]);

/**
 * The worker's personal setup for the answers. `preset` is the week the page offered; while the answers keep it,
 * the rule set's own week entries stay (`week` is left out). A rule set with a state keeps its state and local
 * rules; without one, the answers' state and the local rules that are on and apply to it go in. The errors are
 * those of `setupOf`: `noState` on `place`, and on `periodAndAllowance` the codes for the period and the allowance.
 */
export function personalSetupOf(
  answers: NewAnswers,
  meta: RuleSetMeta,
  country: CountryMeta,
  preset: Record<Weekday, Units>,
): { ok: true; setup: PersonalSetup } | { ok: false; step: NewStep; error: string } {
  const asksPlace = meta.state === undefined;
  if (asksPlace && country.regions.length > 0 && !country.regions.some((region) => region.id === answers.state)) {
    return { ok: false, step: "place", error: "noState" };
  }
  const checked = periodAndAllowanceOf(answers.period, answers.allowance);
  if (!checked.ok) return checked;
  const place: Pick<PersonalSetup, "state" | "options"> = {};
  if (asksPlace) {
    const options: Record<string, boolean> = {};
    for (const rule of country.localRules) {
      const applies = answers.state !== undefined && rule.regions.includes(answers.state);
      if (answers.options[rule.id] === true && applies) options[rule.id] = true;
    }
    Object.assign(place, answers.state === undefined ? {} : { state: answers.state }, { options });
  }
  return {
    ok: true,
    setup: {
      ...(sameWeek(answers.week, preset) ? {} : { week: { ...answers.week } }),
      range: checked.range,
      allowance: checked.allowance,
      ...place,
    },
  };
}

/** What the reader has entered in New → The next period. */
export interface NextAnswers {
  period: PeriodChoice;
  /** The allowance as typed, in days. */
  allowance: string;
  /** Whether the leave of the plan on screen counts in the new plan. */
  include: boolean;
  /** Whether the reader has set `include` themselves, so that a new period no longer changes it. */
  includeTouched: boolean;
}

/** The choice that describes `range`: a calendar year, a year and January, or else its months. */
export function choiceOf(range: PlanPeriod): PeriodChoice {
  const { from, to } = range;
  if (from.month === 1 && to.month === 12 && from.year === to.year) return { kind: "calendarYear", year: from.year };
  if (from.month === 1 && to.month === 1 && to.year === from.year + 1) return { kind: "yearAndJanuary", year: from.year };
  return { kind: "custom", from, to };
}

/**
 * The same kind of period one year later, or `undefined` when it would start after the year field's last year,
 * `MAX_YEAR - 1`, or end after the last year the reader takes.
 */
export function nextChoice(range: PlanPeriod): PeriodChoice | undefined {
  try {
    const shifted = shiftedByYear(range);
    return shifted.from.year > MAX_YEAR - 1 ? undefined : choiceOf(shifted);
  } catch (error) {
    if (error instanceof RangeError) return undefined;
    throw error;
  }
}

const monthIndex = (month: YearMonth): number => month.year * 12 + month.month;

/** Whether the two periods have a month in common. */
export function periodsOverlap(a: PlanPeriod, b: PlanPeriod): boolean {
  return monthIndex(a.from) <= monthIndex(b.to) && monthIndex(b.from) <= monthIndex(a.to);
}

/** The presets of New → The next period: the plan's period a year later (the plan's own past the last year), no allowance. */
export function nextAnswers(range: PlanPeriod): NextAnswers {
  const period = nextChoice(range) ?? choiceOf(range);
  const next = periodOf(period);
  return { period, allowance: "", include: next.ok && periodsOverlap(range, next.range), includeTouched: false };
}

/** The worker's setup for the answers, or the code of the first error, those of `setupOf` for the period and the allowance. */
export function nextSetupOf(
  answers: NextAnswers,
  previousName: Text | undefined,
): { ok: true; setup: NextSetup; include: boolean } | { ok: false; error: string } {
  const checked = periodAndAllowanceOf(answers.period, answers.allowance);
  if (!checked.ok) return { ok: false, error: checked.error };
  return {
    ok: true,
    setup: {
      range: checked.range,
      allowance: checked.allowance,
      ...(previousName === undefined ? {} : { previousName }),
    },
    include: answers.include,
  };
}

/** The text in `locale`, or else the first language it has. */
export function textIn(text: Text, locale: "de" | "en"): string | undefined {
  if (typeof text === "string") return text;
  return text[locale] ?? Object.values(text)[0];
}

/** The plan's name: the contract's name in `locale`, else the file name without `.revN` and the extension, else `fallback`. */
export function planName(name: Text | undefined, fileName: string | undefined, locale: "de" | "en", fallback: string): string {
  const named = name === undefined ? undefined : textIn(name, locale);
  if (named !== undefined && named.trim() !== "") return named;
  if (fileName !== undefined) {
    const stem = fileName.replace(/\.(urlaub|regeln)\.json$/i, "").replace(/\.json$/i, "").replace(/\.rev\d+$/i, "");
    if (stem !== "") return stem;
  }
  return fallback;
}
