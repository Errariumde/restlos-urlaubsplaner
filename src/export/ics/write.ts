// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Writes the text of the calendar file of a plan's leave or of a calendar source (docs/dev/en/reference/calendar-file.md).
// The page imports it, so it has no time zones: the worker places the events (./place.ts).

import type { PlanPeriod, YearMonth } from "../../engine/counting/types";
import { isoFromDay, MAX_DAY } from "../../engine/days";
import type { DayNumber, Weekday } from "../../engine/days";
import type { EventSpan, HolidayEvent, LeaveEvent } from "../../engine/export/ics-events";
import type { SourceEvent, SourceType } from "../../engine/export/source-events";
import { formatWeight } from "../../engine/weight";
import { safeText } from "../text";
import { isStamp } from "./stamp";
import { escapeText, foldLine } from "./text";

/** What a calendar file says of its plan. `revision` is the last saved one. */
export interface IcsPlan {
  readonly id: string;
  readonly revision: number;
  readonly period: PlanPeriod;
}

/** An event of a calendar file: a plan's leave or holiday, or an event of a calendar source. */
export type IcsEvent = LeaveEvent | HolidayEvent | SourceEvent;

/** An event with its `DTSTART` and `DTEND` values, dates for an all-day event and UTC times otherwise, and the text its id is the hash of. */
export interface PlacedEvent<E extends IcsEvent = IcsEvent> {
  readonly event: E;
  readonly start: string;
  readonly end: string;
  readonly key: string;
}

/** A span as a calendar file and a key write it. */
export const spanText = ({ date, from, to, kind }: EventSpan): string => `${isoFromDay(date)} ${formatWeight(from)} ${formatWeight(to)} ${kind}`;

/** A date as a calendar file writes it, such as `20271224`; no date follows the last supported day. */
export const dateText = (day: DayNumber): string => isoFromDay(Math.min(day, MAX_DAY)).replaceAll("-", "");

const ICAL_DAYS: Readonly<Record<Weekday, string>> = { mon: "MO", tue: "TU", wed: "WE", thu: "TH", fri: "FR", sat: "SA", sun: "SU" };

/** The `RRULE` value of a source's repeating event, such as `FREQ=WEEKLY;BYDAY=MO,FR;UNTIL=20270731`; undefined for any other event. */
export function rruleText(event: IcsEvent): string | undefined {
  if (event.kind !== "source" || event.repeat === undefined) return undefined;
  const { repeat } = event;
  if (repeat.freq === "yearly") return repeat.until === undefined ? "FREQ=YEARLY" : `FREQ=YEARLY;UNTIL=${dateText(repeat.until)}`;
  return `FREQ=WEEKLY;BYDAY=${repeat.weekdays.map((weekday) => ICAL_DAYS[weekday]).join(",")};UNTIL=${dateText(repeat.until)}`;
}

/** The `EXDATE` dates of a source's repeating event, comma-separated in day order; undefined without any. */
export function exdateText(event: IcsEvent): string | undefined {
  if (event.kind !== "source" || event.repeat === undefined || event.except.length === 0) return undefined;
  return event.except.map(dateText).join(",");
}

const monthText = ({ year, month }: YearMonth): string => `${String(year)}-${String(month).padStart(2, "0")}`;

/** `text` as a JSON string of printable ASCII, which gives any text back exactly. */
const asciiJson = (text: string): string =>
  JSON.stringify(text).replace(/[^ -~]/g, (unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, "0")}`);

const isDate = (value: string): boolean => !value.includes("T");
const timeLine = (property: string, value: string): string => (isDate(value) ? `${property};VALUE=DATE:${value}` : `${property}:${value}`);
const textLine = (property: string, text: string): string => `${property}:${escapeText(safeText(text))}`;

/** Throws for an event of a kind the writer doesn't know; the type check makes it unreachable. */
export function unknownKind(event: never): never {
  throw new RangeError(`An event of an unknown kind: ${JSON.stringify(event)}`);
}

/** The lines of an event after its `SUMMARY`, by its kind. */
function eventLines(event: IcsEvent): string[] {
  switch (event.kind) {
    case "leave":
      return ["TRANSP:OPAQUE", "X-MICROSOFT-CDO-BUSYSTATUS:OOF", ...event.spans.map((span) => `X-RESTLOS-SPAN:${spanText(span)}`)];
    case "holiday":
      return ["TRANSP:TRANSPARENT", "X-RESTLOS-TYPE:holiday"];
    case "source":
      // Information and public holidays leave the time free; the other types take it or need it.
      return [
        `TRANSP:${event.type === "info" || event.type === "holiday" ? "TRANSPARENT" : "OPAQUE"}`,
        ...(event.take === undefined ? [] : [`X-RESTLOS-TAKE:${formatWeight(event.take)}`]),
        ...(event.part === undefined ? [] : [`X-RESTLOS-PART:${event.part}`]),
        `X-RESTLOS-TYPE:${event.type}`,
      ];
    default:
      return unknownKind(event);
  }
}

/**
 * The text of a calendar file: of a plan's leave with `plan`, or of a calendar source with `source`, its type.
 * `stamp` is the export's time as `stampOf` gives it, and any other form throws a RangeError; `zone` is the IANA time
 * zone the events were placed in, written when an event has a time; `name`, the zone, the titles and the ids are made
 * safe here.
 */
export function writeIcs(
  input: ({ readonly plan: IcsPlan; readonly source?: never } | { readonly source: SourceType; readonly plan?: never }) & {
    readonly name: string;
    readonly stamp: string;
    readonly zone: string;
    readonly events: readonly { readonly placed: PlacedEvent; readonly title: string; readonly uid: string }[];
  },
): string {
  const { plan, source } = input;
  if (!isStamp(input.stamp)) throw new RangeError("The stamp is no UTC date-time");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//restlos//restlos-urlaubsplaner//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", textLine("X-WR-CALNAME", input.name)];
  if (plan !== undefined) {
    lines.push(
      `X-RESTLOS-PLAN:${escapeText(asciiJson(plan.id))}`,
      `X-RESTLOS-REVISION:${String(plan.revision)}`,
      `X-RESTLOS-PERIOD:${monthText(plan.period.from)}/${monthText(plan.period.to)}`,
    );
  }
  if (source !== undefined) lines.push(`X-RESTLOS-SOURCE:${source}`);
  if (input.events.some(({ placed }) => !isDate(placed.start))) lines.push(textLine("X-RESTLOS-ZONE", input.zone));
  for (const { placed, title, uid } of input.events) {
    const { event, start, end } = placed;
    lines.push("BEGIN:VEVENT", textLine("UID", uid), `DTSTAMP:${input.stamp}`, timeLine("DTSTART", start));
    // No date can follow the last day of the year 9999; without an end an all-day event lasts its one day.
    if (end !== start) lines.push(timeLine("DTEND", end));
    const rrule = rruleText(event);
    if (rrule !== undefined) lines.push(`RRULE:${rrule}`);
    const exdate = exdateText(event);
    if (exdate !== undefined) lines.push(`EXDATE;VALUE=DATE:${exdate}`);
    lines.push(textLine("SUMMARY", title), ...eventLines(event), "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map((line) => `${foldLine(line)}\r\n`).join("");
}
