<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Notes and days changed by hand

The dialog "Notizen und von Hand geänderte Tage" ("Notes and days changed by hand") lists a plan's notes, its changes of required work by hand and the exceptions of its time-off needs, each to jump to or to remove (`src/ui/plan/ByHandDialog.svelte`, `src/ui/plan/by-hand-list.svelte.ts`). The day detail adds and edits notes and changes ([Note and required work by hand](day-detail.md#note-and-required-work-by-hand)); the problems add exceptions ([Problems, Allowance panel](problems.md#allowance-panel)). The reasons are in [Notes and changes by hand](../explanation/notes-choices.md#the-list).

## Opening

- **Entry:** "Notizen und von Hand geänderte Tage…" ("Notes and days changed by hand…", `toolbar.byHand`) in the [Plan menu](controls.md#plan-menu), and in the [More menu](controls.md#more-menu) on the compact toolbar. A rule set on screen has neither entry, and `openByHand` in `src/ui/plan/commands.svelte.ts` opens nothing without a plan.
- **Form:** a [Dialog](controls.md#dialogs-and-popovers) with `titleFocus` and `scrollCue`, mounted in `src/ui/screens/MainScreen.svelte`. Its "?" opens the help topic `notes-and-changes` at its title.
- **Rows:** each opening asks the worker for the rows (`byHandList`, [Architecture](architecture.md)) and starts with an empty live line.
- **Closing:** "Schließen" ("Close") and Escape close the dialog. The focus goes back to the menu's button, "Plan" or "Mehr" ("More").

## Rows

The rows inside the plan period stand under level-3 headings of their month, such as "Mai 2027" ("May 2027"), in the worker's order: by day, then note, change and exception, then the sources' order. The rows outside the plan period follow under the heading "Außerhalb des Planzeitraums" ("Outside the plan period"). Each heading names the list of its rows.

A row holds the date in the long style with the weekday, such as "Montag, 3. Mai 2027" ("Monday, 3 May 2027"), its content and the button "Entfernen" ("Remove"):

| Row | German | English |
| --- | --- | --- |
| note | "Notiz: {text}" | "Note: {text}" |
| change, in the plan period | "Soll: ½ Tag (wie berechnet: 1 Tag)" | "Required work: ½ day (as computed: 1 day)" |
| change, outside the plan period | "Soll: ½ Tag" | "Required work: ½ day" |
| exception | "Ausnahme: „{source}“ braucht an diesem Tag keine Freizeit" | "Exception: “{source}” needs no time off on this day" |

- **Note:** the first line of the note, trimmed at both ends and cut at 100 code points. "…" follows when more of the note follows. The text and a source's name are isolated from the text around them (U+2068, U+2069).
- **Change:** a value of 0 reads "frei" ("off"), as a computed value of 0 does. "wie berechnet" is the required work the rules give the day without the change.
- **Exception:** a date in the `except` of a `needed` source's match entry, once per source and day ([Time off needed](file-format.md#time-off-needed)). The list shows every such date, from a dismissal or from an iCal import, inside the plan period and outside it. A row doesn't say which entry its date belongs to: when several match entries of one source have the date, the row stands for all of them, and its removal takes the date out of each. So a person can't see which rows belong to an entry that is full; removing an exception of another entry of the same source makes no room for it.
- **Bound:** at most 2000 exception rows: those inside the plan period first, by date, then those outside it, by date. While more exist, inside or outside the period, the line "{number} weitere Ausnahmen werden nicht gezeigt." ("{number} more exceptions aren't shown.") follows the rows. Notes and changes all have a row, outside the plan period too.
- **Empty:** "Keine Notizen und keine von Hand geänderten Tage. Beides legst du in den Details eines Tages an." (`"No notes and no days changed by hand. You add both in a day's details."`, `byHand.empty`).

## Jump

Inside the plan period the date is a button, underlined like a link. Its press closes the dialog without giving the focus back, then shows the day as a problem's row does (`showProblem`, [Problems, Allowance panel](problems.md#allowance-panel)): the day scrolls into view and takes the focus, and its detail opens. Outside the plan period the date is bold text.

## Remove

"Entfernen" is named "Notiz am {date} entfernen", "Änderung am {date} entfernen" or "Ausnahme am {date} in „{source}“ entfernen" ("Remove the note on {date}", "Remove the change on {date}", "Remove the exception on {date} from “{source}”"), with the source's name isolated (catalog key `byHand.removeOn`). `{date}` is the day and the short month, such as "3. Mai". It adds the year, such as "1. Jan. 2025", for a row outside the plan period and for a day and month that the rows hold in more than one year. So every "Entfernen" has a name of its own.

- **Edit:** it sends one edit: `note` without text, `override` without a value, or `needExceptionRemove` with the day and the row's source ([Time off needed](file-format.md#time-off-needed)). Each is one change and one undo step. A press while a removal runs does nothing.
- **Exception:** its removal gives the day back to the need, which then reports its problem again where the day doesn't cover it. Outside the plan period the removal changes no day of the plan; it leaves the entry one exception below its limit of 400. A single-date entry that a dismissal removed has no row; undo brings it back.
- **Focus:** after a removal the rows load again. The focus goes to "Entfernen" of the row in the removed row's place, else of the row before it, else to the dialog's title.
- **Live line:** the dialog's first element is its own live line (`role="status"`). It says the result with the hint line's text, such as "Notiz am 3. Mai entfernt." ("Note on 3 May removed.") ([Hint line](screen-sizes.md#hint-line)). Where the row's "Entfernen" names the year, the result does too: "Notiz am 1. Jan. 2025 entfernt." (`withYear` of the `edited` status, `app.edit`'s option `withYear`). The same text a second time is said again (`announced` in `src/ui/calendar/status.ts`). The hint line shows the result too, without announcing it (`listed` of the `edited` status, `announces`).
- **Refusals:** the live line says why, and the rows stay. A removed exception that would take the calendar sources over their limit of days: "Ohne diese Ausnahme hätten die Kalenderquellen zu viele Tage. Die Ausnahme bleibt eingetragen." ("Without this exception the calendar sources would have too many days. The exception stays."). Any other refusal: "Das ließ sich nicht entfernen. Lade die Seite neu und versuche es noch einmal." ("This couldn't be removed. Reload the page and try again.").
