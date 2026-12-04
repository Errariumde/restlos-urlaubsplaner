// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_DAY, MIN_DAY } from "../../../src/engine/days.ts";
import { DEFAULT_HALVES, type IcsOptions, type IcsRead } from "../../../src/engine/file/ics.ts";
import { LIMITS } from "../../../src/engine/file/limits.ts";
import { readIcs } from "../../../src/import/ical/read.ts";

const OPTIONS: IcsOptions = {
  zone: "Europe/Berlin",
  range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
  halves: DEFAULT_HALVES,
};
// The whole supported range, so the spans of every year reach the checks.
const WIDE: IcsOptions = { ...OPTIONS, from: { year: 1583, month: 1 }, to: { year: 9999, month: 12 } };
const YEARS: IcsOptions = { ...OPTIONS, from: { year: 2020, month: 1 }, to: { year: 2031, month: 12 } };
const SEED = 20_261_122;
/** Room for the runs on a busy machine; each read is bounded, not timed. */
const FUZZ_TIMEOUT_MS = 60_000;

const FIXTURES = ["google", "outlook", "thunderbird", "kmk"].map((name) =>
  readFileSync(`tests/import/ical/fixtures/${name}.ics`, "utf8").split("\r\n"),
);

function expectWellFormed(read: IcsRead): void {
  if (!read.ok) {
    expect(["tooLarge", "tooManyEvents", "notIcs"]).toContain(read.refusal);
    return;
  }
  let spans = 0;
  for (const group of read.groups) {
    expect(group.count).toBeGreaterThanOrEqual(1);
    expect(group.first).toBeLessThanOrEqual(group.last);
    expect(group.spans.length + group.repeats.length).toBeGreaterThanOrEqual(1);
    if (group.expanded) expect(group.spans.length).toBeGreaterThanOrEqual(1);
    spans += group.spans.length;
    for (const repeat of group.repeats) {
      expect(repeat.except.length).toBeLessThanOrEqual(LIMITS.exceptPerEntry);
      if (repeat.validFrom !== undefined && repeat.validUntil !== undefined) expect(repeat.validFrom).toBeLessThanOrEqual(repeat.validUntil);
      if (repeat.times !== undefined) expect(repeat.times.to).toBeGreaterThan(repeat.times.from);
    }
    for (const span of group.spans) {
      expect(Number.isInteger(span.from) && Number.isInteger(span.days)).toBe(true);
      expect(span.days).toBeGreaterThanOrEqual(1);
      expect(span.from).toBeGreaterThanOrEqual(MIN_DAY);
      expect(span.from + span.days - 1).toBeLessThanOrEqual(MAX_DAY);
      expect(span.from).toBeGreaterThanOrEqual(group.first);
      expect(span.from + span.days - 1).toBeLessThanOrEqual(group.last);
      if (span.times !== undefined) expect(span.times.to).toBeGreaterThan(span.times.from);
    }
  }
  expect(spans).toBeLessThanOrEqual(LIMITS.sourceDays);
  for (const skip of read.skipped) expect(skip.count).toBeGreaterThanOrEqual(1);
}

/** A random repeating event: rule parts, sensible and not, around the read window. */
const repeating: fc.Arbitrary<string[]> = fc
  .record({
    start: fc.oneof(
      fc.constantFrom("20270301", "20261231", "20240229", "20280229", "20270131", "15830101", "99991231"),
      fc.integer({ min: 2015, max: 2030 }).map((year) => `${String(year)}0615`),
    ),
    time: fc.constantFrom("", "T080000", "T233000Z", "T120000"),
    zone: fc.constantFrom("", ";TZID=Europe/Berlin", ";TZID=America/New_York", ";TZID=Nirgendwo"),
    length: fc.constantFrom("", "DURATION:P3D", "DURATION:PT2H", "DURATION:P400D"),
    // Without the frequencies below a day and without a far start with a huge COUNT: those run up to the bound on
    // the iterator's steps, which its own tests cover.
    freq: fc.constantFrom("DAILY", "WEEKLY", "MONTHLY", "YEARLY", "YEARLY", "WEEKLY", "FORTNIGHTLY"),
    parts: fc.array(
      fc.oneof(
        fc.integer({ min: 0, max: 5 }).map((n) => `INTERVAL=${String(n)}`),
        fc.integer({ min: 0, max: 60 }).map((n) => `COUNT=${String(n)}`),
        fc.constantFrom("INTERVAL=999999", "UNTIL=20270401", "UNTIL=20271231T235959Z", "UNTIL=20200101", "WKST=SU"),
        fc.constantFrom("BYDAY=MO", "BYDAY=MO,TH", "BYDAY=1MO", "BYDAY=-1FR", "BYDAY=5SU", "BYDAY=SA,SU", "BYDAY=53MO"),
        fc.constantFrom("BYMONTH=2", "BYMONTH=3,6", "BYMONTHDAY=29", "BYMONTHDAY=30", "BYMONTHDAY=-1", "BYMONTHDAY=31"),
        fc.constantFrom("BYSETPOS=1", "BYSETPOS=-1", "BYYEARDAY=366", "BYWEEKNO=53", "BYHOUR=8,12", "BYMINUTE=0,30"),
      ),
      { maxLength: 4 },
    ),
    extra: fc.array(
      fc.constantFrom(
        "EXDATE;VALUE=DATE:20270308",
        "EXDATE:20270308T080000",
        "EXDATE;TZID=Europe/Berlin:20270308T080000,20270315T080000",
        "RDATE;VALUE=DATE:20270310",
        "RDATE:20270310T080000",
        "RDATE;VALUE=PERIOD:20270310T080000Z/PT1H",
        "EXDATE:kaputt",
      ),
      { maxLength: 3 },
    ),
  })
  .map(({ start, time, zone, length, freq, parts, extra }) => {
    const utc = time.endsWith("Z");
    const dtstart = time === "" ? `DTSTART;VALUE=DATE:${start}` : `DTSTART${utc ? "" : zone}:${start}${time}`;
    return ["BEGIN:VEVENT", "UID:fuzz", "SUMMARY:Zufall", dtstart, ...(length === "" ? [] : [length]), `RRULE:FREQ=${[freq, ...parts].join(";")}`, ...extra, "END:VEVENT"];
  });

/** One change to a calendar's lines. */
type Change =
  | { kind: "drop"; at: number }
  | { kind: "duplicate"; at: number }
  | { kind: "truncate"; at: number; cut: number }
  | { kind: "value"; at: number; value: string };
const change: fc.Arbitrary<Change> = fc.oneof(
  fc.record({ kind: fc.constant("drop" as const), at: fc.nat() }),
  fc.record({ kind: fc.constant("duplicate" as const), at: fc.nat() }),
  fc.record({ kind: fc.constant("truncate" as const), at: fc.nat(), cut: fc.nat() }),
  fc.record({
    kind: fc.constant("value" as const),
    at: fc.nat(),
    value: fc.oneof(
      fc.string({ maxLength: 30 }),
      fc.constantFrom("20270230", "99991231", "00010101", "20270310T250000", "P99999999W", "-P1D", "FREQ=SECONDLY", "+9999", ""),
    ),
  }),
);

function mutate(lines: readonly string[], changes: readonly Change[]): string {
  const result = [...lines];
  for (const step of changes) {
    if (result.length === 0) break;
    const at = step.at % result.length;
    const line = result[at]!;
    if (step.kind === "drop") result.splice(at, 1);
    else if (step.kind === "duplicate") result.splice(at, 0, line);
    else if (step.kind === "truncate") result[at] = line.slice(0, step.cut % (line.length + 1));
    else {
      const colon = line.indexOf(":");
      if (colon >= 0) result[at] = `${line.slice(0, colon + 1)}${step.value}`;
    }
  }
  return result.join("\r\n");
}

describe("readIcs on hostile input", () => {
  it("never throws on arbitrary strings", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 400 }), (text) => {
        expectWellFormed(readIcs(text, OPTIONS));
      }),
      { seed: SEED, numRuns: 1000 },
    );
  });

  it("never throws on random repeats and keeps them within the limits", () => {
    fc.assert(
      // A window of years, not the whole supported range: there an unbounded daily rule expands up to the limit of
      // spans, which the tests of the limit cover.
      fc.property(fc.array(repeating, { minLength: 1, maxLength: 3 }), fc.boolean(), (events, wider) => {
        const text = ["BEGIN:VCALENDAR", "VERSION:2.0", ...events.flat(), "END:VCALENDAR", ""].join("\r\n");
        expectWellFormed(readIcs(text, wider ? YEARS : OPTIONS));
      }),
      { seed: SEED, numRuns: 300 },
    );
  }, FUZZ_TIMEOUT_MS);

  it("never throws on calendars with lines dropped, duplicated, truncated or given random values", () => {
    fc.assert(
      fc.property(
        fc.nat({ max: FIXTURES.length - 1 }),
        fc.array(change, { minLength: 1, maxLength: 12 }),
        fc.boolean(),
        (index, changes, wide) => {
          expectWellFormed(readIcs(mutate(FIXTURES[index]!, changes), wide ? WIDE : OPTIONS));
        },
      ),
      { seed: SEED, numRuns: 1000 },
    );
  }, FUZZ_TIMEOUT_MS);
});
