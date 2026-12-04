// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days";
import { LIMITS, utf8Length } from "../../../src/engine/file/limits";
import { readFile } from "../../../src/engine/file/read";
import { SEVERITY } from "../../../src/engine/file/severity";
import type { PlanFile, RuleSetFile } from "../../../src/engine/file/types";
import { isPersonal, prepareSave, toRuleSet, writeFile } from "../../../src/engine/file/write";
import { fileModel, planFileModel } from "./arbitraries";

const d = dayFromIso;

// Written with scrambled key order on purpose: the writer must put the keys in the canonical order.
const MODEL: PlanFile = {
  plan: {
    notes: [{ text: "Bring the passport", day: d("2027-03-02") }],
    overrides: [{ part: "start", required: 120, day: d("2027-03-04") }],
    days: [
      { take: 480, day: d("2027-03-01") },
      { part: "end", take: 240, day: d("2027-03-03") },
    ],
    allowance: 14_640,
    range: { to: { month: 12, year: 2027 }, from: { month: 1, year: 2027 } },
  },
  theme: null,
  templates: [
    {
      images: [{ data: "iVBORw0KGgo=", type: "image/png", name: "logo.png" }],
      typ: "#set page()",
      typst: "0.13",
      api: 1,
      name: "Year",
      origin: "rs",
      id: "t1",
    },
  ],
  sources: [
    {
      entries: [
        { required: 0, name: "Bridge day", date: d("2027-05-14") },
        { part: "start", required: 240, except: [d("2028-10-31")], validUntil: 2028, validFrom: 2027, match: { type: "fixed", month: 10, day: 31 } },
      ],
      visible: true,
      color: { slot: "green" },
      type: "holiday",
      name: "Company",
      origin: "rs",
      id: "company",
    },
    {
      entries: [
        { kind: "leave", to: 240, from: 0, date: d("2027-03-01") },
        { kind: "mandatory", to: 240, from: 120, name: { en: "Half", de: "Halb" }, date: d("2027-03-02") },
      ],
      plan: { revision: 4, name: "Partner", id: "pp" },
      visible: false,
      color: { rgb: "#aabbcc" },
      type: "otherPlan",
      name: "Partner",
      id: "partner",
    },
  ],
  contract: {
    rules: [
      {
        references: ["law"],
        part: "end",
        requiredAtMost: 240,
        validFrom: 2020,
        match: { month: 12, type: "fixed", day: 24 },
        label: { en: "Christmas Eve", de: "Heiligabend" },
        origin: "rs",
        id: "xmas",
      },
      {
        mandatory: 480,
        match: { weekdays: ["fri", "mon"], to: { offset: 1, type: "easter" }, from: { offset: -2, type: "easter" }, type: "range" },
        id: "easter",
      },
    ],
    week: [{ required: { sun: 0, sat: 0, fri: 480, thu: 480, wed: 480, tue: 480, mon: 480 }, from: d("2020-01-01") }],
    minUnit: 15,
    region: { options: { augsburg: false, assumption: true }, state: "BY", country: "DE" },
    references: { law: { checked: d("2026-01-02"), url: "https://example.org/law", version: "2020", title: "Law" } },
    name: "Contract",
  },
  ruleSet: { revision: 2, name: "Base", id: "rs" },
  revision: 3,
  id: "p1",
  kind: "plan",
};

const EXPECTED = `{
  "schema": "restlos/1",
  "kind": "plan",
  "id": "p1",
  "revision": 3,
  "ruleSet": {
    "id": "rs",
    "name": "Base",
    "revision": 2
  },
  "contract": {
    "name": "Contract",
    "references": {
      "law": {
        "title": "Law",
        "version": "2020",
        "url": "https://example.org/law",
        "checked": "2026-01-02"
      }
    },
    "region": {
      "country": "DE",
      "state": "BY",
      "options": {
        "assumption": true,
        "augsburg": false
      }
    },
    "minUnit": "1/32",
    "week": [
      {
        "from": "2020-01-01",
        "required": {
          "mon": "1",
          "tue": "1",
          "wed": "1",
          "thu": "1",
          "fri": "1",
          "sat": "0",
          "sun": "0"
        }
      }
    ],
    "rules": [
      {
        "id": "xmas",
        "origin": "rs",
        "label": {
          "en": "Christmas Eve",
          "de": "Heiligabend"
        },
        "match": {
          "type": "fixed",
          "month": 12,
          "day": 24
        },
        "validFrom": 2020,
        "requiredAtMost": "1/2",
        "part": "end",
        "references": [
          "law"
        ]
      },
      {
        "id": "easter",
        "match": {
          "type": "range",
          "from": {
            "type": "easter",
            "offset": -2
          },
          "to": {
            "type": "easter",
            "offset": 1
          },
          "weekdays": [
            "fri",
            "mon"
          ]
        },
        "mandatory": "1"
      }
    ]
  },
  "sources": [
    {
      "id": "company",
      "origin": "rs",
      "name": "Company",
      "type": "holiday",
      "color": {
        "slot": "green"
      },
      "visible": true,
      "entries": [
        {
          "date": "2027-05-14",
          "name": "Bridge day",
          "required": "0"
        },
        {
          "match": {
            "type": "fixed",
            "month": 10,
            "day": 31
          },
          "validFrom": 2027,
          "validUntil": 2028,
          "except": [
            "2028-10-31"
          ],
          "required": "1/2",
          "part": "start"
        }
      ]
    },
    {
      "id": "partner",
      "name": "Partner",
      "type": "otherPlan",
      "color": {
        "rgb": "#aabbcc"
      },
      "visible": false,
      "plan": {
        "id": "pp",
        "name": "Partner",
        "revision": 4
      },
      "entries": [
        {
          "date": "2027-03-01",
          "from": "0",
          "to": "1/2",
          "kind": "leave"
        },
        {
          "date": "2027-03-02",
          "name": {
            "en": "Half",
            "de": "Halb"
          },
          "from": "1/4",
          "to": "2/4",
          "kind": "mandatory"
        }
      ]
    }
  ],
  "templates": [
    {
      "id": "t1",
      "origin": "rs",
      "name": "Year",
      "api": 1,
      "typst": "0.13",
      "typ": "#set page()",
      "images": [
        {
          "name": "logo.png",
          "type": "image/png",
          "data": "iVBORw0KGgo="
        }
      ]
    }
  ],
  "theme": null,
  "plan": {
    "range": {
      "from": "2027-01",
      "to": "2027-12"
    },
    "allowance": "61/2",
    "days": [
      {
        "date": "2027-03-01",
        "take": "1"
      },
      {
        "date": "2027-03-03",
        "take": "1/2",
        "part": "end"
      }
    ],
    "overrides": [
      {
        "date": "2027-03-04",
        "required": "1/4",
        "part": "start"
      }
    ],
    "notes": [
      {
        "date": "2027-03-02",
        "text": "Bring the passport"
      }
    ]
  }
}
`;

describe("writeFile", () => {
  it("writes a plan file in the canonical order", () => {
    expect(writeFile(MODEL)).toBe(EXPECTED);
  });
  it("ends with one line break and has no byte-order mark", () => {
    const text = writeFile(MODEL);
    expect(text.endsWith("}\n")).toBe(true);
    expect(text.charCodeAt(0)).toBe("{".charCodeAt(0));
  });
  it("writes the lists even when empty and omits empty references", () => {
    const file: RuleSetFile = {
      kind: "ruleSet",
      id: "r",
      revision: 1,
      contract: { references: {}, region: { country: "DE" }, minUnit: 240, week: MODEL.contract.week, rules: [] },
      sources: [],
      templates: [],
      theme: { b: 1, a: [true] },
    };
    const parsed = JSON.parse(writeFile(file)) as Record<string, unknown>;
    expect(Object.keys(parsed)).toEqual(["schema", "kind", "id", "revision", "contract", "sources", "templates", "theme"]);
    expect(Object.keys(parsed["contract"] as object)).toEqual(["region", "minUnit", "week", "rules"]);
    expect(parsed["theme"]).toEqual({ b: 1, a: [true] });
  });
  it("is read back to the same model", () => {
    const result = readFile(writeFile(MODEL));
    expect(result.ok && result.report).toEqual([]);
    expect(writeFile(result.ok ? result.file : MODEL)).toBe(EXPECTED);
  });
});

describe("writeFile at the size limit", () => {
  /** MODEL with a note of `length` characters `unit`. */
  const noted = (length: number, unit = "x"): PlanFile => ({ ...MODEL, plan: { ...MODEL.plan, notes: [{ day: d("2027-03-02"), text: unit.repeat(length) }] } });
  const bytes = (file: PlanFile): number => utf8Length(JSON.stringify(JSON.parse(writeFile(file)), null, 2)) + 1;
  const compact = (file: PlanFile): string => `${JSON.stringify(JSON.parse(writeFile(file)))}\n`;
  /** How many characters of one byte take the indented text to the limit. */
  const fill = LIMITS.fileBytes - bytes(noted(0));

  it("indents below the limit and at it", () => {
    for (const length of [fill - 1, fill]) {
      const text = writeFile(noted(length));
      expect(text.startsWith('{\n  "schema"')).toBe(true);
      expect(utf8Length(text)).toBe(LIMITS.fileBytes - fill + length);
    }
  });

  it("writes the same JSON without indentation above it, with one final line break", () => {
    const file = noted(fill + 1);
    const text = writeFile(file);
    expect(text).toBe(compact(file));
    expect(text.indexOf("\n")).toBe(text.length - 1);
    expect(utf8Length(text)).toBeLessThan(LIMITS.fileBytes);
  });

  it("counts UTF-8 bytes", () => {
    const half = Math.floor(fill / 2);
    expect(writeFile(noted(half, "ä")).startsWith("{\n")).toBe(true);
    expect(writeFile(noted(half + 1, "ä")).startsWith('{"schema"')).toBe(true);
    const third = Math.floor(fill / 3);
    expect(writeFile(noted(third, "€")).startsWith("{\n")).toBe(true);
    expect(writeFile(noted(third + 1, "€")).startsWith('{"schema"')).toBe(true);
  });

  it("a compact file of nearly the limit, whose indented text is far over it, is written and read again", () => {
    const entries = Array.from({ length: 2000 }, (_, i) => ({ date: d("2027-01-01") + (i % 300), from: 0, to: 480, kind: "leave", name: "n".repeat(135) + String(i) }) as const);
    const partner = MODEL.sources[1];
    if (partner?.type !== "otherPlan") throw new Error("MODEL changed");
    const sources = Array.from({ length: 24 }, (_, i) => ({ ...partner, id: `p${String(i)}`, entries }));
    const model: PlanFile = { ...MODEL, sources };
    const opened = readFile(compact(model));
    if (!opened.ok) throw new Error(`Not read: ${opened.refusal.code}`);
    const indented = utf8Length(JSON.stringify(JSON.parse(compact(model)), null, 2));
    expect(indented).toBeGreaterThan(LIMITS.fileBytes);
    const text = writeFile(prepareSave(opened.file));
    expect(utf8Length(text)).toBeGreaterThan(0.8 * LIMITS.fileBytes);
    expect(utf8Length(text)).toBeLessThanOrEqual(LIMITS.fileBytes);
    expect(readFile(text)).toMatchObject({ ok: true, report: opened.report });
    expect(writeFile(prepareSave(opened.file))).toBe(text);
  }, 30_000);
});

describe("prepareSave", () => {
  it("raises the revision and leaves the rest alone", () => {
    const saved = prepareSave(MODEL);
    expect(saved).toEqual({ ...MODEL, revision: 4 });
    expect(MODEL.revision).toBe(3);
  });
  it("gives a new id and revision 1 with a new id", () => {
    expect(prepareSave(MODEL, "copy")).toEqual({ ...MODEL, id: "copy", revision: 1 });
  });
  it("is never done by writeFile", () => {
    expect(JSON.parse(writeFile(MODEL))).toMatchObject({ revision: 3 });
  });
  it("keeps the largest safe revision instead of raising it beyond (R18)", () => {
    const saved = prepareSave({ ...MODEL, revision: Number.MAX_SAFE_INTEGER });
    expect(saved.revision).toBe(Number.MAX_SAFE_INTEGER);
    expect(readFile(writeFile(saved))).toMatchObject({ ok: true, file: { revision: Number.MAX_SAFE_INTEGER } });
    expect(prepareSave({ ...MODEL, revision: Number.MAX_SAFE_INTEGER - 1 }).revision).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("writeFile and sorted lists", () => {
  // MODEL with more entries, in the order the reader produces.
  const partner = MODEL.sources[1];
  if (partner?.type !== "otherPlan") throw new Error("MODEL changed");
  const sorted: PlanFile = {
    ...MODEL,
    sources: [
      MODEL.sources[0] ?? partner,
      { ...partner, entries: [...partner.entries, { kind: "leave", from: 240, to: 480, date: d("2027-03-02") }] },
    ],
    plan: {
      ...MODEL.plan,
      overrides: [...MODEL.plan.overrides, { required: 0, day: d("2027-03-05") }],
      notes: [...MODEL.plan.notes, { text: "Back home", day: d("2027-03-09") }],
    },
  };
  const reversed = <T>(list: readonly T[]): T[] => [...list].reverse();
  const unsorted: PlanFile = {
    ...sorted,
    sources: sorted.sources.map((source) => ({ ...source, entries: reversed(source.entries) }) as PlanFile["sources"][number]),
    plan: { ...sorted.plan, days: reversed(sorted.plan.days), overrides: reversed(sorted.plan.overrides), notes: reversed(sorted.plan.notes) },
  };
  it("writes days, overrides and notes by date, and source entries as the reader sorts them (R19)", () => {
    expect(writeFile(unsorted)).toBe(writeFile(sorted));
    const json = JSON.parse(writeFile(unsorted)) as { plan: { days: { date: string }[] }; sources: { entries: Record<string, unknown>[] }[] };
    expect(json.plan.days.map((day) => day.date)).toEqual(["2027-03-01", "2027-03-03"]);
    expect(json.sources[0]?.entries.map((entry) => ("date" in entry ? "date" : "match"))).toEqual(["date", "match"]);
    expect(json.sources[1]?.entries.map((entry) => `${String(entry["date"])} ${String(entry["from"])}`)).toEqual(["2027-03-01 0", "2027-03-02 1/4", "2027-03-02 1/2"]);
  });
  it("reads back what it wrote from an unsorted model as the sorted model", () =>
    expect(readFile(writeFile(unsorted))).toEqual({ ok: true, file: sorted, report: [], positions: expect.any(Map) as unknown }));
});

describe("toRuleSet", () => {
  it("drops the plan, the rule set reference, origins and personal sources", () => {
    const ruleSet = toRuleSet(MODEL, "mine");
    expect(ruleSet.kind).toBe("ruleSet");
    expect(ruleSet.id).toBe("mine");
    expect(ruleSet.revision).toBe(1);
    expect("plan" in ruleSet).toBe(false);
    expect("ruleSet" in ruleSet).toBe(false);
    expect(ruleSet.sources.map((source) => source.id)).toEqual(["company"]);
    const text = writeFile(ruleSet);
    expect(text).not.toContain("origin");
    expect(text).not.toContain("otherPlan");
    expect(text).not.toContain('"plan"');
    expect(readFile(text)).toEqual({ ok: true, file: expect.objectContaining({ kind: "ruleSet", id: "mine" }) as unknown, report: [], positions: expect.any(Map) as unknown });
  });
  it("drops needed sources and writes no origin whatever the model contains", () => {
    const needed: PlanFile = {
      ...MODEL,
      sources: [
        ...MODEL.sources,
        { id: "kita", name: "Kita", type: "needed", color: { slot: "red" }, visible: true, entries: [{ date: d("2027-03-01"), take: 480 }] },
      ],
    };
    const text = writeFile(toRuleSet(needed, "x"));
    expect(text).not.toContain("needed");
    // A rule-set model that still carries origins is written without them.
    const sloppy = { ...toRuleSet(MODEL, "x"), contract: MODEL.contract, sources: MODEL.sources, templates: MODEL.templates };
    const written = writeFile(sloppy);
    expect(written).not.toContain("origin");
    expect(written).not.toContain("otherPlan");
    expect(readFile(written)).toMatchObject({ ok: true, report: [] });
  });
  it("toRuleSet without the place keeps the country alone", () => {
    const file: PlanFile = { ...MODEL, contract: { ...MODEL.contract, region: { country: "DE", state: "BY", options: { augsburg: true } } } };
    const all = toRuleSet(file, "r");
    const choice = { keepPlace: false, sources: file.sources.map((source) => source.id), templates: file.templates.map((template) => template.id) };
    const placeless = toRuleSet(file, "r", choice);
    expect(placeless.contract.region).toStrictEqual({ country: "DE" });
    expect({ ...placeless, contract: { ...placeless.contract, region: all.contract.region } }).toEqual(all);
    expect(toRuleSet(file, "r", { ...choice, keepPlace: true })).toEqual(all);
  });
  it("toRuleSet takes only the chosen sources and templates", () => {
    const partner = MODEL.sources[1];
    const template = MODEL.templates[0];
    if (partner === undefined || template === undefined) throw new Error("MODEL changed");
    expect(isPersonal(partner)).toBe(true);
    const base = { name: "Source", color: { slot: "blue" }, visible: true };
    const file: PlanFile = {
      ...MODEL,
      sources: [
        { ...base, id: "a", type: "info", entries: [{ date: d("2027-03-01") }] },
        { ...base, id: "b", type: "mandatory", origin: "rs", entries: [{ date: d("2027-03-02"), take: 480 }] },
        { ...partner, id: "p" },
      ],
      templates: [
        { ...template, id: "t1" },
        { ...template, id: "t2", origin: "rs" },
      ],
    };
    const ruleSet = toRuleSet(file, "r", { keepPlace: true, sources: ["b", "p"], templates: ["t2"] });
    expect(ruleSet.sources.map((source) => source.id)).toEqual(["b"]);
    expect(ruleSet.templates.map((t) => t.id)).toEqual(["t2"]);
    expect(ruleSet.sources.some((source) => "origin" in source)).toBe(false);
    expect(ruleSet.templates.some((t) => "origin" in t)).toBe(false);
  });
  it("a rule set of the choice reads back", () => {
    const withChoice = planFileModel.chain((file) =>
      fc
        .record({
          keepPlace: fc.boolean(),
          sources: fc.subarray(file.sources.map((source) => source.id)),
          templates: fc.subarray(file.templates.map((t) => t.id)),
        })
        .map((choice) => ({ file, choice })),
    );
    fc.assert(
      fc.property(withChoice, ({ file, choice }) => {
        const ruleSet = toRuleSet(file, "r", choice);
        const personal = new Set(file.sources.filter(isPersonal).map((source) => source.id));
        for (const source of ruleSet.sources) expect([choice.sources.includes(source.id), personal.has(source.id)]).toEqual([true, false]);
        for (const t of ruleSet.templates) expect(choice.templates.includes(t.id)).toBe(true);
        if (!choice.keepPlace) expect(ruleSet.contract.region).toStrictEqual({ country: file.contract.region.country });
        const result = readFile(writeFile(ruleSet));
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.file.kind).toBe("ruleSet");
        expect(result.report.filter((entry) => SEVERITY[entry.code] === "error")).toEqual([]);
      }),
    );
  });
});

describe("read(write(x))", () => {
  it("gives the model back with an empty report", () => {
    fc.assert(
      fc.property(fileModel, (file) => {
        expect(readFile(writeFile(file))).toEqual({ ok: true, file, report: [], positions: expect.any(Map) as unknown });
      }),
      { numRuns: 300 },
    );
  });
});
