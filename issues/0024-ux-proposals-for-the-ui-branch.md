---
status: in-progress
priority:
area: UI
branch: wp-real-files
created: 2026-10-24
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX proposals for the UI branch

## Problem

The research of 2026-10-24 on single-file and local-file web apps found UX practice that `docs/SPEC.md` doesn't have yet. The feasibility branch kept these proposals out of the spec because the maintainer hasn't seen them in detail. They need a decision before or in the UI branch.

## Context

- The research looked at TiddlyWiki, Feather Wiki, Excalidraw, draw.io, Photopea, Google's `browser-fs-access` and local-first software.
- The crash recovery in `docs/SPEC.md` ("File operations (editor behavior)", Restore) covers parts of proposals 3 and 4.

## Acceptance criteria

- Each of the nine proposals below is decided: adopted into the spec, changed, or rejected.
- The decision and its reason are written down here or in the spec.

## Notes

The nine proposals, each with its sources:

1. First start: say plainly that the plan lives in a file and the browser keeps only a recovery copy that "can be cleared unexpectedly"; make the first save part of creating a plan. ([Excalidraw's texts](https://raw.githubusercontent.com/excalidraw/excalidraw/master/packages/excalidraw/locales/en.json), [TiddlyWiki: Getting started](https://tiddlywiki.com/static/GettingStarted.html))
2. Show the unsaved state all the time, with "Last saved 14:32 as Name.rev3.urlaub.json"; clicking it saves. ([TiddlyWiki forum: avoiding frustration for newbies](https://talk.tiddlywiki.org/t/avoiding-frustration-for-newbies/5830), [draw.io: URL parameters](https://www.drawio.com/doc/faq/supported-url-parameters))
3. Register `beforeunload` only while there are unsaved changes and don't rely on it; write the recovery copy when the page is hidden (`visibilitychange`). Partly in the recovery concept. ([MDN: beforeunload](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event))
4. The restore page says "not yet saved to a file" and has "Save as file" next to Restore. Partly in the recovery concept. ([Photopea: opening old files](https://www.photopea.com/tuts/photopea-opens-up-old-files/), [draw.io: open a diagram file](https://www.drawio.com/doc/faq/open-diagram-file))
5. After each download, say where the file went and how to turn on Firefox's "Always ask where to save files". ([TiddlyWiki: HTML5 saver](https://tiddlywiki.com/static/Saving%2520with%2520the%2520HTML5%2520saver.html))
6. Ask for read and write permission together when opening in Chromium, and only inside a click, so Save doesn't prompt again. The research also suggests offering "Save as" only in Chromium; that conflicts with the spec, where "Save as" also gives the file a new `id`, so it stays in every browser. ([Chrome: browser-fs-access](https://developer.chrome.com/docs/capabilities/browser-fs-access), [Chrome: persistent permissions](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api))
7. Suggest exporting the device settings before updating restlos. ([MDN: localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage))
8. Show the version and the build date in the app; after some months, a gentle note that a newer version may exist, with the address as text. The interval has no source. ([CyberChef](https://cc.flab.cesnet.cz/))
9. Treat the installed web app's file association as an extra on top of the Open button, and don't claim plain `.json`; whether operating systems match the compound extensions `.urlaub.json` and `.regeln.json` is unverified, so check it once the Pages version exists. ([Chrome: File Handling](https://developer.chrome.com/docs/capabilities/web-apis/file-handling))

Already in the spec, confirmed by the research: the warning before opening over unsaved changes, the revision warning, and taking over Ctrl+S.

### What the UI branch did with them

The UI branch left all nine proposals out, because most of them are about files and are decided in the files branch. So the timing "before or in the UI branch" in "Problem" is outdated: they are decided with the files work.

For proposal 2 (show the unsaved state all the time), the UI branch shows the note "Example – changes are not saved" as a stand-in while the example plan is open. It is not the permanent display the proposal describes.

### What the files work did with them

- **Proposal 2, adopted with the status line as text:** the window title shows "• Name – restlos" with unsaved changes, and a status line beside the plan's title says the file's name, then "unsaved changes", "saved at 14:32" or "downloaded at 14:32". It is text, not a button: Save is next to it, and a second Save control would be a duplicate. The example keeps its note. Stated in [File operations, Unsaved state](../docs/dev/en/reference/file-operations.md#unsaved-state).
- **Proposal 3, adopted for `beforeunload`:** the listener is there only while there are unsaved changes. Stated in [File operations, Unsaved state](../docs/dev/en/reference/file-operations.md#unsaved-state). The recovery copy on `visibilitychange` waits for the next work package, which builds the recovery copies.
- **Proposal 5, adopted:** the note on where the download went and on Firefox's "Always ask you where to save files" shows after the first download of a page session, and closes for good; after every download it would stand in the way. Stated in [File operations, Download note](../docs/dev/en/reference/file-operations.md#download-note).
- **Proposal 6, adopted:** Open asks for write permission right after the picker, inside the click, and Save asks again inside its own click. Stated in [File operations, Open](../docs/dev/en/reference/file-operations.md#open) and [File operations, Save](../docs/dev/en/reference/file-operations.md#save). Whether the first Save then stays silent is check (j) of issue 0067 (manual checks of opening and saving files).

### What the New work did with them

- **Proposal 1, changed for the first save:** New saves nothing at Create, in any browser: in the Firefox ESR a save there would be an empty download, and in Chromium the save picker would have to open before the file exists. Instead the new plan shows a first-save note under the toolbar, "Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei, damit er nicht verloren geht.", with a "Speichern…" button, until its first save. Its window title is "• Neuer Plan – restlos" and its status line "Noch nicht gespeichert". Stated in [File operations, First-save note](../docs/dev/en/reference/file-operations.md#first-save-note). The text on the recovery copy is under "What the recovery copies did with them".

### What the settings work did with them

- **Proposal 7, adopted as a hint:** the settings dialog's part "Einstellungen sichern" ("Back up settings") says above "Exportieren" and "Importieren…": "Sichere sie, bevor du restlos aktualisierst oder die HTML-Datei von restlos verschiebst." A hint at the buttons needs no knowledge of updates, which an offline app doesn't have. Stated in [Settings, Export and import](../docs/dev/en/reference/settings.md#export-and-import).

### What the recovery copies did with them

- **Proposal 1, adopted for the recovery copy:** while the browser keeps copies, the first-save note says "Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei; der Browser behält nur eine Kopie, die er jederzeit löschen kann." Stated in [File operations, First-save note](../docs/dev/en/reference/file-operations.md#first-save-note).

### What the restore did with them

- **Proposal 3, adopted for the recovery copy:** the copy is written when the page is hidden, and at each change while it is hidden. `beforeunload` is there only while there are unsaved changes. Stated in [File operations, Recovery copies](../docs/dev/en/reference/file-operations.md#recovery-copies) and [File operations, Unsaved state](../docs/dev/en/reference/file-operations.md#unsaved-state).
- **Proposal 4, changed:** "Als Datei sichern" ("Save as file") is only on the rows of copies that can't be read. A readable copy is restored and then saved, which also runs the checks of opening. "Noch nicht als Datei gespeichert" ("Not saved to a file yet") is in the hint line after the restore. Stated in [Start screen, Recovery copies](../docs/dev/en/reference/start-screen.md#recovery-copies) and [Hint line](../docs/dev/en/reference/screen-sizes.md#hint-line).

The issue stays open for proposal 8 (version, build date and a note on newer versions) and proposal 9 (file association of the installed web app), which have no decision.
