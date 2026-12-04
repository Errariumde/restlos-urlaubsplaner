// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import ICAL from "ical.js";
import { describe, expect, it, vi } from "vitest";
import { computationWindow } from "../../../src/engine/counting/plan.ts";
import { dayFromYmd, isoFromDay } from "../../../src/engine/days.ts";
import { DEFAULT_HALVES, type IcsGroup, type IcsOptions, type IcsRead, type IcsRepeat } from "../../../src/engine/file/ics.ts";
import { LIMITS } from "../../../src/engine/file/limits.ts";
import { expandSources } from "../../../src/engine/file/model.ts";
import type { FileSource } from "../../../src/engine/file/types.ts";
import { readIcs } from "../../../src/import/ical/read.ts";
import { REPEAT_STEPS } from "../../../src/import/ical/repeat.ts";

const OPTIONS: IcsOptions = {
  zone: "Europe/Berlin",
  range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
  halves: DEFAULT_HALVES,
};
// The plan period 2027 with 60 days on either side: 2026-11-02 to 2028-02-29.
const WINDOW = computationWindow(OPTIONS.range);

const d = (iso: string): number => {
  const [year, month, day] = iso.split("-").map(Number);
  return dayFromYmd(year!, month!, day!);
};

const calendar = (...lines: string[]): string =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//restlos//tests//EN", ...lines, "END:VCALENDAR", ""].join("\r\n");

let uid = 0;
const event = (...lines: string[]): string[] => ["BEGIN:VEVENT", `UID:repeat-${String(++uid)}`, "DTSTAMP:20261120T000000Z", ...lines, "END:VEVENT"];

function ok(result: IcsRead): Extract<IcsRead, { ok: true }> {
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return result;
}
const read = (text: string, options: Partial<IcsOptions> = {}) => ok(readIcs(text, { ...OPTIONS, ...options }));
const only = (text: string, options: Partial<IcsOptions> = {}): IcsGroup => {
  const { groups } = read(text, options);
  expect(groups).toHaveLength(1);
  return groups[0]!;
};
/** Reads up to the limits take seconds, more under a full check on a busy machine; Vitest's default is 5 s. */
const AT_LIMITS = { timeout: 30_000 };

const fixed = (month: number, day: number) => ({ type: "fixed" as const, month, day });
const once = (iso: string) => ({ type: "once" as const, date: iso });
const fullDays = (...isos: string[]) => isos.map((iso) => ({ from: d(iso), days: 1, suggested: "full" }));

/** The days of the window that ical.js's own iterator gives for the all-day events of `text`. */
function icalDays(text: string, window: { from: number; to: number } = WINDOW): number[] {
  const days = new Set<number>();
  const vcalendar = new ICAL.Component(ICAL.parse(text) as unknown[]);
  for (const vevent of vcalendar.getAllSubcomponents("vevent")) {
    const icalEvent = new ICAL.Event(vevent);
    const length = icalEvent.duration.toSeconds() / 86_400 || 1;
    const iterator = icalEvent.iterator();
    for (let next = iterator.next(); next !== undefined && next !== null; next = iterator.next()) {
      const day = dayFromYmd(next.year, next.month, next.day);
      if (day > window.to) break;
      for (let i = 0; i < length; i++) if (day + i >= window.from && day + i <= window.to) days.add(day + i);
    }
  }
  return [...days].sort((a, b) => a - b);
}

const sourceOf = (repeats: readonly IcsRepeat[]): FileSource => ({
  id: "s",
  name: "s",
  color: { slot: "1" },
  visible: true,
  type: "info",
  entries: repeats.map(({ match, validFrom, validUntil, except }) => ({
    match,
    ...(validFrom === undefined ? {} : { validFrom }),
    ...(validUntil === undefined ? {} : { validUntil }),
    except,
  })),
});

describe("readIcs yearly repeats", () => {
  it("reads a yearly date without an end as a fixed match", () => {
    const group = only(calendar(...event("SUMMARY:Jahrestag", "DTSTART;VALUE=DATE:20200315", "RRULE:FREQ=YEARLY")));
    expect(group).toEqual({
      name: "Jahrestag",
      count: 1,
      first: d("2027-03-15"),
      last: d("2027-03-15"),
      spans: [],
      repeats: [{ match: fixed(3, 15), validFrom: 2020, except: [], suggested: "full" }],
      timed: false,
      expanded: false,
      suggested: "full",
    });
  });

  it("reads the year of the last occurrence of UNTIL and COUNT", () => {
    const until = (value: string) => only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20200315", `RRULE:FREQ=YEARLY;UNTIL=${value}`))).repeats;
    expect(until("20290315")).toEqual([{ match: fixed(3, 15), validFrom: 2020, validUntil: 2029, except: [], suggested: "full" }]);
    expect(until("20290314")[0]!.validUntil).toBe(2028);
    const count = (n: number) => only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20250315", `RRULE:FREQ=YEARLY;COUNT=${String(n)}`))).repeats;
    // Beyond the window: counted, not iterated.
    expect(count(5)[0]!.validUntil).toBe(2029);
    // Within the window: the rule ends before the window does.
    expect(count(3)[0]!.validUntil).toBe(2027);
    expect(count(3)[0]!.validFrom).toBe(2025);
  });

  it("skips a yearly repeat whose occurrences all lie outside the window", () => {
    const { groups, skipped } = read(calendar(...event("SUMMARY:Vorbei", "DTSTART;VALUE=DATE:20250315", "RRULE:FREQ=YEARLY;COUNT=2")));
    expect(groups).toEqual([]);
    expect(skipped).toEqual([{ reason: "outsideWindow", name: "Vorbei", count: 1 }]);
  });

  it("reads BYMONTH and BYMONTHDAY equal to DTSTART's as a simple repeat", () => {
    const group = only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20200315", "RRULE:FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=15")));
    expect(group.repeats).toEqual([{ match: fixed(3, 15), validFrom: 2020, except: [], suggested: "full" }]);
  });

  it("reads a multi-day yearly event as a range from the fixed date", () => {
    const group = only(calendar(...event("SUMMARY:Weihnachten", "DTSTART;VALUE=DATE:20201224", "DTEND;VALUE=DATE:20201227", "RRULE:FREQ=YEARLY")));
    expect(group).toMatchObject({
      first: d("2026-12-24"),
      last: d("2027-12-26"),
      spans: [],
      repeats: [{ match: { type: "range", from: fixed(12, 24), days: 3 }, validFrom: 2020, except: [], suggested: "full" }],
      expanded: false,
    });
  });

  it("drops 29 February in years without it", () => {
    const group = only(calendar(...event("SUMMARY:Schalttag", "DTSTART;VALUE=DATE:20240229", "RRULE:FREQ=YEARLY")));
    expect(group).toMatchObject({
      first: d("2028-02-29"),
      last: d("2028-02-29"),
      repeats: [{ match: { type: "fixed", month: 2, day: 29, nonLeap: "drop" }, validFrom: 2024, except: [] }],
    });
    const counted = only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20240229", "RRULE:FREQ=YEARLY;COUNT=3")));
    // 2024, 2028 and 2032.
    expect(counted.repeats[0]!.validUntil).toBe(2032);
  });

  it("ignores 29 February in other years also when it expands a yearly repeat", () => {
    // Not simple, so expanded: every second year. ical.js alone would move a plain yearly 29 February to 1 March.
    const group = only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20200229", "RRULE:FREQ=YEARLY;INTERVAL=2"), ...event("SUMMARY:x", "DTSTART;VALUE=DATE:20200229", "RRULE:FREQ=YEARLY;COUNT=3")));
    expect(group.spans).toEqual(fullDays("2028-02-29"));
    expect(group.repeats).toEqual([{ match: { type: "fixed", month: 2, day: 29, nonLeap: "drop" }, validFrom: 2020, validUntil: 2028, except: [], suggested: "full" }]);
  });
});

describe("readIcs weekly repeats", () => {
  it("reads Monday and Thursday with COUNT in one year as one range", () => {
    // 2027-03-01 is a Monday.
    const group = only(calendar(...event("SUMMARY:Chor", "DTSTART;VALUE=DATE:20270301", "RRULE:FREQ=WEEKLY;BYDAY=MO,TH;COUNT=6")));
    expect(group).toEqual({
      name: "Chor",
      count: 1,
      first: d("2027-03-01"),
      last: d("2027-03-18"),
      spans: [],
      repeats: [
        {
          match: { type: "range", from: once("2027-03-01"), to: once("2027-03-18"), weekdays: ["mon", "thu"] },
          validFrom: 2027,
          validUntil: 2027,
          except: [],
          suggested: "full",
        },
      ],
      timed: false,
      expanded: false,
      suggested: "full",
    });
  });

  it("reads a weekly repeat across New Year as one range per year", () => {
    // 2026-12-21 is a Monday.
    const group = only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20261221", "RRULE:FREQ=WEEKLY;UNTIL=20270111")));
    expect(group.repeats).toEqual([
      { match: { type: "range", from: once("2026-12-21"), to: once("2026-12-28"), weekdays: ["mon"] }, validFrom: 2026, validUntil: 2026, except: [], suggested: "full" },
      { match: { type: "range", from: once("2027-01-04"), to: once("2027-01-11"), weekdays: ["mon"] }, validFrom: 2027, validUntil: 2027, except: [], suggested: "full" },
    ]);
    expect([group.first, group.last]).toEqual([d("2026-12-21"), d("2027-01-11")]);
  });

  it("reads a weekly series beyond the window as one range for every year from the window's first to the series' end", () => {
    // From 2025 to two years after the window, read for the window of 2027; 2025-03-03 is a Monday.
    const text = calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20250303", "RRULE:FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20300627", "EXDATE;VALUE=DATE:20250306,20261105,20290308,20300627"));
    const group = only(text);
    // The first and the last day stay those in the window: Monday 2026-11-02 and Monday 2028-02-28.
    expect(group).toMatchObject({ expanded: false, first: d("2026-11-02"), last: d("2028-02-28") });
    // The window starts in 2026, so the range of 2025 and its exception are left out.
    expect(group.repeats.map((repeat) => [repeat.validFrom, repeat.validUntil])).toEqual([2026, 2027, 2028, 2029, 2030].map((year) => [year, year]));
    expect(group.repeats[0]!.match).toEqual({ type: "range", from: once("2026-01-01"), to: once("2026-12-31"), weekdays: ["mon", "thu"] });
    expect(group.repeats[0]!.except).toEqual([d("2026-11-05")]);
    // The last occurrence is removed, so the last range ends on the one before.
    expect(group.repeats[4]!.match).toEqual({ type: "range", from: once("2030-01-03"), to: once("2030-06-24"), weekdays: ["mon", "thu"] });
    expect(group.repeats[3]!.except).toEqual([d("2029-03-08")]);
    for (let year = 2026; year <= 2031; year++) {
      const window = { from: dayFromYmd(year, 1, 1), to: dayFromYmd(year, 12, 31) };
      const days = expandSources([sourceOf(group.repeats)], window.from, window.to)?.map((day) => day.day) ?? [];
      expect(days.map(isoFromDay)).toEqual(icalDays(text, window).map(isoFromDay));
    }
  });

  it("starts the ranges of a weekly series from long ago at the window's first year", () => {
    // From 1990 to two years after the window; 1990-01-01 is a Monday.
    const text = calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:19900101", "RRULE:FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20300628"));
    const group = only(text);
    expect(group.expanded).toBe(false);
    expect(group.repeats.map((repeat) => [repeat.validFrom, repeat.validUntil])).toEqual([2026, 2027, 2028, 2029, 2030].map((year) => [year, year]));
    for (let year = 1990; year <= 2031; year++) {
      const window = { from: dayFromYmd(year, 1, 1), to: dayFromYmd(year, 12, 31) };
      const days = expandSources([sourceOf(group.repeats)], window.from, window.to)?.map((day) => day.day) ?? [];
      expect(days.map(isoFromDay)).toEqual(year < 2026 ? [] : icalDays(text, window).map(isoFromDay));
    }
  });

  it("reads a timed weekly series in a zone beyond the window on its written days", () => {
    const text = calendar(...event("SUMMARY:x", "DTSTART;TZID=Europe/Berlin:20260105T100000", "DTEND;TZID=Europe/Berlin:20260105T110000", "RRULE:FREQ=WEEKLY;UNTIL=20300101T000000Z"));
    const group = only(text);
    expect(group.expanded).toBe(false);
    expect(group.repeats.map((repeat) => repeat.validFrom)).toEqual([2026, 2027, 2028, 2029]);
    expect(group.repeats.at(-1)!.match).toEqual({ type: "range", from: once("2029-01-01"), to: once("2029-12-31"), weekdays: ["mon"] });
    expect(group.repeats.every((repeat) => repeat.times?.from === 600 && repeat.times.to === 660)).toBe(true);
  });

  it("expands a weekly series whose whole walk takes more steps than a series may", () => {
    // About 445 years of Mondays: more than SERIES_STEPS.
    const group = only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:15830103", "RRULE:FREQ=WEEKLY;UNTIL=20280101")));
    expect(group).toMatchObject({ expanded: true, repeats: [] });
    // Every week of the window up to UNTIL.
    const first = group.spans[0]!.from;
    expect(first - WINDOW.from).toBeLessThan(7);
    expect(group.spans.map((span) => span.from)).toEqual(Array.from({ length: Math.floor((d("2028-01-01") - first) / 7) + 1 }, (_, i) => first + 7 * i));
  });

  it("expands the weekly series of a read once their shared steps are used up, and keeps the read", AT_LIMITS, () => {
    // About a hundred years of Mondays each, each within SERIES_STEPS: thirteen take more than the read's series may.
    const text = calendar(...Array.from({ length: 13 }, (_, i) => event(`SUMMARY:Serie ${String(i + 10)}`, "DTSTART;VALUE=DATE:19270103", "RRULE:FREQ=WEEKLY;UNTIL=20270301")).flat());
    const { groups } = read(text);
    const expanded = groups.map((group) => group.expanded);
    const firstExpanded = expanded.indexOf(true);
    expect(firstExpanded).toBeGreaterThanOrEqual(10);
    expect(expanded.slice(firstExpanded).every(Boolean)).toBe(true);
    // The window starts in 2026: the ranges of the years before it are left out.
    expect(groups[0]!.repeats).toHaveLength(2027 - 2026 + 1);
  });

  it("reads a timed weekly event with its suggestion and times", () => {
    const group = only(calendar(...event("SUMMARY:Sprechstunde", "DTSTART:20270302T080000", "DTEND:20270302T120000", "RRULE:FREQ=WEEKLY;COUNT=4")));
    expect(group).toMatchObject({
      repeats: [
        {
          match: { type: "range", from: once("2027-03-02"), to: once("2027-03-23"), weekdays: ["tue"] },
          validFrom: 2027,
          validUntil: 2027,
          except: [],
          suggested: "start",
          times: { from: 480, to: 720 },
        },
      ],
      timed: true,
      expanded: false,
      suggested: "start",
    });
  });
});

describe("readIcs exceptions", () => {
  it("turns EXDATE into except", () => {
    const group = only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301", "RRULE:FREQ=WEEKLY;COUNT=4", "EXDATE;VALUE=DATE:20270308,20270322")));
    // The last occurrence is removed, so the range ends on the one before.
    expect(group.repeats).toEqual([
      { match: { type: "range", from: once("2027-03-01"), to: once("2027-03-15"), weekdays: ["mon"] }, validFrom: 2027, validUntil: 2027, except: [d("2027-03-08")], suggested: "full" },
    ]);
    const yearly = only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20201224", "DTEND;VALUE=DATE:20201226", "RRULE:FREQ=YEARLY", "EXDATE;VALUE=DATE:20261224,20301224")));
    // Every day of the removed occurrence, also outside the window: the match reaches beyond it.
    expect(yearly).toMatchObject({
      first: d("2027-12-24"),
      repeats: [{ match: { type: "range", from: fixed(12, 24), days: 2 }, validFrom: 2020, except: [d("2026-12-24"), d("2026-12-25"), d("2030-12-24"), d("2030-12-25")] }],
    });
  });

  it("keeps the EXDATEs of a yearly repeat outside the window that remove an occurrence", () => {
    const repeats = (...lines: string[]) => only(calendar(...event("SUMMARY:Betriebsruhe", ...lines))).repeats;
    // 2019 lies before DTSTART, 23 December is no occurrence, and 2028 lies after UNTIL: they remove nothing.
    expect(repeats("DTSTART;VALUE=DATE:20201224", "RRULE:FREQ=YEARLY", "EXDATE;VALUE=DATE:20281224,20191224,20291223")).toEqual([
      { match: fixed(12, 24), validFrom: 2020, except: [d("2028-12-24")], suggested: "full" },
    ]);
    expect(repeats("DTSTART;VALUE=DATE:20201224", "RRULE:FREQ=YEARLY;UNTIL=20271231", "EXDATE;VALUE=DATE:20281224")[0]!.except).toEqual([]);
    // A time counts on the day it is written on.
    const timed = repeats("DTSTART;TZID=Europe/Berlin:20201224T100000", "DTEND;TZID=Europe/Berlin:20201224T120000", "RRULE:FREQ=YEARLY", "EXDATE;TZID=Europe/Berlin:20281224T100000");
    expect(timed).toMatchObject([{ match: fixed(12, 24), except: [d("2028-12-24")], times: { from: 600, to: 720 } }]);
    expect(repeats("DTSTART;VALUE=DATE:20240229", "RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29", "EXDATE;VALUE=DATE:20320229")[0]!.except).toEqual([d("2032-02-29")]);
  });

  it("expands a repeat with more than 400 exceptions", () => {
    const exdates = Array.from({ length: LIMITS.exceptPerEntry + 1 }, (_, i) => `EXDATE;VALUE=DATE:${String(1700 + i)}0101`);
    const within = only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301", "RRULE:FREQ=WEEKLY;COUNT=3", ...exdates.slice(1))));
    expect(within.expanded).toBe(false);
    const beyond = only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301", "RRULE:FREQ=WEEKLY;COUNT=3", ...exdates)));
    expect(beyond).toMatchObject({ repeats: [], expanded: true, spans: fullDays("2027-03-01", "2027-03-08", "2027-03-15") });
  });
});

describe("readIcs expanded repeats", () => {
  const expanded = (...lines: string[]) => only(calendar(...event("SUMMARY:x", ...lines)));

  it.each([
    ["INTERVAL=2", ["DTSTART;VALUE=DATE:20270301", "RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3"], ["2027-03-01", "2027-03-15", "2027-03-29"]],
    ["BYDAY=1MO", ["DTSTART;VALUE=DATE:20270301", "RRULE:FREQ=MONTHLY;BYDAY=1MO;COUNT=3"], ["2027-03-01", "2027-04-05", "2027-05-03"]],
    ["FREQ=MONTHLY", ["DTSTART;VALUE=DATE:20270115", "RRULE:FREQ=MONTHLY;COUNT=3"], ["2027-01-15", "2027-02-15", "2027-03-15"]],
    ["FREQ=DAILY", ["DTSTART;VALUE=DATE:20270101", "RRULE:FREQ=DAILY;COUNT=2"], ["2027-01-01", "2027-01-02"]],
    ["RDATE", ["DTSTART;VALUE=DATE:20270301", "RRULE:FREQ=YEARLY;COUNT=1", "RDATE;VALUE=DATE:20270310,20270320"], ["2027-03-01", "2027-03-10", "2027-03-20"]],
    ["only RDATE", ["DTSTART;VALUE=DATE:20270301", "RDATE;VALUE=DATE:20270310"], ["2027-03-01", "2027-03-10"]],
    ["a weekly rule without an end", ["DTSTART;VALUE=DATE:20280207", "RRULE:FREQ=WEEKLY"], ["2028-02-07", "2028-02-14", "2028-02-21", "2028-02-28"]],
    ["a weekday not in BYDAY", ["DTSTART;VALUE=DATE:20270302", "RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=2"], ["2027-03-08", "2027-03-15"]],
  ])("expands %s within the window", (_label, lines, days) => {
    expect(expanded(...lines)).toMatchObject({ count: 1, repeats: [], expanded: true, spans: fullDays(...days) });
  });

  it("expands a series with a RECURRENCE-ID override and reads the override as its own event", () => {
    const text = calendar(
      ...["BEGIN:VEVENT", "UID:serie", "SUMMARY:Kurs", "DTSTART;VALUE=DATE:20270301", "RRULE:FREQ=WEEKLY;COUNT=3", "END:VEVENT"],
      ...["BEGIN:VEVENT", "UID:serie", "SUMMARY:Kurs verlegt", "RECURRENCE-ID;VALUE=DATE:20270308", "DTSTART;VALUE=DATE:20270310", "END:VEVENT"],
    );
    const { groups } = read(text);
    expect(groups.map((group) => [group.name, group.spans, group.repeats, group.expanded])).toEqual([
      ["Kurs", fullDays("2027-03-01", "2027-03-15"), [], true],
      ["Kurs verlegt", fullDays("2027-03-10"), [], false],
    ]);
  });

  it("removes an occurrence that a cancelled override replaces", () => {
    const text = calendar(
      ...["BEGIN:VEVENT", "UID:serie", "SUMMARY:Kurs", "DTSTART:20270301T100000", "DTEND:20270301T110000", "RRULE:FREQ=WEEKLY;COUNT=3", "END:VEVENT"],
      ...["BEGIN:VEVENT", "UID:serie", "SUMMARY:Kurs", "STATUS:CANCELLED", "RECURRENCE-ID:20270308T100000", "DTSTART:20270308T100000", "END:VEVENT"],
    );
    const { groups, skipped } = read(text);
    expect(groups[0]!.spans.map((span) => span.from)).toEqual([d("2027-03-01"), d("2027-03-15")]);
    expect(skipped).toEqual([{ reason: "cancelled", name: "Kurs", count: 1 }]);
  });

  it("ignores a date that ical.js gives but the month doesn't have", () => {
    // ical.js's iterator gives 29 February 1700 for this rule; 1700 is no leap year.
    const group = only(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:16990201", "RRULE:FREQ=DAILY;BYMONTH=2")), { from: { year: 1700, month: 1 }, to: { year: 1700, month: 3 } });
    expect(group.spans.map((span) => isoFromDay(span.from))).toEqual(Array.from({ length: 28 }, (_, i) => `1700-02-${String(i + 1).padStart(2, "0")}`));
  });

  it("stops the expansion at the window's end", () => {
    const group = expanded("DTSTART;VALUE=DATE:20200101", "RRULE:FREQ=DAILY");
    expect(group.spans).toHaveLength(WINDOW.to - WINDOW.from + 1);
    expect([group.first, group.last]).toEqual([WINDOW.from, WINDOW.to]);
  });

  it("expands a timed repeat on the days of the import's zone", () => {
    // 23:30 UTC is 00:30 the next day in Berlin, so the days are not those of the rule: expanded.
    const group = expanded("DTSTART:20270301T233000Z", "DTEND:20270302T000000Z", "RRULE:FREQ=WEEKLY;COUNT=2");
    expect(group).toMatchObject({ expanded: true, timed: true });
    // 00:30 to 01:00 lies before the morning's start, so it suggests nothing.
    expect(group.spans).toEqual([{ from: d("2027-03-02"), days: 1, times: { from: 30, to: 60 } }, { from: d("2027-03-09"), days: 1, times: { from: 30, to: 60 } }]);
  });

  it("refuses a read that would keep more than the limit of spans", AT_LIMITS, () => {
    const wide = { from: { year: 1583, month: 1 }, to: { year: 9999, month: 12 } };
    const daily = (count: number) => calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20000101", `RRULE:FREQ=DAILY;COUNT=${String(count)}`));
    expect(read(daily(LIMITS.sourceDays), wide).groups[0]!.spans).toHaveLength(LIMITS.sourceDays);
    expect(readIcs(daily(LIMITS.sourceDays + 1), { ...OPTIONS, ...wide })).toEqual({ ok: false, refusal: "tooManyEvents" });
    // Single events count too.
    const single = event("SUMMARY:y", "DTSTART;VALUE=DATE:20270301");
    expect(readIcs(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20000101", `RRULE:FREQ=DAILY;COUNT=${String(LIMITS.sourceDays)}`), ...single), { ...OPTIONS, ...wide })).toEqual({
      ok: false,
      refusal: "tooManyEvents",
    });
  });
});

describe("the limit of spans while a repeat is expanded", AT_LIMITS, () => {
  const wide = { from: { year: 1583, month: 1 }, to: { year: 9999, month: 12 } };

  // Within the steps of a read: a daily rule takes about three for each day.
  const daily = calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20000101", "RRULE:FREQ=DAILY;COUNT=70000"));

  it("refuses an expansion over the limit as tooManyEvents where a function takes at most 65,536 arguments", () => {
    // WebKit's JavaScriptCore throws a RangeError on a call with more arguments than that.
    const max = Math.max;
    const limited = vi.spyOn(Math, "max").mockImplementation((...values: number[]) => {
      if (values.length > 65_536) throw new RangeError("Too many arguments");
      return max(...values);
    });
    try {
      expect(readIcs(daily, { ...OPTIONS, ...wide })).toEqual({ ok: false, refusal: "tooManyEvents" });
    } finally {
      limited.mockRestore();
    }
  });

  it("stops placing the occurrences of an expansion once the spans pass the limit", () => {
    const keys = vi.spyOn(Set.prototype, "add");
    try {
      expect(readIcs(daily, { ...OPTIONS, ...wide })).toEqual({ ok: false, refusal: "tooManyEvents" });
      // Each placed occurrence adds its day to the days seen: no more than the limit and one.
      expect(keys.mock.calls.length).toBeLessThanOrEqual(LIMITS.sourceDays + 10);
    } finally {
      keys.mockRestore();
    }
  });
});

describe("the bound on ical.js's recurrence iterator", AT_LIMITS, () => {
  const prototype = ICAL.RecurIterator.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
  const STEPS = ["check_contracting_rules", "increment_monthday", "increment_month", "expand_year_days"] as const;

  /** Reads `text` and counts the steps of ical.js's iterator that the bound counts. */
  function steps(text: string, options: Partial<IcsOptions> = {}): { result: IcsRead; count: number } {
    const spies = STEPS.map((name) => vi.spyOn(prototype, name));
    try {
      const result = readIcs(text, { ...OPTIONS, ...options });
      return { result, count: spies.reduce((sum, spy) => sum + spy.mock.calls.length, 0) };
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  }

  it.each([
    ["a date no year has", "DTSTART;VALUE=DATE:15830101", "RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30"],
    ["a daily rule that never matches", "DTSTART;VALUE=DATE:15830101", "RRULE:FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30"],
    ["a monthly rule that never matches", "DTSTART;VALUE=DATE:15830101", "RRULE:FREQ=MONTHLY;BYMONTH=2;BYMONTHDAY=31"],
    ["a far start with a huge COUNT", "DTSTART;VALUE=DATE:15830101", "RRULE:FREQ=DAILY;COUNT=999999999"],
    ["a far start with a huge COUNT that keeps its start", "DTSTART;VALUE=DATE:15830101", "RRULE:FREQ=MONTHLY;BYMONTHDAY=31;COUNT=999999999"],
    ["a far start every second", "DTSTART:15830101T000000", "RRULE:FREQ=SECONDLY"],
    ["a huge interval", "DTSTART;VALUE=DATE:15830101", "RRULE:FREQ=DAILY;INTERVAL=999999999"],
  ])("stops %s within the bound", (_label, ...lines) => {
    const { result, count } = steps(calendar(...event("SUMMARY:x", ...lines)));
    expect(count).toBeLessThanOrEqual(REPEAT_STEPS);
    if (result.ok) expect(result.groups.every((group) => group.spans.length <= LIMITS.sourceDays)).toBe(true);
  });

  it("walks a date no year has next to the window only", () => {
    // From its DTSTART, the walk would take a step for every year from 1583 on.
    const { result, count } = steps(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:15830101", "RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30")));
    expect(result.ok).toBe(true);
    expect(count).toBeLessThan(100);
  });

  it("starts a rule without COUNT near the window", () => {
    // From 1583, a daily rule would take about 160,000 steps to reach the window; the start moves to the window.
    const { result, count } = steps(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:15830101", "RRULE:FREQ=DAILY")));
    expect(ok(result).groups[0]!.spans).toHaveLength(WINDOW.to - WINDOW.from + 1);
    expect(count).toBeLessThan(10 * (WINDOW.to - WINDOW.from + 1));
  });

  it("reads the overrides of a UID once for all its repeats", () => {
    // Every repeat shares the UID with every override, so reading the overrides per repeat would convert n × n times.
    const n = 200;
    const master = ["BEGIN:VEVENT", "UID:geteilt", "SUMMARY:Serie", "DTSTART;TZID=Europe/Berlin:20270301T100000", "DTEND;TZID=Europe/Berlin:20270301T110000", "RRULE:FREQ=WEEKLY;COUNT=2", "END:VEVENT"];
    const override = ["BEGIN:VEVENT", "UID:geteilt", "SUMMARY:Verlegt", "RECURRENCE-ID;TZID=Europe/Berlin:20270308T100000", "DTSTART;VALUE=DATE:20270310", "END:VEVENT"];
    const text = calendar(...Array.from({ length: n }, () => master).flat(), ...Array.from({ length: n }, () => override).flat());
    const conversions = vi.spyOn(Intl.DateTimeFormat.prototype, "formatToParts");
    try {
      const { groups } = read(text);
      expect(groups.map((group) => [group.name, group.spans.length])).toEqual([["Serie", n], ["Verlegt", n]]);
      expect(groups[0]!.spans.every((span) => span.from === d("2027-03-01"))).toBe(true);
      // A handful of Intl calls for each event and each occurrence, not for each pair.
      expect(conversions.mock.calls.length).toBeLessThan(40 * n);
    } finally {
      conversions.mockRestore();
    }
  });

  it.each([
    ["daily every second day in January", "DTSTART;VALUE=DATE:20200101", "FREQ=DAILY;INTERVAL=2;BYMONTH=1"],
    ["daily every second day in January and March", "DTSTART;VALUE=DATE:20200101", "FREQ=DAILY;INTERVAL=2;BYMONTH=1,3"],
    ["daily every third day in January and March", "DTSTART;VALUE=DATE:20200102", "FREQ=DAILY;INTERVAL=3;BYMONTH=1,3"],
    ["daily in March and January, listed in that order", "DTSTART;VALUE=DATE:20200315", "FREQ=DAILY;BYMONTH=3,1"],
    ["weekly every second week in some months", "DTSTART;VALUE=DATE:20200106", "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO;BYMONTH=1,4,7,10"],
    ["every five hours in January", "DTSTART:20200101T000000", "FREQ=HOURLY;INTERVAL=5;BYMONTH=1"],
    ["every 337 minutes in February", "DTSTART:20200203T071300", "FREQ=MINUTELY;INTERVAL=337;BYMONTH=2"],
  ])("expands %s with exactly ical.js's occurrences from its own start", (_label, start, rule) => {
    // The reader starts these rules next to the window; ical.js's own iterator starts at DTSTART. The plan's window and
    // windows in seven years in a row meet different phases of the interval.
    const text = calendar(...event("SUMMARY:x", start, `RRULE:${rule}`));
    const inWindow = new Set<number>();
    for (const span of only(text).spans) for (let at = span.from; at < span.from + span.days; at++) if (at >= WINDOW.from && at <= WINDOW.to) inWindow.add(at);
    expect([...inWindow].sort((a, b) => a - b).map(isoFromDay)).toEqual(icalDays(text).map(isoFromDay));
    for (let year = 2026; year <= 2032; year++) {
      const options = { from: { year, month: 1 }, to: { year, month: 12 } };
      const window = { from: dayFromYmd(year, 1, 1), to: dayFromYmd(year, 12, 31) };
      const days = new Set<number>();
      for (const span of only(text, options).spans) for (let at = span.from; at < span.from + span.days; at++) if (at >= window.from && at <= window.to) days.add(at);
      expect([...days].sort((a, b) => a - b).map(isoFromDay)).toEqual(icalDays(text, window).map(isoFromDay));
    }
  });

  it("reads weekday series started years before the window in steps for the window", () => {
    // Every workday since 2016-11-01, without an end and with a COUNT that runs into 2028; and weekly with a COUNT.
    const series = [
      ["DTSTART;VALUE=DATE:20161101", "RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR"],
      ["DTSTART;VALUE=DATE:20161101", "RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR;COUNT=3000"],
      ["DTSTART;VALUE=DATE:20161101", "RRULE:FREQ=DAILY;INTERVAL=3;BYDAY=MO,WE;BYMONTH=1,3,5,7,9,11"],
      ["DTSTART;VALUE=DATE:20161101", "RRULE:FREQ=WEEKLY;BYDAY=TU,TH;COUNT=1200"],
      ["DTSTART;VALUE=DATE:20161102", "RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO;COUNT=600"],
    ];
    for (const lines of series) {
      const text = calendar(...event("SUMMARY:x", ...lines));
      const group = only(text);
      const days = group.expanded ? group.spans.map((span) => span.from) : expandSources([sourceOf(group.repeats)], WINDOW.from, WINDOW.to)!.map((day) => day.day);
      expect(days.map(isoFromDay)).toEqual(icalDays(text).map(isoFromDay));
    }
    const many = calendar(...Array.from({ length: 50 }, (_, i) => event(`SUMMARY:Serie ${String(i)}`, ...series[i % series.length]!)).flat());
    const result = readIcs(many, OPTIONS);
    expect(result.ok).toBe(true);
  });

  it("refuses a read that would take more steps than the bound", () => {
    // With a COUNT and a month, the rule keeps its start in 1583.
    const daily = event("SUMMARY:x", "DTSTART;VALUE=DATE:15830201", "RRULE:FREQ=DAILY;BYMONTH=2;COUNT=999999999");
    const { result, count } = steps(calendar(...daily));
    expect(result).toEqual({ ok: false, refusal: "tooManyEvents" });
    expect(count).toBeLessThanOrEqual(REPEAT_STEPS);
  });
});

describe("the match of a simple repeat", () => {

  it.each([
    ["yearly", ["DTSTART;VALUE=DATE:20200315", "RRULE:FREQ=YEARLY"]],
    ["yearly until", ["DTSTART;VALUE=DATE:20200315", "RRULE:FREQ=YEARLY;UNTIL=20270316"]],
    ["yearly with an exception", ["DTSTART;VALUE=DATE:20201224", "DTEND;VALUE=DATE:20201227", "RRULE:FREQ=YEARLY", "EXDATE;VALUE=DATE:20261224"]],
    ["yearly over several days", ["DTSTART;VALUE=DATE:20201230", "DTEND;VALUE=DATE:20210103", "RRULE:FREQ=YEARLY;COUNT=10"]],
    // Written out: ical.js's iterator ignores 29 February in other years only so, as RFC 5545 does.
    ["29 February", ["DTSTART;VALUE=DATE:20240229", "RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29"]],
    ["weekly", ["DTSTART;VALUE=DATE:20270301", "RRULE:FREQ=WEEKLY;BYDAY=MO,TH;COUNT=6"]],
    ["weekly across New Year", ["DTSTART;VALUE=DATE:20261221", "RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;UNTIL=20270111", "EXDATE;VALUE=DATE:20261223"]],
    ["weekly from long ago", ["DTSTART;VALUE=DATE:19900101", "RRULE:FREQ=WEEKLY;BYDAY=SU,MO;COUNT=4000"]],
  ])("%s gives exactly ical.js's occurrences", (_label, lines) => {
    const text = calendar(...event("SUMMARY:x", ...lines));
    const group = only(text);
    expect(group.expanded).toBe(false);
    expect(group.repeats.length).toBeGreaterThan(0);
    const days = expandSources([sourceOf(group.repeats)], WINDOW.from, WINDOW.to)!.map((day) => day.day);
    expect(days.map(isoFromDay)).toEqual(icalDays(text).map(isoFromDay));
  });

  it.each([
    ["yearly with exceptions in other years", ["DTSTART;VALUE=DATE:20201224", "DTEND;VALUE=DATE:20201227", "RRULE:FREQ=YEARLY", "EXDATE;VALUE=DATE:20211224,20261224,20301224"]],
    ["yearly until with an exception", ["DTSTART;VALUE=DATE:20200315", "RRULE:FREQ=YEARLY;UNTIL=20310316", "EXDATE;VALUE=DATE:20290315"]],
    ["yearly on a time", ["DTSTART;TZID=Europe/Berlin:20201224T100000", "DTEND;TZID=Europe/Berlin:20201224T120000", "RRULE:FREQ=YEARLY;COUNT=12", "EXDATE;TZID=Europe/Berlin:20221224T100000,20291224T100000"]],
  ])("%s, read for the window, gives exactly ical.js's occurrences in every year", (_label, lines) => {
    const text = calendar(...event("SUMMARY:x", ...lines));
    const group = only(text);
    expect(group.expanded).toBe(false);
    for (let year = 2019; year <= 2033; year++) {
      const window = { from: dayFromYmd(year, 1, 1), to: dayFromYmd(year, 12, 31) };
      const days = expandSources([sourceOf(group.repeats)], window.from, window.to)!.map((day) => day.day);
      expect(days.map(isoFromDay)).toEqual(icalDays(text, window).map(isoFromDay));
    }
  });
});
