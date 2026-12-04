// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days.ts";
import { failureField, namesDiffer, settingsAnswers, settingsCheckEdit, settingsEdit, settingsWeekChange, type SettingsAnswers } from "../../../src/ui/plan/settings.ts";
import type { CountryMeta, PlanMeta } from "../../../src/ui/worker/protocol.ts";
import { Session } from "../../../src/ui/worker/session.ts";
import { openPlan } from "../../fixtures/open-plan.ts";

const FULL = 480;
const HALF = 240;

const example = readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8");
/** A plan from a rule set whose work week changes on 1 September 2027, within its period January 2027 to January 2028. */
const twoWeeks = readFileSync("examples/plans/muster-ag-2027.urlaub.json", "utf8");

function opened(text: string): { meta: PlanMeta; country: CountryMeta } {
  const session = new Session();
  const { meta } = openPlan(session, text, false);
  const country = session.setupData().countries.find((candidate) => candidate.id === meta.terms.country);
  if (country === undefined) throw new Error("The plan's country is not in the setup data");
  return { meta, country };
}

const { meta, country } = opened(example);
const preset = (): SettingsAnswers => settingsAnswers(meta, country, "de");

describe("settingsAnswers", () => {
  it("presets the example's terms, unit, period, allowance and name", () => {
    expect(preset()).toEqual({
      name: "Beispiel GmbH (ohne Tarifvertrag, Stand 2026)",
      country: "DE",
      state: "BY",
      options: { assumption: true, augsburg: false },
      week: { mon: FULL, tue: FULL, wed: FULL, thu: FULL, fri: FULL, sat: 0, sun: 0 },
      minUnit: HALF,
      period: { kind: "calendarYear", year: 2027 },
      allowance: "30",
      eves: false,
    });
  });

  it("takes the name in the UI language", () => {
    expect(settingsAnswers(meta, country, "en").name).toBe("Beispiel GmbH (no collective agreement, as of 2026)");
  });

  it("writes the allowance with the UI language's decimal mark, and an empty name for a plan without one", () => {
    const halves = { ...meta, allowance: 27 * FULL + HALF, name: undefined };
    expect(settingsAnswers(halves, country, "de")).toMatchObject({ allowance: "27,5", name: "" });
    expect(settingsAnswers(halves, country, "en").allowance).toBe("27.5");
  });

  it("describes the period as New does: a year and January, or else its months", () => {
    const january = { ...meta, period: { from: { year: 2027, month: 1 }, to: { year: 2028, month: 1 } } };
    expect(settingsAnswers(january, country, "de").period).toEqual({ kind: "yearAndJanuary", year: 2027 });
    const custom = { ...meta, period: { from: { year: 2027, month: 4 }, to: { year: 2028, month: 3 } } };
    expect(settingsAnswers(custom, country, "de").period).toEqual({ kind: "custom", from: { year: 2027, month: 4 }, to: { year: 2028, month: 3 } });
  });

  it("presets a rule set plan with two week entries with the entry valid on the period's first day", () => {
    const plan = opened(twoWeeks);
    expect(plan.meta.terms.week).toHaveLength(2);
    expect(settingsAnswers(plan.meta, plan.country, "de").week).toEqual({ mon: FULL, tue: FULL, wed: FULL, thu: FULL, fri: FULL, sat: 0, sun: 0 });
    expect(settingsWeekChange(plan.meta)).toBe(dayFromIso("2027-09-01"));
    expect(settingsWeekChange(meta)).toBeUndefined();
  });
});

describe("settingsEdit", () => {
  it("gives a settings edit without fields when nothing changed", () => {
    expect(settingsEdit(preset(), meta, country, "de")).toEqual({ ok: true, edit: { kind: "settings" } });
  });

  it("gives only the changed fields", () => {
    const answers: SettingsAnswers = { ...preset(), allowance: "28", minUnit: FULL };
    expect(settingsEdit(answers, meta, country, "de")).toEqual({ ok: true, edit: { kind: "settings", allowance: 28 * FULL, minUnit: FULL } });
    const period: SettingsAnswers = { ...preset(), period: { kind: "custom", from: { year: 2027, month: 1 }, to: { year: 2027, month: 6 } } };
    expect(settingsEdit(period, meta, country, "de")).toEqual({
      ok: true,
      edit: { kind: "settings", range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 6 } } },
    });
  });

  it("leaves the period out when its months stay, though it is described another way", () => {
    const same: SettingsAnswers = { ...preset(), period: { kind: "custom", from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } } };
    expect(settingsEdit(same, meta, country, "de")).toEqual({ ok: true, edit: { kind: "settings" } });
  });

  it("leaves the allowance out when its number stays, though it is written another way", () => {
    expect(settingsEdit({ ...preset(), allowance: " 30,0 " }, meta, country, "de")).toEqual({ ok: true, edit: { kind: "settings" } });
  });

  it("sends a state change with the local rules that apply in the new state", () => {
    const answers: SettingsAnswers = { ...preset(), state: "BE" };
    expect(settingsEdit(answers, meta, country, "de")).toEqual({ ok: true, edit: { kind: "settings", state: "BE", options: {} } });
  });

  it("sends a change of the local rules with the state", () => {
    const answers: SettingsAnswers = { ...preset(), options: { assumption: true, augsburg: true } };
    expect(settingsEdit(answers, meta, country, "de")).toEqual({
      ok: true,
      edit: { kind: "settings", state: "BY", options: { assumption: true, augsburg: true } },
    });
  });

  it("leaves the place out when only a false flag of the stored local rules goes", () => {
    expect(settingsEdit({ ...preset(), options: { assumption: true } }, meta, country, "de")).toEqual({ ok: true, edit: { kind: "settings" } });
  });

  it("sends the week only when a weekday changed", () => {
    const unchanged: SettingsAnswers = { ...preset(), week: { ...preset().week } };
    expect(settingsEdit(unchanged, meta, country, "de")).toEqual({ ok: true, edit: { kind: "settings" } });
    const changed: SettingsAnswers = { ...preset(), week: { ...preset().week, fri: HALF } };
    expect(settingsEdit(changed, meta, country, "de")).toEqual({
      ok: true,
      edit: { kind: "settings", week: { mon: FULL, tue: FULL, wed: FULL, thu: FULL, fri: HALF, sat: 0, sun: 0 } },
    });
  });

  it("keeps a rule set plan's week entries while no weekday changed", () => {
    const plan = opened(twoWeeks);
    const answers = settingsAnswers(plan.meta, plan.country, "de");
    expect(settingsEdit({ ...answers, allowance: "20" }, plan.meta, plan.country, "de")).toEqual({ ok: true, edit: { kind: "settings", allowance: 20 * FULL } });
  });

  it("sends a changed name trimmed, and an empty name to remove it", () => {
    expect(settingsEdit({ ...preset(), name: "  Mein Plan " }, meta, country, "de")).toEqual({ ok: true, edit: { kind: "settings", name: "Mein Plan" } });
    expect(settingsEdit({ ...preset(), name: "" }, meta, country, "de")).toEqual({ ok: true, edit: { kind: "settings", name: "" } });
    expect(settingsEdit({ ...preset(), name: "Beispiel GmbH (ohne Tarifvertrag, Stand 2026) " }, meta, country, "de")).toEqual({
      ok: true,
      edit: { kind: "settings" },
    });
  });

  it("gives the allowance's error for an empty allowance", () => {
    expect(settingsEdit({ ...preset(), allowance: "" }, meta, country, "de")).toEqual({ ok: false, field: "allowance", error: "allowanceFormat" });
    expect(settingsEdit({ ...preset(), allowance: "401" }, meta, country, "de")).toEqual({ ok: false, field: "allowance", error: "allowanceRange" });
  });

  it("gives the period's error for a period of 37 months", () => {
    const answers: SettingsAnswers = { ...preset(), period: { kind: "custom", from: { year: 2027, month: 1 }, to: { year: 2030, month: 1 } } };
    expect(settingsEdit(answers, meta, country, "de")).toEqual({ ok: false, field: "period", error: "tooLong" });
  });

  it("gives the first error in the order of the form", () => {
    const answers: SettingsAnswers = { ...preset(), state: undefined, allowance: "" };
    expect(settingsEdit(answers, meta, country, "de")).toEqual({ ok: false, field: "place", error: "noState" });
  });
});

describe("failureField", () => {
  it("names the field of each reason the worker refuses a settings edit for", () => {
    expect(failureField("range")).toBe("period");
    expect(failureField("sourceDays")).toBe("period");
    expect(failureField("allowance")).toBe("allowance");
    expect(failureField("minUnit")).toBe("unit");
    expect(failureField("state")).toBe("place");
    expect(failureField("options")).toBe("place");
    expect(failureField("name")).toBe("name");
    expect(failureField("week")).toBe("form");
    expect(failureField("source")).toBe("form");
  });
});

describe("settingsCheckEdit", () => {
  const firstHalf = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 6 } };
  const custom: SettingsAnswers["period"] = { kind: "custom", ...firstHalf };

  it("is undefined while nothing the warnings are about changed, also with a new name or allowance", () => {
    expect(settingsCheckEdit(preset(), meta, country, "de")).toBeUndefined();
    expect(settingsCheckEdit({ ...preset(), name: "Neu", allowance: "20" }, meta, country, "de")).toBeUndefined();
  });

  it("keeps the changed period and unit whatever the other answers' errors", () => {
    const answers: SettingsAnswers = { ...preset(), period: custom, minUnit: FULL, allowance: "abc", state: undefined };
    expect(settingsCheckEdit(answers, meta, country, "de")).toEqual({ kind: "settings", range: firstHalf, minUnit: FULL });
  });

  it("leaves out a period with an error", () => {
    const answers: SettingsAnswers = { ...preset(), period: { kind: "custom", from: { year: 2027, month: 1 }, to: { year: 2030, month: 1 } }, minUnit: FULL };
    expect(settingsCheckEdit(answers, meta, country, "de")).toEqual({ kind: "settings", minUnit: FULL });
  });

  it("takes a changed week, and a changed state with its local rules", () => {
    const week = { ...preset().week, fri: 0 };
    expect(settingsCheckEdit({ ...preset(), week }, meta, country, "de")).toEqual({ kind: "settings", week });
    expect(settingsCheckEdit({ ...preset(), state: "SN", options: {} }, meta, country, "de")).toEqual({ kind: "settings", state: "SN", options: {} });
  });
});

describe("namesDiffer", () => {
  it("is true only for a name with different texts in German and English", () => {
    expect(namesDiffer(meta)).toBe(true);
    expect(namesDiffer({ ...meta, name: "Plan" })).toBe(false);
    expect(namesDiffer({ ...meta, name: { de: "Plan", en: "Plan" } })).toBe(false);
    expect(namesDiffer({ ...meta, name: undefined })).toBe(false);
  });
});
