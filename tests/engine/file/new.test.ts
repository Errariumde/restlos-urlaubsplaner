// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computationWindow, computePlan } from "../../../src/engine/counting/plan";
import { calendarYear, shiftedByYear } from "../../../src/engine/counting/period";
import { dayFromIso, isoFromDay } from "../../../src/engine/days";
import { LIMITS } from "../../../src/engine/file/limits";
import { expandSources, planInput } from "../../../src/engine/file/model";
import {
  BuildError,
  EVE_RULE_IDS,
  newPlanFile,
  nextPlanFile,
  planFromRuleSet,
  type NewSetup,
  type NextSetup,
  type PersonalSetup,
  type PreviousPlan,
} from "../../../src/engine/file/new";
import type { BuildFailure } from "../../../src/engine/file/new";
import { importOtherPlan } from "../../../src/engine/file/other-plan";
import { readFile } from "../../../src/engine/file/read";
import { SEVERITY } from "../../../src/engine/file/severity";
import type { FileSource, PlanFile, RuleSetFile } from "../../../src/engine/file/types";
import { writeFile } from "../../../src/engine/file/write";

const d = dayFromIso;
const FULL = 480;
const HALF = 240;

const SETUP: NewSetup = {
  country: "DE",
  state: "BY",
  options: { assumption: true },
  week: { mon: FULL, tue: FULL, wed: FULL, thu: FULL, fri: FULL, sat: 0, sun: 0 },
  minUnit: HALF,
  range: calendarYear(2027),
  allowance: 30 * FULL,
};

const EVES = {
  christmasEve: { de: "Heiligabend", en: "Christmas Eve" },
  newYearsEve: { de: "Silvester", en: "New Year's Eve" },
};

/** The reason of the BuildError that `build` throws; fails the test when it throws something else or nothing. */
function reasonOf(build: () => unknown): BuildFailure {
  try {
    build();
  } catch (error) {
    expect(error).toBeInstanceOf(BuildError);
    expect(error).toBeInstanceOf(RangeError);
    return (error as BuildError).reason;
  }
  throw new Error("Nothing was thrown");
}

/** Writes and reads `file` back; expects no report entry and the same text on a second write. */
function roundTrip(file: PlanFile): PlanFile {
  const text = writeFile(file);
  const read = readFile(text);
  if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.refusal)}`);
  expect(read.report).toEqual([]);
  expect(read.file.kind).toBe("plan");
  expect(writeFile(read.file)).toBe(text);
  return read.file as PlanFile;
}

describe("newPlanFile", () => {
  it("an Empty plan reads back without a report entry", () => {
    const file = newPlanFile(SETUP, "plan-1");
    roundTrip(file);
    expect(file.id).toBe("plan-1");
    expect(file.revision).toBe(1);
    expect(file.kind).toBe("plan");
    expect(file.contract.region).toEqual({ country: "DE", state: "BY", options: { assumption: true } });
    expect(file.contract.minUnit).toBe(HALF);
    expect(file.contract.week).toEqual([{ from: d("2027-01-01"), required: SETUP.week }]);
    expect(file.contract.rules).toEqual([]);
    expect(file.sources).toEqual([]);
    expect(file.templates).toEqual([]);
    expect(file.theme).toBeNull();
    expect(file.plan).toEqual({ range: calendarYear(2027), allowance: 30 * FULL, days: [], overrides: [], notes: [] });
  });

  it("starts the week on the first day of the period", () => {
    const range = { from: { year: 2027, month: 9 }, to: { year: 2028, month: 8 } };
    const file = newPlanFile({ ...SETUP, range }, "plan-1");
    roundTrip(file);
    expect(file.contract.week).toEqual([{ from: d("2027-09-01"), required: SETUP.week }]);
  });

  it("options holds only the chosen local rules", () => {
    const chosen = newPlanFile({ ...SETUP, options: { assumption: true, augsburg: false } }, "plan-1");
    roundTrip(chosen);
    expect(chosen.contract.region).toEqual({ country: "DE", state: "BY", options: { assumption: true } });

    const none = newPlanFile({ ...SETUP, options: {} }, "plan-1");
    roundTrip(none);
    expect(none.contract.region).toEqual({ country: "DE", state: "BY" });
  });

  it("the eves add two rules at most half a day with the free time at the end", () => {
    const file = newPlanFile({ ...SETUP, eves: EVES }, "plan-1");
    expect(file.contract.rules).toEqual([
      { id: "christmas-eve", match: { type: "fixed", month: 12, day: 24 }, requiredAtMost: HALF, part: "end", label: EVES.christmasEve },
      { id: "new-years-eve", match: { type: "fixed", month: 12, day: 31 }, requiredAtMost: HALF, part: "end", label: EVES.newYearsEve },
    ]);
    expect(file.contract.rules.map((rule) => rule.id)).toEqual([...EVE_RULE_IDS]);
    roundTrip(file);

    const result = computePlan(planInput(file));
    const required = (iso: string) => result.days.find((day) => day.day === d(iso))?.required.value;
    expect(required("2027-12-24")).toBe(HALF);
    expect(required("2027-12-31")).toBe(HALF);
    expect(required("2027-12-23")).toBe(FULL);
  });

  it("minUnit and allowance round-trip at their edges", () => {
    for (const minUnit of [FULL, HALF]) {
      expect(roundTrip(newPlanFile({ ...SETUP, minUnit }, "plan-1")).contract.minUnit).toBe(minUnit);
    }
    for (const allowance of [0, 400 * FULL]) {
      expect(roundTrip(newPlanFile({ ...SETUP, allowance }, "plan-1")).plan.allowance).toBe(allowance);
    }
  });

  it("an invalid setup throws instead of building a file the reader refuses", () => {
    const thirtySevenMonths = { from: { year: 2027, month: 1 }, to: { year: 2030, month: 1 } };
    const invalid: NewSetup[] = [
      { ...SETUP, country: "XX" },
      { ...SETUP, state: "ZZ" },
      { ...SETUP, options: { corpusChristi: true } },
      { ...SETUP, range: thirtySevenMonths },
      { ...SETUP, minUnit: 7 },
    ];
    for (const setup of invalid) expect(reasonOf(() => newPlanFile(setup, "plan-1"))).toBe("setup");
  });

  it("a local rule whose value isn't a boolean throws, and a state is required where the country has states", () => {
    const notBoolean = { ...SETUP, options: { assumption: "yes" } } as unknown as NewSetup;
    expect(reasonOf(() => newPlanFile(notBoolean, "plan-1"))).toBe("setup");
    const { state, ...stateless } = SETUP;
    expect(state).toBe("BY");
    expect(reasonOf(() => newPlanFile(stateless, "plan-1"))).toBe("setup");
    expect(reasonOf(() => newPlanFile({ ...SETUP, state: undefined }, "plan-1"))).toBe("setup");
  });

  it("refuses the other values the reader would drop", () => {
    const backwards = { from: { year: 2027, month: 2 }, to: { year: 2027, month: 1 } };
    const invalid: NewSetup[] = [
      { ...SETUP, options: { toString: true } },
      { ...SETUP, range: backwards },
      { ...SETUP, minUnit: 0 },
      { ...SETUP, minUnit: 960 },
      { ...SETUP, allowance: -1 },
      { ...SETUP, allowance: 0.5 },
      { ...SETUP, allowance: 10_001 * FULL },
      { ...SETUP, week: { ...SETUP.week, mon: 481 } },
      { ...SETUP, week: { ...SETUP.week, sat: -1 } },
    ];
    for (const setup of invalid) expect(reasonOf(() => newPlanFile(setup, "plan-1"))).toBe("setup");
    expect(reasonOf(() => newPlanFile(SETUP, ""))).toBe("setup");
  });
});

/** The model `readFile` gives of an example rule set; expects no report entry. */
function exampleRuleSet(name: string): RuleSetFile {
  const read = readFile(readFileSync(`examples/rules/${name}.regeln.json`, "utf8"));
  if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.refusal)}`);
  expect(read.report).toEqual([]);
  if (read.file.kind !== "ruleSet") throw new Error("not a rule set");
  return read.file;
}

const PERSONAL: PersonalSetup = { range: calendarYear(2027), allowance: 30 * FULL };

/** `value` without its `origin`. */
function withoutOrigin<T extends { readonly origin?: string }>(value: T): Omit<T, "origin"> {
  const { origin, ...rest } = value;
  void origin;
  return rest;
}

describe("planFromRuleSet", () => {
  it("the plan takes the rule set's contract, sources, templates and theme, each with its origin", () => {
    // The example has no sources, templates or theme of its own; one of each shows that they are taken too.
    const ruleSet: RuleSetFile = {
      ...exampleRuleSet("beispiel-gmbh"),
      sources: [
        {
          id: "closure",
          name: { de: "Betriebsruhe", en: "Closure" },
          type: "mandatory",
          color: { slot: "accent-1" },
          visible: true,
          entries: [{ date: d("2027-12-28"), take: FULL }],
        },
      ],
      templates: [{ id: "t1", name: { de: "Kalender", en: "Calendar" }, api: 1, typst: ">=0.13", typ: "#let x = 1" }],
      theme: { accent: "#123456" },
    };
    const file = planFromRuleSet(ruleSet, PERSONAL, "plan-1");
    roundTrip(file);
    expect(file.kind).toBe("plan");
    expect(file.id).toBe("plan-1");
    expect(file.revision).toBe(1);
    expect(file.contract.rules.length).toBeGreaterThan(0);
    expect(file.sources.length).toBeGreaterThan(0);
    for (const item of [...file.contract.rules, ...file.sources, ...file.templates]) expect(item.origin).toBe(ruleSet.id);
    expect(file.ruleSet).toEqual({ id: ruleSet.id, name: ruleSet.contract.name, revision: ruleSet.revision });
    // Only the local rules set to true are kept; a rule set to false counts as not chosen.
    expect(ruleSet.contract.region).toEqual({ country: "DE", state: "BY", options: { assumption: true, augsburg: false } });
    expect(file.contract.region).toEqual({ country: "DE", state: "BY", options: { assumption: true } });
    expect(file.contract.minUnit).toBe(ruleSet.contract.minUnit);
    expect(file.contract.references).toEqual(ruleSet.contract.references);
    expect(file.contract.name).toEqual(ruleSet.contract.name);
    expect(file.contract.description).toEqual(ruleSet.contract.description);
    expect(file.contract.rules.map(withoutOrigin)).toEqual(ruleSet.contract.rules);
    expect(file.sources.map(withoutOrigin)).toEqual(ruleSet.sources);
    expect(file.templates.map(withoutOrigin)).toEqual(ruleSet.templates);
    expect(file.theme).toEqual(ruleSet.theme);
    expect(file.plan).toEqual({ range: calendarYear(2027), allowance: 30 * FULL, days: [], overrides: [], notes: [] });
  });

  it("without a week, the rule set's week entries stay; with one, a single entry from the period's first day replaces them", () => {
    const ruleSet = exampleRuleSet("beispiel-gmbh");
    const kept = planFromRuleSet(ruleSet, PERSONAL, "plan-1");
    roundTrip(kept);
    expect(kept.contract.week).toEqual(ruleSet.contract.week);

    const week = { mon: FULL, tue: FULL, wed: HALF, thu: FULL, fri: 0, sat: 0, sun: 0 };
    const range = { from: { year: 2027, month: 9 }, to: { year: 2028, month: 8 } };
    const own = planFromRuleSet(ruleSet, { ...PERSONAL, range, week }, "plan-1");
    roundTrip(own);
    expect(own.contract.week).toEqual([{ from: d("2027-09-01"), required: week }]);

    expect(() => planFromRuleSet(ruleSet, { ...PERSONAL, week: { ...week, mon: 481 } }, "plan-1")).toThrow(RangeError);
  });

  it("planFromRuleSet with a week and an invalid month fails with the reason setup", () => {
    const ruleSet = exampleRuleSet("beispiel-gmbh");
    const week = { mon: FULL, tue: FULL, wed: FULL, thu: FULL, fri: FULL, sat: 0, sun: 0 };
    const range = { from: { year: 2027, month: 13 }, to: { year: 2027, month: 12 } };
    expect(reasonOf(() => planFromRuleSet(ruleSet, { ...PERSONAL, range, week }, "plan-1"))).toBe("setup");
  });

  it("a rule set without a state takes the setup's state and local rules", () => {
    const ruleSet = exampleRuleSet("bauhauptgewerbe");
    expect(ruleSet.contract.region.state).toBeUndefined();

    const file = planFromRuleSet(ruleSet, { ...PERSONAL, state: "NW" }, "plan-1");
    roundTrip(file);
    expect(file.contract.region).toEqual({ country: "DE", state: "NW" });

    const withRule = planFromRuleSet(ruleSet, { ...PERSONAL, state: "SN", options: { corpusChristi: true } }, "plan-1");
    roundTrip(withRule);
    expect(withRule.contract.region).toEqual({ country: "DE", state: "SN", options: { corpusChristi: true } });

    expect(reasonOf(() => planFromRuleSet(ruleSet, PERSONAL, "plan-1"))).toBe("setup");
    expect(reasonOf(() => planFromRuleSet(ruleSet, { ...PERSONAL, state: "NW", options: { corpusChristi: true } }, "plan-1"))).toBe("setup");
  });

  it("a rule set without a name names the reference by its id", () => {
    const example = exampleRuleSet("beispiel-gmbh");
    const { name, ...contract } = example.contract;
    expect(name).toBeDefined();
    const ruleSet: RuleSetFile = { ...example, contract };
    const file = planFromRuleSet(ruleSet, PERSONAL, "plan-1");
    roundTrip(file);
    expect(file.ruleSet).toEqual({ id: ruleSet.id, name: ruleSet.id, revision: ruleSet.revision });
  });

  it("rule set sources over the limit of source days in the period throw", () => {
    // 45 times every day of 2027 to 2031: within the limit in the window of 2027, over it in that of 2027 to 2029.
    const years = cover(d("2027-01-01"), d("2031-12-31"));
    const ruleSet: RuleSetFile = { ...exampleRuleSet("beispiel-gmbh"), sources: [bigSource(Array.from({ length: 45 }, () => years).flat())] };
    const threeYears = { from: { year: 2027, month: 1 }, to: { year: 2029, month: 12 } };
    const days = (period: typeof threeYears) => {
      const window = computationWindow(period);
      return expandSources(ruleSet.sources, window.from, window.to, Infinity)?.length ?? 0;
    };
    expect(days(PERSONAL.range)).toBeLessThanOrEqual(LIMITS.sourceDays);
    expect(days(threeYears)).toBeGreaterThan(LIMITS.sourceDays);
    roundTrip(planFromRuleSet(ruleSet, PERSONAL, "plan-1"));
    expect(() => planFromRuleSet(ruleSet, { ...PERSONAL, range: threeYears }, "plan-1")).toThrow(
      "The rule set's sources have too many days for this period",
    );
    expect(reasonOf(() => planFromRuleSet(ruleSet, { ...PERSONAL, range: threeYears }, "plan-1"))).toBe("sourceDays");
  });

  it("an invalid setup throws instead of building a file the reader refuses", () => {
    const ruleSet = exampleRuleSet("beispiel-gmbh");
    const thirtySevenMonths = { from: { year: 2027, month: 1 }, to: { year: 2030, month: 1 } };
    const invalid: PersonalSetup[] = [
      { ...PERSONAL, range: thirtySevenMonths },
      { ...PERSONAL, allowance: -1 },
      { ...PERSONAL, state: "ZZ" },
      // The rule set's options are Bavarian; they don't apply in another state.
      { ...PERSONAL, state: "NW" },
      { ...PERSONAL, week: { ...SETUP.week, mon: 481 } },
      { ...PERSONAL, options: { assumption: 1 } } as unknown as PersonalSetup,
    ];
    for (const setup of invalid) expect(reasonOf(() => planFromRuleSet(ruleSet, setup, "plan-1"))).toBe("setup");
    expect(reasonOf(() => planFromRuleSet(ruleSet, PERSONAL, ""))).toBe("setup");
  });
});

/** The model `readFile` gives of the example plan; expects no report entry. */
function examplePlan(): PlanFile {
  const read = readFile(readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8"));
  if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.refusal)}`);
  expect(read.report).toEqual([]);
  if (read.file.kind !== "plan") throw new Error("not a plan");
  return read.file;
}

/**
 * Writes and reads `file` back; expects no entry of severity error or warning, the codes `infos` of the Info
 * entries, and the same text on a second write.
 */
function readsBack(file: PlanFile, infos: readonly string[] = []): PlanFile {
  const text = writeFile(file);
  const read = readFile(text);
  if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.refusal)}`);
  expect(read.report.filter((entry) => SEVERITY[entry.code] !== "info")).toEqual([]);
  expect(read.report.map((entry) => entry.code)).toEqual(infos);
  expect(writeFile(read.file)).toBe(text);
  return read.file as PlanFile;
}

/**
 * Range entries that cover the days `from` to `to` once each: one entry per calendar year, because a range
 * ends at its `to` in the year it starts or in the next one.
 */
function cover(from: number, to: number): FileSource["entries"][number][] {
  const entries: FileSource["entries"][number][] = [];
  for (let start = from; start <= to; ) {
    const end = Math.min(to, dayFromIso(`${isoFromDay(start).slice(0, 4)}-12-31`));
    entries.push({ match: { type: "range", from: { type: "once", date: isoFromDay(start) }, to: { type: "once", date: isoFromDay(end) } } });
    start = end + 1;
  }
  return entries;
}

/** An info source "big" with `entries`. */
const bigSource = (entries: FileSource["entries"][number][]): FileSource =>
  ({ id: "big", name: "Big", type: "info", color: { slot: "accent-1" }, visible: true, entries });

/** The import of `file` as leave from another plan, for a next plan with the id "next". */
function previousOf(file: PlanFile): PreviousPlan {
  const imported = importOtherPlan(writeFile(file), { id: "next", revision: 1 });
  if (!imported.ok) throw new Error(`import refused: ${JSON.stringify(imported.refusal)}`);
  return { plan: imported.plan, entries: imported.entries };
}

const NEXT: NextSetup = { range: shiftedByYear(calendarYear(2027)), allowance: 28 * FULL };
const PREVIOUS_NAME = { de: "Vorjahr", en: "Previous year" };

describe("nextPlanFile", () => {
  it("next year's file keeps everything but the plan", () => {
    const example = examplePlan();
    const { file, left } = nextPlanFile(example, NEXT, "next");
    expect(left).toBeUndefined();
    readsBack(file);
    expect(file.kind).toBe("plan");
    expect(file.id).toBe("next");
    expect(file.revision).toBe(1);
    expect(file.contract).toEqual(example.contract);
    expect(file.sources).toEqual(example.sources);
    expect(file.templates).toEqual(example.templates);
    expect(file.theme).toEqual(example.theme);
    expect(file.ruleSet).toEqual(example.ruleSet);
    expect(file.plan).toEqual({ range: shiftedByYear(example.plan.range), allowance: 28 * FULL, days: [], overrides: [], notes: [] });
  });

  it("the previous plan becomes a source of leave from another plan", () => {
    const example = examplePlan();
    expect(example.sources.map((source) => source.id)).toContain("previous-year");
    const previous = previousOf(example);
    expect(previous.entries.length).toBeGreaterThan(0);
    const { file, left } = nextPlanFile(example, NEXT, "next", previous);
    expect(left).toBeUndefined();
    readsBack(file);
    expect(file.sources.slice(0, -1)).toEqual(example.sources);
    const added = file.sources.at(-1);
    expect(added).toEqual({
      id: "previous-plan",
      name: example.contract.name,
      type: "otherPlan",
      color: { slot: "accent-3" },
      visible: true,
      plan: previous.plan,
      entries: previous.entries,
    });
    expect(new Set(file.sources.map((source) => source.id)).size).toBe(file.sources.length);

    // A source "previous-plan" already there gives the next free id.
    const taken: PlanFile = { ...example, sources: [...example.sources, { ...(example.sources[0] as FileSource), id: "previous-plan" }] };
    const again = nextPlanFile(taken, NEXT, "next", previous);
    readsBack(again.file);
    expect(again.file.sources.at(-1)?.id).toBe("previous-plan-2");
  });

  it("previousName names the source before the contract name, and without either the plan's name does", () => {
    const example = examplePlan();
    expect(example.contract.name).toBeDefined();
    const named = nextPlanFile(example, { ...NEXT, previousName: PREVIOUS_NAME }, "next", previousOf(example));
    readsBack(named.file);
    expect(named.file.sources.at(-1)?.name).toEqual(PREVIOUS_NAME);

    const { name, ...contract } = example.contract;
    expect(name).toBeDefined();
    const unnamed: PlanFile = { ...example, contract };
    const previous = previousOf(unnamed);
    const { file } = nextPlanFile(unnamed, { ...NEXT, previousName: PREVIOUS_NAME }, "next", previous);
    readsBack(file);
    expect(file.sources.at(-1)?.name).toEqual(PREVIOUS_NAME);
    expect(nextPlanFile(unnamed, NEXT, "next", previous).file.sources.at(-1)?.name).toEqual(previous.plan.name);
    expect(reasonOf(() => nextPlanFile(unnamed, { ...NEXT, previousName: "x".repeat(201) }, "next", previous))).toBe("setup");
  });

  it("at 50 sources the previous plan is left out and the result says so", () => {
    const example = examplePlan();
    const extra: FileSource[] = Array.from({ length: 50 - example.sources.length }, (_, index) => ({
      id: `extra-${String(index)}`,
      name: "Extra",
      type: "info",
      color: { slot: "accent-1" },
      visible: true,
      entries: [],
    }));
    const full: PlanFile = { ...example, sources: [...example.sources, ...extra] };
    expect(full.sources).toHaveLength(50);
    const { file, left } = nextPlanFile(full, NEXT, "next", previousOf(full));
    expect(left).toBe("sources");
    readsBack(file);
    expect(file.sources).toEqual(full.sources);
  });

  it("kept sources over the limit of source days in the new period throw", () => {
    const example = examplePlan();
    // 45 times every day of 2027 to 2031: 45 × 486 days in the window of 2028, 45 × 1216 in that of 2028 to 2030.
    const years = cover(d("2027-01-01"), d("2031-12-31"));
    const big = bigSource(Array.from({ length: 45 }, () => years).flat());
    const file: PlanFile = { ...example, sources: [...example.sources, big] };
    const threeYears = { from: { year: 2028, month: 1 }, to: { year: 2030, month: 12 } };
    const days = (period: typeof threeYears) => {
      const window = computationWindow(period);
      return expandSources(file.sources, window.from, window.to, Infinity)?.length ?? 0;
    };
    expect(days(NEXT.range)).toBe(45 * 486);
    expect(days(threeYears)).toBe(45 * 1216);
    expect(45 * 486).toBeLessThanOrEqual(LIMITS.sourceDays);
    expect(45 * 1216).toBeGreaterThan(LIMITS.sourceDays);

    readsBack(nextPlanFile(file, NEXT, "next").file);
    expect(reasonOf(() => nextPlanFile(file, { ...NEXT, range: threeYears }, "next"))).toBe("sourceDays");
    expect(reasonOf(() => nextPlanFile(file, { ...NEXT, range: threeYears }, "next", previousOf(example)))).toBe("sourceDays");
  });

  it("a previous plan that takes the sources over the limit of source days is left out and the result says so", () => {
    const example = examplePlan();
    const window = computationWindow(NEXT.range);
    const length = window.to - window.from + 1;
    const fullCovers = Math.floor((LIMITS.sourceDays - 5) / length);
    const rest = LIMITS.sourceDays - 5 - fullCovers * length;
    const whole = cover(window.from, window.to);
    const big = bigSource([...Array.from({ length: fullCovers }, () => whole).flat(), ...cover(window.from, window.from + rest - 1)]);
    const file: PlanFile = { ...example, sources: [...example.sources, big] };
    expect(expandSources(file.sources, window.from, window.to, Infinity)).toHaveLength(LIMITS.sourceDays - 5);

    const previous: PreviousPlan = {
      plan: { id: example.id, name: "Previous", revision: 1 },
      entries: Array.from({ length: 10 }, (_, index) => ({ date: d("2028-03-01") + index, from: 0, to: FULL, kind: "leave" as const })),
    };
    const { file: next, left } = nextPlanFile(file, NEXT, "next", previous);
    expect(left).toBe("sourceDays");
    readsBack(next);
    expect(next.sources).toEqual(file.sources);

    // Five days still fit: the source is added.
    const fits = nextPlanFile(file, NEXT, "next", { ...previous, entries: previous.entries.slice(0, 5) });
    expect(fits.left).toBeUndefined();
    readsBack(fits.file);
    expect(fits.file.sources).toHaveLength(file.sources.length + 1);
  });

  it("an invalid setup throws instead of building a file the reader refuses", () => {
    const example = examplePlan();
    const thirtySevenMonths = { from: { year: 2028, month: 1 }, to: { year: 2031, month: 1 } };
    expect(reasonOf(() => nextPlanFile(example, { ...NEXT, range: thirtySevenMonths }, "next"))).toBe("setup");
    expect(reasonOf(() => nextPlanFile(example, { ...NEXT, allowance: -1 }, "next"))).toBe("setup");
    expect(reasonOf(() => nextPlanFile(example, { ...NEXT, range: { ...NEXT.range, to: { year: 2028, month: 13 } } }, "next"))).toBe("setup");
    expect(reasonOf(() => nextPlanFile(example, NEXT, ""))).toBe("setup");
  });
});
