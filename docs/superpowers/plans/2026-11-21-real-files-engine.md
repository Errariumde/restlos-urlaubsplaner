<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Real files, plan 1: engine and leave bar prerequisites Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build calls 1 to 6 of the work package design: the problem `mandatoryOnFreeTime`, the press fix of the leave bar, a `subject` on report entries, `notJson` with line and column, the check in steps (`checkSteps`), and three new perf scenarios, with the reference pages they change.

**Architecture:** Engine changes in `src/engine/counting/` (problem) and `src/engine/file/` (subject pass, JSON error scanner, check generator), each with unit tests and, where input size varies, a perf scenario in `tests/perf/scenarios.ts`. Two UI changes: the problem's sentence in `src/ui/calendar/problems.ts` with the components that show it, and `press` in `src/ui/calendar/leave-switch.ts`. No worker, protocol or dialog work: that is plan 2.

**Tech Stack:** TypeScript, Svelte 5, Vitest, fast-check 4.10.2, ICU message catalogs, Cachegrind perf gate (`npm run perf`).

**Spec:** `docs/superpowers/specs/2026-11-21-real-files-design.md`, "Calls" → "Engine" (calls 1 to 6) and "Scope per plan" → "Plan 1". Issues: 0051 (mandatory leave that lies wholly on time without work is silent), 0048 (a calendar key for finer leave steps, and the smallest leave unit in the contract dialog; last criterion only), 0017 (messages in the open dialog; engine half).

**Calls made in this plan** (undoable, within the reference and the design):
- **The problem's names reach the sentence through an ICU select.** `detail.problem.mandatoryOnFreeTime` takes `hasNames` (`yes`/`other`) and `names` (a list already formatted with `formatList`). The day detail and the allowance panel name the rules and sources by label (`problemNames`); the day cell's label, which has only codes, uses the variant without names. The design asks for names "by label from `PlanMeta.rules` and `PlanMeta.sources`"; the cell label has no room for them and the detail lists them anyway.
- **`DayDetailData.problems` carries the `Problem` objects**, not only codes, so the detail can name them.
- **The allowance panel gets an optional `meta` prop** (`Pick<PlanMeta, "rules" | "sources">`); without it (the gallery) it uses the variant without names.
- **The press rule:** with a full day of own leave on a day with time without work (`0 < required.value < 480`), a press shrinks own leave from the edge where the time without work lies (`required.freePart`); otherwise the nearer-edge rule stays. `reach` and `dragEdge` keep their code; Task 3 pins them on the three cases.
- **`subject` is computed from the raw JSON in one pass in `readFile`**, for every entry of a loaded file's report and of an `invalidCore` report, Errors, Warnings and Infos alike. A source entry's subject has the entry's `date` and `name` only, not its source's. A reference key with dots is matched against the raw keys of `contract.references`, longest key first. A key whose own name looks like a list path (an unknown key `rules[0]` inside `contract`) takes that list entry's subject: accepted, as it needs a hand-made key of that shape.
- **`notJson` without a position:** if `JSON.parse` throws and the scanner finds no error (it must not happen; the property test pins it), the refusal is `notJson` without `data`.
- **Line breaks:** LF, CR LF (one break) and a lone CR each end a line, as editors count them.
- **`checkSteps` yields the hints of one rule or match entry per step**, possibly empty, in `checkRules`' order; the number of steps is `checkCount(file)`.
- **The perf baseline waiting issue is written by this plan** (next free number, 0066 at the time of writing), because this plan adds the scenarios it asks about. Task 1 creates it; Tasks 4 and 5 add their scenarios to it.
- **No spec text moves in this plan:** none of calls 1 to 6 builds a part of `docs/SPEC.md` (the Loading bullet of "Sharing and validation", with Skip, moves in plan 2). Each task updates the reference pages it names.

**Not in this plan:** the worker's `CheckHint` type and the hints' subjects (plan 2, from the loaded file), any dialog, the `LIMITS` import on the page.

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `real-files-engine` (made from `wp-real-files`). Don't switch branches, and don't create branches or worktrees. No task builds the app or runs e2e.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`; one test: add `-t "<name>"`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, no `node scripts/…` calls. Type check with `npm run typecheck`, lint with `npm run lint`.
  - `npm run plan -- <file>` prints what the engine reads and computes for a file.
  - Keep commands simple, one tool each. Run the full check as `nice -n 19 npm run check`; it must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - On the branch, never on `main`. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call, then commit as its own Bash call in exactly this form: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences without prefixes.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`.
- **Counting model:** 1 day = 480 integer units (`UNITS_PER_DAY`); no floats for day fractions, no assumption "only 0, ½, 1". Cost per day = the overlap of the leave with the day's working time.
- **Performance:** no wall-clock assertions in tests. Engine code that processes input of variable size gets a scenario in `tests/perf/scenarios.ts` in the same commit. New scenarios start without a baseline (`noBaseline` is a notice, not a failure). Never raise the baseline and never run `npm run perf -- --update`: that is the maintainer's. If an existing scenario rises over 5 %, make the code cheaper; if that is impossible, stop and report it, and add it to the perf waiting issue.
- **Dates:** the engine uses integer day numbers, never JavaScript `Date` (ESLint enforces it).
- **i18n:** every user-visible text through the catalogs `src/ui/i18n/de.json` and `en.json`, both in the same commit, ICU MessageFormat, no sentence concatenation; follow `docs/dev/en/howto/ui-texts.md` and the glossary (`docs/dev/en/reference/glossary.md`: Pflichturlaub = Mandatory leave, Tagesregel = Day rule, Kalenderquelle = Calendar source). German informal "du".
- **Security:** reading untrusted text never throws and keeps its size limits (`LIMITS` in `src/engine/file/limits.ts`, `fileBytes` 10,485,760); new scanners are linear and iterative (no recursion on input depth).
- **Browsers:** only features of the current Firefox ESR (`build.target` `firefox153`).
- **REUSE:** every new file starts with the SPDX header its kind uses (code EUPL-1.2: `// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors` / `// SPDX-License-Identifier: EUPL-1.2`; Markdown CC-BY-4.0 as an HTML comment).
- **Docs rule:** a feature commit updates, in the same commit, the reference page and heading its task names. Normative statements go to `docs/dev/en/reference/`, reasons to `docs/dev/en/explanation/`. No code or doc outside `issues/` cites `docs/SPEC.md` (`npm run check` fails on it). Developer pages link relatively. Style: `docs/dev/en/reference/documentation-style.md`.
- **Repository text stands on its own:** no pointers to chats, sessions, reviews or `docs/superpowers/`; an issue number always gets a short description next to it.
- **Issue bookkeeping:** the commit that finishes an issue's criteria ticks them (`[ ]` → `[x]`); a finished issue gets `status: done`, `closed: <date of the commit>` and `branch: wp-real-files` in that commit. Issues 0017 and 0048 stay `in-progress`.
- **Svelte:** for changed components, use the Svelte MCP server's docs and autofixer where the session has it.

## Review Focus

1. **A text of 10 MB of `[`, or one that ends deep inside nested values:** the scanner must give the end position without a stack overflow and in linear time. Test: Task 5, `"[".repeat(1_000_000)` gives `{ line: 1, column: 1_000_001 }`.
2. **Control characters and lone surrogates inside strings:** `JSON.parse` rejects raw U+0000–U+001F in a string but accepts a lone surrogate, U+007F and U+2028; the scanner must agree. Test: Task 5, `"\"a\u0001\""` gives column 3, `"\"\uD800\""` and `"\" \""` give `undefined`.
3. **A day with two pieces of mandatory leave, one on the work and one off it, and a lowered day in the margin before the period:** the problem names only the piece off the work; a margin day is never reported. Test: Task 1, "names only the mandatory leave that misses the work" and the exact-pair test, which expects one problem although 24 December 2026 lies in the computation window.
4. **A list entry that isn't an object, a reference key `__proto__`, an `id` of the wrong type or over 200 code points:** no `subject`, no throw. Test: Task 4, "leaves out a subject it can't trust".
5. **A perf scenario that measures a refusal it didn't expect:** `read:notJsonAtEnd` must throw on a valid file and on any other refusal, `read:manyDroppedEntries` when its entries have no subject. Test: Task 5 and Task 4 in `tests/perf/scenarios.test.ts`.

---

### Task 1: The problem `mandatoryOnFreeTime`

**Files:**
- Modify: `src/engine/counting/leave.ts` (new export), `src/engine/counting/plan.ts` (`Problem`, `PROBLEM_ORDER`, `computePlan`)
- Modify: `src/ui/calendar/problems.ts` (`problemText`), `src/ui/i18n/de.json`, `src/ui/i18n/en.json`
- Modify: `scripts/plan-summary.ts` (`problem`), `tests/scripts/plan-summary.test.ts`
- Modify: `tests/engine/file/shapes.ts` (new shape), `tests/perf/scenarios.ts`
- Test: `tests/engine/counting/plan.test.ts`, `tests/engine/counting/leave.test.ts`, `tests/ui/calendar/problems.test.ts`
- Docs: `docs/dev/en/reference/problems.md` ("Kinds", both tables), `docs/dev/en/reference/day-rules-format.md` ("Part"), `docs/dev/en/reference/counting-model.md` ("Mandatory leave"), `docs/dev/en/explanation/counting-choices.md` ("Why")
- Issues: `issues/0051-mandatory-leave-on-time-without-work-is-silent.md`; create `issues/0066-perf-baselines-for-the-real-files-scenarios.md` (next free number)

**Interfaces:**
- Produces:
  - `leave.ts`: `export function mandatoryOffWork(required: Pick<RequiredWork, "value" | "freePart">, pieces: readonly LeavePiece[]): { ruleIds: string[]; sourceIds: string[] }` — the `ruleId`s and `sourceId`s of mandatory pieces whose span overlaps none of the work block, each once, in input order. Throws RangeError like `evaluateLeave` for bad units.
  - `plan.ts`: `Problem` gains `{ readonly code: "mandatoryOnFreeTime"; readonly day: DayNumber; readonly ruleIds: readonly string[]; readonly sourceIds: readonly string[] }`. `PROBLEM_ORDER`: `leaveOutsidePeriod` 0, `leaveWithoutRequiredWork` 1, `leaveOnFreeTime` 2, `mandatoryOnFreeTime` 3, `leaveTakenInOtherPlan` 4, `conflictingForcedRules` 5, `uncoveredNeed` 6.
  - `problems.ts`: `export function problemText(code: Problem["code"], t: Translate, names?: string): string` — `names` is used only by `mandatoryOnFreeTime` (`hasNames: "yes"` and `names` when given, else `hasNames: "no"`).
  - Catalog key `detail.problem.mandatoryOnFreeTime`:
    - en: `"{hasNames, select, yes {This mandatory leave lies on time that is off anyway. Look at: {names}.} other {This mandatory leave lies on time that is off anyway. Look at its day rule or calendar source.}}"`
    - de: `"{hasNames, select, yes {Dieser Pflichturlaub liegt auf ohnehin freier Zeit. Sieh dir an: {names}.} other {Dieser Pflichturlaub liegt auf ohnehin freier Zeit. Sieh dir seine Tagesregel oder Kalenderquelle an.}}"`
    - The wording may be refined through the UI texts how-to; the tests then use the refined text.
  - `tests/engine/file/shapes.ts`: `export function mandatoryOnFreeTimePlan(n: number): string` — a plan file, `range` 2027-01 to 2029-12, `BAVARIA_CONTRACT` with two rules over the range `once 2027-01-01` to `once` (2027-01-01 + n − 1): `{ id: "short", …, requiredAtMost: "1/2" }` and `{ id: "noon", …, mandatory: "1/2" }`, and one source `{ id: "closure", name: "C", type: "mandatory", color: { slot: "accent-1" }, visible: true, entries }` with n `{ date, take: "1/2" }` entries on the same days. n ≤ 1095.

- [x] **Step 1: Record what the examples compute now**

Before any change, for each file in `examples/minimal/`, `examples/plans/` and `examples/rules/`, run `npm run plan -- <file>` and save its output under `$TMPDIR/plan-before/` (one file per example). Step 9 compares against them.

- [x] **Step 2: Write the failing engine tests** in `tests/engine/counting/plan.test.ts`, `describe("computePlan: mandatory leave on time without work", …)`. With `pair = [{ id: "christmas-eve", match: fixed(12, 24), requiredAtMost: HALF }, { id: "christmas-eve-noon", match: fixed(12, 24), mandatory: HALF }]` (both without `part`):
  - `it("reports the rule pair of 24 December without part", …)`: `plan({ contract: withRules(...pair) }).problems` toEqual `[{ code: "mandatoryOnFreeTime", day: d("2027-12-24"), ruleIds: ["christmas-eve-noon"], sourceIds: [] }]` (one problem: 24 December 2026 lies in the window but not in the period); that day's `evaluation.mandatoryCost` 0 and `remaining` 240.
  - `it("reports it with an explicit part end, and not with part start", …)`: `mandatory` rule with `part: "end"` gives the same problem; with `part: "start"` problems `[]` and `mandatoryCost` 240.
  - `it("reports mandatory leave from a calendar source", …)`: `withRules(pair[0])`, `sources: [{ type: "mandatory", day: d("2027-12-24"), sourceId: "closure-days", take: HALF }]` → `[{ code: "mandatoryOnFreeTime", day: d("2027-12-24"), ruleIds: [], sourceIds: ["closure-days"] }]`.
  - `it("doesn't report a closure across a holiday", …)`: rule `{ id: "bridge", match: { type: "range", from: once("2027-05-06"), to: once("2027-05-07") }, mandatory: FULL }` (6 May 2027 is Ascension Day, 7 May a working Friday) → no problem with code `mandatoryOnFreeTime`; `dayOf(result, "2027-05-06").required.value` 0.
  - `it("doesn't report mandatory leave on work another plan's leave covers", …)`: rule `{ id: "noon", match: once("2027-03-10"), mandatory: HALF }`, `sources: [{ type: "otherPlan", day: d("2027-03-10"), sourceId: "p", from: 240, to: 480, kind: "leave" }]` → problems `[]`, `mandatoryCost` 0.
  - `it("names only the mandatory leave that misses the work", …)` (Review Focus 3): `withRules(pair[0], { id: "late", match: fixed(12, 24), mandatory: 120 }, { id: "early", match: fixed(12, 24), mandatory: 120, part: "start" })` and own `leave("2027-12-24", HALF, "end")` → problems `[{ code: "leaveOnFreeTime", day }, { code: "mandatoryOnFreeTime", day, ruleIds: ["late"], sourceIds: [] }]`.
  - In `tests/engine/counting/leave.test.ts`, `describe("mandatoryOffWork", …)`: `{ value: 240, freePart: "end" }` with pieces mandatory 240 `"end"` (`ruleId: "a"`), mandatory 120 `"start"` (`sourceId: "s"`), mandatory 240 `"end"` again (`ruleId: "a"`) → `{ ruleIds: ["a"], sourceIds: [] }`; `{ value: 240, freePart: "start" }` with mandatory 240 `"start"` (`sourceId: "s"`) → `{ ruleIds: [], sourceIds: ["s"] }`; own and other-plan pieces are ignored.

- [x] **Step 3: Run them to verify they fail**

Run: `npm test -- tests/engine/counting/plan.test.ts` and `npm test -- tests/engine/counting/leave.test.ts`. Expected: FAIL (no `mandatoryOnFreeTime`, no `mandatoryOffWork`).

- [x] **Step 4: Implement** `mandatoryOffWork` in `leave.ts` (reuse `blockStart`, `pieceSpan`, `measureWithin`), and in `computePlan` push the problem for a day `inPeriod` with `required.value > 0` when the day's pieces include mandatory leave and `mandatoryOffWork` gives any id. Call it only on days with a mandatory piece, so `readAndCompute:limitsPlan` doesn't rise. Add the code and order to `Problem` and `PROBLEM_ORDER`.

- [x] **Step 5: Write the failing sentence and summary tests**
  - `tests/ui/calendar/problems.test.ts`, `it("says that mandatory leave lies on time that is off anyway, with and without names", …)`: `problemText("mandatoryOnFreeTime", catalog("en"))` is the en `other` variant; `problemText("mandatoryOnFreeTime", catalog("en"), "Heiligabend")` is `"This mandatory leave lies on time that is off anyway. Look at: Heiligabend."`; the same two for `de`. The file's `catalog` helper only looks keys up and can't format the select: build `t` with `IntlMessageFormat` as `tests/ui/calendar/label.test.ts` does (its `i18n(locale)`), and keep the existing `leaveOnFreeTime` test passing.
  - `tests/scripts/plan-summary.test.ts`: a problem `{ code: "mandatoryOnFreeTime", day, ruleIds: ["noon"], sourceIds: ["closure"] }` prints `  mandatoryOnFreeTime <iso> (noon, closure)`.

- [x] **Step 6: Run them to verify they fail**, then **implement**: the `case "mandatoryOnFreeTime"` in `problemText` (key spelled out, so the catalog check sees it), both catalog keys, and in `scripts/plan-summary.ts` `problem()` the `ruleIds` followed by the `sourceIds`.

- [x] **Step 7: Add the perf scenario** `readAndCompute:mandatoryOnFreeTime` to `SCENARIOS`, `base: 60` (480 and 960 days), `input: mandatoryOnFreeTimePlan`, `run`: read with the file's `read` helper, throw `"perf scenario input is not a plan file"` for a rule set, `computePlan(planInput(file))`, and throw `"perf scenario input gives no mandatoryOnFreeTime"` unless a problem has that code. Leave `readAndCompute:limitsPlan` and its fixture as they are.

- [x] **Step 8: Run the tests**

Run: `npm test -- tests/engine/counting tests/ui/calendar/problems.test.ts tests/scripts/plan-summary.test.ts tests/perf/scenarios.test.ts`. Expected: PASS.

- [x] **Step 9: Compare the examples.** Run `npm run plan -- <file>` again for every example and diff against `$TMPDIR/plan-before/`. Expected: no difference (`muster-ag-2027`'s `christmas-eve` lies on a full working day; 24 December 2028 is a Sunday). Any difference is stated in issue 0051's notes and the commit body.

- [x] **Step 10: Docs**
  - `problems.md`, "Kinds": a row after `leaveOnFreeTime`: `mandatoryOnFreeTime` — mandatory leave from a day rule or a source of type Mandatory leave, on a day with required work, a piece of which overlaps none of the work, such as `mandatory` ½ at the `"end"` on a 24 December whose work stops at noon; it names those pieces' rules (`ruleIds`) and sources (`sourceIds`); mandatory leave on work that another plan's leave covers is not reported. The sentence table gets the row with both variants.
  - `day-rules-format.md`, "Part": one sentence that mandatory leave lying wholly on time without work on a day with required work costs nothing and is reported as `mandatoryOnFreeTime` ([Kinds](problems.md#kinds)).
  - `counting-model.md`, "Mandatory leave": a bullet **On time without work** saying the same with the link.
  - `counting-choices.md`, "Why": a bullet **Mandatory leave on time without work is reported**: a rule author can't otherwise tell that a rule does nothing on a day; the sentence points to the rule or source, because the day itself can't change it.

- [x] **Step 11: Issues.** Issue 0051: tick criteria 2, 3 and 4 (criterion 1 waits for the names in Task 2); add to its notes that the problem was chosen. Create the perf waiting issue from `issues/_template.md`: `status: waiting`, `area: performance`, title "Perf baselines for the real-files scenarios". Question: may the baselines of the new scenarios be written? Options: (a) approve with `npm run perf -- --update` and record the approval in the commit message; (b) ask for a cheaper implementation first. Recommendation: (a) for the new scenarios, since they only add counts; (b) for any existing scenario that rises over 5 %. List `readAndCompute:mandatoryOnFreeTime`; Tasks 4 and 5 add theirs.

- [x] **Step 12: Check and commit.** `nice -n 19 npm run check` passes (the new scenario reports `noBaseline`). Then `git add` the files above, and commit: subject "Report mandatory leave that lies wholly on time without work".

### Task 2: The sentence names its rule or source

**Files:**
- Modify: `src/ui/calendar/problems.ts`, `src/ui/calendar/detail.ts` (`DayDetailData.problems`, `dayDetail`), `src/ui/calendar/DayDetail.svelte`, `src/ui/allowance/AllowancePanel.svelte`, `src/ui/screens/MainScreen.svelte` (three `AllowancePanel`s)
- Test: `tests/ui/calendar/problems.test.ts`, `tests/ui/calendar/detail.test.ts`
- Docs: `docs/dev/en/reference/problems.md` ("Kinds": where the names show), `docs/dev/en/reference/day-detail.md` ("Detail view", if it describes the problem list)
- Issues: `issues/0051-…` closed

**Interfaces:**
- Consumes: `Problem` with `mandatoryOnFreeTime`, `problemText(code, t, names?)` (Task 1).
- Produces:
  - `export function problemNames(problem: Problem, meta: Pick<PlanMeta, "rules" | "sources">, locale: Locale): string[]` — for `mandatoryOnFreeTime`: each `ruleIds` entry as its `RuleMeta.label` in the UI language (`textFor(label, textLanguage(locale))`), its id when the rule has no label or is unknown; then each `sourceIds` entry as its `SourceMeta.name`, its id when unknown. `[]` for every other code.
  - `export function problemSentence(problem: Problem, meta: Pick<PlanMeta, "rules" | "sources">, i18n: { t: Translate; locale: Locale }): string` — `problemText(problem.code, t, names)` with `names = formatList(problemNames(…), locale)` when that list is non-empty.
  - `DayDetailData.problems: readonly Problem[]` (the day's problems, in the result's order).
  - `AllowancePanel` prop `meta?: Pick<PlanMeta, "rules" | "sources"> | undefined`.

- [x] **Step 1: Write the failing tests**
  - `problems.test.ts`, `it("names the rules by label and the sources by name", …)`: meta `{ rules: [{ id: "noon", label: { de: "Heiligabend mittags", en: "Christmas Eve noon" } }, { id: "bare", label: undefined }], sources: [{ id: "closure", name: "Betriebsruhe", … }] }`, problem `{ code: "mandatoryOnFreeTime", day: 0, ruleIds: ["noon", "bare"], sourceIds: ["closure", "gone"] }` → `problemNames(…, "en")` toEqual `["Christmas Eve noon", "bare", "Betriebsruhe", "gone"]`; `problemNames` of a `leaveOnFreeTime` problem is `[]`.
  - Same file, `it("writes the sentence with the names in a list", …)`: `problemSentence` of `{ ruleIds: ["noon"], sourceIds: ["closure"] }` in en is `"This mandatory leave lies on time that is off anyway. Look at: Christmas Eve noon and Betriebsruhe."`; for `leaveOnFreeTime` it equals `problemText("leaveOnFreeTime", t)`.
  - `detail.test.ts`, "keeps only the problems of its day": expect the `Problem` objects of that day (`toEqual([problems[i], …])`) instead of codes.

- [x] **Step 2: Run them to verify they fail** (`npm test -- tests/ui/calendar/problems.test.ts tests/ui/calendar/detail.test.ts`).

- [x] **Step 3: Implement** both functions in `problems.ts`; `dayDetail` keeps the day's `Problem`s; `DayDetail.svelte` renders `problemSentence(problem, meta, words)`; `AllowancePanel.svelte`'s `problemRow` uses `problemSentence` when `meta` is set, else `problemText(problem.code, …)`; `MainScreen.svelte` passes `{meta}` to all three panels. `cellLabel` stays on codes.

- [x] **Step 4: Run the tests and the type check** (`npm test -- tests/ui`, `npm run typecheck`). Expected: PASS. Run the Svelte autofixer on the three components where available.

- [x] **Step 5: Docs.** `problems.md`, "Kinds": the day detail and the allowance panel name the rules by label and the sources by name; the day cell's label uses the sentence without names. Check `day-detail.md`, "Detail view", and state the same there if it describes the problem list.

- [x] **Step 6: Close issue 0051:** tick criterion 1; `status: done`, `closed:` the commit's date, `branch: wp-real-files`.

- [x] **Step 7: Check and commit.** `nice -n 19 npm run check`; `git add` the files; commit: subject "Name the rule or source of mandatory leave on time without work".

### Task 3: A press keeps the parts with work (issue 0048, last criterion)

**Files:**
- Modify: `src/ui/calendar/leave-switch.ts` (`Model`, `model`, `press`)
- Test: `tests/ui/calendar/leave-switch.test.ts`
- Docs: `docs/dev/en/reference/day-detail.md` ("Leave bar" → "Switches", bullet "A full day of own leave")
- Issues: `issues/0048-calendar-key-for-finer-leave-steps-and-the-smallest-leave-unit-setting.md`

**Interfaces:**
- Produces: `Model` gains `readonly freeEdge: Part | undefined` — `day.required.freePart` when `0 < day.required.value < UNITS_PER_DAY`, else undefined. `press` for a full day of own leave (`ownPart === undefined`): `freeEdge === "end"` → `changeTo(0, index)`; `freeEdge === "start"` → `changeTo(index + 1, parts)`; undefined → the nearer-edge rule as today. Exported signatures don't change.

- [x] **Step 1: Write the failing tests** in `describe("leaveSwitch: a press on a full day with time without work (issue 0048)", …)`, with a helper that finds the switch by `name`:
  - `it("keeps the 1st quarter of 24 December when the 2nd is pressed", …)`: `leaveSwitch(christmasEve([own(480)]), 120)`, switch `part(2, 4)` has `change` `{ day: DAY, take: 120, part: "start" }`.
  - `it("keeps the 4th quarter of a day free in the morning when the 3rd is pressed", …)`: `leaveSwitch(stub({ required: 240, freePart: "start", leave: [own(480)] }), 120)`, switch `part(3, 4)` has `change` `{ day: DAY, take: 120, part: "end" }`.
  - `it("keeps the 1st third of 24 December when the 2nd is pressed", …)`: `leaveSwitch(christmasEve([own(480)]), 160)`, switch `part(2, 3)` has `change` `{ day: DAY, take: 160, part: "start" }`.
  - `it("still shrinks from the nearer edge on a day without time without work", …)`: `leaveSwitch(stub({ leave: [own(480)] }), 120)`, switch `part(2, 4)` → `{ day: DAY, take: 240, part: "end" }`, switch `part(3, 4)` → `{ day: DAY, take: 240, part: "start" }`.
  - In `describe("reach", …)`, `it("reaches from the drag edge on the three cases of issue 0048", …)`: with `edge = dragEdge(day, unit, index)`: 24 December in quarters, index 1 → edge `"start"`, `reach` `{ day: DAY, take: 240, part: "start" }`; the day free in the morning, quarters, index 2 → `"end"`, `{ day: DAY, take: 240, part: "end" }`; 24 December in thirds, index 1 → `"start"`, `{ day: DAY, take: 320, part: "start" }`. These pin today's behaviour: none removes the own leave.

- [x] **Step 2: Run them to verify** the three press cases fail (each gives `remove`) and the others pass: `npm test -- tests/ui/calendar/leave-switch.test.ts`.

- [x] **Step 3: Implement** `freeEdge` and the branch in `press`; update `press`'s doc comment.

- [x] **Step 4: Run the whole file and `tests/ui`.** Expected: PASS, the existing tests unchanged (in half days the morning press on a full 24 December still takes the leave away).

- [x] **Step 5: Docs.** `day-detail.md`, "Switches", the bullet **A full day of own leave:** on a day with time without work, a press takes away the pressed part and the parts between it and the edge where the time without work lies; otherwise the pressed part and the parts between it and the nearer edge of the day. Check "Touch and mouse" still holds (it should).

- [x] **Step 6: Issue 0048:** tick the last criterion; status stays `in-progress`.

- [x] **Step 7: Check and commit.** `nice -n 19 npm run check`; `git add`; commit: subject "Keep the parts with work when a press shrinks a full day with time without work".

### Task 4: A report entry names its part (`subject`)

**Files:**
- Create: `src/engine/file/subject.ts`
- Modify: `src/engine/file/report.ts` (`ReportSubject`, `ReportEntry.subject`), `src/engine/file/read.ts`
- Modify: `tests/engine/file/shapes.ts` (new shape), `tests/perf/scenarios.ts`, `tests/perf/scenarios.test.ts`
- Test: `tests/engine/file/subject.test.ts` (new); existing `tests/engine/file/*.test.ts` whose full-entry expectations now carry a subject
- Docs: `docs/dev/en/reference/file-format.md` ("Reading"), `docs/dev/en/explanation/file-format-choices.md` ("Why reading works this way")
- Issues: `issues/0017-messages-in-the-open-dialog.md`, the perf waiting issue

**Interfaces:**
- Produces:
  - `report.ts`: `export interface ReportSubject { readonly id?: string; readonly name?: Text; readonly date?: string }`; `ReportEntry` gains `readonly subject?: ReportSubject`.
  - `subject.ts`: `export function withSubjects(json: unknown, entries: readonly ReportEntry[]): ReportEntry[]` — each entry whose text path lies in a list entry gets `subject` with the values that are themselves valid; an entry without a valid value has no `subject` key; other entries are returned as they are. Never throws. Where the path lies:

    | Path prefix (text paths) | Raw value | `id` | `name` | `date` |
    | --- | --- | --- | --- | --- |
    | `contract.rules[i]` | the rule | `id` | `label` | – |
    | `contract.references.<key>` | the key | `<key>` | – | – |
    | `sources[i]` (not inside `entries[j]`) | the source | `id` | `name` | – |
    | `sources[i].entries[j]` | the entry | – | `name` | `date` |
    | `templates[i]` | the template | `id` | `name` | – |
    | `plan.days[i]`, `plan.overrides[i]`, `plan.notes[i]` | the entry | – | – | `date` |

    Valid means: `id` passes `isId` and is no prototype key; `name` passes `readText(value, "", LIMITS.shortText, new Report(), "")`; `date` passes `isoDay` (the raw string is kept). A raw value that isn't an object gives no subject. For references, the raw keys of `contract.references` (when it is an object) that pass `isId` and aren't prototype keys are matched as `contract.references.<key>` exactly or followed by `.`, the longest first.
  - `readFile` applies `withSubjects` once to the finished report of a loaded file and of an `invalidCore` refusal.
  - `tests/engine/file/shapes.ts`: `export function droppedDaysPlan(n: number): string` — a plan file, `range` 2027-01 to 2029-12, with n leave days `{ date: isoFromDay(dayFromIso("2027-01-01") + i), take: "x" }`. n ≤ 2000 (`LIMITS.planDays`).

- [x] **Step 1: Write the failing tests** in `tests/engine/file/subject.test.ts` (through `readFile` with `minimal()` and `planFile()` from `./helpers`):
  - `it("names a rule by its id and label", …)`: a rule `{ id: "carnival", label: { de: "Fasching", en: "Carnival" }, match: { type: "fixed", month: 13, day: 1 }, requiredAtMost: "1/2" }` → the entry at `contract.rules[0].match.month` has `subject` `{ id: "carnival", name: { de: "Fasching", en: "Carnival" } }`.
  - `it("names a source by its id and name, and a source entry by its date and name", …)`: a source with an unknown `type` → its entry's `subject` `{ id: "school", name: "Ferien" }`; a valid holiday source with entry `{ date: "2027-05-06", name: "Brücke", required: "x" }` → `{ date: "2027-05-06", name: "Brücke" }`.
  - `it("names a template by its id and name", …)`: a template with one invalid value → `{ id: "t1", name: "Mein PDF" }`.
  - `it("names a leave day, an override and a note by its date", …)`: `planFile({ days: [{ date: "2027-06-01", take: "x" }] })` → `{ date: "2027-06-01" }`; the same for an override and a note with one invalid value each; and the Warning `notMultipleOfMinUnit` of `{ date: "2027-06-01", take: "1/4" }` carries `{ date: "2027-06-01" }` too.
  - `it("names a reference by its key, the longest that matches", …)`: references `"a"` and `"a.b"`, the one at `"a.b"` with an invalid `url` → that entry's `subject` `{ id: "a.b" }`.
  - `it("gives subjects in a refused file", …)`: `planFile` without `id` and with the carnival rule above → `invalidCore`, and the rule's Error carries its subject.
  - `it("leaves out a subject it can't trust", …)` (Review Focus 4): a rule with `id: 5` and `label: "x".repeat(201)` → its entries have no `subject` key; a rule with a valid `id` and that label → `{ id }` only; a source entry with `date: "2027-02-30"` and no name → no `subject`; `contract.rules: [5]` → the entry at `contract.rules[0]` has no `subject`; a reference key `"__proto__"` → no `subject`; `contract.region.state` invalid → no `subject`.
  - The existing property tests in `read-envelope.test.ts` ("never throws, whatever the JSON") keep passing.

- [x] **Step 2: Run them to verify they fail** (`npm test -- tests/engine/file/subject.test.ts`).

- [x] **Step 3: Implement** `withSubjects` in `subject.ts` and apply it in `read.ts` (keep the parsed JSON at hand for the returns of a loaded file and of `refuseCore`). Linear in the report: one prefix match per entry; a cache per list entry is the builder's choice.

- [x] **Step 4: Run all engine tests** (`npm test -- tests/engine`). Existing expectations that compare whole entries now fail where the entry lies in a list entry: add the `subject` each one now carries, checked against its input; change nothing else and drop no assertion.

- [x] **Step 5: Add the perf scenario** `read:manyDroppedEntries`, `base: 125` (1000 and 2000 days), `input: droppedDaysPlan`, `run`: `readFile(text)`; throw `"perf scenario input is refused (<code>)"` when refused; throw `"perf scenario input has no dropped entries with a subject"` when the report is empty or an entry has no `subject`. In `scenarios.test.ts`, `it("read:manyDroppedEntries throws on a file without dropped entries", …)` with `planFile()`.

- [x] **Step 6: Run** `npm test -- tests/perf/scenarios.test.ts tests/engine/file`. Expected: PASS.

- [x] **Step 7: Docs.** `file-format.md`, "Reading", the paragraph on report entries: `subject`, with the table's values and the validity rule, and that it holds values, not sentences. `file-format-choices.md`, "Why reading works this way": a bullet **A subject from the text:** a dropped part exists only in the text; its id, name or date is what someone recognizes, and the app writes the sentence in the UI language.

- [x] **Step 8: Issues.** Issue 0017: tick criterion 1 (the entry carries `subject`; the dialog that shows it is the open package's next plan, which closes the issue). Add `read:manyDroppedEntries` to the perf waiting issue.

- [x] **Step 9: Check and commit.** `nice -n 19 npm run check`; `git add`; commit: subject "Name the part of the file each report entry is about".

### Task 5: `notJson` with line and column

**Files:**
- Create: `src/engine/file/json-position.ts`
- Modify: `src/engine/file/read.ts` (the `notJson` refusal)
- Modify: `tests/perf/scenarios.ts`, `tests/perf/scenarios.test.ts`, `tests/engine/file/other-plan.test.ts` (its `notJson` expectation)
- Test: `tests/engine/file/json-position.test.ts` (new), `tests/engine/file/read-envelope.test.ts`
- Docs: `docs/dev/en/reference/file-format.md` ("Refused", row `notJson`), `docs/dev/en/explanation/file-format-choices.md` ("Why reading works this way")
- Issues: `issues/0017-…` (note), the perf waiting issue

**Interfaces:**
- Produces: `export function jsonErrorPosition(text: string): { readonly line: number; readonly column: number } | undefined` — `undefined` exactly when `JSON.parse(text)` succeeds; otherwise the position of the first character that can't continue a JSON text (RFC 8259 grammar as `JSON.parse` reads it: whitespace only space, tab, LF, CR; no raw U+0000–U+001F in strings; lone surrogates allowed), or the end of the text when it stops too early. Both from 1; the column counts code points since the line's start; LF, CR LF and a lone CR each end a line. Iterative, one pass. `readFile` passes the text after a leading byte-order mark is cut and refuses with `{ code: "notJson", data: { line, column } }` (without `data` if the scanner finds nothing).

- [x] **Step 1: Write the failing tests** in `json-position.test.ts`:
  - `it.each` positions: `"{"` → 1:2; `""` → 1:1; `"   "` → 1:4; `"{}x"` → 1:3; `"01"` → 1:2; `"-"` → 1:2; `"1."` → 1:3; `"[1,]"` → 1:4; `'{"a":1,}'` → 1:8; `"trux"` → 1:4; `'"\\x"'` (text `"\x"`) → 1:3; `'{\r\n  "a": tru\r\n}'` → 2:11; `'{\r"a" 1}'` → 2:5; `'{\n"a" 1}'` → 2:5; `'["😀" x]'` → 1:6.
  - `it("agrees with JSON.parse on strings", …)` (Review Focus 2): `"\"a\u0001\""` → 1:3; `"\"\uD800\""`, `"\"\u007F\""`, `"\" \""` → `undefined`.
  - `it("finds the end of a deep nest without recursion", …)` (Review Focus 1): `"[".repeat(1_000_000)` → 1:1_000_001.
  - Property tests with fast-check: `fc.json()` texts give `undefined`; strings over the alphabet `{}[]",:0123456789-+.eEtrufalsn \t\n\r\\` and a few others (`x`, `\u0001`, `😀`) give `undefined` exactly when `JSON.parse` doesn't throw; the same for `fc.json()` texts with one character deleted or one inserted at any index.
  - `read-envelope.test.ts`: `readFile("{")` toEqual `{ ok: false, refusal: { code: "notJson", data: { line: 1, column: 2 } }, report: [] }`; `readFile("﻿{")` the same (the mark isn't counted).

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement** the scanner (an explicit stack of container kinds, no recursion) and the refusal in `read.ts`. Update `other-plan.test.ts`'s `importOtherPlan("{", …)` expectation to the refusal with `data: { line: 1, column: 2 }`.

- [x] **Step 4: Add the perf scenario** `read:notJsonAtEnd`, `base: 1000`, `input: (n) => calendarRanges(n).slice(0, -1)` (the closing brace cut, so the error is at the end), `run`: throw `"perf scenario input is not refused as notJson with a position"` unless `readFile(text)` is refused with `notJson` and `data`. In `scenarios.test.ts` (Review Focus 5): leave `read:notJsonAtEnd` out of "throws on a refused input"; add `it("read:notJsonAtEnd throws on a file that is JSON", …)` with `minimal()` and `it("read:notJsonAtEnd throws on another refusal", …)` with `minimal({ schema: "restlos/2" })`.

- [x] **Step 5: Run** `npm test -- tests/engine/file tests/perf/scenarios.test.ts`. Expected: PASS.

- [x] **Step 6: Docs.** `file-format.md`, "Refused", row `notJson`: `data.line` and `data.column`, both from 1, give the first character that can't continue a JSON text, or the end of the text; the column counts code points, a leading byte-order mark isn't counted, and LF, CR LF and CR each end a line. `file-format-choices.md`, "Why reading works this way": a bullet **A position for a syntax error:** the scanner runs only after `JSON.parse` failed, so valid files cost nothing, and each browser words its own error text differently, also by locale.

- [x] **Step 7: Issues.** Issue 0017: a note that the engine gives the position; criterion 2 is ticked with the dialog. Add `read:notJsonAtEnd` to the perf waiting issue.

- [x] **Step 8: Check and commit.** `nice -n 19 npm run check`; `git add`; commit: subject "Give the line and column of a JSON syntax error".

### Task 6: The check in steps (`checkSteps`)

**Files:**
- Modify: `src/engine/file/check.ts`
- Test: `tests/engine/file/check.test.ts`
- Docs: `docs/dev/en/reference/file-format.md` ("Checking")

**Interfaces:**
- Produces: `export function* checkSteps(file: AnyFile, positions: Positions): Generator<readonly CheckEntry[], void, undefined>` — one step per contract rule, then per match entry of each source in loaded order, each yielding that rule's or entry's hints (possibly `[]`); `checkCount(file)` steps in all; one `dayRuleWarningsMemo()` per run. `checkRules(file, positions, onProgress?)` keeps its signature and contract (`onProgress(0, total)` first, then once per step) and runs on `checkSteps`. Plan 2's worker takes the steps in time slices.

- [x] **Step 1: Write the failing tests** in `describe("checkSteps", …)`:
  - `it("gives the hints of checkRules, one step per rule or match entry", …)`: for the fixtures already in the file (carnival and old closure; the source with a match entry and a date entry) and for every file in `examples/` (read with `readFile` from disk), `[...checkSteps(file, positions)].flat()` toEqual `checkRules(file, positions)` and the number of steps equals `checkCount(file)`.
  - `it("stops where the caller stops", …)`: with rules `[carnival, oldClosure]`, the first `next()` gives `{ done: false, value: [{ code: "mixedRangeEnds", path: "contract.rules[0]" }] }`; the generator is then left alone without error.
  - The existing `checkRules` and progress tests pass unchanged.

- [x] **Step 2: Run them to verify they fail** (`npm test -- tests/engine/file/check.test.ts`).

- [x] **Step 3: Implement** `checkSteps` and rewrite `checkRules` on it.

- [x] **Step 4: Run** `npm test -- tests/engine/file/check.test.ts`, then `npm run perf`. Expected: PASS; `check:earlyEasterRanges` and `check:calendarRangesOffWeekday` stay within 5 % of the baseline (they cover the steps; no new scenario). If either rises over 5 %, never update the baseline: make the steps cheaper, or keep `checkRules` on its plain loop and let `checkSteps` share the per-rule work with it; the baseline is the maintainer's (`AGENTS.md`, "Performance").

- [x] **Step 5: Docs.** `file-format.md`, "Checking": `checkSteps(file, positions)` gives the same hints in steps, one per rule or match entry in the same order, each the hints of its rule or entry; `checkRules` runs on it; a caller that stops taking steps stops the check.

- [x] **Step 6: Check and commit.** `nice -n 19 npm run check`; `git add`; commit: subject "Run the rule check in steps".
