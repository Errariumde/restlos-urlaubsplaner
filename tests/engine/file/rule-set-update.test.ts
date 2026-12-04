// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days";
import { EditError, type EditFailure } from "../../../src/engine/file/edit";
import { LIMITS } from "../../../src/engine/file/limits";
import { readFile } from "../../../src/engine/file/read";
import { ruleSetDiff, type RowKey } from "../../../src/engine/file/rule-set-diff";
import { applyRuleSetUpdate } from "../../../src/engine/file/rule-set-update";
import { SEVERITY } from "../../../src/engine/file/severity";
import type { FileContract, FileSource, PlanFile, RuleSetFile, Template } from "../../../src/engine/file/types";
import { compactBytes, toRuleSet, writeFile } from "../../../src/engine/file/write";
import { planAndRuleSet } from "./arbitraries";
import { BAVARIA_CONTRACT, FULL_TIME_WEEK, minimal, planFile } from "./helpers";

const RS = "firma";

const rule = (id: string, extra: Record<string, unknown> = {}) => ({ id, match: { type: "fixed", month: 12, day: 24 }, requiredAtMost: "1/2", ...extra });
const source = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: "Schulferien",
  type: "info",
  color: { slot: "accent-1" },
  visible: true,
  entries: [{ date: "2027-08-02" }],
  ...extra,
});
const template = (id: string, extra: Record<string, unknown> = {}) => ({ id, name: "Jahr", api: 1, typst: ">=0.14", typ: "#set page()", ...extra });
const reference = (title: string) => ({ title, version: "1", url: "https://example.org/", checked: "2026-10-18" });

/** A plan in Bavaria; `overrides` replace top-level keys, `contract` keys of the contract. */
function plan(overrides: Record<string, unknown> = {}, contract: Record<string, unknown> = {}): PlanFile {
  const result = readFile(planFile({}, { contract: { ...BAVARIA_CONTRACT, ...contract }, ...overrides }));
  if (!result.ok || result.file.kind !== "plan") throw new Error("test plan is refused");
  return result.file;
}

/** The rule set `firma` at revision 4 in Bavaria; `overrides` replace top-level keys, `contract` keys of the contract. */
function ruleSet(overrides: Record<string, unknown> = {}, contract: Record<string, unknown> = {}): RuleSetFile {
  const result = readFile(minimal({ id: RS, revision: 4, contract: { ...BAVARIA_CONTRACT, ...contract }, ...overrides }));
  if (!result.ok || result.file.kind !== "ruleSet") throw new Error("test rule set is refused");
  return result.file;
}

/** The plan's `ruleSet` naming `firma` at revision 3: an update to revision 4 is "newer". */
const FROM_3 = { ruleSet: { id: RS, name: RS, revision: 3 } };

const keys = (...list: RowKey[]): ReadonlySet<RowKey> => new Set(list);
const NONE: ReadonlySet<RowKey> = new Set();
const idsAndOrigins = (list: readonly { readonly id: string; readonly origin?: string }[]) => list.map(({ id, origin }) => [id, origin]);

/** The reason of the EditError that the update throws; expects `file` to be unchanged. */
function refusal(file: PlanFile, set: RuleSetFile, chosen: ReadonlySet<RowKey>): EditFailure {
  const before = JSON.stringify(file);
  try {
    applyRuleSetUpdate(file, set, chosen);
  } catch (error) {
    expect(error).toBeInstanceOf(EditError);
    expect(JSON.stringify(file)).toBe(before);
    return (error as EditError).reason;
  }
  throw new Error("Nothing was thrown");
}

/** `file` without `ruleSet` and without the `origin` of every rule, source and template. */
function withoutOrigins(file: PlanFile): unknown {
  const strip = <T extends object>(list: readonly T[]) => list.map((part) => ({ ...part, origin: undefined }));
  return JSON.parse(
    JSON.stringify({ ...file, ruleSet: undefined, contract: { ...file.contract, rules: strip(file.contract.rules) }, sources: strip(file.sources), templates: strip(file.templates) }),
  );
}

describe("applyRuleSetUpdate, part rows", () => {
  it("a chosen missing part is added at the end of its list in the rule set's order, with the rule set's id as origin", () => {
    const p = plan({ ...FROM_3, sources: [source("mine")] }, { rules: [rule("a", { origin: RS })] });
    const set = ruleSet({ sources: [source("s2"), source("mine"), source("s1")] }, { rules: [rule("eve"), rule("a")] });
    const result = applyRuleSetUpdate(p, set, keys("rule:eve", "source:s2", "source:s1"));
    expect(idsAndOrigins(result.contract.rules)).toEqual([
      ["a", RS],
      ["eve", RS],
    ]);
    expect(idsAndOrigins(result.sources)).toEqual([
      ["mine", RS],
      ["s2", RS],
      ["s1", RS],
    ]);
  });

  it("an unchosen missing part is not added", () => {
    const result = applyRuleSetUpdate(plan(FROM_3), ruleSet({ templates: [template("t")] }, { rules: [rule("eve")] }), NONE);
    expect(result.contract.rules).toEqual([]);
    expect(result.templates).toEqual([]);
  });

  it("a chosen differs part is replaced in its place; a source keeps the plan's name, colour and visibility", () => {
    const p = plan(
      { ...FROM_3, sources: [source("s", { origin: RS, name: "Ferien", color: { rgb: "#123456" }, visible: false }), source("other")], templates: [template("t", { origin: RS }), template("u")] },
      { rules: [rule("eve", { origin: RS }), rule("mine")] },
    );
    const set = ruleSet(
      { sources: [source("s", { entries: [{ date: "2027-08-03" }] })], templates: [template("t", { typ: "#set text()" })] },
      { rules: [rule("eve", { requiredAtMost: "0", note: "neu" })] },
    );
    const result = applyRuleSetUpdate(p, set, keys("rule:eve", "source:s", "template:t"));
    expect(result.contract.rules[0]).toEqual({ ...set.contract.rules[0], origin: RS });
    expect(result.contract.rules[1]).toBe(p.contract.rules[1]);
    expect(result.sources[0]).toEqual({ ...set.sources[0], name: "Ferien", color: { rgb: "#123456" }, visible: false, origin: RS });
    expect(result.sources[1]).toBe(p.sources[1]);
    expect(result.templates.map((t) => [t.id, t.typ, t.origin])).toEqual([
      ["t", "#set text()", RS],
      ["u", "#set page()", undefined],
    ]);
  });

  it("an unchosen differs part stays as the plan has it, a copied one with the rule set's id as origin", () => {
    const p = plan(FROM_3, { rules: [rule("copied", { origin: RS }), rule("own", { origin: "elsewhere" })] });
    const set = ruleSet({}, { rules: [rule("copied", { note: "n" }), rule("own", { note: "n" })] });
    const result = applyRuleSetUpdate(p, set, NONE);
    expect(result.contract.rules).toEqual([p.contract.rules[0], p.contract.rules[1]]);
    expect(idsAndOrigins(result.contract.rules)).toEqual([
      ["copied", RS],
      ["own", "elsewhere"],
    ]);
  });

  it("a chosen own differs part is replaced and becomes copied", () => {
    const p = plan(FROM_3, { rules: [rule("own")] });
    const set = ruleSet({}, { rules: [rule("own", { note: "n" })] });
    expect(applyRuleSetUpdate(p, set, keys("rule:own")).contract.rules).toEqual([{ ...set.contract.rules[0], origin: RS }]);
  });

  it("a chosen gone part is removed; an unchosen one stays with the rule set's id as origin", () => {
    // The rule is copied from the plan's `ruleSet`, the source and template from the rule set itself.
    const p = plan(
      { ruleSet: { id: "firma-2026", name: "Firma", revision: 1 }, sources: [source("s", { origin: RS })], templates: [template("t", { origin: RS })] },
      { rules: [rule("carnival", { origin: "firma-2026" })] },
    );
    const removed = applyRuleSetUpdate(p, ruleSet(), keys("rule:carnival", "source:s", "template:t"));
    expect([removed.contract.rules, removed.sources, removed.templates]).toEqual([[], [], []]);
    const kept = applyRuleSetUpdate(p, ruleSet(), NONE);
    expect(idsAndOrigins(kept.contract.rules)).toEqual([["carnival", RS]]);
    expect(idsAndOrigins(kept.sources)).toEqual([["s", RS]]);
    expect(idsAndOrigins(kept.templates)).toEqual([["t", RS]]);
  });

  it("an own part with the rule set's content is taken over; an own part the rule set lacks stays", () => {
    const p = plan(FROM_3, { rules: [rule("same", { origin: "third" }), rule("mine")] });
    const result = applyRuleSetUpdate(p, ruleSet({}, { rules: [rule("same")] }), NONE);
    expect(idsAndOrigins(result.contract.rules)).toEqual([
      ["same", RS],
      ["mine", undefined],
    ]);
  });

  it("a personal source with the id of a rule set source stays as it is, with every key chosen", () => {
    const needed = source("kita", { type: "needed", origin: RS, entries: [{ date: "2027-08-02", take: "1" }] });
    const other = source("partner", {
      type: "otherPlan",
      plan: { id: "partner-plan-2027", name: "Partner 2027", revision: 7 },
      entries: [{ date: "2027-09-10", name: "Wedding", from: "0", to: "1/2", kind: "leave" }],
    });
    const p = plan({ ...FROM_3, sources: [needed, other] });
    const set = ruleSet({ sources: [source("kita"), source("partner", { type: "holiday" })] });
    const all = keys("source:kita", "source:partner", ...ruleSetDiff(p, set).contract.map((row) => row.key));
    const next = applyRuleSetUpdate(p, set, all);
    expect(next.sources).toEqual(p.sources);
    expect(next.ruleSet).toEqual({ id: RS, name: RS, revision: 4 });
  });

  it("a key that is no row of the difference is ignored", () => {
    const p = plan(FROM_3, { rules: [rule("mine")] });
    const result = applyRuleSetUpdate(p, ruleSet(), keys("rule:mine", "rule:nothing", "contract:week"));
    expect(result.contract).toEqual(p.contract);
  });

  it("origin after an update from another id: both unchosen rows are offered again", () => {
    const A = "firma-a";
    const p = plan({ ruleSet: { id: A, name: A, revision: 2 } }, { rules: [rule("changed", { origin: A }), rule("gone", { origin: A })] });
    const B = ruleSet({ id: "firma-b" }, { rules: [rule("changed", { note: "n" })] });
    const diff = ruleSetDiff(p, B);
    expect(diff.parts.map((row) => [row.key, row.kind])).toEqual([
      ["rule:changed", "differs"],
      ["rule:gone", "gone"],
    ]);
    const result = applyRuleSetUpdate(p, B, NONE);
    expect(idsAndOrigins(result.contract.rules)).toEqual([
      ["changed", "firma-b"],
      ["gone", "firma-b"],
    ]);
    expect(ruleSetDiff(result, B).parts.map((row) => [row.key, row.kind])).toEqual([
      ["rule:changed", "differs"],
      ["rule:gone", "gone"],
    ]);
  });
});

describe("applyRuleSetUpdate, the keeper's own plan", () => {
  it("takes every rule, non-personal source and template over and changes nothing else", () => {
    const read = readFile(readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8"));
    if (!read.ok || read.file.kind !== "plan") throw new Error("example is refused");
    const needed: FileSource = { id: "kita", name: "Kita", type: "needed", color: { slot: "accent-2" }, visible: true, origin: "x", entries: [{ date: dayFromIso("2027-08-02"), take: 480 }] };
    const p: PlanFile = { ...read.file, sources: [...read.file.sources, needed] };
    const result = applyRuleSetUpdate(p, toRuleSet(p, "r"), NONE);
    expect(result.contract.rules.every((r) => r.origin === "r")).toBe(true);
    expect(result.templates.every((t) => t.origin === "r")).toBe(true);
    result.sources.forEach((s, i) => {
      const before = p.sources[i] as FileSource;
      if (before.type === "otherPlan" || before.type === "needed") expect(s).toBe(before);
      else expect(s.origin).toBe("r");
    });
    expect(result.ruleSet).toEqual({ id: "r", name: p.contract.name ?? "r", revision: 1 });
    expect(withoutOrigins(result)).toEqual(withoutOrigins(p));
  });
});

describe("applyRuleSetUpdate, references", () => {
  it("a reference only an unchosen rule cites stays", () => {
    const p = plan(FROM_3, { references: { k: reference("K") }, rules: [rule("eve", { origin: RS, references: ["k"] })] });
    const set = ruleSet({}, { rules: [rule("eve", { note: "n" })] });
    const result = applyRuleSetUpdate(p, set, NONE);
    expect(Object.keys(result.contract.references)).toEqual(["k"]);
    const read = readFile(writeFile(result));
    if (!read.ok) throw new Error("refused");
    expect(read.report.map((entry) => entry.code)).not.toContain("unknownReference");
  });

  it("the rule set's reference wins for a key both have, and comes in for a key the plan lacks", () => {
    const p = plan(FROM_3, { references: { k: reference("old"), own: reference("own") }, rules: [rule("eve", { origin: RS, references: ["k"] })] });
    const set = ruleSet({}, { references: { k: reference("new"), n: reference("n"), unused: reference("u") }, rules: [rule("eve", { references: ["k", "n"] })] });
    const result = applyRuleSetUpdate(p, set, keys("rule:eve"));
    expect(result.contract.references).toEqual({ k: set.contract.references["k"], own: p.contract.references["own"], n: set.contract.references["n"] });
  });

  it("references stay without a chosen rule row", () => {
    const p = plan(FROM_3, { references: { k: reference("old") } });
    const set = ruleSet({ theme: { accent: "#123456" } }, { references: { k: reference("new") }, description: "neu", rules: [rule("eve", { references: ["k"] })] });
    const result = applyRuleSetUpdate(p, set, keys("contract:description", "contract:theme"));
    expect(result.contract.references).toEqual(p.contract.references);
    expect(result.contract.description).toBe("neu");
    expect(result.theme).toEqual({ accent: "#123456" });
  });
});

describe("applyRuleSetUpdate, the contract", () => {
  it("chosen rows take the rule set's name, description, smallest leave unit and colour scheme", () => {
    const p = plan(FROM_3, { name: "Alt", description: "alt" });
    const set = ruleSet({ theme: { accent: "#123456" } }, { minUnit: "1/4" });
    const all = keys("contract:name", "contract:description", "contract:minUnit", "contract:theme");
    const result = applyRuleSetUpdate(p, set, all);
    expect([result.contract.name, result.contract.description, result.contract.minUnit, result.theme]).toEqual([undefined, undefined, 120, { accent: "#123456" }]);
    expect("name" in result.contract).toBe(false);
    const unchosen = applyRuleSetUpdate(p, set, NONE);
    expect([unchosen.contract.name, unchosen.contract.description, unchosen.contract.minUnit, unchosen.theme]).toEqual(["Alt", "alt", 240, null]);
  });

  it("a rule set without a state leaves the plan's place", () => {
    const p = plan(FROM_3, { region: { country: "DE", state: "BY", options: { augsburg: true } } });
    const set = ruleSet({}, { region: { country: "DE" }, description: "neu" });
    for (const chosen of [NONE, keys("contract:place", "contract:description")]) {
      expect(applyRuleSetUpdate(p, set, chosen).contract.region).toEqual({ country: "DE", state: "BY", options: { augsburg: true } });
    }
  });

  it("the place row takes the state and its options", () => {
    const p = plan(FROM_3, { region: { country: "DE", state: "BY", options: { augsburg: true } } });
    expect(applyRuleSetUpdate(p, ruleSet({}, { region: { country: "DE", state: "BW" } }), keys("contract:place")).contract.region).toEqual({ country: "DE", state: "BW" });
    const withOptions = ruleSet({}, { region: { country: "DE", state: "SN", options: { sorbian: true } } });
    expect(applyRuleSetUpdate(p, withOptions, keys("contract:place")).contract.region).toEqual(withOptions.contract.region);
    expect(applyRuleSetUpdate(p, withOptions, NONE).contract.region).toEqual(p.contract.region);
  });

  it("the week row takes every entry", () => {
    const part = { from: "2027-07-01", required: { ...FULL_TIME_WEEK.required, fri: "1/2" } };
    const set = ruleSet({}, { week: [FULL_TIME_WEEK, part] });
    expect(applyRuleSetUpdate(plan(FROM_3), set, keys("contract:week")).contract.week).toEqual(set.contract.week);
    expect(applyRuleSetUpdate(plan(FROM_3), set, NONE).contract.week).toHaveLength(1);
  });
});

describe("applyRuleSetUpdate, after the update", () => {
  it("records the rule set by its name, or else its id, and its revision", () => {
    expect(applyRuleSetUpdate(plan(), ruleSet(), NONE).ruleSet).toEqual({ id: RS, name: RS, revision: 4 });
    const named = ruleSet({}, { name: { de: "Firma", en: "Company" } });
    expect(applyRuleSetUpdate(plan(), named, NONE).ruleSet).toEqual({ id: RS, name: { de: "Firma", en: "Company" }, revision: 4 });
  });

  it("plan is untouched", () => {
    const p = plan(FROM_3);
    expect(applyRuleSetUpdate(p, ruleSet({}, { rules: [rule("eve")] }), keys("rule:eve")).plan).toBe(p.plan);
  });

  it("an empty choice under newer changes only ruleSet and origins", () => {
    const p = plan({ ...FROM_3, sources: [source("s")] }, { rules: [rule("a", { origin: RS }), rule("gone", { origin: RS })] });
    const set = ruleSet({ sources: [source("s", { entries: [] })] }, { description: "neu", rules: [rule("a", { note: "n" }), rule("new")] });
    const result = applyRuleSetUpdate(p, set, NONE);
    expect(withoutOrigins(result)).toEqual(withoutOrigins(p));
    expect(result.ruleSet).toEqual({ id: RS, name: RS, revision: 4 });
  });
});

describe("applyRuleSetUpdate, refusals", () => {
  it("noChoice: nothing chosen for the same revision", () => {
    const p = plan({ ruleSet: { id: RS, name: RS, revision: 4 } }, { rules: [rule("a", { origin: RS })] });
    const set = ruleSet({}, { rules: [rule("a", { note: "n" })] });
    expect(refusal(p, set, NONE)).toBe("noChoice");
    expect(refusal(p, set, keys("rule:nothing"))).toBe("noChoice");
    expect(applyRuleSetUpdate(p, set, keys("rule:a")).contract.rules[0]?.note).toBe("n");
  });

  it("a 51st source", () => {
    const p = plan({ ...FROM_3, sources: Array.from({ length: LIMITS.sources }, (_, i) => source(`s${String(i)}`)) });
    expect(refusal(p, ruleSet({ sources: [source("extra")] }), keys("source:extra"))).toBe("sources");
  });

  it("a 1001st rule", () => {
    const p = plan(FROM_3, { rules: Array.from({ length: LIMITS.rules }, (_, i) => rule(`r${String(i)}`)) });
    expect(refusal(p, ruleSet({}, { rules: [rule("extra")] }), keys("rule:extra"))).toBe("rules");
  });

  it("a 21st template", () => {
    const p = plan({ ...FROM_3, templates: Array.from({ length: LIMITS.templates }, (_, i) => template(`t${String(i)}`)) });
    expect(refusal(p, ruleSet({ templates: [template("extra")] }), keys("template:extra"))).toBe("templates");
  });

  it("a 101st reference", () => {
    const references = Object.fromEntries(Array.from({ length: LIMITS.references }, (_, i) => [`k${String(i)}`, reference("K")]));
    const p = plan(FROM_3, { references });
    const set = ruleSet({}, { references: { extra: reference("E") }, rules: [rule("eve", { references: ["extra"] })] });
    expect(refusal(p, set, keys("rule:eve"))).toBe("references");
  });

  it("sourceDays: sources that no longer fit the period's computation window", () => {
    // 140 ranges over the whole of 2027 hold 51,100 days, over the limit of 50,000.
    const year = { match: { type: "range", from: { type: "once", date: "2027-01-01" }, to: { type: "once", date: "2027-12-31" } } };
    const set = ruleSet({ sources: [source("filler", { entries: Array.from({ length: 140 }, () => year) })] });
    expect(refusal(plan(FROM_3), set, keys("source:filler"))).toBe("sourceDays");
  });

  it("fileBytes: a result over the size limit and larger than before", () => {
    const p0 = plan(FROM_3);
    const big: Template = { id: "big", name: "Big", api: 1, typst: ">=0.14", typ: "" };
    const filled = (typ: string): PlanFile => ({ ...p0, templates: [{ ...big, typ }] });
    const p = filled("x".repeat(LIMITS.fileBytes - compactBytes(filled("")) - 5));
    expect(compactBytes(p)).toBe(LIMITS.fileBytes - 5);
    expect(refusal(p, ruleSet({ templates: [template("t")] }), keys("template:t"))).toBe("fileBytes");
  });

  it("a plan already over the size limit takes an update that doesn't make it larger", () => {
    const p0 = plan(FROM_3);
    const big: Template = { id: "big", origin: RS, name: "Big", api: 1, typst: ">=0.14", typ: "" };
    const p: PlanFile = { ...p0, templates: [{ ...big, typ: "x".repeat(LIMITS.fileBytes - compactBytes(p0)) }] };
    expect(compactBytes(p)).toBeGreaterThan(LIMITS.fileBytes);
    const result = applyRuleSetUpdate(p, ruleSet({ templates: [template("big", { typ: "x" })] }), keys("template:big"));
    expect(result.templates.map((t) => t.typ)).toEqual(["x"]);
    expect(compactBytes(result)).toBeLessThanOrEqual(compactBytes(p));
  });
});

/** A plan and rule set from `planAndRuleSet` with a random subset of the keys of their difference. */
const withChoice = planAndRuleSet.chain(({ plan: p, ruleSet: set }) => {
  const diff = ruleSetDiff(p, set);
  const all = [...diff.contract, ...diff.parts].map((row) => row.key);
  return fc.subarray(all).map((chosen) => ({ plan: p, ruleSet: set, chosen, all, recordable: diff.recordable }));
});

/** The update, or undefined for a refused one with nothing chosen. */
function update(p: PlanFile, set: RuleSetFile, chosen: readonly RowKey[]): PlanFile | undefined {
  try {
    return applyRuleSetUpdate(p, set, new Set(chosen));
  } catch (error) {
    if (error instanceof EditError && error.reason === "noChoice" && chosen.length === 0) return undefined;
    throw error;
  }
}

describe("applyRuleSetUpdate, any plan and rule set", () => {
  it("the result reads back without an Error, and no id of it is new to both files", () => {
    fc.assert(
      fc.property(withChoice, ({ plan: p, ruleSet: set, chosen }) => {
        const result = update(p, set, chosen);
        if (result === undefined) return;
        const read = readFile(writeFile(result));
        if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.refusal)}`);
        expect(read.report.filter((entry) => SEVERITY[entry.code] === "error")).toEqual([]);
        const known = (a: readonly { readonly id: string }[], b: readonly { readonly id: string }[]) => new Set([...a, ...b].map((part) => part.id));
        const rules = known(p.contract.rules, set.contract.rules);
        const sources = known(p.sources, set.sources);
        const templates = known(p.templates, set.templates);
        expect(result.contract.rules.every((r) => rules.has(r.id))).toBe(true);
        expect(result.sources.every((s) => sources.has(s.id))).toBe(true);
        expect(result.templates.every((t) => templates.has(t.id))).toBe(true);
      }),
    );
  });

  it("with every key chosen, the difference has no row left", () => {
    fc.assert(
      fc.property(withChoice, ({ plan: p, ruleSet: set, all }) => {
        const result = update(p, set, all);
        if (result === undefined) return;
        const diff = ruleSetDiff(result, set);
        expect(diff.contract).toEqual([]);
        expect(diff.parts).toEqual([]);
      }),
    );
  });

  it("every contract row the diff gives is applied by the update", () => {
    fc.assert(
      fc.property(withChoice, ({ plan: p, ruleSet: set, all }) => {
        const result = update(p, set, all);
        if (result === undefined) return;
        const taken = (c: FileContract, theme: unknown) => ({
          name: c.name,
          description: c.description,
          minUnit: c.minUnit,
          week: c.week,
          place: { state: c.region.state, options: c.region.options },
          theme,
        });
        const got = taken(result.contract, result.theme);
        const wanted = taken(set.contract, set.theme);
        for (const row of ruleSetDiff(p, set).contract) expect([row.field, got[row.field]]).toEqual([row.field, wanted[row.field]]);
      }),
    );
  });

  it("with no key chosen, the result differs from the plan only in ruleSet and origin", () => {
    fc.assert(
      fc.property(withChoice, ({ plan: p, ruleSet: set, recordable }) => {
        if (!recordable) return;
        expect(withoutOrigins(applyRuleSetUpdate(p, set, NONE))).toEqual(withoutOrigins(p));
      }),
    );
  });
});
