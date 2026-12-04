// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { PlanPeriod } from "../../engine/counting/types.ts";

/** The longest base of a file name, in code points. */
const MAX_BASE = 100;

/**
 * The longest base of a file name, in UTF-8 bytes: ext4 takes 255 bytes per name, and `.revN.urlaub.json` adds
 * about 17.
 */
const MAX_BASE_BYTES = 200;

/** The base used when nothing usable is left. */
const FALLBACK = "restlos";

const DEVICE_NAME = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

const trimEdges = (s: string): string => s.replace(/^[. -]+|[. -]+$/gu, "");

/** The bytes of a code point in UTF-8. */
const utf8Bytes = (codePoint: number): number => (codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4);

/** The leading code points of `text`, at most `max` of them and at most `maxBytes` UTF-8 bytes. */
function leading(text: string, max: number, maxBytes: number): string {
  let bytes = 0;
  let end = 0;
  let points = 0;
  for (const char of text) {
    bytes += utf8Bytes(char.codePointAt(0) ?? 0);
    if (points === max || bytes > maxBytes) break;
    points += 1;
    end += char.length;
  }
  return text.slice(0, end);
}

/**
 * Reduces a text to a base name that every file system takes: NFC, letters, marks, decimal digits,
 * space, `-`, `_`, `.`, `(` and `)` kept, anything else a `-` together with the marks and format
 * characters that follow it, such as an emoji's variation selector; marks without a letter or digit
 * before them dropped; runs of spaces and of `-` collapsed;
 * edges of dots, spaces and `-` cut; at most 100 code points and 200 UTF-8 bytes, cut at whole code
 * points, with the edges cut again; "" when nothing is left; and a Windows device name gets
 * `_` appended.
 */
export function usableBase(raw: string): string {
  const kept = raw
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{Nd} \-_.()][\p{M}\p{Cf}]*/gu, "-")
    .replace(/(^|[ \-_.()])\p{M}+/gu, "$1");
  let base = trimEdges(kept.replace(/ {2,}/gu, " ").replace(/-{2,}/gu, "-"));
  base = trimEdges(leading(base, MAX_BASE, MAX_BASE_BYTES));
  if (base === "") return "";
  const dot = base.indexOf(".");
  const head = dot < 0 ? base : base.slice(0, dot);
  if (DEVICE_NAME.test(head)) base = head + "_" + (dot < 0 ? "" : base.slice(dot));
  return base;
}

/** `usableBase`, or `restlos` when nothing is left. */
export function safeBase(raw: string): string {
  const base = usableBase(raw);
  return base === "" ? FALLBACK : base;
}

/** The calendar years of the period in a name, with `dash` between two: "2027", "2027-2028". */
export const fileYears = ({ from, to }: PlanPeriod, dash: string): string => (from.year === to.year ? String(from.year) : `${String(from.year)}${dash}${String(to.year)}`);

/**
 * The safe base of an opened or saved file's name, without `.json`, a browser's copy suffix such
 * as `(1)`, the kind (`.urlaub` or `.regeln`) and a trailing `.revN`.
 */
export function baseName(fileName: string): string {
  const stripped = fileName
    .replace(/\.json$/iu, "")
    .replace(/\s*\(\d+\)$/u, "")
    .replace(/\.(?:urlaub|regeln)$/iu, "")
    .replace(/\.rev\d+$/iu, "");
  return safeBase(stripped);
}

/** The name of a saved plan file, `Base.revN.urlaub.json`, or of a saved rule set, `Base.revN.regeln.json`. */
export function saveName(fileName: string, revision: number, kind: "plan" | "ruleSet" = "plan"): string {
  return `${baseName(fileName)}.rev${revision}.${kind === "ruleSet" ? "regeln" : "urlaub"}.json`;
}

/** The suggested name of a plan file saved as new: `ContractName_Year.urlaub.json`. */
export function saveAsName(contractName: string | undefined, year: number): string {
  return `${safeBase(contractName ?? "")}_${year}.urlaub.json`;
}

/** The suggested name of a rule set saved from a plan: `ContractName.regeln.json`. */
export function ruleSetName(contractName: string | undefined): string {
  return `${safeBase(contractName ?? "")}.regeln.json`;
}
