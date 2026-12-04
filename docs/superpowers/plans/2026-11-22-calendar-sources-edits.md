<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar sources: the edit model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every part of an open plan can be edited through one undo history: leave as today, and the contract name, place, work week, unit, period, allowance and calendar sources through a new `edit` request.

**Architecture:**
- **Edits.** A pure engine module, `src/engine/file/edit.ts`, applies a `PlanEdit` to a `PlanFile` and checks the result as the reader would.
- **History.** The worker's session keeps a history of whole `PlanFile`s, with shared structure. It rebuilds the counting input and the plan's meta only when the contract, the sources, the range or the allowance changed.
- **The page.** It gets `Engine.edit` and `app.edit`. No UI is built in this plan.

**Tech Stack:** TypeScript, Vitest, the Cachegrind perf gate.

**Spec:** `docs/superpowers/specs/2026-11-22-calendar-sources-design.md`: calls 1 to 5, 8a, 8b and 9 (the edit scenarios). Plan 1 in "Scope per plan".

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `calendar-sources-edits`, made from `wp-calendar-sources`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, and **never `node scripts/…`, not even for a read-only check**.
  - Never `git stash`, `git reset` or `git checkout -- <file>`.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs>`. Task 3 runs the full `npm run test:e2e` once, because the session's history changes under every e2e test.
  - Run the full check as `nice -n 19 npm run check`. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - Commit on the branch only. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call, then, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`.
- **Engine:**
  - The engine uses integer day numbers, never `Date`.
  - Engine code that processes input of variable size gets a perf scenario in `tests/perf/scenarios.ts` in the same commit.
  - Never write perf baselines.
- **Behaviour kept:** every existing unit and e2e test passes unchanged, apart from tests that assert the old history type. Leave edits behave as today, and so do undo, redo, save, `changed` and the hint line.
- **Docs:** a feature commit updates the reference pages its task names. Repository text stands on its own, with no pointers to chats, reviews or `docs/superpowers/`, and an issue number always carries a short description.
- **REUSE:** every new file gets the SPDX header of its kind.

## Decisions this plan makes

Each one can be undone and keeps to the design.

- **`PlanEdit`** lives in `src/engine/file/edit.ts`, so that the engine owns what an edit means. `protocol.ts` imports it as a type.
- **The reasons of a refused edit** form one union, `EditFailure`:
  - `range`, `allowance`, `minUnit`, `week`, `state`, `options` and `name` for the settings;
  - `sources`, `entries`, `except` and `sourceDays` for the limits;
  - `unknownSource` for an id that isn't in the plan.
- **A refused edit** throws `EditError extends RangeError` with `reason`, as `BuildError` does. The worker answers `failed` with that reason.
- **The step label.** Each history step carries a `StepLabel`, so that undo and redo can say what they undid. The answers of `undo` and `redo` carry the label of the step they moved over. The page shows nothing new yet; the UI plans use it.
- **Checks reuse the reader's functions** where they exist: the period check, the unit check, `expandSources` for the source days, and the limits in `LIMITS`. No limit number is written twice.

## Review Focus

- **Undo across kinds.** Settings, then leave, then a source add, undone three times and redone three times, ends where it began. The plan on screen, its `changed` and its numbers are right at each step (Task 3).
- **Returning to the saved values.** A settings edit that changes the allowance and a second that changes it back leave `changed` false. So does an undo back to the opened file (Task 3).
- **A shorter period with leave outside it.** The edit succeeds, the leave stays, and `leaveOutsidePeriod` problems appear (Task 1).
- **A source add at the source-day limit.** Exactly at the limit it succeeds; one day over, it is refused with `sourceDays` and the plan is unchanged (Task 1).
- **Save and next after edits.** The written file holds the edits, and `next` builds from the edited plan (Task 3).

---

### Task 1: The edit operations

**Files:**
- Create: `src/engine/file/edit.ts`, `tests/engine/file/edit.test.ts`
- Modify: `src/engine/file/new.ts` (make the source-day fit check reusable; move it to `src/engine/file/model.ts` if that fits better), `tests/perf/scenarios.ts`, `docs/dev/en/reference/architecture.md`

**Interfaces:**
- **Consumes:**
  - `PlanFile`, `FileSource`, `Color` and `OtherPlanRef` (`src/engine/file/types.ts`);
  - `LIMITS`;
  - `expandSources` and `computationWindow`;
  - the reader's checks for a period and a unit.
- **Produces:**
  - `type PlanEdit`:
    - `{ kind: "settings"; name?: string; state?: string; options?: Readonly<Record<string, boolean>>; week?: Readonly<Record<Weekday, Units>>; minUnit?: Units; range?: PlanPeriod; allowance?: Units }`. An empty `name` removes `contract.name`, and any other name sets `{ de: name, en: name }`.
    - `{ kind: "sourceRename"; id: string; name: string }`
    - `{ kind: "sourceColor"; id: string; color: Color }`
    - `{ kind: "sourceVisible"; id: string; visible: boolean }`
    - `{ kind: "sourceMove"; id: string; to: number }`
    - `{ kind: "sourceRemove"; id: string }`
    - `{ kind: "sourceAdd"; source: FileSource }`
    - `{ kind: "sourceReplace"; id: string; plan: OtherPlanRef; entries: FileSource["entries"] }`
  - `type EditFailure` and `class EditError extends RangeError { readonly reason: EditFailure }`.
  - `applyEdit(file: PlanFile, edit: PlanEdit): PlanFile`. It returns a new file that shares every untouched part with `file` by reference, or throws `EditError`.
  - `freeSourceId(file: PlanFile, base: string): string`, if it moves out of `new.ts`.

- [x] **Step 1: Write the failing tests** in `tests/engine/file/edit.test.ts`. Use the example plan (`examples/plans/beispiel-gmbh-2027.urlaub.json`) read with `readFile` as the base.
  - **A settings edit per field** gives the new value, and every other part of the file is the same object (`toBe`).
  - **`week`** writes one entry from the range's first day. A settings edit without `week` keeps the entries as they are.
  - **Refusals, with the file unchanged:**
    - a range of 37 months gives `range`;
    - an allowance of 401 days gives `allowance`;
    - a unit the reader refuses gives `minUnit`;
    - a state outside the country's regions gives `state`;
    - an option that isn't the state's local rule gives `options`.
  - **A shorter range** with leave outside it succeeds. `computePlan(planInput(result))` reports `leaveOutsidePeriod` for those days.
  - **The source operations:**
    - `sourceRename`, `sourceColor` and `sourceVisible` change only their source;
    - `sourceMove` to 0, to the last place, and to its own place, which returns the same file;
    - `sourceRemove`;
    - an unknown id gives `unknownSource`.
  - **`sourceAdd`:**
    - the 51st source gives `sources`;
    - 2001 entries give `entries`;
    - an entry with 401 `except` dates gives `except`;
    - a source that brings the plan's source days to exactly 50,000 succeeds, and to 50,001 gives `sourceDays`;
    - a source whose id already exists gets a free id.
  - **`sourceReplace`** keeps the id, name, colour and place.
  - **The round trip:** every accepted edit in this file writes and reads back with an empty report (`writeFile`, then `readFile`).

- [x] **Step 2: Run them to verify they fail.** `npm test -- tests/engine/file/edit.test.ts`

- [x] **Step 3: Implement** `edit.ts` against the interfaces. Reuse the reader's checks; don't copy them.

- [x] **Step 4: The perf scenarios.**
  - `edit:settingsLimitsPlan`: a settings edit of the range on a plan at its limits, built as `new:nextLimitsPlan` builds its plan.
  - `edit:sourceAddLimits`: a `sourceAdd` that brings a plan to just below the source-day limit.

  Each scenario grows with its input. Run `npm run perf` and confirm the growth check passes. Don't write baselines.

- [x] **Step 5: Docs.** In `architecture.md`, add the edit module to the engine's file modules, with what it may import.

- [x] **Step 6: Run the tests and the check, then commit.** Subject: "Add the edits of a plan's terms and calendar sources".

### Task 2: The session's history of plan files

**Files:**
- Modify: `src/ui/worker/session.ts`, `tests/ui/worker/session.test.ts`, `docs/dev/en/reference/architecture.md` (the worker's state)

**Interfaces:**
- **Consumes:** Task 1's `applyEdit`, `PlanEdit`, `EditError`.
- **Produces:**
  - **The history:** `Opened.history: { file: PlanFile; label: StepLabel }[]`, at most 200 undo steps as today. `StepLabel = { kind: "opened" } | { kind: "leave" } | { kind: "settings" } | { kind: "sourceAdd" | "sourceRemove" | "sourceRename" | "sourceColor" | "sourceVisible" | "sourceReplace"; name: string } | { kind: "sourceMove" }`. `name` is the source's name in the UI language the page sends, or the plain name.
  - **`Session.edit(edit: PlanEdit, names: { de: string; en: string }): PlanState`**, where `names` gives the label's name in both languages. It throws `EditError`.
    - Consecutive `sourceRename` steps of the same source merge into one step, and so do consecutive `sourceColor` steps of the same source.
    - A `sourceColor` or `sourceVisible` step reuses the computed result.
  - **`Session.apply(changes)`** builds the next file from the current step's file, with the new `plan.days`.
  - **`Session.undo()` and `Session.redo()`** return `{ state: PlanState; step: StepLabel }`.
  - **`changed`** compares the current step's file with the last saved or opened file:
    - `plan.days` with `sameLeave`;
    - `contract`, `sources`, `plan.range` and `plan.allowance` by reference first, then by their written form when the references differ.
  - **`save`, `saved` and `next`** use the current step's file. A `saved` makes the written file the new baseline.
  - **The input and meta** are rebuilt with `planInput` and `metaOf` only when the step's `contract`, `sources`, `plan.range` or `plan.allowance` reference differs from the last computed file's.

- [x] **Step 1: Write the failing tests** in `tests/ui/worker/session.test.ts`:
  - each edit kind answers a state with the edited meta, such as the new allowance in `meta.allowance` or the renamed source in `meta.sources`;
  - the Review Focus's undo across kinds, with the labels;
  - returning to the saved values;
  - two renames of one source merging into one step, and a rename of another source not merging;
  - a refused edit leaving `canUndo`, `changed` and the state as they were;
  - a leave-only step not rebuilding the input, checked with a spy on `planInput` or a counter the test can read;
  - `save` after a settings edit writing the new allowance;
  - `next` after a settings edit building from the edited allowance and week;
  - the 200-step limit still holding with mixed steps.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.** Keep every existing session test green. Change only those that read the old leave-array history, and say which ones in the report.

- [x] **Step 4: Run** `npm test -- tests/ui/worker/session.test.ts tests/ui/worker` and the full unit suite.

- [x] **Step 5: Docs and commit.** `architecture.md` describes the history and when the input is rebuilt. Subject: "Keep the history of whole plan files in the worker".

### Task 3: The edit request, the client and the app

**Files:**
- Modify: `src/ui/worker/protocol.ts`, `src/ui/worker/session.ts` (`respond`), `src/ui/worker/client.ts`, `src/ui/state/app.svelte.ts`, `tests/ui/worker/client.test.ts` (or wherever the client is tested), `tests/ui-dom/state/app.test.ts`, `docs/dev/en/reference/file-operations.md` ("Unsaved state": what counts as a change)

**Interfaces:**
- **Consumes:** Task 2's `Session.edit`, `undo` and `redo` with their labels.
- **Produces:**
  - **The requests:**
    - `{ id; type: "edit"; edit: PlanEdit; names: { de: string; en: string } }` in `DirectRequest`, answered with `state`, or with `failed` and `reason: EditFailure`;
    - the `state` answer of `undo` and `redo` gains `step: StepLabel`.
  - **The client:**
    - `Engine.edit(edit: PlanEdit, names): Promise<PlanState>`, which rejects with `EngineError` carrying the reason;
    - `Engine.undo()` and `Engine.redo()`, which resolve to `{ state, step }`.

      Keep the existing callers working; update them where the type changes.
  - **The app:**
    - `app.edit(edit: PlanEdit, names): Promise<true | EditFailure>`, which runs through the same busy guards as `app.apply`;
    - `app.lastStep: StepLabel | undefined`, set by undo and redo.

- [x] **Step 1: Write the failing tests.**
  - **Client:** an edit request and its answer; a refused edit rejecting with the reason.
  - **App:**
    - `app.edit` updates `app.state`;
    - a refused edit returns the reason and leaves the state;
    - undo and redo set `app.lastStep`;
    - `app.edit` while a save runs waits or refuses as `app.apply` does.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.**

- [x] **Step 4: Run the full e2e suite once:** `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e`. Every test must pass, because the leave path now runs through the new history. Repeat a timed-out test alone before you count it as a failure.

- [x] **Step 5: Docs and commit.** In `file-operations.md`, "Unsaved state", say that every edit, not only leave, makes the plan changed, and that returning to the saved values makes it unchanged. Subject: "Send edits of the plan's terms and sources to the worker".

### After Task 3

No UI changes in this plan, so no click-through. The final review follows. Its package ends with the issue for the perf baselines of `edit:settingsLimitsPlan` and `edit:sourceAddLimits`, with `status: waiting`, which the controller opens.
