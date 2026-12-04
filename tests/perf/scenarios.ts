// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Scenarios of the performance gate (npm run perf, scripts/perf.js). A scenario is one engine step on one
// input shape that grows with n: the gate builds its input natively at 4 ×, 8 × and 16 × its base size, then
// counts the instructions of `run` under Cachegrind, and fails when twice the input costs more than 2.2 × the work,
// when the work added from 8 × to 16 × is too large against the work added from 4 × to 8 × (the increment ratio),
// or when a count at 8 × or 16 × is more than 5 % over tests/perf/baseline.json. AGENTS.md (Hard rules,
// Performance): engine code that processes input of variable size gets a scenario here in the same commit.

import { computePlan, type PlanResult } from "../../src/engine/counting/plan";
import type { LeaveDay } from "../../src/engine/counting/types";
import { dayFromIso, dayFromYmd, isoFromDay, weekdayOf } from "../../src/engine/days";
import { icsEvents, type HolidayEvent, type LeaveEvent } from "../../src/engine/export/ics-events";
import { overviewLines, overviewRows } from "../../src/engine/export/overview";
import { sourceEvents, type ExportedSource } from "../../src/engine/export/source-events";
import { checkRules } from "../../src/engine/file/check";
import { applyEdit } from "../../src/engine/file/edit";
import { decodeBase64, encodeBase64, imageProblem } from "../../src/engine/file/image-check";
import { planInput } from "../../src/engine/file/model";
import { nextPlanFile, planFromRuleSet, type NextSetup, type PersonalSetup } from "../../src/engine/file/new";
import { readFile } from "../../src/engine/file/read";
import { ruleSetDiff, type RowKey } from "../../src/engine/file/rule-set-diff";
import { applyRuleSetUpdate } from "../../src/engine/file/rule-set-update";
import type { AnyFile, FileSource, PlanFile, RuleSetFile, Template } from "../../src/engine/file/types";
import { fingerprint } from "../../src/engine/file/fingerprint";
import { DEFAULT_HALVES, type IcsGroup, type IcsOptions } from "../../src/engine/file/ics";
import { sourceFromIcs } from "../../src/engine/file/ics-source";
import { toRuleSet, writeFile } from "../../src/engine/file/write";
import { placeEvents } from "../../src/export/ics/place";
import type { SheetKind } from "../../src/export/typst/header";
import { projectFiles } from "../../src/export/typst/project";
import { singleFile, type TypstFileData, type TypstTemplate } from "../../src/export/typst/single";
import { zipStore } from "../../src/export/typst/zip";
import { writeIcs } from "../../src/export/ics/write";
import { readOwnIcs } from "../../src/import/ical/own";
import { readIcs } from "../../src/import/ical/read";
import { IntlMessageFormat } from "intl-messageformat";
import de from "../../src/ui/i18n/de.json";
import { typstData } from "../../src/ui/print/typst/data";
import { loadTemplate, templateCalls } from "../../src/ui/print/typst/load";
import { BY_HAND_EXCEPTIONS } from "../../src/ui/worker/protocol";
import { Session } from "../../src/ui/worker/session";
import { planFile } from "../engine/file/helpers";
import {
  calendarRangesOffWeekday,
  droppedDaysPlan,
  earlyEasterRangesOffWeekday,
  easterRangesJustOutOfReach,
  entriesPlan,
  fullNote,
  fullNotesPlan,
  limitsPlan,
  mandatoryOnFreeTimePlan,
  takeEntries,
} from "../engine/file/shapes";

export interface Scenario {
  readonly name: string; // "<engine step>:<input shape>", e.g. "read:earlyEasterRanges"
  readonly base: number; // runs at 4 × base (for the increment ratio only), 8 × base and 16 × base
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

/**
 * The model JSON of `limitsPlan(n)` with two templates, copied from the rule set "rules" at revision 1, and of
 * revision 2 of that rule set made from it by `toRuleSet`: every second rule's note, every second source's entries
 * and every template's `typ` differ, every fourth rule is left out and as many new ones come in, so that every row
 * kind occurs.
 */
function ruleSetDiffInput(n: number): string {
  const file = read(limitsPlan(n));
  if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
  const origin = "rules";
  const templates: Template[] = [1, 2].map((i) => ({ id: `t${String(i)}`, name: "T", api: 1, typst: ">=0.14", typ: "#set page()" }));
  const plan: PlanFile = {
    ...file,
    ruleSet: { id: origin, name: origin, revision: 1 },
    contract: { ...file.contract, rules: file.contract.rules.map((rule) => ({ ...rule, origin })) },
    sources: file.sources.map((source) => ({ ...source, origin })),
    templates: templates.map((template) => ({ ...template, origin })),
  };
  const made = toRuleSet(plan, origin);
  const rules = made.contract.rules.flatMap((rule, i) => {
    if (i % 4 === 3) return [{ ...rule, id: `new-${String(i)}` }];
    return [i % 2 === 0 ? { ...rule, note: "n" } : rule];
  });
  const sources = made.sources.map((source, i) => (i % 2 === 0 ? ({ ...source, entries: source.entries.slice(0, 1) } as FileSource) : source));
  const ruleSet: RuleSetFile = {
    ...made,
    revision: 2,
    contract: { ...made.contract, rules },
    sources,
    templates: made.templates.map((template) => ({ ...template, typ: "#set text()" })),
  };
  return JSON.stringify({ plan, ruleSet });
}

/** The input of `ruleSetDiffInput(n)` with every key of its difference chosen. */
function ruleSetUpdateInput(n: number): string {
  const { plan, ruleSet } = JSON.parse(ruleSetDiffInput(n)) as { plan: PlanFile; ruleSet: RuleSetFile };
  const diff = ruleSetDiff(plan, ruleSet);
  return JSON.stringify({ plan, ruleSet, chosen: [...diff.contract, ...diff.parts].map((row) => row.key) });
}

/** The plan period a settings edit gives `limitsPlan`: 2027 to 2028, whose window still holds all of its source days. */
const TWO_YEARS = { from: { year: 2027, month: 1 }, to: { year: 2028, month: 12 } };

/** A day in the period of `limitsPlan` that has a note and an override at every size the gate measures. */
const EDITED_DAY = dayFromIso("2027-01-05");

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

/** The day `needExceptionInput` takes out of its time-off need. */
const EXCEPTION_DAY = dayFromIso("2027-01-01");

/**
 * `limitsPlan(n)` with its last source turned into a time-off need: the same two ranges from 2027-01-01 over
 * floor(n / 4) days, each with its last floor(n / 5) - 1 days in `except`, 399 at n = 2000. The edit adds 2027-01-01,
 * which both cover, as the 400th.
 */
function needExceptionInput(n: number): string {
  const file = read(limitsPlan(n));
  if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
  const last = file.sources[file.sources.length - 1] as FileSource;
  const end = EXCEPTION_DAY + Math.floor(n / 4) - 1;
  const except = Array.from({ length: Math.floor(n / 5) - 1 }, (_, i) => end - i).reverse();
  const entries = last.entries.map((entry) => ({ ...entry, take: 480, except }));
  const need = { id: last.id, name: last.name, color: last.color, visible: last.visible, type: "needed", entries } as FileSource;
  return JSON.stringify({ ...file, sources: [...file.sources.slice(0, -1), need] });
}

/** How many of the last sources `byHandInput` turns into time-off needs. */
const BY_HAND_NEEDS = 12;

/** The fewest `except` dates per time-off need of `byHandInput`: the 12 needs then hold more than the list's bound. */
const BY_HAND_LEAST = Math.floor(BY_HAND_EXCEPTIONS / BY_HAND_NEEDS) + 1;

/**
 * `fullNotesPlan(n)` with its last `BY_HAND_NEEDS` sources turned into time-off needs: each the same two ranges from
 * 2027-01-01 over floor(n / 4) days, both with the same floor(n / 5) days from 2027-01-01 in `except`, 400 at
 * n = 2000, but at least `BY_HAND_LEAST` (167). The 12 needs give 12 × floor(n / 5) exceptions inside the period,
 * 2400 at n = 1000 and 4800 at n = 2000, and 2004 at n = 500, so the list's bound of 2000 exception rows is reached
 * at every size the gate measures. The least count raises only the input at 4×.
 */
function byHandInput(n: number): string {
  const file = JSON.parse(fullNotesPlan(n)) as { sources: { type: string; entries: Record<string, unknown>[] }[] };
  if (file.sources.length < BY_HAND_NEEDS) throw new Error("perf scenario plan has too few sources");
  const except = Array.from({ length: Math.max(Math.floor(n / 5), BY_HAND_LEAST) }, (_, i) => isoFromDay(EXCEPTION_DAY + i));
  for (const source of file.sources.slice(-BY_HAND_NEEDS)) {
    source.type = "needed";
    source.entries = source.entries.map((entry) => ({ ...entry, except }));
  }
  return JSON.stringify(file);
}

/**
 * How often `byHandList` builds the list on its one opened session: the harness measures the whole run and has no
 * setup outside it, so the list is built often enough that its work, not the open's, makes most of the count, and
 * a list that grows faster than its input shows in the growth.
 */
const BY_HAND_LISTS = 300;

/** The worker's rows of the list of notes and days changed by hand, built `BY_HAND_LISTS` times on a plan opened in a new session. */
function byHandList(text: string): void {
  const { session } = opened(text);
  for (let i = 0; i < BY_HAND_LISTS; i++) {
    const { rows, moreExceptions } = session.byHandList();
    if (moreExceptions === 0 || !rows.some((row) => row.kind === "exception") || !rows.some((row) => row.kind === "override" && row.computed !== undefined)) {
      throw new Error("perf scenario list misses its exceptions beyond the bound or its overrides");
    }
  }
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
  const outcome = session.otherPlanRead(text, "Urlaub");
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

/** The notes of `write:compactPlan` from which its indented text is over the reader's limit: 1000, at 8× its base. */
const COMPACT_NOTES = 1000;

/** The first day after the period a settings edit gives `limitsPlan` (`TWO_YEARS`). */
const AFTER_TWO_YEARS = dayFromIso("2029-01-01");

/**
 * `limitsPlan(n)` with a leave day after `TWO_YEARS`, so that the settings edit moves leave out of the period at
 * every size the gate measures. Its n leave days from 2026-10-01 reach 2029 from n = 823 on: from there it is
 * `limitsPlan(n)` unchanged, below it gets one more whole leave day, on 2029-01-02.
 */
function settingsCheckInput(n: number): string {
  const text = limitsPlan(n);
  const file = JSON.parse(text) as { plan: { days: { date: string; take: string }[] } };
  if (file.plan.days.some((day) => dayFromIso(day.date) >= AFTER_TWO_YEARS)) return text;
  file.plan.days.push({ date: isoFromDay(AFTER_TWO_YEARS + 1), take: "1" });
  return JSON.stringify(file);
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

/** How often the scenario of the events repeats its work, which then outweighs the read of its input and V8's compilation. */
const EVENT_RUNS = 200;

/** The range of n months (n <= 36) from 2027 with leave on each of its days, as a plan file writes them. */
function longRun(n: number): { readonly range: { readonly from: string; readonly to: string }; readonly days: readonly { readonly date: string; readonly take: string }[] } {
  const first = dayFromYmd(2027, 1, 1);
  const end = dayFromYmd(2027 + Math.floor(n / 12), (n % 12) + 1, 1);
  const days = Array.from({ length: end - first }, (_, i) => ({ date: isoFromDay(first + i), take: "1" }));
  return { range: { from: "2027-01", to: isoFromDay(end - 1).slice(0, 7) }, days };
}

/**
 * The computed result of a plan of n months (n <= 36) with leave on each of its days, for the events of its calendar
 * file: one run of days over the whole period. A day holds only what the events read.
 */
function icsEventsInput(n: number): string {
  const file = read(planFile({ ...longRun(n) }));
  if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
  const result = computePlan(planInput(file));
  const shown = result.days.map(({ day, inPeriod, facts, required, evaluation }) => ({
    day, inPeriod, facts: { holidays: facts.holidays }, required: { value: required.value }, evaluation: { cost: evaluation.cost, charged: evaluation.charged },
  }));
  return JSON.stringify({ result: { days: shown }, leave: file.plan.days });
}

/** The events of a computed plan with runs of days and with times, both with holidays. Throws if the leave isn't one run of days. */
function eventsOf(text: string): void {
  const { result, leave } = JSON.parse(text) as { result: PlanResult; leave: LeaveDay[] };
  for (let i = 0; i < EVENT_RUNS; i++) {
    for (const timed of [false, true]) {
      const { events } = icsEvents(result, leave, { timed, stretches: true, holidays: true });
      const runs = events.filter((event) => event.kind === "leave").length;
      if (timed ? runs < 2 : runs !== 1) throw new Error("perf scenario input is not one run of days");
    }
  }
}

/** The events of `icsEventsInput(n)` with runs of days and with times, for the text of its calendar file. */
function icsWriteInput(n: number): string {
  const { result, leave } = JSON.parse(icsEventsInput(n)) as { result: PlanResult; leave: LeaveDay[] };
  return JSON.stringify([false, true].map((timed) => icsEvents(result, leave, { timed, stretches: true, holidays: true }).events));
}

/** How often the scenarios of the text and of the request repeat their work, for the same reason as `EVENT_RUNS`. */
const WRITE_RUNS = 20;

/** The text of the calendar files of `icsWriteInput`. Throws if an input has no leave event. */
function textOf(text: string): void {
  const plan = { id: "plan", revision: 1, period: { from: { year: 2027, month: 1 }, to: { year: 2029, month: 12 } } };
  const files = JSON.parse(text) as (LeaveEvent | HolidayEvent)[][];
  for (let i = 0; i < WRITE_RUNS; i++) {
    for (const events of files) {
      const placed = placeEvents(plan, events, DEFAULT_HALVES, "Europe/Berlin");
      const ics = writeIcs({ plan, name: "Urlaub", stamp: "20270101T000000Z", zone: "Europe/Berlin", events: placed.map((event) => ({ placed: event, title: "Urlaub", uid: "uid" })) });
      if (!ics.includes("X-RESTLOS-SPAN")) throw new Error("perf scenario input has no leave event");
    }
  }
}

/** A plan of n months (n <= 36) with leave on each of its days. */
const longRunPlan = (n: number): string => planFile({ ...longRun(n) });

/**
 * The worker's answers to a request for the events of the calendar file, with runs of days and with times, both with
 * holidays, as a dialog asks while its choices change. Throws if they hold no leave.
 */
function icsRequest(text: string): void {
  const { session } = opened(text);
  for (let i = 0; i < WRITE_RUNS; i++) {
    for (const timed of [false, true]) {
      const { placed } = session.icsEvents({ timed, stretches: true, holidays: true }, DEFAULT_HALVES, "Europe/Berlin");
      if (!placed.some(({ event }) => event.kind === "leave")) throw new Error("perf scenario plan has no placed leave");
    }
  }
}

/**
 * A plan of n months (n <= 36) with leave on each of its days but Fridays, and ½ in the morning on Wednesdays: a row of
 * the leave overview per week, each with a partial day.
 */
function weeklyRunsPlan(n: number): string {
  const { range, days } = longRun(n);
  const weekly = days.flatMap((day) => {
    const weekday = weekdayOf(dayFromIso(day.date));
    if (weekday === "fri") return [];
    return [weekday === "wed" ? { ...day, take: "1/2", part: "start" } : day];
  });
  return planFile({ range, days: weekly });
}

/** The computed result of `weeklyRunsPlan(n)`, for the leave overview. A day holds only what the overview reads. */
function overviewInput(n: number): string {
  const file = read(weeklyRunsPlan(n));
  if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
  const result = computePlan(planInput(file));
  const shown = result.days.map(({ day, inPeriod, required, evaluation }) => ({
    day, inPeriod, required: { value: required.value }, evaluation: { cost: evaluation.cost, charged: evaluation.charged },
  }));
  return JSON.stringify({ days: shown, totals: result.totals });
}

/** The rows of the leave overview of a computed plan, and the lines with every other row ticked. Throws without rows that have partial days. */
function overviewOf(text: string): void {
  const result = JSON.parse(text) as PlanResult;
  for (let i = 0; i < EVENT_RUNS; i++) {
    const overview = overviewRows(result);
    if (overview.rows.length < 2 || !overview.rows.some((row) => row.partial.length > 0)) throw new Error("perf scenario input gives no rows with partial days");
    overviewLines(overview, new Set(overview.rows.filter((_, k) => k % 2 === 0).map((row) => row.id)));
  }
}

/**
 * The worker's answers to a request for the leave overview, with all rows and with every other row ticked, as the
 * print dialog asks while its ticks change. Throws if the plan gives fewer than two rows.
 */
function printRequest(text: string): void {
  const { session } = opened(text);
  for (let i = 0; i < WRITE_RUNS; i++) {
    const all = session.printOverview(undefined);
    if (all.lines.length < 2) throw new Error("perf scenario plan gives fewer than two rows");
    session.printOverview(all.rows.filter((_, k) => k % 2 === 0).map((row) => row.id));
  }
}

/**
 * How often the scenario of the Typst data repeats the builder, for the same reason as `EVENT_RUNS`: the plan's read and
 * the overview's answers happen once, before the runs, so the builder's work outweighs them.
 */
const TYPST_RUNS = 10;

/** The German catalog's messages, each parsed once, as the page keeps them. */
const formatters = new Map<string, IntlMessageFormat>();
function translate(key: string, args?: Record<string, string | number>): string {
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    formatter = new IntlMessageFormat((de as Record<string, string>)[key] ?? key, "de");
    formatters.set(key, formatter);
  }
  return String(formatter.format(args));
}

/**
 * The data the Typst templates read, for the leave overview with every other row ticked and for both wall sheets with
 * calendar weeks, the sources and the allowance line, as the print dialog's download builds it. Throws if the plan gives
 * no rows with partial days.
 */
function typstDataOf(text: string): void {
  const session = new Session();
  const outcome = session.open(text, false);
  if (outcome.kind !== "plan") throw new Error(`perf scenario plan doesn't open (${outcome.kind})`);
  const { result, meta } = outcome.state;
  const all = session.printOverview(undefined);
  if (all.rows.length < 2 || !all.rows.some((row) => row.partial.length > 0)) throw new Error("perf scenario plan gives no rows with partial days");
  const overview = session.printOverview(all.rows.filter((_, k) => k % 2 === 0).map((row) => row.id));
  const input = { result, meta, period: meta.period, language: "de", t: translate, locale: "de" } as const;
  for (let i = 0; i < TYPST_RUNS; i++) {
    typstData({ sheet: "overview", heading: "Urlaubsübersicht", name: "Alex", signatures: true, date: result.period.from, overview }, input);
    for (const sheet of ["band", "tiles"] as const) typstData({ sheet, heading: "Urlaub", weeks: true, align: true, sources: true, allowance: true }, input);
  }
}

/** The data of `typstDataOf` for `weeklyRunsPlan(n)`: the leave overview's, the year band's and the month tiles', as a JSON list. */
function typstWriteInput(n: number): string {
  const session = new Session();
  const outcome = session.open(weeklyRunsPlan(n), false);
  if (outcome.kind !== "plan") throw new Error(`perf scenario plan doesn't open (${outcome.kind})`);
  const { result, meta } = outcome.state;
  const all = session.printOverview(undefined);
  const overview = session.printOverview(all.rows.filter((_, k) => k % 2 === 0).map((row) => row.id));
  const input = { result, meta, period: meta.period, language: "de", t: translate, locale: "de" } as const;
  return JSON.stringify([
    typstData({ sheet: "overview", heading: "Urlaubsübersicht", name: "Alex", signatures: true, date: result.period.from, overview }, input),
    ...(["band", "tiles"] as const).map((sheet) => typstData({ sheet, heading: "Urlaub", weeks: true, align: true, sources: true, allowance: true }, input)),
  ]);
}

/** A template for each sheet, as the writers check it, and a library of a few lines: their size doesn't grow with the plan. */
const TYPST_LIBRARY = '#let rl-t(data, key) = data.texts.at(key)\n';
const typstTemplate = (sheet: SheetKind): TypstTemplate => ({
  id: sheet,
  name: sheet,
  text: `#import "restlos.typ": *\n// restlos-template: api=1 typst=0.14 sheet=${sheet} name=${sheet}\n#let sheet(data: none, body) = body\n`,
});

/** How often the scenario of the Typst writers repeats its work: twice is enough to outweigh the read of its input. */
const TYPST_WRITE_RUNS = 2;

/** The single file and the project zip of each data of `typstWriteInput`, `TYPST_WRITE_RUNS` times. Throws for a list without the three sheets' data. */
function typstWrite(text: string): void {
  const all = JSON.parse(text) as TypstFileData[];
  if (all.length !== 3) throw new Error("perf scenario input has no data of the three sheets");
  const readme = { name: "LIESMICH.txt", text: "Typst\n" } as const;
  for (let i = 0; i < TYPST_WRITE_RUNS; i++) {
    for (const data of all) {
      const template = typstTemplate(data.sheet);
      singleFile({ library: TYPST_LIBRARY, template, data, images: false });
      zipStore(projectFiles({ library: TYPST_LIBRARY, template, data, images: {}, readme }));
    }
  }
}

/** The bytes of one image of `typstImagesInput` for each n: two images of 2048 × n bytes, 1 MB together at 16 × the base. */
const TYPST_IMAGE_BYTES = 2048;

/**
 * The year band's data of `typstWriteInput(1)` and an own template's two images in Base64, as the plan file stores
 * them, as a JSON object: the images grow with n, the data doesn't.
 */
function typstImagesInput(n: number): string {
  const [, band] = JSON.parse(typstWriteInput(1)) as TypstFileData[];
  const bytes = new Uint8Array(TYPST_IMAGE_BYTES * n);
  for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 31 + 7) % 251;
  const data = encodeBase64(bytes);
  return JSON.stringify({ data: band, images: { "logo.png": data, "stamp.png": data } });
}

/**
 * An own template with images written as the download writes it: the single file with the images as Base64 in its
 * data, and the project zip with the decoded images under `images/`. Throws for an input without the two images.
 */
function typstImagesWrite(text: string): void {
  const { data, images } = JSON.parse(text) as { data: TypstFileData; images: Record<string, string> };
  const keys = Object.keys(images);
  if (keys.length !== 2) throw new Error("perf scenario input has not the two images");
  const template = typstTemplate(data.sheet);
  const base64 = Object.fromEntries(keys.map((key) => [key, { base64: images[key]! }]));
  singleFile({ library: TYPST_LIBRARY, template, data: { ...data, images: base64 }, images: true });
  const bytes = Object.fromEntries(keys.map((key) => [key, decodeBase64(images[key]!)]));
  zipStore(projectFiles({ library: TYPST_LIBRARY, template, data, images: bytes, readme: { name: "LIESMICH.txt", text: "Typst\n" } }));
}

/** The plan on screen of `ownIcs:longRun`, which reads another plan's calendar file. */
const OWN_ICS_CURRENT = { id: "current", revision: 1 };

/** How often the scenario of the read back repeats its work, for the same reason as `EVENT_RUNS`. */
const OWN_ICS_RUNS = 10;

/**
 * The calendar files of `longRunPlan(n)` as the app writes them, one with an event per day and one with times, as a
 * JSON list of their texts: n months (n <= 36) of leave on each working day.
 */
function ownIcsInput(n: number): string {
  const file = read(longRunPlan(n));
  if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
  const result = computePlan(planInput(file));
  const plan = { id: file.id, revision: file.revision, period: file.plan.range };
  return JSON.stringify(
    [false, true].map((timed) => {
      const { events } = icsEvents(result, file.plan.days, { timed, stretches: false, holidays: true });
      const placed = placeEvents(plan, events, DEFAULT_HALVES, "Europe/Berlin");
      return writeIcs({ plan, name: "Urlaub", stamp: "20270101T000000Z", zone: "Europe/Berlin", events: placed.map((event, i) => ({ placed: event, title: "Urlaub", uid: String(i) })) });
    }),
  );
}

/** The read of the calendar files of `ownIcsInput` as leave from another plan. Throws if one isn't taken whole. */
function ownIcsRead(text: string): void {
  const files = JSON.parse(text) as string[];
  for (let i = 0; i < OWN_ICS_RUNS; i++) {
    for (const ics of files) {
      const result = readOwnIcs(ics, OWN_ICS_CURRENT, undefined, "Urlaub");
      if (typeof result === "string" || !result.ok) throw new Error("perf scenario input is refused");
      if (result.entries.length === 0 || result.changed !== 0) throw new Error("perf scenario input isn't taken whole");
    }
  }
}

/** The 36 months of the scenarios of a source's calendar file. */
const SOURCE_MONTHS = { from: { year: 2027, month: 1 }, to: { year: 2029, month: 12 } } as const;

/**
 * A plan of 36 months from 2027 with one source of mandatory leave of n entries (n <= 2000), in turn: a whole day, a
 * quarter day, a yearly date with an exception, a week of a month on three weekdays every year, and half days over
 * three days. They spread over the 36 months, so the events have single days, yearly and weekly repeats and times.
 */
function sourceLongRunPlan(n: number): string {
  const first = dayFromYmd(2027, 1, 1);
  const entries = Array.from({ length: n }, (_, i) => {
    const date = isoFromDay(first + ((i * 7) % (3 * 365)));
    const month = (i % 12) + 1;
    const day = (i % 22) + 1;
    switch (i % 5) {
      case 0:
        return { date, take: "1" };
      case 1:
        return { date, take: "1/4", part: "start" };
      case 2:
        return { match: { type: "fixed", month, day }, validFrom: 2027, except: [isoFromDay(dayFromYmd(2028, month, day))], take: "1" };
      case 3:
        return { match: { type: "range", from: { type: "fixed", month, day }, to: { type: "fixed", month, day: day + 6 }, weekdays: ["mon", "wed", "fri"] }, take: "1" };
      default:
        return { match: { type: "range", from: { type: "once", date }, days: 3 }, take: "1/2", part: "end" };
    }
  });
  const source = { id: "kita", name: "Kita", type: "mandatory", color: { slot: "accent-1" }, visible: true, entries };
  return planFile({ range: { from: "2027-01", to: "2029-12" } }, { sources: [source] });
}

/** The source of `sourceLongRunPlan(n)` as the reader loads it. */
function sourceLongRunInput(n: number): string {
  const file = read(sourceLongRunPlan(n));
  if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
  return JSON.stringify(file.sources[0]);
}

/** The events of a source's calendar file over 36 months. Throws if they hold no repeat or no timed event. */
function sourceEventsOf(text: string): void {
  const source = JSON.parse(text) as ExportedSource;
  for (let i = 0; i < OWN_ICS_RUNS; i++) {
    const { events } = sourceEvents(source, SOURCE_MONTHS, SOURCE_MONTHS);
    if (!events.some((event) => event.repeat !== undefined) || !events.some((event) => event.position !== undefined)) {
      throw new Error("perf scenario source has no repeat or no timed event");
    }
  }
}

/**
 * The months of a request for a source's calendar file: the first year of the 36, whose events stay under the most
 * entries a source's file may give at every size the gate measures, so that every event is placed.
 */
const REQUEST_MONTHS = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } } as const;

/** The worker's answers to a request for the events of a source's calendar file over 12 months. Throws if they hold no repeat. */
function sourceIcsRequest(text: string): void {
  const { session } = opened(text);
  for (let i = 0; i < OWN_ICS_RUNS; i++) {
    const { placed } = session.sourceIcsEvents("kita", REQUEST_MONTHS, DEFAULT_HALVES, "Europe/Berlin");
    if (!placed.some(({ event }) => event.repeat !== undefined)) throw new Error("perf scenario source has no placed repeat");
  }
}

/**
 * A plan file with 20 templates, each with two SVG images of 64 × n bytes that the reader keeps: an XML declaration,
 * a comment, and `<use>` elements with local links and a local `url()`, so the content check scans every byte. At
 * 16 × the base the file is near its size limit.
 */
function templateImagesPlan(n: number): string {
  const head = '<?xml version="1.0" encoding="UTF-8"?>\n<!-- made for the perf gate -->\n<svg xmlns="http://www.w3.org/2000/svg">';
  const element = '<use href="#a" style="fill:url(#g)"/>\n';
  const tail = "</svg>";
  const size = 64 * n;
  const body = element.repeat(Math.floor((size - head.length - tail.length) / element.length));
  const text = `${head}${body}${tail}`.padEnd(size, " ");
  // The SVG is ASCII: each character is one byte for `btoa`.
  const data = (globalThis as unknown as { btoa(binary: string): string }).btoa(text);
  const templates = Array.from({ length: 20 }, (_, i) => ({
    id: `t${String(i)}`,
    name: `Vorlage ${String(i)}`,
    api: 1,
    typst: ">=0.14",
    typ: '#import "restlos.typ": *\n',
    images: ["a.svg", "b.svg"].map((name) => ({ name, type: "image/svg+xml", data })),
  }));
  return planFile({}, { templates });
}

/** The first two lines of a template of the leave overview. */
const TEMPLATE_HEAD = '#import "restlos.typ": *\n// restlos-template: api=1 typst=0.14 sheet=overview name=Perf\n';

/** A template's text of `bytes` bytes, at least the head's: lines with calls, a comment and code. */
function templateText(bytes: number): string {
  const lines = '#image("logo.png")\n// a comment with read("x")\n#let d = json(bytes("{}"))\n#csv("rows.csv")\n';
  return (TEMPLATE_HEAD + lines.repeat(Math.ceil(bytes / lines.length))).slice(0, bytes);
}

/**
 * A plan with 19 templates and the 20th to add, each with a text of 512 × n bytes and a PNG of 1024 × n bytes: at
 * 16 × the base, the file with the 20th is near its size limit, which the edit checks by writing it.
 */
function templateAddInput(n: number): string {
  const node = globalThis as unknown as { btoa(binary: string): string };
  const data = node.btoa(`\x89PNG\r\n\x1a\n${"\0".repeat(1024 * n - 8)}`);
  const typ = templateText(512 * n);
  const template = (i: number): Template => ({ id: `t${String(i)}`, name: `Vorlage ${String(i)}`, api: 1, typst: ">=0.14", typ, images: [{ name: "logo.png", type: "image/png", data }] });
  const file = read(planFile({}));
  if (file.kind !== "plan") throw new Error("perf scenario input is not a plan file");
  return JSON.stringify({ file: { ...file, templates: Array.from({ length: 19 }, (_, i) => template(i)) }, template: template(19) });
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
    name: "readTemplates:images",
    base: 128,
    input: templateImagesPlan,
    run: (text) => {
      const file = read(text);
      // Without the images kept, the scenario would measure only their drops.
      if (file.templates.length !== 20 || file.templates.some((template) => template.images?.length !== 2)) {
        throw new Error("perf scenario input drops template images");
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
      // Over the size limit with its long notes from `COMPACT_NOTES` notes on, at 8× and 16× the base: written with
      // indentation first, then without. At 4× the base, 500 notes stay under the limit and are written with
      // indentation only, so the work added from 4× to 8× holds the compact pass at 8× too and the increment ratio
      // comes out lower than linear work would give; no input at 4× can reach the limit while the inputs at 8× and
      // 16×, which the baseline counted, stay as they are.
      const file = JSON.parse(text) as PlanFile;
      if (!writeFile(file).startsWith('{"schema"') && file.plan.notes.length >= COMPACT_NOTES) throw new Error("perf scenario input is not written compact");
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
    name: "ruleSetDiff:limits",
    base: 125,
    input: ruleSetDiffInput,
    run: (text) => {
      const { plan, ruleSet } = JSON.parse(text) as { plan: PlanFile; ruleSet: RuleSetFile };
      ruleSetDiff(plan, ruleSet);
    },
  },
  {
    name: "ruleSetUpdate:limits",
    base: 125,
    input: ruleSetUpdateInput,
    run: (text) => {
      const { plan, ruleSet, chosen } = JSON.parse(text) as { plan: PlanFile; ruleSet: RuleSetFile; chosen: RowKey[] };
      applyRuleSetUpdate(plan, ruleSet, new Set(chosen));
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
    // A note replaced on a plan with n notes of 2000 code points: the size check writes the whole file.
    name: "edit:noteLimitsPlan",
    base: 125,
    input: (n) => modelJson(fullNotesPlan(n)),
    run: (text) => {
      const file = JSON.parse(text) as PlanFile;
      if (applyEdit(file, { kind: "note", day: EDITED_DAY, text: fullNote(1) }) === file) throw new Error("perf scenario note isn't replaced");
    },
  },
  {
    // An override replaced on `limitsPlan` with its n overrides.
    name: "edit:overrideLimitsPlan",
    base: 125,
    input: (n) => modelJson(limitsPlan(n)),
    run: (text) => {
      const file = JSON.parse(text) as PlanFile;
      if (applyEdit(file, { kind: "override", day: EDITED_DAY, required: 240, part: "end" }) === file) throw new Error("perf scenario override isn't replaced");
    },
  },
  {
    // A day taken out of a time-off need on a plan at the limits: two match entries get their 400th `except` date,
    // and the size check writes the whole file.
    name: "edit:needExceptionLimits",
    base: 125,
    input: needExceptionInput,
    run: (text) => {
      const file = JSON.parse(text) as PlanFile;
      if (applyEdit(file, { kind: "needException", day: EXCEPTION_DAY, sourceIds: ["s49"] }) === file) throw new Error("perf scenario exception isn't added");
    },
  },
  {
    // An exception taken back on the same plan: the edit walks the need's entries, takes the latest `except` date out
    // of both, and checks the calendar sources' days in the computation window.
    name: "edit:needExceptionRemoveLimits",
    base: 125,
    input: needExceptionInput,
    run: (text) => {
      const file = JSON.parse(text) as PlanFile;
      const need = file.sources.at(-1);
      const first = need?.entries[0];
      const day = first !== undefined && "except" in first ? first.except?.at(-1) : undefined;
      if (need === undefined || day === undefined) throw new Error("perf scenario need has no exception");
      if (applyEdit(file, { kind: "needExceptionRemove", day, sourceId: need.id }) === file) throw new Error("perf scenario exception isn't removed");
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
    // The worker's check of a template added to a plan with 19 others: it reads the template back as the reader
    // would and writes the whole file without indentation for its size.
    name: "templateEdit:add",
    base: 16,
    input: templateAddInput,
    run: (text) => {
      const { file, template } = JSON.parse(text) as { file: PlanFile; template: Template };
      if (applyEdit(file, { kind: "templateAdd", template }).templates.length !== 20) throw new Error("perf scenario template isn't added");
    },
  },
  {
    // The page's load of a template file of 2048 × n bytes, its limit at 16 × the base, and its calls.
    name: "templateLoad:large",
    base: 16,
    input: (n) => templateText(2048 * n),
    run: (text) => {
      if (!("sheet" in loadTemplate(text, "perf.typ"))) throw new Error("perf scenario template is refused");
      if (templateCalls(text).length !== 2) throw new Error("perf scenario template has other calls");
    },
  },
  {
    // The Vorlagen page's check of a picked PNG of 4096 × n bytes, its limit of 1 MB at 16 × the base: its magic
    // bytes and its Base64 for the edit.
    name: "templateImage:encode",
    base: 16,
    input: (n) => `\x89PNG\r\n\x1a\n${"\0".repeat(4096 * n - 8)}`,
    run: (text) => {
      const bytes = new Uint8Array(text.length);
      for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
      const data = encodeBase64(bytes);
      if (imageProblem({ name: "logo.png", type: "image/png", data }, bytes) !== undefined || data.length !== Math.ceil(bytes.length / 3) * 4) throw new Error("perf scenario image is refused");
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
    // The worker's rows of the list of notes and days changed by hand: n notes of 2000 code points, n overrides and
    // 12 time-off needs with floor(n / 5) exceptions each, more than the list's 2000 exception rows, built
    // `BY_HAND_LISTS` times after one open.
    name: "session:byHandListLimitsPlan",
    base: 125,
    input: byHandInput,
    run: byHandList,
  },
  {
    // The worker's check of the Plan settings dialog before an edit that touches the leave.
    name: "settingsCheck:limitsPlan",
    base: 125,
    input: settingsCheckInput,
    run: settingsCheck,
  },
  {
    // The read of the computed plan's JSON is part of the count; the computation isn't.
    name: "icsEvents:longRun",
    base: 2,
    input: icsEventsInput,
    run: eventsOf,
  },
  {
    // The events' clock times go through Intl; the read of the events' JSON is part of the count.
    name: "icsWrite:longRun",
    base: 2,
    input: icsWriteInput,
    run: textOf,
  },
  {
    // The worker's whole path; the read of the plan and its first computation are part of the count.
    name: "icsRequest:longRun",
    base: 2,
    input: longRunPlan,
    run: icsRequest,
  },
  {
    // The read of the computed plan's JSON is part of the count; the computation isn't.
    name: "overview:longRun",
    base: 2,
    input: overviewInput,
    run: overviewOf,
  },
  {
    // The worker's whole path; the read of the plan and its first computation are part of the count.
    name: "printRequest:longRun",
    base: 2,
    input: weeklyRunsPlan,
    run: printRequest,
  },
  {
    // The builder on the page, run `TYPST_RUNS` times; the read of the plan, its first computation and the overview's answers are counted once.
    name: "typstData:longRun",
    base: 2,
    input: weeklyRunsPlan,
    run: typstDataOf,
  },
  {
    // The writers of the Typst export on the page, the single file and the project zip of each sheet's data.
    name: "typstWrite:longRun",
    base: 2,
    input: typstWriteInput,
    run: typstWrite,
  },
  {
    // The writers of the Typst export with an own template's images: the Base64 through the single file's JSON check,
    // and the decoded bytes through the zip's CRC. The read of the input and the decode are part of the count.
    name: "typstWrite:images",
    base: 16,
    input: typstImagesInput,
    run: typstImagesWrite,
  },
  {
    // The worker's read of a calendar file of restlos as leave from another plan; ical.js's parse is part of the count.
    name: "ownIcs:longRun",
    base: 2,
    input: ownIcsInput,
    run: ownIcsRead,
  },
  {
    // The read of the source's JSON is part of the count.
    name: "sourceEvents:longRun",
    base: 100,
    input: sourceLongRunInput,
    run: sourceEventsOf,
  },
  {
    // The worker's whole path, with the keys; the read of the plan and its first computation are part of the count.
    name: "sourceIcsRequest:longRun",
    base: 100,
    input: sourceLongRunPlan,
    run: sourceIcsRequest,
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
