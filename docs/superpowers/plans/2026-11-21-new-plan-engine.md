<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# New plan: engine and worker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The engine can build a new plan file in three ways: from the setup's answers, from a rule set and the personal answers, or as next year's file of an open plan. The worker answers the requests the New dialog will send.

**Architecture:**
- **Engine.** Pure builders in `src/engine/file/new.ts` return the checked in-memory model. Its dates are day numbers and its amounts are `Units`, so `writeFile` and `readFile` round-trip it. Integer period helpers live in `src/engine/counting/period.ts`.
- **Worker.** The session gains these requests:
  - `setupData`: the countries and their local rules.
  - `create`: Empty.
  - `plan`: from the rule set the worker read.
  - `next`: the next file's text.
  - An `unsaved` flag on `open`: a new plan counts as changed until its first save.

**Tech Stack:** TypeScript, Vitest, the Cachegrind perf gate.

**Spec:** `docs/superpowers/specs/2026-11-21-new-plan-design.md`, calls 1 to 9 and "Plan 1". Read the design's Engine and Worker calls, and its Builder check.

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `new-plan-engine`, made from `wp-new-plan`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). For a single file use `npm test -- tests/<path>.test.ts`; for one test, add `-t "<name>"`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, no `node scripts/…` calls. Type check with `npm run typecheck`.
  - Run the full check as `nice -n 19 npm run check`. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - On the branch, never on `main`. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then commit as its own Bash call, in exactly this form: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences without prefixes.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`.
- **Engine:**
  - No `Date` in `src/engine/` (ESLint enforces it). 1 day = 480 units, never floats.
  - The model's amounts are `Units` and its dates are day numbers. `writeFile` turns them into weight strings and ISO dates, so the builders never format.
- **Performance:**
  - No wall-clock assertions in tests.
  - Engine code that processes input of variable size gets a scenario in `tests/perf/scenarios.ts` in the same commit. Scenario names follow `"<engine step>:<input shape>"`.
  - A new scenario starts without a baseline, which the gate reports only as a notice. Writing a baseline is the maintainer's call, so each new scenario is added to issue 0066 (perf baselines for the new scenarios of the real files package) in the same commit.
  - `readAndCompute:limitsPlan` sits at +3.5 % of its baseline, so nothing here runs on the read path.
- **Security:** messages to and from the worker are plain objects. A file's text travels as a string, and every text from a file is shown as text. The builders never build a file the reader would refuse.
- **i18n:** the engine knows no catalogs. Texts that go into a file, such as the labels of the 24 and 31 December rules or the name of a previous plan, arrive in the setup as `Text` values.
- **Docs rule:**
  - `docs/dev/en/reference/architecture.md` lists the page's and the worker's engine imports, and the worker's messages ("Handover"). Each task that adds one updates it.
  - Normative statements go to reference pages, reasons to explanation pages (`docs/dev/en/reference/documentation-style.md`).
  - Nothing outside `issues/` cites `docs/SPEC.md`.
- **Repository text stands on its own:** no pointers to chats, sessions, reviews, `docs/superpowers/` or "Review Focus" items. An issue number always gets a short description next to it.
- **REUSE:** every new file starts with the SPDX header of its kind. Code is EUPL-1.2, as a `//` comment.

## Review Focus

1. **A state whose local rule belongs to another state, an unknown state, or a country without data** in a setup. The builder throws a `RangeError` and the worker answers `failed`. It never writes a file that the reader refuses or repairs (Task 2).
2. **A rule set without a state, planned without one.** The builder throws, and the worker says so through `failed`, instead of opening a plan without a state (Task 3, Task 6).
3. **`next` on a plan that already has 50 sources, or whose spans `importOtherPlan` refuses.** The file is still built, without the source. The answer says why, and the plan on screen is untouched (Task 4, Task 6).
4. **A second `plan` request on the same worker,** after the rule set's plan was built. It answers `failed` and opens nothing, because a worker holds one open (Task 6).
5. **A new plan saved, then undone back to the start.** It is unchanged, as a file opened from disk is. Before its first save it stays changed through undo and redo (Task 5).

---

### Task 1: Period helpers

**Files:**
- Create: `src/engine/counting/period.ts`, `tests/engine/counting/period.test.ts`
- Modify: `docs/dev/en/reference/architecture.md`: the page's engine imports gain `counting/period.ts`.

**Interfaces:**
- Produces:
  - `calendarYear(year: number): PlanPeriod`
  - `yearAndJanuary(year: number): PlanPeriod`
  - `shiftedByYear(range: PlanPeriod): PlanPeriod`
  - `monthsIn(range: PlanPeriod): number`

  `monthsIn` counts the months of `range` inclusively, as the reader counts them. Every function throws a `RangeError` when a year falls outside `MIN_YEAR`..`MAX_YEAR` of `src/engine/days.ts`.

- [x] **Step 1: Write the failing tests:**
  - `calendarYear(2027)` → `{ from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } }`.
  - `yearAndJanuary(2027)` → `{ from: { year: 2027, month: 1 }, to: { year: 2028, month: 1 } }`, and its `monthsIn` is 13.
  - `shiftedByYear` of 2027-03..2028-02 → 2028-03..2029-02.
  - `monthsIn` gives 12 for 2027-01..2027-12, 36 for 2027-01..2029-12 and 37 for 2027-01..2030-01.
  - These throw `RangeError`: `calendarYear(1582)`, `calendarYear(10000)`, `yearAndJanuary(9999)`, and `shiftedByYear` of a range ending in 9999.
  - `yearAndJanuary(9998)` ends in 9999-01.

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/engine/counting/period.test.ts`. Expected: FAIL, module not found.

- [x] **Step 3: Implement** with integer arithmetic and `assertYear` from `days.ts` (or its equivalent check).

- [x] **Step 4: Run them to verify they pass.** Use the same command. Expected: PASS.

- [x] **Step 5: Docs and commit.** `architecture.md` lists `counting/period.ts` among the page's engine imports, as values without data. Run `nice -n 19 npm run check`. Subject: "Add the period helpers of the New setup".

### Task 2: Empty's builder and the 24 and 31 December rules

**Files:**
- Create: `src/engine/file/new.ts`, `tests/engine/file/new.test.ts`

**Interfaces:**
- Consumes: Task 1's `PlanPeriod` helpers. `countries` from `src/data/holidays/index.ts`.
- Produces:
  - `interface NewSetup { readonly country: string; readonly state: string; readonly options: Readonly<Record<string, boolean>>; readonly week: Readonly<Record<Weekday, Units>>; readonly minUnit: Units; readonly range: PlanPeriod; readonly allowance: Units; readonly eves?: { readonly christmasEve: Text; readonly newYearsEve: Text } }`
  - `newPlanFile(setup: NewSetup, id: string): PlanFile`
  - `EVE_RULE_IDS = ["christmas-eve", "new-years-eve"] as const`

- [x] **Step 1: Write the failing tests** in `tests/engine/file/new.test.ts`:
  - **"an Empty plan reads back without a report entry".**
    - Setup: DE, BY, `{ assumption: true }`, Monday to Friday 480 and the weekend 0, `minUnit` 240, `calendarYear(2027)`, allowance 30 × 480, no eves.
    - `readFile(writeFile(file))` is `ok` with an empty report, and `writeFile(read.file) === writeFile(file)`.
    - Also: `id` is the one given, `revision` is 1, `kind` is `"plan"`, and `contract.region` is `{ country: "DE", state: "BY", options: { assumption: true } }`.
    - The single week entry starts on 2027-01-01. `rules`, `sources` and `templates` are `[]`, `theme` is `null`, and the plan has no days, overrides or notes.
  - **"options holds only the chosen local rules"**:
    - `{ assumption: true, augsburg: false }` gives `{ assumption: true }`;
    - `{}` gives a region without `options`.
  - **"the eves add two rules at most half a day with the free time at the end".**
    - With `eves: { christmasEve: { de: "Heiligabend", en: "Christmas Eve" }, newYearsEve: { de: "Silvester", en: "New Year's Eve" } }`, the rules are `christmas-eve` and `new-years-eve`.
    - Each has `match` `{ type: "fixed", month: 12, day: 24 }` (day 31 for the second), `requiredAtMost` 240, `part` `"end"`, and its label.
    - The plan reads back without a report entry. `computePlan(planInput(file))` gives 240 required units on 2027-12-24 (a Friday) and on 2027-12-31 (a Friday).
  - **"minUnit and allowance round-trip at their edges":**
    - `minUnit` 480 and 240;
    - allowance 0 and 400 × 480.
  - **"an invalid setup throws instead of building a file the reader refuses".** Each of these throws a `RangeError`:
    - country `"XX"`;
    - state `"ZZ"`;
    - `{ corpusChristi: true }` for BY (it applies only to SN and TH);
    - a range of 37 months;
    - a `minUnit` that doesn't divide 480 (for example 7).

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/engine/file/new.test.ts`. Expected: FAIL, module not found.

- [x] **Step 3: Implement `newPlanFile`.**
  - The week entry's `from` is `dayFromYmd(range.from.year, range.from.month, 1)`.
  - The checks use `countries` and `LIMITS.periodMonths`, and nothing else.
  - The builder has no loop over input of variable size, so no perf scenario is needed. Say so in the commit body.

- [x] **Step 4: Run them to verify they pass.** Use the same command. Expected: PASS.

- [x] **Step 5: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Build an Empty plan file from the setup's answers".

### Task 3: A plan from a rule set

**Files:**
- Modify: `src/engine/file/new.ts`, `tests/engine/file/new.test.ts`, `tests/perf/scenarios.ts`, `issues/0066-…`

**Interfaces:**
- Produces:
  - `interface PersonalSetup { readonly week?: Readonly<Record<Weekday, Units>>; readonly range: PlanPeriod; readonly allowance: Units; readonly state?: string; readonly options?: Readonly<Record<string, boolean>> }`
  - `planFromRuleSet(ruleSet: RuleSetFile, setup: PersonalSetup, id: string): PlanFile`

- [x] **Step 1: Write the failing tests**, using the model that `readFile` gives of `examples/rules/beispiel-gmbh.regeln.json`:
  - **"the plan takes the rule set's contract, sources, templates and theme, each with its origin".**
    - Every rule, source and template has `origin` equal to the rule set's `id`.
    - `ruleSet` is `{ id, name: contract.name, revision }` of the rule set.
    - The region, `minUnit`, the references and the rules are the rule set's apart from `origin`.
    - The plan has the given range and allowance and no days.
    - It reads back without a report entry.
  - **"without a week, the rule set's week entries stay; with one, a single entry from the period's first day replaces them".**
  - **"a rule set without a state takes the setup's state and local rules".**
    - Use the model of `examples/rules/bauhauptgewerbe.regeln.json`, or a rule set with `region: { country: "DE" }`.
    - Plan it with `state: "NW"`. It reads back without a report entry.
    - Planning it without `state` throws a `RangeError`.
  - **"a rule set without a name names the reference by its id".**

- [x] **Step 2: Run them to verify they fail.** Use the Task 2 command. Expected: FAIL.

- [x] **Step 3: Implement `planFromRuleSet`.** `setup.state` and `setup.options` replace the rule set's own only when given. The same checks as Task 2 run on the resulting region and range.

- [x] **Step 4: Add the perf scenario `new:planFromRuleSetLimits`.**
  - `input(n)` is the model JSON of `toRuleSet(read(limitsPlan(n)), "rules")`. `run` calls `planFromRuleSet(JSON.parse(text), setup, "plan")` with a fixed setup.
  - Use `base: 125`, as `write:limitsPlan` does.
  - Run `nice -n 19 npm run perf`. Expected: the scenario grows below the growth limit and is reported without a baseline.
  - Add the scenario to the list in issue 0066 (perf baselines for the new scenarios).

- [x] **Step 5: Run the tests** with the Task 2 command. Expected: PASS.

- [x] **Step 6: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Build a plan file from a rule set and the personal answers".

### Task 4: Next year's file

**Files:**
- Modify: `src/engine/file/new.ts`, `tests/engine/file/new.test.ts`, `tests/perf/scenarios.ts`, `issues/0066-…`

**Interfaces:**
- Consumes: `importOtherPlan`'s successful result type from `src/engine/file/other-plan.ts`.
- Produces:
  - `interface NextSetup { readonly range: PlanPeriod; readonly allowance: Units; readonly previousName?: Text }`
  - `type PreviousPlan = { readonly plan: OtherPlanRef; readonly entries: <the otherPlan source's entries type> }`
  - `nextPlanFile(file: PlanFile, setup: NextSetup, id: string, previous?: PreviousPlan): { readonly file: PlanFile; readonly left?: "sources" }`

- [x] **Step 1: Write the failing tests**, using the model that `readFile` gives of `examples/plans/beispiel-gmbh-2027.urlaub.json`:
  - **"next year's file keeps everything but the plan".**
    - The contract, the sources, the templates, the theme and `ruleSet` are deep-equal to the example's.
    - The plan has `shiftedByYear(range)`, the setup's allowance, and no days, overrides or notes. `id` is the given one and `revision` is 1.
    - Reading it back reports no entry whose `SEVERITY` is `"error"` or `"warning"`.
  - **"the previous plan becomes a source of leave from another plan".**
    - Build `previous` from `importOtherPlan(writeFile(example), { id: "next", revision: 1 })`.
    - The source has type `"otherPlan"`, the name of the example's contract, the slot `accent-3`, `visible: true`, the import's `plan` and `entries`, and an id that no other source has.
    - The example has a source `previous-year` already. The new id is `previous-plan`, or `previous-plan-2` if that is taken.
  - **"a previous plan without a contract name takes `previousName`".**
  - **"at 50 sources the previous plan is left out and the result says so":** `left === "sources"`, and the sources are unchanged.

- [x] **Step 2: Run them to verify they fail.** Use the Task 2 command. Expected: FAIL.

- [x] **Step 3: Implement `nextPlanFile`.**

- [x] **Step 4: Add the perf scenario `new:nextLimitsPlan`.**
  - `input(n)` is the model JSON of `read(limitsPlan(n))`. `run` calls `nextPlanFile(JSON.parse(text), setup, "next")` without `previous`.
  - Run `nice -n 19 npm run perf`, then add the scenario to issue 0066.

- [x] **Step 5: Run the tests** with the Task 2 command. Expected: PASS.

- [x] **Step 6: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Build next year's plan file, with the previous plan as a source".

### Task 5: The worker builds an Empty plan, and a new plan is unsaved

**Files:**
- Modify:
  - `src/ui/worker/protocol.ts`, `src/ui/worker/session.ts`, `src/ui/worker/serve.ts`, `src/ui/worker/client.ts`
  - `docs/dev/en/reference/architecture.md` (the worker's imports and "Handover")
- Test: `tests/ui/worker/session.test.ts`, `tests/ui/worker/client.test.ts`, `tests/ui/worker/serve.test.ts` (if the routing lives there)

**Interfaces:**
- Consumes: Task 2's `NewSetup` and `newPlanFile`.
- Produces:
  - `protocol.ts`:
    - `interface SetupData { readonly countries: readonly CountryMeta[] }`
    - `interface CountryMeta { readonly id: string; readonly nameKey: string; readonly workWeek: Readonly<Record<Weekday, Units>>; readonly regions: readonly { readonly id: string; readonly nameKey: string }[]; readonly localRules: readonly LocalRuleMeta[] }`
    - `interface LocalRuleMeta { readonly id: string; readonly regions: readonly string[]; readonly nameKey: string; readonly explanationKey: string; readonly sources: readonly { readonly title: string; readonly url: string }[] }`
    - Requests `{ id; type: "setupData" }` and `{ id; type: "create"; setup: NewSetup }`. The `open` request gains `unsaved: boolean`.
    - Response `{ id; type: "setupData"; data: SetupData }`. `create` is answered like an open: `opened` or `failed`.
  - `Session`:
    - `setupData(): SetupData`
    - `create(setup: NewSetup): OpenedFile`
    - `open(text, example, unsaved?)` and `read(text, example, unsaved?)`

    A session opened unsaved, or by `create`, counts as changed until its first `saved` commit, the way a file opened with an Error does.
  - `Engine`:
    - `setupData(): Promise<SetupData>`
    - `create(setup: NewSetup): Promise<OpenOutcome>`
    - `open(text, example, onProgress?, unsaved?)`

- [x] **Step 1: Write the failing tests:**
  - `setupData()` has DE with 16 regions, BY among them with its name key. It has the three local rules with their regions, and each source with its title and URL from `CountryData.sources`. The work week is Monday to Friday 480 and the weekend 0.
  - **"create opens an unsaved plan":**
    - `create(setup)` gives `kind: "plan"` with an empty list, `state.changed === true`, `revision === 1` and `meta.example === false`.
    - After an `apply` and an `undo`, `changed` is still true.
    - After `save("copy")` and `saved`, it is false.
  - **"an unsaved open counts as changed until its first commit":** the example's text opened with `unsaved: true`.
  - **"create with an invalid setup answers failed":** through `respond`, or the routing that answers it, for state `"ZZ"`.
  - In `client.test.ts`: `setupData` and `create` are posted and answered through the queue, as `apply` is.

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/ui/worker/session.test.ts tests/ui/worker/client.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement.**
  - The session opens a model directly through one private path that `finish` and `create` share.
  - `create` uses `crypto.randomUUID()` through the typed accessor that `save` already uses.
  - Units in `CountryMeta.workWeek` come from `parseWeight` of the data's weight strings.

- [x] **Step 4: Run them to verify they pass.** Use the same command. Expected: PASS.

- [x] **Step 5: Docs and commit.** `architecture.md` lists the worker's new import `new.ts` and the messages `setupData` and `create`, with the `unsaved` open. Run `nice -n 19 npm run check`. Subject: "Build an Empty plan in the worker and keep a new plan unsaved".

### Task 6: The worker plans from a rule set, and builds next year's file

**Files:**
- Modify: `src/ui/worker/protocol.ts`, `src/ui/worker/session.ts`, `src/ui/worker/serve.ts`, `src/ui/worker/client.ts`, `docs/dev/en/reference/architecture.md`
- Test: `tests/ui/worker/session.test.ts`, `tests/ui/worker/client.test.ts`

**Interfaces:**
- Consumes: Task 3's `PersonalSetup` and `planFromRuleSet`; Task 4's `NextSetup`, `nextPlanFile`, `PreviousPlan`; `importOtherPlan`; `writeFile`.
- Produces:
  - **`OpenedFile`.** For a rule set it becomes `{ kind: "ruleSet"; list: OpenList; ruleSet: RuleSetMeta }`, with `interface RuleSetMeta { readonly name?: Text; readonly country: string; readonly state?: string; readonly options?: Readonly<Record<string, boolean>>; readonly week: readonly WorkWeekEntry[]; readonly minUnit: Units }`.
    - It sends all of the rule set's week entries (at most 100), because the preset depends on the period the user chooses. This is a refinement of the design's "first and newest entry".
  - **Requests.**
    - `{ id; type: "plan"; setup: PersonalSetup }`, answered with `opened` or `failed`.
    - `{ id; type: "next"; setup: NextSetup; include: boolean }`, answered with `{ id; type: "nextFile"; text: string; left?: "sources" | "refused" }`.
  - **`Session`.**
    - `plan(setup: PersonalSetup): OpenedFile`. It uses the rule set kept by `finish`, and only once.
    - `next(setup: NextSetup, include: boolean): { text: string; left?: "sources" | "refused" }`.
  - **`Engine`.**
    - `planFromRuleSet(setup: PersonalSetup): Promise<OpenOutcome>`
    - `next(setup: NextSetup, include: boolean): Promise<{ text: string; left?: "sources" | "refused" }>`

- [x] **Step 1: Write the failing tests:**
  - **"a rule set's answer carries its meta".** For `beispiel-gmbh.regeln.json`, `ruleSet` has the name, DE, BY, its options, its week entries and `minUnit` 240. For a rule set without a state, `state` is `undefined`.
  - **"plan builds an unsaved plan from the rule set read before".**
    - `read` and `finish` of the rule set, then `plan(setup)`, give `kind: "plan"` with `changed === true`.
    - The result's rules carry `origin`.
  - **"plan without a state for a rule set that has none answers failed".**
  - **"a second plan request answers failed".**
  - **"plan without a rule set read before answers failed".**
  - **"next gives the text of next year's file".**
    - On the example after an `apply` of one day, `next(setup, false)` gives a text that reads back as a plan with the shifted range and no days.
    - The session's state is unchanged: the same `changed`, and the applied day still there.
  - **"next with include adds the plan as on screen as a source":** the source's entries contain the applied day.
  - **"next with include at 50 sources says sources".**
  - In `client.test.ts`: `planFromRuleSet` and `next` go through the queue.

- [x] **Step 2: Run them to verify they fail.** Use the Task 5 command. Expected: FAIL.

- [x] **Step 3: Implement.**
  - `next` builds the current file with the current leave, `{ ...open.file, plan: { ...open.file.plan, days: current } }`, for `importOtherPlan(writeFile(current), { id: newId, revision: 1 })`.
  - It passes `open.file`, the saved baseline, to `nextPlanFile`.
  - A refused import gives `left: "refused"`.

- [x] **Step 4: Run them to verify they pass.** Use the same command. Expected: PASS.

- [x] **Step 5: Docs and commit.** `architecture.md` gets the messages `plan` and `next`, and the rule set meta. Run `nice -n 19 npm run check`. Subject: "Plan from the rule set the worker read, and build next year's file in the worker".
