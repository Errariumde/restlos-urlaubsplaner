---
status: open
priority: 1
area: calendar sources, iCal
branch:
created: 2026-10-18
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# iCal import and export of calendar sources

## Problem

The file-format branch stores calendar sources as entries (a date or a repeating `match`) and no longer keeps iCal text. Reading `.ics` files into such entries and writing sources and plans back to `.ics` is still missing. The maintainer decided how it should work on 2026-10-18; this issue keeps those decisions until the iCal branch builds them.

## Context

- `docs/dev/en/reference/file-format.md`, "Calendar sources".
- `docs/SPEC.md`, "Multiple calendar sources (iCal)" and ".ics export" (updated in the file-format branch).
- Issue 0006 (other-plan sources include mandatory leave): its `.ics` criterion moved here.
- The import as built: `docs/dev/en/reference/ical-import.md` (the reader) and `docs/dev/en/reference/calendar-sources.md`, "iCal import" (the Kalenderquellen dialog's import page).

## Acceptance criteria

- [x] **Import once.** The user chooses which events to keep; the result is stored as entries; the `.ics` file is not kept.
- [ ] **"Update source"** imports again; its preview shows the differences with checkboxes, marks entries the user changed and doesn't preselect those for replacement.
- [x] **The user chooses the meaning, as easily as possible.** The preview groups events by name (twelve "Schulferien" events or a repeating "Elternabend" are one decision) and offers every source type, including "Time off needed". Nothing is guessed silently; events that don't fit (for example 10:00–14:00, or shorter than `minUnit`) are the user's decision. As built, the import page offers the five types other than "Leave from another plan", which a calendar file of restlos gives through "Urlaub aus anderem Plan…".
- [x] **Defaults from the half-day times.** The half-day times are a device setting that the import and the export dialog show and can change: the morning (08:00–12:00 by default) and the afternoon (12:30–16:30 by default); the full day runs from the morning's start to the afternoon's end. Changed times are remembered on the device, never in the plan. All-day events become full days; a timed event that ends by the morning's end suggests "½ start", one that starts at the afternoon's start or later "½ end", one that covers the whole full day a full day; any other gets no suggestion. As built, the import page shows the half-day times, suggests from them and remembers changed times on the device; the dialog of the calendar file shows and changes them too (`docs/dev/en/reference/calendar-file.md`, "The dialog").
- [x] **Time zone only during the import:** the browser's by default, changeable in the import dialog, never stored.
- [x] **Repeats.** Simple repeats (weekly on weekdays, yearly on a date, with an end) become a `match`; anything else (exceptions, complex rules) is expanded to dates for a period chosen at import, and the preview says so; iCal exceptions become `except`. As built, the reader and the source do all of this, the import page shows the months to choose when a group's repeats are expanded, and the group's line then says ", wiederholt sich, nur in den gewählten Monaten" (`docs/dev/en/reference/calendar-sources.md`, "Groups").
- [x] **Export.** Every source can be exported as `.ics`, so the user doesn't maintain it in several programs: a `match` becomes a repeating event where iCal can express it, otherwise dates for a chosen period. Half days are timed events at the half-day times, other shares get proportional times on the morning and afternoon blocks, and full days are all-day events unless a checkbox in the export dialog writes them at the full day's times. Every event carries its share and part in the title plus `X-RESTLOS-TAKE`, `X-RESTLOS-PART` and `X-RESTLOS-TYPE`, so restlos reads its own export back exactly; an event of a plan's leave carries `X-RESTLOS-SPAN` instead of these three. This marks mandatory leave for re-import as "Leave from another plan" (the `.ics` criterion of issue 0006, other-plan sources include mandatory leave). As built, a plan's leave and holidays are exported from a dialog (`docs/dev/en/reference/calendar-file.md`), with `X-RESTLOS-SPAN`, share and place in a title only where an event is partial, and the text on random ids, and "Urlaub aus anderem Plan…" reads that file back with its mandatory leave (`docs/dev/en/reference/calendar-file.md`, "Reading back"). Every source but leave from another plan, whose plan's file holds it, is exported from its row in the Kalenderquellen dialog (`docs/dev/en/reference/calendar-sources.md`, "Export"): a plain yearly date and a fixed range on weekdays become series, everything else dates for the chosen months; the title is the entry's name, else the source's, and the share and part travel in `X-RESTLOS-TAKE` and `X-RESTLOS-PART` only. "Aus iCal-Datei…" reads such a file back "Wie exportiert", with each event's share and part (`docs/dev/en/reference/calendar-file.md`, "A source's file"). A weekly series read back is a range between two dates, which a new export writes as its days (issue 0101, a weekly series read back exports as days).
- [x] **Limits** for the import: file size and number of events, refused or skipped with a message.
- [ ] Tests with real example files from Google, Outlook and Thunderbird (spec, "Test strategy"). As built, the test fixtures are hand-written files in the shapes of those exports; a test with real exports needs a person, which issue 0085 (manual checks of the Kalenderquellen dialog) holds.

## Notes

`wp-calendar-sources` delivered the import: the iCal reader, the source built from the chosen groups and the Kalenderquellen dialog's import page, as the criteria above say where they are ticked or say "As built". "Update source", the preview's text for expanded repeats and the tests with real exports stayed open.

`wp-exports` delivered the export criterion: the calendar file of a plan's leave and its reading back, and the export of every other source from its row, read back "Wie exportiert". "Update source" and the tests with real exports stay open, so the issue is open again without a branch.

**Half-day times in version 1 (decided by the maintainer on 2026-11-22).** An export that writes half days as all-day events shows them as full days to everyone who reads the calendar, which is too large a flaw for version 1. So a simple form of the maintainer's extended option B comes into version 1, as the criteria above state: two half-day times as a device setting, editable in the import and the export dialog; the full day derived from them; full days as all-day events by default, with a checkbox for the full day's times; other shares at proportional times on the two blocks.

Later, the full feature: a default mapping the user can change, and times changed by hand for single days. Points to solve then:

- one working-day layout (time blocks) serves both directions and finer steps better than a table per share;
- events that don't fit go to the preview.

### Feasibility branch, 2026-10-24

Decided on the `feasibility` branch, after research and a review of the `UID` concept. The "Export" criterion above must follow decision 5 below: the `UID` is not the contract ID with the date.

**Decision 5: the `.ics` `UID`.** It is a one-way hash of the plan's random `id` and everything the exported event says, and random where the browser has no WebCrypto. The reasons are in `docs/dev/en/explanation/calendar-file-choices.md`, the form in `docs/dev/en/reference/calendar-file.md`, "Ids". For the export of a source, which isn't built:

- **What goes in:** besides the plan's `id` and the event's kind, the source's `id`, its date or dates or repeat rule, its share and part, and later option B's times (the section "The exact `UID` form" below has the form).
- **The trade-off, accepted:** apps that update events by `UID` (Google's re-import reportedly does, and Nextcloud's coming "replace" import should) show a changed day twice, old and new, instead of updating it. The workflows the help recommends (empty and import, subscription) aren't affected.
- **Fallback without WebCrypto:** the export dialog of a source says the same as the one of a plan's leave (`ics.noHash` in `src/ui/i18n/`).

**Decision 6: workflows for the help.** The export's design and the help's calendar workflows belong to this issue. For CalDAV calendars such as Nextcloud the maintainer chose:

1. A separate calendar for restlos, emptied and filled again after a change.
2. As an option, subscribing to the exported file through a share link of a synced Nextcloud folder. The link is public; the help says so.

**Findings of the `UID` review** (findings 2 to 8; finding 1 led to decision 5):

- **Deleted events may block the same `UID`s.** Nextcloud keeps deleted events in a trash bin, and Google reportedly skips re-imported `UID`s it deleted before. The research found that Nextcloud handles a deleted and re-imported event; Google is documentation only. The feasibility tests check it in the maintainer's setup: a re-import after deleting every event in Thunderbird (the deleted events sit in Nextcloud's trash bin). If that fails, the help says "delete the calendar, not its events".
- **The plan's `id` isn't always unique.** A plan file copied in the file manager, or handed to a colleague and saved, keeps its `id`, so two people's leave can share `UID`s in a team calendar. Mitigation: the help says to share rule sets, not plan files (as the spec already does); the bundled examples are saved under a new `id`.
- **Consecutive plans overlap.** Plan 2027 (January 2027 to January 2028) and plan 2028 both contain the closure around New Year. Fix: a plan's export writes only what this plan charges, never the days of a "Leave from another plan" source, as the counting model does.
- **The key must be encoded unambiguously and never change.** IDs may contain any character, so fields are joined as a JSON array with a version tag, a `match` gets a fixed form for the key, and test vectors pin the result.
- **The engine is synchronous, WebCrypto isn't, and WebCrypto needs a secure context.** Decision 5 calls WebCrypto in the export step, with random `UID`s as the fallback.
- **A repeating entry is written in one form only** (`RRULE` or dates), or its `UID`s change between exports. An event never changes under its `UID`, so a rising `SEQUENCE` isn't needed.
- **What goes into the hashed text needs a fixed list per kind of event:** a holiday exported along (its rule's `id` and the date), a stretch exported as one event (its dates), a source exported on its own (its own scope, so it can't match the same days in a plan's export), option B's time blocks.
- The exporter checks that every `UID` in a file is unique, with a property test over random plans (finding 1: the format allows several entries of one source on the same date, for example `examples/plans/muster-ag-2028.urlaub.json` on 2027-12-24).

Fine as designed: several events on one day, since their kind and content differ; colleagues' plans with their own random `id`s; rule `id`s, which "Update rules from rule set" keeps; "Save as", where subscriptions and the empty-and-import workflow come out right and only a re-import over the old events duplicates them (a help note); privacy, since a `UID` reveals nothing the event's date doesn't.

**Calendar research** (24 October 2026; source code, bug trackers, specs and vendor documentation read, nothing run):

- **Thunderbird** never updates an existing event on import. The import refuses an existing `UID`, and according to its code (`CalendarFileImporter.sys.mjs`) it stops at the first refused event. `SEQUENCE` makes no difference. [Bug 325449](https://bugzilla.mozilla.org/show_bug.cgi?id=325449) has been open since 2006.
- **Nextcloud's web import** refuses existing `UID`s and adds only new ones. A "replace existing events" option (`supersede`) was approved on 2026-10-22 (calendar PR #8483) but isn't released (released since, see "Calendar research, 2026-11-29" below). See also [calendar #1508](https://github.com/nextcloud/calendar/issues/1508).
- **Nextcloud subscriptions** to a share link (`/download`): read-only, refreshed daily by default. On Android, DAVx5 hands them to ICSx5; in Thunderbird the user adds them by hand. Private addresses are blocked unless `webcalAllowLocalAccess` is set.
- **Google** reportedly updates by `UID` on re-import (documentation only) but doesn't remove deleted days; import limit 1 MB ([Google Calendar import](https://support.google.com/calendar/answer/37118)).
- **Outlook:** classic Outlook duplicates on import into an existing calendar and opens a file with `X-WR-CALNAME` as a new calendar ([MS-STANOICAL](https://learn.microsoft.com/en-us/openspecs/exchange_standards/ms-stanoical/2637212b-2ddc-4706-8202-c796fb3f748b)). Outlook.com refreshes subscriptions about every 3 hours.
- **Apple** doesn't update on import.
- **iTIP** (RFC 5546) only covers mail invitations.
- **RFC points** ([RFC 7986](https://www.rfc-editor.org/rfc/rfc7986), RFC 5545, RFC 5546): a stable, unique `UID` that identifies nothing; `METHOD:PUBLISH` without `ORGANIZER` and `ATTENDEE`; `NAME` / `X-WR-CALNAME`; `REFRESH-INTERVAL` for subscriptions.
- **The only workflow that works in every app:** a separate calendar, deleted and imported again after a change.

### Feasibility results, 2026-11-02

- The calendar test (T4 in Thunderbird and Nextcloud) was dropped by the maintainer; nothing about calendars was tested. So whether `UID`s in Nextcloud's trash bin block a re-import is still open.
- Until that is checked, the spec's help text recommends workflow 1 in its safe form: **delete the restlos calendar and create it again** before importing a new export, instead of emptying it. If the trash bin turns out not to block re-imports, emptying is enough again.
- `crypto.subtle` exists on `file://` in Firefox ESR 153, Firefox 159 and Chromium 147 (a SHA-256 digest works), so the random-`UID` fallback isn't needed in these browsers; it stays for browsers without a secure context.

### Calendar research, 2026-11-29

Read again for the help's how-to `calendar-apps` (getting the leave into a calendar app): Nextcloud Calendar 6.7.0 released the "replace existing events" import as the switch "Overwrite existing events", off by default and only with Nextcloud 34.0.5 or newer; Thunderbird's bug 325449 is still open; Google's help still says nothing about a re-import. `docs/dev/en/reference/calendar-file.md`, "Calendar apps", has each fact with its source. Decision 6 and the recommendation of the feasibility results above stay: a changed day has a new `UID`, so an import that replaces matching events still keeps the old day.

### The calendar check, for when this issue runs it

The calendar check that the feasibility run dropped (`docs/feasibility.md`, "Calendar re-import") is still open. Its steps, so this branch can run it:

- Make two `.ics` files of one fictional plan. Version 2 differs from version 1 in four events: one day moved, one full day turned into a half day, one day deleted and one added.
- I1: import version 1 into an empty throwaway calendar.
- I2: import version 1 again.
- I3: import version 2.
- I4: delete all events (in Nextcloud they go to the trash bin) and import version 2.

### The exact `UID` form

The finding "The key must be encoded unambiguously and never change" leaves the exact form to this issue. Leave and holidays are built; `docs/dev/en/reference/calendar-file.md`, "Ids", has their keys and test vectors pin them. For a source's entry the form is `["restlos-ics-1", plan id, "source", source id, name as stored, DTSTART, DTEND, RRULE or null, EXDATE list, take, part]`. The SHA-256 of a key gives the `UID`: its first 32 hex digits, written as 8-4-4-4-12.

- **Leave has no rule or source in its key, and no key has the title or the language.** The reasons are in `docs/dev/en/explanation/calendar-file-choices.md`.
- **`X-RESTLOS-SPAN` replaces TAKE and PART for leave,** which can't give a span in the middle of a day back.
- **The plan's `id` stands in clear in `X-RESTLOS-PLAN`,** unlike in the `UID`: without it an import into the same plan can't be refused. It is random and says nothing about the person.

### Calendar names read back

The iCal reader gives `X-WR-CALNAME` as ical.js does, which doesn't undo the escapes of an unknown property: the name "a, b" reads as "a", a backslash, ", b". Reading restlos's own file back needs the name without escapes.
