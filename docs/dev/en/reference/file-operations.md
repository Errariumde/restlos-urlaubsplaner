<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# File operations

How the app opens a plan file or a rule set that the user picks or drops, how it saves a plan, and how it closes one. The code is `openFile`, `save` and `close` in `src/ui/state/app.svelte.ts`, the open file and the steps of a save in `src/ui/state/file.ts`, the writing in `src/ui/files/writing.ts`, the open dialog `src/ui/files/OpenDialog.svelte`, the commands `fileCommands` in `src/ui/files/commands.svelte.ts` with the picker and the drop in `src/ui/files/picker.ts`, and the file input and the window's handlers in `src/ui/files/FileLayer.svelte`. What reading and checking report is under [Reading](file-format.md#reading). The reasons are in [File operations choices](../explanation/file-operations-choices.md).

## Open

A file comes in three ways: through the browser's file picker, which the start screen's "Datei öffnen" ("Open file") and the toolbar's "Öffnen" ("Open") open ([Start screen](start-screen.md), [Open button](controls.md#open-button)), through Ctrl+O and the app's [Open dialog](#open-dialog), whose button opens the picker, and by a [drop](#drop). A plan file opens for planning; a rule set offers a plan from it ([Rule sets](#rule-sets)). Within a [New run](#within-a-new-run) a plan file never opens.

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

A drop anywhere on the page goes to the app, apart from text dropped on an editable field. The browser never shows the dropped file in place of the app.

- **Always caught:** `dragenter`, `dragover` and `drop` are prevented on `window`, on both screens and during every dialog. The one exception is a drag without files (`dataTransfer.types` lacks `Files`) over an editable field: a text field, a text area or a `contenteditable` element. Its `dragenter`, `dragover` and `drop` are left to the browser, which puts the text into the field. A text field or text area that is disabled or read-only is not editable. A drop on a text node counts as a drop on its parent element. Files and links dropped anywhere else never navigate.
- **The overlay:** while a drag that carries files (`dataTransfer.types` has `Files`) is over the page and no modal dialog other than the [Open dialog](#open-dialog) is open, an overlay over the whole window says "Lass die Datei los, um sie zu öffnen" ("Drop the file to open it"). It is hidden from screen readers and lets the pointer through. It goes on the drop, on `dragend` and when the drag leaves the page.
- **One file:** only items of kind `file` count. Exactly one opens. Anything but exactly one file, such as several files or none (text dropped anywhere but an editable field), gives the message `notOneFile` ([Refusals](#refusals)).
- **Ignored drops:** a drop does nothing while a save runs, and while a modal dialog other than the Open dialog is open: during the open dialog of a file that opens, the [prompt](#unsaved-changes), a refusal or a bottom sheet. This holds for a drop of several files too, which gives no `notOneFile` then.
- **The handle:** in Chromium, `getAsFileSystemHandle` is called inside the drop event. Its promise stays with the plan as `app.file.handle`. A folder's handle, or none, gives no handle.

## Unsaved changes

With unsaved changes (`changed` in the plan state), Open, [New](#new) and [Close](#close) ask first.

- **When:** for the Open button before the picker; for Ctrl+O before the Open dialog; for a drop after the file is in hand; for New before the New dialog; for Close before the start screen. During the Open dialog, a drop opens at once, without the prompt.
- **The prompt:** a modal dialog with the title "Ungespeicherte Änderungen" ("Unsaved changes") and a text that says the changes are lost when another file opens, when a new plan is created, or when the plan closes (`prompt.unsaved.text`, a select on `open`, `close` or `new`). Its buttons are, in this order, Cancel, "Nicht speichern" ("Don't save") and "Speichern" ("Save", `prompt.save`), the primary button. Cancel takes the focus, so Enter keeps the changes.
- **"Nicht speichern"** closes the prompt, gives the focus back, and goes on inside its click: to the Open dialog, the picker, the dropped file, the New dialog, or the start screen. Before New it discards nothing until Create accepts the new plan ([New](#new)).
- **"Speichern"** closes the prompt, gives the focus back and runs [Save](#save) inside its click; in the example that is Save as own file. Only when the save succeeded does the command go on:
  - Open: the [Open dialog](#open-dialog);
  - Ctrl+O: the Open dialog;
  - a drop: the dropped file opens;
  - New: the New dialog;
  - Close: the start screen.

  After Open the Open dialog comes, not the picker. The dialog's "Datei wählen…" gets a click of its own. A cancel in the save picker or a failed save goes nowhere: the plan stays, with its changes.
- **Cancel and Escape** close the prompt. Nothing opens or closes, the changes stay, and the focus goes back.
- **While the prompt shows,** Ctrl+O and drops do nothing. While a file opens, no prompt comes and nothing else starts ([Opening](#opening), "One open at a time").

## New

New opens the [New dialog](new-plan.md#dialog) (`fileCommands.newPlan`), which sets up an empty plan, a plan from a rule set or the plan on screen's next period. Three buttons run it: "Neuer Plan" ("New plan") on the [start screen](start-screen.md#start-screen), and "Neuer Plan…" ("New plan…", `toolbar.newPlan`) in the [File menu](controls.md#file-menu) and in the [More menu](controls.md#more-menu).

- **Unsaved changes:** the [prompt](#unsaved-changes) comes first.
- **After "Nicht speichern" ("Don't save"):** nothing is discarded yet. The plan stays on screen behind the New dialog, with its changes. Only when Create accepts the new plan does the new plan replace it ([New plan, Create](new-plan.md#create)).
- **Cancel and Escape in the New dialog:** the plan on screen stays as it was, with its changes, and the next New asks again.
- **Waiting:** while a save runs, a file opens, the prompt shows or the New dialog is open, New does nothing.
- **The focus:** when the New dialog closes without a new plan, the focus goes back to the button that ran New: "Neuer Plan", or "Datei" ("File") or "Mehr" ("More") after a menu. After a successful Create the toolbar's heading takes it, from every one of these buttons: the new plan replaces the screen.
- **From a rule set:** "Aus Regelwerk…" on the [ways-in page](new-plan.md#ways-in-page) chooses a `.regeln.json` ([Within a New run](#within-a-new-run)), and so does Open of a rule set ([Rule sets](#rule-sets)). The new plan takes the rule set's contract, calendar sources, templates and theme, each rule, source and template with `origin` set to the rule set's `id`, and `ruleSet` names the rule set. The setup asks only for the personal parts ([New plan, From rule set](new-plan.md#from-rule-set)). Every new plan gets a new `id`.

- **For the next period:** "Plan für den nächsten Zeitraum" on the [ways-in page](new-plan.md#ways-in-page) shows while a plan other than the example is on screen. The new plan takes the plan's contract, calendar sources, templates, theme and `ruleSet`, and nothing of the plan itself: no leave, no manual changes and no notes, the allowance the user enters, and by default the period a year later. With the box "Urlaub aus diesem Plan im neuen Plan zeigen", it also gets the plan on screen as a calendar source of leave from another plan, so that the days the plan already books in the new period show, for example in January ([New plan, Next period](new-plan.md#next-period)). Every new plan gets a new `id`.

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
- **A plan created in the app** has no file until its first save, so its Save is Save as too.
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
- **Waiting:** while a save runs, a file opens, the prompt shows or the New dialog is open, Close does nothing.
- **The focus:** the start screen's heading takes it.

## Unsaved state

The window title and the toolbar show whether the plan has unsaved changes: `changed` in the plan state, which compares the plan with the file as opened or last saved ([Save](#save), "The handshake"). Every change makes the plan changed: its leave, and every edit of its terms (the contract's name, region, week, smallest leave unit, the period and the allowance) and of its calendar sources. Returning to the saved values, by undo or by editing a value back, makes it unchanged again, and so clears the marker.

- **The window title:** "restlos" on the start screen. On the main screen "{Name} – restlos", and "• {Name} – restlos" with unsaved changes (`app.title`, `src/ui/App.svelte`). Name is the file's name, `app.file.name`, with its extension. The example has no file until it is saved, so its Name is the contract name in the UI language. A plan created in the app has no file until its first save either; its Name is "Neuer Plan" ("New plan", `plan.newName`), so its title is "• Neuer Plan – restlos".
- **The status line:** beside the plan's title and period on the toolbar, a line in muted text (`plan.fileStatus` in `src/ui/screens/Toolbar.svelte`):

  | State | German | English |
  | --- | --- | --- |
  | unsaved changes | "Plan.rev2.urlaub.json – ungespeicherte Änderungen" | "Plan.rev2.urlaub.json – unsaved changes" |
  | saved through a handle in this page session | "Plan.rev2.urlaub.json – gespeichert um 14:32" | "Plan.rev2.urlaub.json – saved at 14:32" |
  | downloaded in this page session | "Plan.rev2.urlaub.json – heruntergeladen um 14:32" | "Plan.rev2.urlaub.json – downloaded at 14:32" |
  | created in the app and never saved | "Noch nicht gespeichert" | "Not saved yet" |
  | neither | "Plan.rev2.urlaub.json" | "Plan.rev2.urlaub.json" |

  The name is `app.file.name`. A plan never saved, while `app.file` is `undefined` and the plan is not the example, has no name in the line; the name Save as suggests shows only in the save picker or as the download's name. That plan counts as changed until its first save, but its state is "not saved yet". The time is the hour and minute of `app.file.saved.at`, in the UI language and the machine's time zone (`formatTime` in `src/ui/i18n/format.ts`). Unsaved changes after a save show "unsaved changes".
- **The heading:** the toolbar's heading is the contract name in the UI language, or "Urlaubsplan" ("Leave plan", `plan.untitled`) for any plan without one.
- **A new plan:** `app.isNew` in `src/ui/state/app.svelte.ts` is true from Create ([New plan, Create](new-plan.md#create)) until the plan's first successful save, a download included. Opening a file or the example, and Close, end it. While it is true, the [first-save note](#first-save-note) shows, and the hint line shows its resting text until its first leave change ([Calendar interaction, First steps](calendar-interaction.md#first-steps)).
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

## First-save note

While `app.isNew` is true ([Unsaved state](#unsaved-state)), a note under the toolbar says "Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei, damit er nicht verloren geht." ("This plan isn't saved yet. Save it as a file so it isn't lost.", `save.firstSaveNote`, `src/ui/files/FirstSaveNote.svelte`).

- **Its button:** "Speichern…" ("Save…", `save.firstSave`) runs [Save](#save) inside its click, which for a plan never saved is Save as: the save picker where the browser has it, else the download.
- **When it goes:** at the first successful save, and it doesn't come back for that plan. A cancelled save picker keeps it. It has no close button.
- **The focus:** after the save, Save takes it, or More on the compact toolbar.
- **With the download note:** the two never show together. While `app.isNew` is true the download note doesn't show, also after a download of an earlier plan; the first save of the new plan, through the save picker too, brings it back in the first-save note's place when there was a download in the page session and its note wasn't closed.
- **Not a live region:** it has the role `note`. The status line says the same, and the hint line names the save.
- **Its place:** [First-save note](screen-sizes.md#first-save-note) under Screen sizes.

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
- **Cancel:** stops the new worker at once, also while reading. The dialog closes, and the plan or the start screen before stays; within a [New run](#within-a-new-run) the ways-in page opens again. A late answer of the stopped worker changes nothing.
- **Escape:** Cancel while reading and checking.
- **An empty list:** a plan file whose list is empty opens without showing the list.
- **The built-in example** opens without the dialog. Its report and its hints are empty (`tests/examples/helpers.ts`).

## The list

- **Order:** Errors, then Warnings, then Infos; within each, in reading order, the report before the hints.
- **Groups:** each severity with entries shown has a heading with its count, such as "Fehler (1)" ("Errors (1)"), then a list. The count covers every entry, also those not sent.
- **An entry** shows the sentence of its code ([`entrySentence`](#sentences)), its subject in the UI language when it has one ("Betrifft: …", "About: …": the name with its ID in parentheses, such as "Heiligabend: nachmittags frei (christmas-eve)", then the date), and its path after "Stelle in der Datei:" ("Place in the file:"). The path is code, and it wraps anywhere. The Info `checkSkipped` has no path.
- **Cap:** the worker sends at most 500 entries after sorting (`MAX_LISTED` in `src/ui/worker/protocol.ts`), and the total. When the total is higher, the list ends with "{n} weitere Einträge werden nicht gezeigt." ("{n} more entries aren't shown.").
- **Scrolling:** a list taller than the dialog scrolls inside it. Its box is then a Tab stop, so keys scroll it ([Dialogs and popovers](controls.md#dialogs-and-popovers)).

| The file | Text after the list | Buttons | Escape |
| --- | --- | --- | --- |
| a plan with at least one Error | "Die Teile mit einem Fehler werden nicht geladen. Wenn du die Datei speicherst, fehlen sie darin." | Cancel, "Ohne diese Teile öffnen" ("Open without these parts") | Cancel |
| a plan without an Error | none | OK | OK |
| a rule set with at least one Error | the notice under [Rule sets](#rule-sets), with its sentence on Errors | Cancel, "Plan ohne diese Teile anlegen" ("Create a plan without these parts") | Cancel |
| a rule set without an Error | the notice under [Rule sets](#rule-sets) | Cancel, "Plan damit anlegen" ("Create a plan from it") | Cancel |

The focus goes to Cancel on a file with an Error, else to the primary button: OK or "Plan damit anlegen". "Ohne diese Teile öffnen" and OK on a plan open it. "Plan damit anlegen" and "Plan ohne diese Teile anlegen" open the New dialog on the rule set ([Rule sets](#rule-sets)). On a plan file within a New run, the focus goes to "Andere Datei wählen…" ([Within a New run](#within-a-new-run)).

## Refusals

A refused file opens nothing. The dialog says why in one sentence; for `invalidCore` it also lists every Error reading found, each with its own sentence, so the file can be fixed in one go.

- **One sentence per code:** every refusal has one sentence ([`refusalSentence`](#sentences)), `limitExceeded` one per `data.limit`. `notJson` names the line and column of the syntax error when the reader gives them. `newerSchema` says that a newer version of restlos made the file; `settingsNotSupported` that device settings can't be imported yet.
- **`invalidCore`:** the sentence, then every Error reading found, as entries of [the list](#the-list).
- **The page's own messages:** `notOneFile` (not exactly one file in a drop), `unreadable` (the browser couldn't read the file) and `failed` (the new worker died or answered with an error).
- **The button:** OK, and Escape is OK. A refusal leaves the screen as it was; within a [New run](#within-a-new-run) OK returns to the ways-in page.

## Rule sets

A rule set runs the same two steps and shows the same list, without "Open without these parts". After the list comes the notice "Diese Datei ist ein Regelwerk. Du kannst damit einen Plan anlegen. Regelwerke bearbeiten kann restlos noch nicht." (`open.ruleSet`). A rule set without entries shows the notice alone.

- **With an Error:** the notice starts with "Die Teile mit einem Fehler werden nicht übernommen." ("The parts with an Error aren't taken over.").
- **The buttons** and the focus are in [the list](#the-list)'s table: Cancel, and "Plan damit anlegen" ("Create a plan from it", `open.createPlan`) or, with an Error, "Plan ohne diese Teile anlegen" ("Create a plan without these parts", `open.createWithout`).
- **"Plan damit anlegen" and "Plan ohne diese Teile anlegen"** close the open dialog and open the [New dialog](new-plan.md#dialog) on the rule set's worker, which keeps the rule set and sends the setup data. The plan on screen stays until Create accepts the new plan. A New run ends here.
- **Cancel and Escape:** the new worker stops. On plain Open the dialog closes and the screen before stays; within a New run the ways-in page opens again.

### Within a New run

A New run starts with the New dialog's "Aus Regelwerk…" ("From rule set…", [Ways-in page](new-plan.md#ways-in-page)), which closes the dialog and opens the picker. It lasts through the picker and the open dialog, and it ends when the New dialog opens again or a plan from the rule set starts (`app.newRun`).

- **The returns:** a cancelled picker, Cancel and Escape in the open dialog, and a refusal's OK open the New dialog again on its ways-in page, without the prompt, with the focus on "Aus Regelwerk…".
- **A plan file never opens:** its worker stops after reading and checking, and the plan on screen stays as it was, with its changes. The dialog, still titled "{name} öffnen" ("Open {name}"), says "Diese Datei ist eine Plandatei, kein Regelwerk. Um sie zu öffnen, wähle „Datei öffnen“." ("This file is a plan file, not a rule set. To open it, choose “Open file”.", `open.notRuleSet`). The text names the open button of the screen behind the dialog: „Datei öffnen“ on the start screen, „Öffnen“ ("Open") on the main screen.
  - **"Zurück"** ("Back", `open.back`) returns to the ways-in page. Escape is Zurück.
  - **"Andere Datei wählen…"** ("Choose another file…", `open.pickAgain`), primary, takes the focus. It closes the dialog and opens the picker inside its click (`fileCommands.pickAgain`), and the run goes on: a cancel returns to the ways-in page, and the next file is again taken as a rule set. When the picker fails for another reason than a cancel and the file input that follows opens none, the run ends at the next Open or drop.

## Sentences

`src/ui/files/entries.ts` writes the sentences of the list and of the refusals in the UI language: `entrySentence` for an entry, `subjectText` for its subject, and `refusalSentence` for a refusal. The catalog keys are `open.entry.<code>`, `open.subject`, `open.subjectNamed` and `open.refused.<code>`.
