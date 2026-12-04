// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Instants and wall clocks in an IANA time zone, through Intl. The engine has no time zones; this module, the
// reader around it and the calendar file writer (src/export/ics/) are the only place that uses Date and Intl for them.

import type { DayNumber } from "../../engine/days";

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 1440;
/** More zones than a read can name in practice; the cache starts again beyond it. */
const CACHE_SIZE = 1000;

const formats = new Map<string, Intl.DateTimeFormat | null>();

function formatFor(zone: string): Intl.DateTimeFormat | null {
  let format = formats.get(zone);
  if (format !== undefined) return format;
  try {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    format = null;
  }
  if (formats.size >= CACHE_SIZE) formats.clear();
  formats.set(zone, format);
  return format;
}

/** Whether Intl knows `zone`. */
export function isKnownZone(zone: string): boolean {
  return formatFor(zone) !== null;
}

/** The day number of a proleptic Gregorian date, for any year. */
function civilDay(year: number, month: number, day: number): DayNumber {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return Math.round(date.getTime() / (MINUTES_PER_DAY * MS_PER_MINUTE));
}

/**
 * The day and the minute after midnight of the instant `utcMs` in `zone`; seconds are cut. An unknown zone counts as
 * UTC. `utcMs` must lie within the range of `Date`.
 */
export function dayAndMinute(utcMs: number, zone: string): { day: DayNumber; minute: number } {
  const format = formatFor(zone) ?? formatFor("UTC");
  const parts: Record<string, number> = {};
  for (const part of format!.formatToParts(utcMs)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return {
    day: civilDay(parts.year ?? 1970, parts.month ?? 1, parts.day ?? 1),
    minute: (parts.hour ?? 0) * 60 + (parts.minute ?? 0),
  };
}

/** The wall clock of `zone` at `utcMs`, as minutes since 1970-01-01 00:00 on that clock. */
function wallMinutes(utcMs: number, zone: string): number {
  const { day, minute } = dayAndMinute(utcMs, zone);
  return day * MINUTES_PER_DAY + minute;
}

/**
 * The instant at which the wall clock of `zone` shows `wall`, minutes since 1970-01-01 00:00 on that clock. A wall
 * time that a clock change repeats is its first occurrence; one that a clock change skips takes the offset from before
 * the change, so it lies after the change.
 */
export function utcFromWall(wall: number, zone: string): number {
  const wallMs = wall * MS_PER_MINUTE;
  const offset = (utcMs: number): number => (wallMinutes(utcMs, zone) - Math.floor(utcMs / MS_PER_MINUTE)) * MS_PER_MINUTE;
  const day = MINUTES_PER_DAY * MS_PER_MINUTE;
  const before = wallMs - offset(wallMs - day);
  if (wallMinutes(before, zone) === wall) return before;
  const after = wallMs - offset(wallMs + day);
  return wallMinutes(after, zone) === wall ? after : before;
}
