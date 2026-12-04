<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# File operations

How the app opens a plan file or a rule set that the user picks or drops, how it saves a plan, and how it closes one. The code is `openFile`, `save` and `close` in `src/ui/state/app.svelte.ts`, the open file and the steps of a save in `src/ui/state/file.ts`, the writing in `src/ui/files/writing.ts`, the open dialog `src/ui/files/OpenDialog.svelte`, the commands `fileCommands` in `src/ui/files/commands.svelte.ts` with the picker and the drop in `src/ui/files/picker.ts`, and the file input and the window's handlers in `src/ui/files/FileLayer.svelte`. What reading and checking report is under [Reading](file-format.md#reading). The reasons are in [File operations choices](../explanation/file-operations-choices.md).

## Open

A file comes in three ways: through the browser's file picker, which the start screen's "Datei öffnen" ("Open file") and the toolbar's "Öffnen" ("Open") open ([Start screen](start-screen.md), [Open button](controls.md#open-button)), through Ctrl+O and the app's [Open dialog](#open-dialog), whose button opens the picker, and by a [drop](#drop). A plan file opens for planning; a rule set opens nothing ([Rule sets](#rule-sets)).

- **One file per tab:** a tab holds one plan. Opening another file replaces it. Two files are open at once in two tabs.
- **The picker in Chromium:** where `showOpenFilePicker` is a function, the app calls it for one file, with the type `application/json` and the extension `.json`, described as "Plandateien und Regelwerke" ("Plan files and rule sets"). A cancel in the picker changes nothing. A picked file that can't be got from its handle (`getFile` fails) is refused with `unreadable` ([Refusals](#refusals)). Any other failure of the picker opens the file input instead.
- **The file input elsewhere:** a hidden `<input type="file">`, in the Firefox ESR and in WebKit. File System Access (`showOpenFilePicker`, `getAsFileSystemHandle`) is used only behind feature detection; the file input and the plain drop are the complete path.
- **Inside the click:** the picker opens synchronously inside the click that asks for it.
- **The handle:** a file opened through `showOpenFilePicker` keeps its handle with the plan, as `app.file.handle`. Right after the picker, still inside the click, Open asks for write permission (`requestPermission` with the mode `readwrite`) without waiting for the answer (`askEarly` in `src/ui/files/picker.ts`). A refusal or a failure of that request is ignored. Save asks again ([Save](#save), "Through the handle").

## Open dialog

- **Ctrl+O** opens it on the start screen and on the main screen, also while the focus is in a field. With a modal dialog open, Ctrl+O does nothing ([Keyboard shortcuts, File](keyboard-shortcuts.md#file)).
- **Content:** the title "Datei öffnen" ("Open a file"), the text "Wähle eine Plandatei oder ein Regelwerk, oder zieh die Datei auf dieses Fenster." ("Choose a plan file or a rule set, or drop it on this window."), and the buttons "Datei wählen…" ("Choose file…", primary) and Cancel. "Datei wählen…" takes the focus.
- **"Datei wählen…"** closes the dialog, gives the focus back to the element that had it when Ctrl+O was pressed, and then opens the picker ([Open](#open)) inside its click.
- **Cancel and Escape** close it. The focus goes back to the element that had it when Ctrl+O was pressed.
- **A drop** during the dialog closes it and opens the dropped file ([Drop](#drop)). The `<dialog>` element has the id `open-choose`, which tells it from the other modal dialogs.

## Drop

A drop anywhere on the page goes to the app. The browser never shows the dropped file in place of the app.

- **Always caught:** `dragenter`, `dragover` and `drop` are prevented on `window` at all times, on both screens and during every dialog.
- **The overlay:** while a drag that carries files (`dataTransfer.types` has `Files`) is over the page and no modal dialog other than the [Open dialog](#open-dialog) is open, an overlay over the whole window says "Lass die Datei los, um sie zu öffnen" ("Drop the file to open it"). It is hidden from screen readers and lets the pointer through. It goes on the drop, on `dragend` and when the drag leaves the page.
- **One file:** only items of kind `file` count. Exactly one opens. Anything but exactly one file, such as several files or none (dropped text), gives the message `notOneFile` ([Refusals](#refusals)).
- **Ignored drops:** a drop does nothing while a save runs, and while a modal dialog other than the Open dialog is open: during the open dialog of a file that opens, the [prompt](#unsaved-changes), a refusal or a bottom sheet. This holds for a drop of several files too, which gives no `notOneFile` then.
- **The handle:** in Chromium, `getAsFileSystemHandle` is called inside the drop event. Its promise stays with the plan as `app.file.handle`. A folder's handle, or none, gives no handle.

## Unsaved changes

With unsaved changes (`changed` in the plan state), Open and [Close](#close) ask first.

- **When:** for the Open button before the picker; for Ctrl+O before the Open dialog; for a drop after the file is in hand; for Close before the start screen. During the Open dialog, a drop opens at once, without the prompt.
- **The prompt:** a modal dialog with the title "Ungespeicherte Änderungen" ("Unsaved changes") and a text that says the changes are lost when another file opens, or when the plan closes (`prompt.unsaved.text`, a select on `open` or `close`). Its buttons are, in this order, Cancel, "Nicht speichern" ("Don't save") and "Speichern" ("Save", `prompt.save`), the primary button. Cancel takes the focus, so Enter keeps the changes.
- **"Nicht speichern"** closes the prompt, gives the focus back, and goes on inside its click: to the Open dialog, the picker, the dropped file, or the start screen.
- **"Speichern"** closes the prompt, gives the focus back and runs [Save](#save) inside its click; in the example that is Save as own file. Only when the save succeeded does the command go on:
  - Open: the [Open dialog](#open-dialog);
  - Ctrl+O: the Open dialog;
  - a drop: the dropped file opens;
  - Close: the start screen.

  After Open the Open dialog comes, not the picker. The dialog's "Datei wählen…" gets a click of its own. A cancel in the save picker or a failed save goes nowhere: the plan stays, with its changes.
- **Cancel and Escape** close the prompt. Nothing opens or closes, the changes stay, and the focus goes back.
- **While the prompt shows,** Ctrl+O and drops do nothing. While a file opens, no prompt comes and nothing else starts ([Opening](#opening), "One open at a time").

## Save

Save writes the plan into its file and keeps its `id`.

- **The revision:** Save raises `revision` by 1, at most to `Number.MAX_SAFE_INTEGER`. The revision inside the file decides; the name is only a hint.
- **Through the handle:** where the file has a File System Access handle, Save asks for write permission (`requestPermission` with the mode `readwrite`) and writes through `createWritable`. The name stays.
- **Without a handle:** where `showSaveFilePicker` is a function, Save asks where to save. The picker suggests the Save name `Base.revN.urlaub.json` ([Names](#names)) and names the type "Plandatei" ("Plan file"), `application/json` with `.json`. A file has no handle when it came from the file input, after [Open without these parts](#open-without-these-parts), and while a drop's handle is still a promise.
- **The download:** without the save picker, and after every failure other than the picker's cancel, the file downloads under the Save name. The failures are a refused permission, a failed write and a picker that fails. A download counts as saved at once. After a download the file keeps the handle it had, and its name stays the handle's name; the hint line names the download.
- **Cancel:** a cancel in the save picker saves nothing. The changes stay unsaved.
- **Inside the click:** the permission request and the save picker start synchronously inside the click, before the first `await`.
- **The handshake:** the engine worker writes the file (`save`) and answers with its text, its revision, its `id` and a token, without committing. Once the page has written or downloaded the text, it sends `saved` with the token. The worker then commits: the written leave becomes the baseline of `changed`. A save that is cancelled or fails commits nothing. So does a save whose worker dies or is stopped because another file was accepted.
- **Input waits:** from the click until the worker has committed, the calendar ignores input, as while a change is on its way (`applying`). A second save and every open do nothing meanwhile.
- **A drop's handle** is a promise. When it resolves, the handle replaces the promise in `app.file`.
- **The example:** Save in the example is [Save as](#save-as).
- **The hint line:** after a save, the hint line names the saved file, and says whether it was downloaded; the texts are under [Hint line](screen-sizes.md#hint-line). `app.file.saved` holds the time of the save and whether it was a download. `app.downloads` counts the downloads of the page session.

## Save as

Save as writes the plan as a new file: a new `id` from `crypto.randomUUID()` and revision 1. The file it was opened from stays as it was.

- **The save picker:** where `showSaveFilePicker` is a function, Save as asks where to save, with the suggestion `ContractName_Year.urlaub.json` ([Names](#names)): the contract name in the UI language, and the year of the period's first month. It never writes through the file's handle.
- **The download:** without the save picker, and after every failure other than the picker's cancel, the file downloads under the suggestion. After a download the file has no handle.
- **The example:** after Save as, the plan is an own file and no longer the example.
- Cancel, the handshake, waiting input and the hint line are as for [Save](#save).

## Close

"Datei schließen" ("Close file", `toolbar.close`) in the [File menu](controls.md#file-menu), and in the More menu on the compact toolbar, closes the plan on screen and shows the [start screen](start-screen.md#start-screen).

- **Unsaved changes:** the [prompt](#unsaved-changes) comes first.
- **What goes:** the engine worker of the plan stops. The plan, its file with name and handle, the hint, the status of the hint line, the selection and the engine error are cleared (`app.close`).
- **Waiting:** while a save runs, a file opens or the prompt shows, Close does nothing.
- **The focus:** the start screen's heading takes it.

## Unsaved state

The window title and the toolbar show whether the plan has unsaved changes: `changed` in the plan state, which compares the leave with the leave of the last save ([Save](#save), "The handshake"). Undo back to the saved leave therefore clears the marker.

- **The window title:** "restlos" on the start screen. On the main screen "{Name} – restlos", and "• {Name} – restlos" with unsaved changes (`app.title`, `src/ui/App.svelte`). Name is the file's name, `app.file.name`, with its extension. The example has no file until it is saved, so its Name is the contract name in the UI language.
- **The status line:** beside the plan's title and period on the toolbar, a line in muted text (`plan.fileStatus` in `src/ui/screens/Toolbar.svelte`):

  | State | German | English |
  | --- | --- | --- |
  | unsaved changes | "Plan.rev2.urlaub.json – ungespeicherte Änderungen" | "Plan.rev2.urlaub.json – unsaved changes" |
  | saved through a handle in this page session | "Plan.rev2.urlaub.json – gespeichert um 14:32" | "Plan.rev2.urlaub.json – saved at 14:32" |
  | downloaded in this page session | "Plan.rev2.urlaub.json – heruntergeladen um 14:32" | "Plan.rev2.urlaub.json – downloaded at 14:32" |
  | neither | "Plan.rev2.urlaub.json" | "Plan.rev2.urlaub.json" |

  The name is `app.file.name`. The time is the hour and minute of `app.file.saved.at`, in the UI language and the machine's time zone (`formatTime` in `src/ui/i18n/format.ts`). Unsaved changes after a save show "unsaved changes".
- **Plain text:** the status line is neither a button nor a live region. Save is next to it, and the [hint line](screen-sizes.md#hint-line) announces each save ([Save](#save), "The hint line").
- **The example** shows its note "Beispiel – Änderungen werden nicht gespeichert" ("Example – changes are not saved") and no status line. After Save as own file it is an own file: the note goes and the status line shows.
- **Closing the tab:** only while there are unsaved changes, a `beforeunload` listener on `window` calls `preventDefault()`, so the browser asks before the tab closes or reloads. The browser's dialog has no text of the app, and browsers show it only after the user has interacted with the page ([beforeunload](https://docs.w3cub.com/dom/window/beforeunload_event)).

## Download note

After the first download of a page session ([Save](#save), "The download"), a note under the toolbar says that the file is in the downloads folder, and that Firefox can ask where to save, so the old file can be overwritten, once its setting `Always ask you where to save files` (German Firefox: `Immer nachfragen, wo Dateien gespeichert werden sollen`) is on (`save.downloadNote`, `src/ui/files/DownloadNote.svelte`). The reason is under [Delivery format](../explanation/delivery-format.md#why).

- **Only downloads:** it shows once `app.downloads` is above 0. A save through a File System Access handle shows no note; a download after a failed write in Chromium shows it.
- **The close button:** an icon button "Hinweis schließen" ("Close note"). After it, the note doesn't come back in this page session: not after the next download, Close or another file (`app.downloadNoteClosed`). Until then it stays.
- **The focus:** after the close, Save takes it, or More on the compact toolbar.
- **Not a live region:** it has the role `note`. The [hint line](screen-sizes.md#hint-line) has already named the download.
- **Its place:** [Download note](screen-sizes.md#download-note) under Screen sizes.

## Open without these parts

After "Ohne diese Teile öffnen" ("Open without these parts", [The list](#the-list)), the file keeps no handle, so its first Save asks where to save. The save picker can overwrite the opened file. The plan counts as changed from the open until its first save.

## Names

`src/ui/files/names.ts` writes the names of saved files. Every name passes through `safeBase` before the browser sees it.

- **`safeBase`:**
  1. Converts the text to NFC.
  2. Keeps letters, marks, decimal digits, space, `-`, `_`, `.`, `(` and `)`; every other code point becomes `-`. Only U+0020 counts as a space.
  3. Collapses each run of spaces to one space and each run of `-` to one `-`.
  4. Cuts leading and trailing dots, spaces and `-`.
  5. Cuts to 100 code points and to 200 UTF-8 bytes, at whole code points, then cuts the edges again.
  6. Replaces an empty result with `restlos`.
  7. Appends `_` to the part before the first dot when it is a Windows device name (`CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9`, `LPT1` to `LPT9`, in any case).
- **`baseName`:** takes a file's name and removes, in this order, a final `.json`, a copy suffix such as `(1)` or ` (2)` at the end, a final `.urlaub` or `.regeln` and a final `.rev` with digits, all in any case. It then applies `safeBase`.
- **`saveName`:** `Base.revN.urlaub.json`, with `Base` from `baseName` of the file's name and N the revision.
- **`saveAsName`:** `ContractName_Year.urlaub.json`, with the contract name through `safeBase`. Without a contract name, or when nothing usable is left of it, the base is `restlos`.

## Opening

Opening has two steps, reading and checking, both in a fresh engine worker. The open dialog shows a progress bar from the start. After both steps, the dialog shows the report of reading and the hints of checking in one list ([The list](#the-list)).

- **Picking:** the file input accepts `.json` and `application/json`. The app reads a file's kind from its `kind` key, never from its name. The input opens the first picked file and is then cleared. The same file can then be picked again.
- **Size:** a file with a `size` over 10 MB plus a byte-order mark is refused with `tooLarge` before it is read (`tooLargeToRead` in `src/ui/files/opening.ts`). A file within it is read, and the reader checks the UTF-8 length of its text again ([Limits](file-format.md#limits)).
- **A fresh worker:** every open starts its own engine worker ([Worker](architecture.md#worker)). The plan before stays on screen behind the dialog until the user accepts the new file, and stays after Cancel. Accepting stops the worker of the plan before.
- **One open at a time:** while a file opens or its dialog shows, a further open starts nothing.
- **The dialog:** a [dialog](controls.md#dialogs-and-popovers) that opens at once. Its title is "{name} öffnen" ("Open {name}"), the file's name.
- **Reading:** an indeterminate progress bar named "Fortschritt beim Öffnen" ("Progress of opening"), the text "Die Datei wird gelesen …" ("Reading the file…") and the button Cancel.
- **Checking:** the bar's value is the number of rules and match entries checked, its maximum their number (`checkCount`). The text says "Prüfe Tagesregel n von N …" ("Checking rule n of N…"), with n one more than the steps done, at most N. The buttons are Skip and Cancel. Skip adds the Info `checkSkipped` and drops every hint.
- **Cancel:** stops the new worker at once, also while reading. The dialog closes, and the plan or the start screen before stays. A late answer of the stopped worker changes nothing.
- **Escape:** Cancel while reading and checking.
- **An empty list:** a plan file whose list is empty opens without showing the list.
- **The built-in example** opens without the dialog. Its report and its hints are empty (`tests/examples/helpers.ts`).

## The list

- **Order:** Errors, then Warnings, then Infos; within each, in reading order, the report before the hints.
- **Groups:** each severity with entries shown has a heading with its count, such as "Fehler (1)" ("Errors (1)"), then a list. The count covers every entry, also those not sent.
- **An entry** shows the sentence of its code ([`entrySentence`](#sentences)), its subject in the UI language when it has one ("Betrifft: …", "About: …"), and its path after "Stelle in der Datei:" ("Place in the file:"). The path is code, and it wraps anywhere. The Info `checkSkipped` has no path.
- **Cap:** the worker sends at most 500 entries after sorting (`MAX_LISTED` in `src/ui/worker/protocol.ts`), and the total. When the total is higher, the list ends with "{n} weitere Einträge werden nicht gezeigt." ("{n} more entries aren't shown.").
- **Scrolling:** a list taller than the dialog scrolls inside it. Its box is then a Tab stop, so keys scroll it ([Dialogs and popovers](controls.md#dialogs-and-popovers)).

| The file | Text after the list | Buttons | Escape |
| --- | --- | --- | --- |
| a plan with at least one Error | "Die Teile mit einem Fehler werden nicht geladen. Wenn du die Datei speicherst, fehlen sie darin." | Cancel, "Ohne diese Teile öffnen" ("Open without these parts") | Cancel |
| a plan without an Error | none | OK | OK |
| a rule set | the notice under [Rule sets](#rule-sets) | OK | OK |

The first button takes the focus. "Ohne diese Teile öffnen" and OK on a plan open it; OK on a rule set closes the dialog.

## Refusals

A refused file opens nothing. The dialog says why in one sentence; for `invalidCore` it also lists every Error reading found, each with its own sentence, so the file can be fixed in one go.

- **One sentence per code:** every refusal has one sentence ([`refusalSentence`](#sentences)), `limitExceeded` one per `data.limit`. `notJson` names the line and column of the syntax error when the reader gives them. `newerSchema` says that a newer version of restlos made the file; `settingsNotSupported` that device settings can't be imported yet.
- **`invalidCore`:** the sentence, then every Error reading found, as entries of [the list](#the-list).
- **The page's own messages:** `notOneFile` (not exactly one file in a drop), `unreadable` (the browser couldn't read the file) and `failed` (the new worker died or answered with an error).
- **The button:** OK, and Escape is OK. A refusal leaves the screen as it was.

## Rule sets

A rule set runs the same two steps and shows the same list, without "Open without these parts". After the list comes the notice "Diese Datei ist ein Regelwerk. restlos kann mit einem Regelwerk noch nicht planen und es noch nicht bearbeiten." ("This file is a rule set. restlos can't plan with a rule set or edit one yet."). A rule set without entries shows the notice alone. OK closes the dialog. Nothing opens: the new worker stops, and the screen before stays.

## Sentences

`src/ui/files/entries.ts` writes the sentences of the list and of the refusals in the UI language: `entrySentence` for an entry, `subjectText` for its subject, and `refusalSentence` for a refusal. The catalog keys are `open.entry.<code>`, `open.subject` and `open.refused.<code>`.
