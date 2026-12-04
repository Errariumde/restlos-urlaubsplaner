// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Scenarios of the performance gate (npm run perf, scripts/perf.js). A scenario is one engine step on one
// input shape that grows with n: the gate builds its input natively at 8 × and 16 × its base size, then counts
// the instructions of `run` under Cachegrind, and fails when twice the input costs more than 2.2 × the work or
// more than 5 % over tests/perf/baseline.json. AGENTS.md (Hard rules, Performance): engine code that processes
// input of variable size gets a scenario here in the same commit.

import { computePlan } from "../../src/engine/counting/plan";
import { dayFromYmd, isoFromDay } from "../../src/engine/days";
import { checkRules } from "../../src/engine/file/check";
import { applyEdit } from "../../src/engine/file/edit";
import { planInput } from "../../src/engine/file/model";
import { nextPlanFile, planFromRuleSet, type NextSetup, type PersonalSetup } from "../../src/engine/file/new";
import { readFile } from "../../src/engine/file/read";
import type { AnyFile, FileSource, PlanFile, RuleSetFile } from "../../src/engine/file/types";
import { fingerprint } from "../../src/engine/file/fingerprint";
import { DEFAULT_HALVES, type IcsGroup, type IcsOptions } from "../../src/engine/file/ics";
import { sourceFromIcs } from "../../src/engine/file/ics-source";
import { toRuleSet, writeFile } from "../../src/engine/file/write";
import { readIcs } from "../../src/import/ical/read";
import { Session } from "../../src/ui/worker/session";
import { planFile } from "../engine/file/helpers";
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

/** The personal answers that turn the rule set of `limitsPlan` into a plan: a week of its own and the state kept. */
const PERSONAL: PersonalSetup = {
  week: { mon: 480, tue: 480, wed: 480, thu: 480, fri: 240, sat: 0, sun: 0 },
  range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
  allowance: 30 * 480,
};

/**
 * The answers for the next plan of `limitsPlan`, with the plan's own period 2027 to 2029 kept: its source ranges
 * start on 2027-01-01, so the computation window holds all of their days at every n, and the check of the limit
 * of source days expands 25 × n days. A period from 2028 on would clip them away at 8 × and not at 16 ×.
 */
const NEXT: NextSetup = {
  range: { from: { year: 2027, month: 1 }, to: { year: 2029, month: 12 } },
  allowance: 30 * 480,
};

/** The model JSON of the rule set "Save as rule set" makes of `limitsPlan(n)`: its rules and 50 sources. */
function limitsRuleSet(n: number): string {
  const file = read(limitsPlan(n));
  if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
  return JSON.stringify(toRuleSet(file, "rules"));
}

/** The plan period a settings edit gives `limitsPlan`: 2027 to 2028, whose window still holds all of its source days. */
const TWO_YEARS = { from: { year: 2027, month: 1 }, to: { year: 2028, month: 12 } };

/**
 * `limitsPlan(n)` without its last source, and that source to add again: the add brings the plan to 25 × n source
 * days, 50,000 at n = 2000, the limit.
 */
function sourceAddInput(n: number): string {
  const file = read(limitsPlan(n));
  if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
  const source = file.sources[file.sources.length - 1];
  return JSON.stringify({ file: { ...file, sources: file.sources.slice(0, -1) }, source });
}

/** The plan period 2027 in Berlin with the default half-day times: the read window runs from 2026-11-02 to 2028-02-29. */
const ICS_OPTIONS: IcsOptions = {
  zone: "Europe/Berlin",
  range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
  halves: DEFAULT_HALVES,
};

/** A file `VTIMEZONE` with the rules of Central European Time: two parts, each repeating yearly. */
const ICS_ZONE = [
  "BEGIN:VTIMEZONE",
  "TZID:Buero",
  "BEGIN:DAYLIGHT",
  "DTSTART:19810329T020000",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "DTSTART:19961027T030000",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

/**
 * An iCal file of `n` events, n = 10,000 the limit, in a fixed ratio of ten kinds, each on a day of 2027 unless said
 * otherwise and in one of 100 groups per kind:
 * 0. an all-day event;
 * 1. a timed event in a zone `Intl` resolves;
 * 2. a simple yearly repeat;
 * 3. a simple weekly repeat with a `COUNT`;
 * 4. a monthly repeat with a `COUNT` of 3, which is expanded;
 * 5. a simple timed weekly repeat in the file's `VTIMEZONE`, with an `EXDATE` that removes its second occurrence;
 * 6. a timed weekly repeat in the file's zone with an `RDATE`, which is expanded; all of them share one UID, each at
 *    a minute of its own;
 * 7. an override with that UID, whose `RECURRENCE-ID` removes the second occurrence of the kind-6 repeat before it;
 * 8. a simple weekly repeat with a `COUNT` that starts in the week before the read window, so the walk over the whole
 *    series runs for it;
 * 9. a simple yearly repeat with an `EXDATE` in 2029, after the read window.
 * Every kind-6 repeat has every override, so reading the overrides for each repeat would grow as n × n. The read
 * keeps about 0.9 × n spans.
 */
function icsLimits(n: number): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//restlos//perf//EN", ...ICS_ZONE];
  const first = dayFromYmd(2027, 1, 1);
  const dateOf = (i: number, days = 0): string => isoFromDay(first + (i % 365) + days).replaceAll("-", "");
  // A minute after 14:00 of its own for each kind-6 repeat, so that an override removes one occurrence.
  const at = (i: number): string => `T14${String(Math.floor(i / 10) % 50).padStart(2, "0")}00`;
  // The read window of ICS_OPTIONS starts on 2026-11-02.
  const beforeWindow = dayFromYmd(2026, 10, 26);
  for (let i = 0; i < n; i++) {
    const date = dateOf(i);
    const kind = i % 10;
    let uid = `perf-${String(i)}`;
    let when: string[];
    switch (kind) {
      case 0:
        when = [`DTSTART;VALUE=DATE:${date}`];
        break;
      case 1:
        when = [`DTSTART;TZID=Europe/Berlin:${date}T090000`, `DTEND;TZID=Europe/Berlin:${date}T110000`];
        break;
      case 2:
        when = [`DTSTART;VALUE=DATE:${date}`, "RRULE:FREQ=YEARLY"];
        break;
      case 3:
        when = [`DTSTART;VALUE=DATE:${date}`, "RRULE:FREQ=WEEKLY;COUNT=4"];
        break;
      case 4:
        when = [`DTSTART;VALUE=DATE:${date}`, "RRULE:FREQ=MONTHLY;COUNT=3"];
        break;
      case 5:
        when = [`DTSTART;TZID=Buero:${date}T090000`, `DTEND;TZID=Buero:${date}T100000`, "RRULE:FREQ=WEEKLY;COUNT=4", `EXDATE;TZID=Buero:${dateOf(i, 7)}T090000`];
        break;
      case 6:
        uid = "perf-shared";
        when = [`DTSTART;TZID=Buero:${date}${at(i)}`, "DURATION:PT1H", "RRULE:FREQ=WEEKLY;COUNT=3", `RDATE;TZID=Buero:${dateOf(i, 1)}${at(i)}`];
        break;
      case 7:
        uid = "perf-shared";
        when = [`RECURRENCE-ID;TZID=Buero:${dateOf(i - 1, 7)}${at(i - 1)}`, `DTSTART;VALUE=DATE:${dateOf(i, 8)}`];
        break;
      case 8:
        when = [`DTSTART;VALUE=DATE:${isoFromDay(beforeWindow + (i % 7)).replaceAll("-", "")}`, "RRULE:FREQ=WEEKLY;COUNT=3"];
        break;
      default:
        when = [`DTSTART;VALUE=DATE:${date}`, "RRULE:FREQ=YEARLY", `EXDATE;VALUE=DATE:2029${date.slice(4)}`];
    }
    lines.push("BEGIN:VEVENT", `UID:${uid}`, "DTSTAMP:20261120T000000Z", `SUMMARY:Termin ${String(kind)}-${String(Math.floor(i / 10) % 100)}`, ...when, "END:VEVENT");
  }
  lines.push("END:VCALENDAR", "");
  return lines.join("\r\n");
}

/** The groups `readIcs` reads from `icsLimits(n)`, all of them to be chosen: about 0.9 × n spans and the simple repeats. */
function icsGroups(n: number): string {
  const result = readIcs(icsLimits(n), ICS_OPTIONS);
  if (!result.ok) throw new Error(`perf scenario input is refused (${result.refusal})`);
  return JSON.stringify(result.groups);
}

/** The plan on screen of `otherPlanRead:limitsPlan`: 2028 in Bavaria, without leave or sources of its own. */
const CURRENT_2028 = planFile({ range: { from: "2028-01", to: "2028-12" } }, { id: "current-2028" });

/** The worker's read of `limitsPlan(n)` as another plan's leave for `CURRENT_2028`. Throws if the read is refused. */
function otherPlanRead(text: string): void {
  const session = new Session();
  const opened = session.open(CURRENT_2028, false);
  if (opened.kind !== "plan") throw new Error(`perf scenario plan doesn't open (${opened.kind})`);
  const outcome = session.otherPlanRead(text);
  if (!outcome.ok) throw new Error(`perf scenario input is refused (${outcome.refusal.code})`);
  if (outcome.days === 0) throw new Error("perf scenario input has no day in the plan period");
}

/**
 * `limitsPlan(n)` with each of its 50 sources holding floor(n / 2) dates from 2027-01-01 in place of its two ranges:
 * 1000 entries each and 50,000 source days at n = 2000, the limits. A move compares and writes every source entry
 * by entry, so the work grows with their number.
 */
function datedSourcesPlan(n: number): string {
  const file = JSON.parse(limitsPlan(n)) as { sources: { entries: unknown[] }[] };
  const first = dayFromYmd(2027, 1, 1);
  const entries = Array.from({ length: Math.floor(n / 2) }, (_, i) => ({ date: isoFromDay(first + i) }));
  for (const source of file.sources) source.entries = entries;
  return JSON.stringify(file);
}

/** A new session with the plan of `text` open, and how many sources it holds. Throws if it doesn't open as a plan. */
function opened(text: string): { readonly session: Session; readonly sources: number } {
  const session = new Session();
  const outcome = session.open(text, false);
  if (outcome.kind !== "plan") throw new Error(`perf scenario plan doesn't open (${outcome.kind})`);
  return { session, sources: outcome.state.meta.sources.length };
}

/** The worker's move of the first source to the end, through the history: every source changes its place. */
function sourceMove(text: string): void {
  const { session, sources } = opened(text);
  if (sources !== 50) throw new Error("perf scenario plan doesn't hold 50 sources");
  const state = session.edit({ kind: "sourceMove", id: "s0", to: 49 }, { de: "", en: "" });
  if (!state.canUndo || state.meta.sources[49]?.id !== "s0") throw new Error("perf scenario move made no step");
}

/** Friday without work: the settings edit's week of `settingsCheck:limitsPlan`. */
const FRIDAY_OFF = { mon: 480, tue: 480, wed: 480, thu: 480, fri: 0, sat: 0, sun: 0 };

/**
 * The worker's check of a settings edit that shortens the period to 2027 to 2028, takes whole days only and frees
 * Fridays, so all three of its counts run over the leave. Throws if one of them finds nothing to count.
 */
function settingsCheck(text: string): void {
  const check = opened(text).session.settingsCheck({ kind: "settings", range: TWO_YEARS, minUnit: 480, week: FRIDAY_OFF });
  if (check.outside === 0 || check.offUnitCount === 0 || check.freeDays === 0) {
    throw new Error("perf scenario check found no leave day to count");
  }
}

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
  {
    name: "write:compactPlan",
    base: 125,
    input: (n) => modelJson(limitsPlan(n)).replaceAll('"text":"n"', `"text":"${"€".repeat(4000)}"`),
    run: (text) => {
      // Over the size limit with its long notes: written with indentation first, then without.
      if (!writeFile(JSON.parse(text) as AnyFile).startsWith('{"schema"')) throw new Error("perf scenario input is not written compact");
    },
  },
  {
    name: "fingerprint:limitsPlan",
    base: 125,
    input: (n) => modelJson(limitsPlan(n)),
    run: (text) => {
      fingerprint(JSON.parse(text) as PlanFile);
    },
  },
  {
    name: "new:planFromRuleSetLimits",
    base: 125,
    input: limitsRuleSet,
    run: (text) => {
      planFromRuleSet(JSON.parse(text) as RuleSetFile, PERSONAL, "plan");
    },
  },
  {
    name: "edit:settingsLimitsPlan",
    base: 125,
    input: (n) => modelJson(limitsPlan(n)),
    run: (text) => {
      applyEdit(JSON.parse(text) as PlanFile, { kind: "settings", range: TWO_YEARS });
    },
  },
  {
    name: "edit:sourceAddLimits",
    base: 125,
    input: sourceAddInput,
    run: (text) => {
      const { file, source } = JSON.parse(text) as { file: PlanFile; source: FileSource };
      applyEdit(file, { kind: "sourceAdd", source });
    },
  },
  {
    name: "ics:readLimits",
    base: 625,
    input: icsLimits,
    run: (text) => {
      const result = readIcs(text, ICS_OPTIONS);
      if (!result.ok) throw new Error(`perf scenario input is refused (${result.refusal})`);
    },
  },
  {
    name: "icsSource:readLimits",
    base: 625,
    input: icsGroups,
    run: (text) => {
      const groups = JSON.parse(text) as IcsGroup[];
      const choices = groups.map((group) => ({ name: group.name, extent: "start" as const }));
      sourceFromIcs(groups, choices, { type: "needed", name: "Termine", color: { slot: "accent-1" }, id: "ics" });
    },
  },
  {
    // The worker's path of "Urlaub aus anderem Plan…": the import with its computation, and the days in the period.
    name: "otherPlanRead:limitsPlan",
    base: 125,
    input: limitsPlan,
    run: otherPlanRead,
  },
  {
    // The worker's path of a move in the Kalenderquellen dialog: the edit, its comparisons and the recompute.
    name: "session:sourceMoveLimits",
    base: 125,
    input: datedSourcesPlan,
    run: sourceMove,
  },
  {
    // The worker's check of the Plan settings dialog before an edit that touches the leave.
    name: "settingsCheck:limitsPlan",
    base: 125,
    input: limitsPlan,
    run: settingsCheck,
  },
  {
    name: "new:nextLimitsPlan",
    base: 125,
    input: (n) => modelJson(limitsPlan(n)),
    run: (text) => {
      nextPlanFile(JSON.parse(text) as PlanFile, NEXT, "next");
    },
  },
];
