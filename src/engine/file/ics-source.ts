// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// A calendar source from the groups of an iCal file that the user chose (docs/dev/en/reference/ical-import.md,
// "The source"). It checks no limit: `applyEdit`'s `sourceAdd` checks the source as the reader would.

import { isoFromDay } from "../days";
import { UNITS_PER_DAY } from "../weight";
import type { IcsExtent, IcsGroup } from "./ics";
import type { Color, EntryWhen, FileSource } from "./types";

export type IcsSourceType = "info" | "needed" | "holiday" | "paidClosure" | "mandatory";

/** A checked group, by name, with the extent that decides the weight of all its entries. */
export interface IcsChoice {
  readonly name: string;
  readonly extent: IcsExtent;
}

export interface IcsSourceSetup {
  readonly type: IcsSourceType;
  readonly name: string;
  readonly color: Color;
  readonly id: string;
}

const HALF = UNITS_PER_DAY / 2;
const FULL = UNITS_PER_DAY;

/** The weight of an entry of `type` for `extent`. */
function weight(type: IcsSourceType, extent: IcsExtent): object {
  switch (type) {
    case "holiday":
      return extent === "full" ? { required: 0 } : { required: HALF, part: extent };
    case "mandatory":
    case "needed":
      return extent === "full" ? { take: FULL } : { take: HALF, part: extent };
    case "info":
    case "paidClosure":
      return {};
  }
}

/**
 * The source of the chosen groups, in the order of `groups`: a date entry for each one-day span, a range from a
 * `once` date with `days` for each longer span, and a match entry for each repeat. Throws a RangeError without a
 * choice, for a name that no group has and for a name chosen twice.
 */
export function sourceFromIcs(groups: readonly IcsGroup[], choices: readonly IcsChoice[], setup: IcsSourceSetup): FileSource {
  if (choices.length === 0) throw new RangeError("No group is chosen");
  const extents = new Map<string, IcsExtent>();
  for (const choice of choices) {
    if (extents.has(choice.name)) throw new RangeError(`The group ${JSON.stringify(choice.name)} is chosen twice`);
    extents.set(choice.name, choice.extent);
  }
  const entries: (EntryWhen & { readonly name?: string })[] = [];
  let found = 0;
  for (const group of groups) {
    const extent = extents.get(group.name);
    if (extent === undefined) continue;
    found++;
    const rest = { ...(group.name === "" ? {} : { name: group.name }), ...weight(setup.type, extent) };
    for (const span of group.spans) {
      entries.push(
        span.days === 1
          ? { date: span.from, ...rest }
          : { match: { type: "range", from: { type: "once", date: isoFromDay(span.from) }, days: span.days }, ...rest },
      );
    }
    for (const repeat of group.repeats) {
      entries.push({
        match: repeat.match,
        ...(repeat.validFrom === undefined ? {} : { validFrom: repeat.validFrom }),
        ...(repeat.validUntil === undefined ? {} : { validUntil: repeat.validUntil }),
        ...(repeat.except.length === 0 ? {} : { except: repeat.except }),
        ...rest,
      });
    }
  }
  if (found < extents.size) {
    const names = new Set(groups.map((group) => group.name));
    const missing = choices.find((choice) => !names.has(choice.name));
    throw new RangeError(`No group is named ${JSON.stringify(missing?.name)}`);
  }
  return { id: setup.id, name: setup.name, type: setup.type, color: setup.color, visible: true, entries } as FileSource;
}
