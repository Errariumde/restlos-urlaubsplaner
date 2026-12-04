<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar sources

The dialog {ui:sources.title} lists the calendar sources of the plan on screen and edits them row by row. {ui:toolbar.planSources} in the menu {ui:toolbar.plan}, or in {ui:toolbar.more} on the compact toolbar, opens it. So does the button at the end of the legend, {ui:legend.editSources} or {ui:legend.addSource}. The dialog has four pages: the list, the iCal import, leave from another plan and a source's export. Each action is one step of the plan's undo history. Consecutive renames of one source are one step, and so are consecutive color changes.

Every opening starts afresh: no row is open, and no refusal shows. A line under the title states the result of each action, ending with the days left. A color change states nothing. After the dialog closes, the hint line shows the last result. On a new plan before its first leave change, the hint line keeps its text instead.

When the box {ui:new.sources.after} was checked in the dialog [New plan](new-plan#period), the dialog opens on the new plan after it is created. A paragraph then says that the plan is not saved yet. After a plan from a rule set with sources, it also says how many sources come from the rule set.

An update from a rule set can change a source's type and entries. It keeps the source's name, color and visibility ([Update rules from a rule set](rule-sets#update)).

With a rule set on screen, {ui:toolbar.planSources} in the menu {ui:toolbar.ruleSet} opens the dialog for the rule set's sources ([Edit a rule set](rule-sets#edit)). It has no {ui:sources.other.add} and no meaning "Time off needed", since a rule set holds no one's own leave. The months to read follow the preview year. The meanings' hints speak of the employer and the allowance, not of the person who plans.

## The list {#list}

The buttons for a new source come first:

- **{ui:sources.ics.add}:** opens the file picker for an iCal file (`.ics`), see [iCal import](#ics).
- **Another source from the same file:** after an add from an iCal file, a button shows the import page again for that file. It doesn't read the file again, unless the half-day times changed since. The button shows while the file has groups that no add in this opening took. Each opening of the dialog ends it. So does each new read of a file, also of the same file and also one that is refused. A file refused before it is read, because it is larger than 5 MB or the browser can't read it, keeps the button. So does a read that gets no answer.
- **{ui:sources.other.add}:** opens the file picker for a plan file (`.urlaub.json`) or a calendar file, see [Leave from another plan](#other). A hint under the buttons says what it is for.

While a picked file is read, these buttons do nothing. A plan has at most 50 calendar sources. At 50, the buttons are disabled, and a line under them says so.

Without sources, a paragraph in place of the rows says that the plan has no calendar sources yet. Otherwise {ui:sources.list} holds one row per source, in the order of the plan's sources:

- **Line:** in the source's color and line style, as the legend draws it.
- **Checkbox:** named after the source, and checked while the source shows in the calendar. A second line names the source's type. For every type except the one that only shows the days, a hint follows: a hidden source still counts, and its required work, cost and problems stay.
- **{ui:sources.edit}:** opens the row's panel and closes any other row's. One row is open at a time.

The open row's panel holds:

- **{ui:sources.name}:** Enter or leaving the field renames the source, when the text differs from the name. Enter doesn't count while an input method composes. The new name is plain text, so it replaces the name in every language. Escape in a changed field, or in one with an error, restores the name. An empty name or a name that is too long shows an error, and the source keeps its name.
- **{ui:sources.color}:** eight colors. A source that had its own color when the dialog opened gets a ninth option for it, until the dialog closes.
- **{ui:sources.up} and {ui:sources.down}:** move the source one place. The order decides which source lies on top in a day, and its line style.
- **{ui:sources.export}:** shows the [export](#export) page for the source. A source of leave from another plan has none, since the other plan's file holds that leave.
- **{ui:sources.remove}:** asks first. The confirmation's {ui:sources.remove} removes the source, which undo in the plan brings back. {ui:dialog.cancel} and Escape keep it.

{ui:dialog.close} closes the dialog. Escape closes it too, outside the confirmation and outside a name field that is changed or has an error. The focus then goes back to the control that opened the dialog. When the browser closes the dialog itself on a repeated Escape, also on another page or in the confirmation, the dialog closes as with {ui:dialog.close}. Nothing is added then, and the next opening shows the list.

## iCal import {#ics}

{ui:sources.ics.add} reads the picked file for the months that the plan period with 60 days on either side touches. The read uses the device's time zone and the device's half-day times. When the read takes longer than half a second, the line under the title says that the file is being read. Some files are refused ([Refused files](#refusals)). Any other read opens the import page.

The page holds, in this order:

- **Heading:** names the file.
- **Same name:** when a source has the name that the page starts with, a notice says that it may already hold events from this file.
- **Leave export:** when the file is a calendar file of restlos, a notice names {ui:sources.other.add}. The file reads as any calendar, and nothing is chosen for it.
- **{ui:sources.ics.type}:** nothing is chosen at the start. Each option has a hint. The options are:
  - one that only shows the days in the calendar and counts nothing;
  - days that need time off, where the app shows where leave for them is missing;
  - days off like a holiday, which lower the required work, so leave costs nothing there. Its hint names a public holiday that the app doesn't know as an example ([Holidays and day rules](day-rules#outdated));
  - a paid closure: the employer closes, and the days need no leave;
  - mandatory leave: the employer puts leave on these days, and it is taken from the allowance.

  When mandatory leave is chosen in a plan whose smallest leave unit doesn't divide a half day, a line says that mandatory leave always counts as a full day.
- **{ui:sources.ics.halves}:** four times for the morning and the afternoon. They show while the file has events with a time and the type has half days. Those are days off like a holiday, time off needed, and mandatory leave in a plan with half days. Events with a time are suggested as a full or a half day by these times. Valid times are stored on the device, or without storage until the page reloads. They are the same times as in {ui:settings.title} ([Settings](settings)). While a field differs from 08:00–12:00 and 12:30–16:30, {ui:sources.ics.defaultTimes} sets these times.
- **Groups:** one checkbox per event name, with the number of events, whether they repeat, and the first and the last day. Events without a name form the group {ui:sources.ics.untitled}. All-day events start checked, events with a time unchecked. With both kinds, they are two lists. Each list starts with {ui:sources.ics.all} and {ui:sources.ics.none}, which check or uncheck its groups.
- **{ui:sources.ics.extent}:** for the same types as the half-day times, each checked group has a select with a full day, a half day in the morning and a half day in the afternoon. It starts at the group's suggestion, else at a full day. A group whose events all carry their share, as an export of a source writes them, has one more option first: as exported. It starts at it, and each event then keeps its own share and part of the day.
- **{ui:sources.ics.months}:** shows once the page showed a group whose repeats became single dates for the months, or events outside the months. It also shows after a refused re-read, also one from the zone or the times. It then stays while the page shows. Events outside these months are not added. Regular repeats also hold beyond them.
- **{ui:sources.ics.zone}:** shows once the page showed a group with a time. Events with a time lie on the day they fall on in this zone. It starts at the device's zone and is never stored.
- **{ui:sources.name}:** starts with the calendar's name, else the file's name without `.ics`. Enter in it acts as {ui:sources.ics.submit}, except while an input method composes.
- **{ui:sources.color}:** starts with the first color that no source uses, else with the color of the new source's place.
- **{ui:sources.ics.skipped}:** one line per reason why events were skipped: tasks, journal entries, events without a date, cancelled events, events the app can't read, events before 1583 or after 9999, and events longer than a year. Events outside the months are not listed there.

A change of the months reads the file again while the first month isn't after the last. So does a change of the zone, and of the times once all four are valid. The groups then update on the page, and the line under the title says what changed. A refused re-read keeps the groups of the last successful read, and the months show the error: the file has too many events for them. Until a re-read succeeds, {ui:sources.ics.submit} moves the focus to the months and adds nothing.

{ui:sources.ics.submit} checks, in this order: months without an error, a group at all, a type, a checked group and a name. The first one that is missing shows its error and takes the focus. Then the checked groups become one new source, in one undo step. The plan stores the source with the entries of the chosen groups, not the file. The list shows again with the focus on the new row. For time off needed, the line under the title also counts the days that still need time off.

The plan can still refuse the add. The page then stays and shows the reason, such as more than 2,000 entries, more than 50 calendar sources, or too many days in the calendar sources for this period.

{ui:dialog.cancel} and Escape go back to the list without asking, unless the browser closes the dialog itself on a repeated Escape ([The list](#list)).

After an add, the button for another source from the same file shows the page again with the same read. The groups that an add took start unchecked and name the source that holds them. The same-name notice doesn't show. The name follows the chosen type until it is typed in.

## Leave from another plan {#other}

{ui:sources.other.add} reads a plan file or a calendar file. A calendar file of restlos shows the same page as a plan file. Some files are refused ([Refused files](#refusals)).

The page is for own leave that another plan already counts, such as the plan of the year before. These days cost nothing here.

The page holds, in this order:

- **Heading:** names the file.
- **Purpose:** a paragraph on what the page is for.
- **Days:** how many days of this plan's period hold leave of the other plan.
- **{ui:sources.name}:** starts with a name from the other plan's period.
- **{ui:sources.color}:** as on the [iCal import](#ics) page.
- **Notices:** a file older than the one a source of the plan shows; a file that holds this plan's own leave at an older state; for a calendar file, the events that a calendar changed. Those events are left out.

When a source of the plan already shows the plan read, the page has no purpose, no name and no color. A line names that source. {ui:sources.other.replace} takes the leave from this file into it, and the source keeps its name, color and place.

{ui:sources.ics.submit} checks the name as on the iCal import page. {ui:sources.ics.submit} and {ui:sources.other.replace} are one undo step each. The list then shows again, with the focus on the row, and the line under the title states the result. The plan can still refuse: the page then stays and shows the reason, such as more than 50 calendar sources or too many days in the calendar sources for this period.

{ui:dialog.cancel} and Escape go back to the list without asking, unless the browser closes the dialog itself on a repeated Escape ([The list](#list)).

## Export as .ics {#export}

{ui:sources.export} in a row's panel shows the export page for that source. It downloads the source's events as a calendar file. What is known of calendar apps on import is in [Calendar apps](calendar-apps#apps).

- **{ui:sources.ics.months}:** always shown, and preset to the plan period. Repeats that a calendar can't express, and half days, become single events for these months. A last month before the first shows an error. So do more events than an import could add again as a source, more than 2,000 entries.
- **{ui:sources.ics.halves}:** while an event has a time. The fields start with the device's times, and valid times become the device's times. With an invalid time, the last valid times apply.
- **{ui:sources.ics.zone}:** while an event has a time. It starts at the device's zone and is never stored.
- **Preview:** one line with the number of events, which carry their names.
- **Left out:** the number of the source's entries without an event in these months.
- **Notes:** those of the dialog {ui:ics.title} ([Calendar file](calendar-file)). One of them is for a plan never saved or the example: the first save gives the events other IDs.

{ui:ics.export} downloads the file, named after the source, with `.ics`. With an error, the focus goes to its field, and without an event to the preview. Nothing downloads then. After the download, the line under the title names the file, and the page stays.

{ui:dialog.back} and Escape go back to the list, unless the browser closes the dialog itself on a repeated Escape ([The list](#list)).

## Refused files {#refusals}

A refused file shows as an alert at the top of the list, with the focus on it. It stays until the next opening, the next refusal or the next change of page.

{ui:sources.ics.add} refuses:

- a file larger than 5 MB, before it is read;
- a file that the browser can't read;
- a file that isn't an iCal file. For a file whose name ends in `.urlaub.json`, the alert names {ui:sources.other.add};
- a file with too many events for the import;
- a file without events that the app can add. The alert lists what was skipped.

A file whose events all lie outside the months is not refused: its page opens, and the months can be widened there.

{ui:sources.other.add} refuses:

- the plan on screen itself;
- a rule set;
- a plan with more than 2,000 leave spans, too many for one calendar source;
- a calendar that restlos didn't write. The button {ui:sources.other.addAsIcs} after the alert reads the same file as {ui:sources.ics.add} does, without a second pick. That read can be refused too;
- a calendar file of restlos whose plan's details are missing or damaged;
- a text that begins as a calendar but can't be read;
- a calendar over the limits of the iCal import;
- a file larger than 10 MB, and a file that the browser can't read.
