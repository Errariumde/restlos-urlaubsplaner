<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# iCal import

What the iCal reader takes from an `.ics` file: the events as day numbers, grouped by name, with a suggested extent for each, and what it skips, and how a calendar source is built from the chosen groups. The source stores entries only, as [Calendar sources](file-format.md#calendar-sources) says. The import page of the Kalenderquellen dialog is in [Calendar sources](calendar-sources.md#ical-import).

## Interface

- **Function:** `readIcs(text, options)` in `src/import/ical/read.ts`. It runs in the worker, outside the engine, and never throws.
- **Shapes:** `IcsOptions`, `IcsRead`, `IcsGroup`, `IcsSpan`, `IcsRepeat`, `IcsExported` and `IcsSkip` are engine types in `src/engine/file/ics.ts`.
- **Options:**
  - `zone`: the IANA time zone that places timed events on a day. A zone `Intl` doesn't know counts as `UTC`.
  - `range`: the plan period.
  - `from` and `to`: the months of the [read window](#read-window), both optional.
  - `halves`: the half-day times of the glossary's "Halbtagszeiten", in minutes after midnight. Invalid times count as the defaults, `DEFAULT_HALVES`: the morning 08:00–12:00 (480–720) and the afternoon 12:30–16:30 (750–990). Valid times are whole minutes from 0 to 1440, each half ends after it starts, and the morning ends by the afternoon's start.
- **Result:** `ok: true` with `groups`, `skipped`, `calendarName` and `own`, or `ok: false` with a `refusal`.

## Limits

| What | Limit | Exceeded |
| --- | --- | --- |
| Text | 5 MB (UTF-8, `LIMITS.icsBytes`), checked before parsing | refused (`tooLarge`) |
| `VEVENT` components | 10,000 (`LIMITS.icsEvents`), counted after parsing and before any event is read | refused (`tooManyEvents`) |
| Weight of the `VTIMEZONE`s used: 1 for each `STANDARD` or `DAYLIGHT` part and 1 for each of their `RDATE`s | 20 together (`LIMITS.icsZoneParts`) | a zone that would go over the limit is not used |
| Kept spans: single events and the occurrences of expanded repeats, counted as a repeat that can't be simple is expanded | 50,000 (`LIMITS.sourceDays`) | refused (`tooManyEvents`) |
| Steps of `ical.js`'s recurrence iterator, see [Bound](#bound) | 250,000 (`REPEAT_STEPS`, 5 × `LIMITS.sourceDays`) | refused (`tooManyEvents`) |
| Steps of the walk over a whole weekly series, see [Simple repeats](#simple-repeats) | 25,000 for one series (`SERIES_STEPS`), 250,000 for all of a read together | the series is expanded |
| `EXDATE` values of one repeat | 400 (`LIMITS.exceptPerEntry`) | the repeat is expanded |
| Values of one `BY…` part of an `RRULE` | 732 | skipped as `badDate` |

A text that `ical.js` can't parse, or that holds no `VCALENDAR`, is refused with `notIcs`. Apart from the limits, nothing else refuses a read: an event that can't be read is skipped as `badDate`, and the rest is kept.

## Components

- **Text:** a leading byte order mark is ignored. Lines may end in CRLF or LF, and folded lines are joined. `ical.js` unescapes text values.
- **Calendars:** every `VCALENDAR` of the text is read. `calendarName` is the first non-empty `X-WR-CALNAME`, without its TEXT escapes and trimmed; it is absent when there is none.
- **Own export:** `own` is true when the text is a calendar file of restlos, as [Reading back](calendar-file.md#reading-back) tells it: exactly one calendar holds `X-RESTLOS-PLAN`. It is absent otherwise. The events are read as those of any other calendar.
- **`VEVENT`:** read as described below. Its name is its `SUMMARY`, trimmed, or `""` without one.
- **`VTODO` and `VJOURNAL`:** skipped as `todo` and `journal`.
- **`VTIMEZONE`:** see [Time zones](#time-zones).
- **Other components:** ignored.

## Dates and durations

- Supported: all-day `VEVENT` (`DTSTART;VALUE=DATE`, `DTEND` exclusive, missing `DTEND` = 1 day), multi-day events, `DURATION`.
- **All-day events:**
  - a `DTEND` equal to `DTSTART` is one day;
  - a `DURATION` counts whole days, rounded up, and at least one;
  - a `DTEND` with a time after midnight covers the day it falls on.
- **Timed events:**
  - `DTEND` is exclusive: an event that ends at midnight ends on the day before;
  - `DURATION` is added to the start;
  - without `DTEND` and `DURATION`, the event ends when it starts and lies on its start day.
- **Repeats:** an event with an `RRULE` or an `RDATE` is read as described in [Repeats](#repeats).
- **Values:** a date the month doesn't have, such as `2027-02-30`, a time such as `25:00` and an end before the start are skipped as `badDate`. The years 1583 to 9999 are supported; an event outside them is skipped as `outOfRange`.
- **Length:** an event over more than 366 days (`MAX_RANGE_DAYS`) is skipped as `tooLong`.

## Time zones

Timed events are assigned to their calendar day in a time zone used only during the import.

- **Instants:**
  - a `DATE-TIME` that ends in `Z` is UTC;
  - one with a `TZID` that a usable `VTIMEZONE` of the file defines is converted with that definition, by `ical.js`;
  - one with any other `TZID` that `Intl` knows is converted with `Intl`.
- **Wall clocks:** a `DATE-TIME` without `Z` and `TZID`, or with a `TZID` that is neither, is read as the wall clock of the import's zone.
- **Days:** an instant's day and minute in the import's zone come from `Intl.DateTimeFormat` (`dayAndMinute` in `src/import/ical/zone.ts`). With `Intl`, a wall time that a clock change repeats is its first occurrence, and one that a clock change skips lies after the change (`utcFromWall`).
- **Usable `VTIMEZONE`:**
  - it has a `TZID`;
  - all its parts are `STANDARD` or `DAYLIGHT` with `DTSTART` in the supported years, `TZOFFSETFROM` and `TZOFFSETTO`;
  - a part has at most one `RRULE`. It is `FREQ=YEARLY` with `INTERVAL` 1 and no `BY…` part other than `BYMONTH` with one month and, only together with it, `BYDAY` with one ordinal weekday such as `-1SU`. So it has at most one occurrence a year;
  - each `RDATE` of a part is a date or a date-time;
  - its weight stays within `LIMITS.icsZoneParts` together with the usable zones before it.

  The first definition of a `TZID` counts.
- **A zone that isn't usable:** its `TZID` is converted with `Intl` when `Intl` knows it, and is read as the wall clock of the import's zone otherwise.
- **Expansion bound:** `ical.js` turns a zone into one change per occurrence of a part's `RRULE` and per `RDATE`, from the part's `DTSTART` to five years after the later of the year it converts and the current year. The reader expands each usable zone to the latest year a timed event of the read converts, before the zone's first conversion. A timed repeat converts up to two days after the read window's end at the latest, and a weekly series with a UTC `UNTIL` up to two days after its `UNTIL`; that day's year counts for it. No later conversion of the read lies after that year, so `ical.js` expands the zone no further. A zone whose expansion gives no change at all is expanded again on each conversion, which takes time but keeps nothing. One read therefore keeps at most `LIMITS.icsZoneParts` × (9999 + 5 − 1583 + 1) = 168,440 changes.
- **One read only:** the file's zones are registered with `ical.js`'s `TimezoneService` for the read and removed after it, and a `TZID` they replaced gets its zone back. One read's zones never reach another.

## Read window

- The read window runs from the first day of `from` to the last day of `to`. Without them, its bounds are those of the plan period's computation window: the period with 60 days on either side (`computationWindow` in `src/engine/counting/plan.ts`). An invalid month or period leaves that bound at the supported range's.
- An event that touches the window is kept whole. One that doesn't is skipped as `outsideWindow`.
- A repeat counts by its occurrences: one that touches the window is kept whole, except the years before the window's first that a simple weekly repeat leaves out ([Simple repeats](#simple-repeats)). A repeat without such an occurrence is skipped as `outsideWindow`, once.
- A timed event is checked on its clocks as written before any zone converts it, with a margin of two days for the zone:
  - an end more than two days before the start is `badDate`;
  - more than 366 days and two more between start and end is `tooLong`;
  - an event more than two days outside the window is `outsideWindow`.

## Suggestions

- Defaults from the half-day times: the morning (08:00–12:00 by default) and the afternoon (12:30–16:30 by default); the full day runs from the morning's start to the afternoon's end. All-day events become full days. A timed event that ends at the morning's start or earlier, or starts at the afternoon's end or later, lies outside the full day and gets no suggestion. Of the others, one that ends by the morning's end suggests "½ start", one that starts at the afternoon's start or later "½ end", and one that covers the whole full day a full day. Any other timed event gets no suggestion.
- **Extents:** "½ start" is `start`, "½ end" is `end` and a full day is `full`. The checks apply in the order above, the one for an event outside the full day first.
- **Timed events:** these rules apply to a timed event on one day. A timed event over several days suggests nothing.
- A timed event on one day carries its `times`, the minutes after midnight of its start and end on that day, when it ends after it starts.

## Skips

`skipped` lists one `IcsSkip` per reason and name, with the number of events, sorted by reason in the order below and then by name.

| Reason | Skipped |
| --- | --- |
| `todo` | a `VTODO` |
| `journal` | a `VJOURNAL` |
| `noDate` | an event without `DTSTART` |
| `cancelled` | an event with `STATUS:CANCELLED` |
| `badDate` | an event with a value that can't be read, an invalid date or time, or an end before its start |
| `outOfRange` | an event outside the years 1583 to 9999 |
| `tooLong` | an event over more than 366 days |
| `outsideWindow` | an event that doesn't touch the read window |

## Groups

- A group holds the kept events of one name.
- **`spans`:** one `IcsSpan` per single event and per kept occurrence of an expanded repeat, `days` days from `from`, sorted by `from`.
- **`repeats`:** the `IcsRepeat`s of its simple repeats, in the order of their first occurrence in the window.
- **`count`:** the number of events in the group; a repeat counts once.
- **`first` and `last`:** the first and the last day its spans and the occurrences of its repeats in the window cover.
- **`timed`:** one of its events has a clock time.
- **`expanded`:** one of its repeats is expanded to spans.
- **`suggested`:** the extent all its spans and repeats suggest; absent when they differ or one suggests none.
- **`exported`:** see [Shares of a source's file](#shares-of-a-sources-file).
- **Order:** groups are sorted by `first`, then by name.

## Shares of a source's file

A [source's file](calendar-file.md#a-sources-file) writes each event's share and part. The reader reads them back from the events of a calendar that holds `X-RESTLOS-SOURCE` as its own property, whatever its value:

- **An event's share:** exactly one `X-RESTLOS-TAKE` whose value is a [weight](file-format.md#values), as a fraction or a decimal, and at most one `X-RESTLOS-PART`, `start` or `end` in any case. An event without the share, with a malformed one, or with a malformed or repeated part has none.
- **A group's share:** when every event of the group has its share, the group has `exported`: `take` is the share all of them carry, or `"mixed"` when they differ, and `part` the part all of them carry, `"mixed"` when they differ, as when one carries a part and another none, and absent when none carries one. Each of the group's spans and repeats then has `exported` with its event's own `take` and `part`; a repeat's occurrences expanded to spans have the repeat's.
- **Not a share:** `X-RESTLOS-TYPE` alone, which a plan's file writes on its holidays, and the events of any other calendar. A group with one event without its share, such as one whose app properties a calendar dropped, has no `exported`, nor have its spans and repeats.
- **The rest:** the share changes nothing else of the read: the events are read, repeated and grouped as those of any calendar.

## Repeats

A repeat is a `VEVENT` with an `RRULE` or an `RDATE` and without a `RECURRENCE-ID`. The reader turns its occurrences into an `IcsRepeat` when the repeat is simple, and into spans otherwise.

### Occurrences

- **`RRULE`:** `ical.js`'s recurrence iterator gives the occurrences, within the [bound](#bound). A `DTSTART` that the rule doesn't match is not an occurrence.
- **29 February:** a yearly rule on 29 February without `BY…` parts skips the years without that day, as with `BYMONTH=2;BYMONTHDAY=29`.
- **Dates a month doesn't have:** an occurrence that `ical.js` gives on such a date, such as 29 February 1700, is ignored.
- **`UNTIL`:** inclusive. A date covers its whole day. A UTC time is compared with the occurrence's instant; another time with the wall clock of `DTSTART`.
- **`RDATE`:** each value adds an occurrence: a date, a date-time, or a period with its own end or duration. An event with an `RDATE` and no `RRULE` also has its `DTSTART` as an occurrence.
- **Length:** an occurrence lasts as long as the event, from `DTEND` or `DURATION`. It is placed in the import's zone like a single event.
- **Duplicates:** occurrences with the same start count once.
- **Removed occurrences:**
  - an `EXDATE` with a time removes the occurrence of a timed repeat that starts at that instant;
  - an `EXDATE` with a date, and any `EXDATE` of an all-day repeat, removes the occurrences on that day;
  - an override, a `VEVENT` with a `RECURRENCE-ID` and the repeat's `UID`, removes the occurrence at its `RECURRENCE-ID` in the same way.
- **Overrides:** an override is read as a single event under its own name. The overrides of one `UID` are read once for all repeats with that `UID`. A cancelled override is skipped as `cancelled` and still removes its occurrence.
- **Skipped as `badDate`:**
  - an `RRULE` that `ical.js` parses but can't iterate;
  - an `INTERVAL` below 1, and a `BY…` part with more than 732 values;
  - an `EXDATE` or `RDATE` value that can't be read;
  - an `RDATE` that is a date when `DTSTART` is a date-time, or the other way round.

  An `EXDATE` or `RDATE` value outside the years 1583 to 9999 is ignored. `ical.js` checks the values of an `RRULE` when it parses the text: one it rejects, such as `BYMONTH=13`, makes the text `notIcs`.

### Simple repeats

A simple repeat has one `RRULE`, no `RDATE`, no override and at most 400 `EXDATE` values (`LIMITS.exceptPerEntry`). Its rule has `INTERVAL` 1 and one of these shapes:

- **Yearly:** `FREQ=YEARLY` without `BY…` parts other than a `BYMONTH` and a `BYMONTHDAY` equal to the month and the day of `DTSTART`, with or without `UNTIL` or `COUNT`.
  - `match`: a `fixed` date with the month and day of `DTSTART`, with `nonLeap: "drop"` on 29 February. An event over several days is a `range` from that date with `days`.
  - `validFrom`: the year of `DTSTART`.
  - `validUntil`: with `UNTIL` or `COUNT`, the year of the last occurrence; absent otherwise. At most 9999.
- **Weekly:** `FREQ=WEEKLY` with `UNTIL` or `COUNT` on events of one day, without `BY…` parts other than `BYDAY` with plain weekdays that include the weekday of `DTSTART`.
  - One `IcsRepeat` per calendar year with occurrences, from the first calendar year that the window touches to the series' end, also after the window. A series that starts before the window gets no entry for the years before that one. A series with occurrences outside the window is walked whole from its `DTSTART`, which a `COUNT` and the end need, within its own steps (`SERIES_STEPS`, see [Limits](#limits)); one whose walk would take more is expanded.
  - `match`: a `range` from the year's first to its last occurrence, both `once` dates, with `weekdays`. The weekdays are those of `BYDAY`, or the weekday of `DTSTART` without it.
  - `validFrom` and `validUntil`: that year.

For both shapes:

- **`except`:** the days of the removed occurrences that the entry covers:
  - in the window, as [Occurrences](#occurrences) removes them;
  - outside the window, every day of the occurrence that starts on the day an `EXDATE` is written on, a time as well as a date. An `EXDATE` on a day without an occurrence, such as one before `DTSTART` or after the series' end, adds nothing.
- **`suggested` and `times`:** those of the occurrences, as for a single event.
- **Timed repeats:** every occurrence in the window must lie on the day its start is written on, with the same days, times and suggestion. A zone that moves one of them makes the repeat expanded. Outside the window, the occurrences count on the days their starts are written on, without a conversion.
- **Check:** the matches with their exceptions must give exactly the days of the occurrences in the window, as the engine expands them (`ruleDays`). A repeat that fails, or an entry with more than 400 exceptions, is expanded.

### Expanded repeats

Every other repeat is expanded: its occurrences that touch the window become spans of its group, and the group is `expanded`. That covers other frequencies, intervals other than 1, ordinal weekdays such as `1MO`, `RDATE`, overrides, more than 400 `EXDATE` values, weekly repeats without an end and weekly series whose whole walk takes too many steps.

### Bound

`ical.js`'s iterator has no bound of its own: it can search without end for a rule that never matches, such as `FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30`. `walk` in `src/import/ical/repeat.ts` bounds it:

- **Steps:** a call of one of the iterator's methods that loop (`check_contracting_rules`, `increment_month`, `expand_year_days`), and each occurrence, is one step. `increment_monthday` is one step and one more for every 7 days it moves. Each `EXDATE` and `RDATE` value, and each day the check of a simple repeat compares, is one step too. So is each override, once for each `UID`, and its conversion for timed repeats. Each step costs at most a constant times the rule's `BY…` values, which are at most 732.
- **Limits:** two step budgets bound a read:
  - `REPEAT_STEPS` = 250,000 steps for all its repeats; the read is refused with `tooManyEvents` beyond them, before the step is taken;
  - for the walks over whole weekly series ([Simple repeats](#simple-repeats)), `SERIES_STEPS` = 25,000 steps for one series and `REPEAT_STEPS` for all of them together. A series whose walk would go over them is expanded, and the read goes on.
- **End:** the walk stops once the iterator passes the window's end, and two days more for a timed repeat. It iterates without `UNTIL`, which the reader compares.
- **Start:** a rule without `COUNT` starts as late as it can before the window, by whole periods that give the same occurrences:
  - a daily rule, and one more often than daily, by whole intervals of days, whatever its parts. `ical.js` steps it by its interval in days or time, also across the months a `BYMONTH` leaves out;
  - a weekly rule with plain weekdays, `BYMONTH`, `BYSETPOS` and clock parts by whole intervals of weeks;
  - a monthly rule from a day up to the 28th by whole intervals of months;
  - a yearly rule not on 29 February by whole intervals of years;
  - any other rule by 400 years times its interval, after which the Gregorian calendar repeats with its weekdays.

  The first four kinds cost steps for the window and the length of one occurrence before it; the last one for up to 400 × its interval years before the window.
- **`COUNT`:** a `COUNT` counts from `DTSTART`. A daily rule without parts or with plain weekdays only, and a weekly rule with plain weekdays only, moves by whole periods of seven intervals and drops its `COUNT` by the occurrences it skips. Any other rule with a `COUNT` keeps its start. It costs steps for each day, week, month or year from `DTSTART` to the window, for a sub-daily rule for each of its intervals.
- **Cost of a kept start:** about two steps for each day a daily rule passes, and three to four for each week, month or year of the other rules. Enough such rules refuse a read that keeps few spans.

## The source

`sourceFromIcs(groups, choices, setup)` in `src/engine/file/ics-source.ts` builds a calendar source (`FileSource`) from the groups of a read and the groups the user checked.

- **Choices:** an `IcsChoice` names a checked group and its extent (`IcsChoiceExtent`), `full`, `start`, `end` or `exported`. `full`, `start` and `end` decide the weight of every entry of that group; with `exported` each entry has the weight of its own span or repeat (below). The `suggested` extents and the `times` of the read only preset the choice: the source holds no clock times.
- **Setup:** `IcsSourceSetup` gives the source's `type`, `name`, `color` and `id`. The types are `info`, `needed`, `holiday`, `paidClosure` and `mandatory`. The source is visible.
- **Refused:** a call without a choice, with a name that no group has, with a name chosen twice, or with `exported` for a group with a span or repeat without `exported` throws a `RangeError`.
- **Entries:** the checked groups in the order of `groups`; within a group its spans, then its repeats. The file keeps them in its own order ([Entries](file-format.md#entries)).
  - A span of one day is a `date` entry.
  - A span of several days is one match entry: a `range` from a `once` date with `days`. [Match](day-rules-format.md#match) allows a `once` start with `days`, and the reader reads it back as written.
  - A repeat is a match entry with its `match`, its `validFrom` and `validUntil` when it has them, and its `except` dates when there are any.
  - Every entry is named after its group, without a name when the group's name is empty.
- **Weights by type and extent:**

  | Type | `full` | `start` | `end` |
  | --- | --- | --- | --- |
  | `holiday` | `required` `"0"` | `required` `"1/2"`, `part` `"start"` | `required` `"1/2"`, `part` `"end"` |
  | `mandatory`, `needed` | `take` `"1"` | `take` `"1/2"`, `part` `"start"` | `take` `"1/2"`, `part` `"end"` |
  | `info`, `paidClosure` | – | – | – |

  For a `holiday` entry, `part` is where the free time lies ([Types](file-format.md#types)): an event at the start of the day frees the start, and the work lies at the end.
- **Weights as exported:** with `exported`, each span's and repeat's `exported` ([Shares of a source's file](#shares-of-a-sources-file)) gives its entry's weight: `take` for `mandatory` and `needed`, `required` 1 − `take` for `holiday`, whose share is the free one, and nothing for `info` and `paidClosure`; `part` as the event carries it, none without one. A source's file read back this way gives the source's entries with their shares and parts for the chosen months.
- **Limits:** `sourceFromIcs` checks none. The source is added with `applyEdit`'s `sourceAdd` (`src/engine/file/edit.ts`), which checks the entries, the `except` dates, the source days and the source as the reader would, refuses with an `EditError`, and gives a taken `id` a free one.
