<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX check: restore (plan 5 of the settings and recovery package)

Checked on paper: the flow draft in the appendix (Q1-Q16) against design calls 7-12, the package's UX review (P1, P2, P8, P11, P15, P17), the checks of plans 3 and 4, and committed code. "Call 9", "P11" and "Q" mean those documents. U = copy with unsaved changes; D = downloaded, unchanged; X = newer or damaged.

## Faults in what was decided

1. **"Nicht speichern" after a restore loses the downloaded state (high).** Call 9 and the state table meet here. A U copy whose base was downloaded holds one text only: the changed one. The downloaded text lived in the memory of the tab that crashed. Restore, look, Close, "Nicht speichern": column 3 of the table ("write downloaded text") can't be done, column 2 ("delete") loses the cancelled download, which is H1 of plan 4's check again. It also makes "restore just to look" (P11) end in a delete. Fix: H1 below.
2. **Call 9 "changed until its first Save" is wrong for D (medium).** With the worker's `unsaved`, `snapshot()` answers `changed: true`, so the first write (also on page hidden) turns D into U, opening the matching file no longer removes it, and Close nags about changes that don't exist. Fix: Q2.
3. **P8's waiting lock request breaks the restore (high).** By the specification an `ifAvailable` request is refused while another request for the name is queued before it ([Web Locks, grantable](https://www.w3.org/TR/web-locks/), read through a summary). A second start screen's waiting request gets the lock the moment it is free, so the first tab's "Wiederherstellen" can be told "opened in another tab". The tab that comes back from the back/forward cache (M3 of plan 4's check) asks with `ifAvailable` too and then wrongly takes a new `copyId`. Fix: list with `locks.query()` and never wait for a lock (Q5, Q14).
4. **P11's Discard takes no lock (high).** Tab A asks "Verwerfen?", tab B restores and works, A confirms: the copy of the plan open in B is deleted. Fix: H2.
5. **P11's refused restore is a dead end (high).** A copy whose record is fine but whose text the reader refuses has a row with "Wiederherstellen" that fails each time and no way to get the text out. Fix: H3.
6. **P17 has no path for the copy's own errors.** In the draft the second chance goes from the page straight to the plan. A copy opened there needs its reading, list and refusal. Fix: M3.
7. **P11's texts are untrue since call 7:** the intro ("nicht als Datei gespeichert": a U copy has usually been saved before), and the discard text ("die ungespeicherten Änderungen": D has none). P11's revision line says "gespeichert" and "neuere", which plan 3 gave up.
8. **The base's fingerprint.** `snapshot()` computes the base from the opened text. For a restored U that is the changed text. Plan 5 must hand the record's base (`revision`, `fingerprint`, `downloaded`, `neverSaved`) to the recovery code and keep it until the first save. Otherwise the second crash stores a false base, and `matches` could call a changed copy equal to a file.

## Decisions on Q1-Q16

- **Q1: two places.** U and X rows in the section above the buttons. D rows behind a collapsed disclosure **below** the buttons, "Heruntergeladene Pläne (3)". With only D there is no section, no "Ungespeicherte Änderungen" and no announcement: a Firefox user's normal start stays calm. Not merged: two D copies of one plan may be two different contents, and one of them a cancelled download. No expiry needed: in normal use the next open of the downloaded file removes its D, so about one per plan stays; what piles up is collapsed and has "Alle verwerfen…".
- **Q2: restore D unchanged.** The worker opens the text as its base (`unsaved` false), the app is in column 3 of the state table ("base downloaded in this session", the text in memory). Save works (it doesn't require changes) and writes revision + 1; Close asks nothing and keeps D. The hint says what to do. The button stays "Wiederherstellen". With Errors it is the column "opened without parts".
- **Q3: yes,** one confirmation for all D rows shown, plus "Verwerfen…" on each. It deletes only the ids shown that are still D, still unchanged in `time` and free. Not for U: no "discard all" there (the checkbox is the only one).
- **Q4: two rows, then "Alle {number} anzeigen".** One row is about 8.5rem at 375 px by estimate; three put "Neuer Plan" below the fold of 667 px, two keep it at the edge. The checkbox, the privacy line and D go **below** the buttons, so they push nothing.
- **Q5: one wait for both.** The list's read starts with the settings' read and shares its 300 ms. Later than that (or a lock that frees later): the section appears when no pointer is pressed, without focus move. A shift under a pointer can't lose anything here: New, Open, Example and Restore delete nothing, Discard asks.
- **Q6: yes, also for D,** with its own text. File older than the download, or the same revision with another known fingerprint. It is the cancelled download's only second chance. For D "Datei öffnen" is primary and focused (the user chose that file and nothing is unsaved); for U "Änderungen wiederherstellen" as P17 decided. Equality: U by raw text, D by fingerprint.
- **Q7:** `restore.row.record`, plan 3's words: number, date, verb. Only when the record's revision is above the copy's base, never for never saved. On D without icon and without "Prüfe" (superseded, not dangerous).
- **Q8:** one note `revision.restored` with two kinds: `other` (as call 12) and **`older`** (record above the base). Call 12 gives only the first, but after the second-chance page the user has seen no word on it, and Save then writes a number that exists. It sets the warned flag, so no clash note follows. Then other tab, download, first-save (never saved: `isNew`). For U with a base no first-save note. No record is written by a restore; the next save does.
- **Q9:** `prompt.restored.text` (H1). D restored and not changed: no prompt. D restored and changed: the same text.
- **Q10: enough.** The original's lock is released when the plan is accepted; the hint says that the copy stays. After Save its row carries the record line "schon Revision n gespeichert". The restored plan's own first copy comes at its first change.
- **Q11:** text found (`text` is a string in the record): that text as `restlos-{base}.urlaub.json`; else the record as JSON as `restlos-{base}.json` (`base` = `safeBase` of a readable name, else left out: `restlos-kopie`/`restlos-copy`). Always a download, the copy stays, the status says so. A record that can't be turned into text: only "Verwerfen…".
- **Q12:** a dialog with plan 4's texts. Afterwards no rows are left: focus on the h1 "restlos", status `restore.off.done`. Cancel, Escape, failure and "more copies by now" as in plan 4's Q3/Q5, focus on the checkbox after Cancel.
- **Q13:** re-read on showing, message, `visibilitychange` to visible and `pageshow`; before every action the lock and the record decide, so WebKit on `file:` without a channel is only late, never wrong. A re-read keeps rows by key; a row that goes with the focus in it passes it on as Discard does, with `restore.gone`. An open confirmation whose copy goes closes with the same status.
- **Q14: no text.** Such a plan may be alive with unsaved work. The list queries again 1, 3 and 10 s after it showed, while a lock of a stored copy is held, then only on Q13's events. That covers a reload right after a crash.
- **Q15:** U and D with a base: `app.file = { name: record.name }`, the base name without revision and extension: no file of that name is claimed. Title "• Plan – restlos", status line "Plan – ungespeicherte Änderungen" (D: "Plan"). Save suggests `Plan.rev{n+1}.urlaub.json`. Never saved: no file, "• Neuer Plan – restlos", "Noch nicht gespeichert"; the copy's name appears in the hint only. The heading stays the contract name.
- **Q16: enough.** A page before the start screen would stop everyone who only wants to open a file. Issue 0070's "next to Neuer Plan" holds; its reference wording should say "on the start screen, above its buttons".

## Problems

### High

- **H1: "Nicht speichern" of a restored plan puts the copy back as it was restored** (record in memory, same `copyId`, lock freed), until the plan's first committed save; then the state table holds. It loses nothing, makes looking free, covers fault 1 and D with one rule, and the user discards in the list, where Close just led. It changes "Don't save deletes" for this case, and the prompt says so. Conditions: copies on and possible, the copy stored; else the usual prompt text. If the put-back fails, the later content stays. With parts dropped or no locks: the own new copy is deleted as decided, the original is still there, so the same text is true.
- **H2: every delete from the start screen takes the copy's lock (`ifAvailable`) and compares `time` in the deleting transaction.** Held or changed: nothing deleted, `restore.gone`. Locks in error: the comparison alone. Same for "Alle verwerfen" and the raw-text delete after an open. A browser without locks may still offer a copy that another tab has open; then Restore makes a new `copyId` (call 8) and the discard text is the only guard; that tab writes its copy again at its next change.
- **H3: a refused restore turns the row into X** for this page session: "Diese Kopie ist beschädigt." (for `newerSchema` the newer text), "Als Datei sichern", "Verwerfen…". The dialog's first line says the copy is kept and where to save it. Also when the text's `id` or `revision` differs from the record's: never open it under a base that isn't its own.
- **H4: the lock's way through a restore.** Take lock, read again, open, accept: the same held lock becomes the plan's. Refused, Cancel, a dead new worker, a newer token: released. Two presses: the second does nothing (`app.opening` set from the first, with the dialog at once). Test: Escape while reading leaves the copy, its lock free, its row there.
- **H5: the second chance and the plan before.** The discard mark of the plan before is used only at the final accept, of the file or of the copy; Cancel on the page clears it (plan 4, H3). The raw-text delete comes after acceptance, never on "Änderungen wiederherstellen", and never for a copy with other text.

### Medium

- **M1: hostile and broken names.** A name may hold bidi controls, line breaks or 10 MB. Show `safeBase(name)` everywhere (letters, digits, few signs, 100 code points; it drops the controls), `dir="auto"` on the h3, `overflow-wrap: anywhere`; empty: `restore.noName`. Svelte text only. A script in the name is text.
- **M2: wrong times.** Not a finite number, before 2020 or more than a day ahead: "unbekannt", sorted after the others. Else a forged future time is always first and the one named on the page. A real clock fault only costs the order.
- **M3: the copy's reading on the second-chance page.** Choosing restore shows reading, checking and, with entries, the list, titled with the copy. Cancel there or a refusal's OK returns to the page (the file's worker is kept), with the focus on "Datei öffnen"; after a refusal the restore button is gone. Cancel on the page ends the open.
- **M4: the page must not hold up an open.** The look-up shares the 300 ms of the revision record. Too late: no page, the file opens; the copy stays in the list. Never in a New run, for rule sets, for a source's file, for the plan before's own copy, or for X.
- **M5: memory.** Twenty copies of up to 10 MB must not be read at once. Read one record at a time, keep the row's fields, drop the text. At most 100 rows; more: they show after others are gone. The count for "off" uses keys.
- **M6: which copy the page names:** U before D, then the newest. Otherwise a downloaded copy hides the 12 lost days. The line on further copies counts both.
- **M7: the list after Close.** Re-read after the queue is empty and the lock is released (plan 4, M2), so the own D or put-back copy is there at once; the heading takes the focus first, the status comes a frame later and only when U rows exist.
- **M8: the busy state.** While a file or copy opens, New, the prompt, a dialog or the example runs, the rows' buttons do nothing; a drop or Ctrl+O during a discard dialog does nothing (as with each modal).
- **M9: "Wiederherstellen" with several copies:** P8's line about a new tab stays, only with at least two U rows.
- **M10: `main.engineDead`** promises a restore after the reload. With Q14's queries that holds even if the old page frees its lock late; without them it doesn't.

### Low

- **L1:** a newer database shows no list though copies may exist; the settings say so. Not worth a start screen text.
- **L2:** the restored never-saved plan shows `isNew`'s resting hint; the restore status must be shown first, until the next status.
- **L3:** the open dialog's list can show the same warnings again that the file showed. Wanted: the copy is untrusted.
- **L4:** `open.refused.*` says "Diese Datei". The lead line says "Kopie"; not worth a second set of sentences.
- **L5:** two copies of one name in the same minute have the same button names; the rows still differ for sight by order. Accepted.
- **L6:** a checkbox that opens a dialog is unusual; decided (R5) and controlled, so Cancel leaves it unticked.
- **L7:** the two-row limit hides X rows behind the button when they are old. U and X are sorted together.
- **L8:** someone who reopens an old file on purpose meets the D page each time until D is discarded. One Enter.
- **L9:** a crash between a save and the delete leaves U with the base below the record: the row warns. Right.
- **L10:** on a shared computer names show; the checkbox and Firefox's path rule are the answer. "Nicht speichern" no longer removes a *restored* copy (H1); the prompt says so.

## The table

"Name, time": `h3` name, line time. All buttons act only with the free lock (H2).

| | U never saved | U with a base | D | newer | damaged |
| --- | --- | --- | --- | --- | --- |
| Where | section | section | disclosure below | section | section |
| Row | name, time, "Noch nie gespeichert" | name, time, "Geändert seit Revision n" (base downloaded: "… (heruntergeladen)"), record line | name, time of download, "Revision n, heruntergeladen", quiet record line | name if readable, time, newer text | name if readable, time, damaged text |
| Buttons | Wiederherstellen, Verwerfen… | same | same; for all: Alle verwerfen… | Als Datei sichern, Verwerfen… | same |
| Wiederherstellen does to the copy | nothing until a change; then rewritten under the same `copyId`; without locks or with parts dropped: new `copyId`, original stays, its lock freed | same | same | – | – |
| Verwerfen | deleted after the confirmation | same | same | same | same |
| Als Datei sichern | – | – | – | stays | stays |
| Restored: changed | yes | yes | no (with Errors: yes) | – | – |
| File name | none, `isNew` | `record.name`, no handle | `record.name`, no handle | – | – |
| Base | none | the record's revision, fingerprint, `downloaded` | the text itself: revision, fingerprint, `downloaded` | – | – |
| Parts dropped | `isNew`, no fingerprint | revision kept, no fingerprint | revision kept, no fingerprint, changed | – | – |
| Notes | other tab, first-save | `revision.restored`, other tab | same | – | – |
| Prompt | `prompt.restored.text` | same | only after a change, same text | – | – |
| Nicht speichern | put back as restored | same | put back (the downloaded text) | – | – |
| Save by handle | copy deleted | same | same | – | – |
| Save by download | D | D | D | – | – |
| Announced at start | yes | yes | no | no | no |

Undo history is gone in each. A restored plan unchanged and closed (D only): copy stays D.

## Texts

Flat keys. `{when}` is `restore.when`'s result, `{number}`/`{own}`/`{newest}` from `formatNumber`, `{date}` long without weekday in `restore.when`, long in the notes as in plan 3. `{name}` is the cleaned name.

`restore.when` – de `{known, select, yes {{date}, {time}} other {unbekannt}}` – en `{known, select, yes {{date}, {time}} other {unknown}}`

`restore.title` (h2) – de `Ungespeicherte Änderungen` – en `Unsaved changes`

`restore.intro` (`count` = U rows, 0 when only X rows)
- de: `{count, plural, =0 {restlos hat in diesem Browser Kopien von Plänen, die es nicht lesen kann.} one {restlos hat in diesem Browser eine Kopie eines Plans mit Änderungen, die vielleicht in keiner Datei stehen.} other {restlos hat in diesem Browser Kopien von Plänen mit Änderungen, die vielleicht in keiner Datei stehen. Für eine weitere Kopie öffne restlos in einem neuen Tab. Was du nicht wiederherstellst, bleibt hier.}}`
- en: `{count, plural, =0 {restlos has copies of plans in this browser that it can't read.} one {restlos has a copy of a plan in this browser with changes that may not be in any file.} other {restlos has copies of plans in this browser with changes that may not be in any file. For another copy, open restlos in a new tab. What you don't restore stays here.}}`

`restore.status` (announced)
- de: `{count, plural, one {Ein Plan mit ungespeicherten Änderungen lässt sich wiederherstellen.} other {{number} Pläne mit ungespeicherten Änderungen lassen sich wiederherstellen.}}`
- en: `{count, plural, one {One plan with unsaved changes can be restored.} other {{number} plans with unsaved changes can be restored.}}`

`restore.noName` – de `Kopie ohne Namen` – en `Unnamed copy`

`restore.row.time` – de `{kind, select, downloaded {Stand: {when}} other {Letzte Änderung: {when}}}` – en `{kind, select, downloaded {As of: {when}} other {Last change: {when}}}`

`restore.row.base`
- de: `{kind, select, new {Noch nie gespeichert} downloaded {Revision {own}, heruntergeladen} changedDownload {Geändert seit Revision {own} (heruntergeladen)} other {Geändert seit Revision {own}}}`
- en: `{kind, select, new {Never saved} downloaded {Revision {own}, downloaded} changedDownload {Changed since revision {own} (downloaded)} other {Changed since revision {own}}}`

`restore.row.record` (`kind`: `changed` or `downloaded`)
- de: `Am {date} wurde auf diesem Gerät {how, select, saved {schon Revision {newest} dieses Plans gespeichert} downloaded {schon Revision {newest} dieses Plans heruntergeladen} other {schon Revision {newest} dieses Plans geöffnet}}.{kind, select, changed { Prüfe den Plan, bevor du ihn speicherst.} other {}}`
- en: `On {date}, {how, select, saved {revision {newest} of this plan was already saved} downloaded {revision {newest} of this plan was already downloaded} other {revision {newest} of this plan was already opened}} on this device.{kind, select, changed { Check the plan before you save it.} other {}}`

`restore.row.unreadable`
- de: `{reason, select, newer {Diese Kopie stammt von einer neueren Version von restlos.} other {Diese Kopie ist beschädigt.}}`
- en: `{reason, select, newer {This copy comes from a newer version of restlos.} other {This copy is damaged.}}`

`restore.restore` – de `Wiederherstellen` – en `Restore`
`restore.restoreLabel` – de `Wiederherstellen: „{name}“, {when}` – en `Restore: “{name}”, {when}`
`restore.discard` – de `Verwerfen…` – en `Discard…`
`restore.discardLabel` – de `Verwerfen…: „{name}“, {when}` – en `Discard…: “{name}”, {when}`
`restore.export` – de `Als Datei sichern` – en `Save as file`
`restore.exportLabel` – de `Als Datei sichern: „{name}“, {when}` – en `Save as file: “{name}”, {when}`
(The names begin with the visible text, for voice control; P11 had it behind the plan's name.)

`restore.showAll` – de `Alle {number} anzeigen` – en `Show all {number}`

`restore.exported` (status) – de `Heruntergeladen als {name}. Die Kopie bleibt, bis du sie verwirfst.` – en `Downloaded as {name}. The copy stays until you discard it.`
`restore.exportName` (file name without a readable base) – de `restlos-kopie` – en `restlos-copy`

`restore.gone` (status) – de `Diese Kopie ist inzwischen in einem anderen Tab geöffnet, geändert oder gelöscht.` – en `This copy has meanwhile been opened, changed or deleted in another tab.`

`restore.unavailable` (status; storage fails at Restore, Discard or Sichern) – de `Das hat nicht geklappt. Die Kopie wurde nicht verändert.` – en `That didn't work. The copy wasn't changed.`

`restore.downloads` (h2 button; also the group) – de `Heruntergeladene Pläne ({number})` – en `Downloaded plans ({number})`

`restore.downloadsText`
- de: `Diese Pläne hast du heruntergeladen. restlos behält ihre Kopien, weil es nicht sehen kann, ob die Dateien da sind. Öffnest du eine Datei davon, verschwindet ihre Kopie.`
- en: `You downloaded these plans. restlos keeps their copies because it can't see whether the files exist. When you open one of the files, its copy goes.`

`restore.discardAll` – de `Alle verwerfen…` – en `Discard all…`

`restore.discard.title` (dialog) – de `{count, plural, one {Kopie verwerfen?} other {{number} Kopien verwerfen?}}` – en `{count, plural, one {Discard copy?} other {Discard {number} copies?}}`

`restore.discard.text`
- de: `{kind, select, downloaded {Die Kopie von „{name}“, {when}, wird gelöscht. Fehlt dir die heruntergeladene Datei, geht dieser Stand endgültig verloren.} all {Die Kopien der heruntergeladenen Pläne werden gelöscht. Was du nicht auch als Datei hast, geht endgültig verloren.} unreadable {Die Kopie „{name}“, {when}, wird gelöscht. Das lässt sich nicht rückgängig machen. Was nur in ihr steht, geht verloren.} other {Die Kopie von „{name}“, letzte Änderung {when}, wird gelöscht. Das lässt sich nicht rückgängig machen. Änderungen, die nur in ihr stehen, gehen verloren.}}`
- en: `{kind, select, downloaded {The copy of “{name}”, {when}, will be deleted. If you don't have the downloaded file, this version is lost for good.} all {The copies of the downloaded plans will be deleted. What you don't also have as a file is lost for good.} unreadable {The copy “{name}”, {when}, will be deleted. This can't be undone. What is only in it is lost.} other {The copy of “{name}”, last changed {when}, will be deleted. This can't be undone. Changes that are only in it are lost.}}`

`restore.discard.confirm` – de `{count, plural, one {Verwerfen} other {Alle verwerfen}}` – en `{count, plural, one {Discard} other {Discard all}}`. With one D row "Alle verwerfen…" isn't shown.

`restore.discarded` (status; `kept` = copies not deleted because they were open or changed)
- de: `{count, plural, =0 {Keine Kopie verworfen.} one {Kopie verworfen.} other {{number} Kopien verworfen.}}{kept, plural, =0 {} one { Eine ist inzwischen geöffnet oder geändert und bleibt.} other { {keptNumber} sind inzwischen geöffnet oder geändert und bleiben.}}`
- en: `{count, plural, =0 {No copy discarded.} one {Copy discarded.} other {{number} copies discarded.}}{kept, plural, =0 {} one { One has meanwhile been opened or changed and stays.} other { {keptNumber} have meanwhile been opened or changed and stay.}}`

`restore.off` (checkbox) – de `Keine Wiederherstellungskopien mehr behalten (in den Einstellungen änderbar)` – en `Don't keep recovery copies anymore (you can change this in the settings)`. Dialog: `settings.recoveryOff`, `.text`, `.confirm`, `.more`, `.failed`.
`restore.off.done` (status) – de `Wiederherstellungskopien gelöscht und ausgeschaltet. In den Einstellungen kannst du sie wieder einschalten.` – en `Recovery copies deleted and turned off. You can turn them on again in the settings.`
Chromium on `file:`: `settings.recoveryChromium`, reused.

`restore.open.title` (open dialog) – de `„{name}“ wiederherstellen` – en `Restore “{name}”`
`restore.open.reading` – de `Die Kopie wird gelesen …` – en `Reading the copy…`
`restore.open.refused` (before the refusal sentence; `place`: `start` or `page`)
- de: `Diese Kopie ließ sich nicht wiederherstellen. Sie bleibt erhalten. {place, select, start {Du kannst sie hier auf dem Startbildschirm als Datei sichern.} other {Auf dem Startbildschirm kannst du sie als Datei sichern.}}`
- en: `This copy couldn't be restored. It is kept. {place, select, start {You can save it as a file here on the start screen.} other {On the start screen you can save it as a file.}}`

`restore.open.withoutNote` (in place of `open.withoutNote`) – de `Die Teile mit einem Fehler werden nicht geladen. Die Kopie mit allen Teilen bleibt auf dem Startbildschirm.` – en `The parts with an error aren't loaded. The copy with all parts stays on the start screen.` Buttons: `open.cancel`, `restore.open.without` – de `Ohne diese Teile wiederherstellen` – en `Restore without these parts`.

`restore.page.text` (second chance; `kind`)
- de: `{kind, select, downloaded {Von diesem Plan hast du Revision {base} heruntergeladen. restlos hat davon noch eine Kopie, Stand {when}. In der Datei steht Revision {own}.} other {Zu diesem Plan gibt es eine Kopie mit Änderungen. Letzte Änderung: {when}. Sie baut auf Revision {base} auf; in der Datei steht Revision {own}.}}`
- en: `{kind, select, downloaded {You downloaded revision {base} of this plan. restlos still has a copy of it, as of {when}. The file holds revision {own}.} other {There is a copy of this plan with changes. Last change: {when}. It is based on revision {base}; the file holds revision {own}.}}`

`restore.page.name` (only when the names differ) – de `Kopie von: {name}` – en `Copy of: {name}`
`restore.page.same` (D with the file's revision) – de `Beide haben dieselbe Revision, aber verschiedenen Inhalt.` – en `Both have the same revision, but different content.`
`restore.page.kept` (`more` = further offerable copies)
- de: `Öffnest du die Datei, bleibt die Kopie erhalten.{more, plural, =0 {} one { Eine weitere Kopie findest du auf dem Startbildschirm.} other { Weitere Kopien findest du auf dem Startbildschirm.}}`
- en: `If you open the file, the copy is kept.{more, plural, =0 {} one { You'll find another copy on the start screen.} other { You'll find more copies on the start screen.}}`
`restore.page.restore` – de `{kind, select, downloaded {Kopie wiederherstellen} other {Änderungen wiederherstellen}}` – en `{kind, select, downloaded {Restore copy} other {Restore changes}}`
`restore.page.file` – de `Datei öffnen` – en `Open file`

`status.restored` (hint line; `kind`: `changed`, `downloaded`, `parts`)
- de: `{kind, select, downloaded {„{name}“ wiederhergestellt. Fehlt dir die heruntergeladene Datei, speichere den Plan noch einmal.} parts {„{name}“ ohne die fehlerhaften Teile wiederhergestellt. Noch nicht als Datei gespeichert; die vollständige Kopie bleibt auf dem Startbildschirm.} other {„{name}“ wiederhergestellt. Noch nicht als Datei gespeichert.}}`
- en: `{kind, select, downloaded {“{name}” restored. If you don't have the downloaded file, save the plan again.} parts {“{name}” restored without the broken parts. Not saved to a file yet; the complete copy stays on the start screen.} other {“{name}” restored. Not saved to a file yet.}}`

`revision.restored` (note)
- de: `{kind, select, older {Der wiederhergestellte Plan baut auf Revision {own} auf. Am {date} wurde auf diesem Gerät {how, select, saved {schon Revision {newest} dieses Plans gespeichert} downloaded {schon Revision {newest} dieses Plans heruntergeladen} other {schon Revision {newest} dieses Plans geöffnet}}.} other {Der wiederhergestellte Plan baut auf einer anderen Fassung von Revision {own} auf als der, die am {date} auf diesem Gerät {how, select, saved {gespeichert} downloaded {heruntergeladen} other {geöffnet}} wurde.}} Vergleiche beide, bevor du speicherst. Willst du beide behalten, nimm „Speichern unter“.`
- en: `{kind, select, older {The restored plan is based on revision {own}. On {date}, {how, select, saved {revision {newest} of this plan was already saved} downloaded {revision {newest} of this plan was already downloaded} other {revision {newest} of this plan was already opened}} on this device.} other {The restored plan is based on a different version of revision {own} than the one {how, select, saved {saved} downloaded {downloaded} other {opened}} on this device on {date}.}} Compare both before you save. To keep both, use “Save as”.`

`prompt.restored.text` (until the first save, under H1's conditions)
- de: `{next, select, close {Dein wiederhergestellter Plan ist nicht als Datei gespeichert. Wenn du ihn ohne Speichern schließt,} new {Dein wiederhergestellter Plan ist nicht als Datei gespeichert. Wenn du ohne Speichern einen neuen Plan anlegst,} other {Dein wiederhergestellter Plan ist nicht als Datei gespeichert. Wenn du ohne Speichern eine andere Datei öffnest,}} bleibt die Kopie so, wie du sie wiederhergestellt hast, und steht wieder auf dem Startbildschirm. Spätere Änderungen gehen verloren.`
- en: `{next, select, close {Your restored plan isn't saved to a file. If you close it without saving,} new {Your restored plan isn't saved to a file. If you create a new plan without saving,} other {Your restored plan isn't saved to a file. If you open another file without saving,}} the copy stays as you restored it and is on the start screen again. Later changes are lost.`

`main.engineDead`: plan 4's text, unchanged. Glossary: "wiederherstellen – restore".

## Elements in DOM order

### Start screen

1. `div.top` as today. 2. `hgroup` (h1, subtitle) as today. 3. `p role="status"`, always there, empty at first paint, visually the place for "Kopie verworfen." etc.; `restore.status` itself visually hidden. Messages through `announced`.
4. With U or X rows: `section aria-labelledby` h2, start-aligned, at most 40rem:
   `h2 tabindex="-1"`; `p` intro; `ul role="list"`; per `li`: `h3 dir="auto"` name, `p` time, `p` base, record `p` with icon `warning` (decorative), or the unreadable `p`; `div` with two secondary `Button`s, the long accessible names. More than two: `Button` "Alle {number} anzeigen" after the list; pressed, it goes and the third row's first button takes the focus. No `aria-describedby` on the buttons: name and time are in the name.
5. `div.ways` (New, primary; Open; Example) and its hint; the example's alert. As today.
6. With any copy: `div` start-aligned, at most 40rem:
   with D: `h2` > `Button aria-expanded aria-controls`; the panel: `p` text, `ul` of rows as above (no icon), with two or more "Alle verwerfen…". Then `Checkbox` (`aria-describedby` the Chromium line, if shown) and `p.field-hint`. No checkbox while the switch can't be read (newer record); the rows stay.

Tab order with two U rows: top bar (2), rows (4), "Alle anzeigen", New, Open, Example, disclosure, checkbox. New is the 7th or 8th stop. No skip link: the h2s and the primary button are enough for a screen reader, and the hidden rows keep the number fixed.

### Discard and off dialogs

`Dialog` (h2 title, `describedby` the `p`); actions "Abbrechen" (focus), then the confirming button, secondary. Escape is Cancel; focus back to the opener. Off: live line and alert in the footer as on the settings page. While it deletes, the confirming button is `ariaDisabled`.

### Open dialog, page "copy" (`stage.step === "copy"`, after the list; `page` = the step)

`h2` title `open.title` (the file); `p id` text; `p` same revision; `p` copy's name; `p` kept. Actions: "Abbrechen", "Datei öffnen", "Änderungen wiederherstellen". U: the last is primary and focused; D: "Datei öffnen" primary and focused. Each button `aria-describedby` the text: the focus move is what announces the page. Escape and a forced close: Abbrechen. With an Error list before it, its accepting button leads here; "Datei öffnen" then opens without these parts.

### Focus and announcements

| Action | Focus | Announced |
| --- | --- | --- |
| First start with U | stays | `restore.status`, a frame after the paint |
| After Close with U | h1 | h1, then `restore.status` |
| Only D or X | as without copies | nothing |
| A row comes or goes elsewhere | stays; inside the row: next row's first button, else previous, else h1 | `restore.gone` only if the focus was in it; new U: `restore.status` |
| Restore | dialog, then main heading | heading; a frame later `status.restored`, then a note's region |
| Restore, gone | next row as above | `restore.gone` |
| Restore refused, OK | the row's new first button "Als Datei sichern" | its name |
| Restore, Cancel or Escape | the row's "Wiederherstellen" | its name |
| Discard | next row's first button, else previous, else h1 | `restore.discarded` |
| Discard all | disclosure's button, if rows stay; else h1 | `restore.discarded` |
| Off | h1 | `restore.off.done` |
| Sichern | stays | `restore.exported` |

375 px: buttons of a row side by side by estimate, wrapped at 320 px or 200 % text; nothing beside the h3. Names wrap anywhere. At 200 % text the section is longer than a screen and scrolls with the page; the dialogs are issue 0088 (dialogs at 200 % text on a phone's width).

## Walks

| Who | Outcome with the fixes |
| --- | --- |
| Crash, 12 unsaved days | first row at the next start; restored, changed, Save asks where |
| Closed tab | the same; the heading doesn't say "crash" |
| Reload after a crash, old lock held | row appears within 1-10 s, announced (Q14) |
| Firefox, twenty D, five plans | one collapsed line below New; "Alle verwerfen…" |
| Shared computer | names visible; checkbox below, asks, clears all |
| Two start screens | both list; lock decides; `restore.gone` in the other, nothing deleted (H2) |
| Two copies of one plan | two rows by time; second tab: other-tab note; saves: number clash, noted |
| Newer app's, damaged | row, Sichern, Verwerfen…; never opened |
| Hostile copy | text cleaned, time unknown, reader and limits; can still offer a false plan with a true `id`, as any file can; it can also delete copies. The Chromium line is the warning |
| Old file, U there | page; Enter restores; file choice keeps the copy |
| Old file, D there | page; Enter opens the file; older note follows |
| Restore, change of mind | Close, Nicht speichern: copy back as it was (H1); D: no prompt |
| Parts dropped | new copy, original stays with its row; hint says so |
| Keyboard, Orca | all reachable; one status region; no focus theft at start |
| No storage, copies off | no section, no checkbox, nothing read |

## Prior art

- Word lists several files with date and time, confirms Delete, and labels keeping unreviewed ones "safest option" ([Microsoft](https://support.microsoft.com/topic/5851ef9c-dcd6-4c42-9364-ad3416d8497d), read through a summary): keep by default, H1.
- LibreOffice: confusion whether Discard means one or all, leading to loss; separate labels proposed ([UX list](https://listarchives.libreoffice.org/global/ux-advise/2018/01/msg00006.html), read through a summary): "Alle verwerfen…". Failed recoveries that return at each start (search result only): H3.
- Live regions must exist before they are filled ([MDN](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions), [ARIA22](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA22), search results); whether WCAG 4.1.3 covers content at load is disputed (search result).
- Locks after a reload: [WebKit 283528](https://bugs.webkit.org/show_bug.cgi?id=283528) (search result): Q14. Nothing found on long lists on a start screen or on layout shift under a pointer.

## Not checked

No build, test, browser or Orca. ICU not compiled; heights and tab stops are estimates. `locks.query()` on `file:` in Firefox and WebKit; release after `kill -9`; whether a cursor really avoids loading all texts; a record that can't be made JSON; Firefox's exposure of a heading with a button; a second engine kept during the second-chance page at 10 MB; how the recovery module of plan 4 (Tasks 2-3, being built) can take a foreign base and a put-back record. `Dialog` and commands were read in excerpts; `SettingsDialog.svelte`, `DownloadNote`, `screen-sizes.md` and `settings.md` weren't read, and `accessibility.md` and `file-operations.md` only in part.

## Appendix: the draft that was checked

Built on: design `docs/superpowers/specs/2026-11-23-settings-recovery-design.md` (calls 9, 10, the rest of 7, 8, 11 and 12), the package's UX review `…-settings-recovery-ux-review.md` (P1, P2, P8, P11, P15, P17) and the checks of plans 3 and 4 (`2026-11-24-revision-record-ux-check.md`, `2026-11-24-recovery-copies-ux-check.md`: the copy's fields and states U and D, the discard mark, the switch, `main.engineDead` with its text, the confirmation texts, faults 6, 7 and 9).

### What is built

1. **List on the start screen:** a section above the buttons, "Ungespeicherte Änderungen", one row per copy whose lock is free: name, time of the last change, "Geändert seit Revision n" / "Noch nie gespeichert", a warning when the revision record knows a newer revision, "Wiederherstellen", "Verwerfen…". Below: the checkbox "Keine Wiederherstellungskopien mehr behalten", and on `file:` in Chromium the sentence on other local files.
2. **Downloaded, unchanged copies (D):** rows of their own kind, quiet: named as downloaded, not counted in the announcement of unsaved changes, easy to discard (all at once?).
3. **Restore:** takes the lock, reads the copy again, opens its text in a fresh worker as untrusted input with the reader, limits, checks and the open dialog's list; the plan is open with unsaved changes, without a handle, its file name shown; same `copyId`, or a new one when parts were dropped (the original stays); base compared with the revision record (`revision.other` with the base's wording), other-tab check; its own Close prompt text; hint "„{name}“ wiederhergestellt. Noch nicht als Datei gespeichert."
4. **Unreadable copies** (newer app, damaged): row without Wiederherstellen, with "Als Datei sichern" and "Verwerfen…".
5. **Discard:** a confirmation, focus to the next row.
6. **The second chance on opening a file:** a page of the open dialog after its list when a free copy of the same id has a base revision at least the file's and other content; "Abbrechen", "Datei öffnen", "Änderungen wiederherstellen". A copy whose raw text equals the accepted file's text is deleted.
7. **Dead worker:** `main.engineDead` with `copy`.
8. **Updates of the list:** on every showing of the start screen, on messages, on visibility, when a held lock becomes free (a reload right after a crash).

### Flow

```mermaid
flowchart TD
  ST["Start screen shows (first start, after Close)"] --> L{"Free copies?"}
  L -->|"none"| N["No section"]
  L -->|"some"| S["Section above the buttons; status announced"]
  S -->|"Wiederherstellen"| K{"Lock free, copy there and readable?"}
  K -->|"no"| G["Status: opened or deleted elsewhere; row goes"] --> S
  K -->|"yes"| R["Fresh worker: read, check"]
  R -->|"refused"| RF["Open dialog says why; copy and lock free again"] --> S
  R -->|"list with Errors"| OL["Open dialog's list: Cancel / Open without these parts"]
  OL -->|"Cancel"| S
  OL -->|"accept"| O["Main screen: changed, no handle; new copyId, original stays"]
  R -->|"no list"| O2["Main screen: changed, no handle, same copyId"]
  O --> RC["Base against the revision record; other tab"]
  O2 --> RC
  S -->|"Verwerfen…"| D["Confirmation"] -->|"Verwerfen"| DD["Deleted; focus to the next row"] --> S
  S -->|"checkbox"| CF["Confirmation: all deleted, switch off"]
  F["Open a file, accepted or with list"] --> Q{"Free copy: same id, base at least the file's, other content?"}
  Q -->|"yes"| PG["Page: Abbrechen / Datei öffnen / Änderungen wiederherstellen"]
  PG -->|"Datei öffnen"| A["File accepted; copy stays"]
  PG -->|"Änderungen wiederherstellen"| O2
  PG -->|"Abbrechen, Escape"| KEEP["Plan before stays"]
  Q -->|"no"| A
  A --> EQ["Copies whose text equals the file's: deleted"]
```

### Open questions

- Q1: How are D rows (downloaded, unchanged) shown next to U rows: one list with two kinds, two lists, or a collapsed "Heruntergeladene Pläne (3)"? What is the heading when only D rows exist (nothing is unsaved)? In Firefox every plan saved by download leaves one; after a month there may be twenty. Should D copies of one plan id be merged (only the newest kept)? What does the announcement say?
- Q2: What does "Wiederherstellen" mean for a D row (the content is, as far as the app knows, in the downloaded file)? Changed until the first Save? Its base is the downloaded revision; a Save would write revision + 1.
- Q3: Discard for D rows: one confirmation for all ("Alle heruntergeladenen verwerfen")?
- Q4: The section's place at 375 px above three stacked buttons: with five rows "Neuer Plan" is far below. Limit to three rows and "Alle anzeigen"?
- Q5: The list arrives after an asynchronous read; the start screen is first painted after at most 300 ms. Wait for the list too, or let it appear above the buttons later (layout shift under a pointer)?
- Q6: The second chance page for a D copy (same content as some download): offered when the opened file is older than the download? Same id, base revision >= file's, other content.
- Q7: The revision line in a row against the record: "Eine neuere Revision (n) wurde am … gespeichert/heruntergeladen/geöffnet." Wording in line with plan 3 (never "neuer" for time).
- Q8: After a restore: which notes (revision.other in the base's wording, other tab, first-save for a plan never saved)? Text for "different version" compared by base.
- Q9: Restore then Close without a change: the prompt asks (changed until first Save). "Nicht speichern" there deletes the copy; the prompt's own text. And for a D copy restored?
- Q10: A restore with parts dropped: new copyId and the original stays in the list. After a Save of the restored plan, the original is offered again at each start. Enough?
- Q11: "Als Datei sichern" for an unreadable copy: name, extension, what happens to the copy after it.
- Q12: The checkbox on the start screen against the settings switch: same confirmation as a dialog; after it the section goes: where is the focus, what is said?
- Q13: Tabs: the list in two start screens; restore in one; messages; WebKit without channel on file:.
- Q14: A copy whose lock is held by a frozen or crashed-but-alive tab: never offered until the browser frees it. Any text?
- Q15: The restored plan's name and window title; the status line; the file name shown without a handle (Save asks where).
- Q16: What of the spec's "restore page": is a section on the start screen enough (issue 0070, recovery copies and restore, says "next to New")?
