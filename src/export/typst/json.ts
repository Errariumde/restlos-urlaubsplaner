// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The JSON of the Typst export (docs/dev/en/reference/typst-export.md, "Text safety"): the ASCII-only JSON of the single
// file's raw block, its check, and well-formed strings, which Typst's JSON reader needs.

import { wellFormed } from "../text";

/** A UTF-16 code unit outside 0x20–0x7E, or a backtick. */
const NOT_RAW = /[^\x20-\x5f\x61-\x7e]/;
const ALL_NOT_RAW = new RegExp(NOT_RAW.source, "g");

/**
 * Compact JSON of `value` with every UTF-16 code unit outside 0x20–0x7E, and every backtick, written as `\uXXXX` in
 * lowercase hex: valid JSON of the same value, with only printable ASCII, no backtick and no line break.
 * Throws for a value JSON can't hold.
 */
export function asciiJson(value: unknown): string {
  const text = JSON.stringify(value) as string | undefined;
  if (text === undefined) throw new Error("The value has no JSON");
  return text.replace(ALL_NOT_RAW, (unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

/** Throws unless `text` holds only 0x20–0x7E and no backtick, so it can't close a raw block. */
export function checkRawJson(text: string): void {
  if (NOT_RAW.test(text)) throw new Error("The JSON of the raw block holds a character outside printable ASCII or a backtick");
}

/** `value` with U+FFFD for each lone surrogate in its strings and keys, at any depth. */
export function wellFormedStrings(value: unknown): unknown {
  if (typeof value === "string") return wellFormed(value);
  if (Array.isArray(value)) return value.map(wellFormedStrings);
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [wellFormed(key), wellFormedStrings(item)]));
  }
  return value;
}
