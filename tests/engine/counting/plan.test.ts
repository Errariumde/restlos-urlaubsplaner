// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computePlan, periodBounds } from "../../../src/engine/counting/plan";
import type { PlanResult } from "../../../src/engine/counting/plan";
import type { Stretch } from "../../../src/engine/counting/stretches";
import type { DayRule, LeaveDay, Part, PlanInput, PlanPeriod, SourceDay } from "../../../src/engine/counting/types";
import { isoFromDay } from "../../../src/engine/days";
import { BAVARIA, baseInput, CHRISTMAS_EVE_RULES, d, FULL, FULL_TIME, HALF, fixed, once, span } from "./helpers";

const fmt = (s: Stretch) => `${isoFromDay(s.start.day)}@${s.start.offset} ${isoFromDay(s.end.day)}@${s.end.offset} ${s.cost}/${s.daysOff}`;
const listed = (result: PlanResult) => result.stretches.filter((s) => s.listed).map(fmt);
const dayOf = (result: PlanResult, iso: string) => {
  const found = result.days.find((x) => x.day === d(iso));
  if (!found) throw new Error(`no day ${iso}`);
  return found;
};
const leave = (iso: string, take = FULL, part?: Part): LeaveDay => ({ day: d(iso), take, ...(part && { part }) });
const need = (iso: string, take: number, part?: Part): SourceDay => ({ type: "needed", day: d(iso), sourceId: "kita", take, ...(part && { part }) });
const plan = (changes: Partial<PlanInput>) => computePlan(baseInput(changes));
const withRules = (...rules: DayRule[]) => ({ ...BAVARIA, rules });
const closureRule: DayRule = { id: "closure", match: { type: "range", from: fixed(12, 27), to: fixed(1, 4) }, validFrom: 2027, validUntil: 2027, mandatory: FULL };
const month = (year: number, m: number) => ({ year, month: m });

describe("computePlan: stretches from the design", () => {
  it("½ on Fri 7 May in the morning", () =>
    expect(listed(plan({ leave: [leave("2027-05-07", HALF, "start")] }))).toEqual(["2027-05-06@0 2027-05-07@240 240/720"]));
  it("½ on Fri 7 May in the afternoon", () =>
    expect(listed(plan({ leave: [leave("2027-05-07", HALF, "end")] }))).toEqual(["2027-05-07@240 2027-05-09@480 240/1200"]));
  it("Christmas with 24 and 31 December at most ½", () => {
    const christmas = ["2027-12-27", "2027-12-28", "2027-12-29", "2027-12-30"].map((x) => leave(x));
    const contract = withRules(...CHRISTMAS_EVE_RULES);
    // The afternoon of 31 December is free anyway: leave there costs nothing and frees none of the morning's work.
    expect(listed(plan({ contract, leave: [...christmas, leave("2027-12-31", HALF, "end")] }))).toEqual(["2027-12-24@240 2027-12-30@480 1920/3120"]);
    // The mornings free the whole days.
    expect(listed(plan({ contract, leave: [...christmas, leave("2027-12-31", HALF, "start")] }))).toEqual(["2027-12-24@240 2028-01-02@480 2160/4560"]);
    expect(listed(plan({ contract, leave: [leave("2027-12-24", HALF, "start"), ...christmas, leave("2027-12-31", HALF, "start")] })))
      .toEqual(["2027-12-24@0 2028-01-02@480 2400/4800"]);
  });
  it("the maintainer's example: own ½ in the morning, mandatory ½ in the afternoon", () => {
    const contract = withRules({ id: "closes-at-noon", match: fixed(12, 24), mandatory: HALF });
    const morning = plan({ contract, leave: [leave("2027-12-24", HALF, "start")] });
    expect(listed(morning)).toEqual(["2027-12-24@0 2027-12-26@480 480/1440"]);
    expect([dayOf(morning, "2027-12-24").evaluation.ownCost, dayOf(morning, "2027-12-24").evaluation.mandatoryCost]).toEqual([240, 240]);
    expect(dayOf(morning, "2027-12-24").evaluation.charged).toEqual([{ from: 0, to: 240, kind: "leave" }, { from: 240, to: 480, kind: "mandatory" }]);
    expect(listed(plan({ contract, leave: [leave("2027-12-24", HALF, "end")] }))).toEqual(["2027-12-24@240 2027-12-26@480 240/1200"]);
  });
  it("lists a standalone paid closure with cost 0", () => {
    const sources: SourceDay[] = span("2027-12-27", "2027-12-30").map((x) => ({ type: "paidClosure", day: d(x), sourceId: "closure" }));
    expect(listed(plan({ sources }))).toEqual(["2027-12-25@0 2027-12-30@480 0/2880"]);
  });
  it("lists a closure made by a rule requiring no work", () => {
    const closure: DayRule = { id: "closure", match: { type: "range", from: once("2027-12-27"), to: once("2027-12-30") }, requiredAtMost: 0 };
    const result = plan({ contract: withRules(closure) });
    expect(listed(result)).toEqual(["2027-12-25@0 2027-12-30@480 0/2880"]);
    expect(result.totals.planned).toBe(0);
  });
  it("doesn't treat a rule on a day without work as a closure", () => {
    const result = plan({ contract: withRules({ id: "sat", match: once("2027-06-12"), requiredAtMost: 0 }) });
    expect([listed(result), dayOf(result, "2027-06-12").closure]).toEqual([[], false]);
  });
  it("lists each other plan once in a leaveTakenInOtherPlan problem", () => {
    const sources: SourceDay[] = [
      { type: "otherPlan", day: d("2027-05-05"), sourceId: "p", from: 0, to: FULL, kind: "leave" },
      { type: "otherPlan", day: d("2027-05-05"), sourceId: "p", from: 0, to: FULL, kind: "leave" },
    ];
    expect(plan({ sources, leave: [leave("2027-05-05")] }).problems).toEqual([{ code: "leaveTakenInOtherPlan", day: d("2027-05-05"), sourceIds: ["p"] }]);
  });
  it("names only the other plans that overlap the own leave", () => {
    const sources: SourceDay[] = [
      { type: "otherPlan", day: d("2027-05-05"), sourceId: "morning", from: 0, to: HALF, kind: "leave" },
      { type: "otherPlan", day: d("2027-05-05"), sourceId: "evening", from: HALF, to: FULL, kind: "leave" },
    ];
    expect(plan({ sources, leave: [leave("2027-05-05", HALF, "end")] }).problems).toEqual([{ code: "leaveTakenInOtherPlan", day: d("2027-05-05"), sourceIds: ["evening"] }]);
  });
  it("doesn't list ordinary weekends and holidays", () => expect(listed(plan({}))).toEqual([]));
  // a period that starts inside a stretch still sees the whole stretch
  it("reaches back before a period that starts inside a stretch and counts only the cost inside it", () => {
    const result = plan({ contract: withRules(closureRule), period: { from: month(2028, 1), to: month(2028, 12) } });
    expect(listed(result)).toEqual(["2027-12-25@0 2028-01-04@480 960/5280"]);
    expect(result.totals.planned).toBe(960);
  });
});

describe("computePlan: totals and plans that share a month", () => {
  it("charges a closure over New Year once across two plans", () => {
    const plan2027 = plan({ contract: withRules(closureRule), period: { from: month(2027, 1), to: month(2028, 1) } });
    expect(plan2027.totals.byYear).toEqual([{ year: 2027, planned: 2400 }, { year: 2028, planned: 960 }]);
    const otherPlan: SourceDay[] = ["2028-01-03", "2028-01-04"].map((x) => ({ type: "otherPlan", day: d(x), sourceId: "plan-2027", from: 0, to: FULL, kind: "leave" }));
    const plan2028 = plan({ contract: withRules(closureRule), period: { from: month(2028, 1), to: month(2029, 1) }, sources: otherPlan });
    expect(plan2028.totals.planned).toBe(0);
    const again = plan({ contract: withRules(closureRule), period: { from: month(2028, 1), to: month(2029, 1) }, sources: otherPlan, leave: [leave("2028-01-03")] });
    expect(again.totals.planned).toBe(480);
    expect(again.problems).toEqual([{ code: "leaveTakenInOtherPlan", day: d("2028-01-03"), sourceIds: ["plan-2027"] }]);
  });
  it("never counts leave from another plan and shows it on the day", () => {
    const sources: SourceDay[] = span("2027-06-01", "2027-06-03").map((x) => ({ type: "otherPlan", day: d(x), sourceId: "p", from: 0, to: FULL, kind: "leave" }));
    const result = plan({ sources });
    expect(result.totals.planned).toBe(0);
    expect(dayOf(result, "2027-06-02").facts.sources.map((s) => s.sourceId)).toEqual(["p"]);
    expect(listed(result)).toEqual([]);
  });
  it("goes below zero without blocking", () =>
    expect(plan({ allowance: FULL, leave: [leave("2027-05-05"), leave("2027-05-07")] }).totals).toMatchObject({ planned: 960, remaining: -480 }));
});

describe("computePlan: problems", () => {
  it("reports leave outside the period and leave on a day without required work", () => {
    const result = plan({ leave: [leave("2027-05-09"), leave("2028-02-01")] });
    expect(result.problems).toEqual([{ code: "leaveWithoutRequiredWork", day: d("2027-05-09") }, { code: "leaveOutsidePeriod", day: d("2028-02-01") }]);
    expect(result.totals.planned).toBe(0);
  });
  it("reports own leave on the free afternoon of 24 December", () => {
    const result = plan({ contract: withRules(...CHRISTMAS_EVE_RULES), leave: [leave("2027-12-24", HALF, "end")] });
    expect(result.problems).toEqual([{ code: "leaveOnFreeTime", day: d("2027-12-24") }]);
    expect(dayOf(result, "2027-12-24").evaluation.ownCost).toBe(0);
    expect(dayOf(result, "2027-12-24").evaluation.remaining).toBe(HALF);
  });
  it("reports a half day a later work-week entry puts on free time", () => {
    const week = [
      { from: d("2020-01-01"), required: FULL_TIME },
      { from: d("2027-05-03"), required: { ...FULL_TIME, fri: HALF } },
    ];
    const result = plan({ contract: { ...BAVARIA, week }, leave: [leave("2027-05-07", HALF, "end")] });
    expect(result.problems).toEqual([{ code: "leaveOnFreeTime", day: d("2027-05-07") }]);
    expect(dayOf(result, "2027-05-07").evaluation.ownCost).toBe(0);
  });
  it("keeps leave on a day off as its own problem", () => {
    const codes = plan({ leave: [leave("2027-05-08")] }).problems.map((p) => p.code);
    expect(codes).toEqual(["leaveWithoutRequiredWork"]);
  });
  it("gives no leaveOnFreeTime for leave that overlaps the work", () => {
    const contract = withRules(...CHRISTMAS_EVE_RULES);
    expect(plan({ contract, leave: [leave("2027-12-24")] }).problems).toEqual([]);
    expect(plan({ contract, leave: [leave("2027-12-24", HALF, "start")] }).problems).toEqual([]);
  });
  it("leave on free time changes neither stretches nor time off needed", () => {
    const contract = withRules(...CHRISTMAS_EVE_RULES);
    const sources = [need("2027-12-24", HALF, "end")];
    const without = plan({ contract, sources });
    const withLeave = plan({ contract, sources, leave: [leave("2027-12-24", HALF, "end")] });
    expect(without.problems).toEqual([]);
    expect(withLeave.problems.map((p) => p.code)).toEqual(["leaveOnFreeTime"]);
    const starting = (r: PlanResult) => r.stretches.find((s) => s.start.day === d("2027-12-24") && s.start.offset === HALF);
    expect(starting(without)).toBeDefined();
    expect(starting(withLeave)).toEqual(starting(without));
  });
  it("charges nothing for 24 and 31 December on a Sunday", () => {
    const result = plan({ contract: withRules(...CHRISTMAS_EVE_RULES), period: { from: month(2028, 1), to: month(2028, 12) }, leave: [leave("2028-12-24"), leave("2028-12-31")] });
    expect([result.totals.planned, result.problems.map((p) => p.code)]).toEqual([0, ["leaveWithoutRequiredWork", "leaveWithoutRequiredWork"]]);
  });
  it("reports conflicting forced rules", () =>
    expect(plan({ contract: withRules({ id: "a", match: once("2027-03-13"), requiredExactly: HALF }, { id: "b", match: once("2027-03-13"), requiredExactly: FULL }) }).problems)
      .toEqual([{ code: "conflictingForcedRules", day: d("2027-03-13"), ruleIds: ["a", "b"] }]));
  it("reports several problems on one day in order", () =>
    expect(
      plan({
        contract: withRules({ id: "a", match: once("2027-03-13"), requiredExactly: HALF }, { id: "b", match: once("2027-03-13"), requiredExactly: FULL }),
        leave: [leave("2027-03-13")],
        sources: [{ type: "otherPlan", day: d("2027-03-13"), sourceId: "p", from: 0, to: FULL, kind: "leave" }],
      }).problems,
    ).toEqual([
      { code: "leaveTakenInOtherPlan", day: d("2027-03-13"), sourceIds: ["p"] },
      { code: "conflictingForcedRules", day: d("2027-03-13"), ruleIds: ["a", "b"] },
    ]));
  it.each([
    [{ leave: [{ day: d("2027-05-05"), take: 481 }] }], [{ allowance: 1.5 }],
  ] as [Partial<PlanInput>][])("rejects out-of-range units %#", (changes) => expect(() => plan(changes)).toThrow(RangeError));
  // Each bad value sits where the period would otherwise be in order, so only the month or year check can reject it.
  it.each([
    ["month 0", { from: month(2027, 0), to: month(2027, 12) }],
    ["month 13", { from: month(2027, 1), to: month(2027, 13) }],
    ["year 1582", { from: month(1582, 1), to: month(2027, 12) }],
    ["year 10000", { from: month(2027, 1), to: month(10000, 1) }],
  ] as [string, PlanPeriod][])("periodBounds rejects %s", (_, period) => expect(() => periodBounds(period)).toThrow(RangeError));
  it.each([
    [{ leave: [leave("2027-05-05"), leave("2027-05-05")] }], [{ leave: [{ day: d("2027-05-05"), take: 0 }] }],
    [{ leave: [{ day: d("2027-05-05"), take: HALF }] }], [{ allowance: -1 }], [{ period: { from: month(2027, 5), to: month(2027, 4) } }],
  ] as [Partial<PlanInput>][])("rejects invalid input %#", (changes) => expect(() => plan(changes)).toThrow(RangeError));
});

describe("computePlan: required work with its free time at the start", () => {
  // Wednesday 12 May 2027 with ½ of work in the afternoon, from an override or from an entry of a holiday calendar.
  const iso = "2027-05-12";
  const layers: [string, Partial<PlanInput>][] = [
    ["an override", { overrides: [{ day: d(iso), required: HALF, part: "start" }] }],
    ["a holiday calendar", { sources: [{ type: "holiday", day: d(iso), sourceId: "school", required: HALF, part: "start" }] }],
  ];
  const costAndRemaining = (result: PlanResult) => [dayOf(result, iso).evaluation.ownCost, dayOf(result, iso).evaluation.remaining];
  it.each(layers)("charges nothing for leave on the free morning and reports it, from %s", (_, changes) => {
    const result = plan({ ...changes, leave: [leave(iso, HALF, "start")] });
    expect(result.problems).toEqual([{ code: "leaveOnFreeTime", day: d(iso) }]);
    expect(costAndRemaining(result)).toEqual([0, HALF]);
  });
  it.each(layers)("charges ½ for the afternoon or a full day, which free the day, from %s", (_, changes) => {
    for (const booked of [leave(iso, HALF, "end"), leave(iso)]) {
      const result = plan({ ...changes, leave: [booked] });
      expect(result.problems).toEqual([]);
      expect(costAndRemaining(result)).toEqual([HALF, 0]);
    }
  });
});

describe("computePlan: limits", () => {
  // the day window is clamped to the supported years
  it("works at the limits of the supported years", () => {
    expect(isoFromDay(plan({ period: { from: month(9999, 1), to: month(9999, 12) } }).days.at(-1)?.day ?? 0)).toBe("9999-12-31");
    expect(isoFromDay(plan({ period: { from: month(1583, 1), to: month(1583, 12) } }).days[0]?.day ?? 0)).toBe("1583-01-01");
  });
  it("keeps the costs of all stretches equal to planned", () => {
    // Takes in multiples of 1/32, and in any multiple of 1/480.
    const take = fc.oneof(fc.integer({ min: 1, max: 32 }).map((k) => k * 15), fc.integer({ min: 1, max: 480 }));
    const leaveDays = fc.uniqueArray(fc.integer({ min: 0, max: 58 }), { maxLength: 15 }).chain((offsets) =>
      fc.tuple(...offsets.map((o) => fc.tuple(take, fc.constantFrom<Part>("start", "end")).map(([t, p]) => ({ day: d("2027-01-01") + o, take: t, part: p })))));
    const mandatoryTake = fc.oneof(fc.constant(HALF), fc.integer({ min: 1, max: 480 }));
    const mandatoryDays = fc.uniqueArray(fc.integer({ min: 0, max: 58 }), { maxLength: 6 }).chain((offsets) =>
      fc.tuple(...offsets.map((o) => mandatoryTake.map((t): SourceDay => ({ type: "mandatory", day: d("2027-01-01") + o, sourceId: "m", take: t, part: "end" })))));
    fc.assert(fc.property(leaveDays, mandatoryDays, (leaveList, sources) => {
      const result = plan({ period: { from: month(2027, 1), to: month(2027, 2) }, leave: leaveList, sources });
      expect(result.stretches.reduce((sum, s) => sum + s.cost, 0)).toBe(result.totals.planned);
    }), { numRuns: 50 });
  });
});

describe("time off needed", () => {
  const tue = "2027-05-04"; // a working Tuesday
  it("is covered by own leave at the same part", () =>
    expect(plan({ sources: [need(tue, HALF, "end")], leave: [leave(tue, HALF, "end")] }).problems).toEqual([]));
  it("is covered by a public holiday", () =>
    expect(plan({ sources: [need("2027-05-06", FULL)] }).problems).toEqual([])); // Ascension Day
  it("is covered by a half work-week day", () => {
    const halfTuesday = { ...BAVARIA, week: [{ from: d("2020-01-01"), required: { ...FULL_TIME, tue: HALF } }] };
    expect(plan({ contract: halfTuesday, sources: [need(tue, HALF, "end")] }).problems).toEqual([]);
  });
  it("is covered by leave from another plan", () =>
    expect(plan({ sources: [need(tue, HALF, "end"), { type: "otherPlan", day: d(tue), sourceId: "p", from: 240, to: 480, kind: "leave" }] }).problems).toEqual([]));
  it("is reported when the other half is free", () =>
    expect(plan({ sources: [need(tue, HALF, "end")], leave: [leave(tue, HALF, "start")] }).problems).toEqual([{ code: "uncoveredNeed", day: d(tue), sourceIds: ["kita"] }]));
  it("never costs anything", () => {
    const withNeed = plan({ sources: [need(tue, FULL)] });
    expect(withNeed.totals).toEqual(plan({}).totals);
    expect(withNeed.problems).toEqual([{ code: "uncoveredNeed", day: d(tue), sourceIds: ["kita"] }]);
  });
  it("is not reported outside the period", () =>
    expect(plan({ sources: [need("2026-12-15", FULL)] }).problems).toEqual([]));
});

describe("computePlan: mandatory leave on time without work", () => {
  const pair: DayRule[] = [
    { id: "christmas-eve", match: fixed(12, 24), requiredAtMost: HALF },
    { id: "christmas-eve-noon", match: fixed(12, 24), mandatory: HALF },
  ];
  const [shortDay, noon] = pair as [DayRule, DayRule];
  const day = d("2027-12-24");
  const expected = [{ code: "mandatoryOnFreeTime", day, ruleIds: ["christmas-eve-noon"], sourceIds: [] }];
  it("reports the rule pair of 24 December without part", () => {
    // 24 December 2026 lies in the computation window but not in the period: it isn't reported.
    const result = plan({ contract: withRules(...pair) });
    expect(result.problems).toEqual(expected);
    expect(dayOf(result, "2027-12-24").evaluation.mandatoryCost).toBe(0);
    expect(dayOf(result, "2027-12-24").evaluation.remaining).toBe(240);
  });
  it("reports it with an explicit part end, and not with part start", () => {
    expect(plan({ contract: withRules(shortDay, { ...noon, part: "end" }) }).problems).toEqual(expected);
    const start = plan({ contract: withRules(shortDay, { ...noon, part: "start" }) });
    expect(start.problems).toEqual([]);
    expect(dayOf(start, "2027-12-24").evaluation.mandatoryCost).toBe(240);
  });
  it("reports mandatory leave from a calendar source", () => {
    const sources: SourceDay[] = [{ type: "mandatory", day, sourceId: "closure-days", take: HALF }];
    expect(plan({ contract: withRules(shortDay), sources }).problems).toEqual([
      { code: "mandatoryOnFreeTime", day, ruleIds: [], sourceIds: ["closure-days"] },
    ]);
  });
  it("doesn't report a closure across a holiday", () => {
    const bridge: DayRule = { id: "bridge", match: { type: "range", from: once("2027-05-06"), to: once("2027-05-07") }, mandatory: FULL };
    const result = plan({ contract: withRules(bridge) });
    expect(result.problems.filter((p) => p.code === "mandatoryOnFreeTime")).toEqual([]);
    expect(dayOf(result, "2027-05-06").required.value).toBe(0);
  });
  it("doesn't report mandatory leave on work another plan's leave covers", () => {
    const sources: SourceDay[] = [{ type: "otherPlan", day: d("2027-03-10"), sourceId: "p", from: 240, to: 480, kind: "leave" }];
    const result = plan({ contract: withRules({ id: "noon", match: once("2027-03-10"), mandatory: HALF }), sources });
    expect(result.problems).toEqual([]);
    expect(dayOf(result, "2027-03-10").evaluation.mandatoryCost).toBe(0);
  });
  it("reports it on a day that a requiredExactly rule forces to ½", () => {
    const contract = withRules({ id: "forced-half", match: fixed(12, 24), requiredExactly: HALF }, { ...noon, part: "end" });
    const result = plan({ contract });
    expect(result.problems).toEqual(expected);
    expect(dayOf(result, "2027-12-24").evaluation.mandatoryCost).toBe(0);
  });
  it("reports it on a day whose required work a manual change sets to ½", () => {
    const result = plan({ contract: withRules(noon), overrides: [{ day, required: HALF }] });
    expect(result.problems).toEqual(expected);
    expect(dayOf(result, "2027-12-24").evaluation.remaining).toBe(240);
  });
  it("names only the mandatory leave that misses the work", () => {
    const contract = withRules(shortDay, { id: "late", match: fixed(12, 24), mandatory: 120 }, { id: "early", match: fixed(12, 24), mandatory: 120, part: "start" });
    expect(plan({ contract, leave: [leave("2027-12-24", HALF, "end")] }).problems).toEqual([
      { code: "leaveOnFreeTime", day },
      { code: "mandatoryOnFreeTime", day, ruleIds: ["late"], sourceIds: [] },
    ]);
  });
});
