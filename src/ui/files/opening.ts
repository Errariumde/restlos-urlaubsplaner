// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// What the page knows of a file it opens, before and while the engine worker reads it. No DOM types: the page's
// `File` and `FileSystemFileHandle` fit these interfaces, and the tests run in Node.
import { LIMITS } from "../../engine/file/limits.ts";
import type { CopyRow } from "../recovery/list.ts";
import type { OpenList, OpenRefusal } from "../worker/protocol.ts";

/** What the page reads of a picked or dropped file; a `File` in the browser. */
export interface FileLike {
  readonly name: string;
  readonly size: number;
  text(): Promise<string>;
}

/** What a handle's `createWritable` gives; a `FileSystemWritableFileStream` in the browser. */
export interface Writable {
  write(data: string): Promise<void>;
  close(): Promise<void>;
  abort?(): Promise<void>;
}

/** A File System Access handle, where the browser gives one. Writing through it is only in Chromium. */
export interface FileHandle {
  readonly kind: "file";
  readonly name: string;
  getFile(): Promise<FileLike>;
  requestPermission?(descriptor: { readonly mode: "readwrite" }): Promise<"granted" | "denied" | "prompt">;
  createWritable?(): Promise<Writable>;
}

/** A file to open. A drop's handle is a promise, because the browser hands it out asynchronously. */
export interface PickedFile {
  readonly file: FileLike;
  readonly handle?: Promise<FileHandle | undefined> | FileHandle;
}

/** The UTF-8 byte-order mark, which `file.size` counts and the reader's limit doesn't. */
export const BOM_BYTES = 3;

/**
 * The page refuses a file this large before reading it. A file within the limit plus a byte-order mark is read,
 * and the reader checks the UTF-8 length of its text again (docs/dev/en/reference/security.md).
 */
export function tooLargeToRead(size: number): boolean {
  return size > LIMITS.fileBytes + BOM_BYTES;
}

/** Why a file isn't opened: the reader's refusal, or what the page found before or around it. */
export type PageRefusal = OpenRefusal | { readonly code: "notOneFile" | "unreadable" | "failed" | "damagedCopy" };

/** Where a copy is restored: on the start screen, or on a page of the open dialog. */
export type RestorePlace = "start" | "page";

/**
 * The choice between the file, whose revision is `own`, and the copy of `row`, whose base is revision `base`; `more` are
 * the other copies that could be offered. `state` says what became of the copy: "back" from its restore, which didn't
 * end; "refused" or "gone", so it can't be restored here any more; "unavailable", so far.
 */
export interface OfferStage {
  readonly step: "copy";
  readonly name: string;
  readonly row: CopyRow;
  readonly base: number;
  readonly own: number;
  readonly more: number;
  readonly state: "offered" | "back" | "refused" | "gone" | "unavailable";
}

/** The copy on the page can be restored. */
export const restorable = ({ state }: OfferStage): boolean => state !== "refused" && state !== "gone";

/** Where an open stands, for the open dialog; with `copy`, a recovery copy opens, whose `name` is "" without a usable one. */
export type OpenStage = (
  | { readonly step: "reading"; readonly name: string }
  | { readonly step: "checking"; readonly name: string; readonly done: number; readonly total: number }
  | { readonly step: "list"; readonly name: string; readonly kind: "plan" | "ruleSet"; readonly list: OpenList }
  | { readonly step: "refused"; readonly name: string; readonly refusal: PageRefusal }
  /** A plan file picked during a New run, which takes only a rule set; it never opens. */
  | { readonly step: "notRuleSet"; readonly name: string }
  /** A recovery copy of the file's plan holds something else: the file or the copy. */
  | OfferStage
) & { readonly copy?: RestorePlace };

/**
 * What the open dialog offers for a rule set's list: `errors`, its parts with an Error are left out; `edit`, besides a
 * plan from it, editing it, which a New run (`inRun`) doesn't offer: it takes the rule set only for a plan. Nothing for
 * any other stage.
 */
export function ruleSetOffer(stage: OpenStage | undefined, inRun: boolean): { readonly errors: boolean; readonly edit: boolean } | undefined {
  if (stage?.step !== "list" || stage.kind !== "ruleSet" || stage.copy !== undefined) return undefined;
  return { errors: stage.list.counts.error > 0, edit: !inRun };
}

/** Names the buttons of the open dialog: those of reading and checking, where Cancel stays in place, are the same. */
export function buttonsOf(stage: OpenStage | undefined): string | undefined {
  if (stage === undefined) return undefined;
  const { step, copy = "file" } = stage;
  if (step === "reading" || step === "checking") return `${copy} reads`;
  return `${copy} ${step} ${stage.step === "copy" ? stage.state : ""}`;
}
