<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Day detail

The day detail shows everything about one day and sets its own leave in parts of the plan's smallest leave unit. The component is `src/ui/calendar/DayDetail.svelte`; `src/ui/calendar/detail.ts` computes what it shows. The leave bar is `src/ui/calendar/LeaveBar.svelte`, with its parts and presses in `src/ui/calendar/leave-switch.ts`.

## Detail view

The detail shows, from top to bottom:

1. **Date:** the long date as the heading, with the "?" at the end of its row ([Help](#help)). The detail's accessible name is "Details für {date}" ("Details for {date}").
2. **Note:** the day's note, when it has one ([Note and required work by hand](#note-and-required-work-by-hand)).
3. **Required work:** a line with the label "Soll" ("Required work") and the amount, such as "Soll ½ Tag" ("Required work ½ day"). When a change by hand of the date decides the required work, "(von Hand)" ("(by hand)") follows the amount.
   - Screen readers hear where the work lies after the amount. On a day with ½ of work that is "vormittags" or "nachmittags" ("in the morning", "in the afternoon").
   - On a day with another share of work it is "am Anfang des Tages" or "am Ende des Tages" ("at the start of the day", "at the end of the day"). With no work or a full day of work they hear nothing more.
   - Below the line, a bar over the full width shows the work block and the free time beside it. Each block is as wide as its share of the day. The work block says "arbeiten" ("work"), the free time "frei" ("off").
   - The blocks have the colours and patterns of the [day cell's](day-cell.md#layers) background for the day's kind. The bar is hidden from screen readers.
4. **Leave:** a line with the label "Urlaub" ("Leave"), the amount and, when it shows, the checkbox "Ganzer Tag" ("Full day"). The [leave bar](#leave-bar) lies below it. The amount is the share of the day that leave of any kind covers: own leave, mandatory leave and other plans' leave.
5. **Cost and work left:** the line "Kostet" ("Costs") with the [cost of the day](counting-model.md#cost-of-a-day). Then the line "Restarbeitszeit" ("Work left") with the work that no leave covers.
6. **Calendar sources:** the list "Kalenderquellen" ("Calendar sources"), one item for each calendar source with an entry on the day.
   - An item names the source, then the names of its entries on the day: "Schulferien: Herbstferien" ("School holidays: Autumn break").
   - Below the name, a thin bar marks where the entries lie in the day, in the source's accent colour and line style.
7. **Reasons:** the list "Gründe" ("Reasons") of what decided the required work, then the mandatory leave and other plans' leave.
8. **Problems:** the list "Probleme" ("Problems"), one sentence for each problem of the day, in the overdraft colour; the sentence of mandatory leave on time without work names its day rules and calendar sources ([Kinds](problems.md#kinds)). The list shows only on a day with a problem. On a plan's day in the plan period, each `uncoveredNeed` sentence is followed on its own line by the button "An diesem Tag nicht nötig" ("Not needed on this day"), marked `data-not-first` ([Problems, Allowance panel](problems.md#allowance-panel)). The result and a refusal show in the hint line, or in the sheet's own live line. After a dismissal the focus goes to the detail itself; a refusal keeps it on the button.
9. **Buttons:** "Notiz hinzufügen…" ("Add note…"), or "Notiz bearbeiten…" ("Edit note…") on a day with a note, and "Soll ändern…" ("Change required work…"), on a plan's day in the plan period ([Note and required work by hand](#note-and-required-work-by-hand)).

With a rule set on screen ([Rule sets, On the page](rule-sets.md#on-the-page)) the detail has no leave part, no cost and work-left lines, no "Außerhalb des Planzeitraums" or "Kein Urlaub nötig", no problems, no note and no buttons: it shows the date, the required work, the calendar sources and the reasons (`meta.kind` in `src/ui/calendar/DayDetail.svelte`).

A value line whose amount is 0 shows "–" instead. Screen readers hear words in place of the label and the dash:

| Line | German | English |
| --- | --- | --- |
| Required work | "Kein Soll" | "No required work" |
| Leave | "Kein Urlaub" | "No leave" |
| Cost | "Kostet nichts" | "Costs nothing" |
| Work left | "Keine Restarbeitszeit" | "No work left" |

A day without leave of any kind has no leave part when it has no required work or lies outside the plan period. It then has no cost line and no work-left line either. In their place the detail says "Außerhalb des Planzeitraums" ("Outside the plan period") outside the plan period, else "Kein Urlaub nötig" ("No leave needed"). A day with leave keeps its leave part, where its own leave can be taken away. The main screen opens no detail outside the plan period; the component gallery shows that case.

**Reasons:** the reasons say what decided the required work, one item per layer of the required work in the order of its layers. Mandatory leave follows, one item per piece, then other plans' leave, one item per plan. A day whose only layer is the work week with a full day of work has the one item "Normaler Arbeitstag" ("Normal working day").

| Reason | German | English |
| --- | --- | --- |
| Work week | "Normaler Freitag: 1 Tag" | "Normal Friday: 1 day" |
| Public holiday | "{name} (Feiertag): frei" | "{name} (public holiday): off" |
| Holiday calendar | "{name} (Feiertagskalender): ½ Tag" | "{name} (holiday calendar): ½ day" |
| Paid closure | "{source} (bezahlte Betriebsruhe): frei" | "{source} (paid closure): off" |
| Day rule, at most | "{label} (Tagesregel): höchstens ½ Tag" | "{label} (day rule): at most ½ day" |
| Day rule, exactly | "{label} (Tagesregel): genau ½ Tag" | "{label} (day rule): exactly ½ day" |
| Manual override | "Von Hand geändert: ½ Tag" | "Changed by hand: ½ day" |
| Mandatory leave | "{source} (Pflichturlaub): ½ Tag" | "{source} (mandatory leave): ½ day" |
| Another plan's leave | "Urlaub aus {plan}: zählt dort" | "Leave from {plan}: counts there" |

- A value of 0 reads "frei" ("off"). A day rule with 0 has no "höchstens" or "genau".
- A holiday calendar's item is named after its entry, else after the calendar.
- A day rule is named by its label, a source by its name. A rule without a label, and a rule or a source the plan doesn't have, are named by their ID.

**The checkbox "Ganzer Tag":** it shows on a leave bar with more than one part and at least one switch. Its states:

- **Ticked:** leave lies on the day, and leave of any kind covers all of the day's work. This includes 24 December after H, with only the morning booked.
- **Unticked:** no leave lies on the day.
- **Mixed:** otherwise.

Unticked or mixed, a click sets a full day by the [range rules](calendar-interaction.md#range-rules) on a day in the plan period with required work. Ticked, or on any other day, a click takes the own leave away. A checkbox whose click would change nothing is disabled.

**Changes:** each click on the checkbox or on a switch, and each drag along the leave bar, is one change and one undo step. The detail stays open and shows the day after the change. While a change is being applied, the switches and the checkbox change nothing. On a day without required work or outside the plan period, own leave can only be taken away.

## Note and required work by hand

A plan's day in the plan period has a note and a change of its required work by hand ([File format](file-format.md)), and its detail shows and edits both, however the detail opened ([Opening and closing](#opening-and-closing)). The dialog [Notes and days changed by hand](notes-and-changes.md) lists them all. The detail loads both through the worker's `dayByHand` (`app.dayByHand`, `src/ui/calendar/by-hand.svelte.ts`) for each new plan state (the detail's `stateKey`: the app's state, or the gallery's), so an edit, an undo or a redo while the detail is open shows at once. A rule set and a day outside the plan period load nothing.

**The note:** a paragraph right under the date heading. Its line breaks are kept and it shows at most four lines; screen readers get all of it, after "Notiz:" ("Note:"). It is isolated from the text around it (`<bdi>`).

**The buttons:** one row at the end of the detail, below a thin rule, in an element marked `data-not-first`: the popover's first focus and the leave bar's last fallback for the focus pass over them, as over the "?" ([Dialogs and popovers](controls.md#dialogs-and-popovers)). The first focus stays on the leave bar, or on a day without one goes to the popover. Each button stays the same element when its text changes, so the focus can go back to it. A press before the day's note and change have loaded marks both buttons unavailable for a moment (`aria-disabled="true"`) and opens the dialog once they come; when another day shows, the detail closes or the load ends without them, the press is forgotten and no dialog opens later.

**The dialogs:** "Notiz hinzufügen…" and "Notiz bearbeiten…" open the note dialog (`src/ui/calendar/NoteDialog.svelte`), "Soll ändern…" the required work dialog (`src/ui/calendar/RequiredDialog.svelte`). Both are modal dialogs ([Dialogs and popovers](controls.md#dialogs-and-popovers)). The "?" of each opens the help topic `day-detail`: the note dialog's at the anchor `note`, the required work dialog's at `by-hand`.

- **Over the sheet:** the dialog lies inside the sheet, which stays open behind it.
- **With the popover:** the dialog lies beside the popover, which hides while the dialog is open and shows again, on the same day, when it closes. A modal dialog that opens over one inside a popover, such as the help from the dialog's "?" or the key `?`, would hide the popover with the dialog in it. The help therefore opens over the dialog, and its close gives the focus back to the dialog's "?".

A dialog is on the page only while it is open, so its controls never take the detail's first focus.

- **Note dialog:** the title "Notiz für {date}" ("Note for {date}") with the long date, and the multi-line field "Notiz" ("Note") with the first focus. Its hint, always shown: "Wird mit dem Plan gespeichert. Steht nicht im Kalender-Export, nicht im Druck und nicht im Regelwerk." ("Saved with the plan. Not in the calendar export, the print or the rule set.").
  - From 1800 code points a counter "Noch {n} Zeichen" ("{n} characters left") below the field, said politely once the typing pauses for a second; over 2000 "{n} Zeichen zu viel" ("{n} characters too many"), the field invalid, and Speichern refuses with "Die Notiz darf höchstens 2.000 Zeichen haben." ("A note can have at most 2,000 characters."). The field has no `maxlength`.
  - Buttons: "Notiz löschen" ("Delete note") on a day with a note, "Abbrechen" ("Cancel") and "Speichern" ("Save"). Speichern saves the text trimmed at both ends; an empty text deletes the note.
  - **Draft:** Escape and Abbrechen change nothing, but a text that differs from the note stays in page memory for that date (`src/ui/calendar/note-drafts.svelte.ts`) until the page closes or another document opens. Opening the dialog again shows it with "Nicht gespeicherter Entwurf wiederhergestellt." ("Unsaved draft restored."), which is also the start of the field's description, and the link button "Entwurf verwerfen" ("Discard draft"), after which the focus goes to the field.
- **Required work dialog:** the title "Soll für {date} ändern" ("Change required work for {date}") and the choice "Soll" ("Required work"): "Wie berechnet ({value})" ("As computed ({value})") with the value the rules give, "Kein Soll (frei)" ("No required work (off)"), the multiples of the plan's smallest leave unit and "1 Tag" ("1 day").
  - Radios for at most five choices, else a select with the same options; the current state is chosen ("Wie berechnet" without a change) and takes the first focus. Its hint, always shown: "„Wie berechnet“ folgt den Regeln, auch wenn sie sich ändern. Ein fester Wert ersetzt für diesen Tag alle Regeln." ("“As computed” follows the rules, also when they change. A fixed value replaces all rules for this day.").
  - **Free time:** for a fixed value strictly between 0 and 1 day, the radios "Freie Zeit" ("Free time"): for ½ day "Frei ist der Vormittag" or "Frei ist der Nachmittag" ("The morning is free", "The afternoon is free"), otherwise "Frei ist der Anfang des Tages" or "Frei ist das Ende des Tages". Chosen first: the change's part, else the free part of the computed day when it is partly free, else the end.
  - Buttons: "Änderung entfernen" ("Remove change") on a day with a change, "Abbrechen" and "Speichern". "Wie berechnet" and Speichern also removes the change.
- **Refusals** show as the field's or the choice's error, which takes the focus; the dialog stays open.
- **After Speichern** the dialog closes and the detail shows the result: the note, or the new required work with "(von Hand)", the reason "Von Hand geändert: {value}" and the cost after the change. The focus goes back to the button that opened the dialog. The result is said after the dialog closed, as the page behind it was inert: in the hint line, or in the sheet's live line while the detail is a bottom sheet ([Hint line](screen-sizes.md#hint-line)).
- **Escape** closes only the dialog; the detail stays open, or shows again, and the focus goes back to its button.

The reasons for the dialogs, the drafts and the choices are in [Notes and changes by hand](../explanation/notes-choices.md).

Each save is one undo step; a save that changes nothing, such as "Wie berechnet" on a day without a change or an empty note on a day without one, makes no step and says nothing: the dialog only closes.

## Opening and closing

The detail opens for a day in the plan period:

- with the mouse and touch: a right-click, Ctrl+click on macOS, and a long press ([Mouse](calendar-interaction.md#mouse), [Touch](calendar-interaction.md#touch));
- with the keyboard: Enter and the context-menu key on the focused day ([Keyboard](calendar-interaction.md#keyboard));
- from a problem's row in the allowance panel ([Problems](problems.md#allowance-panel)).

One detail is open at a time. Opening it for another day replaces it; opening it again for the day it shows changes nothing. It closes when another document opens. The detail does not open on hover. What switching the view or the alignment does to an open detail is in [Calendar views](calendar-views.md).

The detail is a bottom sheet when one of these holds, and a popover otherwise:

- the calendar area is narrower than the day detail's threshold in [Breakpoints](screen-sizes.md#breakpoints);
- the primary pointer is coarse (`pointer: coarse`);
- a touch opened it.

How the popover and the bottom sheet open, close and move the focus is under [Dialogs and popovers](controls.md#dialogs-and-popovers). For the detail, the day's cell is the element they open from and give the focus back to.

**Popover:** it opens next to the day's cell. Its content is 20rem wide, or narrower in a narrow window. A detail taller than the window, such as one with a long note in a short window, scrolls inside the popover, which stays inside the window. The calendar stays usable while it is open:

- A click anywhere outside it closes it, and the click still acts on what it lands on.
- A click on free space therefore only closes it. A click on a day or a week number closes it and acts on that day or week.

**Bottom sheet:**

- The sheet has its own live line for the result of each change ([Hint line](screen-sizes.md#hint-line)).

### Help

- **The "?":** an icon button with the icon `help` at the end of the heading's row, named `help.about` with the detail's accessible name: "Hilfe zu „Details für {date}“" ("Help on “Details for {date}”"). It opens the help at the topic `day-detail`, without an anchor, so at its title ([Help, Entry points](help.md#entry-points)).
- **Not the first focus:** it sits in an element marked `data-help-button`. The popover's first focus on opening and the leave bar's last fallback for the focus pass over it ([Dialogs and popovers](controls.md#dialogs-and-popovers), [Keyboard](#keyboard)).
- **The key `?`:** the popover and the sheet have the same target, so the key opens the topic too ([The key `?`](help.md#the-key-)).
- **Popover:** the help's opening closes the popover ([Dialogs and popovers](controls.md#dialogs-and-popovers)). The day's cell is the help's opener, from the "?" and from the key, so the focus goes back to the day when the help closes. The detail stays closed.
- **Bottom sheet:** the help opens over the sheet, which stays open. When the help closes, the focus goes back to the "?", or after the key to the element that had it.
- **Inline,** in the component gallery: the focus goes back to the "?" when the help closes.

## Leave bar

The leave bar shows the day in parts of the plan's smallest leave unit (`minUnit`). It is a group named "Urlaub an diesem Tag" ("Leave on this day"). Its segments lie in the order of the day, one element each: a switch or a fixed block. The bar lines up with the bar of the required work above it.

### Parts

The bar has one part per `minUnit`, capped as [Units](counting-model.md#units) states (`partCount`):

| `minUnit` | Parts | Names |
| --- | --- | --- |
| `"1"` | 1 | "Ganzer Tag" ("Full day") |
| `"1/2"` | 2 | "vormittags", "nachmittags" ("Morning", "Afternoon") |
| `"1/4"` | 4 | "1. Viertel" to "4. Viertel" ("1st quarter" to "4th quarter") |
| `"1/16"` | 16 | "1. Sechzehntel" to "16. Sechzehntel" ("1st sixteenth" to "16th sixteenth") |
| `"1/48"` | 24 | "1. Vierundzwanzigstel" to "24. Vierundzwanzigstel" ("1st twenty-fourth" to "24th twenty-fourth") |
| `"1/480"` | 32 | "1. Zweiunddreißigstel" to "32. Zweiunddreißigstel" ("1st thirty-second" to "32nd thirty-second") |

### Switches

Each part with work is a switch, drawn over the part's working time only.

- A switch is grey where no leave lies. Own leave, mandatory leave and other plans' leave are drawn inside it where they lie in the day.
- Own and mandatory leave lie at the start or the end of the day, as their `part` says. Another plan's leave lies at its span.
- Mandatory leave is drawn over own leave, and own leave over another plan's leave.
- A switch is pressed when own leave covers all of its time that the other kinds of leave leave free. It is mixed when own leave covers some of that time, and not pressed when it covers none.

A press on a day in the plan period with required work:

- **No own leave shown:** fills from the edge of the day nearer to the part, up to and including the part. Own leave that mandatory leave hides wholly is not shown.
- **Own leave below a full day:** a press on a part that is not pressed or mixed extends the own leave up to and including it. A press on a pressed part shrinks the own leave so that it stops short of that part.
- **A full day of own leave:** on a day with time without work, a press takes away the pressed part and the parts between it and the edge where the time without work lies. Otherwise it takes away the pressed part and the parts between it and the nearer edge of the day.

The own leave a press gives reaches an edge of the day and never overlaps another plan's leave. A press that would leave own leave only on time without work takes the own leave away instead. On a day without required work or outside the plan period, a press on a pressed or mixed switch takes the own leave away. A switch whose press would change nothing is disabled.

### Fixed blocks

Fixed blocks are the segments that no press changes:

- time without work;
- a part that mandatory leave or another plan's leave covers wholly, as one block of the kind that covers more of it, mandatory leave when both cover as much;
- mandatory leave and another plan's leave on time without work.

A block of time without work has the fill of the free block in the bar of the required work, and the word "frei" ("off"). Mandatory leave has its stripes and "Pflichturlaub" ("Mandatory leave"). Another plan's leave has a dashed outline in the other-plan colour and "aus anderem Plan" ("From another plan").

Neighbouring fixed blocks of one kind merge. In a ¾ day with unit ½, the afternoon is a ¼ switch "nachmittags" beside a ¼ fixed block.

Own leave that overlaps no work at all, from a file or after the required work changed, is a problem. The time without work it covers becomes switches, one per part, and their press takes that leave away. Without that leave, the time is a fixed block again.

### Widths

- Each segment is as wide as its share of the day.
- With at most four parts (units `"1"`, ½, ⅓ and ¼), a switch is at least 2.75rem wide. The fixed blocks beside it shrink first.
- A segment too narrow for its text shows none. The fit is measured again when the segment or its text changes size. One bar may show a name in one language and hide it in another. The name for screen readers stays.
- Parts finer than ¼ are below the target size. A 1/16 part is under 20 px wide in the popover's 20rem content.
- axe checks the bars in the component gallery's day details in halves and quarters, with the WCAG 2.2 AA rules and so the target-size rule. It leaves out the group in sixteenths, issue 0049 (leave bar parts below ¼ are under the target size).

### Names

A switch is a toggle button (`aria-pressed`: `true`, `false` or `mixed`) named by its part. Its name doesn't change with its state:

- the halves "vormittags" and "nachmittags" ("Morning", "Afternoon");
- the whole day "Ganzer Tag" ("Full day");
- a smaller part by its place and share: "4. Sechzehntel" ("4th sixteenth").

A switch over time without work is named like the fixed block it stands for: "nachmittags: frei" ("Afternoon: off"). No two switches of a bar share a name.

A fixed block shows its short word, hidden from screen readers. Screen readers read where it lies and what it is (`detail.fixed`):

| Block | German | English |
| --- | --- | --- |
| One part | "nachmittags: frei" | "Afternoon: off" |
| Several parts | "13. bis 16. Sechzehntel: frei" | "13th to 16th sixteenth: off" |
| Both halves, not the whole day | "vormittags bis nachmittags: frei" | "Morning to afternoon: off" |
| The whole day | "Ganzer Tag: aus anderem Plan" | "Full day: from another plan" |

The kinds read "frei", "Pflichturlaub" and "aus anderem Plan" ("off", "mandatory leave", "from another plan").

### Keyboard

- The bar is one Tab stop (roving tabindex): the switch the focus was on last on this day, else the first enabled switch. A bar without an enabled switch has no Tab stop.
- The checkbox "Ganzer Tag" is a Tab stop of its own, before the bar.
- Right and Left move to the next or the previous switch in the reading direction. Down and Up move to the next or the previous switch in the order of the day.
- Home and End move to the first and the last switch. No key moves past them.
- With Alt, Ctrl or Cmd, these keys do nothing in the bar.
- Space and Enter press the focused switch.
- Disabled switches and fixed blocks are no stops. Screen readers read the fixed blocks in browse mode.

After a press, the focus stays on the pressed switch. When that switch is gone or disabled, the focus goes to the enabled switch nearest to it, else to the first enabled control of the detail other than its "?" and the buttons at its end, else to the detail.

### Touch and mouse

A tap or a click on a switch is a press. A drag along the bar sets how far the own leave reaches, in steps of the parts:

- **Start:** the primary pointer pressed with its main button on an enabled switch. While a change is being applied, no drag starts.
- **Edge:** the drag reaches from the edge the own leave lies at, when the own leave is below a full day and the bar shows it. On a full day of own leave that has time without work, it reaches from the edge opposite that time, so the parts with work stay booked. Otherwise it reaches from the edge of the day nearer to the pressed part.
- **Reach:** from that edge through the part under the pointer, with the guards of a press.
- **Pointer:** the pointer picks the switch nearest to it, also over a fixed block. Past either end of the bar it picks the end switch. It is off the bar only when it is more than the bar's own height above or below it.
- **Drag threshold:** a press becomes a drag only once the pointer is over another part and more than 10 px from where it was pressed (`POINTER_SLOP_PX`). Until then, a release on the bar presses the part the pointer went down on.

While dragging:

- The bar, the leave line and "Ganzer Tag" draw the leave as it would be. "Kostet" and "Restarbeitszeit" show the values the engine gives for it.
- When the dragged change moves to another part, the lines keep the values of the previous one until the engine answers. An answer for an older change is dropped.
- Before the first answer, after a failed answer and while the pointer is off the bar, the lines show the day's own values.
- The hint line shows no preview of the drag.
- The switches keep their `aria-pressed` and disabled state as the bar is. The preview shows only in their look.
- A switch that only the preview has is hidden from screen readers (`aria-hidden`) until the drag ends.
- While the pointer is off the bar, the bar shows no preview.
- While a pointer is down on the bar, Space and Enter press neither a switch nor "Ganzer Tag".

The end of a drag:

- **Release on the bar:** applies the change as one change and one undo step. The hint line beside the popover, or the sheet's own live line, states the result once. Screen readers hear only that result.
- **No change:** Escape, a cancelled pointer and a release off the bar end the drag without a change. Escape then leaves the detail open. A release where no leave can reach changes nothing either.
- **Leaving the window:** ends the drag without a change. The click of a release that comes back over the bar later presses nothing.

After a drag without a change, the focus is on the pressed switch, or on the switch nearest to it when the preview took it away.

On a touch screen, a finger moved sideways on a switch drags (`touch-action: pan-y pinch-zoom`). Moved up or down, it scrolls the sheet, and the drag ends without a change.
