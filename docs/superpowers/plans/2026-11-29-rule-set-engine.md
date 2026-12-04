<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Rule set engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The engine functions behind the rule set commands: holidays for a region without a state, "Save as rule set" with a choice of parts, the difference between a plan and a rule set, and the update of a plan from a rule set as one plan edit.

**Architecture:** Pure engine code in `src/engine/holidays/` and `src/engine/file/`, with unit and property tests in `tests/engine/`, perf scenarios in `tests/perf/scenarios.ts`, and the facts in a new reference page `docs/dev/en/reference/rule-sets.md` with its reasons in `docs/dev/en/explanation/rule-set-choices.md`. No UI: Plans 2 and 3 of the package use these functions through the worker.

**Tech Stack:** TypeScript, Vitest, fast-check, the Cachegrind perf gate.

**Spec:** `docs/superpowers/specs/2026-11-29-rule-sets-design.md`, sections "The difference", "The commands in a plan" ("Als Regelwerk speichern…"), "The rule set on screen" ("In the worker", the holidays without a state), "Tests" and "Calls".

## Global Constraints

- Branch `rule-set-engine` in `/home/ai/Projekte/restlos-urlaubsplaner`; don't switch branches or create worktrees.
- Engine dates are integer day numbers, never `Date` (ESLint enforces it).
- Engine code that processes input of variable size gets a scenario in `tests/perf/scenarios.ts` in the same commit. Never raise or write the baseline (`npm run perf -- --update` is the maintainer's); a new scenario without a baseline entry is expected.
- Parts are matched by `id` within their list; a part is **copied** when its `origin` is the rule set's `id` or the `id` in the plan's `ruleSet`, else **own**.
- The plan's `plan` (period, allowance, leave, overrides, notes) is never changed by an update.
- An update never gives a part a new `id`.
- Every result of an update reads back with `readFile` without an entry of severity Error.
- Docs: reference states facts, explanation gives reasons (`docs/dev/en/reference/documentation-style.md`, `docs/dev/en/howto/docs.md`); every issue number gets a short description; no pointers to reviews, sessions or `docs/superpowers/`; never cite `docs/SPEC.md`.
- Commands: `npm run check:fast` between a task's commits, `npm run check` before its last; one check at a time, `free -m` first, no start under 3 GB available. npm scripts only: never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand. Single test files: `npm test -- <path>`.
- Git: `git add <files>` in its own call, then `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call. Never push, tag, sign or amend; never `git stash` (not even `git stash list`), `git reset`, `git checkout --`, `git restore`, `git show HEAD:<path> > <path>`.

## Review Focus

1. **The keeper's own plan:** a plan and `toRuleSet(plan, id)` of it, compared, give no row; an update then takes over every part (`origin` set) and changes nothing else. Pinned in Task 3 and Task 4.
2. **A reference cited only by a copied rule whose row stays unchecked**, which the rule set no longer has: the reference stays, and the result reads back without `unknownReference`. Pinned in Task 4.
3. **A rule set without a state against a plan with one:** no place row, and the plan keeps its state and options after any update. Pinned in Task 3 and Task 4.
4. **A localized contract name** (`{de, en}`) equal to the `ruleSet` name: the name row starts checked; after a rename it starts unchecked; a plan without `ruleSet` starts it unchecked. Pinned in Task 3.
5. **An update over a limit** (a 51st source, a 1001st rule, a 101st reference, the source days, the file size): refused with its reason, the plan unchanged. Pinned in Task 4.

---

### Task 1: Holidays for a region without a state

**Files:**
- Modify: `src/engine/holidays/types.ts:75-79` (`RegionSelection`), `src/engine/holidays/holidays.ts:13-31` (`checkSelection`, `appliesTo`), `src/engine/file/model.ts:96-120` (`planInput`)
- Modify: `docs/dev/en/reference/holiday-data-format.md` (the paragraph on `holidaysBetween`, line 80), `docs/dev/en/reference/architecture.md` (line 30, "File text", where `planInput` is named)
- Test: `tests/engine/holidays/holidays.test.ts`, `tests/engine/file/model.test.ts`

**Interfaces:**
- Produces: `RegionSelection` with `readonly state?: string`. `holidaysBetween(data, { country }, from, to)` gives the holidays of the rules with `regions: "all"` only. `planInput(file)` no longer throws without `region.state`; it passes the region without a state on.

- [ ] **Step 1: Write the failing tests**

In `holidays.test.ts`: `holidays without a state are exactly the nationwide ones` — for Germany's data and the years 2026 to 2028, `holidaysBetween(de, { country: "DE" }, from, to)` equals `holidaysBetween(de, { country: "DE", state: s }, from, to)` filtered to the rule IDs whose rule has `regions: "all"`, for every state `s` (substitutes included, as the data has them); and it is not empty. `options without a state are refused` — `{ country: "DE", options: { augsburg: true } }` throws a RangeError.

In `model.test.ts`: `planInput takes a region without a state` — a plan file model whose `contract.region` is `{ country: "DE" }` gives a `PlanInput` whose `contract.region` is `{ country: "DE" }`, and `computePlan` of it marks the nationwide holidays only (for example 1 May is a holiday, 6 January is not).

- [ ] **Step 2: Run them to verify they fail**

Run: `npm test -- tests/engine/holidays/holidays.test.ts tests/engine/file/model.test.ts`
Expected: FAIL (the state is required; `planInput` throws "The region needs a state").

- [ ] **Step 3: Implement**

`checkSelection` checks the state only when there is one and refuses any option key without a state; `appliesTo` takes a rule without a state only when its `regions` is `"all"`, and never a local rule. `planInput` drops its state check and builds the region with or without `state`. TypeScript then names every place that read `state` as a string; give each the behaviour the reference states, never a made-up state.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- tests/engine/holidays/holidays.test.ts tests/engine/file/model.test.ts`, then `npm run typecheck`
Expected: PASS, no type errors.

- [ ] **Step 5: Docs**

`holiday-data-format.md`: `holidaysBetween` takes a selection without a state, which gives the rules with `regions: "all"` only and refuses options. `architecture.md`: `planInput` computes a region without a state with the nationwide holidays; `readFile` still refuses a plan file without its country's state, so only a rule set on screen (built later in this package) meets it.

- [ ] **Step 6: Check and commit**

`npm run check:fast`, then commit `src/engine/holidays/types.ts src/engine/holidays/holidays.ts src/engine/file/model.ts`, the tests and the docs with the subject "Compute the nationwide holidays for a region without a state".

---

### Task 2: "Save as rule set" with a choice of parts

**Files:**
- Modify: `src/engine/file/write.ts:264-275` (`toRuleSet`)
- Create: `docs/dev/en/reference/rule-sets.md` (its first section, "Save as rule set")
- Modify: `docs/dev/en/reference/file-format.md` ("Rule sets": a link to the new page)
- Test: `tests/engine/file/write.test.ts:431-457`

**Interfaces:**
- Produces:
  ```ts
  export interface RuleSetChoice {
    readonly keepPlace: boolean;                 // false: the region is { country } alone
    readonly sources: readonly string[];         // ids of the plan's sources that go in
    readonly templates: readonly string[];       // ids of the plan's templates that go in
  }
  export function toRuleSet(file: PlanFile, id: string, choice?: RuleSetChoice): RuleSetFile;
  ```
  Without `choice`, everything goes in as today (the place kept, every source but the personal ones, every template). A personal source (`otherPlan`, `needed`) never goes in, even when its id is in `choice.sources`. Lists keep the plan's order.

- [ ] **Step 1: Write the failing tests**

In `write.test.ts`, next to the existing `toRuleSet` tests:
- `toRuleSet without the place keeps the country alone` — a plan with `{ country: "DE", state: "BY", options: { augsburg: true } }` and `keepPlace: false` gives `contract.region` deep-equal to `{ country: "DE" }`; everything else equals `toRuleSet(file, id)`.
- `toRuleSet takes only the chosen sources and templates` — a plan with sources `a` (info), `b` (mandatory), `p` (otherPlan) and templates `t1`, `t2`; `choice.sources = ["b", "p"]`, `choice.templates = ["t2"]` gives sources `["b"]` and templates `["t2"]`, without `origin`.
- `a rule set of the choice reads back` — property over `planFileModel` and random sub-lists of its ids: `readFile(writeFile(toRuleSet(file, "r", choice)))` is `ok` with kind `ruleSet` and no report entry of severity Error.

- [ ] **Step 2: Run them to verify they fail**

Run: `npm test -- tests/engine/file/write.test.ts`
Expected: FAIL (`toRuleSet` takes no choice).

- [ ] **Step 3: Implement `toRuleSet(file, id, choice?)` in `src/engine/file/write.ts`**

Filter by `choice` after the personal filter; with `keepPlace` false the region is `{ country: file.contract.region.country }`. Update its doc comment.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- tests/engine/file/write.test.ts`
Expected: PASS.

- [ ] **Step 5: Docs**

Create `docs/dev/en/reference/rule-sets.md` (SPDX header CC-BY-4.0, title "Rule sets"): one opening sentence on what the page holds (the engine and, later, the UI of making, editing and updating rule sets), then `## Save as rule set` with `toRuleSet`'s facts above. Link it from `file-format.md`, "Rule sets".

- [ ] **Step 6: Check and commit**

`npm run check:fast`, then commit with the subject "Let Save as rule set leave out the place, sources and templates".

---

### Task 3: The difference between a plan and a rule set

**Files:**
- Create: `src/engine/file/rule-set-diff.ts`
- Modify: `tests/perf/scenarios.ts` (one scenario), `docs/dev/en/reference/rule-sets.md` (`## The difference`), create `docs/dev/en/explanation/rule-set-choices.md`
- Test: create `tests/engine/file/rule-set-diff.test.ts`; an arbitrary in `tests/engine/file/arbitraries.ts`

**Interfaces:**
- Consumes: `PlanFile`, `RuleSetFile` (`types.ts`); `writeContract`'s rule writer, `writeSource(source, false)` and `writeTemplate(template, false)` (`write.ts`) give each part's JSON with a fixed key order; compare parts by the JSON of those writers, without `origin`.
- Produces:
  ```ts
  export type PartList = "rules" | "sources" | "templates";
  export type ContractField = "name" | "description" | "minUnit" | "week" | "place" | "theme";
  export type RowKey = `rule:${string}` | `source:${string}` | `template:${string}` | `contract:${ContractField}`;
  /** missing: not in your plan; differs: differs from your plan; gone: no longer in the rule set. */
  export type RowKind = "missing" | "differs" | "gone";
  export type RuleAspect = "label" | "match" | "validity" | "effect" | "part" | "note" | "references";
  export type SourceAspect = "type" | "entries";
  export type TemplateAspect = "name" | "code" | "images"; // code: typ, api or typst
  export type PartRow =
    | { readonly key: RowKey; readonly list: "rules"; readonly id: string; readonly kind: RowKind; readonly own: boolean; readonly checked: boolean; readonly aspects: readonly RuleAspect[] }
    | { readonly key: RowKey; readonly list: "sources"; readonly id: string; readonly kind: RowKind; readonly own: boolean; readonly checked: boolean; readonly aspects: readonly SourceAspect[] }
    | { readonly key: RowKey; readonly list: "templates"; readonly id: string; readonly kind: RowKind; readonly own: boolean; readonly checked: boolean; readonly aspects: readonly TemplateAspect[] };
  export interface ContractRow { readonly key: RowKey; readonly field: ContractField; readonly checked: boolean }
  /** newer/same/older: the plan's `ruleSet` has the rule set's id, with a lower, equal or higher revision; other: another id; none: no `ruleSet`. */
  export type Relation = "newer" | "same" | "older" | "other" | "none";
  export interface RuleSetDiff {
    readonly relation: Relation;
    readonly contract: readonly ContractRow[];   // in the order of ContractField above
    readonly parts: readonly PartRow[];          // rules, then sources, then templates; each list in the rule set's order, then the plan's gone parts in the plan's order
    readonly unchanged: number;                  // parts and contract fields that match
    readonly recordable: boolean;                // relation is newer, other or none: an update with no row checked records the rule set
  }
  export function ruleSetDiff(plan: PlanFile, ruleSet: RuleSetFile): RuleSetDiff;
  ```
  `own` is true only for a `differs` row whose plan part is own. A part's `aspects` are empty for `missing` and `gone`.

The rows and their defaults are the tables of the design's "The difference": "Copied parts" (the row and "Checked" columns), the Flow D cases (for `other` and `none`, `gone` rows start unchecked; for `same` and `older`, every row starts unchecked), "What content means" (a source compares its `type` and entries only, never its name, colour or visibility; a rule compares every written field but `origin`) and "The contract's fields":
- `name`: a row when the names differ; checked only when `plan.ruleSet` exists and the plan's `contract.name` equals `plan.ruleSet.name`, or the plan has no name and `plan.ruleSet.name` is `plan.ruleSet.id` (what `planFromRuleSet` writes for a rule set without a name). So under `none` it starts unchecked; under `same` and `older` every row does.
- `description`, `minUnit`, `theme`: a row when different, checked (under `newer`, `other`, `none`).
- `week`: a row when the entry lists differ; never checked.
- A personal source (`otherPlan`, `needed`) is always own, whatever its `origin`: a rule set never holds one, so it never makes a `gone` row.
- `place`: a row only when the rule set has a state and its state or its options differ from the plan's; never checked. A rule set without a state never has one.
- No row for the country or the references.

- [ ] **Step 1: Write the failing tests**

In `rule-set-diff.test.ts`, with small plan and rule set models built in the test (`BAVARIA_CONTRACT`, `FULL_TIME_WEEK` from `helpers.ts`):
- one test per row of "Copied parts": `missing`, `differs` of a copied part (checked, `own` false), no row for a copied or an own part with the same content, `differs` of an own part (unchecked, `own` true), `gone` of a copied part (checked), no row for an own part the rule set lacks;
- the copied test with the rule set's `id`, with the plan's `ruleSet.id` (another `id`) and with a third `origin` (own);
- `the keeper's own plan has no difference` — `ruleSetDiff(plan, toRuleSet(plan, "r"))` for `examples/plans/beispiel-gmbh-2027.urlaub.json` read with `readFile`, and as a property over `planFileModel`: `contract` and `parts` are empty;
- `a source's name, colour and visibility make no row`; `a source's entries do`, with `aspects: ["entries"]`;
- a rule whose `match` and note differ has `aspects: ["match", "note"]`; a template whose `typ` and images differ has `["code", "images"]`;
- the defaults per relation: `newer` as the tables; `other` and `none` with `gone` unchecked; `same` and `older` with every row unchecked; `recordable` true for `newer`, `other`, `none` and false for `same`, `older`;
- the name row (Review Focus 4): checked for a `{de, en}` name equal to `ruleSet.name` under `newer`; unchecked after a rename; unchecked without `ruleSet`;
- the place row (Review Focus 3): none for a rule set `{ country: "DE" }` against a plan in `BY`; one, unchecked, for a rule set in `BW` against a plan in `BY`; one for the same state with other options;
- `unchanged` counts the matching parts and fields.

Add to `arbitraries.ts` an arbitrary `planAndRuleSet` that takes a `planFileModel`, makes `toRuleSet` of it, then drops, changes and adds rules, sources and templates (added ones from `ruleSetModel`'s parts with fresh ids), and sets the plan's `ruleSet` to the rule set's `id` with a lower revision in some cases, so that `id`s meet. Property: `every key is unique, and every row's part exists on the side its kind names`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npm test -- tests/engine/file/rule-set-diff.test.ts`
Expected: FAIL (module missing).

- [ ] **Step 3: Implement `ruleSetDiff` in `src/engine/file/rule-set-diff.ts`**

One pass per list with maps by `id`; no `Date`; no work that grows faster than the lists.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- tests/engine/file/rule-set-diff.test.ts`
Expected: PASS.

- [ ] **Step 5: The perf scenario**

In `tests/perf/scenarios.ts`, `ruleSetDiff:limits` with `base: 125`: the input is the model JSON of `limitsPlan(n)` with `ruleSet` naming a rule set, and a rule set made from it by `toRuleSet` in which every second rule's note, every second source's entries and every template's `typ` differ, so that every row kind occurs; `run` parses both and calls `ruleSetDiff`. Run `npm run perf` and check that the new scenario passes its growth check (it has no baseline yet).

- [ ] **Step 6: Docs**

`rule-sets.md`, `## The difference`: the facts of the Interfaces block in prose and tables (the copied test, the rows and their defaults, the relation and `recordable`, what content means, the contract's fields). `rule-set-choices.md` (CC-BY-4.0 header, "Rule set choices", a sentence on what it explains, `## Why`, `## Rejected alternatives`): the reasons of the design's "Calls" for the difference: matching by `id` and the copied test; an own part with the same `id` offered unchecked, and no `id` ever changed (event IDs, the template id form); the labels that say how the file differs, not who changed what; the safer defaults for another rule set and the same or an older revision; the week and the place unchecked, the name only when renamed; a source's name, colour and visibility the plan's; references without a row; a person's own edits to copied parts (no copy as it came, so a replaced template or a removed part shows again); rejected: replacing every copied part without a preview, and a three-way difference against a stored copy (a format change that doubles the rules in every plan file). Link both pages to each other.

- [ ] **Step 7: Check and commit**

`npm run check` (the perf gate runs: the scenario is new), then commit the module, the tests, the arbitrary, the scenario and the docs with the subject "Compute the difference between a plan and a rule set".

---

### Task 4: The update of a plan from a rule set

**Files:**
- Create: `src/engine/file/rule-set-update.ts`
- Modify: `src/engine/file/edit.ts` (`PlanEdit`, `EditFailure`, `applyEdit`), `tests/perf/scenarios.ts` (one scenario), `docs/dev/en/reference/rule-sets.md` (`## The update`), `docs/dev/en/reference/file-format.md` ("Rule sets": how the update uses `origin` and `ruleSet`; the versions paragraph: the refusal of files too old), `docs/dev/en/explanation/rule-set-choices.md`, `issues/0073-*.md`
- Test: create `tests/engine/file/rule-set-update.test.ts`; `tests/engine/file/edit.test.ts`

**Interfaces:**
- Consumes: `ruleSetDiff`, `RowKey`, `RuleSetDiff` (Task 3).
- Produces:
  ```ts
  export function applyRuleSetUpdate(plan: PlanFile, ruleSet: RuleSetFile, chosen: ReadonlySet<RowKey>): PlanFile;
  // in edit.ts:
  | { readonly kind: "ruleSetUpdate"; readonly ruleSet: RuleSetFile; readonly chosen: readonly RowKey[] }
  // EditFailure gains "rules", "references" and "noChoice"
  ```
  `applyEdit(file, { kind: "ruleSetUpdate", ruleSet, chosen })` calls `applyRuleSetUpdate`. A key in `chosen` that is no row of `ruleSetDiff(file, ruleSet)` is ignored. Refused with an EditError, the plan unchanged: `noChoice` when `chosen` names no row and the difference isn't `recordable`; `rules`, `sources`, `templates`, `references` over their limits (`LIMITS.rules` 1000, `sources` 50, `templates` 20, `references` 100); `sourceDays` when the sources no longer fit the period's computation window (`sourceDaysFit`); `fileBytes` when the result, written by `compactBytes`, is over `LIMITS.fileBytes` and larger than before.

What the update does, from the design's "Copied parts", "The contract's fields" and "After the update":
- each chosen `missing` part is added with `origin` the rule set's `id`, at the end of its list in the rule set's order; a chosen `differs` part is replaced by the rule set's in its place (a source keeps the plan's name, colour and visibility); a chosen `gone` part is removed;
- every copied part that stays, chosen or not, and every own part with the same content as the rule set's part of its `id`, gets `origin` the rule set's `id`;
- a chosen contract row takes the rule set's value (`place`: its state and its options, the options left out when the rule set has none; `week`: all its entries);
- references: the plan's references stay; for every key that a rule added or replaced by a chosen row cites, the rule set's reference is set (its content winning where the plan has the key too). So nothing changes in the references without a chosen rule row, and every key a rule of the result cites exists;
- `ruleSet` is `{ id, name: contract.name ?? id, revision }` of the rule set, as `planFromRuleSet` writes it;
- `plan` stays the same object.

- [ ] **Step 1: Write the failing tests**

In `rule-set-update.test.ts`:
- one test per row kind, checked and unchecked, with the result's lists and `origin`s;
- `origin after an update from another id` — a plan from rule set `A` updated from rule set `B` with a `differs` and a `gone` row unchecked: both parts now have `origin` `B`, and `ruleSetDiff(result, B)` offers both rows again;
- `the keeper's own plan` (Review Focus 1) — `applyRuleSetUpdate(plan, toRuleSet(plan, "r"), new Set())` gives every rule, every non-personal source and every template `origin` `"r"`, leaves the personal sources as they were, `ruleSet` `{ id: "r", … , revision: 1 }`, and no other change;
- `a reference only an unchecked rule cites stays` (Review Focus 2) — the rule set dropped reference `k`, the copied rule citing `k` changed and stays unchecked: the result keeps `k`, and `readFile(writeFile(result))` has no `unknownReference`;
- `the rule set's reference wins for a key both have` — for a key a chosen rule row cites; `references stay without a chosen rule row` — an empty choice leaves `contract.references` deep-equal to the plan's;
- `a rule set without a state leaves the plan's place` (Review Focus 3) — any choice keeps `state` and `options`;
- `the place row takes the state and its options`; `the week row takes every entry`;
- `plan is untouched` — `result.plan` is `plan.plan`;
- the refusals (Review Focus 5): a 51st source, a 1001st rule, a 101st reference, `sourceDays`, `fileBytes`, `noChoice` for `same` with nothing chosen; an empty choice under `newer` is not refused and changes only `ruleSet` and `origin`s.

Properties over `planAndRuleSet` (Task 3) and a random subset of the difference's keys: the result reads back with `readFile(writeFile(result))` without an entry of severity Error; with every key chosen, `ruleSetDiff(result, ruleSet)` has no contract row and no part row; with no key chosen (and `recordable`), the result differs from the plan only in `ruleSet` and `origin`; no `id` of the result is new to both the plan and the rule set.

In `edit.test.ts`: `ruleSetUpdate goes through applyEdit` and `refuses noChoice`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npm test -- tests/engine/file/rule-set-update.test.ts tests/engine/file/edit.test.ts`
Expected: FAIL (module missing).

- [ ] **Step 3: Implement `applyRuleSetUpdate` in `src/engine/file/rule-set-update.ts` and the edit in `edit.ts`**

It computes `ruleSetDiff` itself, so a caller can't apply rows of another difference. Update `applyEdit`'s and `EditFailure`'s doc comments.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- tests/engine/file/rule-set-update.test.ts tests/engine/file/edit.test.ts`
Expected: PASS.

- [ ] **Step 5: The perf scenario**

`ruleSetUpdate:limits` with `base: 125`: the input of `ruleSetDiff:limits` and every key of its difference; `run` calls `applyRuleSetUpdate`. Run `npm run perf` and check that it passes its growth check.

- [ ] **Step 6: Docs and the issue**

- `rule-sets.md`, `## The update`: the facts of the Interfaces block and the list above, the edit and its refusals.
- `file-format.md`, "Rule sets": "Update rules from rule set" matches parts by `id`, takes a part as copied by its `origin` or the plan's `ruleSet`, sets `origin` and `ruleSet` as `rule-sets.md` says (link it). The versions paragraph: a release that stops reading a schema refuses its files with a sentence that names the last release that reads them and says to open the file there once and save it; no schema has been dropped yet, so no such refusal exists.
- `rule-set-choices.md`: the reasons for the update (origins rewritten so unchecked rows come back; references following the rules; the record with no row; the refusal of a file too old waiting for the first dropped schema).
- `issues/0073-*.md` (perf baselines for the edit scenarios): add `ruleSetDiff:limits` and `ruleSetUpdate:limits` to its list of scenarios without a baseline, with their counts from the `npm run perf` output.

- [ ] **Step 7: Check and commit**

`npm run check`, then commit with the subject "Update a plan from a rule set as one plan edit".
