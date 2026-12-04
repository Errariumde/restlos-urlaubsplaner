// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import fc from "fast-check";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromIso, isoFromDay } from "../../../../src/engine/days.ts";
import { safeText } from "../../../../src/export/text.ts";
import { formatDays } from "../../../../src/ui/i18n/format.ts";
import de from "../../../../src/ui/i18n/de.json";
import en from "../../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../../src/ui/i18n/locale.ts";
import { periodCellLanes } from "../../../../src/ui/calendar/cell-lanes.ts";
import { periodMonths } from "../../../../src/ui/calendar/months.ts";
import { markParts, paperDay, paperLegend } from "../../../../src/ui/print/marks.ts";
import { allowanceText, cellDate, notesText, sumText, type I18n } from "../../../../src/ui/print/overview-text.ts";
import type { OverviewSheet, WallSheet } from "../../../../src/ui/print/sheet.ts";
import { typstData, type TypstData, type TypstInput } from "../../../../src/ui/print/typst/data.ts";
import type { PlanState } from "../../../../src/ui/worker/protocol.ts";
import { Session } from "../../../../src/ui/worker/session.ts";
import { openPlan } from "../../../fixtures/open-plan.ts";

const EXAMPLE = "examples/plans/beispiel-gmbh-2027.urlaub.json";

type ExampleFile = Record<string, unknown> & { plan: Record<string, unknown> & { days: unknown[] }; sources: Record<string, unknown>[] };

const catalogs: Record<"de" | "en", Catalog> = { de, en };
const i18nOf = (language: "de" | "en"): I18n => ({
  t: (key, args) => String(new IntlMessageFormat(catalogs[language][key] ?? key, language).format(args)),
  locale: language,
});

function openExample(edit: (file: ExampleFile) => void = () => {}): { session: Session; state: PlanState } {
  const file = JSON.parse(readFileSync(EXAMPLE, "utf8")) as ExampleFile;
  edit(file);
  const session = new Session();
  return { session, state: openPlan(session, JSON.stringify(file), true) };
}

const inputOf = (state: PlanState, language: "de" | "en"): TypstInput => ({
  result: state.result,
  meta: state.meta,
  period: state.meta.period,
  language,
  ...i18nOf(language),
});

const overviewSheet = (session: Session, ticked?: readonly string[]): OverviewSheet => ({
  sheet: "overview",
  heading: "Urlaubsübersicht 2027",
  name: "Alex Muster",
  signatures: true,
  date: dayFromIso("2027-05-14"),
  overview: session.printOverview(ticked),
});

const wallSheet = (sheet: "band" | "tiles", options: Partial<WallSheet> = {}): WallSheet => ({
  sheet,
  heading: "Urlaub 2027",
  weeks: true,
  align: false,
  sources: true,
  allowance: false,
  ...options,
});

function overviewOf(data: TypstData) {
  if (data.sheet !== "overview") throw new Error("not the overview's data");
  return data.overview;
}

function wallOf(data: TypstData) {
  if (data.sheet === "overview") throw new Error("not a wall sheet's data");
  return data.wall;
}

const dayOf = (data: TypstData, iso: string) => {
  const day = wallOf(data).months.flatMap((month) => month.days).find((candidate) => candidate.date.iso === iso);
  if (!day) throw new Error(`no day ${iso}`);
  return day;
};

describe("the data of the leave overview", () => {
  const { session, state } = openExample();

  it("holds the common fields, in German", () => {
    const data = typstData(overviewSheet(session), inputOf(state, "de"));
    expect(data).toMatchObject({
      api: 1,
      sheet: "overview",
      language: "de",
      heading: "Urlaubsübersicht 2027",
      period: { from: { iso: "2027-01-01", text: "01.01.2027" }, to: { iso: "2027-12-31", text: "31.12.2027" }, text: "Jan – Dez 2027" },
      images: {},
    });
    expect(Object.keys(data).sort()).toEqual(["api", "heading", "images", "language", "overview", "period", "sheet", "texts"]);
  });

  it("holds the name, the date, the signatures, the lines, the sum and the allowance, in German", () => {
    const sheet = overviewSheet(session);
    const overview = overviewOf(typstData(sheet, inputOf(state, "de")));
    expect(overview.name).toBe("Alex Muster");
    expect(overview.date).toEqual({ iso: "2027-05-14", text: "14.05.2027" });
    expect(overview.stand).toBe(i18nOf("de").t("sheet.overview.stand", { date: "14.05.2027" }));
    expect(overview.signatures).toBe(true);
    expect(overview.lines).toHaveLength(sheet.overview!.lines.length);
    expect(overview.lines[0]).toEqual({
      kind: "leave",
      from: { iso: "2027-01-07", text: "07.01.2027" },
      to: { iso: "2027-01-08", text: "08.01.2027" },
      days: { units: 960, text: "2" },
      note: "",
      left: { units: 28 * 480, text: "28" },
    });
    expect(overview.sum.text).toMatch(/^Summe: /);
    expect(overview.allowance).toMatchObject({ allowance: { units: 30 * 480, text: "30" }, over: false });
    expect(overview.allowance.text).toMatch(/^Kontingent 30 · Geplant /);
  });

  it("writes a gap line for rows left out, in English", () => {
    const all = session.printOverview(undefined);
    const ticked = [all.rows[0]!.id, all.rows.at(-1)!.id];
    const overview = overviewOf(typstData(overviewSheet(session, ticked), inputOf(state, "en")));
    expect(overview.lines.map((line) => line.kind)).toEqual(["leave", "gap", all.rows.at(-1)!.kind]);
    const gap = overview.lines[1]!;
    expect(gap).toEqual({ kind: "gap", days: gap.days, left: gap.left });
    expect(overview.date.text).toBe("14/05/2027");
    expect(overview.sum.text).toMatch(/^Total: /);
    expect(overview.allowance.text).toMatch(/^Allowance 30 · Planned /);
  });

  it("throws without the worker's answer", () =>
    expect(() => typstData({ ...overviewSheet(session), overview: undefined }, inputOf(state, "de"))).toThrow(/worker's answer/));
});

describe("the data of a wall sheet", () => {
  const { state } = openExample();

  it("holds the options, the week start and no allowance with its switch off, in German", () => {
    const data = typstData(wallSheet("band", { align: true }), inputOf(state, "de"));
    expect(data).toMatchObject({ api: 1, sheet: "band", language: "de", heading: "Urlaub 2027", images: {} });
    expect(Object.keys(data).sort()).toEqual(["api", "heading", "images", "language", "period", "sheet", "texts", "wall"]);
    const wall = wallOf(data);
    expect(wall).toMatchObject({ weeks: true, align: true, weekStart: 1, allowance: null });
    expect(wall.months.map((month) => [month.year, month.month, month.days.length])).toEqual(
      [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].map((length, index) => [2027, index + 1, length]),
    );
  });

  it("heads each month as the paper does: the year band with the year only over more than one year, the tiles always", () => {
    const band = (language: "de" | "en", from: { year: number; month: number }) => {
      const input = inputOf(state, language);
      return wallOf(typstData(wallSheet("band"), { ...input, period: { ...input.period, from } })).months.map((month) => month.text);
    };
    expect(band("de", { year: 2027, month: 1 }).slice(0, 2)).toEqual(["Januar", "Februar"]);
    expect(band("en", { year: 2026, month: 12 }).slice(0, 2)).toEqual(["Dec 2026", "Jan 2027"]);
    expect(wallOf(typstData(wallSheet("tiles"), inputOf(state, "de"))).months.map((month) => month.text).slice(0, 2)).toEqual(["Januar 2027", "Februar 2027"]);
    expect(wallOf(typstData(wallSheet("tiles"), inputOf(state, "en"))).months.at(-1)!.text).toBe("December 2027");
  });

  it("holds the allowance line with its switch on, in English", () => {
    const wall = wallOf(typstData(wallSheet("tiles", { allowance: true }), inputOf(state, "en")));
    expect(wall.allowance).toMatchObject({ allowance: { units: 30 * 480, text: "30" }, over: false });
    expect(wall.allowance!.text).toMatch(/^Allowance 30 · planned .* left$/);
  });

  it("holds each day's date, weekday, holiday, frame, marks and off, in German and English", () => {
    const deData = typstData(wallSheet("band"), inputOf(state, "de"));
    expect(dayOf(deData, "2027-01-01")).toMatchObject({
      date: { iso: "2027-01-01", text: "01.01.2027" }, weekday: 5, off: false, holiday: "Neujahr", frame: "none",
      marks: [{ letter: "F", share: "", slashed: false }],
    });
    expect(dayOf(deData, "2027-01-02")).toMatchObject({ weekday: 6, off: true, holiday: "", marks: [{ letter: ".", share: "", slashed: false }] });
    expect(dayOf(deData, "2027-01-07")).toMatchObject({ frame: "leave", marks: [{ letter: "U", share: "", slashed: false }] });
    expect(dayOf(deData, "2027-01-04").marks).toEqual([{ letter: "A", share: "", slashed: false }]);
    expect(dayOf(deData, "2027-12-28")).toMatchObject({ frame: "mandatory", marks: [{ letter: "P", share: "", slashed: false }] });
    const enData = typstData(wallSheet("band"), inputOf(state, "en"));
    expect(dayOf(enData, "2027-01-01")).toMatchObject({ date: { text: "01/01/2027" }, holiday: "New Year's Day", marks: [{ letter: "H" }] });
    expect(dayOf(enData, "2027-01-07").marks).toEqual([{ letter: "L", share: "", slashed: false }]);
  });

  it("numbers the weeks where each sheet shows them", () => {
    const band = typstData(wallSheet("band"), inputOf(state, "de"));
    // The period's first day, a Friday, and each Monday.
    expect(dayOf(band, "2027-01-01").week).toBe(53);
    expect(dayOf(band, "2027-01-04").week).toBe(1);
    expect(dayOf(band, "2027-01-05").week).toBe(0);
    expect(dayOf(band, "2027-02-01").week).toBe(5);
    const tiles = typstData(wallSheet("tiles"), inputOf(state, "de"));
    // Each row's first day in the month: 1 March 2027 is a Monday, 1 April a Thursday.
    expect(dayOf(tiles, "2027-03-01").week).toBe(9);
    expect(dayOf(tiles, "2027-04-01").week).toBe(13);
    expect(dayOf(tiles, "2027-04-05").week).toBe(14);
    expect(dayOf(tiles, "2027-04-06").week).toBe(0);
  });

  it("holds the legend and each day's printed sources, none with their switch off", () => {
    const data = typstData(wallSheet("tiles"), inputOf(state, "en"));
    const { legend } = wallOf(data);
    expect(legend.marks).toEqual([
      { kind: "leave", letter: "L", name: "Leave" },
      { kind: "mandatory", letter: "M", name: "Mandatory leave" },
      { kind: "otherPlan", letter: "O", name: "Leave from another plan" },
      { kind: "holiday", letter: "H", name: "Holiday" },
      { kind: "off", letter: ".", name: "Off" },
    ]);
    expect(legend.calendars.length).toBeGreaterThan(0);
    for (const calendar of legend.calendars) expect(calendar.text).toBe(`${String(calendar.number)} ${calendar.name}`);
    const numbers = new Set(legend.calendars.map((calendar) => calendar.number));
    const sources = wallOf(data).months.flatMap((month) => month.days.flatMap((day) => day.sources));
    expect(sources.length).toBeGreaterThan(0);
    for (const source of sources) expect(numbers.has(source.number)).toBe(true);
    const off = wallOf(typstData(wallSheet("tiles", { sources: false }), inputOf(state, "en")));
    expect(off.legend.calendars).toEqual([]);
    expect(off.months.every((month) => month.days.every((day) => day.sources.length === 0))).toBe(true);
  });
});

describe("the sources' lines and the shares as the paper draws them", () => {
  const { state } = openExample();

  it.each(["band", "tiles"] as const)("gives each day of %s the lanes and run starts of cell-lanes.ts and each calendar its line style", (sheet) => {
    const wall = wallOf(typstData(wallSheet(sheet), inputOf(state, "de")));
    const legend = paperLegend(state.result, state.meta, true);
    const calendars = new Map(legend.calendars.map((calendar) => [calendar.source.id, calendar]));
    expect(wall.legend.calendars.map((calendar) => calendar.style)).toEqual(legend.calendars.map((calendar) => calendar.style));
    const lanes = periodCellLanes(periodMonths(state.meta.period), state.result, state.meta.sources, state.meta.weekStart, sheet === "band" ? "column" : "row");
    let starts = 0;
    for (const day of wall.months.flatMap((month) => month.days)) {
      const expected = (lanes.get(dayFromIso(day.date.iso)) ?? []).flatMap((lane) => {
        const calendar = calendars.get(lane.sourceId);
        return calendar ? [{ number: calendar.number, lane: lane.lane, start: !lane.joinStart }] : [];
      });
      expect(day.sources, day.date.iso).toEqual(expected);
      starts += day.sources.filter((source) => source.start).length;
    }
    // The project phase runs from 6 September to 29 October: more days than starts.
    expect(starts).toBeGreaterThan(0);
    expect(starts).toBeLessThan(wall.months.flatMap((month) => month.days).filter((day) => day.sources.length > 0).length);
  });
});

describe("the plan's and the fields' texts", () => {
  /** Control and bidi characters, a line break, a lone surrogate, an emoji and more than 100 code points. */
  const HOSTILE = `a\u202eb\u0007c\nd\ud800 😀 #]\\\`\`\`*/${"x".repeat(120)}`;
  const { session, state } = openExample((file) => {
    file.sources.push({
      id: "city",
      name: { de: HOSTILE, en: HOSTILE },
      type: "holiday",
      color: { slot: "accent-1" },
      visible: true,
      entries: [{ date: "2027-02-09", name: HOSTILE }],
    });
  });

  it("are safe text: the heading, the name, holiday and calendar names", () => {
    const safe = safeText(HOSTILE);
    const kept = "abc d\ufffd 😀 #]\\```*/";
    expect(safe).toBe(kept + "x".repeat(100 - [...kept].length));
    const overview = typstData({ ...overviewSheet(session), heading: HOSTILE, name: HOSTILE }, inputOf(state, "de"));
    expect(overview.heading).toBe(safe);
    expect(overviewOf(overview).name).toBe(safe);
    const wall = typstData({ ...wallSheet("band"), heading: HOSTILE }, inputOf(state, "en"));
    expect(wall.heading).toBe(safe);
    expect(dayOf(wall, "2027-02-09").holiday).toBe(safe);
    const calendar = wallOf(wall).legend.calendars.find((one) => one.name === safe);
    expect(calendar?.text).toBe(`${String(calendar?.number)} ${safe}`);
  });
});

describe("the data's texts", () => {
  const { session, state } = openExample();

  /** The sheets' sentences, which the data holds resolved in its `text` fields rather than in `texts`. */
  const RESOLVED = new Set(["sheet.overview.note", "sheet.overview.stand", "sheet.overview.sum", "sheet.overview.allowance", "sheet.allowance", "sheet.legend.source"]);
  /** A select message's values as the sheets pass them. */
  const SELECT_VALUES: Record<string, readonly string[]> = {
    "sheet.overview.col": ["from", "to", "days", "kind", "note", "left"],
    "sheet.overview.kind": ["leave", "mandatory"],
    "sheet.overview.sign": ["name", "substitute", "signature", "manager"],
  };

  it.each(["de", "en"] as const)("holds every sheet.* label of the catalog, a select per value, in %s", (language) => {
    const { texts } = typstData(overviewSheet(session), inputOf(state, language));
    const t = i18nOf(language).t;
    for (const key of Object.keys(catalogs[language]).filter((one) => one.startsWith("sheet.") && !RESOLVED.has(one))) {
      const values = SELECT_VALUES[key];
      if (values !== undefined) for (const value of values) expect(texts[`${key}.${value}`], `${key}.${value}`).toBe(t(key, { [key === "sheet.overview.col" ? "column" : key === "sheet.overview.kind" ? "kind" : "line"]: value }));
      else if (key === "sheet.week") for (let week = 1; week <= 53; week++) expect(texts[`sheet.week.${String(week)}`]).toBe(t(key, { week }));
      else expect(texts[key], key).toBe(t(key));
    }
    expect(texts["calendar.weekShort"]).toBe(t("calendar.weekShort"));
  });

  it("names the weekdays from Monday and the months from January, through Intl", () => {
    const deTexts = typstData(wallSheet("band"), inputOf(state, "de")).texts;
    const enTexts = typstData(wallSheet("band"), inputOf(state, "en")).texts;
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => deTexts[`sheet.weekday.${String(n)}`])).toEqual(["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]);
    expect([1, 7].map((n) => enTexts[`sheet.weekday.${String(n)}`])).toEqual(["Mon", "Sun"]);
    expect([1, 3, 12].map((n) => deTexts[`sheet.month.${String(n)}`])).toEqual(["Januar", "März", "Dezember"]);
    expect([1, 12].map((n) => enTexts[`sheet.month.${String(n)}`])).toEqual(["January", "December"]);
  });

  it("names the three sheets without their paper", () => {
    expect(typstData(wallSheet("band"), inputOf(state, "de")).texts).toMatchObject({ "sheet.name.overview": "Urlaubsübersicht", "sheet.name.band": "Jahresband", "sheet.name.tiles": "Monatskacheln" });
    expect(typstData(wallSheet("band"), inputOf(state, "en")).texts).toMatchObject({ "sheet.name.overview": "Leave overview", "sheet.name.band": "Year band", "sheet.name.tiles": "Month tiles" });
  });

  it.each(["de", "en"] as const)("keeps the checks' placeholders, which have no plural or select, and no other text has one, in %s", (language) => {
    const { texts } = typstData(overviewSheet(session), inputOf(state, language));
    for (const key of ["typ.check.sheet", "typ.check.field", "typ.check.api"]) {
      expect(catalogs[language][key]).not.toMatch(/,\s*(plural|select|selectordinal)\s*,/);
      expect(texts[key]).toBe(catalogs[language][key]);
    }
    expect(texts["typ.check.sheet"]).toContain("{sheet}");
    expect(texts["typ.check.field"]).toContain("{path}");
    expect(texts["typ.check.field"]).toContain("{api}");
    expect(texts["typ.check.api"]).toContain("{api}");
    expect(texts["typ.check.api"]).toContain("{data}");
    const others = Object.entries(texts).filter(([key]) => !key.startsWith("typ.check."));
    for (const [key, text] of others) expect(text, key).not.toMatch(/[{}]/);
  });
});

describe("the same numbers as the paper", () => {
  /** A day of June 2027 and a share of 1/32 to 1 day. */
  const leaveDay = fc.record({
    day: fc.integer({ min: 1, max: 30 }),
    take: fc.integer({ min: 1, max: 32 }),
    part: fc.constantFrom("start", "end"),
  });
  const june = (day: number): string => isoFromDay(dayFromIso("2027-06-01") + day - 1);
  const take = (n: number): string => (n === 32 ? "1" : `${String(n)}/32`);

  it("prints the overview's lines, sum and allowance and each wall day's marks as the sheets do", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(leaveDay, { selector: (one) => one.day, maxLength: 12 }),
        fc.uniqueArray(leaveDay, { selector: (one) => one.day, maxLength: 8 }),
        fc.integer({ min: 1, max: 30 }),
        fc.array(fc.boolean(), { maxLength: 30 }),
        fc.constantFrom("de" as const, "en" as const),
        (own, mandatory, both, ticks, language) => {
          const { session, state } = openExample((file) => {
            file.plan.days = [
              ...own.filter((one) => one.day !== both).map((one) => ({ date: june(one.day), take: take(one.take), part: one.part })),
              { date: june(both), take: "1/32", part: "start" },
            ];
            const entries = [
              ...mandatory.filter((one) => one.day !== both).map((one) => ({ date: june(one.day), take: take(one.take), part: one.part })),
              { date: june(both), take: "1/32", part: "end" },
            ];
            file.sources.push({ id: "closure", name: { de: "Betriebsferien", en: "Closure" }, type: "mandatory", color: { slot: "accent-2" }, visible: true, entries });
          });
          const i18n = i18nOf(language);
          const input = inputOf(state, language);
          const rows = session.printOverview(undefined).rows;
          const ticked = rows.filter((_, index) => ticks[index] ?? true).map((row) => row.id);
          const sheet = overviewSheet(session, ticked);
          const paper = sheet.overview!;
          const overview = overviewOf(typstData(sheet, input));
          const days = (units: number) => ({ units, text: formatDays(units, i18n.locale) });
          expect(overview.lines).toEqual(
            paper.lines.map((line) =>
              line.kind === "gap"
                ? { kind: "gap", days: days(line.units), left: days(line.left) }
                : {
                    kind: line.kind,
                    from: { iso: isoFromDay(line.first), text: cellDate(line.first, i18n) },
                    to: { iso: isoFromDay(line.last), text: cellDate(line.last, i18n) },
                    days: days(line.units),
                    note: notesText(line, i18n),
                    left: days(line.left),
                  },
            ),
          );
          expect(overview.sum).toEqual({ leave: days(paper.sum.leave), mandatory: days(paper.sum.mandatory), text: sumText(paper, i18n) });
          expect(overview.allowance).toEqual({
            allowance: days(paper.totals.allowance),
            planned: days(paper.totals.planned),
            remaining: days(paper.totals.remaining),
            over: paper.totals.remaining < 0,
            text: allowanceText(paper.totals, i18n),
          });
          for (const kind of ["band", "tiles"] as const) {
            const wall = wallOf(typstData(wallSheet(kind), input));
            // The day with both kinds has a share of each, written with a slash.
            expect(dayOf({ sheet: kind, wall } as TypstData, june(both)).marks.filter((mark) => mark.slashed)).toHaveLength(2);
            expect(dayOf({ sheet: kind, wall } as TypstData, june(both)).shares.map((share) => share.kind).sort()).toEqual(["mandatory", "own"]);
            const first = state.result.days[0]!.day;
            for (const day of wall.months.flatMap((month) => month.days)) {
              const result = state.result.days[dayFromIso(day.date.iso) - first]!;
              const look = paperDay(result, state.meta);
              const marks = look.marks.map((mark) => markParts(mark, i18n.t, i18n.locale));
              expect(day.marks).toEqual(marks.map((mark) => ({ letter: mark.letter, share: mark.share ?? "", slashed: mark.slashed })));
              expect(day.shares).toEqual(look.shares.flatMap((share) => share.spans.map((span) => ({ kind: share.kind, from: span.from, to: span.to }))));
            }
          }
        },
      ),
      { numRuns: 25 },
    );
  });
});
