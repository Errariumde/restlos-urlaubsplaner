---
status: waiting
priority: 3
area: calendar sources, accessibility, browsers
branch:
created: 2026-11-23
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Manual checks of the Kalenderquellen dialog

## Problem

These things in the Kalenderquellen dialog need a person: automation can't hear what Orca says, it couldn't type into a time field of the iCal import page in the Firefox ESR, and it has no accounts to export real calendars from.

- **Orca and the rows:** the rows are a fieldset "Im Kalender zeigen" ("Show in calendar"), which also wraps each open panel: the name field, the colour radios and the move and remove buttons. Does Orca announce the legend for those controls too, where it names nothing they do?
- **Orca and the extents:** each checked group's extent select is named after its group, such as "Herbstferien Umfang". Does Orca read that name, and the value, when it tabs through the groups?
- **Orca and the live line:** does Orca read each result the live line states, such as "„Kita“ hinzugefügt. 8 Tage übrig.", once, and nothing when it empties on a change of page?
- **Orca and a radio group's error:** the error of "Was bedeuten diese Termine?" ("What do these events mean?"), "Wähle aus, was die Termine bedeuten." ("Choose what the events mean."), is in the fieldset's description and in each radio's. Press "Hinzufügen" on a file with groups and no meaning chosen: is the error read twice when the focus enters the group?
- **Orca and the add buttons while a file is read:** in firefox-esr, focus "Aus iCal-Datei…" ("From an iCal file…"), press Enter and pick a large file. Does Orca announce the button's change to unavailable (`aria-disabled`) and back? Does `aria-busy` on the add area keep the live line's "„{file}“ wird gelesen…" ("“{file}” is being read…") quiet?
- **Real exports:** the iCal tests read hand-written files in the shapes of exports from Google Calendar, Outlook and Thunderbird. Export a calendar with single events, all-day and timed events and a repeating event from each of the three, import each file on the Kalenderquellen dialog's iCal import page, and note what the page shows: the groups with their names, extents and repeats, the months asked for, and the skipped events with their reasons.
- **Firefox ESR and typed times:** on the iCal import page, in "Halbtagszeiten" ("Half-day times"), type a time with the number keys into "Nachmittag bis" ("Afternoon to") and leave the field. Does the field's value change, does `change` fire, and is the file read again, so that "Ganzer Tag: …" and "Standardzeiten" follow? Only the import page is left to check; in the settings dialog typing works. Try a 12-hour and a 24-hour field (the browser's locale decides), and put the focus on the hour segment, not on AM/PM, where digits do nothing.

## Context

- The dialog: `docs/dev/en/reference/calendar-sources.md`; the rows are `src/ui/plan/sources/SourceRow.svelte` in `src/ui/plan/sources/SourcesDialog.svelte`, the groups `src/ui/plan/sources/IcsGroups.svelte`, the time fields `src/ui/half-days/HalfDayTimes.svelte`, which the settings dialog (`docs/dev/en/reference/settings.md`) shows too.
- `npm run orca` prints the steps of the screen reader check, and `npm run orca -- <log>` checks what Orca said.
- What automation showed about typed times, in firefox-esr 153.5.1 driven through WebDriver BiDi:
  - The arrow keys in a time field fire `change`, and a re-read follows.
  - On the import page and on a plain page with two `<input type="time">` outside the app, as in Playwright's Firefox, typed digits changed only what the field displayed: its value stayed the old time and no event fired, also after Tab out of the field. Chromium took the typed time and read again.
  - Later, in the settings dialog, typing worked: a pointer click on the hour segment of "Nachmittag bis" in a 12-hour field, then the keys 0 5 4 5, fired `input` and `change` (17:30, then 17:45). 17:45 applied and was stored, also after Tab and after a new opening. A first try clicked the middle of the field, which is the AM/PM segment, where digits did nothing.
  - In a window with the focus, typing 0730 into a time field of the settings dialog gave `change` at 07:00 and at 07:30.
  - In a headless tab without the window's focus, typed digits never change a time field, also on a plain page. The earlier observation may come from that or from the AM/PM segment. The import page wasn't tried again.

## Acceptance criteria

- [ ] The Orca check of the rows, the extent selects, the live line, the radio group's error and the add buttons while a file is read is done with the steps of `npm run orca`, and its findings are fixed or have issues of their own.
- [ ] A person has imported real files exported from Google Calendar, Outlook and Thunderbird, and what the import page showed for each is noted here. Where it differs from the hand-written fixtures, the fixtures follow the real file, or an issue says what the reader gets wrong.
- [ ] A person has typed a time into a half-day field in the Firefox ESR on the import page and left it, and the result is noted here. When the value doesn't change, an issue says how the dialog avoids showing a time it doesn't use.

## Notes

Recommendation: do the checks in one sitting; each takes a few minutes, and the real exports need accounts in the three calendars. If a person finds that the ESR keeps typed digits out of the value after all, one option is a text field with a time pattern in place of `<input type="time">` there, which would need a design of its own.
