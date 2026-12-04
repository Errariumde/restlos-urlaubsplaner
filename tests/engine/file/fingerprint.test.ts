// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readdirSync, readFileSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FINGERPRINT_FORMAT, fingerprint } from "../../../src/engine/file/fingerprint";
import { LIMITS } from "../../../src/engine/file/limits";
import { readFile } from "../../../src/engine/file/read";
import type { PlanFile } from "../../../src/engine/file/types";
import { writeFile } from "../../../src/engine/file/write";
import { planFileModel } from "./arbitraries";
import { BAVARIA_CONTRACT, planFile } from "./helpers";

function read(text: string): PlanFile {
  const result = readFile(text);
  if (!result.ok || result.file.kind !== "plan") throw new Error("Not read as a plan file");
  return result.file;
}

const rule = (requiredAtMost: string) => ({ id: "eve", match: { type: "fixed", month: 12, day: 24 }, requiredAtMost });
const source = (date: string) => ({ id: "club", name: "Club", type: "info", color: { slot: "accent-1" }, visible: true, entries: [{ date }] });
const note = (text: string) => ({ date: "2027-06-15", text });

/** A plan text with one leave day, note, rule and source entry; the arguments replace single parts. */
const text = (plan: Record<string, unknown> = {}, overrides: Record<string, unknown> = {}): string =>
  planFile(
    { days: [{ date: "2027-06-14", take: "1/2", part: "end" }], notes: [note("Pack 😀")], ...plan },
    { contract: { ...BAVARIA_CONTRACT, name: "Müller", rules: [rule("1/2")] }, sources: [source("2027-05-03")], ...overrides },
  );

/** The examples: every plan file below `examples/`. */
const EXAMPLES = ["examples/minimal", "examples/plans"].flatMap((dir) =>
  readdirSync(dir)
    .filter((name) => name.endsWith(".urlaub.json"))
    .map((name) => `${dir}/${name}`),
);

const PINNED_EXAMPLES: Readonly<Record<string, string>> = {
  "examples/minimal/minimal.urlaub.json": "1:4670ad04e0613d77",
  "examples/plans/beispiel-gmbh-2027.urlaub.json": "1:be80699c73933d69",
  "examples/plans/muster-ag-2027.urlaub.json": "1:7019e30f6d82185e",
  "examples/plans/muster-ag-2028.urlaub.json": "1:fc2c2187ec8c0c6d",
};

const words = (de: string, en: string) => ({ de, en });
const on = (id: string, match: object, effect: object) => ({ id, match, ...effect });
const calendar = (id: string, type: string, entries: object[], more: object = {}) => ({ id, name: id, type, color: { slot: "accent-1" }, entries, ...more });

/**
 * A plan text with every key, every match type and every source type, with values the writer changes: decimal
 * weights, left-out defaults, and lists and keys in another order than the written one.
 */
const EVERY_PART = JSON.stringify({
  plan: {
    notes: [{ text: "Zeile 1\nZeile 2 😀", date: "2027-08-02" }, { date: "2027-03-02", text: "Pack" }],
    overrides: [{ date: "2027-03-11", required: "0" }, { required: "0.5", part: "start", date: "2027-03-10" }],
    days: [
      { date: "2027-07-06", take: "0.25", part: "end" },
      { take: "3/4", part: "start", date: "2027-07-05" },
      { date: "2027-05-07", take: "1" },
    ],
    allowance: "30.5",
    range: { to: "2028-01", from: "2027-01" },
  },
  theme: { light: { accent: "#123456", list: [1, 0.5, true, null] }, dark: {} },
  templates: [
    {
      id: "request",
      origin: "rules",
      name: words("Antrag", "Request"),
      api: 2,
      typst: ">=0.13",
      typ: "= Request\n",
      images: [
        { name: "logo.png", type: "image/png", data: "iVBORw0KGgo=" },
        { name: "logo.jpg", type: "image/jpeg", data: "/9j/4AAQ" },
        { name: "logo.svg", type: "image/svg+xml", data: "PHN2Zy8+" },
      ],
    },
    { id: "bare", name: "Bare", api: 1, typst: "0.13", typ: "" },
  ],
  sources: [
    calendar(
      "holidays",
      "holiday",
      [
        { match: { type: "fixed", month: 11, day: 11 }, name: "St. Martin", required: "1/2", part: "start", validFrom: 2026, validUntil: 2030, except: ["2028-11-11", "2026-11-11"] },
        { date: "2027-02-15" },
        { date: "2027-02-08", required: "0.5" },
      ],
      { origin: "rules", visible: false, name: words("Firma", "Company") },
    ),
    calendar("closure", "paidClosure", [{ date: "2027-12-24", name: words("Schließung", "Closure") }], { color: { rgb: "#1A7F37" } }),
    calendar("mandatory", "mandatory", [{ date: "2027-12-28" }, { date: "2027-12-27", take: "1/2" }, { date: "2027-12-29", take: "1/4", part: "start" }]),
    calendar("school", "info", [{ match: { type: "range", from: { type: "fixed", month: 8, day: 2 }, days: 40 } }]),
    calendar("kita", "needed", [
      { date: "2027-10-15" },
      { match: { type: "range", from: { type: "fixed", month: 9, day: 1 }, to: { type: "fixed", month: 8, day: 31 }, weekdays: ["thu", "tue"] }, take: "1/2", part: "end" },
    ]),
    calendar(
      "partner",
      "otherPlan",
      [
        { date: "2027-09-10", from: "1/2", to: "1", kind: "mandatory" },
        { date: "2027-09-10", name: "Hochzeit", from: "0", to: "1/4", kind: "leave" },
      ],
      { plan: { id: "partner-plan", name: words("Plan B", "Plan B"), revision: 7 } },
    ),
  ],
  contract: {
    rules: [
      on("fixed", { type: "fixed", month: 12, day: 24 }, { requiredAtMost: "0.5", part: "start", origin: "rules", label: words("Heiligabend", "Christmas Eve"), note: words("Frei", "Off"), validFrom: 2020, validUntil: 2030, references: ["second", "first"] }),
      on("drop", { type: "fixed", month: 2, day: 29, nonLeap: "drop" }, { requiredAtMost: "0" }),
      on("feb28", { type: "fixed", month: 2, day: 29, nonLeap: "feb28" }, { requiredAtMost: "1/4" }),
      on("mar1", { type: "fixed", month: 2, day: 29, nonLeap: "mar1" }, { requiredAtMost: "3/4" }),
      on("easter", { type: "easter", offset: -2 }, { requiredExactly: "1/2" }),
      on("orthodox", { type: "orthodoxEaster", offset: 1 }, { requiredExactly: "1" }),
      on("before", { type: "weekdayRelative", weekday: "wed", relation: "before", month: 11, day: 23 }, { mandatory: "1/2" }),
      on("onOrBefore", { type: "weekdayRelative", weekday: "mon", relation: "onOrBefore", month: 5, day: 24 }, { mandatory: "1" }),
      on("after", { type: "weekdayRelative", weekday: "tue", relation: "after", month: 3, day: 2 }, { mandatory: "1/4" }),
      on("onOrAfter", { type: "weekdayRelative", weekday: "fri", relation: "onOrAfter", month: 4, day: 7 }, { mandatory: "3/4", part: "start" }),
      on("second", { type: "nthWeekday", month: 5, weekday: "sun", n: 2 }, { requiredAtMost: "0" }),
      on("last", { type: "nthWeekday", month: 10, weekday: "thu", n: -1 }, { requiredAtMost: "1/2" }),
      on("once", { type: "once", date: "2027-06-04" }, { requiredAtMost: "0" }),
      on("to", { type: "range", from: { type: "easter", offset: 3 }, to: { type: "once", date: "2027-04-09" }, weekdays: ["fri", "mon"] }, { requiredAtMost: "1/2" }),
      on("days", { type: "range", from: { type: "fixed", month: 12, day: 27 }, days: 5 }, { mandatory: "1" }),
    ],
    week: [
      { from: "2020-01-01", required: { sun: "0", sat: "0", fri: "0.5", thu: "1", wed: "1", tue: "1", mon: "1" } },
      { from: "2027-09-01", required: { mon: "1", tue: "1/2", wed: "1", thu: "1", fri: "1", sat: "0", sun: "0" } },
    ],
    minUnit: "0.25",
    region: { options: { augsburg: false, assumption: true }, state: "BY", country: "DE" },
    references: {
      second: { checked: "2027-01-04", url: "https://example.org/b", version: words("Stand 2", "Version 2"), title: words("Vertrag", "Agreement") },
      first: { title: "Gesetz", version: "2020", url: "https://example.org/a", checked: "2026-12-01" },
    },
    description: words("Beschreibung", "Description"),
    name: { fr: "Contrat", de: "Vertrag", en: "Contract" },
  },
  ruleSet: { revision: 2, name: words("Regeln", "Rules"), id: "rules" },
  revision: 3,
  id: "every-part",
  kind: "plan",
  schema: "restlos/1",
});

/** The same JSON value with the keys of its objects in reverse. */
function reversed(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reversed);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, reversed(item)]).reverse());
}

describe("fingerprint", () => {
  const base = read(text());

  it("is the format and 16 hexadecimal digits", () => {
    expect(FINGERPRINT_FORMAT).toBe(1);
    expect(fingerprint(base)).toMatch(/^1:[0-9a-f]{16}$/);
  });

  // Records keep fingerprints between versions. A change of one of these values needs a new FINGERPRINT_FORMAT: the
  // hash, what `writeFile` writes, or what the reader makes of the same text changed.
  it.each<readonly [string, string, string | undefined]>([
    ["the base text", text(), "1:0338618abc127e94"],
    ["every part of a plan file", EVERY_PART, "1:99587a2a9716023c"],
    ...EXAMPLES.map((path) => [path, readFileSync(path, "utf8"), PINNED_EXAMPLES[path]] as const),
  ])("has a pinned value for %s", (_what, written, pinned) => {
    expect(fingerprint(read(written))).toBe(pinned);
  });

  it("the text with every part reads with an empty report", () => {
    expect(readFile(EVERY_PART).report).toEqual([]);
  });

  it("leaves the revision out", () => {
    expect(fingerprint({ ...base, revision: 7 })).toBe(fingerprint(base));
    expect(fingerprint({ ...base, revision: Number.MAX_SAFE_INTEGER })).toBe(fingerprint(base));
  });

  it.each([
    ["a leave day's date", text({ days: [{ date: "2027-06-15", take: "1/2", part: "end" }] })],
    ["a leave day's amount", text({ days: [{ date: "2027-06-14", take: "1" }] })],
    ["a leave day's part", text({ days: [{ date: "2027-06-14", take: "1/2", part: "start" }] })],
    ["a note", text({ notes: [note("Pack")] })],
    // U+1F600 and U+1F601 differ only in their second UTF-16 unit, U+1F600 and U+1FA00 only in their first.
    ["a note's second unit of a character outside the BMP", text({ notes: [note("Pack 😁")] })],
    ["a note's first unit of a character outside the BMP", text({ notes: [note("Pack \u{1FA00}")] })],
    ["a rule", text({}, { contract: { ...BAVARIA_CONTRACT, name: "Müller", rules: [rule("0")] } })],
    ["a source's entry", text({}, { sources: [source("2027-05-04")] })],
    ["the name", text({}, { contract: { ...BAVARIA_CONTRACT, name: "Muller", rules: [rule("1/2")] } })],
    ["the id", text({}, { id: "other-plan" })],
  ])("differs for %s, in both halves", (_what, changed) => {
    const [a, b] = [fingerprint(base), fingerprint(read(changed))];
    expect(b.slice(2, 10)).not.toBe(a.slice(2, 10));
    expect(b.slice(10)).not.toBe(a.slice(10));
  });

  it("ignores whitespace and the key order of objects with fixed keys", () => {
    const json = JSON.parse(text()) as unknown;
    expect(fingerprint(read(JSON.stringify(json, null, 7)))).toBe(fingerprint(base));
    expect(fingerprint(read(JSON.stringify(reversed(json))))).toBe(fingerprint(base));
  });

  // `textFor` falls back to the first language, so the order is content, and the file writes it as it is.
  it("differs for another order of the languages of a text", () => {
    const named = (name: object) => fingerprint(read(text({}, { contract: { ...BAVARIA_CONTRACT, name } })));
    expect(named({ fr: "Contrat", it: "Contratto" })).not.toBe(named({ it: "Contratto", fr: "Contrat" }));
  });

  it("finds the example plans", () => expect(EXAMPLES).toHaveLength(4));

  it.each(EXAMPLES)("%s has the same fingerprint written and read again", (path) => {
    const file = read(readFileSync(path, "utf8"));
    expect(fingerprint(read(writeFile(file)))).toBe(fingerprint(file));
  });

  it("is that of the indented text, also for a file that is written compact", () => {
    const large = read(text({ notes: [note("x")] }));
    const file = { ...large, contract: { ...large.contract, name: "x".repeat(LIMITS.fileBytes) } };
    expect(fingerprint(file)).toBe("1:6059adcc96b8ffaa");
    expect(writeFile(file).startsWith('{"schema"')).toBe(true);
  });

  it("is the same for any file written and read again", () => {
    fc.assert(
      fc.property(planFileModel, (file) => {
        expect(fingerprint(read(writeFile(file)))).toBe(fingerprint(file));
      }),
    );
  });
});
