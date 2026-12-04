// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The data the Typst templates read, `api` 1 (docs/dev/en/reference/typst-data.md): one JSON object for one printed
// sheet, built from what the browser's sheets use, with its texts in the UI language. Formatting and selecting
// only: the worker and the plan's result counted everything. Every text from the plan or the dialog's fields is
// made safe text (`safeText`). No Svelte module and no DOM, so Node can load it.
import type { DayResult, PlanResult, PlanTotals } from "../../../engine/counting/plan.ts";
import type { PlanPeriod } from "../../../engine/counting/types.ts";
import { WEEKDAYS, dayFromYmd, isoFromDay, weekdayOf, type DayNumber, type Weekday } from "../../../engine/days.ts";
import { textFor } from "../../../engine/file/text.ts";
import type { Units } from "../../../engine/weight.ts";
import { safeText } from "../../../export/text.ts";
import { TYPST_API } from "../../../export/typst/header.ts";
import { periodCellLanes, type CellLane, type LineStyle } from "../../calendar/cell-lanes.ts";
import { holidayName, type Translate } from "../../calendar/label.ts";
import { columnWeekMarker, periodMonths, type MonthBlock } from "../../calendar/months.ts";
import { formatDate, formatDays } from "../../i18n/format.ts";
import type { Locale } from "../../i18n/locale.ts";
import { periodText } from "../../screens/period-text.ts";
import type { PlanMeta, PrintOverview } from "../../worker/protocol.ts";
import { legendEntry, markParts, paperDay, paperLegend, type PaperCalendar, type PaperLegendMark } from "../marks.ts";
import { allowanceText, cellDate, notesText, standText, sumText, wallAllowanceText, type I18n } from "../overview-text.ts";
import type { OverviewSheet, PrintSheet, WallSheet } from "../sheet.ts";
import { bandMonthHead, tilePages, type TileMonth } from "../wall.ts";

/** A date: the ISO date and its text in the data's language, "14.05.2027". */
export interface TypstDate {
  readonly iso: string;
  readonly text: string;
}

/** An amount of days: 480 units a day, and its text in the app's day format, "4½". */
export interface TypstAmount {
  readonly units: Units;
  readonly text: string;
}

/** A line of the leave overview: a printed row, or the rows left out before one. */
export type TypstLine =
  | {
      readonly kind: "leave" | "mandatory";
      readonly from: TypstDate;
      readonly to: TypstDate;
      readonly days: TypstAmount;
      /** The partial days, the Hinweis column; "" without one. */
      readonly note: string;
      readonly left: TypstAmount;
    }
  | { readonly kind: "gap"; readonly days: TypstAmount; readonly left: TypstAmount };

/** A mark of a day, as the paper writes it. */
export interface TypstMark {
  readonly letter: string;
  /** The share's amount before the letter, "" for a whole day. */
  readonly share: string;
  readonly slashed: boolean;
}

/** A calendar source's line on a day, as the paper draws it. */
export interface TypstSource {
  /** Its legend number. */
  readonly number: number;
  /** The paper's lane, 0 to 2 from the cell's edge; "more" is not drawn. */
  readonly lane: 0 | 1 | 2 | "more";
  /** The source's run starts on the day, where the paper shows its number. */
  readonly start: boolean;
}

/** A span of a share of the day's leave, in units within the day, 0 to 480, as the paper fills it. */
export interface TypstShare {
  readonly kind: "own" | "mandatory";
  readonly from: Units;
  readonly to: Units;
}

/** A day of a wall sheet. */
export interface TypstDay {
  readonly date: TypstDate;
  /** ISO weekday, Monday 1 to Sunday 7. */
  readonly weekday: number;
  /** The ISO week number on the day where the sheet shows it, else 0. */
  readonly week: number;
  readonly off: boolean;
  /** The holiday's name, "" without one. */
  readonly holiday: string;
  readonly frame: "none" | "leave" | "mandatory";
  readonly marks: readonly TypstMark[];
  /** The spans of the shares of a day not wholly of one kind. */
  readonly shares: readonly TypstShare[];
  /** The day's printed calendar sources, in the order of the paper's lanes. */
  readonly sources: readonly TypstSource[];
}

/** The allowance block: the amounts, whether the plan is over its allowance, and the sheet's sentence. */
export interface TypstAllowance {
  readonly allowance: TypstAmount;
  readonly planned: TypstAmount;
  readonly remaining: TypstAmount;
  readonly over: boolean;
  readonly text: string;
}

export interface TypstOverview {
  readonly name: string;
  /** The date of "Stand". */
  readonly date: TypstDate;
  /** The sheet's "Stand" sentence with the date. */
  readonly stand: string;
  readonly signatures: boolean;
  readonly lines: readonly TypstLine[];
  readonly sum: { readonly leave: TypstAmount; readonly mandatory: TypstAmount; readonly text: string };
  readonly allowance: TypstAllowance;
}

export interface TypstMonth {
  readonly year: number;
  readonly month: number;
  /** The month's head as the paper writes it, with the year where the sheet shows it: "Januar", "Jan. 2028", "Januar 2027". */
  readonly text: string;
  readonly days: readonly TypstDay[];
}

export interface TypstWall {
  readonly weeks: boolean;
  readonly align: boolean;
  /** ISO weekday the weeks start on, 1 to 7. */
  readonly weekStart: number;
  /** null with the allowance switch off. */
  readonly allowance: TypstAllowance | null;
  readonly months: readonly TypstMonth[];
  readonly legend: {
    readonly marks: readonly { readonly kind: PaperLegendMark; readonly letter: string; readonly name: string }[];
    readonly calendars: readonly { readonly number: number; readonly name: string; readonly text: string; readonly style: LineStyle }[];
  };
}

/** An image of a template: its file in the project zip, or its Base64 in the single file. */
export type TypstImage = { readonly path: string } | { readonly base64: string };

interface TypstCommon {
  readonly api: 1;
  readonly language: "de" | "en";
  /** The heading as typed, made safe text. */
  readonly heading: string;
  readonly period: { readonly from: TypstDate; readonly to: TypstDate; readonly text: string };
  readonly texts: Readonly<Record<string, string>>;
  readonly images: Readonly<Record<string, TypstImage>>;
}

export type TypstData =
  | (TypstCommon & { readonly sheet: "overview"; readonly overview: TypstOverview })
  | (TypstCommon & { readonly sheet: "band" | "tiles"; readonly wall: TypstWall });

export interface TypstInput {
  readonly result: PlanResult;
  readonly meta: PlanMeta;
  readonly period: PlanPeriod;
  readonly language: "de" | "en";
  readonly t: Translate;
  readonly locale: Locale;
}

export { TYPST_API };

/** Weeks of a year have numbers up to 53. */
const MAX_WEEK = 53;

const date = (day: DayNumber, i18n: I18n): TypstDate => ({ iso: isoFromDay(day), text: cellDate(day, i18n) });
const amount = (units: Units, locale: Locale): TypstAmount => ({ units, text: formatDays(units, locale) });
const isoWeekday = (weekday: Weekday): number => WEEKDAYS.indexOf(weekday) + 1;

/** The data of one sheet with its options, for the templates. */
export function typstData(sheet: PrintSheet, input: TypstInput): TypstData {
  const i18n: I18n = { t: input.t, locale: input.locale };
  const months = periodMonths(input.period);
  const common: TypstCommon = {
    api: TYPST_API,
    language: input.language,
    heading: safeText(sheet.heading),
    period: { from: date(months[0]!.first, i18n), to: date(months.at(-1)!.last, i18n), text: periodText(input.period, i18n) },
    texts: texts(i18n),
    images: {},
  };
  if (sheet.sheet === "overview") return { ...common, sheet: "overview", overview: overviewData(sheet, i18n) };
  return { ...common, sheet: sheet.sheet, wall: wallData(sheet, input, i18n, months) };
}

function allowanceData(totals: Pick<PlanTotals, "allowance" | "planned" | "remaining">, text: string, locale: Locale): TypstAllowance {
  return {
    allowance: amount(totals.allowance, locale),
    planned: amount(totals.planned, locale),
    remaining: amount(totals.remaining, locale),
    over: totals.remaining < 0,
    text,
  };
}

function overviewData(sheet: OverviewSheet, i18n: I18n): TypstOverview {
  const overview: PrintOverview | undefined = sheet.overview;
  if (overview === undefined) throw new Error("The leave overview's data needs the worker's answer");
  const { locale } = i18n;
  return {
    name: safeText(sheet.name),
    date: date(sheet.date, i18n),
    stand: standText(sheet.date, i18n),
    signatures: sheet.signatures,
    lines: overview.lines.map((line): TypstLine =>
      line.kind === "gap"
        ? { kind: "gap", days: amount(line.units, locale), left: amount(line.left, locale) }
        : {
            kind: line.kind,
            from: date(line.first, i18n),
            to: date(line.last, i18n),
            days: amount(line.units, locale),
            note: notesText(line, i18n),
            left: amount(line.left, locale),
          },
    ),
    sum: { leave: amount(overview.sum.leave, locale), mandatory: amount(overview.sum.mandatory, locale), text: sumText(overview, i18n) },
    allowance: allowanceData(overview.totals, allowanceText(overview.totals, i18n), locale),
  };
}

function wallData(sheet: WallSheet, input: TypstInput, i18n: I18n, months: readonly MonthBlock[]): TypstWall {
  const { result, meta, period } = input;
  const orientation = sheet.sheet === "band" ? "column" : "row";
  const legend = paperLegend(result, meta, sheet.sources);
  const calendars = new Map<string, PaperCalendar>(legend.calendars.map((calendar) => [calendar.source.id, calendar]));
  const lanes = sheet.sources ? periodCellLanes(months, result, meta.sources, meta.weekStart, orientation) : new Map<DayNumber, CellLane[]>();
  const firstDay = result.days[0]?.day ?? 0;
  // Both sheets' pages hold the period's months in order, so the months are the period's.
  const weekOf = sheet.sheet === "band" ? bandWeeks(months, meta, result) : tileWeekNumbers(tilePages(period, meta.weekStart));
  // The month tiles always name the year.
  const head = sheet.sheet === "tiles" ? "monthLongYear" : bandMonthHead(period);
  return {
    weeks: sheet.weeks,
    align: sheet.align,
    weekStart: isoWeekday(meta.weekStart),
    allowance: sheet.allowance ? allowanceData(result.totals, wallAllowanceText(result.totals, i18n), i18n.locale) : null,
    months: months.map((month) => ({
      year: month.year,
      month: month.month,
      text: formatDate(month.first, i18n.locale, head),
      days: daysOf(month, result, firstDay).map((day) => dayData(day, meta, i18n, weekOf.get(day.day) ?? 0, lanes.get(day.day) ?? [], calendars)),
    })),
    legend: {
      marks: legend.marks.map((mark) => ({ kind: mark, ...legendEntry(mark, i18n.t) })),
      calendars: legend.calendars.map((calendar) => {
        const name = safeText(textFor(calendar.source.name, input.language));
        return { number: calendar.number, name, text: i18n.t("sheet.legend.source", { number: calendar.number, name }), style: calendar.style };
      }),
    },
  };
}

function daysOf(month: MonthBlock, result: PlanResult, firstDay: DayNumber): DayResult[] {
  const days: DayResult[] = [];
  for (let day = month.first; day <= month.last; day++) {
    const dayResult = result.days[day - firstDay];
    if (dayResult) days.push(dayResult);
  }
  return days;
}

/** The year band shows a week's number on its first day and on the period's first day. */
function bandWeeks(months: readonly MonthBlock[], meta: PlanMeta, result: PlanResult): Map<DayNumber, number> {
  const weeks = new Map<DayNumber, number>();
  for (const month of months) {
    for (let day = month.first; day <= month.last; day++) {
      const marker = columnWeekMarker(day, meta.weekStart, result.period.from);
      if (marker) weeks.set(day, marker.isoWeek);
    }
  }
  return weeks;
}

/** The month tiles show a week's number on its row: on the row's first day in the month. */
function tileWeekNumbers(pages: readonly (readonly TileMonth[])[]): Map<DayNumber, number> {
  const weeks = new Map<DayNumber, number>();
  for (const page of pages) {
    for (const { weeks: rows } of page) {
      for (const row of rows) {
        const first = row.cells.find((cell) => cell !== null);
        if (first !== undefined && first !== null) weeks.set(first, row.isoWeek);
      }
    }
  }
  return weeks;
}

function dayData(day: DayResult, meta: PlanMeta, i18n: I18n, week: number, lanes: readonly CellLane[], calendars: ReadonlyMap<string, PaperCalendar>): TypstDay {
  const look = paperDay(day, meta);
  return {
    date: date(day.day, i18n),
    weekday: isoWeekday(weekdayOf(day.day)),
    week,
    off: look.off,
    holiday: safeText(holidayName(day, meta, i18n)),
    frame: look.frame,
    marks: look.marks.map((mark) => {
      const parts = markParts(mark, i18n.t, i18n.locale);
      return { letter: parts.letter, share: parts.share ?? "", slashed: parts.slashed };
    }),
    shares: look.shares.flatMap((share) => share.spans.map((span) => ({ kind: share.kind, from: span.from, to: span.to }))),
    sources: lanes.flatMap((lane) => {
      const calendar = calendars.get(lane.sourceId);
      return calendar ? [{ number: calendar.number, lane: lane.lane, start: !lane.joinStart }] : [];
    }),
  };
}

/** The sheets' static labels, a `select` message per value; weekday and month names; the sheet names; the checks' texts. */
function texts(i18n: I18n): Record<string, string> {
  const { t, locale } = i18n;
  const all: Record<string, string> = {};
  for (const column of ["from", "to", "days", "kind", "note", "left"] as const) all[`sheet.overview.col.${column}`] = t("sheet.overview.col", { column });
  for (const kind of ["leave", "mandatory"] as const) all[`sheet.overview.kind.${kind}`] = t("sheet.overview.kind", { kind });
  for (const line of ["name", "substitute", "signature", "manager"] as const) all[`sheet.overview.sign.${line}`] = t("sheet.overview.sign", { line });
  all["sheet.overview.gap"] = t("sheet.overview.gap");
  all["sheet.overview.footnote"] = t("sheet.overview.footnote");
  all["sheet.mark.leave"] = t("sheet.mark.leave");
  all["sheet.mark.mandatory"] = t("sheet.mark.mandatory");
  all["sheet.mark.otherPlan"] = t("sheet.mark.otherPlan");
  all["sheet.mark.holiday"] = t("sheet.mark.holiday");
  all["sheet.mark.off"] = t("sheet.mark.off");
  all["sheet.legend.off"] = t("sheet.legend.off");
  all["calendar.weekShort"] = t("calendar.weekShort");
  for (let week = 1; week <= MAX_WEEK; week++) all[`sheet.week.${String(week)}`] = t("sheet.week", { week });
  // 2027-03-01 is a Monday.
  const monday = dayFromYmd(2027, 3, 1);
  for (let weekday = 1; weekday <= 7; weekday++) all[`sheet.weekday.${String(weekday)}`] = formatDate(monday + weekday - 1, locale, "weekday");
  for (let month = 1; month <= 12; month++) all[`sheet.month.${String(month)}`] = formatDate(dayFromYmd(2027, month, 1), locale, "month");
  all["sheet.name.overview"] = t("sheet.name.overview");
  all["sheet.name.band"] = t("sheet.name.band");
  all["sheet.name.tiles"] = t("sheet.name.tiles");
  // The placeholders stay for the library to fill.
  all["typ.check.sheet"] = t("typ.check.sheet", { sheet: "{sheet}" });
  all["typ.check.field"] = t("typ.check.field", { path: "{path}", api: "{api}" });
  all["typ.check.api"] = t("typ.check.api", { api: "{api}", data: "{data}" });
  return all;
}
