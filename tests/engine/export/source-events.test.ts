// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import type { PlanPeriod } from "../../../src/engine/counting/types";
import { dayFromIso, isoFromDay } from "../../../src/engine/days";
import { sourceEvents, type ExportedSource, type SourceEvent } from "../../../src/engine/export/source-events";

const d = dayFromIso;
const PERIOD: PlanPeriod = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
const base = { id: "s", name: "Quelle", color: { slot: "accent-1" }, visible: true } as const;

const mandatory = (...entries: object[]): ExportedSource => ({ ...base, type: "mandatory", entries }) as ExportedSource;
const holiday = (...entries: object[]): ExportedSource => ({ ...base, type: "holiday", entries }) as ExportedSource;
const of = (type: ExportedSource["type"], ...entries: object[]): ExportedSource => ({ ...base, type, entries }) as ExportedSource;

const months = (from: string, to: string): PlanPeriod => {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return { from: { year: fy!, month: fm! }, to: { year: ty!, month: tm! } };
};

const run = (source: ExportedSource, chosen: PlanPeriod = PERIOD, period: PlanPeriod = PERIOD) => sourceEvents(source, period, chosen);
const events = (source: ExportedSource, chosen?: PlanPeriod, period?: PlanPeriod) => run(source, chosen, period).events;
/** The events with ISO dates. */
const brief = (list: readonly SourceEvent[]) =>
  list.map((event) => ({
    ...event,
    first: isoFromDay(event.first),
    last: isoFromDay(event.last),
    except: event.except.map(isoFromDay),
    ...(event.repeat === undefined ? {} : { repeat: { ...event.repeat, ...(event.repeat.until === undefined ? {} : { until: isoFromDay(event.repeat.until) }) } }),
  }));
const firsts = (list: readonly SourceEvent[]) => list.map((event) => isoFromDay(event.first));

describe("sourceEvents: shares and parts", () => {
  it("makes a whole day of mandatory leave an all-day event with its share, part and name", () => {
    expect(brief(events(mandatory({ date: d("2027-05-03"), take: 480, name: "Betriebsurlaub" }, { date: d("2027-05-04"), take: 480, part: "start" })))).toEqual([
      { kind: "source", type: "mandatory", first: "2027-05-03", last: "2027-05-03", except: [], take: 480, name: "Betriebsurlaub" },
      { kind: "source", type: "mandatory", first: "2027-05-04", last: "2027-05-04", except: [], take: 480, part: "start" },
    ]);
  });

  it("times a share below a whole day at the start or, by default, at the end of the day", () => {
    const list = events(of("needed", { date: d("2027-05-03"), take: 120, part: "start" }, { date: d("2027-05-04"), take: 240 }, { date: d("2027-05-05"), take: 360, part: "end" }));
    expect(list.map(({ take, part, position }) => ({ take, part, position }))).toEqual([
      { take: 120, part: "start", position: { from: 0, to: 120 } },
      { take: 240, part: undefined, position: { from: 240, to: 480 } },
      { take: 360, part: "end", position: { from: 120, to: 480 } },
    ]);
  });

  it("gives a holiday the free share and times it where the free time lies", () => {
    const list = events(holiday({ date: d("2027-05-03"), required: 0 }, { date: d("2027-05-04"), required: 240, part: "start" }, { date: d("2027-05-05"), required: 360 }));
    expect(list.map(({ take, part, position }) => ({ take, part, position }))).toEqual([
      { take: 480, part: undefined, position: undefined },
      { take: 240, part: "start", position: { from: 0, to: 240 } },
      { take: 120, part: undefined, position: { from: 360, to: 480 } },
    ]);
  });

  it("makes a holiday that frees nothing all-day with the share 0, never an event without length", () => {
    const list = events(holiday({ date: d("2027-05-03"), required: 480 }, { match: { type: "fixed", month: 5, day: 4 }, required: 480, part: "start" }));
    expect(list.map(({ take, part, position, repeat }) => ({ take, part, position, freq: repeat?.freq }))).toEqual([
      { take: 0, part: undefined, position: undefined, freq: undefined },
      { take: 0, part: "start", position: undefined, freq: "yearly" },
    ]);
  });

  it("makes every entry of a paid closure and of information all-day, without a share or a part", () => {
    for (const type of ["paidClosure", "info"] as const) {
      expect(brief(events(of(type, { date: d("2027-05-03") })))).toEqual([{ kind: "source", type, first: "2027-05-03", last: "2027-05-03", except: [] }]);
    }
  });
});

describe("sourceEvents: repeats", () => {
  const fixed = { type: "fixed", month: 12, day: 24 } as const;

  it("makes a fixed date a yearly event from validFrom to validUntil, with the except dates it falls on", () => {
    const entry = { match: fixed, validFrom: 2020, validUntil: 2030, except: [d("2028-12-24"), d("2027-12-25"), d("2019-12-24"), d("2021-12-24")], take: 480 };
    expect(brief(events(mandatory(entry)))).toEqual([
      { kind: "source", type: "mandatory", first: "2020-12-24", last: "2020-12-24", repeat: { freq: "yearly", until: "2030-12-24" }, except: ["2021-12-24", "2028-12-24"], take: 480 },
    ]);
  });

  it("starts a yearly event without validFrom in the period's first year, and has no end without validUntil", () => {
    expect(brief(events(of("info", { match: fixed }), PERIOD, months("2027-06", "2029-05")))).toMatchObject([{ first: "2027-12-24", repeat: { freq: "yearly" } }]);
    expect(events(of("info", { match: fixed }))[0]!.repeat).toEqual({ freq: "yearly" });
    // Chosen months that start before the period start the series in their first year, so it gives each of their days.
    expect(firsts(events(of("info", { match: fixed }), months("2026-01", "2027-12")))).toEqual(["2026-12-24"]);
  });

  it("gives no yearly event that has no day in the chosen months, and counts it as left out", () => {
    expect(run(of("info", { match: fixed, validUntil: 2026 }))).toEqual({ events: [], leftOut: 1 });
    expect(run(of("info", { match: fixed, except: [d("2027-12-24")] }))).toEqual({ events: [], leftOut: 1 });
  });

  it("never makes 29 February yearly: its days in the chosen months are single events", () => {
    const list = events(of("info", { match: { type: "fixed", month: 2, day: 29, nonLeap: "feb28" } }), months("2027-01", "2028-12"));
    expect(brief(list).map(({ first, repeat }) => [first, repeat])).toEqual([["2027-02-28", undefined], ["2028-02-29", undefined]]);
  });

  it("makes a range of fixed dates with weekdays one weekly series a year, from its first matching day to its last day", () => {
    const entry = { match: { type: "range", from: { type: "fixed", month: 7, day: 1 }, to: { type: "fixed", month: 8, day: 31 }, weekdays: ["fri", "tue"] }, take: 480, except: [d("2027-07-09"), d("2027-07-10")] };
    expect(brief(events(mandatory(entry), months("2027-01", "2028-12")))).toEqual([
      { kind: "source", type: "mandatory", first: "2027-07-02", last: "2027-07-02", repeat: { freq: "weekly", weekdays: ["tue", "fri"], until: "2027-08-31" }, except: ["2027-07-09"], take: 480 },
      { kind: "source", type: "mandatory", first: "2028-07-04", last: "2028-07-04", repeat: { freq: "weekly", weekdays: ["tue", "fri"], until: "2028-08-31" }, except: [], take: 480 },
    ]);
  });

  it("runs a weekly series over New Year into the next year, for each year whose range meets the months, within its validity", () => {
    const match = { type: "range", from: { type: "fixed", month: 12, day: 20 }, to: { type: "fixed", month: 1, day: 10 }, weekdays: ["mon"] } as const;
    const list = brief(events(of("info", { match }), months("2027-01", "2027-12")));
    expect(list.map(({ first, repeat }) => [first, repeat])).toEqual([
      ["2026-12-21", { freq: "weekly", weekdays: ["mon"], until: "2027-01-10" }],
      ["2027-12-20", { freq: "weekly", weekdays: ["mon"], until: "2028-01-10" }],
    ]);
    expect(firsts(events(of("info", { match, validFrom: 2027 }), months("2027-01", "2027-12")))).toEqual(["2027-12-20"]);
    expect(firsts(events(of("info", { match, validUntil: 2026 }), months("2027-01", "2027-12")))).toEqual(["2026-12-21"]);
  });

  it("makes a partial repeat, a range without weekdays, one with days and any other match single events, one per day", () => {
    const week = { type: "range", from: { type: "fixed", month: 5, day: 3 }, to: { type: "fixed", month: 5, day: 5 } } as const;
    expect(brief(events(mandatory({ match: { ...week, weekdays: ["mon", "tue", "wed"] }, take: 240 }))).map(({ first, repeat, position }) => [first, repeat, position])).toEqual([
      ["2027-05-03", undefined, { from: 240, to: 480 }],
      ["2027-05-04", undefined, { from: 240, to: 480 }],
      ["2027-05-05", undefined, { from: 240, to: 480 }],
    ]);
    expect(firsts(events(of("info", { match: week, except: [d("2027-05-04")] })))).toEqual(["2027-05-03", "2027-05-05"]);
    expect(firsts(events(of("info", { match: { type: "range", from: { type: "fixed", month: 5, day: 3 }, days: 2, weekdays: ["tue"] } })))).toEqual(["2027-05-04"]);
    expect(firsts(events(of("info", { match: { type: "easter", offset: 1 } }), months("2027-01", "2028-12")))).toEqual(["2027-03-29", "2028-04-17"]);
    expect(events(of("info", { match: fixed }), PERIOD).every((event) => event.repeat !== undefined)).toBe(true);
  });
});

describe("sourceEvents: the chosen months", () => {
  it("gives only the days in the chosen months, and counts the entries without one as left out", () => {
    const source = of(
      "info",
      { date: d("2026-12-31") },
      { date: d("2027-01-01") },
      { match: { type: "range", from: { type: "once", date: "2027-03-30" }, days: 5 } },
      { match: { type: "once", date: "2028-01-01" } },
    );
    expect(run(source, months("2027-01", "2027-03"))).toMatchObject({ leftOut: 2 });
    expect(firsts(events(source, months("2027-01", "2027-03")))).toEqual(["2027-01-01", "2027-03-30", "2027-03-31"]);
  });

  it("sorts the events by their first day, and keeps the order of the entries on one day", () => {
    const list = events(of("info", { date: d("2027-05-04"), name: "b" }, { date: d("2027-05-03") }, { date: d("2027-05-04"), name: "a" }));
    expect(list.map(({ first, name }) => [isoFromDay(first), name])).toEqual([["2027-05-03", undefined], ["2027-05-04", "b"], ["2027-05-04", "a"]]);
  });

  it("gives each of a long range's days over 36 months, and overlapping entries each their own", () => {
    const long = months("2027-01", "2029-12");
    const all = { match: { type: "range", from: { type: "once", date: "2027-01-01" }, days: 366 }, take: 240, part: "start" };
    const again = { date: d("2027-01-01"), take: 240, part: "start" };
    const list = events(mandatory(all, all, again), long, long);
    expect(list).toHaveLength(366 * 2 + 1);
    expect(list.filter((event) => event.first === d("2027-01-01"))).toHaveLength(3);
  });

  it("throws a RangeError for months that aren't a period", () => {
    expect(() => run(of("info"), months("2027-13", "2027-12"))).toThrow(RangeError);
    expect(() => run(of("info"), months("2027-12", "2027-01"))).toThrow(RangeError);
  });
});
