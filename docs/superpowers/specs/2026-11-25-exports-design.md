<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Exports: design

**Work package:** `wp-exports`, built on `wp-settings-recovery` at `89a6c6e`. That branch waits for the maintainer's merge, as does its base `wp-calendar-sources` at `9182bf0`.

## Intent and why

A plan that stays in restlos helps only the person at that browser. The team wants to see when someone is away, the employer wants a request on paper, the family wants a sheet for the wall, and next year's plan wants to know what this one charged. Version 1's promise is "Exports: .ics, a `.typ` file for the PDF and a browser print view, with three templates" (`docs/dev/en/explanation/roadmap.md`). This package builds it.

## Sources

- `docs/SPEC.md`: "Output: .ics and PDF" (".ics export (RFC 5545)", "PDF: variants", "Own templates: workflow and help"), "Multiple calendar sources (iCal)" (the export, leave from another plan from an `.ics` file), "Finer granularity" (its table), "Sharing and validation" (no contract data), "Operation" (the print templates' switches), "Colors" (print palette), "Architecture, technology and tests", "Threats and countermeasures".
- Issues: 0010 (iCal import and export of calendar sources: the maintainer's decisions on times, `UID`, workflows), 0009 (template images and the `.typ` export), 0006 (other-plan sources include mandatory leave: its `.ics` criterion), 0080 (another person's plan as a show-only source).
- The check of the flows with its research, texts, tables and sketches: `2026-11-25-exports-ux-check.md`, in this folder. "The check" below means it; its tables and texts are requirements where this design says nothing else.

## Goals

1. **A calendar file (.ics)** of the plan's leave that other calendars show rightly and restlos reads back exactly.
2. **A calendar file of one calendar source.**
3. **Leave from another plan from an `.ics`** that restlos wrote.
4. **Print:** a year band (A4 landscape), month tiles (A4 portrait) and a leave request (A4 portrait), also by the browser's own print command.
5. **Typst:** the same three as templates: a `.typ` file and the plan's data as a `.json` file beside it; own templates in the plan file or rule set, with images; a starter pack.

## Non-goals

- Typst in the app (version 2), a template editor, a PDF made by the app.
- The contract part of the PDF: the roadmap has it in version 2, and nothing in the three sheets is contract data.
- "Update source", editing entries and a source without a file: issues 0010 and 0082 (entry editing, a source's type change, and a source without a file).
- Other colour schemes and their print palettes, an embedded font.
- The help pages; the dialogs' own texts say what is needed to use the files.
- Subscriptions, mail invitations, CSV.

## Anti-goals

- A calendar entry that tells colleagues more than the person chose: no contract name, no notes, no kind of leave, no place of work unless asked for.
- An export that loses or moves a day without saying so.
- A print button that leaves the plan's screen changed.
- A foreign template presented as harmless.

## Constraints

- No new package. No network. `@page` and the print sheet's styles are within the CSP as it is.
- The engine stays synchronous, has no clock, no locale and no `Date`; what it needs of them is passed in.
- Fractions down to 1/32 day (1 day = 480 units); no "only 0, ½, 1".
- Firefox ESR is the floor; a phone's width works; keyboard and screen reader.
- Size: about 85 kB for the whole package by estimate, of 1.7 MB left.

## Approaches considered

- **One "Exportieren…" with a first page of kinds,** commands by purpose, or an export menu. Chosen: two commands by purpose, "Als Kalenderdatei exportieren…" and "Drucken…", since a person comes with a purpose and not with a file format; Typst lives inside "Drucken…", closed.
- **Leave events from `take` and `part`** as issue 0010 says, or from the charged spans. Chosen: the charged spans, since `take` and `part` can't say what is charged in the middle of a day, and a source "Leave from another plan" stores exactly these spans.
- **Print by a library or by the browser.** Chosen: the browser, with a sheet mounted for paper only.
- **A `.typ` with a data file beside it,** or one file with the data inside. Chosen: two files. `AGENTS.md`'s security rule says "data passed to Typst only as JSON input" and the spec "never inserted into Typst source code"; one file would put the data into the source, if only as a string, and a change to that rule is the maintainer's. Two files also are the spec's starter pack (an example template and example data) and its "Export current plan as data". It departs from the explanation page's word "standalone"; the one-file variant is parked as a question (issue, waiting).

## Calls

Each departs from or settles what the spec and issues leave open; the check gives the reasons in full. Where a call differs from the check, the call holds.

1. **Leave events come from the charged spans** of the days in the period with a cost above 0: own and mandatory leave, always both, with the same title. At the calendar's level stand `X-RESTLOS-PLAN` (the plan's `id`), `X-RESTLOS-REVISION` (the last saved one) and `X-RESTLOS-PERIOD:2027-01/2028-01`; per span `X-RESTLOS-SPAN:{date} {from} {to} {kind}` with any valid weights. `X-RESTLOS-TAKE`, `-PART` and `-TYPE` are for exported sources. This replaces issue 0010's TAKE and PART for leave, which can't be read back exactly. **The plan's `id` in clear** departs from the thought behind the issue's `UID` decision (ids that identify nothing): without it an import into the same plan can't be refused, and a source "Leave from another plan" stores it anyway. It is random and says nothing about the person.
2. **What is a whole day:** one charged span that equals the day's whole work is all-day and has no share in its title. With "Ganze Tage mit Uhrzeit" it gets the span's times (a half Friday 08:00–12:00), still without a share.
3. **Times:** positions 0–½ of the day map linearly onto the morning's block, ½–1 onto the afternoon's, rounded to whole minutes, at least one minute; position ½ as an end is the morning's end, as a start the afternoon's start. One event over the break. With the default half-day times every example of the spec keeps its value. Times are written in UTC from the chosen zone (the browser's, changeable, not stored).
4. **Places in titles:** a span up to ½ "vormittags", from ½ "nachmittags", from 0 beyond ½ "ab Tagesbeginn", to 1 from before ½ "bis Tagesende", else only the share. Only partial events have them (the spec's share for full days is dropped as noise).
5. **Title:** a field, required, preset "Urlaub"/"Leave" in the UI's language ("(Beispiel)" for the example), not stored, the same for all leave events. `X-WR-CALNAME` is the title and the calendar years; the file is `{title}_{years}.ics` through `safeBase`. The contract's name is nowhere.
6. **Options:** full days with times (off); consecutive days as one event (off, only for all-day); public holidays (off): the built-in ones of the plan's region only, `TRANSP:TRANSPARENT`, without spans; other holidays go by their source's export. Leave is `OPAQUE` with `X-MICROSOFT-CDO-BUSYSTATUS:OOF`, `METHOD:PUBLISH`.
7. **Stretches:** a day whose leave isn't one all-day event breaks the run, and its spans stand only in its own events. Own and mandatory all-day days run together.
8. **Left out:** own leave with cost 0 (also outside the period), and mandatory leave on required work that costs nothing unless another plan's leave covers it. The rule stands in reference.
9. **`UID`:** the first 32 hex digits, as 8-4-4-4-12, of SHA-256 over a JSON array: leave `["restlos-ics-1", planId, "leave", DTSTART, DTEND, spans]` (kinds are in the spans), holidays `[…, "holiday", ruleId, DTSTART, DTEND]`, sources `[…, "source", sourceId, name as stored, DTSTART, DTEND, RRULE or null, EXDATE list, take, part]`, each with the plan's id. Title and language aren't hashed, which is the one exception to "an event never changes under its UID". No rule or source id for leave: date and span are unique in a plan. An exact copy is written once. Test vectors pin the form. The worker gives the texts, the page hashes with `crypto.subtle` and gives the ids back; without it random ids and the text that says so.
10. **A plan never saved, and the example:** their id changes at the first save, so an earlier export can't be recognised afterwards. The dialog says so and asks to save first; it exports all the same.
11. **The dialog** shows the number of events, the first and last day, one sample, the days left out, and how to import; it stays open after the export. Choices live for the plan on screen, the half-day times on the device. Google's 1 MB counts UTF-8 bytes.
12. **Reading back:** "Urlaub aus anderem Plan…" takes restlos's own `.ics`; any other is refused with the way to "Aus iCal-Datei…", which shows a notice for an own export. The source's `plan.name` is `X-WR-CALNAME` (else "Urlaub"), its period from `X-RESTLOS-PERIOD`; the notice `outdatedCopyOfCurrent` can't be given. The same plan's id is refused as for a plan file. Only events with spans count. An all-day event needs every span's date inside it and the first and last exact; a timed one lies within a day of its span's date. A moved, cancelled, repeating, malformed or repeated one isn't taken and is counted. The reader's limits (`icsBytes`, `icsEvents`, 2000 spans) hold, its read window doesn't.
13. **A source's export** writes entries by share and part. `TAKE` is the share the type stores (the free share for `holiday`), absent for types without one. All-day plain repeats become `RRULE`, everything else dates for chosen months; a repeat without `validFrom` gets the period's first year and comes back with it. Reading such a file, "Wie exportiert" takes each event's own weight ("verschieden" when they differ). The preview says that the names go along. A source of leave from another plan has no export.
14. **Print** mounts a sheet as a direct child of `body`, hidden on screen. A class on `<html>` is set only while a sheet is mounted, and only then `@media print` hides everything else, so nothing can print blank. The sheet belongs to the dialog while it is open and goes with it; without the dialog `beforeprint` always mounts the sheet of the current view anew (`flushSync`) and `afterprint` or the next input removes it. `@media print` forces the light scheme on the root, white paper. `app.printTitle` comes before the window's title while a sheet is mounted. Marks are text, borders and SVG, never only a background. Ctrl+P stays the browser's.
15. **Sheets:** year band, month tiles and request as in the check. The wall sheets have a switch for the allowance, off; the request always has it, marked as own planning. A request row is a run of days with own leave, joined over days without required work; a day of mandatory leave, another plan's leave or work ends it. A name may be typed and isn't stored.
16. **Typst:** two files: the template (`.typ`) and the data (`.json`), which the template reads with `json("…")`. The data interface has `api` 1. Built-in templates, the helper library and the starter are MIT-0 under `templates/` and say so in the file. Lower bound 0.13 as expected, not guaranteed: the dev shell has 0.14.2, and `npm run check` compiles every template in both languages with it (`--ignore-system-fonts`), so `typst` moves into the CI shell's packages. Minimal data per sheet; no notes, overrides, contract name or plan id.
17. **Own templates** (load, export, remove, starter pack) are a page in "Drucken…"; a load and a removal are plan edits with undo. A loaded one has no `origin` and a new id. A template that came with the file gets the warning that it can read files beside it. **Images** travel inside the data file (SVG as text, PNG and JPEG as Base64, decoded by a library function), so no name or content is in the Typst source. The app checks magic bytes and refuses an SVG with `<image`, an external reference or a DOCTYPE; an image that fails drops only itself, reported with a code of its own (issue 0009's two questions).
18. **Contract data** is the contract's name, references, rules and work week. None of it is in an export of version 1; the reference defines and says so, and the spec's sentence on the PDF's contract part moves to the roadmap's version 2. Dates, sums and the allowance aren't contract data.
19. **`download()`** takes the type of the file (`text/calendar;charset=utf-8`, `text/plain;charset=utf-8`, `application/json`).
20. **Text safety:** every text from the plan or the fields is made well-formed (`toWellFormed`, before the ids are hashed too), loses control and bidi characters, is cut to 100 code points and escaped by one function per format; nothing builds lines without it. Property tests.

Departures from the spec in one place: the share in the titles of full days; TAKE and PART for leave; "stretches" in the request list; a standalone `.typ`; a bundled print font; the help that names workflows (the dialog's note says the one that works everywhere).

## User flows

### Calendar file

```mermaid
flowchart TD
  M["Datei / Mehr: Als Kalenderdatei exportieren…"] --> D["Dialog: title, full days, stretches, holidays, half-day times, zone"]
  D --> P["Preview from the worker: n events, first, last, sample, left out"]
  P --> X["Exportieren"]
  X -->|"no leave days"| N["Focus on the preview"]
  X -->|"title or times invalid"| F["Focus on the field"]
  X --> H["Ids: crypto.subtle, else random and a note"] --> T["Worker writes the text"] --> DL["Download; live line; dialog stays"]
```

### Back into a plan

```mermaid
flowchart TD
  S["Kalenderquellen: Urlaub aus anderem Plan…"] --> F{"File"}
  F -->|".urlaub.json"| J["As today"]
  F -->|"own .ics"| C{"Its plan's id"}
  C -->|"this plan"| R1["Refused: this plan itself"]
  C -->|"another"| V["Page: period, days, changed events left out"] --> A["Source added or replaced"]
  F -->|"other .ics"| R2["Refused: use Aus iCal-Datei…"]
  I["Aus iCal-Datei… with an own export"] --> NT["Notice: if it is your own leave, use Urlaub aus anderem Plan…"]
```

### Print and Typst

```mermaid
flowchart TD
  M["Datei / Mehr: Drucken…"] --> D["Dialog: sheet, heading, switches; request: name, rows"]
  D -->|"Drucken…"| P["Sheet mounted, title set, window.print()"] --> B["Back: dialog, focus on Drucken…"]
  D --> T["Details: Als Typst-Datei"] --> TE["Vorlage herunterladen, Daten herunterladen"] --> DL["Downloads .typ and .json"]
  T --> V["Vorlagen…: load, export, remove, starter pack"]
  C["Ctrl+P or the browser's menu"] --> BP["beforeprint: sheet of the view"] --> P2["The browser prints it"]
```

## Scope per plan

Each plan moves its spec sections and status lines, updates the reference pages it touches, and names its perf scenario, its e2e specs (Chromium, Firefox, WebKit, 375 px, axe) and its part of the waiting issue.

1. **`ics-events`:** the engine's leave events (spans, whole days, stretches, left out, holidays), times, places; the writer (`src/export/ics/`: text safety, escape, fold); the `UID` keys with vectors; property tests (unique ids, parse with `ical.js`, spans equal `importOtherPlan`'s entries); perf scenario. No UI, no worker request. Reference: a page for the calendar file, glossary.
2. **`ics-export-dialog`:** worker requests, ids on the page, dialog, menu entries, download types; settings text of the half-day times; `security.md` row, `architecture.md` "outputs".
3. **`ics-read-back`:** own `.ics` as leave from another plan, notices, replace, limits; issue 0006's test with two plans; perf scenario; `file-format.md`, `ical-import.md`, `calendar-sources.md`.
4. **`ics-source-export`:** a source's export, "Wie exportiert" on the import page, the group line for expanded repeats (issue 0010).
5. **`print-view`:** a browser check first (Chromium's PDF, Firefox's BiDi print: mounting in `beforeprint`, page size, light scheme, backgrounds off); request rows in the engine; the three sheets, the dialog, the title.
6. **`typst-export`:** data interface with its reference generated from the schema, three templates and the library under `templates/`, the two downloads, images with the reader's code, own templates with their page, the starter pack, the compile check and the CI shell (`build-and-ci.md`), fuzz tests of the template's header, perf scenario of the data builder, the size budget.

Order as listed; 5 needs nothing of 2 to 4. If the package must be cut, the page of own templates waits with issue 0009 and the help.

## Issues

- 0010 (iCal import and export of calendar sources): its export criteria, "Defaults from the half-day times" and the repeats' line close with plans 1 to 4; "Update source" and the tests with real exports stay. The calendar check it describes needs a person: in the waiting issue below.
- 0009 (template images and the `.typ` export): closes with plan 6. Issue 0006 (other-plan sources include mandatory leave): its `.ics` criterion closes with plan 3. Issue 0080 (another person's plan as a show-only source) stays; the partner's `.ics` serves it.
- New, waiting, with plan 2 and extended by each plan: a person imports the `.ics` into Google, Outlook, Apple, Thunderbird and Nextcloud (and checks whether the `X-RESTLOS` properties survive); prints the three sheets from Firefox ESR, Chromium and a phone; compiles the `.typ` with the CLI or on typst.app; Orca on the dialogs.
- New, waiting, with plan 6: one `.typ` with the data inside as an ASCII JSON string. It is more convenient (one download), and departs from the letter of the security rule "data passed to Typst only as JSON input". Recommendation: keep two files in version 1.

## What's left to the builder

Names of files and functions, the exact shape of the data file (documented as reference in the same commit), layout details within the sketches, and everything the check marks as an estimate.

## Not checked

No browser or calendar program was run for this design. Whether mounting in `beforeprint` reaches Firefox's print preview, how phones treat `window.print()`, and whether calendar programs keep the `X-RESTLOS` properties are open; plan 5 begins with the first, and the last only means that a file is refused as not restlos's own.

## Plan 1 result: `ics-events`

Merged into `wp-exports` as `72d331e`. Two tasks, each approved at its first review; the points of the first were the first commit of the second. The whole-branch review checked two example plans by hand against their files and found one Important point, in the reference's privacy statement, fixed with four sentences in `ed3b244`. No UI, so no click-through and no e2e; `npm run check` passed.

What changed against the design:

- **One event per run of adjacent charged spans** of a day, whatever their kinds: the kinds have the same title, the spans keep them.
- **"Left out" counts own leave only;** mandatory leave that costs nothing isn't in the file either.
- **The title's share isn't in the key,** so a whole half day with times and a ½ event on a full day have the same one; they can't be in one file.

For the next plans: the caller keeps a composed title within 100 code points and checks `safeText(title)`; `uidFromHex` without the writer on the page; a stamp helper; a stronger `icsWrite` scenario; the reasons of the `UID` into an explanation page (plan 2). Exhaustive branches for a third kind of event, and no `X-RESTLOS-PLAN` or `-PERIOD` in a source's file (plan 4). `X-WR-CALNAME` comes back with its escapes (plan 3).

## Plan 2 result: `ics-export-dialog`

Merged into `wp-exports` as `a1d2fce`. Two tasks. Task 1 (worker request, ids, titles, names) was approved at its first review. Task 2 (the dialog) needed one fix round, because the preview of a single stretch named only its first day. The whole-branch review found one Important point, and the click-through in Chromium, Firefox, WebKit and Firefox ESR 153.5.1 found nothing high: every file matched its plan's charged spans, also with times in six zones across clock changes. One fix wave (`d1cd052`), then `npm run check` (4025 tests) and the full e2e run (Chromium and Firefox 2024 passed, WebKit 745 passed) passed.

What changed against the design and the check:

- **The intro no longer says "no contract data":** the events show how much a person works on a day of leave. It now names what isn't in the file (notes, the contract's name) and says what the events show. The reference defines contract data and its exception.
- **The planned-leave line** says that the file doesn't tell approved from planned leave, and that a title can, because restlos knows no approval.
- **Half-day times set in another tab now reach this tab**: before, `SettingsState` dropped them. The iCal import page's view of them is issue 0099 (the iCal import page and another tab's half-day times), which plan 3 fixes first. Issue 0100 (settings taken from another tab are not stored) is open.
- **A dead worker** is said in the dialog with the main screen's text, so a screen reader hears whether changes can be restored.
- **A title of invisible characters only** counts as empty; the title keeps them otherwise.
- **The ids change at the first save** of every plan that has no file, and the dialog says so; the click-through's contrary finding came from its own script.

New issues: 0097 (manual checks of the calendar file, waiting), 0098 (a device time zone that Intl doesn't know), 0099, 0100. Perf scenarios without a baseline: `icsEvents:longRun`, `icsWrite:longRun`, `icsRequest:longRun` (issue 0073, perf baselines for the edit scenarios).

## Plan 3 result: `ics-read-back`

Merged into `wp-exports` as `bbc72ed`. Two tasks, each approved at its first review. Task 1 is the reader. Task 2 is the pages, and it starts with the fix of issue 0099 (the iCal import page and another tab's half-day times). The whole-branch review found nothing Critical or Important. The click-through in Chromium, Firefox, WebKit and Firefox ESR 153.5.1 found one high point:
- every own export read back charged the same days as the plan file, for every choice, in the zones +14 and −11, and over New Year between 2027 and 2028;
- but a timed event that a calendar had moved by one day was taken without a notice.

One fix wave (`99ed540`, `43c5625`) followed, then `npm run check` (4085 tests) and the full e2e run (Chromium and Firefox 2052 passed, WebKit 751 passed) passed.

What changed against the design and the check:

- **A new plan's revision starts at 1**, so the reader takes a revision from 1, not from 0.
- **The file names its zone:**
  - A file with timed events holds `X-RESTLOS-ZONE` with the zone chosen in the dialog.
  - The reader takes a timed event only when its start falls on its span's date in that zone.
  - The one day either way of the check's H5 is left only for files without the line and for zones `Intl` doesn't know.
  - Before this, a timed event moved by one day was charged on its old day without a notice.
- **Holidays carry `X-RESTLOS-TYPE:holiday`.** An event without spans counts as changed only when it is opaque and lacks the mark, so a calendar that drops the X- properties shows in the notice, and holidays that a calendar made opaque don't.
- **Copies:**
  - A copy with the same spans counts once.
  - A changed copy whose spans another copy gives isn't counted.
  - Different spans on one date leave both events out.
- **Refusals:**
  - A file of restlos that lost its plan line, and a file with two own exports, are refused as damaged exports.
  - A text that starts as a calendar but can't be read gets a refusal of its own.
  - The limits for a calendar get the iCal page's sentences.
  - The refusal's button reads "Als iCal-Datei hinzufügen…", so that it isn't a second "Aus iCal-Datei…".
- **Left as designed:**
  - A partner's export is taken as one's own leave; the page's intro sentence says what it is for (H4).
  - A file over 10 MB gets the plan file's size sentence, since it is refused before it is read.

The next plan starts with what the re-review left:
- times with a `TZID` that `Intl` doesn't know keep one day either way;
- one sentence in the reference;
- the dialog's zone hint says that the file names the zone.

New perf scenario without a baseline: `ownIcs:longRun` (issue 0073, perf baselines for the edit scenarios). Issue 0088 (dialogs at 200 % text on a phone's width) has a note on the Kalenderquellen dialog at a 32 px root.

## Plan 4 result: `ics-source-export`

Merged into `wp-exports` as ``d07bc3a``. Two tasks:
- **Task 1** is the source's events and their text. It starts with the read-back's leftovers: a `TZID` that `Intl` doesn't know, and a floating time, keep one day either way.
- **Task 2** is the page and "Wie exportiert". It starts with Task 1's minors and the two texts the read-back left.

Task 1 was approved at its first review. Task 2 needed one fix round: the press of "Exportieren" and the half-day times' line had been copied from the plan's dialog and the iCal page, not shared, and the copies had already drifted on a dead worker.

The whole-branch review found one Important point. The click-through in Chromium, Firefox, WebKit and Firefox ESR 153.5.1 found no high point and four medium ones. One fix wave (`66f7eff`, `1d0a62f`, `1ba01ef`) followed. Then `npm run check` (4168 tests) and the full e2e run (Chromium and Firefox 2076 passed, WebKit 759 passed) passed.

What changed against the design and the check:

- **Repeats:**
  - A fixed date becomes a yearly series, except 29 February, which becomes single events: calendar programs differ on a yearly date most years lack.
  - A range of fixed dates with weekdays becomes a weekly series for each year.
  - Every other repeat and every partial entry becomes single days of the chosen months.
  - A yearly series without `validFrom` starts in the earlier of the period's and the months' first year. That year is part of its id, so months that begin earlier give a new series.
- **Busy or free:** a source's file is `TRANSPARENT` for holidays and notes, and `OPAQUE` for closures, mandatory leave and time off needed.
- **Every entry keeps its event:** entries with the same key (day or series, share and part) become separate events, the second and later ones with their number appended to the key. Each entry keeps its name. A blank source name takes the name the row shows.
- **The bound:**
  - The page refuses more events than a read-back can add as one source: 2000, the entries of a source, not the 10000 events the import reads.
  - A weekly series over New Year counts as two entries.
  - The worker counts before it places, and it refuses months out of order.
- **The page:**
  - It shares the press of "Exportieren" with the plan's dialog: an invalid time and a dead worker are said again on each press.
  - It shows how many entries have no event in the chosen months.
  - A source of leave from another plan has a sentence instead of the button.
- **"Wie exportiert":**
  - It is the group's preset extent, and the meaning stays unselected.
  - A holiday that frees nothing reads "Wie exportiert (nicht frei)".
  - The group line says when a group's repeats were expanded to the chosen months, which was the open part of issue 0010's "Repeats".
- **Names:** a file name no longer starts with an invisible character left from an emoji.

Left for later, with issues:
- 0101 (a weekly series read back exports as days);
- 0102 (bidi controls in source names turn texts around);
- 0103 (the iCal import page ignores the file's zone);
- 0088 (dialogs at 200 % text on a phone's width), with a note on the export page at a 32 px root.

The next plan starts with what the re-review left:
- The bound holds for a normal read-back only. A reader that runs out of its step budgets on hundreds of long weekly ranges expands them, so three reference sentences that promise every file can be added again get narrowed, and an issue takes the reader's budgets and `sourceDays` on a source's round trip.
- One e2e step waits for the preview before its check.
- Issue 0088's note is in one language, and issue 0010's notes no longer list the source export as open.
- The export page's heading for a blank name shows the row's name.
- The month pieces shared with the import page (`MonthsWindow`, `monthIndex`, `yearsAround`, `LARGE_BYTES`) move into a neutral module.

New perf scenarios without a baseline: `sourceEvents:longRun` and `sourceIcsRequest:longRun` (issue 0073, perf baselines for the edit scenarios).

## Amendment: one sheet, the leave overview and the Typst delivery

On 2026-11-26, before plan 5, the maintainer raised five points about the print and Typst parts of this design:
- The print must not hand the person three sheets without a choice.
- A built-in leave request can't match every employer's form, and templates exist for exactly that.
- A simple table is missing.
- Downloading several files is bad UX.
- The people who write templates are users too, so how hard a template is to write is part of the UX.

Web research and local checks with Typst 0.14.2 followed: `2026-11-26-exports-research.md`, in this folder, called "the research" below. The maintainer then decided the Typst delivery: both a single file and a zip. The single file holds its data as a raw block of ASCII JSON and its images as Base64, which `@preview/based` decodes. A UX and builder review of this amendment followed, and its findings are worked in.

**What this amendment replaces:**
- calls 15 to 17 where they differ;
- the flow "Print and Typst";
- the last two items of "Scope per plan";
- the second waiting issue under "Issues";
- the check's texts `print.sheetName`, `print.rows`, `typ.heading`, `typ.intro`, `typ.data` and its row action "Als .typ exportieren".

Everything else stands.

### Calls

21. **One sheet per print.**
    - **The choice:** "Drucken…" starts with one choice, "Blatt", of three sheets: Urlaubsübersicht, Jahresband and Monatskacheln. Each has a one-line description (`print.sheetHint`). Only the chosen sheet is printed.
    - **The preset:** the sheet last printed from this plan on screen, else the sheet of the view, as before. Ctrl+P prints the sheet of the view without the dialog, as call 14 says.
    - **The sheet's controls** follow the choice in the DOM. Changing the choice never moves the focus, and the group's description says that the controls below change.
    - **Two sheets** means printing twice, two clicks with the kept choice. A multiple choice would make the dialog busier, and every sheet has its own switches.
22. **The leave overview replaces the request.**
    - **Why:** no law in Germany, the UK, the US or Australia prescribes a form. The seven German forms the research read share only name, period, working days, remaining allowance and signatures, and none has a field for half days. So restlos prints a neutral record that fits beside any employer's process. An employer's own form is a template (call 23).
    - **Fields:** a heading, preset "Urlaubsübersicht {years}", with the hint that "Urlaubsantrag {years}" works when the sheet is handed in. An optional name, typed and not stored.
    - **Heading of the sheet:** the heading, the name, the period and "Stand: {date}", with the date passed in from the page. The sheet's texts follow the UI language, as the `.ics` titles do.
    - **Rows:** one per stretch, in date order. Own leave is joined as call 15 says. Mandatory leave gets rows of its own, joined the same way. A day with both kinds of leave is in one row of each.
      - Only the period's days count. A stretch over the period's edge is cut there, and leave outside the period costs nothing and is left out (call 8).
      - The columns:
        - **Von and Bis:** dates.
        - **Tage:** the charged working days, in the app's day format, down to 1/32.
        - **Art:** Urlaub or Pflichturlaub.
        - **Hinweis:** the row's partial days.
        - **Übrig:** the allowance left after the row, counted over all of the plan's leave up to the row's end.
      - A partial day is one whose charged span isn't the day's whole work (call 2). The Hinweis gives its date, share and place by call 4: "14.05.: ½ vormittags", "¼ nachmittags", "¾ ab Tagesbeginn", "½ (Tagesmitte)". Several are joined as a list.
    - **Choosing rows:**
      - **The list:** a fieldset of checkboxes, one per row, all ticked by default, with "Alle" and "Keine". Each label is one sentence, for example "10.05.–14.05.2027: 4½ Tage, Urlaub, 14.05.: ½ vormittags". The rows stack at 375 px.
      - **The count:** "12 von 15 Zeiträumen" is the group's description, announced after "Alle" or "Keine".
      - **None ticked:** "Drucken…" gives an alert and puts the focus on the group.
      - **Unticked rows** still count in Übrig. Where rows are left out before or between printed rows, one grey gap row "nicht aufgeführt" carries their days, so the arithmetic holds row by row.
      - **Kept and reset:** the choices are kept for the plan on screen, like call 11's, and reset when another plan opens.
    - **Below the rows:**
      - **The sum** of the printed rows, per kind when both kinds are printed.
      - **The allowance block,** "Kontingent · Geplant · Übrig (laut eigener Planung)", with the app's own labels. When the plan is over its allowance, it uses `allowance.over`'s wording. The allowance is one amount, so there are no parts.
      - **The footnote:** only days with required work count, "1 Tag" is a full day of required work, and Übrig counts the rows not listed too.
    - **Signature lines:** a switch "Zeilen für Unterschriften", off. It adds Name (a blank line when no name was typed), Vertretung, "Datum, Unterschrift" and "Datum, Unterschrift Führungskraft". The sheet never says "beantragt" or "genehmigt".
    - **Paper:**
      - Marks are text and lines, never colour alone. The table header repeats on each page.
      - The sheets are A4. The English print hint says to scale to fit on Letter.
23. **Employer forms are own templates.**
    - **The route:** one person, the plan's owner or an HR person, writes the template and hands it to others in a rule set.
    - **The starter** (call 29) is the overview's template, with comments showing where to add personnel number, department or substitute.
    - **The help package** describes this route. Its first and most prominent way is a normal Typst template: start from the starter and rebuild the form's fields and layout with the library's blocks. That template stays readable, adapts to the data and survives a new version of the employer's form.
    - **The alternative,** shown after it and smaller: an overlay on the employer's PDF form, for Typst 0.14 and later, which can place a page of a PDF as an image.
      - The employer's blank or flattened form is the page background.
      - Values are placed with `place(dx:, dy:)`, and the library's `rl-debug-grid()` finds the coordinates.
      - The result is printed at actual size.
      - The help says what the overlay costs: its coordinates break when the form changes, fillable fields don't show, and PDF/A and PDF/UA output aren't possible.
    - **Not in version 1:** filling fillable PDF forms (AcroForm), which needs pdf-lib, a new package, and a CSV of the rows for mail merge. One issue, waiting, holds both.
24. **The Typst part of the dialog** is a closed details element, "Mit Typst als PDF".
    - **The intro** says what Typst is and that printing gives a PDF without it.
    - **"Vorlage" select:** preset "Eingebaut: {sheet}", followed by the plan's own templates (plan 7; until then the select isn't shown).
      - An own template's header names the sheet whose data and switches it uses.
      - Choosing an own template sets "Blatt" to that sheet and says so in one line (`typ.templateSheet`).
    - **Labels say what happens.** Something is downloaded, and restlos makes no PDF here, so no label or text may promise one (the maintainer's rule).
    - **A choice with help that is always shown, then one button** (the maintainer's decision on the two outputs):
      - **The radio group:** "Was möchtest du herunterladen?". Its two options each have a description that is always visible and tied by `aria-describedby`.
      - **"Eine Typst-Datei (.typ)",** the preset, for most people. Its description says:
        - that it is one file;
        - that Typst makes a PDF of it, on typst.app in the browser (with an account) or with the Typst program on the computer;
        - only when the template has images, that the first time Typst needs the internet to fetch a package for the images.
      - **"Ein Typst-Projekt (.zip)",** for adapting or writing a template. Its description says that it holds the template, the helper library, the data and the images as separate files, to be unpacked into a new, empty folder.
      - **"So geht es weiter":** below the choice, always visible, the numbered steps for the chosen option, so a person new to Typst sees the whole way before downloading.
        - **For the file:** typst.app (sign in, an empty project, drag the file in, make it the main file, download the PDF), then the command `typst compile`, then where Typst comes from.
        - **For the project:** unpack into a new folder, `typst watch plan.typ`, open the PDF in a viewer that reloads.
        - **The privacy sentence:** typst.app is another service.
      - **The button:** "Herunterladen". What it downloads is the chosen option, and the live line names the file.
    - **After the download:** the dialog stays open, the focus stays on "Herunterladen", and the live line says "{name} heruntergeladen." as for the `.ics` (call 11).
    - **The data sentence** (`typ.data`) says per sheet what the file holds.
25. **The single file.**
    - **Its parts, in this order:**
      1. **The app's header comment:** `api`, the Typst minimum, and the template's name made safe to `[\p{L}\p{Nd} ._-]`.
      2. **The library.**
      3. **One line for images,** only when the file holds an image: `#import "@preview/based:0.2.0": base64`, and the decoder the library's `rl-image` uses.
      4. **The template,** without its first line `#import "restlos.typ": *`.
      5. **The data:** `#let data = json(bytes(```json` + newline + the JSON + newline + ```` ```.text)) ````.
      6. **The application:** `#show: sheet.with(data: data)`.

      Parts 4 to 6 are the same text as in the zip's `plan.typ` and template file.
    - **The JSON writer:**
      - It writes every character outside 0x20–0x7E, and every backtick, as `\uXXXX`, with UTF-16 pairs above U+FFFF. That is valid JSON with the same meaning, and its text holds only ASCII and no backtick, so no data can close the raw block.
      - Call 20's text safety still applies to every text from the plan or the fields.
      - Before writing, the app checks the JSON text: only 0x20–0x7E, no backtick. A failure is an internal error, and nothing is written.
      - Test vectors pin the block's exact form.
    - **Images** are Base64 strings in the JSON, decoded by `@preview/based:0.2.0`. It is MIT-licensed and decodes in its own WASM plugin.
    - **Measured** (one run each, Typst 0.14.2):
      - a 1 MB PNG through `based` in 0.64 s, against 0.54 s as a file;
      - 218 KB of JSON with hostile names in a raw block in 0.51 s, every name back exactly.
26. **The zip.**
    - **One download**, written by the app on the page: store-only, with a CRC32 table, a fixed date, no directory entries and ASCII names.
    - **Its name:** `safeBase` of the heading field and the years, as for the `.ics`.
    - **Its contents,** with fixed English names because code refers to them:
      - `plan.typ`: the main file, written by the app. It imports the library and the template, reads `data.json` and applies `sheet`.
      - `template-{id}.typ`: the template, named after its id, so a project zip of another template never overwrites an author's file.
      - `restlos.typ` and `data.json`.
      - `images/{key}` as ordinary files, so no Base64 and no package.
      - One README in the language of the page: `LIESMICH.txt` or `README.txt`.
    - **The README** starts with numbered steps:
      1. Unpack into a new, empty folder.
      2. Run `typst watch plan.typ`.
      3. Open the PDF in a viewer that reloads.
      4. Change the template where it says `HIER ÄNDERN` / `CHANGE HERE`.

      Then: for new data, unpack a new project zip into a new folder and copy only `data.json` across. For typst.app, upload the unpacked files and make `plan.typ` the main file.
    - **A folder of its own matters:** a template can read every file in its folder, and through a symbolic link even beyond it (Typst issue 5454, a known and open problem). The README says so.
27. **The security rule changes** (the maintainer's decision).
    - **The new wording:** AGENTS.md's "data passed to Typst only as JSON input" becomes, with plan 6: "data reaches Typst only as JSON: a `.json` file, or in a `.typ` a raw block of ASCII-only JSON without a backtick, checked before writing; images in a `.typ` only as Base64 decoded by `@preview/based`".
    - **What follows:**
      - `security.md` and the spec's threat rows change with it.
      - `dependencies.md` lists `@preview/based` as a Typst package of the exported file, pinned to 0.2.0.
      - Call 16's two files and call 17's "decoded by a library function" go.
28. **Typst 0.14 is the lower bound.**
    - **Why:** 0.15 removed `.decode`, `path`, `pattern` and `pdf.embed`, which was the spec's reason for 0.13. 0.14 adds PDF pages as images, which the overlay recipe needs.
    - **Templates** use `json(path or bytes)` and `pdf.attach`, avoid backslashes in paths, and check `sys.version` with an `assert` that names the version needed. A loaded template that declares a lower minimum is accepted.
    - **The checks:**
      - `npm run check` compiles every built-in template in both languages as both outputs, offline, with the dev shell's Typst. The built-in templates use no images.
      - A test fixture compiles a single file with an image against a vendored copy of `based` 0.2.0, through `--package-cache-path`, with its MIT licence under REUSE.
      - Plan 6 also compiles with the newest release (0.15.1), by the dependency-update how-to, or parks that check with a reason.
      - `file-format.md`'s example header moves to 0.14.
29. **Template authors are users.** The research found no study of non-programmers writing Typst. The friction it found lies in `#`, set and show rules, and data access.
    - **The template's shape:**
      - Its first line is exactly `#import "restlos.typ": *`, which the single file drops.
      - Its header comment, `// restlos-template: api=1 typst=0.14 sheet=overview name=…`, comes from the starter; the author keeps it.
      - It defines `sheet(data: …, body)`, applied with `#show: sheet.with(data: data)`, as Typst's tutorial does.
      - Every library name starts with `rl-`, so template names can't clash with it.
    - **The data and images:** a template reaches both only through the library. `data` is a parameter, and `rl-image(data, key)` reads `images/{key}` in the zip and decodes the Base64 in the single file. `rl-field(data, "rows")` stops with a message naming the path, the `api` and the field reference.
    - **The library `restlos.typ`:**
      - whole blocks: `rl-leave-table`, `rl-year-band`, `rl-month-tiles` and `rl-legend`;
      - `rl-t("key")`, which reads the texts the app put into the data in its language, so Typst holds no second catalog;
      - `rl-check(data, sheet: …, api: …)`, which stops in the data's language and says which sheet to choose in restlos (`typ.check.*`);
      - `rl-debug-grid()` for overlays.
    - **The built-in templates** use only the library, so they are the examples.
    - **The starter** is the project zip of the overview with the example plan's data. Its `template-starter.typ` has about 40 commented lines with `HIER ÄNDERN` / `CHANGE HERE`. The comments show the three common mistakes: `#` in markup, a missing `data:`, and a comma in `.with(…)`. It runs under `typst watch` without the app.
    - **The field reference** is generated from the schema: as a developer reference in plan 6, as a help page in the help package.
    - **Loading a template** (plan 7):
      - **The file:** "Vorlage laden…" takes one `.typ`. Its name comes from the header, else from the file name, and a template of the same name can be replaced.
      - **Images:** "Bilder hinzufügen…" on the template's row adds or replaces images. Each is keyed by its file name made ASCII, and a clash after mapping is refused.
      - **The checks:** the app checks the header (`api`, Typst minimum, sheet, size). Any other `import`, `include`, `read(`, `json("` or `image("` gets a notice that the single file has no such files (`typ.portability`).
      - **Exporting:** the row's export writes the project zip of that template with the current data, so an author continues from it.
      - **The help** says to try the single file once after loading.
30. **The data interface** (`api` 1):
    - **One JSON object** with `api`, `sheet`, `language`, `texts`, `period`, `heading`, the sheet's own part and `images`.
    - **Only what the sheet shows** (call 16):
      - the overview: its rows with gap rows, sums, the allowance block, name, date and signatures;
      - the year band and the month tiles: days with shares and kinds, holidays, the printed sources with their names, the allowance when its switch is on, and weeks and alignment.
    - **Amounts** are `{units, text}`: units of 480 per day, plus the text in the data's language. **Dates** are `{iso, text}`. Weekday and month names are in `texts`.
    - **Images** are `{path}` in the zip and `{base64}` in the single file.
    - **Shared layout, not shared code:** the Typst templates and the browser's sheets follow the same sketches.
31. **The Pro version** (version 2) gives Typst `data.json` and `images/…` as files from memory (typst.ts `mapShadow`), in the zip's layout, so one template serves both. It needs no Base64, and so no package. The Pro feasibility test adds a bundled package served without the network.

### Texts

German with informal "du", English in sentence case, ICU, day amounts with a separate count. These replace the check's texts named above, and the builder may refine their wording by the ui-texts how-to.

| Key | German | English |
| --- | --- | --- |
| print.sheetName | {sheet, select, band {Jahresband (A4 quer)} tiles {Monatskacheln (A4 hoch)} other {Urlaubsübersicht (A4 hoch)}} | {sheet, select, band {Year band (A4 landscape)} tiles {Month tiles (A4 portrait)} other {Leave overview (A4 portrait)}} |
| print.sheetHint | {sheet, select, band {Das ganze Jahr auf einer Seite, für die Wand.} tiles {Jeder Monat als kleines Kalenderblatt.} other {Eine Tabelle deiner Zeiträume mit Tagen und Rest, zum Beispiel für deine Führungskraft.}} | {sheet, select, band {The whole year on one page, for the wall.} tiles {Each month as a small calendar.} other {A table of your periods with days and what's left, for example for your manager.}} |
| print.overview.heading | Überschrift | Heading |
| print.overview.headingDefault | Urlaubsübersicht {years} | Leave overview {years} |
| print.overview.headingHint | Zum Beispiel „Urlaubsantrag {years}“, wenn du das Blatt einreichst. | For example “Leave request {years}” if you hand the sheet in. |
| print.overview.rows | Zeiträume auf dem Blatt | Periods on the sheet |
| print.overview.rowLabel | {from}–{to}: {count, plural, one {{days} Tag} other {{days} Tage}}, {kind, select, mandatory {Pflichturlaub} other {Urlaub}}{hasNote, select, yes {, {note}} other {}} | {from}–{to}: {count, plural, one {{days} day} other {{days} days}}, {kind, select, mandatory {mandatory leave} other {leave}}{hasNote, select, yes {, {note}} other {}} |
| print.overview.rowCount | {chosen} von {total} Zeiträumen | {chosen} of {total} periods |
| print.noRows | Wähle mindestens einen Zeitraum. | Choose at least one period. |
| print.overview.signatures | Zeilen für Unterschriften | Lines for signatures |
| print.overview.signaturesHint | Für deinen Namen, deine Vertretung, deine Unterschrift und die deiner Führungskraft. | For your name, your substitute, your signature and your manager's. |
| sheet.overview.stand | Stand: {date} | As of {date} |
| sheet.overview.col | Von · Bis · Tage · Art · Hinweis · Übrig | From · To · Days · Kind · Note · Left |
| sheet.overview.note | {where, select, morning {{date}: {share} vormittags} afternoon {{date}: {share} nachmittags} start {{date}: {share} ab Tagesbeginn} end {{date}: {share} bis Tagesende} other {{date}: {share} (Tagesmitte)}} | {where, select, morning {{date}: {share} morning} afternoon {{date}: {share} afternoon} start {{date}: {share} from the start of the day} end {{date}: {share} until the end of the day} other {{date}: {share} (middle of the day)}} |
| sheet.overview.gap | nicht aufgeführt | not listed |
| sheet.overview.sum | {mixed, select, yes {Summe: {sum} (Urlaub {own}, Pflichturlaub {mandatory})} other {Summe: {sum}}} | {mixed, select, yes {Total: {sum} (leave {own}, mandatory leave {mandatory})} other {Total: {sum}}} |
| sheet.overview.allowance | Kontingent {allowance} · Geplant {planned} · {over, select, yes {{rest} über dem Kontingent} other {Übrig {rest}}} (laut eigener Planung) | Allowance {allowance} · Planned {planned} · {over, select, yes {{rest} over the allowance} other {Left {rest}}} (as planned by me) |
| sheet.overview.footnote | Gezählt werden nur Tage mit Soll; 1 Tag ist ein ganzer Tag Soll. „Übrig“ zieht allen Urlaub bis zum Ende der Zeile ab, auch nicht aufgeführten. | Only days with required work count; 1 day is a full day of required work. “Left” subtracts all leave up to the end of the row, including leave not listed. |
| sheet.overview.sign | Name · Vertretung · Datum, Unterschrift · Datum, Unterschrift Führungskraft | Name · Substitute · Date, signature · Date, manager's signature |
| typ.heading | Mit Typst als PDF | As a PDF with Typst |
| typ.intro | Typst ist ein freies Satzprogramm, das aus einer Vorlage ein PDF macht, auch aus dem Formular deiner Firma. Ohne Typst geht es auch: „Drucken…“ und dort als PDF speichern. | Typst is a free typesetting program that makes a PDF from a template, also from your employer's form. Without Typst: “Print…” and save as PDF there. |
| typ.template | Vorlage | Template |
| typ.templateBuiltIn | Eingebaut: {sheet} | Built in: {sheet} |
| typ.templateSheet | Diese Vorlage nutzt die Daten des Blatts „{sheet}“. Es ist oben gewählt. | This template uses the data of the sheet “{sheet}”. It is chosen above. |
| typ.what | Was möchtest du herunterladen? | What do you want to download? |
| typ.one | Eine Typst-Datei (.typ) | One Typst file (.typ) |
| typ.oneHint | Für die meisten: eine einzige Datei. Typst macht ein PDF daraus, auf typst.app im Browser (mit Konto) oder mit dem Programm Typst auf deinem Rechner. {images, select, yes {Beim ersten Mal braucht Typst Internet, um ein Paket für die Bilder zu laden.} other {}} | For most people: one single file. Typst makes a PDF of it, on typst.app in the browser (with an account) or with the Typst program on your computer. {images, select, yes {The first time, Typst needs the internet to fetch a package for the images.} other {}} |
| typ.next | So geht es weiter | What comes next |
| typ.oneSteps | 1. Bei typst.app anmelden, ein leeres Projekt anlegen und die Datei in die Dateiliste ziehen. 2. Die Datei mit dem Augen-Symbol als Hauptdatei wählen und das PDF herunterladen. Oder mit installiertem Typst: typst compile {file} | 1. Sign in to typst.app, create an empty project and drag the file into the file list. 2. Make it the main file with the eye icon and download the PDF. Or with Typst installed: typst compile {file} |
| typ.zipSteps | 1. Entpacke die Datei in einen neuen, leeren Ordner. 2. Im Ordner: typst watch plan.typ 3. Öffne plan.pdf in einem Betrachter, der neu lädt. Mehr steht in {readme}. | 1. Unpack the file into a new, empty folder. 2. In the folder: typst watch plan.typ 3. Open plan.pdf in a viewer that reloads. There is more in {readme}. |
| typ.download | Herunterladen | Download |
| typ.privacy | Auf typst.app lädst du deinen Urlaub zu einem anderen Dienst hoch. | On typst.app you upload your leave to another service. |
| typ.zip | Ein Typst-Projekt (.zip) | A Typst project (.zip) |
| typ.zipHint | Zum Anpassen oder Schreiben einer Vorlage: Vorlage, Hilfsbibliothek, Daten und Bilder als einzelne Dateien. Entpacke jede Zip-Datei in einen neuen, leeren Ordner. | For adapting or writing a template: the template, helper library, data and images as separate files. Unpack each zip into a new, empty folder. |
| typ.done | {name} heruntergeladen. | {name} downloaded. |
| typ.data | {sheet, select, overview {Die Datei enthält die gewählten Zeiträume, dein Kontingent und den Namen, den du eingibst.} other {Die Datei enthält deinen Urlaub im Zeitraum, {allowance, select, yes {dein Kontingent, } other {}}und die mitgedruckten Kalenderquellen mit ihren Namen.}} Notizen und Vertragsdaten sind nicht dabei. | {sheet, select, overview {The file contains the chosen periods, your allowance and the name you enter.} other {The file contains your leave in the period, {allowance, select, yes {your allowance, } other {}}and the printed calendar sources with their names.}} Notes and contract data are not included. |
| typ.check.sheet (in the data's texts) | Diese Vorlage braucht das Blatt „{sheet}“. Wähle es in restlos unter „Drucken…“ und exportiere neu. | This template needs the sheet “{sheet}”. Choose it in restlos under “Print…” and export again. |
| typ.check.field (in the data's texts) | Die Daten haben kein Feld „{path}“. Diese Vorlage braucht Daten-Version {api} oder neuer. | The data has no field “{path}”. This template needs data version {api} or later. |
| typ.portability | Die Vorlage liest selbst Dateien ({calls}). In der einzelnen .typ-Datei gibt es die nicht. Nimm die Funktionen von restlos.typ. | The template reads files itself ({calls}). They don't exist in the single .typ file. Use the functions of restlos.typ. |
| typ.addImages | Bilder hinzufügen… | Add images… |

The typst.app steps rest on a forum answer about the eye icon, and the waiting issue of the manual checks confirms them. The builder checks the address of Typst's install page.

### User flows

```mermaid
flowchart TD
  M["Datei / Mehr: Drucken…"] --> B["Blatt: Urlaubsübersicht · Jahresband · Monatskacheln, each with a hint"]
  B --> S["The sheet's controls; overview: heading, name, rows (Alle/Keine, count), Unterschriften (off)"]
  S -->|"Drucken…"| P["Sheet mounted, title set, window.print()"] --> BK["Back in the dialog, focus on Drucken…"]
  S -->|"no row ticked"| AL["Alert, focus on the rows"]
  S --> T["Details: Mit Typst als PDF"]
  T --> TV["Vorlage: Eingebaut: {sheet}, or an own template (sets Blatt)"]
  TV --> W2["Was möchtest du herunterladen? Eine Typst-Datei (preset) or Ein Typst-Projekt; descriptions and So geht es weiter always shown"]
  W2 -->|"Herunterladen, .typ"| ONE["One .typ; live line names it"] --> C1["typst.app: empty project, drag in, eye icon, PDF; or typst compile"]
  W2 -->|"Herunterladen, .zip"| ZIP["One .zip: plan.typ, template-{id}.typ, restlos.typ, data.json, images/, README"] --> C2["Unpack into a new folder, typst watch plan.typ"]
  T --> V["Vorlagen…: load, add images, export as project, remove, starter"]
  K["Ctrl+P or the browser's menu"] --> BP["beforeprint: the sheet of the view"] --> P2["The browser prints it"]
```

```mermaid
flowchart TD
  A["Author: plan owner or HR person"] --> ST["Vorlagen…: Startvorlage (zip, example data)"]
  ST --> W["New folder, typst watch plan.typ, edit at HIER ÄNDERN"]
  W -->|"own data"| PZ["A new project zip into a new folder; copy only data.json across"] --> W
  W -->|"employer's form"| NT["Rebuild the form as a normal template with the library's blocks"] --> W
  NT -.->|"alternative"| OV["Overlay: the form as page background, rl-debug-grid(), place values"] -.-> W
  W -->|"error"| ER["Typst gives the line; rl-check and rl-field name the field or the sheet"] --> W
  W --> L["Vorlagen…: Vorlage laden… (template-x.typ), then Bilder hinzufügen…"]
  L -->|"header wrong"| E["Says what: api, Typst version, sheet, size"]
  L -->|"reads files itself"| PN["Notice: use rl-image and data"]
  L --> TRY["Download it once as Eine Typst-Datei and compile it"] --> RS["Stored in the plan or rule set; shared with the rule set"]
  RS --> U["Colleague: opens the rule set, Drucken…, Vorlage, Eine Typst-Datei, Herunterladen"]
  U --> WARN["Warning: a template from a file can read files beside it"]
```

### Scope per plan, from plan 5

5. **`print-view`:**
   - **First, a browser check:** Chromium's PDF and Firefox's BiDi print, mounting in `beforeprint`, page size, the light scheme, backgrounds off.
   - **The engine:** the overview's rows, gap rows, sums and the allowance block.
   - **The page:** the three sheets, the dialog with its one choice and the row list, and the title.
6. **`typst-export`:**
   - **The data:** the data interface (`api` 1) with its reference generated from the schema.
   - **The templates:** the library and the three built-in templates under `templates/`, MIT-0, in German and English.
   - **The outputs:**
     - the single file with its JSON writer, its check and `based`;
     - the zip writer;
     - the Typst part of the dialog with its two buttons and the steps.
   - **The checks:**
     - the compile check in `npm run check` and in the CI shell;
     - the vendored `based` fixture;
     - fuzz tests of the raw block and the header;
     - a perf scenario of the data builder.
   - **The rules:** the new wording of the security rule, and `dependencies.md`.
7. **`typst-templates`:**
   - **Own templates:** the Vorlagen page with load, images, export as a project, remove and the starter; the "Vorlage" select.
   - **Images:** issue 0009 (template images and the `.typ` export), with the reader's checks of magic bytes and SVG.
   - **Notices:** the portability notice and the warning on templates from a file.

Order as listed. If the package must be cut, plan 7 waits with issue 0009 and the help.

### Issues, from plan 5

- **The one-file question** under "Issues" is decided by call 24, so it gets no issue.
- **New, waiting, with plan 5:** filling an employer's fillable PDF form (pdf-lib, a new package) and a CSV of the overview's rows.
- **The waiting issue of the manual checks** gets three more:
  - a store-only zip opened natively on Windows, macOS and Linux;
  - a person following `typ.oneSteps` on typst.app;
  - typst.app with an unpacked project.

### Not checked

All of these are in the research's table "Checks before the design is fixed":
- Typst 0.15.1 and 0.13;
- a zip downloaded from `file://` in the three engines and Firefox ESR 153;
- typst.app uploads;
- an employer's PDF with fields used as a page background;
- whether mounting in `beforeprint` reaches Firefox ESR's print preview.

Plan 5 starts with the last one, and plan 6 with the first two. Whether `typst watch` on Windows can't write the PDF while a viewer holds it open is an assumption of the review, for the help package.

## Plan 5 result: `print-view`

Merged into `wp-exports` as `2cb4829`. Three tasks:
- **Task 1** is the overview's rows in the engine and the worker request `printOverview`.
- **Task 2** is the print root, the mount rules, Ctrl+P and the two wall sheets. It starts with Task 1's minors.
- **Task 3** is the dialog "Drucken…" and the leave overview sheet. It starts with Task 2's minors and a new issue for crowded days on paper.

Task 1 needed one ruling before its review: sorting the rows by first day let Übrig rise from a long own-leave row to a mandatory row inside it. Tasks 1 and 2 were then approved at their first review. Task 3 needed one fix round: a press of "Drucken…" while the newest ticks' answer was on its way printed from the answer, after the click.

The whole-branch review found no Critical or Important point. The click-through in Chromium, Firefox, WebKit and Firefox ESR 153.5.1 found no high point and two medium ones. One fix wave (`adfbca8`) followed. Then `npm run check` (4269 tests) and the full e2e run (Chromium and Firefox 2156 passed, WebKit 788 passed) passed.

What changed against the design and the check:

- **The overview's rows:**
  - Rows are sorted by last day, then first day, then own leave before mandatory leave. Übrig then never rises from row to row, and the last printed row shows what is left.
  - Rows overlap only on a day with both kinds. There a row's Übrig already counts the other row's days up to its own last day, so "Übrig above minus Tage" holds only for rows apart in time.
  - A row's id is its kind and its first day number. It is internal and stable while the row's start stays.
  - A plan without rows prints the overview without rows and without an alert.
- **The sheets:**
  - The wall sheets' heading preset is "Urlaub {years}" / "Leave {years}". The check named only the label, and call 5 uses this preset.
  - The overview and the wall sheets have a heading each. Each is kept for the plan on screen.
  - Rows are 4.9 mm in the year band and 4.0 mm in the overview, so 37 rows fit on one page with the header. Mandatory leave has a 1 mm double frame, which stays readable in black and white.
  - The legend never clips: it takes the lines it needs, and the months move down to the next page.
  - A long heading wraps, and an empty one leaves its line out on every sheet.
  - In a month tile, a share with a slash (such as 1/32) takes the cell's second line at 6 pt, and its letter stands beside the day's number, so the letter is never cut. The year band keeps one line at 7 pt.
  - The window title while a sheet is mounted comes from the mounted sheet's heading.
- **Paper rules:**
  - Print media hides everything but the print root, also dialogs and popovers in the top layer.
  - The rules set the light scheme and `forced-color-adjust: none`, because under forced colours the page turned dark on paper.
- **The press:**
  - "Drucken…" calls `window.print()` only inside the click. While the answer for the newest ticks is on its way and a row is ticked, the button is unavailable for a moment, and a held key that went down then prints nothing.
  - With no row ticked, the alert comes at once. It stands at the start of the rows' fieldset, so it is in view when the fieldset takes the focus.
- **Texts:**
  - The print hint says "als PDF speichern", the browsers' wording, and the English hint adds "scale to fit" for Letter paper.
  - The column heads, the kinds and the signature labels are `select` messages, so no code splits a translation.
  - The rows' fieldset has no `aria-invalid`, which a group doesn't support; the alert describes it.

Left for later, with issues:
- 0104 (tiny shares and a fourth source read badly on paper);
- 0105 (filling an employer's fillable PDF form, and a CSV of the overview's rows), waiting;
- 0102 (bidi controls in source names turn texts around), now with the print heading and name;
- 0097 (manual checks): the three sheets in Firefox ESR, Chromium, Safari and on a phone, the margins, the repeated table header on page 2, and Orca;
- 0073 (perf baselines), now also `overview:longRun` and `printRequest:longRun`.

The next plan starts with what the re-review left:
- With the dialog scrolled down, a press with no row ticked brings the alert into view, but the rows' legend and the fieldset's top outline stay above it. The legend comes into view as well.
- Issue 0104 gets two cases: in the year band, an English weekday with a slashed share cuts "Wk n" on a Monday; in a month tile, a source's number can wrap to a third line that the cell cuts.

## Plan 6 result: `typst-export`

Merged into `wp-exports` as `72c0cef`. Four tasks:
- **Task 1** is the data the templates read: `typstData` in `src/ui/print/typst/data.ts`, its schema, the generated reference `typst-data.md` (`npm run reference:typst`) and the perf scenario `typstData:longRun`. It starts with Plan 5's residuals.
- **Task 2** is the writers in `src/export/typst/`: the single `.typ` file with its raw block of ASCII-only JSON, checked before writing, and the store-only zip with its README. It adds the perf scenario `typstWrite:longRun`.
- **Task 3** is the library `restlos.typ`, the templates overview, band and tiles, and the compile check in Vitest, offline, with the vendored `@preview/based` 0.2.0. It moves `typst` into the CI shell.
- **Task 4** is the dialog's closed details "Mit Typst als PDF": the output choice with its always-shown help, the steps, the privacy and data sentences, "Herunterladen" and the live line, and an e2e that compiles the downloaded file. It starts with Task 3's minors.

Tasks 1, 2 and 4 were approved at their first review. Task 3 needed one ruling before review, so the data carries what the paper draws: line styles, lanes and share spans. It also needed one fix round for a 36-month compile.

The whole-branch review found no Critical or Important point. It checked by hand that a raw block of hostile texts comes back exactly through `typst query`. The click-through compiled 74 downloaded files in Chromium, Firefox, WebKit and Firefox ESR 153 and found no high point and four medium ones. One fix wave (`52c33e4`) followed. Then `npm run check` (4513 tests) and the full e2e run passed: Chromium and Firefox 2195 passed (one restore test timed out under load and passed when run again), WebKit 804 passed.

What changed against the design and the check:

- **The data:**
  - Texts from the plan or the dialog go through call 20's text safety (`safeText`) in the Typst data: lone surrogates, control and bidi characters, line breaks, at most 100 code points. A longer heading is cut in the file but not on the browser's paper.
  - The data gained fields the paper needs and the design didn't name:
    - `period.text`;
    - `wall.legend.calendars[].text` and `.style`;
    - `wall.legend.marks[].kind`;
    - `months[].text`;
    - `overview.stand`;
    - a day's `sources` as `{number, lane, start}`;
    - a day's `shares` as `{kind, from, to}`;
    - the texts `calendar.weekShort` and `sheet.week.1-53`.
  - `day.week` follows each sheet's paper.
- **The files:**
  - Lone surrogates become U+FFFD in both writers, since Typst refuses an escaped one.
  - The writers in `src/export` take a small `TypstFileData`, because `src/export` may import nothing from `src/ui`, types included.
  - A template's CRLF is read as LF.
  - A template id must match `^[a-z0-9][a-z0-9-]{0,63}$`, and zip names refuse `:*?"<>|`.
  - Download names come from the sheet's name, not the heading: "Jahresband_2027.typ", "Urlaubsübersicht_2027.zip". The year band and the month tiles share one heading, and its preset holds the years, so heading-based names collided and repeated the years. The iCal name keeps its pattern, since its preset "Urlaub" holds no years.
- **The library:**
  - `rl-t(data, key, ..args)` reads the data's texts.
  - `rl-wrap` breaks a word wider than its line between its characters with U+200B. For now, `rl-text` is a block through it.
  - The built-in templates use only Typst's embedded fonts. The tests compile with `--ignore-system-fonts`: an unknown font family is a warning that fails them, but a single missing character compiles without a warning.
  - What still differs from the paper, documented in typst-export.md:
    - black source lines, because the data has no colours;
    - Libertinus Serif against the browser's sans;
    - holiday names cut without an ellipsis;
    - off days muted grey;
    - every amount on a tile's second line when one share there has a slash.
  - The overview's rows follow the paper's height, so a 36-month overview takes 5 pages, as on paper.
- **The dialog:**
  - "Herunterladen" goes through the same press as "Drucken…":
    - it is unavailable while the answer for the newest ticks is pending;
    - with no row ticked it shows the alert;
    - a double press and a held key download once.
  - A worker that dies while the dialog is open shows the engine error at once. With a dead worker, neither press prints or downloads anything on any sheet, as print.md's "The worker failed" says.
  - The details' open state is set once as they appear. Before, `open={…}` closed them again when a radio was chosen before the `toggle` event arrived.
  - Opening or closing the details keeps the live lines.
  - The sheet becomes the preset only after its press succeeded.
  - "Herunterladen" and "Download" carry soft hyphens, since at 320 px with a 32 px root neither word fits on one line.
- **Texts:**
  - The intro no longer names the employer's form, since the dialog has no own templates before plan 7.
  - The data sentence names calendar sources only when they are printed.
  - Step 3 says to run the command in a terminal in the download's folder.
  - The zip hint names images only "if the template has any".
- **Security and docs:** AGENTS.md's security rule and the security.md row were moved and reworded in one commit, since the old wording was false once the raw block existed.

Left for later, with issues:
- 0106 (the Typst export checked with other Typst versions), new: Typst 0.13 and 0.15.
- 0097 (manual checks), now also:
  - native unpacking on Windows, macOS and Linux;
  - typst.app;
  - Safari keeping the space in a download's name;
  - the dialog's right edge in Firefox ESR dark at 375 px.
- 0073 (perf baselines), now also `typstData:longRun` and `typstWrite:longRun`.
- 0088 (dialogs at 200 % text on a phone's width): "Drucken…" breaks inside the word at 320 px with a 32 px root.
- 0102 (bidi controls turn texts around): the browser's paper keeps a right-to-left override in the heading. The Typst data removes it.
- 0009 (template images and the `.typ` export): criteria 1 and 2 are ticked.

The based package in `tests/fixtures/typst/packages/` was copied from Typst's package cache. Its SHA-256 sums in dependencies.md were not compared with the tarball on packages.typst.org.

The next plan, `typst-templates`, starts with:
- `rl-text` inline again, with `rl-wrap` as the block a template asks for where a heading or name stands alone. typst-export.md says both, and names the U+200B inside an overwide word.
- pdf-with-typst.md's size-budget sentence: the templates are bundled now.

Plan 7 must also settle:
- **Image keys:** a stored image's name can be any 1–200 characters, but zip names are printable ASCII. It needs a key rule, with Windows-reserved names such as `aux.png` in mind.
- **The Typst version:** the header's `typst=0.14` against file-format.md's `typst: ">=0.14"` range. A stored template has no `sheet` field, so the loader reads it from line 2.
- **The api check:** `checkedTemplate` requires equal api versions, while `rl-check` accepts data of the template's api "or later". Pick one meaning and state it in both places.
- **A UTF-8 byte order mark** at a template's start: strip it, or refuse it with a message.
- **Portability:** the single file can't carry an own template that imports other local files. The portability notice says so.
- **Colours:** api 1 has no source colours. Adding them later keeps the version.

## Plan 7 result: `typst-templates`

Merged into `wp-exports` as `746bc54`. Five tasks:
- **Task 1** is the template data in the plan file: Plan 6's residuals (`rl-text` inline, `rl-wrap` as the block; the api check exact), the image key `imageKey` (`src/engine/file/image-key.ts`), the reader dropping only an image that fails its check (the Error `imageDropped` with its reasons), keys compared ignoring case with trailing dots trimmed, and `rl-image` with a box for an unknown key.
- **Task 2** is the template edits `templateAdd`, `templateReplace`, `templateRemove` and `templateImages` as undo steps, with the EditFailures `template`, `templates`, `unknownTemplate` and `fileBytes`, `TemplateMeta` and the request `template(id)`. It starts with Task 1's minors: the SVG scan also refuses namespaced and `&#`-escaped content.
- **Task 3** is the starter template `starter-de.typ` / `starter-en.typ` with its committed data from the example plan (`npm run reference:typst`), "Startvorlage.zip", and its compile test.
- **Task 4** is the "Vorlagen" page of the print dialog: load, same-name replacement after an inline confirmation, images, export as a project zip, remove, the starter's download, Ctrl+Z and Ctrl+Y on the page. It fixed the worker build, broken since Task 2 by a literal `<!--` in the inlined worker, which only the e2e run's build catches.
- **Task 5** is the "Vorlage" select (shown only with own templates; choosing one sets Blatt; reset when Blatt changes or the template goes or turns unusable), `typ.foreign` under it, "Herunterladen" with the chosen template fetched inside the press, the SPEC move of "Own templates", and a check in `npm run check` that no `.ts` file under `src/` holds `<!--`, `<script` or `</script`. Issue 0009 (template images and the `.typ` export) is done.

Tasks 1 to 5 each needed one fix round at most: Task 1 a case-only key clash, Task 2 a template whose first line isn't the library's import, Task 4 tests of the row export's press rules, Task 5 the select's built-in value, which a template id from a file could equal.

The whole-branch review found two Important points: a plan file's template whose header names another api than its field was offered as usable and failed silently on download, and the Vorlagen page's export had no warning beside it. The click-through compiled about 40 downloaded files in Chromium, Firefox, WebKit and Firefox ESR 153 and found no high point and four medium ones. One fix wave (`ff162cc`, `5c2ee88`) followed; its re-review found nine of ten points fixed. Then `npm run check` passed (4799 tests), and the full e2e run in Chromium and Firefox passed 2228 tests but failed the shell test in both: the built file held `fetch(` from a dependency of the dialog and the page named `fetch`, which no task's e2e run had covered. `71bc156` renamed it and made `npm run check` refuse `fetch(` in `src/`. Then `npm run check` (4803 tests), the shell, typst-templates and print specs in all three engines, and WebKit's whole suite (813 passed) passed.

What changed against the design and the check:

- **The plan file:**
  - A dropped image is an Error, as every drop in file-format.md, so the open asks "Open without these parts". FINGERPRINT_FORMAT stays 1.
  - A template edit whose plan file, written compact, would exceed `LIMITS.fileBytes` is refused (`fileBytes`); removals are never refused, and a no-op replace passes. So "20 templates at their limits" can't exist, and the perf scenario `templateEdit:add` adds 16 just under 10 MB.
  - An edit re-reads only the edited template; the id is checked against the others.
  - `TemplateMeta.sheet` is set only when the writers take the template: line 1 is the library's import and line 2's header names the template's own api.
- **The page and the select:**
  - Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z undo and redo on the Vorlagen page, which dialogs otherwise leave alone.
  - The page shows `typ.trust` above the list while the plan has templates, named by each export button; `typ.foreign` stays under the select for the chosen template.
  - The page keeps an always-shown help line on loading; the live line after a load says the template is chosen under "Vorlage"; the README ends with the way back (load `template-….typ`); a project's `plan.typ` is refused with its own sentence (`project`).
  - A header name outside letters, digits, spaces, `.`, `_` and `-` is refused with `name`, whose text names both rules; the header grammar stays.
  - A picked image whose key differs from a stored one only in case keeps the `key` refusal: replacing it would break the template's `rl-image` call that names the old case.
  - An image pick is refused before reading when its files' sizes would take the template over 2 MB; at 20 templates a file of the same name still replaces its template.
  - A writer that throws, or an answer for a template that left, turned unusable or changed its sheet meanwhile, says so (`main.engineFailed`, `gone`, `changed`).
  - The built-in choice has the empty value, which no template id can be.
  - The "Vorlage" select fits the dialog at 320 px with a 32 px root through a rule of the print dialog; WebKit's field clips sideways. The Select control's own `12rem` minimum stays, because changing it changes the gallery screenshots.
- **Texts and docs:** security.md has a threat row for own templates; test-strategy.md names the starter's and the own template's compiles; architecture.md names the inline-script check.

Left for later, with issues:
- 0107 (a forced close of a dialog asks its owner twice), new: Chromium and Firefox ESR send an uncancelable `cancel` and then `close` on a second Escape without a click or key between; `Dialog.svelte` asks the owner for both, so the Vorlagen page closes the whole dialog and a confirmation leaves the page. The e2e test calls only `close()`. Every paged dialog is affected.
- 0073 (perf baselines), now also `readTemplates:images`, `templateEdit:add`, `templateLoad:large` and `templateImage:encode`.
- 0029 (the build and e2e in CI): the build itself runs only with e2e; `npm run check` now refuses the sequences that break it.
- 0088 (dialogs at 200 % text on a phone's width): the calendar file dialog's time zone select keeps the Select control's `12rem` minimum.
- 0090 (saving a large compact file writes one over the limit): a template edit is refused when the compact file would exceed the limit.
- 0097 (manual checks), now also an own template on typst.app.

Notes for later work:
- The data's api check is exact: the first raise of `TYPST_API` makes every stored template unusable unless that change keeps an api-1 data writer or says how to update a template. `typ.unusable` then also needs a text for an older template, which says "newer" today.
- `gone` also shows when `app.template` answers nothing while a save runs, and a false edit shows `main.engineFailed` then; both are rare in the modal dialog.
- The help package's page on own templates should get a topic ID that doesn't promise a PDF from restlos, such as `typst-templates`, and show the overlay on an employer's form with `rl-image` and a stored image, so it stays portable into the single file.

The work package's hand-off starts with issue 0107.

## Hand-off

**Base:** `wp-settings-recovery` at `89a6c6e`, which still waits for the maintainer's merge, as does its base `wp-calendar-sources` at `9182bf0`. After those merges, `wp-exports` is rebased with `git rebase --rebase-merges --update-refs --onto main 89a6c6e wp-exports`.

**Head:** the commit that adds this section, on `901a8aa`. The package was reviewed as a whole against its base, and the findings were fixed in five commits, `abf64ea` to `901a8aa`, and the spec's status line in the commit of this section. `npm run check` passed with 4810 unit tests. `npm run test:e2e` passed in Chromium and Firefox with 2230 tests passed and 62 skipped, and in WebKit with 813 passed and 333 skipped (the specs' own WebKit skips).

### What the package changes

- **A calendar file of the plan's leave.** "Als Kalenderdatei exportieren…" in the File and More menus opens a dialog with the title, whole days or times, stretches, holidays, the half-day times and the zone, and a preview. Each event comes from the charged spans and has a stable `UID`, so a calendar updates instead of doubling. Reference: `calendar-file.md`.
- **Leave from another plan from an own `.ics`.** restlos reads its own calendar file back exactly, as a source of "Urlaub aus anderem Plan", with notices for what a calendar changed and the limits of a calendar.
- **A calendar source's file.** "Als .ics exportieren…" on a row of the Kalenderquellen dialog writes the source's entries, with repeats as series where calendars agree and single days of the chosen months otherwise. A source added from that file shows "Wie exportiert".
- **Print with one sheet.** "Drucken…" prints one sheet the person chooses: the leave overview (the periods' rows, gap rows, sums and the allowance block), the year band (A4 landscape) or the month tiles (A4 portrait), through the browser's own print. There is no invented leave request: the overview is the neutral table a person hands in or copies into the employer's form. Reference: `print.md`.
- **Typst.** The print dialog's closed part "Mit Typst als PDF" downloads the chosen sheet as one `.typ` file (the library, the template, the data as a raw block of ASCII-only JSON, images as Base64 decoded by `@preview/based`) or as a project zip, with always-shown help on which to choose and the steps to make the PDF with Typst 0.14. restlos makes no PDF itself. The data interface (api 1) has a reference generated from its schema (`typst-data.md`); the library `restlos.typ` and the templates overview, band and tiles sit under `templates/typst/`, MIT-0. Reference: `typst-export.md`; reasons: `pdf-with-typst.md`.
- **Own Typst templates** stored in the plan file or rule set: the "Vorlagen" page of the print dialog loads a template, adds images (issue 0009, template images and the `.typ` export, done), exports a template as a project, removes it and downloads the starter template; a "Vorlage" select chooses the template for "Herunterladen", with a warning that Typst runs it on the person's computer.
- **The engine and the checks:** the leave events, the overview's rows, the template edits as undo steps with their size limits, image keys and the image checks (magic bytes, an SVG scan); the Typst compile tests in Vitest with the vendored `based` and `typst` in the CI shell; `npm run check` refuses source text that would break the single-file build or reach the network; perf scenarios for every new path of variable size.
- **The security rule** in AGENTS.md and `security.md` says how data reaches Typst: a `.json` file, or in a `.typ` a raw block of ASCII-only JSON without a backtick, checked before writing, and images only as Base64 decoded by `@preview/based`. This follows the maintainer's decision on the single file; the wording is the maintainer's to confirm.
- **Docs:** the reference pages `calendar-file.md`, `print.md`, `typst-export.md` and `typst-data.md`, the explanation `pdf-with-typst.md`, rows in `security.md`, `architecture.md`, `file-format.md`, `test-strategy.md`, `build-and-ci.md`, `dependencies.md` and the glossary; the spec's export, print and template sections moved out of the spec.

### The calls

The amendment "One sheet, the leave overview and the Typst delivery" records the maintainer's decisions on print and Typst and the calls built on them. Each plan's result above lists what changed against the design and the check, with the rulings each plan made: Plan 1 result to Plan 7 result. The package fix made these calls:

- The package fix covers issue 0107 (a forced close of a dialog asks its owner twice) and every finding of the package review: each is small and the package's own, and the module moves and the ESLint rule keep later packages from leaning on the calendar writer's files.
- A source's calendar file is promised to read back only within the iCal reader's budgets (`REPEAT_STEPS`, `SERIES_STEPS`, `LIMITS.sourceDays`); bounding the export by the reader's own step count is issue 0108 (a source's calendar file can exceed what the iCal reader takes back), since it needs the reader's count on the writer's side.
- The UI labels stay as the design's UX check fixed them ("Als Kalenderdatei exportieren…" for the plan, "Als .ics exportieren…" on a source's row, "Exportieren" in the calendar dialogs, "Herunterladen" in the Typst part); only the Typst part's done sentences take the app's form "Heruntergeladen als {name}." / "Downloaded as {name}.". The help package can weigh the names together with the user docs. The device settings' "Einstellungen als „{file}“ heruntergeladen." keeps its form, which names what was downloaded; it belongs to the settings package.
- Issue 0010 (iCal import and export of calendar sources) goes back to open with an empty branch: its two open criteria, "Update source" and the tests with real exports, are not this package's, and the branch disappears with the squash merge.
- The shared helpers sit in `src/export/text.ts` (`safeText`, `wellFormed`, `MAX_CODE_POINTS`) without a re-export from the calendar writer's `text.ts`, the months window of the three calendar pages in `src/ui/export/months.ts`, and `fileYears` beside `safeBase` in `src/ui/files/names.ts`.
- ESLint's engine rule forbids all of `src/export/` and tells the engine's own `src/engine/export/` apart by how far the import path climbs; the Typst writers may import neither the calendar writer's place and clock modules nor the iCal reader.
- The glossary's "Vorlage" also names the select's built-in templates and the "Startvorlage", because the UI uses "Vorlage" for both.
- `isPress` also refuses, in the two calendar dialogs, a click from a key repeat that nothing took, as "a held key presses once" in `calendar-sources.md` says; no way to reach their "Exportieren" that way was found.
- The spec's "Architecture, technology and tests" status line names the built outputs (`.ics`, print CSS, `.typ`, the plan file's JSON); the PDF made in the page belongs to the Pro HTML (version 2), the HTML copy to version 3.
- The perf gate passes; `icsSource:readLimits` runs at +3.1 % / +3.7 % over its baseline, close to the 5 % limit, which the baselines of issue 0073 (perf baselines for the edit scenarios) can take into account.

### Issues

- **Waiting for the maintainer:**
  - 0073 (perf baselines for the edit scenarios): the scenarios of this package have no baseline yet; recommendation: write all entries at once.
  - 0097 (manual checks of the calendar file and the print): calendar programs, paper from three browsers and a phone, native unpacking of a zip, typst.app, Orca; recommendation: start with Google Calendar and Thunderbird.
  - 0105 (fill an employer's PDF form, and a CSV of the overview's rows): a new package (pdf-lib) or none; recommendation: the CSV first.
- **Opened:** 0098 (a device time zone that Intl doesn't know), 0100 (settings taken from another tab are not stored), 0101 (a weekly series read back exports as days), 0102 (bidi controls in source names turn texts around), 0103 (the iCal import page ignores the file's zone), 0104 (tile letters and a fourth source on paper), 0106 (the Typst export checked with other Typst versions), 0108 (a source's calendar file can exceed what the iCal reader takes back).
- **Closed:** 0009 (template images and the `.typ` export), 0099 (the iCal import page and another tab's half-day times), 0107 (a forced close of a dialog asks its owner twice).
- **Back to open:** 0010 (iCal import and export of calendar sources): this package delivered its export criteria; "Update source" and the tests with real exports stay.
- **Updated:** 0029 (run the build and e2e tests in CI), 0055 (move the spec into the docs), 0088 (dialogs at 200 % text on a phone's width), 0090 (saving a large compact file writes one over the limit), 0091 (a worker that stops answering without an error).

### Next

The next package is the help: the user docs in German and English that feed the in-app help, including "Create your own PDF template" with the overlay on an employer's PDF form as the alternative to a normal Typst template.
