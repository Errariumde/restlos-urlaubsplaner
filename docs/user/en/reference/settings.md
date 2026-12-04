<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Settings

The dialog {ui:settings.title} changes the settings of this device: the display, the keyboard, the half-day times and the recovery copies. It also exports them to a settings file and imports one. The browser keeps the settings, not the plan file.

{ui:settings.open} opens the dialog on the start screen, after the language switch. It is also last in the menu {ui:toolbar.file}, and last in the menu {ui:toolbar.more} on the compact toolbar. The toolbar, the start screen, the dialog [New plan](new-plan), the shortcuts and the iCal import page each change some of these settings too.

- **Opening:** each opening starts on the page of the controls.
- **Changes:** a change applies at once and is stored at once. Only turning the recovery copies off asks first, when there are copies ([Recovery copies](#recovery)).
- **Other tabs:** a change of the language, the mode, the color scheme, the single-key shortcuts, the recovery copies or the half-day times applies at once in the other open tabs of restlos. The other settings apply there at the next start. In WebKit, on a page opened as a file, the other tabs get every setting only at the next start.
- **Another tab's change:** a change of one of these six settings in another tab shows in the open dialog.
- **Closing:** {ui:dialog.close} and Escape close the dialog. There is no Cancel. On the import page and on the question before turning the copies off, Escape goes back, unless the browser closes the dialog itself on a repeated Escape.

## Without the browser's storage

When the browser's storage is missing or fails, or holds the data of a newer version of restlos, a notice follows the dialog's description. Settings then last until the page reloads, and no recovery copies are written. When only reading or storing the settings failed, the notice says that storing them failed, and settings last until the reload.

The notice also shows when the switch of the recovery copies couldn't be read. The export, the import and all other controls work. Only the checkbox {ui:settings.recoveryCopies} doesn't. When the storage is lost while the dialog is open, the notice appears, and the dialog says its text.

## Display {#display}

- **Language:** the switch between German and English. The dialog's texts follow a change at once. While no language is stored, the browser's language applies.
- **{ui:toolbar.mode}:** {ui:toolbar.mode.light}, {ui:toolbar.mode.dark} or {ui:toolbar.mode.auto}. The default is {ui:toolbar.mode.auto}.
- **{ui:settings.scheme}:** {ui:settings.scheme.standard}, {ui:settings.scheme.contrast} or {ui:settings.scheme.cvd}, each with a line on whom it serves. The scheme applies at once, in light and dark mode. The default is {ui:settings.scheme.standard}. While the system's contrast theme is on, its colors replace those of the scheme, and a hint below the choice says so. {ui:help.more} below the choice opens [Colors](colors#schemes).
- **{ui:toolbar.view}:** {ui:toolbar.view.tiles} or {ui:toolbar.view.columns}. The default is {ui:toolbar.view.tiles}.
- **{ui:toolbar.weeks}:** a checkbox, on by default.
- **{ui:toolbar.align}:** a checkbox, off by default. It shows in both views and has an effect only in the view {ui:toolbar.view.columns}.

## Keyboard {#keyboard}

The checkbox {ui:settings.shortcuts} turns {shortcut:view}, {shortcut:align}, {shortcut:weeks} and {shortcut:help} on and off. It is on by default. The text below it names these keys and the keys that stay: the shortcuts with Ctrl and the keys of the calendar. The button {ui:help.name} opens the help also with the switch off ([Single-key shortcuts](keyboard-shortcuts#single-key)).

## Half-day times

Four times, for the morning and the afternoon. They are the same times as on the iCal import page of [Calendar sources](calendar-sources#ics) and in [Calendar file](calendar-file#times).

- **Valid times:** once all four are valid, they apply and are stored.
- **An invalid time:** its field shows the error, and nothing is stored. The line then says that not all times are valid yet, and which times apply until then.
- **The line:** says which times apply, as the full day from the morning's start to the afternoon's end.
- **The hint:** the times are used for the next iCal import and for calendar files. Days already imported don't change.
- **{ui:sources.ics.defaultTimes}:** shows while a field differs from the default times, 08:00–12:00 and 12:30–16:30. It sets them.
- **Another tab's times** show in the fields, unless a field has an error. The line shows them in any case.
- **Closing** drops an invalid entry. The next opening shows the times that apply.

## Recovery copies {#recovery}

While a plan has unsaved changes, or after it was saved by download, the browser keeps a copy of it ([Recovery copies](recovery)). The checkbox {ui:settings.recoveryCopies} turns these copies on and off. It is on by default. Copies are possible while the browser's storage is there and the switch could be read and isn't from a newer version.

- **The hint:** while copies are possible, a hint describes the checkbox. It says that restlos keeps changes in this browser until they are saved to a file or discarded. After a download, the copy stays until the downloaded file is opened, also when the plan closes. The browser can delete copies, and in a private window they go with the window.
- **The browser's line:** on a page opened as a file, a line follows. In Chrome, Edge and other Chromium browsers, it says that other HTML files opened from the computer can read these copies. In Firefox, it says that settings and copies belong to this file in this place, and that restlos starts empty after the file is renamed or moved.
- **A failed copy:** while the last copy of the plan on screen couldn't be written, a notice says so.
- **On:** the switch is stored, and the other tabs follow. The plan on screen gets its copy at once when one is due.
- **Off:** without copies, the switch goes off at once. With copies, or when one comes meanwhile, a question comes first.
- **A failure:** when turning the copies on or off fails, an alert says so, and the switch stays as it was. No alert comes when another tab has meanwhile set the wanted value.
- **A newer version:** when a newer version of restlos stored the switch, it stays. The checkbox is then unchecked and unavailable, and a text below it says that this version keeps no copies. Found while the dialog is open, the dialog says the same, once. The other settings are stored as always.
- **Without the storage:** the checkbox is unchecked and unavailable, and the notice on the storage describes it.

### The question before turning off

Turning the copies off while there are copies shows a page in place of the controls. Its heading is {ui:settings.recoveryOff}. The text says how many copies the browser has, that they are deleted and that no new ones are kept. It adds that changes only in them are lost for good, and that open plans and saved files stay as they are. It counts every copy of the browser, also those of other tabs, damaged ones and those of a newer version.

- **{ui:dialog.cancel}:** has the focus. It and Escape change nothing and lead back to the controls, with the focus on the checkbox.
- **{ui:settings.recoveryOff.confirm}:** turns the copies off and deletes all of them, in one step. Then the controls show, with the focus on the checkbox, and the dialog says that the copies were deleted and turned off.
- **Neither button** is the primary button.
- **More copies by then:** nothing changes. The text counts them too, the dialog says so, and the focus stays on the button. A press counts again 1 second later. A key held from before counts only after its release.
- **A failure** changes nothing, and an alert takes the focus.
- **While it runs,** the buttons are unavailable, and Escape does nothing.
- **Another tab** that turns the copies off leads back to the controls, with the focus on the checkbox.
- **No copies possible any more,** as after a loss of the storage or a switch of a newer version found meanwhile: the same, and the dialog says why.

The start screen asks the same in a dialog of its own ([Turning the copies off](recovery#off)).

### What the browser keeps of plans

The last paragraph of the part says what the browser keeps of plans for the warning about older files. For plans that were saved or opened, these are the ID, the revision, the date and a checksum, not the content ([Revisions](files#revision)). The paragraph adds that this can be deleted in the browser's settings. It shows only while the browser's storage is there.

## Backing up settings {#backup}

The last part, {ui:settings.backup}, exports the settings to a file and imports one. Its hint comes before its buttons. With the browser's storage, it says to back the settings up before an update of restlos or a move of its HTML file. Without it, it says that an export can be imported again after a reload.

- **{ui:settings.export}:** downloads the file `restlos.einstellungen.json` with the values that apply, and the dialog says so. The file has all nine settings, or all but the recovery copies' switch while no copies are possible. With an invalid half-day time, the message names the times in the file. No note on downloads follows ([Saving](files#save)).
- **{ui:settings.import}:** opens the browser's file picker. A cancel in the picker changes nothing. While the file is read, the button is unavailable. Then the [import page](#import) shows, or an alert refuses the file.
- **In Firefox:** each file path has its own storage. A copy of restlos under another name or in another folder starts with the default settings. The dialog on the start screen imports a settings file there.

A settings file that is opened like a plan file is refused, and the refusal names {ui:settings.open} and {ui:settings.import} ([Refused files](files#refusals)).

### Refused settings files

A file that isn't read changes nothing. An alert says why and takes the focus. The reasons:

- a plan file or a rule set; the alert names {ui:start.openFile}, or with a plan on screen {ui:toolbar.open};
- a file over 64 KiB; the alert names the same button;
- a settings file from a newer version of restlos;
- a file that the browser can't read;
- any other file.

The alert goes at the next press of {ui:settings.import}, {ui:settings.export}, the checkbox {ui:settings.recoveryCopies} or the button that failed. It also goes with the dialog's next message, a change of the page and an opening.

## Importing settings {#import}

The import page takes the place of the controls. Its heading takes the focus.

- **The intro:** names the file. It says that the current values are replaced, or that the file changes nothing.
- **The changes:** a list with one row per setting that differs, in a fixed order, the one in which the export writes the settings. Each row names the setting, its value before and its value after the import.
- **Not taken over:** settings that this version doesn't know, and invalid values, are named in a notice. Of the unknown ones, the first five are named and the others counted. Six of six are all named.
- **Recovery copies:** a file that turns the copies off has a warning, while copies are possible and there are any. The warning has the text of the [question before turning off](#recovery), and the button is then {ui:settings.import.applyDelete}. The warning goes when another tab turns the copies off. While no copies are possible, the file's switch is left out: it has no row and isn't set.
- **Another tab's change:** the rows follow the settings while the page shows. A row goes once its value is the file's.
- **{ui:settings.import.apply}:** the primary button. It is there when the file changes something as the page opens, and it stays.
- **{ui:dialog.back} and Escape:** change nothing and lead back to the controls, with the focus on {ui:settings.import}.

{ui:settings.import.apply} sets every valid setting of the file at once, also those without a row. A setting missing from the file stays as it is. A language from the file counts as chosen. Then the controls show, with the focus on the title. The dialog says that the settings were imported, and that the copies were deleted when they were.

While copies are possible, a file with the switch of the recovery copies is stored first. Its settings, the switch and, when it turns the copies off, the deletion of the copies are stored together, all or none. A switch of a newer version stays all the same, and the dialog says so in place of the import. With more copies than the page showed, nothing changes: the warning counts them too, the dialog says so, and the focus stays on the button. A failure changes nothing, and an alert takes the focus. While this runs, the buttons are unavailable, and Escape does nothing.
