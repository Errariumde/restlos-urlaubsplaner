// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { FileRegion, PlanFile, RuleSetFile } from "./types";
import { isPersonal, writeContract, writeSource, writeTemplate } from "./write";

/** The difference between a plan and a rule set: the rows an update can apply and whether each starts chosen. */

export type PartList = "rules" | "sources" | "templates";
export type ContractField = "name" | "description" | "minUnit" | "week" | "place" | "theme";
export type RowKey = `rule:${string}` | `source:${string}` | `template:${string}` | `contract:${ContractField}`;
/** missing: not in your plan; differs: differs from your plan; gone: no longer in the rule set. */
export type RowKind = "missing" | "differs" | "gone";
export type RuleAspect = "label" | "match" | "validity" | "effect" | "part" | "note" | "references";
export type SourceAspect = "type" | "entries";
export type TemplateAspect = "name" | "code" | "images"; // code: typ, api or typst
/** The aspects a part of each list compares. */
interface AspectOf {
  readonly rules: RuleAspect;
  readonly sources: SourceAspect;
  readonly templates: TemplateAspect;
}
/** A row of one list, with the aspects of that list. */
export interface PartRowOf<L extends PartList> {
  readonly key: RowKey;
  readonly list: L;
  readonly id: string;
  readonly kind: RowKind;
  readonly own: boolean;
  readonly checked: boolean;
  readonly aspects: readonly AspectOf[L][];
}
export type PartRow = PartRowOf<"rules"> | PartRowOf<"sources"> | PartRowOf<"templates">;
export interface ContractRow {
  readonly key: RowKey;
  readonly field: ContractField;
  readonly checked: boolean;
}
/** newer/same/older: the plan's `ruleSet` has the rule set's id, with a lower, equal or higher revision; other: another id; none: no `ruleSet`. */
export type Relation = "newer" | "same" | "older" | "other" | "none";
export interface RuleSetDiff {
  readonly relation: Relation;
  /** In the order of `ContractField`. */
  readonly contract: readonly ContractRow[];
  /** Rules, then sources, then templates; each list in the rule set's order, then the plan's gone parts in the plan's order. */
  readonly parts: readonly PartRow[];
  /** Parts and contract fields that match. */
  readonly unchanged: number;
  /** The relation is newer, other or none: an update with no row checked records the rule set. */
  readonly recordable: boolean;
}

type Json = Record<string, unknown>;

/** Each aspect with the written keys it compares. */
const RULE_ASPECTS: readonly (readonly [RuleAspect, readonly string[]])[] = [
  ["label", ["label"]],
  ["match", ["match"]],
  ["validity", ["validFrom", "validUntil"]],
  ["effect", ["requiredAtMost", "requiredExactly", "mandatory"]],
  ["part", ["part"]],
  ["note", ["note"]],
  ["references", ["references"]],
];
/** A source's name, colour and visibility belong to the plan. */
const SOURCE_ASPECTS: readonly (readonly [SourceAspect, readonly string[]])[] = [
  ["type", ["type"]],
  ["entries", ["entries"]],
];
const TEMPLATE_ASPECTS: readonly (readonly [TemplateAspect, readonly string[]])[] = [
  ["name", ["name"]],
  ["code", ["api", "typst", "typ"]],
  ["images", ["images"]],
];

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function aspectsOf<A extends string>(table: readonly (readonly [A, readonly string[]])[], plan: Json, ruleSet: Json): A[] {
  return table.filter(([, keys]) => keys.some((key) => !same(plan[key], ruleSet[key]))).map(([aspect]) => aspect);
}

function relationOf(plan: PlanFile, ruleSet: RuleSetFile): Relation {
  if (plan.ruleSet === undefined) return "none";
  if (plan.ruleSet.id !== ruleSet.id) return "other";
  if (plan.ruleSet.revision < ruleSet.revision) return "newer";
  return plan.ruleSet.revision === ruleSet.revision ? "same" : "older";
}

/** What a part row starts as; the same or an older revision starts every row unchecked. */
function partChecked(relation: Relation, kind: RowKind, own: boolean): boolean {
  if (relation === "same" || relation === "older") return false;
  if (kind === "differs") return !own;
  if (kind === "gone") return relation === "newer";
  return true;
}

interface Part {
  readonly id: string;
  readonly origin?: string;
}

interface ListInput<L extends PartList> {
  readonly list: L;
  readonly prefix: "rule" | "source" | "template";
  readonly aspects: readonly (readonly [AspectOf[L], readonly string[]])[];
  readonly plan: readonly Part[];
  readonly planJson: readonly Json[];
  readonly ruleSet: readonly Part[];
  readonly ruleSetJson: readonly Json[];
  /** Whether the plan's part is always its own, whatever its `origin`. */
  readonly personal?: (index: number) => boolean;
}

interface ListResult<L extends PartList> {
  readonly rows: PartRowOf<L>[];
  readonly unchanged: number;
}

function diffList<L extends PartList>(input: ListInput<L>, relation: Relation, copiedFrom: ReadonlySet<string>): ListResult<L> {
  const byId = new Map<string, number>();
  input.plan.forEach((part, i) => byId.set(part.id, i));
  const own = (i: number): boolean => {
    const origin = input.plan[i]?.origin;
    return input.personal?.(i) === true || origin === undefined || !copiedFrom.has(origin);
  };
  const row = (id: string, kind: RowKind, isOwn: boolean, aspects: readonly AspectOf[L][]): PartRowOf<L> => ({
    key: `${input.prefix}:${id}`,
    list: input.list,
    id,
    kind,
    own: isOwn,
    checked: partChecked(relation, kind, isOwn),
    aspects,
  });
  const rows: PartRowOf<L>[] = [];
  const inRuleSet = new Set<string>();
  let unchanged = 0;
  input.ruleSet.forEach((part, j) => {
    inRuleSet.add(part.id);
    const i = byId.get(part.id);
    if (i === undefined) {
      rows.push(row(part.id, "missing", false, []));
      return;
    }
    // A personal part with the id of a rule set part gives no row: it stays, and no id ever changes.
    if (input.personal?.(i) === true) return;
    const aspects = aspectsOf(input.aspects, input.planJson[i] ?? {}, input.ruleSetJson[j] ?? {});
    if (aspects.length === 0) unchanged++;
    else rows.push(row(part.id, "differs", own(i), aspects));
  });
  input.plan.forEach((part, i) => {
    if (!inRuleSet.has(part.id) && !own(i)) rows.push(row(part.id, "gone", false, []));
  });
  return { rows, unchanged };
}

/** The local rules that apply: an option absent and an option set to false mean the same. */
const placeOf = (region: FileRegion): unknown => [
  region.state,
  Object.keys(region.options ?? {})
    .filter((key) => region.options?.[key] === true)
    .sort(),
];

/**
 * The difference between `plan` and `ruleSet`: the rows an update from the rule set can apply. Parts are matched by
 * `id` within their list; a plan part is copied when its `origin` is the rule set's `id` or the `id` of the plan's
 * `ruleSet`, and own otherwise; a personal source is always own. Parts compare by their written form without
 * `origin`, a source by its type and entries alone. A personal source that shares its `id` with a source of the
 * rule set gives no row, so that source is not offered. A rule set of another country gives no `place` row.
 */
export function ruleSetDiff(plan: PlanFile, ruleSet: RuleSetFile): RuleSetDiff {
  const relation = relationOf(plan, ruleSet);
  const checking = relation === "newer" || relation === "other" || relation === "none";
  const copiedFrom = new Set([ruleSet.id, ...(plan.ruleSet === undefined ? [] : [plan.ruleSet.id])]);
  const planContract = writeContract(plan.contract, false);
  const ruleSetContract = writeContract(ruleSet.contract, false);

  const contract: ContractRow[] = [];
  let unchanged = 0;
  const field = (name: ContractField, equal: boolean, checked: boolean): void => {
    if (equal) unchanged++;
    else contract.push({ key: `contract:${name}`, field: name, checked: checking && checked });
  };
  const ref = plan.ruleSet;
  const nameKept =
    ref !== undefined && (plan.contract.name === undefined ? ref.name === ref.id : same(planContract["name"], ref.name));
  field("name", same(planContract["name"], ruleSetContract["name"]), nameKept);
  field("description", same(planContract["description"], ruleSetContract["description"]), true);
  field("minUnit", plan.contract.minUnit === ruleSet.contract.minUnit, true);
  field("week", same(planContract["week"], ruleSetContract["week"]), false);
  // Only a state of the plan's own country can be taken: the reader refuses a state of another.
  if (ruleSet.contract.region.state !== undefined && ruleSet.contract.region.country === plan.contract.region.country) {
    field("place", same(placeOf(plan.contract.region), placeOf(ruleSet.contract.region)), false);
  }
  field("theme", same(plan.theme, ruleSet.theme), true);

  const rules = diffList(
    {
      list: "rules",
      prefix: "rule",
      aspects: RULE_ASPECTS,
      plan: plan.contract.rules,
      planJson: planContract["rules"] as Json[],
      ruleSet: ruleSet.contract.rules,
      ruleSetJson: ruleSetContract["rules"] as Json[],
    },
    relation,
    copiedFrom,
  );
  const sources = diffList(
    {
      list: "sources",
      prefix: "source",
      aspects: SOURCE_ASPECTS,
      plan: plan.sources,
      planJson: plan.sources.map((source) => writeSource(source, false)),
      ruleSet: ruleSet.sources,
      ruleSetJson: ruleSet.sources.map((source) => writeSource(source, false)),
      personal: (i) => {
        const source = plan.sources[i];
        return source !== undefined && isPersonal(source);
      },
    },
    relation,
    copiedFrom,
  );
  const templates = diffList(
    {
      list: "templates",
      prefix: "template",
      aspects: TEMPLATE_ASPECTS,
      plan: plan.templates,
      planJson: plan.templates.map((template) => writeTemplate(template, false)),
      ruleSet: ruleSet.templates,
      ruleSetJson: ruleSet.templates.map((template) => writeTemplate(template, false)),
    },
    relation,
    copiedFrom,
  );
  unchanged += rules.unchanged + sources.unchanged + templates.unchanged;
  const parts: PartRow[] = [...rules.rows, ...sources.rows, ...templates.rows];
  return { relation, contract, parts, unchanged, recordable: checking };
}
