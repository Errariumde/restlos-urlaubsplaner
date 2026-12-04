<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Recovery copies

While a plan has unsaved changes, or after it was saved by download, the browser keeps a copy of it. Every plan on screen but the example has a copy of its own. This page describes the copies on the start screen, how they are restored, saved as a file and discarded, and how they are turned off.

- **Saving:** a save into the file deletes the copy. A save by download keeps the downloaded text as an unchanged copy.
- **Tab closed:** the copy stays when the tab closes, the page reloads or the browser crashes. What {ui:prompt.dontSave} does to it is under [Unsaved changes](files#unsaved).
- **Two tabs with one plan** keep two copies, and each deletes only its own.
- **Turning the copies off** deletes all of them ([Recovery copies](settings#recovery)).

The browser can delete copies, and in a private window they go with the window. Opening a file whose plan has a copy with other content can offer that copy ([A recovery copy of the file](files#recovery-copy)).

## On the start screen

The start screen lists the copies that no tab holds. Its status line, a paragraph below the subtitle, says what happened to them. Without copies, while the copies are off, and without the browser's storage, none of this shows.

- **{ui:restore.title}:** a part above the buttons, for copies with changes and for copies that can't be read. The newest comes first, and copies of an unknown time come last. Two copies show, and a button shows the rest. From two copies with changes on, the intro says that another copy opens in a new tab.
- **The downloaded plans:** below the buttons, the unchanged copies of downloads, behind a disclosure button that is closed at first. From two on, {ui:restore.discardAll} follows the list.
- **The checkbox {ui:restore.off}:** follows, with any copy, while the copies are on ([Turning the copies off](#off)).
- **In Chrome, Edge and other Chromium browsers,** on a page opened as a file, a last sentence says that other HTML files opened from the computer can read these copies.

At most 100 copies are listed: those with changes and the unreadable ones before the unchanged downloads, each the newest first. The others come once there are fewer. While the page is visible, the list is read again when another tab discards, deletes or restores a copy, or lets one go, as when it closes the plan. It is also read again when the page becomes visible, when the copies are turned on or off or their storage changes, and after a restore or a discard.

### A copy's row

A row has the copy's name as its heading, or {ui:restore.noName} without a usable name. Its lines and buttons depend on the copy:

| Copy | Lines | Buttons |
| --- | --- | --- |
| with changes | the time of the last change; that it was never saved, or the revision it was changed since | {ui:restore.restore}, {ui:restore.discard} |
| unchanged download | its time, and its revision as downloaded | {ui:restore.restore}, {ui:restore.discard} |
| of a newer version, or damaged | the time of the last change; that it comes from a newer version of restlos, or that it is damaged | {ui:restore.export}, {ui:restore.discard} |

- **Refused:** a copy whose restore was refused in this page session is a row of the last kind.
- **A higher revision:** when this device has seen a higher revision of a plan than the one its copy is based on, and the copy's plan was saved before, a line says so ([Revisions](files#revision)). On a copy with changes, the line has a warning sign and the advice to check the plan.
- **No button:** the buttons of the rows and the checkbox do nothing while something opens, a save or an export runs, a question is being prepared or a dialog shows.
- **Held keys and double clicks:** a key held from the press of a button presses nothing until it is released. The second click of a double click saves no second file.

## Restoring a copy

{ui:restore.restore} opens the copy's plan in the dialog that opens files, in the same steps ([Opening a file](files#open)). With unsaved changes, it asks first ([Unsaved changes](files#unsaved)). It does nothing while a file or a copy opens, a save runs, the question on unsaved changes or the dialog [New plan](new-plan) shows, or the example opens.

- **The plan on screen** stays until the copy is accepted.
- **Gone:** when another tab holds the copy, or the copy is no longer the one the row showed, the dialog closes and the start screen's status line says so. When the copy can't be read, the dialog closes too, and the start screen's status line says that it didn't work. The copy stays in both cases.
- **Every way out** leaves the copy as it is, such as Cancel or Escape at any step, a refusal or an error.
- **Refused:** the dialog says that the copy is kept, then why ([Refused files](files#refusals)). Until the page reloads, its row then offers {ui:restore.export}.
- **Afterwards:** a restored copy with changes counts as changed, and a downloaded one without changes as unchanged until its first change. A change rewrites the copy. A plan restored without its broken parts leaves the copy as it was, and a change writes a copy of its own.

## Saving a copy as a file

{ui:restore.export} downloads the plan's text as `restlos-{name}.urlaub.json`. A copy without a plan's text downloads whole, as `restlos-{name}.json`. Without a usable name, the file's name starts with `restlos-copy`. The copy stays, and the start screen's status line says that it was downloaded. A copy that can't be written as text has no {ui:restore.export}.

## Discarding {#discard}

{ui:restore.discard} in a row and {ui:restore.discardAll} under the downloaded plans ask first in a dialog. Its buttons are {ui:dialog.cancel}, with the focus, and the button that discards. Neither is the primary button. Escape does what {ui:dialog.cancel} does. The text names the copy and its time, or the downloaded plans, and says that what is only in them is lost.

- **What is deleted:** the copies the question is about, as their rows showed them. A copy that a tab holds, or that changed meanwhile, stays. {ui:restore.discardAll} is about the downloads that showed when it was pressed.
- **While it runs,** the buttons are unavailable, and Escape does nothing.
- **Gone:** when all copies of the question are gone meanwhile, the dialog closes, and the start screen's status line says so. When the storage is lost, it says that it didn't work.
- **Afterwards:** the start screen's status line says how many copies were discarded. After {ui:restore.discardAll}, it adds how many are open or changed and stay, and how many couldn't be deleted.

## Turning the copies off {#off}

The checkbox {ui:restore.off} follows the lists, with any copy, while the copies are on. When a newer version of restlos stored the switch, the checkbox is left out, and the rows stay.

A press asks first, in a dialog with the question of the settings ([The question before turning off](settings#recovery)). Its title is {ui:settings.recoveryOff}. The text, the copies it counts, the wait after more copies were found and the alert are the same. The checkbox stays unticked.

The text says how many copies the browser has, that they are deleted and that no new ones are kept. It adds that changes only in them are lost for good, and that open plans and saved files stay as they are. It counts every copy of the browser, also those of other tabs, damaged ones and those of a newer version.

- **{ui:dialog.cancel}:** has the focus. It and Escape change nothing and close the question.
- **{ui:settings.recoveryOff.confirm}:** turns the copies off and deletes all of them, in one step. The start screen's status line then says so, and the start screen's heading takes the focus.
- **Neither button** is the primary button.
- **More copies by then:** nothing changes. The text counts them too, the dialog says so, and the focus stays on the button. A press counts again 1 second later. A key held from before counts only after its release.
- **A failure** changes nothing, and an alert takes the focus. A failure at the press itself, before the question shows, changes nothing, and the start screen's status line says so.
- **While it runs,** the buttons are unavailable, and Escape does nothing.
- **Another tab** that turns the copies off closes the question, and the start screen's status line says that the copies are turned off.
- **A newer version:** when a switch of a newer version is found meanwhile, the start screen's status line says that this version keeps no copies.
- **No copy left:** without any copy left, a press of the checkbox turns the copies off without the question. When another tab takes the last copy while the question shows, the question stays, and {ui:settings.recoveryOff.confirm} turns the copies off.
- **The storage lost:** the question closes.

{ui:settings.recoveryCopies} in {ui:settings.title} turns the copies on again ([Recovery copies](settings#recovery)).
