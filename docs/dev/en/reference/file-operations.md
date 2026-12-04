<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# File operations

How the app opens a plan file or a rule set that the user picks or drops, how it saves a plan or a rule set on screen, and how it closes one. The code is `openFile`, `editRuleSet`, `save`, `saveRuleSet` and `close` in `src/ui/state/app.svelte.ts`, the open file and the steps of a save in `src/ui/state/file.ts`, the writing in `src/ui/files/writing.ts`, the open dialog `src/ui/files/OpenDialog.svelte`, the commands `fileCommands` in `src/ui/files/commands.svelte.ts` with the picker and the drop in `src/ui/files/picker.ts`, and the file input and the window's handlers in `src/ui/files/FileLayer.svelte`. What reading and checking report is under [Reading](file-format.md#reading). The reasons are in [File operations choices](../explanation/file-operations-choices.md).

## Open

A file comes in three ways: through the browser's file picker, which the start screen's "Datei öffnen" ("Open file") and the toolbar's "Öffnen" ("Open") open ([Start screen](start-screen.md), [Open button](controls.md#open-button)), through Ctrl+O and the app's [Open dialog](#open-dialog), whose button opens the picker, and by a [drop](#drop). A plan file opens for planning; a rule set offers a plan from it and editing it ([Rule sets](#rule-sets)). Within a [New run](#within-a-new-run) a plan file never opens.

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
- **Help:** the dialog has the help target `files` at the anchor `choose` ([Help, Entry points](help.md#entry-points)). Its "?" sits at the end of the title row; the buttons stay "Datei wählen…" and Cancel.

## Drop

Once the app shows, a drop anywhere on the page goes to the app, apart from text dropped on an editable field. The browser then never shows the dropped file in place of the app.

- **Always caught:** `dragenter`, `dragover` and `drop` are prevented on `window` once the app shows ([What is stored where](files.md#what-is-stored-where) says what happens in the moment before), on both screens and during every dialog. The one exception is a drag without files (`dataTransfer.types` lacks `Files`) over an editable field: a text field, a text area or a `contenteditable` element. Its `dragenter`, `dragover` and `drop` are left to the browser, which puts the text into the field. A text field or text area that is disabled or read-only is not editable. A drop on a text node counts as a drop on its parent element. Files and links dropped anywhere else once the app shows never navigate.
- **The overlay:** while a drag that carries files (`dataTransfer.types` has `Files`) is over the page and no modal dialog other than the [Open dialog](#open-dialog) is open, an overlay over the whole window says "Lass die Datei los, um sie zu öffnen" ("Drop the file to open it"). It is hidden from screen readers and lets the pointer through. It goes on the drop, on `dragend` and when the drag leaves the page.
- **One file:** only items of kind `file` count. Exactly one opens. Anything but exactly one file, such as several files or none (text dropped anywhere but an editable field), gives the message `notOneFile` ([Refusals](#refusals)).
- **Ignored drops:** a drop does nothing while a save runs, and while a modal dialog other than the Open dialog is open: during the open dialog of a file that opens, the [prompt](#unsaved-changes), a refusal or a bottom sheet. This holds for a drop of several files too, which gives no `notOneFile` then.
- **The handle:** in Chromium, `getAsFileSystemHandle` is called inside the drop event. Its promise stays with the plan as `app.file.handle`. A folder's handle, or none, gives no handle.

## Unsaved changes

With unsaved changes (`changed` in the plan state), Open, [New](#new) and [Close](#close) ask first.

- **When:** for the Open button before the picker; for Ctrl+O before the Open dialog; for a drop after the file is in hand; for New before the New dialog; for Close before the start screen. During the Open dialog, a drop opens at once, without the prompt.
- **The prompt:** a modal dialog with the title "Ungespeicherte Änderungen" ("Unsaved changes") and a text that says the changes are lost when another file opens, when a new plan is created, or when the plan closes (`prompt.unsaved.text`, a select on `open`, `close` or `new`). For a [rule set on screen](#editing-a-rule-set) the text starts "Dieses Regelwerk hat ungespeicherte Änderungen." ("This rule set has unsaved changes.", the select `kind` on `ruleSet`), and so does the note of the New dialog's [ways-in page](new-plan.md#ways-in-page) (`new.unsaved.text`). Its buttons are, in this order, Cancel, "Nicht speichern" ("Don't save") and "Speichern" ("Save", `prompt.save`), the primary button. Cancel takes the focus, so Enter keeps the changes.
- **A restored plan** has a text of its own until its first save: the copy stays as it was restored, is on the start screen again, and later changes are lost (`prompt.restored.text`, with the same select). It shows when "Nicht speichern" puts the copy back ([Restoring a copy](#restoring-a-copy)).
- **"Nicht speichern"** closes the prompt, gives the focus back, and goes on inside its click: to the Open dialog, the picker, the dropped file, the New dialog, or the start screen. Before New it discards nothing until Create accepts the new plan ([New](#new)). What becomes of the plan's recovery copy is decided then too: it is deleted, replaced by the downloaded text or, for a restored plan, put back ([Recovery copies](#recovery-copies), [Restoring a copy](#restoring-a-copy)).
- **"Speichern"** closes the prompt, gives the focus back and runs [Save](#save) inside its click; in the example that is Save as own file. Only when the save succeeded does the command go on:
  - Open: the [Open dialog](#open-dialog);
  - Ctrl+O: the Open dialog;
  - a drop: the dropped file opens;
  - New: the New dialog;
  - Close: the start screen.

  After Open the Open dialog comes, not the picker. The dialog's "Datei wählen…" gets a click of its own. A cancel in the save picker or a failed save goes nowhere: the plan stays, with its changes.
- **Cancel and Escape** close the prompt. Nothing opens or closes, the changes stay, and the focus goes back.
- **While the prompt shows,** Ctrl+O and drops do nothing. While a file opens, no prompt comes and nothing else starts ([Opening](#opening), "One open at a time").
- **Help:** the prompt has the help target `files` at the anchor `unsaved` ([Help, Entry points](help.md#entry-points)). Its "?" sits at the end of the title row; the buttons stay Cancel, "Nicht speichern" and "Speichern".

## New

New opens the [New dialog](new-plan.md#dialog) (`fileCommands.newPlan`), which sets up an empty plan, a plan from a rule set or the plan on screen's next period. Three buttons run it: "Neuer Plan" ("New plan") on the [start screen](start-screen.md#start-screen), and "Neuer Plan…" ("New plan…", `toolbar.newPlan`) in the [File menu](controls.md#file-menu) and in the [More menu](controls.md#more-menu).

- **Unsaved changes:** the [prompt](#unsaved-changes) comes first.
- **After "Nicht speichern" ("Don't save"):** nothing is discarded yet. The plan stays on screen behind the New dialog, with its changes. Only when Create accepts the new plan does the new plan replace it ([New plan, Create](new-plan.md#create)).
- **Cancel and Escape in the New dialog:** the plan on screen stays as it was, with its changes, and the next New asks again.
- **Waiting:** while a save runs, a file opens, the prompt shows or the New dialog is open, New does nothing.
- **The focus:** when the New dialog closes without a new plan, the focus goes back to the button that ran New: "Neuer Plan", or "Datei" ("File") or "Mehr" ("More") after a menu. After a successful Create the toolbar's heading takes it, from every one of these buttons: the new plan replaces the screen.
- **From a rule set:** "Aus Regelwerk-Datei…" on the [ways-in page](new-plan.md#ways-in-page) chooses a `.regeln.json` ([Within a New run](#within-a-new-run)), and so does Open of a rule set ([Rule sets](#rule-sets)). "Regelwerk von restlos" on the same page is the third way: it chooses one of the rule sets the page carries ([New plan, Rule sets from restlos](new-plan.md#rule-sets-from-restlos)). The new plan takes the rule set's contract, calendar sources, templates and theme, each rule, source and template with `origin` set to the rule set's `id`, and `ruleSet` names the rule set. The setup asks only for the personal parts ([New plan, From rule set](new-plan.md#from-rule-set)). Every new plan gets a new `id`.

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
- **A plan created in the app** has no file until its first save, so its Save is Save as too, with a new `id`. So has a [restored](#restoring-a-copy) plan that was never saved.
- **A rule set on screen:** Save keeps its `id` and raises its revision as for a plan. The save picker suggests `Base.revN.regeln.json` ([Names](#names)) and names the type "Regelwerk" ("Rule set", `ruleSet.pickerType`); the download takes that name too. After Save the hint line says "Als Revision {n} gespeichert." ("Saved as revision {n}."), or after a download "Revision {n} heruntergeladen als {name}." ("Downloaded revision {n} as {name}."). No [recovery copy](#recovery-copies) and no [revision record](files.md#revision-record) is written ([Editing a rule set](#editing-a-rule-set)).
- **The hint line:** after a save, the hint line names the saved file, and says whether it was downloaded; the texts are under [Hint line](screen-sizes.md#hint-line). `app.file.saved` holds the time of the save and whether it was a download. `app.downloads` counts the downloads of the page session.

## Save as

Save as writes the plan as a new file: a new `id` from `crypto.randomUUID()` and revision 1. The file it was opened from stays as it was.

- **The save picker:** where `showSaveFilePicker` is a function, Save as asks where to save, with the suggestion `ContractName_Year.urlaub.json` ([Names](#names)): the contract name in the UI language, and the year of the period's first month. It never writes through the file's handle.
- **The download:** without the save picker, and after every failure other than the picker's cancel, the file downloads under the suggestion. After a download the file has no handle.
- **The example:** after Save as, the plan is an own file and no longer the example.
- **A rule set on screen:** Save as writes it as a new rule set, with a new `id` and revision 1. The save picker suggests `ContractName.regeln.json` (`ruleSetName`, [Names](#names)) with the type "Regelwerk"; the hint line names the file as for a plan.
- Cancel, the handshake, waiting input and the hint line are as for [Save](#save).

## Save as rule set

Save as rule set writes the plan on screen as a new rule set file (`app.saveRuleSet` with a `RuleSetChoice`); what the rule set takes from the plan is in [Rule sets, Save as rule set](rule-sets.md#save-as-rule-set). The worker writes it with a new `id` and `revision` 1 (`ruleSetText`).

- **The plan stays as it is:** it adds no undo step, and it changes neither `app.file` with its name and handle, nor the unsaved state, nor the [revision record](#revision-notes). The worker commits nothing.
- **The save picker:** where `showSaveFilePicker` is a function, it asks where to save, with the suggestion `ContractName.regeln.json` ([Names](#names)), the contract name in the UI language, and the type "Regelwerk" ("Rule set", `ruleSet.pickerType`), `application/json` with `.json`. It never writes through the plan file's handle. The picker starts synchronously inside the click, before the first `await`, while the worker writes the text.
- **The download:** without the save picker, and after every failure other than the picker's cancel, the file downloads under the suggestion. It counts in `app.downloads`, so the [download note](#download-note) shows after it as after a plan's download.
- **Saving:** while the picker and the write run, `app.saving` is true, as for [Save](#save), so no Open, New or Close starts.
- **Cancel:** a cancel in the save picker writes nothing.
- **Waiting:** while a save runs, and when the worker died, it does nothing.
- **The hint line:** it names the written file, and says whether it was downloaded ([Hint line](screen-sizes.md#hint-line)).

## Close

"Datei schließen" ("Close file", `toolbar.close`) in the [File menu](controls.md#file-menu), and in the More menu on the compact toolbar, closes the plan on screen and shows the [start screen](start-screen.md#start-screen).

- **Unsaved changes:** the [prompt](#unsaved-changes) comes first.
- **What goes:** the engine worker of the plan stops, once its [recovery copy](#recovery-copies) holds its last change. The plan, its file with name and handle, the hint, the status of the hint line, the selection and the engine error are cleared (`app.close`).
- **Waiting:** while a save runs, a file opens, the prompt shows or the New dialog is open, Close does nothing.
- **The focus:** the start screen's heading takes it.

## Unsaved state

The window title and the toolbar show whether the plan has unsaved changes: `changed` in the plan state, which compares the plan with the file as opened or last saved ([Save](#save), "The handshake"). Every change makes the plan changed: its leave, and every edit of its terms (the contract's name, region, week, smallest leave unit, the period and the allowance) and of its calendar sources. Returning to the saved values, by undo or by editing a value back, makes it unchanged again, and so clears the marker.

- **The window title:** "restlos" on the start screen. On the main screen "{Name} – restlos", and "• {Name} – restlos" with unsaved changes (`app.title`, `src/ui/App.svelte`). Name is the file's name, `app.file.name`, with its extension. The example has no file until it is saved, so its Name is the contract name in the UI language. A plan created in the app has no file until its first save either; its Name is "Neuer Plan" ("New plan", `plan.newName`), so its title is "• Neuer Plan – restlos". A plan [restored from its copy](#restoring-a-copy) has the copy's name, without a revision or an extension, until its first save: "• Plan – restlos". One that was never saved has no file, as `isNew` under [Restoring a copy](#restoring-a-copy) says, so its Name is "Neuer Plan", as for a plan created in the app. A rule set on screen has "{Name} (Regelwerk) – restlos" ("{Name} (rule set) – restlos", `app.titleRuleSet`), with its file's name ([Rule sets, On the page](rule-sets.md#on-the-page)).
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
- **A new plan:** `app.isNew` in `src/ui/state/app.svelte.ts` is true from Create ([New plan, Create](new-plan.md#create)) until the plan's first successful save, a download included. It is also true for a [restored](#restoring-a-copy) plan that was never saved. Opening a file or the example, and Close, end it. While it is true, the [first-save note](#first-save-note) shows, and the hint line shows its resting text until its first leave change ([Calendar interaction, First steps](calendar-interaction.md#first-steps)).
- **Plain text:** the status line is neither a button nor a live region. Save is next to it, and the [hint line](screen-sizes.md#hint-line) announces each save ([Save](#save), "The hint line").
- **The example** shows its note "Beispiel – Änderungen werden nicht gespeichert" ("Example – changes are not saved") and no status line. After Save as own file it is an own file: the note goes and the status line shows.
- **Closing the tab:** only while there are unsaved changes, a `beforeunload` listener on `window` calls `preventDefault()`, so the browser asks before the tab closes or reloads. The browser's dialog has no text of the app, and browsers show it only after the user has interacted with the page ([beforeunload](https://docs.w3cub.com/dom/window/beforeunload_event)). The plan's [recovery copy](#recovery-copies) stays when the tab closes.

## Downloads

`download` in `src/ui/files/writing.ts` takes the text, the name and the type of the file. A plan file, a rule set, the file of a [recovery copy](#recovery-copies) and a settings file have the type `application/json`. A [calendar file](calendar-file.md#names) has `text/calendar;charset=utf-8`.

## Download note

After the first download of a page session ([Save](#save), "The download"), a note under the toolbar says that the file is in the downloads folder, and that Firefox can ask where to save, so the old file can be overwritten, once its setting `Ask where to save files before downloading` (German Firefox: `Jedes Mal nachfragen, wo eine Datei gespeichert werden soll`) is on (`save.downloadNote`, `src/ui/files/DownloadNote.svelte`). Firefox 153 ESR and Firefox 161 name the setting so. The way to it, which the help's how-to `firefox-saving` follows: the application menu button `Open application menu` (German Firefox: `Anwendungsmenü öffnen`), `Settings` (`Einstellungen`), the category `Downloads` in the settings' sidebar (`Downloads`), the section `Save files to` (`Alle Dateien in folgendem Ordner abspeichern:`), and the checkbox. The redesigned settings of these versions show no category `General`. This was read on 29 November 2026 in Firefox 153.5.1esr, in its English strings and its rendered settings page, with Mozilla's German language pack for the German strings, and in the release branch of Firefox 161, which has the same strings and turns the redesigned settings on and locks them. Older versions such as Firefox 115 ESR have an older label for the setting and its place under General, Files and Applications, Downloads. The reason is under [Delivery format](../explanation/delivery-format.md#why).

- **Only downloads:** it shows once `app.downloads` is above 0. A save through a File System Access handle shows no note; a download after a failed write in Chromium shows it.
- **The close button:** an icon button "Hinweis schließen" ("Close note", `note.close`). After it, the note doesn't come back in this page session: not after the next download, Close or another file (`app.downloadNoteClosed`). Until then it stays.
- **The focus:** after the close, Save takes it, or More on the compact toolbar.
- **Not a live region:** it has the role `note`. The [hint line](screen-sizes.md#hint-line) has already named the download.
- **With another note:** it waits while a [revision note](#revision-notes) or the [other-tab note](#other-tab-note) shows, and shows after it.
- **Its place:** [Download note](screen-sizes.md#download-note) under Screen sizes.
- **"Mehr dazu":** a [More about this button](controls.md#more-about-this-button) between the text and the close button, with the subject `save.downloadNoteSubject` ("In Firefox die alte Datei überschreiben", "Overwrite the old file in Firefox"), opens the help at the how-to `firefox-saving` over the main screen. When the help closes, the focus is on the button again, and the note stays until its close button.
- **A cancelled save dialog:** the app doesn't learn whether the browser saved a download. When the browser asks where to save and the user cancels, no file is written, and the plan counts as saved all the same ([Save](#save), "The download").

## First-save note

While `app.isNew` is true ([Unsaved state](#unsaved-state)), a note under the toolbar asks for the first save (`save.firstSaveNote`, `src/ui/files/FirstSaveNote.svelte`).

- **Its text with copies:** "Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei; der Browser behält nur eine Kopie, die er jederzeit löschen kann." ("This plan isn't saved yet. Save it as a file; the browser keeps only a copy, which it can delete at any time."). It shows while the storage is open, the switch is on and the last write of a [recovery copy](#recovery-copies) didn't fail (`recovery.keepsCopies`).
- **Its text without them:** "Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei, damit er nicht verloren geht." ("This plan isn't saved yet. Save it as a file so it isn't lost.").

- **Its button:** "Speichern…" ("Save…", `save.firstSave`) runs [Save](#save) inside its click, which for a plan never saved is Save as: the save picker where the browser has it, else the download.
- **When it goes:** at the first successful save, and it doesn't come back for that plan. A cancelled save picker keeps it. It has no close button.
- **The focus:** after the save, Save takes it, or More on the compact toolbar.
- **With the download note:** the two never show together. While `app.isNew` is true the download note doesn't show, also after a download of an earlier plan; the first save of the new plan, through the save picker too, brings it back in the first-save note's place when there was a download in the page session and its note wasn't closed.
- **Not a live region:** it has the role `note`. The status line says the same, and the hint line names the save.
- **With a revision or other-tab note:** a plan never saved has no revision note. A [restored](#restoring-a-copy) one whose plan another tab shows has the other-tab note first.
- **Its place:** [First-save note](screen-sizes.md#first-save-note) under Screen sizes.
- **"Mehr dazu":** a [More about this button](controls.md#more-about-this-button) between the text and "Speichern…", with the subject `save.firstSaveSubject` ("Erstes Speichern", "The first save"), opens the help at `files#first-save` over the main screen. When the help closes, the focus is on the button again.

## Revision notes

A note under the toolbar says when the plan isn't the highest revision this device has seen, or is another version of it. It compares the plan with the [revision record](files.md#revision-record) of its `id` as it stood before the open or the save. It never blocks: the plan opens and saves as without it. The comparison is `openedNote`, `restoredNote` and `savedNote` in `src/ui/files/revisions.ts`, the words are `revisionText` in `src/ui/files/revision-text.ts`, the note is `src/ui/files/RevisionNote.svelte`. The reasons are in [File operations choices](../explanation/file-operations-choices.md#why).

| Note | When | Catalog key |
| --- | --- | --- |
| older | an opened file's revision is lower than the record's | `revision.older` |
| other | an opened file has the record's revision and another fingerprint | `revision.other` |
| restored, older | the base of a [restored copy](#restoring-a-copy) has a lower revision than the record's | `revision.restored`, kind `older` |
| restored, other | the base of a restored copy has the record's revision and another fingerprint | `revision.restored`, kind `other` |
| clash | after a save, the record has the saved revision or a higher one, with another fingerprint | `revision.clash` |

Each text names the plan's revision, the record's date as a long date, and whether the record's revision was saved, downloaded or opened. The older, the restored older and the clash note name the record's revision too. Each ends with "Speichern unter" ("Save as"), which gives the plan a new `id`. The older note in German: "In dieser Datei steht Revision 2. Am Dienstag, 3. November 2026 wurde auf diesem Gerät schon Revision 5 dieses Plans gespeichert. Suchst du diese, öffne ihre Datei. Willst du beide behalten, nimm „Speichern unter“." The English texts are in `src/ui/i18n/en.json`.

- **Unknown fingerprints:** they never count as different, so they give neither the other nor the clash note. A plan opened [without its broken parts](#open-without-these-parts) has an unknown one. So has a plan opened with a suggested part (`partSuggested` in [its list](#the-list)): the suggestion depends on the holiday data of the app's version.
- **A restored copy:** its base is the record's, and a downloaded copy's is its own text. Without its broken parts it has no fingerprint. A plan never saved isn't compared. A restore never raises the record; the next save does.
- **No clash note after a warning:** a plan whose note showed since it was opened, also a closed one, gets none after a save. A note that went before it showed doesn't count. Save as, another plan and Close start afresh. At the largest revision no save gives a note.
- **When it shows:** a frame after the main screen is in place and the last modal dialog has closed and given the focus back. While a pointer is pressed on the calendar or the leave bar (`src/ui/state/pointer-gesture.svelte.ts`) or a change runs, it waits. A selection that rests, by keyboard or in the selection mode, doesn't hold it. After a restore it waits for the hint line's text.
- **In view:** when it appears, the window scrolls to its top, and no focus moves.
- **Announced:** its text goes into a [live region](accessibility.md#live-regions) that is always there. The region is emptied between plans.
- **When it goes:** with its close button "Hinweis schließen" ("Close note", `note.close`), with a successful Save or Save as, with another plan and with Close. A Save keeps a clash note that still waits to show. A cancelled or failed save keeps it, and so do changes. A closed note comes back at the plan's next open.
- **The focus:** after the close button, Save takes it, or More on the compact toolbar. A note that goes with the focus inside it, as after Ctrl+S, leaves it there too. With Close and another file, their own rules hold. Until the key that closed a note under the toolbar is released, its repeated presses do nothing, so a held key doesn't press Save. This holds for every note.
- **What no note doesn't prove:** a file without a note may still lack changes.
  - A file with a higher revision that was made elsewhere from an older one raises the record without a note.
  - A shared folder that is behind gives no note on a device that has never seen the newer file.
  - The first file opened after the storage was cleared starts the record, however old it is. Without the storage there are no notes.
- **A huge revision:** a hostile or damaged file with one raises the record for good. Every other file of that plan is then older, until Save as gives it a new `id`.
- **The new `id` of Save as:** leave from another plan, in plans that imported the file before, still names the old `id`.
- **Its place:** [Revision note](screen-sizes.md#revision-note) under Screen sizes.
- **"Mehr dazu":** a [More about this button](controls.md#more-about-this-button) before the close button, outside the live region, so it isn't announced with the text. Its subject is `revision.subject` ("Revisionen", "Revisions"), and it opens the help at `files#revision` over the main screen. When the help closes, the focus is on the button again.

## Other-tab note

A note under the toolbar says that another tab showed the plan when this tab opened it (`note.otherTab`): "Dieser Plan war beim Öffnen auch in einem anderen Tab offen. Änderungen aus dem einen Tab fehlen im anderen, und beim Speichern können sie sich überschreiben. Arbeite nur in einem Tab weiter." The English text is in `src/ui/i18n/en.json`. It is the same element as the [revision note](#revision-notes), `src/ui/files/RevisionNote.svelte`.

- **Where it shows:** in each tab that opens a plan file, or restores a copy, whose plan lock another tab holds ([Recovery copies](#recovery-copies), "Locks"). The tabs that showed the plan before get none. Without Web Locks, and between tabs they don't reach, there is no note.
- **When it shows:** as the revision note does, and only while no revision note is due. It waits behind one silently, and is announced when it shows. While it shows, it stays until a revision note that is due takes its place.
- **In view:** when it appears after an open, the window scrolls to its top. When it follows a revision note, nothing scrolls. No focus moves, also not when a clash note takes its place, which scrolls the window to its top.
- **When it goes:** with its close button "Hinweis schließen" ("Close note", `note.close`), with a clash note that shows ([Revision notes](#revision-notes)), since both say that the plan is elsewhere too, with Save as, with another plan and with Close. It doesn't come back after the clash note. Save keeps it, and it doesn't follow the other tab. The plan's next open decides again.
- **The focus:** as with the revision note.
- **"Mehr dazu":** as on the revision note, with the subject `note.otherTabSubject` ("Ein Plan in zwei Tabs", "One plan in two tabs"), to `files#other-tab`.

## Open without these parts

After "Ohne diese Teile öffnen" ("Open without these parts", [The list](#the-list)), the file keeps no handle, so its first Save asks where to save. The save picker can overwrite the opened file. The plan counts as changed from the open until its first save.

## Recovery copies

While a plan has unsaved changes, or after it was saved by download, the browser keeps a copy of it. Every plan on screen but the example has a copy of its own, under a random `copyId`. `Recovery` in `src/ui/recovery/recovery.svelte.ts` drives the parts under [Browser storage](architecture.md#browser-storage); `src/ui/main.ts` makes it and `app` calls it. The start screen lists the copies that no tab holds ([Start screen](start-screen.md#recovery-copies)), [restores](#restoring-a-copy) one, saves one that can't be read as a file and discards them. The reasons are in [File operations choices](../explanation/file-operations-choices.md#why).

A copy holds ([Recovery copy](files.md#recovery-copy) has its fields) the plan file as the engine writes it and its base: the file as it was opened or last saved. **Changed** is a copy whose plan differs from its base. **Downloaded** is one whose base was written by a download, so nothing shows that the file exists. The text of the last download of the plan on screen also stays in the page's memory.

| Event | Never saved | Base opened, or saved through a handle | Base downloaded in this page session | Opened without its broken parts |
| --- | --- | --- | --- | --- |
| the plan appears | written: changed | none | | none |
| change, undo or redo to a changed state | written: changed | written: changed | written: changed, with the download as its base | written: changed, without a fingerprint |
| back to the base, by undo or an edit | | deleted | the downloaded text: unchanged | written: changed, since the plan still counts as changed |
| saved through a handle | deleted | deleted | deleted | deleted |
| saved by download | the downloaded text: unchanged | the downloaded text: unchanged | the new downloaded text: unchanged | the downloaded text: unchanged |
| save cancelled or failed | stays | stays | stays | stays |
| "Nicht speichern" ("Don't save"), and then the plan is replaced or closed | deleted | deleted | the downloaded text: unchanged | deleted |
| replaced or closed without it | stays | stays, if there is one | stays | stays, if there is one |
| tab closed, reload, crash | stays | stays, if there is one | stays | stays, if there is one |
| worker dead, then "Nicht speichern", another plan, Close or a reload | stays | stays, if there is one | stays | stays, if there is one |
| switch off | deleted | deleted | deleted | deleted |
| changed while the switch is off | none | none | none | none |
| switch on again | written: changed | written if changed | written: changed, or the downloaded text | written if the user changed it |
| write fails | the copy before stays | the copy before stays | the copy before stays | the copy before stays |
| deletion fails | stays, and is tried again at the next write or deletion | the same | the same | the same |

An empty cell can't happen. A restored plan follows [Restoring a copy](#restoring-a-copy) until its first save. After a save the plan's column is that of its save. After a Save as, the copy keeps its `copyId` and names the new `id`.

- **"Nicht speichern"** marks the plan on screen. The mark counts only when the plan is then replaced or closed. A change, also one on its way to the worker, a save, a cancel, also of a file picker within New, a refusal, a cancelled New, and the next Open, Close or New end it. While the worker is dead it counts for nothing.
- **The example** has no copy and no lock. Saved as a file, it is a plan like any other.
- **When it is written:** the worker is asked for the text a frame after the change, and not while a pointer is pressed on the calendar or the leave bar or a change or save runs. It is asked then once these end. A selection that rests doesn't hold it. There is no timer. A page that is hidden or left asks at once, and while it is hidden every change is written at once.
- **A replaced or closed plan:** a change that waits is still written, and so is one that is on its way to the worker. The worker of that plan stops after it. The next plan shows without waiting, and nothing of the plan before reaches it.
- **A late text** that was asked for before a save, an undo, "Nicht speichern" or the switch went off is dropped.
- **Name and time:** the copy has the plan's name at its writing: the base of its file's name ([Names](#names), `baseName`), else that of the name [Save as](#save-as) suggests, in the UI language. So it is never empty. Its time is that of the plan's last change.
- **The switch** is the [setting](files.md#what-is-stored-where) `recovery`. Each write reads it in its own transaction and puts the copy only while it is on. A write that finds another value than the tab knows takes it over, without telling the other tabs; so a tab that no message reaches learns of it at its next change. Under one that a newer version wrote nothing is written, and the copy before stays; "Nicht speichern" then deletes it also after a download. A tab that is told of an off reads the switch again in the transaction that deletes its copy. When it is on there, the message was older: the copy stays, the tab takes the value over without telling the other tabs, and a copy that is due is written.
- **Opening a downloaded file:** after a plan file is accepted, each unchanged downloaded copy with its `id`, the same or a lower revision and the same fingerprint is deleted. A copy that a tab shows stays, except that of the plan this file replaced. That one is looked at once its last write ended, and its lock is kept until then; the other copies don't wait for it. A plan opened without its broken parts or with a suggested part, and a new plan, delete none.
- **Locks:** the tab holds an exclusive Web Lock on the copy (`restlos-copy:{copyId}`) and one on the plan that tabs share (`restlos-plan:{id}`). The first write waits for the copy's lock. A copy's lock is free once its plan left the screen and its last write ended; the plan's is free at once. A worker that never answers keeps its copy's lock. Save as moves the plan's lock to the new `id`. Web Locks reach the tabs that share storage: within one file in Firefox, across all local files in Chromium. Without them the copies are kept all the same, and opening a downloaded file deletes only the copy of the plan it replaced and those with [the file's text](#the-page-for-a-copy).
- **Other tabs:** after a plan file or a copy is accepted, `recovery.otherTab` is set when another tab held the plan's lock. It ends with the close button of the [other-tab note](#other-tab-note), with a clash note that shows, Save as, another plan and Close.
- **Back from the browser's cache:** the page takes its locks again (`pageshow`). When another tab holds the copy's lock by then, the plan gets a new `copyId`, and a copy that is due is written at once.
- **Without storage,** with a lost database or an unread switch, and after a failed write, planning goes on. What was changed before the storage opened is written once it has. `recovery.available` is true while the store is open and the switch was read; `recovery.failed` while the last write for the plan on screen failed. It ends with a write of that plan that worked, a save, another plan, Close and the switch off; a late write of a plan that left the screen doesn't change it. A plan file over the [size limit](file-format.md#limits) could not be read again: its copy is a failed write and the copy before stays. When "Nicht speichern" wants a downloaded text that is over the limit, the copy before is deleted. A text that the worker answers with an error of its own counts as a failed write, and the error is logged. A death or a stop of the worker doesn't count, nor does a copy that is another tab's by then.
- **A failed copy is said** in the [hint line](screen-sizes.md#hint-line), once per page session and again after a write that worked. Not said are a new plan's first copy before its first change, a downloaded text, and a plan that left the screen; none of these uses up the once. What isn't said yet is dropped once a write works, the plan is saved, is back at its base or leaves the screen, its worker dies, or the switch goes off (`recovery.failureDue`).
- **Two tabs with one plan** keep two copies, and each deletes only its own.
- **`pagehide` is an extra:** in Chromium a write started there didn't arrive in the [feasibility tests](../../../feasibility.md#storage-and-files).

## Restoring a copy

"Wiederherstellen" ("Restore", `fileCommands.restore`) on the start screen opens a copy's plan (`app.restore`). It asks first as [Open](#unsaved-changes) does, and does nothing while a file or a copy opens, a save runs, the prompt or New shows, or the example opens. [The page for a copy](#the-page-for-a-copy) of the open dialog restores a copy in the same steps.

1. The [open dialog](#opening) shows at once, with the title "„{name}“ wiederherstellen" ("Restore “{name}”") and "Die Kopie wird gelesen …" ("Reading the copy…").
2. The tab takes the copy's lock without waiting, and reads its record again. Right after another restore, it first waits until that one's copy is taken, and free again if that one was cancelled. When another tab holds the lock, or the record isn't that of the row any more, the dialog closes and a status says so (`restore.gone`); over the page, the page says it. When the record can't be read, the same holds with the status `restore.unavailable`, which says that it didn't work; over the page, the page says it. The copy stays in both cases.
3. A fresh worker opens the text as it opens a file: with the same limits, checks and [list](#the-list). The text is never the example, and it has no handle.
4. The plan's `id` and revision must be those of the record. Otherwise the copy is refused as damaged, as is the text of a rule set.
5. An empty list is accepted at once, after the [revision record](files.md#revision-record)'s answer, for which it waits at most 300 ms. With Errors the buttons are Cancel and "Ohne diese Teile wiederherstellen" ("Restore without these parts"), and the text says that the copy with all parts stays.

- **The plan on screen** stays until the copy is accepted. A "Nicht speichern" before counts only then.
- **Every way out** leaves the copy and its record as they are and frees its lock: gone, unavailable, refused, Cancel or Escape at any step, a worker that fails or dies, a page that goes, and a page that comes back from the browser's cache. The dialog goes back to what it showed before, or closes.
- **Refused:** the dialog says first that the copy is kept (`restore.open.refused`), then why ([Refusals](#refusals)). The page keeps the `copyId` with the reason until it is reloaded, "newer" for `newerSchema`, else "damaged" (`recovery.refused`). Its row then offers "Als Datei sichern" in place of the restore.

| | Never saved | Changes since a base | Downloaded, unchanged | Without its broken parts |
| --- | --- | --- | --- | --- |
| the plan counts as | changed | changed until its first save | unchanged until its first change | changed until its first save |
| `app.file` | none, `isNew` | the copy's name | the copy's name | as its kind |
| base | none | the record's revision, fingerprint and `downloaded` | the text: its revision and fingerprint, downloaded | the record's revision, no fingerprint |
| the copy | rewritten by a change | rewritten by a change | rewritten by a change | stays, with its lock free; a change writes one of its own |
| "Nicht speichern" | put back as it was restored | put back as it was restored | put back as it was restored; unchanged there is no prompt | the own copy is deleted |
| saved through a handle | deleted | deleted | deleted | the own copy is deleted |
| saved by download | the downloaded text: unchanged | the downloaded text: unchanged | the downloaded text: unchanged | the same, as the own copy |

- **The lock** of the restore becomes the plan's, and the copy keeps its `copyId`. Nothing is written before the first change or save. Without Web Locks the plan gets a new `copyId` with the same base, and the original stays; "Nicht speichern" then deletes the own copy.
- **The switch moved** while the copy was on the way, as by another tab's off and on: the copy doesn't count as stored, and it is written once the plan is accepted if copies are on and possible. Without Web Locks no copy is written until the next change.
- **Back from the browser's cache,** what is stored isn't certain until the next write. So "Nicht speichern" shows the usual prompt and follows the usual rules until then.
- **The base** is the record's until the first committed save, also in the copies written meanwhile. The worker, which opened the changed text, isn't asked for it. Undo back to a restored download puts the copy back.
- **Put back** means the record as it was read, with its time. It needs copies on and possible, the copy stored for certain, and a worker that isn't dead (`recovery.putsBack`). Else the usual prompt and the usual rules hold. The condition is taken when the prompt opens and again when the plan leaves the screen. When the prompt promised the copy and it can't be put back any more, nothing is deleted. When the prompt didn't and it can, it is put back. A put-back that fails leaves the later content.
- **The name** is the record's, cleaned by `usableBase` ([Names](#names)). Without a usable one it is "Kopie ohne Namen" ("Unnamed copy"), and the file's name is `restlos`.
- **The hint line** says what was restored ([Hint line](screen-sizes.md#hint-line)), before a new plan's resting text and before a note.
- **No matching** runs, and no other copy is deleted, also not one with the text of the file that the page belonged to.

## Names

`src/ui/files/names.ts` writes the names of saved files. Every name passes through `safeBase` before the browser sees it.

- **`safeBase`:**
  1. Converts the text to NFC.
  2. Keeps letters, marks, decimal digits, space, `-`, `_`, `.`, `(` and `)`; every other code point becomes `-`, together with the marks and format characters (`\p{Cf}`) right after it, such as an emoji's variation selector U+FE0F or a zero width joiner. Only U+0020 counts as a space. Marks left at the start or after a space, `-`, `_`, `.`, `(` or `)` are dropped, so an emoji-only name such as "🎉️" leaves nothing.
  3. Collapses each run of spaces to one space and each run of `-` to one `-`.
  4. Cuts leading and trailing dots, spaces and `-`.
  5. Cuts to 100 code points and to 200 UTF-8 bytes, at whole code points, then cuts the edges again.
  6. Replaces an empty result with `restlos`.
  7. Appends `_` to the part before the first dot when it is a Windows device name (`CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9`, `LPT1` to `LPT9`, in any case).
- **`usableBase`:** is `safeBase` without step 6: it gives an empty text when nothing is left.
- **`baseName`:** takes a file's name and removes, in this order, a final `.json`, a copy suffix such as `(1)` or ` (2)` at the end, a final `.urlaub` or `.regeln` and a final `.rev` with digits, all in any case. It then applies `safeBase`.
- **`saveName`:** `Base.revN.urlaub.json`, with `Base` from `baseName` of the file's name and N the revision; for a rule set on screen `Base.revN.regeln.json`.
- **`saveAsName`:** `ContractName_Year.urlaub.json`, with the contract name through `safeBase`. Without a contract name, or when nothing usable is left of it, the base is `restlos`.
- **`ruleSetName`:** `ContractName.regeln.json`, with the contract name through `safeBase`, and `restlos` as for `saveAsName`.

## Opening

Opening has two steps, reading and checking, both in a fresh engine worker. The open dialog shows a progress bar from the start. After both steps, the dialog shows the report of reading and the hints of checking in one list ([The list](#the-list)), and then, if there is one, the [page for a copy](#the-page-for-a-copy).

- **Picking:** the file input accepts `.json` and `application/json`. The app reads a file's kind from its `kind` key, never from its name. The input opens the first picked file and is then cleared. The same file can then be picked again.
- **Size:** a file with a `size` over 10 MB plus a byte-order mark is refused with `tooLarge` before it is read (`tooLargeToRead` in `src/ui/files/opening.ts`). A file within it is read, and the reader checks the UTF-8 length of its text again ([Limits](file-format.md#limits)).
- **A fresh worker:** every open starts its own engine worker ([Worker](architecture.md#worker)). The plan before stays on screen behind the dialog until the user accepts the new file, and stays after Cancel. Accepting stops the worker of the plan before; with a change its [recovery copy](#recovery-copies) doesn't hold yet, once the copy has it. Its answers change nothing on screen.
- **One open at a time:** while a file opens or its dialog shows, a further open starts nothing.
- **The dialog:** a [dialog](controls.md#dialogs-and-popovers) that opens at once. Its title is "{name} öffnen" ("Open {name}"), the file's name.
- **Reading:** an indeterminate progress bar named "Fortschritt beim Öffnen" ("Progress of opening"), the text "Die Datei wird gelesen …" ("Reading the file…") and the button Cancel.
- **Checking:** the bar's value is the number of rules and match entries checked, its maximum their number (`checkCount`). The text says "Prüfe Tagesregel n von N …" ("Checking rule n of N…"), with n one more than the steps done, at most N. The buttons are Skip and Cancel. Skip adds the Info `checkSkipped` and drops every hint.
- **Cancel:** stops the new worker at once, also while reading. The dialog closes, and the plan or the start screen before stays; within a [New run](#within-a-new-run) the ways-in page opens again. A late answer of the stopped worker changes nothing.
- **Escape:** Cancel while reading and checking.
- **An empty list:** a plan file whose list is empty opens without showing the list; the open waits for the [revision record](files.md#revision-record) and the [look-up of the copies](#the-page-for-a-copy), at most 300 ms for both.
- **The built-in example** opens without the dialog. Its report and its hints are empty (`tests/examples/helpers.ts`).
- **Help:** the dialog has the help target `files` ([Help, Entry points](help.md#entry-points)), at the anchor of the step that shows: `recovery-copy` on [the page for a copy](#the-page-for-a-copy), `refusals` on a [refusal](#refusals), and `open` on every other step, also while a copy is restored and on a plan file within a [New run](#within-a-new-run). Its "?" sits at the end of the title row, and no step's buttons change.

## The page for a copy

When a plan file opens and a [recovery copy](#recovery-copies) of the same plan holds something else, a page of the open dialog (`OfferStage` in `src/ui/files/opening.ts`) comes after the list, or without a list before the plan opens. The button that accepts the list leads to it, "Ohne diese Teile öffnen" too.

- **Which copies:** those that no tab holds and that are readable, with the file's `id`, a base revision not below the file's, and another text than the file's (`holdsOther` in `src/ui/recovery/record.ts`). An unchanged downloaded copy must also have another fingerprint than the file; at the file's revision both must be known. Never the copy of the plan on screen, nor one that was [refused](#restoring-a-copy) in this page session. With changes first, then the newest. None while the copies are off or without their storage.
- **Which files:** no rule set, no file within a [New run](#within-a-new-run), no file of a calendar source, and not the example.
- **The look-up** starts when the check ended and reads one copy at a time. It has the 300 ms that the open waits for the revision record. A list that shows doesn't end it; its accepting button waits for it only for what is left of the 300 ms. When it is late, the plan opens without the page and the look-up stops. The copy stays on the start screen.
- **The texts:** the title is the file's. A text says when the copy is from, its base's revision and the file's (`restore.page.text`, one for changes and one for a download). Then, for a download of the file's revision, that both have the same revision but different content; the copy's name, if it is another than the file's; and that the copy stays if the file is opened, with a word on further copies.

| Button | What it does |
| --- | --- |
| "Abbrechen" ("Cancel"), also Escape and a close by the browser | ends the open as Cancel does; a "Nicht speichern" before counts no more |
| "Datei öffnen" ("Open file", `restore.page.file`) | accepts the file; the copy stays |
| "Änderungen wiederherstellen" ("Restore changes"), for a download "Kopie wiederherstellen" ("Restore copy", `restore.page.restore`) | [restores the copy](#restoring-a-copy), in the same dialog (`app.restoreOffered`) |

- **The focus:** with changes the restore is primary and has the focus, for a download "Datei öffnen". The text describes each button. A key held from the press before presses nothing until its release, and the second click of a double click does nothing: neither that of the step before on the page, nor the page's on the plan or the step it leads to ([Double press](calendar-interaction.md#double-press)).
- **While the copy opens,** the file's worker stays. Every way out but the acceptance leads back to the page, with the focus on "Datei öffnen". After a refusal the restore is gone. After `restore.gone`, which then stands in place of the texts, it is gone too; after `restore.unavailable`, which stands above them, it can be tried again.
- **The plan before** stays until the file or the copy is accepted. A "Nicht speichern" before counts with either.
- **The file's worker dies:** the dialog says that the file couldn't be opened; while the copy opens, the way back leads to that.
- **The copy's text** isn't kept while the page shows. The restore reads the copy again, and a changed one is gone.
- **Copies with the file's text:** after a file is accepted, also without its broken parts, each readable copy whose text is the file's is deleted, with its lock and only if it didn't change meanwhile; not that of the plan the file replaced. Nothing of this after a restore.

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
| a rule set with at least one Error | the notice under [Rule sets](#rule-sets), with its sentences on Errors | Cancel, "Ohne diese Teile bearbeiten" ("Edit without these parts"), "Plan ohne diese Teile anlegen" ("Create a plan without these parts") | Cancel |
| a rule set without an Error | the notice under [Rule sets](#rule-sets) | Cancel, "Regelwerk bearbeiten" ("Edit rule set"), "Plan damit anlegen" ("Create a plan from it") | Cancel |

The last button is the primary one. Within a [New run](#within-a-new-run) a rule set has no button for editing. The focus goes to Cancel on a file with an Error, else to the primary button: OK or "Plan damit anlegen". "Ohne diese Teile öffnen" and OK on a plan open it, or lead to the [page for a copy](#the-page-for-a-copy). "Plan damit anlegen" and "Plan ohne diese Teile anlegen" open the New dialog on the rule set; "Regelwerk bearbeiten" and "Ohne diese Teile bearbeiten" put it on screen ([Rule sets](#rule-sets)). On a plan file within a New run, the focus goes to "Andere Datei wählen…" ([Within a New run](#within-a-new-run)).

## Refusals

A refused file opens nothing. The dialog says why in one sentence; for `invalidCore` it also lists every Error reading found, each with its own sentence, so the file can be fixed in one go.

- **One sentence per code:** every refusal has one sentence ([`refusalSentence`](#sentences)), `limitExceeded` one per `data.limit`. `notJson` names the line and column of the syntax error when the reader gives them. `newerSchema` says that a newer version of restlos made the file; `settingsFile` that the file contains settings, and the way to import it: "Diese Datei enthält Einstellungen. Importiere sie unter „Einstellungen…“ → „Importieren…“." ("This file contains settings. Import it under “Settings…” → “Import…”.").
- **`invalidCore`:** the sentence, then every Error reading found, as entries of [the list](#the-list).
- **The page's own messages:** `notOneFile` (not exactly one file in a drop), `unreadable` (the browser couldn't read the file), `failed` (the new worker died or answered with an error) and `damagedCopy` (a recovery copy whose text is a rule set's or doesn't fit its record, `restore.row.unreadable`).
- **The button:** OK, and Escape is OK. A refusal leaves the screen as it was; within a [New run](#within-a-new-run) OK returns to the ways-in page.
- **"Mehr dazu":** `newerSchema` and `settingsFile`, also for a copy, have a [More about this button](controls.md#more-about-this-button) on a row of its own after the sentence, with the subject `open.refusalSubject` ("Abgelehnte Dateien", "Refused files"). It opens the help at `files#refusals` over the open dialog. The first Escape closes only the help, and the focus goes back to the button.

## Rule sets

A rule set runs the same two steps and shows the same list, without "Open without these parts". After the list comes the notice "Diese Datei ist ein Regelwerk. Mit „Plan damit anlegen“ machst du daraus deinen Urlaubsplan. „Regelwerk bearbeiten“ ändert die Regeln selbst, für alle, die das Regelwerk bekommen." (in English: the file is a rule set, “Create a plan from it” makes the reader's leave plan from it, and “Edit rule set” changes the rules themselves, for everyone who gets the rule set; `open.ruleSet`). Within a [New run](#within-a-new-run) it is "Diese Datei ist ein Regelwerk. Du kannst damit einen Plan anlegen." (in English: the file is a rule set, and a plan can be created from it). A rule set without entries shows the notice alone.

- **With an Error:** the notice starts with "Die Teile mit einem Fehler werden nicht übernommen." ("The parts with an Error aren't taken over."), names the buttons "Plan ohne diese Teile anlegen" and "Ohne diese Teile bearbeiten", and ends with "Speicherst du das Regelwerk, fehlen diese Teile auch in den Plänen, die daraus aktualisiert werden." (in English: once the rule set is saved, these parts are missing from the plans updated from it too); within a New run it has only its first sentence on Errors.
- **The buttons** and the focus are in [the list](#the-list)'s table: Cancel, "Regelwerk bearbeiten" ("Edit rule set", `open.editRuleSet`) or, with an Error, "Ohne diese Teile bearbeiten" ("Edit without these parts", `open.editWithout`), and "Plan damit anlegen" ("Create a plan from it", `open.createPlan`) or, with an Error, "Plan ohne diese Teile anlegen" ("Create a plan without these parts", `open.createWithout`).
- **"Plan damit anlegen" and "Plan ohne diese Teile anlegen"** close the open dialog and open the [New dialog](new-plan.md#dialog) on the rule set's worker, which keeps the rule set and sends the setup data. The plan on screen stays until Create accepts the new plan. A New run ends here.
- **Cancel and Escape:** the new worker stops. On plain Open the dialog closes and the screen before stays; within a New run the ways-in page opens again.

### Editing a rule set

"Regelwerk bearbeiten" and "Ohne diese Teile bearbeiten" (`app.editRuleSet`) put the rule set on screen in place of the plan, as a document of its own ([Rule sets, The rule set on screen](rule-sets.md#the-rule-set-on-screen)).

- **The year:** the page sends `editRuleSet` with the year New's year select starts with (`setupYear` in `src/ui/files/new-setup.ts`, from today's month). The list stays in the dialog until the worker answers; meanwhile its buttons for editing and for creating a plan are [unavailable for a moment](controls.md#buttons) (`ariaDisabled`, `app.editingRuleSet`) and do nothing, and Cancel stops the worker.
- **The screen:** the rule set replaces the plan on screen as an accepted plan file does: the plan's worker stops, the main screen shows, and `app.file` names the picked file. It is not new (`app.isNew` false), so there is no [first-save note](#first-save-note).
- **The handle:** "Regelwerk bearbeiten" keeps the picked file's handle, with the early write permission of a plan's open, so [Save](#save) writes into that file. "Ohne diese Teile bearbeiten" keeps none, for the reason of [Open without these parts](#open-without-these-parts).
- **No copies, no record:** a rule set on screen has no [recovery copy](#recovery-copies), none is offered for it, and the [revision record](files.md#revision-record) is neither read nor written for it, so it has no [revision note](#revision-notes). The worker is never asked for its fingerprint or a snapshot.
- **A refused year:** when the sources give more than 50,000 days in that year, the dialog shows the refusal `limitExceeded` with `sourceDays` ([Refusals](#refusals)), and the plan on screen stays. Any other failure shows `failed`.
- **The preview year:** `app.previewYear(year)` shows the rule set in another calendar year; it returns true, or the reason when the worker refused the year, which then stays.
- **Unsaved changes:** the [prompt](#unsaved-changes) before Open, New and Close names the rule set, and the browser asks before the tab closes, as for a plan ([Unsaved state](#unsaved-state)).
- **Within a New run** the rule set is only for a plan: there is no button for editing.

### Within a New run

A New run starts with the New dialog's "Aus Regelwerk-Datei…" ("From rule set file…", [Ways-in page](new-plan.md#ways-in-page)), which closes the dialog and opens the picker. It lasts through the picker and the open dialog, and it ends when the New dialog opens again or a plan from the rule set starts (`app.newRun`).

- **The returns:** a cancelled picker, Cancel and Escape in the open dialog, and a refusal's OK open the New dialog again on its ways-in page, without the prompt, with the focus on "Aus Regelwerk-Datei…".
- **A plan file never opens:** its worker stops after reading and checking, and the plan on screen stays as it was, with its changes. The dialog, still titled "{name} öffnen" ("Open {name}"), says "Diese Datei ist eine Plandatei, kein Regelwerk. Um sie zu öffnen, wähle „Datei öffnen“." ("This file is a plan file, not a rule set. To open it, choose “Open file”.", `open.notRuleSet`). The text names the open button of the screen behind the dialog: „Datei öffnen“ on the start screen, „Öffnen“ ("Open") on the main screen.
  - **"Zurück"** ("Back", `open.back`) returns to the ways-in page. Escape is Zurück.
  - **"Andere Datei wählen…"** ("Choose another file…", `open.pickAgain`), primary, takes the focus. It closes the dialog and opens the picker inside its click (`fileCommands.pickAgain`), and the run goes on: a cancel returns to the ways-in page, and the next file is again taken as a rule set. When the picker fails for another reason than a cancel and the file input that follows opens none, the run ends at the next Open or drop.

## Sentences

`src/ui/files/entries.ts` writes the sentences of the list and of the refusals in the UI language: `entrySentence` for an entry, `subjectText` for its subject, and `refusalSentence` for a refusal. The catalog keys are `open.entry.<code>`, `open.subject`, `open.subjectNamed` and `open.refused.<code>`.
