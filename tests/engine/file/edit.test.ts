// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computationWindow, computePlan } from "../../../src/engine/counting/plan";
import type { PlanPeriod } from "../../../src/engine/counting/types";
import { dayFromIso, isoFromDay } from "../../../src/engine/days";
import { EditError, applyEdit, type EditFailure, type PlanEdit } from "../../../src/engine/file/edit";
import { LIMITS } from "../../../src/engine/file/limits";
import { expandSources, planInput } from "../../../src/engine/file/model";
import { readFile } from "../../../src/engine/file/read";
import type { Color, FileSource, PlanFile } from "../../../src/engine/file/types";
import { writeFile } from "../../../src/engine/file/write";

const d = dayFromIso;
const FULL = 480;
const WEEK = { mon: FULL, tue: FULL, wed: 240, thu: FULL, fri: 0, sat: 0, sun: 0 };

/** The model `readFile` gives of the example plan; expects no report entry. */
function examplePlan(): PlanFile {
  const read = readFile(readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8"));
  if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.refusal)}`);
  expect(read.report).toEqual([]);
  if (read.file.kind !== "plan") throw new Error("not a plan");
  return read.file;
}

/** Writes and reads `file` back; expects the report codes `codes` (none by default) and the same text on a second write. */
function roundTrip(file: PlanFile, codes: readonly string[] = []): void {
  const text = writeFile(file);
  const read = readFile(text);
  if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.refusal)}`);
  expect(read.report.map((entry) => entry.code)).toEqual(codes);
  expect(writeFile(read.file)).toBe(text);
}

/** The result of an edit that must succeed; it reads back without a report entry. */
function applied(file: PlanFile, edit: PlanEdit): PlanFile {
  const result = applyEdit(file, edit);
  roundTrip(result);
  return result;
}

/** The reason of the EditError that `edit` throws on `file`; expects `file` to be unchanged. */
function refusal(file: PlanFile, edit: PlanEdit): EditFailure {
  const before = writeFile(file);
  try {
    applyEdit(file, edit);
  } catch (error) {
    expect(error).toBeInstanceOf(EditError);
    expect(error).toBeInstanceOf(RangeError);
    expect(writeFile(file)).toBe(before);
    return (error as EditError).reason;
  }
  throw new Error("Nothing was thrown");
}

const months = (from: string, to: string): PlanPeriod => {
  const month = (text: string) => ({ year: Number(text.slice(0, 4)), month: Number(text.slice(5, 7)) });
  return { from: month(from), to: month(to) };
};

function infoSource(id: string, entries: FileSource["entries"] = []): FileSource {
  return { id, name: id, type: "info", color: { slot: "accent-1" }, visible: true, entries };
}

/** A range entry from `from` for `count` days. */
const range = (from: number, count: number): FileSource["entries"][number] => ({
  match: { type: "range", from: { type: "once", date: isoFromDay(from) }, to: { type: "once", date: isoFromDay(from + count - 1) } },
});

/** The source days of `file` in its computation window. */
function sourceDays(file: PlanFile): number {
  const window = computationWindow(file.plan.range);
  return expandSources(file.sources, window.from, window.to, Infinity)?.length ?? 0;
}

/**
 * An info source whose entries bring `file`'s source days to `total`. Each entry covers at most one calendar
 * year's part of the computation window, because a range ends in the year it starts or in the next one.
 */
function sourceUpTo(file: PlanFile, total: number): FileSource {
  const window = computationWindow(file.plan.range);
  const pieces: { from: number; count: number }[] = [];
  for (let from = window.from; from <= window.to; ) {
    const to = Math.min(window.to, d(`${isoFromDay(from).slice(0, 4)}-12-31`));
    pieces.push({ from, count: to - from + 1 });
    from = to + 1;
  }
  let missing = total - sourceDays(file);
  const entries: FileSource["entries"][number][] = [];
  for (let i = 0; missing > 0; i++) {
    const piece = pieces[i % pieces.length] as { from: number; count: number };
    const count = Math.min(missing, piece.count);
    entries.push(range(piece.from, count));
    missing -= count;
  }
  return infoSource("filler", entries);
}

describe("applyEdit: settings", () => {
  it("each field gives its value and keeps every other part of the file", () => {
    const file = examplePlan();
    const name = applied(file, { kind: "settings", name: "Meine Firma" });
    expect(name.contract.name).toEqual({ de: "Meine Firma", en: "Meine Firma" });
    expect(name.contract.region).toBe(file.contract.region);
    expect(name.contract.week).toBe(file.contract.week);
    expect(name.contract.rules).toBe(file.contract.rules);
    expect(name.contract.references).toBe(file.contract.references);
    expect(name.sources).toBe(file.sources);
    expect(name.plan).toBe(file.plan);
    expect(name.templates).toBe(file.templates);
    expect(name.theme).toBe(file.theme);
    expect(name.ruleSet).toBe(file.ruleSet);

    const unnamed = applied(file, { kind: "settings", name: "" });
    expect("name" in unnamed.contract).toBe(false);
    expect(unnamed.contract.description).toBe(file.contract.description);

    const state = applied(file, { kind: "settings", state: "BW", options: {} });
    expect(state.contract.region).toEqual({ country: "DE", state: "BW" });
    expect(state.contract.week).toBe(file.contract.week);
    expect(state.sources).toBe(file.sources);
    expect(state.plan).toBe(file.plan);

    const options = applied(file, { kind: "settings", options: { assumption: false, augsburg: true } });
    expect(options.contract.region).toEqual({ country: "DE", state: "BY", options: { augsburg: true } });

    const unit = applied(file, { kind: "settings", minUnit: 120 });
    expect(unit.contract.minUnit).toBe(120);
    expect(unit.contract.region).toBe(file.contract.region);
    expect(unit.plan).toBe(file.plan);

    const longer = applied(file, { kind: "settings", range: months("2027-01", "2028-06") });
    expect(longer.plan.range).toEqual(months("2027-01", "2028-06"));
    expect(longer.plan.days).toBe(file.plan.days);
    expect(longer.plan.notes).toBe(file.plan.notes);
    expect(longer.plan.allowance).toBe(file.plan.allowance);
    expect(longer.contract).toBe(file.contract);
    expect(longer.sources).toBe(file.sources);

    const allowance = applied(file, { kind: "settings", allowance: 25 * FULL });
    expect(allowance.plan.allowance).toBe(25 * FULL);
    expect(allowance.plan.range).toBe(file.plan.range);
    expect(allowance.contract).toBe(file.contract);
  });

  it("the week is one entry from the period's first day; without it the entries stay", () => {
    const file = examplePlan();
    const week = applied(file, { kind: "settings", week: WEEK });
    expect(week.contract.week).toEqual([{ from: d("2027-01-01"), required: WEEK }]);
    expect(week.contract.region).toBe(file.contract.region);

    const both = applied(file, { kind: "settings", week: WEEK, range: months("2026-12", "2027-12") });
    expect(both.contract.week).toEqual([{ from: d("2026-12-01"), required: WEEK }]);

    const moved = applied(file, { kind: "settings", range: months("2026-12", "2027-12") });
    expect(moved.contract.week).toBe(file.contract.week);
  });

  it("refuses values the reader refuses, with the file unchanged", () => {
    const file = examplePlan();
    expect(refusal(file, { kind: "settings", range: months("2027-01", "2030-01") })).toBe("range");
    expect(refusal(file, { kind: "settings", range: months("2027-05", "2027-04") })).toBe("range");
    expect(refusal(file, { kind: "settings", range: { from: { year: 2027, month: 13 }, to: { year: 2028, month: 1 } } })).toBe("range");
    expect(refusal(file, { kind: "settings", allowance: 401 * FULL })).toBe("allowance");
    expect(refusal(file, { kind: "settings", allowance: -1 })).toBe("allowance");
    expect(refusal(file, { kind: "settings", allowance: 0.5 })).toBe("allowance");
    for (const minUnit of [0, 7, 481, 1.5]) expect(refusal(file, { kind: "settings", minUnit })).toBe("minUnit");
    expect(refusal(file, { kind: "settings", week: { ...WEEK, mon: 481 } })).toBe("week");
    expect(refusal(file, { kind: "settings", state: "ZZ" })).toBe("state");
    expect(refusal(file, { kind: "settings", options: { nothing: true } })).toBe("options");
    // The plan's local rules are Bavarian; they don't apply in another state.
    expect(refusal(file, { kind: "settings", state: "NW" })).toBe("options");
    expect(refusal(file, { kind: "settings", name: "x".repeat(LIMITS.shortText + 1) })).toBe("name");
  });

  it("options that mean the plan's own keep the region, false flags included", () => {
    const base = examplePlan();
    const file: PlanFile = { ...base, contract: { ...base.contract, region: { country: "DE", state: "BY", options: { augsburg: false } } } };
    roundTrip(file);
    for (const options of [{ augsburg: false }, {}, { assumption: false }]) {
      const same = applyEdit(file, { kind: "settings", options });
      expect(same.contract).toBe(file.contract);
    }
    expect(applyEdit(file, { kind: "settings", state: "BY", options: {} }).contract).toBe(file.contract);
    expect(applied(file, { kind: "settings", options: { augsburg: true } }).contract.region).toEqual({ country: "DE", state: "BY", options: { augsburg: true } });
  });

  it("the period's limits: 36 months and 400 days of allowance are accepted", () => {
    const file = examplePlan();
    applied(file, { kind: "settings", range: months("2027-01", "2029-12") });
    applied(file, { kind: "settings", allowance: 400 * FULL });
  });

  it("a shorter period leaves the leave outside it, which the counting reports", () => {
    const file = examplePlan();
    const shorter = applyEdit(file, { kind: "settings", range: months("2027-01", "2027-06") });
    expect(shorter.plan.days).toBe(file.plan.days);
    const outside = file.plan.days.filter((entry) => entry.day > d("2027-06-30")).map((entry) => entry.day);
    expect(outside.length).toBeGreaterThan(0);
    const problems = computePlan(planInput(shorter)).problems.filter((problem) => problem.code === "leaveOutsidePeriod");
    expect(problems.map((problem) => problem.day)).toEqual(outside);
    roundTrip(shorter, outside.map(() => "outsidePeriod"));
  });

  it("a period whose computation window takes the source days over the limit is refused", () => {
    // A yearly entry on 1 June has one day in the window of 2027 and two in that of 2027 to 2028.
    const base = applied(examplePlan(), { kind: "sourceAdd", source: infoSource("yearly", [{ match: { type: "fixed", month: 6, day: 1 } }]) });
    const file = applied(base, { kind: "sourceAdd", source: sourceUpTo(base, LIMITS.sourceDays) });
    expect(sourceDays(file)).toBe(LIMITS.sourceDays);
    expect(refusal(file, { kind: "settings", range: months("2027-01", "2028-12") })).toBe("sourceDays");
  });
});

describe("applyEdit: sources", () => {
  it("rename, colour and visibility change only their source", () => {
    const file = examplePlan();
    const [project, previous] = file.sources;
    const renamed = applied(file, { kind: "sourceRename", id: "project", name: "Projekt" });
    expect(renamed.sources[0]).toEqual({ ...project, name: "Projekt" });
    expect(renamed.sources[1]).toBe(previous);
    expect(renamed.contract).toBe(file.contract);
    expect(renamed.plan).toBe(file.plan);

    const coloured = applied(file, { kind: "sourceColor", id: "previous-year", color: { rgb: "#123abc" } });
    expect(coloured.sources[1]).toEqual({ ...previous, color: { rgb: "#123abc" } });
    expect(coloured.sources[0]).toBe(project);

    const hidden = applied(file, { kind: "sourceVisible", id: "project", visible: false });
    expect(hidden.sources[0]).toEqual({ ...project, visible: false });
    expect(hidden.sources[1]).toBe(previous);

    expect(refusal(file, { kind: "sourceRename", id: "project", name: "" })).toBe("name");
    expect(refusal(file, { kind: "sourceRename", id: "project", name: "x".repeat(LIMITS.shortText + 1) })).toBe("name");
    expect(refusal(file, { kind: "sourceColor", id: "project", color: { rgb: "#12345" } })).toBe("source");
    expect(refusal(file, { kind: "sourceColor", id: "project", color: { slot: "Accent 1" } })).toBe("source");
    expect(refusal(file, { kind: "sourceColor", id: "project", color: { slot: "accent-1", rgb: "#123abc" } as unknown as Color })).toBe("source");
  });

  it("move to the first place, to the last place and to its own place", () => {
    const base = examplePlan();
    const file = applied(base, { kind: "sourceAdd", source: infoSource("third") });
    const [project, previous, third] = file.sources;
    const first = applied(file, { kind: "sourceMove", id: "third", to: 0 });
    expect(first.sources).toEqual([third, project, previous]);
    expect(first.sources[0]).toBe(third);
    expect(first.contract).toBe(file.contract);
    const last = applied(file, { kind: "sourceMove", id: "project", to: 2 });
    expect(last.sources).toEqual([previous, third, project]);
    expect(applyEdit(file, { kind: "sourceMove", id: "previous-year", to: 1 })).toBe(file);
    const outside = () => applyEdit(file, { kind: "sourceMove", id: "project", to: 3 });
    expect(outside).toThrow(RangeError);
    try {
      outside();
    } catch (error) {
      expect(error).not.toBeInstanceOf(EditError);
    }
  });

  it("remove", () => {
    const file = examplePlan();
    const removed = applied(file, { kind: "sourceRemove", id: "project" });
    expect(removed.sources).toEqual([file.sources[1]]);
    expect(removed.sources[0]).toBe(file.sources[1]);
    expect(removed.plan).toBe(file.plan);
  });

  it("an unknown id is refused", () => {
    const file = examplePlan();
    const plan = { id: "other", name: "Other", revision: 1 };
    const edits: PlanEdit[] = [
      { kind: "sourceRename", id: "nope", name: "N" },
      { kind: "sourceColor", id: "nope", color: { slot: "accent-1" } },
      { kind: "sourceVisible", id: "nope", visible: false },
      { kind: "sourceMove", id: "nope", to: 0 },
      { kind: "sourceRemove", id: "nope" },
      { kind: "sourceReplace", id: "nope", plan, entries: [] },
      // Only a source of leave from another plan can be replaced.
      { kind: "sourceReplace", id: "project", plan, entries: [] },
    ];
    for (const edit of edits) expect(refusal(file, edit)).toBe("unknownSource");
  });
});

describe("applyEdit: sourceAdd", () => {
  it("adds the source at the end and keeps the other sources", () => {
    const file = examplePlan();
    const added = applied(file, { kind: "sourceAdd", source: infoSource("new", [{ date: d("2027-03-01") }]) });
    expect(added.sources).toHaveLength(3);
    expect(added.sources[0]).toBe(file.sources[0]);
    expect(added.sources[1]).toBe(file.sources[1]);
    expect(added.sources[2]).toEqual(infoSource("new", [{ date: d("2027-03-01") }]));
    expect(added.contract).toBe(file.contract);
    expect(added.plan).toBe(file.plan);
  });

  it("refuses the 51st source", () => {
    let file = examplePlan();
    for (let i = file.sources.length; i < LIMITS.sources; i++) file = applyEdit(file, { kind: "sourceAdd", source: infoSource(`s${String(i)}`) });
    roundTrip(file);
    expect(file.sources).toHaveLength(LIMITS.sources);
    expect(refusal(file, { kind: "sourceAdd", source: infoSource("one-more") })).toBe("sources");
  });

  it("refuses a source of 2001 entries and an entry with 401 except dates", () => {
    const file = examplePlan();
    const dates = (count: number) => Array.from({ length: count }, (_, i) => ({ date: d("2027-01-01") + i }));
    applied(file, { kind: "sourceAdd", source: infoSource("many", dates(LIMITS.entriesPerSource)) });
    expect(refusal(file, { kind: "sourceAdd", source: infoSource("many", dates(LIMITS.entriesPerSource + 1)) })).toBe("entries");
    const entry = (count: number): FileSource["entries"][number] => ({
      match: { type: "fixed", month: 1, day: 4 },
      except: Array.from({ length: count }, (_, i) => d("2027-01-04") + 7 * i),
    });
    applied(file, { kind: "sourceAdd", source: infoSource("except", [entry(LIMITS.exceptPerEntry)]) });
    expect(refusal(file, { kind: "sourceAdd", source: infoSource("except", [entry(LIMITS.exceptPerEntry + 1)]) })).toBe("except");
  });

  it("source days up to the limit are accepted, one more is refused", () => {
    const file = examplePlan();
    const exact = applied(file, { kind: "sourceAdd", source: sourceUpTo(file, LIMITS.sourceDays) });
    expect(sourceDays(exact)).toBe(LIMITS.sourceDays);
    expect(refusal(file, { kind: "sourceAdd", source: sourceUpTo(file, LIMITS.sourceDays + 1) })).toBe("sourceDays");
  });

  it("accepts a valid source as it is", () => {
    const file = examplePlan();
    const source = infoSource("new", [{ date: d("2027-03-01") }]);
    expect(applied(file, { kind: "sourceAdd", source }).sources[2]).toEqual(source);
  });

  it("stores the source as the reader reads it back: sorted entries, no unknown keys", () => {
    const file = examplePlan();
    const source = { ...infoSource("new", [{ date: d("2027-05-01") }, { date: d("2027-03-01") }]), extra: 1 } as unknown as FileSource;
    const added = applied(file, { kind: "sourceAdd", source });
    const stored = added.sources[2] as FileSource;
    expect(stored).toEqual(infoSource("new", [{ date: d("2027-03-01") }, { date: d("2027-05-01") }]));
    expect("extra" in stored).toBe(false);
    const read = readFile(writeFile(added));
    if (!read.ok || read.file.kind !== "plan") throw new Error("not read");
    expect(read.file.sources[2]).toEqual(stored);
    expect(added.sources[0]).toBe(file.sources[0]);
  });

  it("refuses a source the reader would drop or report on", () => {
    const file = examplePlan();
    const bad: FileSource[] = [
      { ...infoSource("long-name"), name: "x".repeat(LIMITS.shortText + 1) },
      { ...infoSource(""), name: "No id" },
      infoSource("x".repeat(LIMITS.shortText + 1)),
      { ...infoSource("bad-rgb"), color: { rgb: "red" } },
      // A holiday that asks for more than a day of work, and an entry with neither a date nor a match.
      { id: "too-much", name: "Too much", type: "holiday", color: { slot: "accent-1" }, visible: true, entries: [{ date: d("2027-03-01"), required: FULL + 1 }] },
      infoSource("no-when", [{ name: "Nothing" } as unknown as FileSource["entries"][number]]),
    ];
    expect(bad.map((source) => refusal(file, { kind: "sourceAdd", source }))).toEqual(bad.map(() => "source"));
    // The reader loads an empty name, but a source is never added without one, as it is never renamed to none.
    expect(refusal(file, { kind: "sourceAdd", source: { ...infoSource("empty-name"), name: "" } })).toBe("name");
    const plan = { id: "other", name: "Other", revision: 0 };
    expect(refusal(file, { kind: "sourceReplace", id: "previous-year", plan, entries: [] })).toBe("source");
    const entries = [{ date: d("2027-01-04"), from: FULL, to: 0, kind: "leave" as const }];
    expect(refusal(file, { kind: "sourceReplace", id: "previous-year", plan: { ...plan, revision: 1 }, entries })).toBe("source");
  });

  it("a free id stays within the reader's id limit", () => {
    for (const base of ["a".repeat(LIMITS.shortText - 1), "a".repeat(LIMITS.shortText), "\u{1F600}".repeat(LIMITS.shortText)]) {
      const file = applied(examplePlan(), { kind: "sourceAdd", source: infoSource(base) });
      expect(file.sources[2]?.id).toBe(base);
      const added = applied(file, { kind: "sourceAdd", source: infoSource(base) });
      const head = Array.from(base).slice(0, LIMITS.shortText - 2).join("");
      expect(added.sources[3]?.id).toBe(`${head}-2`);
      const again = applied(added, { kind: "sourceAdd", source: infoSource(base) });
      expect(again.sources[4]?.id).toBe(`${head}-3`);
    }
  });

  it("a source whose id exists gets a free id", () => {
    const file = examplePlan();
    const added = applied(file, { kind: "sourceAdd", source: infoSource("project") });
    expect(added.sources[2]?.id).toBe("project-2");
    const again = applied(added, { kind: "sourceAdd", source: infoSource("project") });
    expect(again.sources[3]?.id).toBe("project-3");
  });
});

describe("applyEdit: sourceReplace", () => {
  it("keeps the id, name, colour and place", () => {
    const file = examplePlan();
    const plan = { id: "7005d0ea-dbdf-48e9-a000-d7a22608ca76", name: "Urlaub 2026", revision: 10 };
    const entries = [{ date: d("2027-01-04"), from: 0, to: FULL, kind: "leave" as const }];
    const replaced = applied(file, { kind: "sourceReplace", id: "previous-year", plan, entries });
    const [project, previous] = file.sources;
    expect(replaced.sources[0]).toBe(project);
    expect(replaced.sources[1]).toEqual({ ...previous, plan, entries });
    expect(replaced.contract).toBe(file.contract);
    expect(replaced.plan).toBe(file.plan);
  });

  it("refuses more than 2000 entries", () => {
    const file = examplePlan();
    const plan = { id: "other", name: "Other", revision: 1 };
    const entries = Array.from({ length: LIMITS.entriesPerSource + 1 }, (_, i) => ({ date: d("2027-01-01") + i, from: 0, to: FULL, kind: "leave" as const }));
    expect(refusal(file, { kind: "sourceReplace", id: "previous-year", plan, entries })).toBe("entries");
  });
});
