<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Reading a Calendar File Back Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Urlaub aus anderem Plan…" takes a calendar file that restlos wrote and gives exactly the spans the plan charged; any other calendar file is sent to "Aus iCal-Datei…", and that page says when a file is an own export.

**Architecture:** A reader beside the iCal reader takes the `X-RESTLOS` properties of a parsed file and gives what `importOtherPlan` gives. The worker's read of another plan decides by the text which reader applies. The pages get one notice and one refusal more.

**Tech Stack:** TypeScript, Svelte 5 (runes), `ical.js` (in the worker), Vitest, fast-check, Playwright 1.59.1.

**Spec:** `docs/superpowers/specs/2026-11-25-exports-design.md` (call 12, "Plan 1 result") and `docs/superpowers/specs/2026-11-25-exports-ux-check.md` (Q10, H4, H5, M12, the texts `sources.other.*Ics` and `sources.ics.ownExport`); `docs/SPEC.md`, "Multiple calendar sources (iCal)"; issues 0010 (iCal import and export of calendar sources) and 0006 (other-plan sources include mandatory leave).

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `ics-read-back`, made from `wp-exports`. Don't switch branches, and don't create branches or worktrees.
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

- **First, issue 0099** (the iCal import page and another tab's half-day times): Task 2 starts with its own commit that fixes it, since it changes the same page.
- **`X-WR-CALNAME` comes back unescaped** from the iCal reader, for the import page too.
- **Which file it is** is decided by the text: one that parses as a calendar and holds `X-RESTLOS-PLAN` at the level of exactly one calendar is an own export; another calendar is refused with `notOwnIcs`; anything else goes to the plan file's reader as today. The file's name and type decide nothing.
- **Limits:** `LIMITS.icsBytes` and `icsEvents` before anything is read, at most 2000 spans (`limitExceeded`, `entriesPerSource`, as for a plan file). The read window and the half-day times don't matter.
- **The plan's reference:** `id` from `X-RESTLOS-PLAN` (unescaped TEXT, then `JSON.parse` to a non-empty string within the file format's limit of an id), `revision` from `X-RESTLOS-REVISION` (a whole number from 0), `name` from `X-WR-CALNAME` unescaped and made safe, else "Urlaub"/"Leave" in the language of the page. Any of `id`, `revision` or `X-RESTLOS-PERIOD` missing or malformed: refused with `brokenOwnIcs`.
- **An event counts** when it has spans, isn't cancelled, has no `RRULE`, `RDATE`, `EXDATE` or `RECURRENCE-ID`, and its spans are well-formed, sorted, without overlap on a date and inside the event: an all-day event (one or several days) must hold every span's date, with the first on its first day and the last on its last; a timed event needs its start within one day of its spans' date, in UTC. Every other event with spans isn't taken and counts as changed. Events without spans (holidays) don't count.
- **The same event twice** (equal spans, as when a calendar imported the file twice) counts once and isn't counted as changed; events whose different spans overlap on one date are all counted as changed, so no day is charged by a guess. The design's "repeated" event is read as the latter: a copy with equal spans changes nothing.
- **`brokenOwnIcs`** has the text de "„{file}“ ist ein Urlaubsexport von restlos, aber die Angaben zu seinem Plan fehlen oder sind beschädigt. Exportiere ihn neu." en "“{file}” is a leave export from restlos, but the details of its plan are missing or damaged. Export it again."; the other texts are the check's (`sources.other.notOwnIcs`, `sources.other.changedIcs`, `sources.ics.ownExport`).
- **`selfImport`** as for a plan file; `outdatedCopyOfCurrent` can't be known; `olderRevision` is compared as today.
- **"Aus iCal-Datei…"** reads an own export as any calendar and shows the notice; nothing is preselected.

## Review Focus

- **The round trip** through `writeIcs` and back equals `importOtherPlan` for random plans, each option, half-day time and zone (property test, Task 1).
- **What calendar programs do to a file:** properties reordered, folded differently, LF, a `VTIMEZONE` added, times rewritten with `TZID`, `X-` properties dropped on some events, duplicated events, changed titles, a moved event, a shortened run, a cancelled or repeated event, another `PRODID`, two calendars in one file (Task 1).
- **Hostile files:** deep or huge text, thousands of spans, spans with dates outside 1583 to 9999, weights like `1/0`, ids of 1 MB, control characters, `X-RESTLOS-SPAN` parameters (Task 1).
- **The wrong person:** a partner's export through "Urlaub aus anderem Plan…" shows the page's sentence on the own leave; through "Aus iCal-Datei…" it can be added as "Nur anzeigen" (Task 2).
- **Two plans that meet:** 2027 (January 2027 to January 2028) and 2028 with the closure over New Year: 3 and 4 January 2028 are charged only in 2027, by `.ics` as by plan file (Task 2).

---

### Task 1: The reader

**Files:**
- Create: `src/import/ical/own.ts`, `tests/import/ical/own.test.ts`
- Modify: `src/engine/file/other-plan.ts` (the shape both readers give), `src/ui/worker/session.ts`, `protocol.ts`, `client.ts`, `src/import/ical/read.ts` (`X-WR-CALNAME` unescaped, for the import page too), their tests, `tests/perf/scenarios.ts`, issue 0073 (perf baselines for the edit scenarios)
- Docs: `calendar-file.md` ("Reading back"), `file-format.md` ("Plan references", "Import"), `ical-import.md`, `architecture.md`, `security.md`, `test-strategy.md`

**Interfaces:**
- **Produces:** `readOwnIcs(text: string, current: { id; revision }, previous?): OwnIcsImport | "other" | "notIcs"`, with `OwnIcsImport` as `OtherPlanImport` plus `changed: number`; `OtherPlanRefusal` gains `notOwnIcs` and `brokenOwnIcs`; the worker's `otherPlanRead` answers with `changed` when above 0; `icsRead` answers `own: true` for an own export.
- [x] **Step 1: Write the failing tests:** every decision above and the first three lines of Review Focus.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests and `npm run check`, then commit.** Subject: "Read a calendar file of restlos as leave from another plan".

### Task 2: The pages

**Files:**
- Modify: `src/ui/plan/sources/other-page.svelte.ts`, `OtherPlanPage.svelte`, `ics-page.svelte.ts`, `IcsPage.svelte`, `sources.svelte.ts` (what the file picker takes), `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `e2e/calendar-sources.spec.ts`, `e2e/ics-export.spec.ts`, `e2e/a11y.spec.ts`, unit tests
- Docs: `calendar-sources.md`, `new-plan.md` if New's calendar step reaches it, `accessibility.md`; the spec's table row and status line; issue 0010 (its criteria)

**What it does:** the picker of "Urlaub aus anderem Plan…" also takes `.ics`; the refusals `notOwnIcs` (with the way to "Aus iCal-Datei…") and `brokenOwnIcs`; the notice of changed events; the notice on "Aus iCal-Datei…"; the preset name as today.
- [x] **Step 1: Write the failing tests** (unit for each state; e2e in the three engines: export, then read back into next year's plan; the two plans that meet; an edited file; another calendar; an own export on "Aus iCal-Datei…"; replace by a newer and an older file; axe).
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check` and `calendar-sources.spec.ts`, `ics-export.spec.ts`, `new.spec.ts`, `new-next.spec.ts`, `a11y.spec.ts` in the three engines, then commit.** Subject: "Take a calendar file of restlos in Urlaub aus anderem Plan".
