// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The texts of the leave overview (docs/dev/en/reference/print.md, "The leave overview sheet"): each row's label in
// the print dialog, and the sheet's cells, sum and allowance block. Formatting only: the worker counted everything.
import { ymdFromDay, type DayNumber } from "../../engine/days.ts";
import type { OverviewLines, OverviewNote, OverviewRow, OverviewTotals } from "../../engine/export/overview.ts";
import type { Translate } from "../calendar/label.ts";
import { formatDate, formatDays, formatList, pluralCount } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";

export interface I18n {
  readonly t: Translate;
  readonly locale: Locale;
}

/** A partial day of a row: "14.05.: ½ vormittags". */
export function noteText({ day, share, place }: OverviewNote, i18n: I18n): string {
  return i18n.t("sheet.overview.note", { where: place, date: formatDate(day, i18n.locale, "dayMonthNumeric"), share: formatDays(share, i18n.locale) });
}

/** A row's partial days as a list, empty without one. */
export function notesText(row: OverviewRow, i18n: I18n): string {
  return formatList(
    row.partial.map((note) => noteText(note, i18n)),
    i18n.locale,
  );
}

/** A row's label in the print dialog, one sentence: "10.05.–14.05.2027: 4½ Tage, Urlaub, 14.05.: ½ vormittags". */
export function rowLabel(row: OverviewRow, i18n: I18n): string {
  const note = notesText(row, i18n);
  const sameYear = ymdFromDay(row.first).year === ymdFromDay(row.last).year;
  return i18n.t("print.overview.rowLabel", {
    single: row.first === row.last ? "yes" : "no",
    from: formatDate(row.first, i18n.locale, sameYear ? "dayMonthNumeric" : "numeric"),
    to: formatDate(row.last, i18n.locale, "numeric"),
    count: pluralCount(row.units),
    days: formatDays(row.units, i18n.locale),
    kind: row.kind,
    hasNote: note === "" ? "no" : "yes",
    note,
  });
}

/** The sum of the printed rows, per kind when both kinds are printed. */
export function sumText({ sum }: OverviewLines, i18n: I18n): string {
  const days = (units: number): string => formatDays(units, i18n.locale);
  return i18n.t("sheet.overview.sum", {
    mixed: sum.leave > 0 && sum.mandatory > 0 ? "yes" : "no",
    sum: days(sum.leave + sum.mandatory),
    own: days(sum.leave),
    mandatory: days(sum.mandatory),
  });
}

/** The allowance block, with the wording of "über dem Kontingent" when the plan is over its allowance. */
export function allowanceText({ allowance, planned, remaining }: OverviewTotals, i18n: I18n): string {
  return i18n.t("sheet.overview.allowance", {
    allowance: formatDays(allowance, i18n.locale),
    planned: formatDays(planned, i18n.locale),
    over: remaining < 0 ? "yes" : "no",
    count: pluralCount(remaining),
    rest: formatDays(Math.abs(remaining), i18n.locale),
  });
}

/** A date of the table: "10.05.2027". */
export function cellDate(day: DayNumber, i18n: I18n): string {
  return formatDate(day, i18n.locale, "numeric");
}

/** The date of "Stand": "Stand: 14.05.2027". */
export function standText(date: DayNumber, i18n: I18n): string {
  return i18n.t("sheet.overview.stand", { date: formatDate(date, i18n.locale, "numeric") });
}

/** The allowance line of a wall sheet's head, with the wording of "über dem Kontingent" when the plan is over its allowance. */
export function wallAllowanceText({ allowance, planned, remaining }: OverviewTotals, i18n: I18n): string {
  return i18n.t("sheet.allowance", {
    allowance: formatDays(allowance, i18n.locale),
    planned: formatDays(planned, i18n.locale),
    over: remaining < 0 ? "yes" : "no",
    rest: formatDays(Math.abs(remaining), i18n.locale),
  });
}
