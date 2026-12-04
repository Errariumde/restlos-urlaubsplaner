// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { dayFromYmd, daysInMonth, MAX_DAY, MIN_DAY, ymdFromDay } from "../days";
import type { DayNumber } from "../days";
import { checkUnits, UNITS_PER_DAY } from "../weight";
import type { Units } from "../weight";
import { evaluateLeave, mandatoryOffWork, overlappingOtherPlanIds } from "./leave";
import type { DayLeave, LeavePiece } from "./leave";
import { dayFacts, requiredWork } from "./required";
import type { DayFacts, RequiredWork } from "./required";
import { findStretches } from "./stretches";
import type { Stretch, StretchDay } from "./stretches";
import type { PlanInput, PlanPeriod, YearMonth } from "./types";

/** How far the day results reach before and after the period, so that stretches can be seen whole. */
export const STRETCH_MARGIN_DAYS = 60;

export interface DayResult {
  readonly day: DayNumber;
  readonly inPeriod: boolean;
  readonly facts: DayFacts;
  readonly required: RequiredWork;
  readonly leave: readonly LeavePiece[];
  readonly evaluation: DayLeave;
  readonly closure: boolean;
}
export interface PlanTotals {
  readonly allowance: Units;
  readonly planned: Units;
  readonly remaining: Units; // allowance − planned, may be negative
  readonly byYear: readonly { readonly year: number; readonly planned: Units }[]; // every calendar year the period touches, ascending
}
export type Problem =
  | { readonly code: "leaveOutsidePeriod"; readonly day: DayNumber }
  | { readonly code: "leaveWithoutRequiredWork"; readonly day: DayNumber }
  | { readonly code: "leaveOnFreeTime"; readonly day: DayNumber }
  | { readonly code: "mandatoryOnFreeTime"; readonly day: DayNumber; readonly ruleIds: readonly string[]; readonly sourceIds: readonly string[] }
  | { readonly code: "leaveTakenInOtherPlan"; readonly day: DayNumber; readonly sourceIds: readonly string[] }
  | { readonly code: "conflictingForcedRules"; readonly day: DayNumber; readonly ruleIds: readonly string[] }
  | { readonly code: "uncoveredNeed"; readonly day: DayNumber; readonly sourceIds: readonly string[] };
export interface PlanResult {
  readonly period: { readonly from: DayNumber; readonly to: DayNumber };
  readonly days: readonly DayResult[]; // consecutive: the period ± STRETCH_MARGIN_DAYS, clamped to the supported years
  readonly totals: PlanTotals;
  readonly stretches: readonly Stretch[]; // every stretch with at least one day in the period, in order
  readonly problems: readonly Problem[]; // sorted by day, then in the order of the codes above
}

const checkMonth = ({ year, month }: YearMonth): void => {
  daysInMonth(year, month); // throws RangeError for a bad year or month
};

/** First day of the start month to last day of the end month. Throws RangeError for an invalid period. */
export function periodBounds(period: PlanPeriod): { from: DayNumber; to: DayNumber } {
  checkMonth(period.from);
  checkMonth(period.to);
  const from = dayFromYmd(period.from.year, period.from.month, 1);
  const to = dayFromYmd(period.to.year, period.to.month, daysInMonth(period.to.year, period.to.month));
  if (from > to) throw new RangeError("The plan period starts after it ends");
  return { from, to };
}

/** The days a plan's results cover: the period ± STRETCH_MARGIN_DAYS, clamped to the supported years. Throws RangeError for an invalid period. */
export function computationWindow(period: PlanPeriod): { from: DayNumber; to: DayNumber } {
  const bounds = periodBounds(period);
  return {
    from: Math.max(MIN_DAY, bounds.from - STRETCH_MARGIN_DAYS),
    to: Math.min(MAX_DAY, bounds.to + STRETCH_MARGIN_DAYS),
  };
}

const PROBLEM_ORDER: Record<Problem["code"], number> = {
  leaveOutsidePeriod: 0,
  leaveWithoutRequiredWork: 1,
  leaveOnFreeTime: 2,
  mandatoryOnFreeTime: 3,
  leaveTakenInOtherPlan: 4,
  conflictingForcedRules: 5,
  uncoveredNeed: 6,
};

/** The pieces of leave on a day: own leave, mandatory leave of rules and sources, and leave from other plans. */
function leavePieces(facts: DayFacts, own: PlanInput["leave"][number] | undefined): LeavePiece[] {
  const pieces: LeavePiece[] = [];
  if (own) pieces.push({ kind: "own", take: own.take, part: own.part ?? "end" });
  for (const rule of facts.rules) {
    if (rule.mandatory !== undefined) pieces.push({ kind: "mandatory", take: rule.mandatory, part: rule.part ?? "end", ruleId: rule.id });
  }
  for (const source of facts.sources) {
    if (source.type === "mandatory") {
      pieces.push({ kind: "mandatory", take: source.take, part: source.part ?? "end", sourceId: source.sourceId });
    } else if (source.type === "otherPlan") {
      pieces.push({ kind: "otherPlan", from: source.from, to: source.to, sourceId: source.sourceId });
    }
  }
  return pieces;
}

/** A day with work in the work week that a paid closure or a rule setting the work to 0 takes away. */
function isClosure(facts: DayFacts, required: RequiredWork): boolean {
  return (
    required.value === 0 &&
    facts.base.value > 0 &&
    required.layers.some(
      (layer) => layer.kind === "paidClosure" || ((layer.kind === "ruleAtMost" || layer.kind === "ruleExactly") && layer.value === 0),
    )
  );
}

export function computePlan(input: PlanInput): PlanResult {
  const period = periodBounds(input.period);
  if (!Number.isInteger(input.allowance) || input.allowance < 0) {
    throw new RangeError("The allowance must be a non-negative integer");
  }
  const leaveByDay = new Map<DayNumber, PlanInput["leave"][number]>();
  for (const entry of input.leave) {
    checkUnits(entry.take, "Leave take", 1);
    if (entry.take < UNITS_PER_DAY && entry.part === undefined) throw new RangeError("Partial leave needs a part of the day");
    if (leaveByDay.has(entry.day)) throw new RangeError("At most one leave entry per day");
    leaveByDay.set(entry.day, entry);
  }

  const { from: windowFrom, to: windowTo } = computationWindow(input.period);
  const days: DayResult[] = [];
  const problems: Problem[] = [];

  for (const facts of dayFacts(input, windowFrom, windowTo)) {
    const inPeriod = facts.day >= period.from && facts.day <= period.to;
    const required = requiredWork(facts);
    const own = inPeriod ? leaveByDay.get(facts.day) : undefined;
    const pieces = leavePieces(facts, own);
    const evaluation = evaluateLeave(required, pieces, inPeriod);
    const closure = isClosure(facts, required);
    days.push({ day: facts.day, inPeriod, facts, required, leave: pieces, evaluation, closure });

    if (inPeriod) {
      if (own && required.value === 0) problems.push({ code: "leaveWithoutRequiredWork", day: facts.day });
      if (own && required.value > 0 && evaluation.ownWorkOverlap === 0) problems.push({ code: "leaveOnFreeTime", day: facts.day });
      // Mandatory leave that lies wholly on time without work costs nothing; most days have none to look at.
      if (required.value > 0 && pieces.some((piece) => piece.kind === "mandatory")) {
        const off = mandatoryOffWork(required, pieces);
        if (off.ruleIds.length > 0 || off.sourceIds.length > 0) problems.push({ code: "mandatoryOnFreeTime", day: facts.day, ...off });
      }
      if (evaluation.ownCoveredByOtherPlan) {
        problems.push({ code: "leaveTakenInOtherPlan", day: facts.day, sourceIds: overlappingOtherPlanIds(required, pieces) });
      }
      if (required.conflictingRules.length > 0) {
        problems.push({ code: "conflictingForcedRules", day: facts.day, ruleIds: required.conflictingRules });
      }
      const uncovered = facts.sources.filter(
        (source) =>
          source.type === "needed" && ((source.part ?? "end") === "end" ? evaluation.freeEnd < source.take : evaluation.freeStart < source.take),
      );
      if (!evaluation.whole && uncovered.length > 0) {
        problems.push({ code: "uncoveredNeed", day: facts.day, sourceIds: [...new Set(uncovered.map((source) => source.sourceId))] });
      }
    }
  }
  for (const entry of input.leave) {
    if (entry.day < period.from || entry.day > period.to) problems.push({ code: "leaveOutsidePeriod", day: entry.day });
  }
  problems.sort((a, b) => a.day - b.day || PROBLEM_ORDER[a.code] - PROBLEM_ORDER[b.code]);

  const byYear = new Map<number, Units>();
  for (let year = ymdFromDay(period.from).year; year <= ymdFromDay(period.to).year; year++) byYear.set(year, 0);
  let planned = 0;
  for (const day of days) {
    if (!day.inPeriod) continue;
    planned += day.evaluation.cost;
    const year = ymdFromDay(day.day).year;
    byYear.set(year, (byYear.get(year) ?? 0) + day.evaluation.cost);
  }

  const stretchDays: StretchDay[] = days.map(({ day, evaluation: e, closure }) => ({
    day,
    whole: e.whole,
    freeStart: e.freeStart,
    freeEnd: e.freeEnd,
    costStart: e.costStart,
    costEnd: e.costEnd,
    closure,
  }));
  const stretches = findStretches(stretchDays).filter((s) => s.end.day >= period.from && s.start.day <= period.to);

  return {
    period,
    days,
    totals: {
      allowance: input.allowance,
      planned,
      remaining: input.allowance - planned,
      byYear: [...byYear].map(([year, units]) => ({ year, planned: units })),
    },
    stretches,
    problems,
  };
}
