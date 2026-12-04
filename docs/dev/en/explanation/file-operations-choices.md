<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# File operations choices

restlos opens a plan file through the browser's file picker, its own Open dialog or a drop, and saves it through a File System Access handle where the browser has one, else as a download. Every picker opens inside the click or key press that asks for it. A save counts only once the page has written or downloaded the file. The facts are in [File operations](../reference/file-operations.md). The reasons for the Open dialog, the Open and Save buttons and catching every drop are in [UI principles](ui-principles.md#why).

## Why

- **Pickers and permission requests inside the click:** the browser opens a file picker or a save picker, and asks for write permission, only during a user action. After the first `await` the click may be over, so the app starts each of them synchronously, before it waits for anything ([Open](../reference/file-operations.md#open), [Save](../reference/file-operations.md#save), "Inside the click").
- **A picked file that can't be read is refused:** when `getFile` fails, the click is over. A second picker, or the file input in its place, might not open then, so the app says that the file can't be read instead.
- **The early write permission is only a try:** Open asks for it right after the picker, still inside the click, so that the first Save may write without a prompt. A refusal there costs nothing, because Save asks again inside its own click.
- **The drop's handle inside the event:** the browser empties the dropped items once the `drop` event is over, so `getAsFileSystemHandle` has to be called during it.
- **No prompt for a drop during the Open dialog:** with unsaved changes, the prompt came before the dialog opened. The user has already decided about the changes.
- **The Open dialog after the prompt's Save:** a save can last longer than the click's user activation. A picker opened without one fails without a word, so the app shows the Open dialog, and its "Datei wählen…" ("Choose file…") gets a click of its own.
- **A download counts as saved at once:** the page can't know whether the browser's own save dialog was cancelled. A download that waited for a confirmation would never count.
- **The handle stays after a download:** a file with a handle downloads only when the write permission was refused or writing through the handle failed. The next Save tries that file again, so the file keeps its handle and the handle's name.
- **No handle after "Open without these parts":** saving writes only the keys restlos knows, so writing over the opened file would lose the dropped parts for good. The save picker lets the user overwrite the file on purpose, or save next to it ([Loaded with a report](../reference/file-format.md#loaded-with-a-report)).
- **The file input is cleared after each pick:** a file input reports no change when the same file is picked again. Cleared, it opens the same file a second time.
- **The commit after the write:** the worker commits a save only when the page reports the file written. A save that is cancelled or fails leaves the changes marked as unsaved, so the marker never claims a save that didn't happen.

## Rejected alternatives

- **The picker straight after the prompt's Save:** it fails without a word when the save outlasted the click.
- **Writing through the handle after "Open without these parts":** the parts the app couldn't load would be gone from the file without a choice.
- **The file input after a failed `getFile`:** outside the click it might not open, and the user would see nothing happen.
- **A download counted only once confirmed:** the page has no way to learn of the confirmation.
