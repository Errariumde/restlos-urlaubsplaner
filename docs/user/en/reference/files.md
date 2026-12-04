<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Opening and saving

A plan file holds one person's leave planning for one period, such as 2027. A rule set is the starting point for the plan files of a company or a collective agreement. This page describes how restlos opens both, how it saves and closes a plan, the question on unsaved changes and the notes under the toolbar.

A tab holds one plan. Opening another file replaces it. Two files are open at once in two tabs. The plan file is the only real record: the browser's storage is a cache.

## Opening a file {#open}

A file comes in three ways:

- **The file picker:** {ui:start.openFile} on the start screen and {ui:toolbar.open} on the toolbar open the browser's file picker. On the compact toolbar, {ui:toolbar.open} is in the menu {ui:toolbar.more}.
- **{shortcut:open}:** opens the dialog {ui:open.choose.title}, whose button opens the picker ([Choosing a file](#choose)).
- **A drop:** a file dropped on the window.

A plan file opens for planning. A rule set offers a plan from it. The app reads a file's kind from its content, never from its name. The picker offers `.json` files. A cancel in the picker changes nothing.

### Reading and checking

Opening has two steps, reading and checking. A dialog shows them at once, with the file's name in its title and a progress bar.

- **Reading:** the dialog says that the file is being read. A file over 10 MB is refused before it is read.
- **Checking:** the progress bar and a line show how far the check of the day rules has come. {ui:open.skip} adds an Info that the check was skipped, and drops every hint of the check.
- **{ui:open.cancel} and Escape:** stop the open at once, also while reading. The dialog closes, and the plan or the start screen before stays.

The plan on screen stays behind the dialog until the new file is accepted, and it stays after {ui:open.cancel}. While a file opens, a further open starts nothing. A plan file whose list is empty opens without showing the list. The built-in example opens without the dialog.

{ui:restore.restore} on the start screen opens a recovery copy in the same dialog and in the same steps ([Recovery copies](recovery)). The title then names the copy.

### The list

After both steps, the dialog lists what reading reported and what checking found: Errors, then Warnings, then Infos. Each group has a heading with its count, such as "Errors (1)". An entry shows its sentence and what it is about, where it has a subject: a name with its ID, and a date. It then shows its path after {ui:open.path}.

The list shows at most 500 entries. A last line then counts the entries not shown. A list taller than the dialog scrolls inside it.

| The file | Text after the list | Buttons | Escape |
| --- | --- | --- | --- |
| a plan with at least one Error | the parts with an Error aren't loaded, and a save leaves them out of the file | {ui:open.cancel}, {ui:open.openWithout} | {ui:open.cancel} |
| a plan without an Error | none | {ui:open.ok} | {ui:open.ok} |
| a rule set with at least one Error | the notice on rule sets, starting with the parts with an Error not being taken over | {ui:open.cancel}, {ui:open.editWithout}, {ui:open.createWithout} | {ui:open.cancel} |
| a rule set without an Error | the notice on rule sets | {ui:open.cancel}, {ui:open.editRuleSet}, {ui:open.createPlan} | {ui:open.cancel} |

Within a run of the dialog New plan, a rule set has no {ui:open.editRuleSet} or {ui:open.editWithout}. On a file with an Error, the focus is on {ui:open.cancel}. Else it is on {ui:open.ok} or {ui:open.createPlan}. {ui:open.openWithout} and {ui:open.ok} open the plan, or lead to the [page for a recovery copy](#recovery-copy) first.

After {ui:open.openWithout}, the plan counts as changed until its first save. It keeps no access to the opened file, so a browser with a save picker asks where to save. That picker can overwrite the opened file.

A recovery copy with an Error has the buttons {ui:open.cancel} and {ui:restore.open.without}. The text then says that the copy with all its parts stays.

### Rule sets

A rule set runs the same two steps and shows the same list, without {ui:open.openWithout}. After the list comes a notice. It says that the file is a rule set, that {ui:open.createPlan} makes a leave plan from it, and that {ui:open.editRuleSet} changes the rules themselves, for everyone who gets the rule set. A rule set without entries shows the notice alone.

- **{ui:open.createPlan} and {ui:open.createWithout}:** close the dialog and open the dialog [New plan](new-plan#rule-set) on the rule set. The plan on screen stays until the new plan is created. {ui:open.createPlan} has the focus.
- **{ui:open.editRuleSet} and {ui:open.editWithout}:** put the rule set on screen in place of the plan, to change it and save its next revision ([Edit a rule set](rule-sets#edit)). Within a run of the dialog New plan, the rule set is only for a plan, and these buttons don't show.
- **{ui:open.cancel} and Escape:** close the dialog, and the screen before stays.

A rule set is made from a plan with {ui:toolbar.saveRuleSet} ([Save as rule set](rule-sets#save-as-rule-set)). A rule set on screen saves as its next revision ([Edit a rule set](rule-sets#edit)). A plan takes the changes of a later rule set with {ui:toolbar.updateRules} ([Update rules from a rule set](rule-sets#update)).

### From the dialog New plan

{ui:new.ways.ruleSet} in the dialog [New plan](new-plan#ways) opens the picker for a rule set. A cancel in the picker, {ui:open.cancel} and Escape in the dialog, and {ui:open.ok} after a refusal return to the first page of the dialog New plan. The focus is then on {ui:new.ways.ruleSet}.

A plan file never opens there. The plan on screen stays as it was, with its changes. The dialog says that the file is a plan file, not a rule set, and names the button that opens it.

- **{ui:open.back}:** returns to the first page of the dialog New plan. Escape does the same.
- **{ui:open.pickAgain}:** the primary button, with the focus. It opens the picker again, and the next file is again taken as a rule set.

### Dropping a file

Once the app shows, a drop anywhere on the page goes to the app. The browser then never shows the dropped file in place of the app. Text dropped on an editable text field goes into the field.

- **The overlay:** while a file is dragged over the page and no dialog other than {ui:open.choose.title} is open, an overlay says {ui:open.drop}.
- **One file:** exactly one file opens. Anything else, such as several files, or text dropped outside a text field, is [refused](#refusals).
- **No drop:** a drop does nothing while a save runs, and while a dialog other than {ui:open.choose.title} is open. A drop of several files then gives no refusal either.
- **Unsaved changes:** a drop asks first, once the file is in hand ([Unsaved changes](#unsaved)).

## Choosing a file {#choose}

{shortcut:open} opens the dialog {ui:open.choose.title}, on the start screen and on the main screen, also while the focus is in a field. While a dialog is open, {shortcut:open} does nothing ([Keyboard shortcuts](keyboard-shortcuts#file)).

The dialog says that a plan file or a rule set can be chosen, or dropped on the window. Its buttons are {ui:open.choose.button}, the primary button with the focus, and {ui:dialog.cancel}.

- **{ui:open.choose.button}:** closes the dialog and opens the browser's file picker.
- **{ui:dialog.cancel} and Escape:** close the dialog.
- **A drop:** closes the dialog and opens the dropped file, without asking about unsaved changes.

After {ui:open.choose.button}, {ui:dialog.cancel} and Escape, the focus goes back to the element that had it when {shortcut:open} was pressed. With unsaved changes, {shortcut:open} asks first, before the dialog shows. {ui:toolbar.open} on the toolbar opens the picker without this dialog.

## Unsaved changes {#unsaved}

With unsaved changes, opening a file, a new plan, closing the plan and restoring a recovery copy ask first. The question comes:

- for {ui:toolbar.open}, before the picker;
- for {shortcut:open}, before the dialog {ui:open.choose.title};
- for a drop, once the file is in hand;
- for a new plan, before the dialog [New plan](new-plan);
- for {ui:toolbar.close}, before the start screen;
- for {ui:restore.restore}, as for {ui:toolbar.open}.

The dialog {ui:prompt.unsaved.title} says that the changes are lost when another file opens, when a new plan is created, or when the plan closes. Its buttons are, in this order, {ui:dialog.cancel}, {ui:prompt.dontSave} and {ui:prompt.save}, the primary button. {ui:dialog.cancel} has the focus, so Enter keeps the changes.

- **{ui:dialog.cancel} and Escape:** close the question. Nothing opens or closes, and the changes stay.
- **{ui:prompt.dontSave}:** goes on to the dialog {ui:open.choose.title}, the picker, the dropped file, the dialog New plan or the start screen. Before a new plan, nothing is discarded until the new plan is created.
- **{ui:prompt.save}:** saves the plan, in the example as an own file ([Saving](#save)). Only a successful save goes on. After {ui:toolbar.open}, the dialog {ui:open.choose.title} comes then, not the picker. A cancel in the save picker, or a failed save, goes nowhere: the plan stays, with its changes.

Once the plan is replaced or closed after {ui:prompt.dontSave}, its recovery copy is deleted. When the plan was last saved by a download in this page session, the copy holds the downloaded text instead. A restored plan's copy can be put back as it was restored. That needs recovery copies on and possible, the copy stored for certain, and restlos not stopped by an error; else the usual rules hold. A plan restored without its broken parts has its own copy deleted. When {ui:prompt.dontSave} puts the copy back, the question says so: the copy stays as it was restored and is on the start screen again, and later changes are lost. A restored downloaded copy without changes asks nothing.

While the question shows, {shortcut:open} and drops do nothing.

## Saving {#save}

{ui:toolbar.save} on the toolbar and {shortcut:save} save the plan into its file. The plan keeps its ID. In the example, the button reads {ui:toolbar.saveExample} and saves as an own file.

Each save raises the plan's revision by 1. The revision inside the file counts, not the file's name.

- **Into the opened file:** Chrome, Edge and other Chromium browsers can give the app access to an opened file. Save then asks for permission to write, and writes into the file. Its name stays.
- **Asking where:** without that access, a browser with a save picker asks where to save. It suggests the file's name with the new revision, such as `Plan.rev3.urlaub.json`. A file opened through the file input, as in Firefox, has no such access.
- **The download:** without a save picker, and after every failure but a cancel in the save picker, the file downloads under that name. A download counts as saved at once. How Firefox can overwrite the old file instead is in [Overwrite the old file in Firefox](firefox-saving).
- **Cancel:** a cancel in the save picker saves nothing. The changes stay unsaved.

While a save runs, the calendar ignores input, and a second save and every open do nothing. After a save, the hint line names the saved file and says whether it was downloaded. A new plan has no file until its first save, so that save is a Save as, with a new ID.

### Save as

{ui:toolbar.saveAs} in the menu {ui:toolbar.file}, or in {ui:toolbar.more} on the compact toolbar, writes the plan as a new file. The new file has a new ID and revision 1. The file it was opened from stays as it was.

A browser with a save picker asks where to save. It suggests the contract name in the language of the app and the year of the period's first month. Save as never writes into the opened file. Without a save picker, and after every failure but a cancel, the file downloads under the suggestion. After Save as, the example is an own file.

Plans that imported the file before as leave from another plan still name its old ID.

### Unsaved state

The window title and the toolbar show whether the plan has unsaved changes. Every change makes the plan changed: its leave, every edit of its terms and of its calendar sources. Returning to the saved values, by undo or by editing a value back, makes it unchanged again.

- **The window title:** the file's name and "restlos". With unsaved changes, a "•" comes first. The example has the contract name. A new plan is called {ui:plan.newName} until its first save. A restored plan that was saved before has the copy's name until its first save; one never saved is called {ui:plan.newName}.
- **The status line:** beside the plan's title, a line names the file. It adds that there are unsaved changes, or the time of a save or a download in this page session. A new plan's line says that it isn't saved yet.
- **The example:** it shows {ui:plan.exampleNote} and no status line. After Save as, it is an own file, and the status line shows.

Only while there are unsaved changes, the browser asks before the tab closes or reloads. Its question has no text of the app. Browsers ask only after the page was used. The plan's recovery copy stays when the tab closes.

### The download note

After the first download of a page session, a note under the toolbar says that the file is in the downloads folder. It also says that Firefox can ask where to save, so that the old file can be overwritten. Firefox asks once its setting `Ask where to save files before downloading` is on. The steps are in [Overwrite the old file in Firefox](firefox-saving).

- **Only downloads:** a save into the opened file shows no note. A download after a failed write into the opened file shows it.
- **{ui:help.more}:** opens the steps for Firefox. When the help closes, the focus is on the button again.
- **{ui:note.close}:** closes it, and it doesn't come back in this page session. The focus then goes to {ui:toolbar.save}, or to {ui:toolbar.more} on the compact toolbar.
- **Other notes:** it waits while a note on [revisions](#revision) or on [a plan in two tabs](#other-tab) shows.

## Closing

{ui:toolbar.close} in the menu {ui:toolbar.file}, or in {ui:toolbar.more} on the compact toolbar, closes the plan and shows the start screen. With unsaved changes, it [asks first](#unsaved). While a save runs, a file opens, the question shows or the dialog New plan is open, it does nothing. The start screen's heading takes the focus.

## The first save {#first-save}

A new plan has no file until its first save. Until then, a note under the toolbar asks for that save. This holds from the moment the dialog [New plan](new-plan) creates the plan, and for a restored plan that was never saved.

The note has two texts. While recovery copies are on, the browser's storage is open and the last write of a copy didn't fail, it says that the browser keeps only a copy. It adds that the browser can delete the copy at any time. Else it says to save the plan as a file so that it isn't lost.

- **{ui:save.firstSave}:** saves the plan. A browser with a save picker asks where to save; in any other, the file downloads.
- **When it goes:** at the first successful save. It doesn't come back for that plan. A cancelled save picker keeps it. It has no close button. Opening a file or the example, and Close, end it too.
- **The focus:** after the save, it goes to {ui:toolbar.save}, or to {ui:toolbar.more} on the compact toolbar.
- **Other notes:** it never shows together with the download note. After a download earlier in the page session whose note wasn't closed, the first save brings the download note back in its place. A plan never saved has no note on [revisions](#revision). A restored plan that another tab shows has the note on [a plan in two tabs](#other-tab) first.

## Revisions {#revision}

For each plan, the browser keeps the highest revision this device has seen: its day, and whether it was saved, downloaded or opened. It keeps it after a plan file is accepted on opening, and after each save. It keeps none for the example, a plan never saved, a rule set or a calendar source's file.

A note under the toolbar says when the plan isn't the highest revision this device has seen, or is another version of it. It never blocks: the plan opens and saves as it does without it. The note says one of these:

- an opened file's revision is lower than the one kept;
- an opened file has the revision kept, with other content;
- a restored recovery copy is based on a lower revision than the one kept, or on that revision with other content;
- after a save, the device already has the saved revision or a higher one, with other content.

Each note names the plan's revision, the day of the revision kept, and whether that one was saved, downloaded or opened. The notes on a lower revision and after a save name the revision kept too. Each ends with {ui:toolbar.saveAs}, which gives the plan a new ID.

- **Unknown content:** a plan opened without its broken parts, or with a part of a day that restlos suggested, never counts as other content.
- **No second note:** a plan that showed a note since it was opened gets no note after a save, also when the note was closed. A note that went before it showed doesn't count. Save as, another plan and Close start afresh. At the largest revision, no save gives a note.
- **When it shows:** once the main screen is in place and no dialog is open. While a pointer is pressed on the calendar or a change runs, it waits. A selection that rests doesn't hold it. After a restore, it waits for the hint line's text. When it appears, the window scrolls to its top, and the focus doesn't move. Screen readers announce its text.
- **When it goes:** with its button {ui:note.close}, with a successful save or Save as, with another plan and with Close. A cancelled or failed save keeps it, and so do changes. A closed note comes back at the plan's next open.
- **The focus:** after {ui:note.close}, it goes to {ui:toolbar.save}, or to {ui:toolbar.more} on the compact toolbar. A note that goes while the focus is in it, as after {shortcut:save}, the focus goes there too. A held key that closed a note does nothing more until it is released, so it doesn't press {ui:toolbar.save}.

Without a note, a file may still lack changes:

- a file with a higher revision that was made elsewhere from an older one raises the revision kept, without a note;
- a shared folder that is behind gives no note on a device that has never seen the newer file;
- the first file opened after the browser's storage was cleared starts afresh, however old it is. Without the storage there are no notes.

A damaged or hostile file with a huge revision raises the revision kept for good. Every other file of that plan is then lower, until Save as gives it a new ID.

## One plan in two tabs {#other-tab}

A note under the toolbar says that another tab showed the plan when this tab opened it. It says that changes in one tab are missing in the other, and that saves can overwrite them.

- **Where it shows:** in each tab that opens a plan file, or restores a recovery copy, whose plan another tab shows. The tabs that showed the plan before get none.
- **Which tabs:** tabs that share the browser's storage. In Firefox these are the tabs of the same file, in Chrome, Edge and other Chromium browsers the tabs of all local files. A browser without Web Locks shows no such note.
- **When it shows:** as the note on revisions does, and only while no such note is due. It waits behind one, and screen readers announce it when it shows. A note on revisions that is due takes its place.
- **In view:** when it appears after an open, the window scrolls to its top. When it follows a note on revisions, nothing scrolls. The focus doesn't move.
- **When it goes:** with its button {ui:note.close}, with a note after a save that shows, with Save as, with another plan and with Close. It doesn't come back after the note after a save. Save keeps it, and what the other tab does later doesn't change it. The plan's next open decides again.
- **The focus:** as with the note on revisions.

## Refused files {#refusals}

A refused file opens nothing. The dialog says why in one sentence. {ui:open.ok} and Escape close it, and the screen stays as it was. After {ui:new.ways.ruleSet}, {ui:open.ok} returns to the dialog New plan.

The reasons:

- a file over 10 MB;
- a file that isn't valid JSON; the sentence names the line and the column of the error where they are known;
- a file that isn't a restlos file;
- a file made with a newer version of restlos;
- a restlos file of an unknown kind;
- a settings file; the sentence names where it is imported: {ui:settings.open}, then {ui:settings.import} ([Importing settings](settings#import));
- a rule set with parts of a plan file;
- a file whose required part is missing or invalid; the dialog also lists every Error that reading found, so the file can be fixed in one go;
- a file over a limit, such as a list longer than allowed or a plan period longer than 36 months;
- not exactly one file in a drop;
- a file that the browser couldn't read;
- a file that couldn't be opened because of an error in restlos;
- a recovery copy whose content is a rule set or doesn't fit the copy.

A refused recovery copy is kept. The dialog says so first, then why. Until the page reloads, the copy's row on the start screen then offers {ui:restore.export} in place of {ui:restore.restore}.

## A recovery copy of the file {#recovery-copy}

While a plan has unsaved changes, or after it was saved by download, the browser keeps a copy of it ([Recovery copies](recovery)). When a plan file opens and a copy of the same plan holds something else, a page of the dialog offers the copy. It comes after the list, or before the plan opens when there is no list. {ui:open.ok} and {ui:open.openWithout} lead to it.

- **Which copies:** a copy of the file's plan that no tab shows and that can be read. It is based on the file's revision or a later one, and its text differs from the file's. An unchanged downloaded copy must also differ from the file in its content; at the file's revision, restlos must know both contents. A copy with changes comes first, then the newest.
- **No page:** never for the copy of the plan on screen, or for a copy refused in this page session. None while recovery copies are off or without the browser's storage.
- **Which files:** not for a rule set, a file chosen from the dialog New plan, a calendar source's file, or the example.
- **Late:** when looking for the copies takes too long, the plan opens without the page. The copy stays on the start screen.

The page's title is the file's. The page says when the copy is from, the revision it is based on and the file's revision. A downloaded copy of the file's revision adds that both have the same revision but different content. The page names the copy's name when it differs from the file's. Last, it says that the copy stays when the file opens, and whether there are more copies on the start screen.

| Button | What it does |
| --- | --- |
| {ui:open.cancel}, and Escape | ends the open, as {ui:open.cancel} does while reading; an earlier {ui:prompt.dontSave} no longer counts |
| {ui:restore.page.file} | opens the file; the copy stays |
| the restore button | restores the copy in the same dialog: its changes, or for a downloaded copy the copy |

With changes, the restore button is the primary button and has the focus. For a downloaded copy, {ui:restore.page.file} has it.

- **While the copy opens:** every way out but accepting the copy leads back to the page, with the focus on {ui:restore.page.file}. After a refusal, the restore button is gone.
- **Gone:** when another tab has meanwhile opened, changed or deleted the copy, the page says so in place of its texts, and the restore button is gone.
- **Not read:** when the copy can't be read, the page says that it didn't work, and the restore can be tried again.
- **Held keys and double clicks:** a key held from the press before presses nothing until it is released. The second click of a double click does nothing.
- **An error in restlos:** when the work on the file stops because of an error, the dialog says that the file couldn't be opened. While the copy opens, the way back leads to that.
- **The plan before** stays until the file or the copy is accepted. An earlier {ui:prompt.dontSave} counts with either.

After a file is accepted, each copy with exactly the file's text is deleted, unless it changed meanwhile. The copy of the plan that the file replaced stays. Nothing of this happens after a restore. Opening a downloaded file also deletes its unchanged downloaded copies: those of its plan with the same or a lower revision and the same content. A copy that a tab shows stays, except that of the plan the file replaced. A plan opened without its broken parts or with a suggested part, and a new plan, delete none.
