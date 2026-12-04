// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { computePlan } from "../counting/plan";
import type { PlanPeriod } from "../counting/types";
import { LIMITS } from "./limits";
import { planInput } from "./model";
import { readFile } from "./read";
import type { Refusal, ReportEntry } from "./report";
import type { FileSource, OtherPlanRef, PlanFile } from "./types";

/** The entries of a source of leave from another plan. */
export type OtherPlanEntries = Extract<FileSource, { type: "otherPlan" }>["entries"];

export type ImportNotice =
  | { readonly code: "differentPlan"; readonly previousId: string }
  | { readonly code: "olderRevision"; readonly previousRevision: number }
  | { readonly code: "outdatedCopyOfCurrent"; readonly copyRevision: number };
/** What a read of another plan gives, from a plan file or from a calendar file of restlos (`readOwnIcs`). */
export interface OtherPlanRead {
  readonly ok: true;
  readonly plan: OtherPlanRef;
  /** The period of the plan read, for a name such as New gives the source of the previous period's leave. */
  readonly period: PlanPeriod;
  readonly entries: OtherPlanEntries;
  readonly notices: readonly ImportNotice[];
  readonly report: readonly ReportEntry[];
}
export type OtherPlanImport = OtherPlanRead | { readonly ok: false; readonly refusal: OtherPlanRefusal };

/**
 * Why a file can't be imported: the reader's refusal, `notAPlan` for a rule set, `selfImport` for the current plan
 * itself; for a calendar file, `notOwnIcs` for one restlos didn't write, `brokenOwnIcs` for one of restlos whose
 * plan's details are missing or damaged, and `unreadableIcs` for a text that begins as a calendar but doesn't parse.
 */
export type OtherPlanRefusal =
  | Refusal
  | { readonly code: "notAPlan" }
  | { readonly code: "selfImport" }
  | { readonly code: "notOwnIcs" }
  | { readonly code: "brokenOwnIcs" }
  | { readonly code: "unreadableIcs" };

/** The plan imported before, or a lookup that gives it from the `id` of the plan read. */
export type PreviousPlan = OtherPlanRef | ((id: string) => OtherPlanRef | undefined);

/** The notices of "Update source" about the plan read itself: `differentPlan` and `olderRevision`. */
export function previousNotices(read: { readonly id: string; readonly revision: number }, previous: PreviousPlan | undefined): ImportNotice[] {
  const before = typeof previous === "function" ? previous(read.id) : previous;
  if (before === undefined) return [];
  if (before.id !== read.id) return [{ code: "differentPlan", previousId: before.id }];
  return read.revision < before.revision ? [{ code: "olderRevision", previousRevision: before.revision }] : [];
}

/**
 * The spans of working time `file` charged, computed with its own stored sources: one entry per span on
 * every day of its period with a cost above 0, by date and then by position.
 */
function chargedEntries(file: PlanFile): OtherPlanEntries[number][] {
  const entries: OtherPlanEntries[number][] = [];
  for (const day of computePlan(planInput(file)).days) {
    if (!day.inPeriod || day.evaluation.cost === 0) continue;
    for (const span of day.evaluation.charged) entries.push({ date: day.day, from: span.from, to: span.to, kind: span.kind });
  }
  return entries;
}

function noticesFor(file: PlanFile, current: { readonly id: string; readonly revision: number }, previous: PreviousPlan | undefined): ImportNotice[] {
  const notices = previousNotices(file, previous);
  for (const source of file.sources) {
    if (source.type === "otherPlan" && source.plan.id === current.id && source.plan.revision < current.revision) {
      notices.push({ code: "outdatedCopyOfCurrent", copyRevision: source.plan.revision });
    }
  }
  return notices;
}

/**
 * Imports a plan file from untrusted text as "Leave from another plan" for the plan `current`: the spans it
 * charged, its `id`, name and `revision`, and notices for "Update source" when `previous` is the plan imported
 * before. `previous` may also be a lookup that gives the plan imported before from the read file's `id`, for a
 * caller that finds the source to update by the plan it holds. Never throws: a file that can't be read gives its
 * refusal, a rule set `notAPlan`, and a file with the current plan's `id`, the plan itself or a copy of it,
 * `selfImport`.
 */
export function importOtherPlan(
  text: string,
  current: { readonly id: string; readonly revision: number },
  previous?: PreviousPlan,
): OtherPlanImport {
  const read = readFile(text);
  if (!read.ok) return { ok: false, refusal: read.refusal };
  const file = read.file;
  if (file.kind !== "plan") return { ok: false, refusal: { code: "notAPlan" } };
  if (file.id === current.id) return { ok: false, refusal: { code: "selfImport" } };
  let entries: OtherPlanEntries[number][];
  try {
    entries = chargedEntries(file);
  } catch {
    // `readFile` only returns models the counting model accepts; like `readFile`, the import must not throw all the same.
    return { ok: false, refusal: { code: "invalidCore" } };
  }
  // The entries become one source of the current plan; more than a source may hold could not be read back.
  if (entries.length > LIMITS.entriesPerSource) return { ok: false, refusal: { code: "limitExceeded", data: { limit: "entriesPerSource" } } };
  return {
    ok: true,
    plan: { id: file.id, name: file.contract.name ?? file.id, revision: file.revision },
    period: file.plan.range,
    entries,
    notices: noticesFor(file, current, previous),
    report: read.report,
  };
}
