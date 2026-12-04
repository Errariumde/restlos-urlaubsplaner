// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { ChargedSpan } from "../counting/leave";
import type { DayResult, PlanResult } from "../counting/plan";
import type { DayNumber } from "../days";
import type { Units } from "../weight";
import { placeOf, type EventPlace } from "./ics-events";

/** A run of one kind's charged spans without a gap on a partial day of a row. */
export interface OverviewNote {
  readonly day: DayNumber;
  readonly share: Units; // the run's length
  readonly place: EventPlace;
}

/** A stretch of one kind of charged leave in the plan's period, as one row of the leave overview. */
export interface OverviewRow {
  readonly id: string; // `{kind}:{first}`
  readonly kind: ChargedSpan["kind"];
  readonly first: DayNumber;
  readonly last: DayNumber;
  readonly units: Units; // the kind's charged units on the row's days
  readonly partial: readonly OverviewNote[]; // by day, then by position
  readonly left: Units; // the allowance less the cost of every period day up to `last`; may be negative
}

export interface OverviewTotals {
  readonly allowance: Units;
  readonly planned: Units;
  readonly remaining: Units;
}

export interface OverviewPlan {
  readonly rows: readonly OverviewRow[]; // by last day, then by first day, "leave" before "mandatory"
  readonly totals: OverviewTotals;
}

/** The rows left out before a printed row: their summed units, and the `left` of the last of them. */
export interface OverviewGap {
  readonly kind: "gap";
  readonly units: Units;
  readonly left: Units;
}

export type OverviewLine = OverviewRow | OverviewGap;

export interface OverviewLines {
  readonly lines: readonly OverviewLine[];
  readonly sum: { readonly leave: Units; readonly mandatory: Units }; // the printed rows' units per kind
}

const KINDS: readonly ChargedSpan["kind"][] = ["leave", "mandatory"];

interface OpenRow {
  readonly id: string;
  readonly kind: ChargedSpan["kind"];
  readonly first: DayNumber;
  last: DayNumber;
  units: Units;
  readonly partial: OverviewNote[];
  left: Units;
}

/** The runs without a gap of one kind's charged spans on a day, as [from, to] in day positions. */
function runsOf(day: DayResult, kind: ChargedSpan["kind"]): [Units, Units][] {
  const runs: [Units, Units][] = [];
  for (const span of day.evaluation.charged) {
    if (span.kind !== kind) continue;
    const run = runs.at(-1);
    if (run?.[1] === span.from) run[1] = span.to;
    else runs.push([span.from, span.to]);
  }
  return runs;
}

/**
 * The rows of the leave overview: for each kind, one row per run of the period's days with charged units of that
 * kind. A run bridges days without required work, and any other day of the period without the kind's charge ends
 * it. A day of a row whose charged spans of its kind don't make up the day's work is partial: each run of those
 * spans without a gap is one note. The rows are sorted by last day, then by first day, "leave" before "mandatory", so
 * `left` never rises from one row to the next. Changes nothing of its input.
 */
export function overviewRows(result: PlanResult): OverviewPlan {
  const rows: OpenRow[] = [];
  const open = new Map<ChargedSpan["kind"], OpenRow>();
  let spent = 0;
  for (const day of result.days) {
    if (!day.inPeriod) continue;
    spent += day.evaluation.cost;
    for (const kind of KINDS) {
      const runs = runsOf(day, kind);
      if (runs.length === 0) {
        if (day.required.value > 0) open.delete(kind);
        continue;
      }
      let row = open.get(kind);
      if (row === undefined) {
        row = { id: `${kind}:${String(day.day)}`, kind, first: day.day, last: day.day, units: 0, partial: [], left: 0 };
        rows.push(row);
        open.set(kind, row);
      }
      const units = runs.reduce((sum, [from, to]) => sum + to - from, 0);
      row.last = day.day;
      row.units += units;
      row.left = result.totals.allowance - spent;
      // Charged spans lie inside the work, so less than the work is part of it.
      if (units < day.required.value) for (const [from, to] of runs) row.partial.push({ day: day.day, share: to - from, place: placeOf(from, to) });
    }
  }
  rows.sort((a, b) => a.last - b.last || a.first - b.first || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  const { allowance, planned, remaining } = result.totals;
  return { rows, totals: { allowance, planned, remaining } };
}

/**
 * The printable lines of the overview for the rows whose ids are `ticked`; other ids are ignored. The rows left out
 * before or between printed rows make one gap line each time, and none follows the last printed row.
 */
export function overviewLines(plan: OverviewPlan, ticked: ReadonlySet<string>): OverviewLines {
  const lines: OverviewLine[] = [];
  const sum = { leave: 0, mandatory: 0 };
  let gap: OverviewGap | undefined;
  for (const row of plan.rows) {
    if (!ticked.has(row.id)) {
      gap = { kind: "gap", units: (gap?.units ?? 0) + row.units, left: row.left };
      continue;
    }
    if (gap !== undefined) lines.push(gap);
    gap = undefined;
    lines.push(row);
    sum[row.kind] += row.units;
  }
  return { lines, sum };
}
