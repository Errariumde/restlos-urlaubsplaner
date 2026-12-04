// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { dayFromYmd } from "../../../src/engine/days.ts";
import {
  placeRuleKeys,
  saveRuleSetChoice,
  saveRuleSetLists,
  saveRuleSetStart,
  weekRuns,
} from "../../../src/ui/files/save-rule-set.ts";
import type { CountryMeta, PlanMeta, SourceMeta, TemplateMeta } from "../../../src/ui/worker/protocol.ts";

const FULL = 480;
const HALF = 240;
const WEEK = { mon: FULL, tue: FULL, wed: FULL, thu: FULL, fri: HALF, sat: 0, sun: 0 };

const source = (id: string, type: SourceMeta["type"], de: string, en = de): SourceMeta => ({
  id,
  name: { de, en },
  type,
  color: { slot: "a" },
  visible: true,
});

const template = (id: string, de: string, en = de): TemplateMeta => ({
  id,
  name: { de, en },
  api: 1,
  typst: "0.13",
  sheet: undefined,
  imageKeys: [],
  imageBytes: 0,
  typBytes: 0,
  calls: [],
});

/** A plan in Bavaria with a closure, a partner's plan, school holidays, a time off needed and two templates. */
const meta: PlanMeta = {
  kind: "plan",
  name: { de: "Firma", en: "Company" },
  countryNameKey: "country.DE",
  regionNameKey: "region.DE.BY",
  weekStart: "mon",
  weekend: ["sat", "sun"],
  period: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
  allowance: 30 * FULL,
  minUnit: HALF,
  terms: {
    country: "DE",
    state: "BY",
    options: { assumption: true, augsburg: false },
    week: [
      { from: dayFromYmd(2020, 1, 1), required: { ...WEEK, fri: FULL } },
      { from: dayFromYmd(2027, 1, 1), required: WEEK },
      { from: dayFromYmd(2027, 9, 1), required: { ...WEEK, mon: 0 } },
    ],
  },
  sources: [
    source("closure", "paidClosure", "Betriebsruhe", "Closure"),
    source("partner", "otherPlan", "Urlaub Alex"),
    source("school", "info", "Schulferien", "School holidays"),
    source("doctor", "needed", "Arzt", "Doctor"),
  ],
  rules: [
    { id: "eve", label: { de: "Heiligabend", en: "Christmas Eve" } },
    { id: "nye", label: undefined },
  ],
  templates: [template("wall", "Wandkalender", "Wall calendar"), template("form", "Urlaubsantrag", "Leave request")],
  example: false,
};

const withoutState: PlanMeta = { ...meta, regionNameKey: undefined, terms: { ...meta.terms, state: undefined, options: {} } };

describe("saveRuleSetLists", () => {
  it("lists the sources but the personal ones, the templates, the personal sources and the day rules, in the plan's order", () => {
    expect(saveRuleSetLists(meta, "de")).toEqual({
      sources: [
        { id: "closure", name: "Betriebsruhe" },
        { id: "school", name: "Schulferien" },
      ],
      templates: [
        { id: "wall", name: "Wandkalender" },
        { id: "form", name: "Urlaubsantrag" },
      ],
      personal: [
        { id: "partner", name: "Urlaub Alex" },
        { id: "doctor", name: "Arzt" },
      ],
      placeChoice: true,
      rules: 2,
    });
  });

  it("names the parts in the UI language", () => {
    const lists = saveRuleSetLists(meta, "en");
    expect(lists.sources.map((part) => part.name)).toEqual(["Closure", "School holidays"]);
    expect(lists.templates.map((part) => part.name)).toEqual(["Wall calendar", "Leave request"]);
    expect(lists.personal.map((part) => part.name)).toEqual(["Urlaub Alex", "Doctor"]);
  });

  it("offers no place choice for a region without a state", () => {
    expect(saveRuleSetLists(withoutState, "de").placeChoice).toBe(false);
  });

  it("gives empty lists for a plan without sources and templates", () => {
    const lists = saveRuleSetLists({ ...meta, sources: [], templates: [], rules: [] }, "de");
    expect(lists).toMatchObject({ sources: [], templates: [], personal: [], rules: 0 });
  });
});

describe("saveRuleSetChoice", () => {
  const lists = saveRuleSetLists(meta, "de");

  it("starts with everything checked: the place, every source but the personal ones, every template", () => {
    const start = saveRuleSetStart(lists);
    expect(saveRuleSetChoice(lists, start)).toEqual({ keepPlace: true, sources: ["closure", "school"], templates: ["wall", "form"] });
  });

  it("leaves out an unchecked source, and keeps the plan's order whatever the order of the checks", () => {
    const answers = { keepPlace: true, sources: ["school"], templates: ["form", "wall"] };
    expect(saveRuleSetChoice(lists, answers)).toEqual({ keepPlace: true, sources: ["school"], templates: ["wall", "form"] });
  });

  it("leaves the place out while its box is off", () => {
    const answers = { ...saveRuleSetStart(lists), keepPlace: false };
    expect(saveRuleSetChoice(lists, answers).keepPlace).toBe(false);
  });

  it("never takes a personal source, even when its id is among the checks", () => {
    const answers = { keepPlace: true, sources: ["partner", "closure", "doctor"], templates: [] };
    expect(saveRuleSetChoice(lists, answers)).toEqual({ keepPlace: true, sources: ["closure"], templates: [] });
  });

  it("keeps the region of a plan without a state as it is", () => {
    const plain = saveRuleSetLists(withoutState, "de");
    expect(saveRuleSetChoice(plain, { ...saveRuleSetStart(plain), keepPlace: false }).keepPlace).toBe(true);
  });
});

describe("placeRuleKeys", () => {
  const country: CountryMeta = {
    id: "DE",
    nameKey: "country.DE",
    workWeek: { ...WEEK, fri: FULL },
    regions: [{ id: "BY", nameKey: "region.DE.BY" }],
    localRules: [
      { id: "augsburg", regions: ["BY"], nameKey: "localRule.DE.augsburg", explanationKey: "x", sources: [] },
      { id: "assumption", regions: ["BY"], nameKey: "localRule.DE.assumption", explanationKey: "x", sources: [] },
      { id: "corpusChristi", regions: ["SN"], nameKey: "localRule.DE.corpusChristi", explanationKey: "x", sources: [] },
    ],
  };

  it("names the local rules that are on and apply in the plan's state, in the country's order", () => {
    const on = { ...meta, terms: { ...meta.terms, options: { corpusChristi: true, assumption: true, augsburg: false } } };
    expect(placeRuleKeys(on, country)).toEqual(["localRule.DE.assumption"]);
  });

  it("names none without a state", () => {
    expect(placeRuleKeys({ ...withoutState, terms: { ...withoutState.terms, options: { assumption: true } } }, country)).toEqual([]);
  });
});

describe("weekRuns", () => {
  it("takes the week valid on the period's first day, from Monday, with equal neighbours joined", () => {
    expect(weekRuns(meta)).toEqual([
      { first: "mon", last: "thu", units: FULL },
      { first: "fri", last: "fri", units: HALF },
      { first: "sat", last: "sun", units: 0 },
    ]);
  });

  it("joins a whole week of one amount into one run", () => {
    const flat = { ...meta, terms: { ...meta.terms, week: [{ from: dayFromYmd(2020, 1, 1), required: { mon: FULL, tue: FULL, wed: FULL, thu: FULL, fri: FULL, sat: FULL, sun: FULL } }] } };
    expect(weekRuns(flat)).toEqual([{ first: "mon", last: "sun", units: FULL }]);
  });
});
