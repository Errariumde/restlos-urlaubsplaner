// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Reads an iCal file into groups of events as day numbers (docs/dev/en/reference/ical-import.md). It runs in the
// worker, treats every file as hostile and never throws.

/*! ical.js 2.2.1 by Philipp Kewisch and contributors: This Source Code Form is subject to the terms of the Mozilla
 * Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at
 * http://mozilla.org/MPL/2.0/. Its source: https://github.com/kewisch/ical.js */
import ICAL from "ical.js";
import { MAX_RANGE_DAYS } from "../../engine/counting/match";
import { computationWindow } from "../../engine/counting/plan";
import { dayFromYmd, daysInMonth, MAX_DAY, MAX_YEAR, MIN_DAY, MIN_YEAR, ymdFromDay } from "../../engine/days";
import type { DayNumber } from "../../engine/days";
import { DEFAULT_HALVES } from "../../engine/file/ics";
import type { IcsExported, IcsGroup, IcsHalves, IcsOptions, IcsRead, IcsSkip, IcsSkipReason } from "../../engine/file/ics";
import { LIMITS, utf8Length } from "../../engine/file/limits";
import { parseWeight } from "../../engine/weight";
import { expandRepeat, seriesConversionEnd, stopOf } from "./expand";
import type { Expanding, Kept, Repeating } from "./expand";
import { keep, later, MINUTES_PER_DAY, placeTimed, pointOf, valueOf, ZONE_MARGIN_DAYS } from "./place";
import type { Placed, Point, TimedEnd, Value, Wall } from "./place";
import { Steps, TooManyEvents, usableRule } from "./repeat";
import { isKnownZone } from "./zone";

type Component = InstanceType<typeof ICAL.Component>;
type Property = InstanceType<typeof ICAL.Property>;
type Timezone = InstanceType<typeof ICAL.Timezone>;
type Recur = InstanceType<typeof ICAL.Recur>;

const SKIP_ORDER: readonly IcsSkipReason[] = ["todo", "journal", "noDate", "cancelled", "badDate", "outOfRange", "tooLong", "outsideWindow"];

interface Read extends Expanding {
  /** The spans kept so far, at most `LIMITS.sourceDays`. */
  spans: number;
}

/** A timed event checked on its clocks as written and waiting for its conversion. */
interface Timed {
  readonly startProperty: Property;
  readonly start: Value;
  readonly end: TimedEnd;
}

/** What one event gives its group, with the share and part its source's file wrote on it, if any. */
interface Item {
  readonly kept: Kept;
  readonly exported: IcsExported | undefined;
}

const single = ({ span, timed }: Placed): Kept => ({ spans: [span], repeats: [], timed, expanded: false, first: span.from, last: span.from + span.days - 1 });

const refused = (refusal: "tooLarge" | "tooManyEvents" | "notIcs"): IcsRead => ({ ok: false, refusal });

/** Reads `text` as an iCal file; see docs/dev/en/reference/ical-import.md. Never throws. */
export function readIcs(text: string, options: IcsOptions): IcsRead {
  // A UTF-16 unit is one to three UTF-8 bytes.
  if (text.length > LIMITS.icsBytes || (text.length * 3 > LIMITS.icsBytes && utf8Length(text) > LIMITS.icsBytes)) return refused("tooLarge");
  let calendars: Component[];
  try {
    calendars = parse(text);
  } catch {
    return refused("notIcs");
  }
  if (calendars.length === 0) return refused("notIcs");

  const registered = new Map<string, Timezone | undefined>();
  try {
    const events: Component[] = [];
    /** The events of the calendars of a calendar source's file. */
    const fromSource = new Set<Component>();
    for (const calendar of calendars) {
      const source = calendar.hasProperty("x-restlos-source");
      for (const event of calendar.getAllSubcomponents("vevent")) {
        events.push(event);
        if (source) fromSource.add(event);
      }
    }
    if (events.length > LIMITS.icsEvents) return refused("tooManyEvents");
    const read: Read = {
      zone: isKnownZone(options.zone) ? options.zone : "UTC",
      halves: validHalves(options.halves) ? options.halves : DEFAULT_HALVES,
      window: windowOf(options),
      zones: usableZones(calendars, registered),
      expanded: new Set(),
      lastYear: MIN_YEAR,
      steps: new Steps(),
      seriesSteps: new Steps(),
      spans: 0,
      overrides: overridesOf(events),
      overridden: new Map(),
    };
    const groups = new Map<string, Item[]>();
    const skips = new Map<string, IcsSkip>();
    const skip = (reason: IcsSkipReason, name: string): void => {
      const key = `${reason}\n${name}`;
      skips.set(key, { reason, name, count: (skips.get(key)?.count ?? 0) + 1 });
    };
    for (const calendar of calendars) {
      for (const todo of calendar.getAllSubcomponents("vtodo")) skip("todo", nameOf(todo));
      for (const journal of calendar.getAllSubcomponents("vjournal")) skip("journal", nameOf(journal));
    }
    const record = (name: string, result: Kept | IcsSkipReason, exported: IcsExported | undefined): void => {
      if (typeof result === "string") {
        skip(result, name);
        return;
      }
      read.spans += result.spans.length;
      if (read.spans > LIMITS.sourceDays) throw new TooManyEvents("Too many spans");
      const item = { kept: result, exported };
      const kept = groups.get(name);
      if (kept === undefined) groups.set(name, [item]);
      else kept.push(item);
    };
    // First every event on its clocks as written; then the timed ones and the repeats that are left, through their
    // zones. The first pass gives the latest year a zone converts, so that a zone is expanded before its first
    // conversion and no further.
    const waiting: { name: string; item: Timed | Repeating; exported: IcsExported | undefined }[] = [];
    let latest = MIN_DAY * MINUTES_PER_DAY;
    for (const event of events) {
      const name = nameOf(event);
      const exported = fromSource.has(event) ? exportedOf(event) : undefined;
      let result: Placed | IcsSkipReason | Timed | Repeating;
      try {
        result = readEvent(event, read);
      } catch (error) {
        if (error instanceof TooManyEvents) throw error;
        result = "badDate";
      }
      if (typeof result === "string") record(name, result, exported);
      else if ("startProperty" in result) {
        waiting.push({ name, item: result, exported });
        latest = Math.max(latest, latestWall(result, read));
      } else record(name, single(result), exported);
    }
    read.lastYear = ymdFromDay(Math.floor(latest / MINUTES_PER_DAY)).year;
    for (const { name, item, exported } of waiting) {
      let result: Kept | IcsSkipReason;
      try {
        if ("rules" in item) result = expandRepeat(item, read);
        else {
          const placed = convertTimed(item, read);
          result = typeof placed === "string" ? placed : single(placed);
        }
      } catch (error) {
        if (error instanceof TooManyEvents) throw error;
        result = "badDate";
      }
      record(name, result, exported);
    }
    const calendarName = calendarNameOf(calendars);
    return {
      ok: true,
      ...(calendarName === undefined ? {} : { calendarName }),
      ...(ownCalendarOf(calendars) === undefined ? {} : { own: true }),
      groups: [...groups].map(([name, kept]) => groupOf(name, kept)).sort((a, b) => a.first - b.first || compare(a.name, b.name)),
      skipped: [...skips.values()].sort((a, b) => SKIP_ORDER.indexOf(a.reason) - SKIP_ORDER.indexOf(b.reason) || compare(a.name, b.name)),
    };
  } catch (error) {
    return refused(error instanceof TooManyEvents ? "tooManyEvents" : "notIcs");
  } finally {
    // The file's zones are this read's only. A throw here would replace the result.
    for (const [tzid, before] of registered) {
      try {
        ICAL.TimezoneService.remove(tzid);
      } catch {
        // The TZID keeps the file's zone; a read converts with the zones of its own file only (`Placing.zones`).
      }
      try {
        if (before !== undefined) ICAL.TimezoneService.register(before, tzid);
      } catch {
        // Nothing is left to give back.
      }
    }
  }
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The text's `VCALENDAR`s. Throws when ical.js can't parse it. */
export function parse(text: string): Component[] {
  const jCal: unknown = ICAL.parse(text.startsWith("﻿") ? text.slice(1) : text);
  if (!Array.isArray(jCal)) return [];
  const roots: unknown[] = typeof jCal[0] === "string" ? [jCal] : jCal;
  return roots.filter((root): root is unknown[] => Array.isArray(root) && root[0] === "vcalendar").map((root) => new ICAL.Component(root));
}

function textOf(component: Component, property: string): string {
  try {
    const value = component.getFirstPropertyValue(property);
    return typeof value === "string" ? value.trim() : "";
  } catch {
    return "";
  }
}

const nameOf = (component: Component): string => textOf(component, "summary");

/** A TEXT value of RFC 5545 without its escapes; a backslash before any other character stays. */
export const unescapeText = (text: string): string =>
  text.replace(/\\([\\;,nN])/g, (_, char: string) => (char === "n" || char === "N" ? "\n" : char));

/**
 * The first non-empty `X-WR-CALNAME` of the calendars, unescaped and trimmed. ical.js unescapes it only when the
 * property says it is TEXT: an `X-` property has no type of its own.
 */
export function calendarNameOf(calendars: readonly Component[]): string | undefined {
  for (const calendar of calendars) {
    try {
      const property = calendar.getFirstProperty("x-wr-calname");
      const value: unknown = property?.getFirstValue();
      if (property === null || typeof value !== "string") continue;
      const name = (property.type === "text" ? value : unescapeText(value)).trim();
      if (name !== "") return name;
    } catch {
      // A name ical.js can't read is no name.
    }
  }
  return undefined;
}

/** The one calendar of the text that holds `X-RESTLOS-PLAN`, a calendar file of restlos; undefined when none or several do. */
export function ownCalendarOf(calendars: readonly Component[]): Component | undefined {
  const own = calendars.filter((calendar) => calendar.hasProperty("x-restlos-plan"));
  return own.length === 1 ? own[0] : undefined;
}

function validHalves(halves: IcsHalves): boolean {
  const { morning, afternoon } = halves;
  const times = [morning.from, morning.to, afternoon.from, afternoon.to];
  return (
    times.every((time) => Number.isInteger(time) && time >= 0 && time <= MINUTES_PER_DAY) &&
    morning.from < morning.to &&
    morning.to <= afternoon.from &&
    afternoon.from < afternoon.to
  );
}

/** The read window: `from` to `to`, by default the plan period's computation window; a bound that isn't a month is the supported range's. */
function windowOf(options: IcsOptions): { from: DayNumber; to: DayNumber } {
  let from = MIN_DAY;
  let to = MAX_DAY;
  try {
    ({ from, to } = computationWindow(options.range));
  } catch {
    // An invalid plan period leaves the supported range.
  }
  try {
    if (options.from !== undefined) from = dayFromYmd(options.from.year, options.from.month, 1);
  } catch {
    // An invalid month leaves the bound as it was.
  }
  try {
    if (options.to !== undefined) to = dayFromYmd(options.to.year, options.to.month, daysInMonth(options.to.year, options.to.month));
  } catch {
    // An invalid month leaves the bound as it was.
  }
  return { from, to };
}

/**
 * Registers the calendars' usable `VTIMEZONE`s with ical.js for this read, recording what each TZID held before in
 * `registered`, and takes every `VTIMEZONE` out of the calendars, so that ical.js finds a TZID only among them.
 *
 * ical.js expands a zone into one change per `RRULE` occurrence and per `RDATE`, from each part's start up to five
 * years after the later of the year it converts and the current year. A usable part's rule has at most one occurrence
 * a year (`weightOf`), each part and each `RDATE` weighs 1, and the usable zones of a file weigh at most
 * `LIMITS.icsZoneParts` together. The parts start in 1583 at the earliest, and a conversion lies in 9999 at the
 * latest. Each zone is expanded to `lastYear` before its first conversion, and no later conversion of the read lies
 * after it, so ical.js expands it no further; a zone whose expansion gives no change at all is expanded again on each
 * conversion, which takes time but keeps nothing. So one read keeps at most `LIMITS.icsZoneParts` ×
 * (9999 + 5 − 1583 + 1) = 20 × 8422 = 168,440 changes.
 */
function usableZones(calendars: readonly Component[], registered: Map<string, Timezone | undefined>): Map<string, Timezone> {
  const zones = new Map<string, Timezone>();
  let weight = 0;
  for (const calendar of calendars) {
    for (const vtimezone of calendar.getAllSubcomponents("vtimezone")) {
      try {
        const tzid = vtimezone.getFirstPropertyValue("tzid");
        const subcomponents = vtimezone.getAllSubcomponents();
        if (typeof tzid !== "string" || tzid === "" || zones.has(tzid)) continue;
        const weights = subcomponents.map(weightOf);
        if (weights.some((part) => part === undefined)) continue;
        const zoneWeight = weights.reduce<number>((sum, part) => sum + part!, 0);
        if (weight + zoneWeight > LIMITS.icsZoneParts) continue;
        weight += zoneWeight;
        const zone = new ICAL.Timezone({ component: vtimezone, tzid });
        zones.set(tzid, zone);
        if (!registered.has(tzid)) registered.set(tzid, ICAL.TimezoneService.has(tzid) ? ICAL.TimezoneService.get(tzid) : undefined);
        ICAL.TimezoneService.register(zone, tzid);
      } catch {
        // A zone ical.js can't read is not used.
      }
    }
    calendar.removeAllSubcomponents("vtimezone");
  }
  return zones;
}

/** An ordinal weekday such as `-1SU` or `2SU`: one day of a month. */
const ORDINAL_DAY = /^[+-]?[1-5](MO|TU|WE|TH|FR|SA|SU)$/;

/**
 * What a `STANDARD` or `DAYLIGHT` part weighs: 1 plus its `RDATE`s, or undefined when it isn't usable. A usable part
 * starts in the supported years, has both offsets and at most one `RRULE`, which repeats yearly with `INTERVAL` 1 and
 * no `BY…` part other than one `BYMONTH` and, with it, one ordinal `BYDAY`: at most one occurrence a year.
 */
function weightOf(part: Component): number | undefined {
  if (part.name !== "standard" && part.name !== "daylight") return undefined;
  const start = part.getFirstPropertyValue("dtstart");
  if (!(start instanceof ICAL.Time) || start.year < MIN_YEAR || start.year > MAX_YEAR) return undefined;
  if (!(part.getFirstPropertyValue("tzoffsetfrom") instanceof ICAL.UtcOffset)) return undefined;
  if (!(part.getFirstPropertyValue("tzoffsetto") instanceof ICAL.UtcOffset)) return undefined;
  const rules = part.getAllProperties("rrule");
  if (rules.length > 1) return undefined;
  for (const property of rules) {
    const rule = property.getFirstValue();
    if (!(rule instanceof ICAL.Recur) || rule.freq !== "YEARLY" || rule.interval !== 1) return undefined;
    const { BYMONTH, BYDAY, ...others } = rule.parts;
    if (Object.keys(others).length > 0) return undefined;
    if (BYMONTH !== undefined && BYMONTH.length !== 1) return undefined;
    if (BYDAY !== undefined && (BYMONTH === undefined || BYDAY.length !== 1 || !ORDINAL_DAY.test(BYDAY[0] ?? ""))) return undefined;
  }
  const dates = part.getAllProperties("rdate");
  if (!dates.every((date) => date.getFirstValue() instanceof ICAL.Time)) return undefined;
  return 1 + dates.length;
}

/** A `DURATION` in seconds, or undefined when the event has none; throws when it can't be read. */
function durationOf(event: Component): number | undefined {
  const property = event.getFirstProperty("duration");
  if (property === null) return undefined;
  const value = property.getFirstValue();
  if (!(value instanceof ICAL.Duration)) throw new RangeError("Not a duration");
  const seconds = value.toSeconds();
  if (!Number.isFinite(seconds)) throw new RangeError("Not a duration");
  return seconds;
}

/** The `RECURRENCE-ID`s of the events that have one, by their UID. */
function overridesOf(events: readonly Component[]): Map<string, Property[]> {
  const overrides = new Map<string, Property[]>();
  for (const event of events) {
    try {
      const id = event.getFirstProperty("recurrence-id");
      const uid = event.getFirstPropertyValue("uid");
      if (id === null || typeof uid !== "string") continue;
      const list = overrides.get(uid);
      if (list === undefined) overrides.set(uid, [id]);
      else list.push(id);
    } catch {
      // An override ical.js can't read replaces nothing.
    }
  }
  return overrides;
}

/**
 * Reads one `VEVENT` into a span, names why it is skipped, or gives a timed event or a repeat that waits for its
 * conversion. An override, an event with a `RECURRENCE-ID`, is read as a single event. May throw when ical.js can't
 * read a value.
 */
function readEvent(event: Component, read: Read): Placed | IcsSkipReason | Timed | Repeating {
  const status = event.getFirstPropertyValue("status");
  if (typeof status === "string" && status.toUpperCase() === "CANCELLED") return "cancelled";
  const startProperty = event.getFirstProperty("dtstart");
  if (startProperty === null) return "noDate";
  const start = valueOf(startProperty);
  if (typeof start === "string") return start;
  const repeats = !event.hasProperty("recurrence-id") && (event.hasProperty("rrule") || event.hasProperty("rdate"));
  if (repeats) return readRepeating(event, startProperty, start, read);
  return start.date ? readAllDay(event, start, read) : readTimed(event, startProperty, start, read);
}

/** The exclusive end day of an all-day event, or why it is skipped. */
function allDayEnd(event: Component, start: Value): DayNumber | IcsSkipReason {
  const from = Math.floor(start.wall / MINUTES_PER_DAY);
  let end = from + 1;
  const endProperty = event.getFirstProperty("dtend");
  if (endProperty !== null) {
    const value = valueOf(endProperty);
    if (typeof value === "string") return value;
    // An exclusive end: a DTEND with a time after midnight still covers its day.
    end = Math.ceil(value.wall / MINUTES_PER_DAY);
  } else {
    const seconds = durationOf(event);
    if (seconds !== undefined) end = from + Math.ceil(seconds / (MINUTES_PER_DAY * 60));
  }
  return end < from ? "badDate" : Math.max(from + 1, end);
}

function readAllDay(event: Component, start: Value, read: Read): Placed | IcsSkipReason {
  const end = allDayEnd(event, start);
  if (typeof end === "string") return end;
  const from = Math.floor(start.wall / MINUTES_PER_DAY);
  return keep(from, end - from, false, undefined, read);
}

/**
 * A timed event's end and the wall clock of its end as written, or why it is skipped. Checked on the clocks as
 * written, before any zone converts them: no zone moves a clock further than the margin.
 */
function timedEnd(event: Component, start: Value): { end: TimedEnd; endNear: Wall } | IcsSkipReason {
  let end: TimedEnd;
  let endNear = start.wall;
  const endProperty = event.getFirstProperty("dtend");
  if (endProperty !== null) {
    const value = valueOf(endProperty);
    if (typeof value === "string") return value;
    end = { property: endProperty, value };
    endNear = value.wall;
  } else {
    const seconds = durationOf(event);
    if (seconds !== undefined) {
      end = { minutes: Math.floor(seconds / 60) };
      endNear = start.wall + end.minutes;
    }
  }
  const margin = ZONE_MARGIN_DAYS * MINUTES_PER_DAY;
  if (endNear < start.wall - margin) return "badDate";
  if (endNear - start.wall > MAX_RANGE_DAYS * MINUTES_PER_DAY + margin) return "tooLong";
  return { end, endNear };
}

function readTimed(event: Component, startProperty: Property, start: Value, read: Read): Timed | IcsSkipReason {
  const timed = timedEnd(event, start);
  if (typeof timed === "string") return timed;
  const { end, endNear } = timed;
  const margin = ZONE_MARGIN_DAYS * MINUTES_PER_DAY;
  if (Math.max(start.wall, endNear) + margin < read.window.from * MINUTES_PER_DAY) return "outsideWindow";
  if (Math.min(start.wall, endNear) - margin > (read.window.to + 1) * MINUTES_PER_DAY) return "outsideWindow";
  return { startProperty, start, end };
}

/** Converts a waiting timed event to the import's zone and places it or names why it is skipped. May throw inside ical.js. */
function convertTimed(timed: Timed, read: Read): Placed | IcsSkipReason {
  const startPoint = pointOf(timed.startProperty, timed.start, read);
  let endPoint: Point = startPoint;
  if (timed.end !== undefined && "value" in timed.end) endPoint = pointOf(timed.end.property, timed.end.value, read);
  else if (timed.end !== undefined) endPoint = later(startPoint, timed.end.minutes);
  return placeTimed(startPoint, endPoint, read);
}

/**
 * The share and part of an event of a calendar source's file: one `X-RESTLOS-TAKE`, a weight, and at most one
 * `X-RESTLOS-PART`, `start` or `end` in any case. Undefined when it lacks the share or one of them is malformed.
 */
function exportedOf(event: Component): IcsExported | undefined {
  try {
    const takes = event.getAllProperties("x-restlos-take");
    const parts = event.getAllProperties("x-restlos-part");
    if (takes.length !== 1 || parts.length > 1) return undefined;
    const value: unknown = takes[0]!.getFirstValue();
    if (typeof value !== "string") return undefined;
    const take = parseWeight(value);
    if (parts.length === 0) return { take };
    const part: unknown = parts[0]!.getFirstValue();
    const lower = typeof part === "string" ? part.toLowerCase() : "";
    return lower === "start" || lower === "end" ? { take, part: lower } : undefined;
  } catch {
    // A value that can't be read, or isn't a weight, is no share.
    return undefined;
  }
}

/** The group's `exported`, and its items' spans and repeats with their own, when every item has a share; else the items as they are. */
function exportedItems(items: readonly Item[]): { readonly kept: readonly Kept[]; readonly exported?: IcsGroup["exported"] } {
  const marks = items.map((item) => item.exported);
  if (!marks.every((mark) => mark !== undefined)) return { kept: items.map((item) => item.kept) };
  const first = marks[0]!;
  const take = marks.every((mark) => mark.take === first.take) ? first.take : "mixed";
  const part = marks.every((mark) => mark.part === first.part) ? first.part : "mixed";
  const kept = items.map(({ kept: one, exported }) => ({
    ...one,
    spans: one.spans.map((span) => ({ ...span, exported: exported! })),
    repeats: one.repeats.map((repeat) => ({ ...repeat, exported: exported! })),
  }));
  return { kept, exported: { take, ...(part === undefined ? {} : { part }) } };
}

function groupOf(name: string, items: readonly Item[]): IcsGroup {
  const { kept, exported } = exportedItems(items);
  const ordered = [...kept].sort((a, b) => a.first - b.first || a.last - b.last);
  const spans = ordered.flatMap((item) => item.spans).sort((a, b) => a.from - b.from || a.days - b.days);
  const repeats = ordered.flatMap((item) => item.repeats);
  const suggestions = [...spans.map((span) => span.suggested), ...repeats.map((repeat) => repeat.suggested)];
  const shared = suggestions[0];
  const suggested = shared !== undefined && suggestions.every((extent) => extent === shared) ? shared : undefined;
  return {
    name,
    count: kept.length,
    first: ordered[0]!.first,
    last: ordered.reduce((end, item) => Math.max(end, item.last), ordered[0]!.last),
    spans,
    repeats,
    timed: kept.some((item) => item.timed),
    expanded: kept.some((item) => item.expanded),
    ...(suggested === undefined ? {} : { suggested }),
    ...(exported === undefined ? {} : { exported }),
  };
}

/**
 * The latest wall clock as written that the conversion of a waiting event can pass to a zone: a timed event's start
 * and end, and for a timed repeat also the last minute its expansion needs and the end of the walk over a whole
 * weekly series. An all-day repeat converts nothing.
 */
function latestWall(item: Timed | Repeating, read: Read): Wall {
  if (!("rules" in item)) return Math.max(item.start.wall, item.end !== undefined && "value" in item.end ? item.end.value.wall : 0);
  if (!("end" in item.length)) return MIN_DAY * MINUTES_PER_DAY;
  const { end } = item.length;
  const series = seriesConversionEnd(item) ?? 0;
  return Math.max(item.start.wall, end !== undefined && "value" in end ? end.value.wall : 0, (stopOf(true, read) + 1) * MINUTES_PER_DAY - 1, series);
}

/** Checks a repeating event on its values as written; its repeats wait for the second pass. */
function readRepeating(event: Component, startProperty: Property, start: Value, read: Read): Repeating | IcsSkipReason {
  const rules: Recur[] = [];
  for (const property of event.getAllProperties("rrule")) {
    const rule: unknown = property.getFirstValue();
    if (!(rule instanceof ICAL.Recur) || !usableRule(rule)) return "badDate";
    rules.push(rule);
  }
  // A repeat starts on its DTSTART at the earliest.
  const margin = start.date ? 0 : ZONE_MARGIN_DAYS * MINUTES_PER_DAY;
  if (start.wall - margin >= (read.window.to + 1) * MINUTES_PER_DAY) return "outsideWindow";
  if (start.date) {
    const end = allDayEnd(event, start);
    if (typeof end === "string") return end;
    const days = end - Math.floor(start.wall / MINUTES_PER_DAY);
    return days > MAX_RANGE_DAYS ? "tooLong" : { event, startProperty, start, rules, length: { days } };
  }
  const timed = timedEnd(event, start);
  return typeof timed === "string" ? timed : { event, startProperty, start, rules, length: { end: timed.end } };
}
