// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { EditError, type EditFailure } from "./edit-error";
import { LIMITS } from "./limits";
import { sourceDaysFit } from "./model";
import { ruleSetDiff, type ContractField, type PartList, type PartRow, type RowKey } from "./rule-set-diff";
import type { FileContract, FileRegion, FileRule, FileSource, PlanFile, Reference, RuleSetFile, Template } from "./types";
import { compactBytes, isPersonal } from "./write";

interface Part {
  readonly id: string;
  readonly origin?: string;
}

interface ListUpdate<T extends Part> {
  readonly list: T[];
  /** The rule set's parts that came in by a chosen row, added or in place of the plan's. */
  readonly taken: T[];
  readonly changed: boolean;
}

/**
 * One list of the plan updated from the rule set's list. `rows` holds the difference's rows of this list, `chosen`
 * the keys chosen. A chosen `gone` part is removed, a chosen `differs` part replaced by `replace`, a chosen
 * `missing` part added at the end in the rule set's order. Every copied part that stays and every own part without
 * a row whose `id` the rule set has, so with the same content, gets `origin`; a personal part is left as it is.
 */
function updateList<T extends Part>(
  plan: readonly T[],
  ruleSet: readonly T[],
  rows: readonly PartRow[],
  chosen: ReadonlySet<RowKey>,
  origin: string,
  copied: (part: T) => boolean,
  replace: (planPart: T, ruleSetPart: T) => T,
  personal: (part: T) => boolean = () => false,
): ListUpdate<T> {
  const byId = new Map<string, T>();
  for (const part of ruleSet) byId.set(part.id, part);
  const offered = new Map<string, PartRow>();
  for (const row of rows) offered.set(row.id, row);
  const list: T[] = [];
  const taken: T[] = [];
  let changed = false;
  for (const part of plan) {
    const row = offered.get(part.id);
    const theirs = byId.get(part.id);
    if (row !== undefined && chosen.has(row.key) && row.kind === "gone") {
      changed = true;
      continue;
    }
    if (row !== undefined && chosen.has(row.key) && row.kind === "differs" && theirs !== undefined) {
      const next = replace(part, theirs);
      list.push(next);
      taken.push(next);
      changed = true;
      continue;
    }
    const keeps = personal(part) || part.origin === origin || !(copied(part) || (theirs !== undefined && row === undefined));
    list.push(keeps ? part : { ...part, origin });
  }
  for (const row of rows) {
    const theirs = byId.get(row.id);
    if (row.kind !== "missing" || !chosen.has(row.key) || theirs === undefined) continue;
    const next = { ...theirs, origin };
    list.push(next);
    taken.push(next);
    changed = true;
  }
  return { list, taken, changed };
}

/** `contract` with `key` set to `value`, or without `key` when `value` is undefined. */
function withField<K extends "name" | "description">(contract: FileContract, key: K, value: FileContract[K]): FileContract {
  const copy: { -readonly [P in keyof FileContract]?: FileContract[P] } = { ...contract };
  if (value === undefined) delete copy[key];
  else copy[key] = value;
  return copy as FileContract;
}

/** The plan's country with the rule set's state, and the rule set's local rules when it has any. */
function placeFrom(plan: FileRegion, ruleSet: FileRegion): FileRegion {
  return {
    country: plan.country,
    ...(ruleSet.state === undefined ? {} : { state: ruleSet.state }),
    ...(ruleSet.options === undefined ? {} : { options: ruleSet.options }),
  };
}

function refuse(reason: EditFailure, message: string): never {
  throw new EditError(reason, message);
}

/**
 * `plan` updated from `ruleSet` with the rows of `ruleSetDiff(plan, ruleSet)` whose keys are in `chosen`; a key that
 * is no row of that difference is ignored. Parts follow `updateList`; a replaced source keeps the plan's name,
 * colour and visibility. A chosen contract row takes the rule set's value: `place` its state and its local rules,
 * `week` all its entries. The plan's references stay, and every key that a rule taken by a chosen row cites gets the
 * rule set's reference. `ruleSet` names the rule set as `planFromRuleSet` does; `plan` stays the same object.
 *
 * Throws an EditError, with `plan` unchanged: `noChoice` when no row is chosen and the difference isn't
 * `recordable`; `rules`, `sources`, `templates` or `references` over their limits; `sourceDays` when the sources
 * no longer fit the period's computation window; `fileBytes` when the file, written without indentation, would be
 * larger than the reader takes and larger than before.
 */
export function applyRuleSetUpdate(plan: PlanFile, ruleSet: RuleSetFile, chosen: ReadonlySet<RowKey>): PlanFile {
  const diff = ruleSetDiff(plan, ruleSet);
  const fields = new Set<ContractField>();
  for (const row of diff.contract) if (chosen.has(row.key)) fields.add(row.field);
  const rowsOf = (list: PartList): PartRow[] => diff.parts.filter((row) => row.list === list);
  if (fields.size === 0 && !diff.parts.some((row) => chosen.has(row.key)) && !diff.recordable) {
    refuse("noChoice", "No row is chosen, and the plan already records this rule set");
  }

  const origin = ruleSet.id;
  const copiedFrom = new Set([ruleSet.id, ...(plan.ruleSet === undefined ? [] : [plan.ruleSet.id])]);
  const copied = (part: Part): boolean => part.origin !== undefined && copiedFrom.has(part.origin);
  const rules = updateList<FileRule>(plan.contract.rules, ruleSet.contract.rules, rowsOf("rules"), chosen, origin, copied, (_, theirs) => ({ ...theirs, origin }));
  const sources = updateList<FileSource>(
    plan.sources,
    ruleSet.sources,
    rowsOf("sources"),
    chosen,
    origin,
    copied,
    (mine, theirs) => ({ ...theirs, name: mine.name, color: mine.color, visible: mine.visible, origin }),
    isPersonal,
  );
  const templates = updateList<Template>(plan.templates, ruleSet.templates, rowsOf("templates"), chosen, origin, copied, (_, theirs) => ({ ...theirs, origin }));

  // A copy only once a taken rule brings a reference, so an update that takes none shares the plan's.
  let added: Record<string, Reference> | undefined;
  for (const rule of rules.taken) {
    for (const key of rule.references ?? []) {
      const reference: Reference | undefined = Object.hasOwn(ruleSet.contract.references, key) ? ruleSet.contract.references[key] : undefined;
      if (reference === undefined || (added ?? plan.contract.references)[key] === reference) continue;
      added ??= { ...plan.contract.references };
      added[key] = reference;
    }
  }
  const references = added ?? plan.contract.references;

  if (rules.list.length > LIMITS.rules) refuse("rules", `A plan may have at most ${String(LIMITS.rules)} rules`);
  if (sources.list.length > LIMITS.sources) refuse("sources", `A plan may have at most ${String(LIMITS.sources)} sources`);
  if (templates.list.length > LIMITS.templates) refuse("templates", `A plan may have at most ${String(LIMITS.templates)} templates`);
  if (Object.keys(references).length > LIMITS.references) refuse("references", `A plan may have at most ${String(LIMITS.references)} references`);
  // `planInput` expands the sources again; a constant factor on a rare edit, as for the other source edits.
  if (sources.changed && !sourceDaysFit(sources.list, plan.plan.range)) refuse("sourceDays", "The sources have too many days for this period");

  let contract: FileContract = { ...plan.contract, references, rules: rules.list };
  if (fields.has("name")) contract = withField(contract, "name", ruleSet.contract.name);
  if (fields.has("description")) contract = withField(contract, "description", ruleSet.contract.description);
  if (fields.has("minUnit")) contract = { ...contract, minUnit: ruleSet.contract.minUnit };
  if (fields.has("week")) contract = { ...contract, week: ruleSet.contract.week };
  if (fields.has("place")) contract = { ...contract, region: placeFrom(plan.contract.region, ruleSet.contract.region) };

  const next: PlanFile = {
    ...plan,
    ruleSet: { id: ruleSet.id, name: ruleSet.contract.name ?? ruleSet.id, revision: ruleSet.revision },
    contract,
    sources: sources.list,
    templates: templates.list,
    theme: fields.has("theme") ? ruleSet.theme : plan.theme,
  };
  const bytes = compactBytes(next);
  if (bytes > LIMITS.fileBytes && bytes > compactBytes(plan)) refuse("fileBytes", `The file would be larger than ${String(LIMITS.fileBytes)} bytes`);
  return next;
}
