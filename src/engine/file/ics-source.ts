// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// A calendar source from the groups of an iCal file that the user chose (docs/dev/en/reference/ical-import.md,
// "The source"). It checks no limit: `applyEdit`'s `sourceAdd` checks the source as the reader would.

import { isoFromDay } from "../days";
import { UNITS_PER_DAY } from "../weight";
import type { IcsExported, IcsExtent, IcsGroup } from "./ics";
import type { Color, EntryWhen, FileSource } from "./types";

export type IcsSourceType = "info" | "needed" | "holiday" | "paidClosure" | "mandatory";

/**
 * The extent of a checked group: a full day or a half day for all its entries, or, for a group of a calendar
 * source's file (`IcsGroup.exported`), each event's own share and part as the file wrote them.
 */
export type IcsChoiceExtent = IcsExtent | "exported";

/** A checked group, by name, with the extent that decides the weight of its entries. */
export interface IcsChoice {
  readonly name: string;
  readonly extent: IcsChoiceExtent;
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
 * The weight of an entry of `type` with the share and part a source's file wrote on its event: the share is `take`,
 * and for a holiday the free share, so its `required` is the rest of the day. Throws a RangeError for an event
 * without them.
 */
function exportedWeight(type: IcsSourceType, exported: IcsExported | undefined): object {
  if (exported === undefined) throw new RangeError("An event of the group has no exported share");
  const part = exported.part === undefined ? {} : { part: exported.part };
  switch (type) {
    case "holiday":
      return { required: FULL - exported.take, ...part };
    case "mandatory":
    case "needed":
      return { take: exported.take, ...part };
    case "info":
    case "paidClosure":
      return {};
  }
}

/**
 * The source of the chosen groups, in the order of `groups`: a date entry for each one-day span, a range from a
 * `once` date with `days` for each longer span, and a match entry for each repeat. With the extent `exported`, each
 * span and repeat has its own weight. Throws a RangeError without a choice, for a name that no group has, for a name
 * chosen twice and for `exported` on a span or repeat without its share.
 */
export function sourceFromIcs(groups: readonly IcsGroup[], choices: readonly IcsChoice[], setup: IcsSourceSetup): FileSource {
  if (choices.length === 0) throw new RangeError("No group is chosen");
  const extents = new Map<string, IcsChoiceExtent>();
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
    const named = group.name === "" ? {} : { name: group.name };
    // One weight for the whole group, or with "exported" each span's and repeat's own.
    const shared = extent === "exported" ? undefined : { ...named, ...weight(setup.type, extent) };
    const rest = (exported: IcsExported | undefined): object => shared ?? { ...named, ...exportedWeight(setup.type, exported) };
    for (const span of group.spans) {
      entries.push(
        span.days === 1
          ? { date: span.from, ...rest(span.exported) }
          : { match: { type: "range", from: { type: "once", date: isoFromDay(span.from) }, days: span.days }, ...rest(span.exported) },
      );
    }
    for (const repeat of group.repeats) {
      entries.push({
        match: repeat.match,
        ...(repeat.validFrom === undefined ? {} : { validFrom: repeat.validFrom }),
        ...(repeat.validUntil === undefined ? {} : { validUntil: repeat.validUntil }),
        ...(repeat.except.length === 0 ? {} : { except: repeat.except }),
        ...rest(repeat.exported),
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
