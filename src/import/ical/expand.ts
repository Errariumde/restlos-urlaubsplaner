// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The expansion of one repeating event for the read window (docs/dev/en/reference/ical-import.md, "Repeats"): its
// occurrences as written, without the removed ones, placed in the import's zone, and kept as a match or as spans.

import ICAL from "ical.js";
import { MAX_RANGE_DAYS } from "../../engine/counting/match";
import { dayFromYmd, MAX_DAY, MAX_YEAR, MIN_YEAR, ymdFromDay } from "../../engine/days";
import type { DayNumber } from "../../engine/days";
import type { IcsRepeat, IcsSkipReason, IcsSpan } from "../../engine/file/ics";
import { LIMITS } from "../../engine/file/limits";
import { keep, later, MINUTES_PER_DAY, MS_PER_MINUTE, placeTimed, pointOf, valueOf, valueOfRaw, wallInZone, ZONE_MARGIN_DAYS } from "./place";
import type { Placed, Placing, TimedEnd, Value, Wall } from "./place";
import { matchesExactly, onceRange, SERIES_STEPS, shapeOf, Steps, TooManyEvents, walk, weeklyMatches, yearlyMatch, yearlyOccursOn } from "./repeat";
import type { Fields, Matched } from "./repeat";
import { utcFromWall } from "./zone";

type Component = InstanceType<typeof ICAL.Component>;
type Property = InstanceType<typeof ICAL.Property>;
type Recur = InstanceType<typeof ICAL.Recur>;

/** What expanding a repeat needs of a read. */
export interface Expanding extends Placing {
  /** The steps of ical.js's recurrence iterator this read may still take. */
  readonly steps: Steps;
  /** The steps left for walking whole weekly series (`SERIES_STEPS`). */
  readonly seriesSteps: Steps;
  /** The spans the read has kept so far. */
  readonly spans: number;
  /** The `RECURRENCE-ID`s of the overrides by UID. */
  readonly overrides: ReadonlyMap<string, readonly Property[]>;
  /** The occurrences the overrides of a UID remove, read once for all its repeats. */
  readonly overridden: Map<string, Overridden>;
}

/** The occurrences that the overrides of one UID remove. */
interface Overridden {
  /** Its `RECURRENCE-ID`s that can be read, with their properties. */
  readonly values: readonly { readonly property: Property; readonly value: Value }[];
  /** How many overrides the UID has. */
  readonly count: number;
  /** The days of all its `RECURRENCE-ID`s as written, for an all-day repeat. */
  readonly days: ReadonlySet<DayNumber>;
  /** The days of its `RECURRENCE-ID`s that are dates, for a timed repeat. */
  readonly dates: ReadonlySet<DayNumber>;
  /** Its `RECURRENCE-ID`s with a time near the window, by the minute in the import's zone; read for the first timed repeat. */
  walls?: ReadonlySet<Wall>;
}

/**
 * What the overrides of `uid` remove, read on the first repeat that asks and kept for the others; each override is
 * one step. The times are converted only for a timed repeat, whose stop day the first pass counts, and only near the
 * window.
 */
function overriddenOf(uid: unknown, timed: boolean, read: Expanding): Overridden {
  if (typeof uid !== "string") return { values: [], count: 0, days: new Set(), dates: new Set(), walls: new Set() };
  let overridden = read.overridden.get(uid);
  if (overridden === undefined) {
    const properties = read.overrides.get(uid) ?? [];
    const values: { property: Property; value: Value }[] = [];
    const days = new Set<DayNumber>();
    const dates = new Set<DayNumber>();
    for (const property of properties) {
      read.steps.spend(1);
      const value = valueOf(property);
      if (typeof value === "string") continue;
      values.push({ property, value });
      days.add(Math.floor(value.wall / MINUTES_PER_DAY));
      if (value.date) dates.add(Math.floor(value.wall / MINUTES_PER_DAY));
    }
    overridden = { values, count: properties.length, days, dates };
    read.overridden.set(uid, overridden);
  }
  if (timed && overridden.walls === undefined) {
    const walls = new Set<Wall>();
    const firstWall = (read.window.from - ZONE_MARGIN_DAYS - MAX_RANGE_DAYS - 1) * MINUTES_PER_DAY;
    const lastWall = (stopOf(true, read) + 1) * MINUTES_PER_DAY;
    for (const { property, value } of overridden.values) {
      if (value.date || value.wall < firstWall || value.wall >= lastWall) continue;
      read.steps.spend(1);
      const wall = wallInZone(pointOf(property, value, read), read);
      if (wall !== undefined) walls.add(wall);
    }
    overridden.walls = walls;
  }
  return overridden;
}

/** A repeating event checked on its values as written and waiting for its expansion. */
export interface Repeating {
  readonly event: Component;
  readonly startProperty: Property;
  readonly start: Value;
  readonly rules: readonly Recur[];
  /** An all-day event's days, or a timed event's end as for a single one. */
  readonly length: { readonly days: number } | { readonly end: TimedEnd };
}

/** What one event gives its group. */
export interface Kept {
  readonly spans: readonly IcsSpan[];
  readonly repeats: readonly IcsRepeat[];
  readonly timed: boolean;
  readonly expanded: boolean;
  readonly first: DayNumber;
  readonly last: DayNumber;
}

/** The last day a repeat's expansion needs: the window's end, and two days more for a timed repeat's zone. */
export const stopOf = (timed: boolean, read: Expanding): DayNumber => Math.min(read.window.to + (timed ? ZONE_MARGIN_DAYS : 0), MAX_DAY);

/** One occurrence of a repeat as written: where its start comes from, and its length in minutes for a timed repeat. */
interface Occurrence {
  readonly property: Property;
  readonly value: Value;
  readonly minutes: number;
}

/** A placed occurrence and the day its start is written on. */
interface PlacedOccurrence {
  readonly span: IcsSpan;
  readonly written: DayNumber;
}

const valueFromFields = (fields: Fields, like: Value): Value => ({
  wall: dayFromYmd(fields.year, fields.month, fields.day) * MINUTES_PER_DAY + fields.hour * 60 + fields.minute,
  date: like.date,
  utc: like.utc,
  fields,
});

/**
 * Expands a repeat for the read window: the occurrences of its `RRULE`s and `RDATE`s without those an `EXDATE` or an
 * override's `RECURRENCE-ID` removes, placed in the import's zone. A simple repeat becomes a match, anything else its
 * spans. May throw inside ical.js, and throws `TooManyEvents` beyond the steps or the spans of the read.
 */
export function expandRepeat(item: Repeating, read: Expanding): Kept | IcsSkipReason {
  const { event, startProperty, start, rules } = item;
  const timed = !start.date;
  const margin = timed ? ZONE_MARGIN_DAYS : 0;
  const { window } = read;
  const stop = stopOf(timed, read);
  const days = "days" in item.length ? item.length.days : 1;
  const minutes = "end" in item.length ? durationMinutes(startProperty, start, item.length.end, read) : 0;
  const lastWall = (stop + 1) * MINUTES_PER_DAY;
  const firstWall = (window.from - margin) * MINUTES_PER_DAY - (timed ? Math.max(0, minutes) : (days - 1) * MINUTES_PER_DAY);
  /** Whether an occurrence that starts at `wall` as written may touch the window; one that may is converted. */
  const near = (wall: Wall): boolean => wall >= firstWall && wall < lastWall;

  const occurrences: Occurrence[] = [];
  // RFC 5545 makes DTSTART the first occurrence. With an RRULE, ical.js's iterator decides, and leaves out a DTSTART
  // that the rule doesn't match.
  if (rules.length === 0 && near(start.wall)) occurrences.push({ property: startProperty, value: start, minutes });
  let ended = true;
  let lastYear: number | undefined;
  let lastDay: DayNumber | undefined;
  for (const rule of rules) {
    const allows = untilOf(rule, startProperty, start, read);
    // An occurrence that starts more than its own length before the window can't touch it.
    const length = timed ? Math.ceil(Math.max(0, minutes) / MINUTES_PER_DAY) : days;
    const bounds = { start: start.fields, date: start.date, from: window.from - margin - length - 1, stop };
    const ruleEnded = walk(rule, bounds, read.steps, (fields) => {
      const value = valueFromFields(fields, start);
      if (!allows(value)) return false;
      lastYear = fields.year;
      lastDay = Math.floor(value.wall / MINUTES_PER_DAY);
      if (near(value.wall)) occurrences.push({ property: startProperty, value, minutes });
      return true;
    });
    ended &&= ruleEnded;
  }
  let rdates = 0;
  for (const property of event.getAllProperties("rdate")) {
    for (const raw of property.jCal.slice(3) as unknown[]) {
      rdates++;
      read.steps.spend(1);
      const period = Array.isArray(raw) ? (raw as unknown[]) : undefined;
      const value = valueOfRaw(period === undefined ? raw : period[0]);
      if (value === "outOfRange") continue;
      if (typeof value === "string" || value.date !== start.date) return "badDate";
      const own = period === undefined ? minutes : periodMinutes(period, value);
      if (own === undefined) return "badDate";
      if (near(value.wall)) occurrences.push({ property, value, minutes: own });
    }
  }

  // The removed occurrences: by day for a date, by the minute in the import's zone for a time.
  let exceptions = 0;
  const removals: { property: Property; value: Value }[] = [];
  for (const property of event.getAllProperties("exdate")) {
    for (const raw of property.jCal.slice(3) as unknown[]) {
      exceptions++;
      read.steps.spend(1);
      const value = valueOfRaw(raw);
      if (value === "outOfRange") continue;
      if (typeof value === "string") return "badDate";
      removals.push({ property, value });
    }
  }
  const overridden = overriddenOf(event.getFirstPropertyValue("uid"), timed, read);
  const removedDays = new Set<DayNumber>();
  const removedWalls = new Set<Wall>();
  // The days the exceptions are written on: a match reaches beyond the window, and outside it they remove the
  // occurrences that start on those days.
  const writtenRemovals = new Set<DayNumber>();
  for (const { property, value } of removals) {
    writtenRemovals.add(Math.floor(value.wall / MINUTES_PER_DAY));
    if (!timed || value.date) removedDays.add(Math.floor(value.wall / MINUTES_PER_DAY));
    else if (near(value.wall)) {
      const wall = wallInZone(pointOf(property, value, read), read);
      if (wall !== undefined) removedWalls.add(wall);
    }
  }

  const shape = rules.length === 1 && rdates === 0 && overridden.count === 0 && exceptions <= LIMITS.exceptPerEntry ? shapeOf(rules[0]!, start.fields) : undefined;
  occurrences.sort((a, b) => a.value.wall - b.value.wall);
  const placed: PlacedOccurrence[] = [];
  const removed: IcsSpan[] = [];
  const seen = new Set<number>();
  for (const occurrence of occurrences) {
    const written = Math.floor(occurrence.value.wall / MINUTES_PER_DAY);
    let result: Placed | IcsSkipReason;
    let isRemoved: boolean;
    if (timed) {
      const startPoint = pointOf(occurrence.property, occurrence.value, read);
      const key = wallInZone(startPoint, read);
      if (key === undefined || seen.has(key)) continue;
      seen.add(key);
      isRemoved = removedWalls.has(key) || removedDays.has(written) || overridden.walls?.has(key) === true || overridden.dates.has(written);
      result = placeTimed(startPoint, later(startPoint, occurrence.minutes), read);
    } else {
      if (seen.has(written)) continue;
      seen.add(written);
      isRemoved = removedDays.has(written) || overridden.days.has(written);
      result = keep(written, days, false, undefined, read);
    }
    if (typeof result === "string") continue;
    if (isRemoved) removed.push(result.span);
    else placed.push({ span: result.span, written });
    // A repeat without a simple shape keeps its occurrences as spans, which the read keeps no more of than the limit.
    if (shape === undefined && read.spans + placed.length > LIMITS.sourceDays) throw new TooManyEvents("Too many spans");
  }
  if (placed.length === 0) return "outsideWindow";

  const spans = placed.map((occurrence) => occurrence.span);
  let last = spans[0]!.from;
  for (const span of spans) last = Math.max(last, span.from + span.days - 1);
  const extent = { first: spans[0]!.from, last };
  if (shape !== undefined) {
    const rule = rules[0]!;
    let matched: Matched[] | undefined;
    let far: DayNumber[] = [];
    if (shape === "yearly") {
      matched = matchedYearly(rule, start, placed, ended ? lastYear : undefined);
      if (matched !== undefined) far = [...writtenRemovals].filter((day) => yearlyOccursOn(matched![0]!, start.fields, day));
    } else {
      // A series within the window was walked whole; any other is walked from its DTSTART to its end.
      const within = ended && Math.floor(start.wall / MINUTES_PER_DAY) >= window.from && (lastDay === undefined || lastDay <= window.to);
      const outside = within ? { kept: [], removed: [] } : weeklyOutside(rule, item, writtenRemovals, read);
      if (outside !== undefined) {
        matched = matchedWeekly(rule, start, placed, outside.kept, read);
        far = outside.removed;
      }
    }
    const repeats = matched === undefined ? undefined : repeatsOf(matched, spans[0]!, removed, far, read);
    if (repeats !== undefined && matchesExactly(repeats, spans, window.from, window.to, read.steps)) {
      return { spans: [], repeats, timed, expanded: false, ...extent };
    }
  }
  return { spans, repeats: [], timed, expanded: true, ...extent };
}

/** The minutes from a timed repeat's start to its end; the wall clocks as written when they aren't both instants. */
function durationMinutes(startProperty: Property, start: Value, end: TimedEnd, read: Expanding): number {
  if (end === undefined) return 0;
  if ("minutes" in end) return end.minutes;
  const from = pointOf(startProperty, start, read);
  const to = pointOf(end.property, end.value, read);
  return "utcMs" in from && "utcMs" in to ? Math.round((to.utcMs - from.utcMs) / MS_PER_MINUTE) : end.value.wall - start.wall;
}

/** The minutes of an `RDATE` period from `start`: to its end as written, or its duration; undefined when unreadable. */
function periodMinutes(period: readonly unknown[], start: Value): number | undefined {
  const second = period[1];
  if (typeof second !== "string") return undefined;
  const end = valueOfRaw(second);
  if (typeof end !== "string") return end.wall - start.wall;
  try {
    const seconds = ICAL.Duration.fromString(second).toSeconds();
    return Number.isFinite(seconds) ? Math.floor(seconds / 60) : undefined;
  } catch {
    return undefined;
  }
}

/** Whether an occurrence's start as written lies on or before the `UNTIL` of `rule`. */
function untilOf(rule: Recur, startProperty: Property, start: Value, read: Expanding): (value: Value) => boolean {
  const until = rule.until;
  if (until === null || until.year > MAX_YEAR) return () => true;
  if (until.year < MIN_YEAR) return () => false;
  const untilDay = dayFromYmd(until.year, until.month, until.day);
  if (start.date || until.isDate) return (value) => Math.floor(value.wall / MINUTES_PER_DAY) <= untilDay;
  const untilWall = untilDay * MINUTES_PER_DAY + until.hour * 60 + until.minute;
  if (until.zone?.tzid !== "UTC" || start.utc) return (value) => value.wall <= untilWall;
  // An instant: compared as one where a zone could move the occurrence across it.
  const margin = ZONE_MARGIN_DAYS * MINUTES_PER_DAY;
  return (value) => {
    if (value.wall < untilWall - margin) return true;
    if (value.wall > untilWall + margin) return false;
    const point = pointOf(startProperty, value, read);
    return ("utcMs" in point ? point.utcMs : utcFromWall(point.wall, read.zone)) <= untilWall * MS_PER_MINUTE;
  };
}

/**
 * Whether the placed occurrences of a timed repeat lie as the rule writes them: each on its written day, and all
 * with the same days, times and suggestion. A zone that moves some of them makes the repeat expanded.
 */
function placedAsWritten(placed: readonly PlacedOccurrence[]): boolean {
  const first = placed[0]!.span;
  return placed.every(
    ({ span, written }) =>
      span.from === written && span.days === first.days && span.suggested === first.suggested && span.times?.from === first.times?.from && span.times?.to === first.times?.to,
  );
}

function matchedYearly(rule: Recur, start: Value, placed: readonly PlacedOccurrence[], endedIn: number | undefined): Matched[] | undefined {
  return placedAsWritten(placed) ? [yearlyMatch(rule, start.fields, placed[0]!.span.days, endedIn)] : undefined;
}

/** The matches of a weekly series: its occurrences in the window as placed, and `outside` those outside it, in order. */
function matchedWeekly(rule: Recur, start: Value, placed: readonly PlacedOccurrence[], outside: readonly DayNumber[], read: Expanding): Matched[] | undefined {
  if (!placedAsWritten(placed) || placed[0]!.span.days !== 1) return undefined;
  const days = [
    ...outside.filter((day) => day < read.window.from),
    ...placed.map((occurrence) => occurrence.span.from),
    ...outside.filter((day) => day > read.window.to),
  ];
  return weeklyMatches(rule, start.fields, days);
}

/**
 * The days as written of a weekly series' occurrences outside the window, from the first day of the window's first
 * year to the series' end: those kept, and those that an exception written on their day removes. The walk starts at
 * `DTSTART`, which a `COUNT` and the end need, and leaves out the occurrences before that year. Undefined when the
 * walk would take more than `SERIES_STEPS`, or more than the read's series have left. The occurrences in the window
 * show that the zone keeps them on their written days and times; outside it they are not converted, as for a yearly
 * match.
 */
function weeklyOutside(rule: Recur, item: Repeating, removedOn: ReadonlySet<DayNumber>, read: Expanding): { kept: DayNumber[]; removed: DayNumber[] } | undefined {
  const { start, startProperty } = item;
  const allows = untilOf(rule, startProperty, start, read);
  const kept: DayNumber[] = [];
  const removed: DayNumber[] = [];
  const startDay = Math.floor(start.wall / MINUTES_PER_DAY);
  const firstDay = dayFromYmd(ymdFromDay(read.window.from).year, 1, 1);
  try {
    const ended = walk(rule, { start: start.fields, date: start.date, from: startDay, stop: MAX_DAY }, new Steps(SERIES_STEPS, read.seriesSteps), (fields) => {
      const value = valueFromFields(fields, start);
      if (!allows(value)) return false;
      const day = Math.floor(value.wall / MINUTES_PER_DAY);
      if ((day >= firstDay && day < read.window.from) || day > read.window.to) (removedOn.has(day) ? removed : kept).push(day);
      return true;
    });
    return ended ? { kept, removed } : undefined;
  } catch (error) {
    if (error instanceof TooManyEvents) return undefined;
    throw error;
  }
}

/**
 * The latest wall clock as written that walking a whole weekly series converts: next to a UTC `UNTIL` of a series
 * in a zone, which `untilOf` compares as an instant. Undefined when the walk converts nothing.
 */
export function seriesConversionEnd(item: Repeating): Wall | undefined {
  const { start, rules } = item;
  const rule = rules[0];
  if (start.date || start.utc || rules.length !== 1 || shapeOf(rule!, start.fields) !== "weekly") return undefined;
  const until = rule!.until;
  if (until === null || until.isDate || until.zone?.tzid !== "UTC" || until.year < MIN_YEAR || until.year > MAX_YEAR) return undefined;
  return dayFromYmd(until.year, until.month, until.day) * MINUTES_PER_DAY + until.hour * 60 + until.minute + ZONE_MARGIN_DAYS * MINUTES_PER_DAY;
}

/**
 * The repeats of `matched`, each with the suggestion and the times of `first` and as exceptions the days that it
 * covers of the removed occurrences: those in the window, and those outside it that start on a day of `far`, each as
 * long as `first`. Undefined when an entry would have more than the limit.
 */
function repeatsOf(matched: readonly Matched[], first: IcsSpan, removed: readonly IcsSpan[], far: readonly DayNumber[], read: Expanding): IcsRepeat[] | undefined {
  const days = new Set<DayNumber>();
  for (const span of removed) {
    for (let day = Math.max(span.from, read.window.from); day <= Math.min(span.from + span.days - 1, read.window.to); day++) days.add(day);
  }
  for (const from of far) {
    for (let day = from; day < from + first.days; day++) {
      if (day >= read.window.from && day <= read.window.to) continue;
      days.add(day);
      // More days than any entry may hold; the exceptions are at most `LIMITS.exceptPerEntry` values, so this ends soon.
      if (days.size > LIMITS.exceptPerEntry) return undefined;
    }
  }
  const except = [...days].sort((a, b) => a - b);
  const repeats: IcsRepeat[] = [];
  for (const entry of matched) {
    // A weekly entry covers its own range only.
    const range = onceRange(entry.match);
    const covered = range === undefined ? except : except.filter((day) => day >= range.from && day <= range.to);
    if (covered.length > LIMITS.exceptPerEntry) return undefined;
    repeats.push({
      ...entry,
      except: covered,
      ...(first.suggested === undefined ? {} : { suggested: first.suggested }),
      ...(first.times === undefined ? {} : { times: first.times }),
    });
  }
  return repeats;
}
