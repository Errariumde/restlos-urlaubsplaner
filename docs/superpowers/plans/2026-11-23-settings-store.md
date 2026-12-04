<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Settings store Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The device remembers the language, color mode, view, "Align by weekday", calendar weeks and half-day times in IndexedDB, and the app works as before without storage.

**Architecture:**
- **Task 1:** the records and the settings model, pure and tested with a fake store and a fake channel: the fields, their validation, the envelope, and a state class that reads, writes per field and talks to other tabs.
- **Task 2:** the IndexedDB store behind that interface, and the app that uses it: start-up wait, toolbar and language switch, half-day times, docs.

**Tech Stack:** TypeScript, Svelte 5, Vitest (no DOM and no IndexedDB), Playwright.

**Spec:** `docs/superpowers/specs/2026-11-23-settings-recovery-design.md`: "Where the records live", calls 1 to 3, and call 11's failure path as far as it concerns the settings. Reasons and texts: `docs/superpowers/specs/2026-11-23-settings-recovery-ux-review.md`, P7 and P10.

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `settings-store`, made from `wp-settings-recovery`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, and **never `node scripts/…`, not even for a read-only check**. When no npm script fits, report NEEDS_CONTEXT instead of finding another way.
  - Never `git stash` (not even `git stash list`), `git reset`, `git checkout -- <file>` or `git show HEAD:<path> > <path>`. To show RED, write the tests first and run them; never put a file back to its last commit.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> [--project=<chromium|firefox|webkit>] [-g "<title>"]`. `npm run test:e2e -- <spec>` reaches only the WebKit run, so don't use it for one spec. Every wait for a browser event starts before the action that triggers it.
  - Run the full check as `nice -n 19 npm run check`. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - Commit on the branch only. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then run, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes, which the controller ticks), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`. Never `--update-snapshots` other than `=missing` for new screenshots.
- **Engine and page:** the page computes nothing about the plan itself; the worker does. Reading a count the worker sent, such as `meta.sources.length`, is not computing.
- **i18n:**
  - Every user-visible text goes through both catalogs in the same commit, in ICU MessageFormat with `plural` for counts. Don't put sentences together from separate keys, and don't use `#`: pass the formatted count as an argument.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary. German uses informal "du".
- **Sizes:** rem for font sizes, spacing, anything that holds text and breakpoints; px only for borders, outlines, shadows and marks up to 16 px. Styles go in `@layer components`, with logical properties.
- **Browsers:** everything works in the Firefox ESR, with native form elements.
- **Accessibility:**
  - Every field has a visible label. Hints and errors are tied to their field with `aria-describedby`, and an invalid field has `aria-invalid="true"`.
  - Everything works by keyboard alone, and axe finds no violation.
- **Svelte:** for every new or changed component, look up the Svelte 5 docs with the Svelte MCP server and run its `svelte-autofixer` on the whole file until it reports no issue. `npm run typecheck` is the authority; the editor's diagnostics may be stale.
- **REUSE:** every new file gets the SPDX header of its kind, or a `REUSE.toml` entry.
- **Docs rule:**
  - A feature commit updates the reference pages its task names.
  - Normative statements go to reference pages, and reasons to explanation pages.
  - Nothing outside `issues/` cites `docs/SPEC.md`. A task that builds a part of a spec section moves that part in the same commit (`docs/dev/en/howto/docs.md`), and the status line changes with it.
- **Repository text stands on its own:** no pointers to chats, reviews, `docs/superpowers/`, "N", "P" or "D" numbers or "Review Focus" items. An issue number always gets a short description next to it.

## Decisions this plan makes

- **The database** is named `urlaubsplaner`, version 1, with the stores `settings`, `recovery` and `revisions` and keys kept outside the values. Plans 3 to 5 use the last two.
- **Each settings field is one record,** keyed by the field's name, in an envelope `{ app, schema, value }`. A record with a higher `schema` is read as absent and never overwritten.
- **The fields here are** `language`, `mode`, `view`, `weeks`, `align` and `halves`. The recovery switch comes with the recovery plan and the shortcuts switch (issue 0039, off switch for single-letter shortcuts) with the dialog plan, since neither can be reached before.
- **Only what the user chose is stored.** A value the app sets itself, such as a view reset by an opened plan, is not written. The pseudo-locales are never stored.
- **The wait** at start is 300 ms. The page shows its background and no content until the read or the limit, then the app mounts.
- **Nothing is announced** to the user here: no storage means the app works as today. Its text belongs to the dialog plan.

## Review Focus

- **A read that answers after the limit and after the user's first input.** It sets nothing the user could be working with (Task 1 unit test).
- **Two tabs, each changing another field at the same moment.** Both changes are kept (Task 1 unit test, Task 2 e2e).
- **A record from a newer version of restlos, or one with a nonsense value.** The app uses the default and doesn't overwrite the newer record (Task 1 unit test, Task 2 e2e).
- **`indexedDB` missing, throwing at `open`, or never answering.** The app starts, works, and reports no error (Task 2 e2e).
- **A database upgrade by another tab.** The connection closes on `versionchange`, and the tab then counts as without storage (Task 2 e2e).

---

### Task 1: The records and the settings model

**Files:**
- Create: `src/ui/storage/records.ts`, `src/ui/storage/store.ts` (types only), `src/ui/state/settings.svelte.ts`, `tests/ui/storage/records.test.ts`, `tests/ui-dom/state/settings.test.ts`
- Modify: none

**Interfaces:**
- **Produces:**
  - `records.ts`: `SCHEMA` (1); `wrap(value): { app: string; schema: number; value: unknown }`; `unwrap(record: unknown): unknown`, the value, or `undefined` for anything that isn't an envelope with `schema` ≤ `SCHEMA`; `isNewer(record: unknown): boolean`.
  - `store.ts`: `type StoreName = "settings" | "recovery" | "revisions"`; `interface Store { get(name: StoreName, key: string): Promise<unknown>; update(name: StoreName, key: string, change: (old: unknown) => unknown): Promise<void>; close(): void; onlost: (() => void) | undefined }`. `update` is one read-modify-write transaction; `undefined` from `change` deletes; it leaves a newer record alone.
  - `settings.svelte.ts`: `interface Settings { language: "de" | "en" | undefined; mode: "light" | "dark" | "auto"; view: "tiles" | "columns"; weeks: boolean; align: boolean; halves: IcsHalves }`, `DEFAULTS`, `validField`, and `class SettingsState` with `values`, `storage: "loading" | "ready" | "none"`, `load(store)`, `set(name, value)`, `noteInput()` and `channel`. `language: undefined` means the browser's language.
- **Rules:**
  - Each field is validated alone by `validField(name, value)`. `halves` uses the order check of `src/ui/plan/sources/ics-page.svelte.ts`, moved to a shared module if it isn't exported, not copied.
  - `set` changes `values`, writes only that field through `store.update`, and posts `{ name, value }` to the channel. A message applies `language` and `mode` at once, ignores the other fields and is never echoed.
  - A late read (after `load` was told its limit has passed) sets only the fields this tab hasn't set, and after `noteInput()` nothing.
  - A store that rejects sets `storage` to `"none"` and leaves the values.

- [x] **Step 1: Write the failing tests** (a fake store is a `Map` with a delay; a fake channel delivers to the other state):
  - **`records.test.ts`:** round trip; `unwrap` of `null`, a number, an object without `schema`, and `{ app: "x", schema: 2, value: 1 }` is `undefined`; `isNewer` only for a higher schema.
  - **`settings.test.ts`:** each field invalid or missing gives its own default and leaves the others; `set` writes only its field; a newer record stays as it is; two states on one store that set different fields at once keep both; the late-read rule, before and after `noteInput()`; the channel rule for each field; a rejecting store.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Run the tests and `npm run check`, then commit.** Subject: "Add the settings the device remembers, with their validation".

### Task 2: The store in the browser and the app that uses it

**Files:**
- Create: `src/ui/storage/db.ts`, `e2e/settings.spec.ts`
- Modify: `src/ui/main.ts`, `src/ui/App.svelte`, `src/ui/state/app.svelte.ts` (`view`, `mode`, `weeks`, `align` and `halves` read and write the settings), `src/ui/i18n/i18n.svelte.ts`, `src/ui/screens/LanguageSwitch.svelte`, `src/ui/plan/sources/SourcesDialog.svelte`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`
- Docs: `docs/dev/en/reference/` `architecture.md` (the storage module), `files.md`, `multilingual-support.md`, `colors.md`, `start-screen.md`, `calendar-sources.md`, the page that names "Align by weekday" and calendar weeks, `glossary.md` ("Halbtagszeiten", "Geräte-Einstellungen"); the spec's "View 2: Month columns" and "What is stored where" parts that this builds, with their status lines.

**Interfaces:**
- **Consumes:** Task 1's `SettingsState`, `Store`, `wrap`, `unwrap`, `isNewer`.
- **Produces:** `openStore(): Promise<Store | { readonly unavailable: "missing" | "newer" }>` in `db.ts`. A failing, blocked or throwing open is `"missing"`; a `VersionError` is `"newer"`. The store closes on `versionchange` and calls `onlost`.

- [x] **Step 1: Write the failing e2e tests** (`settings.spec.ts`, in Chromium, Firefox and WebKit; if an engine can't use IndexedDB on `file:`, report it with evidence):
  - mode, language, view, "Align by weekday", calendar weeks and half-day times each survive a reload;
  - the stored language and mode are in place when the app's first content shows: the `lang` attribute and the computed color scheme, checked before any interaction;
  - two pages of one context: a mode change shows in the other page at once, a view change doesn't, and both last choices are there after a reload;
  - a stored value that is invalid, and one from a newer schema, give the default, and the newer record is unchanged after the user changes that setting;
  - `indexedDB` missing, throwing at `open`, and never answering: the app starts and works, with `expectNoPageProblems`;
  - `indexedDB.open("urlaubsplaner", 99)` before the app starts: the app starts without storage;
  - a second page that upgrades the database to a higher version: the first page goes on working.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** `main.ts` waits for the read at most 300 ms, then mounts. `sources.ics.halvesHint` becomes "Termine mit Uhrzeit werden danach als ganzer oder halber Tag vorgeschlagen. Die App merkt sich die Zeiten auf diesem Gerät." / "Events with a time are suggested as a full or half day by these. The app remembers the times on this device."
- [x] **Step 4: Docs.** The pages above say what is stored and where, and that plans stay in their files.
- [x] **Step 5: Run the tests, `npm run check`, and `settings.spec.ts`, `calendar-sources.spec.ts`, `toolbar.spec.ts` and `new.spec.ts` in Chromium, Firefox and WebKit, then commit.** Subject: "Remember the display and half-day settings on this device".
