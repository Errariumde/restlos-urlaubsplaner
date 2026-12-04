// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The texts of a row of the dialog "Regeln aktualisieren" (docs/dev/en/reference/rule-sets.md, "The dialog of the
// update"): its label, the lines that say what differs, and the hint of a contract row that starts unchecked. No DOM:
// the tests run in Node.
import { WEEKDAYS, dayFromYmd, type Weekday } from "../../../engine/days.ts";
import type { WorkWeekEntry } from "../../../engine/counting/types.ts";
import { textFor } from "../../../engine/file/text.ts";
import { UNITS_PER_DAY, type Units } from "../../../engine/weight.ts";
import type { Translate } from "../../calendar/label.ts";
import { runsOf, stateRuleKeys, type WeekRun } from "../../files/save-rule-set.ts";
import { formatDate, formatDays, formatList } from "../../i18n/format.ts";
import { textLanguage, type Locale } from "../../i18n/locale.ts";
import type { CountryMeta, FieldValue, RuleSetRowView } from "../../worker/protocol.ts";

/** What the texts need: the catalog, the UI language, and the plan's country for the names of states and local rules. */
export interface RowWords {
  readonly t: Translate;
  readonly locale: Locale;
  /** Undefined while the country's data didn't come: states and local rules are then named by their ids. */
  readonly country: CountryMeta | undefined;
}

/** A row's label, the lines of its description, and its hint, which is always shown. */
export interface RowText {
  readonly label: string;
  readonly lines: readonly string[];
  readonly hint: string | undefined;
}

/** 1 January 2024 was a Monday: the days from it name the weekdays in the UI language. */
const MONDAY = dayFromYmd(2024, 1, 1);
const HALF: Units = UNITS_PER_DAY / 2;
/** The contract fields whose unchecked row has a hint: those that are often the person's own. */
const HINTED: readonly string[] = ["name", "week", "place"];

/** A weekday's required work as the Plan settings dialog names it: free, half or full, else a fraction of a day. */
function amount(units: Units, words: Pick<RowWords, "t" | "locale">): string {
  if (units === 0) return words.t("new.workingTime.free");
  if (units === HALF) return words.t("new.workingTime.half");
  if (units === UNITS_PER_DAY) return words.t("new.workingTime.full");
  return formatDays(units, words.locale);
}

const weekdayName = (weekday: Weekday, locale: Locale): string => formatDate(MONDAY + WEEKDAYS.indexOf(weekday), locale, "weekday");

/** Runs of weekdays as "Mo–Do ganz, Fr halb und Sa–So frei". */
export function runsText(runs: readonly WeekRun[], words: Pick<RowWords, "t" | "locale">): string {
  const parts = runs.map((range) =>
    words.t("saveRuleSet.weekRun", {
      single: range.first === range.last ? "yes" : "no",
      first: weekdayName(range.first, words.locale),
      last: weekdayName(range.last, words.locale),
      amount: amount(range.units, words),
    }),
  );
  return formatList(parts, words.locale);
}

/** A work week's entries: the first as runs, each later one with the day it starts. */
function weekText(entries: readonly WorkWeekEntry[], words: RowWords): string {
  return entries
    .map((entry, index) => {
      const week = runsText(runsOf(entry.required), words);
      return index === 0 ? week : words.t("updateRules.weekFrom", { date: formatDate(entry.from, words.locale, "longNoWeekday"), week });
    })
    .join("; ");
}

/** The state and the local rules that are on, by their names in the country's data. */
function placeText(state: string | undefined, options: Readonly<Record<string, boolean>> | undefined, words: RowWords): string {
  const { t, country } = words;
  if (state === undefined) return t("updateRules.noState");
  const nameKey = country?.regions.find((region) => region.id === state)?.nameKey;
  // Without the country's data the rules that are on are named by their ids, as the state is.
  const rules =
    country === undefined
      ? Object.entries(options ?? {}).filter(([, on]) => on).map(([id]) => id)
      : stateRuleKeys(country, state, options).map((key) => t(key));
  return t("updateRules.place", {
    hasRules: rules.length > 0 ? "yes" : "no",
    state: nameKey === undefined ? state : t(nameKey),
    rules: formatList(rules, words.locale),
  });
}

/** The smallest leave unit as the unit's select names it. */
function unitText(units: Units, words: RowWords): string {
  if (units === HALF) return words.t("new.workingTime.halfDays");
  if (units === UNITS_PER_DAY) return words.t("new.workingTime.wholeDays");
  return words.t("new.summary.minUnitFixed", { unit: "other", fraction: formatDays(units, words.locale) });
}

/** A contract field's value in words. */
function valueText(value: FieldValue, words: RowWords): string {
  const lang = textLanguage(words.locale);
  switch (value.field) {
    case "name":
    case "description":
      return value.value === undefined ? words.t("updateRules.noValue", { field: value.field }) : textFor(value.value, lang);
    case "minUnit":
      return unitText(value.value, words);
    case "week":
      return weekText(value.value, words);
    case "place":
      return placeText(value.state, value.options, words);
    case "theme":
      return words.t("updateRules.themeValue");
  }
}

/** The texts of `row`. */
export function rowText(row: RuleSetRowView, words: RowWords): RowText {
  const { t } = words;
  if (row.kind === "field") {
    const field = row.key.slice("contract:".length);
    const label = t("updateRules.row", { kind: "differs", name: t("updateRules.field", { field }) });
    const ruleSetLine = row.inRuleSet === undefined ? [] : [t("updateRules.inRuleSet", { value: valueText(row.inRuleSet, words) })];
    // The color scheme has no value to show: the rule set's line says only that it differs.
    const planLine = row.inPlan === undefined || row.inPlan.field === "theme" ? [] : [t("updateRules.inPlan", { value: valueText(row.inPlan, words) })];
    const hint = !row.checked && HINTED.includes(field) ? t("updateRules.fieldHint", { field }) : undefined;
    return { label, lines: [...ruleSetLine, ...planLine], hint };
  }
  const name = row.name === undefined ? (row.id ?? "") : textFor(row.name, textLanguage(words.locale));
  const lines = row.aspects.map((aspect) => t("updateRules.aspect", { aspect }));
  if (row.own) lines.push(t("updateRules.own", { group: row.group }));
  return { label: t("updateRules.row", { kind: row.kind, name }), lines, hint: undefined };
}
