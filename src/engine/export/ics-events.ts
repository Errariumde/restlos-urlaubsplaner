// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { ChargedSpan } from "../counting/leave";
import type { DayResult, PlanResult } from "../counting/plan";
import type { DayNumber } from "../days";
import { UNITS_PER_DAY } from "../weight";
import type { Units } from "../weight";

/** A span of a day the plan charged, in day positions. */
export interface EventSpan {
  readonly date: DayNumber;
  readonly from: Units;
  readonly to: Units;
  readonly kind: ChargedSpan["kind"];
}

export type EventPlace = "morning" | "afternoon" | "start" | "end" | "middle";

/** Leave as one event: a whole day, a run of them, or a partial event inside one day. */
export interface LeaveEvent {
  readonly kind: "leave";
  readonly first: DayNumber;
  readonly last: DayNumber; // `first`, except for a run of days
  readonly position?: { readonly from: Units; readonly to: Units }; // day positions; absent for an all-day event
  readonly share?: Units; // the length of `position`; only for a partial event
  readonly place?: EventPlace; // only for a partial event
  readonly spans: readonly EventSpan[]; // by date, then by position
}

/** A public holiday of the plan's region, all-day. */
export interface HolidayEvent {
  readonly kind: "holiday";
  readonly first: DayNumber;
  readonly last: DayNumber;
  readonly ruleId: string;
  readonly nameKey: string;
  readonly substitute: boolean;
}

export interface IcsEventOptions {
  readonly timed: boolean; // whole days have the position of their leave
  readonly stretches: boolean; // runs of whole days are one event; ignored with `timed`
  readonly holidays: boolean; // the period's public holidays are events too
}

const HALF = UNITS_PER_DAY / 2;

/** The place of a span of a day, in day positions: in a half, or from the start, to the end or in the middle. */
export function placeOf(from: Units, to: Units): EventPlace {
  if (to <= HALF) return "morning";
  if (from >= HALF) return "afternoon";
  if (from === 0) return "start";
  return to === UNITS_PER_DAY ? "end" : "middle";
}

interface Run {
  readonly from: Units;
  to: Units;
  readonly spans: EventSpan[];
}

/** The charged spans of a day in runs without a gap, whatever their kinds. */
function runsOf(day: DayResult): Run[] {
  const runs: Run[] = [];
  let run: Run | undefined;
  for (const { from, to, kind } of day.evaluation.charged) {
    const span: EventSpan = { date: day.day, from, to, kind };
    if (run?.to === from) {
      run.spans.push(span);
      run.to = to;
    } else {
      run = { from, to, spans: [span] };
      runs.push(run);
    }
  }
  return runs;
}

/**
 * The events of a calendar file: the leave the plan charges on the days of its period, and with `holidays` the public
 * holidays of the period, sorted by first day, leave before holidays, then by position. `leftOut` is the number of
 * entries of `leave`, the plan's own leave, whose day lies outside the period or has cost 0.
 */
export function icsEvents(
  result: PlanResult,
  leave: readonly { readonly day: DayNumber }[],
  options: IcsEventOptions,
): { readonly events: readonly (LeaveEvent | HolidayEvent)[]; readonly leftOut: number } {
  const leaveEvents: LeaveEvent[] = [];
  const holidayEvents: HolidayEvent[] = [];
  const charged = new Set<DayNumber>();
  const join = options.stretches && !options.timed;
  /** The run of days that a next whole day joins: the last event. */
  let open: { readonly kind: "leave"; readonly first: DayNumber; last: DayNumber; readonly spans: EventSpan[] } | undefined;

  for (const day of result.days) {
    if (!day.inPeriod) continue;
    if (options.holidays) {
      for (const { ruleId, nameKey, substitute } of day.facts.holidays) {
        holidayEvents.push({ kind: "holiday", first: day.day, last: day.day, ruleId, nameKey, substitute });
      }
    }
    if (day.evaluation.cost > 0) charged.add(day.day);
    let whole = false;
    for (const { from, to, spans } of runsOf(day)) {
      // Charged spans lie inside the work, so a run as long as the work is all of it.
      whole = to - from === day.required.value;
      const event = { kind: "leave" as const, first: day.day, last: day.day, spans };
      if (!whole) leaveEvents.push({ ...event, position: { from, to }, share: to - from, place: placeOf(from, to) });
      else if (options.timed) leaveEvents.push({ ...event, position: { from, to } });
      else if (open === undefined) {
        leaveEvents.push(event);
        if (join) open = event;
      } else {
        open.last = day.day;
        for (const span of spans) open.spans.push(span);
      }
    }
    if (!whole && day.required.value > 0) open = undefined;
  }

  return {
    events: [...leaveEvents, ...holidayEvents].sort((a, b) => a.first - b.first),
    leftOut: leave.reduce((count, { day }) => (charged.has(day) ? count : count + 1), 0),
  };
}
