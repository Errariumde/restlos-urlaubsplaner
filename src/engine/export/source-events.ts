// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The events of the calendar file of one calendar source (docs/dev/en/reference/calendar-file.md, "A source's file").

import { ruleDays } from "../counting/match";
import { periodBounds } from "../counting/plan";
import type { DateRule } from "../holidays/types";
import type { DayMatch, Part, PlanPeriod } from "../counting/types";
import { clampYear, dayFromYmd, MAX_YEAR, WEEKDAYS, weekdayOf, ymdFromDay } from "../days";
import type { DayNumber, Weekday } from "../days";
import type { EntryWhen, FileSource, Text } from "../file/types";
import { UNITS_PER_DAY } from "../weight";
import type { Units } from "../weight";

/** A calendar source that has a calendar file: any but leave from another plan, whose plan is exported instead. */
export type ExportedSource = Exclude<FileSource, { readonly type: "otherPlan" }>;
export type SourceType = ExportedSource["type"];

/** How a whole-day event repeats: every year on its date, or weekly on `weekdays` up to `until`, both inclusive. */
export type SourceRepeat =
  | { readonly freq: "yearly"; readonly until?: DayNumber }
  | { readonly freq: "weekly"; readonly weekdays: readonly Weekday[]; readonly until: DayNumber };

/** An event of a source's calendar file: one day, or the first day of a repeat. */
export interface SourceEvent {
  readonly kind: "source";
  readonly type: SourceType;
  readonly first: DayNumber;
  readonly last: DayNumber; // `first`
  readonly repeat?: SourceRepeat;
  /** The days a repeat skips, in day order; empty for a single event. */
  readonly except: readonly DayNumber[];
  /** The share the type stores: `take`, or for a holiday the free share. Absent for a paid closure and information. */
  readonly take?: Units;
  /** The entry's `part`, if it has one. */
  readonly part?: Part;
  /** The day positions of a share below a whole day; absent for an all-day event. */
  readonly position?: { readonly from: Units; readonly to: Units };
  /** The entry's name; absent when it has none. */
  readonly name?: Text;
}

const FULL = UNITS_PER_DAY;

type AnyEntry = EntryWhen & { readonly name?: Text };
type MatchEntry = Extract<EntryWhen, { readonly match: DayMatch }>;
/** What an entry gives each of its events besides its days. */
type Weight = Pick<SourceEvent, "take" | "part" | "position">;

/** The share, part and position of an entry; `whole` when its events are all-day. */
function weightOf(take: Units | undefined, part: Part | undefined): { readonly weight: Weight; readonly whole: boolean } {
  const parted = part === undefined ? {} : { part };
  if (take === undefined) return { weight: {}, whole: true };
  // A whole day, and a share of nothing (a holiday that frees no time), which has no time to lie at.
  if (take === FULL || take === 0) return { weight: { take, ...parted }, whole: true };
  // As the counting model reads a part: at the end of the day by default.
  const position = part === "start" ? { from: 0, to: take } : { from: FULL - take, to: FULL };
  return { weight: { take, ...parted, position }, whole: false };
}

/** The entries of `source`, each with its weight. */
function weighted(source: ExportedSource): { readonly entry: AnyEntry; readonly weight: Weight; readonly whole: boolean }[] {
  switch (source.type) {
    case "holiday":
      return source.entries.map((entry) => ({ entry, ...weightOf(FULL - entry.required, entry.part) }));
    case "mandatory":
    case "needed":
      return source.entries.map((entry) => ({ entry, ...weightOf(entry.take, entry.part) }));
    case "paidClosure":
    case "info":
      return source.entries.map((entry) => ({ entry, ...weightOf(undefined, undefined) }));
  }
}

type Fixed = Extract<DateRule, { readonly type: "fixed" }>;
/** A `fixed` date that every year has: not 29 February. */
const plainFixed = (rule: DayMatch | undefined): rule is Fixed => rule !== undefined && rule.type === "fixed" && !(rule.month === 2 && rule.day === 29);

interface Bounds {
  readonly from: DayNumber;
  readonly to: DayNumber;
  readonly fromYear: number;
  readonly toYear: number;
}

/** A repeat's event without its weight and type. */
type Repeat = Pick<SourceEvent, "first" | "repeat" | "except">;

/**
 * The yearly event of a `fixed` date, not 29 February: from its date in `validFrom`'s year, or else in `startYear`, to
 * its date in `validUntil`'s year, with the `except` dates it falls on. None when it has no day left in the months.
 */
function yearly(entry: MatchEntry, date: Fixed, startYear: number, bounds: Bounds, except: ReadonlySet<DayNumber>): Repeat[] {
  const first = clampYear(entry.validFrom === undefined ? startYear : Math.ceil(entry.validFrom));
  const last = entry.validUntil === undefined ? undefined : clampYear(Math.floor(entry.validUntil));
  const rule = { match: date, validFrom: first, ...(last === undefined ? {} : { validUntil: last }) };
  if (!ruleDays(rule, bounds.from, bounds.to).some((day) => !except.has(day))) return [];
  const onSeries = (day: DayNumber): boolean => {
    const { year, month, day: of } = ymdFromDay(day);
    return month === date.month && of === date.day && year >= first && year <= (last ?? MAX_YEAR);
  };
  const until = last === undefined ? {} : { until: dayFromYmd(last, date.month, date.day) };
  return [{ first: dayFromYmd(first, date.month, date.day), repeat: { freq: "yearly", ...until }, except: [...except].filter(onSeries).sort((a, b) => a - b) }];
}

/**
 * The weekly events of a range from one `fixed` date to another, on `weekdays`: one for each year whose range meets
 * the months, from the range's first matching day to its last day, with the `except` dates it falls on. A year
 * without a day left in the months has none.
 */
function weekly(entry: MatchEntry, from: Fixed, to: Fixed, weekdays: readonly Weekday[], bounds: Bounds, except: ReadonlySet<DayNumber>): Repeat[] {
  const days = WEEKDAYS.filter((weekday) => weekdays.includes(weekday));
  // A range starts in its year and may end in the next one.
  let firstYear = clampYear(bounds.fromYear - 1);
  let lastYear = bounds.toYear;
  if (entry.validFrom !== undefined) firstYear = Math.max(firstYear, Math.ceil(entry.validFrom));
  if (entry.validUntil !== undefined) lastYear = Math.min(lastYear, Math.floor(entry.validUntil));
  const repeats: Repeat[] = [];
  for (let year = firstYear; year <= lastYear; year++) {
    const start = dayFromYmd(year, from.month, from.day);
    const sameYear = dayFromYmd(year, to.month, to.day);
    if (sameYear < start && year === MAX_YEAR) continue;
    const end = sameYear >= start ? sameYear : dayFromYmd(year + 1, to.month, to.day);
    if (end < bounds.from || start > bounds.to) continue;
    const matching: DayNumber[] = [];
    for (let day = start; day <= end; day++) if (days.includes(weekdayOf(day))) matching.push(day);
    if (!matching.some((day) => day >= bounds.from && day <= bounds.to && !except.has(day))) continue;
    repeats.push({ first: matching[0]!, repeat: { freq: "weekly", weekdays: days, until: end }, except: matching.filter((day) => except.has(day)) });
  }
  return repeats;
}

/** The repeats of a whole entry, or undefined when iCal can't say its match as one repeat. */
function repeatsOf(entry: MatchEntry, startYear: number, bounds: Bounds): Repeat[] | undefined {
  const { match } = entry;
  const except = new Set(entry.except ?? []);
  if (plainFixed(match)) return yearly(entry, match, startYear, bounds, except);
  if (match.type === "range" && match.weekdays !== undefined && plainFixed(match.from) && plainFixed(match.to)) {
    return weekly(entry, match.from, match.to, match.weekdays, bounds, except);
  }
  return undefined;
}

/**
 * The events of the calendar file of `source` for the chosen `months`, sorted by first day, in the order of the
 * entries on one day. `period` is the plan period: a yearly event without `validFrom` starts in its first year, or
 * in the months' first year when that is earlier. `leftOut` is the number of entries without an event in the months.
 * Throws a RangeError for months that aren't a period and for a malformed range.
 */
export function sourceEvents(source: ExportedSource, period: PlanPeriod, months: PlanPeriod): { readonly events: readonly SourceEvent[]; readonly leftOut: number } {
  const { from, to } = periodBounds(months);
  const bounds: Bounds = { from, to, fromYear: months.from.year, toYear: months.to.year };
  const startYear = Math.min(period.from.year, months.from.year);
  const events: SourceEvent[] = [];
  let leftOut = 0;
  for (const { entry, weight, whole } of weighted(source)) {
    const named = { kind: "source" as const, type: source.type, ...weight, ...(entry.name === undefined ? {} : { name: entry.name }) };
    const before = events.length;
    if ("date" in entry) {
      if (entry.date >= from && entry.date <= to) events.push({ ...named, first: entry.date, last: entry.date, except: [] });
    } else {
      const repeats = whole ? repeatsOf(entry, startYear, bounds) : undefined;
      if (repeats !== undefined) {
        for (const repeat of repeats) events.push({ ...named, ...repeat, last: repeat.first });
      } else {
        const except = new Set(entry.except ?? []);
        for (const day of ruleDays(entry, from, to)) if (!except.has(day)) events.push({ ...named, first: day, last: day, except: [] });
      }
    }
    if (events.length === before) leftOut++;
  }
  return { events: events.sort((a, b) => a.first - b.first), leftOut };
}

/**
 * The entries a source gets at most when the iCal import reads the file of `events` back and adds it: one for each
 * event, and two for a weekly series that runs over New Year, which the import reads as a range in each calendar year.
 */
export function readBackEntries(events: readonly SourceEvent[]): number {
  let entries = 0;
  for (const { first, repeat } of events) entries += repeat?.freq === "weekly" && ymdFromDay(repeat.until).year > ymdFromDay(first).year ? 2 : 1;
  return entries;
}
