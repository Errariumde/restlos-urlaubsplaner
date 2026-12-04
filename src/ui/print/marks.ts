// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// How a day looks on paper (docs/dev/en/reference/print.md, "Marks without colour"): letters, frames and the
// shares as fills, never a background alone, so black and white keeps everything.
import type { DayResult, PlanResult } from "../../engine/counting/plan.ts";
import type { Units } from "../../engine/weight.ts";
import { legendOf, type LegendCalendar } from "../allowance/legend.ts";
import { dayLeave, type LeaveShare } from "../calendar/day-leave.ts";
import { kindOf, type Translate } from "../calendar/label.ts";
import { formatDays } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";
import type { PlanMeta } from "../worker/protocol.ts";

/** A letter of a day: own or mandatory leave, with its share on a day not wholly of one kind; another plan's leave; a holiday; no work. */
export type PaperMark =
  | { readonly kind: "leave" | "mandatory"; readonly share?: Units }
  | { readonly kind: "otherPlan" | "holiday" | "off" };

export interface PaperDay {
  /** A frame of own leave (one line) or of mandatory leave (a double line); a day with both has the double one. */
  readonly frame: "none" | "leave" | "mandatory";
  /** The shares of a day not wholly of one kind, drawn where they lie. */
  readonly shares: readonly LeaveShare[];
  readonly marks: readonly PaperMark[];
  /** No required work and no holiday: a weekend or a free day, in thinner grey text. */
  readonly off: boolean;
}

/** The marks of a day on paper. */
export function paperDay(day: DayResult, meta: PlanMeta): PaperDay {
  const leave = dayLeave(day);
  const kind = kindOf(day, meta);
  const marks: PaperMark[] = [];
  let frame: PaperDay["frame"] = "none";
  if (leave.fill === "full") {
    marks.push({ kind: "leave" });
    frame = "leave";
  } else if (leave.fill === "mandatory") {
    marks.push({ kind: "mandatory" });
    frame = "mandatory";
  }
  for (const share of leave.shares) {
    marks.push({ kind: share.kind === "own" ? "leave" : "mandatory", share: share.units });
    frame = share.kind === "mandatory" || frame === "mandatory" ? "mandatory" : "leave";
  }
  if (leave.otherPlan) marks.push({ kind: "otherPlan" });
  const off = kind === "weekend" || kind === "free";
  if (kind === "holiday" || kind === "halfRequiredHoliday") marks.push({ kind: "holiday" });
  else if (off) marks.push({ kind: "off" });
  return { frame, shares: leave.fill === "part" ? leave.shares : [], marks, off };
}

/** A mark as it is written: its letter, which the legend explains, and a share's amount, which stands before it. */
export interface MarkParts {
  readonly letter: string;
  /** The share's amount, such as "½" or "1/32". */
  readonly share?: string;
  /** The amount is written with a slash, such as "1/32": wider than a glyph such as "½". */
  readonly slashed: boolean;
}

/** A mark's letter in the UI language, and a share's amount: "U", or "½" and "U". Each key spelled out, so the catalog check sees it used. */
export function markParts(mark: PaperMark, t: Translate, locale: Locale): MarkParts {
  const letter = markLetter(mark, t);
  if ((mark.kind !== "leave" && mark.kind !== "mandatory") || mark.share === undefined) return { letter, slashed: false };
  const share = formatDays(mark.share, locale);
  return { letter, share, slashed: share.includes("/") };
}

function markLetter(mark: PaperMark, t: Translate): string {
  switch (mark.kind) {
    case "leave":
      return t("sheet.mark.leave");
    case "mandatory":
      return t("sheet.mark.mandatory");
    case "otherPlan":
      return t("sheet.mark.otherPlan");
    case "holiday":
      return t("sheet.mark.holiday");
    case "off":
      return t("sheet.mark.off");
  }
}

/** The marks a legend explains, in the order of the screen's legend. */
export type PaperLegendMark = "leave" | "mandatory" | "otherPlan" | "holiday" | "off";

/** A calendar source on paper: its line, and its number from 1 in the legend. */
export interface PaperCalendar extends LegendCalendar {
  readonly number: number;
}

export interface PaperLegend {
  readonly marks: readonly PaperLegendMark[];
  readonly calendars: readonly PaperCalendar[];
}

const ORDER: readonly PaperLegendMark[] = ["leave", "mandatory", "otherPlan", "holiday", "off"];

/** The marks and, with `sources`, the shown calendar sources that occur in the plan period, each once. */
export function paperLegend(result: PlanResult, meta: PlanMeta, sources: boolean): PaperLegend {
  const legend = legendOf(result, meta);
  const marks = new Set<PaperLegendMark>();
  for (const mark of legend.marks) {
    if (mark === "weekend" || mark === "free") marks.add("off");
    else if (mark === "leave" || mark === "mandatory" || mark === "otherPlan" || mark === "holiday") marks.add(mark);
  }
  return {
    marks: ORDER.filter((mark) => marks.has(mark)),
    calendars: sources ? legend.calendars.map((calendar, index) => ({ ...calendar, number: index + 1 })) : [],
  };
}

/** A legend mark's letter and its name. */
export function legendEntry(mark: PaperLegendMark, t: Translate): { readonly letter: string; readonly name: string } {
  switch (mark) {
    case "leave":
      return { letter: t("sheet.mark.leave"), name: t("legend.leave") };
    case "mandatory":
      return { letter: t("sheet.mark.mandatory"), name: t("legend.mandatory") };
    case "otherPlan":
      return { letter: t("sheet.mark.otherPlan"), name: t("legend.otherPlan") };
    case "holiday":
      return { letter: t("sheet.mark.holiday"), name: t("legend.holiday") };
    case "off":
      return { letter: t("sheet.mark.off"), name: t("sheet.legend.off") };
  }
}
