// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromYmd } from "../../../../src/engine/days.ts";
import type { Catalog } from "../../../../src/ui/i18n/locale.ts";
import { rowText, runsText, type RowWords } from "../../../../src/ui/plan/rules/row-text.ts";
import type { CountryMeta, FieldValue, RuleSetRowView } from "../../../../src/ui/worker/protocol.ts";

const catalogs: Record<"de" | "en", Catalog> = {
  de: JSON.parse(readFileSync("src/ui/i18n/de.json", "utf8")) as Catalog,
  en: JSON.parse(readFileSync("src/ui/i18n/en.json", "utf8")) as Catalog,
};

const COUNTRY: CountryMeta = {
  id: "DE",
  nameKey: "country.DE",
  workWeek: { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 },
  regions: [
    { id: "BY", nameKey: "region.DE.BY" },
    { id: "BE", nameKey: "region.DE.BE" },
  ],
  localRules: [{ id: "augsburg", regions: ["BY"], nameKey: "localRule.DE.augsburg", explanationKey: "localRule.DE.augsburg.help", sources: [] }],
};

/** The words of `locale` through the real catalogs, with the country's data or without; a missing key or argument throws. */
function words(locale: "de" | "en", withCountry = true): RowWords {
  return {
    t: (key, args) => {
      const message = catalogs[locale][key];
      if (message === undefined) throw new Error(`${key} is missing in ${locale}`);
      return String(new IntlMessageFormat(message, locale).format(args));
    },
    locale,
    country: withCountry ? COUNTRY : undefined,
  };
}

const FULL = 480;
const HALF = 240;
const WEEK = { mon: FULL, tue: FULL, wed: FULL, thu: FULL, fri: HALF, sat: 0, sun: 0 };
const FIVE = { mon: FULL, tue: FULL, wed: FULL, thu: FULL, fri: FULL, sat: 0, sun: 0 };

const part = (rest: Partial<RuleSetRowView> & Pick<RuleSetRowView, "group" | "kind">): RuleSetRowView => ({
  key: "rule:x",
  own: false,
  checked: true,
  name: undefined,
  id: "x",
  aspects: [],
  ...rest,
});

const field = (inRuleSet: FieldValue, inPlan: FieldValue, checked = true): RuleSetRowView => ({
  key: `contract:${inRuleSet.field}`,
  group: "contract",
  kind: "field",
  own: false,
  checked,
  name: undefined,
  id: undefined,
  aspects: [],
  inRuleSet,
  inPlan,
});

describe("rowText of a part", () => {
  it("names a rule by its label and says how the file differs", () => {
    const missing = part({ group: "rules", kind: "missing", name: { de: "Betriebsruhe", en: "Closure" } });
    expect(rowText(missing, words("de"))).toEqual({ label: "Betriebsruhe – nicht in deinem Plan", lines: [], hint: undefined });
    expect(rowText(missing, words("en")).label).toBe("Closure – not in your plan");
    const gone = part({ group: "rules", kind: "gone", name: { de: "Rosenmontag", en: "Carnival Monday" } });
    expect(rowText(gone, words("de")).label).toBe("Rosenmontag – nicht mehr im Regelwerk");
    expect(rowText(gone, words("en")).label).toBe("Carnival Monday – no longer in the rule set");
  });

  it("names a rule without a label by its id, as the day detail does", () => {
    const row = part({ group: "rules", kind: "differs", id: "heiligabend", aspects: ["match"] });
    expect(rowText(row, words("de")).label).toBe("heiligabend – anders als in deinem Plan");
    expect(rowText(row, words("en")).label).toBe("heiligabend – differs from your plan");
  });

  it("lists what differs of a rule, a source and a template, one line each", () => {
    const rule = part({ group: "rules", kind: "differs", name: { de: "Heiligabend" }, aspects: ["label", "match", "validity", "effect", "part", "note", "references"] });
    expect(rowText(rule, words("de")).lines).toEqual([
      "Anderer Name",
      "Andere Tage",
      "Andere Gültigkeit",
      "Andere Wirkung",
      "Anderer Tagesteil",
      "Andere Notiz",
      "Andere Grundlagen",
    ]);
    expect(rowText(rule, words("en")).lines).toEqual([
      "Different name",
      "Different days",
      "Different validity",
      "Different effect",
      "Different part of the day",
      "Different note",
      "Different references",
    ]);
    const source = part({ key: "source:kita", group: "sources", kind: "differs", name: { de: "Kita" }, aspects: ["type", "entries"] });
    expect(rowText(source, words("de")).lines).toEqual(["Andere Art", "Andere Einträge"]);
    expect(rowText(source, words("en")).lines).toEqual(["Different type", "Different entries"]);
    const template = part({ key: "template:a", group: "templates", kind: "differs", name: { de: "Antrag" }, aspects: ["name", "code", "images"] });
    expect(rowText(template, words("de")).lines).toEqual(["Anderer Name", "Anderer Vorlagentext", "Andere Bilder"]);
    expect(rowText(template, words("en")).lines).toEqual(["Different name", "Different template code", "Different images"]);
  });

  it("says that an own part of the plan was made there, per list", () => {
    const own = (group: "rules" | "sources" | "templates"): RuleSetRowView => part({ group, kind: "differs", own: true, checked: false, name: { de: "X" }, aspects: [] });
    expect(rowText(own("rules"), words("de")).lines).toEqual(["Die Tagesregel in deinem Plan hast du selbst angelegt."]);
    expect(rowText(own("sources"), words("de")).lines).toEqual(["Die Quelle in deinem Plan hast du selbst angelegt."]);
    expect(rowText(own("templates"), words("de")).lines).toEqual(["Die Vorlage in deinem Plan hast du selbst angelegt."]);
    expect(rowText(own("sources"), words("en")).lines).toEqual(["You made the source in your plan yourself."]);
    expect(rowText(own("sources"), words("de")).hint).toBeUndefined();
  });

  it("takes the name in the UI language", () => {
    const row = part({ group: "sources", kind: "missing", name: { de: "Schulferien", en: "School holidays" } });
    expect(rowText(row, words("de")).label).toBe("Schulferien – nicht in deinem Plan");
    expect(rowText(row, words("en")).label).toBe("School holidays – not in your plan");
  });
});

describe("rowText of a contract field", () => {
  it("the name: both names, and the hint while it starts unchecked", () => {
    const row = field({ field: "name", value: { de: "Firma 2027", en: "Company 2027" } }, { field: "name", value: { de: "Mein Plan" } }, false);
    expect(rowText(row, words("de"))).toEqual({
      label: "Name – anders als in deinem Plan",
      lines: ["Im Regelwerk: Firma 2027", "In deinem Plan: Mein Plan"],
      hint: "Dein Plan kann einen eigenen Namen haben. Mit Häkchen bekommt er den Namen des Regelwerks.",
    });
    expect(rowText(row, words("en"))).toEqual({
      label: "Name – differs from your plan",
      lines: ["In the rule set: Company 2027", "In your plan: Mein Plan"],
      hint: "Your plan may have a name of its own. Checked, it takes the rule set's name.",
    });
    expect(rowText({ ...row, checked: true }, words("de")).hint).toBeUndefined();
  });

  it("the description, also when one side has none", () => {
    const row = field({ field: "description", value: { de: "Neu" } }, { field: "description", value: undefined });
    expect(rowText(row, words("de"))).toEqual({
      label: "Beschreibung – anders als in deinem Plan",
      lines: ["Im Regelwerk: Neu", "In deinem Plan: ohne Beschreibung"],
      hint: undefined,
    });
    expect(rowText(row, words("en")).lines).toEqual(["In the rule set: Neu", "In your plan: no description"]);
    const unnamed = field({ field: "name", value: undefined }, { field: "name", value: { de: "Alt" } });
    expect(rowText(unnamed, words("de")).lines).toEqual(["Im Regelwerk: ohne Namen", "In deinem Plan: Alt"]);
  });

  it("the smallest leave unit, as its select names it", () => {
    const row = field({ field: "minUnit", value: HALF }, { field: "minUnit", value: FULL });
    expect(rowText(row, words("de"))).toEqual({
      label: "Kleinste Urlaubseinheit – anders als in deinem Plan",
      lines: ["Im Regelwerk: Halbe Tage", "In deinem Plan: Nur ganze Tage"],
      hint: undefined,
    });
    expect(rowText(row, words("en")).lines).toEqual(["In the rule set: Half days", "In your plan: Whole days only"]);
    expect(rowText(field({ field: "minUnit", value: 120 }, { field: "minUnit", value: HALF }), words("de")).lines[0]).toBe("Im Regelwerk: ¼ Tag");
  });

  it("the work week, as runs of days, a later entry with its first day, and the hint", () => {
    const later = dayFromYmd(2027, 7, 1);
    const row = field(
      { field: "week", value: [{ from: dayFromYmd(2027, 1, 1), required: WEEK }, { from: later, required: FIVE }] },
      { field: "week", value: [{ from: dayFromYmd(2027, 1, 1), required: FIVE }] },
      false,
    );
    expect(rowText(row, words("de"))).toEqual({
      label: "Arbeitswoche – anders als in deinem Plan",
      lines: ["Im Regelwerk: Mo–Do ganz, Fr halb und Sa–So frei; ab 1. Juli 2027: Mo–Fr ganz und Sa–So frei", "In deinem Plan: Mo–Fr ganz und Sa–So frei"],
      hint: "Deine Woche kann von der des Regelwerks abweichen, zum Beispiel bei Teilzeit. Mit Häkchen gilt die Woche des Regelwerks.",
    });
    const en = rowText(row, words("en"));
    expect(en.label).toBe("Work week – differs from your plan");
    expect(en.lines).toEqual(["In the rule set: Mon–Thu full, Fri half and Sat–Sun free; from 1 July 2027: Mon–Fri full and Sat–Sun free", "In your plan: Mon–Fri full and Sat–Sun free"]);
    expect(en.hint).toBe("Your week may differ from the rule set's, for example for part-time work. Checked, the rule set's week applies.");
  });

  it("the place, as the state and the local rules that are on, and the hint", () => {
    const row = field(
      { field: "place", state: "BY", options: { augsburg: true } },
      { field: "place", state: "BE", options: undefined },
      false,
    );
    expect(rowText(row, words("de"))).toEqual({
      label: "Arbeitsort – anders als in deinem Plan",
      lines: ["Im Regelwerk: Bayern; örtliche Feiertage: Stadt Augsburg (Augsburger Friedensfest)", "In deinem Plan: Berlin"],
      hint: "Dein Arbeitsort kann von dem des Regelwerks abweichen. Mit Häkchen gelten das Bundesland und die örtlichen Feiertage des Regelwerks.",
    });
    expect(rowText(row, words("en")).lines[1]).toBe("In your plan: Berlin");
    expect(rowText(row, words("en")).hint).toBe("Your place of work may differ from the rule set's. Checked, the rule set's state and local holidays apply.");
    const off = field({ field: "place", state: "BY", options: { augsburg: false } }, { field: "place", state: undefined, options: undefined });
    expect(rowText(off, words("de")).lines).toEqual(["Im Regelwerk: Bayern", "In deinem Plan: ohne Bundesland"]);
    expect(rowText(off, words("en")).lines).toEqual(["In the rule set: Bavaria", "In your plan: no state"]);
  });

  it("the place names only the local rules of its state", () => {
    // Augsburg's rule is on, but it applies only in Bavaria.
    const row = field({ field: "place", state: "BE", options: { augsburg: true } }, { field: "place", state: "BY", options: { augsburg: true } });
    expect(rowText(row, words("de")).lines).toEqual(["Im Regelwerk: Berlin", "In deinem Plan: Bayern; örtliche Feiertage: Stadt Augsburg (Augsburger Friedensfest)"]);
  });

  it("the place without the country's data names the state by its id", () => {
    const row = field({ field: "place", state: "BY", options: { augsburg: true } }, { field: "place", state: "BE", options: undefined });
    expect(rowText(row, words("de", false)).lines).toEqual(["Im Regelwerk: BY; örtliche Feiertage: augsburg", "In deinem Plan: BE"]);
  });

  it("the color scheme only says that it differs", () => {
    const row = field({ field: "theme" }, { field: "theme" });
    expect(rowText(row, words("de"))).toEqual({ label: "Farbschema – anders als in deinem Plan", lines: ["Im Regelwerk: anders"], hint: undefined });
    expect(rowText(row, words("en"))).toEqual({ label: "Color scheme – differs from your plan", lines: ["In the rule set: different"], hint: undefined });
  });
});

describe("runsText", () => {
  it("joins the runs of a week as Plan settings names the amounts", () => {
    const runs = [
      { first: "mon", last: "thu", units: FULL },
      { first: "fri", last: "fri", units: 360 },
      { first: "sat", last: "sun", units: 0 },
    ] as const;
    expect(runsText(runs, words("de"))).toBe("Mo–Do ganz, Fr ¾ und Sa–So frei");
    expect(runsText(runs, words("en"))).toBe("Mon–Thu full, Fri ¾ and Sat–Sun free");
  });
});
