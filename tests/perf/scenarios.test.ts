// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { checkScenarios } from "../../scripts/perf-verdict";
import { minimal, planFile } from "../engine/file/helpers";
import { SCENARIOS, type Scenario } from "./scenarios";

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
  // Both sizes the gate measures are valid input and give the problem the scenario measures.
  it("readAndCompute:mandatoryOnFreeTime runs at both sizes the gate measures", () => {
    const scenario = named("readAndCompute:mandatoryOnFreeTime");
    for (const n of [8 * scenario.base, 16 * scenario.base]) expect(() => { scenario.run(scenario.input(n)); }).not.toThrow();
  });
});
