// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it, vi } from "vitest";
import { checkScenarios, RATIO_SIZE, SIZES } from "../../scripts/perf-verdict";
import { dayFromIso, dayFromYmd, MAX_DAY } from "../../src/engine/days";
import { applyEdit } from "../../src/engine/file/edit";
import { readFile } from "../../src/engine/file/read";
import type { PlanFile } from "../../src/engine/file/types";
import { writeFile } from "../../src/engine/file/write";
import * as repeat from "../../src/import/ical/repeat";
import { minimal, planFile } from "../engine/file/helpers";
import { limitsPlan } from "../engine/file/shapes";
import { SCENARIOS, type Scenario } from "./scenarios";

// The reader's calls into the walks and the yearly match stay real; the spies only count them.
vi.mock("../../src/import/ical/repeat", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../src/import/ical/repeat")>();
  return { ...original, walk: vi.fn(original.walk), yearlyOccursOn: vi.fn(original.yearlyOccursOn) };
});

/** Every multiple of its base size the gate runs a scenario at: the extra size of the increment ratio and the baselined pair. */
const GATE_SIZES = [RATIO_SIZE, ...SIZES];
/** The input sizes the gate runs `scenario` at. */
const gateInputs = (scenario: Scenario): number[] => GATE_SIZES.map((size) => size * scenario.base);

/** Reads of an iCal file up to its limits take seconds, more under a full check on a busy machine; Vitest's default is 5 s. */
const AT_LIMITS = { timeout: 30_000 };

const reading = SCENARIOS.filter((scenario) => scenario.name.startsWith("read"));
/** The reading scenarios that measure a loaded file; `read:notJsonAtEnd` measures a refusal and has its own tests. */
const loading = reading.filter((scenario) => scenario.name !== "read:notJsonAtEnd");
const named = (name: string): Scenario => {
  const scenario = SCENARIOS.find((candidate) => candidate.name === name);
  if (scenario === undefined) throw new Error(`no scenario ${name}`);
  return scenario;
};

describe("the scenarios of the performance gate", () => {
  it("have distinct names", () => expect(checkScenarios(SCENARIOS.map((scenario) => scenario.name))).toEqual([]));
  // The gate runs every scenario at the extra size of the increment ratio too; a scenario that throws there fails the gate.
  it.each(SCENARIOS.map((scenario) => [scenario.name, scenario] as const))("%s runs at the extra size of the increment ratio", AT_LIMITS, (_name, scenario) =>
    expect(() => { scenario.run(scenario.input(RATIO_SIZE * scenario.base)); }).not.toThrow());
  it.each(reading.map((scenario) => [scenario.name, scenario] as const))("%s runs on its own input", (_name, scenario) =>
    expect(() => { scenario.run(scenario.input(8)); }).not.toThrow());
  // A refused input would measure only the refusal, and the gate would pass on work that was never done.
  it.each(loading.map((scenario) => [scenario.name, scenario] as const))("%s throws on a refused input", (_name, scenario) =>
    expect(() => { scenario.run("{"); }).toThrow(/refused/));
  it("readAndCompute throws on a rule set, which it can't compute", () =>
    expect(() => { named("readAndCompute:limitsPlan").run(minimal()); }).toThrow(/not a plan file/));
  it("readAndCompute:mandatoryOnFreeTime throws on a rule set and on a plan without the problem", () => {
    const scenario = named("readAndCompute:mandatoryOnFreeTime");
    expect(() => { scenario.run(minimal()); }).toThrow(/not a plan file/);
    expect(() => { scenario.run(planFile()); }).toThrow(/gives no mandatoryOnFreeTime/);
  });
  it("read:manyDroppedEntries throws on a file without dropped entries", () =>
    expect(() => { named("read:manyDroppedEntries").run(planFile()); }).toThrow(/no dropped entries with a subject/));
  it("read:notJsonAtEnd throws on a file that is JSON", () =>
    expect(() => { named("read:notJsonAtEnd").run(minimal()); }).toThrow(/not refused as notJson with a position/));
  it("read:notJsonAtEnd throws on another refusal", () =>
    expect(() => { named("read:notJsonAtEnd").run(minimal({ schema: "restlos/2" })); }).toThrow(/not refused as notJson with a position/));
  // An edit that is refused would measure only the refusal.
  it.each(["edit:settingsLimitsPlan", "edit:sourceAddLimits", "edit:noteLimitsPlan", "edit:overrideLimitsPlan", "edit:needExceptionLimits", "edit:needExceptionRemoveLimits"])("%s is accepted at every size the gate measures", (name) => {
    const scenario = named(name);
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
  });
  // An input the reader reports on, or an edit that doesn't reach the limit, would measure another case.
  it("edit:needExceptionLimits reads at the limits with no report but limitsPlan's days before the period, and its edit gives each entry its 400th date", AT_LIMITS, () => {
    const file = JSON.parse(named("edit:needExceptionLimits").input(2000)) as PlanFile;
    const read = readFile(writeFile(file));
    if (!read.ok) throw new Error("refused");
    // `limitsPlan` keeps its first leave days, notes and overrides before the period, with the notice outsidePeriod.
    expect(read.report.filter((entry) => entry.code !== "outsidePeriod")).toEqual([]);
    const edited = applyEdit(file, { kind: "needException", day: dayFromIso("2027-01-01"), sourceIds: ["s49"] });
    expect(edited.sources.at(-1)?.entries.map((entry) => ("except" in entry ? entry.except?.length : undefined))).toEqual([400, 400]);
  });
  it("edit:needExceptionRemoveLimits takes the latest exception out of each entry", AT_LIMITS, () => {
    const file = JSON.parse(named("edit:needExceptionRemoveLimits").input(2000)) as PlanFile;
    const before = file.sources.at(-1)?.entries.map((entry) => ("except" in entry ? entry.except?.length : undefined));
    expect(before).toEqual([399, 399]);
    const first = file.sources.at(-1)?.entries[0];
    const day = first !== undefined && "except" in first ? first.except?.at(-1) : undefined;
    if (day === undefined) throw new Error("no exception");
    const edited = applyEdit(file, { kind: "needExceptionRemove", day, sourceId: "s49" });
    expect(edited.sources.at(-1)?.entries.map((entry) => ("except" in entry ? entry.except?.length : undefined))).toEqual([398, 398]);
  });
  // A refused read would measure only the refusal, and a read without days in the period would skip their count.
  it("otherPlanRead:limitsPlan is read at every size the gate measures and throws on a refused input", AT_LIMITS, () => {
    const scenario = named("otherPlanRead:limitsPlan");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run("{"); }).toThrow(/refused/);
    expect(() => { scenario.run(planFile({ range: { from: "2030-01", to: "2030-12" } }, { id: "other" })); }).toThrow(/no day in the plan period/);
  });
  // A plan that doesn't open, a move that makes no step or a check that counts nothing would skip the work measured.
  it.each(["session:sourceMoveLimits", "settingsCheck:limitsPlan", "session:byHandListLimitsPlan"])("%s runs at every size the gate measures and throws on a refused input", AT_LIMITS, (name) => {
    const scenario = named(name);
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run("{"); }).toThrow(/doesn't open/);
  });
  it("icsEvents:longRun runs at every size the gate measures and throws on leave in no run", () => {
    const scenario = named("icsEvents:longRun");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run(JSON.stringify({ result: { days: [] }, leave: [] })); }).toThrow(/not one run of days/);
  });
  it("icsWrite:longRun runs at every size the gate measures and throws on no leave event", () => {
    const scenario = named("icsWrite:longRun");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run("[[]]"); }).toThrow(/no leave event/);
  });
  it("icsRequest:longRun runs at every size the gate measures and throws on a plan without leave", () => {
    const scenario = named("icsRequest:longRun");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run(planFile()); }).toThrow(/no placed leave/);
  });
  it("overview:longRun runs at every size the gate measures and throws on a plan without rows", () => {
    const scenario = named("overview:longRun");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run(JSON.stringify({ days: [], totals: { allowance: 0, planned: 0, remaining: 0 } })); }).toThrow(/no rows with partial days/);
  });
  it("printRequest:longRun runs at every size the gate measures and throws on a plan without leave", () => {
    const scenario = named("printRequest:longRun");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run(planFile()); }).toThrow(/fewer than two rows/);
  });
  it("typstData:longRun runs at every size the gate measures and throws on a plan without rows with partial days", () => {
    const scenario = named("typstData:longRun");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run(planFile()); }).toThrow(/no rows with partial days/);
  });
  it("typstWrite:longRun runs at every size the gate measures and throws without the three sheets' data", () => {
    const scenario = named("typstWrite:longRun");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run("[]"); }).toThrow(/no data of the three sheets/);
  });
  it("sourceEvents:longRun runs at every size the gate measures and throws on a source without repeats", () => {
    const scenario = named("sourceEvents:longRun");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run(JSON.stringify({ id: "kita", name: "Kita", type: "info", color: { slot: "accent-1" }, visible: true, entries: [] })); }).toThrow(/no repeat/);
  });
  it("sourceIcsRequest:longRun runs at every size the gate measures, with every entry kept, and throws on a plan without the source", AT_LIMITS, () => {
    const scenario = named("sourceIcsRequest:longRun");
    for (const n of gateInputs(scenario)) {
      expect((JSON.parse(named("sourceEvents:longRun").input(n)) as { entries: unknown[] }).entries).toHaveLength(n);
      expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    }
    expect(() => { scenario.run(planFile()); }).toThrow(/no such source/);
  });
  it("session:sourceMoveLimits throws on a plan with fewer than 50 sources", () => {
    const one = planFile({}, { sources: [{ id: "s0", name: "S", type: "info", color: { slot: "accent-1" }, visible: true, entries: [] }] });
    expect(() => { named("session:sourceMoveLimits").run(one); }).toThrow(/doesn't hold 50 sources/);
  });
  // The inputs at 4× get what the scenario needs; those at 8× and 16×, which the baseline counted, stay as they were.
  it("settingsCheck:limitsPlan reads limitsPlan unchanged at the baselined sizes", () => {
    const scenario = named("settingsCheck:limitsPlan");
    for (const size of SIZES) expect(scenario.input(size * scenario.base)).toBe(limitsPlan(size * scenario.base));
    expect(scenario.input(RATIO_SIZE * scenario.base)).not.toBe(limitsPlan(RATIO_SIZE * scenario.base));
  });
  it("session:byHandListLimitsPlan gives each need floor(n / 5) exceptions at the baselined sizes and 167 at 4×", () => {
    const scenario = named("session:byHandListLimitsPlan");
    const excepts = GATE_SIZES.map((size) => {
      const file = JSON.parse(scenario.input(size * scenario.base)) as { sources: { type: string; entries: { except?: unknown[] }[] }[] };
      return [...new Set(file.sources.filter((source) => source.type === "needed").flatMap((source) => source.entries.map((entry) => entry.except?.length)))];
    });
    expect(excepts).toEqual([[167], [200], [400]]);
  });
  it("write:compactPlan is written compact at the baselined sizes and with indentation at 4×", AT_LIMITS, () => {
    const scenario = named("write:compactPlan");
    const starts = GATE_SIZES.map((size) => writeFile(JSON.parse(scenario.input(size * scenario.base)) as PlanFile).slice(0, 2));
    expect(starts).toEqual(["{\n", '{"', '{"']);
  });
  it("settingsCheck:limitsPlan throws on a plan without leave", () =>
    expect(() => { named("settingsCheck:limitsPlan").run(planFile({ range: { from: "2027-01", to: "2029-12" } })); }).toThrow(/found no leave day/));
  // A refused read would measure only the refusal.
  it("ics:readLimits is read at every size the gate measures and throws on a refused input", AT_LIMITS, () => {
    const scenario = named("ics:readLimits");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
    expect(() => { scenario.run("{"); }).toThrow(/refused/);
  });
  // The input reaches the walk over a whole weekly series past the window, which alone walks to MAX_DAY, and a
  // yearly exception in a year after the window, which ends 2028-02-29. The filter `stop === MAX_DAY` relies on
  // the scenario's window: the reader's other walks stop at the window's end, and this one doesn't.
  it("ics:readLimits reaches the walks over whole weekly series and the yearly exceptions after the window", AT_LIMITS, () => {
    const scenario = named("ics:readLimits");
    vi.mocked(repeat.walk).mockClear();
    vi.mocked(repeat.yearlyOccursOn).mockClear();
    scenario.run(scenario.input(8 * scenario.base));
    const seriesWalks = vi.mocked(repeat.walk).mock.calls.filter(([, bounds]) => bounds.stop === MAX_DAY);
    expect(seriesWalks.length).toBeGreaterThan(0);
    const windowEnd = dayFromYmd(2028, 2, 29);
    const later = vi.mocked(repeat.yearlyOccursOn).mock.calls.filter(([, , day], i) => day > windowEnd && vi.mocked(repeat.yearlyOccursOn).mock.results[i]!.value === true);
    expect(later.length).toBeGreaterThan(0);
  });
  // The builder's work grows with the spans of the groups, so each larger input must hold more of them.
  it("icsSource:readLimits builds at every size the gate measures, from groups whose spans grow with n", AT_LIMITS, () => {
    const scenario = named("icsSource:readLimits");
    const spans = gateInputs(scenario).map((n) => {
      const input = scenario.input(n);
      expect(() => { scenario.run(input); }).not.toThrow();
      return (JSON.parse(input) as { spans: unknown[] }[]).reduce((sum, group) => sum + group.spans.length, 0);
    });
    for (let i = 1; i < spans.length; i++) expect(spans[i]).toBeGreaterThan(1.9 * spans[i - 1]!);
  });
  // Every size the gate measures is valid input and give the problem the scenario measures.
  it("readAndCompute:mandatoryOnFreeTime runs at every size the gate measures", () => {
    const scenario = named("readAndCompute:mandatoryOnFreeTime");
    for (const n of gateInputs(scenario)) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
  });
});
