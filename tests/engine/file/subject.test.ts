// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { readFile } from "../../../src/engine/file/read";
import type { ReadResult, ReportEntry } from "../../../src/engine/file/report";
import { BAVARIA_CONTRACT, MINIMAL_CONTRACT, minimal, planFile } from "./helpers";

const CARNIVAL = { id: "carnival", label: { de: "Fasching", en: "Carnival" }, match: { type: "fixed", month: 13, day: 1 }, requiredAtMost: "1/2" };
const REFERENCE = { title: "Gesetz", version: "2020", url: "https://example.org/law", checked: "2026-10-18" };
const source = (extra: Record<string, unknown>) => ({ id: "school", name: "Ferien", type: "info", color: { slot: "accent-3" }, visible: true, entries: [] as unknown[], ...extra });
const template = (extra: Record<string, unknown>) => ({ id: "t1", name: "Mein PDF", api: 1, typst: ">=0.13", typ: "#let x = 1", ...extra });

/** The report entries at `path`; fails when there is none. */
function at(result: ReadResult, path: string): ReportEntry[] {
  const entries = result.report.filter((entry) => entry.path === path);
  expect(entries, `no report entry at ${path}`).not.toEqual([]);
  return entries;
}
const subjects = (result: ReadResult, path: string) => at(result, path).map((entry) => entry.subject);
const withoutSubject = (result: ReadResult, path: string) => at(result, path).every((entry) => !("subject" in entry));

describe("the subject of a report entry", () => {
  it("names a rule by its id and label", () => {
    const result = readFile(minimal({ contract: { ...MINIMAL_CONTRACT, rules: [CARNIVAL] } }));
    expect(subjects(result, "contract.rules[0].match.month")).toEqual([{ id: "carnival", name: { de: "Fasching", en: "Carnival" } }]);
  });

  it("names a source by its id and name, and a source entry by its date and name", () => {
    const sources = [
      source({ type: "unknown" }),
      source({ id: "h", name: "Feiertage", type: "holiday", entries: [{ date: "2027-05-06", name: "Brücke", required: "x" }] }),
    ];
    const result = readFile(minimal({ sources }));
    expect(subjects(result, "sources[0].type")).toEqual([{ id: "school", name: "Ferien" }]);
    expect(subjects(result, "sources[1].entries[0].required")).toEqual([{ date: "2027-05-06", name: "Brücke" }]);
  });

  it("names a template by its id and name", () => {
    const result = readFile(minimal({ templates: [template({ api: "x" })] }));
    expect(subjects(result, "templates[0].api")).toEqual([{ id: "t1", name: "Mein PDF" }]);
  });

  it("names a leave day, an override and a note by its date", () => {
    expect(subjects(readFile(planFile({ days: [{ date: "2027-06-01", take: "x" }] })), "plan.days[0].take")).toEqual([{ date: "2027-06-01" }]);
    expect(subjects(readFile(planFile({ overrides: [{ date: "2027-06-02", required: "x" }] })), "plan.overrides[0].required")).toEqual([
      { date: "2027-06-02" },
    ]);
    expect(subjects(readFile(planFile({ notes: [{ date: "2027-06-03", text: 5 }] })), "plan.notes[0].text")).toEqual([{ date: "2027-06-03" }]);
    const warning = readFile(planFile({ days: [{ date: "2027-06-01", take: "1/4" }] })).report.find((entry) => entry.code === "notMultipleOfMinUnit");
    expect(warning?.subject).toEqual({ date: "2027-06-01" });
  });

  it("names a reference by its key, the longest that matches", () => {
    const references = { a: REFERENCE, "a.b": { ...REFERENCE, url: "http://example.org" } };
    const result = readFile(minimal({ contract: { ...MINIMAL_CONTRACT, references } }));
    expect(subjects(result, "contract.references.a.b.url")).toEqual([{ id: "a.b" }]);
  });

  it("gives subjects in a refused file", () => {
    const result = readFile(planFile({}, { id: undefined, contract: { ...BAVARIA_CONTRACT, rules: [CARNIVAL] } }));
    expect(result.ok ? undefined : result.refusal.code).toBe("invalidCore");
    expect(withoutSubject(result, "id")).toBe(true);
    expect(subjects(result, "contract.rules[0].match.month")).toEqual([{ id: "carnival", name: { de: "Fasching", en: "Carnival" } }]);
  });

  it("leaves out a subject it can't trust", () => {
    const long = "x".repeat(201);
    const rules = [
      { ...CARNIVAL, id: 5, label: long },
      { ...CARNIVAL, id: "valid", label: long },
    ];
    const rulesResult = readFile(minimal({ contract: { ...MINIMAL_CONTRACT, rules } }));
    expect(withoutSubject(rulesResult, "contract.rules[0].id")).toBe(true);
    expect(withoutSubject(rulesResult, "contract.rules[0].label")).toBe(true);
    expect(withoutSubject(rulesResult, "contract.rules[0].match.month")).toBe(true);
    expect(subjects(rulesResult, "contract.rules[1].label")).toEqual([{ id: "valid" }]);

    const badDate = readFile(minimal({ sources: [source({ type: "holiday", entries: [{ date: "2027-02-30" }] })] }));
    expect(withoutSubject(badDate, "sources[0].entries[0].date")).toBe(true);

    const notObject = readFile(minimal({ contract: { ...MINIMAL_CONTRACT, rules: [5] } }));
    expect(withoutSubject(notObject, "contract.rules[0]")).toBe(true);

    // A literal `__proto__` key would set the prototype; JSON.parse makes it an own key.
    const references = JSON.parse(`{"__proto__": ${JSON.stringify(REFERENCE)}}`) as unknown;
    const proto = readFile(minimal({ contract: { ...MINIMAL_CONTRACT, references } }));
    expect(withoutSubject(proto, "contract.references.__proto__")).toBe(true);

    const state = readFile(minimal({ contract: { ...MINIMAL_CONTRACT, region: { country: "DE", state: "XX" } } }));
    expect(withoutSubject(state, "contract.region.state")).toBe(true);
  });
});
