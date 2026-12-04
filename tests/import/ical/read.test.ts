// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import ICAL from "ical.js";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ruleDays } from "../../../src/engine/counting/match.ts";
import { dayFromYmd } from "../../../src/engine/days.ts";
import { DEFAULT_HALVES, type IcsGroup, type IcsOptions, type IcsRead, type IcsSkip } from "../../../src/engine/file/ics.ts";
import { LIMITS } from "../../../src/engine/file/limits.ts";
import { readIcs } from "../../../src/import/ical/read.ts";
import { dayAndMinute } from "../../../src/import/ical/zone.ts";

const OPTIONS: IcsOptions = {
  zone: "Europe/Berlin",
  range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
  halves: DEFAULT_HALVES,
};

const d = (iso: string): number => {
  const [year, month, day] = iso.split("-").map(Number);
  return dayFromYmd(year!, month!, day!);
};

const calendar = (...lines: string[]): string =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//restlos//tests//EN", ...lines, "END:VCALENDAR", ""].join("\r\n");

let uid = 0;
const event = (...lines: string[]): string[] => ["BEGIN:VEVENT", `UID:test-${String(++uid)}`, "DTSTAMP:20261120T000000Z", ...lines, "END:VEVENT"];

function ok(read: IcsRead): { calendarName?: string; groups: readonly IcsGroup[]; skipped: readonly IcsSkip[] } {
  if (!read.ok) throw new Error(`refused: ${read.refusal}`);
  return read;
}

const read = (text: string, options: Partial<IcsOptions> = {}) => ok(readIcs(text, { ...OPTIONS, ...options }));
const only = (text: string, options: Partial<IcsOptions> = {}): IcsGroup => {
  const { groups } = read(text, options);
  expect(groups).toHaveLength(1);
  return groups[0]!;
};
const span = (text: string, options: Partial<IcsOptions> = {}) => {
  const group = only(text, options);
  expect(group.spans).toHaveLength(1);
  return group.spans[0]!;
};
const timed = (from: string, to: string, options: Partial<IcsOptions> = {}) =>
  span(calendar(...event("SUMMARY:Termin", `DTSTART:20270310T${from}00`, `DTEND:20270310T${to}00`)), options);

const fixture = (name: string): string => readFileSync(`tests/import/ical/fixtures/${name}.ics`, "utf8");

describe("readIcs refusals", () => {
  it("refuses a text over the byte limit without parsing it", () => {
    expect(readIcs("x".repeat(LIMITS.icsBytes + 1), OPTIONS)).toEqual({ ok: false, refusal: "tooLarge" });
    // Two bytes per character in UTF-8: the limit counts bytes, not characters.
    expect(readIcs("ä".repeat(LIMITS.icsBytes / 2 + 1), OPTIONS)).toEqual({ ok: false, refusal: "tooLarge" });
  });

  it("refuses more events than the limit", () => {
    const one = event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301");
    const many = (count: number) => calendar(...Array.from({ length: count }, () => one).flat());
    expect(readIcs(many(LIMITS.icsEvents + 1), OPTIONS)).toEqual({ ok: false, refusal: "tooManyEvents" });
    expect(readIcs(many(LIMITS.icsEvents), OPTIONS).ok).toBe(true);
  });

  it("refuses text that isn't a calendar", () => {
    expect(readIcs("Hallo, das ist kein Kalender.", OPTIONS)).toEqual({ ok: false, refusal: "notIcs" });
    expect(readIcs("", OPTIONS)).toEqual({ ok: false, refusal: "notIcs" });
    expect(readIcs("BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Erika Mustermann\r\nEND:VCARD\r\n", OPTIONS)).toEqual({
      ok: false,
      refusal: "notIcs",
    });
    expect(readIcs("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nEND:VCALENDAR\r\n", OPTIONS)).toEqual({ ok: false, refusal: "notIcs" });
  });

  it("never throws when ical.js throws while it lists the events", () => {
    const prototype = ICAL.Component.prototype as unknown as { getAllSubcomponents: (this: unknown, name?: string) => unknown[] };
    const list = prototype.getAllSubcomponents;
    const throwing = vi.spyOn(prototype, "getAllSubcomponents").mockImplementation(function (this: unknown, name?: string) {
      if (name === "vevent") throw new TypeError("Broken");
      return list.call(this, name);
    });
    try {
      expect(readIcs(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301")), OPTIONS)).toEqual({ ok: false, refusal: "notIcs" });
    } finally {
      throwing.mockRestore();
    }
  });

  it("never throws when ical.js throws while it gives a TZID back, and keeps the result", () => {
    const zone = ["BEGIN:VTIMEZONE", "TZID:Eigene Zone", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0500", "TZOFFSETTO:+0500", "END:STANDARD", "END:VTIMEZONE"];
    const text = calendar(...zone, ...event("SUMMARY:x", "DTSTART;TZID=Eigene Zone:20270310T130000", "DTEND;TZID=Eigene Zone:20270310T140000"));
    const remove = ICAL.TimezoneService.remove.bind(ICAL.TimezoneService);
    const throwing = vi.spyOn(ICAL.TimezoneService, "remove").mockImplementationOnce(() => {
      throw new TypeError("Broken");
    });
    try {
      const result = readIcs(text, { ...OPTIONS, zone: "UTC" });
      expect(result.ok && result.groups[0]!.spans[0]!.times).toEqual({ from: 480, to: 540 });
    } finally {
      throwing.mockRestore();
      remove("Eigene Zone");
    }
  });
});

describe("readIcs all-day events", () => {
  it("reads one day without DTEND", () => {
    expect(span(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301")))).toEqual({ from: d("2027-03-01"), days: 1, suggested: "full" });
  });

  it("reads one day when DTEND equals DTSTART", () => {
    const text = calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301", "DTEND;VALUE=DATE:20270301"));
    expect(span(text)).toEqual({ from: d("2027-03-01"), days: 1, suggested: "full" });
  });

  it("reads several days with an exclusive DTEND", () => {
    const text = calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301", "DTEND;VALUE=DATE:20270306"));
    expect(span(text)).toEqual({ from: d("2027-03-01"), days: 5, suggested: "full" });
  });

  it("reads a DURATION", () => {
    const text = calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301", "DURATION:P3D"));
    expect(span(text)).toEqual({ from: d("2027-03-01"), days: 3, suggested: "full" });
  });

  it("skips an end before the start and a date the month doesn't have as badDate", () => {
    const text = calendar(
      ...event("SUMMARY:Rückwärts", "DTSTART;VALUE=DATE:20270305", "DTEND;VALUE=DATE:20270301"),
      ...event("SUMMARY:Unmöglich", "DTSTART;VALUE=DATE:20270230"),
      ...event("SUMMARY:Gut", "DTSTART;VALUE=DATE:20270301"),
    );
    const { groups, skipped } = read(text);
    expect(groups.map((group) => group.name)).toEqual(["Gut"]);
    expect(skipped).toEqual([
      { reason: "badDate", name: "Rückwärts", count: 1 },
      { reason: "badDate", name: "Unmöglich", count: 1 },
    ]);
  });

  it("skips an event whose value ical.js can't read as badDate and keeps the rest", () => {
    const text = calendar(...event("SUMMARY:Kaputt", "DTSTART:2027"), ...event("SUMMARY:Gut", "DTSTART;VALUE=DATE:20270301"));
    const { groups, skipped } = read(text);
    expect(groups.map((group) => group.name)).toEqual(["Gut"]);
    expect(skipped).toEqual([{ reason: "badDate", name: "Kaputt", count: 1 }]);
  });
});

describe("readIcs timed events", () => {
  it("suggests from the default half-day times", () => {
    expect(timed("0800", "1200")).toEqual({ from: d("2027-03-10"), days: 1, suggested: "start", times: { from: 480, to: 720 } });
    expect(timed("0900", "1100").suggested).toBe("start");
    expect(timed("1230", "1630")).toEqual({ from: d("2027-03-10"), days: 1, suggested: "end", times: { from: 750, to: 990 } });
    expect(timed("1300", "1800").suggested).toBe("end");
    expect(timed("0800", "1630").suggested).toBe("full");
    expect(timed("0700", "1700").suggested).toBe("full");
    expect(timed("1000", "1400")).toEqual({ from: d("2027-03-10"), days: 1, times: { from: 600, to: 840 } });
    expect(timed("0830", "1630").suggested).toBeUndefined();
    expect(timed("0800", "1600").suggested).toBeUndefined();
  });

  it("suggests nothing for an event wholly before the morning's start or wholly after the afternoon's end", () => {
    expect(timed("0600", "0730")).toEqual({ from: d("2027-03-10"), days: 1, times: { from: 360, to: 450 } });
    expect(timed("1930", "2100")).toEqual({ from: d("2027-03-10"), days: 1, times: { from: 1170, to: 1260 } });
    expect(timed("0700", "0800").suggested).toBeUndefined();
    expect(timed("1630", "1800").suggested).toBeUndefined();
    expect(timed("0800", "1200").suggested).toBe("start");
    expect(timed("0700", "0801").suggested).toBe("start");
    expect(timed("1230", "1630").suggested).toBe("end");
    expect(timed("1629", "1800").suggested).toBe("end");
  });

  it("suggests nothing for an event of no length exactly at the morning's start or the afternoon's end", () => {
    expect(timed("0800", "0800")).toEqual({ from: d("2027-03-10"), days: 1 });
    expect(timed("1630", "1630")).toEqual({ from: d("2027-03-10"), days: 1 });
    // One minute inside the full day suggests its half again.
    expect(timed("0800", "0801").suggested).toBe("start");
    expect(timed("1629", "1630").suggested).toBe("end");
  });

  it("suggests from custom half-day times", () => {
    const halves = { morning: { from: 420, to: 660 }, afternoon: { from: 690, to: 930 } };
    expect(timed("0700", "1100", { halves }).suggested).toBe("start");
    expect(timed("0800", "1200", { halves }).suggested).toBeUndefined();
    expect(timed("1130", "1530", { halves }).suggested).toBe("end");
    expect(timed("0700", "1530", { halves }).suggested).toBe("full");
  });

  it("falls back to the default half-day times when the given ones are invalid", () => {
    const halves = { morning: { from: 720, to: 480 }, afternoon: { from: 750, to: 990 } };
    expect(timed("0800", "1200", { halves }).suggested).toBe("start");
  });

  it("suggests nothing for a timed event over several days", () => {
    const text = calendar(...event("SUMMARY:x", "DTSTART:20270310T080000", "DTEND:20270311T170000"));
    expect(span(text)).toEqual({ from: d("2027-03-10"), days: 2 });
  });

  it("ends an event at midnight on the day before", () => {
    const text = calendar(...event("SUMMARY:x", "DTSTART:20270310T130000", "DTEND:20270311T000000"));
    expect(span(text)).toEqual({ from: d("2027-03-10"), days: 1, suggested: "end", times: { from: 780, to: 1440 } });
  });

  it("reads a timed DURATION and a timed event without an end", () => {
    expect(span(calendar(...event("SUMMARY:x", "DTSTART:20270310T080000", "DURATION:PT4H")))).toEqual({
      from: d("2027-03-10"),
      days: 1,
      suggested: "start",
      times: { from: 480, to: 720 },
    });
    expect(span(calendar(...event("SUMMARY:x", "DTSTART:20270310T090000")))).toEqual({ from: d("2027-03-10"), days: 1, suggested: "start" });
  });

  it("places a time in another zone on the day of the import's zone", () => {
    // 20:00 in New York is 02:00 the next day in Berlin; New York has no VTIMEZONE here, so Intl resolves it.
    const text = calendar(...event("SUMMARY:x", "DTSTART;TZID=America/New_York:20270310T200000", "DTEND;TZID=America/New_York:20270310T210000"));
    expect(span(text)).toEqual({ from: d("2027-03-11"), days: 1, times: { from: 120, to: 180 } });
    expect(span(text, { zone: "America/New_York" })).toEqual({ from: d("2027-03-10"), days: 1, times: { from: 1200, to: 1260 } });
  });

  it("lets an event from 23:00 to 01:00 touch two days", () => {
    const text = calendar(...event("SUMMARY:x", "DTSTART;TZID=Europe/Berlin:20270310T230000", "DTEND;TZID=Europe/Berlin:20270311T010000"));
    expect(span(text)).toEqual({ from: d("2027-03-10"), days: 2 });
  });

  it("reads a UTC time as an instant", () => {
    const text = calendar(...event("SUMMARY:x", "DTSTART:20270310T233000Z", "DTEND:20270310T234500Z"));
    expect(span(text).from).toBe(d("2027-03-11"));
    expect(span(text, { zone: "UTC" })).toEqual({ from: d("2027-03-10"), days: 1, times: { from: 1410, to: 1425 } });
  });

  it("reads a floating time and an unknown TZID as the wall clock of the import's zone", () => {
    const floating = calendar(...event("SUMMARY:x", "DTSTART:20270310T090000", "DTEND:20270310T110000"));
    expect(span(floating, { zone: "Pacific/Auckland" }).times).toEqual({ from: 540, to: 660 });
    const unknown = calendar(...event("SUMMARY:x", "DTSTART;TZID=Mars/Olympus:20270310T090000", "DTEND;TZID=Mars/Olympus:20270310T110000"));
    expect(span(unknown, { zone: "Pacific/Auckland" }).times).toEqual({ from: 540, to: 660 });
  });

  it("reads a TZID that the file's VTIMEZONE defines with that definition", () => {
    const zone = ["BEGIN:VTIMEZONE", "TZID:Eigene Zone", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0500", "TZOFFSETTO:+0500", "END:STANDARD", "END:VTIMEZONE"];
    const text = calendar(...zone, ...event("SUMMARY:x", "DTSTART;TZID=Eigene Zone:20270310T130000", "DTEND;TZID=Eigene Zone:20270310T140000"));
    expect(span(text, { zone: "UTC" }).times).toEqual({ from: 480, to: 540 });
  });

  it("keeps a file's VTIMEZONE out of the next read", () => {
    const zone = ["BEGIN:VTIMEZONE", "TZID:Eigene Zone", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0500", "TZOFFSETTO:+0500", "END:STANDARD", "END:VTIMEZONE"];
    const times = ["DTSTART;TZID=Eigene Zone:20270310T130000", "DTEND;TZID=Eigene Zone:20270310T140000"];
    read(calendar(...zone, ...event("SUMMARY:x", ...times)), { zone: "UTC" });
    expect(ICAL.TimezoneService.has("Eigene Zone")).toBe(false);
    expect(span(calendar(...event("SUMMARY:x", ...times)), { zone: "UTC" }).times).toEqual({ from: 780, to: 840 });
  });

  it("doesn't use a VTIMEZONE whose rule repeats more often than yearly", () => {
    const zone = [
      "BEGIN:VTIMEZONE",
      "TZID:Eigene Zone",
      "BEGIN:STANDARD",
      "DTSTART:15830101T000000",
      "RRULE:FREQ=SECONDLY",
      "TZOFFSETFROM:+0500",
      "TZOFFSETTO:+0500",
      "END:STANDARD",
      "END:VTIMEZONE",
    ];
    const text = calendar(...zone, ...event("SUMMARY:x", "DTSTART;TZID=Eigene Zone:20270310T130000", "DTEND;TZID=Eigene Zone:20270310T140000"));
    expect(span(text, { zone: "UTC" }).times).toEqual({ from: 780, to: 840 });
  });

  describe("the bound on ical.js's zone expansion", () => {
    const hostileZone = (...rule: string[]) => [
      "BEGIN:VTIMEZONE",
      "TZID:Eigene Zone",
      "BEGIN:STANDARD",
      "DTSTART:15830101T000000",
      ...rule,
      "TZOFFSETFROM:+0500",
      "TZOFFSETTO:+0500",
      "END:STANDARD",
      "END:VTIMEZONE",
    ];
    const inZone = event("SUMMARY:x", "DTSTART;TZID=Eigene Zone:20270310T130000", "DTEND;TZID=Eigene Zone:20270310T140000");
    const prototype = ICAL.Timezone.prototype as unknown as { _expandComponent: (...args: unknown[]) => unknown };

    /** Reads `text` and counts how often ical.js expanded a part of a zone. */
    function expansions(text: string, options: Partial<IcsOptions> = {}): { result: ReturnType<typeof read>; count: number } {
      const spy = vi.spyOn(prototype, "_expandComponent");
      try {
        return { result: read(text, options), count: spy.mock.calls.length };
      } finally {
        spy.mockRestore();
      }
    }

    it("uses a yearly rule with one ordinal weekday in one month", () => {
      const text = calendar(...hostileZone("RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU"), ...inZone);
      const { result, count } = expansions(text, { zone: "UTC" });
      expect(result.groups[0]!.spans[0]!.times).toEqual({ from: 480, to: 540 });
      expect(count).toBe(1);
    });

    it.each([
      ["many month days", "RRULE:FREQ=YEARLY;BYMONTHDAY=1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31"],
      ["a weekday without an ordinal", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=SU"],
      ["an ordinal weekday without a month", "RRULE:FREQ=YEARLY;BYDAY=-1SU"],
      ["two months", "RRULE:FREQ=YEARLY;BYMONTH=3,10;BYDAY=-1SU"],
    ])("doesn't use a zone whose rule has %s", (_label, rule) => {
      const { result, count } = expansions(calendar(...hostileZone(rule), ...inZone), { zone: "UTC" });
      // Not used: the TZID is neither a usable zone nor one Intl knows, so its time is a wall clock.
      expect(result.groups[0]!.spans[0]!.times).toEqual({ from: 780, to: 840 });
      expect(count).toBe(0);
    });

    it("counts each RDATE against the limit", () => {
      const dates = (count: number) => Array.from({ length: count }, (_, i) => `RDATE:${String(1600 + i)}0101T000000`);
      const within = expansions(calendar(...hostileZone(...dates(LIMITS.icsZoneParts - 1)), ...inZone), { zone: "UTC" });
      expect(within.result.groups[0]!.spans[0]!.times).toEqual({ from: 480, to: 540 });
      const beyond = expansions(calendar(...hostileZone(...dates(LIMITS.icsZoneParts)), ...inZone), { zone: "UTC" });
      expect(beyond.result.groups[0]!.spans[0]!.times).toEqual({ from: 780, to: 840 });
      expect(beyond.count).toBe(0);
    });

    it("expands a zone once for an expanded timed repeat in it", () => {
      const zone = hostileZone("RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU");
      const daily = event("SUMMARY:Täglich", "DTSTART;TZID=Eigene Zone:20200310T130000", "DTEND;TZID=Eigene Zone:20200310T140000", "RRULE:FREQ=DAILY", "EXDATE;TZID=Eigene Zone:20270311T130000");
      const { result, count } = expansions(calendar(...zone, ...daily), { zone: "UTC" });
      const group = result.groups[0]!;
      expect(group.expanded).toBe(true);
      expect(group.spans[0]).toEqual({ from: d("2026-11-02"), days: 1, suggested: "start", times: { from: 480, to: 540 } });
      expect(group.spans.map((s) => s.from)).not.toContain(d("2027-03-11"));
      expect(group.last).toBe(d("2028-02-29"));
      expect(count).toBe(1);
    });

    it("expands a zone once for a weekly series that it ends with a UTC UNTIL years after the window", () => {
      const zone = hostileZone("RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU");
      const weekly = event("SUMMARY:Woche", "DTSTART;TZID=Eigene Zone:20270310T130000", "DTEND;TZID=Eigene Zone:20270310T140000", "RRULE:FREQ=WEEKLY;UNTIL=20391229T000000Z");
      // The last occurrence, Wednesday 2039-12-28 13:00 in the zone, lies next to UNTIL, so it is converted to compare.
      const { result, count } = expansions(calendar(...zone, ...weekly), { zone: "UTC" });
      const group = result.groups[0]!;
      expect(group.expanded).toBe(false);
      expect(group.repeats.at(-1)!.match).toMatchObject({ to: { type: "once", date: "2039-12-28" } });
      expect(group.repeats.map((repeat) => repeat.validFrom)).toEqual(Array.from({ length: 13 }, (_, i) => 2027 + i));
      expect(count).toBe(1);
    });

    it("expands each zone once however many later years the events reach", () => {
      const zone = hostileZone("RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU");
      // The same start year with ends further and further away, and starts in later and later years in file order.
      const ends = Array.from({ length: 50 }, (_, i) =>
        event("SUMMARY:Lang", "DTSTART;TZID=Eigene Zone:20270310T130000", `DTEND;TZID=Eigene Zone:${String(2040 + 6 * i)}0310T140000`),
      ).flat();
      const starts = Array.from({ length: 50 }, (_, i) =>
        event("SUMMARY:Später", `DTSTART;TZID=Eigene Zone:${String(2030 + 6 * i)}0310T130000`, `DTEND;TZID=Eigene Zone:${String(2030 + 6 * i)}0310T140000`),
      ).flat();
      const { result, count } = expansions(calendar(...zone, ...ends, ...starts), { zone: "UTC", from: { year: 1583, month: 1 }, to: { year: 9999, month: 12 } });
      expect(result.skipped).toEqual([{ reason: "tooLong", name: "Lang", count: 50 }]);
      expect(result.groups.map((group) => [group.name, group.count])).toEqual([["Später", 50]]);
      expect(count).toBe(1);
    });
  });

  it("doesn't use VTIMEZONEs with more parts than the limit", () => {
    const part = ["BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0500", "TZOFFSETTO:+0500", "END:STANDARD"];
    const zone = ["BEGIN:VTIMEZONE", "TZID:Eigene Zone", ...Array.from({ length: LIMITS.icsZoneParts + 1 }, () => part).flat(), "END:VTIMEZONE"];
    const text = calendar(...zone, ...event("SUMMARY:x", "DTSTART;TZID=Eigene Zone:20270310T130000", "DTEND;TZID=Eigene Zone:20270310T140000"));
    expect(span(text, { zone: "UTC" }).times).toEqual({ from: 780, to: 840 });
  });

  it("gives back what a TZID held before the file's VTIMEZONE replaced it", () => {
    const zone = ["BEGIN:VTIMEZONE", "TZID:UTC", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0500", "TZOFFSETTO:+0500", "END:STANDARD", "END:VTIMEZONE"];
    const text = calendar(...zone, ...event("SUMMARY:x", "DTSTART;TZID=UTC:20270310T130000", "DTEND;TZID=UTC:20270310T140000"));
    expect(span(text, { zone: "UTC" }).times).toEqual({ from: 480, to: 540 });
    expect(ICAL.TimezoneService.get("UTC")).toBe(ICAL.Timezone.utcTimezone);
  });

  it("uses UTC for an import zone Intl doesn't know", () => {
    const text = calendar(...event("SUMMARY:x", "DTSTART:20270310T233000Z", "DTEND:20270310T234500Z"));
    expect(span(text, { zone: "Nicht/EineZone" })).toEqual(span(text, { zone: "UTC" }));
  });
});

describe("dayAndMinute", () => {
  it("gives the day and the minute of an instant in a zone, midnight as minute 0", () => {
    const utc = Date.UTC(2027, 2, 10, 23, 0);
    expect(dayAndMinute(utc, "Europe/Berlin")).toEqual({ day: d("2027-03-11"), minute: 0 });
    expect(dayAndMinute(utc, "UTC")).toEqual({ day: d("2027-03-10"), minute: 1380 });
  });
});

describe("readIcs skips", () => {
  it("skips to-dos, journal entries, events without a date and cancelled events with a reason", () => {
    const text = calendar(
      "BEGIN:VTODO",
      "UID:todo",
      "SUMMARY:Einkaufen",
      "END:VTODO",
      "BEGIN:VJOURNAL",
      "UID:journal",
      "SUMMARY:Tagebuch",
      "END:VJOURNAL",
      ...event("SUMMARY:Ohne Datum"),
      ...event("SUMMARY:Abgesagt", "STATUS:CANCELLED", "DTSTART;VALUE=DATE:20270301"),
      ...event("SUMMARY:Abgesagt", "STATUS:CANCELLED", "DTSTART;VALUE=DATE:20270302"),
    );
    const { groups, skipped } = read(text);
    expect(groups).toEqual([]);
    expect(skipped).toEqual([
      { reason: "todo", name: "Einkaufen", count: 1 },
      { reason: "journal", name: "Tagebuch", count: 1 },
      { reason: "noDate", name: "Ohne Datum", count: 1 },
      { reason: "cancelled", name: "Abgesagt", count: 2 },
    ]);
  });

  it("skips events outside the supported years and events longer than 366 days", () => {
    const text = calendar(
      ...event("SUMMARY:Alt", "DTSTART;VALUE=DATE:15000301"),
      ...event("SUMMARY:Lang", "DTSTART;VALUE=DATE:20270101", "DTEND;VALUE=DATE:20280201"),
      ...event("SUMMARY:Gerade noch", "DTSTART;VALUE=DATE:20270101", "DTEND;VALUE=DATE:20280102"),
    );
    const { groups, skipped } = read(text, { from: { year: 1583, month: 1 }, to: { year: 9999, month: 12 } });
    expect(groups.map((group) => [group.name, group.spans[0]?.days])).toEqual([["Gerade noch", 366]]);
    expect(skipped).toEqual([
      { reason: "outOfRange", name: "Alt", count: 1 },
      { reason: "tooLong", name: "Lang", count: 1 },
    ]);
  });

  it("counts events outside the read window per name", () => {
    const { groups, skipped } = read(fixture("google"));
    expect(groups.map((group) => group.name)).not.toContain("Sommerurlaub");
    expect(skipped).toEqual([{ reason: "outsideWindow", name: "Sommerurlaub", count: 1 }]);
  });

  it("keeps an event the read window touches and takes from and to as the window", () => {
    const text = calendar(
      ...event("SUMMARY:Davor", "DTSTART;VALUE=DATE:20261030", "DTEND;VALUE=DATE:20261103"),
      ...event("SUMMARY:Zu früh", "DTSTART;VALUE=DATE:20261101"),
      ...event("SUMMARY:Danach", "DTSTART;VALUE=DATE:20280229"),
      ...event("SUMMARY:Zu spät", "DTSTART;VALUE=DATE:20280301"),
    );
    // The plan period 2027 with 60 days on either side: 2026-11-02 to 2028-02-29.
    const { groups, skipped } = read(text);
    expect(groups.map((group) => group.name)).toEqual(["Davor", "Danach"]);
    expect(skipped.map((skip) => skip.name)).toEqual(["Zu früh", "Zu spät"]);
    const wide = read(text, { from: { year: 2026, month: 10 }, to: { year: 2028, month: 3 } });
    expect(wide.groups).toHaveLength(4);
    const narrow = read(text, { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } });
    expect(narrow.groups).toEqual([]);
  });
});

describe("readIcs groups", () => {
  it("groups events by SUMMARY with count, first, last and the shared suggestion", () => {
    const text = calendar(
      "X-WR-CALNAME:  Schule  ",
      ...event("SUMMARY:Schulferien", "DTSTART;VALUE=DATE:20270802", "DTEND;VALUE=DATE:20270914"),
      ...event("SUMMARY:Schulferien", "DTSTART;VALUE=DATE:20270322", "DTEND;VALUE=DATE:20270403"),
      ...event("SUMMARY:Elternabend", "DTSTART:20270310T190000", "DTEND:20270310T210000"),
      ...event("SUMMARY:Elternabend", "DTSTART:20270910T080000", "DTEND:20270910T110000"),
      ...event("SUMMARY: Abschlussfeier ", "DTSTART:20270910T130000", "DTEND:20270910T150000"),
      ...event("DTSTART;VALUE=DATE:20270101"),
    );
    const { calendarName, groups } = read(text);
    expect(calendarName).toBe("Schule");
    expect(groups).toEqual([
      { name: "", count: 1, first: d("2027-01-01"), last: d("2027-01-01"), spans: [{ from: d("2027-01-01"), days: 1, suggested: "full" }], repeats: [], timed: false, expanded: false, suggested: "full" },
      {
        name: "Elternabend",
        count: 2,
        first: d("2027-03-10"),
        last: d("2027-09-10"),
        spans: [
          { from: d("2027-03-10"), days: 1, times: { from: 1140, to: 1260 } },
          { from: d("2027-09-10"), days: 1, suggested: "start", times: { from: 480, to: 660 } },
        ],
        repeats: [],
        timed: true,
        expanded: false,
      },
      {
        name: "Schulferien",
        count: 2,
        first: d("2027-03-22"),
        last: d("2027-09-13"),
        spans: [
          { from: d("2027-03-22"), days: 12, suggested: "full" },
          { from: d("2027-08-02"), days: 43, suggested: "full" },
        ],
        repeats: [],
        timed: false,
        expanded: false,
        suggested: "full",
      },
      {
        name: "Abschlussfeier",
        count: 1,
        first: d("2027-09-10"),
        last: d("2027-09-10"),
        spans: [{ from: d("2027-09-10"), days: 1, suggested: "end", times: { from: 780, to: 900 } }],
        repeats: [],
        timed: true,
        expanded: false,
        suggested: "end",
      },
    ]);
  });

  it("omits an empty calendar name", () => {
    const text = calendar("X-WR-CALNAME:   ", ...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301"));
    expect(read(text)).not.toHaveProperty("calendarName");
  });

  it("gives the calendar name unescaped, also as TEXT", () => {
    const one = (line: string) => read(calendar(line, ...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301"))).calendarName;
    expect(one("X-WR-CALNAME:Ferien\\, Feiertage\\; Schule\\nBayern \\\\ 2027")).toBe("Ferien, Feiertage; Schule\nBayern \\ 2027");
    expect(one("X-WR-CALNAME;VALUE=TEXT:Ferien\\, Bayern")).toBe("Ferien, Bayern");
    expect(one("X-WR-CALNAME:\\N\\x")).toBe("\\x");
  });

  it("tells a calendar file of restlos by its plan at the level of exactly one calendar", () => {
    const own = calendar('X-RESTLOS-PLAN:"plan-1"', ...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301"));
    const other = calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301"));
    expect(read(own)).toHaveProperty("own", true);
    expect(read(`${own}${other}`)).toHaveProperty("own", true);
    expect(read(other)).not.toHaveProperty("own");
    expect(read(`${own}${own}`)).not.toHaveProperty("own");
    expect(read(calendar(...event("SUMMARY:x", "DTSTART;VALUE=DATE:20270301", 'X-RESTLOS-PLAN:"plan-1"')))).not.toHaveProperty("own");
  });

  it("reads a repeating event as one event of its group", () => {
    const text = calendar(
      ...event("SUMMARY:Chor", "DTSTART;VALUE=DATE:20270301", "RRULE:FREQ=WEEKLY;COUNT=10"),
      ...event("SUMMARY:Chor", "DTSTART;VALUE=DATE:20270302", "RRULE:FREQ=MONTHLY;COUNT=2"),
      ...event("SUMMARY:Chor", "DTSTART;VALUE=DATE:20270601"),
    );
    expect(only(text)).toMatchObject({
      count: 3,
      first: d("2027-03-01"),
      last: d("2027-06-01"),
      spans: [{ from: d("2027-03-02"), days: 1 }, { from: d("2027-04-02"), days: 1 }, { from: d("2027-06-01"), days: 1 }],
      repeats: [{ match: { type: "range", weekdays: ["mon"] } }],
      expanded: true,
      suggested: "full",
    });
  });

  it("reads a real-world mess with the names intact", () => {
    const text =
      "﻿BEGIN:VCALENDAR\r\nVERSION:2.0\nPRODID:-//Irgendwer//DE\r\n" +
      "BEGIN:VEVENT\nUID:mess-1\r\nDTSTART;VALUE=DATE:20270815\r\n" +
      "SUMMARY:Mariä Himmel\r\n fahrt\\, Bayern\\, Saar\n land\r\n" +
      "END:VEVENT\r\nBEGIN:VEVENT\nUID:mess-2\nDTSTART;VALUE=DATE:20270415\n" +
      "SUMMARY:Ferien\\; Ostern\\\\Frühling\r\nEND:VEVENT\nEND:VCALENDAR";
    const { groups } = read(text);
    expect(groups.map((group) => [group.name, group.first])).toEqual([
      ["Ferien; Ostern\\Frühling", d("2027-04-15")],
      ["Mariä Himmelfahrt, Bayern, Saarland", d("2027-08-15")],
    ]);
  });
});

describe("readIcs of a source's calendar file", () => {
  const SOURCE = "X-RESTLOS-SOURCE:mandatory";
  const day = (date: string, ...lines: string[]) => event("SUMMARY:Kita", `DTSTART;VALUE=DATE:${date}`, ...lines);
  const exported = (text: string) => only(text).exported;

  it("gives a group the share and part every event carries, and each span and repeat its own", () => {
    const group = only(calendar(SOURCE, ...day("20270503", "X-RESTLOS-TAKE:1/2", "X-RESTLOS-PART:start"), ...day("20270504", "RRULE:FREQ=YEARLY", "X-RESTLOS-TAKE:0.5", "X-RESTLOS-PART:START")));
    expect(group.exported).toEqual({ take: 240, part: "start" });
    expect(group.spans).toMatchObject([{ from: d("2027-05-03"), exported: { take: 240, part: "start" } }]);
    expect(group.repeats).toMatchObject([{ match: { type: "fixed", month: 5, day: 4 }, exported: { take: 240, part: "start" } }]);
  });

  it("gives mixed shares and parts as mixed, and no part when no event has one", () => {
    const mixed = only(calendar(SOURCE, ...day("20270503", "X-RESTLOS-TAKE:1/2", "X-RESTLOS-PART:end"), ...day("20270504", "X-RESTLOS-TAKE:1")));
    expect(mixed.exported).toEqual({ take: "mixed", part: "mixed" });
    expect(mixed.spans.map((span) => span.exported)).toEqual([{ take: 240, part: "end" }, { take: 480 }]);
    expect(exported(calendar(SOURCE, ...day("20270503", "X-RESTLOS-TAKE:1", "X-RESTLOS-PART:start"), ...day("20270504", "X-RESTLOS-TAKE:1", "X-RESTLOS-PART:end")))).toEqual({ take: 480, part: "mixed" });
    expect(exported(calendar(SOURCE, ...day("20270503", "X-RESTLOS-TAKE:1"), ...day("20270504", "X-RESTLOS-TAKE:1")))).toEqual({ take: 480 });
  });

  it("gives no share when an event lacks it, has it twice or malformed, or the calendar isn't a source's", () => {
    const none = (text: string) => {
      const group = only(text);
      expect(group).not.toHaveProperty("exported");
      for (const item of [...group.spans, ...group.repeats]) expect(item).not.toHaveProperty("exported");
    };
    // A calendar program that dropped the app's properties on one event.
    none(calendar(SOURCE, ...day("20270503", "X-RESTLOS-TAKE:1"), ...day("20270504")));
    // A plan's holidays carry the type alone.
    none(calendar(SOURCE, ...day("20270503", "X-RESTLOS-TYPE:holiday")));
    for (const take of ["X-RESTLOS-TAKE:2", "X-RESTLOS-TAKE:1/7", "X-RESTLOS-TAKE:", "X-RESTLOS-TAKE:-1/2", "X-RESTLOS-TAKE:½"]) none(calendar(SOURCE, ...day("20270503", take)));
    none(calendar(SOURCE, ...day("20270503", "X-RESTLOS-TAKE:1", "X-RESTLOS-TAKE:1/2")));
    none(calendar(SOURCE, ...day("20270503", "X-RESTLOS-TAKE:1", "X-RESTLOS-PART:middle")));
    none(calendar(SOURCE, ...day("20270503", "X-RESTLOS-TAKE:1", "X-RESTLOS-PART:start", "X-RESTLOS-PART:end")));
    none(calendar(...day("20270503", "X-RESTLOS-TAKE:1")));
    // Only the events of the source's calendar.
    none(`${calendar(SOURCE, ...day("20270503", "X-RESTLOS-TAKE:1"))}${calendar(...day("20270504", "X-RESTLOS-TAKE:1"))}`);
  });

  it("reads what calendar programs do to a source's repeats as they read any calendar", () => {
    const yearly = ["RRULE:FREQ=YEARLY;UNTIL=20301224", "EXDATE;VALUE=DATE:20281224", "X-RESTLOS-TAKE:1"];
    const days = (text: string) => {
      const group = only(text, { from: { year: 2027, month: 1 }, to: { year: 2030, month: 12 } });
      const found = group.spans.map((span) => span.from);
      for (const repeat of group.repeats) found.push(...ruleDays(repeat, d("2027-01-01"), d("2030-12-31")).filter((day) => !repeat.except.includes(day)));
      return { days: found.sort((a, b) => a - b), exported: group.exported };
    };
    const kept = [d("2027-12-24"), d("2029-12-24"), d("2030-12-24")];
    expect(days(calendar(SOURCE, ...day("20271224", ...yearly)))).toEqual({ days: kept, exported: { take: 480 } });
    // The rule rewritten with a COUNT, and the exception with a time.
    expect(days(calendar(SOURCE, ...day("20271224", "RRULE:FREQ=YEARLY;COUNT=4", "EXDATE:20281224T000000", "X-RESTLOS-TAKE:1")))).toEqual({ days: kept, exported: { take: 480 } });
    // The app's properties dropped.
    expect(days(calendar(SOURCE, ...day("20271224", "RRULE:FREQ=YEARLY;UNTIL=20301224", "EXDATE;VALUE=DATE:20281224")))).toEqual({ days: kept, exported: undefined });
    // One occurrence moved: the override is an event of its own, with the properties a calendar copies.
    const moved = calendar(
      SOURCE,
      ...["BEGIN:VEVENT", "UID:kita-1", "DTSTAMP:20261120T000000Z", "SUMMARY:Kita", "DTSTART;VALUE=DATE:20271224", ...yearly, "END:VEVENT"],
      ...["BEGIN:VEVENT", "UID:kita-1", "DTSTAMP:20261120T000000Z", "SUMMARY:Kita", "RECURRENCE-ID;VALUE=DATE:20291224", "DTSTART;VALUE=DATE:20291223", "X-RESTLOS-TAKE:1", "END:VEVENT"],
    );
    expect(days(moved)).toEqual({ days: [d("2027-12-24"), d("2029-12-23"), d("2030-12-24")], exported: { take: 480 } });
  });
});

describe("readIcs fixtures", () => {
  const summary = (text: string, options: Partial<IcsOptions> = {}) =>
    read(text, options).groups.map((group) => ({ name: group.name, count: group.count, first: group.first, last: group.last, suggested: group.suggested, timed: group.timed }));

  it("reads the Google export", () => {
    const { calendarName, skipped } = read(fixture("google"));
    expect(calendarName).toBe("Familie");
    expect(skipped).toEqual([{ reason: "outsideWindow", name: "Sommerurlaub", count: 1 }]);
    expect(summary(fixture("google"))).toEqual([
      { name: "Zahnarzt", count: 1, first: d("2027-03-10"), last: d("2027-03-10"), suggested: "start", timed: true },
      // 11:00 to 15:00 UTC is 13:00 to 17:00 in Berlin.
      { name: "Sportfest", count: 1, first: d("2027-04-15"), last: d("2027-04-15"), suggested: "end", timed: true },
      { name: "Kita geschlossen", count: 2, first: d("2027-05-07"), last: d("2027-05-24"), suggested: "full", timed: false },
    ]);
  });

  it("reads the Outlook export with its Windows zone", () => {
    expect(summary(fixture("outlook"))).toEqual([
      { name: "Teamtag", count: 2, first: d("2027-07-05"), last: d("2027-11-08"), suggested: "full", timed: true },
      { name: "Betriebsferien", count: 1, first: d("2027-12-24"), last: d("2027-12-26"), suggested: "full", timed: false },
    ]);
    // 08:00 summer time and 08:00 winter time in the file's zone, read in UTC.
    const teamtag = read(fixture("outlook"), { zone: "UTC" }).groups[0]!;
    expect(teamtag.spans.map((s) => s.times)).toEqual([
      { from: 360, to: 870 },
      { from: 420, to: 930 },
    ]);
  });

  it("reads the Thunderbird export", () => {
    const { groups, skipped } = read(fixture("thunderbird"));
    expect(skipped).toEqual([{ reason: "todo", name: "Anmeldung abgeben", count: 1 }]);
    expect(groups).toEqual([
      {
        name: "Elternsprechstunde",
        count: 1,
        first: d("2027-03-03"),
        last: d("2027-03-31"),
        spans: [],
        // UNTIL is 14:00 summer time on 31 March, and EXDATE 14:00 winter time on 17 March, both in UTC.
        repeats: [
          {
            match: { type: "range", from: { type: "once", date: "2027-03-03" }, to: { type: "once", date: "2027-03-31" }, weekdays: ["wed"] },
            validFrom: 2027,
            validUntil: 2027,
            except: [d("2027-03-17")],
            suggested: "end",
            times: { from: 840, to: 960 },
          },
        ],
        timed: true,
        expanded: false,
        suggested: "end",
      },
      { name: "Schulausflug", count: 1, first: d("2027-06-11"), last: d("2027-06-11"), spans: [{ from: d("2027-06-11"), days: 1, suggested: "full" }], repeats: [], timed: false, expanded: false, suggested: "full" },
    ]);
  });

  it("reads the KMK school holidays", () => {
    const { calendarName, groups, skipped } = read(fixture("kmk"));
    expect(calendarName).toBe("Ferien Bayern 2026/2027");
    expect(skipped).toEqual([]);
    expect(groups.map((group) => [group.name, group.spans])).toEqual([
      ["Herbstferien Bayern", [{ from: d("2026-11-02"), days: 5, suggested: "full" }]],
      ["Buß- und Bettag Bayern", [{ from: d("2026-11-18"), days: 1, suggested: "full" }]],
      ["Weihnachtsferien Bayern", [{ from: d("2026-12-24"), days: 16, suggested: "full" }]],
      ["Frühjahrsferien Bayern", [{ from: d("2027-02-08"), days: 5, suggested: "full" }]],
      ["Osterferien Bayern", [{ from: d("2027-03-22"), days: 12, suggested: "full" }]],
      ["Pfingstferien Bayern", [{ from: d("2027-05-18"), days: 11, suggested: "full" }]],
      ["Sommerferien Bayern", [{ from: d("2027-08-02"), days: 43, suggested: "full" }]],
    ]);
  });
});
