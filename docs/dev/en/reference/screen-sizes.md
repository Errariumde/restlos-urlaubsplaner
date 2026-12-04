<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Screen sizes

The main screen adapts its layout to two widths (`src/ui/screens/MainScreen.svelte`):

- **The calendar area** sets the layout of the [calendar views](calendar-views.md). The views read it with container queries on the `calendar` container, which measure its inner width, not the window's.
- **The main screen** sets the allowance layout: a sidebar or a bar at the top.

## Breakpoints

All breakpoints are in rem, as the ["Sizes" hard rule](../../../../AGENTS.md#hard-rules) requires. The px values hold at the browser's default text size, where 1rem is 16 px. A larger text size moves every breakpoint to a wider window.

| Breakpoint | px at the default text size |
| --- | --- |
| 32.5rem | 520 px |
| 50rem | 800 px |
| 68.75rem | 1100 px |

The day detail is a bottom sheet when the calendar area is narrower than 32.5rem (`DETAIL_SHEET_BELOW` in `src/ui/screens/MainScreen.svelte`). This width includes the area's padding, unlike the inner width that the container queries measure. The [day detail](day-detail.md#opening-and-closing) names its other conditions for the sheet.

The main screen's width also switches the toolbar: below 32.5rem it is the [compact toolbar](controls.md#more-menu).

The table below reads each width as the calendar area's for the two view columns, and as the main screen's for the allowance column.

| Width | Month tiles | Month columns | Allowance |
| --- | --- | --- | --- |
| ≥ 1100 px | 4 months per row | all columns that fit, at least 13; more scroll sideways | sidebar at the inline end |
| 800–1099 px | 3 per row | scroll sideways | sidebar at the inline end |
| 520–799 px | 2 per row | 6 columns visible | compact bar at the top, expandable |
| < 520 px | 1 per row | 3 columns visible | compact bar at the top, details as a bottom sheet |

- The month columns' day column stays at the inline start at every width.
- The sidebar is 20rem wide; the calendar area takes the rest of the width.
- With the sidebar shown, the calendar area is narrower than the main screen by the sidebar and its own padding. A main screen of 1100 px therefore shows the views of the 520–799 px row.
- The expanded details of the compact bar take at most half the window's height and scroll inside the bar.

## Always in view

The allowance and the hint line stay in view while the page scrolls:

- **Compact bar:** the bar and the hint line under it stick to the top of the window. The calendar's cells and the month columns' day column scroll under them.
- **Sidebar:** the sidebar sticks to the top of the window. When its content is taller than the window, the sidebar scrolls itself. The hint line sticks to the top of the window above the calendar area.
- **Selection mode:** the selection bar sticks to the bottom of the window, and the hint line moves into it.
- **Engine alert:** while the engine's alert shows ([Live regions](accessibility.md#live-regions)), it sticks with the hint line: below the compact bar and its hint line, or below the hint line at the top of the calendar area beside the sidebar. In the selection mode it sits there without the hint line. It starts below a wrapped hint line. It lies over the calendar and takes no room in the layout, so the calendar does not move when it appears or goes. A day reached with the keyboard scrolls to below it.

## Status line

The toolbar's status line ([File operations, Unsaved state](file-operations.md#unsaved-state)) follows the plan's title and period in the toolbar's title block. The title block wraps: on a wide toolbar the line usually fits on the title's row; on the compact toolbar it moves to its own row under the title. A file's name breaks anywhere when it is wider than the toolbar. The toolbar scrolls with the page, so the status line is not always in view.

## Notes

One note at a time shows under the toolbar, in the flow, not in the sticky region of [Always in view](#always-in-view) (`src/ui/files/NoteSlot.svelte`). The order is the revision note, the other-tab note, the download note, the first-save note: the first one that is due shows, and a lower one waits until it goes. While a revision or other-tab note that is due [waits to show](file-operations.md#revision-notes), a lower note shows or keeps showing. The note that waited then takes its place. Between a revision note that goes and the other-tab note after it, no lower note shows.

## Revision note

The [revision note](file-operations.md#revision-notes) pushes the calendar down while it shows. The icon `warning` starts its text, and the text wraps, the date at its spaces too. A word that fits a line is not broken. Its buttons, "Mehr dazu" and the close button in this order, stay together at the inline end, beside the text while the text keeps 15rem, else below it, and the text then takes the note's whole width. The text goes below the icon when it would have less than 10rem beside it. The icon and the buttons keep their size. Without a note its live region takes no space.

## Other-tab note

The [other-tab note](file-operations.md#other-tab-note) has the revision note's place and look.

## Download note

The [download note](file-operations.md#download-note) sits under the toolbar at every width, in the flow, not in the sticky region of [Always in view](#always-in-view). It pushes the calendar down while it shows: from the first download of a page session until its close button, except while a note above it in the order or a new plan's first-save note shows. Its text wraps, and its buttons "Mehr dazu" and the close button, in this order, stay together at the inline end, or move below the text when the row is too narrow for both.

## First-save note

The [first-save note](file-operations.md#first-save-note) takes the download note's place under the toolbar, in the flow, at every width, while a new plan was never saved. It never shows together with the download note. Its text wraps, and its buttons "Mehr dazu" and "Speichern…", in this order, stay together at the inline end, or move below the text when the row is too narrow for both.

## Hint line

The hint line has room for one line of text (`src/ui/calendar/HintLine.svelte`). A longer text grows over the calendar and does not push it down. The calendar does not move when the text wraps during a drag. A day reached with the keyboard scrolls to below the whole text and above the selection bar. Dates and amounts in the hint line do not break inside.

After every change, by keyboard, mouse or touch, the hint line states the result (`src/ui/calendar/status.ts`). The result is quiet: muted text, no band, not bold. A preview has a band and bold text. The result names one of the following, then the allowance left:

| Change | German | English |
| --- | --- | --- |
| One day | "15. Jan.: ganzer Tag Urlaub. 6 Tage übrig." | "15 Jan: leave full. 6 days left." |
| Several days | "5 Tage geändert. 6 Tage übrig." | "5 days changed. 6 days left." |
| An update from a rule set, with the number of rows chosen | "Regeln aktualisiert: 3 Änderungen übernommen. 6 Tage übrig." | "Rules updated: 3 changes applied. 6 days left." |
| Plan settings | "Planeinstellungen geändert. 6 Tage übrig." | "Plan settings changed. 6 days left." |
| Undo of the plan settings | "Rückgängig: Planeinstellungen. 6 Tage übrig." | "Undone: plan settings. 6 days left." |
| Redo of the plan settings | "Wiederholt: Planeinstellungen. 6 Tage übrig." | "Redone: plan settings. 6 days left." |
| Rule set settings, on a rule set on screen | "Regelwerkseinstellungen geändert." | "Rule set settings changed." |
| Undo of the rule set settings | "Rückgängig: Regelwerkseinstellungen." | "Undone: rule set settings." |
| Redo of the rule set settings | "Wiederholt: Regelwerkseinstellungen." | "Redone: rule set settings." |
| Undo of a calendar source step | "Rückgängig: Entfernen von „Kita“. 6 Tage übrig." | "Undone: removing “Kita”. 6 days left." |
| Redo of a calendar source step | "Wiederholt: Reihenfolge der Kalenderquellen. 6 Tage übrig." | "Redone: order of calendar sources. 6 days left." |
| Undo of an update from a rule set | "Rückgängig: Regeln aktualisiert. 6 Tage übrig." | "Undone: rules updated. 6 days left." |
| Redo of an update from a rule set | "Wiederholt: Regeln aktualisiert. 6 Tage übrig." | "Redone: rules updated. 6 days left." |
| Any other undo | "Rückgängig. 6 Tage übrig." | "Undone. 6 days left." |
| Any other redo | "Wiederholt. 6 Tage übrig." | "Redone. 6 days left." |
| A calendar source edit | "„Kita“ entfernt. 6 Tage übrig." | "Removed “Kita”. 6 days left." |
| A day's note saved, without the days left | "Notiz am 3. Mai gespeichert." | "Note on 3 May saved." |
| A day's note deleted, without the days left | "Notiz am 3. Mai gelöscht." | "Note on 3 May deleted." |
| A day's note removed from the list of notes and days changed by hand, without the days left | "Notiz am 3. Mai entfernt." | "Note on 3 May removed." |
| A day's required work changed by hand | "Soll am 3. Mai auf ½ Tag geändert. 6 Tage übrig." | "Required work on 3 May changed to ½ day. 6 days left." |
| A day's change by hand removed | "Änderung am 3. Mai entfernt. 6 Tage übrig." | "Change on 3 May removed. 6 days left." |
| Undo of a day's note | "Rückgängig: Notiz am 3. Mai. 6 Tage übrig." | "Undone: note on 3 May. 6 days left." |
| Undo of a day's required work | "Rückgängig: Soll am 3. Mai. 6 Tage übrig." | "Undone: required work on 3 May. 6 days left." |
| Redo of a day's note | "Wiederholt: Notiz am 3. Mai. 6 Tage übrig." | "Redone: note on 3 May. 6 days left." |
| Redo of a day's required work | "Wiederholt: Soll am 3. Mai. 6 Tage übrig." | "Redone: required work on 3 May. 6 days left." |
| A day taken out of one time-off need, without the days left | "Freizeit am 3. Mai für „Kita“ nicht mehr nötig." | "Time off on 3 May no longer needed for “Kita”." |
| A day taken out of several time-off needs, without the days left | "Freizeit am 3. Mai für „Kita“ und „Schule“ nicht mehr nötig." | "Time off on 3 May no longer needed for “Kita” and “Schule”." |
| An exception removed, without the days left | "Ausnahme am 3. Mai in „Kita“ entfernt." | "Exception on 3 May removed from “Kita”." |
| Undo of a day taken out of time-off needs | "Rückgängig: Freizeit am 3. Mai nicht mehr nötig. 6 Tage übrig." | "Undone: time off on 3 May no longer needed. 6 days left." |
| Undo of an exception removed | "Rückgängig: Entfernen der Ausnahme am 3. Mai. 6 Tage übrig." | "Undone: removing the exception on 3 May. 6 days left." |
| Redo of a day taken out of time-off needs | "Wiederholt: Freizeit am 3. Mai nicht mehr nötig. 6 Tage übrig." | "Redone: time off on 3 May no longer needed. 6 days left." |
| Redo of an exception removed | "Wiederholt: Entfernen der Ausnahme am 3. Mai. 6 Tage übrig." | "Redone: removing the exception on 3 May. 6 days left." |

A change of required work, or its removal, that leaves the plan with more problems than before says how many the plan has after it, before the days left: "Der Plan hat jetzt 2 Probleme." or "The plan has 2 problems." (`problems` of the `edited` status, set by `app.edit`). The value is the day's required work after the change. No required work reads "frei" ("off"), as in the day detail: "Soll am 3. Mai geändert: frei." ("Required work on 3 May changed: off."). A note or required work edit that changes nothing makes no undo step and says nothing (`app.edit` reports no status). A removal from the list of notes and days changed by hand is marked `listed` on the `edited` status (`app.edit`'s option `listed`); only a note's text differs for it. Where the row's remove button named the year, the date has it too (`withYear`, `app.edit`'s option `withYear`): "Notiz am 1. Jan. 2025 entfernt." ("Note on 1 Jan 2025 removed."). The time-off needs a day was taken out of are listed in the edit's order as the UI language joins a list, each quoted (catalog key `needException.source`). The same words fit a dismissal that added an exception and one that removed a single-date entry. A text that ends with the date has a single full stop there: a short month that ends with a stop of its own ("Rückgängig: Notiz am 11. Nov. 6 Tage übrig.") takes the place of the text's stop (the select argument `dateStop`). When the entry of a time-off need that covers the day already has its 400 exceptions, the hint line says "Der Eintrag von „Kita“, der diesen Tag betrifft, hat schon 400 Ausnahmen. Entferne eine Ausnahme dieses Eintrags in „Notizen und von Hand geänderte Tage“." or "The entry of “Kita” that covers this day already has 400 exceptions. Remove one of this entry's exceptions in “Notes and days changed by hand”.", with the source's name in the UI language as the plan on screen holds it, else its `id`, and without the days left (`exceptRefused` with the reason `except`, set by `app.edit`, catalog key `needException.refused`). A dismissal refused for another reason says why with the same key: `fileBytes` and a plain refusal ([Problems, Allowance panel](problems.md#allowance-panel)). The day detail says these results again once the dialog that made them has closed, as the page behind a modal dialog is inert ([Day detail, Note and required work by hand](day-detail.md#note-and-required-work-by-hand)).

With one row chosen, the update says "Regeln aktualisiert: eine Änderung übernommen." or "Rules updated: one change applied." (`rulesUpdated` in `src/ui/calendar/status.ts`). An update with no row chosen only records the rule set, and the hint line says "Revision {revision} von „{name}“ vermerkt, keine Regeln geändert." or "Recorded revision {revision} of “{name}”, no rules changed.", with the rule set's revision and its contract name in the UI language, else its `id`, and without the days left (`ruleSetRecorded`, catalog key `status.ruleSetRecorded`; [Rule sets, The update](rule-sets.md#the-update)). A rule set picked from the menu while a file opens or a save runs isn't read, and the hint line says "Das Regelwerk wurde nicht gelesen, weil gerade eine Datei gespeichert oder geöffnet wird. Wähle es danach noch einmal." or "The rule set wasn't read because a file is being saved or opened. Choose it again afterwards." (`ruleSetBusy`, catalog key `updateRules.busy`).

Past the allowance, the result ends with "3½ Tage über dem Kontingent." or "3½ days over the allowance." instead of the days left. For a rule set on screen (`PlanMeta.kind` `"ruleSet"`), which has no allowance, the result ends without either. The texts come from the catalog key `status.text`.

An undo or a redo names the step it moved over (`StepLabel` in `src/ui/worker/protocol.ts`), and a settings edit names the step it made, as the worker labels them: the plan settings, the rule set settings for a settings edit of a rule set on screen (`ruleSetSettings`), a calendar source step with the source's name in the UI language, a template step with the template's name, an update from a rule set, a day's note or required work with its date, or a day taken out of time-off needs or put back into one with its date. A leave step and a step without a label get the plain text. The source steps' names:

| Step | German | English |
| --- | --- | --- |
| Add | "Hinzufügen von „{name}“" | "adding “{name}”" |
| Remove | "Entfernen von „{name}“" | "removing “{name}”" |
| Rename | "Umbenennen von „{name}“" | "renaming “{name}”" |
| Color | "Farbe von „{name}“" | "color of “{name}”" |
| Show or hide | "Anzeige von „{name}“" | "showing “{name}”" |
| Move | "Reihenfolge der Kalenderquellen" | "order of calendar sources" |
| Replace | "Ersetzen von „{name}“" | "replacing “{name}”" |

The template steps' names:

| Step | German | English |
| --- | --- | --- |
| Load | "Laden der Vorlage „{name}“" | "loading the template “{name}”" |
| Replace | "Ersetzen der Vorlage „{name}“" | "replacing the template “{name}”" |
| Remove | "Entfernen der Vorlage „{name}“" | "removing the template “{name}”" |
| Images | "Bilder der Vorlage „{name}“" | "images of the template “{name}”" |

A rename's step carries the name the source had before it, also when several renames merged into one step.

An edit of a calendar source clears the result. When the Kalenderquellen dialog closes, the hint line shows the result of the dialog's last action, which the dialog's live line stated (`sourceResultText` in `src/ui/plan/sources/results.ts`, `app.sourceResult`). On a new plan before its first leave change, the resting text stays instead ([Calendar interaction, First steps](calendar-interaction.md#first-steps)). The hint line shows this result beside its live region, so screen readers don't announce it a second time. A color change has no result text. The results:

| Action | German | English |
| --- | --- | --- |
| Add | "„Kita“ hinzugefügt. 6 Tage übrig." | "Added “Kita”. 6 days left." |
| Add of a source with time off needed, on days still without it | "„Kita“ hinzugefügt. 3 Tage brauchen noch Freizeit. 6 Tage übrig." | "Added “Kita”. 3 days still need time off. 6 days left." |
| Replace | "„Kita“ ersetzt. 6 Tage übrig." | "Replaced “Kita”. 6 days left." |
| Remove | "„Kita“ entfernt. 6 Tage übrig." | "Removed “Kita”. 6 days left." |
| Rename | "„Kita“ heißt jetzt „Kita Sonne“. 6 Tage übrig." | `"“Kita” is now called “Kita Sonne”. 6 days left."` |
| Show | "„Kita“ wird im Kalender gezeigt. 6 Tage übrig." | "“Kita” is shown in the calendar. 6 days left." |
| Hide | "„Kita“ ist im Kalender ausgeblendet. 6 Tage übrig." | "“Kita” is hidden in the calendar. 6 days left." |
| Move, the place counted from 1 | "„Kita“ steht jetzt an Stelle 2 von 3. 6 Tage übrig." | `"“Kita” is now in place 2 of 3. 6 days left."` |

With one day still without time off, the add says "Ein Tag braucht noch Freizeit." or "One day still needs time off."

The Vorlagen page's last result shows the same way, beside the live region (`template` in `src/ui/calendar/status.ts`, `app.templateResult`):

| Action | German | English |
| --- | --- | --- |
| Load | "Vorlage „Mein Band“ geladen. 6 Tage übrig." | "Loaded the template “Mein Band”. 6 days left." |
| Replace | "Vorlage „Mein Band“ ersetzt. 6 Tage übrig." | "Replaced the template “Mein Band”. 6 days left." |
| Remove | "Vorlage „Mein Band“ entfernt. 6 Tage übrig." | "Removed the template “Mein Band”. 6 days left." |
| Images added | "Bilder zur Vorlage „Mein Band“ hinzugefügt. 6 Tage übrig." | "Added images to the template “Mein Band”. 6 days left." |

When H changes nothing because the plan's smallest leave unit has no half days ([Units](counting-model.md#units)), the hint line says "In diesem Plan gibt es keine halben Tage." or "This plan has no half days." (`noHalfDays` in `src/ui/calendar/status.ts`, catalog key `hint.noHalfDays`).

With a [rule set on screen](rule-sets.md#on-the-page), H, the range keys and the range gestures say "Ein Regelwerk hat keinen Urlaub. Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist." or "A rule set has no leave. Choose a day to see how much work it has." (`ruleSetNoLeave`, catalog key `hint.ruleSetNoLeave`; [Calendar interaction, A rule set on screen](calendar-interaction.md#a-rule-set-on-screen)). A preview year the worker refuses keeps the year shown, and the line says "Im Jahr {year} hätten die Kalenderquellen zu viele Tage. Wähle ein anderes Jahr." or "In {year} the calendar sources would have too many days. Choose another year." for `sourceDays`, and "Das Jahr {year} kann restlos nicht zeigen. Wähle ein anderes Jahr." or "restlos can’t show the year {year}. Choose another year." for `range` (`previewYearRefused`, catalog key `hint.previewYearRefused`). A preview year shown clears the line's status.

After a save, the hint line names the saved file: "Gespeichert als {name}." or "Saved as {name}.", and after a download "Heruntergeladen als {name}." or "Downloaded as {name}." (`saved` in `src/ui/calendar/status.ts`, catalog keys `status.saved` and `status.downloaded`; [File operations, Save](file-operations.md#save)). After [Save as rule set](file-operations.md#save-as-rule-set), it says "Regelwerk „{name}“ gespeichert." or "Saved the rule set “{name}”.", and after a download "Regelwerk als „{name}“ heruntergeladen." or "Downloaded the rule set as “{name}”." (`ruleSetSaved`, catalog keys `status.ruleSetSaved` and `status.ruleSetDownloaded`). After Save of a [rule set on screen](file-operations.md#editing-a-rule-set), it says "Als Revision {n} gespeichert." or "Saved as revision {n}.", and after a download "Revision {n} heruntergeladen als {name}." or "Downloaded revision {n} as {name}." (`revisionSaved`, catalog keys `status.revisionSaved` and `status.revisionDownloaded`); after its Save as it names the file as after a plan's.

After a [restore](file-operations.md#restoring-a-copy), the hint line says that the plan is restored and not saved to a file yet; for a downloaded plan, to save it again if the file is missing; and without its broken parts, that the complete copy stays on the start screen (`restored` in `src/ui/calendar/status.ts`, catalog key `status.restored`). It shows a frame after the main screen is in place and the last modal dialog has closed (`app.restoredDue`).

After a [recovery copy](file-operations.md#recovery-copies) failed, the hint line adds to the text that shows, unless that wasn't announced, "Die Wiederherstellungskopie konnte nicht geschrieben werden. Speichere den Plan als Datei." or "The recovery copy couldn't be written. Save the plan as a file." (`copyFailed` in `src/ui/calendar/status.ts`, catalog key `status.copyFailed`). Both are one text of the live region. It waits while a preview shows, a selection is there, a pointer is pressed on the calendar or the leave bar, a change or save runs or a modal dialog is open, and shows a frame after that (`tellsCopyFailed` in `src/ui/calendar/hint-line.ts`). A bottom sheet is a modal dialog here.

- The result stays until the next preview or change replaces it. No timer removes it.
- A language switch renders the result again in the new language.
- Outside the bottom sheets, the revision and other-tab notes and the engine error's alert line, the hint line is the main screen's one [live region](accessibility.md#live-regions). Screen readers announce every result but a calendar source or template edit's, also the same text twice in a row.
- A bottom sheet makes the rest of the page inert ([Dialogs and popovers](controls.md#dialogs-and-popovers)). The bottom sheets of the allowance details and the day detail each have a [live line](accessibility.md#live-regions) of their own. The line is empty when the sheet opens and states the result of each change made while the sheet is open.

## Tap targets

On a touch device (`pointer: coarse`), tap targets are at least 2.5rem tall, 40 px at the default text size:

- controls, and the allowance panel's jump buttons (`src/ui/controls/control.css`, `src/ui/allowance/AllowancePanel.svelte`);
- day cells in both views (`src/ui/calendar/DayCell.svelte`);
- week numbers.

Width:

- An icon-only control is 2.5rem wide.
- In the month tiles, a week number fills a column 2.5rem wide.
- In the month columns, a week number's target is 1.5rem wide, 24 px at the default text size.
