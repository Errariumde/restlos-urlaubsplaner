// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The rule sets from restlos: the build's JSON data block `[{ key, file }]` of the example rule sets the page
// carries, read on first use and kept. The guard checks only what the New dialog's list shows; the worker's
// reader checks the whole file when it is opened.

import { dayFromIso, type DayNumber } from "../../../engine/days.ts";
import type { Text } from "../../../engine/file/types.ts";
import { textIn } from "../new-bases.ts";

/** The tests in Node are type-checked without the DOM types. */
const { console } = globalThis as unknown as { readonly console: { error(...data: unknown[]): void } };

/** The page's document, looked up when it is used; the tests in Node are type-checked without the DOM types. */
function pageDocument(): { getElementById(id: string): { readonly textContent: string | null } | null } {
  return (globalThis as unknown as { readonly document: ReturnType<typeof pageDocument> }).document;
}

/** The id of the data block, `RULE_SETS_BLOCK_ID` in scripts/build/vite-restlos.ts. */
export const RULE_SETS_BLOCK_ID = "rule-sets";

export interface BundledReference {
  readonly title: Text;
  readonly version: Text;
  readonly url: string;
  readonly checked: DayNumber;
}

export interface BundledRuleSet {
  readonly key: string;
  /** `<key>.regeln.json`. */
  readonly fileName: string;
  /** The rule set as JSON text, to open like a file. */
  readonly text: string;
  readonly name: Text;
  readonly description: Text;
  readonly references: readonly BundledReference[];
  /** The contract's `region.state`, if it has one. */
  readonly state: string | undefined;
  /** The oldest of the references' `checked` days. */
  readonly checked: DayNumber;
}

/**
 * Logs the message as text first, so that every browser's console shows it (Firefox reports a logged `Error`
 * alone as the text "Error"), and an error with it, its stack and its cause, after it.
 */
function logError(message: string, cause?: unknown): void {
  console.error(message, new Error(message, { cause }));
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A string, or a non-empty map from language code to string. */
function isText(value: unknown): value is Text {
  if (typeof value === "string") return true;
  if (!isRecord(value)) return false;
  const texts = Object.values(value);
  return texts.length > 0 && texts.every((text) => typeof text === "string");
}

/** The ISO date's day number, or undefined when it isn't a valid ISO date. */
function dayOf(value: unknown): DayNumber | undefined {
  if (typeof value !== "string") return undefined;
  try {
    return dayFromIso(value);
  } catch {
    return undefined;
  }
}

function referenceOf(value: unknown): BundledReference | undefined {
  if (!isRecord(value)) return undefined;
  const { title, version, url } = value;
  const checked = dayOf(value["checked"]);
  if (!isText(title) || !isText(version) || typeof url !== "string" || !url.startsWith("https://") || checked === undefined) return undefined;
  return { title, version, url, checked };
}

/** The entry as the list shows it, or undefined when a part the list shows is missing or invalid. */
function entryOf(value: unknown): BundledRuleSet | undefined {
  if (!isRecord(value)) return undefined;
  const { key, file } = value;
  if (typeof key !== "string" || key === "" || !isRecord(file)) return undefined;
  const contract = file["contract"];
  if (!isRecord(contract)) return undefined;
  const { name, description } = contract;
  if (!isText(name) || !isText(description)) return undefined;
  const region = contract["region"];
  const state = isRecord(region) ? region["state"] : undefined;
  if (state !== undefined && typeof state !== "string") return undefined;
  const rawReferences = contract["references"];
  if (!isRecord(rawReferences)) return undefined;
  const references: BundledReference[] = [];
  for (const raw of Object.values(rawReferences)) {
    const reference = referenceOf(raw);
    if (reference === undefined) return undefined;
    references.push(reference);
  }
  if (references.length === 0) return undefined;
  return {
    key,
    fileName: `${key}.regeln.json`,
    text: JSON.stringify(file),
    name,
    description,
    references,
    state,
    checked: Math.min(...references.map((reference) => reference.checked)),
  };
}

/** The entries of the block's value the list can show; every other entry and a value that isn't a list are logged. */
export function readBundled(json: unknown): readonly BundledRuleSet[] {
  if (!Array.isArray(json)) {
    logError(`The #${RULE_SETS_BLOCK_ID} data block isn't a JSON array.`);
    return [];
  }
  const list: BundledRuleSet[] = [];
  json.forEach((value: unknown, index) => {
    const entry = entryOf(value);
    if (entry === undefined) logError(`The #${RULE_SETS_BLOCK_ID} data block's entry ${String(index)} isn't a rule set the list can show.`);
    else list.push(entry);
  });
  return list;
}

/** The block's rule sets, or [] with one logged error when the block is missing or isn't valid JSON. */
function read(): readonly BundledRuleSet[] {
  const text = pageDocument().getElementById(RULE_SETS_BLOCK_ID)?.textContent;
  if (!text) {
    logError(`The page has no #${RULE_SETS_BLOCK_ID} data block.`);
    return [];
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    logError(`The #${RULE_SETS_BLOCK_ID} data block isn't valid JSON.`, error);
    return [];
  }
  return readBundled(json);
}

let kept: readonly BundledRuleSet[] | undefined;

/** The rule sets from restlos, parsed from the page's block on the first call and kept, also when it gives []. */
export function bundledRuleSets(): readonly BundledRuleSet[] {
  kept ??= read();
  return kept;
}

/** The list sorted by the rule sets' names in `locale`. */
export function sortedBundled(list: readonly BundledRuleSet[], locale: "de" | "en"): readonly BundledRuleSet[] {
  const collator = new Intl.Collator(locale);
  return [...list].sort((a, b) => collator.compare(textIn(a.name, locale) ?? "", textIn(b.name, locale) ?? ""));
}
