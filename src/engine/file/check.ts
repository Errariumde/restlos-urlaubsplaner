// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { dayRuleWarningsMemo, type RuleWarningCode } from "../counting/warnings";
import { textPath, type Positions } from "./positions";
import type { AnyFile } from "./types";

export type CheckCode = RuleWarningCode;

export interface CheckEntry {
  readonly code: CheckCode;
  /** "contract.rules[i]" or "sources[i].entries[j]": positions in the text that was read. */
  readonly path: string;
}

/** Called with (0, total) before the first rule, then after each rule; the last call is (total, total). */
export type CheckProgress = (done: number, total: number) => void;

/** The N of "rule n of N": day rules plus match entries of all sources. */
export function checkCount(file: AnyFile): number {
  let count = file.contract.rules.length;
  for (const source of file.sources) {
    for (const entry of source.entries) if ("match" in entry) count++;
  }
  return count;
}

/**
 * The check in steps: one step per contract rule, then one per match entry of each source in loaded order.
 * Each step yields the hints of its rule or entry, possibly none; `checkCount(file)` steps in all.
 * A caller that stops taking steps stops the check.
 */
export function* checkSteps(file: AnyFile, positions: Positions): Generator<readonly CheckEntry[], void, undefined> {
  const warnings = dayRuleWarningsMemo(); // rules and entries with the same match and validity are checked once
  const rules = file.contract.rules;
  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    if (rule === undefined) continue;
    const found = warnings(rule);
    if (found.length === 0) {
      yield NO_HINTS;
      continue;
    }
    const path = textPath(positions, `contract.rules[${String(i)}]`);
    yield found.map((warning) => ({ code: warning.code, path }));
  }
  const sources = file.sources;
  for (let i = 0; i < sources.length; i++) {
    const source = sources[i];
    if (source === undefined) continue;
    const entries = source.entries;
    for (let j = 0; j < entries.length; j++) {
      const entry = entries[j];
      if (entry === undefined || !("match" in entry)) continue;
      const rule = {
        id: source.id,
        match: entry.match,
        ...(entry.validFrom !== undefined ? { validFrom: entry.validFrom } : {}),
        ...(entry.validUntil !== undefined ? { validUntil: entry.validUntil } : {}),
        requiredAtMost: 0,
      };
      const found = warnings(rule);
      if (found.length === 0) {
        yield NO_HINTS;
        continue;
      }
      const path = textPath(positions, `sources[${String(i)}].entries[${String(j)}]`);
      yield found.map((warning) => ({ code: warning.code, path }));
    }
  }
}

const NO_HINTS: readonly CheckEntry[] = Object.freeze([]);

/** Hints for a loaded file: contract rules in order, then each source's match entries in loaded order. Runs on `checkSteps`. */
export function checkRules(file: AnyFile, positions: Positions, onProgress?: CheckProgress): CheckEntry[] {
  const total = checkCount(file);
  const entries: CheckEntry[] = [];
  let done = 0;
  onProgress?.(0, total);
  for (const step of checkSteps(file, positions)) {
    for (const entry of step) entries.push(entry);
    onProgress?.(++done, total);
  }
  return entries;
}
