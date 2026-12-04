// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// What the iCal reader (src/import/ical/) gives the engine: the events of a file as day numbers and day matches,
// grouped by name (docs/dev/en/reference/ical-import.md). The engine never imports the reader.

import type { DayMatch, Part, PlanPeriod, YearMonth } from "../counting/types";
import type { DayNumber } from "../days";
import type { Units } from "../weight";

/** Clock times in minutes after midnight, `to` > `from`; `to` is at most 1440. */
export interface IcsTimes {
  readonly from: number;
  readonly to: number;
}

/** The half-day times; `morning.to` <= `afternoon.from`. The full day runs from `morning.from` to `afternoon.to`. */
export interface IcsHalves {
  readonly morning: IcsTimes;
  readonly afternoon: IcsTimes;
}

/** A full day, the half at the day's start or the half at its end. */
export type IcsExtent = "full" | "start" | "end";

/** The share and part that a calendar source's file wrote on an event (`X-RESTLOS-TAKE`, `X-RESTLOS-PART`). */
export interface IcsExported {
  readonly take: Units;
  readonly part?: Part;
}

/** One event: `days` days from `from`. `times` only for a timed event on one day; `exported` only in an exported group. */
export interface IcsSpan {
  readonly from: DayNumber;
  readonly days: number;
  readonly suggested?: IcsExtent;
  readonly times?: IcsTimes;
  readonly exported?: IcsExported;
}

/** A repeating event as a day match. */
export interface IcsRepeat {
  readonly match: DayMatch;
  readonly validFrom?: number;
  readonly validUntil?: number;
  readonly except: readonly DayNumber[];
  readonly suggested?: IcsExtent;
  readonly times?: IcsTimes;
  readonly exported?: IcsExported;
}

/** The events of one name. `count` is the number of events read into it; `first` and `last` are the first and the last day they cover. */
export interface IcsGroup {
  readonly name: string;
  readonly count: number;
  readonly first: DayNumber;
  readonly last: DayNumber;
  readonly spans: readonly IcsSpan[];
  readonly repeats: readonly IcsRepeat[];
  /** One of the events has a clock time. */
  readonly timed: boolean;
  /** One of the events is a repeat expanded to dates. */
  readonly expanded: boolean;
  /** The extent all spans and repeats suggest; absent when they differ or one suggests none. */
  readonly suggested?: IcsExtent;
  /**
   * Of a calendar source's file, when every event of the group carries its share: the share they all carry, or
   * `"mixed"`, and the part they all carry, or `"mixed"` when their parts differ; no part when none carries one. Each
   * span and repeat then has its own `exported`.
   */
  readonly exported?: { readonly take: Units | "mixed"; readonly part?: Part | "mixed" };
}

export type IcsSkipReason = "todo" | "journal" | "noDate" | "cancelled" | "badDate" | "outOfRange" | "tooLong" | "outsideWindow";

export interface IcsSkip {
  readonly reason: IcsSkipReason;
  readonly name: string;
  readonly count: number;
}

export type IcsRefusal = "tooLarge" | "tooManyEvents" | "notIcs";

/** `own` is true for a calendar file of restlos: one calendar of the text holds its plan's `id`. */
export type IcsRead =
  | { readonly ok: true; readonly calendarName?: string; readonly own?: true; readonly groups: readonly IcsGroup[]; readonly skipped: readonly IcsSkip[] }
  | { readonly ok: false; readonly refusal: IcsRefusal };

/**
 * `zone` places timed events on a day; `range` is the plan period. The read window runs from the first day of `from`
 * to the last day of `to`, each by default the plan period's bound with 60 days more.
 */
export interface IcsOptions {
  readonly zone: string;
  readonly range: PlanPeriod;
  readonly from?: YearMonth;
  readonly to?: YearMonth;
  readonly halves: IcsHalves;
}

/** The default half-day times, as docs/dev/en/reference/ical-import.md states them: the morning 08:00–12:00, the afternoon 12:30–16:30. */
export const DEFAULT_HALVES: IcsHalves = {
  morning: { from: 480, to: 720 },
  afternoon: { from: 750, to: 990 },
};
