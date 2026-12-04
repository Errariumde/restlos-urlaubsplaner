// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { dayFromIso, MAX_DAY, MIN_DAY } from "../../../src/engine/days";
import { DEFAULT_HALVES, type IcsHalves } from "../../../src/engine/file/ics";
import { minutesOf, utcSpan, utcStamp } from "../../../src/export/ics/clock";
import { dayAndMinute } from "../../../src/import/ical/zone";

const d = dayFromIso;
const at = (hour: number, minute = 0): number => hour * 60 + minute;
const UNEQUAL: IcsHalves = { morning: { from: at(8), to: at(13) }, afternoon: { from: at(13, 30), to: at(16, 30) } };
const ONE_MINUTE: IcsHalves = { morning: { from: 480, to: 481 }, afternoon: { from: 481, to: 482 } };
const MIDNIGHT: IcsHalves = { morning: { from: 0, to: 1439 }, afternoon: { from: 1439, to: 1440 } };
const HALVES = [DEFAULT_HALVES, UNEQUAL, ONE_MINUTE, MIDNIGHT];
const ZONES = ["Europe/Berlin", "Asia/Kolkata", "Pacific/Kiritimati", "Pacific/Pago_Pago", "Australia/Lord_Howe", "Africa/Cairo", "UTC"];

describe("minutesOf", () => {
  it.each<[string, number, number, IcsHalves, number, number]>([
    ["the full day", 0, 480, DEFAULT_HALVES, at(8), at(16, 30)],
    ["½ at the start", 0, 240, DEFAULT_HALVES, at(8), at(12)],
    ["½ at the end", 240, 480, DEFAULT_HALVES, at(12, 30), at(16, 30)],
    ["¼ at the start", 0, 120, DEFAULT_HALVES, at(8), at(10)],
    ["¼ at the end", 360, 480, DEFAULT_HALVES, at(14, 30), at(16, 30)],
    ["¾ at the start", 0, 360, DEFAULT_HALVES, at(8), at(14, 30)],
    ["¾ at the end", 120, 480, DEFAULT_HALVES, at(10), at(16, 30)],
    ["¼ to ¾", 120, 360, DEFAULT_HALVES, at(10), at(14, 30)],
    ["3/32 at the start", 0, 45, DEFAULT_HALVES, at(8), at(8, 45)],
    ["½ to ¾", 240, 360, DEFAULT_HALVES, at(12, 30), at(14, 30)],
    ["1/480 at the start", 0, 1, DEFAULT_HALVES, at(8), at(8, 1)],
    ["½ of unequal halves", 0, 240, UNEQUAL, at(8), at(13)],
    ["1/480 more than ½ of unequal halves", 0, 241, UNEQUAL, at(8), at(13, 31)],
    ["¾ of unequal halves", 0, 360, UNEQUAL, at(8), at(15)],
    ["the full day of halves of a minute", 0, 480, ONE_MINUTE, 480, 482],
    ["the first 1/480 of a half of a minute", 0, 1, ONE_MINUTE, 480, 481],
    ["the last 1/480 of a half of a minute", 239, 240, ONE_MINUTE, 480, 481],
    ["1/480 on both sides of ½ without a break", 239, 241, ONE_MINUTE, 480, 481],
    ["the last 1/480 of a day that ends at midnight", 479, 480, MIDNIGHT, 1439, 1440],
  ])("gives %s", (_, from, to, halves, start, end) => { expect(minutesOf(from, to, halves)).toEqual({ from: start, to: end }); });
  it("gives whole minutes inside the day's times, at least one", () => {
    const halves = fc.tuple(...[0, 1, 2, 3].map(() => fc.integer({ min: 0, max: 1440 }))).map((times) => times.toSorted((a, b) => a - b))
      .filter(([a, b, c, e]) => a! < b! && c! < e!)
      .map(([a, b, c, e]): IcsHalves => ({ morning: { from: a!, to: b! }, afternoon: { from: c!, to: e! } }));
    const span = fc.tuple(fc.integer({ min: 0, max: 479 }), fc.integer({ min: 1, max: 480 })).filter(([from, to]) => from < to);
    fc.assert(fc.property(halves, span, (h, [from, to]) => {
      const times = minutesOf(from, to, h);
      expect(Number.isInteger(times.from) && Number.isInteger(times.to)).toBe(true);
      expect(times.to).toBeGreaterThan(times.from);
      expect(times.from).toBeGreaterThanOrEqual(h.morning.from);
      expect(times.to).toBeLessThanOrEqual(h.afternoon.to);
    }));
  });
});

describe("utcStamp", () => {
  it.each<[string, string, number, string, string]>([
    ["summer time", "2027-05-10", at(8), "Europe/Berlin", "20270510T060000Z"],
    ["winter time", "2027-01-11", at(8), "Europe/Berlin", "20270111T070000Z"],
    ["a half-hour offset", "2027-05-10", at(8), "Asia/Kolkata", "20270510T023000Z"],
    ["14 hours ahead", "2027-05-10", at(8), "Pacific/Kiritimati", "20270509T180000Z"],
    ["11 hours behind", "2027-12-31", at(16, 30), "Pacific/Pago_Pago", "20280101T033000Z"],
    ["midnight at the day's end", "2027-12-31", 1440, "UTC", "20280101T000000Z"],
    ["a time the clock change skips", "2027-03-28", at(2, 30), "Europe/Berlin", "20270328T013000Z"],
    ["a time the clock change repeats, the first", "2027-10-31", at(2, 30), "Europe/Berlin", "20271031T003000Z"],
    ["an unknown zone as UTC", "2027-05-10", at(8), "Nowhere/None", "20270510T080000Z"],
    ["the last minute of the years", "9999-12-31", 1440, "Pacific/Pago_Pago", "99991231T235900Z"],
  ])("gives %s", (_, iso, minute, zone, expected) => { expect(utcStamp(d(iso), minute, zone)).toBe(expected); });
});

describe("utcSpan", () => {
  it("moves an end that a clock change puts before the start to a minute after it", () => {
    expect(utcSpan(d("2027-03-28"), { from: at(2, 30), to: at(3, 15) }, "Europe/Berlin")).toEqual({ start: "20270328T013000Z", end: "20270328T013100Z" });
  });
  it("ends after its start, with stamps of 16 characters, also on the first and the last day", () => {
    const day = fc.oneof(fc.integer({ min: d("2000-01-01"), max: d("2099-12-31") }), fc.constantFrom(MIN_DAY, MAX_DAY, d("2027-03-28"), d("2027-10-31")));
    const times = fc.tuple(fc.integer({ min: 0, max: 1439 }), fc.integer({ min: 1, max: 1440 })).filter(([from, to]) => from < to).map(([from, to]) => ({ from, to }));
    fc.assert(fc.property(day, times, fc.constantFrom(...ZONES, "Nowhere/None"), (on, t, zone) => {
      const { start, end } = utcSpan(on, t, zone);
      expect(start).toMatch(/^\d{8}T\d{4}00Z$/);
      expect(end).toMatch(/^\d{8}T\d{4}00Z$/);
      expect(end > start).toBe(true);
    }));
  });
  it("starts on its day on the zone's clock", () => {
    const day = fc.oneof(fc.integer({ min: d("2000-01-01"), max: d("2099-12-31") }), fc.constantFrom(d("2027-03-28"), d("2027-10-31"), d("2027-04-30")));
    const span = fc.tuple(fc.integer({ min: 0, max: 479 }), fc.integer({ min: 1, max: 480 })).filter(([from, to]) => from < to);
    fc.assert(fc.property(day, span, fc.constantFrom(...HALVES), fc.constantFrom(...ZONES), (on, [from, to], halves, zone) => {
      const { start } = utcSpan(on, minutesOf(from, to, halves), zone);
      const iso = start.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/, "$1-$2-$3T$4:$5:$6Z");
      expect(dayAndMinute(Date.parse(iso), zone).day).toBe(on);
    }));
  });
});
