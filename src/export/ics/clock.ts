// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Clock times of a calendar file (docs/dev/en/reference/calendar-file.md, "Times").

import { MAX_DAY } from "../../engine/days";
import type { DayNumber } from "../../engine/days";
import type { IcsHalves, IcsTimes } from "../../engine/file/ics";
import { UNITS_PER_DAY } from "../../engine/weight";
import type { Units } from "../../engine/weight";
import { utcFromWall } from "../../import/ical/zone";
import { stampOf } from "./stamp";

const HALF = UNITS_PER_DAY / 2;
const MINUTES_PER_DAY = 1440;
const MS_PER_MINUTE = 60_000;
/** The last minute a date with a four-digit year can name, for a zone whose clock is behind UTC. */
const LAST_MS = ((MAX_DAY + 1) * MINUTES_PER_DAY - 1) * MS_PER_MINUTE;

/** Where `units` of a half day lie in its block, in whole minutes after midnight. */
const inBlock = (units: Units, block: IcsTimes): number => block.from + Math.round((units * (block.to - block.from)) / HALF);

/**
 * The clock times of the day positions from `from` to `to`, at least one minute. Each half of the day lies linearly
 * on its block; ½ is the morning's end as an end and the afternoon's start as a start.
 */
export function minutesOf(from: Units, to: Units, halves: IcsHalves): IcsTimes {
  const { morning, afternoon } = halves;
  const block = from < HALF ? morning : afternoon;
  const start = inBlock(from < HALF ? from : from - HALF, block);
  const end = to <= HALF ? inBlock(to, morning) : inBlock(to - HALF, afternoon);
  if (end > start) return { from: start, to: end };
  // Both rounded to one minute: the next one, or the one before at the block's end.
  return start < block.to ? { from: start, to: start + 1 } : { from: start - 1, to: start };
}

const utcMsOf = (day: DayNumber, minute: number, zone: string): number => Math.min(LAST_MS, utcFromWall(day * MINUTES_PER_DAY + minute, zone));

/** A UTC `DATE-TIME`, such as `20270510T060000Z`, of a wall clock in `zone`. An unknown zone counts as UTC. */
export const utcStamp = (day: DayNumber, minute: number, zone: string): string => stampOf(utcMsOf(day, minute, zone));

/** The stamps of one event; an end that a clock change puts at or before its start is one minute after it. */
export function utcSpan(day: DayNumber, times: IcsTimes, zone: string): { readonly start: string; readonly end: string } {
  const start = Math.min(LAST_MS - MS_PER_MINUTE, utcMsOf(day, times.from, zone));
  const end = Math.max(start + MS_PER_MINUTE, utcMsOf(day, times.to, zone));
  return { start: stampOf(start), end: stampOf(end) };
}
