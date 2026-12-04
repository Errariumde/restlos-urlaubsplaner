<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar file

What a calendar file (`.ics`) of a plan's leave holds: its events, the options that change them, the leave it leaves out, the text of the file, its names, the dialog that exports it, how the app reads it back, and what calendar apps are known to do with it. A calendar source has a file of its own, as [A source's file](#a-sources-file) says. The reasons for its ids are in [Calendar file choices](../explanation/calendar-file-choices.md).

## Interface

- **Function:** `icsEvents(result, leave, options)` in `src/engine/export/ics-events.ts`.
- **Input:** `result` is the computed plan (`PlanResult`), `leave` the plan's own leave entries (`plan.days`).
- **Options:** `timed`, `stretches` and `holidays`, see [Options](#options).
- **Result:** `events`, the leave events (`LeaveEvent`) and the holiday events (`HolidayEvent`), and `leftOut`, see [Left out](#left-out).
- **Order:** by first day, then leave before holidays, then by position in the day. The holidays of one day keep the order of the day's facts.

## Text

- **Functions:** `placeEvents(plan, events, halves, zone)` in `src/export/ics/place.ts`, `writeIcs(input)` in `write.ts`, `stampOf(ms)` in `stamp.ts` and `uidFromHex(hex)` in `uid.ts`.
- **`placeEvents`:** gives each event its `start` and `end`, the values of `DTSTART` and `DTEND`, and its `key`, see [Ids](#ids). `plan` is the plan's `id`, its last saved `revision` and its `period`. `halves` are valid [half-day times](glossary.md), and `zone` an IANA time zone. An event whose key occurred before is left out.
- **`placeSourceEvents`:** does the same for the events of a calendar source, with the plan's `id` and the source's `id` as `owner` ([A source's file](#a-sources-file)).
- **`writeIcs`:** gives the text of the file from the `plan`, or for a source's file its type as `source`, the calendar's `name`, the `stamp`, the `zone` the events were placed in, and the placed events with the `title` and `uid` of each. Name and titles come from the caller, in its language. `stamp` is the time of the export as a UTC `DATE-TIME`, as `stampOf` gives it from milliseconds since the epoch. `writeIcs` throws `RangeError` on a stamp of another form.
- **Kinds:** `PlacedEvent` holds an event of one of three kinds, `leave`, `holiday` and `source`. Every function that branches over the kinds handles all three, with a type check that fails for a fourth.
- **In the app:** the worker answers `icsEvents` with the placed events ([Worker](architecture.md#worker)), and `makeIcs` in `src/ui/export/ics-file.ts` makes the file on the page: its [names](#names), the ids and the text. It takes titles, name and time of the moment of the call.

## Leave

- **Days:** the days of the plan period with a cost above 0.
- **Spans:** the charged spans of the day's [cost](counting-model.md#cost-of-a-day), own and mandatory leave, each with its date, `from`, `to` and kind (`"leave"` or `"mandatory"`). Together the events hold the entries `importOtherPlan` makes of the same plan ([Leave from another plan](file-format.md#leave-from-another-plan)), each once and in the same order, whatever the options. That import refuses a plan with more spans than `entriesPerSource` ([Limits](file-format.md#limits)); the events have no such limit.
- **Events of a day:** one event per run of spans without a gap between them, whatever their kinds. A day has several events when leave from another plan or remaining work lies between its runs.
- **All-day:** an event whose run is the day's whole work. The work lies at the start of the day, or at its end when the free time lies at the start (`required.freePart`). Without `timed` the event has no `position`.
- **Partial:** any other event. It has a `position`, the day positions `from` and `to` of its run, a `share`, the length of the run in [units](counting-model.md#units), and a `place`. The first row that holds gives the place:

  | Run | `place` |
  | --- | --- |
  | `to` at most ½ of the day | `morning` |
  | `from` at least ½ of the day | `afternoon` |
  | `from` is 0 | `start` |
  | `to` is the day's end | `end` |
  | any other | `middle` |

Days without a charged span give no leave event: notes, overrides, time off needed, other calendar sources and leave from another plan are not in the events.

## Options

- **`timed`:** an event that would be all-day has the `position` of its run, such as 0 to ½ on a day with work in the morning only. It has no `share` and no `place`.
- **`stretches`:** one event per run of days, from its first to its last leave day (`first`, `last`), with the spans of all its days. It joins days with an all-day event, own or mandatory leave, and the days between them without required work, such as weekends and public holidays. Any other day ends the run, also one with a partial event, which stays an event of its own. With `timed` the option has no effect.
- **`holidays`:** one all-day event per public holiday of the plan's region in the period, with its `ruleId`, `nameKey` and `substitute` ([Holiday rules](holiday-rules.md)). Two holidays on one day are two events. Days of calendar sources give no event.

Without `stretches` and for holidays, `last` is `first`.

## Left out

`leftOut` is the number of own leave entries whose day lies outside the period or has cost 0. An entry on a day that is charged only for mandatory leave is not counted. Mandatory leave without cost isn't in the file and isn't counted either.

## Times

An event without a `position` is all-day: `DTSTART` is its first day and `DTEND` the day after its last one. On 31 December 9999, the last supported day, no day follows. An event that ends there ends at that date, and a single day has no `DTEND`.

An event with a `position` is timed (`src/export/ics/clock.ts`):

- **Clock times:** the positions 0 to ½ lie linearly on the morning of the half-day times, ½ to 1 on the afternoon, rounded to whole minutes. ½ is the morning's end as an end and the afternoon's start as a start. An event over ½ is one event over the break. With the default times, ¾ from the start is 08:00–14:30.
- **Shortest event:** one minute, inside its half.
- **UTC:** the clock times count in `zone` and are written in UTC, such as `20270510T060000Z`. A time that a clock change repeats is its first occurrence, and one that it skips lies after the change. An end that isn't after its start is one minute after it. A zone `Intl` doesn't know counts as UTC. No time is after 23:59 UTC on 31 December 9999.

The file has no `TZID` and no `VTIMEZONE`.

## Format

The file is an RFC 5545 calendar in UTF-8. Each line ends in CRLF and is folded after at most 75 octets, never inside a character. The calendar's properties, in this order:

| Property | Value |
| --- | --- |
| `VERSION` | `2.0` |
| `PRODID` | `-//restlos//restlos-urlaubsplaner//EN` |
| `CALSCALE` | `GREGORIAN` |
| `METHOD` | `PUBLISH` |
| `X-WR-CALNAME` | the calendar's name |
| `X-RESTLOS-PLAN` | the plan's `id` as a JSON string of printable ASCII (other characters as `\u` and four digits), escaped as TEXT; only in a plan's file |
| `X-RESTLOS-REVISION` | the plan's last saved revision; only in a plan's file |
| `X-RESTLOS-PERIOD` | the plan period, such as `2027-01/2028-01`; only in a plan's file |
| `X-RESTLOS-SOURCE` | the source's type, such as `mandatory`; only in a [source's file](#a-sources-file) |
| `X-RESTLOS-ZONE` | the `zone` of the timed events, such as `Europe/Berlin`, through [`safeText`](#text-safety) and escaped as TEXT; only when an event has a time |

The properties of each event, in this order:

| Property | Value |
| --- | --- |
| `UID` | the event's id |
| `DTSTAMP` | the time of the export, in UTC |
| `DTSTART`, `DTEND` | the event's [times](#times); dates have `VALUE=DATE` |
| `RRULE` | the repeat of a source's event, such as `FREQ=YEARLY;UNTIL=20301224` or `FREQ=WEEKLY;BYDAY=MO,FR;UNTIL=20270731`; only for a repeat |
| `EXDATE` | the dates a source's repeat skips, as `VALUE=DATE`, comma-separated in day order, such as `EXDATE;VALUE=DATE:20281224,20291224`; only for a repeat with such dates |
| `SUMMARY` | the event's title |
| `TRANSP` | `OPAQUE` for leave, `TRANSPARENT` for a holiday; for a source's event `TRANSPARENT` for the types `info` and `holiday`, `OPAQUE` for the others |
| `X-MICROSOFT-CDO-BUSYSTATUS` | `OOF`; only for leave |
| `X-RESTLOS-SPAN` | one line per span: its date, `from`, `to` and kind, with one space between them, such as `2027-12-24 0 1/2 leave`; only for leave |
| `X-RESTLOS-TAKE` | a source's event's share as a [weight](file-format.md#values), a reduced fraction, `0` or `1`; only for a source's event with a share |
| `X-RESTLOS-PART` | a source's event's part, `start` or `end`; only when its entry has one |
| `X-RESTLOS-TYPE` | `holiday` for a holiday; the source's type for a source's event |

`from` and `to` are [weights](file-format.md#values) as reduced fractions, `0` or `1`. The kind is `leave` or `mandatory`.

## Contract data

Contract data is the contract's name, references, rules and work week ([Contract](file-format.md#contract)).

- **Not in a plan's file:** contract data, apart from what the spans show of a charged day's work, notes, the names of the plan and its sources, and the allowance. The caller must not take the calendar's name or a title from them.
- **What the spans show:** which part of a charged day is leave, and of which kind. An event of a day's whole work, such as every all-day leave event, so shows that day's work too.

## Names

`src/ui/export/ics-file.ts` makes the titles and names, in the UI language:

- **The title's preset:** "Urlaub" ("Leave"), for the example "Urlaub (Beispiel)" ("Leave (example)", `ics.eventTitleDefault`).
- **Title of leave:** the chosen title through [`safeText`](#text-safety). A partial event adds its share, as the app writes day amounts, and its place (`ics.event`):

  | `place` | German | English |
  | --- | --- | --- |
  | `morning` | "Urlaub (½, vormittags)" | "Leave (½, morning)" |
  | `afternoon` | "Urlaub (½, nachmittags)" | "Leave (½, afternoon)" |
  | `start` | "Urlaub (¾, ab Tagesbeginn)" | "Leave (¾, from the start of the day)" |
  | `end` | "Urlaub (¾, bis Tagesende)" | "Leave (¾, until the end of the day)" |
  | `middle` | "Urlaub (¼)" | "Leave (¼)" |

- **Title of a holiday:** the holiday's name as the app shows it.
- **Longest title:** `maxTitleLength` gives the most code points of a chosen title with which every composed title has at most 100, whatever its share and place: 74 in German, 63 in English.
- **Validity:** `makeIcs` doesn't check the chosen title. Its caller must: `safeText(title)` must have a visible character, so it must not be empty once white space and the default-ignorable code points (`\p{Default_Ignorable_Code_Point}`, such as U+200D) are removed, and it must have at most `maxTitleLength` code points. The title itself keeps those code points: emoji sequences need U+200D. The limit is the language's, so the caller must check again after a switch of the language.
- **The calendar's name:** the chosen title and the calendar years of the plan period, such as "Urlaub 2027" or "Urlaub 2027–2028" (`ics.calendarName`).
- **The file's name:** `Title_Years.ics`, such as `Urlaub_2027.ics` or `Urlaub_2027-2028.ics`, with the chosen title through `safeText` and then `safeBase` ([Names](file-operations.md#names)).
- **The type:** `text/calendar;charset=utf-8`.

## Ids

An event's `key` is the text its id is the hash of, a JSON array without spaces:

- **Leave:** `["restlos-ics-1", plan id, "leave", DTSTART, DTEND, spans]`, the spans as a list of the values of `X-RESTLOS-SPAN`.
- **Holiday:** `["restlos-ics-1", plan id, "holiday", rule id, DTSTART, DTEND]`.
- **A source's event:** `["restlos-ics-1", plan id, "source", source id, DTSTART, DTEND, RRULE, EXDATE, take, part]`: `RRULE` is the value as written or `null`, `EXDATE` the list of its dates as written, empty without any, `take` the value of `X-RESTLOS-TAKE` or `null` and `part` that of `X-RESTLOS-PART` or `null`. Its name isn't in the key. Two entries with the same days, repeat, share and part are two events: in the order of the source's entries, the second and every further one gets the key with its number appended as a last element (2, 3, …), and the first keeps the key above.

`DTSTART` and `DTEND` are the values without their parameters. Ids of plans, rules and sources are as stored, with U+FFFD for each lone surrogate. The form of the keys must not change under its version, `restlos-ics-1`.

- **Equal keys:** within a plan's file only exact copies and a rule's regular and substitute holiday on one day have the same key. An event whose key occurred before is not written. A source's file holds no equal keys, as its events' numbers say.
- **Not in the key:** the title with its share, the language, the plan's revision and its period. A whole half day with times and a ½ event on a full day thus have the same key when their spans and times agree.
- **Other keys:** a moved day, other spans, other times of a timed event and another plan `id` give another key. Plan ids that differ only in lone surrogates give the same keys.
- **The first save:** the example and a plan never saved, one created in the app or restored from a copy of one, get a new `id` at their first save, by download or through the save picker ([Save](file-operations.md#save)). All their events then get other keys. Later saves keep the `id`.
- **A copy of a plan file:** a plan file copied outside the app, or handed to another person who saves it, keeps its `id` ([Top level](file-format.md#top-level)). Its events then get the same keys as the original's, so two people's leave can share `UID`s in one calendar. A plan made from a rule set gets an `id` of its own.
- **`UID`:** `uidFromHex` takes the first 32 hexadecimal digits of the SHA-256 of the key in UTF-8 and writes them as 8-4-4-4-12.
- **Without WebCrypto:** `uidsOf` in `src/ui/export/ids.ts` hashes all keys of a file with `crypto.subtle`. Where `crypto.subtle` is missing or a digest fails, every event of the file gets a random id of the same form from `crypto.getRandomValues`. `fixed` is then false. A file never has ids of both kinds.

## The dialog

"Als Kalenderdatei exportieren…" ("Export as calendar file…", `toolbar.exportIcs`) in the [File menu](controls.md#file-menu) and the [More menu](controls.md#more-menu) opens the [Dialog](controls.md#dialogs-and-popovers) "Als Kalenderdatei exportieren" ("Export as calendar file", `ics.title`) with the id `ics-export` and a scroll cue. It is `src/ui/export/IcsDialog.svelte`, with its state in `ics-dialog.svelte.ts` and its open state and opener in `commands.svelte.ts`. Its texts are the keys `ics.…` in `src/ui/i18n/`.

- **Opening:** the title takes the focus, and the intro (`ics.intro`) is the description.
- **Closing:** "Schließen" ("Close") and Escape. The focus goes back to the menu's button. An answer or an export that comes after the close changes nothing.
- **Help:** the dialog has the help target `calendar-file` ([Help, Entry points](help.md#entry-points)), without an anchor: its one page opens the topic at its title.

The parts, in this order:

| Part | What it is |
| --- | --- |
| "Titel der Termine" ("Event title") | the title of all leave events, with a hint. Its preset and its longest length are under [Names](#names). The preset follows the language until the person edits it; an edited title stays. Enter exports, unless an input method composes. |
| "Ganze Tage" ("Full days") | two checkboxes, off: `timed` and `stretches` ([Options](#options)). With `timed`, the box of `stretches` is unchecked and unavailable (`ariaDisabled`), and its hint says why. Without `timed` it shows its own choice again. |
| "Feiertage mit exportieren" ("Include public holidays") | a checkbox, off: `holidays`. Its hint says that holidays show the place of work. |
| "Halbtagszeiten" ("Half-day times") | the fields of the [settings dialog](settings.md#half-day-times). Valid times apply at once and are a device setting. Its hint (`ics.halvesHint`) says that the app keeps them on this device, or without the storage until a reload, as the [iCal import's](calendar-sources.md#half-day-times) does. With an invalid time, the last valid times apply, its field shows the error, and the live line says so once when the focus leaves the fields. Times that another tab sets show in the fields, unless a field has an error. |
| "Zeitzone für Termine mit Uhrzeit" ("Time zone for events with a time") | a select with the list of the [iCal import](calendar-sources.md#months-and-zone), the device's zone chosen, and the hint "Termine mit Uhrzeit bekommen ihre Zeiten in dieser Zeitzone, und die Datei nennt sie." ("Timed events get their times in this time zone, and the file names it.", `ics.zoneHint`). It shows while an event has a time. |
| the preview | a paragraph: the number of events, the first and the last day, the first event's title and, of several events, its day (`ics.preview`), or that there is nothing to export. While an answer is on its way, the old text stays, with `aria-busy`. |
| the left out leave | a paragraph with the [left out](#left-out) count, when it isn't 0. It and the preview describe "Exportieren" ("Export"). |
| notes | that the file doesn't tell approved leave from planned leave, and that a title can say so (`ics.plannedNote`), and how to import (`ics.note`) |
| the ids | for the example and a plan never saved, that the first save gives its events other ids (`ics.unsaved`); without `crypto.subtle`, that each export has new ids (`ics.noHash`) |

- **The choices** live while their plan is on screen, the title and the zone among them. A save keeps them, also under another `id`. Another plan, also one that comes while the dialog is open, "Datei schließen" ("Close file", `toolbar.close`) and a reload reset them. Closing the dialog keeps them. Only the half-day times are stored.
- **Answers:** each change of a choice, the zone, the times or the plan asks the worker again (`app.icsEvents`). Only the answer to the last request counts.
- **A failed request:** an alert says that the events couldn't be computed (`ics.failed`), with an empty preview. The choices and the focus stay. The next change and the next press ask again. When the worker died, the alert has the text of the main screen's [engine error](accessibility.md#live-regions) (`main.engineDead`, with the same arguments), and a press only says it again.

"Exportieren" ("Export"), the primary button, is never disabled:

1. An invalid title takes the focus and shows its error, else the first invalid time field does. The title's error goes with its next edit.
2. An answer on its way is awaited. Another press meanwhile does nothing. The file is of the choices and the title that show once no answer is missing, and they are checked again then.
3. Without events, the preview takes the focus.
4. The file is downloaded. The dialog stays open, the focus stays where it is, and the live line has the file's name (`ics.done`). When the file is over 1 MB (1,000,000 bytes of UTF-8), it says that Google Calendar doesn't accept it (`ics.large`). When the ids are random, it says that too.

The second click of a double click and the repeats of a held Enter export nothing. Any change empties the live line. A change made while the file is being made is followed by that file's message.

## A source's file

A calendar source of any type but `otherPlan` has a calendar file of its own. A source of leave from another plan has none: its plan's file holds that leave.

### Its events

- **Function:** `sourceEvents(source, period, months)` in `src/engine/export/source-events.ts`. `source` is the source as the file model holds it (`ExportedSource`), `period` the plan period, and `months` the chosen months as a `PlanPeriod`. Months that aren't a period throw a `RangeError`.
- **Result:** `events`, the source's events (`SourceEvent`) sorted by first day, entries on one day in their order, and `leftOut`, the number of entries without an event in the months. Every entry's events are in it, also those of two entries with the same days, share and part, and copies with the same name.
- **Read back:** `readBackEntries(events)` counts the entries "Aus iCal-Datei…" gives the source when it adds the file "Wie exportiert": one for each event, and two for a weekly series that runs over New Year, which the reader reads as a range in each calendar year ([Simple repeats](ical-import.md#simple-repeats)). The worker refuses months whose events count more than the smaller of `LIMITS.icsEvents`, the events the iCal import reads, and `LIMITS.entriesPerSource`, the entries a source holds ([Worker](architecture.md#worker)). A file within that bound can be added again as long as it also stays within the iCal reader's other budgets, `REPEAT_STEPS`, `SERIES_STEPS` and `LIMITS.sourceDays` ([Limits](ical-import.md#limits)): a source of many long weekly entries can pass the bound and still be refused on the way back, which issue 0108 (a source's calendar file can exceed what the iCal reader takes back) tracks.
- **One day:** each event lies on one day, `first`, which is also `last`. A repeat's event lies on its first occurrence.
- **Share:** `take` is the share the type stores: an entry's `take` for `mandatory` and `needed`, the free share 1 − `required` for `holiday`. Entries of `paidClosure` and `info` have none. `part` is the entry's `part`, when it has one. `name` is the entry's name, when it has one, as stored.
- **All-day:** an event of a whole day: a share of 1, a share of 0 (a holiday with `required` 1), which has no time to lie at, and every entry of `paidClosure` and `info`.
- **Timed:** any other share. Its `position` is 0 to the share with the part `start`, and 1 − the share to 1 with the part `end` or without one, the end being the counting model's default ([Cost of a day](counting-model.md#cost-of-a-day)). A holiday's position is thus where its free time lies. It gets its times as a timed leave event does ([Times](#times)). The plan stores no working hours: the times come from the half-day times alone, and the share and part travel in the event's own properties.

### Repeats

Only an all-day entry repeats; a timed one becomes single events.

- **Yearly:** a `fixed` date other than 29 February. One event with the repeat `yearly`:
  - It starts on the date in the year of `validFrom`. Without `validFrom` it starts in the plan period's first year, or in the months' first year when that is earlier, so the series has every day of the months; read back, the series has that year as its `validFrom`. That year is in its `DTSTART` and so in its key: exported again with months that begin in an earlier year, the series has another `UID`.
  - `until` is the date in the year of `validUntil`; without `validUntil` there is none.
- **Weekly:** a `range` whose `from` and `to` are both `fixed` dates other than 29 February, with `weekdays`. One event with the repeat `weekly` for each year in which the range starts and meets the months, within `validFrom` and `validUntil`:
  - It starts on the range's first day that has one of its weekdays.
  - `until` is the range's last day; a range over New Year ends in the next year.
  - `weekdays` are the range's, in the order Monday to Sunday.
- **Except:** a repeat's `except` holds the entry's `except` dates that are occurrences of it, in day order.
- **Without a day:** a repeat without an occurrence in the months that `except` leaves, a yearly one, or one year's weekly one, gives no event.
- **Single events:** every other entry gives one event for each day it matches in the months, without its `except` dates: a date entry, any other match, and every timed entry. A date entry outside the months gives none.

### Its text

`placeSourceEvents(owner, events, halves, zone)` in `src/export/ics/place.ts` places every one of the events as `placeEvents` places one, with their [keys](#ids), so the file holds each entry's own name, and `writeIcs` with `source` writes them ([Format](#format)). `writeIcs` takes either `plan` or `source`, never both:

- **The calendar:** `X-RESTLOS-SOURCE` with the source's type in place of the plan's three lines. "Urlaub aus anderem Plan…" thus takes the file as another calendar ([Reading back](#reading-back)).
- **The zone:** `X-RESTLOS-ZONE` when an event has a time, as in a plan's file.
- **An event:** `RRULE` and `EXDATE` for a repeat, `TRANSP` by the type, `X-RESTLOS-TAKE` with the share, `X-RESTLOS-PART` with the part and `X-RESTLOS-TYPE` with the type. A yearly `RRULE` is `FREQ=YEARLY`, with `UNTIL` as a date when it has `until`. A weekly one is `FREQ=WEEKLY;BYDAY=…;UNTIL=…`, the weekdays as `MO` to `SU` and `UNTIL` as a date. The iCal reader expands them to the days `ruleDays` gives of the entry ([Simple repeats](ical-import.md#simple-repeats)).
- **Names:** the caller gives the calendar's name and the titles; a source's file holds its entries' names. The Kalenderquellen dialog's [export page](calendar-sources.md#export) gives the source's name as the calendar's and as the file's, and each entry's name, else the source's, as the title, all in the UI language (`makeSourceIcs` in `src/ui/export/ics-file.ts`). A source's name that shows nothing there, empty or of white space and default-ignorable code points only, which only a file can bring, is replaced by the name of its type ("Pflichturlaub", `sources.type`).

## Reading back

`readOwnIcs(text, current, previous, unnamed)` in `src/import/ical/own.ts` reads a calendar file of restlos as [leave from another plan](file-format.md#leave-from-another-plan). It runs in the worker, as the [iCal reader](ical-import.md) does, and never throws.

- **Result:** what `importOtherPlan` gives of a plan file (`OtherPlanRead` in `src/engine/file/other-plan.ts`), with `report` empty, and `changed`: the number of events it doesn't take, as [Events](#events) counts them. Of the plan written as this page says, it gives the entries `importOtherPlan` gives of the plan's file, whatever the options, half-day times and zone of the export.
- **Which file:** a file of restlos is a text that parses as a calendar, in which exactly one `VCALENDAR` holds `X-RESTLOS-PLAN` as its own property. `notIcs` is the result for a text that doesn't parse or has no calendar. A text in which no calendar holds `X-RESTLOS-PLAN` gives `other` when no event holds `X-RESTLOS-SPAN`, and the refusal `brokenOwnIcs` when one does. A text in which several calendars hold `X-RESTLOS-PLAN` gives `brokenOwnIcs`. Other properties of the app, such as `X-RESTLOS-TYPE`, decide nothing. The file's name and type decide nothing either.
- **The text:** a byte order mark, lines ending in LF, other folds, other `PRODID`s, another order of the properties, added `VTIMEZONE`s and other calendars in the same text change nothing. Neither does a changed copy of an event whose spans are those of an event taken, as when a calendar imported the file twice and moved one copy: it isn't counted as changed ([Events](#events)). Only the events of the plan's calendar are read; an event with spans in another calendar counts as changed.

### Limits

| What | Limit | Exceeded |
| --- | --- | --- |
| Text | `LIMITS.icsBytes` of UTF-8, checked before parsing | refused: `limitExceeded`, `icsBytes` |
| `VEVENT` components of all calendars | `LIMITS.icsEvents`, counted before any event is read | refused: `limitExceeded`, `icsEvents` |
| Spans taken | `LIMITS.entriesPerSource`, as for a plan file | refused: `limitExceeded`, `entriesPerSource` |

The read window and the half-day times of the iCal import don't apply.

### The plan

- **`id`:** `X-RESTLOS-PLAN` without its TEXT escapes, then read as a JSON string. It must be an id of the [file format](file-format.md#plan-references): not empty, at most 200 code points. An id whose JSON string has no backslash, such as the app's UUIDs, gives the same id when a calendar wrote the value without its escapes.
- **`revision`:** `X-RESTLOS-REVISION`, decimal digits of a whole number from 1 that is exact in JavaScript, as a plan reference's `revision`.
- **Period:** `X-RESTLOS-PERIOD`, two months as `YYYY-MM` joined by `/`, checked as the reader checks a plan's `plan.range`.
- **Zone:** the calendar's `X-RESTLOS-ZONE` without its TEXT escapes, when it occurs once and `Intl` knows it. Otherwise the file has no zone, and the [Events](#events) rule for timed events without one applies.
- **`name`:** the calendar's `X-WR-CALNAME` without its escapes, through [`safeText`](#text-safety), or `unnamed` when nothing is left. The worker's `unnamed` comes from the page, in its language.
- **Broken:** each of the three properties must occur once in the calendar. A repeated or malformed `X-RESTLOS-PLAN`, and a missing, repeated or malformed `X-RESTLOS-REVISION` or `X-RESTLOS-PERIOD`, give the refusal `brokenOwnIcs`. A text without `X-RESTLOS-PLAN` is refused as "Which file" says.
- **Refusals and notices:** a plan whose `id` is `current`'s is refused with `selfImport`. `previous` gives `differentPlan` and `olderRevision` as for a plan file. `outdatedCopyOfCurrent` can't be known: the file holds no sources.

### Events

Events without `X-RESTLOS-SPAN` are not taken. Such an event of the plan's calendar counts as changed when its `TRANSP` isn't `TRANSPARENT` and it has no `X-RESTLOS-TYPE` of `holiday`, both in any case; without `TRANSP` an event is opaque. Any event with spans is taken when all of these hold:

- **Not repeating:** it isn't `CANCELLED` and has no `RRULE`, `RDATE`, `EXDATE` or `RECURRENCE-ID`.
- **Spans:** each value has the form the writer writes: an ISO date in the supported years, `from` and `to` as fractions, reduced or not, `0` or `1`, and the kind, one space between them. Decimals aren't read. `from` lies before `to`, and the date lies in the plan period.
- **Order:** sorted by date and `from`, in whatever order the event holds them, the spans don't overlap.
- **All-day:** a `DTSTART` that is a date. Its end is a `DTEND` date, a `DURATION` of whole days, or the day itself. Every span's date lies inside the event, the first on its first day and the last on its last. An event whose `DTEND` is 31 December 9999 may end on that day or the day before ([Times](#times)).
- **Timed:** a `DTSTART` with a time. Its spans have one date. In a file with a [zone](#the-plan), the date of its start in that zone is that date. In a file without one, the date of its start in UTC lies at most one day before or after it. A time with a `TZID` that `Intl` knows is converted by that zone. A time with another `TZID`, such as the Windows zone names Outlook writes (`Pacific Standard Time`), and a floating time have no instant: their date as written lies at most one day before or after the spans' date, also in a file with a zone. Its `DTEND` or `DURATION` ends after its start. A timed event is checked by its start's day only: a changed length or end, as long as it ends after its start, isn't a change.

A parameter of `X-RESTLOS-SPAN` changes nothing, unless it gives the value another type; such an event isn't taken. An event that isn't taken counts as changed.

- **Copies:** events with the same spans, as when a calendar imported a file twice, count once and not as changed.
- **Overlaps:** events with different spans that overlap on a date are none of them taken, and each counts as changed.
- **Counted once:** the events with spans that aren't taken count once per distinct set of their `X-RESTLOS-SPAN` values as written. An event moved in both copies of a file imported twice thus counts once. One whose set is that of an event taken, such as the moved one of two copies, doesn't count. The opaque events without spans count once per `UID` and `DTSTART` as written; one without a `UID` counts on its own.
- **Entries:** the spans of the events taken, sorted by date and position.

## Text safety

Every text of the file that a person or another file gave goes through the functions of `src/export/text.ts` (`safeText`, `wellFormed`) and `src/export/ics/text.ts` (escapes and folding); only the plan's `id` is written as [Format](#format) says.

1. `safeText`: each lone surrogate becomes U+FFFD. Control and bidirectional control characters go; each run of line breaks and tabs becomes one space. The text is trimmed and cut to 100 code points. A title is cut with its share, so the caller must keep the composed title within 100 code points. The caller must also check that `safeText(title)` and the ids aren't empty.
2. `escapeText`: the RFC 5545 escapes of backslashes, semicolons, commas and line breaks.
3. `foldLine`: folds every line of the file.

## Calendar apps

What calendar apps are known to do when they import or subscribe to a calendar file. Nothing of it was tested with the app's files: the calendar check of `docs/feasibility.md` ("Calendar re-import") was not run. Each fact names its source and the day it was read. The research of 24 October 2026 read source code, bug trackers, specifications and vendor documentation; the research of 29 November 2026 read vendor documentation, release tags and source code.

- **Thunderbird:**
  - It never updates an existing event on import. It refuses an event whose `UID` the calendar already holds, and according to its code (`CalendarFileImporter.sys.mjs`) the import stops at the first refused event. `SEQUENCE` makes no difference (24 October 2026).
  - Bug 325449 at Mozilla, "Handle import of existing events intelligently", is open, with the status NEW and no change in 2026 (29 November 2026).
  - A subscription is added by hand (24 October 2026).
- **Nextcloud:**
  - Its web import refuses existing `UID`s and adds only new ones (24 October 2026).
  - Nextcloud Calendar 6.7.0, tagged on 18 November 2026, has a switch "Overwrite existing events" (German: "Bestehende Termine überschreiben") for each file of an import, with the description "Replace events in the calendar that match the imported ones instead of skipping them." It is off by default and shows only with Nextcloud 34.0.5 or newer, which has the import endpoint it needs. The source is the app's code at the tag `v6.7.0`, which holds calendar pull request 8483, merged on 3 November 2026 (29 November 2026).
  - Deleted events and calendars go to a trash bin and are purged after 30 days by default, which the administrator can change (`calendarRetentionObligation`); the Nextcloud 35 manuals say so (29 November 2026). Whether events in the trash bin block a re-import of their `UID`s is untested.
  - A subscription to a share link (the link with `/download` at its end) is read-only (24 October 2026). The Nextcloud 35 administration manual gives a default refresh of one day, unless the subscribed server gives its own interval; the Nextcloud 35 user manual says every week (29 November 2026). The calendar file has no `REFRESH-INTERVAL`.
  - Subscriptions from hosts in the local network are refused unless the administrator sets `webcalAllowLocalAccess` (24 October 2026; the Nextcloud 35 administration manual, 29 November 2026).
  - On Android, DAVx5 hands subscriptions to ICSx5 (24 October 2026).
- **Google Calendar:**
  - It reportedly updates events by `UID` on a re-import, but keeps the days that the file no longer has. It reportedly skips a re-imported `UID` whose event was deleted before. Both come from documentation only (24 October 2026). Google's help pages "Import events to Google Calendar" and "Fix problems importing" say nothing about a re-import or `UID`s (29 November 2026).
  - It imports into the primary calendar by default, or into a calendar the person chooses ("Import events to Google Calendar", 29 November 2026). It takes files of 1 MB or smaller ("Fix problems importing", 29 November 2026).
- **Outlook:**
  - Classic Outlook duplicates the events of an import into an existing calendar (24 October 2026).
  - Microsoft's specification MS-STANOICAL, updated on 20 August 2024, names the Outlook versions from 2007 to LTSC 2024 and the new Outlook for Windows. When such an Outlook opens a file, it imports the file into a new calendar folder unless the file's first 32 kilobytes hold `X-MS-OLK-FORCEINSPECTOROPEN` set to `TRUE`, a `METHOD` of `REQUEST`, `REPLY` or `CANCEL`, or a single `VEVENT` without `X-WR-CALNAME` (29 November 2026). The calendar file has `X-WR-CALNAME` and `METHOD:PUBLISH` ([Format](#format)), so it opens as a new calendar folder.
  - Microsoft's help "Import or subscribe to a calendar in Outlook.com or Outlook on the web" says that an import goes into an existing calendar the person chooses and that the calendar doesn't refresh imported events. A subscribed calendar refreshes about every 3 hours for a personal account and about every 6 hours for a work or school account; an update can take more than 24 hours (29 November 2026).
- **Apple Calendar:**
  - It doesn't update events on import (24 October 2026).
  - Apple's guide for Calendar on macOS 27 says to create a new calendar for the events if needed, then choose the calendar to add them to (29 November 2026).
- **Every app:** the one workflow that works in all of them is a separate calendar, deleted and imported again after a change (24 October 2026).

The help's how-to `calendar-apps` gives the person the workflows that follow from these facts. The topic `calendar-file` links it from its sentence on the dialog's note on importing and from its ids.
