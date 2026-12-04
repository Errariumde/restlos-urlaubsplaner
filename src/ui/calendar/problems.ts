// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The plan's problems where the calendar shows them (docs/dev/en/reference/problems.md, "Kinds"): a mark on the day,
// the day's label, the list in the allowance panel and the day's detail all use the same sentences.
import type { Problem } from "../../engine/counting/plan.ts";
import type { DayNumber } from "../../engine/days.ts";
import type { PlanEdit } from "../../engine/file/edit.ts";
import { textFor } from "../../engine/file/text.ts";
import { formatDate, formatList } from "../i18n/format.ts";
import { textLanguage, type Locale } from "../i18n/locale.ts";
import type { PlanMeta } from "../worker/protocol.ts";
import type { Translate } from "./label.ts";

/** The codes of the problems of each day that has any, in the result's order. */
export function problemsByDay(problems: readonly Problem[]): Map<DayNumber, Problem["code"][]> {
  const byDay = new Map<DayNumber, Problem["code"][]>();
  for (const { day, code } of problems) {
    const codes = byDay.get(day);
    if (codes === undefined) byDay.set(day, [code]);
    else codes.push(code);
  }
  return byDay;
}

/**
 * A problem as a full sentence. Each key spelled out, so the catalog check sees it used. `names` (the names of the
 * rules and sources a mandatoryOnFreeTime problem points to) is used only by that code; without it the sentence
 * points to the rule or source in general.
 */
export function problemText(code: Problem["code"], t: Translate, names?: string): string {
  switch (code) {
    case "leaveOutsidePeriod":
      return t("detail.problem.leaveOutsidePeriod");
    case "leaveWithoutRequiredWork":
      return t("detail.problem.leaveWithoutRequiredWork");
    case "leaveOnFreeTime":
      return t("detail.problem.leaveOnFreeTime");
    case "mandatoryOnFreeTime":
      return t("detail.problem.mandatoryOnFreeTime", names === undefined ? { hasNames: "no" } : { hasNames: "yes", names });
    case "leaveTakenInOtherPlan":
      return t("detail.problem.leaveTakenInOtherPlan");
    case "conflictingForcedRules":
      return t("detail.problem.conflictingForcedRules");
    case "uncoveredNeed":
      return t("detail.problem.uncoveredNeed");
  }
}

/**
 * The names of the rules and sources a problem points to, for its sentence: a mandatoryOnFreeTime problem's rules by
 * their label in the UI language and its sources by their name, each by its id when the plan doesn't know it or the
 * rule has no label. Empty for every other code, whose sentences take no names.
 */
export function problemNames(problem: Problem, meta: Pick<PlanMeta, "rules" | "sources">, locale: Locale): string[] {
  if (problem.code !== "mandatoryOnFreeTime") return [];
  const lang = textLanguage(locale);
  const rules = problem.ruleIds.map((id) => {
    const label = meta.rules.find((rule) => rule.id === id)?.label;
    return label === undefined ? id : textFor(label, lang);
  });
  const sources = problem.sourceIds.map((id) => {
    const source = meta.sources.find((candidate) => candidate.id === id);
    return source === undefined ? id : textFor(source.name, lang);
  });
  return [...rules, ...sources];
}

/** A problem as a full sentence that names the rules and sources it points to, where its kind names any. */
export function problemSentence(problem: Problem, meta: Pick<PlanMeta, "rules" | "sources">, i18n: { t: Translate; locale: Locale }): string {
  const names = problemNames(problem, meta, i18n.locale);
  const t: Translate = (key, args) => i18n.t(key, args);
  return problemText(problem.code, t, names.length > 0 ? formatList(names, i18n.locale) : undefined);
}

/**
 * A row of the allowance panel's problem list: the day and the sentence, which names the rules and sources when
 * `meta` is given. `i18n.t` gets each message's arguments, which a select such as the one of mandatoryOnFreeTime needs.
 */
export function problemRow(problem: Problem, i18n: { t: Translate; locale: Locale }, meta?: Pick<PlanMeta, "rules" | "sources">): string {
  return i18n.t("allowance.problem", {
    date: formatDate(problem.day, i18n.locale, "dayMonth"),
    problem: meta === undefined ? problemText(problem.code, (key, args) => i18n.t(key, args)) : problemSentence(problem, meta, i18n),
  });
}

/** A time-off need not covered on its day: the one problem a person can dismiss for that day. */
export type NeedProblem = Extract<Problem, { code: "uncoveredNeed" }>;

/**
 * What a row of the allowance panel's problem list offers: `jump` shows the day's detail, for a day the calendar
 * shows (`showable`); `action` is a second button, "An diesem Tag nicht nötig" on a time-off need when the panel
 * can dismiss one (`dismiss`), or "Urlaub entfernen" on leave outside the period, whose day the calendar can't show,
 * when the panel can remove leave (`remove`). Every other row offers the jump alone, or nothing.
 */
export function problemControls(
  problem: Problem,
  can: { readonly showable: boolean; readonly remove: boolean; readonly dismiss: boolean },
): { jump: boolean; action?: "removeLeave" | "dismissNeed" } {
  if (can.showable) return problem.code === "uncoveredNeed" && can.dismiss ? { jump: true, action: "dismissNeed" } : { jump: true };
  return problem.code === "leaveOutsidePeriod" && can.remove ? { jump: false, action: "removeLeave" } : { jump: false };
}

/** The name of a time-off need's "An diesem Tag nicht nötig": its text, which the name contains, and the day it dismisses the need on. */
export function dismissNeedLabel(problem: NeedProblem, i18n: { t: Translate; locale: Locale }): string {
  return i18n.t("needException.dismissOn", { date: formatDate(problem.day, i18n.locale, "dayMonth") });
}

/** The edit that dismisses a time-off need on its day, for every source of the problem: one change, one undo step. */
export function dismissNeedEdit(problem: NeedProblem): Extract<PlanEdit, { kind: "needException" }> {
  return { kind: "needException", day: problem.day, sourceIds: [...problem.sourceIds] };
}
