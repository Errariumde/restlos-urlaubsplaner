---
status: waiting
priority: 2
area: UI
branch: wp-real-files
created: 2026-11-21
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Manual checks of opening and saving files

## Problem

Do the File System Access dialogs, the file choosers and the Firefox settings behave as `docs/dev/en/reference/file-operations.md` assumes? Automation cannot show it: headless browsers have no real file dialogs, Playwright's Firefox is not the ESR, and some settings live in the browser's own preferences. Each check below needs a person, a few minutes and one step at a time.

## Context

Moved here from issue 0025 (browser behaviour left untested by the feasibility run): S7 in Chromium, Ctrl+O in Firefox ESR, K3 and S8. Checks (e), (f) and (g) are new, from the work on opening real files and on the engine alert (issue 0035, engine failures are silent on the main screen).

## Acceptance criteria

Each check ends in one of two results: confirmed, or a finding that changes the reference page (then the page and, where needed, the code change).

- [ ] **(a) Chrome from `file://`.** Open a plan file with Open, change a day, Save. Expected: the same file on disk holds the change and no second prompt appears. Reload the page: the file must be opened again, because no handle is kept. Steps (about 3 minutes): build the app (`npm run build`), open `restlos.html` from disk in Chromium, press Open, pick a plan file, toggle one day, press Save and answer a permission prompt if one appears. Then open the file in a text editor or run `npm run plan -- <file>`: the day must have changed and `revision` must be one higher. Then toggle another day and press Save again: no prompt may appear. Reload the page and check that the plan is gone and the file must be opened again.
- [ ] **(b) Firefox ESR.** Press Ctrl+O, then Enter on the focused "Choose file…" button. Expected: the file picker opens. Start `firefox-esr` from the dev shell and open the built `restlos.html`.
- [ ] **(c) Firefox with "Override Keyboard Shortcuts" set to Block** (the site's permissions, in the page info). Expected: the Open and Save buttons still work although Ctrl+O and Ctrl+S are blocked. Steps (about 3 minutes): in Firefox ESR, open the built page from disk, open the page info (Ctrl+I), Permissions, set "Override Keyboard Shortcuts" to Block, open a plan file with the Open button, toggle a day and press the Save button. Confirmed when the file downloads as `Name.revN.urlaub.json`.
- [ ] **(d) Firefox with "Always ask you where to save files"** (Settings, General, Downloads). Save. Expected: the dialog offers `Name.revN.urlaub.json` and can overwrite the old file. Steps (about 3 minutes): set the option, open a plan file in the Firefox ESR, toggle a day and press Save. Confirmed when the browser's save dialog opens with `Name.revN.urlaub.json` suggested and the old file can be chosen and overwritten.
- [ ] **(e) Chromium, a real file chooser.** In Chromium, open the app from the built file, press Ctrl+O, then Enter on "Choose file…". Repeat on a touch screen (or a phone): More menu, then Open in its bottom sheet, then Enter or a tap on Open. Expected: the real file chooser opens each time and stays open. Automation cannot show whether a late focus move drops a real chooser.
- [ ] **(f) Orca speaks the engine alert.** The alert is a `role="alert"` paragraph (`src/ui/calendar/EngineAlert.svelte`); earlier Orca 50 runs dropped live region results from a `<p>`. Start Orca (`npm run orca` prints the steps), then make an edit fail. There is no button for that. By hand, open the developer tools console on the example plan and run `const send = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...r) { if (m && m.type === "apply" && m.changes?.length) m = { ...m, changes: [{ day: m.changes[0].day, take: -1 }] }; return send.call(this, m, ...r); };`, then toggle a day in the calendar with Space. Expected: Orca speaks "That didn't work because of an error in restlos." (German: the `main.engineFailed` text). If Orca stays silent, the alert needs another element or an `aria-live` wrapper.
- [ ] **(g) A real drag from the file manager.** In the Firefox ESR and in Chromium, drag a plan file from the file manager onto the app, then two files at once. Expected: the overlay shows while the drag is over the page and goes after it, the one file opens, the page never navigates, and the two files give the one-file message (`notOneFile`). The e2e tests drop synthetic `DataTransfer` events, which never navigate.
- [ ] **(h) Chromium, Save after "Open without these parts".** Open a plan file that has parts the app can't keep, and choose "Open without these parts" in the dialog; change a day and press Save. Steps (about 3 minutes): use a plan file with an unknown source or rule part (a copy of an example with one added). Expected: the save picker opens, because the plan has no handle after that choice, and it can overwrite the opened file. Confirmed when the file on disk holds the change after choosing it in the picker.
- [ ] **(i) Safari, Save as with a space in the name.** The app can't set a contract name yet, so the check uses a prepared file. Save as suggests `ContractName_Year.urlaub.json`. Steps (about 3 minutes): copy `examples/plans/beispiel-gmbh-2027.urlaub.json`, set both texts of `contract.name` to `Mein Vertrag`, open the built app in Safari, open the copy, press Save as and let the file download. Expected: the downloaded file is `Mein Vertrag_2027.urlaub.json` with the space. Confirmed when Safari keeps the space; if it writes `Mein_Vertrag_2027.urlaub.json`, `docs/dev/en/reference/file-operations.md` gets a sentence on it under "Names". Safari matters although `docs/dev/en/reference/browsers-and-file-urls.md` lists it as not supported: the GitHub Pages version installed on a phone, planned for version 1, reaches Safari users, and Playwright's WebKit turns spaces in download names into underscores, so automation can't tell what Safari does.
- [ ] **(j) Chromium, the first Save after Open writes without a prompt.** Open asks for write access right after the picker returns, and automation can't show whether the click's user activation still holds then. Check (a) covers only the second Save, so this is a check of its own. Steps (about 3 minutes): in Chromium, open the built page from disk, open a plan file through the picker and answer the permission prompt that may appear right then. Toggle a day and press Save. Confirmed when no further prompt appears and the file on disk holds the change. If the prompt appears at the first Save, the request after the picker has no effect there, the reference page (Open) and the code change.

## Notes

Options per check: confirmed, or a finding that changes the reference. Recommendation: do (a), (b), (e), (g), (h) and (j) before the maintainer merges the package, (c), (d), (f) and (i) before the release. Saving is built, so every check can be done now. Checks (h) to (j) are new from the saving work.
