// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The calendar file of the plan on screen, and of one of its calendar sources, from the events the worker placed:
// titles, names and text (docs/dev/en/reference/calendar-file.md, "Names", and calendar-sources.md, "Export").
import type { PlanPeriod } from "../../engine/counting/types.ts";
import type { EventPlace, HolidayEvent, LeaveEvent } from "../../engine/export/ics-events.ts";
import { textFor } from "../../engine/file/text.ts";
import { UNITS_PER_DAY, type Units } from "../../engine/weight.ts";
import { stampOf } from "../../export/ics/stamp.ts";
import { writeIcs } from "../../export/ics/write.ts";
import { MAX_CODE_POINTS, safeText } from "../../export/text.ts";
import type { Translate } from "../calendar/label.ts";
import { fileYears, safeBase } from "../files/names.ts";
import { formatDays } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";
import type { IcsExport, IcsSourceExport } from "../worker/protocol.ts";
import { uidsOf, type IdCrypto } from "./ids.ts";

/** The language of the titles and names. */
export interface I18n {
  readonly t: Translate;
  readonly locale: Locale;
}

/** The type of a calendar file's download. */
export const ICS_TYPE = "text/calendar;charset=utf-8";

const PLACES: readonly EventPlace[] = ["morning", "afternoon", "start", "end", "middle"];

const codePoints = (text: string): number => [...text].length;

const partialTitle = (place: EventPlace, share: Units, title: string, i18n: I18n): string =>
  i18n.t("ics.event", { where: place, title, share: formatDays(share, i18n.locale) });

/** The title of `event`: a holiday's name as the app shows it, else `base`, with share and place for a partial event. */
export function titleOf(event: LeaveEvent | HolidayEvent, base: string, i18n: I18n): string {
  if (event.kind === "holiday") return i18n.t(event.nameKey);
  const title = safeText(base);
  const { share, place } = event;
  if (share === undefined || place === undefined) return i18n.t("ics.event", { where: "none", title, share: "" });
  return partialTitle(place, share, title, i18n);
}

/** The most code points of a title with which `titleOf` stays within a text of a calendar file, for any share and place. */
export function maxTitleLength(i18n: I18n): number {
  let longest: Units = 1;
  for (let share = 1; share < UNITS_PER_DAY; share++) {
    if (codePoints(formatDays(share, i18n.locale)) > codePoints(formatDays(longest, i18n.locale))) longest = share;
  }
  return MAX_CODE_POINTS - Math.max(...PLACES.map((place) => codePoints(partialTitle(place, longest, "", i18n))));
}

/** The title the field starts with, which says nothing of the plan but that it is the example. */
export const defaultTitle = (example: boolean, i18n: I18n): string => i18n.t("ics.eventTitleDefault", { example: example ? "yes" : "no" });

/** The name a calendar program shows: the title and the period's calendar years. */
export const calendarName = (title: string, period: PlanPeriod, i18n: I18n): string =>
  i18n.t("ics.calendarName", { title: safeText(title), years: fileYears(period, "–") });

/** The name of the file: `Title_Years.ics`. */
export const icsFileName = (title: string, period: PlanPeriod): string => `${safeBase(safeText(title))}_${fileYears(period, "-")}.ics`;

/**
 * The calendar file of `made` with the field's `title`, at the time `now` in milliseconds, all of the moment of the
 * call. `fixed` is false when the ids are random. The caller checks the title ("Names", "Validity"), again after a
 * switch of the language, whose limit may be lower.
 */
export async function makeIcs(input: {
  readonly made: IcsExport;
  readonly title: string;
  readonly now: number;
  readonly crypto: IdCrypto;
  readonly i18n: I18n;
}): Promise<{ readonly name: string; readonly text: string; readonly fixed: boolean }> {
  const { made, title, i18n } = input;
  const { plan, placed } = made;
  // The titles and the name come before the first `await`, so a switch of the language changes none of them.
  const titles = placed.map(({ event }) => titleOf(event, title, i18n));
  const name = calendarName(title, plan.period, i18n);
  const stamp = stampOf(input.now);
  const { uids, fixed } = await uidsOf(placed.map(({ key }) => key), input.crypto);
  const events = placed.map((event, i) => ({ placed: event, title: titles[i]!, uid: uids[i]! }));
  return { name: icsFileName(title, plan.period), text: writeIcs({ plan, name, stamp, zone: made.zone, events }), fixed };
}

/** The name of a source's calendar file: the source's name, made safe as a plan's file names are, and `.ics`. */
export const sourceIcsFileName = (name: string): string => `${safeBase(safeText(name))}.ics`;

/** What a calendar shows as nothing: white space and the default-ignorable code points, such as U+200D. */
const INVISIBLE = /[\p{Default_Ignorable_Code_Point}\s]/gu;

/** `text` shows nothing in a calendar once it is made safe. */
const blank = (text: string): boolean => safeText(text).replace(INVISIBLE, "") === "";

/**
 * The calendar file of a calendar source from `made`, at the time `now` in milliseconds, all of the moment of the
 * call: the calendar's name is the source's as the Kalenderquellen row shows it in `lang`, or, when that shows
 * nothing, the name of its type (`sources.type` through `t`); each event's title is its entry's name, else that name.
 * `fixed` is false when the ids are random.
 */
export async function makeSourceIcs(input: {
  readonly made: IcsSourceExport;
  readonly lang: string;
  readonly now: number;
  readonly crypto: IdCrypto;
  readonly t: Translate;
}): Promise<{ readonly name: string; readonly text: string; readonly fixed: boolean }> {
  const { made, lang } = input;
  // The titles and the name come before the first `await`, so a switch of the language changes none of them.
  const own = textFor(made.source.name, lang);
  const name = blank(own) ? input.t("sources.type", { type: made.source.type }) : own;
  const titles = made.placed.map(({ event }) => {
    const title = event.name === undefined ? "" : textFor(event.name, lang);
    return blank(title) ? name : title;
  });
  const stamp = stampOf(input.now);
  const { uids, fixed } = await uidsOf(made.placed.map(({ key }) => key), input.crypto);
  const events = made.placed.map((event, i) => ({ placed: event, title: titles[i]!, uid: uids[i]! }));
  return { name: sourceIcsFileName(name), text: writeIcs({ source: made.source.type, name, stamp, zone: made.zone, events }), fixed };
}
