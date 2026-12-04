// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { LIMITS } from "./limits";
import { isId, isoDay } from "./read-contract";
import { Report, isPrototypeKey, isRecord, type ReportEntry, type ReportSubject } from "./report";
import { readText } from "./text";

/** What a list entry is named by: a rule by `id` and `label`, a source or template by `id` and `name`, a source entry by `date` and `name`, the rest by `date`. */
type Kind = "rule" | "named" | "entry" | "dated";

const KINDS: Readonly<Record<string, Kind>> = {
  "contract.rules": "rule",
  sources: "named",
  templates: "named",
  "plan.days": "dated",
  "plan.overrides": "dated",
  "plan.notes": "dated",
};

/** A text path in a list entry, and in a source entry; the match ends where the entry's index does. */
const LIST_ENTRY = /^(contract\.rules|sources|templates|plan\.days|plan\.overrides|plan\.notes)\[(\d+)\](?=$|[.[])/;
const SOURCE_ENTRY = /^sources\[(\d+)\]\.entries\[(\d+)\](?=$|[.[])/;
const REFERENCES = "contract.references.";

/** The own value at `key`, or undefined when `value` isn't an object or has no such key of its own. */
const own = (value: unknown, key: string): unknown => (isRecord(value) && Object.hasOwn(value, key) ? value[key] : undefined);
const item = (list: unknown, index: string): unknown => (Array.isArray(list) ? (list as unknown[])[Number(index)] : undefined);

const validId = (value: unknown): string | undefined => (isId(value) && !isPrototypeKey(value) ? value : undefined);
const validName = (value: unknown) => readText(value, "", LIMITS.shortText, new Report(), "");
const validDate = (value: unknown): string | undefined => (typeof value === "string" && isoDay(value) !== undefined ? value : undefined);

/** The subject of the raw list entry `value`: its values that are valid themselves, or undefined when none is. */
function subjectOf(kind: Kind, value: unknown): ReportSubject | undefined {
  if (!isRecord(value)) return undefined;
  const id = kind === "rule" || kind === "named" ? validId(value["id"]) : undefined;
  const name = kind === "rule" ? validName(value["label"]) : kind === "dated" ? undefined : validName(value["name"]);
  const date = kind === "entry" || kind === "dated" ? validDate(value["date"]) : undefined;
  if (id === undefined && name === undefined && date === undefined) return undefined;
  return { ...(id !== undefined ? { id } : {}), ...(name !== undefined ? { name } : {}), ...(date !== undefined ? { date } : {}) };
}

/** The raw list of `json` at `list`, a path such as "contract.rules". */
function rawList(json: unknown, list: string): unknown {
  let value = json;
  for (const key of list.split(".")) value = own(value, key);
  return value;
}

/**
 * The report with a `subject` on each entry whose text path lies in a list entry or a reference of `json`, the
 * file as parsed: what someone recognizes the part by, which is all that is left of a dropped one. An entry
 * whose part has no valid value keeps no `subject` key; other entries are returned as they are. Linear in the
 * report: one prefix match per entry, each list entry looked up once.
 */
export function withSubjects(json: unknown, entries: readonly ReportEntry[]): ReportEntry[] {
  const cache = new Map<string, ReportSubject | undefined>();
  let referenceKeys: string[] | undefined;

  const subjectAt = (path: string): ReportSubject | undefined => {
    // Text paths are ambiguous (`child` writes keys unescaped): an unknown key containing `[` or `.` can take the
    // subject of the part its path looks like.
    const inSource = SOURCE_ENTRY.exec(path);
    const match = inSource ?? LIST_ENTRY.exec(path);
    if (match !== null) {
      const prefix = match[0];
      if (cache.has(prefix)) return cache.get(prefix);
      const subject =
        inSource !== null
          ? subjectOf("entry", item(own(item(own(json, "sources"), inSource[1] ?? ""), "entries"), inSource[2] ?? ""))
          : subjectOf(KINDS[match[1] ?? ""] ?? "dated", item(rawList(json, match[1] ?? ""), match[2] ?? ""));
      cache.set(prefix, subject);
      return subject;
    }
    if (!path.startsWith(REFERENCES)) return undefined;
    // Keys may contain dots, so the longest key that matches up to the end or a dot is the reference.
    if (referenceKeys === undefined) {
      const references = own(own(json, "contract"), "references");
      referenceKeys = (isRecord(references) ? Object.keys(references) : [])
        .filter((key) => validId(key) !== undefined)
        .sort((a, b) => b.length - a.length);
    }
    const rest = path.slice(REFERENCES.length);
    const key = referenceKeys.find((candidate) => rest === candidate || rest.startsWith(`${candidate}.`));
    return key === undefined ? undefined : { id: key };
  };

  return entries.map((entry) => {
    const subject = subjectAt(entry.path);
    return subject === undefined ? entry : { ...entry, subject };
  });
}
