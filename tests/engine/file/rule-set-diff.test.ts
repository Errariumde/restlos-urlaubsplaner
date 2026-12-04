// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readFile } from "../../../src/engine/file/read";
import { ruleSetDiff, type RuleSetDiff } from "../../../src/engine/file/rule-set-diff";
import type { PlanFile, RuleSetFile } from "../../../src/engine/file/types";
import { SEVERITY } from "../../../src/engine/file/severity";
import { toRuleSet, writeFile } from "../../../src/engine/file/write";
import { planAndRuleSet, planFileModel } from "./arbitraries";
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

const rows = (diff: RuleSetDiff) => diff.parts.map(({ key, kind, own, checked }) => ({ key, kind, own, checked }));

describe("ruleSetDiff, copied parts", () => {
  it("a part the plan lacks is missing, checked", () => {
    const diff = ruleSetDiff(plan(FROM_3), ruleSet({}, { rules: [rule("eve")] }));
    expect(diff.parts).toEqual([{ key: "rule:eve", list: "rules", id: "eve", kind: "missing", own: false, checked: true, aspects: [] }]);
  });

  it("a copied part with other content differs, checked and not own", () => {
    const diff = ruleSetDiff(plan(FROM_3, { rules: [rule("eve", { origin: RS })] }), ruleSet({}, { rules: [rule("eve", { requiredAtMost: "0" })] }));
    expect(diff.parts).toEqual([{ key: "rule:eve", list: "rules", id: "eve", kind: "differs", own: false, checked: true, aspects: ["effect"] }]);
  });

  it("a copied or an own part with the same content makes no row", () => {
    const set = ruleSet({}, { rules: [rule("a"), rule("b")] });
    const diff = ruleSetDiff(plan(FROM_3, { rules: [rule("a", { origin: RS }), rule("b")] }), set);
    expect(diff.parts).toEqual([]);
    expect(diff.unchanged).toBe(2 + 6);
  });

  it("an own part with other content differs, unchecked and own", () => {
    const diff = ruleSetDiff(plan(FROM_3, { rules: [rule("eve", { origin: "elsewhere" })] }), ruleSet({}, { rules: [rule("eve", { requiredAtMost: "0" })] }));
    expect(rows(diff)).toEqual([{ key: "rule:eve", kind: "differs", own: true, checked: false }]);
  });

  it("a copied part the rule set lacks is gone, checked", () => {
    const diff = ruleSetDiff(plan(FROM_3, { rules: [rule("carnival", { origin: RS })] }), ruleSet());
    expect(diff.parts).toEqual([{ key: "rule:carnival", list: "rules", id: "carnival", kind: "gone", own: false, checked: true, aspects: [] }]);
  });

  it("an own part the rule set lacks makes no row", () => {
    expect(ruleSetDiff(plan(FROM_3, { rules: [rule("mine")] }), ruleSet()).parts).toEqual([]);
  });

  it("a part is copied with the rule set's id or the plan's ruleSet id as its origin, and own with a third one", () => {
    const fromOld = { ruleSet: { id: "firma-2026", name: "Firma 2026", revision: 9 } };
    const p = plan(fromOld, {
      rules: [rule("a", { origin: RS }), rule("b", { origin: "firma-2026" }), rule("c", { origin: "third" })],
    });
    const diff = ruleSetDiff(p, ruleSet());
    expect(diff.relation).toBe("other");
    expect(diff.parts.map((row) => row.key)).toEqual(["rule:a", "rule:b"]);
  });

  it("a personal source is always own, so it never makes a gone row", () => {
    const needed = source("kita", { type: "needed", origin: RS, entries: [{ date: "2027-08-02", take: "1" }] });
    const withNeeded = plan({ ...FROM_3, sources: [needed] });
    expect(ruleSetDiff(withNeeded, ruleSet()).parts).toEqual([]);
  });

  it("a personal source with the id of a rule set source makes no row, so that source is not offered", () => {
    const needed = source("kita", { type: "needed", origin: RS, entries: [{ date: "2027-08-02", take: "1" }] });
    const other = source("partner", {
      type: "otherPlan",
      plan: { id: "partner-plan-2027", name: "Partner 2027", revision: 7 },
      entries: [{ date: "2027-09-10", name: "Wedding", from: "0", to: "1/2", kind: "leave" }],
    });
    const p = plan({ ...FROM_3, sources: [needed, other] });
    const set = ruleSet({ sources: [source("kita"), source("partner", { type: "holiday" })] });
    const diff = ruleSetDiff(p, set);
    expect(diff.parts).toEqual([]);
    expect(diff.unchanged).toBe(6);
    for (const relation of [{}, { ruleSet: undefined }, { ruleSet: { id: "else", name: "else", revision: 1 } }]) {
      expect(ruleSetDiff(plan({ ...FROM_3, ...relation, sources: [needed, other] }), set).parts).toEqual([]);
    }
  });

  it("rows come as rules, sources, templates; each in the rule set's order, then the plan's gone parts", () => {
    const p = plan(
      { ...FROM_3, sources: [source("s-gone", { origin: RS })], templates: [template("t-gone", { origin: RS }), template("t1", { origin: RS })] },
      { rules: [rule("r-gone", { origin: RS }), rule("r2", { origin: RS })] },
    );
    const set = ruleSet(
      { sources: [source("s1")], templates: [template("t1", { typ: "#x" })] },
      { rules: [rule("r1"), rule("r2", { note: "n" })] },
    );
    expect(ruleSetDiff(p, set).parts.map((row) => row.key)).toEqual(["rule:r1", "rule:r2", "rule:r-gone", "source:s1", "source:s-gone", "template:t1", "template:t-gone"]);
  });
});

describe("ruleSetDiff, the keeper's own plan", () => {
  it("the keeper's own plan has no difference", () => {
    const read = readFile(readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8"));
    if (!read.ok || read.file.kind !== "plan") throw new Error("example is refused");
    const diff = ruleSetDiff(read.file, toRuleSet(read.file, "r"));
    expect(diff.contract).toEqual([]);
    expect(diff.parts).toEqual([]);
  });

  it("the keeper's own plan has no difference, for any plan file", () => {
    fc.assert(
      fc.property(planFileModel, (file) => {
        const diff = ruleSetDiff(file, toRuleSet(file, "r"));
        expect(diff.contract).toEqual([]);
        expect(diff.parts).toEqual([]);
      }),
    );
  });
});

describe("ruleSetDiff, what content means", () => {
  it("a source's name, colour and visibility make no row", () => {
    const p = plan({ ...FROM_3, sources: [source("s", { origin: RS, name: "Ferien", color: { rgb: "#123456" }, visible: false })] });
    expect(ruleSetDiff(p, ruleSet({ sources: [source("s")] })).parts).toEqual([]);
  });

  it("a source's entries do", () => {
    const p = plan({ ...FROM_3, sources: [source("s", { origin: RS })] });
    const diff = ruleSetDiff(p, ruleSet({ sources: [source("s", { entries: [{ date: "2027-08-03" }] })] }));
    expect(diff.parts).toEqual([{ key: "source:s", list: "sources", id: "s", kind: "differs", own: false, checked: true, aspects: ["entries"] }]);
  });

  it("a rule whose match and note differ names both", () => {
    const p = plan(FROM_3, { rules: [rule("eve", { origin: RS })] });
    const set = ruleSet({}, { rules: [rule("eve", { match: { type: "fixed", month: 12, day: 31 }, note: "Silvester" })] });
    expect(ruleSetDiff(p, set).parts[0]?.aspects).toEqual(["match", "note"]);
  });

  it("a template whose typ and images differ names its code and images", () => {
    const p = plan({ ...FROM_3, templates: [template("t", { origin: RS })] });
    const set = ruleSet({ templates: [template("t", { typ: "#set text()", images: [{ name: "logo.png", type: "image/png", data: "iVBORw0KGgo=" }] })] });
    expect(ruleSetDiff(p, set).parts[0]?.aspects).toEqual(["code", "images"]);
  });
});

describe("ruleSetDiff, defaults per relation", () => {
  /** A plan with a missing, a copied differing, an own differing and a gone part, and another description. */
  const parts = (ref: Record<string, unknown>) =>
    plan(ref, { description: "alt", rules: [rule("copied", { origin: RS }), rule("own"), rule("gone", { origin: RS })] });
  const set = ruleSet({}, { description: "neu", rules: [rule("missing"), rule("copied", { note: "n" }), rule("own", { note: "n" })] });
  const checkedOf = (diff: RuleSetDiff) => Object.fromEntries([...diff.contract, ...diff.parts].map((row) => [row.key, row.checked]));

  it("a newer revision checks all but own parts", () => {
    const diff = ruleSetDiff(parts(FROM_3), set);
    expect(diff.relation).toBe("newer");
    expect(diff.recordable).toBe(true);
    expect(checkedOf(diff)).toEqual({ "contract:description": true, "rule:missing": true, "rule:copied": true, "rule:own": false, "rule:gone": true });
  });

  it("another rule set and no rule set start gone rows unchecked", () => {
    for (const [ref, relation] of [
      [{ ruleSet: { id: "other", name: "Other", revision: 1 } }, "other"],
      [{}, "none"],
    ] as const) {
      const diff = ruleSetDiff(parts(ref), set);
      expect(diff.relation).toBe(relation);
      expect(diff.recordable).toBe(true);
      expect(checkedOf(diff)).toEqual({ "contract:description": true, "rule:missing": true, "rule:copied": true, "rule:own": false, "rule:gone": false });
    }
  });

  it("the same and an older revision start every row unchecked", () => {
    for (const [revision, relation] of [
      [4, "same"],
      [5, "older"],
    ] as const) {
      const diff = ruleSetDiff(parts({ ruleSet: { id: RS, name: RS, revision } }), set);
      expect(diff.relation).toBe(relation);
      expect(diff.recordable).toBe(false);
      expect(diff.contract.length + diff.parts.length).toBe(5);
      expect([...diff.contract, ...diff.parts].every((row) => !row.checked)).toBe(true);
    }
  });
});

describe("ruleSetDiff, the contract", () => {
  const NAME = { de: "Firma 2027", en: "Company 2027" };

  it("the name row is checked while the plan's name is the one its ruleSet records", () => {
    const diff = ruleSetDiff(plan({ ruleSet: { id: RS, name: NAME, revision: 3 } }, { name: NAME }), ruleSet({}, { name: "Firma 2028" }));
    expect(diff.contract).toEqual([{ key: "contract:name", field: "name", checked: true }]);
  });

  it("the name row is unchecked after a rename", () => {
    const diff = ruleSetDiff(plan({ ruleSet: { id: RS, name: NAME, revision: 3 } }, { name: "Mein Plan" }), ruleSet({}, { name: "Firma 2028" }));
    expect(diff.contract).toEqual([{ key: "contract:name", field: "name", checked: false }]);
  });

  it("the name row is checked for a plan without a name whose ruleSet recorded the id", () => {
    const diff = ruleSetDiff(plan(FROM_3), ruleSet({}, { name: "Firma 2028" }));
    expect(diff.contract).toEqual([{ key: "contract:name", field: "name", checked: true }]);
  });

  it("the name row is unchecked without ruleSet", () => {
    const diff = ruleSetDiff(plan({}, { name: NAME }), ruleSet({}, { name: "Firma 2028" }));
    expect(diff.contract).toEqual([{ key: "contract:name", field: "name", checked: false }]);
  });

  it("description, smallest leave unit and colour scheme are checked; the week never", () => {
    const set = ruleSet(
      { theme: { accent: "#123456" } },
      { description: "neu", minUnit: "1/4", week: [{ ...FULL_TIME_WEEK, required: { ...FULL_TIME_WEEK.required, fri: "1/2" } }] },
    );
    expect(ruleSetDiff(plan(FROM_3), set).contract).toEqual([
      { key: "contract:description", field: "description", checked: true },
      { key: "contract:minUnit", field: "minUnit", checked: true },
      { key: "contract:week", field: "week", checked: false },
      { key: "contract:theme", field: "theme", checked: true },
    ]);
  });

  it("a rule set without a state has no place row", () => {
    expect(ruleSetDiff(plan(FROM_3), ruleSet({}, { region: { country: "DE" } })).contract).toEqual([]);
  });

  it("another state is a place row, unchecked", () => {
    const diff = ruleSetDiff(plan(FROM_3), ruleSet({}, { region: { country: "DE", state: "BW" } }));
    expect(diff.contract).toEqual([{ key: "contract:place", field: "place", checked: false }]);
  });

  it("the same state with other local rules is a place row", () => {
    const diff = ruleSetDiff(plan(FROM_3), ruleSet({}, { region: { country: "DE", state: "BY", options: { augsburg: true } } }));
    expect(diff.contract).toEqual([{ key: "contract:place", field: "place", checked: false }]);
  });

  it("a rule set of another country has no place row", () => {
    // The reader knows only DE, so the other country's rule set is built as a typed value.
    const base = ruleSet();
    const set: RuleSetFile = { ...base, contract: { ...base.contract, region: { country: "AT", state: "9" } } };
    expect(ruleSetDiff(plan(FROM_3), set).contract).toEqual([]);
  });

  it("a local rule set to false is the same as one left out", () => {
    expect(ruleSetDiff(plan(FROM_3), ruleSet({}, { region: { country: "DE", state: "BY", options: { augsburg: false } } })).contract).toEqual([]);
  });

  it("unchanged counts the matching parts and contract fields", () => {
    const p = plan({ ...FROM_3, sources: [source("s", { origin: RS })] }, { rules: [rule("a", { origin: RS }), rule("b", { origin: RS })] });
    const set = ruleSet({ sources: [source("s")] }, { description: "neu", rules: [rule("a"), rule("b", { note: "n" })] });
    const diff = ruleSetDiff(p, set);
    // name, minUnit, week, place and theme match; description differs; rule a and source s match.
    expect(diff.unchanged).toBe(5 + 2);
  });
});

describe("ruleSetDiff, any plan and rule set", () => {
  it("the arbitrary's rule set reads back without an Error", () => {
    fc.assert(
      fc.property(planAndRuleSet, ({ ruleSet: set }) => {
        const read = readFile(writeFile(set));
        if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.refusal)}`);
        expect(read.report.filter((entry) => SEVERITY[entry.code] === "error")).toEqual([]);
      }),
    );
  });

  it("every key is unique, and every row's part exists on the side its kind names", () => {
    fc.assert(
      fc.property(planAndRuleSet, ({ plan: p, ruleSet: set }) => {
        const diff = ruleSetDiff(p, set);
        const keys = [...diff.contract, ...diff.parts].map((row) => row.key);
        expect(new Set(keys).size).toBe(keys.length);
        const ids = (list: readonly { readonly id: string }[]) => new Set(list.map((part) => part.id));
        const sides = {
          rules: [ids(p.contract.rules), ids(set.contract.rules)],
          sources: [ids(p.sources), ids(set.sources)],
          templates: [ids(p.templates), ids(set.templates)],
        } as const;
        for (const row of diff.parts) {
          const [inPlan, inSet] = sides[row.list];
          expect([inPlan.has(row.id), inSet.has(row.id)]).toEqual(row.kind === "missing" ? [false, true] : row.kind === "gone" ? [true, false] : [true, true]);
          if (row.kind !== "differs") expect([row.own, row.aspects]).toEqual([false, []]);
        }
      }),
    );
  });
});
