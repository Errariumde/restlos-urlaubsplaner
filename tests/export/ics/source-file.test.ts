// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The calendar file of a calendar source: its events placed and written, and read back by the iCal reader.

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ruleDays } from "../../../src/engine/counting/match";
import { periodBounds } from "../../../src/engine/counting/plan";
import type { DayMatch, Part, PlanPeriod } from "../../../src/engine/counting/types";
import { dayFromIso, dayFromYmd, daysInMonth, WEEKDAYS, type DayNumber, type Weekday } from "../../../src/engine/days";
import { readBackEntries, sourceEvents, type ExportedSource, type SourceEvent } from "../../../src/engine/export/source-events";
import { DEFAULT_HALVES, type IcsGroup, type IcsHalves } from "../../../src/engine/file/ics";
import { sourceFromIcs } from "../../../src/engine/file/ics-source";
import type { DateRule } from "../../../src/engine/holidays/types";
import { placeSourceEvents } from "../../../src/export/ics/place";
import { writeIcs } from "../../../src/export/ics/write";
import type { PlacedEvent } from "../../../src/export/ics/write";
import { readOwnIcs } from "../../../src/import/ical/own";
import { readIcs } from "../../../src/import/ical/read";

const d = dayFromIso;
const ZONE = "Europe/Berlin";
const STAMP = "20261125T120000Z";
const YEAR: PlanPeriod = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
const OWNER = { planId: "plan-1", sourceId: "kita" };
const base = { id: "kita", name: "Kita", color: { slot: "accent-1" }, visible: true } as const;
const source = (type: ExportedSource["type"], ...entries: object[]): ExportedSource => ({ ...base, type, entries }) as ExportedSource;

const place = (events: readonly SourceEvent[], halves: IcsHalves = DEFAULT_HALVES, zone = ZONE, owner = OWNER) => placeSourceEvents(owner, events, halves, zone);
const write = (type: ExportedSource["type"], placed: readonly PlacedEvent[], title: (event: PlacedEvent) => string = () => "Kita", zone = ZONE) =>
  writeIcs({
    source: type,
    name: "Kita",
    stamp: STAMP,
    zone,
    events: placed.map((event, i) => ({ placed: event, title: title(event), uid: `00000000-0000-0000-0000-${String(i).padStart(12, "0")}` })),
  });
const fileOf = (exported: ExportedSource, months: PlanPeriod = YEAR, halves: IcsHalves = DEFAULT_HALVES, zone = ZONE): string =>
  write(exported.type, place(sourceEvents(exported, YEAR, months).events, halves, zone), ({ event }) => (event.kind === "source" && typeof event.name === "string" ? event.name : "Kita"), zone);

const unfolded = (text: string): string[] => text.replaceAll("\r\n ", "").split("\r\n");

/** Node's `crypto` and `TextEncoder`, which the project's lib types lack. */
const node = globalThis as unknown as {
  TextEncoder: new () => { encode(text: string): Uint8Array };
  crypto: { subtle: { digest(algorithm: string, data: Uint8Array): Promise<ArrayBuffer> } };
};
async function hexOf(key: string): Promise<string> {
  const hash = new Uint8Array(await node.crypto.subtle.digest("SHA-256", new node.TextEncoder().encode(key)));
  return [...hash].map((byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

describe("writeIcs of a source", () => {
  const kita = source(
    "mandatory",
    { match: { type: "fixed", month: 12, day: 24 }, validFrom: 2027, validUntil: 2030, except: [d("2028-12-24")], take: 480, part: "start" },
    { match: { type: "range", from: { type: "fixed", month: 7, day: 1 }, to: { type: "fixed", month: 7, day: 31 }, weekdays: ["fri", "mon"] }, take: 480 },
    { date: d("2027-05-03"), take: 240, part: "start", name: "Halb" },
  );

  it("writes a whole file: the source's type instead of the plan, repeats, except dates, shares, parts and types", () => {
    expect(fileOf(kita)).toBe(
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//restlos//restlos-urlaubsplaner//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:Kita",
        "X-RESTLOS-SOURCE:mandatory",
        "X-RESTLOS-ZONE:Europe/Berlin",
        "BEGIN:VEVENT",
        "UID:00000000-0000-0000-0000-000000000000",
        "DTSTAMP:20261125T120000Z",
        "DTSTART:20270503T060000Z",
        "DTEND:20270503T100000Z",
        "SUMMARY:Halb",
        "TRANSP:OPAQUE",
        "X-RESTLOS-TAKE:1/2",
        "X-RESTLOS-PART:start",
        "X-RESTLOS-TYPE:mandatory",
        "END:VEVENT",
        "BEGIN:VEVENT",
        "UID:00000000-0000-0000-0000-000000000001",
        "DTSTAMP:20261125T120000Z",
        "DTSTART;VALUE=DATE:20270702",
        "DTEND;VALUE=DATE:20270703",
        "RRULE:FREQ=WEEKLY;BYDAY=MO,FR;UNTIL=20270731",
        "SUMMARY:Kita",
        "TRANSP:OPAQUE",
        "X-RESTLOS-TAKE:1",
        "X-RESTLOS-TYPE:mandatory",
        "END:VEVENT",
        "BEGIN:VEVENT",
        "UID:00000000-0000-0000-0000-000000000002",
        "DTSTAMP:20261125T120000Z",
        "DTSTART;VALUE=DATE:20271224",
        "DTEND;VALUE=DATE:20271225",
        "RRULE:FREQ=YEARLY;UNTIL=20301224",
        "EXDATE;VALUE=DATE:20281224",
        "SUMMARY:Kita",
        "TRANSP:OPAQUE",
        "X-RESTLOS-TAKE:1",
        "X-RESTLOS-PART:start",
        "X-RESTLOS-TYPE:mandatory",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n"),
    );
  });

  it.each<[ExportedSource["type"], string, string | undefined]>([
    ["holiday", "TRANSPARENT", "1"],
    ["info", "TRANSPARENT", undefined],
    ["mandatory", "OPAQUE", "1"],
    ["needed", "OPAQUE", "1"],
    ["paidClosure", "OPAQUE", undefined],
  ])("writes a %s source's events %s, with the share %j", (type, transp, take) => {
    const entry = type === "holiday" ? { required: 0 } : type === "mandatory" || type === "needed" ? { take: 480 } : {};
    const lines = unfolded(fileOf(source(type, { date: d("2027-05-03"), ...entry })));
    expect(lines).toContain(`X-RESTLOS-SOURCE:${type}`);
    expect(lines).toContain(`TRANSP:${transp}`);
    expect(lines).toContain(`X-RESTLOS-TYPE:${type}`);
    expect(lines.filter((line) => line.startsWith("X-RESTLOS-TAKE:"))).toEqual(take === undefined ? [] : [`X-RESTLOS-TAKE:${take}`]);
    expect(lines.some((line) => line.startsWith("X-RESTLOS-PART") || line.startsWith("X-MICROSOFT") || line.startsWith("X-RESTLOS-ZONE"))).toBe(false);
  });

  it("writes a holiday's free share and an except list in day order, and no plan's lines", () => {
    const text = fileOf(
      source("holiday", { date: d("2027-05-03"), required: 360, part: "end" }, { match: { type: "fixed", month: 1, day: 6 }, except: [d("2030-01-06"), d("2028-01-06"), d("2028-01-07")], required: 0 }),
      { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
    );
    const lines = unfolded(text);
    expect(lines).toContain("X-RESTLOS-TAKE:1/4");
    expect(lines).toContain("EXDATE;VALUE=DATE:20280106,20300106");
    expect(lines.filter((line) => line.startsWith("RRULE"))).toEqual(["RRULE:FREQ=YEARLY"]);
    expect(lines.some((line) => /^X-RESTLOS-(PLAN|REVISION|PERIOD|SPAN)/.test(line))).toBe(false);
    // "Urlaub aus anderem Plan…" takes it as another calendar.
    expect(readOwnIcs(text, { id: "current", revision: 1 }, undefined, "Urlaub")).toBe("other");
  });

  it("lets no source or entry name make a line", () => {
    const hostile = ["a\r\nEND:VEVENT\r\nBEGIN:VEVENT", "‮ab\0", "a\ud800;b,c\\", "😀".repeat(200)];
    for (const name of hostile) {
      const placed = place(sourceEvents(source("info", { date: d("2027-05-03"), name }), YEAR, YEAR).events);
      const text = writeIcs({ source: "info", name, stamp: STAMP, zone: ZONE, events: placed.map((event) => ({ placed: event, title: name, uid: name })) });
      for (const line of text.split("\r\n")) expect(line).not.toMatch(/\p{Cc}|\p{Bidi_Control}|\p{Cs}/u);
      expect(unfolded(text).filter((line) => line === "BEGIN:VEVENT")).toHaveLength(1);
    }
  });

  it("writes a calendar of no events with the source's type", () => {
    expect(unfolded(write("info", []))).toEqual([
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//restlos//restlos-urlaubsplaner//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Kita", "X-RESTLOS-SOURCE:info", "END:VCALENDAR", "",
    ]);
  });
});

describe("placeSourceEvents", () => {
  const whole = (iso: string, take?: number, part?: Part): SourceEvent => ({ kind: "source", type: "mandatory", first: d(iso), last: d(iso), except: [], ...(take === undefined ? {} : { take }), ...(part === undefined ? {} : { part }) });
  const yearly: SourceEvent = { ...whole("2027-12-24", 480, "start"), repeat: { freq: "yearly", until: d("2030-12-24") }, except: [d("2028-12-24"), d("2029-12-24")] };
  const timed: SourceEvent = { ...whole("2027-05-03", 240), position: { from: 240, to: 480 } };

  it.each<[string, SourceEvent, string, string]>([
    ["a yearly event", yearly, '["restlos-ics-1","plan-1","source","kita","20271224","20271225","FREQ=YEARLY;UNTIL=20301224",["20281224","20291224"],"1","start"]', "3dc688019514517945665d66082bdacd"],
    ["a timed event", timed, '["restlos-ics-1","plan-1","source","kita","20270503T103000Z","20270503T143000Z",null,[],"1/2",null]', "5196122672b1a1f032f7cdd1a3b71495"],
    ["an event without a share", whole("2027-05-03"), '["restlos-ics-1","plan-1","source","kita","20270503","20270504",null,[],null,null]', "cc978853406970de0fb856948114f16a"],
  ])("gives %s its key and its id", async (_, event, key, hex) => {
    const [placed] = place([event]);
    expect(placed).toMatchObject({ event, key });
    expect(await hexOf(placed!.key)).toBe(hex);
  });

  it("makes the key of ids with a lone surrogate well-formed", () => {
    expect(place([whole("2027-05-03")], DEFAULT_HALVES, ZONE, { planId: "a\ud800", sourceId: "\udc00" })[0]!.key).toBe('["restlos-ics-1","a�","source","�","20270503","20270504",null,[],null,null]');
  });

  it("changes the key with the day, the repeat, the except dates, the share, the part, the source and the times", () => {
    const keys = [
      place([yearly]),
      place([{ ...yearly, first: d("2028-12-24"), last: d("2028-12-24") }]),
      place([{ ...yearly, repeat: { freq: "yearly" } }]),
      place([{ ...yearly, except: [] }]),
      place([{ ...yearly, take: 240 }]),
      place([{ ...yearly, part: "end" }]),
      place([yearly], DEFAULT_HALVES, ZONE, { ...OWNER, sourceId: "other" }),
      place([yearly], DEFAULT_HALVES, ZONE, { ...OWNER, planId: "plan-2" }),
      place([timed]),
      place([timed], DEFAULT_HALVES, "UTC"),
    ].map((placed) => placed[0]!.key);
    expect(new Set(keys).size).toBe(keys.length);
    // An all-day event has the same key in any zone and at any half-day times.
    expect(place([yearly], { morning: { from: 0, to: 60 }, afternoon: { from: 60, to: 120 } }, "UTC")[0]!.key).toBe(keys[0]);
  });

  it("gives every entry its event: the second and every further one of a key gets that key with its number, so the first keeps it", () => {
    const events = [yearly, { ...yearly, name: "x" }, timed, yearly];
    const placed = place(events);
    expect(placed.map(({ event }) => event)).toEqual(events);
    const [key, timedKey] = [place([yearly])[0]!.key, place([timed])[0]!.key];
    expect(placed.map((event) => event.key)).toEqual([key, `${key.slice(0, -1)},2]`, timedKey, `${key.slice(0, -1)},3]`]);
    expect(place(events).map((event) => event.key)).toEqual(placed.map((event) => event.key));
  });

  it("writes each of two named entries on one day with its own name", () => {
    const school = source("info", { date: d("2027-03-01"), name: "Projekttag" }, { date: d("2027-03-01"), name: "Elternabend" }, { date: d("2027-03-02") });
    const text = fileOf(school);
    expect(unfolded(text).filter((line) => line.startsWith("SUMMARY:"))).toEqual(["SUMMARY:Projekttag", "SUMMARY:Elternabend", "SUMMARY:Kita"]);
    expect(new Set(unfolded(text).filter((line) => line.startsWith("UID:"))).size).toBe(3);
  });
});

describe("readBackEntries", () => {
  it("counts the entries the iCal import gives a source's file: one per event, two for a weekly series over New Year", () => {
    const allDays = [...WEEKDAYS];
    const exported = source(
      "mandatory",
      { date: d("2027-03-01"), take: 480 },
      { date: d("2027-03-02"), take: 240, part: "start" },
      { match: { type: "fixed", month: 5, day: 1 }, validFrom: 2027, take: 480 },
      { match: { type: "range", from: { type: "fixed", month: 7, day: 1 }, to: { type: "fixed", month: 7, day: 31 }, weekdays: ["mon", "fri"] }, validFrom: 2027, validUntil: 2027, take: 480 },
      { match: { type: "range", from: { type: "fixed", month: 12, day: 28 }, to: { type: "fixed", month: 1, day: 3 }, weekdays: allDays }, validFrom: 2027, validUntil: 2027, take: 480 },
    );
    const months: PlanPeriod = { from: { year: 2027, month: 1 }, to: { year: 2028, month: 1 } };
    const { events } = sourceEvents(exported, YEAR, months);
    expect(events).toHaveLength(5);
    expect(readBackEntries(events)).toBe(6);
    const read = readIcs(write("mandatory", place(events)), { zone: ZONE, range: YEAR, from: months.from, to: months.to, halves: DEFAULT_HALVES });
    if (!read.ok) throw new Error(read.refusal);
    const added = sourceFromIcs(read.groups, read.groups.map(({ name }) => ({ name, extent: "exported" })), { type: "mandatory", name: "Kita", color: { slot: "accent-1" }, id: "kita" });
    expect(added.entries).toHaveLength(6);
  });
});

// The property tests: random sources of whole and partial entries, exported for random months and read back.

const fixedDate: fc.Arbitrary<DateRule> = fc
  .tuple(fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 31 }))
  .filter(([month, day]) => day <= daysInMonth(2001, month))
  .map(([month, day]) => ({ type: "fixed", month, day }));
/** Dates near the ends of months and years, where leap years and the period's ends lie, more often. */
const edgeDate: fc.Arbitrary<DateRule> = fc.oneof(
  fc.constantFrom<DateRule>(
    { type: "fixed", month: 2, day: 28 },
    { type: "fixed", month: 3, day: 1 },
    { type: "fixed", month: 12, day: 31 },
    { type: "fixed", month: 1, day: 1 },
    { type: "fixed", month: 2, day: 29, nonLeap: "drop" },
    { type: "fixed", month: 2, day: 29, nonLeap: "mar1" },
  ),
  fixedDate,
);
const weekdays: fc.Arbitrary<Weekday[]> = fc.uniqueArray(fc.constantFrom(...WEEKDAYS), { minLength: 1, maxLength: 7 });
const years = fc.tuple(fc.option(fc.integer({ min: 2024, max: 2034 }), { nil: undefined }), fc.option(fc.integer({ min: 2024, max: 2034 }), { nil: undefined }));
const anyDay = fc.integer({ min: dayFromYmd(2024, 1, 1), max: dayFromYmd(2034, 12, 31) });
/** A match iCal can repeat when it is whole: a yearly date or a range of dates on weekdays. */
const repeatable: fc.Arbitrary<DayMatch> = fc.oneof(edgeDate, fc.tuple(edgeDate, edgeDate, weekdays).map(([from, to, days]): DayMatch => ({ type: "range", from, to, weekdays: days })));
const anyMatch: fc.Arbitrary<DayMatch> = fc.oneof(
  repeatable,
  fc.tuple(edgeDate, fc.integer({ min: 1, max: 40 }), fc.option(weekdays, { nil: undefined })).map(([from, days, list]): DayMatch => ({ type: "range", from, days, ...(list === undefined ? {} : { weekdays: list }) })),
  fc.tuple(edgeDate, edgeDate).map(([from, to]): DayMatch => ({ type: "range", from, to })),
  fc.integer({ min: -60, max: 60 }).map((offset): DateRule => ({ type: "easter", offset })),
);
const whenOf = (match: fc.Arbitrary<DayMatch>): fc.Arbitrary<object> =>
  fc.oneof(
    { weight: 1, arbitrary: anyDay.map((date) => ({ date })) },
    {
      weight: 3,
      arbitrary: fc.tuple(match, years, fc.array(anyDay, { maxLength: 6 })).map(([m, [a, b], except]) => {
        const [validFrom, validUntil] = a !== undefined && b !== undefined && a > b ? [b, a] : [a, b];
        return { match: m, ...(validFrom === undefined ? {} : { validFrom }), ...(validUntil === undefined ? {} : { validUntil }), ...(except.length === 0 ? {} : { except: [...new Set(except)].sort((x, y) => x - y) }) };
      }),
    },
  );
/** Up to 36 months from 2025 to 2033. */
const monthsArb: fc.Arbitrary<PlanPeriod> = fc.tuple(fc.integer({ min: 2025 * 12, max: 2033 * 12 }), fc.integer({ min: 0, max: 35 })).map(([start, length]) => ({
  from: { year: Math.floor(start / 12), month: (start % 12) + 1 },
  to: { year: Math.floor((start + length) / 12), month: ((start + length) % 12) + 1 },
}));
const part = fc.option(fc.constantFrom<Part>("start", "end"), { nil: undefined });
const share = fc.oneof(fc.constant(480), fc.constant(240), fc.integer({ min: 1, max: 480 }));
const weightOf = (type: ExportedSource["type"]): fc.Arbitrary<object> => {
  switch (type) {
    case "holiday":
      return fc.tuple(fc.oneof(fc.constant(0), fc.constant(240), fc.integer({ min: 0, max: 480 })), part).map(([required, p]) => ({ required, ...(p === undefined ? {} : { part: p }) }));
    case "mandatory":
    case "needed":
      return fc.tuple(share, part).map(([take, p]) => ({ take, ...(p === undefined ? {} : { part: p }) }));
    case "info":
    case "paidClosure":
      return fc.constant({});
  }
};
const sourceArb = (match: fc.Arbitrary<DayMatch>, types: readonly ExportedSource["type"][]): fc.Arbitrary<ExportedSource> =>
  fc
    .constantFrom(...types)
    .chain((type) => fc.tuple(fc.constant(type), fc.array(fc.tuple(whenOf(match), weightOf(type)).map(([when, weight]) => ({ ...when, ...weight })), { minLength: 1, maxLength: 6 })))
    .map(([type, entries]) => source(type, ...entries.map((entry, i) => ({ ...entry, name: `e${String(i)}` }))));

/** The days a group of the read covers in `from` … `to`, each with the share and part its event carries. */
function readDays(groups: readonly IcsGroup[], from: DayNumber, to: DayNumber): Set<string> {
  const found = new Set<string>();
  for (const group of groups) {
    for (const span of group.spans) {
      for (let day = Math.max(from, span.from); day <= Math.min(to, span.from + span.days - 1); day++) found.add(`${String(day)} ${String(span.exported?.take)} ${String(span.exported?.part)}`);
    }
    for (const repeat of group.repeats) {
      const except = new Set(repeat.except);
      for (const day of ruleDays(repeat, from, to)) if (!except.has(day)) found.add(`${String(day)} ${String(repeat.exported?.take)} ${String(repeat.exported?.part)}`);
    }
  }
  return found;
}

/** The days the engine matches of each entry in `from` … `to`, after `except`, with the share and part the file writes. */
function engineDays(exported: ExportedSource, from: DayNumber, to: DayNumber): Set<string> {
  const found = new Set<string>();
  for (const entry of exported.entries as readonly Record<string, unknown>[]) {
    const take = exported.type === "holiday" ? 480 - (entry["required"] as number) : (entry["take"] as number | undefined);
    const key = (day: DayNumber) => `${String(day)} ${String(take)} ${String(entry["part"])}`;
    if (typeof entry["date"] === "number") {
      if (entry["date"] >= from && entry["date"] <= to) found.add(key(entry["date"]));
      continue;
    }
    const except = new Set((entry["except"] as DayNumber[] | undefined) ?? []);
    for (const day of ruleDays(entry as unknown as Parameters<typeof ruleDays>[0], from, to)) if (!except.has(day)) found.add(key(day));
  }
  return found;
}

const zones = fc.constantFrom("Europe/Berlin", "America/Los_Angeles", "Pacific/Kiritimati", "UTC");
const halvesArb = fc.constantFrom<IcsHalves>(DEFAULT_HALVES, { morning: { from: 480, to: 780 }, afternoon: { from: 810, to: 990 } }, { morning: { from: 0, to: 720 }, afternoon: { from: 720, to: 1440 } });

describe("the calendar file of random sources, read back", () => {
  it("gives the engine's days for the written repeats, also across leap years and the ends of the months", () => {
    fc.assert(
      fc.property(sourceArb(repeatable, ["info", "paidClosure"]), monthsArb, (exported, months) => {
        const text = fileOf(exported, months);
        const read = readIcs(text, { zone: ZONE, range: YEAR, from: months.from, to: months.to, halves: DEFAULT_HALVES });
        if (!read.ok) throw new Error(read.refusal);
        const { from, to } = periodBounds(months);
        expect(readDays(read.groups, from, to)).toEqual(engineDays(exported, from, to));
        // A whole repeat other than on 29 February is written as one: the reader keeps it as a match, never as dates.
        const repeated = new Set(sourceEvents(exported, YEAR, months).events.filter((event) => event.repeat !== undefined).map((event) => event.name));
        for (const group of read.groups) if (repeated.has(group.name)) expect(group.expanded).toBe(false);
      }),
      { numRuns: 300 },
    );
  }, 120_000);

  it("gives each entry's days, shares and parts in the chosen months, for every type, zone and half-day time", () => {
    fc.assert(
      fc.property(sourceArb(anyMatch, ["holiday", "mandatory", "needed", "info", "paidClosure"]), monthsArb, halvesArb, zones, (exported, months, halves, zone) => {
        const text = fileOf(exported, months, halves, zone);
        const read = readIcs(text, { zone, range: YEAR, from: months.from, to: months.to, halves });
        if (!read.ok) throw new Error(read.refusal);
        expect(read.skipped).toEqual([]);
        const { from, to } = periodBounds(months);
        expect(readDays(read.groups, from, to)).toEqual(engineDays(exported, from, to));
        const shared = exported.type !== "info" && exported.type !== "paidClosure";
        for (const group of read.groups) expect(group.exported !== undefined).toBe(shared);
      }),
      { numRuns: 200 },
    );
  }, 120_000);
});
