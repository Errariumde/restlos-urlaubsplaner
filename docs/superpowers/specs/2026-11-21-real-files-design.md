<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Work package: opening and saving real plan files

As of 2026-11-21. Work package branch: `wp-real-files`.

**Base:** `wp-docs-rework` at `56d538a` ("Hand off the documentation rework, phases 3 and 4"). It waits for the maintainer's squash merge, which itself waits for the merge of `wp-agent-working-mode`. After that merge, rebase onto `main` with `<last commit>` = `56d538a`.

## Intent and why

Today the app opens only the bundled example, and nothing it shows can be kept. The engine that reads, checks and writes plan files is built and tested (`src/engine/file/`), but no file from the user reaches it, and no change leaves the page. This package brings real files into the UI: open a plan file by button, Ctrl+O or drop, see what reading and checking found, plan, and save back as an editor would. Without it, restlos is a demo; with it, it is a tool someone can use for their own 2027.

It also clears what blocks real files. Real files reach plans the example doesn't have: other smallest leave units, mandatory leave beside lowered work. Two defects then become visible: issue 0048 (a calendar key for finer leave steps, and the smallest leave unit in the contract dialog), last criterion, where a press in parts below ½ removes a whole booking; and issue 0051 (mandatory leave that lies wholly on time without work is silent).

## Goals

- Open a plan file from the start screen and from the main screen: the Open button, Ctrl+O with the app's Open dialog, and a file dropped anywhere on the page.
- Open in the engine worker in two steps with progress, Skip and Cancel, and show the read report and the check hints together, sorted by severity, with names the user recognizes.
- Refuse a file with one message, or with the list of its Errors for `invalidCore`.
- Recognize a rule set, show its report and hints, and say plainly what the app can do with it so far.
- Save, Save as and Close, with `revision`, `.revN` names, writing back into the file in Chrome and a download in Firefox, and safe file names.
- Show the unsaved state all the time, ask "Save / Don't save / Cancel" before Open and Close, and register `beforeunload` while changes are unsaved.
- Ctrl+S; "Save as own file" for the example.
- Engine failures and a dead worker reach the user in an alert (issue 0035, engine failures are silent on the main screen).
- Mandatory leave that covers no work on a working day is reported (issue 0051).
- A press on the leave bar in parts below ½ keeps the parts with work (issue 0048, last criterion).

## Non-goals

- New, "Save as rule set" and "Update rules from rule set": they need the initial-setup wizard and the difference preview.
- Browser storage (IndexedDB): recovery copies, restore, the revision record and the revision warning. They are the next package. Until then [What is stored where](../../dev/en/reference/files.md#what-is-stored-where) stays true: the app stores nothing in the browser.
- Editing rules, sources, notes, overrides or the allowance. Only own leave changes, as today.
- Editing a rule set, and making a plan from one.
- The installed web app's file association (issue 0024 (UX proposals for the UI branch), proposal 9) and the Pages version.
- The help chapters. The texts this package needs go into the message catalogs; the help comes with its own package.
- The rest of issue 0048: the finer calendar key and the contract dialog.

## Anti-goals

- No network access, no `fetch()`, no change of the Content Security Policy.
- No new npm package. The File System Access API and the file input are browser features; the two or three new icons are copied from lucide-static 1.60.0 like the others.
- No control for a feature that isn't built: no disabled New, no "Save as rule set" placeholder, no "Restore".
- No file handle, file name or plan content kept across a reload.
- No reliance on `beforeunload`.
- No guessing of a file's kind from its name.

## Constraints

Quoted from the sources; the plans must hold them.

- **Size limits on all imports** (`AGENTS.md`, "Security"): "size limits on all imports". The file limit: "`tooLarge` | The text is larger than 10 MB in UTF-8. Checked before parsing." ([Refused](../../dev/en/reference/file-format.md#refused)). 1 MB is 1,048,576 bytes ([Limits](../../dev/en/reference/file-format.md#limits)); `LIMITS.fileBytes` is `10_485_760` (`src/engine/file/limits.ts`).
- **No network** (`AGENTS.md`, "Security"): "no network access at runtime (CSP `connect-src 'none'`)". [Content Security Policy](../../dev/en/reference/security.md#content-security-policy): `default-src 'none'`, `connect-src 'none'`, `worker-src blob:`, `img-src data: blob:`. "The app must not `fetch()` a local file" ([Opened from disk](../../dev/en/reference/browsers-and-file-urls.md#opened-from-disk)).
- **File kinds** (`AGENTS.md`, "File formats"): "plan file `.urlaub.json` = copy of a rule set + exactly one plan; rule set `.regeln.json` = the same without a plan …; device settings export `.einstellungen.json`. No references between files; a `kind` field identifies the file." "The app recognizes a file by `schema` and `kind`, not by its name." ([Kinds and versions](../../dev/en/reference/file-format.md#kinds-and-versions)). `kind` `"settings"` is refused with `settingsNotSupported`.
- **`revision`** ([Top level](../../dev/en/reference/file-format.md#top-level)): "Whole number from 1, raised by 1 on every save; a new `id` starts at 1. It stays at 9,007,199,254,740,991 … once it gets there." `id`: "'Save as' and 'New → Based on the current file' create a new one." [Writing](../../dev/en/reference/file-format.md#writing): "Saving first raises `revision` by 1; 'Save as' gives a new `id` and `revision` 1."
- **File names** (`docs/SPEC.md`, "File operations (editor behavior)", rows Save and Save as): Save in Firefox downloads "with the suggestion `Name.revN.urlaub.json` (`N` the new revision, replacing an existing `.revN` in the name …). The revision inside the file decides; the name is only a hint". Save as: "new file name and a new `id` (revision 1), suggestion `ContractName_Year.urlaub.json`". "Threats and countermeasures": "File names when saving | path characters in the contract name | file names reduced to safe characters".
- **Saving per browser** (`docs/SPEC.md`, "Delivery format", "Saving"): "in Chrome/Edge the app writes directly back into the opened file via the File System Access API (on `file://` Chromium offers `showOpenFilePicker`, `showSaveFilePicker` and `getAsFileSystemHandle`; using them needs real dialogs and wasn't tested); Firefox and Safari don't have this interface …, there the file is downloaded".
- **Open** (`docs/SPEC.md`, "File operations", row Open): "Ctrl+O opens a small Open dialog of the app whose focused button 'Choose file…' opens the file picker, because a key press can't open it in the Firefox ESR". Feasibility K2: "Ctrl+O can be taken over but can't open the file picker" (`docs/feasibility.md`).
- **Loading** (`docs/SPEC.md`, "Sharing and validation"): "Opening runs in two steps in a Web Worker, with a progress bar from the start. **Reading:** its bar has no measure, and Cancel stops opening. **Checking:** its bar shows 'rule n of N', Skip opens the file without the hints, and Cancel stops opening. The opened file shows the lists of reading and checking together, sorted by severity; with at least one Error the choice is 'Open without these parts' or 'Cancel', otherwise 'OK'." "Refused at once: one message says why." "Refused with a list: one dialog lists every Error reading found".
- **Unsaved state** (`docs/SPEC.md`, "File operations", bullets): "Exactly one file is open per browser tab". "Unsaved changes: the title shows `• filename`. New, Open and Close ask 'Save / Don't save / Cancel'." `beforeunload` gives only the browser's generic warning, "only after a user interaction".
- **Keys** (`docs/SPEC.md`, "Built-in help", "Keyboard shortcuts"): Ctrl+S saves, "taken over … tested in the Firefox ESR"; Ctrl+O opens the app's Open dialog. "New, Save as and Close are only available in the menu: Ctrl+N, Ctrl+T and Ctrl+W are reserved … and Ctrl+Shift+S opens screenshots in Firefox". "Save and Open stay visible as buttons". "A file dropped anywhere on the page is caught, so the browser never navigates away from unsaved changes." "View example: 'Save as own file' turns it into an own plan file."
- **Controls** (`docs/SPEC.md`, "Controls, icons and fonts"): "Open and Save are visible buttons, everything else is in a 'File' menu button. No menubar … On the phone the File menu merges into the menu button; Save stays visible." [Controls](../../dev/en/reference/controls.md): "The UI shows no control for a feature that isn't built"; one primary button per area.
- **Browsers** (`AGENTS.md`, "Browsers"; [Supported browsers](../../dev/en/reference/browsers-and-file-urls.md#supported-browsers)): the current Firefox ESR and current Firefox, the two newest Chrome. "Only features available in the current Firefox ESR"; `build.target` is `firefox153`. The spec plans File System Access in Chromium with a download elsewhere (`docs/SPEC.md:31`), and `controls.md` already uses a feature with a fallback (`position-area`, `docs/dev/en/reference/controls.md:128`); call 37 writes down how the rule reads for such a feature.
- **Worker** ([Worker](../../dev/en/reference/architecture.md#worker)): "Messages in both directions are plain objects …; a file's text travels as a string. Messages must not carry Blobs." The page imports values only from `src/engine/days.ts`, `src/engine/weight.ts`, `src/engine/file/text.ts` and `src/engine/counting/leave.ts` ([Engine](../../dev/en/reference/architecture.md#engine)).
- **Size budget:** the HTML stays under 614,400 bytes (`MAX_BYTES`); today it is about 309 KB.
- **i18n, Sizes, Security, Dates, Performance:** ICU catalogs in both languages, no sentence concatenation; rem for everything that holds text; no `{@html}`; no `Date` in the engine; engine code that processes input of variable size gets a perf scenario in the same commit, and the baseline is never raised without the maintainer.

## Approaches

### A rule set opened from a file, before the wizard exists

The spec says "a rule set opens for editing: calendar with required work and calendar sources, without plan and allowance" (`docs/SPEC.md:158`). Editing is not in this package, and making a plan from a rule set is "New → From rule set", which needs the wizard.

1. **A read-only rule set view.** The calendar of one year with required work and sources, no allowance, no leave input. It needs a period the file doesn't have ("A rule set alone can't be computed: it has no period", [Rule sets](../../dev/en/reference/file-format.md#rule-sets)), a year switch, and a choice of the federal state, because `planInput` requires one (`src/engine/file/model.ts:79`) and five of the seven example rule sets have none. Every leave gesture, the allowance display and the problems would need a "no plan" mode. Most of that is the wizard's and the editor's work, and the editor will change it again.
2. **Check the rule set, then say what is possible.** Opening a rule set runs the same two steps, shows its report and hints, and ends with a notice: this is a rule set; restlos can't plan with it or edit it yet. The current screen stays. A rule set author gets exactly what a hand-written file needs, the full report, and nothing is built twice.
3. **A plan from the rule set with defaults** (the current calendar year, allowance 0). It makes up the personal parts that the spec has the wizard ask for ("First start", "With 'From rule set' …"), and Save would write them.

**Pick: 2.** It replaces the refusal `notAPlan` (issue 0030 (open real files in the UI: rule sets and the read report)) with a real result, and it adds no screen that the wizard and the editor would rework. Option 1 is rejected for its size and its state choice; option 3 because it invents personal data.

### Opening in the worker: one worker for each file

Reading is one synchronous `readFile` call, so the only way to cancel it is to end its worker. Today one worker holds the open plan (`Session` in `src/ui/worker/session.ts`); ending it would lose that plan.

1. **One engine worker per open file.** Every Open starts a fresh worker (`startEngine`). The old one keeps the current plan until the user accepts the new file ("OK" or "Open without these parts"); then the old worker stops and the new one is the session. Cancel at any step stops the new worker. The check runs in steps that yield to the worker's event loop, so a Skip message arrives between rules.
2. **A separate reader worker that hands the model over.** It reads and checks, then posts the loaded model to the page, which posts it to the session worker. The model travels twice, the session takes a model it didn't read, and `positions` is a `Map` that must be flattened.
3. **Read in the session worker; Cancel only after reading.** Cancel during reading would have to wait for the largest file (target under 2 s with the check, [Limits](../../dev/en/reference/file-format.md#limits)), which breaks "Cancel stops opening".

**Pick: 1.** Every step can be cancelled at once, the old plan is never touched by a file the user didn't accept, and the worker that read the file is the one that keeps it. The cost is one worker start per Open.

### Saving per browser

1. **File System Access where it exists, download elsewhere.** In Chromium, `showOpenFilePicker` on Open, `getAsFileSystemHandle` on a drop and `showSaveFilePicker` on Save as give a handle; Save writes through it and the name stays. Without the API, or when it fails, Save downloads `Name.revN.urlaub.json`. This is the spec.
2. **Download in every browser.** Simple and uniform, but Chrome users collect copies, against the spec's row Save.
3. **File System Access only for Save as**, download for Save. Half of each.

**Pick: 1**, feature-detected (`"showOpenFilePicker" in window`), with the download as the fallback for every failure other than the user cancelling a picker. The API was never used from `file://` (feasibility S7); the automated tests stub it, and the real dialogs go into the person-only checks below.

### Where the unsaved state lives

1. **In the worker, against the last saved leave.** The session already reports `changed` against the leave the file was opened with (`PlanState.changed`). It becomes "against the leave last saved": a save commits the new baseline. Undo back to the saved state clears the marker, as in editors that compare content.
2. **A page-side counter** of changes since the last save. It duplicates what the worker knows and gets undo wrong.

**Pick: 1.** The page shows the marker, the prompts and `beforeunload` from `state.changed`. The page keeps only what the worker can't know: the file's name, its handle and the time of the last save.

### Issue 0051: mandatory leave on time without work

1. **A problem** for mandatory leave that overlaps none of the work on a day with required work, naming its rule or source, the mirror of `leaveOnFreeTime` for own leave.
2. **A default part that follows the work:** mandatory leave without `part` starts at the edge the work reaches.
3. **A warning of the rule check:** rejected in the issue itself, because the check can't see the other rules, the sources and the work week of each day.

**Pick: 1.** Option 2 changes what a default means from file to file and still leaves the reference's own example pair silent: `christmas-eve` (`requiredAtMost` ½) with `christmas-eve-noon` (`mandatory` ½ with an explicit `part: "end"`, [Examples](../../dev/en/reference/day-rules-format.md#examples)). A problem catches both, keeps every file computing as before, and has a precedent the user can't fix on the day either: `conflictingForcedRules` names its rules. The issue's counter-reason, that the user can't fix mandatory leave on the day, is met by the sentence: it says to look at the rule or source. Problems block nothing ([Problems](../../dev/en/reference/problems.md)).

### Issue 0017: where a JSON syntax error is

1. **The engine finds it.** When `JSON.parse` fails, a small linear scanner of the JSON grammar finds the first offending character and `notJson` carries `data.line` and `data.column`.
2. **Parse the browser's error text.** Each browser words it differently, also by locale.
3. **No position.** People who edit files by hand are the main readers of the report ([Why reading works this way](../../dev/en/explanation/file-format-choices.md#why-reading-works-this-way)).

**Pick: 1.** It runs only after `JSON.parse` failed, so valid files cost nothing.

## Calls

Each call is undoable and keeps to the reference and the spec unless it is marked as the maintainer's.

### Engine

1. **Problem `mandatoryOnFreeTime`** (issue 0051). Reported for a day in the period with required work above 0, once per day, when at least one piece of mandatory leave (from a day rule or a calendar source of type Mandatory leave) overlaps none of the day's work. It carries `ruleIds` and `sourceIds` of those pieces. The overlap is with the work, not the charge: mandatory leave on work that another plan's leave covers costs nothing but is not reported. Mandatory leave on a day without required work (a closure across a holiday or a weekend) is not reported. Order: after `leaveOnFreeTime`. Source: issue 0051, notes; `src/engine/counting/plan.ts:137`; [Kinds](../../dev/en/reference/problems.md#kinds). Sentence (both catalogs, wording through the UI texts how-to): it says the mandatory leave lies on time that is off anyway and names the rule or source to look at, by label from `PlanMeta.rules` and `PlanMeta.sources`. Expected: every file in `examples/` computes as before, because `muster-ag-2027`'s `christmas-eve` lies on a full working day and 24 December 2028 is a Sunday without required work; `npm run plan` on each file confirms it, as issue 0051's last criterion asks.
2. **The press fix** (issue 0048, last criterion). A press on a booked part of a fully booked day that also has time without work shrinks own leave from the edge where the time without work lies, so the parts with work on the other side stay booked; on a day without time without work the nearer-edge rule stays. The three cases of the criterion are the unit tests. Check `reach` (the drag) against the same cases. Source: issue 0048, notes; `src/ui/calendar/leave-switch.ts:284`.
3. **A report entry names its part** (issue 0017). `ReportEntry` gets an optional `subject`: `{ id?: string; name?: Text; date?: string }`, taken from the raw text of the list entry the path lies in: a rule (`id`, `label`), a source (`id`, `name`), a source entry (`date`, `name`), a template (`id`, `name`), a leave day, override or note (`date`), a reference (its key as `id`). Each value is used only when it is itself valid (ID syntax, a valid text within its limit, a valid ISO date); otherwise it is left out. One pass over the finished report, also for `invalidCore`. Source: issue 0017, "Naming a dropped part"; [Reading](../../dev/en/reference/file-format.md#reading), which says the report carries no sentences, so `subject` holds values, not text. Hints get the same subject in the worker, from the loaded file. In the worker protocol the check's hints get a type of their own, named after `CheckEntry` (for example `CheckHint`): `Hint` in `src/ui/worker/protocol.ts:58` is the gesture hint.
4. **`notJson` with a position** (issue 0017). `data: { line, column }`, both from 1, the column in code points, after a leading byte-order mark is skipped. A property test holds the scanner to `JSON.parse`: it finds an error exactly when `JSON.parse` throws.
5. **The check in steps.** `checkRules` keeps its contract; the engine adds a generator (for example `checkSteps(file, positions)`) that yields after each rule or match entry, and `checkRules` runs on it. The worker runs steps until a time slice is used, then yields, so Skip arrives. Source: "Skip opens the file without the hints" (`docs/SPEC.md:204`).
6. **Perf scenarios** (`AGENTS.md`, "Performance"): `read:notJsonAtEnd` (a large text whose syntax error is at its end) and `read:manyDroppedEntries` (2000 invalid leave days, each with a subject). A third new scenario, `readAndCompute:mandatoryOnFreeTime`, covers the new problem with many days of mandatory leave on time without work; the fixture of `readAndCompute:limitsPlan` stays as it is, because changing a fixture changes its count against the baseline for reasons other than the code. The existing `check:` scenarios cover the steps.

### Opening

7. **Size first, on the page.** Before `file.text()`, a file with `size` over `LIMITS.fileBytes` is refused with the `tooLarge` message without being read. The page may import `LIMITS` from `src/engine/file/limits.ts`, which imports nothing; [Engine](../../dev/en/reference/architecture.md#engine) adds it to the page's list. The engine checks the UTF-8 length again.
8. **The picker.** The Open button opens the file picker directly, inside its click. In Chromium it is `showOpenFilePicker` (one file); elsewhere a hidden `<input type="file">`. `accept` and the picker's `types` name `.json` and `application/json`: matching the compound extensions `.urlaub.json` and `.regeln.json` is unverified (issue 0024, proposal 9). The app reads the file's kind from `kind`, never from its name.
9. **Ctrl+O** opens the app's Open dialog, a modal dialog whose focused button "Choose file…" opens the same picker. It also takes a drop. Source: `docs/SPEC.md:158`, feasibility K2.
10. **The drop.** `dragover` and `drop` are caught on `window` at all times, so no drop navigates away (feasibility K4). While a drag that carries files is over the page, an overlay says that dropping opens the file. Exactly one file opens; several files or no file give one message. A drop while a modal dialog other than the Open dialog of call 9 is open is caught and ignored. In Chromium, `getAsFileSystemHandle` is called inside the drop event (the items are gone after it), so a dropped file can be saved back.
11. **Unsaved changes before Open.** With unsaved changes, Open (button, Ctrl+O dialog, drop) first asks "Save / Don't save / Cancel"; for the button and Ctrl+O before the picker opens, for a drop after the file is in hand. Source: `docs/SPEC.md:166`.
12. **One worker per open file**, as picked above. The page sends the text; the new worker reads (an indeterminate bar), checks (a bar with "rule n of N", from `checkCount`), and posts progress at most once per percent. The current plan stays on screen and usable behind the modal dialog until the new file is accepted.
13. **The open dialog** opens at once with the reading bar ("a progress bar from the start", `docs/SPEC.md:204`). Reading: Cancel. Checking: Skip and Cancel; Skip adds `checkSkipped`. Afterwards it lists the report and the hints together: Errors, then Warnings, then Infos, each in reading order. With an Error: "Open without these parts" and "Cancel", and a sentence that these parts are not loaded and will be missing when the file is saved. Without an Error: "OK". With an empty list, the dialog closes by itself and the file is open. The bundled example opens without the dialog, as today; a test keeps its report and hints empty.
14. **A list entry** shows the code's sentence, the subject in the UI language (`textFor`), and the path in the text for people who edit by hand. A `notJson` refusal says the line and column. The worker sends at most 500 entries, after sorting, and the total; the dialog says how many more there are. Reason: a 10 MB file can produce a report far longer than anyone reads, and every entry is still in the file.
15. **Refusals.** Every refusal code has one sentence; `limitExceeded` one per `data.limit`; `newerSchema` says the file was made with a newer restlos; `settingsNotSupported` says device settings can't be imported yet. `invalidCore` lists every Error with the same entries as above. A refusal leaves the current screen as it was.
16. **A rule set** (approach 2 above): the same steps and list, then the notice that it is a rule set and that restlos can't plan with it or edit it yet, with "OK". `PlanState` is not created; the new worker stops. Its Errors are listed without "Open without these parts".
17. **The open dialog's form.** A new control `Dialog.svelte`: a modal `<dialog>` in the middle of the window (`showModal()`), with an accessible name, the focus on its first control, Escape as Cancel (and as OK where OK is the only choice), the focus back to the opener. [Dialogs and popovers](../../dev/en/reference/controls.md#dialogs-and-popovers) gets a third component. Neither the Popover nor the Sheet fits a modal choice in the middle of a desktop window. The unsaved prompt uses it too. It gets a gallery section, screenshots and the axe check.
18. **The start screen** gets "Open file" (`start.openFile`) before "View example". "View example" stays the primary button until New exists: someone without a file needs the example first, and the area keeps one primary button. Ctrl+O and the drop work on the start screen too.

### Errors on the main screen (issue 0035)

19. `#change`, `preview` and `previewDay` catch failures and set `app.engineError`; no unhandled rejection is left. The main screen shows it in one `role="alert"` line, cleared by the next successful change. Save failures use the same line with their own text.
20. **A dead worker is not restarted.** Its alert says to reload the page and that unsaved changes are lost. Restarting would need the plan, which only the dead worker held; the recovery copies of the next package catch this case. Source: issue 0035, notes ("Decide whether a dead worker is restarted …").

### Saving

21. **Save in the worker.** The session gets a save request (`same` or `copy`) that returns the text from `writeFile`, the revision, the `id` and a token for the leave it wrote, without committing. After the write succeeds, the page sends "saved" with the token, and the worker commits: the saved file's `id`, `revision` and leave become the baseline of `changed`. A failed or cancelled write commits nothing. `revision` is raised by 1 and stays at `Number.MAX_SAFE_INTEGER`. Save as gives a new `id` from `crypto.randomUUID()` (a secure context on `file://`, feasibility S1) and revision 1. [Engine](../../dev/en/reference/architecture.md#engine) lists every import the worker gains in this package: `checkCount` and `checkSteps` (plan 2), `prepareSave` and `writeFile` (plan 3). After "Open without these parts" the session counts as changed from the start, until the first save: the open plan differs from the file on disk.
22. **Input waits while saving**, as it does during an apply (`applying`), so the written leave is the one on screen.
23. **Chromium:** Save with a handle requests `readwrite` permission if needed, inside the click, and writes through `createWritable`; the name stays. Following issue 0024's proposal 6, Open asks for read and write together, right after the picker, inside the same click, so the first Save doesn't prompt; if the browser refuses then, Save asks again. Save without a handle (the example, a file from the input) is Save as. After "Open without these parts" the file keeps no handle, so its first Save is Save as: writing over the file in place would lose the dropped parts for good ([Loaded with a report](../../dev/en/reference/file-format.md#loaded-with-a-report): saving writes only known keys), and the picker lets the user overwrite it on purpose. Save as uses `showSaveFilePicker` with the suggested name. Every failure other than the user's cancel falls back to the download.
24. **Download** (Firefox, and the fallback): a Blob URL and an `<a download>`; the download counts as saved at once, because the page can't know whether a save dialog was cancelled. Feasibility S8: the name is kept with the default download setting.
25. **Names.** The base name is the opened or last saved file's name without its extension (`.urlaub.json`, `.regeln.json` or `.json`, any case), without a browser's copy suffix such as `(1)` before an extension, and without a trailing `.revN`. Save: `Base.revN.urlaub.json`. Save as: `ContractName_Year.urlaub.json`, the contract name in the UI language, Year the year of the period's first month; without a contract name `restlos_Year.urlaub.json`, language-neutral like `restlos.einstellungen.json`. **Safe characters:** NFC; letters, marks, digits, space, `-`, `_`, `.`, `(` and `)` are kept; every other character becomes `-`; runs of spaces and `-` are collapsed; leading and trailing dots, spaces and `-` are cut; the base is cut to 100 code points; an empty base becomes `restlos`; a Windows device name (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9`, any case) gets `_` appended. Source: "Threats and countermeasures" (`docs/SPEC.md:444`). Page code in `src/ui/files/`, with unit tests.
26. **Close** (File menu): with unsaved changes the prompt, then the start screen; the worker stops, and name, handle and state are cleared.
27. **The prompt** "Save / Don't save / Cancel" (`Dialog.svelte`). "Save" runs Save (in the example, Save as own file) and continues only after it succeeded.
28. **`beforeunload`** is registered only while `changed` is true (issue 0024, proposal 3). The recovery copy on `visibilitychange` is the next package's.
29. **The unsaved marker and the file status** (issue 0024, proposal 2, changed). `document.title` is `• Name – restlos` with unsaved changes and `Name – restlos` without; Name is the file name, or the contract name for the example. Beside the title, the toolbar shows a status line: the file name, then "unsaved changes", or "saved at 14:32" after a save in this session (downloaded: "downloaded at 14:32"). It is text, not a button: Save is next to it, and a second Save control would be a duplicate. The example keeps its note "Example – changes are not saved".
30. **Where the download went** (issue 0024, proposal 5). After the first download in a page session, a note under the toolbar says the file is in the downloads folder, and how Firefox can ask where to save ("Always ask you where to save files" in the settings, so the old file can be overwritten). It has a close button and doesn't come back in that page session. It shows only on the download path.
31. **Ctrl+S** saves on the main screen; in the example it is Save as own file. Ctrl+S and Ctrl+O are taken over (`preventDefault`) on both screens and while no modal dialog is open; with a dialog open they do nothing. They work also when focus is in a control. They go into `shortcut` in `src/ui/state/keys.ts`; Cmd works like Ctrl.
32. **The example.** Its Save button reads "Save as own file" and does Save as: a new `id`, revision 1, the suggested name `ContractName_Year.urlaub.json`. After it, the plan is an own file and the note goes. `PlanMeta` is documented as not changing while the file is open (`src/ui/worker/protocol.ts:31`), so whether a plan is the example moves into the page's file state, or the doc comment changes: the builder's choice. Source: `docs/SPEC.md:316`.

### Toolbar

33. **Buttons and the File menu.** On the wide toolbar: "Open" and "Save" as buttons with icon and text, and "File" as a button that opens its plain buttons "Save as" and "Close" in the same two forms as the More menu: a popover with a fine pointer, a bottom sheet with a coarse one ([More menu](../../dev/en/reference/controls.md#more-menu)); no `role="menu"`, as [Settings switches](../../dev/en/reference/controls.md#settings-switches) says the app has no menu items. New icons from lucide-static 1.60.0: `folder-open.svg` and `save.svg`, with their REUSE entries (Feather-derived or not, as `REUSE.toml` records).
34. **Compact toolbar.** Save stays on the bar as an icon button; Open, Save as and Close move into the More menu, which then also holds the file commands. Reason: the spec keeps only Save visible on the phone (`docs/SPEC.md:322`), and the compact bar has no room for another icon button at 375 px.

### Person-only checks and the maintainer's calls

35. **Person-only checks** go into a proposed `waiting` issue (below): the File System Access dialogs from `file://` in Chrome (S7), Enter on "Choose file…" in the Firefox ESR, Firefox's "Override Keyboard Shortcuts" set to Block (K3), and the download name with "Always ask where to save files" (S8). The automated tests stub the API and use Playwright's file chooser and download events.
36. **Reserved for the maintainer: the perf baselines.** The new scenarios start without a baseline (`noBaseline` is a notice, not a failure, `scripts/perf-verdict.ts`). Writing their baselines, and any rise over 5 % of an existing scenario, is "raising the performance baseline" (`AGENTS.md`, "Decisions"). Parked in a proposed `waiting` issue (below); plans keep the engine changes cheap so that no existing count rises over 5 %.

37. **A feature beyond the Firefox ESR.** The rule "only features available in the current Firefox ESR" (`AGENTS.md`, "Browsers") reads: every function of the app works with what the current ESR has; a feature only newer browsers have may add to it behind feature detection, with the ESR path complete. File System Access (Chromium) and `position-area` (`controls.md`) are such features. Plan 3 writes this reading into [Browsers and file URLs](../../dev/en/reference/browsers-and-file-urls.md) and adds the clause to the "Browsers" rule in `AGENTS.md`. Source: `docs/SPEC.md:31` plans File System Access with a download elsewhere; the reading is undoable and keeps to the spec. Not reserved: it changes no security rule and no agent permission.

No other call is reserved: no new package, no licence change, no change to the security rules or the agent permissions, no logo or icon design (the new UI icons are Lucide's, not the app's icon of issue 0060 (logo and icon)).

## Scope per plan

Three plans, each on its own branch from `wp-real-files`, merged back with `git merge --no-ff`.

### Plan 1, `real-files-engine`: engine and leave bar prerequisites

Builds calls 1 to 6.

- **Tests:** unit tests for `mandatoryOnFreeTime` with the exact pair of issue 0051 on 24 December 2027 (both rules without `part`), with an explicit `part: "end"`, with a source of type Mandatory leave, on a closure over a holiday (not reported), and on work covered by another plan (not reported); the three press cases of issue 0048 and the same for `reach`; `subject` for every kind of list entry, with invalid ids, names and dates left out; the scanner against `JSON.parse` with fast-check, and line and column cases with a byte-order mark, CR LF and astral characters; `checkSteps` gives the same entries as `checkRules`. The example tests still pass unchanged.
- **Perf:** `read:notJsonAtEnd`, `read:manyDroppedEntries`, `readAndCompute:mandatoryOnFreeTime`.
- **Docs:** [Kinds](../../dev/en/reference/problems.md#kinds) and its sentence table; [Part](../../dev/en/reference/day-rules-format.md#part) says how mandatory leave on time without work is reported; [Reading](../../dev/en/reference/file-format.md#reading) (the `subject`, `notJson` with `data.line` and `data.column`) and [Checking](../../dev/en/reference/file-format.md#checking) (the steps); [Day detail](../../dev/en/reference/day-detail.md) for the press if its leave bar section describes it; the reasons in `docs/dev/en/explanation/counting-choices.md` and `file-format-choices.md`.

### Plan 2, `real-files-open`: open

Builds calls 7 to 20 and the Open button of call 33.

- **Builds:** the protocol's progress, skip and opened messages; one worker per open file in `client.ts` and `app.svelte.ts`; `Dialog.svelte`; the Open dialog, the open dialog with its list, the refusals, the rule set notice; the drop overlay; Ctrl+O; "Open file" on the start screen; the Open button; the prompt before Open over unsaved changes, wired to the `changed` flag, with "Don't save" and "Cancel" (plan 3 adds "Save" when saving exists, so no choice is offered that doesn't work); the alert of issue 0035.
- **Unit tests:** the session's open with report, hints, Skip and a rule set; the client's progress and stop; sorting and the cap of 500.
- **e2e** (Chromium, Firefox, WebKit, `file://`): open through `setInputFiles` and Playwright's file chooser; in Chromium also through a stubbed `showOpenFilePicker` (`addInitScript`), and with the stub removed; a drop of one file, of two files, and of text, with the URL unchanged after each (K4); Ctrl+O opens the dialog with the focus on "Choose file…" and Enter fires the file chooser; a plan with Warnings (OK), with Errors ("Open without these parts", and Cancel keeps the previous plan), `invalidCore` with its list, `notJson` with line and column, `tooLarge` from a file of 10 MB + 1 byte, `newerSchema`, `settingsNotSupported`, a rule set; a file with many rules shows "rule n of N" and Skip opens it with `checkSkipped`; Cancel; a plan in quarters opened from a file (`min-unit.spec.ts` can then use real files); the 0035 failure by intercepting `postMessage`, as `e2e/tiles.spec.ts` does, with `expectNoPageProblems`; both languages; axe on the open dialog and the prompt; the gallery section of `Dialog.svelte`.
- **Docs:** a new reference page `docs/dev/en/reference/file-operations.md` (Open, the Open dialog, the drop, the open dialog and its list, refusals, rule sets); the moves of the built parts: the Open row and the "Exactly one file" bullet of "File operations", the Loading, Refused at once and Refused with a list bullets of "Sharing and validation", Ctrl+O and the drop of "Built-in help", the Open button of "Controls, icons and fonts", "the user's files only come in via the file picker or drag and drop" of "Delivery format"; each section's status line and issue 0055's row updated in the same commit. Also [Start screen](../../dev/en/reference/start-screen.md), [Keyboard shortcuts](../../dev/en/reference/keyboard-shortcuts.md) (a "File" table), [Controls](../../dev/en/reference/controls.md) (`Dialog.svelte`, the Open button, the sentence on the start screen), [Architecture](../../dev/en/reference/architecture.md) (one worker per file, the page's `LIMITS` import, the worker's imports), [Accessibility](../../dev/en/reference/accessibility.md) (the alert line, the dialog), [Security](../../dev/en/reference/security.md) (the size check before reading), [Test strategy](../../dev/en/reference/test-strategy.md) (the stubs); `docs/dev/en/explanation/ui-principles.md` loses "while Open file and New are not built"; the reasons for one worker per file in `architecture-choices.md`.

### Plan 3, `real-files-save`: save

Builds calls 21 to 32, the rest of 33 and 34, and call 37.

- **Builds:** the session's save and saved; Save, Save as, Close; the File menu and the compact toolbar's file commands; File System Access writing and the download; names; the unsaved marker, the status line, the prompt's Save choice, `beforeunload`; the download note; Ctrl+S; the example's "Save as own file".
- **Unit tests:** save and commit, a cancelled write, the changed state after "Open without these parts", `revision` at `Number.MAX_SAFE_INTEGER`, Save as with a new `id`, `changed` after undo back to the saved state; names: `.revN` replaced, copy suffixes, every unsafe character, device names, the length cut, an empty name; Ctrl+S and Ctrl+O in `shortcut`.
- **e2e:** in Firefox and WebKit, Save downloads `Name.rev2.urlaub.json` with revision 2 inside, and reading it back gives the same plan; a second Save gives `.rev3`; Save as suggests `ContractName_2027.urlaub.json` with a new `id` and revision 1; in Chromium, a stubbed handle receives the write and the name stays, a refused permission falls back to the download, a cancelled `showSaveFilePicker` changes nothing; the title gets `• ` after a change and loses it after Save and after undo to the saved state; Close and Open with unsaved changes ask, and Cancel keeps everything; `beforeunload` fires after a change (Playwright's `runBeforeUnload`); Ctrl+S; the example's "Save as own file", after which the note is gone; the compact toolbar at 375 px; axe on the File menu.
- **Docs:** `file-operations.md` gets Save, Save as, Close, names and the unsaved state; the moves: the Save, Save as and Close rows and the unsaved bullet (Open and Close prompts; New stays planned) of "File operations", the saving bullet of "Delivery format" into [Browsers and file URLs](../../dev/en/reference/browsers-and-file-urls.md), Ctrl+S, the menu-only commands that are built and "View example: Save as own file" of "Built-in help", the File menu of "Controls, icons and fonts", the file names row of "Threats and countermeasures" into [Security](../../dev/en/reference/security.md); [Start screen](../../dev/en/reference/start-screen.md) ("Changes to the example are lost" becomes "until saved as an own file"); [Files](../../dev/en/reference/files.md) stays true (nothing in the browser); the reasons in `security-choices.md` (safe names) and `delivery-format.md` (the download note).

## Issues

- **Plan 1** closes issue 0051 (mandatory leave that lies wholly on time without work is silent). It ticks the last criterion of issue 0048 (a calendar key for finer leave steps, and the smallest leave unit in the contract dialog), which stays open for the key and the contract dialog. It closes the engine half of issue 0017 (messages in the open dialog).
- **Plan 2** closes issue 0017 and issue 0035 (engine failures are silent on the main screen). It ticks the read report criteria of issue 0030 (open real files in the UI: rule sets and the read report) and rewrites its first criterion: a rule set is checked and named; planning with it and editing it come with New → From rule set and the rule set editor. Issue 0030 stays open for that. It narrows issue 0025 (browser behaviour left untested by the feasibility run): K4 and the Ctrl+O dialog are automated, and its S7, Ctrl+O in the ESR, K3 and S8 points move to the new waiting issue.
- **Plan 3** decides proposals 2, 3, 5 and 6 of issue 0024 (UX proposals for the UI branch) in its notes: 2 adopted with the status line as text, 3 adopted for `beforeunload` (the recovery copy waits for the next package), 5 adopted, 6 adopted. The issue stays open for proposals 1, 4, 7, 8 and 9.
- Each plan sets `status: in-progress` and `branch: wp-real-files` on the issues it works on, and `done`, `closed:` and `branch:` in the commit that finishes them.

### Proposed waiting issues

Take the next free numbers when they are written (0066 and 0067 at the time of writing).

- **Manual checks of opening and saving files** (`status: waiting`, area UI). Question: do the File System Access dialogs and the Firefox settings behave as the design assumes? Checks, each a few minutes, guided one step at a time: (a) Chrome from `file://`: Open, then Save writes back into the same file without a second prompt; after a reload the file must be opened again; (b) Firefox ESR: Ctrl+O, then Enter on "Choose file…" opens the picker; (c) Firefox with "Override Keyboard Shortcuts" set to Block: the Open and Save buttons still work; (d) Firefox with "Always ask you where to save files": Save offers `Name.revN.urlaub.json` and can overwrite the old file. Options per check: confirmed, or a finding that changes the reference. Recommendation: run (a) and (b) before the package's hand-off, (c) and (d) before the release.
- **Perf baselines for the new scenarios** (`status: waiting`, area performance). Question: may the baselines of `read:notJsonAtEnd`, `read:manyDroppedEntries` and `readAndCompute:mandatoryOnFreeTime` be written, and any other change the plans couldn't avoid? Options: (a) approve with `npm run perf -- --update` and record the approval in the commit message; (b) ask for a cheaper implementation first. Recommendation: (a) for the three new scenarios, since they only add counts; (b) for any existing scenario that rises over 5 %.

## What's left to the builder

- The catalog keys and the exact wording, through the UI texts how-to, with the glossary's terms (Pflichturlaub = Mandatory leave).
- The layout of the open dialog, the status line, the drop overlay and the download note at each width, within [Screen sizes](../../dev/en/reference/screen-sizes.md).
- The time slice of the check steps and the progress throttle.
- The exact shape of the protocol messages and the client's API.
- Whether the picker's `types` accept the compound extensions in Chromium; if not, `.json` alone.
- Which of the new icons are Feather-derived for `REUSE.toml`.
- Where `app.svelte.ts` splits: the file state may move into its own module under `src/ui/state/`.

## Dated side work

Issue 0021 (move the dev shell to NixOS 26.11) must land before CI fails on 2026-12-16. It goes with issue 0022 (move the CI runners to Ubuntu 26.04) and issue 0054 (the ESLint update for the npm audit findings in dev tools, installable from 2026-11-27) on a small branch of its own in early December, between these plans or after them. Not designed here.

## Plan 1 result: `real-files-engine`

Merged into `wp-real-files` as `af05132` on 2026-11-21, after task reviews of all six tasks (Task 1 with one fix round: the allowance panel dropped the message arguments of the new select and would have crashed), a final review and one fix wave (`b77fad8`).

Rulings made during the plan, each with what it costs if wrong:

- Issue 0051 is solved with the problem `mandatoryOnFreeTime`, not by changing what a missing `part` means, as the approach above says: it also catches the reference's own example pair with an explicit `part: "end"`. Cost: a new problem kind, removable.
- The perf scenario `readAndCompute:mandatoryOnFreeTime` puts n pieces of mandatory leave on every day of a six-month plan, so its growth (1.43) can catch a quadratic step in the new code (a planted one gave 3.29 and failed the gate). Cost: none; it has no baseline yet (issue 0066, waiting).
- The drag on a full day with time without work reaches from the work side, like the press; the task review found the gap, and the fix wave closed it with tests instead of only recording it. Cost: one behaviour change without its own task review.
- `readAndCompute:limitsPlan` sits at +3.5 % of its baseline since the report entries got their subject (most likely a JIT effect; the pass runs only on non-empty reports); about 1.5 % headroom is left, and issue 0066 says so. Cost: plan 2 must keep the worker's open path out of that scenario or keep it cheap.

For plan 2: the check hints get their subject in the worker from the loaded file (call 3); `problemRow` lives in `src/ui/calendar/problems.ts` and takes the plan's `meta`.

## Plan 2 result: `real-files-open`

Merged into `wp-real-files` as `d9c8a2b` on 2026-11-21, after task reviews of all nine tasks (fix rounds in Tasks 1, 2, 3, 7 and 8), a final review and one fix wave (`da946d3`). `npm run check` passed with 1747 tests; the full e2e run at `05b0816` passed in Chromium and Firefox (765) and WebKit (205, one flaky scroll test, made to wait for the scroll in the fix wave).

Rulings made during the plan, each with what it costs if wrong:

- The app tests that need Svelte runes live in `tests/ui-dom/`, which `tsconfig.ui.json` type-checks with svelte-check. Cost: a second test folder.
- The e2e tests can't import `readFile` (Playwright fails on the holiday JSON imported without an import attribute), so the files they send and the values they expect sit in `tests/fixtures/open-files.ts`, and a unit test holds them to `readFile`. Cost: none.
- The Chromium failure of "Enter on Choose file… opens the file chooser" was a race in the tests (the wait began after the key), not the focus moving after the input's click: with the focus fix in place it stayed, with the wait moved before the key it was gone with or without the fix. The focus fix was reverted. Whether the dialog's late focus return drops a real chooser is check (e) of issue 0067 (manual checks of opening and saving files). Cost: if a person sees the chooser dropped, `Dialog.svelte` and `Sheet.svelte` must give the focus back synchronously when their owner closes them.
- Every drop on the page is prevented, also text and links, because an uncaught link drop navigates away; dropped text gives the one-file refusal. Issue 0068 (text drops into text fields once the app has them) changes that when the first text field comes. Cost: plan 3 adds no text field, so none yet.
- The engine alert lies over the top of the calendar in a zero-height slot of the sticky area, like a wrapped hint line, and the bottom sheets show it too through `SheetStatus`; a second failure is announced again. Whether Orca speaks it is check (f) of issue 0067. Cost: it covers the first row of the calendar while it shows.
- `folder-open.svg` came from the lucide-static 1.60.0 tarball in the local npm cache, checked against its integrity hash, instead of a new download; it is Lucide's own (ISC), since Feather 4.29 has `folder`, `folder-minus` and `folder-plus` but no `folder-open`. Cost: none, the same file.
- Task 9 (the waiting issue, issue texts and the full e2e run) had no task review of its own; the final review read issue 0067 and found the real drag check missing, which the fix wave added as check (g). Cost: none left.
- A file picked through `showOpenFilePicker` whose `getFile()` fails is refused as unreadable; the file input is the fallback only for a picker that fails before a file is chosen. Cost: none.

For plan 3:

- `app.file` holds the open file's name and, in Chromium, its handle (`FileHandle`, or a promise of it from a drop); Save writes through it. `fileCommands` in `src/ui/files/commands.svelte.ts` has `#guarded`, the prompt over unsaved changes (`UnsavedPrompt.svelte`, today "Don't save" and Cancel), `closeNow` and `CHOOSE_DIALOG_ID`; `Dialog.svelte` takes an `id`.
- `save.svg` from the same lucide-static 1.60.0 tarball: take it from the npm cache the same way and check the integrity hash; Feather 4.29 has `save`, so it is MIT, with the Feather entries in `REUSE.toml`.
- On the wide toolbar, the language switch already wraps onto a second line in German at the gallery's 1280 px; Save and File add to that bar (call 33). Decide how the wide bar looks with all of them before building, not from the screenshots.
- Each wait for a browser event in an e2e test (file chooser, download, dialog) starts before the action that triggers it.
- `readAndCompute:limitsPlan` still has about 1.5 % headroom (issue 0066); saving runs in the worker, so keep the write path out of that scenario.

## Plan 3 result: `real-files-save`

Merged into `wp-real-files` as `66bdcfb` on 2026-11-21. Every task of the eight was reviewed; Tasks 4, 5 and 6 had one fix round each. A final review followed, with one fix wave (`0016d01`) and a sentence the re-review asked for (`a240948`). `npm run check` passed with 1823 tests. The full e2e run at `3ee4e6a` passed: 833 in Chromium and Firefox, 225 in WebKit, with no repeats.

Rulings made during the plan, each with what it costs if wrong:

- **Save without a handle in Chromium** asks where to save, with the Save name `Base.revN.urlaub.json`. The `id` stays and the revision rises. Only Save as, and the example's "Save as own file", give a new `id`. Cost: one branch in `app.save`.
- **"Save" in the prompt before Open** shows the Open dialog after the save, not the picker. The browser's user activation may have expired by then. Cost: one extra click.
- **`PlanMeta.example`** stays in the worker. The commit of a copy sets it to `false`, and the doc comment names this as the one change. Cost: a doc comment.
- **The wide toolbar's groups:** file, view, edit and settings. The bar wraps between groups, and a group wraps inside only when it alone is wider than the bar. That happens with the German view group on the narrowest wide bar. The groups are not set apart by spacing, which would have rewritten 58 baselines again. Cost: a CSS change and its screenshots.
- **The hint line names every save:** "Gespeichert als …" or "Heruntergeladen als …". The status line on the toolbar is plain text and is not announced. Cost: one status kind.
- **A drop's handle promise** is replaced by the handle once it resolves. While the promise is still pending, Save treats the file as having no handle. Cost: none.
- **The download and the save picker take a scope declared by hand.** The unit tests run in Node without a DOM, and no DOM package may be added. `src/ui/files/scopes.ts` checks that the page's `globalThis` fits. Cost: one parameter.
- **After a fallback download, Save keeps the handle and the handle's name.** The next Save writes into that file. The hint line names the download. Cost: the title shows the handle's file.
- **The command is "Datei schließen" ("Close file").** The bottom sheet's own close button is a shared control named "Schließen". "Plan schließen" would be wrong once rule sets open for editing. Cost: one catalog value.
- **The download note** sits under the toolbar in the flow, not in the sticky area. It may push the calendar down once, because it shows once per page session after a download. Cost: a layout move.
- **The status lines of "Built-in help" and "Controls, icons and fonts" stay "planned for version 1."** Everything left in them is planned, as after the Ctrl+O move. Cost: two status lines.
- **The file state lives in `src/ui/state/file.ts`.** It was split out of `app.svelte.ts` at 521 lines. `save()` and `close()` stay in `App`. Cost: none.
- **File names are capped at 200 UTF-8 bytes as well as 100 code points.** 100 CJK letters take 300 bytes, and ext4 takes 255 per name. Cost: shorter names in scripts with long characters.
- **Issue 0067 keeps a Safari check (i)**, although Safari is not supported. The planned phone path will reach Safari users, and Playwright's WebKit turns spaces in download names into underscores. Cost: a check a person may skip.
- **Task 8 had no task review of its own.** It wrote docs and issue text and ran e2e, and the final review read its texts. Cost: none left.

For the hand-off:
- The waiting issues are 0019, 0038, 0059, 0060, 0066 and 0067. Issue 0067 now holds checks (a) to (j).
- Issue 0024 (UX proposals for the UI branch) stays open for proposals 1, 4, 7, 8 and 9.
- Issue 0068 (text drops into text fields) is open.

## Hand-off

**Branch:** `wp-real-files` is built on `wp-docs-rework` at `56d538a`, which is built on `wp-agent-working-mode` at `0fc1994`. The maintainer squash-merges `wp-agent-working-mode` and then `wp-docs-rework`, each rebased onto `main` as its own hand-off says. Then rebase this package with `git rebase --rebase-merges --update-refs --onto main 56d538a wp-real-files`.

**What the package changes:** opening and saving real plan files, in three plans.

- **Engine** (`real-files-engine`):
  - The problem `mandatoryOnFreeTime` (issue 0051, mandatory leave that lies wholly on time without work is silent).
  - The press and the drag on a fully booked day with time without work (the last criterion of issue 0048, a calendar key for finer leave steps).
  - The subject of each report entry (`withSubjects`) and the line and column of a JSON error.
  - `checkSteps`, which lets the check run in slices.
  - Three perf scenarios without a baseline (issue 0066, perf baselines for the new scenarios of the real files package).
- **Open** (`real-files-open`):
  - **The worker:** a fresh engine worker for each open, with progress, Skip and Cancel.
  - **The dialog:** the open dialog with the report and the hints (at most 500 listed, "Open without these parts", OK). Also the refusals and the rule set notice.
  - **Ways in:** the Open button, Ctrl+O with its Open dialog, a drop anywhere, and the picker. The picker uses File System Access in Chromium, behind feature detection.
  - **Guards:** the prompt over unsaved changes. Engine failures and a dead worker show in an alert that stays in view and shows over the bottom sheets (issue 0035, engine failures are silent on the main screen).
  - **Docs:** the new reference page `file-operations.md`, and the modal `Dialog` control. Issue 0017 (messages in the open dialog) is closed.
- **Save** (`real-files-save`):
  - **The worker's side:** a save that commits only when the page reports the write with its token.
  - **Names:** safe file names (NFC, a kept set of characters, at most 100 code points and 200 UTF-8 bytes, Windows device names).
  - **Writing:** through the opened file's handle, the save picker or a download, with the fallbacks.
  - **Commands:** Save, Save as and "Datei schließen" (Close file), in the File menu and in the compact More menu; Ctrl+S; the prompt's Save.
  - **The unsaved state:** the `•` in the window title, the status line beside the plan's title, `beforeunload` only with unsaved changes, and the download note.
  - **The ESR rule's reading:** a newer feature may add to a function behind feature detection when the ESR path is complete. It is written into `browsers-and-file-urls.md` and the "Browsers" rule of `AGENTS.md`.
  - **Docs:** the new explanation page `file-operations-choices.md`.
- **Spec moves:** the built parts of "Sharing and validation", "File operations", "Delivery format", "Built-in help", "Controls, icons and fonts" and "Threats and countermeasures" moved into reference pages. Their status lines and their rows in issue 0055 (move the spec into the docs) say what stays planned.

**Calls:** each plan's rulings are under its "Plan N result" above. The work package review moved the reasons of the file operations out of `file-operations.md` into `file-operations-choices.md`, `architecture-choices.md` and `ui-principles.md`. It left the prompt's Save without a word when the worker is dead, because the alert already asks for a reload.

**Parked with status `waiting`:**

- Issue 0066 (perf baselines for the new scenarios of the real files package): may the baselines of `read:notJsonAtEnd`, `read:manyDroppedEntries` and `readAndCompute:mandatoryOnFreeTime` be written? Recommendation: yes, with `npm run perf -- --update`. `readAndCompute:limitsPlan` is at +3.5 % of its baseline.
- Issue 0067 (manual checks of opening and saving files): checks (a) to (j). They cover the File System Access dialogs from `file://` in Chrome, Enter in the Firefox ESR, Firefox's shortcut and download settings, the real file chooser after Enter, Orca on the engine alert, a real drag from the file manager, Save after "Open without these parts", Safari's download names, and the first Save without a prompt. Recommendation: (a), (b), (e), (g), (h) and (j) before the merge, the rest before the release.
- Still waiting from earlier packages: 0019 (the growth check's sensitivity), 0038 (keep what matters from the AI design documents), 0059 (checks before the first publication) and 0060 (logo and icon).

**Issues in progress or open:**

- 0024 (UX proposals for the UI branch): proposals 2, 3, 5 and 6 adopted; it stays open for 1, 4, 7, 8 and 9.
- 0025 (browser behaviour left untested by the feasibility run): narrowed; its person-only points moved to 0067.
- 0030 (open real files in the UI: rule sets and the read report): it waits for New → From rule set and the rule set editor.
- 0048 (a calendar key for finer leave steps, and the smallest leave unit in the contract dialog): it waits for the key and the contract dialog.
- New: 0068 (text drops into text fields once the app has them).
- Issue 0041 ("Review Focus" pointers in code and tests) lists the older pointers this package found.

**Checks:** at `33c0734`, `npm run check` passed with 1823 tests. `npm run test:e2e` passed with 833 tests in Chromium and Firefox and 225 in WebKit; none failed. The skipped tests are limited to other browsers.
