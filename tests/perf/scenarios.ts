// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Scenarios of the performance gate (npm run perf, scripts/perf.js). A scenario is one engine step on one
// input shape that grows with n: the gate builds its input natively at 8 × and 16 × its base size, then counts
// the instructions of `run` under Cachegrind, and fails when twice the input costs more than 2.2 × the work or
// more than 5 % over tests/perf/baseline.json. AGENTS.md (Hard rules, Performance): engine code that processes
// input of variable size gets a scenario here in the same commit.

import { computePlan } from "../../src/engine/counting/plan";
import { checkRules } from "../../src/engine/file/check";
import { planInput } from "../../src/engine/file/model";
import { readFile } from "../../src/engine/file/read";
import type { AnyFile } from "../../src/engine/file/types";
import { writeFile } from "../../src/engine/file/write";
import {
  calendarRangesOffWeekday,
  droppedDaysPlan,
  earlyEasterRangesOffWeekday,
  easterRangesJustOutOfReach,
  entriesPlan,
  limitsPlan,
  mandatoryOnFreeTimePlan,
  takeEntries,
} from "../engine/file/shapes";

export interface Scenario {
  readonly name: string; // "<engine step>:<input shape>", e.g. "read:earlyEasterRanges"
  readonly base: number; // runs at 8 × base and 16 × base
  readonly input: (n: number) => string; // built natively before Valgrind, handed over as a file
  readonly run: (input: string) => void; // the measured work
}

/**
 * The file read from `text`. Throws if the text is refused: the scenario would then measure only the refusal,
 * and the gate would pass on work that was never done.
 */
function read(text: string): AnyFile {
  const result = readFile(text);
  if (!result.ok) throw new Error(`perf scenario input is refused (${result.refusal.code})`);
  return result.file;
}

/** The model JSON of reading `text`: what the check and the writer take. Throws if the text is refused. */
const modelJson = (text: string): string => JSON.stringify(read(text));

const earlyEaster = (n: number): string => entriesPlan(takeEntries(earlyEasterRangesOffWeekday, n));
const calendarRanges = (n: number): string => entriesPlan(takeEntries(calendarRangesOffWeekday, n));

export const SCENARIOS: readonly Scenario[] = [
  {
    name: "read:earlyEasterRanges",
    base: 1000,
    input: earlyEaster,
    run: (text) => {
      read(text);
    },
  },
  {
    name: "read:easterRangesJustOutOfReach",
    base: 1000,
    input: (n) => entriesPlan(takeEntries(easterRangesJustOutOfReach, n)),
    run: (text) => {
      read(text);
    },
  },
  {
    name: "read:calendarRangesOffWeekday",
    base: 1000,
    input: calendarRanges,
    run: (text) => {
      read(text);
    },
  },
  {
    name: "read:manyDroppedEntries",
    base: 125,
    input: droppedDaysPlan,
    run: (text) => {
      const result = readFile(text);
      if (!result.ok) throw new Error(`perf scenario input is refused (${result.refusal.code})`);
      // Without dropped entries that are named, the scenario would not measure the subjects.
      if (result.report.length === 0 || result.report.some((entry) => entry.subject === undefined)) {
        throw new Error("perf scenario input has no dropped entries with a subject");
      }
    },
  },
  {
    name: "read:notJsonAtEnd",
    base: 1000,
    // The closing brace is cut, so the syntax error is at the end and the scanner reads the whole text.
    input: (n) => calendarRanges(n).slice(0, -1),
    run: (text) => {
      const result = readFile(text);
      if (result.ok || result.refusal.code !== "notJson" || result.refusal.data === undefined) {
        throw new Error("perf scenario input is not refused as notJson with a position");
      }
    },
  },
  {
    name: "readAndCompute:limitsPlan",
    base: 125,
    input: limitsPlan,
    run: (text) => {
      const file = read(text);
      if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
      computePlan(planInput(file));
    },
  },
  {
    name: "readAndCompute:mandatoryOnFreeTime",
    base: 60,
    input: mandatoryOnFreeTimePlan,
    run: (text) => {
      const file = read(text);
      if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
      const result = computePlan(planInput(file));
      if (!result.problems.some((problem) => problem.code === "mandatoryOnFreeTime")) {
        throw new Error("perf scenario input gives no mandatoryOnFreeTime");
      }
    },
  },
  {
    name: "check:earlyEasterRanges",
    base: 1000,
    input: (n) => modelJson(earlyEaster(n)),
    run: (text) => {
      checkRules(JSON.parse(text) as AnyFile, new Map());
    },
  },
  {
    name: "check:calendarRangesOffWeekday",
    base: 1000,
    input: (n) => modelJson(calendarRanges(n)),
    run: (text) => {
      checkRules(JSON.parse(text) as AnyFile, new Map());
    },
  },
  {
    name: "write:limitsPlan",
    base: 125,
    input: (n) => modelJson(limitsPlan(n)),
    run: (text) => {
      writeFile(JSON.parse(text) as AnyFile);
    },
  },
];
