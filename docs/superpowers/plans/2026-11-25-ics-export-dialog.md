<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar File Dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Als Kalenderdatei exportieren…" in the Datei and Mehr menus opens a dialog that shows what the file will hold and downloads it.

**Architecture:** The worker computes and places the events for the dialog's choices. The page gives them titles and ids (a hash of their keys through WebCrypto) and lets the writer make the text. The dialog's state is a class of its own, tested without a DOM.

**Tech Stack:** Svelte 5 (runes), TypeScript, Vitest, Playwright 1.59.1 (Chromium, Firefox, WebKit), WebCrypto.

**Spec:** `docs/superpowers/specs/2026-11-25-exports-design.md` (calls 4 to 6 and 8 to 11, 18 to 20) and `docs/superpowers/specs/2026-11-25-exports-ux-check.md` (Q1 to Q9, M1, M2, M10, M11, the dialog's elements, the texts); `docs/SPEC.md`, ".ics export (RFC 5545)"; issue 0010 (iCal import and export of calendar sources).

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `ics-export-dialog`, made from `wp-exports`. Don't switch branches, and don't create branches or worktrees.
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

- **The worker answers `icsEvents`** with the placed events, the left-out count and the plan's id, revision and period; it changes nothing and drops no preview. A late answer to older choices is dropped.
- **Ids** are made at the press, one hash per event, all before the text; without `crypto.subtle` random ones of the same form from `crypto.getRandomValues`, for this export only.
- **The time stamp** is taken at the press.
- **Titles:** the field's text for leave, with share and place for a partial event in one ICU message; a holiday's name as the app shows it.
- **The title field** takes at most as many code points that the longest composed title of the file fits into 100; validated on `safeText(title)`, which must not be empty. Neither title nor calendar name is ever preset from the contract, the plan's or a source's name.
- **`uidFromHex`** moves to a file that imports nothing (or a lint rule keeps the page from the writer's zone module); the time stamp comes from one exported helper beside `utcStamp`; number, first, last and sample come from `placeEvents`' result.
- **The reasons of the `UID`** (why a hash of the plan's id and the event, not the contract ID) move from issue 0010 to an explanation page.
- **The perf scenario `icsWrite:longRun`** is made to grow (growth 1.37 today), and a scenario covers the worker's request.
- **Nothing is stored** but the half-day times. The other choices live while the plan is on screen: another plan, New, Close and a reload reset them; a Save as keeps them.
- **Zone:** shown only when an event has a time; the browser's zone first, the same list as the import's.
- **The example** and a plan never saved: a line that their events get other ids once the plan is saved.
- **The button "Exportieren"** is never disabled. Pressed with an invalid title or time it moves the focus there; with no event to the preview.
- **The half-day times' text** in the settings ("Gelten für den nächsten iCal-Import") names the export too.

## Review Focus

- **What the preview says equals the file:** number, first and last day, sample, left out, for each choice, also right after a change of a choice and with a slow worker.
- **A press while the worker answers, a double press, held Enter,** a change of a choice between press and download: one file, of one state of the choices.
- **Titles with hostile text,** an empty one, one of 100 code points and more, an English UI on a German plan, a switch of the language while the dialog is open.
- **No WebCrypto** (patched away, and a digest that rejects): the text, the random ids, two exports that differ only in them.
- **A phone's width, 200 % text,** keyboard alone, screen reader: labels, hints, errors, the live line after each export.

---

### Task 1: The worker and the ids

**Files:**
- Modify: `src/ui/worker/protocol.ts`, `session.ts`, `client.ts`, `src/ui/files/writing.ts` (`download` takes the type; its callers), their tests
- Create: `src/ui/export/ids.ts`, `src/ui/export/ics-file.ts` (titles, name, file name, text), `tests/ui/export/ids.test.ts`, `tests/ui/export/ics-file.test.ts`
- Docs: `architecture.md` ("Worker", "outputs"), `calendar-file.md` (ids without WebCrypto, names), `file-operations.md` (downloads' types)

**Interfaces:**
- **Consumes:** `icsEvents`, `placeEvents`, `writeIcs`, `uidFromHex`, `safeText`, `safeBase`.
- **Produces:**
  - `Engine.icsEvents(options: IcsEventOptions, halves: IcsHalves, zone: string): Promise<IcsExport>` with `IcsExport { readonly plan: IcsPlan; readonly placed: readonly PlacedEvent[]; readonly leftOut: number; readonly unsaved: boolean }`; a request that only reads.
  - `ids.ts`: `uidsOf(keys: readonly string[], crypto: …): Promise<{ readonly uids: readonly string[]; readonly fixed: boolean }>`.
  - `ics-file.ts`: `titleOf(event, base, i18n)`, `calendarName`, `icsFileName(title, period)`, `makeIcs(...)`.
  - `download(scope, text, name, type)`.
- [x] **Step 1: Write the failing tests:** the request in each state of a plan, after edits, for the example; a read that raises no staleness; hashes against vectors; a missing or rejecting `subtle`; titles in both languages for each place; names with every hostile character; the types of the existing downloads unchanged.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check` and the e2e specs that download (`save.spec.ts`, `settings-dialog.spec.ts`, `restore.spec.ts`) in the three engines, then commit.** Subject: "Give the page the events of a calendar file and their ids".

### Task 2: The dialog

**Files:**
- Create: `src/ui/export/commands.svelte.ts`, `src/ui/export/ics-dialog.svelte.ts`, `src/ui/export/IcsDialog.svelte`, `tests/ui-dom/export/ics-dialog.test.ts`, `e2e/ics-export.spec.ts`
- Modify: `src/ui/screens/Toolbar.svelte`, `src/ui/App.svelte` or where the dialogs stand, `src/ui/half-days/HalfDayTimes.svelte` only if it needs another hint, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `e2e/a11y.spec.ts`, `e2e/toolbar.spec.ts`, `e2e/settings-dialog.spec.ts`, the gallery's menu section only if its content is listed there
- Docs: `calendar-file.md` ("The dialog"), `controls.md` (menus), `settings.md` (half-day times), `accessibility.md`, `security.md`, `keyboard-shortcuts.md` (none added), `glossary.md`; the spec's section with its status line; issue 0010 (its criteria that this meets); a new issue in `status: waiting` for a person's checks (imports into Google, Outlook, Apple, Thunderbird and Nextcloud, whether the `X-RESTLOS` properties survive, Orca, a phone)

**What it does:** the check's elements, texts, focus and live line, with the design's changes.
- [x] **Step 1: Write the failing tests** (unit on the dialog's state for each line of the check's "Kalenderdatei" and of Review Focus; e2e in the three engines: the menus at 1280 and 375 px, each choice with the file's content read back from the download, errors and focus, the language switch, no WebCrypto, the example, a plan never saved, over 1 MB, axe).
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check` and `ics-export.spec.ts`, `toolbar.spec.ts`, `settings-dialog.spec.ts`, `calendar-sources.spec.ts`, `a11y.spec.ts`, `screen-reader.spec.ts` and `gallery.spec.ts` in the three engines, then commit.** Subject: "Export a plan's leave as a calendar file".
