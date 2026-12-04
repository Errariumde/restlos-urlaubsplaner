<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Notes and changes by hand

This page explains how the day detail shows and edits a day's note and its change of required work by hand, how the day cell marks them, how the list of notes and changes shows them, and how a problem takes a day out of a time-off need. The facts are in [Day detail, Note and required work by hand](../reference/day-detail.md#note-and-required-work-by-hand), [Day cell, Marks](../reference/day-cell.md#marks), [Notes and days changed by hand](../reference/notes-and-changes.md), [Problems, Allowance panel](../reference/problems.md#allowance-panel) and [Plan](../reference/file-format.md#plan).

## The detail and the dialogs

- **Two buttons open modal dialogs:** the detail shows the note and the change, and "Notiz hinzufügen…" ("Add note…") or "Notiz bearbeiten…" ("Edit note…") and "Soll ändern…" ("Change required work…") open a small dialog each. A dialog saves only on "Speichern" ("Save"), so nothing is saved by accident. It has room for a multi-line field and for hints that are always shown. It works the same over the popover and over the bottom sheet.
- **The note under the date:** the note is what the person wrote about the day, so it comes before the values. Four lines keep a long note from pushing the values out of the popover; screen readers get all of it.
- **The buttons at the end:** the popover's first focus goes to the first control in it. The detail shows a day and sets its leave, so the leave bar keeps the first focus. The buttons come after it and are marked to be passed over, as the "?" is.
- **The popover hides while a dialog is open:** a modal dialog that opens over a dialog inside a popover, such as the help from the dialog's "?", hides that popover with the dialog in it. So the dialog lies beside the popover, which hides and shows again on the same day when the dialog closes. The bottom sheet is a modal dialog itself, which a second modal dialog doesn't close, so the dialog lies inside it.
- **The result is said after the dialog closed:** while a modal dialog is open, the page behind it is inert, and a live region there may go unheard. The detail says the result again once the dialog is gone.
- **A save that changes nothing says nothing:** "Änderung entfernt" ("Change removed") on a day without a change, or "gelöscht" ("deleted") on a day without a note, would tell the person something false.

## The note dialog

- **A counter from 1800 code points, and no `maxlength`:** `maxlength` cuts pasted text without a word. The counter shows only near the limit, so it doesn't distract while a short note is written. The limit of 2000 is the file format's limit for a note.
- **Drafts stay in page memory, per date:** Escape and "Abbrechen" ("Cancel") must change nothing in the plan, yet a long text lost by one key press is a loss. A draft kept in page memory gives the text back on the next opening, without a confirmation dialog on every cancel. The file holds only what the person saved. Browser storage would keep a private text after the page closed, so the draft lives in page memory only. Another document's dates are other days, so its opening drops the drafts.
- **The hint names where a note is not:** no export, print or rule set carries notes. A person who writes a note for a print would otherwise look for it there.

## The required work dialog

- **"Wie berechnet" first, with its value:** "Wie berechnet (1 Tag)" ("As computed (1 day)") follows the rules when they change, and "1 Tag" ("1 day") pins the day. Showing the computed value in the first option keeps the two apart, also when they are the same size. The hint says which one does what.
- **Radios up to five choices, a select above:** radios show every choice at once. A plan whose smallest leave unit is ½ or 1 day has at most four choices, so the common case gets radios. A unit of ¼ day gives six, and the finest unit hundreds. A list of radios that long doesn't fit a small dialog, so those plans get a select with the same options.
- **The free part only between 0 and 1 day:** at 0 and at a full day no part of the day is free and worked at once, so there is nothing to place. Between them the part decides which part of leave costs and whether a need at one end of the day is covered, so the dialog asks.
- **"Vormittag" and "Nachmittag" for ½ day:** a half day is named that way in the rest of the app, and "start" and "end" would make the person translate. Other values have no such names, so they say the start or the end of the day.
- **The free part starts at the computed day's:** choosing a value of the same size as the rules give then keeps the day's shape. Without a free part in the computed day, the end is the file format's default.

## The day cell

- **One mark for a note or a change:** a change by hand pins a day against later rule changes, so it must show as well as a note does. Two marks would crowd a cell whose other top corner holds the "+" of the lanes. The cell's name and the detail say which of the two the day has.
- **The mark lies above the rings:** today's ring and the selection ring would otherwise cover it on the days a person looks at most.

## The list

- **The name "Notizen und von Hand geänderte Tage":** the dialog "Als Regelwerk speichern" ("Save as rule set") already names what stays in the plan that way. "Änderungen" ("Changes") alone means the unsaved changes of a file.
- **Exceptions in the list:** an exception takes a day out of a need as lastingly as a change by hand pins a day. The file can't tell an exception from a dismissal from one from an iCal import, and both have the same effect, so the list shows them all. Besides undo, it is the one place in the app that gives a single day back to a need.
- **At most 2000 exception rows, those inside the plan period first:** notes and changes are at most 2000 each in a file. Exceptions are bounded per entry only, so a file within its limits can hold hundreds of thousands. A list that long would take seconds to draw and is no use to read. An exception inside the period changes the plan, so those come first. One outside it changes no day of the plan, but it counts toward its entry's 400, so the list shows it too: an iCal import of a long series writes such dates, and the refusal at 400 sends the person to the list.
- **The long date with the weekday:** a plan period can hold two Januaries, and rows outside the period can lie in any year. The weekday and the year keep such rows apart.
- **The focus on the next row's "Entfernen":** every row has that button, and rows outside the period have no date button. Its name says which entry has the focus after the removal.
- **The result said once, in the dialog:** the page behind a modal dialog is inert, so its hint line may go unheard. The dialog's own live line says the result, and the hint line keeps it quiet for after the close.
- **No virtualised list:** a list of at most 2000 notes, 2000 changes and 2000 exceptions draws without it, and a virtualised list is harder to use with a screen reader and with the browser's find.

## Dismissing a time-off need

- **"An diesem Tag nicht nötig":** the words say what the press does to the source: the need no longer asks for this day. "Ausblenden" ("Hide") would suggest that the need still holds and only its mark goes.
- **The accessible name contains the visible words:** speech input finds a button by what it shows. So the name is "An diesem Tag nicht nötig, 3. Mai", with the day after the words, as "Urlaub entfernen, 3. Jan." beside it.
- **Every source of the problem at once:** a problem names all needs the day doesn't cover. Dismissing only one would leave the problem in place, so one press takes the day out of all of them, as one undo step.
- **A single-date entry goes:** an entry whose only date is excepted has no day left. Removing it keeps the file free of empty entries, and undo brings it back.
- **The refusal at 400 exceptions:** 400 is the file format's limit per entry. The refusal names the source and the list, where one of the entry's exceptions can go, inside the plan period or outside it. It speaks of the entry that covers the day, not of the source, since an exception of another entry of the same source makes no room.
- **Every refusal of a dismissal says why:** a press that changes nothing and says nothing looks broken, so a full file or another refusal is said in the hint line as the other edits' refusals are.
- **Two lines in a problem's row:** the day's button and the action are two controls. On one line their link styles would run together.
- **The focus after a dismissal:** in the problems list it goes to the next row's action, so several needs can be dismissed in turn. In the detail it goes to the detail itself, since the problem and its button are gone and its problems have no heading.

## Rejected alternatives

- **Editing in the detail itself:** one click less, but the popover closes on Escape and on a click outside, which would lose a draft or save it by accident. The popover has no room for a multi-line field, and a field above the leave bar would take the first focus.
- **Editing only in a list of all notes and changes:** a day's facts are in its detail, and a person who looks at a day wants to change it there.
- **A confirmation dialog on Escape:** it would interrupt every cancel, and the draft keeps the text without asking.
- **A select for every plan:** it hides the choices behind a press, which the common case with four choices doesn't need.
- **A list of hidden problems kept apart from the sources:** it would need a place of its own in the file, beside the exceptions the file format already has. An exception in the source says what is true: the need doesn't apply on that day.
