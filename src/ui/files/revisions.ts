// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The record of a plan's highest revision on this device, and what it says about a file that is opened or saved
// (docs/dev/en/reference/files.md, "Revision record"). No DOM types and no storage: the tests run in Node.
import { dayFromIso, type DayNumber } from "../../engine/days.ts";

/** How a revision came to this device. */
export type How = "saved" | "downloaded" | "opened";

/** The highest revision seen of a plan. `date` is the device's local day in ISO form. */
export interface RevisionRecord {
  readonly revision: number;
  readonly date: string;
  readonly how: How;
  /** Absent when the whole content wasn't known. */
  readonly fingerprint?: string;
}

/** The plan that is opened or was saved. `fingerprint` is undefined when parts of the file weren't loaded. */
export interface SeenPlan {
  readonly id: string;
  readonly revision: number;
  readonly fingerprint: string | undefined;
}

/**
 * `older`: the opened file's revision `own` is lower than the record's, `newest`. `other`: the opened file is another
 * version of the record's revision. `clash`: after a save, the record has the same or a higher revision with other
 * content. `restoredOlder` and `restoredOther`: the same as `older` and `other` of the base of a restored copy. `date`
 * and `how` are the record's.
 */
export type RevisionNote =
  | { readonly kind: "older" | "clash" | "restoredOlder"; readonly own: number; readonly newest: number; readonly date: DayNumber; readonly how: How }
  | { readonly kind: "other" | "restoredOther"; readonly own: number; readonly date: DayNumber; readonly how: How };

const FINGERPRINT = /^\d+:[0-9a-f]{16}$/;

/** Whether a stored value is a fingerprint. */
export const isFingerprint = (value: unknown): value is string => typeof value === "string" && FINGERPRINT.test(value);

const isHow = (value: unknown): value is How => value === "saved" || value === "downloaded" || value === "opened";

function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    dayFromIso(value);
    return true;
  } catch {
    return false;
  }
}

/** The record in a stored value; undefined for anything that isn't a valid one. */
export function readRecord(value: unknown): RevisionRecord | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  if (!("revision" in value && "date" in value && "how" in value)) return undefined;
  const { revision, date, how } = value;
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 1) return undefined;
  if (!isIsoDate(date) || !isHow(how)) return undefined;
  const fingerprint = "fingerprint" in value ? value.fingerprint : undefined;
  if (fingerprint === undefined) return { revision, date, how };
  if (!isFingerprint(fingerprint)) return undefined;
  return { revision, date, how, fingerprint };
}

/** Whether the contents are known to differ: fingerprints of different formats say nothing. */
export function differ(a: string | undefined, b: string | undefined): boolean {
  if (a === undefined || b === undefined) return false;
  return a !== b && a.slice(0, a.indexOf(":")) === b.slice(0, b.indexOf(":"));
}

/** What the record says about a file that is opened. */
export function openedNote(record: RevisionRecord | undefined, plan: SeenPlan): RevisionNote | undefined {
  if (record === undefined || record.revision < plan.revision) return undefined;
  const { how } = record;
  const date = dayFromIso(record.date);
  if (record.revision > plan.revision) return { kind: "older", own: plan.revision, newest: record.revision, date, how };
  return differ(record.fingerprint, plan.fingerprint) ? { kind: "other", own: plan.revision, date, how } : undefined;
}

/** What the record says about the base of a copy that is restored. */
export function restoredNote(record: RevisionRecord | undefined, base: SeenPlan): RevisionNote | undefined {
  const note = openedNote(record, base);
  if (note?.kind === "older") return { ...note, kind: "restoredOlder" };
  return note?.kind === "other" ? { ...note, kind: "restoredOther" } : undefined;
}

/** What the record, as it stood before the save, says about the plan that was saved. */
export function savedNote(record: RevisionRecord | undefined, plan: SeenPlan): RevisionNote | undefined {
  if (record === undefined || record.revision < plan.revision || !differ(record.fingerprint, plan.fingerprint)) return undefined;
  return { kind: "clash", own: plan.revision, newest: record.revision, date: dayFromIso(record.date), how: record.how };
}

/** The record to write for the plan; undefined leaves the one there is, which has the plan's revision or a higher one. */
export function raised(record: RevisionRecord | undefined, plan: SeenPlan, date: string, how: How): RevisionRecord | undefined {
  if (record !== undefined && record.revision >= plan.revision) return undefined;
  const { revision, fingerprint } = plan;
  return fingerprint === undefined ? { revision, date, how } : { revision, date, how, fingerprint };
}
