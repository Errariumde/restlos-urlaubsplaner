// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The values of an iCal file as written, and where their times lie in the import's zone
// (docs/dev/en/reference/ical-import.md, "Dates and durations" and "Time zones").

import ICAL from "ical.js";
import { MAX_RANGE_DAYS } from "../../engine/counting/match";
import { dayFromYmd, daysInMonth, MAX_DAY, MAX_YEAR, MIN_DAY, MIN_YEAR } from "../../engine/days";
import type { DayNumber } from "../../engine/days";
import type { IcsExtent, IcsHalves, IcsSkipReason, IcsSpan, IcsTimes } from "../../engine/file/ics";
import type { Fields } from "./repeat";
import { dayAndMinute, isKnownZone, utcFromWall } from "./zone";

type Property = InstanceType<typeof ICAL.Property>;
type Timezone = InstanceType<typeof ICAL.Timezone>;

export const MINUTES_PER_DAY = 1440;
export const MS_PER_MINUTE = 60_000;
/** The furthest a time zone moves a wall clock's date; an event further outside the window is skipped unconverted. */
export const ZONE_MARGIN_DAYS = 2;
/** The range of `Date`. */
const MAX_MS = 8.64e15;
/** A `DATE` or `DATE-TIME` value as ical.js's parser writes it. */
const VALUE = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(Z?))?$/;

/** A wall clock, in minutes since 1970-01-01 00:00 on that clock. */
export type Wall = number;

/** A `DATE` or `DATE-TIME` value as written: its wall clock, whether it is a date, and whether it ends in `Z`. */
export interface Value {
  readonly wall: Wall;
  readonly date: boolean;
  readonly utc: boolean;
  readonly fields: Fields;
}

/** A time read from a property: an instant, or a wall clock of the import's zone. `near` is its wall clock as written. */
export type Point = { readonly utcMs: number; readonly near: Wall } | { readonly wall: Wall; readonly near: Wall };

/** A timed event's end as written: a `DTEND`, a `DURATION` in minutes, or none. */
export type TimedEnd = { readonly property: Property; readonly value: Value } | { readonly minutes: number } | undefined;

/** What placing a time needs of a read. */
export interface Placing {
  readonly zone: string;
  readonly halves: IcsHalves;
  readonly window: { readonly from: DayNumber; readonly to: DayNumber };
  /** The file's usable `VTIMEZONE`s by TZID. */
  readonly zones: ReadonlyMap<string, Timezone>;
  /** The zones expanded so far to `lastYear`. */
  readonly expanded: Set<Timezone>;
  /** The latest year any conversion of this read passes to a zone; set before the first conversion. */
  lastYear: number;
}

/** One span placed in the import's zone. */
export interface Placed {
  readonly span: IcsSpan;
  readonly timed: boolean;
}

/** A property's first `DATE` or `DATE-TIME` value as written, or why it can't be read. */
export const valueOf = (property: Property): Value | IcsSkipReason => valueOfRaw(property.jCal[3]);

/** A `DATE` or `DATE-TIME` value as ical.js's parser writes it, or why it can't be read. */
export function valueOfRaw(raw: unknown): Value | IcsSkipReason {
  const match = typeof raw === "string" ? VALUE.exec(raw) : null;
  if (match === null) return "badDate";
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map((part) => Number(part ?? 0)) as [number, number, number, number, number, number];
  if (year < MIN_YEAR || year > MAX_YEAR) return "outOfRange";
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return "badDate";
  if (hour > 23 || minute > 59 || second > 60) return "badDate";
  return {
    wall: dayFromYmd(year, month, day) * MINUTES_PER_DAY + hour * 60 + minute,
    date: match[4] === undefined,
    utc: match[7] === "Z",
    fields: { year, month, day, hour, minute, second },
  };
}

/** `point` moved by `minutes`. */
export const later = (point: Point, minutes: number): Point =>
  "utcMs" in point ? { utcMs: point.utcMs + minutes * MS_PER_MINUTE, near: point.near + minutes } : { wall: point.wall + minutes, near: point.near + minutes };

/** Places a timed span from `startPoint` to `endPoint` in the import's zone, or names why it is skipped. */
export function placeTimed(startPoint: Point, endPoint: Point, read: Placing): Placed | IcsSkipReason {
  const from = wallInZone(startPoint, read);
  const to = wallInZone(endPoint, read);
  if (from === undefined || to === undefined) return "outOfRange";
  if (to < from) return "badDate";
  const first = Math.floor(from / MINUTES_PER_DAY);
  // The end is exclusive: an event that ends at midnight ends on the day before.
  const last = to === from ? first : Math.floor((to - 1) / MINUTES_PER_DAY);
  const times = last === first ? { from: from - first * MINUTES_PER_DAY, to: to - first * MINUTES_PER_DAY } : undefined;
  return keep(first, last - first + 1, true, times, read);
}

/** Where a `DATE-TIME` lies: an instant, or a wall clock of the import's zone. May throw inside ical.js. */
export function pointOf(property: Property, value: Value, read: Placing): Point {
  const near = value.wall;
  if (value.date) return { wall: near, near };
  if (value.utc) return { utcMs: near * MS_PER_MINUTE, near };
  const tzid: unknown = property.getFirstParameter("tzid");
  if (typeof tzid !== "string" || tzid === "") return { wall: near, near };
  const zone = read.zones.get(tzid);
  if (zone !== undefined) {
    if (!read.expanded.has(zone)) {
      // Once to the latest year of the read: a later year would make ical.js expand the whole zone again.
      zone.utcOffset(ICAL.Time.fromData({ year: read.lastYear, month: 12, day: 31, hour: 0, minute: 0, second: 0 }));
      read.expanded.add(zone);
    }
    const offset = zone.utcOffset(ICAL.Time.fromData(value.fields));
    if (!Number.isFinite(offset)) throw new RangeError("No offset");
    return { utcMs: near * MS_PER_MINUTE - Math.round(offset / 60) * MS_PER_MINUTE, near };
  }
  if (isKnownZone(tzid)) return { utcMs: utcFromWall(near, tzid), near };
  return { wall: near, near };
}

/** A point as the wall clock of the import's zone, or undefined beyond the range of `Date`. */
export function wallInZone(point: Point, read: Placing): Wall | undefined {
  if ("wall" in point) return point.wall;
  if (!Number.isFinite(point.utcMs) || Math.abs(point.utcMs) > MAX_MS) return undefined;
  const { day, minute } = dayAndMinute(point.utcMs, read.zone);
  return day * MINUTES_PER_DAY + minute;
}

/**
 * Keeps `days` days from `from` when they fit the supported range and touch the window. `times` are those of a timed
 * event on one day; `timed` is false for an all-day event.
 */
export function keep(from: DayNumber, days: number, timed: boolean, times: IcsTimes | undefined, read: Placing): Placed | IcsSkipReason {
  if (days > MAX_RANGE_DAYS) return "tooLong";
  const last = from + days - 1;
  if (from < MIN_DAY || last > MAX_DAY) return "outOfRange";
  if (last < read.window.from || from > read.window.to) return "outsideWindow";
  if (!timed) return { span: { from, days, suggested: "full" }, timed };
  if (times === undefined) return { span: { from, days }, timed };
  const suggested = suggestionOf(times, read.halves);
  return {
    span: { from, days, ...(suggested === undefined ? {} : { suggested }), ...(times.to > times.from ? { times } : {}) },
    timed,
  };
}

/**
 * What a timed event on one day suggests from the half-day times: nothing for one wholly before the morning's start
 * or wholly after the afternoon's end.
 */
function suggestionOf(times: IcsTimes, halves: IcsHalves): IcsExtent | undefined {
  if (times.to <= halves.morning.from || times.from >= halves.afternoon.to) return undefined;
  if (times.to <= halves.morning.to) return "start";
  if (times.from >= halves.afternoon.from) return "end";
  if (times.from <= halves.morning.from && times.to >= halves.afternoon.to) return "full";
  return undefined;
}
