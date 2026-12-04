<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX check: recovery copies (plan 4 of the settings and recovery package)

Checked on paper: the flow draft in the appendix (Q1-Q14) against design calls 5-8 and 11, the package's UX review (P1-P5, P8-P10, P15), the two later UX checks and the code at HEAD (`314e3eb`). "P4" and "call 7" mean those documents. Restore list, restore and the offer on open are plan 5.

## Faults in what was decided

1. **P4 against call 7 (high, loses work).** "Nicht speichern" deletes the own copy. After a cancelled download the copy is the only place where the downloaded state exists. Download revision 3 (cancelled in Firefox), change one day, Close, "Nicht speichern": revision 3 goes with the one day. P4's undo row has the same fault (Q2). See H1.
2. **P4 and a dead worker (high, loses work).** P4 keeps the copy on "dead worker". But the user who doesn't reload and presses Open or Close gets the prompt; Save does nothing there (`app.save` returns false), so "Nicht speichern" is the only way on, and it deletes the only copy. See H2.
3. **P5's text is untrue:** "Kopie mit ungespeicherten Änderungen" (a downloaded copy has none), "auf diesem Gerät" (it is this browser, in Firefox this HTML file's path), and nothing says that the work goes. New text below.
4. **P15's hint is untrue since call 7:** "bis du speicherst". After a download, the normal Firefox save, the copy stays, also after Close. On a shared computer that matters. New text.
5. **P2's note is untrue:** "Wer zuletzt speichert, überschreibt" holds only for handles; downloads make two files. "Ist noch … geöffnet" becomes false when that tab closes. New text.
6. **P10's dead-worker sentence contradicts the alert it extends** ("nicht gespeicherte Änderungen gehen dabei verloren") and its condition "when a copy was written" is wrong: the copy may have been deleted since. Condition: the own copy is stored now. And nothing can be restored before plan 5: **add this text in plan 5.** Everything else of call 11 stays here.
7. **Call 7 contradicts itself:** "deleted only when the raw text is identical" against "a higher revision and the same fingerprint". Read: the fingerprint rule is for an unchanged downloaded copy, the raw-text rule for any other (plan 5).
8. **The built `SettingsState` treats a failed settings write as "no storage"** while copies go on (they have their own use of the store). P10's "keine Wiederherstellungskopien" and a disabled switch would then be false, and the user couldn't turn the copies off. See M1.
9. **No expiry plus downloaded copies (medium, left as decided):** each plan saved by download and never opened again here leaves a copy for good, and every Firefox start shows a list. Plan 5 must keep the rows of downloaded copies quiet (no announcement as "unsaved") and offer their discard easily.

## Decisions on Q1-Q14

- **Q1: the saved content, exactly the text that was downloaded** (`written.text`). Its revision is the new base. At the next change the copy gets the current content, with that revision and fingerprint as its base. Two fields, not one: `downloaded` (the base was written by a download; nothing shows that it exists) and `changed` (the content differs from the base). Only `downloaded && !changed` may be removed by opening a matching file. The page keeps the downloaded text in memory for H1.
- **Q2: right.** Undo back to a downloaded base writes the downloaded text again with `changed: false`; it deletes nothing.
- **Q3: a page of the settings dialog**, as the import is. No modal over a modal, and an inline part under a checkbox far down at 375 px is easily out of view. An h3 with the title, the text, "Abbrechen" (focused, `aria-describedby` the text) and "Löschen und ausschalten". Escape is "Abbrechen"; a close forced by the browser also changes nothing. Afterwards the focus is on the checkbox either way. Plan 5 puts the same text and buttons into a dialog of the start screen.
- **Q4: no, it doesn't say enough.** New text: what stands only in a copy is lost. One static sentence, no breakdown by open and closed plans (a lock count is stale when read).
- **Q5: yes: icon `warning`, the text, the renamed button; no copies: plain "Übernehmen".** The deleting transaction gets the set of `copyId`s the user was shown. If it finds another one, it changes nothing, the page shows the new count and the new button, the footer's live line says so, and the focus stays on the button. The same in Q3's page. An import that turns copies on has only its row.
- **Q6: shown in each tab that opens a plan another tab holds** (also the third); the earlier tabs get nothing, as decided (the save's `revision.clash` covers them). It doesn't follow the other tab: the text says what was true at the opening, so it stays true, without polling. It goes by its close button, Save as, another plan, Close. An ordinary Save keeps it. Take the own shared lock first, then query and ignore the own `clientId`; so two simultaneous opens both see it, and never neither.
- **Q7: one at a time, as the revision check decided.** Both due: only the revision note shows and is announced. The other-tab note waits silently and is announced through the same region when it shows. Where a Save removed the revision note, a frame after "Gespeichert als …". A late query is held while a gesture or change runs and dropped for a replaced plan.
- **Q8: enough.** A new plan has its note, the settings explain it, the status line says "ungespeicherte Änderungen". A "copy kept" marker would read as "saved". The first-save note speaks of a copy only with the switch on, storage ready and the last write not failed.
- **Q9: no text** (browsers show none of the app's). "Seite verlassen" keeps the copy.
- **Q10: after the failed write, as soon as no preview, no change in flight and no modal dialog is there.** It extends the status that shows instead of replacing it: a status `copyFailed` that holds the status before, one ICU message with the result first. The region is atomic, so it is read as a whole; the change's result isn't lost if the two come together. In a bottom sheet `SheetStatus` says it, without extra code. A failed first copy of a new plan before its first change is not announced (it would replace the resting text, and the first-save note asks to save anyway) and doesn't use up the "once". Neither does a failure to mark a download: "Speichere den Plan" right after a save is absurd.
- **Q11:** blocked or newer at start: the settings' paragraph, today's first-save note, no hint. Full disk: the hint once, today's first-save note, and a line in the settings part while the last write failed. The copy before stays (the transaction aborts). Private window: nothing can be detected; one clause of the switch's hint. Storage lost during work with a changed plan: like a failed write, once.
- **Q12: `aria-disabled`, unchecked, focusable,** described by the text that says why. `Checkbox` gets `ariaDisabled`, as `Button` has; a press does nothing. A native `disabled` box isn't a Tab stop and drops the focus when the storage is lost while it has it. Unchecked, since no copy is kept. The export then leaves the field out: an exported "an" could turn copies on for someone who had turned them off.
- **Q13: text at the time of writing.** `baseName` of `app.file.name`; never saved: `copyName` without its extension, in the UI language of that moment. A file name isn't translated. Cut to 200 characters where it is shown.
- **Q14: no timer.** Drags and typed names commit once, so writes don't run during them. Ask the worker for the text a frame after the new state, and not while a preview shows or a change is in flight: then when that ends. One request and one write at a time, the newest waits. Page hidden: at once. 10 MB wasn't measured; the plan should measure the worker's `writeFile` and the put once. If a preview visibly waits, idle time is the next step, not a delay in general.

## Problems

### High

- **H1: "Nicht speichern" after a download deletes the downloaded state.** Fix: there it writes the downloaded text back (`changed: false`) instead of deleting. A crash before that leaves the newer content; nothing is lost. Close, Open and New without a prompt (unchanged) leave the copy as it is and free the lock.
- **H2: "Nicht speichern" with a dead worker deletes the only copy.** Fix: while `engineError` is `"dead"`, nothing deletes the own copy. Test: kill the worker, Close, "Nicht speichern": the copy is there and its lock free.
- **H3: deleting without being asked.** "The plan replaced is changed, so delete" is wrong: a change can arrive after `#guarded` let an unchanged plan through (an apply still in flight; an edit while a picker is open). Fix: delete only with a *discard mark*, set by `dontSave()` for this plan. Any later change, a save, a cancel, a refusal, a cancelled New or a new prompt clears it. `#accept` and `close` use it only if they really replaced or closed the plan. No mark: the copy stays. "Nicht speichern" → Cancel → further work → save or crash then needs no special case.
- **H4: a late text brings a copy back or overwrites a newer one.** The worker's text was asked for before a Save and answers after the delete. Fix: per `copyId` one queue with one *wanted* state (current content / downloaded text / nothing) and a counter; a text whose counter is old is dropped. The newest wanted state replaces the waiting one; a running write ends first. The text and whether it equals the base come in **one** worker answer, not from a later `app.state`.
- **H5: off deletes, but a write in another tab survives.** Fix: the write runs in one `readwrite` transaction over `settings` and `recovery`, reads the switch, then puts. Off runs in one `readwrite` transaction over the same two stores: set the switch, `clear()`. IndexedDB then puts them in order. Off found in the write: no failure, no hint; that tab takes the value over. The channel also carries the switch (`#receive`, and the late read that passes only `shortcuts`).
- **H6: the switch or the import reports off although the transaction failed.** The built `setAll` sets the values first and counts a failure as lost storage. Fix: for off, the transaction first, then the values; a failure leaves the switch on and all copies there, with an alert in the footer. The import is one transaction of fields, switch and `clear()`; while it runs, "Übernehmen" is `ariaDisabled`.

### Medium

- **M1: a failed settings write and "no copies".** Fix: availability of copies is its own value (store open and not lost), used for the switch, the first-save note and the paragraph's half sentence. A failed display setting doesn't disable the switch.
- **M2: the lock comes after the first write.** A new plan's copy would be offered by another tab for a moment. Fix: the first write waits for the lock (`ifAvailable`; the name is new). A lock error: write anyway. The lock is released after the queue is empty. Plan 5's list after Close waits for that.
- **M3: back/forward cache and frozen tabs.** Whether a held lock survives differs by browser (sources). If tab A loses it, tab B may take A's copy; A comes back and both write one `copyId`. Fix: on `pageshow` with `persisted`, ask again with `ifAvailable`; if taken, use a new `copyId` and write at once if a copy is due. Check in the click-through.
- **M4: opening a matching file deletes another tab's copy.** Fix: after acceptance, for each unchanged downloaded copy of the `id`: take its lock with `ifAvailable`, read and compare again in the deleting transaction. Held: skip. The plan this tab shows before counts as own: its queue does it, then frees the lock. Never after "Ohne diese Teile öffnen", in a New run, for a source's file, or with another fingerprint format.
- **M5: a newer record.** "Newer records are never overwritten" against "off deletes all". Decision: `clear()` deletes newer and damaged ones too and the count includes them; the user asked for all, and privacy is the point. A *switch* record of a newer app can't be read: write no copies and show the switch as in Q12 with the "newer" paragraph. Reading it as absent would mean "on" for someone who turned it off.
- **M6: a page loaded while the switch isn't read yet.** No text in the dialog, switch `ariaDisabled` until `ready`; changes made meanwhile are written once it is. If the read fails: no storage.
- **M7: Save as under a held plan lock.** The plan lock moves to the new `id` after the commit; the `copyId` stays, the next record has the new `id` and base. The other-tab note goes.
- **M8: `settings.noStorage` is now longer and also said by the live line**; at 200 % text it may reach the footer's 25dvh and scroll there. Accepted, as built.
- **M9: the export's and import's field.** `recovery` joins the seven fields (file-format, settings.md: "all seven fields" becomes false; so does `files.md`, "What is stored where").

### Low

- **L1:** a failed *delete* after Save or "Nicht speichern": silent; the wanted state stays and is tried again at the next job. At worst a saved plan is offered once more.
- **L2:** a crash between the file write and the delete leaves a copy of a saved plan; its base is older. Harmless.
- **L3:** undo to the opened state after "Ohne diese Teile öffnen" stays changed (worker's `unsaved`); the copy then holds the opened state. Harmless; its base has no fingerprint.
- **L4:** durability is "relaxed" by default in Chromium since 121, as in Firefox and Safari: a power cut may lose the last writes, a killed browser didn't (S3). Keep the default; `strict` would cost on each change.
- **L5:** WebKit on `file:` has no channel: off holds through H5, turning on reaches another tab at its next change.
- **L6:** a double press on "Löschen und ausschalten": the second falls on "Schließen"'s place. As the import; `ariaDisabled` while it runs.
- **L7:** the prompt says "gehen sie verloren" also with a dead worker, where the copy stays (H2). Safe direction; no new text.
- **L8:** the browser's "leave page" dialog warns though a copy exists. Wanted (Excalidraw also says that browser storage isn't a save).
- **L9:** Word can keep the last version after "Don't save" (search result). restlos deletes there, as the spec says; H1-H3 narrow it to what was asked.

## State table

"U" = record with unsaved changes (`changed: true`), "D" = downloaded, unchanged, "–" = none. With the switch on and storage. "Keeps" = nothing written or deleted.

| Event | Never saved (New, rule set, next period) | Base saved through a handle, or an opened file | Base downloaded in this session | Opened without parts |
| --- | --- | --- | --- | --- |
| Plan appears | lock, write: U (`neverSaved`) | lock; – | (arises by a download) | lock; – |
| Change, undo or redo to a changed state | write: U | write: U | write: U, base = the download | write: U, no base fingerprint |
| Undo or edit back to the base | can't (counts as changed): U | delete: – | write downloaded text: D | can't: U |
| Page hidden | waiting write at once | same | same | same; – before a change |
| Save or Save as through a handle, committed | delete: –; column 2 | delete: – | delete: –; column 2 | delete: –; column 2 |
| Save or Save as by download, committed | write text: D; column 3 | write text: D; column 3 | write text: D | write text: D; column 3 |
| Save cancelled, failed, worker dead before the commit | keeps U | keeps | keeps U or D | keeps |
| Nicht speichern, then next plan accepted or Close done | delete: – | delete: – | write downloaded text: D, lock free | delete: – |
| Nicht speichern, then cancel, refusal, New cancelled | keeps; mark gone | keeps; mark gone | keeps; mark gone | keeps; mark gone |
| Replaced or closed, unchanged (no prompt) | can't | – | keeps D, lock free | can't |
| Replaced while changed, without a discard mark | keeps U, lock free | keeps U, lock free | keeps U, lock free | keeps, lock free |
| Tab closed, reload, crash, discard by the browser | keeps U, lock free | keeps U or – | keeps U or D | keeps U or – |
| Worker dead, then Nicht speichern | keeps U, lock free | keeps U | keeps U | keeps U or – |
| Matching file opened (same `id`, revision at least the base's, same fingerprint) | keeps | keeps U (plan 5) | D and lock free: delete. U: keeps | keeps |
| Switch off (own, other tab, import) | delete: – | delete: – | delete: –, text stays in memory | delete: – |
| Further change while off | – | – | – | – |
| Switch on again | write: U | changed: U, else – | changed: U, else D | changed by the user: U, else – |
| Write fails | the record before stays; hint (Q10) | same | same; marking fails: U with the old base stays, no hint | same |
| Delete fails | stays; tried again | same | same | same |

The example: no lock, no copy; after Save as own file it is column 2 or 3. Save as: the record's `id` changes, the `copyId` doesn't.

## Texts

Flat keys, ICU. `{number}` is `formatNumber`'s. No new text for closing the tab or for the prompt.

`settings.recovery` (h3) – de `Wiederherstellung` – en `Recovery`

`settings.recoveryCopies` (checkbox, and the import row's name) – de `Wiederherstellungskopien behalten` – en `Keep recovery copies`

`settings.recoveryHint`
- de: `restlos behält Änderungen in diesem Browser, bis sie in einer Datei gespeichert sind oder du sie verwirfst. Nach einem Download bleibt die Kopie auch beim Schließen, bis du die heruntergeladene Datei öffnest. Der Browser kann Kopien löschen, und in einem privaten Fenster gehen sie mit dem Fenster verloren; sicher ist nur die Datei.`
- en: `restlos keeps changes in this browser until they are saved to a file or you discard them. After a download the copy stays, also when you close the plan, until you open the downloaded file. The browser may delete copies, and in a private window they go with the window; only the file is safe.`

`settings.recoveryChromium` (Chromium on `file:`) – de `In Chrome und Edge können andere HTML-Dateien, die du von deinem Computer öffnest, diese Kopien lesen.` – en `In Chrome and Edge, other HTML files you open from your computer can read these copies.`

`settings.recoveryFirefox` (Firefox on `file:`) – de `Einstellungen und Kopien gehören in Firefox zu dieser Datei an diesem Ort. Nach dem Umbenennen oder Verschieben fängt restlos leer an.` – en `In Firefox, settings and copies belong to this file in this place. After you rename or move it, restlos starts empty.`

`settings.recoveryFailed` (while the last write failed) – de `Die letzte Kopie konnte nicht geschrieben werden. Speichere den Plan als Datei.` – en `The last copy couldn't be written. Save the plan as a file.`

`settings.recoveryOff` (h3 of the confirmation page) – de `Wiederherstellungskopien löschen?` – en `Delete recovery copies?`

`settings.recoveryOff.text`
- de: `{count, plural, one {restlos hat in diesem Browser eine Wiederherstellungskopie. Sie wird gelöscht, und es wird keine neue angelegt. Änderungen, die nur in ihr stehen, gehen endgültig verloren.} other {restlos hat in diesem Browser {number} Wiederherstellungskopien. Sie werden gelöscht, und es werden keine neuen angelegt. Änderungen, die nur in ihnen stehen, gehen endgültig verloren.}} Offene Pläne und gespeicherte Dateien bleiben, wie sie sind.`
- en: `{count, plural, one {restlos has one recovery copy in this browser. It will be deleted, and no new one will be kept. Changes that are only in it are lost for good.} other {restlos has {number} recovery copies in this browser. They will be deleted, and no new ones will be kept. Changes that are only in them are lost for good.}} Open plans and saved files stay as they are.`

`settings.recoveryOff.confirm` – de `Löschen und ausschalten` – en `Delete and turn off`. Cancel: `dialog.cancel`.

`settings.recoveryOff.done` (live line) – de `Wiederherstellungskopien gelöscht und ausgeschaltet.` – en `Recovery copies deleted and turned off.`

`settings.recoveryOff.more` (live line, Q5; `count` = copies not shown before)
- de: `{count, plural, one {Inzwischen gibt es eine weitere Wiederherstellungskopie.} other {Inzwischen gibt es weitere Wiederherstellungskopien.}} Es wurde nichts geändert.`
- en: `{count, plural, one {There is another recovery copy by now.} other {There are more recovery copies by now.}} Nothing was changed.`

`settings.recoveryOff.failed` (alert in the footer; also when the count can't be read)
- de: `Das Ausschalten hat nicht geklappt. Es wurde nichts geändert, und die Wiederherstellungskopien sind noch da.`
- en: `Turning it off didn't work. Nothing was changed, and the recovery copies are still there.`

`settings.import.failed` (an import with off whose transaction failed) – de `Der Import hat nicht geklappt. Es wurde nichts geändert.` – en `The import didn't work. Nothing was changed.`

Import warning: `settings.recoveryOff.text`, reused.

`settings.import.applyDelete` – de `Übernehmen und Kopien löschen` – en `Apply and delete copies`

`settings.imported` (changed; `copies`: `deleted` or `none`)
- de: `{copies, select, deleted {Einstellungen importiert und Wiederherstellungskopien gelöscht.} other {Einstellungen importiert.}}`
- en: `{copies, select, deleted {Settings imported and recovery copies deleted.} other {Settings imported.}}`

`settings.noStorage` (changed; `copies`: `none` when no copy can be written, else `kept`, M1)
- de: `{reason, select, newer {Eine neuere Version von restlos hat die Daten dieses Browsers angelegt. Diese Version kann sie nicht lesen.} other {{copies, select, none {Dieser Browser lässt restlos hier nichts speichern.} other {Die Einstellungen ließen sich nicht speichern.}}}} {copies, select, none {Einstellungen gelten bis zum Neuladen, und es werden keine Wiederherstellungskopien geschrieben. Speichere deinen Plan als Datei.} other {Einstellungen gelten bis zum Neuladen.}}`
- en: `{reason, select, newer {A newer version of restlos created this browser's data. This version can't read it.} other {{copies, select, none {This browser doesn't let restlos store anything here.} other {The settings couldn't be stored.}}}} {copies, select, none {Settings last until you reload, and no recovery copies are written. Save your plan as a file.} other {Settings last until you reload.}}`
- Not "es gibt keine" (P10): copies of a newer app may exist.

`save.firstSaveNote` (changed; `copy`: `yes` or `no`)
- de: `{copy, select, yes {Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei; der Browser behält nur eine Kopie, die er jederzeit löschen kann.} other {Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei, damit er nicht verloren geht.}}`
- en: `{copy, select, yes {This plan isn't saved yet. Save it as a file; the browser keeps only a copy, which it can delete at any time.} other {This plan isn't saved yet. Save it as a file so it isn't lost.}}`

`status.copyFailed` (`result`: the status before, if there was one)
- de: `{has, select, yes {{result} Die Wiederherstellungskopie konnte nicht geschrieben werden. Speichere den Plan als Datei.} other {Die Wiederherstellungskopie konnte nicht geschrieben werden. Speichere den Plan als Datei.}}`
- en: `{has, select, yes {{result} The recovery copy couldn't be written. Save the plan as a file.} other {The recovery copy couldn't be written. Save the plan as a file.}}`

`note.otherTab`
- de: `Dieser Plan war beim Öffnen auch in einem anderen Tab offen. Änderungen aus dem einen Tab fehlen im anderen, und beim Speichern können sie sich überschreiben. Arbeite nur in einem Tab weiter.`
- en: `When you opened this plan, it was also open in another tab. Changes in one tab are missing in the other, and saving can overwrite them. Go on in one tab only.`

`main.engineDead` (**plan 5**; `copy`: the own copy is stored now and nothing was pending at the death: `all`; stored, but newer changes were waiting: `some`; else `none`)
- de: `{copy, select, all {restlos funktioniert wegen eines Fehlers nicht mehr. Lade die Seite neu; danach kannst du die Änderungen wiederherstellen.} some {restlos funktioniert wegen eines Fehlers nicht mehr. Lade die Seite neu; danach kannst du die Änderungen wiederherstellen, die letzten können fehlen.} other {restlos funktioniert wegen eines Fehlers nicht mehr. Lade die Seite neu; nicht gespeicherte Änderungen gehen dabei verloren.}}`
- en: `{copy, select, all {restlos stopped working because of an error. Reload the page; then you can restore your changes.} some {restlos stopped working because of an error. Reload the page; then you can restore your changes, though the latest may be missing.} other {restlos stopped working because of an error. Reload the page; unsaved changes are lost.}}`

Glossary: Wiederherstellungskopie – recovery copy: the content of a plan with unsaved changes, or of one saved by download, kept in this browser.

## Elements in DOM order

### Settings, page 1: `fieldset` after "Halbtagszeiten", before "Einstellungen sichern"

1. `legend` > `h3` "Wiederherstellung".
2. `Checkbox`; `aria-describedby` = hint, then failed line if shown; without copies possible: the storage paragraph's id instead of the hint, `aria-disabled="true"`, unchecked.
3. `p.field-hint` hint; `p.field-hint` Chromium's or Firefox's line (a paragraph of its own, not in the description).
4. `p.notice` icon `warning` + `settings.recoveryFailed`, only while true; no role.
5. `p.field-hint` revision records' line (moved here), only while the storage works.

### Confirmation page

1. `dialog`, same name (h2 "Einstellungen"), no `aria-describedby`; content scrolled to its top.
2. `h3 tabindex="-1"`, title; `p` with an id, text.
3. Footer: the same live line and alert as page 1.
4. Actions: `Button` "Abbrechen" (focus; `aria-describedby` h3 and text), `Button` "Löschen und ausschalten" (same description; secondary style: the only primary button would invite).

### Import page

After the notice of ignored fields, as the last of the content: `div.notice` with an id, icon `warning`, `p` text; only if the file turns the switch off, it is on, and copies exist. "Übernehmen …" adds that id to its description. The count is read before the page shows (while "Importieren…" is `ariaDisabled`).

### Note slot (as the revision check built it)

Order: revision, **other tab**, download, first-save. The other-tab note uses the revision note's element: the permanent `div aria-live="polite" aria-atomic="true"`, in it `div role="note"` with icon `warning` and `p`; beside it the `IconButton` `note.close`. When it appears after an open, the window scrolls to the top, as H2 of that check. Closing: next note or none; focus on Save or More. If it goes while the focus is in it: Save or More.

### Focus and announcements

| Action | Focus | Announced |
| --- | --- | --- |
| Switch off, no copies; switch on | stays | its state only |
| Switch off, copies exist | "Abbrechen" | button, title, text |
| "Abbrechen", Escape | checkbox | "checked" |
| Confirmed | checkbox | "not checked", a frame later the live line |
| More copies by now | stays on the button | live line; the text has changed |
| Failed | the alert | the alert; switch still on |
| Import with deletion | h2, then live line | as today, other text |
| Switch changed in another tab | stays | nothing; an open confirmation page goes back to page 1 when off came from elsewhere, focus on the checkbox |
| Storage lost while open | stays (also on the checkbox) | live line `settings.noStorage` |
| Copy written or deleted | stays | nothing |
| Copy failed | stays | hint line or the sheet's line |
| Other-tab note | stays | once, after heading and dialog |

At 375 px: the hint is about eight lines by estimate; the buttons of the confirmation wrap below each other; "Übernehmen und Kopien löschen" fits one line by estimate and may wrap at 320 px.

## Walks

| Who | Outcome with the fixes |
| --- | --- |
| Firefox, cancelled download, crash | D or U there, with the full content |
| The same, then Nicht speichern | D stays (H1) |
| Shared computer, copies off | asked once, all gone in one transaction, other tabs can't write (H5); revision records stay, and their line says so |
| Two tabs, two plans | two `copyId`s; off counts both; each own delete touches only its own |
| Two tabs, one plan | two copies; second tab has the note; each Save deletes only its own; `revision.clash` after the second Save |
| Import turns off | warning and button; no copies: plain |
| Full disk | old copy stays, hint once, settings line; deletes also may fail (H6) |
| Private window | works until the window closes; hint says so |
| Change of mind after Nicht speichern | mark gone, copy kept (H3) |
| Dead worker | copy kept in every way out (H2) |
| Keyboard, screen reader | all reachable; nothing new traps; the only modal is the settings dialog |
| 10 MB | Q14, not measured |

## Prior art

- Chrome: IndexedDB's default durability is relaxed since 121, as in Firefox and Safari ([Chrome](https://developer.chrome.com/blog/indexeddb-durability-mode-now-defaults-to-relaxed/), search result); the three values: [MDN durability](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/durability), read through a summary.
- A full quota shows as the transaction's abort with `QuotaExceededError` ([MDN abort event](https://developer.mozilla.org/docs/Web/API/IDBDatabase/abort_event), search result); later writes can fail with other errors ([matrix-js-sdk notes](https://github.com/matrix-org/matrix-js-sdk/blob/develop/docs/storage-notes.md), search result). So any abort counts as a failed copy, not only that name.
- Web Locks and the back/forward cache: tests and browsers disagree ([WPT held test](https://searchfox.org/firefox-main/source/testing/web-platform/tests/web-locks/bfcache/held.tentative.https.html), [Bugzilla 2012037](https://bugzilla.mozilla.org/show_bug.cgi?id=2012037), search results). Supports M3.
- Word has "Keep the last AutoRecovered version if I close without saving", on by default by a vendor's page ([iManage](https://docs.imanage.com/work-help/10.10.1/en/Recovering_iManage_documents_using_the_Microsoft_AutoRecovery_feature.html), search result). Supports caution in what "Don't save" deletes.
- `aria-disabled` keeps a control findable ([MDN](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-disabled), search result); APG's own page wasn't read.

## Not checked

No build, test, browser or Orca; the checkout wasn't touched. ICU texts not compiled; line counts are estimates. Nothing measured for 10 MB. Not checked: the cost of `getAllKeys` for the count; IndexedDB deletes on a full disk; locks in the back/forward cache on `file:`; `locks.query` `clientId` per browser; IndexedDB in private windows on `file:`; whether the bottom sheets' modal counts in `modals.count` the way Q10 needs. The plan 3 note slot was read from its check, not its code (being built). The export's JSON key for the switch is left to the builder. `serve.ts` and the client weren't read for the one-answer request of H4. Searches were read as results and summaries only, as marked.

## Appendix: the draft that was checked

Built on: design `docs/superpowers/specs/2026-11-23-settings-recovery-design.md` (calls 7, 8, 11, the recovery parts of 5 and 6, "What a recovery copy is keyed by") and the package's UX review `docs/superpowers/specs/2026-11-23-settings-recovery-ux-review.md` (P1 to P5, P8 to P10, P15). Those decide: a copy per plan shown (`copyId`), fields, when it is written and when it goes (P4's table), locks, the switch, privacy lines, failure texts. The restore list, restoring, discarding and the offer when opening a file are plan 5 and NOT part of this plan; until then copies are written and deleted but not offered.

### What is built

1. **Writing:** after each change of the plan (leave, plan settings, calendar sources, undo, redo), coalesced (one write at a time, the newest waits), and when the page is hidden. The worker gives the file's text; the page stores `{copyId, id, text, baseRevision, baseFingerprint?, neverSaved, downloaded, name, time}`. A new plan (New, rule set, next period) gets one at once; a plan opened without its broken parts at its first change; the example never.
2. **Deleting** the own copy: Save or Save as committed through a handle; back to the saved state by undo; "Nicht speichern" once the next plan is accepted or the plan closed. A save by download keeps it, marked as downloaded, until a file with the same id, the same or a higher revision and the same fingerprint is opened, or the next save through a handle. A delete waits for a running write and drops a waiting one.
3. **Switch:** setting `recovery` (on by default), stored like the others, live in other tabs, in the export and import. The write reads it in its own transaction. Off deletes all copies after a confirmation.
4. **Locks:** exclusive `restlos-copy:{copyId}` while the plan is on screen; shared `restlos-plan:{id}`; after an open, when another tab holds the plan: the other-tab note in the slot (after the revision note).
5. **Settings dialog:** part "Wiederherstellung" after "Halbtagszeiten": switch, its text, Chromium's and Firefox's lines on `file:`, the revision records' line (moved here from plan 3's place).
6. **Import:** a file that turns the switch off warns on the import page when copies exist, and the button says so.
7. **Failure:** first failed write of a page session: hint line, once, again only after a success. Dead worker: the alert adds a sentence when a copy was written. Settings' no-storage text gets its half sentence on copies.
8. **First-save note** names the copy, with copies on and storage available.

### Flow

```mermaid
flowchart TD
  P["Plan on screen: copyId, locks"] --> OT{"Same plan id held elsewhere?"}
  OT -->|"yes, after an open"| ON["Note: also open in another tab"]
  P --> CH["Change"] --> WR["Worker text; one transaction: switch on? write copy"]
  WR -->|"switch off"| NO["Nothing written"]
  WR -->|"fails"| HL["Hint line, once"]
  CH -->|"unchanged again"| DEL["Own copy deleted"]
  SV["Save committed"] -->|"through a handle"| DEL
  SV -->|"download"| MK["Copy rewritten with the saved content, marked as downloaded"]
  NS["Nicht speichern"] -->|"next plan accepted, or closed"| DEL
  NS -->|"cancelled or refused"| P
  HI["Page hidden, tab closed, crash, reload"] --> ST["Copy stays; lock free"]
  SW["Switch off in settings, or imported"] --> CF{"Copies exist?"}
  CF -->|"no"| OFF["Off"]
  CF -->|"yes, confirmed"| OFFD["All deleted, off, in every tab"]
  CF -->|"Abbrechen"| ON2["Stays on"]
  SWON["Switch on"] --> NOW["Plan on screen with unsaved changes: copy at once"]
```

### Open questions

- Q1: A save by download with the copy kept as "downloaded": should that copy hold the saved content (so the user gets back what the download had) or the content before? And what happens to it at the next change (changed again, base now the downloaded revision)?
- Q2: "Unchanged again by undo" after a download save: the plan equals the downloaded state; the copy must stay (marked). Right?
- Q3: The confirmation "Wiederherstellungskopien löschen?" is a dialog over the settings dialog, or a page of it, or an inline part like the remove confirmation of calendar sources? Focus and Escape.
- Q4: The count in the confirmation includes copies of plans open in this and other tabs (their only copy of unsaved work goes). Does the text say enough ("Offene Pläne … bleiben, wie sie sind")?
- Q5: The import page's warning: icon, text of P5 and the button "Übernehmen und Kopien löschen". With no copies: plain "Übernehmen". And when a copy appears between opening the page and pressing the button (another tab)?
- Q6: The other-tab note: text of P2; shown in the tab that opened later; when the other tab closes, does the note go? When a third opens? After Save as (new id)?
- Q7: The other-tab note and the revision note both announced: order and timing in one live region.
- Q8: Where should the user learn that a copy exists at all, while working? (The spec wants no info bar.) Is the first-save note enough for a saved plan with changes?
- Q9: Closing the tab: the browser's own warning stays. Any text needed?
- Q10: The hint line's failure text: at which moment, over which status, and how is it announced when the change's own status comes at the same time?
- Q11: Private windows, full disk (quota), blocked storage: which of the three texts shows where?
- Q12: The switch is disabled without storage (P10): how is that said to a screen reader, and what does it show (on or off)?
- Q13: Copy name shown later by the restore list: file name without `.revN` and extension, or the Save as suggestion for a plan never saved. Language at the time of writing or of showing?
- Q14: A plan of 10 MB: writing each change takes a noticeable time in the worker. Should writes be delayed while the user drags or types?
