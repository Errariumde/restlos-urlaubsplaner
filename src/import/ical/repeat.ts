// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The repeats of an iCal event (docs/dev/en/reference/ical-import.md, "Repeats"): a bounded walk of ical.js's
// recurrence iterator, which rules are simple, and the day matches the simple ones become. The reader around it
// (read.ts) reads the values, converts the times and keeps what touches the read window.

import ICAL from "ical.js";
import { ruleDays } from "../../engine/counting/match";
import type { DayMatch } from "../../engine/counting/types";
import { dayFromIso, dayFromYmd, daysInMonth, isLeapYear, isoFromDay, MAX_YEAR, weekdayOf, WEEKDAYS, ymdFromDay } from "../../engine/days";
import type { DayNumber, Weekday } from "../../engine/days";
import type { IcsRepeat, IcsSpan } from "../../engine/file/ics";
import { LIMITS } from "../../engine/file/limits";

type Recur = InstanceType<typeof ICAL.Recur>;
type Time = InstanceType<typeof ICAL.Time>;

/** A date and a time of day as written, without a zone. */
export interface Fields {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

/**
 * The steps of ical.js's recurrence iterator one read may take. A step is a call of one of the iterator's methods that
 * `walk` counts, or an occurrence it gives. Each costs at most a constant times the length of the rule's `BY…` lists,
 * which `usableRule` bounds; `increment_monthday`, which loops once for each day it moves, counts one step and one more
 * for every seven days. An expansion that keeps a span for every day or every week it passes takes about three to four
 * steps for each, so the spans a read may keep, `LIMITS.sourceDays`, fit in five times as many steps. A rule that
 * `shifted` moves next to the window costs steps for the window only. A rule that keeps an earlier start, such as one
 * with a `COUNT` and a month, costs steps for each period from its `DTSTART` on, kept or not: enough of them refuse a
 * read with `tooManyEvents` that keeps few spans.
 */
export const REPEAT_STEPS = 5 * LIMITS.sourceDays;

/**
 * The steps the walk over a whole weekly series may take, from its `DTSTART` to its end: a tenth of `REPEAT_STEPS`.
 * A weekly rule takes about four steps for each week, and two to three for each occurrence on several weekdays, so
 * this covers about a hundred years of one weekday or forty of five. All the weekly series of a read share a budget
 * of `REPEAT_STEPS` more for these walks.
 */
export const SERIES_STEPS = REPEAT_STEPS / 10;

/** Thrown when a read goes over a limit of its repeats: the reader refuses it with `tooManyEvents`. */
export class TooManyEvents extends Error {}

/** The steps a read, or a part of it, may still take. */
export class Steps {
  private left: number;
  private readonly parent: Steps | undefined;

  /** At most `left` steps, each taken from `parent` too. */
  constructor(left: number = REPEAT_STEPS, parent?: Steps) {
    this.left = left;
    this.parent = parent;
  }

  /** Takes `count` steps; throws `TooManyEvents` beyond the bound of this or of its parent, before the work is done. */
  spend(count: number): void {
    this.parent?.spend(count);
    this.left -= count;
    if (!(this.left >= 0)) throw new TooManyEvents("Too many steps");
  }
}

/** The `BY…` values a rule may list in one part; the largest part, `BYYEARDAY`, has 366 positive and 366 negative values. */
const MAX_BY_VALUES = 732;
const FREQUENCIES = new Set(["SECONDLY", "MINUTELY", "HOURLY", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);
const PLAIN_DAY = /^(MO|TU|WE|TH|FR|SA|SU)$/;
const ICAL_WEEKDAYS: Readonly<Record<string, Weekday>> = { MO: "mon", TU: "tue", WE: "wed", TH: "thu", FR: "fri", SA: "sat", SU: "sun" };
const ICAL_DAY: Readonly<Record<Weekday, string>> = { mon: "MO", tue: "TU", wed: "WE", thu: "TH", fri: "FR", sat: "SA", sun: "SU" };
const TIME_PARTS = new Set(["BYHOUR", "BYMINUTE", "BYSECOND"]);

/** Whether `walk` may iterate `rule`: a known frequency, a whole interval of at least 1 and `BY…` lists of bounded length. */
export function usableRule(rule: Recur): boolean {
  if (!FREQUENCIES.has(rule.freq) || !Number.isInteger(rule.interval) || rule.interval < 1) return false;
  if (rule.count !== null && !Number.isInteger(rule.count)) return false;
  return Object.values(rule.parts).every((values: unknown) => Array.isArray(values) && values.length <= MAX_BY_VALUES);
}

/** The methods of ical.js's iterator that `walk` uses or counts. */
interface Iterator {
  last: Time;
  init(): void;
  next(): Time | null;
}
const COUNTED = ["check_contracting_rules", "increment_monthday", "increment_month", "expand_year_days"] as const;

/** Thrown inside the iterator when it passes the last day `walk` needs. */
class Stop extends Error {}

/** A key that orders dates, also while ical.js holds a day beyond its month. */
const keyOf = (time: { year: number; month: number; day: number }): number => time.year * 1_000_000 + time.month * 1000 + time.day;

/** A start and a `COUNT` for the iterator. */
interface Shifted {
  readonly start: Fields;
  readonly count: number | null;
}

/**
 * A start, and a `COUNT`, that give the same occurrences from `from` on, as late as they can without passing `from`.
 * Each moves by whole periods after which the rule repeats itself:
 * - a rule more often than weekly by whole intervals of days, also with `BYMONTH` and an interval above 1: ical.js
 *   steps it by its interval in days or time, not in the days of the listed months only. The tests compare the
 *   occurrences with ical.js's iterator from `DTSTART` for daily, hourly and minutely rules with `BYMONTH`;
 * - a weekly rule with plain weekdays, months, set positions and clock parts by whole intervals of weeks, compared
 *   in the same way;
 * - a monthly rule from a day up to the 28th by whole intervals of months;
 * - a yearly rule not on 29 February by whole intervals of years;
 * - any other rule by 400 years times its interval: the Gregorian calendar repeats with its weekdays after 400
 *   years, and that is a whole number of every interval.
 *
 * A `COUNT` counts from `DTSTART`. A daily rule without parts or with plain weekdays only, and a weekly one with plain
 * weekdays only, has the same number of occurrences in every period of seven intervals, so its `COUNT` drops by
 * those it skips. Any other rule with a `COUNT` keeps its start.
 */
function shifted(rule: Recur, start: Fields, from: DayNumber): Shifted {
  const kept: Shifted = { start, count: rule.count };
  const day = dayFromYmd(start.year, start.month, start.day);
  if (day >= from) return kept;
  const parts = Object.keys(rule.parts);
  const { freq, interval } = rule;
  const counted = rule.count !== null && rule.count > 0;
  const plainDays = (rule.parts.BYDAY ?? []).every((value) => PLAIN_DAY.test(value));
  const byDays = (step: number): Shifted => {
    const moved = ymdFromDay(day + Math.floor((from - day) / step) * step);
    return { start: { ...start, year: moved.year, month: moved.month, day: moved.day }, count: rule.count };
  };
  const byMonths = (step: number): Shifted => {
    const index = start.year * 12 + start.month - 1;
    const target = ymdFromDay(from);
    // A month before `from`'s, so the moved start lies before it on any day of its month.
    const months = Math.floor((target.year * 12 + target.month - 2 - index) / step) * step;
    if (months <= 0) return kept;
    return { start: { ...start, year: Math.floor((index + months) / 12), month: ((index + months) % 12) + 1 }, count: rule.count };
  };
  if (counted) {
    const onlyDays = plainDays && parts.every((part) => part === "BYDAY");
    if (!onlyDays || (freq !== "DAILY" && freq !== "WEEKLY")) return kept;
    const period = 7 * interval;
    const named = new Set((rule.parts.BYDAY ?? WEEKDAYS.map((weekday) => ICAL_DAY[weekday])).map((value) => ICAL_WEEKDAYS[value]));
    // The occurrences in one period: a daily rule's days in it, a weekly rule's weekdays.
    let each = named.size;
    if (freq === "DAILY") {
      each = 0;
      for (let step = 0; step < 7; step++) if (named.has(weekdayOf(day + step * interval))) each++;
    }
    if (each === 0) return kept;
    // ical.js gives a DTSTART that a daily rule doesn't match as its first occurrence, and counts it; the moved
    // start is that again, so the same number of occurrences is left after it.
    const periods = Math.min(Math.floor((from - day) / period), Math.floor((rule.count! - 1) / each));
    if (periods <= 0) return kept;
    const moved = ymdFromDay(day + periods * period);
    return { start: { ...start, year: moved.year, month: moved.month, day: moved.day }, count: rule.count! - periods * each };
  }
  if (freq === "SECONDLY" || freq === "MINUTELY" || freq === "HOURLY" || freq === "DAILY") return byDays(interval);
  const weekly = (part: string): boolean => part === "BYDAY" || part === "BYMONTH" || part === "BYSETPOS" || TIME_PARTS.has(part);
  if (freq === "WEEKLY" && plainDays && parts.every(weekly)) return byDays(7 * interval);
  if (freq === "MONTHLY" && start.day <= 28) return byMonths(interval);
  if (freq === "YEARLY" && !(start.month === 2 && start.day === 29)) return byMonths(12 * interval);
  return byMonths(4800 * interval);
}

/** What `walk` needs: the start as written and whether it is a date, and the first and the last day the reader needs. */
export interface Walk {
  readonly start: Fields;
  readonly date: boolean;
  /** An occurrence that starts before this day can't touch the window. */
  readonly from: DayNumber;
  /** No occurrence after this day is needed. */
  readonly stop: DayNumber;
}

/**
 * Walks ical.js's iterator over `rule` and calls `visit` with the start of each occurrence as written, in order, up
 * to `bounds.stop`; `visit` returns false when the rule ends there (its `UNTIL`, which the reader compares because it
 * knows the zones). Returns whether the rule ended before `bounds.stop`. Every step counts against `steps`, which throws
 * `TooManyEvents` beyond the bound; a rule ical.js can't iterate throws.
 *
 * ical.js's iterator searches without a bound of its own for a rule that never matches (`FREQ=DAILY;BYMONTH=2;
 * BYMONTHDAY=30`), loops `INTERVAL` times on each step, and looks up to the year 20000 for a yearly rule's first
 * year. `walk` therefore counts the methods that loop, stops the iterator once it passes `bounds.stop`, iterates
 * without `UNTIL` and starts as late as `shifted` allows.
 */
export function walk(rule: Recur, bounds: Walk, steps: Steps, visit: (start: Fields) => boolean): boolean {
  const copy = rule.clone();
  copy.until = null;
  // RFC 5545 ignores a date a year doesn't have; ical.js moves a plain yearly 29 February to 1 March instead, and
  // ignores it only with the month and the day written out.
  if (rule.freq === "YEARLY" && Object.keys(rule.parts).length === 0 && bounds.start.month === 2 && bounds.start.day === 29) {
    copy.parts = { BYMONTH: [2], BYMONTHDAY: [29] };
  }
  const moved = shifted(rule, bounds.start, bounds.from);
  copy.count = moved.count;
  const dtstart = ICAL.Time.fromData({ ...moved.start, isDate: bounds.date });
  const iterator = new ICAL.RecurIterator({ rule: copy, dtstart, initialized: true }) as unknown as Iterator;
  const stopDate = ymdFromDay(bounds.stop);
  const stopKey = keyOf(stopDate);
  const methods = iterator as unknown as Record<string, (...args: unknown[]) => unknown>;
  for (const name of COUNTED) {
    const original = methods[name]!;
    methods[name] = (...args: unknown[]): unknown => {
      steps.spend(name === "increment_monthday" ? 1 + Math.floor(Number(args[0]) / 7) : 1);
      // The other methods see the last candidate, or the last occurrence; `expand_year_days` sees a new year with the
      // month and the day of the year before, which may lie after the year's first candidate.
      if (name === "expand_year_days" ? Number(args[0]) > stopDate.year : keyOf(iterator.last) > stopKey) throw new Stop("Past the last day");
      return original.apply(iterator, args);
    };
  }
  try {
    iterator.init();
    for (;;) {
      const next = iterator.next();
      if (next === null) return true;
      steps.spend(1);
      if (keyOf(next) > stopKey) return false;
      // ical.js can give a date the month doesn't have, such as 29 February in a year without it; RFC 5545 ignores it.
      if (next.month < 1 || next.month > 12 || next.day < 1 || next.day > daysInMonth(next.year, next.month)) continue;
      if (!visit({ year: next.year, month: next.month, day: next.day, hour: next.hour, minute: next.minute, second: next.second })) return true;
    }
  } catch (error) {
    if (error instanceof Stop) return false;
    throw error;
  }
}

/** A rule that becomes a day match: yearly on DTSTART's date, or weekly with an end on plain weekdays. */
export type Shape = "yearly" | "weekly";

/**
 * The simple shape of `rule` from `start`, or undefined. Yearly: `INTERVAL` 1 and no `BY…` part other than a
 * `BYMONTH` and a `BYMONTHDAY` equal to the start's. Weekly: `INTERVAL` 1, an `UNTIL` or a `COUNT`, and no `BY…` part
 * other than `BYDAY` with plain weekdays that include the start's. The reader checks the rest: one rule, no `RDATE`,
 * no override, the exceptions and, for weekly, events on one day.
 */
export function shapeOf(rule: Recur, start: Fields): Shape | undefined {
  if (rule.interval !== 1) return undefined;
  const { BYMONTH, BYMONTHDAY, BYDAY, ...others } = rule.parts;
  const other = Object.keys(others).length > 0;
  const equal = (values: readonly (number | string)[] | undefined, value: number): boolean =>
    values === undefined || (values.length === 1 && Number(values[0]) === value);
  if (rule.freq === "YEARLY") {
    return other || BYDAY !== undefined || !equal(BYMONTH, start.month) || !equal(BYMONTHDAY, start.day) ? undefined : "yearly";
  }
  if (rule.freq !== "WEEKLY" || other || BYMONTH !== undefined || BYMONTHDAY !== undefined) return undefined;
  if (rule.until === null && !(rule.count !== null && rule.count > 0)) return undefined;
  if (BYDAY !== undefined && !(BYDAY.every((value) => PLAIN_DAY.test(value)) && weekdaysOf(rule, start).includes(weekdayOf(dayOf(start))))) return undefined;
  return "weekly";
}

const dayOf = (fields: Fields): DayNumber => dayFromYmd(fields.year, fields.month, fields.day);

/** The weekdays of a weekly rule, in the order of `WEEKDAYS`: its `BYDAY`, or the start's weekday. */
function weekdaysOf(rule: Recur, start: Fields): Weekday[] {
  const days = rule.parts.BYDAY;
  if (days === undefined) return [weekdayOf(dayOf(start))];
  const named = new Set(days.map((value) => ICAL_WEEKDAYS[value]));
  return WEEKDAYS.filter((weekday) => named.has(weekday));
}

/** A repeat's match and years, without the exceptions and the suggestion. */
export type Matched = Pick<IcsRepeat, "match" | "validFrom" | "validUntil">;

/**
 * The match of a yearly rule from `start` over `days` days. `endedIn` is the year of the rule's last occurrence when
 * the walk saw it; otherwise a `COUNT` or an `UNTIL` gives it.
 */
export function yearlyMatch(rule: Recur, start: Fields, days: number, endedIn: number | undefined): Matched {
  const leapDay = start.month === 2 && start.day === 29;
  const date: DayMatch = leapDay ? { type: "fixed", month: 2, day: 29, nonLeap: "drop" } : { type: "fixed", month: start.month, day: start.day };
  const match: DayMatch = days === 1 ? date : { type: "range", from: date, days };
  const until = endedIn ?? lastYear(rule, start, leapDay);
  return { match, validFrom: start.year, ...(until === undefined ? {} : { validUntil: Math.min(MAX_YEAR, until) }) };
}

/** Whether a yearly rule from `start` with the years of `matched` has an occurrence that starts on `day`. */
export function yearlyOccursOn(matched: Matched, start: Fields, day: DayNumber): boolean {
  const { year, month, day: date } = ymdFromDay(day);
  return month === start.month && date === start.day && year >= (matched.validFrom ?? start.year) && year <= (matched.validUntil ?? MAX_YEAR);
}

/** The year of a yearly rule's last occurrence from its `COUNT` or `UNTIL`, or undefined without an end. */
function lastYear(rule: Recur, start: Fields, leapDay: boolean): number | undefined {
  const occurs = (year: number): boolean => !leapDay || isLeapYear(year);
  if (rule.count !== null && rule.count > 0) {
    // Leap years lie four years apart or more.
    if (!leapDay || start.year + 4 * (rule.count - 1) > MAX_YEAR) return start.year + (leapDay ? 4 : 1) * (rule.count - 1);
    let year = start.year;
    for (let left = rule.count - 1; left > 0 && year <= MAX_YEAR; year++) if (occurs(year + 1)) left--;
    return year;
  }
  if (rule.until === null) return undefined;
  const until = rule.until;
  let year = until.year;
  const time = (fields: { month: number; day: number; hour: number; minute: number; second: number }): number =>
    (((fields.month * 32 + fields.day) * 24 + fields.hour) * 60 + fields.minute) * 60 + fields.second;
  // A date UNTIL covers its whole day.
  const untilTime = until.isDate ? time({ month: until.month, day: until.day, hour: 23, minute: 59, second: 59 }) : time(until);
  if (time(start) > untilTime) year--;
  while (year > start.year && !occurs(year)) year--;
  return year;
}

/**
 * One range per calendar year from the first to the last of `days`, the days of a weekly rule's occurrences in order,
 * with the rule's weekdays and both years that year.
 */
export function weeklyMatches(rule: Recur, start: Fields, days: readonly DayNumber[]): Matched[] {
  const weekdays = weekdaysOf(rule, start);
  const matches: Matched[] = [];
  let first = 0;
  for (let i = 0; i < days.length; i++) {
    const year = ymdFromDay(days[i]!).year;
    if (i + 1 < days.length && ymdFromDay(days[i + 1]!).year === year) continue;
    matches.push({
      match: { type: "range", from: { type: "once", date: isoFromDay(days[first]!) }, to: { type: "once", date: isoFromDay(days[i]!) }, weekdays },
      validFrom: year,
      validUntil: year,
    });
    first = i + 1;
  }
  return matches;
}

/** The first and the last day of a range between two `once` dates, or undefined for another match. */
export function onceRange(match: DayMatch): { from: DayNumber; to: DayNumber } | undefined {
  if (match.type !== "range" || match.from.type !== "once" || match.to?.type !== "once") return undefined;
  return { from: dayFromIso(match.from.date), to: dayFromIso(match.to.date) };
}

/**
 * Whether `repeats` match exactly the days of `spans` between `from` and `to`, with their exceptions removed. The
 * engine expands the matches the same way.
 */
export function matchesExactly(repeats: readonly IcsRepeat[], spans: readonly IcsSpan[], from: DayNumber, to: DayNumber, steps: Steps): boolean {
  steps.spend(spans.reduce((sum, span) => sum + span.days, 0));
  const expected = new Set<DayNumber>();
  for (const span of spans) {
    for (let day = Math.max(span.from, from); day <= Math.min(span.from + span.days - 1, to); day++) expected.add(day);
  }
  const found = new Set<DayNumber>();
  for (const repeat of repeats) {
    const except = new Set(repeat.except);
    for (const day of ruleDays(repeat, from, to)) {
      if (except.has(day)) continue;
      if (!expected.has(day)) return false;
      found.add(day);
    }
  }
  return found.size === expected.size;
}
