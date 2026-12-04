<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Notes Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The engine and the worker can write notes, changes of one day's required work and exceptions of time-off needs, each as one undo step, and give the page what it needs to show and list them.

**Architecture:** Four new `PlanEdit` kinds in `src/engine/file/edit.ts` with their refusals; the worker session treats `plan.notes` and `plan.overrides` as part of the document (change detection, counting, labels) and carries the days that have one in `PlanState`; two new worker requests give one day's note and change and the list's rows. No UI in this plan.

**Tech Stack:** TypeScript, Vitest, fast-check, the perf gate (`tests/perf/scenarios.ts`).

**Spec:** `docs/superpowers/specs/2026-11-30-notes-design.md`

## Global Constraints

- Counting: 480 units per day; an override is absolute, 0 … 480 units, replaces every layer of its day; `part` ("start" | "end") says where the free time lies, default "end".
- Limits (`src/engine/file/limits.ts`): 2000 notes, 2000 overrides, one per date each; a note of 1 to 2000 code points (`textLength`); 400 `except` dates per match entry; `LIMITS.fileBytes`. An edit never writes a file the reader refuses: every edit of this plan is refused with `fileBytes` when the written file would be larger than the limit and larger than before (the template edits' check, `edit.ts:252`).
- `except` is written sorted ascending and without duplicates.
- The page computes nothing about the document: the worker gives the computed value, the list's rows and the labels.
- A rule set holds no notes, overrides or plan; the worker refuses these edits and requests for a rule set.
- Engine code over input of variable size gets a perf scenario in the same commit; new scenarios get no baseline (the maintainer approves baselines).
- Docs: reference states facts about what is built; no pointers to reviews, sessions, plans or `docs/superpowers/`; never cite `docs/SPEC.md`; an issue number carries a short description.
- Commands: npm scripts only, never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand; one check or suite at a time, `free -m` first, no start under 3 GB available; `npm run check:fast` between a task's commits, `npm run check` before its last.
- Git: `git add` in its own call, then `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call; never `git stash`, `git reset`, `git checkout --`, `git restore`, `git show HEAD:<path> > <path>`; never push, tag, sign or amend.

## Review Focus

1. A note of only spaces and line breaks: it deletes the note (the reader refuses an empty text), never writes `""`. Task 1 tests it.
2. A note of exactly 2000 code points made of astral characters (emoji, 2 UTF-16 units each) is accepted, 2001 refused: the count is in code points. Task 1 tests it.
3. Setting a note or a change to what it already is, or removing what isn't there: no undo step, the plan not marked changed. Task 3 tests it.
4. A "Freizeit nötig" source with a single-date entry, a match entry and a range entry on the same day, one of them hidden: one `needException` removes the date entry and adds the day to both match entries' `except`, once. Task 2 tests it.
5. Undo of a note edit on a plan just saved: the note comes back and `changed` is false again. Task 3 tests it.

---

### Task 1: The edits `note` and `override`

**Files:**
- Modify: `src/engine/file/edit.ts` (`PlanEdit`, `applyEdit`), `src/engine/file/edit-error.ts` (`EditFailure`)
- Modify: `tests/engine/file/shapes.ts` (`limitsPlan` gets overrides; a shape with full-length notes), `tests/perf/scenarios.ts`
- Modify: `docs/dev/en/reference/architecture.md` ("Edits"), `docs/dev/en/reference/file-format.md` (the sentence "No control of the app writes an override" goes; the edits' rules)
- Test: `tests/engine/file/edit.test.ts`

**Interfaces:**
- Produces:
  - `PlanEdit` gains `{ readonly kind: "note"; readonly day: DayNumber; readonly text: string | null }` and `{ readonly kind: "override"; readonly day: DayNumber; readonly required: Units | null; readonly part?: Part }`.
  - `EditFailure` gains `"notes" | "overrides" | "text" | "units" | "outsidePeriod"`.

- [x] **Step 1: Write the failing tests** in `edit.test.ts`, `describe("notes and overrides")`:
  - a note is set on a day in the period, replaces an existing one on that day, and keeps `plan.notes` sorted with one entry per date; the text is trimmed at both ends (`"  Kita zu \n"` → `"Kita zu"`), inner line breaks kept;
  - `text: null`, `""` and `" \n\t "` remove the note (and are a no-op on a day without one: the result equals the input);
  - 2000 code points of `"😀"` accepted; 2001 refused with `EditError` reason `text`;
  - the 2001st note refused with `notes`; replacing a note on a plan with 2000 notes accepted;
  - a note set outside the plan's period refused with `outsidePeriod`; removing a note outside the period accepted;
  - an override set (`required: 240, part: "start"`), replaced, removed (`null`); `required: 0` and `480` stored without `part`; `required: 240` without `part` stored with `"end"`; `-1`, `481` and `1.5` refused with `units`; the 2001st refused with `overrides`; outside the period refused with `outsidePeriod`, removal there accepted;
  - a note that takes the written file over `LIMITS.fileBytes` refused with `fileBytes`; on a plan already over the limit, an edit that doesn't make it larger accepted;
  - round trip: `readFile(writeFile(result))` gives the same notes and overrides without an Error.

- [x] **Step 2: Run them.** `npm test -- tests/engine/file/edit.test.ts`. Expected: FAIL (unknown edit kinds).

- [x] **Step 3: Implement** both kinds in `applyEdit` with `refuse(reason, message)`; count code points with `textLength`; the size check as `edit.ts:252` does. One line in each kind's doc comment says what it refuses.

- [x] **Step 4: Run them.** Expected: PASS.

- [x] **Step 5: Perf scenarios.** `limitsPlan(n)` gets `n` overrides beside its notes; a new shape gives a plan at the limits with 2000 notes of 2000 code points mixing multi-byte characters and line breaks, and the file still under `LIMITS.fileBytes`. Scenarios `edit:noteLimitsPlan` (replace one note on that plan) and `edit:overrideLimitsPlan` (replace one override on `limitsPlan`), in the style of `edit:settingsLimitsPlan`. `npm run perf -- --no-cache`: they pass the growth check and report "no baseline yet"; the existing scenarios pass.

- [x] **Step 6: Reference.** `architecture.md`, "Edits": the two kinds and their refusals. `file-format.md`, "Plan": the edits that write `overrides` and `notes` and their rules (trimmed, empty removes, only in the period, the size check); drop "No control of the app writes an override".

- [x] **Step 7: Check and commit.** `npm run check`, then commit "Edit a day's note and its required work".

### Task 2: The edits `needException` and `needExceptionRemove`

**Files:**
- Modify: `src/engine/file/edit.ts`, `tests/perf/scenarios.ts`
- Modify: `docs/dev/en/reference/file-format.md` ("Time off needed", `except`), `docs/dev/en/reference/architecture.md` ("Edits")
- Test: `tests/engine/file/edit.test.ts`

**Interfaces:**
- Consumes: `EditFailure` of Task 1.
- Produces: `PlanEdit` gains `{ readonly kind: "needException"; readonly day: DayNumber; readonly sourceIds: readonly string[] }` and `{ readonly kind: "needExceptionRemove"; readonly day: DayNumber; readonly sourceId: string }`.

- [x] **Step 1: Write the failing tests**, `describe("exceptions of time-off needs")`:
  - Review Focus 4: a `needed` source with a single-date entry on day d, a weekly match entry and a range entry both covering d, the source hidden: `needException(d, [id])` removes the date entry and puts d into both match entries' `except` once; the counting of the result has no `uncoveredNeed` on d;
  - two sources in `sourceIds`: both get it in one edit;
  - `except` comes out sorted and without duplicates, also when the entry's `except` was unsorted before;
  - an entry with 400 `except` dates that covers d: the edit refused with `except` and nothing changed;
  - an entry that doesn't cover d is left alone; when no entry of the sources covers d, the result equals the input;
  - an unknown source id refused with `unknownSource`; a source of another type than `needed` refused with `source`;
  - `needExceptionRemove(d, id)` takes d out of every match entry's `except` of that source; a day not in any `except` gives the input back; unknown id → `unknownSource`;
  - the size check as in Task 1; round trip through `writeFile` and `readFile` without an Error.

- [x] **Step 2: Run them.** Expected: FAIL.

- [x] **Step 3: Implement** both kinds. Whether a match entry covers d is decided by the same expansion the counting uses for needed sources (find it in `src/engine`; don't write a second one).

- [x] **Step 4: Run them.** Expected: PASS.

- [x] **Step 5: Perf scenario** `edit:needExceptionLimits`: a plan at the limits with a `needed` source whose match entries have 399 `except` dates; the edit adds the 400th. `npm run perf -- --no-cache`: passes growth, "no baseline yet".

- [x] **Step 6: Reference.** `file-format.md`: what the two edits write (`except` sorted and unique; a single-date entry removed). `architecture.md`, "Edits": the two kinds and their refusals.

- [x] **Step 7: Check and commit.** `npm run check`, then commit "Edit the exceptions of a time-off need".

### Task 3: The worker treats notes and overrides as the document

**Files:**
- Modify: `src/ui/worker/session.ts` (`sameTerms`, `sameInputParts`, `#changed`, `labelOf`, the plan-only refusal, `PlanState`), `src/ui/worker/protocol.ts` (`StepLabel`, `PlanState`)
- Modify: `docs/dev/en/reference/architecture.md` ("Worker")
- Test: `tests/ui/worker/session.test.ts`

**Interfaces:**
- Consumes: the four edit kinds of Tasks 1 and 2.
- Produces:
  - `StepLabel` gains `{ readonly kind: "note" | "override"; readonly day: DayNumber; readonly removed: boolean }`, `{ readonly kind: "needException"; readonly day: DayNumber; readonly names: readonly Text[] }` and `{ readonly kind: "needExceptionRemove"; readonly day: DayNumber; readonly name: Text }`; the names come from the plan's sources.
  - `PlanState` gains `readonly byHand: { readonly notes: readonly DayNumber[]; readonly overrides: readonly DayNumber[] }`, every date of `plan.notes` and `plan.overrides`, ascending; empty for a rule set.

- [x] **Step 1: Write the failing tests**, `describe("notes and overrides")`:
  - a note edit is one undo step labelled `{ kind: "note", day, removed: false }`, `changed` becomes true, `byHand.notes` has the day; undo brings the old note back; removing gives `removed: true`;
  - an override edit changes the day's `result.days[…].required.value` and `decidedBy` (the override), and the totals; undo restores both; `byHand.overrides` follows;
  - Review Focus 3: setting a note or an override to what it is, and removing one that isn't there, make no step and leave `changed` as it was;
  - Review Focus 5: save (the session's `saved`), a note edit, undo → `changed` is false;
  - `needException` labelled with the sources' names; `needExceptionRemove` with the source's name;
  - with a rule set on screen, each of the four edits is refused as the other plan-only edits are.

- [x] **Step 2: Run them.** `npm test -- tests/ui/worker/session.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement.** `sameTerms` and `#changed` compare `plan.notes` and `plan.overrides`; `sameInputParts` compares `plan.overrides`; `#changed` doesn't reuse a result that ignores the notes; `labelOf` builds the new labels; the plan-only refusal covers the new kinds; `metaOf`'s state builder fills `byHand`.

- [x] **Step 4: Run them.** Expected: PASS.

- [x] **Step 5: Reference.** `architecture.md`, "Worker": the new labels, `byHand`, and that notes and overrides count as changes.

- [x] **Step 6: Check and commit.** `npm run check`, then commit "Count notes and overrides as changes of the plan in the worker".

### Task 4: The requests `dayByHand` and `byHandList`

**Files:**
- Modify: `src/ui/worker/protocol.ts`, `src/ui/worker/session.ts`, `src/ui/worker/serve.ts`, `src/ui/worker/client.ts`, `tests/perf/scenarios.ts`
- Create: `issues/0127-perf-baselines-for-the-notes-scenarios.md` (number: the next free one)
- Modify: `docs/dev/en/reference/architecture.md` ("Worker")
- Test: `tests/ui/worker/session.test.ts`, `tests/ui/worker/client.test.ts`, `tests/ui/worker/serve.test.ts`

**Interfaces:**
- Consumes: Task 3's session.
- Produces:
  - `DayByHand = { readonly note?: string; readonly override?: { readonly required: Units; readonly part: Part }; readonly computed: { readonly required: Units; readonly free: Part } }`; `computed` is the day's required work and free part without its override.
  - `ByHandRow = { readonly kind: "note"; readonly day: DayNumber; readonly inPeriod: boolean; readonly text: string; readonly cut: boolean } | { readonly kind: "override"; readonly day: DayNumber; readonly inPeriod: boolean; readonly required: Units; readonly part: Part; readonly computed?: Units } | { readonly kind: "exception"; readonly day: DayNumber; readonly inPeriod: boolean; readonly sourceId: string; readonly name: Text }`.
  - Requests `{ type: "dayByHand"; day: DayNumber }` → `{ type: "dayByHand"; dayByHand: DayByHand }` and `{ type: "byHandList" }` → `{ type: "byHandList"; rows: readonly ByHandRow[] }`; `client.dayByHand(day: DayNumber): Promise<DayByHand>`, `client.byHandList(): Promise<readonly ByHandRow[]>`.

- [x] **Step 1: Write the failing tests:**
  - `dayByHand` on a day without anything: no `note`, no `override`, `computed` equal to the day's `required.value` and `freePart`; on a day with an override of 240 "start" whose rules give 480: `override: { required: 240, part: "start" }`, `computed: { required: 480, free: "end" }`; with a note: its full text; a day outside the period is rejected; a rule set is refused;
  - `byHandList`: rows sorted by day, then note, override, exception, then source order; a note's `text` is its first line cut at 100 code points with `cut: true` when anything follows (a second line or more text), else `cut: false`; an override in the period has `computed`, outside it none; every `except` date of a `needed` source's match entries is one `exception` row with the source's id and name, once per source and day; `inPeriod` right for each kind; a rule set is refused;
  - client and serve pass both requests through, as their tests do for the existing ones.

- [x] **Step 2: Run them.** Expected: FAIL.

- [x] **Step 3: Implement** in the session, the protocol, `serve.ts` and the client. `computed` comes from the counting of that day with the override left out (`requiredWork` in `src/engine/counting/required.ts`), not from the page.

- [x] **Step 4: Run them.** Expected: PASS.

- [x] **Step 5: Perf scenario** `session:byHandListLimitsPlan`: `byHandList` on the full-length notes shape with `limitsPlan`'s overrides and a `needed` source with 400 exceptions. `npm run perf -- --no-cache`: passes growth.

- [x] **Step 6: The issue.** A `waiting` issue in the form of issue 0073 (perf baselines for the edit scenarios): the scenarios of this plan without a baseline (`edit:noteLimitsPlan`, `edit:overrideLimitsPlan`, `edit:needExceptionLimits`, `session:byHandListLimitsPlan`), the question, the options, the recommendation to write them at once; priority 3.

- [x] **Step 7: Reference.** `architecture.md`, "Worker": the two requests, their answers and refusals.

- [x] **Step 8: Check and commit.** `npm run check`, then commit "Give the page a day's note and change and the list of both".
