// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computationWindow } from "../../../src/engine/counting/plan";
import { dayFromIso, isoFromDay } from "../../../src/engine/days";
import { EditError, applyEdit } from "../../../src/engine/file/edit";
import { DEFAULT_HALVES, type IcsExtent, type IcsGroup, type IcsRepeat, type IcsSpan } from "../../../src/engine/file/ics";
import { sourceFromIcs, type IcsChoice, type IcsSourceSetup, type IcsSourceType } from "../../../src/engine/file/ics-source";
import { LIMITS } from "../../../src/engine/file/limits";
import { expandSources } from "../../../src/engine/file/model";
import { readFile } from "../../../src/engine/file/read";
import type { FileSource, PlanFile } from "../../../src/engine/file/types";
import { writeFile } from "../../../src/engine/file/write";
import { readIcs } from "../../../src/import/ical/read";
import { sourceEvents, type ExportedSource } from "../../../src/engine/export/source-events";
import { placeSourceEvents } from "../../../src/export/ics/place";
import { writeIcs } from "../../../src/export/ics/write";

const d = dayFromIso;

function examplePlan(): PlanFile {
  const read = readFile(readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8"));
  if (!read.ok || read.file.kind !== "plan") throw new Error("not read");
  expect(read.report).toEqual([]);
  return read.file;
}

/** Adds `source` to the example plan; the result writes and reads back with an empty report and the same text. */
function added(source: FileSource): PlanFile {
  const file = applyEdit(examplePlan(), { kind: "sourceAdd", source });
  const text = writeFile(file);
  const read = readFile(text);
  if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.refusal)}`);
  expect(read.report).toEqual([]);
  expect(writeFile(read.file)).toBe(text);
  return file;
}

const group = (name: string, spans: readonly IcsSpan[], repeats: readonly IcsRepeat[] = []): IcsGroup => ({
  name,
  count: spans.length + repeats.length,
  first: spans[0]?.from ?? 0,
  last: spans.length === 0 ? 0 : spans[spans.length - 1]!.from + spans[spans.length - 1]!.days - 1,
  spans,
  repeats,
  timed: false,
  expanded: false,
});

const setup = (type: IcsSourceType, id = "ics"): IcsSourceSetup => ({ type, name: "Kalender", color: { slot: "accent-2" }, id });

const TYPES: readonly IcsSourceType[] = ["info", "needed", "holiday", "paidClosure", "mandatory"];
const EXTENTS: readonly IcsExtent[] = ["full", "start", "end"];

describe("sourceFromIcs: types and extents", () => {
  const day = group("Tag", [{ from: d("2027-03-01"), days: 1, suggested: "start", times: { from: 480, to: 600 } }]);
  const expected: Record<IcsSourceType, Record<IcsExtent, object>> = {
    holiday: { full: { required: 0 }, start: { required: 240, part: "start" }, end: { required: 240, part: "end" } },
    mandatory: { full: { take: 480 }, start: { take: 240, part: "start" }, end: { take: 240, part: "end" } },
    needed: { full: { take: 480 }, start: { take: 240, part: "start" }, end: { take: 240, part: "end" } },
    info: { full: {}, start: {}, end: {} },
    paidClosure: { full: {}, start: {}, end: {} },
  };
  for (const type of TYPES) {
    for (const extent of EXTENTS) {
      it(`${type} with ${extent}`, () => {
        const source = sourceFromIcs([day], [{ name: "Tag", extent }], setup(type));
        expect(source).toEqual({
          id: "ics",
          name: "Kalender",
          type,
          color: { slot: "accent-2" },
          visible: true,
          entries: [{ date: d("2027-03-01"), name: "Tag", ...expected[type][extent] }],
        });
        added(source);
      });
    }
  }

  it("the choice's extent decides for every entry of its group, whatever the suggestions", () => {
    const mixed = group("Mixed", [
      { from: d("2027-03-01"), days: 1, suggested: "end" },
      { from: d("2027-03-08"), days: 3, suggested: "full" },
    ]);
    const source = sourceFromIcs([mixed], [{ name: "Mixed", extent: "start" }], setup("needed"));
    expect(source.entries).toEqual([
      { date: d("2027-03-01"), name: "Mixed", take: 240, part: "start" },
      { match: { type: "range", from: { type: "once", date: "2027-03-08" }, days: 3 }, name: "Mixed", take: 240, part: "start" },
    ]);
    expect(JSON.stringify(source)).not.toContain("times");
    expect(JSON.stringify(source)).not.toContain("suggested");
  });
});

describe("sourceFromIcs: entries", () => {
  it("a one-day span is a date entry, a multi-day span a range from a once date with days", () => {
    const source = sourceFromIcs([group("Ferien", [{ from: d("2027-03-01"), days: 1 }, { from: d("2027-03-22"), days: 12 }])], [{ name: "Ferien", extent: "full" }], setup("info"));
    expect(source.entries).toEqual([
      { date: d("2027-03-01"), name: "Ferien" },
      { match: { type: "range", from: { type: "once", date: "2027-03-22" }, days: 12 }, name: "Ferien" },
    ]);
    const file = added(source);
    const window = computationWindow(file.plan.range);
    const days = (expandSources([file.sources[2]!], window.from, window.to) ?? []).map((day) => isoFromDay(day.day));
    expect(days).toEqual(["2027-03-01", ...Array.from({ length: 12 }, (_, i) => isoFromDay(d("2027-03-22") + i))]);
  });

  it("a repeat keeps its match, validity and except", () => {
    const yearly: IcsRepeat = { match: { type: "fixed", month: 6, day: 1 }, validFrom: 2020, validUntil: 2030, except: [d("2027-06-01")], suggested: "full" };
    const weekly: IcsRepeat = {
      match: { type: "range", from: { type: "once", date: "2027-01-05" }, to: { type: "once", date: "2027-12-28" }, weekdays: ["tue"] },
      validFrom: 2027,
      validUntil: 2027,
      except: [],
    };
    const open: IcsRepeat = { match: { type: "range", from: { type: "fixed", month: 2, day: 29, nonLeap: "drop" }, days: 2 }, validFrom: 2024, except: [] };
    const source = sourceFromIcs([group("Serie", [], [yearly, weekly, open])], [{ name: "Serie", extent: "end" }], setup("mandatory"));
    expect(source.entries).toEqual([
      { match: yearly.match, validFrom: 2020, validUntil: 2030, except: [d("2027-06-01")], name: "Serie", take: 240, part: "end" },
      { match: weekly.match, validFrom: 2027, validUntil: 2027, name: "Serie", take: 240, part: "end" },
      { match: open.match, validFrom: 2024, name: "Serie", take: 240, part: "end" },
    ]);
    added(source);
  });

  it("an empty group name gives no entry name", () => {
    const source = sourceFromIcs(
      [group("", [{ from: d("2027-03-01"), days: 1 }, { from: d("2027-04-01"), days: 2 }], [{ match: { type: "fixed", month: 5, day: 1 }, except: [] }])],
      [{ name: "", extent: "full" }],
      setup("holiday"),
    );
    expect(source.entries.some((entry) => "name" in entry)).toBe(false);
    added(source);
  });

  it("only the checked groups become entries, in the order of the groups", () => {
    const groups = [group("A", [{ from: d("2027-03-01"), days: 1 }]), group("B", [{ from: d("2027-03-02"), days: 1 }]), group("C", [{ from: d("2027-03-03"), days: 1 }])];
    const source = sourceFromIcs(groups, [{ name: "C", extent: "full" }, { name: "A", extent: "full" }], setup("info"));
    expect(source.entries).toEqual([
      { date: d("2027-03-01"), name: "A" },
      { date: d("2027-03-03"), name: "C" },
    ]);
  });

  it("refuses no choice, a name no group has and a name chosen twice", () => {
    const groups = [group("A", [{ from: d("2027-03-01"), days: 1 }])];
    expect(() => sourceFromIcs(groups, [], setup("info"))).toThrow(RangeError);
    expect(() => sourceFromIcs(groups, [{ name: "B", extent: "full" }], setup("info"))).toThrow(RangeError);
    const twice: IcsChoice[] = [{ name: "A", extent: "full" }, { name: "A", extent: "start" }];
    expect(() => sourceFromIcs(groups, twice, setup("info"))).toThrow(RangeError);
  });

  it("keeps the setup's id; applyEdit gives a taken id a free name", () => {
    const source = sourceFromIcs([group("A", [{ from: d("2027-03-01"), days: 1 }])], [{ name: "A", extent: "full" }], setup("info", "project"));
    expect(source.id).toBe("project");
    const file = added(source);
    expect(file.sources[2]!.id).not.toBe("project");
  });
});

describe("sourceFromIcs: as exported", () => {
  it("gives each span and repeat its own share and part, a holiday the rest of the day as required, and refuses a span without them", () => {
    const span = (from: string, exported?: { take: number; part?: "start" | "end" }): IcsSpan => ({ from: d(from), days: 1, ...(exported === undefined ? {} : { exported }) });
    const repeat: IcsRepeat = { match: { type: "fixed", month: 12, day: 24 }, validFrom: 2027, except: [], exported: { take: 480 } };
    const both = group("Kita", [span("2027-03-01", { take: 120, part: "end" }), span("2027-03-02", { take: 240 })], [repeat]);
    const entries = (type: IcsSourceType) => sourceFromIcs([both], [{ name: "Kita", extent: "exported" }], setup(type)).entries;
    expect(entries("needed")).toEqual([
      { date: d("2027-03-01"), name: "Kita", take: 120, part: "end" },
      { date: d("2027-03-02"), name: "Kita", take: 240 },
      { match: { type: "fixed", month: 12, day: 24 }, validFrom: 2027, name: "Kita", take: 480 },
    ]);
    expect(entries("holiday").map((entry) => ("required" in entry ? entry.required : undefined))).toEqual([360, 240, 0]);
    expect(entries("info")).toEqual([{ date: d("2027-03-01"), name: "Kita" }, { date: d("2027-03-02"), name: "Kita" }, { match: repeat.match, validFrom: 2027, name: "Kita" }]);
    const without = group("Ohne", [span("2027-03-01")]);
    expect(() => sourceFromIcs([without], [{ name: "Ohne", extent: "exported" }], setup("needed"))).toThrow(RangeError);
  });

  it("gives back the entries of a source's file, for each type with a share, part and repeat", () => {
    const period = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
    const sources: readonly ExportedSource[] = [
      { type: "mandatory", entries: [{ date: d("2027-05-14"), take: 240, part: "start" }, { match: { type: "fixed", month: 12, day: 24 }, validFrom: 2027, take: 480 }] },
      { type: "needed", entries: [{ date: d("2027-03-10"), take: 120, part: "end" }, { date: d("2027-03-11"), take: 360 }] },
      { type: "holiday", entries: [{ date: d("2027-06-11"), required: 240, part: "start" }, { date: d("2027-11-02"), required: 0 }, { date: d("2027-11-03"), required: 480 }] },
    ].map((source) => ({ id: "kita", name: "Kita", color: { slot: "accent-1" }, visible: true, ...source }) as ExportedSource);
    for (const source of sources) {
      const placed = placeSourceEvents({ planId: "p", sourceId: "kita" }, sourceEvents(source, period, period).events, DEFAULT_HALVES, "Europe/Berlin");
      const text = writeIcs({ source: source.type, name: "Kita", stamp: "20270101T000000Z", zone: "Europe/Berlin", events: placed.map((event, i) => ({ placed: event, title: "Kita", uid: String(i) })) });
      const read = readIcs(text, { zone: "Europe/Berlin", range: period, halves: DEFAULT_HALVES });
      if (!read.ok) throw new Error("not read");
      const back = sourceFromIcs(read.groups, [{ name: "Kita", extent: "exported" }], setup(source.type));
      const strip = (entries: readonly object[]) => entries.map((entry) => JSON.stringify(Object.fromEntries(Object.entries(entry).filter(([key]) => key !== "name")))).sort();
      expect(strip(back.entries)).toEqual(strip(source.entries));
      added(back);
    }
  });
});

describe("sourceFromIcs: the KMK school holidays", () => {
  it("reads, builds as info and adds them; the plan's sources give the school holiday days", () => {
    const file = examplePlan();
    const read = readIcs(readFileSync("tests/import/ical/fixtures/kmk.ics", "utf8"), { zone: "Europe/Berlin", range: file.plan.range, halves: DEFAULT_HALVES });
    if (!read.ok) throw new Error(`refused: ${read.refusal}`);
    const choices = read.groups.map((g): IcsChoice => ({ name: g.name, extent: "full" }));
    const source = sourceFromIcs(read.groups, choices, { type: "info", name: "Ferien Bayern", color: { slot: "accent-3" }, id: "ferien" });
    const withSource = added(source);
    const window = computationWindow(withSource.plan.range);
    const days = (expandSources(withSource.sources, window.from, window.to) ?? []).filter((day) => day.sourceId === "ferien");
    const expected = read.groups.flatMap((g) => g.spans.flatMap((span) => Array.from({ length: span.days }, (_, i) => ({ day: span.from + i, name: g.name }))));
    // The stored source lists date entries before match entries, so the days are compared by date.
    const byDay = (a: { day: number }, b: { day: number }) => a.day - b.day;
    expect(days.map((day) => ({ day: day.day, name: day.name })).sort(byDay)).toEqual(expected.filter((day) => day.day >= window.from && day.day <= window.to).sort(byDay));
    expect(days.length).toBe(5 + 1 + 16 + 5 + 12 + 11 + 43);
  });
});

describe("sourceFromIcs: limits are applyEdit's", () => {
  it("a group of 2001 one-day spans is built, and applyEdit refuses it with entries", () => {
    const spans = Array.from({ length: LIMITS.entriesPerSource + 1 }, (_, i): IcsSpan => ({ from: d("2027-01-01") + i, days: 1 }));
    const source = sourceFromIcs([group("Viele", spans)], [{ name: "Viele", extent: "full" }], setup("info"));
    expect(source.entries).toHaveLength(2001);
    try {
      applyEdit(examplePlan(), { kind: "sourceAdd", source });
      throw new Error("not refused");
    } catch (error) {
      expect(error).toBeInstanceOf(EditError);
      expect((error as EditError).reason).toBe("entries");
    }
  });
});
