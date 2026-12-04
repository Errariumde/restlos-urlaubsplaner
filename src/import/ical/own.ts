// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Reads a calendar file that restlos wrote back as leave from another plan
// (docs/dev/en/reference/calendar-file.md, "Reading back"). It runs in the worker, treats every file as hostile and
// never throws.

import ICAL from "ical.js";
import { periodBounds } from "../../engine/counting/plan";
import type { PlanPeriod } from "../../engine/counting/types";
import { dayFromIso, MAX_DAY, MAX_YEAR, MIN_DAY } from "../../engine/days";
import type { DayNumber } from "../../engine/days";
import { DEFAULT_HALVES } from "../../engine/file/ics";
import { LIMITS, utf8Length } from "../../engine/file/limits";
import { previousNotices } from "../../engine/file/other-plan";
import type { OtherPlanEntries, OtherPlanRead, OtherPlanRefusal, PreviousPlan } from "../../engine/file/other-plan";
import { isId, parseRevision } from "../../engine/file/read-contract";
import { checkPeriod } from "../../engine/file/read-plan";
import { checkSpan, parseWeight } from "../../engine/weight";
import { safeText } from "../../export/text";
import { MINUTES_PER_DAY, pointOf, valueOf } from "./place";
import type { Placing, Point, Value } from "./place";
import { calendarNameOf, parse, unescapeText } from "./read";
import { dayAndMinute, isKnownZone } from "./zone";

type Component = InstanceType<typeof ICAL.Component>;
type Property = InstanceType<typeof ICAL.Property>;
type Entry = OtherPlanEntries[number];

/** A read of a calendar file of restlos: what `importOtherPlan` gives of a plan file, and the events not taken. */
export type OwnIcsImport = (OtherPlanRead & { readonly changed: number }) | { readonly ok: false; readonly refusal: OtherPlanRefusal };

const MS_PER_DAY = 86_400_000;
const SECONDS_PER_DAY = 86_400;
/** A span as the writer writes it: a date, `from` and `to` as fractions, `0` or `1`, and the kind. */
const SPAN = /^(\d{4}-\d{2}-\d{2}) (\d+\/\d+|[01]) (\d+\/\d+|[01]) (leave|mandatory)$/;
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const REVISION = /^[1-9]\d*$/;
const CALENDAR_START = /^\s*BEGIN:VCALENDAR/i;

/** Where a time with a `TZID` lies: by the zone's name, as `Intl` knows it; the file's `VTIMEZONE`s aren't used. */
const PLACING: Placing = {
  zone: "UTC",
  halves: DEFAULT_HALVES,
  window: { from: MIN_DAY, to: MAX_DAY },
  zones: new Map(),
  expanded: new Set(),
  lastYear: MAX_YEAR,
};

/** Whether `text` begins as a calendar: `BEGIN:VCALENDAR` in any case, after a byte order mark and white space. */
export const startsAsCalendar = (text: string): boolean => CALENDAR_START.test(text);

const refused = (refusal: OtherPlanRefusal): OwnIcsImport => ({ ok: false, refusal });
const limit = (key: string): OwnIcsImport => refused({ code: "limitExceeded", data: { limit: key } });

/**
 * Reads a calendar file of restlos from untrusted text as leave from another plan for the plan `current`: the spans
 * of the events that its plan charged and a calendar didn't change, the plan's `id`, name and `revision`, its period
 * and the notices of "Update source" as `importOtherPlan` gives them. `previous` is the plan imported before or a
 * lookup of it, as for `importOtherPlan`; `unnamed` is the plan's name when the calendar has none. `changed` counts the
 * events with spans that aren't taken. Gives `notIcs` for a text that isn't a calendar and `other` for calendars
 * without the app's plan or spans; several calendars with a plan, or spans without one, are `brokenOwnIcs`. Never
 * throws.
 */
export function readOwnIcs(
  text: string,
  current: { readonly id: string; readonly revision: number },
  previous: PreviousPlan | undefined,
  unnamed: string,
): OwnIcsImport | "other" | "notIcs" {
  // A UTF-16 unit is one to three UTF-8 bytes.
  if (text.length > LIMITS.icsBytes || (text.length * 3 > LIMITS.icsBytes && utf8Length(text) > LIMITS.icsBytes)) return limit("icsBytes");
  let calendars: Component[];
  try {
    calendars = parse(text);
  } catch {
    return "notIcs";
  }
  if (calendars.length === 0) return "notIcs";
  try {
    const events = calendars.map((calendar) => calendar.getAllSubcomponents("vevent"));
    if (events.reduce((sum, list) => sum + list.length, 0) > LIMITS.icsEvents) return limit("icsEvents");
    const owners = calendars.filter((calendar) => calendar.hasProperty("x-restlos-plan"));
    if (owners.length === 0) return events.some((list) => list.some((event) => event.hasProperty("x-restlos-span"))) ? refused({ code: "brokenOwnIcs" }) : "other";
    if (owners.length > 1) return refused({ code: "brokenOwnIcs" });
    const own = owners[0]!;
    const plan = planOf(own);
    if (plan === undefined) return refused({ code: "brokenOwnIcs" });
    if (plan.id === current.id) return refused({ code: "selfImport" });
    const bounds = periodBounds(plan.period);
    const zone = zoneOf(own);
    const read: ReadEvent[] = [];
    // The events not taken, each once by its spans as written, so copies of a file imported twice count once.
    const changed = new Set<string>();
    for (const [i, list] of events.entries()) {
      for (const [j, event] of list.entries()) {
        const spans = event.getAllProperties("x-restlos-span");
        if (spans.length === 0) {
          // An opaque event without spans and without the holiday's mark is leave whose spans a calendar dropped.
          if (calendars[i] === own && !transparent(event) && !holiday(event)) changed.add(spanlessKey(event, i, j));
          continue;
        }
        let one: ReadEvent | undefined;
        let raw: string;
        try {
          raw = rawSpans(spans);
          one = calendars[i] === own ? eventOf(event, spans, bounds, zone, raw) : undefined;
        } catch {
          // A value ical.js can't read makes the event one a calendar changed.
          raw = `\u0000${String(i)} ${String(j)}`;
          one = undefined;
        }
        if (one === undefined) changed.add(raw);
        else read.push(one);
      }
    }
    const { entries, overlapping, taken } = takenOf(read);
    for (const key of overlapping) changed.add(key);
    // A changed copy of an event taken, as in a file imported twice with one copy moved, leaves nothing out.
    for (const key of taken) changed.delete(key);
    if (entries.length > LIMITS.entriesPerSource) return limit("entriesPerSource");
    const name = safeText(calendarNameOf([own]) ?? "");
    return {
      ok: true,
      plan: { id: plan.id, name: name === "" ? unnamed : name, revision: plan.revision },
      period: plan.period,
      entries,
      notices: previousNotices(plan, previous),
      report: [],
      changed: changed.size,
    };
  } catch {
    return "notIcs";
  }
}

/** The only value of the calendar's property `name`, as written; undefined when it has none, several or another type. */
function onlyValue(calendar: Component, name: string): { readonly value: string; readonly text: boolean } | undefined {
  const properties = calendar.getAllProperties(name);
  if (properties.length !== 1) return undefined;
  const value: unknown = properties[0]!.getFirstValue();
  return typeof value === "string" ? { value, text: properties[0]!.type === "text" } : undefined;
}

/** The plan's `id`, `revision` and period from the calendar's properties, or undefined when one is missing or malformed. */
function planOf(calendar: Component): { readonly id: string; readonly revision: number; readonly period: PlanPeriod } | undefined {
  const id = onlyValue(calendar, "x-restlos-plan");
  const revision = onlyValue(calendar, "x-restlos-revision");
  const period = onlyValue(calendar, "x-restlos-period");
  if (id === undefined || revision === undefined || period === undefined) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(id.text ? id.value : unescapeText(id.value));
  } catch {
    return undefined;
  }
  if (!isId(parsed)) return undefined;
  // A plan reference's revision, as the file format reads it: a whole number from 1.
  const number = REVISION.test(revision.value) ? parseRevision(Number(revision.value)) : undefined;
  const range = periodOf(period.value);
  return number === undefined || range === undefined ? undefined : { id: parsed, revision: number, period: range };
}

/** The zone of `X-RESTLOS-ZONE` when it occurs once and `Intl` knows it, else undefined. */
function zoneOf(calendar: Component): string | undefined {
  const zone = onlyValue(calendar, "x-restlos-zone");
  if (zone === undefined) return undefined;
  const name = zone.text ? zone.value : unescapeText(zone.value);
  return isKnownZone(name) ? name : undefined;
}

/** A period such as `2027-01/2028-01`, checked as the file format checks a plan's period. */
function periodOf(text: string): PlanPeriod | undefined {
  const months = text.split("/").map((month) => MONTH.exec(month));
  if (months.length !== 2 || months.some((match) => match === null)) return undefined;
  const [from, to] = months.map((match) => ({ year: Number(match![1]), month: Number(match![2]) })) as [PlanPeriod["from"], PlanPeriod["to"]];
  try {
    checkPeriod({ from, to });
  } catch {
    return undefined;
  }
  return { from, to };
}

/** An event that is taken unless its spans overlap another's, the text of its spans, which tells copies, and their sorted values as written. */
interface ReadEvent {
  readonly spans: readonly Entry[];
  readonly key: string;
  readonly raw: string;
}

/** The values of an event's `X-RESTLOS-SPAN`s as written, sorted, one per line. May throw inside ical.js. */
const rawSpans = (properties: readonly Property[]): string =>
  properties
    .map((property) => String(property.getFirstValue()))
    .sort()
    .join("\n");

/** Whether an event is `TRANSP:TRANSPARENT`, in any case; without `TRANSP` it is opaque. */
function transparent(event: Component): boolean {
  const value: unknown = event.getFirstPropertyValue("transp");
  return typeof value === "string" && value.toUpperCase() === "TRANSPARENT";
}

/** Whether an event has the holiday's mark `X-RESTLOS-TYPE:holiday`, in any case. */
function holiday(event: Component): boolean {
  return event.getAllProperties("x-restlos-type").some((property) => {
    const value: unknown = property.getFirstValue();
    return typeof value === "string" && value.toLowerCase() === "holiday";
  });
}

/**
 * What tells copies of an event without spans: its `UID` and `DTSTART` as written, which a file imported twice
 * repeats; without a `UID` each counts. Never the text of spans, which starts with a date.
 */
function spanlessKey(event: Component, calendar: number, index: number): string {
  try {
    const uid: unknown = event.getFirstPropertyValue("uid");
    const start = event.getFirstProperty("dtstart")?.toICALString() ?? "";
    if (typeof uid === "string" && uid !== "") return `\u0001${uid}\n${start}`;
  } catch {
    // A value ical.js can't read: the event counts on its own.
  }
  return `\u0000${String(calendar)} ${String(index)}`;
}

/**
 * Reads an event with spans, or gives undefined when a calendar changed it: cancelled, repeating, with a span that
 * is malformed or outside the period, with overlapping spans, or with times that don't hold its spans. The spans are
 * sorted by date and start first, as a calendar may write them in another order. `zone` is the export's zone, if
 * known. May throw inside ical.js.
 */
function eventOf(
  event: Component,
  properties: readonly Property[],
  bounds: { readonly from: DayNumber; readonly to: DayNumber },
  zone: string | undefined,
  raw: string,
): ReadEvent | undefined {
  const status: unknown = event.getFirstPropertyValue("status");
  if (typeof status === "string" && status.toUpperCase() === "CANCELLED") return undefined;
  if (["rrule", "rdate", "exdate", "recurrence-id"].some((name) => event.hasProperty(name))) return undefined;
  const spans: Entry[] = [];
  for (const property of properties) {
    const span = spanOf(property.getFirstValue());
    if (span === undefined || span.date < bounds.from || span.date > bounds.to) return undefined;
    spans.push(span);
  }
  spans.sort((a, b) => a.date - b.date || a.from - b.from);
  for (let k = 1; k < spans.length; k++) {
    if (spans[k]!.date === spans[k - 1]!.date && spans[k]!.from < spans[k - 1]!.to) return undefined;
  }
  const startProperty = event.getFirstProperty("dtstart");
  if (startProperty === null) return undefined;
  const start = valueOf(startProperty);
  if (typeof start === "string") return undefined;
  const holds = start.date ? allDayHolds(event, start, spans) : timedHolds(event, startProperty, start, spans, zone);
  return holds ? { spans, key: spans.map(({ date, from, to, kind }) => `${String(date)} ${String(from)} ${String(to)} ${kind}`).join(","), raw } : undefined;
}

/** A span of the text the writer writes, or undefined. */
function spanOf(value: unknown): Entry | undefined {
  const match = typeof value === "string" ? SPAN.exec(value) : null;
  if (match === null) return undefined;
  try {
    const date = dayFromIso(match[1]!);
    const from = parseWeight(match[2]!);
    const to = parseWeight(match[3]!);
    checkSpan(from, to, "a span");
    return { date, from, to, kind: match[4] as Entry["kind"] };
  } catch {
    return undefined;
  }
}

/** The exclusive end day of an all-day event from its `DTEND` or `DURATION`, or undefined when it has another form. */
function allDayEnd(event: Component, first: DayNumber): DayNumber | undefined {
  const endProperty = event.getFirstProperty("dtend");
  if (endProperty !== null) {
    const end = valueOf(endProperty);
    return typeof end === "string" || !end.date ? undefined : Math.floor(end.wall / MINUTES_PER_DAY);
  }
  if (!event.hasProperty("duration")) return first + 1;
  const duration: unknown = event.getFirstPropertyValue("duration");
  if (!(duration instanceof ICAL.Duration)) return undefined;
  const seconds = duration.toSeconds();
  return Number.isSafeInteger(seconds) && seconds > 0 && seconds % SECONDS_PER_DAY === 0 ? first + seconds / SECONDS_PER_DAY : undefined;
}

/**
 * Whether an all-day event holds its spans: each span's date inside it, the first on its first day and the last on its
 * last. No day follows the last supported day, so an event that ends there has that day as its `DTEND`, as one that
 * ends the day before has.
 */
function allDayHolds(event: Component, start: Value, spans: readonly Entry[]): boolean {
  const first = Math.floor(start.wall / MINUTES_PER_DAY);
  const end = allDayEnd(event, first);
  if (end === undefined || end <= first) return false;
  const last = spans.at(-1)!.date;
  return spans[0]!.date === first && (last === end - 1 || (end === MAX_DAY && last === MAX_DAY));
}

/** A point in minutes since 1970-01-01 00:00: UTC for an instant, the wall clock as written for a floating time. */
const minutesOf = (point: Point): number => ("utcMs" in point ? point.utcMs / 60_000 : point.wall);

/** The end of a timed event, or undefined when it has none or one of another form. May throw inside ical.js. */
function timedEnd(event: Component, startPoint: Point): number | undefined {
  const endProperty = event.getFirstProperty("dtend");
  if (endProperty !== null) {
    const end = valueOf(endProperty);
    return typeof end === "string" || end.date ? undefined : minutesOf(pointOf(endProperty, end, PLACING));
  }
  const duration: unknown = event.getFirstPropertyValue("duration");
  return duration instanceof ICAL.Duration ? minutesOf(startPoint) + duration.toSeconds() / 60 : undefined;
}

/**
 * Whether a timed event holds its spans: all on one date, its start's date in the export's `zone` on that date, and an
 * end after its start. Without a known zone, the start's date in UTC must lie within a day of it. A time with a `TZID`
 * that `Intl` doesn't know, and a floating time, have no instant: their date as written must lie within a day of it,
 * whether or not the file names its zone. May throw inside ical.js.
 */
function timedHolds(event: Component, startProperty: Property, start: Value, spans: readonly Entry[], zone: string | undefined): boolean {
  const date = spans[0]!.date;
  if (spans.some((span) => span.date !== date)) return false;
  const startPoint = pointOf(startProperty, start, PLACING);
  if ("utcMs" in startPoint && !Number.isFinite(startPoint.utcMs)) return false;
  if (!("utcMs" in startPoint)) {
    if (Math.abs(Math.floor(startPoint.wall / MINUTES_PER_DAY) - date) > 1) return false;
  } else if (zone === undefined) {
    if (Math.abs(Math.floor(startPoint.utcMs / MS_PER_DAY) - date) > 1) return false;
  } else if (dayAndMinute(startPoint.utcMs, zone).day !== date) return false;
  const end = timedEnd(event, startPoint);
  return end !== undefined && end > minutesOf(startPoint);
}

/**
 * The spans of the events read, by date and position: an event's copy with the same spans counts once, and the events
 * whose spans overlap another's on a date aren't taken, so no day is charged by a guess. `overlapping` has their spans
 * as written, `taken` those of the events taken.
 */
function takenOf(events: readonly ReadEvent[]): { readonly entries: Entry[]; readonly overlapping: readonly string[]; readonly taken: readonly string[] } {
  const unique = [...new Map(events.map((event) => [event.key, event])).values()];
  const all = unique.flatMap((event, owner) => event.spans.map((span) => ({ span, owner })));
  all.sort((a, b) => a.span.date - b.span.date || a.span.from - b.span.from);
  const overlaps = new Set<number>();
  // The span that reaches furthest on its date so far: a later span that starts before its end overlaps it, and every
  // span a later one overlaps either still reaches furthest or was found overlapping when another passed it.
  let reach: { readonly date: DayNumber; readonly to: number; readonly owner: number } | undefined;
  for (const { span, owner } of all) {
    if (reach !== undefined && reach.date === span.date && span.from < reach.to) {
      overlaps.add(owner);
      overlaps.add(reach.owner);
    }
    if (reach === undefined || reach.date !== span.date || span.to > reach.to) reach = { date: span.date, to: span.to, owner };
  }
  const keys = new Set([...overlaps].map((owner) => unique[owner]!.key));
  return {
    entries: all.filter(({ owner }) => !overlaps.has(owner)).map(({ span }) => span),
    overlapping: [...overlaps].map((owner) => unique[owner]!.raw),
    taken: events.filter((event) => !keys.has(event.key)).map((event) => event.raw),
  };
}
