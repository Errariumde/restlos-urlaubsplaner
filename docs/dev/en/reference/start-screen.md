<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Start screen

The screen the app shows when it starts (`src/ui/screens/StartScreen.svelte`), and the built-in example plan it opens.

## Start screen

The start screen shows:

- the app name "restlos" as the page's level 1 heading;
- the subtitle "Vacation planner for bridge days and holidays" (`app.subtitle`);
- at the top, at the inline end, the language switch with the visible label "Sprache / Language" (`language.label`) and the icon `languages` ([Language](multilingual-support.md#language)), after it the button **Settings…** ("Einstellungen…", `settings.open`), which opens the [settings dialog](settings.md), where a [settings file](settings.md#export-and-import) is imported too, and after that the button **Help** ("Hilfe", `help.name`), without an icon, which opens the [help](help.md#entry-points) on its Contents page; the three wrap at the inline end when there is no room;
- three buttons in one row that wraps: **New plan** (`start.newPlan`), the primary button, which runs [New](file-operations.md#new), then **Open file** (`start.openFile`), which opens the file picker ([File operations](file-operations.md#open)), and then **View example** (`start.viewExample`), which opens the [example plan](#example-plan);
- directly under the buttons, the button **New here? Getting started** ("Neu hier? Erste Schritte", `start.firstSteps`), a `Button` with the [link look](controls.md#buttons), which opens the [help](help.md#entry-points) at the tutorial `first-plan` with itself as the opener. It follows the three buttons in the DOM and the Tab order, after "View example", and never takes the first focus;
- under it, in muted text, the line "„Datei öffnen“ öffnet einen gespeicherten Plan oder ein Regelwerk deines Arbeitgebers." (`start.openHint`): Open file also opens a rule set from an employer, and the open dialog's "Plan damit anlegen" ("Create a plan from it") creates a plan from it ([File operations, Rule sets](file-operations.md#rule-sets)).

With [recovery copies](#recovery-copies) it shows them around the buttons. A paragraph with the role `status` is always there, below the subtitle ([Status line](#status-line)).

The screen shows once the stored settings and the recovery copies are read or the wait for both is over ([What is stored where](files.md#what-is-stored-where)). Its texts are in the language the app starts in, until the language switch changes it ([Language](multilingual-support.md#language)).

When the settings dialog closes, "Settings…" takes the focus back, and "Help" or "New here? Getting started", whichever opened it, when the help closes. When the New dialog closes without a new plan, "New plan" takes the focus back. When the dialog opened on a rule set that a plain open chose, the focus goes back to what opened it: the "Open file" button after its click, else the element that had the focus at Ctrl+O or at the drop. When the example, a plan file or a new plan opens, the main screen replaces the start screen, and the main screen's title has the focus. The focused day of the calendar is today when today lies in the plan period, otherwise the period's first day. When [Close](file-operations.md#close) brings the start screen back, its heading "restlos" takes the focus: the heading has `tabindex="-1"`. The first start screen of the page leaves the focus where the browser puts it. A second press of "View example" while the example is opening does nothing.

When the example can't be opened, an alert below the buttons says "The example couldn't be opened. Reload the page and try again." (`start.exampleFailed`).

## Recovery copies

The screen offers the [recovery copies](file-operations.md#recovery-copies) that no tab holds (`src/ui/recovery/RestoreList.svelte`, `DownloadedCopies.svelte` and `CopyRow.svelte`, with their state in `restore-list.svelte.ts`). Without any, while the copies are off and without their storage, nothing of this shows. Off or without storage, no copy is read.

- **Above the buttons,** for copies with changes and for unreadable ones: a region with the level-2 heading "Ungespeicherte Änderungen" ("Unsaved changes", `restore.title`), an intro (`restore.intro`) and the list, the newest first and unknown times last. Two copies show. The button "Alle {number} anzeigen" ("Show all {number}", `restore.showAll`) shows the rest, goes, and gives the focus to the third row's first button. From two copies with changes on, the intro says that another copy opens in a new tab.
- **Below the buttons,** for unchanged copies of downloads: a level-2 heading with the disclosure button "Heruntergeladene Pläne ({number})" ("Downloaded plans ({number})", `restore.downloads`), closed at first. A triangle drawn in CSS before its text, which is decorative, points to the inline end while closed and down while open. It shows a group with a text (`restore.downloadsText`), the list and, from two on, "Alle verwerfen…" ("Discard all…", `restore.discardAll`).
- **The checkbox** "Keine Wiederherstellungskopien mehr behalten (in den Einstellungen änderbar)" (`"Don't keep recovery copies anymore (you can change this in the settings)"`, `restore.off`) follows, with any copy, while the switch is on. A switch of a newer version leaves it out; the rows stay.
- **In Chromium on a `file:` page** the sentence `settings.recoveryChromium` comes last and describes the checkbox ([Settings, Recovery](settings.md#recovery)).
- **Size:** each part is at most 40rem wide, with its text at the start; the buttons between them stay in the middle. Names and long labels wrap anywhere.

A row has a level-3 heading with the copy's name (`dir="auto"`, "Kopie ohne Namen" or "Unnamed copy" without a usable one), its lines and two buttons. The buttons' names begin with their text and add the copy's name and time.

| Copy | Lines | Buttons |
| --- | --- | --- |
| with changes | "Letzte Änderung: {when}", then "Noch nie gespeichert", "Geändert seit Revision n" or, on a downloaded base, "Geändert seit Revision n (heruntergeladen)" | "Wiederherstellen", "Verwerfen…" |
| unchanged download | "Stand: {when}", "Revision n, heruntergeladen" | "Wiederherstellen", "Verwerfen…" |
| of a newer version, or damaged | "Letzte Änderung: {when}", "Diese Kopie stammt von einer neueren Version von restlos." or "Diese Kopie ist beschädigt." | "Als Datei sichern", "Verwerfen…" |

The English texts are in `src/ui/i18n/en.json`, under `restore.`. {when} is a day and a time, or "unbekannt" ("unknown"). A copy [refused](file-operations.md#restoring-a-copy) in this page session is a row of the last kind, also above the buttons when it was a download. When the [revision record](files.md#revision-record) is above the base of a copy that was saved once, a line says so (`restore.row.record`): on a copy with changes with the icon `warning` and the advice to check the plan, on a download without both. A copy that can't be told as text has no "Als Datei sichern".

- **"Wiederherstellen"** ("Restore"): [Restoring a copy](file-operations.md#restoring-a-copy).
- **"Als Datei sichern"** ("Save as file"): takes the copy's lock for the moment and downloads the plan's text as `restlos-{name}.urlaub.json`, else the whole record as `restlos-{name}.json` (`exportOf`). Without a usable name it is `restlos-kopie` (`restlos-copy` in English). The copy stays.
- **The buttons of the rows and the checkbox** do nothing while something opens, a save or an export runs, a question is being prepared or a dialog shows. Enter or Space held from the press of a button presses nothing until its release (`src/ui/controls/held-key.ts`, as on the [revision notes](file-operations.md#revision-notes)), and the second press of a double click saves no second file. Each acts only on a copy whose lock is free and whose record is still that of the row.

### Reading the list

- **Once per showing:** for the first one with the stored settings, within the same 300 ms (`src/ui/main.ts`); after Close once the plan that was closed has written, matched and freed its copy. A list that comes later appears when it is read.
- **Again:** when a tab posts on the `BroadcastChannel` `urlaubsplaner-copies`, unless the page is hidden; when the page becomes visible or comes back from the browser's cache; when the switch or the storage of the copies changed; and after a restore or a discard that ended here. A tab posts after a discard, after it deleted a copy with an accepted file's text, when a restored copy became its plan and each time it freed a copy's lock, also after a cancelled or refused restore and an export. The locks that a look for copies with an accepted file's text took and freed without a deletion post nothing. Reads for messages are at least 1 s apart.
- **At 1, 3 and 10 s** after the screen showed, while a tab holds a stored copy or the closed plan hasn't freed its own.
- **Not while** a copy is being restored, deleted or saved as a file, nor while the question whether to turn the copies off is counted or open. A read that ran into it is dropped, and one that is due runs afterwards. One read runs at a time.
- **Under a pressed pointer** what a read found waits, and shows in the frame after the release. After a restore or a discard it shows at once.
- **More than 100 copies:** 100 are listed, those with changes and the unreadable ones before the unchanged downloads, each the newest first. The others come once there are fewer.
- **A first read that fails** is logged, and the app starts without a list.
- **Rows keep their place** by `copyId`. A list that can't be read leaves the rows, unless the storage is lost.

### Discarding

"Verwerfen…" ("Discard…") and "Alle verwerfen…" ask in a dialog (`src/ui/recovery/DiscardDialog.svelte`, `restore.discard.title`, `restore.discard.text`): "Abbrechen", which takes the focus, and "Verwerfen" or "Alle verwerfen", not primary. Escape is Cancel. The text depends on the kind of the copy: it names the copy and its time, or for "Alle verwerfen…" the downloaded plans, and says that what is only in them is lost.

- **What is deleted:** the copies the question is about, as their rows showed them ([Browser storage](architecture.md#browser-storage), `discard`). One that is held or changed stays. "Alle verwerfen…" is about the downloads that showed when it was pressed.
- **While it runs** the buttons are unavailable, and Escape does nothing.
- **A question whose copies are all gone** closes, with the status `restore.gone`; when the storage is lost, with `restore.unavailable`.
- **Help:** the dialog has the help target `recovery` at the anchor `discard` ([Help, Entry points](help.md#entry-points)). Its "?" sits at the end of the title row; the buttons stay Cancel and "Verwerfen" or "Alle verwerfen".

### Turning the copies off

A press of the checkbox shows the [confirmation page](settings.md#confirmation-page) of the settings as a dialog of its own (`src/ui/recovery/OffDialog.svelte`), titled with its heading. It is the same state, with the same texts, the same copies shown, the same wait after more were found and the same alert. The box stays unticked. Without any copy left the switch is turned off without the question. When another tab takes the last copy while the question shows, the question stays, and confirming it turns the copies off. When the storage is lost, the question closes, and so it does when another tab turns the copies off, as on the confirmation page. Cancel and Escape change nothing and close it.

- **Help:** the dialog has the help target `recovery` at the anchor `off` ([Help, Entry points](help.md#entry-points)). Its "?" sits at the end of the title row; the buttons stay Cancel and "Löschen und ausschalten".

### Status line

The paragraph with the role `status` is empty at first. Two frames after the focus moved and the last dialog closed it says what is due, several messages in their order. Its text about unsaved changes is visually hidden. A press of a row's button or of the checkbox empties it.

| What happened | Text | Focus |
| --- | --- | --- |
| the screen shows with copies with changes, or a new one comes | how many can be restored (`restore.status`) | stays; after Close on the heading |
| only downloads or unreadable copies | nothing | stays |
| a row goes elsewhere | `restore.gone`, only if the focus was in it | then to the next row's first button, else the one before, else the heading |
| a restore's copy is gone or changed | `restore.gone` | as above, or it stays in a row that stays |
| a restore is refused | nothing | the row's first button, "Als Datei sichern" |
| a restore is cancelled | nothing | "Wiederherstellen" of the row |
| a copy is discarded | `restore.discarded` | the next row's first button, else the one before, else the heading |
| it was held, changed or gone | `restore.gone` | the same, or the row's first button when it stays |
| all downloads are discarded | `restore.discarded` with the number, how many are open or changed and stay, and how many couldn't be deleted | the disclosure button if some stay, else the heading |
| the copies are turned off | `restore.off.done`, or `settings.recoveryNewer` under a newer version's switch | the heading |
| a copy is saved as a file | `restore.exported` | stays |
| the storage fails, and no copy was discarded | `restore.unavailable`, or `settings.recoveryOff.failed` when turning the copies off failed | stays |
| the storage is lost at a restore, a discard, an export or while a question shows | the same, and never `restore.gone` | the heading |
| the storage is lost otherwise | nothing | the heading, if the focus was in a row or at the checkbox |

## Example plan

**View example** opens the [plan file](files.md#use) `examples/plans/beispiel-gmbh-2027.urlaub.json`. The build embeds it in the page as a JSON data block with the id `example-plan`, which doesn't execute (`scripts/build/vite-restlos.ts`). A press of the button reads that block (`openExample` in `src/ui/state/app.svelte.ts`).

The plan is fictional. It is made from the [rule set](files.md#use) `examples/rules/beispiel-gmbh.regeln.json` and holds a copy of its contract, with `origin` on each day rule ([Rule sets](file-format.md#rule-sets)). The rule set itself is shown under [Example](file-format.md#example).

| Part | Value |
| --- | --- |
| Contract | "Beispiel GmbH (no collective agreement, as of 2026)" |
| Region | Bavaria, Germany; Assumption Day is a public holiday; not Augsburg |
| Work week | Monday to Friday, a full day each; Saturday and Sunday without work |
| Smallest leave unit | ½ day |
| Period | the calendar year 2027 |
| Allowance | 30 days |

Day rules:

- **Christmas Eve, 24 December:** the required work is at most ½, and the afternoon is free.
- **New Year's Eve, 31 December:** the same.
- **Company closure, 27 to 30 December:** Monday to Friday, mandatory leave of a full day.

Calendar sources:

- **"Project phase"** ("Projektphase"), an info source, with one entry "Release 3" from 6 September to 29 October 2027.
- **"Leave 2026"** ("Urlaub 2026"), a source of type "Leave from another plan", with the full days 4 and 5 January 2027 that a 2026 plan charged.

Own leave, full days in 2027:

- 7 and 8 January, after Epiphany;
- 30 March to 2 April, after Easter Monday;
- 7 May, after Ascension, with the note "Brückentag";
- 28 May, after Corpus Christi, with the note "Brückentag";
- 2 to 13 August, two weeks.

Changes to the example are lost when the page is closed or reloaded, until it is saved as its own file: the example has no [recovery copy](file-operations.md#recovery-copies). While the example is open, the toolbar shows the note "Example – changes are not saved" (`plan.exampleNote`).

In the example, the [Save button](controls.md#save-button) reads "Als eigene Datei speichern" ("Save as own file") and does [Save as](file-operations.md#save-as): a new `id`, revision 1 and the suggestion `ContractName_Year.urlaub.json`. After it, the plan is an own plan file, and the note goes.
