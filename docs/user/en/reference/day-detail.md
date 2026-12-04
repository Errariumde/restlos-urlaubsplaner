<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Day detail

The day detail shows everything about one day and sets its own leave in parts of the plan's [smallest leave unit](plan-settings#working-time). It opens for a day in the plan period:

- with the mouse: a right-click, or Ctrl+click on macOS;
- on a touch screen: a long press;
- with the keyboard: Enter or the context-menu key on the focused day ([Calendar](keyboard-shortcuts#calendar));
- from a problem's row in the allowance panel ([Problems](calendar#problems)).

One detail is open at a time. Opening it for another day replaces it. It doesn't open on hover. Switching the [view](calendar#views) closes it.

## Pop-up and bottom sheet

The detail is a bottom sheet when one of these holds, and a pop-up next to the day otherwise:

- the calendar area is narrower than 32.5rem;
- the primary pointer is coarse, as on a touch screen;
- a touch opened it.

**Pop-up:** its content is 20rem wide, or narrower in a narrow window. The calendar stays usable: a click outside closes the detail and still acts on what it lands on. A click on a day or a week number therefore acts on that day or week. Escape closes the detail. When the focus was in the detail or nowhere, it goes back to the day. The hint line states the result of each change.

**Bottom sheet:** it shades the page behind it. Escape, {ui:dialog.close} and a press that starts and ends on the shade close it, and the focus goes back to the day. The bottom sheet has its own line for the result of each change.

## What the detail shows

From top to bottom:

1. **The date** as the heading.
2. **Note:** the day's note, when it has one ([Note](#note)).
3. **{ui:detail.required.label}:** the day's required work, then a bar of its work and free time ([Required work](#required)). When a change by hand decides the required work, {ui:detail.required.byHand} follows the amount ([Change by hand](#by-hand)).
4. **{ui:detail.leave.label}:** the share of the day that leave of any kind covers: own leave, mandatory leave and other plans' leave. On a leave bar with more than one part and at least one switch, the line holds the checkbox {ui:detail.fullDay}. The [leave bar](#leave-bar) lies below it.
5. **{ui:detail.cost.label}:** the cost of the day. Then **{ui:detail.remaining.label}:** the work that no leave covers.
6. **{ui:detail.sources}:** one item for each [calendar source](calendar-sources) with an entry on the day. An item names the source, then the names of its entries on the day. Below the name, a thin bar marks where the entries lie in the day, in the source's colour and line style.
7. **{ui:detail.reasons}:** what decided the required work, then the mandatory leave and other plans' leave ([Reasons](#reasons)).
8. **{ui:detail.problems}:** one sentence for each problem of the day, in the overdraft colour. The sentence for mandatory leave on time without work names its day rules and calendar sources. The list shows only on a day with a problem. Time off needed that the day doesn't cover has the button {ui:needException.dismiss} below its sentence ([Exceptions](notes-and-changes#exceptions)).
9. **Buttons:** {ui:detail.note.add}, or {ui:detail.note.edit} on a day with a note, and {ui:detail.override} ([Note](#note), [Change by hand](#by-hand)).

A value line whose amount is 0 shows {ui:detail.zero}. Screen readers hear words instead, such as {ui:detail.leave.none} or {ui:detail.cost.none}.

A day without leave of any kind and without required work has no leave part and no lines for the cost and the work left. It says {ui:detail.notNeeded} instead. A day with leave keeps its leave part, where its own leave can be taken away.

Amounts are shares of a day. A day has 480 units, and every amount is a whole number of them. An amount shows as whole days, then the fraction in lowest terms, such as 12¾ or 3/32.

## Note {#note}

A day of a plan can have a note, such as a reminder of an appointment. The detail shows it under the date, with its line breaks, in at most four lines. Screen readers hear all of it. In the calendar, a day with a note has a small triangle in its top corner at the start ([Day cells](calendar)).

{ui:detail.note.add} or {ui:detail.note.edit} opens a dialog with the date in its title. It has the field {ui:dayNote.label}, which has the focus. Its hint says: {ui:dayNote.hint}

- **Length:** a note has at most 2,000 characters. From 1,800 characters, a line below the field says how many are left. Past 2,000, it says how many are too many, and {ui:dayNote.save} refuses to save.
- **{ui:dayNote.save}:** saves the text without the spaces and line breaks at its start and its end. An empty text deletes the note.
- **{ui:dayNote.delete}:** shows on a day with a note and deletes it.
- **{ui:dialog.cancel} and Escape:** close only the dialog, without a change.

**Draft:** a text that differs from the note stays as a draft of that date until the page closes or another plan or a rule set is on screen. The dialog shows it again the next time it opens, with the line {ui:dayNote.restored} The button {ui:dayNote.discard} brings back the note and drops the draft. The draft is never saved in a file.

A plan has at most 2,000 notes. A rule set on screen has no notes, and its detail has no buttons.

## Required work {#required}

The line {ui:detail.required.label} shows the day's required work. Screen readers hear after the amount where the work lies: in the morning or in the afternoon on a day with ½ of work, at the start or at the end of the day with another share. With no work or a full day of work, they hear nothing more.

Below the line, a bar over the full width shows the work block and the free time beside it, each as wide as its share of the day. The work block says {ui:detail.work}, the free time {ui:detail.off}. The blocks have the colours and patterns of the day's background in the calendar. Screen readers don't read the bar.

The required work comes from layers. It is the lowest value of these:

- the work week's value for the weekday;
- 0 on a public holiday and in a paid closure;
- the share of a calendar source of the type that gives a day off like a holiday;
- the value of each day rule that lowers the required work to at most a value.

A day rule that sets the required work to exactly a value comes after these layers. When several such rules give different values, the lower one wins, and the day has a problem. A change by hand of the single date comes last ([Change by hand](#by-hand)). Mandatory leave, other plans' leave, time off needed and calendar sources that only show their days don't change the required work. Why the lowest value decides is explained in [How restlos counts leave](counting). Where public holidays and day rules come from is in [Holidays and day rules](day-rules).

The work lies in one block. On a day with less than a full day of work, the free time lies at the end, unless the layer that decides the required work puts it at the start. On a part-time weekday of the work week, the work lies at the start of the day.

### Change by hand {#by-hand}

A change by hand sets the required work of one date in the plan. It replaces all layers and day rules for that day, and it can raise the required work as well as lower it. Raising it to a full day turns a public holiday into a working day. In the calendar, the day has the small triangle in its top corner at the start, as a day with a note has.

{ui:detail.override} opens a dialog with the date in its title. It has the choice {ui:override.legend}:

- **As computed:** the first option, with the value the rules give. It follows the rules, also when they change.
- **{ui:override.none}:** no required work on the day.
- **The multiples of the plan's [smallest leave unit](plan-settings#working-time)** up to a full day.

With up to five options, each option is a radio button. With more, the options are in a list. The choice starts at the day's current state and has the focus. Without a change, that is “As computed”. Its hint says: {ui:override.hint}

**{ui:override.partLegend}:** for a fixed value between 0 and a full day, a second choice says which part of the day is free. For ½ day it offers the morning or the afternoon, for other values the start or the end of the day. It starts at the part of the change, else at the free part of the computed day, else at the end. Its hint says: {ui:override.partHint}

- **{ui:override.save}:** sets the change. “As computed” removes it.
- **{ui:override.remove}:** shows on a day with a change and removes it.
- **{ui:dialog.cancel} and Escape:** close only the dialog, without a change.

After the change, the line {ui:detail.required.label} shows {ui:detail.required.byHand}, and the list {ui:detail.reasons} names the change with its value ([Reasons](#reasons)). The cost of the day follows the new required work. Leave that lay on the day stays. When the change leaves it on time without work, the day has a problem ([Problems](calendar#problems)).

A plan has at most 2,000 days changed by hand. A rule set on screen has no changes by hand.

## Saving a note or a change

After {ui:dayNote.save}, the dialog closes and the detail shows the day after the change. The focus goes back to the button that opened the dialog. The hint line, or the bottom sheet's own line, says what changed, such as that the note on a date was saved. When a change of required work gives the plan more problems than before, it also says how many the plan has.

Each save is one undo step. A save that changes nothing makes no step and says nothing.

## Cost and work left

- **{ui:detail.cost.label}:** the overlap of own and mandatory leave with the day's working time. Own and mandatory leave on the same time count once. Mandatory leave costs nothing where another plan's leave lies. Leave from another plan costs nothing in this plan.
- **{ui:detail.remaining.label}:** the work that no leave covers, own, mandatory or from another plan.

On a day with ½ of work in the morning, a full day of leave costs ½. Half a day of leave in the morning costs ½, and half a day in the afternoon costs nothing. Why the cost is the overlap with the working time is explained in [How restlos counts leave](counting).

## Changes

- **{ui:detail.fullDay}:** shows on a leave bar with more than one part and at least one switch. It is ticked when leave lies on the day and leave of any kind covers all of the day's work. It is unticked when no leave lies on the day, and mixed otherwise.
- **Unticked or mixed,** a click on a day with required work sets a full day, as the [calendar's actions](calendar#marking) do. Without other leave on the work, the day gets a full day of own leave. Beside mandatory leave or another plan's leave, own leave covers all the work they leave free, from an edge of the day. Work left free on both sides of such leave leaves the day unchanged.
- **Ticked, or on a day without required work,** a click takes the own leave away.
- **Disabled:** a checkbox or a switch whose click would change nothing.

Each click on the checkbox or on a switch, and each drag along the leave bar, is one change and one undo step. The detail stays open and shows the day after the change. While a change is being applied, the switches and the checkbox change nothing. On a day without required work, own leave can only be taken away.

## Leave bar {#leave-bar}

The leave bar shows the day in parts of the plan's smallest leave unit. Screen readers hear it as the group {ui:detail.actions}. It lines up with the bar of the required work above it. Its segments lie in the order of the day, each a switch or a fixed block. Some units and their parts:

| Smallest leave unit | Parts |
| --- | --- |
| 1 day | 1, the whole day |
| ½ day | 2, morning and afternoon |
| ¼ day | 4 quarters |
| 1/16 day | 16 sixteenths |
| 1/48 day | 24 twenty-fourths |
| 1/480 day | 32 thirty-seconds |

The bar has at most 32 parts. A finer unit is drawn in its smallest multiple that gives at most 32 parts. Why a day has units this small is explained in [How restlos counts leave](counting).

### Switches

Each part with work is a switch, drawn over the part's working time only.

- **Look:** a switch is grey where no leave lies. Own leave, mandatory leave and other plans' leave are drawn inside it where they lie in the day. Mandatory leave is drawn over own leave, and own leave over another plan's leave.
- **Where leave lies:** own and mandatory leave lie at the start or the end of the day, another plan's leave at its own time.
- **State:** a switch is pressed when own leave covers all of its time that the other kinds of leave leave free. It is mixed when own leave covers some of that time, and not pressed when it covers none.

A press on a day with required work:

- **No own leave shown:** fills from the edge of the day nearer to the part, up to and including the part. Own leave that mandatory leave hides wholly is not shown.
- **Own leave below a full day:** a press on a part that is not pressed or mixed extends the own leave up to and including it. A press on a pressed part shrinks the own leave so that it stops short of that part.
- **A full day of own leave:** on a day with time without work, a press takes away the pressed part and the parts between it and the edge where the time without work lies. Otherwise it takes away the pressed part and the parts between it and the nearer edge of the day.

The own leave a press gives reaches an edge of the day and never overlaps another plan's leave. A press that would leave own leave only on time without work takes the own leave away instead. On a day without required work, a press on a pressed or mixed switch takes the own leave away.

### Fixed blocks

No press changes a fixed block:

- time without work, with the fill of the free time in the bar above and the word {ui:detail.off};
- a part that mandatory leave or another plan's leave covers wholly, as one block of the kind that covers more of it, or of mandatory leave when both cover as much;
- mandatory leave and another plan's leave on time without work.

Mandatory leave has stripes, and another plan's leave a dashed outline. Each also shows a word that names it. Neighbouring fixed blocks of one kind merge. On a day with ¾ of work and the unit ½, the afternoon is a ¼ switch beside a ¼ fixed block.

Own leave that overlaps no work at all, from a file or after the required work changed, is a problem. The time without work it covers then shows as switches, one per part, and their press takes that leave away. Without that leave, the time is a fixed block again.

### Size and names

- **Width:** each segment is as wide as its share of the day. With at most four parts, a switch is at least 2.75rem wide, and the fixed blocks beside it shrink first.
- **Text:** a segment too narrow for its text shows none. The name for screen readers stays.
- **Names:** a switch is a toggle button named by its part, such as the morning or the 4th sixteenth, or {ui:detail.fullDay}. A switch over time without work is named like the fixed block it stands for. Screen readers read where a fixed block lies and what it is.

### Keyboard

- **Tab:** the bar is one Tab stop: the switch the focus was on last on this day, else the first enabled switch. A bar without an enabled switch has no Tab stop. The checkbox {ui:detail.fullDay} is a Tab stop of its own, before the bar.
- **Arrows:** Right and Left move to the next or the previous switch in the reading direction. Down and Up move to the next or the previous switch in the order of the day. Home and End move to the first and the last switch. With Alt, Ctrl or Cmd, these keys do nothing in the bar.
- **Space and Enter** press the focused switch.
- **Not a stop:** disabled switches and fixed blocks. Screen readers read the fixed blocks in browse mode.

After a press, the focus stays on the pressed switch. When that switch is gone or disabled, it goes to the enabled switch nearest to it, else to the first enabled control of the detail other than its "?", else to the detail.

### Mouse and touch

A click or a tap on a switch is a press. A drag along the bar sets how far the own leave reaches, in steps of the parts:

- **Start:** the primary pointer pressed with its main button on an enabled switch. While a change is being applied, no drag starts.
- **Threshold:** a press becomes a drag once the pointer is over another part and more than 10 px from where it went down. Until then, a release on the bar presses the part the pointer went down on.
- **Reach:** from an edge of the day through the part under the pointer, by the rules of a press. The edge is the one the own leave lies at, when it is below a full day and the bar shows it. On a full day of own leave with time without work, it is the edge opposite that time. Otherwise it is the edge nearer to the pressed part.
- **Pointer:** it picks the switch nearest to it, also over a fixed block, and past either end of the bar the end switch. It is off the bar only when it is more than the bar's own height above or below it.
- **Preview:** while dragging, the bar, the line {ui:detail.leave.label} and {ui:detail.fullDay} draw the leave as it would be. {ui:detail.cost.label} and {ui:detail.remaining.label} show the values it would give, once they are computed. When the drag moves to another part, they keep the previous values until then. Before the first values, after a failed computation and while the pointer is off the bar, they show the day's own values. While the pointer is off the bar, the bar shows no preview. The hint line shows no preview.
- **Release on the bar:** applies the change as one change and one undo step. Its result shows once.
- **No change:** Escape, a cancelled pointer and a release off the bar end the drag without a change. Escape then leaves the detail open. A release where no leave can reach changes nothing either. Leaving the window ends the drag without a change.

On a touch screen, a finger moved sideways on a switch drags. Moved up or down, it scrolls the bottom sheet, and the drag ends without a change.

## Reasons {#reasons}

The list {ui:detail.reasons} has one item per layer of the [required work](#required), in the order of its layers. One item per piece of mandatory leave follows, then one per other plan whose leave lies on the day. A day whose only layer is the work week with a full day of work has the one item {ui:detail.reason.normalDay}.

| Reason | The item names |
| --- | --- |
| Work week | the weekday and its value |
| Public holiday | the holiday and its value |
| Holiday calendar | the entry, else the calendar, and its value |
| Paid closure | the source and its value |
| Day rule that lowers | the rule and the value it allows at most |
| Day rule that sets | the rule and its exact value |
| Change by hand | its value |
| Mandatory leave | the source or the rule, and its share |
| Another plan's leave | the plan, and that the leave counts there |

- **Values:** a value of 0 reads {ui:detail.off}. A day rule's item with 0 has no "at most" or "exactly".
- **Names:** a day rule is named by its label, a source by its name. A rule without a label, and a rule or a source the plan doesn't have, are named by their ID.
