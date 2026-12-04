// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The rows of the recovery copies: what a list shows of a stored record, whatever it holds. Another page can have
// written the record, so nothing in it is trusted. No DOM types and no storage: the tests run in Node.
import { hash } from "../../engine/hash.ts";
import { LIMITS } from "../../engine/file/limits.ts";
import { safeBase, usableBase } from "../files/names.ts";
import { isDownload, readCopy, type CopyRecord } from "./record.ts";

/** "unsaved": with changes. "downloaded": the unchanged copy of a download. "newer" and "damaged" can't be restored. */
export type CopyKind = "unsaved" | "downloaded" | "newer" | "damaged";

/** What a list keeps of a copy: its fields, not its text. */
export interface CopyRow {
  readonly copyId: string;
  readonly kind: CopyKind;
  /** Cleaned by the rule of file names; "" when nothing readable is left. */
  readonly name: string;
  /** undefined: there is none, or it can't be right. */
  readonly time: number | undefined;
  /** The stored time: a number, a boolean or a short text, else undefined. */
  readonly rawTime: unknown;
  /** The base's, of a readable copy. */
  readonly id?: string;
  readonly revision?: number;
  readonly fingerprint?: string;
  readonly neverSaved: boolean;
  readonly baseDownloaded: boolean;
  /** Of the record's content, to tell whether it is still the same; for a copy, of all but its name. */
  readonly digest: string;
  /** `exportOf` gives something. */
  readonly exportable: boolean;
}

/** How many characters of a stored name are looked at, and how long a stored time may be. */
const MAX_NAME = 1000;
const MAX_TIME = 100;
/** The characters a record's JSON may have. Records can share values, so a small one can be endless as JSON. */
const MAX_JSON = 8 * LIMITS.fileBytes;
/** What a value counts beside its own characters, since each takes time; more than a number's or a list's characters. */
const VALUE_COST = 100;
/** The most characters JSON writes for one character of a text. */
const ESCAPED = 6;
/** How deep a record may be; far from what `JSON.stringify` can't do. */
const MAX_DEPTH = 1000;
/** How much the summary of a record has that has no digest. */
const SUMMARY = { depth: 2, values: 100, characters: 1000 };
/** 2020-01-01 in UTC, before there was the app. */
const FIRST_TIME = 1_577_836_800_000;
const DAY = 86_400_000;

/** The fields of a record, of any envelope or none. */
function fieldsOf(record: unknown): { readonly name?: unknown; readonly time?: unknown; readonly text?: unknown } {
  if (typeof record !== "object" || record === null) return {};
  const value = "value" in record ? record.value : record;
  return typeof value === "object" && value !== null ? value : {};
}

const isPlan = (text: unknown): text is string => typeof text === "string" && text !== "";

const nameOf = (name: unknown): string => (typeof name === "string" ? usableBase(name.slice(0, MAX_NAME)) : "");

function rawTimeOf(time: unknown): unknown {
  return typeof time === "number" || typeof time === "boolean" || (typeof time === "string" && time.length <= MAX_TIME) ? time : undefined;
}

/** The time, unless it isn't one, is before 2020 or more than a day ahead. */
function timeOf(time: unknown, now: number): number | undefined {
  return typeof time === "number" && time >= FIRST_TIME && time <= now + DAY ? time : undefined;
}

const tagOf = (value: unknown): string => Object.prototype.toString.call(value);

const numberOf = (value: number): string => (Object.is(value, -0) ? "-0" : String(value));

/** What a bounded walk found: `json` says that JSON tells the record whole, within its bounds. */
interface Found {
  readonly digest: string | undefined;
  readonly json: boolean;
}

/**
 * Walks a record and builds no text of it. An object met again is told by its number and not walked again, so the work
 * is bounded by what is stored once, and by the budget. There is no digest of a record that is larger or deeper than the
 * bounds, or has a value the walk can't see into, such as a Map, a Blob or a Date. JSON tells none of these whole, nor a
 * value it changes, such as NaN, undefined, a list's hole or an object met again.
 */
function walk(record: unknown): Found {
  let left = MAX_JSON;
  let json = true;
  let state = "";
  const add = (token: string): void => {
    state = hash(state + token);
  };
  const addText = (text: string): void => add(`"${text.length}:${hash(text)}`);
  /** Whether what costs this is within the bounds. */
  const pay = (cost: number): boolean => (left -= cost) >= 0;
  const seen = new Map<object, number>();
  /** Whether the value could be walked whole; `paid`: a list paid for it. */
  const visit = (value: unknown, depth: number, paid: boolean): boolean => {
    if (!paid && !pay(VALUE_COST)) return false;
    switch (typeof value) {
      case "string":
        if (!pay(ESCAPED * value.length)) return false;
        addText(value);
        return true;
      case "number":
        json &&= Number.isFinite(value) && !Object.is(value, -0);
        add(`n${numberOf(value)}`);
        return true;
      case "boolean":
        add(String(value));
        return true;
      case "undefined":
        json = false;
        add("undefined");
        return true;
      case "object":
        break;
      default:
        return false;
    }
    if (value === null) {
      add("null");
      return true;
    }
    const met = seen.get(value);
    if (met !== undefined) {
      json = false;
      add(`@${met}`);
      return true;
    }
    seen.set(value, seen.size);
    const tag = tagOf(value);
    const isList = tag === "[object Array]";
    if (depth === MAX_DEPTH || (!isList && tag !== "[object Object]")) return false;
    const { length } = value as unknown[];
    // With its holes, and before the keys are asked for.
    if (isList && !pay(length * VALUE_COST)) return false;
    const keys = Object.keys(value);
    add(isList ? `[${length},${keys.length}` : `{${keys.length}`);
    if (isList && keys.length !== length) json = false;
    let index = 0;
    for (const key of keys) {
      const isElement = isList && String(Number(key) >>> 0) === key && Number(key) < length;
      if (isElement && key === String(index)) index += 1;
      else {
        json &&= !isList;
        if (!pay(ESCAPED * key.length)) return false;
        addText(key);
      }
      if (!visit((value as Record<string, unknown>)[key], depth + 1, isElement)) return false;
    }
    return true;
  };
  const whole = visit(record, 0, false);
  return { digest: whole ? state : undefined, json: whole && json };
}

/** A hash of the outermost values of a record, an object met again by its number, and the start of its texts. */
function summaryOf(record: unknown): string {
  let state = "";
  const add = (token: string): void => {
    state = hash(state + token);
  };
  const seen = new Map<object, number>();
  const addText = (text: string): void => add(`"${text.length}:${hash(text.slice(0, SUMMARY.characters))}`);
  const visit = (value: unknown, depth: number): void => {
    add(tagOf(value));
    if (typeof value === "string") addText(value);
    else if (typeof value === "number") add(numberOf(value));
    else if (typeof value === "boolean") add(String(value));
    if (typeof value !== "object" || value === null) return;
    const met = seen.get(value);
    if (met !== undefined) {
      add(`@${met}`);
      return;
    }
    if (depth === SUMMARY.depth) return;
    seen.set(value, seen.size);
    const isList = tagOf(value) === "[object Array]";
    if (!isList && tagOf(value) !== "[object Object]") return;
    if (isList) {
      const list = value as unknown[];
      add(String(list.length));
      for (let i = 0; i < Math.min(list.length, SUMMARY.values); i += 1) visit(list[i], depth + 1);
      return;
    }
    const keys = Object.keys(value);
    add(String(keys.length));
    for (const key of keys.slice(0, SUMMARY.values)) {
      addText(key);
      visit((value as Record<string, unknown>)[key], depth + 1);
    }
  };
  visit(record, 0);
  return state;
}

/** The digest of a copy, or of another record what `found` says, else its summary. */
function digestOf(copy: CopyRecord | "newer" | "damaged", record: unknown, found: () => Found): string {
  if (typeof copy !== "object") {
    const { digest } = found();
    return digest === undefined ? `summary:${summaryOf(record)}` : `record:${digest}`;
  }
  const { id, revision, fingerprint, neverSaved, downloaded, changed, time, text } = copy;
  return `copy:${hash(JSON.stringify([id, revision, fingerprint ?? null, neverSaved, downloaded, changed, time, text.length, hash(text)]))}`;
}

function kindOf(copy: CopyRecord | "newer" | "damaged"): CopyKind {
  if (typeof copy !== "object") return copy;
  return isDownload(copy) ? "downloaded" : "unsaved";
}

/** The row of a stored record. Never throws. */
export function rowOf(copyId: string, record: unknown, now: number): CopyRow {
  const copy = readCopy(record);
  const fields = fieldsOf(record);
  const row = { copyId, name: nameOf(fields.name), time: timeOf(fields.time, now), rawTime: rawTimeOf(fields.time) };
  if (typeof copy !== "object") {
    const found = walk(record);
    const digest = digestOf(copy, record, () => found);
    return { ...row, kind: copy, neverSaved: false, baseDownloaded: false, digest, exportable: isPlan(fields.text) || found.json };
  }
  const { id, revision, fingerprint, neverSaved, downloaded } = copy;
  return {
    ...row,
    kind: kindOf(copy),
    id,
    revision,
    ...(fingerprint === undefined ? {} : { fingerprint }),
    neverSaved,
    baseDownloaded: downloaded,
    digest: digestOf(copy, record, () => walk(record)),
    exportable: true,
  };
}

/** Whether the stored record still has the content of the row: the row's digest. */
export function isRow(row: CopyRow, record: unknown): boolean {
  return record !== undefined && digestOf(readCopy(record), record, () => walk(record)) === row.digest;
}

/** The newest first, those without a time last, and else by key. */
export function sortRows(rows: readonly CopyRow[]): readonly CopyRow[] {
  const time = (row: CopyRow): number => row.time ?? 0;
  return [...rows].sort((a, b) => time(b) - time(a) || (a.copyId < b.copyId ? -1 : 1));
}

/**
 * A record as a file: the plan's text as it is, else the whole record as JSON. `unnamed` is the file's base name for a
 * record without a readable name. undefined: the record can't be told as text. Never throws.
 */
export function exportOf(record: unknown, unnamed: string): { readonly name: string; readonly text: string } | undefined {
  const { name, text } = fieldsOf(record);
  const base = nameOf(name);
  if (!isPlan(text) && !walk(record).json) return undefined;
  return { name: `${safeBase(base === "" ? unnamed : `restlos-${base}`)}${isPlan(text) ? ".urlaub.json" : ".json"}`, text: isPlan(text) ? text : JSON.stringify(record) };
}
