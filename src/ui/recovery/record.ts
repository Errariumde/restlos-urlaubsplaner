// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The recovery copy of a plan as the browser keeps it, in the envelope of every record (src/ui/storage/records.ts).
// No DOM types and no storage: the tests run in Node.
import { LIMITS, utf8Length } from "../../engine/file/limits.ts";
import { differ, isFingerprint, type SeenPlan } from "../files/revisions.ts";
import { isNewer, unwrap } from "../storage/records.ts";

/** A copy of a plan. `id`, `revision` and `fingerprint` are its base's: the file as it was opened or last saved. */
export interface CopyRecord {
  readonly id: string;
  /** The plan file as the engine writes it, with the base's id and revision. */
  readonly text: string;
  readonly revision: number;
  /** Absent when the base's whole content isn't known. */
  readonly fingerprint?: string;
  /** The plan was never saved. */
  readonly neverSaved: boolean;
  /** The base was written by a download, which nothing shows to have ended in a file. */
  readonly downloaded: boolean;
  /** The text differs from the base. */
  readonly changed: boolean;
  /** The plan's name when the copy was written. */
  readonly name: string;
  /** When the plan was last changed, in milliseconds since the epoch. */
  readonly time: number;
}

const isWhole = (value: unknown, from: number): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= from;

/** The copy in a stored record: "newer" when a newer app wrote it, "damaged" when it isn't a valid copy. */
export function readCopy(record: unknown): CopyRecord | "newer" | "damaged" {
  if (isNewer(record)) return "newer";
  const value = unwrap(record);
  if (typeof value !== "object" || value === null) return "damaged";
  if (!("id" in value && "text" in value && "revision" in value && "neverSaved" in value && "downloaded" in value)) return "damaged";
  if (!("changed" in value && "name" in value && "time" in value)) return "damaged";
  const { id, text, revision, neverSaved, downloaded, changed, name, time } = value;
  if (typeof id !== "string" || id === "" || typeof name !== "string" || !isWhole(revision, 1) || !isWhole(time, 0)) return "damaged";
  if (typeof neverSaved !== "boolean" || typeof downloaded !== "boolean" || typeof changed !== "boolean") return "damaged";
  if (typeof text !== "string" || utf8Length(text) > LIMITS.fileBytes) return "damaged";
  const copy = { id, text, revision, neverSaved, downloaded, changed, name, time };
  const fingerprint = "fingerprint" in value ? value.fingerprint : undefined;
  if (fingerprint === undefined) return copy;
  return isFingerprint(fingerprint) ? { ...copy, fingerprint } : "damaged";
}

/** Whether the copy is the unchanged one of a download. */
export const isDownload = (copy: CopyRecord): boolean => copy.downloaded && !copy.changed;

/** Whether the opened file shows that the copy's download ended in a file, so that the copy holds nothing more. */
export function matches(copy: CopyRecord, opened: SeenPlan): boolean {
  if (!isDownload(copy) || copy.id !== opened.id || opened.revision < copy.revision) return false;
  // Equal fingerprints are of one format.
  return copy.fingerprint !== undefined && copy.fingerprint === opened.fingerprint;
}

/**
 * Whether the copy holds something else than the opened file, whose text is `text`, and not on an older base. Changes
 * are compared by the text. A download is compared by the fingerprints: at the file's revision it must be known that
 * they differ.
 */
export function holdsOther(copy: CopyRecord, opened: SeenPlan, text: string): boolean {
  if (copy.id !== opened.id || copy.revision < opened.revision || copy.text === text) return false;
  if (!isDownload(copy)) return true;
  if (copy.revision === opened.revision) return differ(copy.fingerprint, opened.fingerprint);
  return copy.fingerprint === undefined || copy.fingerprint !== opened.fingerprint;
}
