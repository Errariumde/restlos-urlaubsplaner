// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import ICAL from "ical.js";
import { describe, expect, it } from "vitest";
import { computePlan } from "../../../src/engine/counting/plan";
import { dayFromIso, isoFromDay, MAX_DAY } from "../../../src/engine/days";
import { icsEvents } from "../../../src/engine/export/ics-events";
import type { EventSpan, HolidayEvent, LeaveEvent } from "../../../src/engine/export/ics-events";
import { DEFAULT_HALVES, type IcsHalves } from "../../../src/engine/file/ics";
import { utf8Length } from "../../../src/engine/file/limits";
import { planInput } from "../../../src/engine/file/model";
import { importOtherPlan } from "../../../src/engine/file/other-plan";
import { writeFile } from "../../../src/engine/file/write";
import { parseWeight } from "../../../src/engine/weight";
import { placeEvents } from "../../../src/export/ics/place";
import { safeText } from "../../../src/export/text";
import { uidFromHex } from "../../../src/export/ics/uid";
import { writeIcs } from "../../../src/export/ics/write";
import type { IcsPlan, PlacedEvent } from "../../../src/export/ics/write";
import { readIcs } from "../../../src/import/ical/read";
import { densePlan } from "../../engine/export/dense-plan";
import { planFileModel } from "../../engine/file/arbitraries";

const d = dayFromIso;
const ZONE = "Europe/Berlin";
const YEAR = { from: { year: 2027, month: 1 }, to: { year: 2028, month: 1 } };
const PLAN: IcsPlan = { id: "plan-1", revision: 7, period: YEAR };
const STAMP = "20261125T120000Z";

const span = (iso: string, from = 0, to = 480, kind: EventSpan["kind"] = "leave"): EventSpan => ({ date: d(iso), from, to, kind });
const allDay = (...spans: EventSpan[]): LeaveEvent => ({ kind: "leave", first: spans[0]!.date, last: spans.at(-1)!.date, spans });
const partial = (iso: string, from: number, to: number, kind: EventSpan["kind"] = "leave"): LeaveEvent =>
  ({ kind: "leave", first: d(iso), last: d(iso), position: { from, to }, share: to - from, place: "start", spans: [span(iso, from, to, kind)] });
const holiday = (iso: string, ruleId: string): HolidayEvent => ({ kind: "holiday", first: d(iso), last: d(iso), ruleId, nameKey: ruleId, substitute: false });

const place = (events: readonly (LeaveEvent | HolidayEvent)[], plan = PLAN, halves = DEFAULT_HALVES, zone = ZONE) => placeEvents(plan, events, halves, zone);
const numbered = (placed: readonly PlacedEvent[], title: (event: PlacedEvent) => string = () => "Urlaub") =>
  placed.map((event, i) => ({ placed: event, title: title(event), uid: `00000000-0000-0000-0000-${String(i).padStart(12, "0")}` }));
const write = (placed: readonly PlacedEvent[], title?: (event: PlacedEvent) => string, plan = PLAN, name = "Urlaub 2027") =>
  writeIcs({ plan, name, stamp: STAMP, zone: ZONE, events: numbered(placed, title) });

const unfolded = (text: string): string[] => text.replaceAll("\r\n ", "").split("\r\n");
const valueOf = (text: string, property: string): string => unfolded(text).find((line) => line.startsWith(`${property}:`))!.slice(property.length + 1);
const unescaped = (text: string): string => text.replace(/\\(.)/g, (_, char: string) => (char === "n" ? "\n" : char));

/** Node's `crypto` and `TextEncoder`, which the project's lib types lack. */
const node = globalThis as unknown as {
  TextEncoder: new () => { encode(text: string): Uint8Array };
  crypto: { subtle: { digest(algorithm: string, data: Uint8Array): Promise<ArrayBuffer> } };
};
async function idOf(key: string): Promise<string> {
  const hash = new Uint8Array(await node.crypto.subtle.digest("SHA-256", new node.TextEncoder().encode(key)));
  return uidFromHex([...hash].map((byte) => byte.toString(16).padStart(2, "0")).join(""));
}

describe("writeIcs", () => {
  it("writes a whole file", () => {
    const events = [
      partial("2027-05-03", 0, 240),
      allDay(span("2027-05-05", 0, 240), span("2027-05-05", 240, 480, "mandatory"), span("2027-05-07")),
      holiday("2027-05-06", "ascension"),
    ];
    const text = write(place(events), ({ event }) => (event.kind !== "leave" ? "Christi Himmelfahrt" : event.share === undefined ? "Urlaub" : "Urlaub; Reise, Süden (½, vormittags) mit einem Titel, der über die Zeile geht"));
    expect(text).toBe(
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//restlos//restlos-urlaubsplaner//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:Urlaub 2027",
        'X-RESTLOS-PLAN:"plan-1"',
        "X-RESTLOS-REVISION:7",
        "X-RESTLOS-PERIOD:2027-01/2028-01",
        "X-RESTLOS-ZONE:Europe/Berlin",
        "BEGIN:VEVENT",
        "UID:00000000-0000-0000-0000-000000000000",
        "DTSTAMP:20261125T120000Z",
        "DTSTART:20270503T060000Z",
        "DTEND:20270503T100000Z",
        "SUMMARY:Urlaub\\; Reise\\, Süden (½\\, vormittags) mit einem Titel\\, der üb",
        " er die Zeile geht",
        "TRANSP:OPAQUE",
        "X-MICROSOFT-CDO-BUSYSTATUS:OOF",
        "X-RESTLOS-SPAN:2027-05-03 0 1/2 leave",
        "END:VEVENT",
        "BEGIN:VEVENT",
        "UID:00000000-0000-0000-0000-000000000001",
        "DTSTAMP:20261125T120000Z",
        "DTSTART;VALUE=DATE:20270505",
        "DTEND;VALUE=DATE:20270508",
        "SUMMARY:Urlaub",
        "TRANSP:OPAQUE",
        "X-MICROSOFT-CDO-BUSYSTATUS:OOF",
        "X-RESTLOS-SPAN:2027-05-05 0 1/2 leave",
        "X-RESTLOS-SPAN:2027-05-05 1/2 1 mandatory",
        "X-RESTLOS-SPAN:2027-05-07 0 1 leave",
        "END:VEVENT",
        "BEGIN:VEVENT",
        "UID:00000000-0000-0000-0000-000000000002",
        "DTSTAMP:20261125T120000Z",
        "DTSTART;VALUE=DATE:20270506",
        "DTEND;VALUE=DATE:20270507",
        "SUMMARY:Christi Himmelfahrt",
        "TRANSP:TRANSPARENT",
        "X-RESTLOS-TYPE:holiday",
        "END:VEVENT",
        "END:VCALENDAR",
        "",
      ].join("\r\n"),
    );
  });
  it.each(["", "2026-11-25T12:00:00Z", "20261125T120000", "20261125", "20261125T120000Z\r\nX:1", "+0102611-25T120000Z"])("takes no stamp %j", (stamp) => {
    expect(() => writeIcs({ plan: PLAN, name: "Urlaub", stamp, zone: ZONE, events: [] })).toThrow(RangeError);
  });
  it("takes a plan or a source's type, never both and never neither", () => {
    const common = { name: "Urlaub", stamp: STAMP, zone: ZONE, events: [] };
    // @ts-expect-error A file is of a plan or of a source.
    writeIcs({ ...common, plan: PLAN, source: "info" });
    // @ts-expect-error A file is of a plan or of a source.
    writeIcs(common);
    expect(unfolded(writeIcs({ ...common, source: "info" }))).toContain("X-RESTLOS-SOURCE:info");
  });
  it("writes the zone only when an event has a time", () => {
    const zoneLines = (text: string): string[] => unfolded(text).filter((line) => line.startsWith("X-RESTLOS-ZONE"));
    expect(zoneLines(write(place([allDay(span("2027-05-05")), holiday("2027-05-06", "ascension")])))).toEqual([]);
    expect(zoneLines(write([]))).toEqual([]);
    expect(zoneLines(write(place([allDay(span("2027-05-05")), partial("2027-05-07", 0, 240)])))).toEqual(["X-RESTLOS-ZONE:Europe/Berlin"]);
  });
  it("leaves out the end of an all-day event on the last day a date can name", () => {
    const text = write(place([allDay({ date: MAX_DAY, from: 0, to: 480, kind: "leave" })]));
    expect(unfolded(text).filter((line) => line.startsWith("DT"))).toEqual([`DTSTAMP:${STAMP}`, "DTSTART;VALUE=DATE:99991231"]);
  });

  const hostile = fc.oneof(
    fc.constantFrom("a\r\nEND:VEVENT", "a\nb", "\0", "\u202eab", "\ud800", "a\udc00b", ";", ",", "\\", "\\n", "\\\\,;", "=cmd|' /C calc'!A0", "😀".repeat(10_000), "½".repeat(10_000), '"', "", "\u007f\u0085\u2028"),
    fc.string({ unit: "binary", maxLength: 200 }),
    fc.array(fc.integer({ min: 0, max: 0xffff }), { maxLength: 200 }).map((units) => String.fromCharCode(...units)),
  );
  it("lets no text make a line or change the plan's id", () => {
    fc.assert(
      fc.property(hostile, hostile, hostile, (title, name, id) => {
        const placed = place([partial("2027-05-03", 0, 240), holiday("2027-05-06", title)], { ...PLAN, id });
        const text = writeIcs({ plan: { ...PLAN, id }, name, stamp: STAMP, zone: title, events: placed.map((event) => ({ placed: event, title, uid: name })) });
        for (const line of text.split("\r\n")) {
          expect(utf8Length(line)).toBeLessThanOrEqual(75);
          expect(line).not.toMatch(/\p{Cc}|\p{Bidi_Control}|\p{Cs}/u);
        }
        expect(unfolded(text).map((line) => line.split(/[:;]/, 1)[0])).toEqual([
          "BEGIN", "VERSION", "PRODID", "CALSCALE", "METHOD", "X-WR-CALNAME", "X-RESTLOS-PLAN", "X-RESTLOS-REVISION", "X-RESTLOS-PERIOD", "X-RESTLOS-ZONE",
          "BEGIN", "UID", "DTSTAMP", "DTSTART", "DTEND", "SUMMARY", "TRANSP", "X-MICROSOFT-CDO-BUSYSTATUS", "X-RESTLOS-SPAN", "END",
          "BEGIN", "UID", "DTSTAMP", "DTSTART", "DTEND", "SUMMARY", "TRANSP", "X-RESTLOS-TYPE", "END",
          "END", "",
        ]);
        expect(JSON.parse(unescaped(valueOf(text, "X-RESTLOS-PLAN")))).toBe(id);
        expect(unescaped(valueOf(text, "SUMMARY"))).toBe(safeText(title));
        const calendar = new ICAL.Component(ICAL.parse(text) as unknown[]);
        expect(calendar.getAllSubcomponents("vevent").map((event) => event.getFirstPropertyValue("summary"))).toEqual([safeText(title), safeText(title)]);
      }),
      { numRuns: 300 },
    );
  });
});

describe("placeEvents", () => {
  it.each<[string, LeaveEvent | HolidayEvent, string, string]>([
    [
      "a partial event", partial("2027-05-03", 0, 240),
      '["restlos-ics-1","plan-1","leave","20270503T060000Z","20270503T100000Z",["2027-05-03 0 1/2 leave"]]', "ec99124e-1f10-836e-ff96-f90bafcc23ca",
    ],
    [
      "a run of days", allDay(span("2027-12-31"), span("2028-01-03", 0, 480, "mandatory")),
      '["restlos-ics-1","plan-1","leave","20271231","20280104",["2027-12-31 0 1 leave","2028-01-03 0 1 mandatory"]]', "c2f32d5b-80be-c1e7-de49-f3f6ceda65e3",
    ],
    ["a holiday", holiday("2027-05-06", "ascension"), '["restlos-ics-1","plan-1","holiday","ascension","20270506","20270507"]', "94463dc1-0100-bed7-39fd-95b638166657"],
  ])("gives %s its key and its id", async (_, event, key, uid) => {
    const [placed] = place([event]);
    expect(placed).toMatchObject({ event, key });
    expect(await idOf(placed!.key)).toBe(uid);
  });
  it("makes the key of a plan id with a lone surrogate well-formed", async () => {
    const [placed] = place([holiday("2027-05-06", "ä\udc00")], { ...PLAN, id: 'a"\ud800' });
    expect(placed!.key).toBe('["restlos-ics-1","a\\"\ufffd","holiday","ä\ufffd","20270506","20270507"]');
    expect(await idOf(placed!.key)).toBe("334a29c4-96b3-67e9-8e07-ef21a622912a");
  });
  const one = (event: LeaveEvent, plan = PLAN, halves: IcsHalves = DEFAULT_HALVES, zone = ZONE): string => place([event], plan, halves, zone)[0]!.key;
  const half = partial("2027-05-03", 0, 240);
  const later: IcsHalves = { morning: { from: 540, to: 780 }, afternoon: { from: 810, to: 1050 } };
  it("changes the key with the day, the share, the kind, the plan's id and a timed event's times", () => {
    const keys = [
      one(half),
      one(partial("2027-05-04", 0, 240)),
      one(partial("2027-05-03", 0, 120)),
      one(partial("2027-05-03", 240, 480)),
      one(partial("2027-05-03", 0, 240, "mandatory")),
      one(half, { ...PLAN, id: "plan-2" }),
      one(half, PLAN, later),
      one(half, PLAN, DEFAULT_HALVES, "UTC"),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("keeps the key for the same plan and choices, another revision or period, and an all-day event at other times", () => {
    expect(one(half, { ...PLAN, revision: 8, period: { from: YEAR.from, to: YEAR.from } })).toBe(one(half));
    expect(one(allDay(span("2027-05-03")), PLAN, later, "UTC")).toBe(one(allDay(span("2027-05-03"))));
  });
  it("gives an exact copy once", () => {
    expect(place([half, holiday("2027-05-06", "x"), half, holiday("2027-05-06", "x"), holiday("2027-05-06", "y")]).map(({ event }) => event))
      .toEqual([half, holiday("2027-05-06", "x"), holiday("2027-05-06", "y")]);
  });
  it.each([["20270503T000000Z", "Nowhere/None"], ["20270503T000000Z", "UTC"]])("places at %s in the zone %s", (start, zone) => {
    const halves: IcsHalves = { morning: { from: 0, to: 60 }, afternoon: { from: 60, to: 120 } };
    expect(place([half], PLAN, halves, zone)[0]!.start).toBe(start);
  });
});

describe("the calendar file of random plans", () => {
  const halves = fc.constantFrom<IcsHalves>(
    DEFAULT_HALVES,
    { morning: { from: 480, to: 780 }, afternoon: { from: 810, to: 990 } },
    { morning: { from: 480, to: 481 }, afternoon: { from: 481, to: 482 } },
  );
  const zone = fc.constantFrom("Europe/Berlin", "Asia/Kolkata", "Pacific/Kiritimati");
  const options = fc.record({ timed: fc.boolean(), stretches: fc.boolean(), holidays: fc.boolean() });
  it("holds the dates, the titles and the spans that another plan imports, each event with an id of its own", () => {
    fc.assert(
      fc.property(fc.oneof(planFileModel, densePlan), options, halves, zone, (file, choice, h, z) => {
        const imported = importOtherPlan(writeFile(file), { id: "another plan", revision: 1 });
        if (!imported.ok) return;
        const { events } = icsEvents(computePlan(planInput(file)), file.plan.days, choice);
        const plan: IcsPlan = { id: file.id, revision: file.revision, period: file.plan.range };
        const placed = placeEvents(plan, events, h, z);
        expect(new Set(placed.map(({ key }) => key)).size).toBe(events.length);
        const text = write(placed, ({ event }) => `T;${event.kind},\\${isoFromDay(event.first)}½`, plan);
        const calendar = new ICAL.Component(ICAL.parse(text) as unknown[]);
        const vevents = calendar.getAllSubcomponents("vevent");
        expect(vevents.map((v) => v.getFirstPropertyValue("summary"))).toEqual(placed.map(({ event }) => `T;${event.kind},\\${isoFromDay(event.first)}½`));
        const spans: EventSpan[] = [];
        for (const [i, v] of vevents.entries()) {
          const { event, start, end } = placed[i]!;
          const times = ["dtstart", "dtend"].map((name) => (v.getFirstPropertyValue(name) as InstanceType<typeof ICAL.Time>).toICALString());
          expect(times).toEqual([start, end]);
          expect(end > start).toBe(true);
          if (event.kind === "holiday" || event.position === undefined) {
            expect(start).toBe(isoFromDay(event.first).replaceAll("-", ""));
            expect(end).toBe(isoFromDay(event.last + 1).replaceAll("-", ""));
          } else expect(start).toMatch(/^\d{8}T\d{6}Z$/);
          for (const property of v.getAllProperties("x-restlos-span")) {
            const [date, from, to, kind] = (property.getFirstValue() as string).split(" ");
            spans.push({ date: d(date!), from: parseWeight(from!), to: parseWeight(to!), kind: kind as EventSpan["kind"] });
          }
        }
        expect(spans).toEqual(imported.entries);

        // The iCal reader takes every event on its days, and a timed event on its one day.
        const read = readIcs(text, { zone: z, range: file.plan.range, halves: h });
        if (!read.ok) throw new Error(read.refusal);
        expect(read.skipped).toEqual([]);
        const days = read.groups.flatMap((group) => group.spans).map((s) => [s.from, s.from + s.days - 1]);
        const byDay = (a: readonly number[], b: readonly number[]) => a[0]! - b[0]! || a[1]! - b[1]!;
        expect(days.toSorted(byDay)).toEqual(events.map((event) => [event.first, event.last]).toSorted(byDay));
      }),
      { numRuns: 100 },
    );
  }, 60_000);
});

describe("the iCal reader on the calendar file", () => {
  it.each<[string, IcsHalves]>([
    ["the default half-day times", DEFAULT_HALVES],
    ["unequal halves", { morning: { from: 480, to: 780 }, afternoon: { from: 810, to: 990 } }],
    ["halves of a minute", { morning: { from: 480, to: 481 }, afternoon: { from: 481, to: 482 } }],
    ["halves from midnight to midnight", { morning: { from: 0, to: 720 }, afternoon: { from: 720, to: 1440 } }],
  ])("suggests the right extent with %s", (_, halves) => {
    const timed: LeaveEvent = { ...allDay(span("2027-05-06")), position: { from: 0, to: 480 } };
    const events = [partial("2027-05-03", 0, 240), partial("2027-05-04", 240, 480), allDay(span("2027-05-05")), timed];
    const read = readIcs(write(place(events, PLAN, halves), ({ event }) => isoFromDay(event.first)), { zone: ZONE, range: YEAR, halves });
    if (!read.ok) throw new Error(read.refusal);
    expect(read.skipped).toEqual([]);
    expect(read.calendarName).toBe("Urlaub 2027");
    expect(read.groups.map(({ name, suggested }) => [name, suggested])).toEqual([
      ["2027-05-03", "start"], ["2027-05-04", "end"], ["2027-05-05", "full"], ["2027-05-06", "full"],
    ]);
  });
});

describe("uidFromHex", () => {
  it("takes the first 32 digits as 8-4-4-4-12", () => {
    expect(uidFromHex("0123456789abcdef0123456789abcdefffff")).toBe("01234567-89ab-cdef-0123-456789abcdef");
  });
});
