<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Recovery copies Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A plan with unsaved changes, or one saved by download, has a copy in this browser that goes only when a file holds its content or the user gave it up, and a switch turns the copies off and deletes them.

**Architecture:**
- **Task 1:** transactions over several object stores, and one worker answer that holds the file's text, its base and whether it differs from the base.
- **Task 2:** the parts without the app: the record, a queue per copy, the copies in the store, the locks, and the switch as an eighth setting.
- **Task 3:** the app drives them: every row of the state table.
- **Task 4:** what the user sees while working: the other-tab note, the failed copy, the first-save note.
- **Task 5:** the switch in the settings dialog, its confirmation, the import's warning, the texts without storage.

**Tech Stack:** TypeScript, Svelte 5, Vitest (no DOM and no IndexedDB), Playwright.

**Spec:** `docs/superpowers/specs/2026-11-23-settings-recovery-design.md`, calls 7, 8 and 11, the recovery parts of calls 5 and 6, "What a recovery copy is keyed by". The state table, decisions, texts, elements, focus and announcements: `docs/superpowers/specs/2026-11-24-recovery-copies-ux-check.md`, called "the UX check" below. It wins over calls 5 to 8 and 11 and over the package's UX review where they differ; its first section says where and why.

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `recovery-copies`, made from `wp-settings-recovery`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, and **never `node scripts/…`, not even for a read-only check**. When no npm script fits, report NEEDS_CONTEXT instead of finding another way.
  - Never `git stash` (not even `git stash list`), `git reset`, `git checkout -- <file>`, `git restore` or `git show HEAD:<path> > <path>`. To show RED, write the tests first and run them; never put a file back to its last commit.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> [--project=<chromium|firefox|webkit>] [-g "<title>"]`. `npm run test:e2e -- <spec>` reaches only the WebKit run, so don't use it for one spec. Every wait for a browser event starts before the action that triggers it.
  - Run the full check as `nice -n 19 npm run check`, in the background, since it can take more than ten minutes. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - Commit on the branch only. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then run, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes, which the controller ticks), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`. Never `--update-snapshots` in any form: this plan changes no gallery image and adds none.
- **Engine and page:** the page computes nothing about the plan itself; the worker does. No engine code touches storage.
- **i18n:**
  - Every user-visible text goes through both catalogs in the same commit, in ICU MessageFormat with `plural` for counts. Don't put sentences together from separate keys, and don't use `#`: pass the formatted count as an argument. Every key is used through a literal `i18n.t("…")`.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary. German uses informal "du".
- **Sizes:** rem for font sizes, spacing, anything that holds text and breakpoints; px only for borders, outlines, shadows and marks up to 16 px. Styles go in `@layer components`, with logical properties.
- **Browsers:** everything works in the Firefox ESR, with native form elements.
- **Accessibility:**
  - Every field has a visible label. Hints and errors are tied to their field with `aria-describedby`, and an invalid field has `aria-invalid="true"`.
  - Everything works by keyboard alone and at 375 px, and axe finds no violation.
- **Svelte:** for every new or changed component, look up the Svelte 5 docs with the Svelte MCP server and run its `svelte-autofixer` on the whole file until it reports no issue. `npm run typecheck` is the authority; the editor's diagnostics may be stale.
- **REUSE:** every new file gets the SPDX header of its kind, or a `REUSE.toml` entry.
- **Docs rule:**
  - A feature commit updates the reference pages its task names, and any other page it makes false.
  - Normative statements go to reference pages, and reasons to explanation pages.
  - Nothing outside `issues/` cites `docs/SPEC.md`. A task that builds a part of a spec section moves that part in the same commit (`docs/dev/en/howto/docs.md`), and the status line changes with it.
- **Repository text stands on its own:** no pointers to chats, reviews, `docs/superpowers/`, "Q", "P" or "R" numbers or "Review Focus" items. An issue number always gets a short description next to it.

## Decisions this plan makes

- **What is kept** is a record under its `copyId` (a random UUID) in the store `recovery`, in the usual envelope: `{ id, text, revision, fingerprint?, neverSaved, downloaded, changed, name, time }`. `id`, `revision` and `fingerprint` are the base's; `downloaded` says that a download wrote the base; `changed` that the text differs from the base; `time` is milliseconds since the epoch of the last change; `text` is the plan file as the engine writes it with the base's `id` and `revision`.
- **The state table of the UX check is the requirement.** Where a sentence of the design says less or more, the table holds.
- **Deleting needs a reason:** a save through a handle, the return to a base a handle or an opened file gave, the discard mark of "Nicht speichern" for exactly this plan, or the switch. Never while `engineError` is `"dead"`.
- **The discard mark** is set by `dontSave()` for the plan on screen, and cleared by a later change, a save, a cancel, a refusal, a cancelled New and a new prompt. The replacement or the close uses it only when it really happens.
- **One queue per `copyId`** with one wanted state (`content`, `downloaded`, `none`) and a counter; a worker answer with an old counter is dropped; a running transaction ends first; the newest wanted state replaces the waiting one; a failed deletion stays wanted and is tried again at the next job.
- **The switch:** a write runs in one `readwrite` transaction over `settings` and `recovery`, reads the switch there and puts only while it is on. Off runs in one `readwrite` transaction over both stores: the switch, then `clear()`. The values and the channel follow the transaction. A record of a newer app under the switch's key means no copies.
- **Availability of copies** is its own value: the store is open and not lost, and the switch was read. A failed settings write doesn't change it.
- **Locks:** `navigator.locks`, names `restlos-copy:{copyId}` (exclusive, `ifAvailable`) and `restlos-plan:{id}` (shared). The first write waits for the copy's lock; a lock error counts as no lock and the write goes on. The copy's lock is released once its queue is empty. After `pageshow` with `persisted` the lock is asked for again; if it is taken, the plan gets a new `copyId`.
- **Texts for the worker** are asked for a frame after the new state, and not while a preview shows or a change is in flight; when the page is hidden, at once. No timer.
- **Left for plan 5:** the list, restore and discard on the start screen, the page on opening a file, the dead worker's sentence (`main.engineDead`), the deletion of a copy equal to an opened file's raw text.

## User flow

As in the design ("Recovery"), with the UX check's changes:

```mermaid
flowchart TD
  P["Plan on screen (not the example): copyId, locks"] --> CH["Change"]
  CH --> Q["Queue: content wanted"] --> SN["Worker: text, base, differs?"]
  SN -->|"old counter"| DROP["Dropped"]
  SN -->|"differs"| W["One transaction: switch on? put"]
  SN -->|"equals a base a handle or an opened file gave"| DEL["Copy deleted"]
  SN -->|"equals a downloaded base"| D["Downloaded text put, unchanged"]
  W -->|"switch off"| OFFT["This tab takes the value over"]
  W -->|"fails"| HL["Hint, once per page session and again after a success"]
  SV["Save committed"] -->|"through a handle"| DEL
  SV -->|"download"| D
  NS["Nicht speichern: discard mark"] -->|"next plan accepted or Close done"| X{"Base downloaded?"}
  X -->|"yes"| D2["Downloaded text put, lock free"]
  X -->|"no"| DEL
  NS -->|"cancel, refusal, change, save"| KEEP["Mark gone, copy kept"]
  DEAD["Worker dead"] -->|"any way out"| KEEP2["Copy kept, lock free"]
  O["File accepted: same id, revision at least the base's, same fingerprint"] --> M["Unchanged downloaded copies whose lock is free: deleted"]
```

## Review Focus

- **Every row of the state table,** each as a unit test on the queue and the app's events, and the rows with a save, a discard, a reload and a killed worker as e2e tests on the real IndexedDB (Task 3).
- **A worker answer that arrives after a Save, an undo, "Nicht speichern" or the switch** never brings a copy back and never overwrites a newer one (Tasks 2 and 3).
- **A change that arrives between "Nicht speichern" and the accepted file** keeps the copy (Task 3 unit and e2e).
- **The switch turned off in one tab while the other writes:** nothing is left, in either order; a failed off leaves the switch on and all copies (Task 2 unit, Task 5 e2e with a transaction that aborts).
- **A quota error, a lost database and no Web Locks:** planning goes on, the copy before stays, the hint comes once (Tasks 2 and 4).

---

### Task 1: Transactions over several stores and the worker's snapshot

**Files:**
- Modify: `src/ui/storage/store.ts`, `src/ui/storage/db.ts`, `src/ui/worker/protocol.ts`, `src/ui/worker/session.ts`, `src/ui/worker/client.ts`, the fake stores in `tests/ui-dom/state/settings.test.ts` and `tests/ui/state/revisions.test.ts`
- Create: `tests/ui/storage/fake-store.ts` (one fake for all tests that need a store), `tests/ui/storage/fake-store.test.ts`
- Test: `tests/ui/worker/session.test.ts`, `tests/ui/worker/client.test.ts`, `e2e/settings.spec.ts`
- Docs: `docs/dev/en/reference/architecture.md` ("Browser storage", "Worker")

**Interfaces:**
- **Produces:**
  - `store.ts`: `interface StoreTransaction { get(name: StoreName, key: string, then: (record: unknown) => void): void; keys(name: StoreName, then: (keys: readonly string[]) => void): void; put(name: StoreName, key: string, record: unknown): void; delete(name: StoreName, key: string): void; clear(name: StoreName): void; abort(): void }`; `Store.run(names: readonly StoreName[], work: (transaction: StoreTransaction) => void): Promise<void>`, one `readwrite` transaction: resolves when it completed, rejects when it aborted or `work` or a callback threw, and then nothing of it is kept. `Store.keys(name: StoreName): Promise<readonly string[]>`. `put`, `delete` and `clear` act on newer records too; `update` keeps leaving them alone and is written on `run`.
  - Worker: the request `{ type: "snapshot" }`, answered with `{ type: "snapshot"; snapshot: Snapshot }`, `interface Snapshot { readonly text: string; readonly changed: boolean; readonly base: PlanIdentity }`: the current step's file written with the base's `id` and `revision`, whether the plan counts as changed (`PlanState.changed`), and the base's identity. `Session.snapshot()`, `Engine.snapshot()`, queued like `apply`. The base's fingerprint is computed once per base; a committed save takes it from its `Written`.
- [x] **Step 1: Write the failing tests.**
  - **`fake-store.test.ts`:** the fake obeys the contract: order of two `run`s, nothing kept after `abort`, a throw in `work` and in a callback, `keys`, `clear` with a newer record, `update` leaving a newer record.
  - **`session.test.ts`:** `snapshot` after an open, an edit, an undo to the base, a `save` without `saved`, a `saved`, a Save as, for a created plan (`changed` true) and for a file opened with an Error; its text read again gives the current step's plan; its `base` equals `fingerprint()`; it commits nothing.
  - **`client.test.ts`:** the request, the answer, a rejection.
  - **`settings.spec.ts`:** the existing cases still pass on the real IndexedDB; a settings write whose `put` throws in the page (patched `IDBObjectStore.prototype.put` for one key of an import) leaves every field of that import as it was stored.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check` and `settings.spec.ts`, `settings-dialog.spec.ts` and `revisions.spec.ts` in the three engines, then commit.** Subject: "Let one transaction span several stores, and give a snapshot of the plan".

### Task 2: The copy without the app

**Files:**
- Create: `src/ui/recovery/record.ts`, `src/ui/recovery/queue.ts`, `src/ui/recovery/copies.ts`, `src/ui/recovery/locks.ts`, `tests/ui/recovery/record.test.ts`, `tests/ui/recovery/queue.test.ts`, `tests/ui/recovery/copies.test.ts`, `tests/ui/recovery/locks.test.ts`
- Modify: `src/ui/state/settings.svelte.ts`, `src/ui/settings/file.ts`, `src/ui/settings/labels.ts`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, their tests
- Docs: `docs/dev/en/reference/file-format.md` ("Device settings"), `files.md`, `settings.md` ("all seven fields"), `glossary.md`

**Interfaces:**
- **Consumes:** Task 1.
- **Produces:**
  - `record.ts`: `interface CopyRecord` (the fields above); `readCopy(record: unknown): CopyRecord | "newer" | "damaged"` from the envelope; `matches(copy: CopyRecord, opened: PlanIdentity): boolean` (downloaded, unchanged, same `id`, `opened.revision >= copy.revision`, both fingerprints known, of one format and equal).
  - `queue.ts`: `class CopyQueue` with `constructor(deps: { snapshot: () => Promise<Snapshot>; write: (make: …) => Promise<"written" | "off">; remove: () => Promise<void>; onwritten; onfailed; onoff })`, `want(state: "content" | "downloaded" | "none")`, `downloaded(text: string, base: PlanIdentity)`, `hold(on: boolean)` (a gesture or a change in flight), `flush()` (page hidden), `retire(): Promise<void>` (resolves when empty) and `stored: boolean`. The exact `deps` signatures are the implementer's as long as the queue is testable with plain fakes; the rules are the plan's.
  - `copies.ts`: `class Copies` on the store: `write(copyId, record): Promise<"written" | "off">`, `remove(copyId)`, `count()`, `off(shown: ReadonlySet<string>): Promise<"off" | { readonly more: ReadonlySet<string> }>` (aborts and reports when a key isn't in `shown`), `offWith(shown, values)` for the import (fields, switch and `clear()` in one transaction), `removeMatching(opened: PlanIdentity, tryLock): Promise<void>`; `available` and `switchState: "on" | "off" | "newer" | "unknown"`.
  - `locks.ts`: `interface Locks { copy(copyId): Promise<Held | undefined | "error">; plan(id): Promise<Held | "error">; otherTabs(id): Promise<boolean> }`, over the part of `navigator.locks` it uses, injectable.
  - `Settings.recovery: boolean`, default `true`, after `shortcuts` and before `halves` in every order; `SettingsState.adopt(name, value)`: the value and the channel without a write. `#receive` and the late read take `recovery` as they take `shortcuts`.
  - The export leaves `recovery` out when copies aren't possible (`writeSettings` gets it as an optional field); the import reads it.
- [x] **Step 1: Write the failing tests:** the state table's rows on the queue; every order of snapshot answer, write, delete, switch and flush of Review Focus 2; a failing write keeps the record before and calls `onfailed` once until a success; a failing delete is tried again; `off` with more copies than shown; `offWith` whose `put` throws; a write after off; `readCopy` for every wrong type, a newer schema, a text over the plan file's size limit; `matches` in each condition; the locks with no `navigator.locks`, a `SecurityError`, a held lock and the own `clientId`; the eighth field in `validField`, the channel, the late read, export and import with and without it.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check` and `settings.spec.ts` and `settings-dialog.spec.ts` in the three engines, then commit.** Subject: "Add the recovery copy's record, queue, store and locks".

### Task 3: The app writes and deletes copies

**Files:**
- Create: `src/ui/recovery/recovery.svelte.ts`, `tests/ui-dom/recovery/recovery.test.ts`, `e2e/recovery.spec.ts`
- Modify: `src/ui/state/app.svelte.ts`, `src/ui/files/commands.svelte.ts`, `src/ui/App.svelte`, `src/ui/main.ts`, `tests/ui-dom/state/app.test.ts`
- Docs: `docs/dev/en/reference/` `file-operations.md` (a section "Recovery copies": what a copy holds, the state table, locks), `files.md`, `architecture.md`, `security.md`, `start-screen.md` (the example has none), `docs/dev/en/explanation/file-operations-choices.md`; `issues/0025-browser-behaviour-left-untested-by-the-feasibility-run.md` (its question whether the example gets recovery copies); the spec's "File operations" (Restore: the part on writing and deleting, and the lock's sentence in this form) and "What is stored where" (the copy's row), with their status lines

**Interfaces:**
- **Consumes:** Tasks 1 and 2.
- **Produces:** `recovery` with `available`, `failed` (the last write failed), `otherTab` (for Task 4), and the events the app calls: a plan accepted (new, opened, opened without parts, the example), a new state, a save committed (handle or download with its text), a Save as, "Nicht speichern" and what clears its mark, a plan replaced or closed, the worker dead, page hidden, page shown again from the cache, the switch changed here or elsewhere.
- **Rules:** the state table, the decisions above. `recovery` never throws into the app and never delays an open, a save or a close. Without `navigator.locks`, without storage or with the switch unread, planning works as before.
- [x] **Step 1: Write the failing tests.**
  - **Unit:** each row of the table through the app's events with fakes; each way to clear the discard mark; a change between "Nicht speichern" and the acceptance; a dead worker in each way out; Save as moves the plan lock and keeps the `copyId`; the example; a plan opened without parts before and after its first change; the switch off and on; a storage that opens late.
  - **`recovery.spec.ts`** (Chromium, Firefox, WebKit; the record read from the real IndexedDB): a change writes the copy with the plan's text; undo to the opened state deletes it; Save by download keeps it as downloaded with exactly the downloaded text; a change after it; "Nicht speichern" on Close, Open, a drop and New after a download leaves the downloaded text, without one deletes; "Nicht speichern" then Cancel in the open dialog's list keeps it; a save through a handle (the fake of `save.spec.ts`) deletes it; opening the downloaded file deletes the unchanged copy, opening it while another page holds the plan doesn't; reload with unsaved changes leaves it (the browser's dialog accepted); a killed worker leaves it in every way out; New writes one at once; the example writes none; two pages with the same plan write two copies; a write that aborts leaves the one before; no `navigator.locks`; no storage; `pagehide`.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** Measure once, in the report, how long the worker's snapshot and the put take for the plan of `readAndCompute:limitsPlan` and for a 10 MB file.
- [x] **Step 4: Docs; run the tests, `npm run check` and `recovery.spec.ts`, `open.spec.ts`, `open-commands.spec.ts`, `save.spec.ts`, `new.spec.ts`, `new-next.spec.ts`, `new-rule-set.spec.ts`, `revisions.spec.ts`, `engine-error.spec.ts` and `start.spec.ts` in the three engines, then commit.** Subject: "Keep a copy of a plan's unsaved changes in the browser".

### Task 4: What the user sees while working

**Files:**
- Modify: `src/ui/files/NoteSlot.svelte`, `src/ui/files/RevisionNote.svelte` (the element both notes use), `src/ui/files/FirstSaveNote.svelte`, `src/ui/calendar/status.ts`, `src/ui/calendar/HintLine.svelte` or where the status is reported, `src/ui/recovery/recovery.svelte.ts`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `e2e/recovery.spec.ts`, `e2e/revisions.spec.ts`, `e2e/new.spec.ts`, `e2e/a11y.spec.ts`, unit tests
- Docs: `file-operations.md` ("First-save note", the note slot), `screen-sizes.md`, `accessibility.md`; `issues/0024-ux-proposals-for-the-ui-branch.md` (proposal 1)

**What it does** (texts, elements, focus and announcements as in the UX check):
- **The other-tab note** (`note.otherTab`) stands after the revision note in the slot's order, uses the same element and region, waits silently behind a revision note and is announced when it shows; it goes at its close button, Save as, another plan and Close, not at Save.
- **The failed copy** (`status.copyFailed`) extends the status that shows; after the write failed, without a gesture, a change in flight or a modal dialog; once per page session and again after a success; not for a new plan's first copy before its first change, nor for a download's mark.
- **The first-save note** names the copy while copies are possible, the switch is on and the last write didn't fail.
- [x] **Step 1: Write the failing tests** (unit for the status and the conditions; e2e in the three engines: two pages of one context with the same plan, the note in the later one, in a third one too, its text unchanged after the first closes, gone after Save as and Close, kept after Save; both notes due; a write that aborts: the hint's text with the change's result in one region text, once, again after a success; a sheet open at 375 px; the first-save note with and without copies; axe).
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check` and `recovery.spec.ts`, `revisions.spec.ts`, `new.spec.ts`, `status.spec.ts`, `touch.spec.ts`, `screen-reader.spec.ts`, `a11y.spec.ts` and `gallery.spec.ts` in the three engines, then commit.** Subject: "Say when a plan is open in another tab and when its copy fails".

### Task 5: The switch in the settings

**Files:**
- Modify: `src/ui/settings/dialog.svelte.ts`, `src/ui/settings/SettingsDialog.svelte`, `src/ui/settings/ImportPage.svelte`, `src/ui/controls/Checkbox.svelte` (`ariaDisabled`), `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `tests/ui-dom/settings/dialog.test.ts`, `e2e/settings-dialog.spec.ts`, `e2e/settings.spec.ts`, `e2e/a11y.spec.ts`
- Create: `src/ui/settings/RecoveryOffPage.svelte`
- Docs: `settings.md`, `controls.md` (`Checkbox`'s `ariaDisabled`, the dialogs' pages), `files.md`, `file-format.md`, `security.md`; `issues/0087-manual-checks-of-the-settings-dialog.md` (Orca on the new parts)

**What it does** (texts, elements, focus and announcements as in the UX check):
- **The part "Wiederherstellung"** after "Halbtagszeiten": the checkbox with its hint, the browser's line on `file:` (Chromium marked by `showOpenFilePicker`, Firefox by its absence and `CSS.supports("-moz-appearance", "none")` or another test the implementer can show to be right in the ESR; another engine gets no line), the failed line, the revision records' line, which moves here.
- **Off with copies** opens the confirmation page; without copies it turns off at once; on writes a copy at once when one is due.
- **Off elsewhere** while the confirmation page shows goes back to page 1.
- **The import** shows the warning and renames its button when the file turns the switch off, it is on and copies exist; `offWith` runs before the values change; more copies by then, or a failure, change nothing and say so.
- **Without copies possible:** the checkbox as the UX check's Q12; `settings.noStorage` with its `copies` argument.
- [x] **Step 1: Write the failing tests** (unit on the dialog's state for every row of the UX check's focus table; e2e in the three engines: off with no, one and two copies, one of them another page's; cancel and Escape; off while another page writes; an off whose transaction aborts; the import in all its cases; on again; the storage cases; the browser's lines on `file:` per engine; widths and axe).
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check` and `settings-dialog.spec.ts`, `settings.spec.ts`, `recovery.spec.ts` and `a11y.spec.ts` in the three engines, then commit.** Subject: "Let the settings turn the recovery copies off".
