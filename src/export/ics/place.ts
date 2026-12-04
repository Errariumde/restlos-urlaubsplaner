// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Places the events of a plan's leave, or of a calendar source, in a calendar file, in the worker: their times and the
// keys of their ids (docs/dev/en/reference/calendar-file.md, "Times" and "Ids").

import type { HolidayEvent, LeaveEvent } from "../../engine/export/ics-events";
import type { SourceEvent } from "../../engine/export/source-events";
import type { IcsHalves } from "../../engine/file/ics";
import { formatWeight } from "../../engine/weight";
import { wellFormed } from "../text";
import { minutesOf, utcSpan } from "./clock";
import { dateText, exdateText, rruleText, spanText, unknownKind } from "./write";
import type { IcsEvent, IcsPlan, PlacedEvent } from "./write";

/** The version of the form of the keys. It never changes for a form, so that the ids of a plan's events stay the same. */
const KEY_FORM = "restlos-ics-1";

function spanOf(event: IcsEvent, halves: IcsHalves, zone: string): { readonly start: string; readonly end: string } {
  switch (event.kind) {
    case "leave":
    case "source":
      if (event.position !== undefined) return utcSpan(event.first, minutesOf(event.position.from, event.position.to, halves), zone);
      break;
    case "holiday":
      break;
    default:
      return unknownKind(event);
  }
  return { start: dateText(event.first), end: dateText(event.last + 1) };
}

/** Places `events` of a plan's leave with the half-day times in `zone`. An event whose key occurred before is left out. */
export function placeEvents(
  plan: IcsPlan,
  events: readonly (LeaveEvent | HolidayEvent)[],
  halves: IcsHalves,
  zone: string,
): readonly PlacedEvent<LeaveEvent | HolidayEvent>[] {
  const planId = wellFormed(plan.id);
  return placed(events, halves, zone, (event, start, end) =>
    event.kind === "leave"
      ? [KEY_FORM, planId, "leave", start, end, event.spans.map(spanText)]
      : [KEY_FORM, planId, "holiday", wellFormed(event.ruleId), start, end],
  );
}

/**
 * Places the `events` of the calendar source `sourceId` of the plan `planId` with the half-day times in `zone`. Every
 * event is placed, so the file holds each entry's own name: the second and every further event whose key occurred
 * before gets that key with its number appended (2, 3, …), so the first keeps the key's form.
 */
export function placeSourceEvents(
  owner: { readonly planId: string; readonly sourceId: string },
  events: readonly SourceEvent[],
  halves: IcsHalves,
  zone: string,
): readonly PlacedEvent<SourceEvent>[] {
  const planId = wellFormed(owner.planId);
  const sourceId = wellFormed(owner.sourceId);
  const seen = new Map<string, number>();
  return events.map((event) => {
    const { start, end } = spanOf(event, halves, zone);
    const parts = [
      KEY_FORM,
      planId,
      "source",
      sourceId,
      start,
      end,
      rruleText(event) ?? null,
      exdateText(event)?.split(",") ?? [],
      event.take === undefined ? null : formatWeight(event.take),
      event.part ?? null,
    ];
    const first = JSON.stringify(parts);
    const number = (seen.get(first) ?? 0) + 1;
    seen.set(first, number);
    return { event, start, end, key: number === 1 ? first : JSON.stringify([...parts, number]) };
  });
}

/** The placed events, each with the key `keyOf` gives as JSON; an event whose key occurred before is left out. */
function placed<T extends IcsEvent>(events: readonly T[], halves: IcsHalves, zone: string, keyOf: (event: T, start: string, end: string) => unknown[]): readonly PlacedEvent<T>[] {
  const found = new Map<string, PlacedEvent<T>>();
  for (const event of events) {
    const { start, end } = spanOf(event, halves, zone);
    const key = JSON.stringify(keyOf(event, start, end));
    if (!found.has(key)) found.set(key, { event, start, end, key });
  }
  return [...found.values()];
}
