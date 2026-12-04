// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computePlan } from "../../../src/engine/counting/plan";
import { dayFromIso } from "../../../src/engine/days";
import { icsEvents, type IcsEventOptions } from "../../../src/engine/export/ics-events";
import { DEFAULT_HALVES, type IcsHalves } from "../../../src/engine/file/ics";
import { LIMITS } from "../../../src/engine/file/limits";
import { planInput } from "../../../src/engine/file/model";
import { importOtherPlan } from "../../../src/engine/file/other-plan";
import { readFile } from "../../../src/engine/file/read";
import type { PlanFile } from "../../../src/engine/file/types";
import { writeFile } from "../../../src/engine/file/write";
import { placeEvents } from "../../../src/export/ics/place";
import { safeText } from "../../../src/export/text";
import { writeIcs } from "../../../src/export/ics/write";
import { readOwnIcs, startsAsCalendar, type OwnIcsImport } from "../../../src/import/ical/own";
import { densePlan } from "../../engine/export/dense-plan";
import { planFileModel } from "../../engine/file/arbitraries";
import { planFile } from "../../engine/file/helpers";

const d = dayFromIso;
const CURRENT = { id: "current-plan", revision: 1 };
const UNNAMED = "Urlaub";
const STAMP = "20261125T120000Z";
const PLAIN: IcsEventOptions = { timed: false, stretches: false, holidays: false };

const read = (text: string, previous?: Parameters<typeof readOwnIcs>[2]): OwnIcsImport | "other" | "notIcs" => readOwnIcs(text, CURRENT, previous, UNNAMED);

/** The read of an own export; throws for any other outcome. */
function taken(text: string): Extract<OwnIcsImport, { ok: true }> {
  const result = read(text);
  if (typeof result === "string" || !result.ok) throw new Error(`not taken: ${JSON.stringify(result)}`);
  return result;
}

/** The plan model of a plan file's text. */
function modelOf(text: string): PlanFile {
  const result = readFile(text);
  if (!result.ok || result.file.kind !== "plan") throw new Error("not a plan");
  return result.file;
}

/** The calendar file the app writes of `file`. */
function exportOf(file: PlanFile, options: IcsEventOptions = PLAIN, halves: IcsHalves = DEFAULT_HALVES, zone = "Europe/Berlin", name = "Urlaub 2027"): string {
  const { events } = icsEvents(computePlan(planInput(file)), file.plan.days, options);
  const plan = { id: file.id, revision: file.revision, period: file.plan.range };
  const placed = placeEvents(plan, events, halves, zone);
  return writeIcs({ plan, name, stamp: STAMP, zone, events: placed.map((event, i) => ({ placed: event, title: "Urlaub", uid: `uid-${String(i)}` })) });
}

/**
 * A plan for 2027 with full days on 10 to 12 May, half days on 14 May (morning) and 18 May (afternoon), a quarter
 * on 19 May, and a full week from 26 July: eleven charged spans over ten events without `stretches`.
 */
const SAMPLE = modelOf(
  planFile(
    {
      days: [
        { date: "2027-05-10", take: "1" },
        { date: "2027-05-11", take: "1" },
        { date: "2027-05-12", take: "1" },
        { date: "2027-05-14", take: "1/2", part: "start" },
        { date: "2027-05-18", take: "1/2", part: "end" },
        { date: "2027-05-19", take: "1/4", part: "start" },
        ...["26", "27", "28", "29", "30"].map((day) => ({ date: `2027-07-${day}`, take: "1" })),
      ],
    },
    { id: "plan-1", revision: 3, contract: { region: { country: "DE", state: "BY" }, week: [{ from: "2020-01-01", required: { mon: "1", tue: "1", wed: "1", thu: "1", fri: "1", sat: "0", sun: "0" } }], rules: [], minUnit: "1/4" } },
  ),
);

/** What `importOtherPlan` makes of `file` for the current plan. */
function imported(file: PlanFile) {
  const result = importOtherPlan(writeFile(file), CURRENT);
  if (!result.ok) throw new Error(`refused: ${result.refusal.code}`);
  return result;
}

const lines = (text: string): string[] => text.replaceAll("\r\n ", "").split("\r\n").filter((line) => line !== "");
const joined = (list: readonly string[]): string => list.map((line) => `${line}\r\n`).join("");

/** `text` with each event's lines given to `change`; an event it returns empty is dropped. */
function eachEvent(text: string, change: (event: string[], index: number) => string[]): string {
  const out: string[] = [];
  let event: string[] | undefined;
  let index = 0;
  for (const line of lines(text)) {
    if (line === "BEGIN:VEVENT") event = [line];
    else if (event !== undefined) {
      event.push(line);
      if (line === "END:VEVENT") {
        out.push(...change(event, index++));
        event = undefined;
      }
    } else out.push(line);
  }
  return joined(out);
}

/** `text` with the event whose first span is on `iso` given to `change`. */
const onEvent = (text: string, iso: string, change: (event: string[]) => string[]): string =>
  eachEvent(text, (event) => (event.some((line) => line.startsWith(`X-RESTLOS-SPAN:${iso} `)) ? change(event) : event));

const withCalendarLines = (text: string, change: (lines: string[]) => string[]): string => {
  const list = lines(text);
  const first = list.indexOf("BEGIN:VEVENT");
  const head = list.slice(0, first === -1 ? -1 : first);
  return joined([...change(head), ...list.slice(head.length)]);
};

// Hand-written own exports, for the cases the writer can't give.
const calendar = (...body: string[]): string => joined(["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//restlos//restlos-urlaubsplaner//EN", ...body, "END:VCALENDAR"]);
const HEAD = ["X-WR-CALNAME:Urlaub 2027", 'X-RESTLOS-PLAN:"plan-1"', "X-RESTLOS-REVISION:3", "X-RESTLOS-PERIOD:2027-01/2027-12"];
let uid = 0;
const event = (...body: string[]): string[] => ["BEGIN:VEVENT", `UID:own-${String(++uid)}`, `DTSTAMP:${STAMP}`, ...body, "SUMMARY:Urlaub", "END:VEVENT"];
const allDay = (start: string, end: string | undefined, ...spans: string[]): string[] =>
  event(`DTSTART;VALUE=DATE:${start}`, ...(end === undefined ? [] : [`DTEND;VALUE=DATE:${end}`]), ...spans.map((span) => `X-RESTLOS-SPAN:${span}`));
const timed = (start: string, end: string | undefined, ...spans: string[]): string[] =>
  event(`DTSTART:${start}`, ...(end === undefined ? [] : [`DTEND:${end}`]), ...spans.map((span) => `X-RESTLOS-SPAN:${span}`));
const own = (...events: string[][]): string => calendar(...HEAD, ...events.flat());
const entry = (iso: string, from = 0, to = 480, kind: "leave" | "mandatory" = "leave") => ({ date: d(iso), from, to, kind });

/** A UTC `DATE-TIME` such as `20270514T060000Z` moved by `minutes`. */
function movedStamp(stamp: string, minutes: number): string {
  const [y = 0, m = 1, day = 1, h = 0, min = 0, s = 0] = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(stamp)!.slice(1).map(Number);
  return new Date(Date.UTC(y, m - 1, day, h, min + minutes, s)).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** `text` with the UTC times of the event whose first span is on `iso` moved by `days`. */
const movedBy = (text: string, iso: string, days: number): string =>
  onEvent(text, iso, (event) => event.map((line) => line.replace(/^(DT(?:START|END)):(\d{8}T\d{6}Z)$/, (_, name: string, stamp: string) => `${name}:${movedStamp(stamp, days * 1440)}`)));

/** `text` without its calendar's `X-RESTLOS-ZONE`. */
const withoutZone = (text: string): string => withCalendarLines(text, (head) => head.filter((line) => !line.startsWith("X-RESTLOS-ZONE:")));

describe("readOwnIcs: the round trip", () => {
  const halves = fc.constantFrom<IcsHalves>(
    DEFAULT_HALVES,
    { morning: { from: 480, to: 780 }, afternoon: { from: 810, to: 990 } },
    { morning: { from: 0, to: 1 }, afternoon: { from: 1439, to: 1440 } },
  );
  const zone = fc.constantFrom("Europe/Berlin", "Asia/Kolkata", "Pacific/Kiritimati", "Pacific/Pago_Pago", "UTC", "Nowhere/None");
  const options = fc.record({ timed: fc.boolean(), stretches: fc.boolean(), holidays: fc.boolean() });
  it("gives exactly what importOtherPlan gives of the plan, for every option, half-day time and zone", () => {
    fc.assert(
      fc.property(fc.oneof(planFileModel, densePlan), options, halves, zone, fc.string(), (file, choice, h, z, name) => {
        const text = exportOf(file, choice, h, z, name);
        const plan = importOtherPlan(writeFile(file), CURRENT);
        const result = read(text);
        if (!plan.ok) {
          expect(result).toEqual({ ok: false, refusal: plan.refusal });
          return;
        }
        expect(result).toEqual({
          ok: true,
          plan: { id: file.id, name: safeText(name) || UNNAMED, revision: file.revision },
          period: plan.period,
          entries: plan.entries,
          notices: [],
          report: [],
          changed: 0,
        });
      }),
      { numRuns: 150 },
    );
  });

  it("reads the sample as its plan file", () => {
    for (const options of [PLAIN, { timed: true, stretches: false, holidays: true }, { timed: false, stretches: true, holidays: true }]) {
      const result = taken(exportOf(SAMPLE, options));
      expect(result.entries).toEqual(imported(SAMPLE).entries);
      expect(result.entries).toHaveLength(11);
      expect(result.plan).toEqual({ id: "plan-1", name: "Urlaub 2027", revision: 3 });
      expect(result.period).toEqual({ from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } });
    }
  });
});

describe("readOwnIcs: what calendar programs do to a file", () => {
  const plain = exportOf(SAMPLE);
  const withTimes = exportOf(SAMPLE, { timed: true, stretches: false, holidays: false });
  const stretched = exportOf(SAMPLE, { timed: false, stretches: true, holidays: false });
  const expected = imported(SAMPLE).entries;
  const same = (text: string) => {
    const result = taken(text);
    expect(result.entries).toEqual(expected);
    expect(result.changed).toBe(0);
  };
  const changedBy = (text: string, changed: number, without: readonly string[]) => {
    const result = taken(text);
    expect(result.changed).toBe(changed);
    expect(result.entries).toEqual(expected.filter((span) => !without.some((iso) => span.date === d(iso))));
  };

  it("takes the events with their properties in another order", () => {
    same(eachEvent(plain, (event) => [event[0]!, ...event.slice(1, -1).reverse(), event.at(-1)!]));
    same(eachEvent(stretched, (event) => [event[0]!, ...event.slice(1, -1).reverse(), event.at(-1)!]));
    same(withCalendarLines(plain, (head) => [head[0]!, ...head.slice(1).reverse()]));
    same(withCalendarLines(withTimes, (head) => [head[0]!, ...head.slice(1).reverse()]));
  });

  it("takes the spans of a day in another order", () => {
    // Half a day of leave and half a day of mandatory leave on 24 December, as one event.
    const text = own(allDay("20271224", "20271225", "2027-12-24 1/2 1 mandatory", "2027-12-24 0 1/2 leave"));
    expect(taken(text)).toMatchObject({ entries: [entry("2027-12-24", 0, 240), entry("2027-12-24", 240, 480, "mandatory")], changed: 0 });
    const run = own(allDay("20270510", "20270512", "2027-05-11 0 1 leave", "2027-05-10 0 1 leave"));
    expect(taken(run)).toMatchObject({ entries: [entry("2027-05-10"), entry("2027-05-11")], changed: 0 });
  });

  it("takes lines folded otherwise, unfolded or ending in LF", () => {
    const refolded = lines(plain).map((line) => line.match(/.{1,30}/g)!.join("\r\n "));
    same(joined(refolded));
    same(lines(plain).join("\r\n"));
    same(plain.replaceAll("\r\n", "\n"));
    same(`\ufeff${plain}`);
  });

  it("takes times rewritten with a TZID and a VTIMEZONE added", () => {
    const vtimezone = [
      "BEGIN:VTIMEZONE", "TZID:Europe/Berlin",
      "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
      "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
      "END:VTIMEZONE",
    ];
    // 06:00 UTC on a day in May is 08:00 in Berlin.
    const local = (line: string) => line.replace(/^(DT(?:START|END)):(\d{8})T(\d{2})(\d{4})Z$/, (_, name: string, date: string, hour: string, rest: string) => `${name};TZID=Europe/Berlin:${date}T${String(Number(hour) + 2).padStart(2, "0")}${rest}`);
    const rewritten = withCalendarLines(eachEvent(withTimes, (event) => event.map(local)), (head) => [...head, ...vtimezone]);
    expect(rewritten).toContain("DTSTART;TZID=Europe/Berlin:20270514T080000");
    expect(taken(withTimes).entries).toEqual(expected);
    same(rewritten);
    // An unknown TZID and a floating time count by the date as written.
    same(eachEvent(withTimes, (event) => event.map((line) => line.replace(/^(DT(?:START|END)):(\d{8}T\d{6})Z$/, "$1;TZID=W. Europe Standard Time:$2"))));
    same(eachEvent(withTimes, (event) => event.map((line) => line.replace(/^(DT(?:START|END)):(\d{8}T\d{6})Z$/, "$1:$2"))));
  });

  it("takes duplicated events once and not as changed, also a whole file imported twice", () => {
    same(eachEvent(plain, (event) => [...event, ...event.map((line) => (line.startsWith("UID:") ? `${line}-copy` : line))]));
    same(eachEvent(plain, (event) => [...event, ...event]));
  });

  it("takes changed titles, another PRODID, dropped holidays and the app's own properties dropped on some events", () => {
    same(eachEvent(plain, (event) => event.map((line) => (line.startsWith("SUMMARY:") ? "SUMMARY:Ferien\\, endlich" : line))));
    same(plain.replace("PRODID:-//restlos//restlos-urlaubsplaner//EN", "PRODID:-//Google Inc//Google Calendar 70.9054//EN"));
    const holidays = exportOf(SAMPLE, { timed: false, stretches: false, holidays: true });
    same(holidays);
    same(eachEvent(holidays, (event) => (event.includes("TRANSP:TRANSPARENT") ? [] : event)));
  });

  it("takes holidays whose TRANSP a calendar dropped or made opaque, by their mark", () => {
    const holidays = exportOf(SAMPLE, { timed: false, stretches: false, holidays: true });
    expect(lines(holidays).filter((line) => line === "X-RESTLOS-TYPE:holiday").length).toBeGreaterThan(0);
    same(eachEvent(holidays, (event) => event.filter((line) => line !== "TRANSP:TRANSPARENT")));
    same(eachEvent(holidays, (event) => event.map((line) => (line === "TRANSP:TRANSPARENT" ? "TRANSP:OPAQUE" : line))));
    // A leave event whose app properties a calendar dropped still counts.
    changedBy(onEvent(holidays, "2027-05-14", (event) => event.filter((line) => !line.startsWith("X-RESTLOS-"))), 1, ["2027-05-14"]);
    // A holiday without its mark and opaque counts, as before.
    const unmarked = eachEvent(holidays, (event) => event.filter((line) => line !== "X-RESTLOS-TYPE:holiday" && line !== "TRANSP:TRANSPARENT"));
    expect(taken(unmarked).changed).toBeGreaterThan(0);
  });

  it("counts an event without spans as changed unless it is transparent, as the writer writes holidays", () => {
    const holidays = exportOf(SAMPLE, { timed: false, stretches: false, holidays: true });
    const spansDropped = (text: string): string => eachEvent(text, (event) => event.filter((line) => !line.startsWith("X-RESTLOS-SPAN:")));
    // A calendar that drops the app's own properties: every leave event shows as changed, the holidays don't.
    const leaveEvents = lines(plain).filter((line) => line === "BEGIN:VEVENT").length;
    expect(taken(spansDropped(holidays))).toMatchObject({ entries: [], changed: leaveEvents });
    changedBy(onEvent(plain, "2027-05-14", (event) => event.filter((line) => !line.startsWith("X-RESTLOS-SPAN:"))), 1, ["2027-05-14"]);
    // Without TRANSP an event is opaque.
    const noTransp = onEvent(plain, "2027-05-14", (event) => event.filter((line) => !line.startsWith("X-RESTLOS-SPAN:") && !line.startsWith("TRANSP:")));
    changedBy(noTransp, 1, ["2027-05-14"]);
    const transparent = onEvent(plain, "2027-05-14", (event) => event.filter((line) => !line.startsWith("X-RESTLOS-SPAN:")).map((line) => (line === "TRANSP:OPAQUE" ? "TRANSP:transparent" : line)));
    changedBy(transparent, 0, ["2027-05-14"]);
    // Copies of an event without spans count once.
    expect(taken(eachEvent(spansDropped(plain), (event) => [...event, ...event]))).toMatchObject({ entries: [], changed: leaveEvents });
  });

  it("counts an event moved in both copies of a file imported twice once", () => {
    const moved = onEvent(plain, "2027-05-10", (event) => event.map((line) => line.replace("DTSTART;VALUE=DATE:20270510", "DTSTART;VALUE=DATE:20270517").replace("DTEND;VALUE=DATE:20270511", "DTEND;VALUE=DATE:20270518")));
    changedBy(eachEvent(moved, (event) => [...event, ...event.map((line) => (line.startsWith("UID:") ? `${line}-copy` : line))]), 1, ["2027-05-10"]);
  });

  it("counts nothing when one copy of a file imported twice was moved and the other is taken", () => {
    const twice = eachEvent(plain, (event) => [...event, ...event.map((line) => (line.startsWith("UID:") ? `${line}-copy` : line))]);
    const moved = onEvent(twice, "2027-05-10", (event) =>
      event.some((line) => line.endsWith("-copy"))
        ? event.map((line) => line.replace("DTSTART;VALUE=DATE:20270510", "DTSTART;VALUE=DATE:20270517").replace("DTEND;VALUE=DATE:20270511", "DTEND;VALUE=DATE:20270518"))
        : event,
    );
    expect(moved).toContain("DTSTART;VALUE=DATE:20270517");
    same(moved);
  });

  it("counts a moved event as changed and doesn't take it", () => {
    const moved = onEvent(plain, "2027-05-10", (event) => event.map((line) => line.replace("DTSTART;VALUE=DATE:20270510", "DTSTART;VALUE=DATE:20270517").replace("DTEND;VALUE=DATE:20270511", "DTEND;VALUE=DATE:20270518")));
    changedBy(moved, 1, ["2027-05-10"]);
    // A timed event two days away from its span's date.
    const away = onEvent(withTimes, "2027-05-14", (event) => event.map((line) => line.replace(/^DT(START|END):20270514/, "DT$1:20270516")));
    changedBy(away, 1, ["2027-05-14"]);
  });

  it("has the export's zone once in a file with timed events", () => {
    expect(lines(withTimes).filter((line) => line.startsWith("X-RESTLOS-ZONE:"))).toEqual(["X-RESTLOS-ZONE:Europe/Berlin"]);
  });

  it.each(["Pacific/Kiritimati", "Pacific/Pago_Pago", "Europe/Berlin"])("counts a timed event moved by a day either way in the zone %s", (zone) => {
    const text = exportOf(SAMPLE, { timed: true, stretches: false, holidays: false }, DEFAULT_HALVES, zone);
    same(text);
    for (const days of [1, -1]) changedBy(movedBy(text, "2027-05-14", days), 1, ["2027-05-14"]);
  });

  it("takes a time a calendar rewrote with a TZID of another zone when its date in the export's zone is the span's", () => {
    // 08:00 on 14 May at UTC−11 is 09:00 on 15 May at UTC+14.
    const text = exportOf(SAMPLE, { timed: true, stretches: false, holidays: false }, DEFAULT_HALVES, "Pacific/Pago_Pago");
    const rewritten = eachEvent(text, (event) =>
      event.map((line) => line.replace(/^(DT(?:START|END)):(\d{8}T\d{6}Z)$/, (_, name: string, stamp: string) => `${name};TZID=Pacific/Kiritimati:${movedStamp(stamp, 14 * 60).slice(0, -1)}`)),
    );
    expect(rewritten).toContain("DTSTART;TZID=Pacific/Kiritimati:20270515T090000");
    same(rewritten);
  });

  it("takes a timed event within a day of its span's date, in UTC, when the file names no zone or one Intl doesn't know", () => {
    for (const text of [withoutZone(withTimes), withTimes.replace("X-RESTLOS-ZONE:Europe/Berlin", "X-RESTLOS-ZONE:Nowhere/None")]) {
      same(movedBy(text, "2027-05-14", 1));
      same(movedBy(text, "2027-05-14", -1));
      const before = onEvent(text, "2027-05-14", (event) => event.map((line) => line.replace(/^DTSTART:20270514T\d{6}Z/, "DTSTART:20270513T230000Z")));
      same(before);
      changedBy(movedBy(text, "2027-05-14", 2), 1, ["2027-05-14"]);
    }
  });

  it("takes a time with a TZID that Intl doesn't know, or a floating time, within a day of its date as written, also when the file names its zone", () => {
    // Outlook writes Windows zone names. 06:00 UTC on 14 May, written as a wall clock without a known zone.
    const unknown = (line: string) => line.replace(/^(DT(?:START|END)):(\d{8}T\d{6})Z$/, "$1;TZID=Pacific Standard Time:$2");
    const floating = (line: string) => line.replace(/^(DT(?:START|END)):(\d{8}T\d{6})Z$/, "$1:$2");
    for (const rewrite of [unknown, floating]) {
      const text = eachEvent(withTimes, (event) => event.map(rewrite));
      expect(text).toContain("X-RESTLOS-ZONE:Europe/Berlin");
      same(text);
      for (const days of [1, -1]) {
        const moved = eachEvent(movedBy(withTimes, "2027-05-14", days), (event) => event.map(rewrite));
        same(moved);
      }
      changedBy(eachEvent(movedBy(withTimes, "2027-05-14", 2), (event) => event.map(rewrite)), 1, ["2027-05-14"]);
    }
  });

  it("counts a shortened or lengthened run of days as changed", () => {
    const shortened = onEvent(stretched, "2027-07-26", (event) => event.map((line) => line.replace("DTEND;VALUE=DATE:20270731", "DTEND;VALUE=DATE:20270730")));
    changedBy(shortened, 1, ["2027-07-26", "2027-07-27", "2027-07-28", "2027-07-29", "2027-07-30"]);
    const lengthened = onEvent(stretched, "2027-07-26", (event) => event.map((line) => line.replace("DTSTART;VALUE=DATE:20270726", "DTSTART;VALUE=DATE:20270725")));
    changedBy(lengthened, 1, ["2027-07-26", "2027-07-27", "2027-07-28", "2027-07-29", "2027-07-30"]);
    // A run whose spans were cut keeps its days and is taken: it still lies inside the event.
    const fewer = onEvent(stretched, "2027-07-26", (event) => event.filter((line) => !line.startsWith("X-RESTLOS-SPAN:2027-07-28")));
    changedBy(fewer, 0, ["2027-07-28"]);
  });

  it("counts a cancelled or repeating event as changed", () => {
    const status = onEvent(plain, "2027-05-11", (event) => [...event.slice(0, -1), "STATUS:CANCELLED", "END:VEVENT"]);
    changedBy(status, 1, ["2027-05-11"]);
    for (const property of ["RRULE:FREQ=WEEKLY;COUNT=2", "RDATE;VALUE=DATE:20270601", "EXDATE;VALUE=DATE:20270511", "RECURRENCE-ID;VALUE=DATE:20270511"]) {
      changedBy(onEvent(plain, "2027-05-11", (event) => [...event.slice(0, -1), property, "END:VEVENT"]), 1, ["2027-05-11"]);
    }
  });

  it("counts every event whose different spans overlap on a date as changed", () => {
    const text = own(allDay("20270510", "20270511", "2027-05-10 0 1 leave"), allDay("20270510", "20270511", "2027-05-10 0 1/2 leave"), allDay("20270511", "20270512", "2027-05-11 0 1 leave"));
    expect(taken(text)).toMatchObject({ entries: [entry("2027-05-11")], changed: 2 });
    // Spans that meet without overlapping are taken.
    const meeting = own(timed("20270510T060000Z", "20270510T100000Z", "2027-05-10 0 1/2 leave"), timed("20270510T103000Z", "20270510T143000Z", "2027-05-10 1/2 1 mandatory"));
    expect(taken(meeting)).toMatchObject({ entries: [entry("2027-05-10", 0, 240), entry("2027-05-10", 240, 480, "mandatory")], changed: 0 });
  });

  it("reads only the calendar that holds the plan; two exports in one file are broken", () => {
    const other = calendar("X-WR-CALNAME:Familie", ...event("DTSTART;VALUE=DATE:20270601"));
    same(`${plain}${other}`);
    same(`${other}${plain}`);
    expect(read(`${plain}${plain}`)).toEqual({ ok: false, refusal: { code: "brokenOwnIcs" } });
  });

  it("refuses an export that lost its plan's line as broken, and keeps a calendar with only other app properties another", () => {
    expect(read(withCalendarLines(plain, (head) => head.filter((line) => !line.startsWith("X-RESTLOS-PLAN:"))))).toEqual({ ok: false, refusal: { code: "brokenOwnIcs" } });
    expect(read(calendar(...event("DTSTART;VALUE=DATE:20270601", "X-RESTLOS-TAKE:1/2")))).toBe("other");
    expect(read(calendar("X-RESTLOS-SOURCE:kita", ...event("DTSTART;VALUE=DATE:20270601", "X-RESTLOS-TYPE:holiday")))).toBe("other");
  });

  it("refuses with `other` a calendar without the plan at its own level, and `notIcs` a text that isn't one", () => {
    expect(read(calendar(...event("DTSTART;VALUE=DATE:20270601", 'X-RESTLOS-PLAN:"plan-1"')))).toBe("other");
    expect(read(calendar("X-WR-CALNAME:Familie", ...event("DTSTART;VALUE=DATE:20270601")))).toBe("other");
    expect(read("BEGIN:VCALENDAR\r\nBROKEN")).toBe("notIcs");
    expect(read("")).toBe("notIcs");
    expect(read(writeFile(SAMPLE))).toBe("notIcs");
    expect(read("BEGIN:VEVENT\r\nEND:VEVENT\r\n")).toBe("notIcs");
  });
});

describe("readOwnIcs: the plan's reference", () => {
  const withHead = (...head: string[]) => calendar(...head, ...allDay("20270510", "20270511", "2027-05-10 0 1 leave"));
  const broken = { ok: false, refusal: { code: "brokenOwnIcs" } };

  it("refuses a missing or malformed id, revision or period as brokenOwnIcs", () => {
    const [name, id, revision, period] = HEAD as [string, string, string, string];
    // Without its plan's id, a calendar with spans is one of restlos that lost it.
    expect(read(withHead(name, revision, period))).toEqual(broken);
    const cases = [
      [name, id, period],
      [name, id, revision],
      [name, "X-RESTLOS-PLAN:plan-1", revision, period],
      [name, 'X-RESTLOS-PLAN:""', revision, period],
      [name, "X-RESTLOS-PLAN:42", revision, period],
      [name, 'X-RESTLOS-PLAN:["plan-1"]', revision, period],
      [name, `X-RESTLOS-PLAN:${JSON.stringify("x".repeat(LIMITS.shortText + 1))}`, revision, period],
      [name, `X-RESTLOS-PLAN:${JSON.stringify("x".repeat(1_000_000))}`, revision, period],
      [name, id, id, revision, period],
      [name, id, "X-RESTLOS-REVISION:0", period],
      [name, id, "X-RESTLOS-REVISION:-1", period],
      [name, id, "X-RESTLOS-REVISION:1.5", period],
      [name, id, "X-RESTLOS-REVISION:9007199254740992", period],
      [name, id, "X-RESTLOS-REVISION:", period],
      [name, id, revision, revision, period],
      [name, id, revision, "X-RESTLOS-PERIOD:2027-01"],
      [name, id, revision, "X-RESTLOS-PERIOD:2027-12/2027-01"],
      [name, id, revision, "X-RESTLOS-PERIOD:2027-13/2028-01"],
      [name, id, revision, "X-RESTLOS-PERIOD:1582-01/1582-12"],
      [name, id, revision, "X-RESTLOS-PERIOD:2027-01/2030-01"],
      [name, id, revision, "X-RESTLOS-PERIOD:2027-1/2027-12"],
      [name, id, revision, period, period],
    ];
    for (const head of cases) expect(read(withHead(...head)), head.join(" | ")).toEqual(broken);
  });

  it("reads the id as escaped TEXT holding a JSON string", () => {
    const id = 'a;b,c\\d "ä" \ud800';
    // As the writer writes it: a JSON string of printable ASCII, escaped as TEXT.
    const json = JSON.stringify(id).replace(/[^ -~]/g, (unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, "0")}`);
    const text = withHead(HEAD[0]!, `X-RESTLOS-PLAN:${json.replace(/[\\;,]/g, "\\$&")}`, HEAD[2]!, HEAD[3]!);
    expect(taken(text).plan.id).toBe(id);
    // Unescaped by a calendar program, the JSON string still gives the id.
    expect(taken(withHead(HEAD[0]!, 'X-RESTLOS-PLAN:"a\\u00e4"', HEAD[2]!, HEAD[3]!)).plan.id).toBe("aä");
  });

  it("takes the calendar's name unescaped and made safe, else the given name", () => {
    expect(taken(withHead("X-WR-CALNAME:Urlaub\\, Teil\\; 2\\n\\\\ \u202e\u0007", ...HEAD.slice(1))).plan.name).toBe("Urlaub, Teil; 2 \\");
    expect(taken(withHead("X-WR-CALNAME:x".padEnd(300, "y"), ...HEAD.slice(1))).plan.name).toHaveLength(100);
    expect(taken(withHead(...HEAD.slice(1))).plan.name).toBe(UNNAMED);
    expect(taken(withHead("X-WR-CALNAME: \u200e ", ...HEAD.slice(1))).plan.name).toBe(UNNAMED);
  });

  it("refuses the current plan itself", () => {
    const text = withHead(HEAD[0]!, `X-RESTLOS-PLAN:${JSON.stringify(CURRENT.id)}`, HEAD[2]!, HEAD[3]!);
    expect(read(text)).toEqual({ ok: false, refusal: { code: "selfImport" } });
  });

  it("gives the notices of a plan file for the plan imported before", () => {
    const text = own(allDay("20270510", "20270511", "2027-05-10 0 1 leave"));
    expect(taken(text).notices).toEqual([]);
    const notices = (previous: Parameters<typeof readOwnIcs>[2]) => {
      const result = read(text, previous);
      return typeof result === "string" || !result.ok ? undefined : result.notices;
    };
    expect(notices({ id: "plan-1", name: "x", revision: 3 })).toEqual([]);
    expect(notices({ id: "plan-1", name: "x", revision: 4 })).toEqual([{ code: "olderRevision", previousRevision: 4 }]);
    expect(notices({ id: "plan-0", name: "x", revision: 1 })).toEqual([{ code: "differentPlan", previousId: "plan-0" }]);
    const asked: string[] = [];
    expect(notices((id) => (asked.push(id), undefined))).toEqual([]);
    expect(asked).toEqual(["plan-1"]);
  });
});

describe("readOwnIcs: the spans", () => {
  const one = (...spans: string[]) => own(allDay("20270510", "20270511", ...spans));
  const notTaken = (text: string) => expect(taken(text)).toMatchObject({ entries: [], changed: 1 });

  it("reads fractions, reduced or not, and both kinds", () => {
    expect(taken(one("2027-05-10 0 2/4 leave", "2027-05-10 2/4 1 mandatory")).entries).toEqual([entry("2027-05-10", 0, 240), entry("2027-05-10", 240, 480, "mandatory")]);
    expect(taken(one("2027-05-10 0/3 03/32 leave")).entries).toEqual([entry("2027-05-10", 0, 45)]);
  });

  it("counts an event with a malformed span as changed", () => {
    for (const span of [
      "2027-05-10 0 0.5 leave", "2027-05-10 0 1/0 leave", "2027-05-10 0 3/2 leave", "2027-05-10 0 1/7 leave", "2027-05-10 1/2 1/2 leave",
      "2027-05-10 1 0 leave", "2027-05-10 0 1 own", "2027-05-10 0 1", "2027-05-10  0 1 leave", "2027-05-10 0 1 leave ", "2027-5-10 0 1 leave",
      "2027-02-30 0 1 leave", "1582-12-31 0 1 leave", "10000-01-01 0 1 leave", "2027-05-10 0 1 leave\u0007", "", "2027-05-10 0 9999999999999/9999999999999 leave",
    ]) {
      notTaken(one(span));
    }
  });

  it("counts an event with overlapping spans, in any order, as changed", () => {
    notTaken(one("2027-05-10 0 3/4 leave", "2027-05-10 1/2 1 leave"));
    notTaken(one("2027-05-10 1/2 1 leave", "2027-05-10 0 3/4 leave"));
    notTaken(one("2027-05-10 0 1 leave", "2027-05-10 0 1 leave"));
    // Sorted, a span outside the event still makes it changed.
    notTaken(own(allDay("20270510", "20270511", "2027-05-11 0 1 leave", "2027-05-10 0 1 leave")));
  });

  it("counts an event with spans outside the plan period as changed", () => {
    notTaken(own(allDay("20280103", "20280104", "2028-01-03 0 1 leave")));
    notTaken(own(allDay("20261231", "20270101", "2026-12-31 0 1 leave")));
  });

  it("needs the first and last span of an all-day event on its first and last day, and every span inside it", () => {
    expect(taken(own(allDay("20270510", "20270513", "2027-05-10 0 1 leave", "2027-05-12 0 1 leave"))).changed).toBe(0);
    expect(taken(own(allDay("20270510", undefined, "2027-05-10 0 1 leave"))).changed).toBe(0);
    notTaken(own(allDay("20270510", "20270513", "2027-05-10 0 1 leave", "2027-05-11 0 1 leave")));
    notTaken(own(allDay("20270510", "20270513", "2027-05-11 0 1 leave", "2027-05-12 0 1 leave")));
    notTaken(own(allDay("20270510", "20270511", "2027-05-10 0 1 leave", "2027-05-11 0 1 leave")));
    notTaken(own(allDay("20270510", "20270510", "2027-05-10 0 1 leave")));
    notTaken(own(allDay("20270510", undefined, "2027-05-10 0 1 leave", "2027-05-11 0 1 leave")));
    notTaken(own(event("DTSTART;VALUE=DATE:20270510", "DTEND:20270511T000000Z", "X-RESTLOS-SPAN:2027-05-10 0 1 leave")));
    notTaken(own(event("X-RESTLOS-SPAN:2027-05-10 0 1 leave")));
    notTaken(own(event("DTSTART;VALUE=DATE:2027051", "X-RESTLOS-SPAN:2027-05-10 0 1 leave")));
    // A duration in whole days is the event's length.
    expect(taken(own(event("DTSTART;VALUE=DATE:20270510", "DURATION:P2D", "X-RESTLOS-SPAN:2027-05-10 0 1 leave", "X-RESTLOS-SPAN:2027-05-11 0 1 leave"))).changed).toBe(0);
    notTaken(own(event("DTSTART;VALUE=DATE:20270510", "DURATION:PT12H", "X-RESTLOS-SPAN:2027-05-10 0 1 leave")));
  });

  it("reads the last day of the supported range, which no day follows", () => {
    const head = (text: string) => text.replace("X-RESTLOS-PERIOD:2027-01/2027-12", "X-RESTLOS-PERIOD:9999-12/9999-12");
    expect(taken(head(own(allDay("99991231", undefined, "9999-12-31 0 1 leave")))).entries).toEqual([entry("9999-12-31")]);
    // An event that ends on that day ends there, and so does one that ends the day before.
    expect(taken(head(own(allDay("99991230", "99991231", "9999-12-30 0 1 leave", "9999-12-31 0 1 leave")))).changed).toBe(0);
    expect(taken(head(own(allDay("99991230", "99991231", "9999-12-30 0 1 leave")))).changed).toBe(0);
  });

  it("needs a timed event's spans on one date and an end after its start", () => {
    expect(taken(own(timed("20270510T060000Z", "20270510T100000Z", "2027-05-10 0 1/2 leave"))).changed).toBe(0);
    notTaken(own(timed("20270510T060000Z", "20270510T060000Z", "2027-05-10 0 1/2 leave")));
    notTaken(own(timed("20270510T060000Z", "20270510T050000Z", "2027-05-10 0 1/2 leave")));
    notTaken(own(timed("20270510T060000Z", undefined, "2027-05-10 0 1/2 leave")));
    notTaken(own(timed("20270510T060000Z", "20270511T100000Z", "2027-05-10 0 1/2 leave", "2027-05-11 0 1/2 leave")));
    notTaken(own(timed("20270510T060000Z", "20270510T100000", "2027-05-10 0 1/2 leave").map((line) => line.replace("DTEND:", "DTEND;VALUE=DATE:").replace("T100000", ""))));
    expect(taken(own(event("DTSTART:20270510T060000Z", "DURATION:PT4H", "X-RESTLOS-SPAN:2027-05-10 0 1/2 leave"))).changed).toBe(0);
  });

  it("reads a span whose property has parameters by its value, and counts one with another type as changed", () => {
    expect(taken(own(event("DTSTART;VALUE=DATE:20270510", "X-RESTLOS-SPAN;X-FOO=bar:2027-05-10 0 1 leave"))).changed).toBe(0);
    notTaken(own(event("DTSTART;VALUE=DATE:20270510", "X-RESTLOS-SPAN;VALUE=DATE:2027-05-10 0 1 leave")));
    notTaken(own(event("DTSTART;VALUE=DATE:20270510", "X-RESTLOS-SPAN;VALUE=RECUR:FREQ=DAILY")));
  });
});

describe("readOwnIcs: hostile files", () => {
  it("refuses a text over the byte limit before parsing it", () => {
    expect(read("x".repeat(LIMITS.icsBytes + 1))).toEqual({ ok: false, refusal: { code: "limitExceeded", data: { limit: "icsBytes" } } });
    expect(read(`${own()}${" ".repeat(LIMITS.icsBytes)}`)).toEqual({ ok: false, refusal: { code: "limitExceeded", data: { limit: "icsBytes" } } });
  });

  it("refuses more events than the reader takes", () => {
    const many = own(...Array.from({ length: LIMITS.icsEvents + 1 }, () => event("DTSTART;VALUE=DATE:20270510")));
    expect(read(many)).toEqual({ ok: false, refusal: { code: "limitExceeded", data: { limit: "icsEvents" } } });
  });

  it("refuses more spans than a source holds, as for a plan file", () => {
    const head = HEAD.map((line) => line.replace("2027-01/2027-12", "2027-01/2029-12"));
    const spans = (count: number) => Array.from({ length: count }, (_, i) => {
      const iso = new Date(Date.UTC(2027, 0, 1 + Math.floor(i / 2))).toISOString().slice(0, 10);
      return allDay(iso.replaceAll("-", ""), undefined, i % 2 === 0 ? `${iso} 0 1/2 leave` : `${iso} 1/2 1 leave`);
    });
    // Two events of half a day each give two spans of one day.
    expect(taken(calendar(...head, ...spans(LIMITS.entriesPerSource).flat())).entries).toHaveLength(LIMITS.entriesPerSource);
    expect(read(calendar(...head, ...spans(LIMITS.entriesPerSource + 1).flat()))).toEqual({ ok: false, refusal: { code: "limitExceeded", data: { limit: "entriesPerSource" } } });
    // Copies count once.
    const twice = spans(LIMITS.entriesPerSource).flatMap((one) => [...one, ...one]);
    expect(taken(calendar(...head, ...twice)).entries).toHaveLength(LIMITS.entriesPerSource);
  });

  it("never throws on deep, random or broken text", () => {
    const deep = own().replace("END:VCALENDAR", `${"BEGIN:X\r\n".repeat(100_000)}${"END:X\r\n".repeat(100_000)}END:VCALENDAR`);
    expect(() => read(deep)).not.toThrow();
    const sample = exportOf(SAMPLE, { timed: true, stretches: false, holidays: true });
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.nat(), fc.constantFrom("drop", "copy", "cut", "junk")), { maxLength: 6 }), fc.string(), (edits, junk) => {
        const list = lines(sample);
        for (const [at, edit] of edits) {
          const i = at % list.length;
          if (edit === "drop") list.splice(i, 1);
          else if (edit === "copy") list.splice(i, 0, list[i]!);
          else if (edit === "cut") list[i] = list[i]!.slice(0, Math.floor(list[i]!.length / 2));
          else list[i] = `${list[i]!.split(":")[0]!}:${junk}`;
        }
        const result = read(joined(list));
        if (typeof result === "string" || !result.ok) return;
        for (const span of result.entries) expect(span.from).toBeLessThan(span.to);
      }),
      { numRuns: 300, seed: 1126 },
    );
    fc.assert(fc.property(fc.string(), (text) => void read(`BEGIN:VCALENDAR\r\n${text}`)), { numRuns: 300, seed: 1126 });
  });
});

describe("startsAsCalendar", () => {
  it("is true for a text that begins with BEGIN:VCALENDAR after a BOM and white space, in any case", () => {
    expect(startsAsCalendar("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(startsAsCalendar("\ufeff \r\n\tbegin:vcalendar")).toBe(true);
    expect(startsAsCalendar("{\"kind\": \"plan\"}")).toBe(false);
    expect(startsAsCalendar("x BEGIN:VCALENDAR")).toBe(false);
    expect(startsAsCalendar("")).toBe(false);
  });
});
