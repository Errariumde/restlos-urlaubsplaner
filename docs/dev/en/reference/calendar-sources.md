<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar sources

The Kalenderquellen dialog lists the calendar sources of the plan on screen and edits them row by row. "Kalenderquellen…" ("Calendar sources…") in the toolbar's [Plan menu](controls.md#plan-menu), or in the [More menu](controls.md#more-menu) on the compact toolbar, opens it, and so does the legend's button ([Legend](allowance-display.md#legend)). The dialog is `src/ui/plan/sources/SourcesDialog.svelte`, a row is `src/ui/plan/sources/SourceRow.svelte`, and the dialog's state is `SourcesPage` in `src/ui/plan/sources/sources.svelte.ts`. The [iCal import](#ical-import) page is `src/ui/plan/sources/IcsPage.svelte` with its lists of groups in `src/ui/plan/sources/IcsGroups.svelte`, and its state is `IcsPageState` in `src/ui/plan/sources/ics-page.svelte.ts`. The page for [another plan's leave](#leave-from-another-plan) is `src/ui/plan/sources/OtherPlanPage.svelte`, and its state is `OtherPlanPageState` in `src/ui/plan/sources/other-page.svelte.ts`. Both import pages take the new source's colour from `src/ui/plan/sources/ColorSlots.svelte`. The page that [exports a source](#export) is `src/ui/plan/sources/ExportPage.svelte`, and its state is `ExportPageState` in `src/ui/plan/sources/export-page.svelte.ts`; it shares the months and the zone with the iCal import page (`src/ui/plan/sources/ReadWindow.svelte`). The dialog's open state and opener are in `src/ui/plan/commands.svelte.ts`. Each action is one edit of the plan, one step of its undo history (`PlanEdit` in `src/engine/file/edit.ts`); a source's file format is under [Calendar sources](file-format.md#calendar-sources).

## Dialog

The dialog is a [Dialog](controls.md#dialogs-and-popovers) titled "Kalenderquellen" ("Calendar sources", `sources.title`), with a scroll cue, on every page. Its pages are the list (`SourcesPage.page` is `list`), the iCal import (`ics`), another plan's leave (`other`) and a source's export (`export`).

- **Opening:** the title takes the focus (`titleFocus`). After a Create whose box asked for calendar sources ([New plan, Create](new-plan.md#create)), the main screen opens the dialog once the toolbar's heading has the focus, with the heading as the opener (`app.sourcesAfterCreate`, `planCommands.openSources(opener, created)`), so its close returns the focus to the heading. That opening puts the focus on "Aus iCal-Datei…" (the dialog's `created` prop), or on the title at 50 sources, where the button is disabled. Every opening starts afresh: no row is open, the live line is empty, no refusal shows, and the add area is enabled. A pick of an earlier opening that still reads counts for nothing when it answers: it shows no page, no refusal and no live line text. An action of an earlier opening that is still in flight states nothing in the new opening's live line, and its result goes to the earlier opening's close. An add or a replacement from an import page of an earlier opening also shows no page, no refusal and no field error in the new opening, and moves no focus.
- **After a Create:** on the list of the opening after a Create, a paragraph under the live line, not a live region, says "Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist." (`sources.created`, in English in `src/ui/i18n/en.json`). After a Create from a rule set with sources, it goes on with "Eine Kalenderquelle kommt aus dem Regelwerk." for one and "{n} Kalenderquellen kommen aus dem Regelwerk." for more ("One calendar source comes from the rule set.", "{n} calendar sources come from the rule set."), counting the plan's sources at the opening (`createdCount` and `createdText` in `src/ui/plan/sources/created.ts`; `SourcesPage.created`). "Aus iCal-Datei…" names it first in `aria-describedby`, before the 50-source line and the paragraph for no sources. At 50 sources, where the title takes the focus, it describes the dialog (the `Dialog`'s `describedby`). A refusal shows below it and keeps it. A change of page or the close ends it, and no other opening shows it.
- **The live line:** a polite `status` region under the title. It states the result of each action, ending with the days left, with the texts of the [hint line](screen-sizes.md#hint-line) (`sourceResultText` in `src/ui/plan/sources/results.ts`). A colour change states nothing, since the chosen radio names itself. A change of page empties it, so a page doesn't start with a result from another; the last result stays kept for the close.
- **The refusal:** `SourcesPage.refuse(text, details, action)` shows `text` as an alert under the live line, with `details` as a list under it and the focus on it, until the next opening, the next refusal or the next change of page. On the list, a [More about this button](controls.md#more-about-this-button) comes right after the alert, outside it and indented under its sentence. Its subject is "Abgelehnte Dateien" ("Refused files", `sources.refusalSubject`), and it opens the help at `calendar-sources#refusals`. An `action` is a button after it on the same line, which the alert's sentence describes (`aria-describedby`); it has `aria-disabled="true"` while a picked file is read, as the add area's buttons have.
- **Help:** the dialog has the help target `calendar-sources` ([Help, Entry points](help.md#entry-points)), at the anchor of the page that shows: none on the list, so the topic opens at its title, `ics` on the iCal import, `other` on another plan's leave and `export` on a source's export.
- **The add area:** between the live line and the rows, on the list. While a picked file is read (`SourcesPage.picking`), from the pick until the answer, all of its buttons are unavailable and the area has `aria-busy="true"`: no second pick and no "Weitere Quelle" can start, so the page that then shows is the one of that read. They are unavailable only for a moment, so they have `aria-disabled="true"` (`ariaDisabled` of [Button](controls.md#buttons)), not `disabled`: the button that opened the picker keeps the focus, and a press on it does nothing. Its buttons:
  - "Aus iCal-Datei…" ("From an iCal file…", `sources.ics.add`) opens the browser's file picker inside its click, with `accept=".ics,text/calendar"`; the picked file goes to the [first read](#first-read).
  - "Weitere Quelle aus „{file}“…" ("Another source from “{file}”…", `sources.ics.again`) shows the import page again for the file the dialog read last, without reading it again unless the [half-day times](#half-day-times) changed since. It shows after an add from that file, while the file has groups that no add in this opening took. A new read in the worker ends it, also one the reader refuses, and so does every opening of the dialog. A file refused before the worker reads it, because it is larger than `LIMITS.icsBytes` or the browser can't read it, and a read the worker doesn't answer, keep it.

  - "Urlaub aus anderem Plan…" ("Leave from another plan…", `sources.other.add`) opens the browser's file picker inside its click, with `accept=".urlaub.json,.json,application/json,.ics,text/calendar"`, so it offers plan files and calendar files; the picked file goes to the [other plan's read](#leave-from-another-plan). A hint under the buttons, which it names in `aria-describedby`, says "Für deinen eigenen Urlaub, den ein anderer Plan schon zählt, zum Beispiel der Plan des Vorjahres. Diese Tage kosten hier nichts." (`sources.other.hint`; the English text is in `src/ui/i18n/en.json`).

  At 50 sources (`LIMITS.sources`) the buttons are disabled, and a line under them, which they name in `aria-describedby` beside the texts that describe them otherwise, such as the hint of "Urlaub aus anderem Plan…", says "Ein Plan hat höchstens 50 Kalenderquellen. Entferne eine, um eine neue hinzuzufügen." ("A plan has at most 50 calendar sources. Remove one to add a new one.", `sources.full`).
- **No sources:** in place of the rows, a paragraph that "Aus iCal-Datei…" names in `aria-describedby` says "Noch keine Kalenderquellen. Schulferien gibt es als iCal-Datei (.ics), zum Beispiel bei der Kultusministerkonferenz für jedes Bundesland. Speichere die Datei und wähle sie hier. Du kannst das auch später über „Plan“ → „Kalenderquellen…“ tun." (`sources.empty`, in English in `src/ui/i18n/en.json`).
- **The action:** on the list, "Schließen" ("Close", `dialog.close`). It and Escape close the dialog, and the focus goes back to the opener. Where Escape goes back to the list or leaves the dialog open, the browser may still close the dialog itself on a repeated Escape ([Dialogs and popovers](controls.md#dialogs-and-popovers)). Then the page that shows acts as on its own Escape, so an import page drops the read it waits for, and the dialog closes as with "Schließen": the focus goes back to the opener, the hint line shows the last result, and the next opening shows the list. Once the actions in flight are done, the hint line shows the last result the live line stated in this opening, beside its live region, so it isn't announced again (`app.sourceResult`). On a new plan before its first leave change, the resting text stays instead ([Calendar interaction, First steps](calendar-interaction.md#first-steps)). Opening the dialog again before they are done changes neither that result nor the hint line.
- **Drops:** a file dropped while the dialog is open is ignored, as during every modal dialog other than the Open dialog.

## Rows

The rows are a fieldset with the legend "Im Kalender zeigen" ("Show in calendar", `sources.list`), one row per source in the order of the plan's sources. A row has:

- **the lane line:** a line in the source's colour and line style, as the [legend](allowance-display.md#legend) draws it; hidden from screen readers;
- **the checkbox:** labelled with the source's name in the UI language, checked while the source shows in the calendar. A second line names the type (`sources.type`):

  | Type | German | English |
  | --- | --- | --- |
  | `info` | "Nur anzeigen" | "Show only" |
  | `needed` | "Freizeit nötig" | "Time off needed" |
  | `holiday` | "Arbeitsfrei wie ein Feiertag" | "Day off like a holiday" |
  | `paidClosure` | "Bezahlte Betriebsruhe" | "Paid closure" |
  | `mandatory` | "Pflichturlaub" | "Mandatory leave" |
  | `otherPlan` | "Urlaub aus anderem Plan" | "Leave from another plan" |

  For every type except `info`, a hint follows: "Auch ausgeblendet zählt sie weiter: Soll, Kosten und Probleme bleiben." ("Even when hidden it still counts: required work, cost and problems stay.", `sources.hiddenCounts`). The type line and the hint describe the checkbox (`aria-describedby`). A change is one `sourceVisible` edit.
- **"Bearbeiten"** ("Edit", `sources.edit`): a disclosure button (`aria-expanded`, `aria-controls`) named "„{name}“ bearbeiten" ("Edit “{name}”", `sources.editLabel`). It opens the row's panel and closes any other row's: one row is open at a time.

A collapsed row is two Tab stops, the checkbox and "Bearbeiten".

## Panel

The open row's panel holds, in this order:

- **The name:** a `TextField` "Name" (`sources.name`) with the source's name in the UI language.
  - Enter, except while an input method composes, and leaving the field commit the name as one `sourceRename` edit, only when the trimmed text differs from the name. A rename stores a plain text name.
  - When the name has texts in several languages, the hint says "Ersetzt den Namen in allen Sprachen." ("Replaces the name in every language.", `sources.nameHint`).
  - Escape in a changed field, or in one with an error, restores the name, and the dialog stays open. Otherwise Escape closes the dialog.
  - An empty name shows "Gib einen Namen ein." ("Enter a name.") under the field, with `aria-invalid="true"`, and sends nothing; a name over `LIMITS.shortText` code points shows "Der Name darf höchstens {max} Zeichen haben." ("The name can have at most {max} characters.", both `sources.nameError`). The plan keeps the old name. Typing clears the error.
- **The colour:** a `RadioGroup` "Farbe" ("Color", `sources.color`) with the layout `wrap`, one radio per palette slot, named "Farbe 1" … "Farbe 8" ("Color 1" … "Color 8", `sources.slot`). Each radio has a 1.5rem swatch: a small cell with the lane line in the slot's accent and the source's line style.
  - A choice is one `sourceColor` edit with the slot `accent-N`. The arrow keys choose on each key, as in every native radio group.
  - A source with its own colour (`rgb`, or a slot outside the palette) when the dialog opened gets a ninth radio, "Farbe aus der Datei, gezeigt wie Farbe {n}" ("Color from the file, shown like color {n}", `sources.fileColor`), with `n` the slot of the source's place, which draws it ([Layers](day-cell.md#layers)). It stays until the dialog closes, so the own colour can be chosen again.
- **"Nach oben" and "Nach unten"** ("Move up", "Move down", `sources.up`, `sources.down`): one `sourceMove` edit, one place up or down. "Nach oben" is disabled at the first place, "Nach unten" at the last. Both are described by the hint "Die Reihenfolge bestimmt, welche Quelle im Tag oben liegt, und ihre Linienart." ("The order decides which source lies on top in a day, and its line style.", `sources.orderHint`). After the move, the focus goes back to the pressed button, or to the other move button when the pressed one is disabled at the new place.
- **"Als .ics exportieren…"** ("Export as .ics…", `sources.export`), before "Entfernen" on the same line, for every type but `otherPlan`: it shows the [export page](#export) for the source. A source of leave from another plan has none, since its plan's own file holds that leave: in its place, above the buttons, the hint "Exportiere diesen Urlaub aus dem Plan, der ihn zählt." ("Export this leave from the plan that counts it.", `sources.export.otherPlan`).
- **"Entfernen"** ("Remove", `sources.remove`). The button gives way to the confirmation "„{name}“ entfernen? Du kannst es danach im Plan rückgängig machen." (`Remove “{name}”? You can undo it in the plan afterwards.`, `sources.removeConfirm`) with "Entfernen" and "Abbrechen" ("Cancel"), which it describes; the focus goes to "Abbrechen".
  - The confirmation's "Entfernen" is one `sourceRemove` edit. The focus then goes to the next row's checkbox, else the previous row's, else the first enabled add button, else the title.
  - "Abbrechen" and Escape in the confirmation bring back "Entfernen", with the focus on the row's "Bearbeiten"; the dialog stays open. A second Escape closes it.

While the worker takes one action, the next waits for it, so each acts on the plan as the one before left it. A refused action changes nothing and states nothing.

## Results

| Action | Live line | Step name for undo and redo |
| --- | --- | --- |
| hide | "„{name}“ ist im Kalender ausgeblendet. {tail}" | "Anzeige von „{name}“" |
| show | "„{name}“ wird im Kalender gezeigt. {tail}" | "Anzeige von „{name}“" |
| rename | "„{old}“ heißt jetzt „{name}“. {tail}" | "Umbenennen von „{old}“" |
| colour | none | "Farbe von „{name}“" |
| move | "„{name}“ steht jetzt an Stelle {n} von {count}. {tail}" | "Reihenfolge der Kalenderquellen" |
| remove | "„{name}“ entfernt. {tail}" | "Entfernen von „{name}“" |
| add | "„{name}“ hinzugefügt. {tail}" | "Hinzufügen von „{name}“" |
| replace | "„{name}“ ersetzt. {tail}" | "Ersetzen von „{name}“" |
| add of a `needed` source with days that lack time off | "„{name}“ hinzugefügt. {count, plural, one {Ein Tag braucht} other {{count} Tage brauchen}} noch Freizeit. {tail}" | "Hinzufügen von „{name}“" |

The English texts are on the [Screen sizes](screen-sizes.md#hint-line) page. The session merges consecutive renames and consecutive colour changes of one source into one step.

## iCal import

### First read

A picked file is read with its text (`app.icsRead`; [iCal import](ical-import.md)) and these options:

- **The months:** the read window from the first month to the last month that the plan period with 60 days on either side touches, so for the period January to December 2027 November 2026 to February 2028. The [months](#months-and-zone) show them.
- **The zone:** the device's time zone.
- **The half-day times:** the device's, `app.halves`, see [Half-day times](#half-day-times).

While the read runs, the list stays on screen with the add area unavailable. After 0.5 s without an answer, the live line says "„{file}“ wird gelesen…" ("“{file}” is being read…", `sources.ics.reading`) until the answer. These outcomes show as the list's refusal (`sources.ics.refused`):

| Outcome | German | English |
| --- | --- | --- |
| a file over `LIMITS.icsBytes`, refused before it is read | "Die Datei ist größer als {max} MB." with `LIMITS.icsBytes` in megabytes of 1,048,576 bytes, so "5 MB" | "The file is larger than {max} MB." |
| a file the browser can't read | "Diese Datei ließ sich nicht lesen." | "This file couldn't be read." |
| `notIcs` | "Das ist keine iCal-Datei (.ics)." | "This isn't an iCal file (.ics)." |
| `notIcs` for a file whose name ends in `.urlaub.json` | "Das ist keine iCal-Datei (.ics). Einen Plan fügst du mit „Urlaub aus anderem Plan…“ hinzu." | "This isn't an iCal file (.ics). Add a plan with “Leave from another plan…”." |
| `tooManyEvents` | "„{file}“ hat zu viele Termine für den Import. Exportiere aus deinem Kalender nur den Zeitraum, den du brauchst." | in `src/ui/i18n/en.json` |
| no group and no `outsideWindow` skip | "In „{file}“ gibt es keine Termine, die die App übernehmen kann." | "“{file}” has no events the app can add." |

The last one lists the [skip lines](#not-added) under it. Any other read opens the import page, also one without a group that skipped events as `outsideWindow`: its [months](#months-and-zone) can be widened.

### Page

The import page holds, in this order:

- **The heading:** a level-3 heading "Termine aus „{file}“" ("Events from “{file}”", `sources.ics.heading`) with `tabindex="-1"`, which takes the focus when the page shows.
- **The same-name notice:** when a source has the name the page starts with, "„{name}“ enthält vielleicht schon Termine aus dieser Datei." ("“{name}” may already hold events from this file.", `sources.ics.sameName`). Not on a [second pass](#second-pass).
- **An own export:** when the read says the file is a calendar file of restlos (`own`, [Reading back](calendar-file.md#reading-back)), "„{file}“ ist ein Urlaubsexport von restlos. Ist es dein eigener Urlaub aus einem anderen Plan, nimm „Urlaub aus anderem Plan…“." (`sources.ics.ownExport`; the English text is in `src/ui/i18n/en.json`), in the note style of the notices of [another plan's page](#leave-from-another-plan), also on a second pass. The file reads as any calendar: nothing is chosen for it, so a partner's export can be added with "Nur anzeigen".
- **The meaning:** a `RadioGroup` "Was bedeuten diese Termine?" ("What do these events mean?", `sources.ics.type`) without a preselection, one radio per type, labelled as in the rows' type line, each with a hint (`sources.ics.typeHint`; the English hints are in `src/ui/i18n/en.json`):

  | Type | German |
  | --- | --- |
  | `info` | "Zeigt die Tage im Kalender und zählt nichts. Zum Beispiel Schulferien oder der Urlaub deines Partners." |
  | `needed` | "An diesen Tagen musst du frei haben, zum Beispiel wenn die Kita schließt. Die App zeigt, wo dir dafür noch Urlaub fehlt." |
  | `holiday` | "Senkt dein Soll an diesen Tagen, Urlaub kostet dort nichts. Zum Beispiel ein Feiertag, den die App nicht kennt." |
  | `paidClosure` | "Dein Arbeitgeber schließt, du arbeitest nicht und brauchst keinen Urlaub." |
  | `mandatory` | "Dein Arbeitgeber legt Urlaub auf diese Tage. Er wird von deinem Kontingent abgezogen." |

- **Whole days only:** for `mandatory` in a plan whose smallest leave unit doesn't divide a half day, the line "In diesem Plan gibt es keine halben Tage: Pflichturlaub zählt hier immer als ganzer Tag." ("This plan has no half days: mandatory leave always counts as a full day here.", `sources.ics.wholeDays`).
- **The half-day times**, see [Half-day times](#half-day-times).
- **The groups**, see [Groups](#groups). Without any group, the line "In diesen Monaten gibt es keine Termine." ("There are no events in these months.", `sources.ics.noneInMonths`) stands in their place, and it describes the first month's "Monat".
- **The months and the zone**, see [Months and zone](#months-and-zone).
- **The name:** a `TextField` "Name" (`sources.name`), preset to the calendar's name (`X-WR-CALNAME`), else the file's name without `.ics`. Enter in it is "Hinzufügen", except while an input method composes.
- **The colour:** a `RadioGroup` "Farbe" ("Color") with the eight slots as in the [panel](#panel), each swatch in the line style of the new source's place, preset to the first slot no source uses, else the slot of that place.
- **Not added**, see [Not added](#not-added).

The dialog's actions are "Abbrechen" ("Cancel", `dialog.cancel`) and "Hinzufügen" ("Add", `sources.ics.submit`, primary). "Abbrechen" and Escape go back to the list without asking, and the focus goes to the add button that opened the page.

### Groups

- **Lists:** when the read has all-day groups and groups with a time, they are two lists, "Ganztägige Termine" ("All-day events") first, then "Termine mit Uhrzeit" ("Events with a time", both `sources.ics.list`), each a `group` with a level-4 heading that labels it. With one kind there is one list without a heading, and it is no `group`, since a group without a name says nothing. Each list starts with "Alle" and "Keine" ("All", "None", `sources.ics.all`, `sources.ics.none`), which check or uncheck the groups of that list; with two lists, the list's heading describes them.
- **A group:** a checkbox labelled with the group's name, or "Ohne Titel" ("Untitled", `sources.ics.untitled`) for events without a `SUMMARY`, in the read's order, keyed by name. Its lines describe it (`aria-describedby`):
  - "{count, plural, one {Ein Termin} other {{count} Termine}}{, wiederholt sich} · {first} – {last}" ("{count} events, repeats · {first} – {last}", `sources.ics.count`), with ", wiederholt sich" only for a group with `repeats`, and ", wiederholt sich, nur in den gewählten Monaten" (", repeats, only in the chosen months") in its place for a group whose repeats were expanded to dates for the months (`expanded`), the dates in the short style, and only {first} when the group covers one day;
  - for a group with a time, while it is unchecked, "Termine mit Uhrzeit, zum Beispiel {from}–{to}, darum nicht ausgewählt." ("Events with a time, for example {from}–{to}, so not selected."), or without `times` "Termine mit Uhrzeit, darum nicht ausgewählt." ("Events with a time, so not selected."); once it is checked, "Termine mit Uhrzeit, zum Beispiel {from}–{to}." ("Events with a time, for example {from}–{to}."), or without `times` "Termine mit Uhrzeit." ("Events with a time.", all `sources.ics.timedLine`);
  - for a group with a time that suggests no extent, one more line (`sources.ics.suggestion`): with `offHalf` lying wholly before the morning's start or wholly after the afternoon's end of the read's half-day times, "Uhrzeit {from}–{to} liegt außerhalb der Halbtagszeiten." ("The time {from}–{to} lies outside the half-day times."); with another `offHalf`, "Uhrzeit {from}–{to} passt zu keinem halben Tag." ("The time {from}–{to} fits no half day."); without `offHalf` but with `times`, "Die Termine liegen zu verschiedenen Tageszeiten." ("The events lie at different times of day."); without both, "Die Uhrzeit passt zu keinem halben Tag." ("The time fits no half day.");
  - on a second pass, for a group an add took, "Schon in „{name}“" ("Already in “{name}”", `sources.ics.already`).

  {from} and {to} are the minutes after midnight formatted for the UI language with `Intl.DateTimeFormat` (`hour` and `minute` 2-digit, `formatClock` in `src/ui/i18n/format.ts`), in German "08:00". The suggestion lines compare with the half-day times the groups on screen were read with.
- **Checked:** all-day groups start checked, groups with a time unchecked.
- **The extent:** for `holiday`, `needed`, and `mandatory` in a plan with half days, each checked group has a `Select` "Umfang" ("Extent", `sources.ics.extent`) under its lines, named after its group too (`aria-labelledby` with the checkbox's label, so "Herbstferien Umfang"), with "Ganzer Tag", "Halber Tag, vormittags" and "Halber Tag, nachmittags" ("Full day", "Half day, morning", "Half day, afternoon", `sources.ics.extentOption`). It starts at the group's `suggested` extent, else at a full day.
- **"Wie exportiert":** a group with `exported` ([Shares of a source's file](ical-import.md#shares-of-a-sources-file)) has a fourth value first, "Wie exportiert ({share})" ("As exported ({share})", `sources.ics.exportedExtent`), and its select starts at it. {share} is the share all events carry, formatted as day amounts are (`formatDays`, "½"), with ", vormittags" for the part `start` and ", nachmittags" for `end` ("morning", "afternoon"); a share of 1 reads "ganzer Tag" ("full day"), and a share of 0, a holiday that frees nothing, "Wie exportiert (nicht frei)" ("As exported (not off)"). When the shares or the parts differ, it reads "Wie exportiert (verschieden)" ("As exported (different)"). The meaning stays unchosen: the file names the share, and what it means is the user's choice. Chosen, each event keeps its own share and part, as [The source](ical-import.md#the-source) says.
- **Kept by name:** each group's checkbox and an extent chosen by hand are kept by the group's name for the page's lifetime (`IcsPageState.choices`), independent of the meaning: a meaning without an extent hides the selects, and one with an extent shows them again as they were. A group that a [re-read](#re-reads) drops keeps its choices and gets them back when a later re-read brings it again.
- **New in a re-read:** a group the page hasn't shown starts as on the first read, unless "Alle" or "Keine" of its list was pressed on the page: then it starts as the last of the two set it.

### Half-day times

A fieldset "Halbtagszeiten" ("Half-day times", `sources.ics.halves`) after the meaning, shown while the read has a group with a time and the meaning has an extent with half days: `holiday`, `needed`, and `mandatory` in a plan with half days.

- **The fields:** four native `<input type="time">` with `step="300"`, "Vormittag von", "Vormittag bis", "Nachmittag von" and "Nachmittag bis" ("Morning from", "Morning to", "Afternoon from", "Afternoon to", `sources.ics.halfField`). The step sets only the spinner's increment: any whole minute counts, and the dialog ignores the browser's step validity. They stand in two equal columns of at most 12rem where each gets at least 8rem, else in one column.
- **The line** "Ganzer Tag: {from}–{to}" ("Full day: {from}–{to}", `sources.ics.fullDay`), from the morning's start to the afternoon's end of `app.halves`, formatted as the [group lines](#groups) format times. While a field has an error, it says which times apply until all four are valid, as in the [settings dialog](settings.md#half-day-times): "Noch nicht alle Zeiten stimmen. Bis dahin gelten {times}." ("Not all times are valid yet. Until then, {times} apply.", `settings.halvesKept`), with {times} as `settings.halvesValue`, "08:00–12:00 und 12:30–16:30".
- **The hint** "Termine mit Uhrzeit werden danach als ganzer oder halber Tag vorgeschlagen. Die App merkt sich die Zeiten auf diesem Gerät." (`sources.ics.halvesHint`; the English texts are in `src/ui/i18n/en.json`). Without the storage (`settings.storage` is `"none"`), it is "Termine mit Uhrzeit werden danach als ganzer oder halber Tag vorgeschlagen. Die App merkt sich die Zeiten, bis du die Seite neu lädst.", also when the storage is lost while the page is open. While the storage is still loading, the first text holds. The line and the hint describe the fieldset.
- **Errors**, each under its field, checked when a field changes (`sources.ics.timeError`):

  | Field | Condition | German | English |
  | --- | --- | --- | --- |
  | any | no time | "Gib eine Uhrzeit ein." | "Enter a time." |
  | "Vormittag bis", "Nachmittag bis" | not after the half's start | "Das Ende muss nach dem Beginn liegen." | "The end must be after the start." |
  | "Vormittag bis" | after "Nachmittag von" | "Der Vormittag muss vor dem Nachmittag enden." | "The morning must end before the afternoon." |

- **Valid times:** once all four are valid on a field's `change`, they go to `app.halves`, also when the import is then cancelled, and the file is [read again](#re-reads). The device remembers `app.halves`, and without the storage the page does until a reload ([What is stored where](files.md#what-is-stored-where)); until it is changed, it is `DEFAULT_HALVES` (`src/engine/file/ics.ts`); every page and every first read starts with it. The [settings dialog](settings.md#half-day-times) changes the same times. Times that another tab sets show in the fields, unless a field has an error, whose entries then stay. The file is read again whenever the times of the newest read differ from `app.halves`: when another tab sets them while the page shows, also while a field has an error, and when the page shows, as after a pick that was read with the times before or on "Weitere Quelle aus …". Invalid times don't block "Hinzufügen": the groups stay those of the last read.
- **"Standardzeiten"** ("Default times", `sources.ics.defaultTimes`), a button at the end of the fieldset while a field differs from 08:00–12:00 and 12:30–16:30: it sets those times, reads the file again and moves the focus to "Vormittag von".

### Months and zone

After the groups:

- **"Termine aus diesen Monaten"** ("Events from these months", `sources.ics.months`), a fieldset shown once the page showed a group with expanded repeats or a read that skipped events as `outsideWindow`, and then for the rest of the page's showing, so the focus in it stays.
  - Two fieldsets "Erster Monat" and "Letzter Monat" ("First month", "Last month"), each with the selects "Monat" and "Jahr" ("Month", "Year") as in New's custom period. The years run from ten before the preset first month's year to ten after the preset last month's, with the chosen years added.
  - The line "{count} Termine liegen außerhalb dieser Monate." ("{count} events lie outside these months.", `sources.ics.outside`), with the counts of the `outsideWindow` skips added up; not without such skips.
  - The hint "Termine außerhalb dieser Monate werden nicht übernommen. Regelmäßige Wiederholungen gelten auch darüber hinaus. Verlängerst du den Plan später, importiere die Datei noch einmal." (`sources.ics.monthsHint`; the English text is in `src/ui/i18n/en.json`). The line and the hint describe the fieldset.
  - Errors (`sources.ics.monthsError`): a first month after the last shows "Der letzte Monat liegt vor dem ersten." ("The last month is before the first.") under the last month's "Monat", and reads nothing. A refused re-read shows "Für diese Monate hat die Datei zu viele Termine. Wähle weniger Monate." ("For these months the file has too many events. Choose fewer months.") under the first month's "Monat", and the live line says the same; the fieldset then shows, also after a re-read from the zone or the times while it was hidden.
- **"Zeitzone für Termine mit Uhrzeit"** ("Time zone for events with a time", `sources.ics.zone`), a `Select` shown once the page showed a group with a time. Its options are the zones of `Intl.supportedValuesOf("timeZone")` with the device's and the chosen one added, sorted, labelled with their IANA names. It starts at the device's zone and is never stored. Its hint: "Termine mit Uhrzeit liegen an dem Tag, auf den sie in dieser Zeitzone fallen. Ändere sie nur, wenn der Kalender für einen anderen Ort gilt." (`sources.ics.zoneHint`; the English text is in `src/ui/i18n/en.json`).

### Re-reads

A select's `change` while the first month isn't after the last, and a time field's `change` once all four times are valid, read the text of the last read again (`app.icsRead` without `text`) with the months, the zone and `app.halves`.

- **One at a time:** at most one read runs. Changes while it runs leave only the newest options waiting, which go once it answers. "Abbrechen", Escape, a new showing of the page and a new opening of the dialog drop the waiting options.
- **What shows:** what the page shows while "Hinzufügen" is enabled is the read the worker's `icsAdd` builds from. The worker keeps the last successful read, so once the reads stop, the last successful one becomes the kept read and, while the page shows, its groups; a refusal after it shows as below. A read of a text that a later pick replaced counts for nothing.
- **While a read runs**, the groups of the last read stay with `aria-busy="true"`, and "Hinzufügen" is disabled, also on a showing of the page that started while it runs. After 0.5 s without an answer, the live line says "Die Datei wird neu gelesen…" ("Reading the file again…", `sources.ics.rereading`), until the answer; only while the page still shows the showing that started the reads, so a read the user left neither writes nor empties the live line. The groups are keyed by name, so the focus stays in the field the user changed.
- **Read:** the groups update in place, and the live line says what changed, only what applies (`sources.ics.reread`): "{count} neue Gruppen." ("{count} new groups."), "{count} Gruppen fallen weg." ("{count} groups drop out.") and "{count} Umfänge folgen den neuen Zeiten." ("{count} extents follow the new times.") for the checked groups in both reads whose extent wasn't chosen by hand and whose suggestion changed, while the meaning has an extent; each with its singular, such as "Eine neue Gruppe.". With none of them: "Keine Gruppe hat sich geändert." ("No group changed."), except for a read sent as the page showed, which then leaves the live line as it is.
- **Refused:** the groups of the last successful read stay, which the worker keeps too, and on the showing that sent the read the months show the error above. Until a re-read succeeds, "Hinzufügen" moves the focus to the first month's "Monat" and sends nothing.
- **Left:** a re-read that answers after the page went back to the list changes only the read kept for a [second pass](#second-pass). One that answers on a later showing of the page also updates the groups there, with the months and the zone it was read with, unless the months of that showing are in the wrong order: they and their error stay, since they are what the user chose.

### Not added

After the colour, a section "Nicht übernommen" ("Not added", `sources.ics.skipped`) with a level-4 heading lists one line per skip reason of the read, in the reader's order, with the counts of its skips added up (`sources.ics.skip`). `outsideWindow` isn't listed.

| Reason | German | English |
| --- | --- | --- |
| `todo` | "{count} Aufgaben" | "{count} tasks" |
| `journal` | "{count} Notizen" | "{count} journal entries" |
| `noDate` | "{count} Termine ohne Datum" | "{count} events without a date" |
| `cancelled` | "{count} abgesagte Termine" | "{count} cancelled events" |
| `badDate` | "{count} Termine, die die App nicht lesen kann: {names}" | "{count} events the app can't read: {names}" |
| `outOfRange` | "{count} Termine vor 1583 oder nach 9999" | "{count} events before 1583 or after 9999" |
| `tooLong` | "{count} Termine, die länger als ein Jahr dauern: {names}" | "{count} events longer than a year: {names}" |

Each count has its singular, such as "Ein abgesagter Termin". {names} lists up to five names of the skips, then "{n} weitere" ("{n} more", `sources.ics.more`), joined as a list in the UI language; without names the colon and the list are left out.

### Adding

"Hinzufügen" checks, in this order, and stops at the first that fails, with the focus on what is missing and without sending anything:

1. months without an error: else the focus goes to the "Monat" select with the [months' error](#months-and-zone);
2. a group at all: else the focus goes to the first month's "Monat", since wider months are what can bring groups. The line of a read without groups, "In diesen Monaten gibt es keine Termine. Wähle andere Monate." ("There are no events in these months. Choose other months.", `sources.ics.noneInMonths`), which describes that select, then shows as its error (`IcsPageState.noneError`), and the select has `aria-invalid="true"`, until the months change or a re-read from the zone or the times brings groups. Nothing is said about groups or the meaning, and an error of a meaning or of a checked group from an earlier press goes;
3. a meaning: else the radio group's error "Wähle aus, was die Termine bedeuten." ("Choose what the events mean.", `sources.ics.typeError`), with the focus on the first radio, which the error describes;
4. a checked group: else "Wähle mindestens eine Gruppe." ("Choose at least one group.", `sources.ics.noGroup`) under the groups, which describes each group's checkbox, and the focus on the first group's checkbox;
5. a name: else the name field's errors as in the [panel](#panel).

Each error is in the `aria-describedby` of the control that then has the focus, so a screen reader reads it there.

It then sends the checked groups as one `icsAdd` (`app.icsAdd`), one undo step: each with its extent, `exported` for "Wie exportiert", a full day for `mandatory` in a plan without half days, also for a group with `exported`, and the source's type, trimmed name and colour slot. A second press while the add runs sends nothing. The plan stores only the source with the chosen groups' entries ([The source](ical-import.md#the-source)), not the file.

- **Added:** the list shows again, with the focus on the new row's checkbox, and the live line states the add. For a `needed` source it counts the days with an `uncoveredNeed` problem of the new source in the worker's result.
- **Refused:** the page stays, with the reason as its refusal (`sources.ics.addRefused`):

  | Reason | German | English |
  | --- | --- | --- |
  | `entries` | "Die Quelle hätte mehr als 2.000 Einträge. Wähle weniger Gruppen." | "The source would have more than 2,000 entries. Choose fewer groups." |
  | `sources` | "Ein Plan hat höchstens 50 Kalenderquellen. Entferne zuerst eine." | "A plan has at most 50 calendar sources. Remove one first." |
  | `sourceDays` | "Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen. Wähle weniger Gruppen oder entferne eine andere Kalenderquelle." | "For this period the calendar sources would hold too many days. Choose fewer groups or remove another calendar source." |
  | any other | "Die Quelle konnte nicht hinzugefügt werden. Prüfe die Angaben oder lade die Seite neu." | in `src/ui/i18n/en.json` |

  A refused name shows the name field's error for a long name. When the worker failed, the main screen says so, and the page states nothing.

### Second pass

"Weitere Quelle aus „{file}“…" shows the page for the same read again, the last successful one, with the months and the zone it was read with and the time fields at `app.halves`; it is read again with them when they differ from the read's. The groups an add from this file took in this opening start unchecked with their "Schon in" line, and the others start as on the first pass. The same-name notice doesn't show. The name starts as the calendar's name and, once a meaning is chosen, follows it as "{calendar} – {type}" ("Kita – Nur anzeigen", `sources.ics.namePreset`) until the user types in the field.

## Leave from another plan

### Read

A picked file larger than the reader's limit (`tooLargeToRead` in `src/ui/files/opening.ts`) is refused before it is read. Otherwise its text goes to `app.otherPlanRead` ([Worker](architecture.md#worker)), with "Urlaub" ("Leave", `sources.other.unnamedIcs`) as the name of a calendar file without one. The worker decides by the text whether it is a plan file or a calendar file; a calendar file of restlos reads as [Reading back](calendar-file.md#reading-back) says and shows the same page as a plan file. The list stays on screen with the add area unavailable while the read runs; a read the worker doesn't answer shows nothing. A refusal shows as the list's refusal:

| Outcome | German | English |
| --- | --- | --- |
| `selfImport` | "Das ist dieser Plan selbst." | "That is this plan itself." |
| `notAPlan` | "Das ist ein Regelwerk, kein Plan. Wähle eine Plandatei (.urlaub.json) oder einen Urlaubsexport (.ics)." | "This is a rule set, not a plan. Choose a plan file (.urlaub.json) or a leave export (.ics)." |
| `limitExceeded` (`entriesPerSource`) | "Dieser Plan hat zu viele Urlaubsabschnitte für eine Kalenderquelle, höchstens 2.000." | "This plan has too many leave spans for one calendar source, at most 2,000." |
| `notOwnIcs`, a calendar that restlos didn't write | "„{file}“ ist kein Urlaubsexport von restlos. Seine Termine kannst du als iCal-Datei hinzufügen." (`sources.other.notOwnIcs`) | `“{file}” isn't a leave export from restlos. You can add its events as an iCal file.` |
| `brokenOwnIcs`, a calendar file of restlos whose plan's details are missing or damaged | "„{file}“ ist ein Urlaubsexport von restlos, aber die Angaben zu seinem Plan fehlen oder sind beschädigt. Exportiere ihn neu." (`sources.other.brokenOwnIcs`) | "“{file}” is a leave export from restlos, but the details of its plan are missing or damaged. Export it again." |
| `unreadableIcs`, a text that begins as a calendar but doesn't parse | "„{file}“ lässt sich nicht als Kalenderdatei lesen." (`sources.other.unreadableIcs`) | "“{file}” can't be read as a calendar file." |
| `limitExceeded` (`icsBytes` or `icsEvents`), a calendar over the iCal import's limits | the [first read's](#first-read) texts for `tooLarge` and `tooManyEvents` (`sources.ics.refused`), such as "Die Datei ist größer als 5 MB." | in `src/ui/i18n/en.json` |
| the reader's refusals, the file over the limit and a file the browser can't read | the Open dialog's texts for the same codes (`refusalSentence` in `src/ui/files/entries.ts`), such as "Diese Datei ist größer als 10 MB." | in `src/ui/i18n/en.json` |

The first three are `sources.other.refused`. The refusal of `notOwnIcs` has the button "Als iCal-Datei hinzufügen…" ("Add as an iCal file…", `sources.other.addAsIcs`) after it, which shows the [first read](#first-read) of the same file with the text read here, without a second pick. Any other read shows the page.

### Page

The page holds, in this order:

- **The heading:** a level-3 heading "Urlaub aus „{file}“" ("Leave from “{file}”", `sources.other.heading`) with `tabindex="-1"`, which takes the focus when the page shows.
- **What it is for**, for a plan file and a calendar file alike: "Für deinen eigenen Urlaub, den ein anderer Plan schon zählt, zum Beispiel der Plan des Vorjahres. Diese Tage kosten hier nichts. Den Urlaub einer anderen Person zeigst du mit einer iCal-Datei und „Nur anzeigen“." (`sources.other.intro`; the English text is in `src/ui/i18n/en.json`). Not on the Ersetzen page.
- **The days:** "{count} Tage davon liegen im Zeitraum dieses Plans." ("{count} of these days lie in this plan's period.", `sources.other.days`), with the read's `days`, the days of this plan's period that hold a span of the other plan, so not the days around the period that only its computation window holds; "Kein Tag davon liegt …" for none and "Ein Tag davon liegt …" for one.
- **The name:** a `TextField` "Name" (`sources.name`), preset to "Urlaub {period}" ("Leave {period}", `new.nextPeriod.sourceName`) with the other plan's period as the app writes a period (`planPeriodText` in `src/ui/screens/period.ts`), so "Urlaub Jan – Dez 2028". Enter in it is "Hinzufügen", except while an input method composes. Its errors are those of the [panel](#panel).
- **The colour:** as on the [iCal import page](#page).
- **The notices:** above the actions, in the note style of the Plan settings warnings, one line per notice of the read (`sources.other.notice`), then for a calendar file whose read has `changed` events "{count} Termine wurden im Kalender verändert und fehlen." ("{count} events were changed in a calendar and are left out.", `sources.other.changedIcs`), "Ein Termin wurde im Kalender verändert und fehlt." for one. The primary action names them in `aria-describedby`.

  | Notice | German | English |
  | --- | --- | --- |
  | `olderRevision` | "Diese Datei ist ein älterer Stand als der, den „{name}“ zeigt. Ersetzt du, zeigt „{name}“ den älteren Urlaub." | in `src/ui/i18n/en.json` |
  | `outdatedCopyOfCurrent` | "Diese Datei enthält deinen Urlaub aus diesem Plan auf einem älteren Stand. Öffne sie und ersetze dort diese Quelle, sonst zählt ein Tag vielleicht doppelt oder gar nicht." | in `src/ui/i18n/en.json` |

  `differentPlan` has no text: the worker finds the source that already shows a plan by the plan's `id`, so the notice can't occur.

The dialog's actions are "Abbrechen" ("Cancel") and "Hinzufügen" ("Add", primary). "Abbrechen" and Escape go back to the list without asking, and the focus goes to "Urlaub aus anderem Plan…".

### Ersetzen

When a source of the plan already shows the plan read (the read's `existing`), the page has no name and no colour. In their place, the line "Diesen Plan zeigt schon „{name}“. „Ersetzen“ übernimmt den Urlaub aus dieser Datei in „{name}“; Name, Farbe und Platz bleiben." (`sources.other.replaceLine`; the English text is in `src/ui/i18n/en.json`) names that source, and the primary action is "Ersetzen" ("Replace", `sources.other.replace`), which the line describes.

### Adding and replacing

"Hinzufügen" checks the name as the [iCal import](#adding) does, then sends `app.otherPlanAdd` with the trimmed name and the colour slot, one undo step. "Ersetzen" sends `app.otherPlanReplace` for the source that shows the plan, one undo step; the source keeps its id, name, colour and place. A second press while one runs sends nothing.

- **Done:** the list shows again, with the focus on the row's checkbox, and the live line states the add or the replacement.
- **Refused:** the page stays, with the reason as its refusal (`sources.other.editRefused`):

  | Reason | German | English |
  | --- | --- | --- |
  | `sources` | "Ein Plan hat höchstens 50 Kalenderquellen. Entferne zuerst eine." | "A plan has at most 50 calendar sources. Remove one first." |
  | `sourceDays` | "Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen. Entferne zuerst eine andere Kalenderquelle." | "For this period the calendar sources would hold too many days. Remove another calendar source first." |
  | any other, adding | "Die Quelle konnte nicht hinzugefügt werden. Lade die Seite neu." | "The source couldn't be added. Reload the page." |
  | any other, replacing | "Die Quelle konnte nicht ersetzt werden. Lade die Seite neu." | "The source couldn't be replaced. Reload the page." |

  A refused name shows the name field's error for a long name.

## Export

"Als .ics exportieren…" in a row's [panel](#panel) shows the export page for that source, with the focus on its heading. The file it downloads is [a source's file](calendar-file.md#a-sources-file), with the events the worker gives for the choices (`app.sourceIcsEvents`, [Worker](architecture.md#worker)); the page computes nothing about the plan.

What calendar apps are known to do with such a file is under [Calendar apps](calendar-file.md#calendar-apps). The help's topic `calendar-sources` links it to the person through the how-to `calendar-apps`, at its anchor `apps`, from its export.

### The page

The export page holds, in this order:

- **The heading:** a level-3 heading "„{name}“ als .ics exportieren" ("Export “{name}” as .ics", `sources.export.heading`) with the source's name in the UI language between U+2068 and U+2069 (`isolated` in `src/ui/i18n/format.ts`), so bidi controls in the name don't turn the heading around, `tabindex="-1"`.
- **The months:** the fieldset "Termine aus diesen Monaten" of the iCal import with its "Erster Monat" and "Letzter Monat", the same selects and the same years ([Months and zone](#months-and-zone)), always shown, preset to the plan period. Its hint is "Wiederholungen, die der Kalender nicht kennt, und halbe Tage stehen als einzelne Termine für diese Monate." ("Repeats a calendar can't express, and half days, become single events for these months.", `sources.export.months`). Errors:
  - a first month after the last shows "Der letzte Monat liegt vor dem ersten." under the last month's "Monat", as on the iCal import page, and asks the worker nothing;
  - more events than the file's read-back could add as a source (the worker's refusal `tooManyEvents`: more entries than `LIMITS.entriesPerSource`, 2,000, a source holds, as [A source's file](calendar-file.md#its-events) counts them) shows "Für diese Monate wären es zu viele Termine, um sie wieder einzulesen. Wähle weniger Monate." ("For these months there would be too many events to read back. Choose fewer months.", `sources.export.tooMany`) under the first month's "Monat", and the live line says the same.
- **The half-day times:** the fieldset "Halbtagszeiten" with the device's times (`app.halves`), as in the [dialog of the calendar file](calendar-file.md#the-dialog), with its hint `ics.halvesHint` and its line, while an event of the last answer has a time. Valid times go to `app.halves`. A change of a field empties the live line. With an invalid time, the last valid times apply, its field shows the error, and the live line says so once when the focus leaves the fields (`settings.halvesKept`), as in that dialog.
- **The zone:** "Zeitzone für Termine mit Uhrzeit", the select of the iCal import with the device's zone chosen, while an event of the last answer has a time, with the hint of the calendar file's dialog (`ics.zoneHint`). It is never stored.
- **The preview:** a `status` region, in bold: "{count, plural, =0 {Keine Termine zum Exportieren.} one {Ein Termin, mit seinem Namen.} other {{number} Termine, mit ihren Namen.}}" (`sources.export.preview`; in English "No events to export.", "One event, with its name.", "{number} events, with their names."). It has `aria-busy="true"` while an answer is on its way, is empty while the months have an error, and says "Die Termine konnten nicht berechnet werden." (`ics.failed`) when the worker failed, and for a dead worker the main screen's text (`main.engineDead`), as the calendar file's dialog does.
- **Left out:** when entries of the source have no event in the months, "{count, plural, one {Ein Eintrag hat in diesen Monaten keinen Termin.} other {{number} Einträge haben in diesen Monaten keinen Termin.}}" ("One entry has no event in these months.", "{number} entries have no event in these months.", `sources.export.leftOut`).
- **What to know:** the note of the calendar file's dialog (`ics.note`), its notice for a plan never saved or the example (`ics.unsaved`), since the first save gives the events other ids, and its notice for a browser that can't hash (`ics.noHash`).

Each change of the months, the zone or a valid time asks the worker again, and so does a change of the plan or of the half-day times in another tab while the page shows; only the answer to the newest request counts, and a change empties the live line. When the source is gone, or the worker answers `unknownSource`, the list shows with the focus on the first add button.

The dialog's actions are "Zurück" ("Back", `dialog.back`) and "Exportieren" ("Export", `ics.export`, primary), which the preview and the left-out line describe. "Zurück" and Escape go back to the list, with the focus on the row's "Als .ics exportieren…".

### Exportieren

"Exportieren" follows the press rules of the [dialog of the calendar file](calendar-file.md#the-dialog):

- **Never disabled:** each press first empties the live line. Months with an error take the focus to their "Monat", the first one's for too many events and the last one's for the wrong order, also when that refusal is the answer a press waited for; an invalid time that shows takes it to that field; without an event the preview takes it. Nothing downloads then.
- **One file per press:** a second press while one waits does nothing, the second click of a double click belongs to the first, and a held key presses once (`isPress` and `HeldKey` in `src/ui/controls/held-key.ts`). The file is of the newest answer: a press waits for the request on its way, and an answer to older choices is dropped. A press of a showing the user left, or of a dialog that closed meanwhile, downloads nothing. A press after a failed request asks again; a dead worker is never asked again, and a press puts the main screen's text of it (`main.engineDead`) in the live line again. The press is `ExportPress` in `src/ui/export/press.ts`, which the calendar file's dialog uses too.
- **The file:** the ids from the events' keys (`uidsOf`, [Ids](calendar-file.md#ids)), the time stamp of the press, the calendar's name `X-WR-CALNAME` the source's name in the UI language, and each `SUMMARY` the entry's name in the UI language, else the source's (`makeSourceIcs` in `src/ui/export/ics-file.ts`). A source's name that shows nothing, as only a file can bring, is replaced by the name of its type as the type select shows it (`sources.type`). The file's name is that name made safe as a plan's file names are (`safeBase`), and `.ics` (`sourceIcsFileName`).
- **After the download:** the live line says "Heruntergeladen als {name}." (`ics.done`), followed by `ics.large` for a file over 1 MB and `ics.noHash` for random ids, as the calendar file's dialog does; the page stays.

## A rule set on screen

For a rule set on screen (`PlanMeta.kind` `"ruleSet"`, [Rule sets, The rule set on screen](rule-sets.md#the-rule-set-on-screen)), "Kalenderquellen…" in the menu "Regelwerk", the More menu or the panel's legend opens the dialog in its rule set mode, whose reasons are in [Rule set choices, Editing a rule set](../explanation/rule-set-choices.md#editing-a-rule-set). The rest of the dialog is as for a plan.

- **No other plan's leave:** the add area has no "Urlaub aus anderem Plan…", no file input for it and no hint under it, so the page `other` can't show.
- **No "Freizeit nötig":** the iCal import's meanings are `info`, `holiday`, `paidClosure` and `mandatory` (`IcsPageState.typeOptions`, with the dep `ruleSet` in `src/ui/plan/sources/ics-page.svelte.ts`).
- **The preview year:** the page's `period` is the preview year ([Rule sets, The rule set on screen](rule-sets.md#the-rule-set-on-screen)), so the [first read](#first-read)'s months and a source's [export](#export) months start from it: for the preview year 2027, the read window is November 2026 to February 2028.
- **Texts that don't address the employee:** the texts with the argument `doc` take its `ruleSet` case:

  | Key | German | English |
  | --- | --- | --- |
  | `sources.ics.typeHint`, `info` | "Zeigt die Tage im Kalender und zählt nichts. Zum Beispiel Schulferien." | "Shows the days in the calendar and counts nothing. For example school holidays." |
  | `sources.ics.typeHint`, `holiday` | "Senkt das Soll an diesen Tagen, Urlaub kostet dort nichts. Zum Beispiel ein Feiertag, den die App nicht kennt." | "Lowers the required work on these days, so leave there costs nothing. For example a holiday the app doesn't know." |
  | `sources.ics.typeHint`, `paidClosure` | "Der Betrieb schließt: An diesen Tagen wird nicht gearbeitet, und es braucht keinen Urlaub." | "The employer closes: nobody works on these days, and no leave is needed." |
  | `sources.ics.typeHint`, `mandatory` | "Der Betrieb legt Urlaub auf diese Tage. Er wird vom Kontingent abgezogen." | "The employer sets leave on these days. It is taken from the allowance." |
  | `sources.ics.ownExport` | "„{file}“ ist ein Urlaubsexport von restlos, also der Urlaub einer Person. Füge ihn nur hinzu, wenn er für alle gilt, die mit dem Regelwerk planen." | "“{file}” is a leave export from restlos, so one person's leave. Add it only if it applies to everyone who plans with the rule set." |
  | `sources.ics.wholeDays` | "In diesem Regelwerk gibt es keine halben Tage: Pflichturlaub zählt hier immer als ganzer Tag." | "This rule set has no half days: mandatory leave always counts as a full day here." |
  | `sources.ics.monthsHint` | "Termine außerhalb dieser Monate werden nicht übernommen. Regelmäßige Wiederholungen gelten auch darüber hinaus." | "Events outside these months are not added. Regular repeats also apply beyond them." |
  | `sources.empty` | as for a plan, ending "Du kannst das auch später über „Regelwerk“ → „Kalenderquellen…“ tun." | as for a plan, with “Rule set” → “Calendar sources…” as the later way in |
  | `sources.full` | "Ein Regelwerk hat höchstens {max} Kalenderquellen. Entferne eine, um eine neue hinzuzufügen." | "A rule set has at most {max} calendar sources. Remove one to add a new one." |
  | `sources.removeConfirm` | "„{name}“ entfernen? Du kannst es danach im Regelwerk rückgängig machen." | "Remove “{name}”?", then that the removal can be undone in the rule set |
  | `sources.ics.addRefused`, `sources` | "Ein Regelwerk hat höchstens {max} Kalenderquellen. Entferne zuerst eine." | "A rule set has at most {max} calendar sources. Remove one first." |
  | `sources.ics.addRefused`, `sourceDays` | "Für das Vorschaujahr wären es zu viele Tage in den Kalenderquellen. Wähle weniger Gruppen oder entferne eine andere Kalenderquelle." | "For the preview year the calendar sources would hold too many days. Choose fewer groups or remove another calendar source." |

- **A plan file picked as an iCal file:** the refusal is "Das ist keine iCal-Datei (.ics)." ("This isn't an iCal file (.ics)."), without the pointer to "Urlaub aus anderem Plan…".

## Narrow screens

On a screen narrower than 32.5rem the open panel stacks its controls: each button of the panel takes a line of its own, and the panel has no indent.
