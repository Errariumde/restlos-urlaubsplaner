<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar file events Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From a computed plan, the events of its calendar file and the file's text, with ids that are unique and stable, and everything restlos needs to read its own file back. No worker request and no UI.

**Architecture:** The engine turns the charged spans of a computed plan into events on day numbers and day positions. A module of its own, outside the engine, places them on clock times and UTC, makes the keys of the ids and writes the text. The caller gives the titles, the ids and the time stamp.

**Tech Stack:** TypeScript, Vitest, fast-check, `ical.js` (tests only here).

**Spec:** `docs/superpowers/specs/2026-11-25-exports-design.md` (calls 1 to 9, 18 to 20) and `docs/superpowers/specs/2026-11-25-exports-ux-check.md` (the table of events); `docs/SPEC.md`, ".ics export (RFC 5545)"; issue 0010 (iCal import and export of calendar sources).

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `ics-events`, made from `wp-exports`. Don't switch branches, and don't create branches or worktrees.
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

- **One event per run of adjacent charged spans of a day,** whatever their kinds: both kinds have the same title, so two events beside each other would say less. The spans keep their kinds. This differs from the check's "adjacent spans of two kinds are two events"; its row "½ start own + ½ end mandatory" becomes one all-day event with two spans.
- **All-day:** a run that equals the day's whole work (`required.value` at the start of the day, or at its end when `required.freePart` is `"start"`), in one or several spans.
- **Runs of days** (the option "Zusammenhängende Tage als ein Termin") join all-day leave days of the period and the days between them whose `required.value` is 0. Any other day ends the run. An event of a run lies from its first to its last leave day.
- **Left out** is the number of own leave entries of the plan whose day lies outside the period or has cost 0.
- **Holidays:** `facts.holidays` of the period's days, one all-day event per holiday with its `ruleId`, `nameKey` and `substitute`.
- **Positions to minutes** as call 3; the minutes are whole, an event has at least one.
- **The ids' keys** are made where the times are UTC, since `DTSTART` and `DTEND` are part of them.
- **The plan's `id`** is written as the ASCII JSON string of it (`JSON.stringify`, non-ASCII as `\uXXXX`), then escaped as TEXT: an id may hold any character, and it has to come back exactly.
- **Titles and the calendar's name** come from the caller, already in its language; the writer makes them safe (call 20).

## Review Focus

- **The round trip:** for random plans (weeks, rules, sources of every type, overrides, leave down to 1/32, periods up to 36 months) the spans of the events equal `importOtherPlan`'s entries, with and without each option (property test in Task 1 on the events, in Task 2 on the parsed text).
- **Days outside the ordinary:** a part-time Friday with work at the day's end, a day with required work of 1/480, mandatory leave on free time, another plan's leave in the middle of the work, the first and last day of the period, a run over New Year and over a holiday on a Saturday (Task 1).
- **Clocks:** unequal halves, a half of one minute, the nights of the clock changes in a zone, a zone with a half-hour offset and one 14 hours away: `DTEND` is after `DTSTART`, and the local day is the span's date (Task 2).
- **Hostile text:** titles and holiday names with CR, LF, NUL, bidi controls, lone surrogates, `;`, `,`, `\`, `=cmd`, 10,000 characters; a plan id with each of them: no line that the writer didn't make, no line over 75 octets, the id comes back exactly (Task 2).
- **Ids:** unique in a file; the same for the same plan and choices; unchanged by title and language; changed by a moved day, another share, other half-day times of a timed event, another plan id (Task 2, with vectors).

---

### Task 1: The events

**Files:**
- Create: `src/engine/export/ics-events.ts`, `tests/engine/export/ics-events.test.ts`
- Modify: `tests/perf/scenarios.ts` (a scenario `icsEvents:limitsPlan` without a baseline), `issues/0073-perf-baselines-for-the-edit-scenarios.md`
- Docs: `docs/dev/en/reference/calendar-file.md` (new: what a calendar file of leave holds), `architecture.md` (the module), `glossary.md` ("Kalenderdatei"), links from the pages that list reference pages

**Interfaces:**
- **Consumes:** `PlanResult`, `DayResult`, `ChargedSpan`, `PlanFile["plan"]["days"]`.
- **Produces:**
  - `interface EventSpan { readonly date: DayNumber; readonly from: Units; readonly to: Units; readonly kind: "leave" | "mandatory" }`
  - `type EventPlace = "morning" | "afternoon" | "start" | "end" | "middle"`
  - `interface LeaveEvent { readonly kind: "leave"; readonly first: DayNumber; readonly last: DayNumber; readonly position?: { readonly from: Units; readonly to: Units }; readonly share?: Units; readonly place?: EventPlace; readonly spans: readonly EventSpan[] }`: `position` is absent for an all-day event; `share` and `place` are present for a partial one only. With `timed`, an all-day leave day gets the `position` of its run and no `share`.
  - `interface HolidayEvent { readonly kind: "holiday"; readonly first: DayNumber; readonly last: DayNumber; readonly ruleId: string; readonly nameKey: string; readonly substitute: boolean }`
  - `interface IcsEventOptions { readonly timed: boolean; readonly stretches: boolean; readonly holidays: boolean }`; `stretches` is ignored with `timed`.
  - `icsEvents(result: PlanResult, leave: readonly { readonly day: DayNumber }[], options: IcsEventOptions): { readonly events: readonly (LeaveEvent | HolidayEvent)[]; readonly leftOut: number }`, sorted by first day, leave before holidays, then position.
- [x] **Step 1: Write the failing tests:** each row of the check's table (with the two changes above); the options alone and together; `place` at and around ½; the days of Review Focus; `leftOut`; holidays with a substitute and two on one day; the property test against `importOtherPlan` (with a serialised plan file); input isn't changed.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.** Linear in the days; no `Date`, no Intl.
- [x] **Step 4: Docs; run the tests and `npm run check`, then commit.** Subject: "Turn a plan's charged leave into the events of a calendar file".

### Task 2: The text

**Files:**
- Create: `src/export/ics/text.ts` (safe text, escape, fold), `src/export/ics/clock.ts` (positions to minutes, minutes to UTC), `src/export/ics/write.ts`, `tests/export/ics/text.test.ts`, `tests/export/ics/clock.test.ts`, `tests/export/ics/write.test.ts`
- Modify: `eslint.config.*` if it names the folders (what may import what), `docs/dev/en/reference/architecture.md`, `tsconfig*.json` if needed, `src/import/ical/zone.ts` only to share `utcFromWall` (moved, not copied, if the folder rules ask for it)
- Docs: `calendar-file.md` (format, times, ids, text safety), `security.md` (the spec's row ".ics export"), `test-strategy.md`; the spec's ".ics export" section: the parts that are built, with its status line; issue 0010's draft of the `UID` form

**Interfaces:**
- **Consumes:** Task 1; `IcsHalves`; `utcFromWall(day, minute, zone)`.
- **Produces:**
  - `text.ts`: `safeText(text: string): string` (well-formed, no `\p{Cc}` but line breaks and tabs as one space, no `\p{Bidi_Control}`, trimmed, at most 100 code points), `escapeText(text: string): string`, `foldLine(line: string): string` (75 octets, CRLF and a space, never inside a code point).
  - `clock.ts`: `minutesOf(from: Units, to: Units, halves: IcsHalves): IcsTimes`; `utcStamp(day: DayNumber, minute: number, zone: string): string` (`20270510T060000Z`), and the pair of one event with the end after the start.
  - `write.ts`: `interface IcsPlan { readonly id: string; readonly revision: number; readonly period: PlanPeriod }`; `placeEvents(plan: IcsPlan, events, halves: IcsHalves, zone: string): readonly PlacedEvent[]` with `PlacedEvent { readonly event: LeaveEvent | HolidayEvent; readonly start: string; readonly end: string; readonly key: string }`, exact copies once; `writeIcs(input: { readonly plan: IcsPlan; readonly name: string; readonly stamp: string; readonly events: readonly { readonly placed: PlacedEvent; readonly title: string; readonly uid: string }[] }): string`; `uidFromHex(hex: string): string` (the first 32 digits as 8-4-4-4-12).
- [x] **Step 1: Write the failing tests:** every line of Review Focus for this task; a whole file against a fixture (CRLF, order of properties, `X-WR-CALNAME`, `METHOD:PUBLISH`, `TRANSP`, the busy status only for leave, spans, the calendar's own properties); folding with "½" at every position around the limit; parse with `ical.js` and compare dates, titles and spans for random plans; vectors of keys and of the SHA-256 ids (Node's `crypto.subtle`); the reader `readIcs` on the text: all leave events are read, none skipped, and each halves' suggestion is right for ½.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Docs; run the tests and `npm run check`, then commit.** Subject: "Write the calendar file of a plan's leave".
