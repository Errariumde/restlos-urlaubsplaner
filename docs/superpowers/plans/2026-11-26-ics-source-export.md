<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar Source Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A calendar source of a plan can be exported as `.ics` from its row in the Kalenderquellen dialog, and "Aus iCal-Datei…" reads such a file back as it was exported.

**Architecture:** The engine turns a source's entries into source events: a plain repeat that iCal can say as one all-day `RRULE`, everything else as dates of chosen months. The writer gets a third kind of event with its own key and its own properties. A page of the Kalenderquellen dialog shows the choices and downloads the file; the import page offers "Wie exportiert" for groups whose events carry the share.

**Tech Stack:** TypeScript, Svelte 5 (runes), `ical.js` (in the worker), Vitest, fast-check, Playwright 1.59.1, WebCrypto.

**Spec:** `docs/superpowers/specs/2026-11-25-exports-design.md` (call 13, "Scope per plan" 4, the Plan results) and `docs/superpowers/specs/2026-11-25-exports-ux-check.md` (the "Sources" paragraph below the table, the key form of a source's event, the texts `sources.export*` and `sources.ics.exportedExtent`); `docs/SPEC.md`, "Multiple calendar sources (iCal)" and ".ics export (RFC 5545)"; issue 0010 (iCal import and export of calendar sources), its criteria "Repeats" and "Export".

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `ics-source-export`, made from `wp-exports`. Don't switch branches, and don't create branches or worktrees.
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

- **First, what the read-back left** (Task 1 starts with its own commit): a time with a `TZID` that `Intl` doesn't know, and a floating time, keep one day either way also when the file names its zone (Outlook writes Windows zone names such as `Pacific Standard Time`); `calendar-file.md`, "The text", says that a changed copy with the same spans as a taken event isn't counted. Task 2 adds to the zone's hint in the plan's dialog and on the source's page that the file names the zone, and the sentence of `sources.other.notOwnIcs` names the way its button now takes (`Als iCal-Datei hinzufügen…`).
- **What a source's file holds:** every entry of the source in the chosen months, with the source's name as `X-WR-CALNAME` and each entry's own name (or the source's) as `SUMMARY`; no `X-RESTLOS-PLAN`, `-REVISION` or `-PERIOD`, so "Urlaub aus anderem Plan…" refuses it as another calendar. `X-RESTLOS-SOURCE` with the source's type at the calendar's level, and `X-RESTLOS-ZONE` as in a plan's file when an event has a time.
- **Per event:** `X-RESTLOS-TAKE` (the share the type stores, the free share for `holiday`; absent for `paidClosure` and `info`), `X-RESTLOS-PART` when the entry has one, `X-RESTLOS-TYPE` with the source's type, as a plan's file already writes `holiday` on its holiday events. All-day for a whole day, else timed at the half-day times in the chosen zone, as the leave events are.
- **Repeats** (whole days only):
  - A `fixed` match (not 29 February) becomes one all-day event with `FREQ=YEARLY`. It starts in `validFrom`, or in the period's first year when that is missing, so the series comes back with that first year. `UNTIL` is its date in `validUntil`; there is none without `validUntil`.
  - A `range` whose `from` and `to` are both `fixed`, with `weekdays`, becomes one all-day event with `FREQ=WEEKLY;BYDAY=…` per year. `UNTIL` is the range's last day that year, and a range over New Year runs into the next year. There is a series for each year whose range meets the chosen months, within `validFrom` and `validUntil`.
  - `except` gives `EXDATE` (dates) on the series it falls in.
- **Single events:** every other entry, every partial one, and every repeat iCal can't express become single events for the chosen months. The months are preset to the plan's period, within the reader's window limits.
- **Keys:** `["restlos-ics-1", planId, "source", sourceId, DTSTART text, DTEND text, RRULE or null, EXDATE list, take, part]`, written once per file.
- **"Wie exportiert ({share})"** is a fourth value of the import page's extent select when the calendar holds `X-RESTLOS-SOURCE` and every event of a group carries `X-RESTLOS-TAKE` (never `X-RESTLOS-TYPE` alone: a plan's holidays carry `X-RESTLOS-TYPE:holiday`) (and the same `PART`), and stands first; with different shares it reads "Wie exportiert (verschieden)" and takes each event's own; the meaning stays unselected.
- **A source of leave from another plan** has no export: its row shows `sources.export.otherPlan` instead of the button.
- **The page** is a page of the Kalenderquellen dialog like the import page: heading, the months (with `sources.export.months`), the half-day times and the zone when an event has a time, the preview (`sources.export.preview`), "Exportieren"; the same press rules as the plan's dialog (one file per press, the newest answer).

## Review Focus

- **The round trip:** a source exported and read back with "Wie exportiert" gives its entries for the months, for each type, share, part and repeat; RRULE expanded by `ical.js` equals the engine's matches, also across leap years and the period's ends (Task 1).
- **Calendars that change a source's file:** RRULE rewritten with `COUNT`, `EXDATE` with times, `X-` properties dropped, one occurrence moved (`RECURRENCE-ID`) (Task 1).
- **A source with thousands of entries,** a range over 36 months, overlapping entries, entries outside the period (Task 1).
- **Names:** hostile entry and source names, an entry without a name, both languages (Tasks 1 and 2).
- **The page among the dialog's pages:** back, Escape, a double press, an export while a source changes, keyboard only, 375 px, axe (Task 2).

---

### Task 1: The source's events and their text

**Files:**
- Create: `src/engine/export/source-events.ts`, `tests/engine/export/source-events.test.ts`
- Modify: `src/export/ics/place.ts`, `write.ts` (a third kind, exhaustive branches, optional plan lines), `src/import/ical/read.ts` (`X-RESTLOS-TAKE`, `-PART`, `-TYPE` in the groups), `src/ui/worker/session.ts`, `protocol.ts`, `client.ts`, their tests, `tests/perf/scenarios.ts`, issue 0073 (perf baselines for the edit scenarios)
- Docs: `calendar-file.md` (a source's file), `ical-import.md`, `architecture.md`

**Interfaces:**
- **Produces:** `sourceEvents(source, period, months): { events: SourceEvent[] }`; `Engine.sourceIcsEvents(sourceId, months, halves, zone): Promise<IcsSourceExport>`; the import's groups gain `exported?: { take?: Units | "mixed"; part?: Part }`.
- [x] **Step 1: Write the failing tests:** every decision above but the page, and the first three lines of Review Focus.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests and `npm run check`, then commit.** Subject: "Write a calendar source as a calendar file".

### Task 2: The page and "Wie exportiert"

**Files:**
- Create: `src/ui/plan/sources/export-page.svelte.ts`, `ExportPage.svelte`, `tests/ui-dom/plan/sources/export-page.test.ts`
- Modify: `SourcesDialog.svelte`, `sources.svelte.ts`, the row's actions, `ics-page.svelte.ts`, `IcsPage.svelte`, `src/ui/export/` where the plan's dialog shares its press and its file, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `e2e/calendar-sources.spec.ts`, `e2e/a11y.spec.ts`
- Docs: `calendar-sources.md`, `accessibility.md`; the spec's rows and status lines; issue 0010 (its criteria), issue 0097 (manual checks of the calendar file: a source's file in the calendar programs)

- [x] **Step 1: Write the failing tests** (unit for each state; e2e in the three engines: export a source of each type, read it back with "Wie exportiert" into another plan; a repeat; a partial entry; the row of leave from another plan; the double press; axe).
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests, `npm run check` and `calendar-sources.spec.ts`, `ics-export.spec.ts`, `a11y.spec.ts`, `gallery.spec.ts` in the three engines, then commit.** Subject: "Export a calendar source from the Kalenderquellen dialog".
