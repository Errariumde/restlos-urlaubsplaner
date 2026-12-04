// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The answers of the Plan settings dialog (docs/dev/en/reference/plan-settings.md): their presets from the plan's
// meta, and the settings edit of what the reader changed in them.
import type { PlanPeriod } from "../../engine/counting/types.ts";
import { WEEKDAYS, dayFromYmd } from "../../engine/days.ts";
import type { EditFailure } from "../../engine/file/edit.ts";
import { textFor } from "../../engine/file/text.ts";
import { UNITS_PER_DAY, type Units } from "../../engine/weight.ts";
import { choiceOf, laterWeekChange, weekOn } from "../files/new-bases.ts";
import { parseAllowance, periodOf, type NewAnswers } from "../files/new-setup.ts";
import type { CountryMeta, PlanMeta, SettingsEdit } from "../worker/protocol.ts";

/** What the reader has entered in the Plan settings dialog: New's answers and the plan's name. `eves` is unused. */
export interface SettingsAnswers extends NewAnswers {
  /** The contract name as typed; empty for none. */
  name: string;
}

/** The field an error shows under; `form` for one without a field, shown above the fieldsets. */
export type SettingsField = "name" | "place" | "unit" | "period" | "allowance" | "form";

/** The error codes of `parseAllowance`, as `setupOf` names them and the allowance's message selects them. */
const ALLOWANCE_ERRORS = { format: "allowanceFormat", range: "allowanceRange", decimals: "allowanceDecimals" } as const;

const firstDayOf = (range: PlanPeriod): number => dayFromYmd(range.from.year, range.from.month, 1);

/** The allowance in days with at most two decimal places, with the decimal mark of `lang`. */
function allowanceText(units: Units, lang: "de" | "en"): string {
  const text = String(Math.round((units * 100) / UNITS_PER_DAY) / 100);
  return lang === "de" ? text.replace(".", ",") : text;
}

/**
 * The presets of the dialog: the plan's name in `lang`, its state and local rules as stored, the week of the entry
 * valid on the period's first day, its smallest leave unit, its period as New describes it, and its allowance.
 */
export function settingsAnswers(meta: PlanMeta, country: CountryMeta, lang: "de" | "en"): SettingsAnswers {
  const { terms } = meta;
  return {
    name: meta.name === undefined ? "" : textFor(meta.name, lang),
    country: country.id,
    state: terms.state,
    options: { ...terms.options },
    week: weekOn(terms.week, firstDayOf(meta.period)),
    minUnit: meta.minUnit,
    period: choiceOf(meta.period),
    allowance: allowanceText(meta.allowance, lang),
    eves: false,
  };
}

/** The day a later week entry of the plan starts within its period, for the line above the week. */
export function settingsWeekChange(meta: PlanMeta): number | undefined {
  return laterWeekChange(meta.terms.week, meta.period);
}

/** The local rules of `country` that apply in `state`, with the flags `options` gives them; the others go. */
function applying(country: CountryMeta, state: string | undefined, options: Readonly<Record<string, boolean>>): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  if (state === undefined) return result;
  for (const rule of country.localRules) {
    if (rule.regions.includes(state) && options[rule.id] === true) result[rule.id] = true;
  }
  return result;
}

const sameKeys = (a: Readonly<Record<string, boolean>>, b: Readonly<Record<string, boolean>>): boolean => {
  const left = Object.keys(a).sort();
  const right = Object.keys(b).sort();
  return left.length === right.length && left.every((key, index) => key === right[index]);
};

const samePeriod = (a: PlanPeriod, b: PlanPeriod): boolean =>
  a.from.year === b.from.year && a.from.month === b.from.month && a.to.year === b.to.year && a.to.month === b.to.month;

/**
 * The settings edit of what `answers` change against the presets of `meta`, or the first error in the order of the
 * form: `noState` on `place`, the period's codes of `periodOf` on `period`, and the allowance's codes of `setupOf`
 * on `allowance`. Only what changed goes in: the name, trimmed, when its text changed, an empty name removing it;
 * the state together with the local rules that are on and apply in it, when either changed; the week only when a
 * weekday changed, so a plan keeps its own week entries otherwise; the unit; the period when its months changed;
 * and the allowance when its number changed. Nothing changed gives `{ kind: "settings" }`.
 */
export function settingsEdit(
  answers: SettingsAnswers,
  meta: PlanMeta,
  country: CountryMeta,
  lang: "de" | "en",
): { ok: true; edit: SettingsEdit } | { ok: false; field: SettingsField; error: string } {
  const preset = settingsAnswers(meta, country, lang);
  if (country.regions.length > 0 && !country.regions.some((region) => region.id === answers.state)) {
    return { ok: false, field: "place", error: "noState" };
  }
  const period = periodOf(answers.period);
  if (!period.ok) return { ok: false, field: "period", error: period.error };
  let allowance: Units = meta.allowance;
  if (answers.allowance !== preset.allowance) {
    const parsed = parseAllowance(answers.allowance);
    if (!parsed.ok) return { ok: false, field: "allowance", error: ALLOWANCE_ERRORS[parsed.error] };
    allowance = parsed.units;
  }

  const edit: MutableEdit = { kind: "settings" };
  const name = answers.name.trim();
  if (name !== preset.name.trim()) edit.name = name;
  addTerms(edit, answers, preset, country);
  if (answers.minUnit !== meta.minUnit) edit.minUnit = answers.minUnit;
  if (!samePeriod(period.range, meta.period)) edit.range = period.range;
  if (allowance !== meta.allowance) edit.allowance = allowance;
  return { ok: true, edit };
}

type MutableEdit = { -readonly [K in keyof SettingsEdit]: SettingsEdit[K] };

/** Adds the state with its local rules when either changed, and the week when a weekday changed. */
function addTerms(edit: MutableEdit, answers: SettingsAnswers, preset: SettingsAnswers, country: CountryMeta): void {
  const options = applying(country, answers.state, answers.options);
  const stored = applying(country, preset.state, preset.options);
  if (answers.state !== undefined && (answers.state !== preset.state || !sameKeys(options, stored))) {
    edit.state = answers.state;
    edit.options = options;
  }
  if (WEEKDAYS.some((weekday) => answers.week[weekday] !== preset.week[weekday])) edit.week = { ...answers.week };
}

/**
 * The edit the warnings are about, straight from the answers, whatever the errors of the others: the period when it
 * has no error and its months changed, the unit when it changed, and the state with its local rules and the week as
 * `settingsEdit` gives them. Undefined when none of these changed.
 */
export function settingsCheckEdit(answers: SettingsAnswers, meta: PlanMeta, country: CountryMeta, lang: "de" | "en"): SettingsEdit | undefined {
  const preset = settingsAnswers(meta, country, lang);
  const edit: MutableEdit = { kind: "settings" };
  if (country.regions.length === 0 || country.regions.some((region) => region.id === answers.state)) addTerms(edit, answers, preset, country);
  if (answers.minUnit !== meta.minUnit) edit.minUnit = answers.minUnit;
  const period = periodOf(answers.period);
  if (period.ok && !samePeriod(period.range, meta.period)) edit.range = period.range;
  return Object.keys(edit).length === 1 ? undefined : edit;
}

/** Whether the plan's name has different texts in German and English, which a new name replaces with one. */
export function namesDiffer(meta: PlanMeta): boolean {
  const { name } = meta;
  return name !== undefined && textFor(name, "de") !== textFor(name, "en");
}

/** The field that shows why the worker refused a settings edit; `form` for a reason no field of the dialog holds. */
export function failureField(reason: EditFailure): SettingsField {
  switch (reason) {
    case "range":
    case "sourceDays":
      return "period";
    case "allowance":
      return "allowance";
    case "minUnit":
      return "unit";
    case "state":
    case "options":
      return "place";
    case "name":
      return "name";
    default:
      return "form";
  }
}
