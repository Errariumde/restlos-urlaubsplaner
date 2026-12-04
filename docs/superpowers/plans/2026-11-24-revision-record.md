<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Revision record Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The browser remembers per plan `id` the highest revision it saw, and a note under the toolbar says when an opened file is older than that or a different version of it, and when a save met another version.

**Architecture:**
- **Task 1:** the engine's fingerprint of a plan file without its revision, and the worker request that gives it for the file as opened or last saved.
- **Task 2:** the record, its comparison and its one transaction that only raises, and the open and save paths of the page that use it. Nothing shows yet.
- **Task 3:** the note slot under the toolbar with its live region, the texts, the privacy line in the settings dialog and the docs.

**Tech Stack:** TypeScript, Svelte 5, Vitest (no DOM and no IndexedDB), Playwright.

**Spec:** `docs/superpowers/specs/2026-11-23-settings-recovery-design.md`, call 12 and "What the revision record does after Save", without the parts on recovery copies and other tabs. Texts, element, order, focus and announcements: `docs/superpowers/specs/2026-11-24-revision-record-ux-check.md`, called "the UX check" below. It wins over call 12 and over P16 of the package's UX review where they differ; its last sections say where and why.

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `revision-record`, made from `wp-settings-recovery`. Don't switch branches, and don't create branches or worktrees.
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
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes, which the controller ticks), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`. Never `--update-snapshots` in any form: this plan changes no gallery image and adds none (the new empty live region and slot take no space).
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

- **The hash** is the engine's own, 64 bits in two 32-bit halves, over the canonical text (`writeFile`) with `revision` set to 1. A fingerprint is `"1:"` and 16 hexadecimal digits; the number before the colon is the format. Another number, or no fingerprint, compares as unknown and gives no note. `crypto.subtle` isn't used: whether a worker on `file:` has it was not tested.
- **The record** of a plan `id` is `{ revision, date, how, fingerprint? }`: `date` an ISO date of the device's local day, `how` one of `"saved"`, `"downloaded"`, `"opened"`. It lies in the store `revisions` in the usual envelope. An invalid value reads as absent.
- **Raising:** a record is written when there is none or its revision is lower. The record's own revision never changes it, whatever its fingerprint.
- **A plan opened with "Ohne diese Teile öffnen"** has no fingerprint in the comparison and in the record.
- **Never for** the example, a plan never saved, a rule set, a plan read as a calendar source, and a file that isn't accepted.
- **At an open** the look-up runs between the check and the acceptance, at most 300 ms; a later answer still shows its note. The write follows the acceptance.
- **After a Save** the comparison and the write are one transaction after the commit, which the save doesn't wait for. A note comes only when this plan has had none (the warned flag), the fingerprints are known and differ, and the revision isn't `Number.MAX_SAFE_INTEGER`.
- **A note's scroll:** when a revision note appears, the window scrolls to its top, and no focus moves.
- **No change to Save's numbering.** Whether Save writes max(own, record) + 1 is a waiting issue of this plan.

## User flow

```mermaid
flowchart TD
  O["A plan file is read and checked"] --> F["Worker: id, revision, fingerprint; record read (at most 300 ms)"]
  F --> A["Accepted: main screen"]
  A --> R{"Record of this id before the open"}
  R -->|"no storage, read fails, no record, lower revision"| W["Record raised, if there is storage; no note"]
  R -->|"same revision; same or unknown fingerprint"| OK["No note"]
  R -->|"higher revision"| N1["Note revision.older; warned"]
  R -->|"same revision, other fingerprint"| N2["Note revision.other; warned"]
  N1 -->|"Hinweis schließen"| NX["Next note of the slot, or none; focus on Save / More"]
  N2 -->|"Hinweis schließen"| NX
  S["Save or Save as committed: note goes"] --> T["One transaction: compare, raise"]
  T -->|"none or lower"| D["Record raised; no note"]
  T -->|"higher or same, other fingerprint, not warned"| N3["Note revision.clash; warned"]
  T -->|"anything else"| OK
  N3 -->|"Hinweis schließen"| NX
  X["Another plan, Datei schließen"] --> G["Note and warned flag go"]
```

## Review Focus

- **An ordinary save and reopen never warns:** for every plan in `examples/` and for an edited plan, through a handle and by download, after undo and redo, and with a part the reader suggests (Task 1 unit, Task 3 e2e).
- **Storage that is slow, never answers, or is lost during the open:** the file opens, at the latest 300 ms after its check, with no error (Task 2 unit, Task 3 e2e).
- **Two tabs save the same revision:** the second one says so, and the record keeps the first (Task 2 unit, Task 3 e2e).
- **Ctrl+O on a calendar scrolled to December opens an older file:** the note is in view and the focus is where it would be without it (Task 3 e2e).
- **A record another local HTML file wrote:** a revision that is no whole number, a wrong date, an unknown `how`, a fingerprint of another form, a huge revision: nothing throws, and only a valid record gives a note (Task 2 unit).

---

### Task 1: The fingerprint

**Files:**
- Create: `src/engine/file/fingerprint.ts`, `tests/engine/file/fingerprint.test.ts`
- Modify: `src/ui/worker/protocol.ts`, `src/ui/worker/session.ts`, `src/ui/worker/client.ts`, `tests/ui/worker/session.test.ts`, `tests/ui/worker/client.test.ts`, `tests/perf/scenarios.ts`
- Docs: `docs/dev/en/reference/architecture.md` ("Worker", the list of engine imports, "Handover"), `docs/dev/en/reference/glossary.md` ("Revision"; "Prüfsumme" for the fingerprint, in German and English), `issues/0073-perf-baselines-for-the-edit-scenarios.md`

**Interfaces:**
- **Produces:**
  - `fingerprint.ts`: `FINGERPRINT_FORMAT = 1`; `fingerprint(file: PlanFile): string`.
  - Protocol: the request `{ type: "fingerprint" }`, answered with `{ type: "fingerprint"; plan: PlanIdentity }`, `interface PlanIdentity { readonly id: string; readonly revision: number; readonly fingerprint: string }`, of the file as opened or last saved; `failed` without an open plan.
  - `Session.fingerprint(): PlanIdentity`, `Engine.fingerprint(): Promise<PlanIdentity>`, queued like `apply`.

- [x] **Step 1: Write the failing tests.**
  - **`fingerprint.test.ts`:** `/^1:[0-9a-f]{16}$/`; equal for two files that differ only in `revision`; different for a changed leave day, a note, a rule, a source's entry, the name and the `id`; `fingerprint(read(writeFile(file)))` equals `fingerprint(file)` for every plan in `examples/` and for `fast-check` files of `tests/engine/file/arbitraries.ts`; equal for a file with other whitespace and key order; a pinned value of one small fixture, with a comment that a change of it needs a new `FINGERPRINT_FORMAT`; a text with characters outside the BMP.
  - **`session.test.ts`:** after an open, the file's `id`, revision and fingerprint; unchanged by an edit, an undo and a `save` without `saved`; after `saved`, those of the written file, equal to the fingerprint after opening that written text; after a Save as, the new `id` and revision 1; a plan with a part the reader suggests: the same after a save without an edit and a reopen, apart from the revision; `failed` without an open plan.
  - **`client.test.ts`:** the request and its answer, and a rejection on `failed`.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** The hash is a pure function of the text's UTF-16 units with `Math.imul`, two 32-bit states with different constants and a final mix, so that a changed unit changes both halves; no `BigInt`, no floats beyond 32-bit integers.
- [x] **Step 4: Perf and docs.** Add the scenario `fingerprint:limitsPlan` (the input of `write:limitsPlan`). It has no baseline; issue 0073 (perf baselines for the edit scenarios) names it as a third one.
- [x] **Step 5: Run the tests and `npm run check`, then commit.** Subject: "Give a plan file a fingerprint without its revision".

### Task 2: The record and the paths that use it

**Files:**
- Create: `src/ui/files/revisions.ts` (pure), `src/ui/state/revisions.ts`, `tests/ui/files/revisions.test.ts`, `tests/ui/state/revisions.test.ts`
- Modify: `src/ui/state/app.svelte.ts`, `src/ui/main.ts`, `tests/ui-dom/state/app.test.ts`
- Docs: `docs/dev/en/reference/architecture.md` ("Browser storage"), `docs/dev/en/reference/security.md` ("Stored records")

**Interfaces:**
- **Consumes:** Task 1's `PlanIdentity`, `Engine.fingerprint`; `Store`, `Unavailable`, `wrap`, `unwrap`.
- **Produces:**
  - `revisions.ts` (files):
    - `type How = "saved" | "downloaded" | "opened"`; `interface RevisionRecord { readonly revision: number; readonly date: string; readonly how: How; readonly fingerprint?: string }`; `interface SeenPlan { readonly id: string; readonly revision: number; readonly fingerprint: string | undefined }`.
    - `readRecord(value: unknown): RevisionRecord | undefined`: `revision` a safe whole number from 1, `date` a valid ISO date, `how` one of the three, `fingerprint` absent or `/^\d+:[0-9a-f]{16}$/`.
    - `type RevisionNote = { kind: "older" | "clash"; own: number; newest: number; date: DayNumber; how: How } | { kind: "other"; own: number; date: DayNumber; how: How }`.
    - `openedNote(record: RevisionRecord | undefined, plan: SeenPlan): RevisionNote | undefined`, `savedNote(record, plan): RevisionNote | undefined`, `raised(record, plan, date: string, how: How): RevisionRecord | undefined` (`undefined`: leave it).
  - `revisions.ts` (state): `class Revisions` with `constructor(store: Promise<Store | { readonly unavailable: Unavailable }>, today: () => DayNumber)`, `look(plan: SeenPlan): Promise<RevisionNote | undefined>`, `opened(plan: SeenPlan): Promise<void>`, `saved(plan: SeenPlan, how: "saved" | "downloaded"): Promise<RevisionNote | undefined>`. None rejects; without storage and after a failure they resolve with `undefined`. `saved` compares and raises in one `store.update`.
  - `app`: `revisions: Revisions | undefined` (set by `main.ts`), `revisionNote: RevisionNote | undefined` (state), `closeRevisionNote()`.
- **Rules:**
  - `openFile`: once a plan's outcome is there, `engine.fingerprint()` and `revisions.look` start; with an empty list, the acceptance waits for them at most 300 ms (`LOOK_LIMIT_MS`); with a list they run while it shows. The note is set in the same update as the acceptance, or when a later answer comes while that plan is still on screen. `cancelOpen`, another open and a death of the worker drop the answer. `revisions.opened` runs after the acceptance.
  - "Ohne diese Teile öffnen" (`stage.list.counts.error > 0`) passes `fingerprint: undefined`.
  - `save`: after the commit, `revisionNote` is cleared; then, not awaited, `engine.fingerprint()` and `revisions.saved` with `downloaded` as the save went out. A note is set only when the plan is still on screen, the plan wasn't warned and the revision isn't `Number.MAX_SAFE_INTEGER`. A Save as clears the warned flag first.
  - `close`, `openExample`, a Create and another open clear the note and the flag.
  - A failed `fingerprint` request of the plan on screen is not shown as an engine error: it is logged, and there is no note.

- [x] **Step 1: Write the failing tests.**
  - **`tests/ui/files/revisions.test.ts`:** `readRecord` for valid records and for every invalid form of Review Focus 5; `openedNote` and `savedNote` for no record, lower, equal with equal, other and unknown fingerprint (absent on either side, another format number), higher with equal, other and unknown fingerprint; `raised` for the same; a record at `Number.MAX_SAFE_INTEGER`.
  - **`tests/ui/state/revisions.test.ts`** (a fake store as in `tests/ui-dom/state/settings.test.ts`): what is written, in the envelope, under the `id`; a newer record of the app stays; two `saved` of one revision with other contents at the same time: one raises, the other gets the note; no storage, a rejecting `get` and a rejecting `update` give `undefined`; an `id` such as `__proto__`.
  - **`app.test.ts`:** an open with an older record sets the note with the acceptance; one whose look-up never answers is accepted after the limit, and its late answer still sets the note; a late answer after Close, after another open and after Cancel sets nothing; the list path; parts left out; the example, a Create, the next period and a rule set never look up and never write; a save clears the note and sets `clash` only when not warned, with the plan still on screen; Save as; a failed `fingerprint` request.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** `main.ts` gives the app a `Revisions` on the store it opens.
- [x] **Step 4: Docs.** The store `revisions` is in use; the record, its envelope, its checks and that only a raise writes.
- [x] **Step 5: Run the tests, `npm run check`, and `open.spec.ts`, `save.spec.ts` and `settings.spec.ts` in Chromium, Firefox and WebKit, then commit.** Subject: "Remember the highest revision of each plan".

### Task 3: The note slot

**Files:**
- Create: `src/ui/files/NoteSlot.svelte`, `src/ui/files/RevisionNote.svelte`, `src/ui/files/revision-text.ts`, `tests/ui/files/revision-text.test.ts`, `e2e/revisions.spec.ts`, `issues/0089-save-after-an-older-revision-writes-a-higher-number.md`
- Modify: `src/ui/screens/MainScreen.svelte`, `src/ui/files/DownloadNote.svelte`, `src/ui/settings/SettingsDialog.svelte`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, the e2e specs that find the hint line as the only `[aria-live]` (a helper in `e2e/helpers.ts` finds the hint line's own region), `e2e/a11y.spec.ts`, `e2e/settings-dialog.spec.ts`
- Docs: `docs/dev/en/reference/` `file-operations.md` (a section "Revision notes"; "Download note", "First-save note"), `screen-sizes.md`, `accessibility.md` ("Live regions"), `files.md`, `settings.md`, `glossary.md`, `docs/dev/en/explanation/file-operations-choices.md` (why the highest revision, why no block, what one number can't see); the spec's "File operations" (Revision warning), "What is stored where" (the record's row) and "Sharing and validation" (Loading, as far as it is the revision warning), with their status lines

**Interfaces:**
- **Consumes:** Task 2's `app.revisionNote`, `app.closeRevisionNote`, `RevisionNote`.
- **Produces:** `revisionText(note: RevisionNote, t, locale): string`, with `{date}` from `formatDate` (`"long"`) and `{own}` and `{newest}` from `formatNumber`.

**What it does** (texts, element, order, focus and announcements as in the UX check):
- **The slot** under the toolbar is one component with one expression: the revision note, else the download note under its rule of today, else the first-save note. A place for plan 4's note stays free in the order, without code.
- **The live region** is always on the main screen, empty without a note, `div aria-live="polite" aria-atomic="true"`, never `display: none`; it takes no space while empty. The note inside has the role `note`, a decorative `warning` icon and the text; the icon button "Hinweis schließen" stands beside the region. The key `save.downloadNoteClose` becomes `note.close`, shared by both.
- **Filled** one frame after the main screen is in place and the last modal dialog has closed, through `announced`, so an equal note of the next plan is said again; emptied between plans. A language change re-renders it.
- **Scroll:** when a revision note appears, `window.scrollTo(0, 0)`; no focus moves.
- **Focus:** after the close button, Save or More. When the note goes while the focus is inside it (Ctrl+S), Save or More takes it; with Close and another file their own rules hold.
- **The privacy line** `settings.revisions` is the last paragraph of the settings dialog's controls, after the last fieldset, only while `settings.storage` is `"ready"`.
- **Issue 0089** (status waiting): whether Save writes max(own, record) + 1, with the comparison of the design's three options in the issue's own words, that it ends the repeated note but doesn't find diverged copies, and the recommendation to adopt it together with `file-operations.md` and `file-format.md`.

- [x] **Step 1: Write the failing tests.**
  - **`revision-text.test.ts`:** the three kinds with each `how`, in German and English, with a revision over 999 and a date with a year.
  - **`revisions.spec.ts`** (Chromium, Firefox, WebKit):
    - open revision 3, then revision 2 of the same plan: the note's text, its place under the toolbar, announced once after the heading's focus, none after closing it, and again at the next open; a save in between raises the record;
    - the same revision with other content; the same content reformatted: no note; a file opened without its broken parts: no "different" note;
    - saved by download and through a handle (Chromium's fake of `save.spec.ts`), reopened: no note; every plan of `examples/` opened, saved and reopened: no note;
    - Save after a warned open: the note goes and none comes; two pages of one context both open revision 2 and save: the second gets `revision.clash`, the record keeps the first; Save as ends it;
    - Ctrl+O and a drop on a calendar scrolled to its end: the note is in view;
    - the download note waits behind a revision note and shows after it, with the focus on Save; the first-save note as before;
    - Ctrl+S with the focus on "Hinweis schließen";
    - the example, New and a rule set: no record in the database and no note;
    - no storage, a database of a newer version, a storage that never answers: the file opens, no note;
    - 375 px and 320 px in German: nothing scrolls sideways, the close button keeps its size; axe with the note, light and dark; 1280 px.
  - **`settings-dialog.spec.ts`:** the privacy line with storage, none without.
  - **Live regions:** the specs above find the hint line's region by its own element; `screen-reader.spec.ts`, `new.spec.ts`, `engine-error.spec.ts` and `allowance.spec.ts` state how many regions the main screen has now, and that the new one is empty.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs and the issue.** Say in the reference what no note doesn't prove: a file with a higher number that was made elsewhere from an older one raises the record without a word; a first file after cleared storage starts it; a huge revision stays until "Speichern unter" gives a new `id`.
- [x] **Step 5: Run the tests, `npm run check`, and `revisions.spec.ts`, `open.spec.ts`, `save.spec.ts`, `new.spec.ts`, `settings-dialog.spec.ts`, `screen-reader.spec.ts`, `engine-error.spec.ts`, `allowance.spec.ts`, `keyboard.spec.ts`, `touch.spec.ts`, `columns.spec.ts`, `autoscroll.spec.ts`, `min-unit.spec.ts`, `a11y.spec.ts`, `narrow.spec.ts` and `gallery.spec.ts` in Chromium, Firefox and WebKit, then commit.** Subject: "Say when an opened file isn't the newest revision".
