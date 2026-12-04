// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { countries } from "../../data/holidays";
import { computationWindow, periodBounds } from "../counting/plan";
import { monthsIn } from "../counting/period";
import type { PlanPeriod } from "../counting/types";
import { WEEKDAYS, dayFromYmd, type Weekday } from "../days";
import { MAX_AMOUNT_DAYS, UNITS_PER_DAY, checkUnits, type Units } from "../weight";
import { LIMITS } from "./limits";
import { expandSources } from "./model";
import { isId } from "./read-contract";
import { Report, isPrototypeKey } from "./report";
import { readText } from "./text";
import type { FilePlan, FileRegion, FileRule, FileSource, OtherPlanRef, PlanFile, RuleSetFile, Text } from "./types";

/**
 * Why a file isn't built, for the New dialog to name: the sources have too many days for the period
 * (`sourceDays`), the file's text would be larger than a file may be (`tooLarge`), or the setup has an answer
 * the reader would refuse (`setup`).
 */
export type BuildFailure = "sourceDays" | "tooLarge" | "setup";

/** The RangeError of the builders and of the worker's size check, with the reason the New dialog names. */
export class BuildError extends RangeError {
  readonly reason: BuildFailure;

  constructor(reason: BuildFailure, message: string) {
    super(message);
    this.name = "BuildError";
    this.reason = reason;
  }
}

/** Runs a check of another module and turns its RangeError into a BuildError of the setup. */
function setupCheck(check: () => void): void {
  try {
    check();
  } catch (error) {
    if (error instanceof RangeError) throw new BuildError("setup", error.message);
    throw error;
  }
}

/** The answers of New → Empty. */
export interface NewSetup {
  readonly country: string;
  /** Required where the country has states. */
  readonly state?: string | undefined;
  /** Local rules by id; only those set to true go into the file. */
  readonly options: Readonly<Record<string, boolean>>;
  readonly week: Readonly<Record<Weekday, Units>>;
  readonly minUnit: Units;
  readonly range: PlanPeriod;
  readonly allowance: Units;
  /** The labels of the 24 and 31 December rules; without them the plan has no rules. */
  readonly eves?: { readonly christmasEve: Text; readonly newYearsEve: Text };
}

/** The ids of the 24 and 31 December rules, in the order the plan holds them. */
export const EVE_RULE_IDS = ["christmas-eve", "new-years-eve"] as const;

/** Throws a BuildError of the setup, naming `what`, for a short text the reader would refuse or report on. */
function checkShortText(text: Text, what: string): void {
  const report = new Report();
  readText(text, "text", LIMITS.shortText, report, "text");
  if (report.entries.length > 0) throw new BuildError("setup", `${what} is not a valid text`);
}

function eveRule(id: (typeof EVE_RULE_IDS)[number], day: number, label: Text): FileRule {
  checkShortText(label, `The label of ${id}`);
  return { id, match: { type: "fixed", month: 12, day }, requiredAtMost: UNITS_PER_DAY / 2, part: "end", label };
}

/**
 * The region of a plan in `countryId` and `state` with those of the local rules `options` that are set to true.
 * The state is required where the country has states, as the reader requires it of a plan. Throws a BuildError
 * of the setup for a country, state or local rule the reader would refuse or report on, and for a local rule
 * whose value isn't a boolean.
 */
function checkedRegion(countryId: string, state: string | undefined, options: Readonly<Record<string, boolean>>): FileRegion {
  const country = Object.hasOwn(countries, countryId) ? countries[countryId] : undefined;
  if (country === undefined) throw new BuildError("setup", `Unknown country ${countryId}`);
  if (state === undefined) {
    if (country.regions.length > 0) throw new BuildError("setup", "A plan needs a state");
  } else if (!country.regions.some((candidate) => candidate.id === state)) {
    throw new BuildError("setup", `Unknown state ${state}`);
  }
  const chosen: [string, true][] = [];
  // The page hands in what its controls hold; a value that isn't a boolean is refused, not taken as false.
  for (const [key, flag] of Object.entries(options as Readonly<Record<string, unknown>>)) {
    const defined =
      state !== undefined && !isPrototypeKey(key) && country.localRules.some((rule) => rule.id === key && rule.regions.includes(state));
    if (!defined) throw new BuildError("setup", `The local rule ${key} does not apply in ${state ?? "this country"}`);
    if (typeof flag !== "boolean") throw new BuildError("setup", `The local rule ${key} must be true or false`);
    if (flag === true) chosen.push([key, flag]);
  }
  return {
    country: country.country,
    ...(state === undefined ? {} : { state }),
    ...(chosen.length > 0 ? { options: Object.fromEntries(chosen) } : {}),
  };
}

function checkWeek(week: Readonly<Record<Weekday, Units>>): Record<Weekday, Units> {
  for (const weekday of WEEKDAYS) setupCheck(() => checkUnits(week[weekday], `The required work on ${weekday}`));
  return Object.fromEntries(WEEKDAYS.map((weekday) => [weekday, week[weekday]])) as Record<Weekday, Units>;
}

/** The plan part of a new plan: `range` and `allowance`, no days. Throws a BuildError of the setup for values the reader would refuse. */
function emptyPlan(range: PlanPeriod, allowance: Units): FilePlan {
  setupCheck(() => periodBounds(range)); // throws for a bad month or year
  const months = monthsIn(range);
  if (months < 1 || months > LIMITS.periodMonths) {
    throw new BuildError("setup", `The period must span 1 to ${String(LIMITS.periodMonths)} months`);
  }
  if (!Number.isInteger(allowance) || allowance < 0 || allowance > MAX_AMOUNT_DAYS * UNITS_PER_DAY) {
    throw new BuildError("setup", `The allowance must be a whole number of units from 0 to ${String(MAX_AMOUNT_DAYS)} days`);
  }
  return { range, allowance, days: [], overrides: [], notes: [] };
}

const firstDay = (range: PlanPeriod): number => dayFromYmd(range.from.year, range.from.month, 1);

function checkId(id: string): void {
  if (!isId(id)) throw new BuildError("setup", "The id must be a non-empty string of at most 200 code points");
}

/**
 * An Empty plan: the setup's region, week and minUnit, no sources or templates, and the 24 and 31 December
 * rules when `eves` is given. Throws a BuildError of the setup (`reason: "setup"`) for a setup the reader would
 * refuse or report on.
 */
export function newPlanFile(setup: NewSetup, id: string): PlanFile {
  checkId(id);
  const contractRegion = checkedRegion(setup.country, setup.state, setup.options);
  const week = checkWeek(setup.week);
  setupCheck(() => checkUnits(setup.minUnit, "The smallest leave unit", 1));
  if (UNITS_PER_DAY % setup.minUnit !== 0) throw new BuildError("setup", "The smallest leave unit must divide a day");
  const plan = emptyPlan(setup.range, setup.allowance);
  const rules = setup.eves
    ? [eveRule("christmas-eve", 24, setup.eves.christmasEve), eveRule("new-years-eve", 31, setup.eves.newYearsEve)]
    : [];
  return {
    kind: "plan",
    id,
    revision: 1,
    contract: {
      references: {},
      region: contractRegion,
      minUnit: setup.minUnit,
      week: [{ from: firstDay(setup.range), required: week }],
      rules,
    },
    sources: [],
    templates: [],
    theme: null,
    plan,
  };
}

/** The personal answers of New → From rule set. */
export interface PersonalSetup {
  /** The seven weights of the user's own week; without it the rule set's week entries are kept. */
  readonly week?: Readonly<Record<Weekday, Units>>;
  readonly range: PlanPeriod;
  readonly allowance: Units;
  /**
   * Replaces the rule set's state when given. Without `options`, the rule set's local rules are kept, so they
   * must apply in this state. A rule set without a state has no local rules, because the reader drops them.
   */
  readonly state?: string;
  /** Replaces the rule set's local rules when given; only those set to true go into the file. */
  readonly options?: Readonly<Record<string, boolean>>;
}

/**
 * A plan from `ruleSet`: its contract, sources, templates and theme, each rule, source and template with
 * `origin` set to the rule set's `id`, and `ruleSet` naming it by its contract name or else its `id`. The
 * setup gives the period and the allowance, and replaces the week, the state and the local rules where it has
 * them; a `state` without `options` keeps the rule set's local rules, which must then apply in that state. Only
 * the local rules set to true are kept. Throws a BuildError of the setup (`reason: "setup"`) for a setup the
 * reader would refuse or report on, and one with `reason: "sourceDays"` when the rule set's sources go over the
 * limit of source days in the period's computation window.
 */
export function planFromRuleSet(ruleSet: RuleSetFile, setup: PersonalSetup, id: string): PlanFile {
  checkId(id);
  const { country, state, options } = ruleSet.contract.region;
  const contractRegion = checkedRegion(country, setup.state ?? state, setup.options ?? options ?? {});
  // The period is checked first: the week's first entry starts on the period's first day.
  const plan = emptyPlan(setup.range, setup.allowance);
  const week = setup.week === undefined ? ruleSet.contract.week : [{ from: firstDay(setup.range), required: checkWeek(setup.week) }];
  if (!sourceDaysFit(ruleSet.sources, setup.range)) {
    throw new BuildError("sourceDays", "The rule set's sources have too many days for this period");
  }
  const origin = ruleSet.id;
  return {
    kind: "plan",
    id,
    revision: 1,
    ruleSet: { id: ruleSet.id, name: ruleSet.contract.name ?? ruleSet.id, revision: ruleSet.revision },
    contract: {
      ...ruleSet.contract,
      region: contractRegion,
      week,
      rules: ruleSet.contract.rules.map((rule) => ({ ...rule, origin })),
    },
    sources: ruleSet.sources.map((source) => ({ ...source, origin })),
    templates: ruleSet.templates.map((template) => ({ ...template, origin })),
    theme: ruleSet.theme,
    plan,
  };
}

/** The answers of New → Based on the current file. */
export interface NextSetup {
  readonly range: PlanPeriod;
  readonly allowance: Units;
  /** The name of the previous plan's source; without it, the contract's name, else the plan's. */
  readonly previousName?: Text;
}

type OtherPlanSource = Extract<FileSource, { type: "otherPlan" }>;

/** The successful result of `importOtherPlan` for the previous plan: its reference and the spans it charged. */
export interface PreviousPlan {
  readonly plan: OtherPlanRef;
  readonly entries: OtherPlanSource["entries"];
}

/** `base`, or `base-2`, `base-3` … : the first that no source in `sources` has. */
function freeSourceId(sources: readonly FileSource[], base: string): string {
  const ids = new Set(sources.map((source) => source.id));
  if (!ids.has(base)) return base;
  let suffix = 2;
  while (ids.has(`${base}-${String(suffix)}`)) suffix++;
  return `${base}-${String(suffix)}`;
}

/** Whether the reader accepts `sources` for `range`: their days in its computation window stay within the limit. */
function sourceDaysFit(sources: readonly FileSource[], range: PlanPeriod): boolean {
  const window = computationWindow(range);
  return expandSources(sources, window.from, window.to) !== null;
}

/** Why `nextPlanFile` left the previous plan out: the limit of sources, or the limit of source days. */
export type LeftOut = "sources" | "sourceDays";

/**
 * Next year's plan from `file`: its contract, sources, templates, theme and `ruleSet` as they are, and an empty
 * plan with the setup's period and allowance. `previous`, the import of `file` as leave from another plan, adds a
 * source of that type named by `previousName`, else by the contract, else by the plan's name. That source is left out at the limit of
 * sources (`left: "sources"`), or when its days would take the sources in the new period's computation window
 * over the limit of source days (`left: "sourceDays"`). Throws a BuildError of the setup (`reason: "setup"`) for
 * a setup the reader would refuse or report on, and one with `reason: "sourceDays"` when the kept sources alone go
 * over the limit of source days in the new period.
 */
export function nextPlanFile(
  file: PlanFile,
  setup: NextSetup,
  id: string,
  previous?: PreviousPlan,
): { readonly file: PlanFile; readonly left?: LeftOut } {
  checkId(id);
  const plan = emptyPlan(setup.range, setup.allowance);
  const keptFit = (): void => {
    if (!sourceDaysFit(file.sources, setup.range)) throw new BuildError("sourceDays", "The sources have too many days for the new period");
  };
  const next: PlanFile = {
    kind: "plan",
    id,
    revision: 1,
    ...(file.ruleSet ? { ruleSet: file.ruleSet } : {}),
    contract: file.contract,
    sources: file.sources,
    templates: file.templates,
    theme: file.theme,
    plan,
  };
  if (previous === undefined) {
    keptFit();
    return { file: next };
  }
  if (setup.previousName !== undefined) checkShortText(setup.previousName, "The name of the previous plan");
  if (file.sources.length >= LIMITS.sources) {
    keptFit();
    return { file: next, left: "sources" };
  }
  const source: OtherPlanSource = {
    id: freeSourceId(file.sources, "previous-plan"),
    name: setup.previousName ?? file.contract.name ?? previous.plan.name,
    type: "otherPlan",
    color: { slot: "accent-3" },
    visible: true,
    plan: previous.plan,
    entries: previous.entries,
  };
  const sources = [...file.sources, source];
  // One pass in the common case; the kept sources alone are expanded only when all of them don't fit.
  if (sourceDaysFit(sources, setup.range)) return { file: { ...next, sources } };
  keptFit();
  return { file: next, left: "sourceDays" };
}
