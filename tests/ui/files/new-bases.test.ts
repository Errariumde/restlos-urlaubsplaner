// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { calendarYear, yearAndJanuary } from "../../../src/engine/counting/period.ts";
import { dayFromIso } from "../../../src/engine/days.ts";
import {
  laterWeekChange,
  nextAnswers,
  nextChoice,
  nextSetupOf,
  periodsOverlap,
  personalSetupOf,
  planName,
  ruleSetAnswers,
  ruleSetSteps,
  unitKind,
  weekOn,
} from "../../../src/ui/files/new-bases.ts";
import { NEW_STEPS, answersFor, setupOf } from "../../../src/ui/files/new-setup.ts";
import type { CountryMeta, RuleSetMeta } from "../../../src/ui/worker/protocol.ts";

const FULL = 480;
const HALF = 240;
const monToFri = { mon: FULL, tue: FULL, wed: FULL, thu: FULL, fri: FULL, sat: 0, sun: 0 };
const shortFriday = { ...monToFri, fri: HALF };

const de: CountryMeta = {
  id: "DE",
  nameKey: "country.DE",
  workWeek: monToFri,
  regions: [
    { id: "BY", nameKey: "region.BY" },
    { id: "BE", nameKey: "region.BE" },
  ],
  localRules: [
    { id: "augsburg", regions: ["BY"], nameKey: "a", explanationKey: "ae", sources: [] },
    { id: "berlin-day", regions: ["BE"], nameKey: "b", explanationKey: "be", sources: [] },
  ],
};
const today = { year: 2026, month: 9 };
const eves = { christmasEve: "x", newYearsEve: "y" };

const withState: RuleSetMeta = {
  name: { de: "Beispiel GmbH", en: "Example Ltd" },
  country: "DE",
  state: "BY",
  options: { assumption: true, augsburg: false },
  week: [
    { from: dayFromIso("2026-01-01"), required: monToFri },
    { from: dayFromIso("2027-07-01"), required: shortFriday },
  ],
  minUnit: HALF,
};
const withoutState: RuleSetMeta = { country: "DE", week: withState.week, minUnit: HALF };

describe("ruleSetSteps", () => {
  it("skips the place step for a rule set with a state", () => {
    expect(ruleSetSteps(withState)).toEqual(["workingTime", "periodAndAllowance"]);
    expect(ruleSetSteps(withoutState)).toEqual(NEW_STEPS);
  });
});

describe("weekOn", () => {
  it("takes the newest entry that has started, and the first entry before all", () => {
    expect(weekOn(withState.week, dayFromIso("2027-03-01"))).toEqual(monToFri);
    expect(weekOn(withState.week, dayFromIso("2027-08-01"))).toEqual(shortFriday);
    expect(weekOn(withState.week, dayFromIso("2020-01-01"))).toEqual(monToFri);
  });
});

describe("laterWeekChange", () => {
  it("is the first entry that starts inside the period after its first day", () => {
    expect(laterWeekChange(withState.week, calendarYear(2027))).toBe(dayFromIso("2027-07-01"));
    expect(laterWeekChange(withState.week, calendarYear(2026))).toBeUndefined();
  });
});

describe("ruleSetAnswers", () => {
  it("presets state, rules, smallest unit and the week on the period's first day", () => {
    const answers = ruleSetAnswers(withState, de, { year: 2026, month: 12 });
    expect(answers).toMatchObject({ state: "BY", options: { assumption: true, augsburg: false }, minUnit: HALF, week: monToFri, eves: false });
    expect(answers.period).toEqual({ kind: "calendarYear", year: 2027 });
    expect(ruleSetAnswers(withoutState, de, today).state).toBeUndefined();
  });
});

describe("unitKind", () => {
  it("names whole days, half days and every other unit", () => {
    expect(unitKind(FULL)).toBe("whole");
    expect(unitKind(HALF)).toBe("half");
    expect(unitKind(120)).toBe("other");
    expect(unitKind(15)).toBe("other");
  });
});

describe("personalSetupOf", () => {
  const answers = { ...ruleSetAnswers(withState, de, today), allowance: "30" };
  it("leaves the week out while it equals the preset, and gives all seven weights once changed", () => {
    const kept = personalSetupOf(answers, withState, de, monToFri);
    expect(kept).toEqual({ ok: true, setup: { range: calendarYear(2026), allowance: 30 * FULL } });
    const changed = personalSetupOf({ ...answers, week: { ...monToFri, wed: HALF } }, withState, de, monToFri);
    expect(changed).toEqual({
      ok: true,
      setup: { week: { ...monToFri, wed: HALF }, range: calendarYear(2026), allowance: 30 * FULL },
    });
  });
  it("keeps state and options out when the rule set has a state", () => {
    const result = personalSetupOf({ ...answers, state: "BE" }, withState, de, monToFri);
    expect(result.ok && "state" in result.setup).toBe(false);
    expect(result.ok && "options" in result.setup).toBe(false);
  });
  it("without a state in the rule set, asks for one and sends the applicable rules", () => {
    const open = { ...ruleSetAnswers(withoutState, de, today), allowance: "30" };
    expect(personalSetupOf(open, withoutState, de, monToFri)).toEqual({ ok: false, step: "place", error: "noState" });
    const result = personalSetupOf({ ...open, state: "BY", options: { augsburg: true, "berlin-day": true } }, withoutState, de, monToFri);
    expect(result).toEqual({ ok: true, setup: { range: calendarYear(2026), allowance: 30 * FULL, state: "BY", options: { augsburg: true } } });
  });
  it("without a state in the rule set and without regions in the country, sends no state and no rules", () => {
    const flat: CountryMeta = { ...de, regions: [], localRules: [] };
    const answers = { ...ruleSetAnswers(withoutState, flat, today), state: undefined, allowance: "30" };
    const result = personalSetupOf(answers, withoutState, flat, answers.week);
    expect(result).toMatchObject({ ok: true, setup: { options: {} } });
    expect(result.ok && "state" in result.setup).toBe(false);
  });

  it("reports the allowance errors of setupOf", () => {
    const bad = { ...answers, allowance: "27,555" };
    const mine = personalSetupOf(bad, withState, de, monToFri);
    const theirs = setupOf({ ...answersFor(de, today), state: "BY", allowance: "27,555" }, de, eves);
    expect(mine).toEqual({ ok: false, step: "periodAndAllowance", error: "allowanceDecimals" });
    expect(theirs).toEqual(mine);
  });
});

describe("nextChoice", () => {
  it("shifts a period by a year and keeps its kind", () => {
    expect(nextChoice(calendarYear(2026))).toEqual({ kind: "calendarYear", year: 2027 });
    expect(nextChoice(yearAndJanuary(2026))).toEqual({ kind: "yearAndJanuary", year: 2027 });
    const from = { year: 2026, month: 4 };
    const to = { year: 2027, month: 3 };
    expect(nextChoice({ from, to })).toEqual({ kind: "custom", from: { year: 2027, month: 4 }, to: { year: 2028, month: 3 } });
  });
  it("is undefined past the last year", () => {
    expect(nextChoice(calendarYear(9999))).toBeUndefined();
    // 9999 is past the year field's last year, 9998.
    expect(nextChoice(calendarYear(9998))).toBeUndefined();
    expect(nextChoice({ from: { year: 9997, month: 6 }, to: { year: 9998, month: 5 } })).toEqual({
      kind: "custom",
      from: { year: 9998, month: 6 },
      to: { year: 9999, month: 5 },
    });
    expect(nextChoice({ from: { year: 9998, month: 6 }, to: { year: 9999, month: 5 } })).toBeUndefined();
  });
});

describe("periodsOverlap", () => {
  it("tells shared months from none", () => {
    expect(periodsOverlap(yearAndJanuary(2026), calendarYear(2027))).toBe(true);
    expect(periodsOverlap(calendarYear(2026), calendarYear(2027))).toBe(false);
  });
  it("counts one shared month, and a period inside the other, both ways", () => {
    const spring = { from: { year: 2026, month: 1 }, to: { year: 2026, month: 6 } };
    const autumn = { from: { year: 2026, month: 6 }, to: { year: 2026, month: 12 } };
    expect(periodsOverlap(spring, autumn)).toBe(true);
    expect(periodsOverlap(autumn, spring)).toBe(true);
    const inside = { from: { year: 2026, month: 3 }, to: { year: 2026, month: 5 } };
    expect(periodsOverlap(calendarYear(2026), inside)).toBe(true);
    expect(periodsOverlap(inside, calendarYear(2026))).toBe(true);
  });
});

describe("nextAnswers and nextSetupOf", () => {
  it("presets the shifted period, no allowance, and include by overlap", () => {
    expect(nextAnswers(calendarYear(2026))).toEqual({ period: { kind: "calendarYear", year: 2027 }, allowance: "", include: false, includeTouched: false });
    expect(nextAnswers(yearAndJanuary(2026)).include).toBe(true);
    expect(nextAnswers(calendarYear(9999)).period).toEqual({ kind: "calendarYear", year: 9999 });
  });
  it("falls back to the plan's own period of the same kind past the last year", () => {
    const late = { from: { year: 9998, month: 6 }, to: { year: 9999, month: 5 } };
    expect(nextAnswers(late)).toEqual({ period: { kind: "custom", from: late.from, to: late.to }, allowance: "", include: true, includeTouched: false });
    expect(nextAnswers(yearAndJanuary(9998))).toEqual({ period: { kind: "yearAndJanuary", year: 9998 }, allowance: "", include: true, includeTouched: false });
  });
  it("builds the setup or names the first error", () => {
    const answers = { ...nextAnswers(calendarYear(2026)), allowance: "30", include: true };
    expect(nextSetupOf(answers, "Old")).toEqual({
      ok: true,
      setup: { range: calendarYear(2027), allowance: 30 * FULL, previousName: "Old" },
      include: true,
    });
    expect(nextSetupOf(answers, undefined)).toMatchObject({ ok: true, setup: { range: calendarYear(2027) } });
    expect(nextSetupOf({ ...answers, allowance: "x" }, undefined)).toEqual({ ok: false, error: "allowanceFormat" });
    expect(nextSetupOf({ ...answers, period: { kind: "custom", from: { year: 2027, month: 5 }, to: { year: 2027, month: 4 } } }, undefined)).toEqual({ ok: false, error: "order" });
  });
});

describe("planName", () => {
  it("prefers the contract name, then the file name, then the fallback", () => {
    expect(planName({ de: "Beispiel", en: "Example" }, "x.urlaub.json", "en", "Plan")).toBe("Example");
    expect(planName("Plain", undefined, "de", "Plan")).toBe("Plain");
    expect(planName(undefined, "Muster_2026.rev3.urlaub.json", "de", "Plan")).toBe("Muster_2026");
    expect(planName(undefined, "x.rev12.json", "de", "Plan")).toBe("x");
    expect(planName(undefined, undefined, "de", "Plan")).toBe("Plan");
  });
});
