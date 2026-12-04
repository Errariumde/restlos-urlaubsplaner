// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The printed sheets' options and paper (docs/dev/en/reference/print.md, "Printing" and "The wall sheets").
import type { PlanPeriod } from "../../engine/counting/types.ts";
import type { DayNumber } from "../../engine/days.ts";
import type { PrintOverview } from "../worker/protocol.ts";

export type SheetKind = "overview" | "band" | "tiles";

/** The options of a wall sheet: the year band or the month tiles. */
export interface WallSheet {
  readonly sheet: "band" | "tiles";
  /** The sheet's heading, also the print title. */
  readonly heading: string;
  /** Calendar weeks. */
  readonly weeks: boolean;
  /** The year band's months aligned by weekday; the month tiles ignore it. */
  readonly align: boolean;
  /** The calendar sources the calendar shows. */
  readonly sources: boolean;
  /** The allowance line beside the heading. */
  readonly allowance: boolean;
}

/** The options of the leave overview, with the worker's lines for the ticked rows. */
export interface OverviewSheet {
  readonly sheet: "overview";
  /** The sheet's heading, also the print title. */
  readonly heading: string;
  /** The name as typed, "" without one. */
  readonly name: string;
  /** The lines for signatures. */
  readonly signatures: boolean;
  /** The date of "Stand", from the page. */
  readonly date: DayNumber;
  /** The worker's answer; undefined until the first one, when the sheet has only its head. */
  readonly overview: PrintOverview | undefined;
}

/** What a print root shows: one sheet and its options. */
export type PrintSheet = WallSheet | OverviewSheet;

/** The page margin of every sheet, in mm. */
export const PAGE_MARGIN_MM = 10;

/** Each sheet's paper in mm: the year band on A4 landscape, the others on A4 portrait. */
export const PAPER: Readonly<Record<SheetKind, { readonly width: number; readonly height: number }>> = {
  band: { width: 297, height: 210 },
  tiles: { width: 210, height: 297 },
  overview: { width: 210, height: 297 },
};

/** The `@page` rule of a sheet: its paper's size and the page margin. */
export function pageRule(sheet: SheetKind): string {
  const { width, height } = PAPER[sheet];
  return `@page { size: ${String(width)}mm ${String(height)}mm; margin: ${String(PAGE_MARGIN_MM)}mm; }`;
}

/** The calendar years of the period for a heading: "2027", "2027/28" for two, "2027–2029" for more. */
export function yearsOf({ from, to }: PlanPeriod): string {
  if (from.year === to.year) return String(from.year);
  if (to.year === from.year + 1) return `${String(from.year)}/${String(to.year % 100).padStart(2, "0")}`;
  return `${String(from.year)}–${String(to.year)}`;
}

/**
 * The sheet that Ctrl+P prints without the print dialog: the year band for the month columns, the month tiles for
 * the tiles, with the app's calendar weeks and alignment, the sources the calendar shows, and no allowance line.
 */
export function viewSheet(view: "tiles" | "columns", settings: { readonly weeks: boolean; readonly align: boolean }, heading: string): WallSheet {
  return { sheet: view === "tiles" ? "tiles" : "band", heading, weeks: settings.weeks, align: settings.align, sources: true, allowance: false };
}
