---
status: waiting
priority: 3
area: file operations, start screen, accessibility, browsers
branch:
created: 2026-11-25
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Manual checks of the recovery copies

## Problem

These things need a person: automation can't hear what Orca says, and has no phone. The UI is German. **The preparation** for each check, with a new browser profile:

1. Open the built `restlos` HTML file from the computer (`file://`). Open a saved plan file ("the file"), change a day, and reload the page; confirm the browser's question.
2. The start screen shows "Ungespeicherte Änderungen" with one copy.

**Check 1: Orca with Firefox ESR, the list**

1. After the reload, does Orca read "Ein Plan mit ungespeicherten Änderungen lässt sich wiederherstellen.", once?
2. Press H. Does Orca read "restlos", "Ungespeicherte Änderungen" and the plan's name as headings, of the levels 1, 2 and 3?
3. Press Tab to the row's buttons. Does Orca read "Wiederherstellen: „…“" and "Verwerfen…: „…“", each with the date and the time?
4. Press Enter on "Verwerfen…", then Escape. Does Orca read the title "Kopie verwerfen?" and its text, and then the button again?

**Check 2: Orca with Firefox ESR, the restore and its notes**

1. Press Enter on "Wiederherstellen". Does Orca read the plan's heading, then "„…“ wiederhergestellt. Noch nicht als Datei gespeichert.", each once and in this order?
2. Save the plan; Firefox downloads it. Change a day and reload, so that a copy of the next revision is there. Open the file in a second tab, change a day, save it twice, and close its tab. In the first tab, restore the copy. After the sentence of step 1, does Orca read "Der wiederhergestellte Plan baut auf …"?
3. Change a day, reload, open the file in a second tab and press "Datei öffnen" there. In the first tab, restore the copy. Is the note that another tab has the plan open read after the sentence of step 1?

**Check 3: Orca with Firefox ESR, the page when a file opens**

1. Prepare again. On the start screen, press "Datei öffnen" and pick the file. Does Orca read "Änderungen wiederherstellen" and then "Zu diesem Plan gibt es eine Kopie mit Änderungen. …" to its end, once?
2. Press Shift+Tab twice. Are "Datei öffnen" and "Abbrechen" read, with the text?
3. Press Escape. Is the start screen's "Datei öffnen" read?

**Check 4: the texts on file:// in Firefox ESR and Chromium**

1. Prepare in Firefox ESR. Below the checkbox "Keine Wiederherstellungskopien mehr behalten (in den Einstellungen änderbar)" there is no line on other local files.
2. Prepare in Chromium or Chrome. There is one, and it is true: another HTML file opened from the computer could read the copies.
3. In both, restore the copy, save it, open the saved file. Does the copy go from the start screen?
4. In both, end the browser with `kill -9` while a plan has changes, and start it again. Does the copy show within 10 seconds?

**Check 5: a phone**

1. On a touch screen about 375 px wide, open the web app or the file, and prepare with the browser's reload.
2. Are the buttons of the row easy to press, and is "Neuer Plan" reachable with little scrolling?
3. Set the browser's text or zoom to 200 %. Can everything in the list be read and pressed?
4. Press "Datei öffnen" and pick the file. Does the page fit the width at 100 % and 200 %, and can all three buttons be pressed? (The titles of dialogs at 200 % are issue 0088, dialogs at 200 % text on a phone's width.)

## Context

- The list: `docs/dev/en/reference/start-screen.md`, "Recovery copies". The restore and the page: `docs/dev/en/reference/file-operations.md`, "Restoring a copy" and "The page for a copy".
- `e2e/restore.spec.ts` covers the focus, the texts, the keys and the widths in Playwright's Chromium, Firefox and WebKit.

## Acceptance criteria

- [ ] A person has done checks 1 to 3 with Orca, and the findings are fixed or have issues of their own.
- [ ] A person has done check 4 in both browsers, and the result is noted here.
- [ ] A person has done check 5 on a phone, and the result is noted here.

## Notes

Recommendation: do the Orca checks in one sitting with issue 0087 (manual checks of the settings dialog), and the phone's with it too.
