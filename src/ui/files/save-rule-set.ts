// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// What the dialog "Als Regelwerk speichern" lists of the plan on screen, and the choice it builds from its checks
// (docs/dev/en/reference/rule-sets.md, "The dialog").
import { WEEKDAYS, dayFromYmd, type Weekday } from "../../engine/days.ts";
import { textFor } from "../../engine/file/text.ts";
import type { RuleSetChoice } from "../../engine/file/write.ts";
import type { Units } from "../../engine/weight.ts";
import type { CountryMeta, PlanMeta, SourceMeta } from "../worker/protocol.ts";
import { weekOn } from "./new-bases.ts";

/** A source or a template, by its id and its name in the UI language. */
export interface NamedPart {
  readonly id: string;
  readonly name: string;
}

/** What the dialog lists of the plan. */
export interface SaveRuleSetLists {
  /** The sources that can go into the rule set: all but those of the types `otherPlan` and `needed`. */
  readonly sources: readonly NamedPart[];
  readonly templates: readonly NamedPart[];
  /** The sources of the types `otherPlan` and `needed`, which stay in the plan. */
  readonly personal: readonly NamedPart[];
  /** The plan's region has a state: the dialog offers to leave the state and the local rules out. */
  readonly placeChoice: boolean;
  /** The number of the contract's day rules. */
  readonly rules: number;
}

/** The dialog's checks: the place's box and the ids of the checked sources and templates. */
export interface SaveRuleSetAnswers {
  readonly keepPlace: boolean;
  readonly sources: readonly string[];
  readonly templates: readonly string[];
}

/** A run of neighbouring weekdays with the same required work, from `first` to `last`. */
export interface WeekRun {
  readonly first: Weekday;
  readonly last: Weekday;
  readonly units: Units;
}

const isPersonalType = (source: SourceMeta): boolean => source.type === "otherPlan" || source.type === "needed";

/** The dialog's lists of `meta`, each in the plan's order, with the names in `lang`. */
export function saveRuleSetLists(meta: PlanMeta, lang: "de" | "en"): SaveRuleSetLists {
  const named = (part: { readonly id: string; readonly name: SourceMeta["name"] }): NamedPart => ({ id: part.id, name: textFor(part.name, lang) });
  return {
    sources: meta.sources.filter((source) => !isPersonalType(source)).map(named),
    templates: meta.templates.map(named),
    personal: meta.sources.filter(isPersonalType).map(named),
    placeChoice: meta.terms.state !== undefined,
    rules: meta.rules.length,
  };
}

/** The checks the dialog starts with: everything in. */
export function saveRuleSetStart(lists: SaveRuleSetLists): SaveRuleSetAnswers {
  return { keepPlace: true, sources: lists.sources.map((part) => part.id), templates: lists.templates.map((part) => part.id) };
}

/**
 * The choice of `answers` for `app.saveRuleSet`: the checked sources and templates of the lists, in the plan's order,
 * never a personal source. Without a place choice the region goes in as it is.
 */
export function saveRuleSetChoice(lists: SaveRuleSetLists, answers: SaveRuleSetAnswers): RuleSetChoice {
  const chosen = (parts: readonly NamedPart[], ids: readonly string[]): string[] =>
    parts.filter((part) => ids.includes(part.id)).map((part) => part.id);
  return {
    keepPlace: !lists.placeChoice || answers.keepPlace,
    sources: chosen(lists.sources, answers.sources),
    templates: chosen(lists.templates, answers.templates),
  };
}

/** The name keys of the local rules of `country` that are on and apply in the plan's state, in the country's order. */
export function placeRuleKeys(meta: PlanMeta, country: CountryMeta): readonly string[] {
  return stateRuleKeys(country, meta.terms.state, meta.terms.options);
}

/** The name keys of the local rules of `country` that are on in `options` and apply in `state`, in the country's order. */
export function stateRuleKeys(
  country: CountryMeta,
  state: string | undefined,
  options: Readonly<Record<string, boolean>> | undefined,
): readonly string[] {
  if (state === undefined) return [];
  return country.localRules.filter((rule) => rule.regions.includes(state) && options?.[rule.id] === true).map((rule) => rule.nameKey);
}

/**
 * The plan's work week as the Plan settings dialog starts from it, the entry valid on the period's first day, from
 * Monday to Sunday, with neighbouring days of the same required work joined into one run.
 */
export function weekRuns(meta: PlanMeta): readonly WeekRun[] {
  const { from } = meta.period;
  return runsOf(weekOn(meta.terms.week, dayFromYmd(from.year, from.month, 1)));
}

/** The required work of a week from Monday to Sunday, with neighbouring days of the same required work joined into one run. */
export function runsOf(week: Readonly<Record<Weekday, Units>>): readonly WeekRun[] {
  const runs: WeekRun[] = [];
  for (const weekday of WEEKDAYS) {
    const last = runs.at(-1);
    if (last !== undefined && last.units === week[weekday]) runs[runs.length - 1] = { ...last, last: weekday };
    else runs.push({ first: weekday, last: weekday, units: week[weekday] });
  }
  return runs;
}
