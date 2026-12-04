<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar sources: the iCal reader and the source builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The worker reads an `.ics` file into groups of events, suggests a full or half day for each from the half-day times, and adds the groups the user picked as one calendar source through the edit model.

**Architecture:**
- **The reader.** `src/import/ical/` runs in the worker, outside the engine, and is the only place that imports `ical.js`. It turns a file into the engine-side shapes in `src/engine/file/ics.ts`: groups of spans and repeats as day numbers and day matches.
- **The builder.** `sourceFromIcs` in `src/engine/file/` builds a `FileSource` from those groups and the user's choices.
- **The worker.** New requests read the file and add the source with a `sourceAdd` edit, so the limits and the undo history are the edit model's.
- **No UI in this plan.** The Kalenderquellen dialog is the next plan.

**Tech Stack:** TypeScript, `ical.js` 2.2.1 (approved in `docs/dev/en/reference/dependencies.md`), Vitest, fast-check, Intl for time zones, the Cachegrind perf gate.

**Spec:** `docs/superpowers/specs/2026-11-22-calendar-sources-design.md`, which this plan argues from:
- calls 6, 7 and 9;
- "Amendment: half-day times";
- "Plan 1 result", its note that the iCal plan stores an added source as the reader read it back.

The rules also come from `docs/SPEC.md`, "Multiple calendar sources (iCal)", and issue 0010 (iCal import and export of calendar sources).

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `calendar-sources-ical`, made from `wp-calendar-sources`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort; Task 1 runs on Sonnet. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file is `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, and **never `node scripts/…`, not even for a read-only check**.
  - Never `git stash`, `git reset` or `git checkout -- <file>`.
  - Run the full check as `nice -n 19 npm run check`. It must pass before every commit.
- **Packages:**
  - Task 2 installs exactly `ical.js@2.2.1`, following `docs/dev/en/howto/dependency-update.md`.
  - No other package is added, removed or updated.
  - `.npmrc` stays unchanged.
- **Commits:**
  - Commit on the branch only. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call, then, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`.
- **Engine:**
  - The engine uses integer day numbers, never `Date`.
  - The engine never imports `src/import/`.
  - Code that processes input of variable size gets a perf scenario in `tests/perf/scenarios.ts` in the same commit.
  - Never write perf baselines.
- **The reader:** `src/import/ical/` may use `Date` and `Intl` for time zones, and only there. It imports `ical.js`, the engine's types, `src/engine/days.ts`, `src/engine/weight.ts` and `src/engine/file/limits.ts`, and nothing from `src/ui/`.
- **Security:**
  - The reader treats every file as hostile: it must never throw, never loop without bound and never allocate beyond the limits.
  - Size limits are checked before parsing.
  - No network access, no `eval`.
- **Limits** go in `LIMITS` (`src/engine/file/limits.ts`): `icsBytes: 5_242_880` (5 MB) and `icsEvents: 10_000`. No limit number is written twice.
- **Docs:**
  - A feature commit updates the reference pages its task names. Normative statements go to reference pages and reasons to explanation pages.
  - When a task implements a part of `docs/SPEC.md`, it moves that part into reference in the same commit, following `docs/dev/en/howto/docs.md`. Nothing outside `issues/` cites `docs/SPEC.md`.
- **REUSE:** every new file gets the SPDX header of its kind. `.ics` fixtures, which can't hold a comment, get a `REUSE.toml` entry (EUPL-1.2).
- **Repository text stands on its own:** no pointers to chats, reviews or `docs/superpowers/`. An issue number always carries a short description.

## Decisions this plan makes

Each one can be undone and keeps to the design.

- **Engine-side shapes.** The shapes the reader produces live in the engine, in `src/engine/file/ics.ts`, so that `sourceFromIcs` builds from engine types. The reader imports them; the engine never imports the reader.
- **The read window.** Single events and occurrences are kept only when they touch the read window, which is `from`–`to` (default: the plan period with 60 days on either side). Those outside it are skipped as `outsideWindow`, counted per group name rather than listed one by one. A Google export with years of history then stays within the limits.
- **Simple repeats** become a match:
  - **Yearly:** an `RRULE` with `FREQ=YEARLY` and `INTERVAL` 1, no `BY…` parts other than a `BYMONTH`/`BYMONTHDAY` equal to `DTSTART`'s, with or without `UNTIL`/`COUNT`. It becomes a `fixed` match; a multi-day event becomes a `range` from that `fixed` date with `days`. `validFrom` is the first occurrence's year, and `validUntil` the last one's when the repeat ends. 29 February gets `nonLeap: "drop"`.
  - **Weekly:** an `RRULE` with `FREQ=WEEKLY` and `INTERVAL` 1 on one-day events, `BYDAY` with plain weekdays or absent, and `UNTIL` or `COUNT`. It becomes one `range` entry per calendar year it touches, from its first to its last occurrence in that year, with `weekdays`, and `validFrom` and `validUntil` both that year.
  - **Exceptions:** `EXDATE` becomes `except`. A repeat with more than `LIMITS.exceptPerEntry` exceptions is expanded instead.
  - **Expanded:** everything else is expanded for the read window and marks its group `expanded`. That covers other frequencies, intervals, ordinals, `RDATE`, `RECURRENCE-ID` overrides and unbounded weekly repeats. The expansion stops at the window's end. The total of kept spans is at most `LIMITS.sourceDays`; beyond that the read is refused with `tooManyEvents`.
- **Suggestions.**
  - All-day events suggest `full`.
  - A timed event on one day suggests:
    - `start` when it ends by the morning's end;
    - `end` when it starts at the afternoon's start or later;
    - `full` when it starts by the morning's start and ends at the afternoon's end or later;
    - nothing otherwise.
  - A timed event over several days suggests nothing.
  - A group suggests the extent all its events share, and nothing when they differ or one has none.
- **Time zones.**
  - A `DATE-TIME` with `Z`, or with a `TZID` that the file's `VTIMEZONE` defines, is an instant: `ical.js` turns it into UTC.
  - A `TZID` without a `VTIMEZONE` that `Intl` knows is resolved with `Intl`.
  - Any other `TZID`, and a floating time, is the wall clock in the import's zone.
  - The instant's day and minute in the import's zone come from `Intl.DateTimeFormat(…, { timeZone })`.
- **Skipped components and events:**
  - `VTODO` and `VJOURNAL` are skipped as `todo` and `journal`.
  - An event without `DTSTART` is skipped as `noDate`.
  - An event with `STATUS:CANCELLED` is skipped as `cancelled`.
  - An event whose end lies before its start is skipped as `badDate`.
  - An event outside the years 1583 to 9999 is skipped as `outOfRange`.
  - An event longer than 366 days (`MAX_RANGE_DAYS`) is skipped as `tooLong`.
  - Skips are grouped by reason and name, each with a count.
- **The source's entries.**
  - A one-day span is a `date` entry.
  - A multi-day span is one `range` entry from a `once` date with `days`, if `docs/dev/en/reference/day-rules-format.md` and the reader accept that in a source entry. Otherwise it is one `date` entry per day.
  - Every entry is named after its group, unless the group's name is empty.
  - The extent maps by type:
    - **`holiday`:** `full` → `required: 0`; `start` → `required: 240, part: "start"`; `end` → `required: 240, part: "end"`.
    - **`mandatory` and `needed`:** `full` → `take: 480`; `start` → `take: 240, part: "start"`; `end` → `take: 240, part: "end"`.
    - **`info` and `paidClosure`:** no weight.

    Check the `part` of a `holiday` entry against `file-format.md` "Calendar sources". There it says where the free time lies.
- **One place for the limits.** `sourceFromIcs` checks no limit. The source goes through `applyEdit`'s `sourceAdd`, which checks the entries, the `except` dates, the source days and the source as the reader would, and gives the id a free name.
- **The kept read.** The worker keeps the text and the result of the last `icsRead`. A later `icsRead` can then re-read with new options without the text, and `icsAdd` builds from it. Another `icsRead` with text, an open, a `create` or a close drops it.

## Review Focus

1. **A calendar export with years of history** (Google keeps everything). Events outside the read window are skipped as `outsideWindow`, counted per name, and the read stays within the limits (Task 2).
2. **A timed event in another zone.** A `TZID:America/New_York` event at 20:00 lies on the next day in `Europe/Berlin`. An event from 23:00 to 01:00 touches two days (Task 2).
3. **An all-day event without `DTEND`**, with `DTEND` equal to `DTSTART`, and with `DTEND` before `DTSTART`. The first two are one day; the last is skipped as `badDate` (Task 2).
4. **A yearly repeat on 29 February, and a weekly repeat across New Year.** The first gets `nonLeap: "drop"`. The second becomes two yearly entries whose source days are exactly the occurrences (Task 3).
5. **A real-world mess:** mixed CRLF and LF, folded lines, a UTF-8 BOM, a `SUMMARY` with "Mariä Himmelfahrt" and escaped commas. It reads with the names intact (Task 2).

---

### Task 1: Store an added source as the reader reads it back

**Files:**
- Modify: `src/engine/file/edit.ts`, `tests/engine/file/edit.test.ts`, `docs/dev/en/reference/architecture.md` ("Edits")

**Interfaces:**
- **Consumes:** `checkSource` in `edit.ts`, which writes a source with `writeSource` and reads it back with `readSource`.
- **Produces:** `applyEdit`'s `sourceAdd` and `sourceReplace` store the source as `readSource` returned it, with its entries sorted and without unknown keys. A `sourceColor` stores the colour as read.

- [x] **Step 1: Write the failing tests.**
  - A `sourceAdd` whose source has an extra key and unsorted entries stores it without the key and with sorted entries.
  - Writing and reading the file back gives the same source (`toEqual`).
  - The existing "valid source accepted unchanged" test becomes `toEqual`.
- [x] **Step 2: Run them to verify they fail.** `npm test -- tests/engine/file/edit.test.ts`
- [x] **Step 3: Implement.** Use the read-back source; the structural sharing of the other sources stays.
- [x] **Step 4: Run the tests and the check, update "Edits", and commit.** Subject: "Store an added calendar source as the reader reads it back".

### Task 2: The iCal reader for single events

**Files:**
- Create:
  - `src/engine/file/ics.ts`, the shapes;
  - `src/import/ical/read.ts`;
  - `src/import/ical/zone.ts`;
  - `tests/import/ical/read.test.ts`;
  - `tests/import/ical/fuzz.test.ts`;
  - `tests/import/ical/fixtures/{google,outlook,thunderbird,kmk}.ics`;
  - `docs/dev/en/reference/ical-import.md`.
- Modify:
  - `package.json`, `package-lock.json` (the install);
  - `src/engine/file/limits.ts`;
  - `eslint.config.js`;
  - `REUSE.toml`;
  - `docs/dev/en/reference/architecture.md` (the module and its imports);
  - `docs/dev/en/reference/dependencies.md` ("Installed: yes");
  - `docs/SPEC.md` (the move).

**Interfaces:**
- **Produces, in `src/engine/file/ics.ts`:**
  ```ts
  export interface IcsTimes { readonly from: number; readonly to: number } // minutes after midnight, to > from
  export interface IcsHalves { readonly morning: IcsTimes; readonly afternoon: IcsTimes } // morning.to <= afternoon.from
  export type IcsExtent = "full" | "start" | "end";
  export interface IcsSpan { readonly from: DayNumber; readonly days: number; readonly suggested?: IcsExtent; readonly times?: IcsTimes }
  export interface IcsRepeat {
    readonly match: DayMatch; readonly validFrom?: number; readonly validUntil?: number;
    readonly except: readonly DayNumber[]; readonly suggested?: IcsExtent; readonly times?: IcsTimes;
  }
  export interface IcsGroup {
    readonly name: string; readonly count: number; readonly first: DayNumber; readonly last: DayNumber;
    readonly spans: readonly IcsSpan[]; readonly repeats: readonly IcsRepeat[];
    readonly timed: boolean; readonly expanded: boolean; readonly suggested?: IcsExtent;
  }
  export type IcsSkipReason = "todo" | "journal" | "noDate" | "cancelled" | "badDate" | "outOfRange" | "tooLong" | "outsideWindow";
  export interface IcsSkip { readonly reason: IcsSkipReason; readonly name: string; readonly count: number }
  export type IcsRefusal = "tooLarge" | "tooManyEvents" | "notIcs";
  export type IcsRead =
    | { readonly ok: true; readonly calendarName?: string; readonly groups: readonly IcsGroup[]; readonly skipped: readonly IcsSkip[] }
    | { readonly ok: false; readonly refusal: IcsRefusal };
  export interface IcsOptions { readonly zone: string; readonly range: PlanPeriod; readonly from?: YearMonth; readonly to?: YearMonth; readonly halves: IcsHalves }
  export const DEFAULT_HALVES: IcsHalves; // morning 480–720, afternoon 750–990
  ```
- **Produces, in `src/import/ical/read.ts`:** `readIcs(text: string, options: IcsOptions): IcsRead`. It never throws. Groups are sorted by `first`, then by name; spans are sorted by `from`.

- [x] **Step 1: Install `ical.js` 2.2.1** with the dependency how-to.
  - Run `npm install --save-exact ical.js@2.2.1`. It needs `registry.npmjs.org`.
  - Inspect the lockfile diff and report:
    - any new transitive package (expected: none);
    - any `hasInstallScript` (expected: none).
  - Run `npm ci`.
  - Set "Installed" to "yes" in `dependencies.md`.
  - Add the ESLint rules:
    - `ical.js` may be imported only in `src/import/ical/`;
    - `src/engine/` may not import `src/import/`.

- [x] **Step 2: Write the fixtures** by hand, in the shapes of real exports. Keep each under 100 lines.
  - **Google:** `X-WR-CALNAME`, a `VTIMEZONE` for `Europe/Berlin`, all-day and timed events, one from 2015.
  - **Outlook:** `TZID:W. Europe Standard Time` with its `VTIMEZONE`, and `X-MICROSOFT-CDO-ALLDAYEVENT`.
  - **Thunderbird:** a `VTIMEZONE`, an `RRULE` and an `EXDATE`, used again in Task 3.
  - **KMK:** school holidays of one school year as multi-day all-day events with exclusive `DTEND`, for example "Herbstferien Bayern" and "Weihnachtsferien Bayern".

- [x] **Step 3: Write the failing tests** in `read.test.ts`:
  - **The refusals:** a text over `LIMITS.icsBytes` UTF-8 bytes gives `tooLarge` without parsing; 10,001 `VEVENT`s give `tooManyEvents`; plain text and a `VCARD` give `notIcs`.
  - **All-day events:**
    - one day, without `DTEND`, with `DTEND` = `DTSTART`, multi-day with an exclusive `DTEND`, and `DURATION:P3D`;
    - `badDate`.
  - **Timed events:**
    - each suggestion from the decisions, with `DEFAULT_HALVES` and with custom halves, for example morning 07:00–11:00;
    - the Review Focus zone cases, and a floating time.
  - **Skips:** `VTODO`, `VJOURNAL`, `noDate`, `cancelled`, `outOfRange` and `tooLong`; `outsideWindow` counted per name for the Google fixture's 2015 event.
  - **Groups:** grouped by `SUMMARY`, with `count`, `first`, `last` and `suggested`; `calendarName` from `X-WR-CALNAME`.
  - **The Review Focus mess** (item 5).
  - **Each fixture** reads to the groups its events imply.

- [x] **Step 4: Write the failing fuzz test** in `fuzz.test.ts` with fast-check:
  - arbitrary strings;
  - valid calendars with lines dropped, duplicated or truncated, and random property values.

  Every run returns `ok` or a refusal, never throws, and every span has `days` ≥ 1 and lies in the years 1583–9999. Fix the seed for reproducibility, and keep the run under 5 seconds.

- [x] **Step 5: Run them to verify they fail.**

- [x] **Step 6: Implement** `ics.ts`, `zone.ts` (instant → day and minute in a zone, through `Intl`) and `read.ts` for single events. Without repeats, an `RRULE` event is read as its first occurrence for now, until Task 3. Add the limits to `LIMITS`.

- [x] **Step 7: Run the tests to verify they pass, then run the check.**

- [x] **Step 8: Docs and commit.**
  - **`ical-import.md`** describes the reader as built: limits, components, dates, durations, time zones, the read window, suggestions from the half-day times, skips and groups. Link it from `architecture.md`.
  - **The `SPEC.md` move:** move the bullets "Defaults from the half-day times", "Supported" and "Timed events" of "Multiple calendar sources (iCal)" into it, following the docs how-to, with the section's status line.

  Subject: "Read the single events of an iCal file into groups".

### Task 3: Repeats

**Files:**
- Modify: `src/import/ical/read.ts` (or a new `src/import/ical/repeat.ts`), `tests/import/ical/read.test.ts` (or `repeat.test.ts`), `tests/import/ical/fuzz.test.ts`, `tests/perf/scenarios.ts`, `tests/perf/scenarios.test.ts`, `docs/dev/en/reference/ical-import.md`, `docs/SPEC.md`

**Interfaces:**
- **Consumes:** Task 2's shapes and `readIcs`.
- **Produces:** `IcsGroup.repeats` and the `expanded` flag, as in the decisions.

- [x] **Step 1: Write the failing tests:**
  - **Yearly repeats:**
    - a yearly date, without an end, with `UNTIL` and with `COUNT`;
    - a multi-day yearly event;
    - 29 February.
  - **Weekly repeats:**
    - on Monday and Thursday with `COUNT`, in one year;
    - across New Year;
    - a timed weekly event with its suggestion.
  - **Exceptions:**
    - `EXDATE` becoming `except`;
    - more than 400 `EXDATE`s, which expands the repeat.
  - **Expansion:**
    - `INTERVAL=2`, `BYDAY=1MO`, `FREQ=MONTHLY`, `RDATE` and a `RECURRENCE-ID` override are expanded within the window and mark the group `expanded`;
    - an unbounded weekly repeat is expanded;
    - the expansion stops at the window's end;
    - a file that would keep more than `LIMITS.sourceDays` spans is refused with `tooManyEvents`.
  - **The match:** for each simple repeat, `expandSources` on the built match gives exactly the occurrences that ical.js's own iterator gives within the window.
  - **The Thunderbird fixture.**

  Extend the fuzz test with random `RRULE`s.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.** Use `ical.js`'s recurrence iterator for expansion, with a hard stop at the window's end and at the span limit.

- [x] **Step 4: Add the perf scenario `ics:readLimits`.**
  - Its input is a file of n events (base 625, so 10,000 at 16 ×). It mixes all-day, timed, simple-repeat and expanded events in a fixed ratio.
  - Run `npm run perf` and confirm the growth check passes. Don't write a baseline.

- [x] **Step 5: Run the tests and the check.**

- [x] **Step 6: Docs and commit.**
  - `ical-import.md` gains "Repeats".
  - Move the "Repeats" bullet of `SPEC.md` with the docs how-to.

  Subject: "Read the repeats of an iCal file as matches or expanded dates".

### Task 4: The source builder

**Files:**
- Create: `src/engine/file/ics-source.ts`, `tests/engine/file/ics-source.test.ts`
- Modify: `docs/dev/en/reference/ical-import.md` ("The source"), `docs/dev/en/reference/architecture.md`

**Interfaces:**
- **Consumes:** Task 2's shapes; `FileSource`, `Color` and `Entry` from `src/engine/file/types.ts`.
- **Produces:**
  ```ts
  export type IcsSourceType = "info" | "needed" | "holiday" | "paidClosure" | "mandatory";
  export interface IcsChoice { readonly name: string; readonly extent: IcsExtent } // a checked group, by name
  export interface IcsSourceSetup { readonly type: IcsSourceType; readonly name: string; readonly color: Color; readonly id: string }
  export function sourceFromIcs(groups: readonly IcsGroup[], choices: readonly IcsChoice[], setup: IcsSourceSetup): FileSource; // RangeError without a choice or for a name that no group has
  ```

- [x] **Step 1: Write the failing tests:**
  - **The types and extents:** each type with each extent, mapped as the decisions say.
  - **The entries:** a one-day span becomes a `date` entry, and a multi-day span becomes a `range` entry, or `date` entries, as the decision found. A repeat keeps its match, validity and `except`. Entry names come from the group, and an empty name gives no entry name.
  - **Only checked groups:** only the checked groups become entries.
  - **The round trip:** every built source added with `applyEdit` `sourceAdd` to the example plan writes and reads back with an empty report.
  - **The KMK fixture** read, built as `info` and added. `expandSources` gives the school holiday days.
  - **The limits:** a group of 2001 one-day spans is refused by `applyEdit` with `entries`.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.**

- [x] **Step 4: Run the tests, the check and `npm run perf`. Add a scenario only if the builder's work grows with its input in a way no scenario covers yet, and say which in the report.**

- [x] **Step 5: Docs and commit.** Subject: "Build a calendar source from the chosen groups of an iCal file".

### Task 5: The worker's iCal requests

**Files:**
- Modify:
  - `src/ui/worker/protocol.ts`, `session.ts` and `client.ts`;
  - `src/ui/state/app.svelte.ts`;
  - `tests/ui/worker/session.test.ts` and `client.test.ts`;
  - `tests/ui-dom/state/app.test.ts`;
  - `docs/dev/en/reference/architecture.md` (the requests and the worker's imports);
  - `docs/dev/en/reference/licensing.md`;
  - `REUSE.toml`, only if needed.

**Interfaces:**
- **Consumes:**
  - `readIcs` and `sourceFromIcs`;
  - `Session.edit` with a `sourceAdd` and its label `{ kind: "sourceAdd", name }`.
- **Produces:**
  - **The page's view of a group.** `IcsGroupView` holds `name`, `count`, `first`, `last`, `timed`, `expanded`, `suggested` and `offHalf?: IcsTimes`. `offHalf` holds the times of the group's first timed event that suggests nothing, for the dialog's hint.
  - **Request `icsRead`:** `{ id; type: "icsRead"; text?: string; zone: string; from?: YearMonth; to?: YearMonth; halves: IcsHalves }`.
    - Without `text`, it re-reads the kept text. Without a kept text, it is answered `failed`.
    - It is answered with `{ type: "icsRead"; calendarName?: string; groups: readonly IcsGroupView[]; skipped: readonly IcsSkip[] }`, or with `{ type: "icsRefused"; refusal: IcsRefusal }`.
    - The read's `range` is the current step's period.
  - **Request `icsAdd`:** `{ id; type: "icsAdd"; choices: readonly IcsChoice[]; setup: Omit<IcsSourceSetup, "id">; names: { de: string; en: string } }`.
    - It builds from the kept read, with an id base the worker derives from the name, and applies a `sourceAdd` edit.
    - It is answered with `state`, or with `failed` and `edit`.
  - **The client:** `Engine.icsRead` and `Engine.icsAdd`.
  - **The app:** `app.icsRead` and `app.icsAdd`, behind the same guards as `app.edit`. `app.icsAdd` reports no status; the dialog plan adds its texts.

- [x] **Step 1: Write the failing tests:**
  - **Reading and re-reading:**
    - read the KMK fixture, then re-read with another window without the text;
    - a refusal;
    - a re-read without a kept text.
  - **Adding:**
    - `icsAdd` adds one source as one undo step with the label `sourceAdd` and the name;
    - undo removes it;
    - a refused add leaves the plan as it was;
    - an open or a close drops the kept read.
  - **The client and the app:** their tests, as for `edit`.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.**

- [x] **Step 4: Check the bundle.**
  - Run `npm run build` before and after the change, and report the size of `dist/*.html` both times (the dependency how-to, step 6).
  - The built HTML must carry `ical.js`'s MPL-2.0 notice and its source URL (`https://github.com/kewisch/ical.js`). Keep its licence comment, or add a preserved `/*! … */` notice in `src/import/ical/`, and check the built file for it.
  - `licensing.md` gains a row for third-party code in the built HTML.
  - If no issue covers the notices of the other bundled packages (svelte, intl-messageformat), open one with `status: open`.

- [x] **Step 5: Run the tests and the check.**

- [x] **Step 6: Run the e2e specs that open files** at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/open.spec.ts e2e/new.spec.ts e2e/plan-settings.spec.ts`. The worker's bundle changed, so they must pass in all three browsers.

- [x] **Step 7: Docs and commit.** Subject: "Read iCal files and add their groups as a calendar source in the worker".

### After Task 5

This plan builds no UI, so there is no click-through. The final review follows.
