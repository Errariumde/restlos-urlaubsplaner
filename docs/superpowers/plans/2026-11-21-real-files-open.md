<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Real files, plan 2: open Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build calls 7 to 20 and the Open button of call 33 of the work package design: a plan file or rule set opens from the Open button, Ctrl+O or a drop, in a fresh engine worker, with progress, Skip and Cancel, the read report and the check hints in one list, the refusals, the rule set notice, the prompt over unsaved changes, and the alert of issue 0035 (engine failures are silent on the main screen).

**Architecture:** The worker gets a message loop (`serve`) that reads, then checks in time slices so a Skip arrives between steps, and answers with progress, `opened` or `refused`. Every Open starts its own worker (`startEngine`); the old one keeps the plan until the user accepts the new file. The page side is a pure state machine in `app.svelte.ts` (`app.opening`) and a command module (`src/ui/files/commands.svelte.ts`) that the dialogs in `src/ui/files/` and the buttons call. `Dialog.svelte` is the new modal control. No file under `src/engine/` changes.

**Tech Stack:** TypeScript, Svelte 5, Vitest, Playwright (Chromium, Firefox, WebKit on `file://`), axe-core, ICU message catalogs.

**Spec:** `docs/superpowers/specs/2026-11-21-real-files-design.md`: "Calls" 7 to 20 and 33 (the Open button), "Scope per plan" → "Plan 2", "Issues", "Proposed waiting issues" and "Plan 1 result". Issues: 0017 (messages in the open dialog), 0030 (open real files in the UI: rule sets and the read report), 0035 (engine failures are silent on the main screen), 0025 (browser behaviour left untested by the feasibility run).

**Calls made in this plan** (undoable, within the reference and the design; each goes into the design's record through the controller):
- **One open at a time.** While `app.opening` is set or the unsaved prompt is open, the Open button, Ctrl+O and a drop start nothing (a drop is still caught). The open dialog is modal, so the button can't be reached anyway; this rule covers Ctrl+O and drops.
- **The worker computes the `PlanState` before the user accepts.** `opened` carries it, so accepting only swaps the engines. The cost is one computation for a file the user may cancel.
- **List order:** Errors, then Warnings, then Infos; within each, the read report's entries in report order, then the check's hints in check order, then `checkSkipped`. The hints are all Warnings. Skip drops every hint, also those found before it.
- **The page's size guard reads up to `LIMITS.fileBytes + 3`** (a leading UTF-8 byte-order mark, which the engine doesn't count). A file over that is refused with `tooLarge` before `file.text()`; the engine refuses the exact case. A file of exactly 10,485,760 bytes is read.
- **Page-side messages** beyond the engine's refusal codes: `notOneFile` (a drop of several files or of no file), `unreadable` (`file.text()` rejected), `failed` (the new worker failed or died while opening). They show in the open dialog like a refusal, with OK.
- **A rule set always ends with its notice**, also with an empty list.
- **`Dialog.svelte` focuses the first button of its actions.** Owners put the safe choice first: the prompt is "Cancel", "Don't save"; the list with Errors is "Cancel", "Open without these parts"; the Ctrl+O dialog is "Choose file…", "Cancel". No new primary button: "Choose file…" uses the default look, so the list of primary buttons in `controls.md` stays as it is.
- **Ctrl+O is always taken over** (`preventDefault`): with a modal dialog open it does nothing in the app, but the browser's own Open must not start either, as it would leave the page.
- **The picker accepts `.json` and `application/json` only**; matching `.urlaub.json` and `.regeln.json` as types is unverified, and `.json` covers both.
- **Feature test:** `typeof window.showOpenFilePicker === "function"`, so a test can remove the API by setting it to `undefined`.
- **The handle is kept for plan 3.** The picker's handle and a drop's `getAsFileSystemHandle()` result go into `app.file` on acceptance; plan 2 reads nothing from it.
- **The compact toolbar shows Open in the More menu now**, as a button with icon and text; plan 3 adds the other file commands there. Without it, a phone could open a file only from the start screen.
- **`previewDay` sets `app.engineError` and rethrows**: its one caller, `LeaveBar.svelte`, already catches and shows the day's own values.
- **A dead pending worker** gives the `failed` message in the open dialog; the current plan is untouched. A dead current worker gives the alert of call 20.
- **"Open without these parts" leaves `changed` as it is**; that the session counts as changed until the first save is plan 3's (call 21), together with saving.
- **No perf scenario:** `src/engine/` is unchanged, so `readAndCompute:limitsPlan` (+3.5 % of its baseline since plan 1) runs exactly the code it ran. The worker's list is built in one linear pass.
- **The waiting issue for the person-only checks is 0067** (0066 is the perf baseline issue of plan 1).

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `real-files-open` (made from `wp-real-files`). Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`; one test: add `-t "<name>"`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, no `node scripts/…` calls. Type check with `npm run typecheck`, lint with `npm run lint`.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs>`. Only Task 9 runs the full `npm run test:e2e`.
  - Run the full check as `nice -n 19 npm run check`; it must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - On the branch, never on `main`. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call, then commit as its own Bash call in exactly this form: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences without prefixes.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`.
- **Engine:** no file under `src/engine/` changes. No `Date` in the engine (ESLint enforces it).
- **Performance:** no wall-clock assertions in tests. Engine code that processes input of variable size gets a scenario in `tests/perf/scenarios.ts` in the same commit (none is expected here). Never raise or write the baseline; if an existing scenario rises over 5 %, make the code cheaper or stop and report it.
- **Security:** no `{@html}` with data; no `eval` or `new Function`; no `fetch()` and no network access (CSP `connect-src 'none'`); every text from a file is shown as text. Size first: the page checks `file.size` before `file.text()` (`tooLargeToRead`), and the engine checks the UTF-8 length again. Messages to and from the worker are plain objects; a file's text travels as a string, never a Blob.
- **i18n:** every user-visible text through `src/ui/i18n/de.json` and `en.json`, both in the same commit, ICU MessageFormat, no sentence concatenation, no `#` (pass formatted numbers as arguments); follow `docs/dev/en/howto/ui-texts.md` and the glossary (Plandatei = Plan file, Regelwerk = Rule set, Tagesregel = Day rule, Kalenderquelle = Calendar source). Each key is spelled out in a `t("…")` call, so the catalog check sees it used. German informal "du". Gallery-only texts go into `src/gallery/i18n/`.
- **Sizes:** rem for font sizes, spacing, anything that holds text and breakpoints; px only for borders, outlines, shadows and marks up to 16 px. The CSS check (`scripts/css-rules.ts`) runs in `npm run check`; component styles sit in `@layer components { … }`, with logical properties only.
- **Browsers:** every function works with what the current Firefox ESR has (`build.target` `firefox153`). File System Access (`showOpenFilePicker`, `getAsFileSystemHandle`) is only an addition behind feature detection, with the file input and the plain drop as the complete path (design call 37; plan 3 writes that reading into the reference).
- **REUSE:** every new file starts with the SPDX header its kind uses (code EUPL-1.2 as `//` or `<!-- -->` comment; Markdown CC-BY-4.0 as an HTML comment). The Lucide icon is a file under `src/ui/icons/` that the `REUSE.toml` glob covers; its comment names the Feather-derived files.
- **Svelte:** for every new or changed component, look up Svelte 5 docs with the Svelte MCP server and run its `svelte-autofixer` until it reports no issue. Check the language server diagnostics after edits.
- **Docs rule:** a feature commit updates the reference pages its task names. When a task moves built spec text, it does so as `docs/dev/en/howto/docs.md` says: commit A moves the text unchanged to its destination, updates the section's status line in `docs/SPEC.md` (it must match the form `scripts/spec-status-rules.ts` checks: "Status: partly implemented; <what is missing>, planned for version 1.") and the section's row in `issues/0055-move-the-spec-into-the-docs.md`; commit B rewrites the moved text in the reference style. `npm run check` passes after each. Nothing outside `issues/` cites `docs/SPEC.md`. Normative statements go to `docs/dev/en/reference/`, reasons to `docs/dev/en/explanation/`. Style: `docs/dev/en/reference/documentation-style.md`.
- **Repository text stands on its own:** no pointers to chats, sessions, reviews or `docs/superpowers/`; an issue number always gets a short description next to it.
- **Issue bookkeeping:** the commit that finishes a criterion ticks it; a finished issue gets `status: done`, `closed: <date of the commit>` and `branch: wp-real-files` in that commit. Issues 0030 and 0025 stay `in-progress`.

## Review Focus

1. **A file opened while another open is still running** (a drop or Ctrl+O during reading or checking): the running open goes on, nothing else starts, no second new worker, and the drop doesn't navigate. Test: Task 6, "a drop and Ctrl+O while a file is opening start nothing".
2. **Cancel during reading:** the new worker stops at once, the plan before stays, and a late answer of the stopped worker changes nothing. Tests: Task 2, "rejects a pending open when stopped, and ignores a later answer"; Task 5, "Cancel while reading stops the new worker and keeps the plan".
3. **A drop during a dialog:** ignored during the open dialog, the prompt and a sheet; taken by the Ctrl+O dialog; never a navigation. Test: Task 6, "a drop during the open dialog or the prompt is ignored, and the Open dialog takes it".
4. **A file of exactly the size limit:** 10,485,760 bytes is read and opens; 10,485,761 bytes gives `tooLarge`; over 10,485,763 bytes is refused without being read. Tests: Task 2, "reads up to the limit plus a byte-order mark"; Task 5, "a file of exactly 10 MB opens, one byte more is refused".
5. **A dead worker:** the pending one gives the `failed` message and keeps the plan; the current one gives the alert that says to reload, and no unhandled rejection is left. Tests: Task 2, "calls onDeath when the worker fails, not when it is stopped"; Task 8, "a dead worker asks for a reload".

---

### Task 1: Protocol, session and the worker's message loop

**Files:**
- Modify: `src/ui/worker/protocol.ts`, `src/ui/worker/session.ts`, `src/ui/worker/engine-worker.ts`
- Create: `src/ui/worker/serve.ts`
- Test: `tests/ui/worker/session.test.ts`, create `tests/ui/worker/serve.test.ts`
- Docs: `docs/dev/en/reference/architecture.md` ("Engine": the worker's imports; "Worker": the state and the check in slices)

**Interfaces:**
- Produces in `protocol.ts` (types from `src/engine/file/report.ts`, `check.ts`, `severity.ts`):
  - `export interface CheckHint { readonly code: CheckCode; readonly path: string; readonly subject?: ReportSubject }` (named after `CheckEntry`; `Hint` stays the gesture hint).
  - `export type ListedEntry = (ReportEntry & { readonly severity: Severity }) | (CheckHint & { readonly severity: "warning" }) | { readonly code: "checkSkipped"; readonly severity: "info"; readonly path: "" }`.
  - `export const MAX_LISTED = 500;`
  - `export interface OpenList { readonly entries: readonly ListedEntry[]; readonly total: number; readonly counts: Readonly<Record<Severity, number>> }` — `entries` at most `MAX_LISTED`, after sorting; `total` and `counts` over all.
  - `export interface OpenRefusal { readonly code: RefusalCode; readonly path?: string; readonly data?: ReportData; readonly list?: OpenList }` — `list` only for `invalidCore`.
  - `export type OpenedFile = { readonly kind: "plan"; readonly state: PlanState; readonly list: OpenList } | { readonly kind: "ruleSet"; readonly list: OpenList }`.
  - `export type OpenOutcome = OpenedFile | { readonly kind: "refused"; readonly refusal: OpenRefusal }`.
  - `export type ChangeRequest` = the apply, preview, undo and redo requests as today. `export type Request = ChangeRequest | { readonly id: number; readonly type: "open"; readonly text: string; readonly example: boolean } | { readonly id: number; readonly type: "skip" }` — a skip carries the id of the open it skips and gets no answer of its own.
  - `Response` = `state`, `hint`, `failed` as today, plus `{ id; type: "progress"; done: number; total: number }`, `{ id; type: "opened"; opened: OpenedFile }`, and `refused` becomes `{ id; type: "refused"; refusal: OpenRefusal }`.
- Produces in `session.ts`:
  - `Session.read(text: string, example: boolean): { readonly refused: OpenRefusal } | { readonly total: number }` — reads with `readFile`; a loaded file waits for its check; `total` is `checkCount(file)`. A refusal keeps nothing.
  - `Session.checkSome(stop: () => boolean): number` — takes steps of `checkSteps(file, positions)` until all are done or `stop()` is true after a step (at least one step when any is left); returns the steps done so far.
  - `Session.finish(skipped: boolean): OpenedFile` — builds the list; for a plan it opens the plan (as `open` did) and returns its `PlanState`; a rule set keeps no plan.
  - `Session.open(text: string, example: boolean): OpenOutcome` — `read`, all steps, `finish(false)`; for tests and the example.
  - `respond(session: Session, request: ChangeRequest): Response` (only the change requests now).
  - The subject of a hint, from the loaded file, step by step in `checkSteps`' order: a contract rule gives `{ id: rule.id, name: rule.label }` (without `name` when the rule has no label); a source's match entry gives `{ name: entry.name }`, or no subject when it has no name.
- Produces in `serve.ts`:
  - `export const SLICE_MS = 20;`
  - `export interface Clock { now(): number; later(run: () => void): void }`
  - `export function serve(session: Session, post: (response: Response) => void, clock: Clock): (request: Request) => void` — an open: `read`; a refusal posts `refused`; else posts `progress { done: 0, total }` when `total > 0`, then runs slices: each slice calls `checkSome` with `stop` true once `SLICE_MS` has passed since the slice began or a skip came, then posts `progress` when `Math.floor(done * 100 / total)` is above the last posted percent and `done < total`, and calls `clock.later` for the next slice; when all steps are done or a skip came, it posts `opened` with `finish(skipped)`. A skip with the id of the running open sets its flag; any other skip is ignored. Change requests go through `respond`. An exception in an open posts `failed` with the open's id.
  - `engine-worker.ts`: `serve(new Session(), (r) => scope.postMessage(r), { now: () => performance.now(), later: (run) => setTimeout(run, 0) })`, wired to `scope.onmessage`. Call `performance.now` and `setTimeout` at call time (Task 5's test prelude replaces them).

- [x] **Step 1: Write the failing session tests** in `tests/ui/worker/session.test.ts` (fixtures from `tests/engine/file/helpers.ts`: `planFile`, `minimal`, `BAVARIA_CONTRACT`, `MINIMAL_CONTRACT`; `oldClosure = { id: "old-closure", label: "Old closure", match: { type: "once", date: "2019-07-01" }, validFrom: 2020, requiredAtMost: "0" }` gives `neverApplies`). Adapt the existing tests to `open(…)` returning `{ kind: "plan", state }` (a helper `openPlan(session, text, example): PlanState`).
  - `it("opens the example with an empty list", …)`: `open(example, true)` is `{ kind: "plan", list: { entries: [], total: 0, counts: { error: 0, warning: 0, info: 0 } } }`. This keeps the example's report and hints empty.
  - `it("lists Errors, then Warnings, then Infos, the report before the hints", …)`: `planFile({ days: [{ date: "2027-06-14", take: "1/4" }, { date: "2028-03-01", take: "1" }] }, { contract: { ...BAVARIA_CONTRACT, rules: [oldClosure] }, extra: true })` gives codes in this order: `unknownField`; `notMultipleOfMinUnit`, `partSuggested`, `neverApplies`; `outsidePeriod`. Each entry's `severity` is `SEVERITY[code]`; `counts` `{ error: 1, warning: 3, info: 1 }`, `total` 5.
  - `it("gives a check hint the subject of its rule or entry", …)`: the `neverApplies` entry is `{ code: "neverApplies", severity: "warning", path: "contract.rules[0]", subject: { id: "old-closure", name: "Old closure" } }`; a source with one named match entry `{ name: "Carnival", match: { type: "range", from: { type: "fixed", month: 2, day: 27 }, days: 4 } }` gives its `leapYearLength` hint `subject: { name: "Carnival" }`; a rule without label gives `subject: { id }` only.
  - `it("lists at most 500 entries, with the total and the counts", …)`: 600 leave days in 2027, each `{ date, take: "1", x: 1 }` → `entries.length` 500, `total` 600, `counts.error` 600.
  - `it("checks in steps", …)`: two rules → `read` gives `{ total: 2 }`; `checkSome(() => true)` is 1, again 2; `checkSome(() => true)` once more is 2.
  - `it("skips the check: no hints and checkSkipped last", …)`: with `oldClosure`, `read`, `checkSome(() => true)`, `finish(true)`: no `neverApplies`; the last entry is `{ code: "checkSkipped", severity: "info", path: "" }`.
  - `it("opens a rule set without a plan", …)`: `open(minimal({ contract: { ...MINIMAL_CONTRACT, rules: [oldClosure] } }), false)` is `{ kind: "ruleSet" }` with one `neverApplies`; then `respond(session, { id: 1, type: "undo" })` is `failed`.
  - `it("refuses a broken file with its code and position", …)`: `open("{\n  oops\n}", false)` is `{ kind: "refused", refusal: { code: "notJson", data: { line: 2, column: 3 } } }`; afterwards `undo` fails.
  - `it("refuses invalidCore with the list of its Errors", …)`: `open('{"schema":"restlos/1","kind":"plan","id":"x","revision":1}', false)` has `refusal.code` `"invalidCore"` and `refusal.list.total` equal to `readFile(text).report.length` (above 0), every entry `severity: "error"`.
  - `it("fails an apply with invalid typed input", …)` (Task 8 uses it): after opening the example, `respond(session, { id: 2, type: "apply", changes: [{ day: june(14), take: -1 }] })` has `type: "failed"`. If `computePlan` accepts `-1`, use the first typed input it rejects with a RangeError and name it in the test; Task 8 uses the same value.
  - The `respond` tests keep `apply`, `preview`, `undo` and the exception case.

- [x] **Step 2: Write the failing loop tests** in `tests/ui/worker/serve.test.ts`, with a fake clock (`now` adds 100 on every call, so every slice takes one step; `later` pushes to a queue that `drain()` runs until empty) and `posted: Response[]`:
  - `it("answers an open with progress, then opened", …)`: three rules → `progress { done: 0, total: 3 }`, `progress { done: 1 }`, `progress { done: 2 }`, then `opened` with `kind: "plan"`; no `progress` with `done: 3`.
  - `it("posts no progress for a file without rules", …)`: the example → only `opened`.
  - `it("posts progress at most once per percent", …)`: 1000 rules (`once` dates 2020-01-01 plus i days, distinct) → at most 100 `progress` messages, their `done` rising.
  - `it("opens without hints when a skip comes between slices", …)`: `oldClosure` plus two plain rules; after the first slice, handle `{ id, type: "skip" }`, drain → `opened` without `neverApplies`, with `checkSkipped`.
  - `it("ignores a skip for another open or after opened", …)`.
  - `it("answers a refused file and a change request", …)`: `"{"` → `refused` with `notJson`; then `undo` → `failed`.
  - `it("answers failed when the open throws", …)`: a `Session` whose `read` throws → `{ id, type: "failed" }`.

- [x] **Step 3: Run them to verify they fail.** Run: `npm test -- tests/ui/worker`. Expected: FAIL (no `read`, no `serve`).

- [x] **Step 4: Implement** the protocol types, the session methods (one linear pass: three severity buckets, then the concatenation and the cut; the hint subjects from a generator over the same order as `checkSteps`), `serve.ts` and the worker entry. Keep `PlanMeta`, `PlanState` and the change requests as they are.

- [x] **Step 5: Run the tests.** Run: `npm test -- tests/ui/worker`, then `npm run typecheck`. Expected: PASS. `client.ts` and `app.svelte.ts` may need the minimum to compile against the new `Response` (the old `refused` shape); Task 2 rewrites them.

- [x] **Step 6: Docs.** `architecture.md`, "Engine", **Worker** bullet: the worker also imports `checkCount`, `checkSteps` and `SEVERITY`. "Worker": a bullet **Opening**: the worker reads, then checks in slices of 20 ms that yield to its event loop, so a skip arrives between rules; it posts progress at most once per percent and ends with `opened` (the plan's state and the list) or `refused` (`serve` in `src/ui/worker/serve.ts`). The **State** bullet: a rule set keeps no plan.

- [x] **Step 7: Check and commit.** `nice -n 19 npm run check`; `git add` the files above; commit: subject "Open in the worker in steps, with progress, skip and the list".

### Task 2: One worker per open file: client and app state

**Files:**
- Modify: `src/ui/worker/client.ts`, `src/ui/state/app.svelte.ts`
- Create: `src/ui/files/opening.ts`
- Test: `tests/ui/worker/client.test.ts`, create `tests/ui/files/opening.test.ts`
- Docs: `docs/dev/en/reference/architecture.md` ("Engine": the page may import `LIMITS`; "Worker": one worker per open file), `docs/dev/en/reference/security.md` ("Threats and countermeasures", the file row), `docs/dev/en/explanation/architecture-choices.md` ("Why" and "Rejected alternatives")

**Interfaces:**
- Consumes: Task 1's protocol.
- Produces in `client.ts`:
  - `export function startEngine(source: string, makeWorker: MakeWorker, onDeath?: (error: Error) => void): Engine` — `onDeath` is called once when the worker fails (`onerror`, `onmessageerror`), never on `stop()`.
  - `Engine.open(text: string, example: boolean, onProgress?: (done: number, total: number) => void): Promise<OpenOutcome>` — a refusal resolves (`kind: "refused"`); `failed`, a stop and a dead worker reject. A `progress` answer calls `onProgress` and doesn't settle; progress after the open is answered is ignored.
  - `Engine.skip(): void` — posts `{ id, type: "skip" }` with the pending open's id; nothing when no open is pending; a send error is ignored.
- Produces in `src/ui/files/opening.ts` (no DOM types; `LIMITS` from `src/engine/file/limits.ts`):
  - `export interface FileLike { readonly name: string; readonly size: number; text(): Promise<string> }`
  - `export interface FileHandle { readonly kind: "file"; readonly name: string; getFile(): Promise<FileLike> }`
  - `export interface PickedFile { readonly file: FileLike; readonly handle?: Promise<FileHandle | undefined> | FileHandle }` — a drop's handle is a promise (Task 6).
  - `export const BOM_BYTES = 3;` and `export function tooLargeToRead(size: number): boolean` — `size > LIMITS.fileBytes + BOM_BYTES`.
  - `export type PageRefusal = OpenRefusal | { readonly code: "notOneFile" | "unreadable" | "failed" }`
  - `export type OpenStage = { readonly step: "reading"; readonly name: string } | { readonly step: "checking"; readonly name: string; readonly done: number; readonly total: number } | { readonly step: "list"; readonly name: string; readonly kind: "plan" | "ruleSet"; readonly list: OpenList } | { readonly step: "refused"; readonly name: string; readonly refusal: PageRefusal }`
- Produces on `app` (`app.svelte.ts`):
  - `opening = $state.raw<OpenStage | undefined>(undefined)`
  - `file = $state.raw<{ readonly name: string; readonly handle?: Promise<FileHandle | undefined> | FileHandle } | undefined>(undefined)` — set on acceptance; plan 3 uses it.
  - `openFile(picked: PickedFile): Promise<void>`, `skipCheck(): void`, `acceptOpen(): void`, `cancelOpen(): void`, `refuse(refusal: PageRefusal, name?: string): void` (shows a page message, for Task 6's `notOneFile`).
  - `openExample()` keeps its contract and opens through `Engine.open(text, true)` without the dialog; a non-plan outcome sets `openFailed`.

- [x] **Step 1: Write the failing client tests** in `tests/ui/worker/client.test.ts` (the `FakeWorker` gains `fail()`, which calls `onerror`; `defaultAnswer` answers `open` with `opened`):
  - `it("reports progress without resolving the open", …)`: send `progress { done: 1, total: 4 }` → `onProgress` called with `(1, 4)`, the promise still pending; then `opened` resolves it with the `OpenedFile`.
  - `it("resolves a refused open with its refusal", …)` (replaces "rejects a refused file with its code"): `{ type: "refused", refusal: { code: "notJson", data: { line: 1, column: 2 } } }` → `{ kind: "refused", refusal: … }`.
  - `it("sends skip with the open's id while it is pending, and nothing after", …)`.
  - `it("rejects a pending open when stopped, and ignores a later answer", …)` (Review Focus 2): `stop()` rejects with "The engine was stopped", `terminated` is true, a later `opened` and `progress` change nothing.
  - `it("calls onDeath when the worker fails, not when it is stopped", …)` (Review Focus 5): `fail()` → `onDeath` once and the pending open rejects; another engine's `stop()` → no call.
  - The existing tests keep passing; the state requests resolve as before.

- [x] **Step 2: Write the failing guard test** `tests/ui/files/opening.test.ts`, `it("reads up to the limit plus a byte-order mark", …)` (Review Focus 4): `tooLargeToRead(10_485_760)` false, `(10_485_763)` false, `(10_485_764)` true, `(0)` false.

- [x] **Step 3: Run them to verify they fail.** Run: `npm test -- tests/ui/worker/client.test.ts tests/ui/files/opening.test.ts`. Expected: FAIL.

- [x] **Step 4: Implement the client and `opening.ts`.**

- [x] **Step 5: Implement the app state.** `#engine` is the current engine (set only by acceptance), `#pending` the opening one, `#token` a counter that `cancelOpen` and every new open raise. `openFile(picked)`:
  1. Return when `opening` or `#pending` is set (one open at a time).
  2. `tooLargeToRead(picked.file.size)` → `opening = { step: "refused", name, refusal: { code: "tooLarge" } }`, without reading.
  3. `opening = { step: "reading", name }`; `await file.text()`; a rejection → refused `unreadable`; a raised token (Cancel meanwhile) → return.
  4. Start a new engine with `onDeath` (see below), keep it as `#pending`, `await open(text, false, onProgress)`, where `onProgress` sets the `checking` stage while the token holds. A rejection with the token held → stop it, refused `failed`.
  5. `refused` → stop the new engine, `refused` stage. A plan whose `list.total` is 0 → accept at once. Otherwise the `list` stage, keeping the outcome and `picked` for `acceptOpen`.
  `acceptOpen()`: a plan list → accept; a rule set list or a refusal → stop the pending engine (if any) and clear `opening`. Accepting: the old engine stops, the new one becomes `#engine`, `state`, `file`, `focusDay` (`initialFocusDay`), and `selection`, `hint`, `status` and `selectMode` are reset, `screen = "main"`, `opening = undefined`. `cancelOpen()`: raise the token, stop `#pending`, clear `opening`. `skipCheck()`: `#pending?.skip()`. `onDeath` of the pending engine: like a rejection (step 4); of the current engine: nothing yet (Task 8). The change requests use `#engine`.

- [x] **Step 6: Run the tests and the example e2e.** Run: `npm test -- tests/ui`, `npm run typecheck`, then `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/start.spec.ts e2e/tiles.spec.ts`. Expected: PASS; the example still starts one worker.

- [x] **Step 7: Docs.**
  - `architecture.md`, "Engine", **Page**: the page also imports `LIMITS` from `src/engine/file/limits.ts`, which imports nothing. "Worker", **Start**: every Open starts its own worker; the worker that held the plan before keeps it until the user accepts the new file, then stops; Cancel stops the new one at any step.
  - `security.md`, "Threats and countermeasures", the plan file row: the page refuses a file larger than 10 MB plus a byte-order mark before reading it (`tooLargeToRead` in `src/ui/files/opening.ts`), and the reader checks the UTF-8 length again.
  - `architecture-choices.md`, "Why": **One worker per open file**: reading is one synchronous call, so only ending its worker stops it; a fresh worker per file lets Cancel act at once, never touches the open plan with a file the user didn't accept, and the worker that read the file keeps it. "Rejected alternatives": a reader worker that hands the model over (the model travels twice, `positions` is a `Map`); reading in the session worker (Cancel would wait for the largest file).

- [x] **Step 8: Check and commit.** `nice -n 19 npm run check`; `git add`; commit: subject "Start one engine worker per open file".

### Task 3: `Dialog.svelte`, a modal dialog in the middle of the window

**Files:**
- Create: `src/ui/controls/Dialog.svelte`, `src/gallery/sections/DialogSection.svelte`
- Modify: `src/gallery/params.ts` (`SECTIONS`: `"dialog"` after `"sheet"`), `src/gallery/Gallery.svelte`, `src/gallery/i18n/de.json`, `src/gallery/i18n/en.json`, `e2e/gallery.spec.ts` (`show`: for `"dialog"` wait for `getByRole("dialog")` to be visible)
- Screenshots: `e2e/__screenshots__/gallery.spec.ts/dialog-{light,dark}-{chromium,firefox,webkit}-linux.png` (new)
- Docs: `docs/dev/en/reference/controls.md` ("Dialogs and popovers"), `docs/dev/en/reference/accessibility.md` (a short paragraph on modal dialogs where it fits, linking to Controls)

**Interfaces:**
- Produces: `Dialog.svelte` with props
  - `open: boolean`; `title: string` (shown as its `<h2>`, and its accessible name through `aria-labelledby`);
  - `onescape: () => void` — Escape; the owner closes by setting `open` to false (Cancel, or OK where OK is the only choice);
  - `opener?: HTMLElement | undefined` — where the focus goes on close; unset: the element that had the focus when it opened, if it is still in the document;
  - `children: Snippet` (the content), `actions: Snippet` (the buttons, at the end).
  - Behaviour: `showModal()` while `open`, `close()` when it turns false; on opening the focus goes to the first button of `actions`; the `cancel` event is prevented and calls `onescape`; a `close` the browser makes while `open` is still true (a second Escape in Chromium) also calls `onescape`; a click on the backdrop does nothing. In the middle of the window, `max-inline-size: min(40rem, 100% - 2rem)`, `max-block-size: 85dvh`, the content scrolls between the title and the actions; colours and radius as `Sheet.svelte`.

- [x] **Step 1: Write the gallery section** `DialogSection.svelte`: a button "Show the dialog" (`gallery.dialog.open`) and a `Dialog` open from the start, title `gallery.dialog.title` ("Open a file"), a paragraph `gallery.dialog.text`, actions "Choose file" and "Cancel" (`gallery.dialog.choose`, `gallery.dialog.cancel`) that close it; `gallery.section.dialog` ("Dialog"). Register the section.

- [x] **Step 2: Run the gallery spec to verify it fails.** Run: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts -g dialog`. Expected: FAIL (no `Dialog.svelte`, no screenshot).

- [x] **Step 3: Implement** `Dialog.svelte`; run the Svelte autofixer on it and on `DialogSection.svelte`.

- [x] **Step 4: Add e2e checks** to `e2e/gallery.spec.ts`: `test("the dialog takes the focus to its first button, and Escape asks its owner", …)`: on the `dialog` section in `en`, "Choose file" has the focus; Escape closes it (the section's `onescape` sets `open` false) and the focus is on "Show the dialog"; a click on the backdrop (a point outside the dialog box) leaves it open.

- [x] **Step 5: Run the gallery spec and write the screenshots.** Run: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts --update-snapshots=changed`. Expected: PASS, axe included; only the six `dialog-*` images are new and no other image changes. Look at each new image.

- [x] **Step 6: Docs.** `controls.md`, "Dialogs and popovers": "three components"; a **Dialog** paragraph (`src/ui/controls/Dialog.svelte`) with the behaviour above in the same form as Popover and Sheet; the use table gets the open dialog, the Ctrl+O Open dialog and the prompt over unsaved changes, linking to `file-operations.md` from Task 5 on (until then, without the link).

- [x] **Step 7: Check and commit.** `nice -n 19 npm run check`; `git add` the files and the screenshots; commit: subject "Add a modal dialog control".

### Task 4: The sentences of the list and the refusals

**Files:**
- Create: `src/ui/files/entries.ts`
- Modify: `src/ui/i18n/de.json`, `src/ui/i18n/en.json`
- Test: create `tests/ui/files/entries.test.ts`

**Interfaces:**
- Consumes: `ListedEntry`, `OpenRefusal` (Task 1), `PageRefusal` (Task 2), `Translate` from `src/ui/calendar/label.ts`, `textFor`, `formatDate` (`"long"`), `formatList`, `dayFromYmd`.
- Produces:
  - `export function entrySentence(entry: ListedEntry, i18n: { t: Translate; locale: Locale }): string` — `open.entry.<code>` for each of the 19 codes in `SEVERITY`, each key spelled out in a `switch`. Arguments: `missingValue`, `invalidValue`: `hasChoice` (`yes`/`no`) and `choices` (`data.oneOf` through `formatList`, with each key in quotes); `unknownReference`: `reference`; `textTooLong`: `limit` (the number); `sourceTooLarge`: `limit` (`entriesPerSource`/`exceptPerEntry`, a select); `templateTooLarge`: `limit` (`typBytes`/`imageBytes`/`templateImageBytes`, a select); `personalSourceInRuleSet`: `type` (`otherPlan`/`needed`, a select); `partSuggested`: `part` (`start`/`end`, a select); the others none.
  - `export function subjectText(subject: ReportSubject | undefined, i18n: { t: Translate; locale: Locale }): string | undefined` — `open.subject` with `names`: the name in the UI language (`textFor(name, textLanguage(locale))`), the id and the date (`formatDate(dayFromYmd(y, m, d), locale, "long")`), those present, in that order, through `formatList`; `undefined` without a subject.
  - `export function refusalSentence(refusal: PageRefusal, t: Translate): string` — `open.refused.<code>` for the nine engine codes and `notOneFile`, `unreadable`, `failed`. `notJson`: `hasPosition` (`yes`/`no`), `line`, `column`. `limitExceeded`: `limit` as a select over `rules`, `sources`, `templates`, `weekEntries`, `references`, `planDays`, `overrides`, `notes`, `periodMonths`, `sourceDays`, `other`. `newerSchema`: made with a newer version of restlos. `settingsNotSupported`: device settings can't be imported yet. `kindMismatch`, `unknownKind`, `unknownSchema`, `tooLarge` (10 MB), `invalidCore` (the file's core is missing or invalid; the list follows).
  - The other keys of this plan, named here so every task uses the same names (each is added by the task that first uses it): `open.title` (`{hasName, select, yes {Opening {name}} other {Open a file}}`), `open.reading` ("Reading the file…"), `open.checking` ("Checking rule {done} of {total}", the numbers formatted), `open.progress` (the progress bar's name), `open.skip` ("Skip"), `open.openWithout` ("Open without these parts"), `open.withoutNote` (these parts are not loaded and will be missing when the file is saved), `open.group` (`{severity, select, error {Errors ({count})} warning {Warnings ({count})} other {Notes ({count})}}`), `open.path` ("Where: {path}"), `open.subject` ("About: {names}"), `open.more` (`{count, plural, one {1 more entry isn't shown.} other {{count} more entries aren't shown.}}` with the formatted number as `shown`), `open.ruleSet` (this is a rule set; restlos can't plan with it or edit it yet), `open.choose.title` ("Open a file"), `open.choose.text` (choose a plan file or a rule set, or drop it on this window), `open.choose.button` ("Choose file…"), `open.drop` ("Drop the file to open it"), `prompt.unsaved.title` ("Unsaved changes"), `prompt.unsaved.text` (opening another file discards them), `prompt.dontSave` ("Don't save"), `dialog.ok` ("OK"), `dialog.cancel` ("Cancel"), `start.openFile` ("Open file"), `toolbar.open` ("Open"), `main.engineFailed` (the last change couldn't be computed and wasn't made), `main.engineDead` (the plan's engine has stopped; reload the page; unsaved changes are lost). The wording follows the UI texts how-to; the tests use the final text.
  - The catalog check fails on keys no `src/ui/` code uses yet, so this task adds only the `open.entry.*`, `open.refused.*` and `open.subject` keys that `entries.ts` uses.

- [x] **Step 1: Write the failing tests** in `tests/ui/files/entries.test.ts`, with `t` built from the real catalogs through `IntlMessageFormat`, as `tests/ui/calendar/label.test.ts` does:
  - `it("has a sentence for every code of reading and checking", …)`: for each key of `SEVERITY`, `entrySentence` in `de` and `en` is a non-empty string without `{`.
  - `it("names the choices of a missing value", …)`: `missingValue` with `data.oneOf` `["requiredAtMost", "requiredExactly", "mandatory"]` in `en` contains `"requiredAtMost"`, `"requiredExactly"` and `"mandatory"`.
  - `it("names a subject in the UI language, with its id and date", …)`: `{ name: { de: "Heiligabend", en: "Christmas Eve" }, id: "christmas-eve" }` in `de` contains "Heiligabend" and "christmas-eve"; `{ date: "2027-06-14" }` in `en` contains "June" and "2027"; `undefined` gives `undefined`.
  - `it("has a sentence for every refusal", …)`: the nine codes and the three page codes, both languages.
  - `it("says where the JSON syntax error is", …)`: `notJson` with `{ line: 3, column: 7 }` in `en` contains "3" and "7"; without `data` it contains neither.
  - `it("names the limit that was exceeded", …)`: `limitExceeded` with `rules` and with `periodMonths` give different sentences.

- [x] **Step 2: Run them to verify they fail.** Run: `npm test -- tests/ui/files/entries.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement** `entries.ts` and the keys it uses in both catalogs.

- [x] **Step 4: Run the tests.** Run: `npm test -- tests/ui/files tests/scripts/catalog-rules.test.ts`. Expected: PASS.

- [x] **Step 5: Check and commit.** `nice -n 19 npm run check`; `git add`; commit: subject "Write the sentences of the open dialog's list and the refusals".

### Task 5: The open dialog, the refusals and the rule set notice

**Files:**
- Create: `src/ui/files/OpenDialog.svelte`, `src/ui/files/FileLayer.svelte`, `e2e/open.spec.ts`, `docs/dev/en/reference/file-operations.md`
- Modify: `src/ui/App.svelte` (mounts `FileLayer` once, for both screens), `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `e2e/helpers.ts`
- Docs: `file-operations.md` (new), `docs/dev/en/reference/accessibility.md`, `docs/dev/en/reference/controls.md` (the link from Task 3), `docs/dev/en/reference/test-strategy.md` (the worker prelude), `docs/SPEC.md` ("Sharing and validation"), `issues/0055-move-the-spec-into-the-docs.md`
- Issues: `issues/0017-messages-in-the-open-dialog.md` (closed), `issues/0030-open-real-files-in-the-ui.md`

**Interfaces:**
- Consumes: `app.opening`, `app.skipCheck`, `app.acceptOpen`, `app.cancelOpen`, `app.openFile` (Task 2); `Dialog.svelte` (Task 3); `entrySentence`, `subjectText`, `refusalSentence` (Task 4).
- Produces:
  - `OpenDialog.svelte`: one `Dialog` open while `app.opening` is set, title `open.title` with the file name. Stages:
    - `reading`: an indeterminate `<progress>` named `open.progress`, the text `open.reading`; actions: Cancel (`cancelOpen`); Escape is Cancel.
    - `checking`: `<progress value={done} max={total}>`, the text `open.checking`; actions: Skip (`skipCheck`), Cancel; Escape is Cancel.
    - `list`: per severity with entries, a heading `open.group` with its count from `counts`, then a list; each entry shows `entrySentence`, `subjectText` when present, and `open.path` with the path in a `<code>` that wraps anywhere; after the list `open.more` when `total` exceeds the entries. A plan with `counts.error > 0`: the sentence `open.withoutNote`, actions Cancel, "Open without these parts" (`acceptOpen`); Escape is Cancel. A plan without Errors: OK; Escape is OK. A rule set: the list (if any), then `open.ruleSet`, OK; Escape is OK.
    - `refused`: `refusalSentence`, and for `invalidCore` the list as above; OK; Escape is OK.
  - `FileLayer.svelte`: `<input type="file" accept=".json,application/json" hidden>` whose `change` calls `app.openFile({ file })` for its first file and then clears its value; and `OpenDialog`. Task 6 adds to it. Export the input element to `fileCommands` in Task 6; here keep it local.
  - `e2e/helpers.ts`:
    - `declare const Buffer: { from(text: string): unknown };` and `export function jsonFile(name: string, text: string)` → `{ name, mimeType: "application/json", buffer: Buffer.from(text) }`.
    - `export async function exampleText(page: Page): Promise<string>` — the example data block's text.
    - `export function editedPlan(text: string, edit: (file: Record<string, unknown> & { contract: Record<string, unknown>; plan: Record<string, unknown> }) => void): string`.
    - `export async function openThroughInput(page: Page, file: ReturnType<typeof jsonFile>): Promise<void>` — `setInputFiles` on the page's `input[type=file]`.
    - `export async function slowWorker(page: Page, options: { messageDelay?: number; stepDelay?: number }): Promise<void>` — an init script, before `openApp`, that wraps `window.Blob` so a blob of type `text/javascript` gets a prelude: with `stepDelay`, `setTimeout` waits `stepDelay` ms whatever it is asked and `performance.now` advances by 1,000,000 per call (one check step per slice); with `messageDelay`, the worker's `onmessage` runs each message that many ms late. Only for tests; the app's code is unchanged.
  - `file-operations.md`, a reference page "File operations" with "Opening" (two steps in a fresh worker, progress, Skip, Cancel, the current plan kept until acceptance), "The list" (order, entry, the cap of 500, the choices), "Refusals" (one sentence each, `invalidCore` with its list, the page's three messages), "Rule sets" (the notice; nothing opens).

- [x] **Step 1: Write the failing e2e tests** in `e2e/open.spec.ts`, from the start screen unless a test says otherwise; `ruleSet = minimal({ contract: { ...MINIMAL_CONTRACT, rules: [oldClosure] } })` and the other fixtures as in Task 1 (import `minimal`, `MINIMAL_CONTRACT` from `../tests/engine/file/helpers.ts` and `readFile` from `../src/engine/file/read.ts`); every test ends with `expectNoPageProblems`:
  - `test("a plan with Warnings lists them, and OK opens it", …)` (en): the example with `contract.name` "Test AG" and one more leave day `{ date: "2027-06-14", take: "1/4" }` → the dialog lists two Warnings, one path contains `plan.days[`; the focus is on OK; Escape opens it; the title is "Test AG".
  - `test("a plan with an Error offers to open without it, and Cancel keeps the plan before", …)` (de-DE): first the example; then the example with "Test AG" and a top-level `"extra": true` → a heading "Fehler (1)", the `open.withoutNote` sentence, the focus on "Abbrechen"; Escape → the example's title stays; again, "Ohne diese Teile öffnen" → "Test AG".
  - `test("invalidCore lists every Error", …)`: the text from Task 1 → as many list items as `readFile(text).report.length`.
  - `test("notJson says the line and column", …)`: `"{\n  \"schema\": \"restlos/1\",\n  oops\n}"` → the sentence contains the `line` and `column` that `readFile` gives.
  - `test("a file of exactly 10 MB opens, one byte more is refused", …)` (Review Focus 4): the example padded with spaces to 10,485,760 bytes (`new TextEncoder().encode(text).length`) opens without a list; 10,485,761 bytes → the `tooLarge` sentence and OK; the start screen stays.
  - `test("newerSchema and settingsNotSupported say why", …)`: `schema` `"restlos/2"`; `{"schema":"restlos/1","kind":"settings"}`.
  - `test("a rule set is checked and named, and the screen stays", …)`: `ruleSet` → one Warning, the `open.ruleSet` sentence, OK; after OK the start screen; `minimal()` without rules → the notice alone.
  - `test("the list shows 500 entries and says how many more", …)`: 600 leave days with an unknown key → 500 entries and the `open.more` sentence with 100.
  - `test("a file with many rules shows rule n of N, and Skip opens it without hints", …)`: `slowWorker({ stepDelay: 20 })`; 1000 distinct `once` rules with `oldClosure` first → the text "Checking rule" and "of 1,000" (en); Skip → the list has the `checkSkipped` entry and no `neverApplies` sentence; OK opens it.
  - `test("Cancel while reading stops the new worker and keeps the plan", …)` (Review Focus 2): `slowWorker({ messageDelay: 60_000 })`, the example first; record workers with `page.on("worker")`; open a file → the reading text; Cancel → the dialog is gone, the second worker emits `close`, the example's title stays.
  - `test("Cancel while checking keeps the plan before", …)`: `stepDelay`, the example first, Cancel during "Checking rule".
  - `test("the open dialog passes axe", …)`: Chromium and Firefox, `bypassCSP`, de-DE, the dialog with the Error list: `axeViolations(page)` is `[]`.

- [x] **Step 2: Run them to verify they fail.** Run: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/open.spec.ts`. Expected: FAIL (no input, no dialog).

- [x] **Step 3: Implement** `OpenDialog.svelte` and `FileLayer.svelte`, mount `FileLayer` in `App.svelte`, add the catalog keys they use; run the Svelte autofixer on each.

- [x] **Step 4: Run the e2e tests.** Run the command of Step 2, then `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/start.spec.ts e2e/a11y.spec.ts`. Expected: PASS.

- [x] **Step 5: Docs, commit A.**
  - Move unchanged from `docs/SPEC.md`, "Sharing and validation", into `file-operations.md`: of **Loading**, the sentences from "Opening runs in two steps" to "otherwise \"OK\"" (the recovery copy and the revision warning stay); **Refused at once** and **Refused with a list**. Status line: "Status: partly implemented; the HTML self-copy, the contract data rules for .ics and PDF, and the restore offer and the revision warning on loading are not built, planned for version 1." Issue 0055, row "Sharing and validation": add the moved parts with `docs/dev/en/reference/file-operations.md`.
  - Write the rest of `file-operations.md` as listed under Interfaces.
  - `accessibility.md`: the open dialog is a modal dialog with a heading as its name; the progress bar's name; Escape. `test-strategy.md`, "End-to-end": the worker prelude of `slowWorker` slows the check and the messages for the progress and Cancel tests.
  - Issue 0017: tick criterion 2 (the dialog says the line and column), `status: done`, `closed:`, `branch: wp-real-files`. Issue 0030: tick criterion 2 and criterion 3; rewrite criterion 1 as "A rule set is checked and named; planning with it and editing it come with New → From rule set and the rule set editor." and tick it; it stays `in-progress`.
  - `nice -n 19 npm run check`; `git add`; commit: subject "Show the open dialog with progress, the list and the refusals".

- [x] **Step 6: Docs, commit B.** Rewrite the moved text in `file-operations.md` in the reference style; `nice -n 19 npm run check`; `git add`; commit: subject "Rewrite the opening rules moved from the spec".

### Task 6: The picker, Ctrl+O, the drop and the prompt over unsaved changes

**Files:**
- Create: `src/ui/files/picker.ts`, `src/ui/files/commands.svelte.ts`, `src/ui/files/ChooseDialog.svelte`, `src/ui/files/UnsavedPrompt.svelte`, `src/ui/files/DropOverlay.svelte`, `e2e/open-commands.spec.ts`
- Modify: `src/ui/files/FileLayer.svelte`, `src/ui/state/keys.ts`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `e2e/helpers.ts`
- Test: `tests/ui/state/keys.test.ts`, create `tests/ui/files/picker.test.ts`
- Docs: `file-operations.md` ("Open", "Open dialog", "Drop", "Unsaved changes"), `docs/dev/en/reference/keyboard-shortcuts.md` (a "File" table), `docs/dev/en/reference/browsers-and-file-urls.md` ("Opened from disk"), `docs/dev/en/reference/test-strategy.md` (the stubs), `docs/SPEC.md` ("File operations", "Built-in help", "Delivery format"), `issues/0055-…`
- Issues: `issues/0025-browser-behaviour-left-untested-by-the-feasibility-run.md`

**Interfaces:**
- Consumes: `app.openFile`, `app.refuse`, `app.opening`, `app.state.changed` (Task 2); `Dialog.svelte`; the keys of Task 4.
- Produces:
  - `keys.ts`: `Shortcut` gains `"open"`: Ctrl or Cmd with O, without Shift and Alt (the letter matched as for Z).
  - `picker.ts` (types declared by hand, no DOM-only names, so its tests run in Node):
    - `export const PICKER_ACCEPT = ".json,application/json";`
    - `export function hasFilePicker(scope: object): boolean` — `typeof scope.showOpenFilePicker === "function"`.
    - `export function showPicker(scope): Promise<PickedFile | undefined>` — `showOpenFilePicker({ multiple: false, types: [{ description: <a catalog text passed in>, accept: { "application/json": [".json"] } }] })`, the first handle's `getFile()`; `undefined` on an `AbortError`; other errors reject.
    - `export function droppedFile(transfer: { readonly items: ArrayLike<DropItem> }): PickedFile | "notOne"` — only items of kind `"file"` count; exactly one gives its `getAsFile()` and, where `getAsFileSystemHandle` is a function, its promise (called right here, inside the drop event; a handle of kind `"directory"` resolves as `undefined`); else `"notOne"`.
    - `export function carriesFiles(transfer: { readonly types: readonly string[] } | null): boolean` — `types` includes `"Files"`.
    - `export function blockingDialogOpen(doc: { querySelectorAll(s: string): ArrayLike<{ id: string }> }, chooseId: string): boolean` — an open `dialog` other than the Open dialog.
  - `commands.svelte.ts`, `export const fileCommands` with `input: HTMLInputElement | undefined`, `choosing = $state(false)`, `prompt = $state.raw<{ readonly then: () => void } | undefined>()`, `opener: HTMLElement | undefined`, and:
    - `openButton(opener: HTMLElement): void` — inside the click; through `#guarded` to `#pick()`.
    - `openKey(): void` — Ctrl+O; through `#guarded` to `choosing = true`.
    - `chooseFile(): void` — the Open dialog's "Choose file…", inside its click: `choosing = false`, `#pick()`.
    - `dropped(picked: PickedFile | "notOne"): void` — `"notOne"` → `app.refuse({ code: "notOneFile" })`; with `choosing`, `choosing = false` and open at once (the prompt came before the Open dialog); else through `#guarded`.
    - `dontSave(): void` (inside its click: clears `prompt`, then runs `then`), `cancelPrompt(): void`.
    - `#guarded(next)`: nothing while `app.opening` or `prompt` is set; with `app.state?.changed` the prompt with `next`; else `next()`. `#pick()`: `showPicker` where `hasFilePicker(window)`, then `app.openFile`; on any error but the user's cancel, `input.click()`; without the API, `input.click()` at once. Called synchronously inside the click that asked for it.
  - `FileLayer.svelte` gains `ChooseDialog` (id `open-choose`; title `open.choose.title`, text `open.choose.text`, actions "Choose file…" and Cancel; Escape is Cancel), `UnsavedPrompt` (title `prompt.unsaved.title`, text, actions Cancel and "Don't save"; Escape is Cancel), `DropOverlay` (text `open.drop`, `aria-hidden="true"`, fixed over the window, `pointer-events: none`), and `<svelte:window>` handlers:
    - `keydown`: `shortcut(event) === "open"` → `preventDefault()`; then, unless a `dialog[open]` exists, `fileCommands.openKey()`. Also in fields and on both screens.
    - `dragenter`, `dragover`: `preventDefault()` always; the overlay shows while `carriesFiles` and not `blockingDialogOpen` (a counter of enter and leave, cleared on `drop` and `dragend`).
    - `drop`: `preventDefault()` always; hide the overlay; with `blockingDialogOpen` ignore it; else `fileCommands.dropped(droppedFile(event.dataTransfer))`.
  - `e2e/helpers.ts`: `export async function useFileInput(page)` (an init script setting `window.showOpenFilePicker` to `undefined`; nothing in Firefox and WebKit); `export async function stubFilePicker(page, file: { name: string; text: string } | "cancel")` (an init script whose `showOpenFilePicker` records its options in `window.__pickerCalls` and returns one handle with that file, or rejects with `new DOMException("", "AbortError")`); `export async function dropFiles(page, files: { name: string; text: string }[], text?: string): Promise<boolean>` (builds a `DataTransfer` in the page, dispatches `dragenter`, `dragover` and `drop` on `document.body`, returns whether `drop` was prevented).

- [x] **Step 1: Write the failing unit tests.**
  - `tests/ui/state/keys.test.ts`: `it("opens with Ctrl+O and Cmd+O, also on a Cyrillic layout", …)`: `{ key: "o", ctrlKey: true }` and `{ key: "O", metaKey: true }` → `"open"`; `{ key: "щ", code: "KeyO", ctrlKey: true }` → `"open"`; with Shift or Alt → `undefined`; `o` alone → `undefined`.
  - `tests/ui/files/picker.test.ts`: `it("takes exactly one dropped file", …)`: one file item → its file, and the handle promise when `getAsFileSystemHandle` exists, none when it doesn't; one file and a string item → the file; two files → `"notOne"`; only a string → `"notOne"`. `it("uses the picker only where it is a function", …)`. `it("treats a cancelled picker as no file", …)`: a scope whose `showOpenFilePicker` rejects with `{ name: "AbortError" }` → `undefined`; with `{ name: "SecurityError" }` → rejects. `it("finds a modal dialog other than the Open dialog", …)`.

- [x] **Step 2: Run them to verify they fail.** Run: `npm test -- tests/ui/state/keys.test.ts tests/ui/files/picker.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement** `keys.ts` and `picker.ts`; run the tests until they pass.

- [x] **Step 4: Write the failing e2e tests** in `e2e/open-commands.spec.ts` (`useFileInput` unless a test stubs the picker; each ends with `expectNoPageProblems` and checks that `page.url()` is the app's):
  - `test("Ctrl+O opens the Open dialog with the focus on Choose file, and Enter opens the file chooser", …)`: from the main screen with the example, focus on the toolbar's Undo; Ctrl+O → the dialog "Open a file", "Choose file…" focused; Enter → a `filechooser` event; `setFiles` → the file opens.
  - `test("Ctrl+O does nothing while a dialog is open", …)`: with the Open dialog open, Ctrl+O again → still one `dialog[open]`.
  - `test("the picker of the browser is used where it exists", …)` (Chromium only): `stubFilePicker` → after "Choose file…" `window.__pickerCalls` has one call with `multiple: false` and an accept of `.json`; the file opens.
  - `test("a cancelled picker changes nothing", …)` (Chromium only): `stubFilePicker(page, "cancel")` → no dialog, the example stays.
  - `test("a dropped file opens and the page stays", …)`: during `dragenter` the overlay "Drop the file to open it" shows; `dropFiles` returns true; the file opens; the overlay is gone.
  - `test("two files or text dropped give one message", …)`: each gives the `notOneFile` sentence and OK; the page stays.
  - `test("a drop during the open dialog or the prompt is ignored, and the Open dialog takes it", …)` (Review Focus 3): `slowWorker({ stepDelay: 20 })`, file A with 1000 rules; during "Checking rule" drop file B → still A's dialog, Skip, OK → A's title. With the prompt open, a drop → the prompt stays. With the Open dialog open, a drop of B → B opens.
  - `test("a drop and Ctrl+O while a file is opening start nothing", …)` (Review Focus 1): `slowWorker({ messageDelay: 60_000 })`, the example first; open A → reading; drop B and press Ctrl+O → no new dialog, `page.on("worker")` counted 2 (the example's and A's); Cancel.
  - `test("with unsaved changes, Ctrl+O asks first", …)` (de-DE): the example, Space on 14 June 2027; Ctrl+O → "Ungespeicherte Änderungen", "Abbrechen" focused; Escape → the leave stays; Ctrl+O, "Nicht speichern" → the Open dialog.
  - `test("a drop with unsaved changes asks after the file is in hand", …)`: "Don't save" → the dropped file opens.
  - `test("a plan in quarters opened from a file offers quarters", …)`: the example with `contract.minUnit` `"1/4"` through the input; the detail of 14 June 2027 shows four leave bar parts (the quarter names `detail.part` gives).
  - `test("the Open dialog and the prompt pass axe", …)`: Chromium and Firefox, `bypassCSP`.

- [x] **Step 5: Run them to verify they fail**, then **implement** `commands.svelte.ts`, the three components and the `FileLayer` handlers, with their catalog keys; run the Svelte autofixer on each. Run: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/open-commands.spec.ts e2e/open.spec.ts e2e/keyboard.spec.ts`. Expected: PASS.

- [x] **Step 6: Docs, commit A.**
  - Move unchanged into `file-operations.md`: from `docs/SPEC.md`, "File operations", the built part of the **Open** row ("file picker, drag and drop" and the Ctrl+O sentences, without "(installed web app in Chrome/Edge) double-click", the parenthesis on checking Enter in the ESR and "a rule set opens for editing…", which stay) and the bullet "Exactly one file is open per browser tab…"; from "Built-in help", the sentence "A file dropped anywhere on the page is caught…". Into `keyboard-shortcuts.md`, a new "File" table: the Ctrl+O row of "Built-in help". Into `browsers-and-file-urls.md`, "Opened from disk": "The user's files only come in via the file picker or drag and drop." of "Delivery format".
  - Status lines: "File operations": drop "Open" from what is not built, keep the rest; "Delivery format": drop "opening the user's own files (issue 0030 …)". "Built-in help" keeps "planned for version 1.". Issue 0055: the three rows name the moved parts and their destinations; in "Built-in help" remove Ctrl+O and the file drop from the planned list.
  - Write "Open dialog", "Drop" (overlay, one file, the ignored drops, `getAsFileSystemHandle`) and "Unsaved changes" (the prompt before Open: for Ctrl+O before the Open dialog, for a drop after the file is in hand; "Don't save" and "Cancel"; plan 3 adds "Save") in `file-operations.md`; `keyboard-shortcuts.md`: Ctrl+O also works in fields and does nothing while a modal dialog is open; `test-strategy.md`: the picker stub, `useFileInput` and the synthetic drop.
  - Issue 0025: tick K4 (a dropped file doesn't navigate away, automated in `e2e/open-commands.spec.ts`), with a note that the Ctrl+O dialog is automated and that the ESR's Enter stays a person's check (Task 9 moves it).
  - `nice -n 19 npm run check`; `git add`; commit: subject "Open files by picker, Ctrl+O and drop, and ask before discarding changes".

- [x] **Step 7: Docs, commit B.** Rewrite the moved text in its new pages; `nice -n 19 npm run check`; `git add`; commit: subject "Rewrite the open commands moved from the spec".

### Task 7: "Open file" on the start screen and the Open button

**Files:**
- Create: `src/ui/icons/folder-open.svg` (from lucide-static 1.60.0)
- Modify: `src/ui/icons/names.ts` (`open: "folder-open"`), `src/ui/icons/index.ts`, `REUSE.toml` (the comment: folder-open is Lucide's own), `src/ui/controls/Button.svelte` (`icon?: IconName`, shown before the text), `src/ui/screens/StartScreen.svelte`, `src/ui/screens/Toolbar.svelte`, `src/gallery/sections/ControlsSection.svelte` (`open: i18n.t("gallery.icon.open")`), `src/gallery/i18n/*.json`, `src/ui/i18n/*.json`
- Modify e2e: `e2e/helpers.ts` (`openExampleFromStart` clicks the button named `/^(View example|Beispiel ansehen)$/`), `e2e/start.spec.ts`, `e2e/keyboard.spec.ts` (`beforeEach` focuses "View example"), `e2e/toolbar.spec.ts`; any ARIA snapshot that lists the toolbar's or the start screen's buttons (`e2e/screen-reader.spec.ts`)
- Screenshots: the `controls-*`, `toolbar-*` and `main-*` images in `e2e/__screenshots__/gallery.spec.ts/`
- Docs: `docs/dev/en/reference/start-screen.md`, `docs/dev/en/reference/controls.md` (the start screen sentence, "Icons" with 14 files and the new row, "More menu", a sentence on the Open button), `docs/dev/en/explanation/ui-principles.md`, `file-operations.md` ("Open": the buttons), `docs/SPEC.md` ("Controls, icons and fonts", "Built-in help"), `issues/0055-…`

**Interfaces:**
- Consumes: `fileCommands.openButton(opener)` (Task 6).
- Produces:
  - `StartScreen.svelte`: "Open file" (`start.openFile`, default look) before "View example" (primary), in one row that wraps; its click calls `fileCommands.openButton(event.currentTarget)`.
  - `Toolbar.svelte`: on the wide bar, `Button` "Open" (`toolbar.open`, icon `open`) at the start of the tools; on the compact bar, the same button at the top of the More menu, whose click closes the menu and opens with the More button as opener.

- [x] **Step 1: Get the icon.** In `$TMPDIR`: `npm pack lucide-static@1.60.0`, then `tar -xzf lucide-static-1.60.0.tgz package/icons/folder-open.svg` and copy it to `src/ui/icons/folder-open.svg` unchanged. Its first line is `<!-- @license lucide-static v1.60.0 - ISC -->`. If the registry can't be reached, stop and report it; don't write the file by hand. Feather 4.29 has no folder-open, so the file is Lucide's own (ISC): add it to the comment's list of Lucide's own files in `REUSE.toml`.

- [x] **Step 2: Write the failing e2e tests.**
  - `e2e/start.spec.ts`: the German test expects two buttons, "Datei öffnen" then "Beispiel ansehen"; the double click targets "View example". `test("Open file opens the chosen plan and focuses its title", …)` (`useFileInput`, en): `filechooser` on "Open file", the example with "Test AG" → the main screen, the title "Test AG" has the focus.
  - `e2e/toolbar.spec.ts`: `test("the Open button opens a file, and asks first over unsaved changes", …)` (`useFileInput`): the example; "Open" → `filechooser` → "Test AG", the focus back on "Open"; after a change, "Open" → the prompt; "Don't save" → a `filechooser` event (the click still counts as the user's). `test("the compact toolbar has Open in the More menu", …)` at 375 px: More → "Open" → `filechooser`, the menu closed.
  - `tests/ui/icons/parse.test.ts` passes with the new file through `ICON_FILES`.

- [x] **Step 3: Run them to verify they fail.** Run: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/start.spec.ts e2e/toolbar.spec.ts`. Expected: FAIL.

- [x] **Step 4: Implement** the icon, `Button`'s `icon`, the start screen and the toolbar; run the Svelte autofixer on each changed component.

- [x] **Step 5: Run the affected e2e specs and update the screenshots.** Run: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/start.spec.ts e2e/toolbar.spec.ts e2e/keyboard.spec.ts e2e/screen-reader.spec.ts e2e/a11y.spec.ts e2e/narrow.spec.ts`, then `… -- e2e/gallery.spec.ts --update-snapshots=changed`. Expected: PASS. Look at every changed image: only the Open button, the icon in the controls section and its effect on the toolbar's layout differ. Update the ARIA snapshots that list the buttons.

- [x] **Step 6: Docs, commit A.**
  - Move unchanged into `controls.md`: from "Controls, icons and fonts", the Open part of **File commands** ("Open … is a visible button"), keeping in the spec what is planned: Save, the "File" menu, no menubar, the phone's merged menu. From "Built-in help", the Open part of "Save and Open stay visible as buttons, because Firefox users can stop pages from taking over shortcuts". Status lines stay "planned for version 1."; issue 0055 names the moved parts.
  - `start-screen.md`: two buttons, "Open file" first ([File operations](file-operations.md#open)), "View example" primary; the focus after opening. `controls.md`: line 7 says the start screen has "Open file" and "View example"; "Icons": 14 files, a row `open` → `folder-open.svg`; "More menu": "Open" at its top on the compact bar; "Buttons": `Button` can show an icon before its text. `ui-principles.md`: drop "while Open file and New are not built", say New is not built. `file-operations.md`, "Open": the start screen's "Open file" and the toolbar's "Open".
  - `nice -n 19 npm run check`; `git add` (files and screenshots); commit: subject "Add Open file to the start screen and an Open button to the toolbar".

- [x] **Step 7: Docs, commit B.** Rewrite the moved text; `nice -n 19 npm run check`; `git add`; commit: subject "Rewrite the Open button rules moved from the spec".

### Task 8: Engine failures reach the user (issue 0035)

**Files:**
- Modify: `src/ui/state/app.svelte.ts`, `src/ui/screens/MainScreen.svelte`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`
- Create: `e2e/engine-error.spec.ts`
- Docs: `docs/dev/en/reference/accessibility.md` ("Live regions": the alert line), `docs/dev/en/reference/architecture.md` ("Worker": a dead worker is not restarted)
- Issues: `issues/0035-engine-failures-are-silent-on-the-main-screen.md`

**Interfaces:**
- Consumes: `onDeath` (Task 2); the failing apply input of Task 1.
- Produces:
  - `app.engineError = $state<"failed" | "dead" | undefined>(undefined)`.
  - `#change` catches a rejection: `engineError = "failed"` unless it is `"dead"`; a successful change clears `"failed"`. `preview` catches and sets `"failed"`. `previewDay` sets `"failed"` and rethrows (its caller catches). `onDeath` of the current engine sets `"dead"`. Accepting a new file clears `engineError`.
  - `MainScreen.svelte`: below the toolbar, while `engineError` is set, one `<p role="alert">` with `main.engineFailed` or `main.engineDead`.

- [x] **Step 1: Write the failing e2e tests** in `e2e/engine-error.spec.ts`; an init script wraps `Worker.prototype.postMessage` (as `e2e/tiles.spec.ts` does) so that, while `window.__failApply` is true, an `apply` goes out with its changes replaced by `[{ day: <the first change's day>, take: -1 }]` (or the value Task 1 pinned), and keeps the last worker in `window.__lastWorker`:
  - `test("a failed change shows an alert that the next change clears", …)` (en): the example; `__failApply = true`; Space on 14 June 2027 → the alert `main.engineFailed`; the day keeps "no leave"; `__failApply = false`; Space → the day has "leave full" and the alert is gone; `expectNoPageProblems` (no unhandled rejection).
  - `test("a dead worker asks for a reload", …)` (de-DE, Review Focus 5): `window.__lastWorker.dispatchEvent(new Event("error"))` → the alert `main.engineDead`; Space → the alert stays; `expectNoPageProblems`.

- [x] **Step 2: Run them to verify they fail.** Run: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/engine-error.spec.ts`. Expected: FAIL.

- [x] **Step 3: Implement**, with the two catalog keys; run the Svelte autofixer on `MainScreen.svelte`.

- [x] **Step 4: Run** the spec of Step 2, plus `e2e/detail.spec.ts e2e/tiles.spec.ts`. Expected: PASS.

- [x] **Step 5: Docs and issue.** `accessibility.md`, "Live regions": the main screen's engine error is a paragraph with the role `alert` below the toolbar. `architecture.md`, "Worker": a worker that dies is not restarted, because only it held the plan; the alert says to reload and that unsaved changes are lost. Issue 0035: tick criteria 1, 2 and 4; answer its note (not restarted, and why).

- [x] **Step 6: Check and commit.** `nice -n 19 npm run check`; `git add`; commit: subject "Show engine failures and a dead worker in an alert".

### Task 9: The person-only checks, the issues and the full e2e run

**Files:**
- Create: `issues/0067-manual-checks-of-opening-and-saving-files.md`
- Modify: `issues/0025-…`, `issues/0035-…`, `issues/0030-…` (notes only, if needed), `docs/dev/en/reference/file-operations.md` (only if the run finds a gap)

- [x] **Step 1: Write the waiting issue** from `issues/_template.md`: `status: waiting`, `priority: 2`, `area: UI`, `branch: wp-real-files`, title "Manual checks of opening and saving files". Question: do the File System Access dialogs and the Firefox settings behave as the reference assumes? Checks, each a few minutes, guided one step at a time: (a) Chrome from `file://`: Open, then Save writes back into the same file without a second prompt; after a reload the file must be opened again; (b) Firefox ESR: Ctrl+O, then Enter on "Choose file…" opens the picker; (c) Firefox with "Override Keyboard Shortcuts" set to Block: the Open and Save buttons still work; (d) Firefox with "Always ask you where to save files": Save offers `Name.revN.urlaub.json` and can overwrite the old file. Options per check: confirmed, or a finding that changes the reference. Recommendation: (a) and (b) before the package's hand-off, (c) and (d) before the release. Note that (a) and (d) need plan 3's saving.

- [x] **Step 2: Narrow issue 0025.** Move its points S7 (Chromium), "Ctrl+O, Firefox ESR", K3 and S8 into issue 0067 (each replaced by a pointer "moved to issue 0067 (manual checks of opening and saving files)"); K4 stays ticked. It stays `in-progress`.

- [x] **Step 3: Run the full e2e suite.** Run: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e`. Expected: PASS in Chromium, Firefox and WebKit. A failure is fixed in the task's own files, with a test, before going on.

- [x] **Step 4: Close issue 0035.** Tick criterion 5 (`npm run check` and `npm run test:e2e` pass), `status: done`, `closed:`, `branch: wp-real-files`.

- [x] **Step 5: Check and commit.** `nice -n 19 npm run check`; `git add`; commit: subject "Park the person-only checks of opening files and close issue 0035".
