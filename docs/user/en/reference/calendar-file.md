<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar file

The dialog {ui:ics.title} exports the leave of the plan on screen as a calendar file (`.ics`). {ui:toolbar.exportIcs} in the menu {ui:toolbar.file}, or in {ui:toolbar.more} on the compact toolbar, opens it. The file is an RFC 5545 calendar in UTF-8. Its titles and names are in the language of the app.

The dialog holds, in this order: the title of the events, the [options](#options), the [half-day times and the time zone](#times), a preview, the [left out leave](#left-out) and notes. One note says that the file doesn't tell approved leave from planned leave, and that a title can say so. Another says how to import the file, as the how-to [Calendar apps](calendar-apps) explains. A note on the events' IDs follows when it applies.

The choices, the title and the time zone among them, stay while their plan is on screen. A save keeps them, also one that gives the plan a new ID. Another plan, also one that comes while the dialog is open, {ui:toolbar.close} and a reload reset them. Closing the dialog keeps them. Only the half-day times are stored.

{ui:dialog.close} and Escape close the dialog. The focus goes back to {ui:toolbar.file} or {ui:toolbar.more}, the button that opened it. Events or a file that are still being made when the dialog closes change nothing.

## Events and options {#options}

- **{ui:ics.eventTitle}:** the title of all leave events. It starts as "Leave", or as "Leave (example)" for the example. This preset follows the language until the title is edited; an edited title stays. Enter in the field acts as {ui:ics.export}, except while an input method composes.
- **Valid title:** it has a visible character, and at most 63 characters (Unicode code points) in English, 74 in German. So every title, with its share and its part of the day, has at most 100 characters. The limit is that of the language that shows.
- **Events:** without {ui:ics.stretches}, each day of the plan period that costs leave gives one event per run of leave without a gap. Own and mandatory leave count alike. A day has several events when leave from another plan or work left lies between its runs.
- **All-day:** an event that covers the day's whole work. The work lies at the start of the day, or at its end when the day's free time lies at its start.
- **Part of a day:** any other event. It has [times](#times). Its title adds its share of the day, as the app writes day amounts, and its part of the day. The first row that holds gives the part. The titles are examples with the title "Leave"; the share is that of the event:

  | Run | Title, for example |
  | --- | --- |
  | ends at most at half the day | "Leave (½, morning)" |
  | starts at half the day or later | "Leave (½, afternoon)" |
  | starts at the day's start | "Leave (¾, from the start of the day)" |
  | ends at the day's end | "Leave (¾, until the end of the day)" |
  | any other | "Leave (¼)" |

{ui:ics.fullDays} holds two checkboxes, both off at the start:

- **{ui:ics.timed}:** an event that would be all-day gets the times of its run. On a day with work in the morning only, these are the morning's times. Its title then adds no share and no part.
- **{ui:ics.stretches}:** one event per run of days, from its first to its last leave day. A run joins days with an all-day event, own or mandatory leave. It also joins the days between them without required work, such as weekends and public holidays. Any other day ends the run. So does a day with an event for part of the day, which stays an event of its own. With {ui:ics.timed}, this box is unchecked and unavailable, and its hint says why. Without {ui:ics.timed}, it shows its own choice again.

{ui:ics.holidays} is a checkbox, off at the start. It adds one all-day event per public holiday of the plan's region in the period. Its title is the holiday's name as the app shows it. Two holidays on one day are two events. A holiday's regular day and its substitute on the same day are one event, since they have the same ID (see "IDs and reading back"). Days of calendar sources give no event. Its hint says that holidays show the place of work.

### Names

- **The calendar's name:** the title and the calendar years of the plan period, such as "Leave 2027" or "Leave 2027–2028".
- **The file's name:** the title, made fit for a file name, and the years, such as `Leave_2027.ics` or `Leave_2027-2028.ics`.

## Left out {#left-out}

A day gives a leave event only when its own or mandatory leave costs something. Notes, required work changed by hand, time off needed, other calendar sources and leave from another plan are not in the events.

- **Contract data:** the file doesn't hold the contract's name, references, rules and work week. The exception is what the events show of a day's work. Nor does the file hold the notes, the names of the plan and its sources, or the allowance.
- **What the events show:** which part of a day that costs leave is leave, and whether it is own or mandatory leave. An event of a day's whole work, as every all-day leave event is, so shows that day's work too.
- **Approved or planned:** the file doesn't tell approved leave from planned leave.

When there are any, a paragraph after the preview counts the plan's own leave entries without an event. These are the entries whose day lies outside the period or costs nothing. An entry on a day that costs only for mandatory leave is not counted. Mandatory leave that costs nothing isn't in the file and isn't counted either.

## Times {#times}

An all-day event has dates only, from its first day to its last. An event of part of a day has clock times, and so has every leave event with {ui:ics.timed}:

- **Clock times:** the first half of the day lies evenly on the morning of the half-day times, and the second half on the afternoon. They are rounded to whole minutes. An end at half the day is the morning's end, and a start there is the afternoon's start. An event over half the day is one event over the break. With the default times, ¾ of the day from its start is 08:00–14:30.
- **Shortest event:** one minute, inside its half of the day.
- **Time zone:** the clock times count in the chosen time zone and are written in UTC. A time that a clock change repeats is its first occurrence, and one that it skips lies after the change. An end that isn't after its start is one minute after it. A zone that the browser doesn't know counts as UTC.
- **In the file:** when an event has clock times, the file names the zone. It has no time zone definition.

The dialog's fields for them:

- **{ui:sources.ics.halves}:** the fields of the half-day times in {ui:settings.title}. Valid times apply at once and are a setting of the device. The app keeps them on this device, or without storage until the page reloads. The next iCal import of [Calendar sources](calendar-sources#ics) uses them too. With an invalid time, the last valid times apply, and its field shows the error. The dialog says so once when the focus leaves the fields. Times that another tab sets show in the fields, unless a field has an error. While a field differs from the default times, {ui:sources.ics.defaultTimes} sets them.
- **{ui:sources.ics.zone}:** shows while an event has a time. It lists the zones of the iCal import and starts at the device's zone. Its hint says that timed events get their times in this zone and that the file names it.

## Export

The preview gives the number of events, the first and the last day, and the first event's title. With several events, it also gives that event's day. Without events, it says that there is nothing to export. Each change of a checkbox, the zone, the half-day times or the plan computes the events again. Only the last result counts, and meanwhile the old text stays.

When the events can't be computed, an alert says so, and the preview is empty. The choices and the focus stay. The next change and the next press of {ui:ics.export} try again. When restlos has stopped working because of an error, the alert has the main screen's text for that, and {ui:ics.export} only says it again.

{ui:ics.export} is never disabled. It goes through these steps:

1. An invalid title takes the focus and shows its error, else the first invalid time field does. The title's error goes with its next edit.
2. Events still being computed are awaited. Another press meanwhile does nothing. The file holds the choices and the title that show once the events are in, and they are checked again then.
3. Without events, the preview takes the focus.
4. The file is downloaded. The dialog stays open, the focus stays where it is, and a line names the file. When the file is over 1 MB, the line says that Google Calendar doesn't accept it. When the IDs are random, it says that too.

The second click of a double click and the repeats of a held Enter export nothing. Any change empties the line. After a change made while the file is being made, the line shows that file's message.

## IDs and reading back

Every event has an ID (`UID`):

- **What it depends on:** for leave, the plan's ID, the event's start and end, and its leave spans. For a holiday, the plan's ID, the holiday's rule and its days. A moved day, other leave spans, other times of a timed event and another plan ID give another ID.
- **What it doesn't depend on:** the title with its share, the language, the plan's revision and its period.
- **Equal IDs:** an exact copy of an event has the same ID. So do a holiday's regular day and its substitute on the same day. The file holds such an event once. Two different holidays on one day have different IDs.
- **The first save:** the example gets a new ID at its first save. So does a plan never saved, one created in the app or restored from a copy of one. All their events then get other IDs. Later saves keep the ID. For these plans, a note in the dialog says so.
- **Random IDs:** where the browser can't compute the IDs, every event gets a random ID, new with each export. A note in the dialog says so.
- **A copy of a plan file:** a plan file copied in the file manager, or handed to another person who saves it, keeps its ID. Its events can then have the same IDs as those of the original ([Calendar apps](calendar-apps)).

{ui:sources.other.add} in [Calendar sources](calendar-sources#other) reads the file back as leave from another plan. It takes the same leave as from the plan's file, whatever the options, half-day times and time zone of the export. A file of the plan on screen is refused. The page names the events that a calendar changed, and those are left out. Events with the same leave spans, as after a second import into a calendar, count once and not as changed. A file with more than 2,000 leave spans is refused, as a plan file is; the export has no such limit.
