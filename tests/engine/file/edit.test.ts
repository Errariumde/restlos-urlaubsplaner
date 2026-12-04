// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computationWindow, computePlan } from "../../../src/engine/counting/plan";
import type { PlanPeriod } from "../../../src/engine/counting/types";
import { dayFromIso, isoFromDay } from "../../../src/engine/days";
import { EditError, applyEdit, type EditFailure, type PlanEdit } from "../../../src/engine/file/edit";
import { LIMITS, utf8Length } from "../../../src/engine/file/limits";
import { expandSources, planInput } from "../../../src/engine/file/model";
import { readFile } from "../../../src/engine/file/read";
import type { Color, FileSource, PlanFile, RuleSetFile, Template } from "../../../src/engine/file/types";
import { toRuleSet, writeFile } from "../../../src/engine/file/write";

const d = dayFromIso;
/** Node's `btoa`, which the project's lib types lack. */
const btoa = (binary: string): string => (globalThis as unknown as { btoa(binary: string): string }).btoa(binary);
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

  it("settings with state null leaves the country alone", () => {
    const file = examplePlan();
    // A plan needs a state; the edit is for a rule set, so the result is checked as one.
    const cleared = applyEdit(file, { kind: "settings", state: null });
    const asRuleSet = readFile(writeFile(toRuleSet(cleared, "rs")));
    expect(asRuleSet.ok && asRuleSet.report).toEqual([]);
    expect(cleared.contract.region).toEqual({ country: "DE" });
    expect("state" in cleared.contract.region).toBe(false);
    expect("options" in cleared.contract.region).toBe(false);
    expect(cleared.sources).toBe(file.sources);
    const again = applyEdit(cleared, { kind: "settings", state: null });
    expect(again.contract).toBe(cleared.contract);
  });

  it("weekFrom sets the week entry's from", () => {
    const file = examplePlan();
    const dated = applied(file, { kind: "settings", week: WEEK, weekFrom: d("2020-01-01") });
    expect(dated.contract.week).toEqual([{ from: d("2020-01-01"), required: WEEK }]);
    const both = applied(file, { kind: "settings", week: WEEK, weekFrom: d("2020-01-01"), range: months("2026-12", "2027-12") });
    expect(both.contract.week).toEqual([{ from: d("2020-01-01"), required: WEEK }]);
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

describe("applyEdit: templates", () => {
  const PNG = { name: "logo.png", type: "image/png", data: "iVBORw0KGgo=" } as const;
  const template = (id: string, extra: Partial<Template> = {}): Template => ({
    id,
    name: { de: `Vorlage ${id}`, en: `Template ${id}` },
    api: 1,
    typst: ">=0.14",
    typ: '#import "restlos.typ": *\n// restlos-template: api=1 typst=0.14 sheet=overview name=Mine\n',
    ...extra,
  });
  const withTemplates = (...templates: Template[]): PlanFile => ({ ...examplePlan(), templates });

  it("adds a template, which the written file holds", () => {
    const file = examplePlan();
    const added = applied(file, { kind: "templateAdd", template: template("t1", { images: [PNG] }) });
    expect(added.templates).toEqual([template("t1", { images: [PNG] })]);
    expect(writeFile(added)).toContain('"typ": "#import \\"restlos.typ\\": *');
    expect(added.sources).toBe(file.sources);
    expect(added.contract).toBe(file.contract);
  });

  it("replaces a template's text, api, Typst version and name, and keeps its id, origin, images and place", () => {
    const file = withTemplates(template("t1"), template("t2", { origin: "set-1", images: [PNG] }), template("t3"));
    const replaced = applied(file, { kind: "templateReplace", id: "t2", typ: "#let x = 2", api: 2, typst: ">=0.15", name: "Neu" });
    expect(replaced.templates).toEqual([template("t1"), { id: "t2", origin: "set-1", name: "Neu", api: 2, typst: ">=0.15", typ: "#let x = 2", images: [PNG] }, template("t3")]);
    expect(replaced.templates[0]).toBe(file.templates[0]);
  });

  it("removes a template", () => {
    const file = withTemplates(template("t1"), template("t2"));
    expect(applied(file, { kind: "templateRemove", id: "t1" }).templates).toEqual([template("t2")]);
  });

  it("replaces a template's whole image list", () => {
    const file = withTemplates(template("t1", { images: [PNG] }));
    const svg = { name: "b.svg", type: "image/svg+xml", data: btoa('<svg xmlns="http://www.w3.org/2000/svg"/>') } as const;
    expect(applied(file, { kind: "templateImages", id: "t1", images: [svg] }).templates[0]?.images).toEqual([svg]);
    expect(applied(file, { kind: "templateImages", id: "t1", images: [] }).templates[0]?.images).toEqual([]);
  });

  it("refuses a 21st template (templates)", () => {
    const file = withTemplates(...Array.from({ length: LIMITS.templates - 1 }, (_, i) => template(`t${String(i)}`)));
    const full = applied(file, { kind: "templateAdd", template: template("last") });
    expect(refusal(full, { kind: "templateAdd", template: template("one-more") })).toBe("templates");
  });

  it.each([
    ["an image the reader would drop", template("t9", { images: [{ ...PNG, type: "image/svg+xml" }] })],
    ["two images with the same key", template("t9", { images: [PNG, { ...PNG, name: "Logo.png" }] })],
    ["an image over 1 MB", template("t9", { images: [{ ...PNG, data: btoa(`\x89PNG\r\n\x1a\n${"\0".repeat(LIMITS.imageBytes)}`) }] })],
    ["a typ over 512 KB", template("t9", { typ: "a".repeat(LIMITS.typBytes + 1) })],
    ["a name over 200 characters", template("t9", { name: "a".repeat(201) })],
    ["an id that is taken", template("t1")],
    ["an api of 0", template("t9", { api: 0 })],
  ])("refuses an add with %s (template)", (_, added) => {
    expect(refusal(withTemplates(template("t1")), { kind: "templateAdd", template: added })).toBe("template");
  });

  it("adds a template as the reader reads it back, without a field the reader doesn't know", () => {
    const added = applied(examplePlan(), { kind: "templateAdd", template: { ...template("t1"), colour: 1 } as Template });
    expect(added.templates).toEqual([template("t1")]);
  });

  it("refuses a replace and an images change the reader would drop (template)", () => {
    const file = withTemplates(template("t1"));
    expect(refusal(file, { kind: "templateReplace", id: "t1", typ: "a".repeat(LIMITS.typBytes + 1), api: 1, typst: ">=0.14", name: "x" })).toBe("template");
    expect(refusal(file, { kind: "templateImages", id: "t1", images: [{ ...PNG, data: "/9j/4AAQ" }] })).toBe("template");
  });

  describe("the file's size", () => {
    /** A PNG of `bytes` bytes, a multiple of 3: its magic bytes, then zeros. */
    const png = (name: string, bytes: number) => ({ name, type: "image/png", data: `iVBORw0KGgoA${"A".repeat(((bytes - 9) / 3) * 4)}` }) as const;
    const MB = 1_048_575; // a multiple of 3 under 1 MB
    /** The example plan with three templates of 2 MB of images each. */
    const large = () => withTemplates(...["a", "b", "c"].map((id) => template(id, { images: [png("a.png", MB), png("b.png", MB)] })));
    /** A fourth template whose text fills the compact file up to `bytes`. */
    const filling = (file: PlanFile, bytes: number): Template => {
      const empty = template("d", { typ: "", images: [png("a.png", MB), png("b.png", 307_200)] });
      const compact = (one: Template) => utf8Length(JSON.stringify(JSON.parse(writeFile({ ...file, templates: [...file.templates, one] }))) + "\n");
      const gap = bytes - compact(empty);
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThanOrEqual(LIMITS.typBytes);
      return { ...empty, typ: "a".repeat(gap) };
    };

    it("adds a template that fills the compact file up to its limit", () => {
      const file = large();
      expect(applyEdit(file, { kind: "templateAdd", template: filling(file, LIMITS.fileBytes) }).templates).toHaveLength(4);
    });

    it("refuses an add that takes the compact file over its limit (fileBytes)", () => {
      const file = large();
      expect(refusal(file, { kind: "templateAdd", template: filling(file, LIMITS.fileBytes + 1) })).toBe("fileBytes");
    });

    it("refuses a replace and an images change that take the file over its limit (fileBytes)", () => {
      const file = applyEdit(large(), { kind: "templateAdd", template: filling(large(), LIMITS.fileBytes) });
      const d = file.templates[3] as Template;
      expect(refusal(file, { kind: "templateReplace", id: "d", typ: `${d.typ}a`, api: 1, typst: ">=0.14", name: d.name })).toBe("fileBytes");
      expect(refusal(file, { kind: "templateImages", id: "d", images: [...(d.images ?? []), png("c.png", 30)] })).toBe("fileBytes");
      expect(applyEdit(file, { kind: "templateRemove", id: "d" }).templates).toHaveLength(3);
    });

    it("takes an edit on a file already over its limit when the file doesn't grow, and refuses one that grows it", () => {
      const file = applyEdit(large(), { kind: "templateAdd", template: filling(large(), LIMITS.fileBytes) });
      const d = file.templates[3] as Template;
      // A file from elsewhere, written by another tool, may be over the limit already.
      const over: PlanFile = { ...file, templates: [...file.templates.slice(0, 3), { ...d, typ: `${d.typ}a` }] };
      const same = applyEdit(over, { kind: "templateReplace", id: "d", typ: `${d.typ}a`, api: d.api, typst: d.typst, name: d.name });
      expect(same.templates[3]).toEqual(over.templates[3]);
      expect(applyEdit(over, { kind: "templateReplace", id: "d", typ: d.typ, api: d.api, typst: d.typst, name: d.name }).templates[3]).toEqual(d);
      expect(refusal(over, { kind: "templateReplace", id: "d", typ: `${d.typ}aa`, api: d.api, typst: d.typst, name: d.name })).toBe("fileBytes");
    });
  });

  it.each([
    ["templateReplace", { kind: "templateReplace", id: "nope", typ: "x", api: 1, typst: ">=0.14", name: "x" }],
    ["templateRemove", { kind: "templateRemove", id: "nope" }],
    ["templateImages", { kind: "templateImages", id: "nope", images: [] }],
  ] as const)("refuses %s of an unknown id (unknownTemplate)", (_, edit) => {
    expect(refusal(withTemplates(template("t1")), edit)).toBe("unknownTemplate");
  });
});

describe("applyEdit: ruleSetUpdate", () => {
  /** A rule set made from the example plan, with its first rule's note changed and a revision far above the plan's. */
  function newerRuleSet(file: PlanFile): RuleSetFile {
    const ref = file.ruleSet;
    if (ref === undefined) throw new Error("the example plan has no ruleSet");
    const made = toRuleSet(file, ref.id);
    const [first, ...rest] = made.contract.rules;
    if (first === undefined) throw new Error("the example plan has no rule");
    return { ...made, revision: ref.revision + 1, contract: { ...made.contract, rules: [{ ...first, note: "neu" }, ...rest] } };
  }

  it("ruleSetUpdate goes through applyEdit", () => {
    const file = examplePlan();
    const ruleSet = newerRuleSet(file);
    const key = `rule:${ruleSet.contract.rules[0]?.id ?? ""}` as const;
    const updated = applied(file, { kind: "ruleSetUpdate", ruleSet, chosen: [key] });
    expect(updated.contract.rules[0]?.note).toBe("neu");
    expect(updated.ruleSet?.revision).toBe(ruleSet.revision);
    expect(updated.plan).toBe(file.plan);
  });

  it("refuses noChoice", () => {
    const file = examplePlan();
    const ruleSet = newerRuleSet(file);
    const same = { ...file, ruleSet: { ...(file.ruleSet as NonNullable<PlanFile["ruleSet"]>), revision: ruleSet.revision } };
    expect(refusal(same, { kind: "ruleSetUpdate", ruleSet, chosen: [] })).toBe("noChoice");
  });
});

describe("applyEdit: notes and overrides", () => {
  /** `file` with `notes` as its plan's notes, in the order given. */
  const withPlanNotes = (file: PlanFile, notes: PlanFile["plan"]["notes"]): PlanFile => ({ ...file, plan: { ...file.plan, notes } });
  const withPlanOverrides = (file: PlanFile, overrides: PlanFile["plan"]["overrides"]): PlanFile => ({ ...file, plan: { ...file.plan, overrides } });
  /** 2000 dates from 2025-01-01 on, 2027-06-01 (in the example plan's period) left out. */
  const fullDates = (): number[] => {
    const free = d("2027-06-01");
    return Array.from({ length: LIMITS.notes + 1 }, (_, i) => d("2025-01-01") + i).filter((day) => day !== free);
  };

  it("sets a note, replaces it and keeps the notes sorted with one entry per date", () => {
    const file = examplePlan();
    const set = applied(file, { kind: "note", day: d("2027-03-01"), text: "Arzt" });
    expect(set.plan.notes).toEqual([
      { day: d("2027-03-01"), text: "Arzt" },
      { day: d("2027-05-07"), text: "Brückentag" },
      { day: d("2027-05-28"), text: "Brückentag" },
    ]);
    const replaced = applied(set, { kind: "note", day: d("2027-05-07"), text: "Kita zu" });
    expect(replaced.plan.notes.map((note) => [isoFromDay(note.day), note.text])).toEqual([
      ["2027-03-01", "Arzt"],
      ["2027-05-07", "Kita zu"],
      ["2027-05-28", "Brückentag"],
    ]);
    expect(replaced.plan.days).toBe(file.plan.days);
    expect(replaced.plan.overrides).toBe(file.plan.overrides);
    expect(replaced.sources).toBe(file.sources);
  });

  it("trims the text at both ends and keeps inner line breaks", () => {
    const file = examplePlan();
    expect(applied(file, { kind: "note", day: d("2027-03-01"), text: "  Kita zu \n" }).plan.notes[0]).toEqual({ day: d("2027-03-01"), text: "Kita zu" });
    expect(applied(file, { kind: "note", day: d("2027-03-01"), text: "\tKita\nzu\r\n" }).plan.notes[0]).toEqual({ day: d("2027-03-01"), text: "Kita\nzu" });
  });

  it.each([["null", null], ["an empty text", ""], ["only white space", " \n\t "]])("%s removes the note, and changes nothing on a day without one", (_, text) => {
    const file = examplePlan();
    expect(applied(file, { kind: "note", day: d("2027-05-07"), text }).plan.notes).toEqual([{ day: d("2027-05-28"), text: "Brückentag" }]);
    expect(applyEdit(file, { kind: "note", day: d("2027-03-01"), text })).toEqual(file);
  });

  it("takes 2000 code points and refuses 2001 (text)", () => {
    const file = examplePlan();
    const long = "😀".repeat(LIMITS.longText);
    expect(applied(file, { kind: "note", day: d("2027-03-01"), text: long }).plan.notes[0]?.text).toBe(long);
    expect(refusal(file, { kind: "note", day: d("2027-03-01"), text: `${long}😀` })).toBe("text");
    expect(refusal(file, { kind: "note", day: d("2027-03-01"), text: `${long}a` })).toBe("text");
  });

  it("refuses the 2001st note (notes) and replaces a note on a plan with 2000", () => {
    const file = withPlanNotes(examplePlan(), fullDates().map((day) => ({ day, text: "n" })));
    expect(file.plan.notes).toHaveLength(LIMITS.notes);
    expect(refusal(file, { kind: "note", day: d("2027-06-01"), text: "eins zu viel" })).toBe("notes");
    const replaced = applyEdit(file, { kind: "note", day: d("2027-05-07"), text: "neu" });
    expect(replaced.plan.notes).toHaveLength(LIMITS.notes);
    expect(replaced.plan.notes.find((note) => note.day === d("2027-05-07"))?.text).toBe("neu");
    expect(applyEdit(file, { kind: "note", day: d("2027-05-07"), text: null }).plan.notes).toHaveLength(LIMITS.notes - 1);
  });

  it("refuses a note set outside the period (outsidePeriod) and removes one there", () => {
    const file = examplePlan();
    expect(refusal(file, { kind: "note", day: d("2026-12-31"), text: "x" })).toBe("outsidePeriod");
    expect(refusal(file, { kind: "note", day: d("2028-01-01"), text: "x" })).toBe("outsidePeriod");
    const outside = withPlanNotes(file, [{ day: d("2026-12-31"), text: "alt" }, ...file.plan.notes]);
    expect(refusal(outside, { kind: "note", day: d("2026-12-31"), text: "neu" })).toBe("outsidePeriod");
    expect(applied(outside, { kind: "note", day: d("2026-12-31"), text: null }).plan.notes).toEqual(file.plan.notes);
  });

  it("sets, replaces and removes an override", () => {
    const file = examplePlan();
    const set = applied(file, { kind: "override", day: d("2027-03-01"), required: 240, part: "start" });
    expect(set.plan.overrides).toEqual([{ day: d("2027-03-01"), required: 240, part: "start" }]);
    const two = applied(set, { kind: "override", day: d("2027-02-01"), required: 480 });
    expect(two.plan.overrides.map((override) => isoFromDay(override.day))).toEqual(["2027-02-01", "2027-03-01"]);
    const replaced = applied(two, { kind: "override", day: d("2027-03-01"), required: 0 });
    expect(replaced.plan.overrides).toEqual([{ day: d("2027-02-01"), required: 480 }, { day: d("2027-03-01"), required: 0 }]);
    expect(applied(replaced, { kind: "override", day: d("2027-03-01"), required: null }).plan.overrides).toEqual([{ day: d("2027-02-01"), required: 480 }]);
    expect(applyEdit(file, { kind: "override", day: d("2027-03-01"), required: null })).toEqual(file);
    expect(replaced.plan.notes).toBe(file.plan.notes);
  });

  it("stores 0 and 480 without a part, and a part day without one with the end", () => {
    const file = examplePlan();
    expect(applied(file, { kind: "override", day: d("2027-03-01"), required: 0, part: "start" }).plan.overrides).toEqual([{ day: d("2027-03-01"), required: 0 }]);
    expect(applied(file, { kind: "override", day: d("2027-03-01"), required: 480, part: "end" }).plan.overrides).toEqual([{ day: d("2027-03-01"), required: 480 }]);
    expect(applied(file, { kind: "override", day: d("2027-03-01"), required: 240 }).plan.overrides).toEqual([{ day: d("2027-03-01"), required: 240, part: "end" }]);
  });

  it.each([-1, 481, 1.5, Number.NaN])("refuses a required work of %s (units)", (required) => {
    expect(refusal(examplePlan(), { kind: "override", day: d("2027-03-01"), required })).toBe("units");
  });

  it("refuses a part that is neither start nor end (units)", () => {
    expect(refusal(examplePlan(), { kind: "override", day: d("2027-03-01"), required: 240, part: "middle" as "start" })).toBe("units");
  });

  it("refuses the 2001st override (overrides) and replaces one on a plan with 2000", () => {
    const file = withPlanOverrides(examplePlan(), fullDates().map((day) => ({ day, required: 0 })));
    expect(refusal(file, { kind: "override", day: d("2027-06-01"), required: 0 })).toBe("overrides");
    const replaced = applyEdit(file, { kind: "override", day: d("2027-05-07"), required: 240, part: "start" });
    expect(replaced.plan.overrides).toHaveLength(LIMITS.overrides);
    expect(replaced.plan.overrides.find((override) => override.day === d("2027-05-07"))).toEqual({ day: d("2027-05-07"), required: 240, part: "start" });
  });

  it("refuses an override set outside the period (outsidePeriod) and removes one there", () => {
    const file = examplePlan();
    expect(refusal(file, { kind: "override", day: d("2028-01-01"), required: 0 })).toBe("outsidePeriod");
    const outside = withPlanOverrides(file, [{ day: d("2028-01-01"), required: 0 }]);
    expect(applied(outside, { kind: "override", day: d("2028-01-01"), required: null }).plan.overrides).toEqual([]);
  });

  it("reads back the notes and overrides it writes, without an Error", () => {
    let file = examplePlan();
    file = applyEdit(file, { kind: "note", day: d("2027-12-31"), text: " Silvester\n\n„Feier“ 😀 " });
    file = applyEdit(file, { kind: "note", day: d("2027-01-01"), text: "Neujahr" });
    file = applyEdit(file, { kind: "override", day: d("2027-12-24"), required: 240, part: "start" });
    file = applyEdit(file, { kind: "override", day: d("2027-01-04"), required: 0 });
    const read = readFile(writeFile(file));
    if (!read.ok || read.file.kind !== "plan") throw new Error("refused");
    expect(read.report).toEqual([]);
    expect(read.file.plan.notes).toEqual(file.plan.notes);
    expect(read.file.plan.overrides).toEqual(file.plan.overrides);
  });

  describe("the file's size", () => {
    const PER_EMOJI = utf8Length("😀");
    /** A text of `bytes` UTF-8 bytes, as many emoji as fit and the rest in ASCII. */
    const textOf = (bytes: number): string => "😀".repeat(Math.floor(bytes / PER_EMOJI)) + "a".repeat(bytes % PER_EMOJI);
    const compact = (file: PlanFile): number => utf8Length(`${JSON.stringify(JSON.parse(writeFile(file)))}\n`);
    /**
     * The example plan with full-length notes before its period that bring the compact file close to its limit,
     * and the text of a note on 2027-03-01 that fills it up to exactly `LIMITS.fileBytes`.
     */
    function nearLimit(): { file: PlanFile; filling: string } {
      const base = examplePlan();
      const full = "😀".repeat(LIMITS.longText);
      const one = compact(withPlanNotes(base, [{ day: d("2020-01-01"), text: full }, ...base.plan.notes])) - compact(base);
      const count = Math.floor((LIMITS.fileBytes - compact(base) - one / 2) / one);
      const notes = Array.from({ length: count }, (_, i) => ({ day: d("2020-01-01") + i, text: full }));
      const file = withPlanNotes(base, [...notes, ...base.plan.notes]);
      const empty = compact(withPlanNotes(file, [...notes, { day: d("2027-03-01"), text: "" }, ...base.plan.notes]));
      const gap = LIMITS.fileBytes - empty;
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThanOrEqual(LIMITS.longText * PER_EMOJI);
      const filling = textOf(gap);
      return { file, filling };
    }

    it("sets a note that fills the compact file up to its limit, and refuses one byte more (fileBytes)", () => {
      const { file, filling } = nearLimit();
      expect(compact(applyEdit(file, { kind: "note", day: d("2027-03-01"), text: filling }))).toBe(LIMITS.fileBytes);
      expect(refusal(file, { kind: "note", day: d("2027-03-01"), text: `${filling}a` })).toBe("fileBytes");
    });

    it("takes an edit on a file already over its limit when the file doesn't grow, and refuses one that grows it", () => {
      const { file, filling } = nearLimit();
      const over = applyEdit(file, { kind: "note", day: d("2027-03-01"), text: filling });
      const bigger = { ...over, plan: { ...over.plan, notes: over.plan.notes.map((note) => (note.day === d("2027-03-01") ? { ...note, text: `${filling}a` } : note)) } };
      expect(compact(bigger)).toBe(LIMITS.fileBytes + 1);
      expect(applyEdit(bigger, { kind: "note", day: d("2027-03-01"), text: `${filling}a` }).plan.notes).toEqual(bigger.plan.notes);
      expect(applyEdit(bigger, { kind: "note", day: d("2027-03-01"), text: filling }).plan.notes).toEqual(over.plan.notes);
      expect(applyEdit(bigger, { kind: "note", day: d("2027-03-01"), text: null }).plan.notes).toHaveLength(bigger.plan.notes.length - 1);
      expect(refusal(bigger, { kind: "note", day: d("2027-03-01"), text: `${filling}aa` })).toBe("fileBytes");
      expect(refusal(bigger, { kind: "override", day: d("2027-03-01"), required: 0 })).toBe("fileBytes");
    });
  });
});

describe("applyEdit: exceptions of time-off needs", () => {
  /** A Tuesday in the example plan's period, a full working day. */
  const DAY = d("2027-03-02");
  type NeedEntry = Extract<FileSource, { type: "mandatory" | "needed" }>["entries"][number];
  function needSource(id: string, entries: readonly NeedEntry[], visible = true): FileSource {
    return { id, name: id, type: "needed", color: { slot: "accent-4" }, visible, entries };
  }
  /** Every Tuesday of a year. */
  const weekly = (except?: readonly number[]): NeedEntry => ({
    match: { type: "range", from: { type: "fixed", month: 1, day: 1 }, to: { type: "fixed", month: 12, day: 31 }, weekdays: ["tue"] },
    take: FULL,
    ...(except === undefined ? {} : { except }),
  });
  /** `count` days from `from`. */
  const span = (from: number, count: number, except?: readonly number[]): NeedEntry => ({
    match: { type: "range", from: { type: "once", date: isoFromDay(from) }, to: { type: "once", date: isoFromDay(from + count - 1) } },
    take: FULL,
    ...(except === undefined ? {} : { except }),
  });
  const single = (day: number): NeedEntry => ({ date: day, take: FULL });
  const withSourcesAdded = (...sources: FileSource[]): PlanFile => {
    const file = examplePlan();
    return { ...file, sources: [...file.sources, ...sources] };
  };
  const entriesOf = (file: PlanFile, id: string): FileSource["entries"] => (file.sources.find((source) => source.id === id) as FileSource).entries;
  const uncovered = (file: PlanFile, day: number) => computePlan(planInput(file)).problems.filter((problem) => problem.code === "uncoveredNeed" && problem.day === day);

  it("removes a single-date entry and adds the day to every covering match entry once, so the need goes, for a hidden source too", () => {
    const file = withSourcesAdded(needSource("kita", [single(DAY), weekly(), span(DAY - 1, 3)], false));
    expect(uncovered(file, DAY)).toHaveLength(1);
    const result = applied(file, { kind: "needException", day: DAY, sourceIds: ["kita"] });
    expect(entriesOf(result, "kita")).toEqual([weekly([DAY]), span(DAY - 1, 3, [DAY])]);
    expect(uncovered(result, DAY)).toEqual([]);
    expect(result.sources[0]).toBe(file.sources[0]);
    expect(result.plan).toBe(file.plan);
  });

  it("changes every source named in one edit", () => {
    const file = withSourcesAdded(needSource("kita", [weekly()]), needSource("schule", [single(DAY), span(DAY, 1)]));
    const result = applied(file, { kind: "needException", day: DAY, sourceIds: ["kita", "schule"] });
    expect(entriesOf(result, "kita")).toEqual([weekly([DAY])]);
    expect(entriesOf(result, "schule")).toEqual([span(DAY, 1, [DAY])]);
    expect(uncovered(result, DAY)).toEqual([]);
  });

  it("writes `except` sorted and without duplicates, also when it was unsorted", () => {
    const later = d("2027-03-16");
    const earlier = d("2027-01-05");
    const file = withSourcesAdded(needSource("kita", [weekly([later, earlier, later])]));
    const result = applied(file, { kind: "needException", day: DAY, sourceIds: ["kita", "kita"] });
    expect(entriesOf(result, "kita")).toEqual([weekly([earlier, DAY, later])]);
  });

  it("refuses an entry's 401st date (except) and changes nothing", () => {
    const full = Array.from({ length: LIMITS.exceptPerEntry }, (_, i) => d("2020-01-01") + i);
    const file = withSourcesAdded(needSource("kita", [weekly()]), needSource("schule", [weekly(full)]));
    expect(refusal(file, { kind: "needException", day: DAY, sourceIds: ["kita", "schule"] })).toBe("except");
    // An entry with 400 dates that doesn't cover the day is left alone.
    const offDay = withSourcesAdded(needSource("kita", [weekly()]), needSource("schule", [span(DAY + 1, 3, full)]));
    expect(entriesOf(applied(offDay, { kind: "needException", day: DAY, sourceIds: ["kita", "schule"] }), "schule")).toEqual([span(DAY + 1, 3, full)]);
  });

  it("names the first named source with a full entry in the except refusal, and no source for other refusals", () => {
    const full = Array.from({ length: LIMITS.exceptPerEntry }, (_, i) => d("2020-01-01") + i);
    const sourceIdOf = (file: PlanFile, edit: PlanEdit): string | undefined => {
      try {
        applyEdit(file, edit);
      } catch (error) {
        expect(error).toBeInstanceOf(EditError);
        return (error as EditError).sourceId;
      }
      throw new Error("The edit was not refused");
    };
    const one = withSourcesAdded(needSource("kita", [weekly(full)]));
    expect(sourceIdOf(one, { kind: "needException", day: DAY, sourceIds: ["kita"] })).toBe("kita");
    const second = withSourcesAdded(needSource("kita", [weekly()]), needSource("schule", [single(DAY + 7), weekly(full)]));
    expect(sourceIdOf(second, { kind: "needException", day: DAY, sourceIds: ["kita", "schule"] })).toBe("schule");
    const both = withSourcesAdded(needSource("kita", [weekly(full)]), needSource("schule", [weekly(full)]));
    expect(sourceIdOf(both, { kind: "needException", day: DAY, sourceIds: ["schule", "kita"] })).toBe("schule");
    expect(sourceIdOf(one, { kind: "needException", day: DAY, sourceIds: ["nope"] })).toBeUndefined();
  });

  it("leaves an entry that doesn't cover the day alone, and gives the input back when none does", () => {
    const file = withSourcesAdded(needSource("kita", [weekly(), span(DAY + 1, 3), single(DAY + 7)]));
    expect(entriesOf(applied(file, { kind: "needException", day: DAY, sourceIds: ["kita"] }), "kita")).toEqual([weekly([DAY]), span(DAY + 1, 3), single(DAY + 7)]);
    const wednesday = DAY + 1 + 7;
    expect(applyEdit(file, { kind: "needException", day: wednesday, sourceIds: ["kita"] })).toBe(file);
    // A day already in `except` isn't covered.
    const excepted = withSourcesAdded(needSource("kita", [weekly([DAY])]));
    expect(applyEdit(excepted, { kind: "needException", day: DAY, sourceIds: ["kita"] })).toBe(excepted);
  });

  it("refuses an unknown source (unknownSource) and a source that isn't a time-off need (source)", () => {
    const file = withSourcesAdded(needSource("kita", [weekly()]), infoSource("info", [range(DAY, 1)]));
    expect(refusal(file, { kind: "needException", day: DAY, sourceIds: ["kita", "nope"] })).toBe("unknownSource");
    expect(refusal(file, { kind: "needException", day: DAY, sourceIds: ["kita", "info"] })).toBe("source");
  });

  it("takes the day out of every match entry's `except` of the source", () => {
    const other = d("2027-03-09");
    const file = withSourcesAdded(needSource("kita", [weekly([DAY, other]), span(DAY - 1, 3, [DAY]), single(DAY + 7)]), needSource("schule", [weekly([DAY])]));
    const result = applied(file, { kind: "needExceptionRemove", day: DAY, sourceId: "kita" });
    expect(entriesOf(result, "kita")).toEqual([weekly([other]), span(DAY - 1, 3), single(DAY + 7)]);
    expect(entriesOf(result, "schule")).toEqual([weekly([DAY])]);
    expect(uncovered(result, DAY).map((problem) => problem.code === "uncoveredNeed" && problem.sourceIds)).toEqual([["kita"]]);
    expect(applyEdit(result, { kind: "needExceptionRemove", day: DAY, sourceId: "kita" })).toBe(result);
    expect(refusal(file, { kind: "needExceptionRemove", day: DAY, sourceId: "nope" })).toBe("unknownSource");
  });

  it("refuses to take a day back from a source that isn't a time-off need (source)", () => {
    const entry = range(DAY - 1, 3);
    const info = infoSource("info", ["match" in entry ? { ...entry, except: [DAY] } : entry]);
    expect(refusal(withSourcesAdded(info), { kind: "needExceptionRemove", day: DAY, sourceId: "info" })).toBe("source");
  });

  it("refuses to take a day back when the sources would go over their day limit (sourceDays)", () => {
    const base = withSourcesAdded(needSource("kita", [weekly([DAY])]));
    const file = applied(base, { kind: "sourceAdd", source: sourceUpTo(base, LIMITS.sourceDays) });
    expect(sourceDays(file)).toBe(LIMITS.sourceDays);
    expect(refusal(file, { kind: "needExceptionRemove", day: DAY, sourceId: "kita" })).toBe("sourceDays");
    // One day under the limit, the day comes back.
    const under = applied(base, { kind: "sourceAdd", source: sourceUpTo(base, LIMITS.sourceDays - 1) });
    expect(sourceDays(applied(under, { kind: "needExceptionRemove", day: DAY, sourceId: "kita" }))).toBe(LIMITS.sourceDays);
  });

  it("refuses an exception that grows a file over its limit (fileBytes), and removes one there", () => {
    const base = withSourcesAdded(needSource("kita", [weekly([d("2027-03-09")])]));
    const pad = "😀".repeat(LIMITS.longText);
    const padded = (count: number): PlanFile => ({ ...base, plan: { ...base.plan, notes: Array.from({ length: count }, (_, i) => ({ day: d("2020-01-01") + i, text: pad })) } });
    const compact = (file: PlanFile): number => utf8Length(`${JSON.stringify(JSON.parse(writeFile(file)))}\n`);
    let count = Math.ceil((LIMITS.fileBytes - compact(base)) / (compact(padded(1)) - compact(base)));
    while (compact(padded(count)) <= LIMITS.fileBytes) count++;
    const over = padded(count);
    expect(refusal(over, { kind: "needException", day: DAY, sourceIds: ["kita"] })).toBe("fileBytes");
    expect(entriesOf(applyEdit(over, { kind: "needExceptionRemove", day: d("2027-03-09"), sourceId: "kita" }), "kita")).toEqual([weekly()]);
  });

  it("reads back what it writes, without an Error", () => {
    let file = withSourcesAdded(needSource("kita", [single(DAY), weekly([d("2027-12-28"), d("2027-01-05")])]));
    file = applyEdit(file, { kind: "needException", day: DAY, sourceIds: ["kita"] });
    file = applyEdit(file, { kind: "needException", day: d("2027-03-09"), sourceIds: ["kita"] });
    file = applyEdit(file, { kind: "needExceptionRemove", day: d("2027-01-05"), sourceId: "kita" });
    const read = readFile(writeFile(file));
    if (!read.ok || read.file.kind !== "plan") throw new Error("refused");
    expect(read.report).toEqual([]);
    expect(read.file.sources).toEqual(file.sources);
  });
});
