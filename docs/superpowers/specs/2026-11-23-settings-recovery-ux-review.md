<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX review: settings and recovery (first draft)

Reviewed: the first draft `2026-11-23-settings-recovery-design.md` (goals, approaches, calls 1 to 11, three flows), against:
- `docs/SPEC.md`, "File operations (editor behavior)", "What is stored where", "Format", "Sharing and validation";
- issues 0070 (recovery copies and restore), 0039 (off switch for single-letter shortcuts), 0024 (UX proposals for the UI branch) and 0025 (browser behaviour left untested by the feasibility run);
- the reference pages `file-operations.md`, `start-screen.md`, `controls.md`, `keyboard-shortcuts.md`, `multilingual-support.md`, `files.md`, `calendar-sources.md` ("Half-day times"), `file-format.md` and `browsers-and-file-urls.md`;
- `docs/feasibility.md`, S1 to S5;
- the code `StartScreen.svelte` and `app.svelte.ts` (the settings fields), and the catalog `de.json`.

The flows were walked on paper: first use, a crashed tab, the same file in two tabs, two plans, keyboard only, screen reader, 375 px. Nothing was run. "By design" below means that it follows from the draft's rules; it was not observed in a build.

## Sources

Read in full or in the part cited, unless marked "search result".

- **Photopea** backs up each open document to IndexedDB every five minutes and opens the backups it finds on the next visit. Closing a document deletes its backup. Its page has no off switch to point to; people who are surprised are told to clear the site data ([Photopea opens up old files](https://www.photopea.com/tuts/photopea-opens-up-old-files/)). This supports an explicit offer over opening by itself, and an off switch that is easy to find (P5).
- **Figma** keeps offline changes in IndexedDB, reachable only from that browser, and says so. It can't word the browser's own close dialog. It keeps the changes for 30 days (7 in Safari), and Discard can't be undone ([Figma help](https://help.figma.com/hc/en-us/articles/360040328553)).
- **Word** lists each recovered file with date and time below the name, confirms Delete, and asks on closing the pane whether to keep the unseen files, where keeping is labelled the "safest option" ([Microsoft: recover your Word files](https://support.microsoft.com/topic/5851ef9c-dcd6-4c42-9364-ad3416d8497d)). This supports several copies of one document in the list, and keeping what was ignored.
- **LibreOffice:** users report that discarding deletes the recovery file, and a UX thread asks for a clearer label when several files are listed (search result, [UX list, January 2018](https://listarchives.libreoffice.org/global/ux-advise/2018/01/msg00013.html)). Weak evidence: no official page was found.
- **Excalidraw** says on its welcome screen "Your drawings are saved in your browser's storage. Browser storage can be cleared unexpectedly. Save your work to a file regularly to avoid losing it.", and when the quota is hit "Browser storage quota exceeded. Changes will not be saved." ([Excalidraw texts](https://raw.githubusercontent.com/excalidraw/excalidraw/master/packages/excalidraw/locales/en.json)). This supports a visible message when copies can't be written (P10).
- **Extension settings:** uBlock Origin has back up, restore and reset in one place at the end of its settings pane and recommends regular backups ([uBlock Origin: Settings](https://github.com/uBlockOrigin/uBlock-issues/wiki/Dashboard:-Settings)). Helperbird says that an import replaces the current settings and advises to export first (search result, [Helperbird](https://helperbird.com/help/how-to-import-your-helperbird-settings/)).
- **IndexedDB:** opening with a lower version than the stored one fails with a `VersionError`. An upgrade is blocked until other connections close, which `onversionchange` should do. Transactions started while unloading are aborted, and a clear plus rewrite belongs in one transaction ([MDN: Using IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB)).
- **Web Locks:** names that start with `-` are refused, `ifAvailable` calls back with `null`, locks in private windows are separate, and a failing lock manager gives a `SecurityError` ([Web Locks](https://www.w3.org/TR/web-locks/)). Reports on release after reload and on the back/forward cache differ by browser (search result, [WebKit bug 283528](https://bugs.webkit.org/show_bug.cgi?id=283528)), so a lock that is still held right after a reload must be retried (P8).
- **Screen readers:** the first content of a live region at load is meant not to be announced (search result, [TetraLogical: live regions](https://tetralogical.com/blog/2024/05/01/why-are-my-live-regions-not-working/)); a region should be empty first and filled later ([W3C ARIA issue 1216](https://github.com/w3c/aria/issues/1216), search result).
- **WCAG 2.1.4** asks that single-character shortcuts can be turned off or remapped ([Understanding 2.1.4](https://www.w3.org/WAI/WCAG21/Understanding/character-key-shortcuts)).

## Problems

### P1 – One copy per plan `id` overwrites the copy it should protect (high)

- **Where:** call 6 ("per plan `id`"); the third flow's "open the file" branch.
- **What goes wrong:**
  - **Second chance declined.** The tab with "Plan.rev2" crashes with 12 unsaved days. The user starts restlos, ignores the list, opens `Plan.rev2.urlaub.json` and chooses "open the file". The first click on a day writes the copy of the same `id`. The 12 days are gone, with no question asked.
  - **Two tabs.** The same file is open in A and B, each with changes. The copy holds whichever tab wrote last. Both crash; one tab's changes are lost. When B saves, it deletes A's copy.
  - **Two people's files with one `id`.** A file copied in the file manager keeps its `id`. Anna's and Ben's copies replace each other.
- **Fix:** key a copy by a `copyId` made anew each time a plan becomes the plan on screen. It holds the plan's `id` as a field. A tab deletes only its own `copyId`. Restore takes over the copy's `copyId`, so it makes no second one. Several copies of one `id` are separate rows in the list.
- **Spec:** it doesn't fix the key. Its lock on the `id` doesn't separate these cases (P2).

### P2 – The lock on the plan's `id` hides copies, and says nothing about a plan open twice (high)

- **Where:** call 7; spec "Each open tab holds a Web Lock on its plan's `id`".
- **What goes wrong:**
  - A and B both hold the file open, A crashes. B's lock hides A's copy for as long as B is open, and after B closes it is offered, by then perhaps against a newer revision. The user who looks for it right after the crash finds nothing.
  - B asks for a lock that A holds. The draft has no outcome: a waiting request, or `ifAvailable` with nothing held.
  - Both tabs at revision 2 save. Both write revision 3. In Chromium, through a handle, the second silently overwrites the first one's file.
  - A duplicated tab is a fresh page: it shows the start screen, and the original's copy is not offered. That is right and needs no text. The risk is only that the user opens the file there as well.
- **Fix:** two kinds of lock.
  - An exclusive lock `restlos-copy:{copyId}`, held for as long as the plan is on screen. A copy is offered when this lock is free. This keeps the spec's meaning, "a plan open in another tab isn't offered", for the copy of that tab; the spec's sentence has to be moved to reference in this form.
  - A shared lock `restlos-plan:{id}`, to see another tab with the same plan (`locks.query`). After an open or restore that finds one, a note under the toolbar, not a dialog: "Dieser Plan ist noch in einem anderen Tab geöffnet. Wer zuletzt speichert, überschreibt die Änderungen des anderen Tabs." ("This plan is also open in another tab. Whoever saves last overwrites the other tab's changes."), with "Hinweis schließen". The check runs at open, so the note is in the second tab only. Firefox sees only tabs of the same HTML file path.
  - The prefix also keeps names from starting with `-`.

### P3 – A first Save and Save as leave a stale copy behind (high)

- **Where:** call 6, "deleted on Save"; `file-operations.md`, "Save as" (new `id`) and "Save" (a plan created in the app has no file, so its Save is Save as).
- **What goes wrong:** New, plan a week, "Speichern…". Save as gives a new `id`. With a key per `id`, the copy under the old `id` stays. At the next start the list offers "Beispiel GmbH_2027, noch nie gespeichert", though it was saved. This happens to every new user after the first plan. The lock keeps the old `id` too.
- **Fix:** the copy is deleted by `copyId` when the worker has committed, for Save and Save as alike. After Save as, the plan lock moves to the new `id`. The example gets its first `copyId` after its Save as. A failed or cancelled save deletes nothing.

### P4 – "Don't save" and the same file: the draft offers what the user just gave up (high)

- **Where:** call 6 with the third flow; issue 0070's second criterion.
- **What goes wrong:**
  1. Plan.rev2 has unsaved changes. Open → "Nicht speichern" → choose the same Plan.rev2 (the natural "throw it all away" move).
  2. The copy is still there, as it must be until the new file is accepted. The check "copy of this id newer?" runs before that, so the app offers to restore what was just refused.
  3. The opposite fault: if the check comes after the deletion, a copy of this `id` from another tab must still be offered.
- **The full table,** with "own copy" meaning this tab's `copyId`:

  | Way | When the own copy goes |
  | --- | --- |
  | Open, Ctrl+O, after "Nicht speichern" | when the new plan is accepted; cancel in the picker, a refusal, Cancel in the list: kept |
  | A drop, after "Nicht speichern" | when the dropped file is accepted; refused or cancelled: kept |
  | New, after "Nicht speichern" | when Create accepts; Cancel, Escape, a refused Create: kept |
  | New → "Aus Regelwerk…" → picker cancelled | kept |
  | Close, after "Nicht speichern" | with `app.close` |
  | View example | never from a plan: the button is on the start screen only; the plan is gone by then |
  | The plan returns to its saved state (undo) | as soon as `changed` is false, outside a save |
  | The prompt's Save fails or is cancelled | kept |
  | Tab closed, reload, crash, dead worker | kept |

- **Fix:** adopt the table, with a test per row. The opening check excludes the own `copyId`. The undo row is missing in the draft: without it, "Ctrl+Z until clean, then close the tab" makes an offer of nothing at the next start.
- **Order of writes:** a delete waits for a running write and cancels a queued one. Otherwise a late write brings the copy back after "Nicht speichern". When New's Create or an opened file replaces the plan, delete the old copy only after the replacement is accepted; for a new plan, write its first copy at once, since a new plan counts as changed.

### P5 – The spec's checkbox "Don't keep recovery copies anymore" is missing (high, contradicts the spec)

- **Where:** call 8; spec "Restore" ("and a checkbox 'Don't keep recovery copies anymore (you can change this in the settings)'").
- **What goes wrong:** someone on a shared computer is surprised to find a plan there. The off switch is in a dialog that this screen doesn't even open (P6).
- **Fix:** put the checkbox below the list: "Keine Wiederherstellungskopien mehr behalten (in den Einstellungen änderbar)" ("Don't keep recovery copies anymore (you can change this in the settings)").
  - Ticking asks the same confirmation as the settings switch, since off deletes copies. Cancel leaves it unticked. The box is controlled, as `Checkbox` already works.
  - **Title:** "Wiederherstellungskopien löschen?" ("Delete recovery copies?").
  - **Text:** "{count, plural, one {Auf diesem Gerät liegt eine Kopie mit ungespeicherten Änderungen. Sie wird gelöscht.} other {Auf diesem Gerät liegen {number} Kopien mit ungespeicherten Änderungen. Sie werden gelöscht.}} Neue werden nicht mehr angelegt. Offene Pläne und gespeicherte Dateien bleiben, wie sie sind." ("{count, plural, one {There is one copy with unsaved changes on this device. It will be deleted.} other {There are {number} copies with unsaved changes on this device. They will be deleted.}} No new ones will be kept. Open plans and saved files stay as they are.").
  - **Buttons:** "Abbrechen" ("Cancel"), which takes the focus, and "Löschen und ausschalten" ("Delete and turn off").
  - Without any copy, the switch turns off without asking. The count includes copies of plans open in other tabs, which stop writing (P9).
  - Turning it on again writes a copy at once when the plan on screen has unsaved changes.

### P6 – The settings can't be reached from the start screen (high)

- **Where:** "Where settings are changed", option 1; `controls.md`, "File menu" (the main screen's toolbar only).
- **What goes wrong:** a user with a new computer wants to import settings first, or to turn copies off before planning. The start screen has no File menu and no More menu. They must open the example to get there. In the File menu, "Dateibefehle", settings are also out of place: every entry there acts on the plan.
- **Fix:**
  - **Start screen:** a button "Einstellungen…" ("Settings…") at the top, at the inline end after the language switch. At 375 px it wraps below the switch.
  - **Wide toolbar:** the last entry of "Datei", set apart by a gap twice the menu's own, as the plan commands are in the More menu. A new toolbar button would use width the toolbar doesn't have. The menu's accessible name becomes "Dateibefehle und Einstellungen" ("File commands and settings").
  - **Compact toolbar:** the last entry of "Mehr", after the language switch.
  - The focus goes back to "Einstellungen…", "Datei" or "Mehr".
- **The dialog,** titled "Einstellungen" ("Settings"), with `titleFocus` and `scrollCue`, in this order:
  1. the line "Gilt auf diesem Gerät, nicht in der Plandatei. Änderungen gelten sofort." ("Applies on this device, not in the plan file. Changes apply at once.") as the dialog's description;
  2. "Anzeige" ("Display"): Sprache, Darstellung, Ansicht, Kalenderwochen, Nach Wochentag ausrichten;
  3. "Tastatur" ("Keyboard"): the shortcuts switch (P14);
  4. "Halbtagszeiten" ("Half-day times", P13);
  5. "Wiederherstellung" ("Recovery"): the switch, its text (P15);
  6. "Einstellungen sichern" ("Back up settings"): "Exportieren" ("Export"), "Importieren…" ("Import…");
  7. the button "Schließen" ("Close").
- **Undo:** no Cancel button, since each control shows its own state and changing it back undoes it, as in the toolbar. Only the import is a bulk change, and it has a preview (P12). A reset button isn't needed.
- **The toolbar** keeps view, weeks, align, mode and language. The same labels are used in both places.
- **Language change in the dialog:** the texts change, the focus stays on the switch, and the title is not focused again.

### P7 – Settings: the two tabs, the late read and the toolbar can overwrite each other (high)

- **Where:** call 2 (one record, "Changes save at once … through a BroadcastChannel, so two tabs don't overwrite each other's fields"); "The start waits … at most a fixed time, then uses the defaults".
- **What goes wrong:**
  - A BroadcastChannel has no order with the write. A sets dark and B sets English in the same moment; each writes the whole record from its own state. One of the two is lost.
  - Storage is slow at start. The defaults show. The user switches the view. The whole record with default language and "Recovery copies: on" replaces the stored one. A user who had turned copies off gets copies again.
  - A late read turns the page to English or to the columns while the user drags in the tiles.
  - Two plans side by side, the tiles in one tab and the columns in the other: each press of V in one tab changes the other.
- **Fix:**
  - Each field is one record, or the write is a read-modify-write of the changed field in one `readwrite` transaction.
  - A late read fills only fields that the user hasn't touched in this tab. After the first user input on the page it sets only "Recovery copies" and "Single-letter shortcuts"; display fields wait for the next start.
  - Until the recovery switch has been read, no copy is written. A read that fails counts as no storage.
  - The channel sends (field, value). Language, mode, shortcuts and recovery copies apply live in other tabs. View, weeks, align and half-day times apply at the next start: they belong to the work in that tab.
  - Nothing is announced in the other tab.
  - The page shows its background but no content until the read or its limit, so the language and mode don't flash. 300 ms is a proposal without a source.

### P8 – Several tabs at start offer the same copy (medium)

- **Where:** calls 7 and 8; "Several copies restore one at a time, in this tab".
- **What goes wrong:**
  - After a browser crash, session restore reopens three restlos tabs. All three list the same copies. The user restores in one, then in the next.
  - Right after a reload (F5), the old page may still hold the lock, so the copy isn't offered and the user believes the changes are lost.
  - A restore from the list puts the plan on screen; the other copies are out of sight until Close. A user with two plans thinks the second is gone.
- **Fix:**
  - "Wiederherstellen" first takes the copy's lock with `ifAvailable`, then reads the copy. If either fails, the row goes and the list's status says "Diese Kopie ist inzwischen in einem anderen Tab geöffnet oder gelöscht." ("This copy has meanwhile been opened in another tab or deleted.").
  - The list is read again when a copy is written or deleted elsewhere (channel), when the page becomes visible, and for a lock that is held at load, when a waiting request gets it. Such a waiting request is released at once after the list is updated.
  - The list is read on every showing of the start screen, also after Close, and only after the delete of "Nicht speichern" is done.
  - With more than one row, a line says "Für eine weitere Kopie öffne restlos in einem neuen Tab. Was du nicht wiederherstellst, bleibt hier." ("For another copy, open restlos in a new tab. What you don't restore stays here.").
  - A lock error (`SecurityError`) counts as "not held": a copy shown once too often is better than one never shown. The tab then adds no note of P2.

### P9 – Turning copies off does not reach other tabs, and import can turn it off without asking (high)

- **Where:** call 10 and call 5.
- **What goes wrong:**
  - Copies are off in tab A. Tab B writes on at its next change. The user was told that no copies are kept.
  - An imported settings file says "Recovery copies: off". "Übernehmen" deletes the copies of other plans, and the preview says only "aus".
- **Fix:**
  - The write of a copy reads the recovery switch in the same transaction that writes it, over both stores. No message can be missed then. The channel only makes it quicker.
  - An import that turns it off shows, above the buttons, the confirmation text of P5 as a warning (icon and text) and the primary button reads "Übernehmen und Kopien löschen" ("Apply and delete copies"). There is no second dialog.

### P10 – When storage fails during work, the user trusts copies that don't exist (medium)

- **Where:** anti-goal "says so in the settings dialog"; call 1.
- **What goes wrong:** storage is blocked, full, or lost after a site data wipe while the tab is open. The copy fails silently. A crash loses the work. The same for a private window: copies work until the window closes, then go, and the app can't see that it is private.
- **Fix:** the spec's "no info bar while working" is about the normal case and holds for it.
  - **Settings, storage not available:** "Dieser Browser lässt restlos hier nichts speichern. Einstellungen gelten bis zum Neuladen, und es gibt keine Wiederherstellungskopien. Speichere deinen Plan als Datei." ("This browser doesn't let restlos store anything here. Settings last until you reload, and there are no recovery copies. Save your plan as a file."). All controls still work; the recovery switch is disabled with this text as its description. The settings export works.
  - **Settings, newer database** (an older `restlos.html` in Chromium beside a newer one, since all local files share storage; `VersionError`): "Eine neuere Version von restlos hat die Daten dieses Browsers angelegt. Diese Version kann sie nicht lesen." ("A newer version of restlos created this browser's data. This version can't read it."), then the second and third sentence above. An app never bumps the database version for a new field; a tab closes its connection on `versionchange` and then counts as no storage. An upgrade that is blocked counts as no storage for this start.
  - **The first failed copy of a page session:** the hint line says, announced, "Die Wiederherstellungskopie konnte nicht geschrieben werden. Speichere den Plan als Datei." ("The recovery copy couldn't be written. Save the plan as a file."). It comes once per page session and again only after a success. If there is no storage from the start, this text doesn't come; the first-save note and the status line already say that the plan isn't saved.
  - **Dead worker:** its copy up to the last written change is there after the reload. The alert can then add "Nach dem Neuladen kannst du die letzten Änderungen wiederherstellen." ("After reloading you can restore the last changes."), only when a copy was written in this session.

### P11 – The restore list: place, announcement, focus and the missing cases (medium)

- **Where:** call 8, "lists the offered copies under its buttons".
- **What goes wrong:**
  - The crashed user looks for the lost plan, sees the primary "Neuer Plan" first, and at 375 px the list may lie below the fold after three stacked buttons and the hint.
  - The list arrives after an asynchronous read. If the buttons are above, nothing moves, but a screen reader user who already reads the buttons never hears of it. A live region that is filled at load isn't announced.
  - "Wiederherstellen" three times in a row says nothing to a screen reader.
  - "Basiert auf Revision 1" makes no sense for a plan never saved.
- **Fix:**
  - **Place:** a `<section>` with an `h2` between the subtitle and the buttons, start-aligned, at most 40rem wide. The page renders it with its first paint (P7's wait), so nothing jumps. "Next to New" in issue 0070 (recovery copies and restore) holds: it is the same screen. "Neuer Plan" stays the one primary button of its area; the rows' buttons are secondary.
  - **Heading:** "Ungespeicherte Änderungen" ("Unsaved changes"). It doesn't say "crash": a deliberately closed tab ends up here too.
  - **Intro:** "restlos hat Kopien von Plänen gefunden, die nicht als Datei gespeichert wurden." ("restlos found copies of plans that weren't saved to a file."). This answers proposal 4 of issue 0024 (the restore page says "not yet saved to a file").
  - **A row** is an `<li>` with an `h3` of the plan's name and the lines:
    - "Letzte Änderung: 23. November 2026, 14:32" ("Last change: 23 November 2026, 14:32");
    - "Geändert seit Revision 2" ("Changed since revision 2") or, never saved, "Noch nie gespeichert" ("Never saved");
    - with a newer record: the triangle icon and "Eine neuere Revision ({revision}) wurde am {date} gespeichert. Prüfe den Plan, bevor du ihn speicherst." ("A newer revision ({revision}) was saved on {date}. Check the plan before you save it.").
    - The buttons "Wiederherstellen" ("Restore"), named "„{name}“ wiederherstellen, Änderung {time}" ("Restore “{name}”, changed {time}"), and "Verwerfen…" ("Discard…"), named in the same way. Visible texts are contained in the names. The time is needed since two rows may share a name (P1).
  - Newest first. At 375 px the buttons wrap below the lines.
  - **Announced at start:** an empty `role="status"` outside the list; one frame after the first paint it gets "{count, plural, one {Ein Plan mit ungespeicherten Änderungen lässt sich wiederherstellen.} other {{number} Pläne mit ungespeicherten Änderungen lassen sich wiederherstellen.}}" ("{count, plural, one {One plan with unsaved changes can be restored.} other {{number} plans with unsaved changes can be restored.}}"). The focus isn't moved at first load. After Close, the heading "restlos" takes the focus as today and the same text is announced after it. Orca has to confirm this.
  - **Discard:** title "Kopie verwerfen?" ("Discard copy?"), text "Die ungespeicherten Änderungen an „{name}“ vom {time} werden gelöscht. Das lässt sich nicht rückgängig machen." ("The unsaved changes to “{name}” from {time} will be deleted. This can't be undone."), buttons "Abbrechen" (focus) and "Verwerfen" ("Discard"). Then the focus goes to the next row's "Wiederherstellen", else the previous one's, else the heading "restlos"; the status says "Kopie verworfen." ("Copy discarded.").
  - **The restored plan:** the toolbar's heading takes the focus, as with every open. The status line shows "ungespeicherte Änderungen", with the file's name but no handle; a never-saved plan gets `isNew` and the first-save note. It counts as changed until its first Save, as "Open without these parts" does. Undo history is gone, so `canUndo` is false. The hint line says, announced, "„{name}“ wiederhergestellt. Noch nicht als Datei gespeichert." ("“{name}” restored. Not saved to a file yet.").
  - **Restoring just to look:** the prompt on Close would delete the only copy with the usual text. For a restored plan the text of the prompt is "Die wiederhergestellten Änderungen sind nicht als Datei gespeichert. Ohne Speichern gehen sie endgültig verloren." ("The restored changes aren't saved to a file. Without saving they are lost for good.").
  - **A copy the app can't read** (newer app or format, or damaged): the row stays, without "Wiederherstellen", with "Diese Kopie stammt von einer neueren Version von restlos." or "Diese Kopie ist beschädigt." ("This copy comes from a newer version of restlos." / "This copy is damaged.") and the buttons "Als Datei sichern" ("Save as file"), which downloads its text, and "Verwerfen…". For readable copies there is no third button: restore, then save does it. That decides proposal 4 of issue 0024 in part.
  - **No expiry.** The app deletes no copy by itself. Figma's 30 days are for a syncing service.
  - **While an open, New or example runs,** the list's buttons do nothing, as "View example" does now.

### P12 – Import and export: the preview and the wrong files are open (medium)

- **Where:** call 5.
- **What goes wrong:** "shows what changes" for a file with no difference; a plan file picked by mistake; a settings file dropped on the window or opened with "Datei öffnen", which today gives `settingsNotSupported` ("restlos kann sie noch nicht importieren."), false once the import exists. A settings file from a newer version with colour schemes.
- **Fix:**
  - **Picker:** the app's hidden file input, opened inside the click, accepting `.json`. The focus returns to "Importieren…" after a cancel. The dialog stays open on a cancel (`controls.md`, the `cancel` event).
  - **Preview,** a page of the settings dialog with the title "Einstellungen importieren" ("Import settings") and the text "Aus „{file}“. Deine bisherigen Werte werden ersetzt; exportiere sie vorher, wenn du sie behalten willst." ("From “{file}”. Your current values are replaced; export them first if you want to keep them."). A list, only of changed fields: "Darstellung: Automatisch → Dunkel", read as "Darstellung: von Automatisch zu Dunkel" ("Color mode: from Auto to Dark") with the arrow hidden from screen readers. A field missing from the file isn't changed. No checkboxes per field: eight fields, and each can be changed in the dialog after it.
  - **No difference:** "Diese Datei ändert nichts." ("This file changes nothing.") with "Zurück" ("Back") only.
  - **Ignored:** "Nicht übernommen, weil diese Version sie nicht kennt: {names}." ("Not taken over because this version doesn't know them: {names}."), at most five names, then a count, and "Nicht übernommen, weil der Wert ungültig ist: {names}." ("Not taken over because the value is invalid: {names}."). Names from the file are shown as text and cut to 60 characters.
  - **Buttons:** "Zurück" and "Übernehmen" ("Apply"), primary. After it the dialog's first page shows the status "Einstellungen importiert." ("Settings imported."), and the title takes the focus. The whole import is one transaction.
  - **Wrong file,** an alert under the buttons, dialog unchanged: plan or rule set "Das ist keine Datei mit Einstellungen, sondern eine Plandatei oder ein Regelwerk. Öffne sie mit „Öffnen“." ("This isn't a settings file but a plan file or a rule set. Open it with “Open”."); anything else "Das ist keine restlos-Datei mit Einstellungen." ("This isn't a restlos settings file."); too large "Diese Datei ist zu groß für Einstellungen." ("This file is too large for settings."); newer "Diese Datei stammt von einer neueren Version von restlos. Aktualisiere restlos, um sie zu importieren." ("This file comes from a newer version of restlos. Update restlos to import it.").
  - **Open or drop of a settings file:** `settingsNotSupported` becomes "Diese Datei enthält Einstellungen. Importiere sie unter „Einstellungen“ → „Importieren…“." ("This file contains settings. Import it under “Settings” → “Import…”.").
  - **Export:** the download is `restlos.einstellungen.json`; the live line says "Einstellungen als „restlos.einstellungen.json“ heruntergeladen." ("Settings downloaded as “restlos.einstellungen.json”."). In Chromium too it is a download, with no picker: it isn't a document. This download doesn't count in `app.downloads`, whose note is about overwriting the plan.
  - Under the two buttons: "Sichere sie, bevor du restlos aktualisierst oder die Datei verschiebst." ("Back them up before you update restlos or move its file.") This adopts proposal 7 of issue 0024 (suggest exporting the settings before an update).

### P13 – Half-day times as a live setting (medium)

- **Where:** call 3; `calendar-sources.md`, "Half-day times".
- **What goes wrong:** four coupled fields can't apply "at once" each: setting 13:00 as the morning's end passes through an invalid state against the afternoon's start. The text "Die App merkt sich die Zeiten, bis du die Seite neu lädst." becomes false. The import page also writes the value, so a change for one file becomes the device's setting. A user may expect the change to move days already imported.
- **Fix:** reuse the fieldset and its errors. Only four valid times are saved, all together; an invalid field shows its error and nothing is saved, and closing the dialog drops the invalid entry. The import page goes on writing it, as it keeps the last valid times today, and says so: `sources.ics.halvesHint` becomes "Termine mit Uhrzeit werden danach als ganzer oder halber Tag vorgeschlagen. Die App merkt sich die Zeiten auf diesem Gerät." ("Events with a time are suggested as a full or half day by these. The app remembers the times on this device."). In settings the hint is "Gelten für den nächsten iCal-Import. Schon importierte Tage ändern sich nicht." ("Used for the next iCal import. Days already imported don't change."). Both dialogs are modal, so they are never open together in a tab. The reference on the glossary term says "planned as a device setting" and changes with it. Without storage the times last until reload.

### P14 – The shortcuts switch doesn't say what stays (low)

- **Where:** call 4.
- **What goes wrong:** "Einbuchstaben-Kürzel" off, and H still works; the user takes the switch to be broken. V pressed has no feedback when off. `?` isn't built yet, so the switch must not promise it.
- **Fix:** a checkbox "Tastenkürzel mit einem Buchstaben" ("Single-letter shortcuts"), described by "V, W und K. Aus, wenn sie versehentlich auslösen, zum Beispiel bei Spracheingabe. Strg-Kürzel und die Tasten im Kalender (Leertaste, H, Entf, Pfeile) bleiben." ("V, W and K. Turn this off if they trigger by accident, for example with speech input. Ctrl shortcuts and the keys in the calendar (Space, H, Delete, arrows) stay."). With the switch off, V, W and K do nothing, without a hint. `?` is tested with issue 0039 (off switch for single-letter shortcuts) when the key exists; one shared check in `keys.ts` covers it. `keyboard-shortcuts.md` names the switch; the help overview isn't built, so that criterion waits for the help.

### P15 – The privacy text is too late and too narrow (medium)

- **Where:** call 11; spec's fixed sentence.
- **What goes wrong:** only the settings dialog and the restore list carry it. At the restore list, the copies have already existed. The start screen and the first-save note say nothing on what the browser keeps. After "off", revision records (`id`, date, fingerprint) stay without a word. Other local pages can also change what they can read: a copy is untrusted input.
- **Fix:**
  - **Settings, "Wiederherstellung":** the checkbox "Wiederherstellungskopien behalten" ("Keep recovery copies"), described by "restlos behält ungespeicherte Änderungen in diesem Browser, bis du speicherst oder sie verwirfst. Der Browser kann sie löschen; sicher ist nur die Datei." ("restlos keeps unsaved changes in this browser until you save or discard them. The browser may delete them; only the file is safe."). Then, only in Chromium on `file:`, the spec's sentence, unchanged: "In Chrome und Edge können andere HTML-Dateien, die du von deinem Computer öffnest, diese Kopien lesen." ("In Chrome and Edge, other HTML files you open from your computer can read these copies.").
  - **Firefox on `file:`:** "Einstellungen und Kopien gehören in Firefox zu dieser Datei an diesem Ort. Nach dem Umbenennen oder Verschieben fängt restlos leer an." ("In Firefox, settings and copies belong to this file in this place. After you rename or move it, restlos starts empty."). The app can't see that a move happened; without this line the empty start looks like a loss. The old copies come back when the file is back at the old path with its name. The rename itself is unchecked in issue 0025 (browser behaviour left untested by the feasibility run).
  - **Revision records:** one line more: "Für die Warnung vor älteren Dateien merkt sich restlos Kennung, Revision und Datum gespeicherter Pläne, aber nicht ihren Inhalt." ("To warn about older files, restlos remembers the identifier, revision and date of saved plans, but not their content.").
  - **First-save note:** "Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei; der Browser behält nur eine Kopie, die er jederzeit löschen kann." ("This plan isn't saved yet. Save it as a file; the browser keeps only a copy, which it can delete at any time."), only with copies on and storage available, else today's text. This finishes proposal 1 of issue 0024.
  - **Restore runs the same reader, limits and checks as a file,** with its list when it has entries. A row's name and time are text, cut to 200 characters, and an unreadable time shows "unbekannt" ("unknown").
  - Firefox's and Chromium's texts need a browser check on `file:`: the presence of `showOpenFilePicker` marks Chromium, as the app already does.
  - `navigator.storage.persist()` isn't called: it answers false in Chromium, and whether Firefox asks the user is unchecked (issue 0025).

### P16 – The revision warning: record on open, wording, and the loop after Save (high)

- **Where:** call 9; third flow; `file-operations.md`, "Save" (revision plus 1).
- **What goes wrong:**
  - **Endless warning and a duplicate number.** The record says 5. The user opens revision 2 on purpose (an undo of three saves) and saves: revision 3. The record keeps 5, so this file warns forever, and a second revision 3 exists.
  - **The same for a restored copy** based on 2 when 3 was saved since: its Save makes another revision 3, and the second warning ("different file") then comes on the user's own work.
  - **Saved on another device.** Revision 5 comes by mail and is opened, not saved, here. A week later the user opens revision 4: no warning, as the record is written only on Save.
  - **A cancelled download** (Firefox with "Always ask") counts as saved. The record says 3, the file doesn't exist, and opening 2 warns of a "newer file" that the user can't find. The copy is gone too.
  - **"Different file"** sounds like the wrong file was picked. Both are versions of one plan.
  - **Where does the note show,** with the first-save and download notes?
- **Fix:**
  - **Record** on open as well as on Save, when the revision is higher than the record's: revision, fingerprint, local date, and whether it was saved or opened. The spec's "the local date of saving it" is for Save; this extends it. Example and copies never write a record on open.
  - **Save after the record:** the new revision is max(own, record for this `id`) + 1, capped as today. `file-operations.md` and `file-format.md` say "raised by 1", so both change in the same commit. Then the saved file is the newest, and the loop ends. The record is asked through the page before the worker writes. Without storage it stays plus 1.
  - **Fingerprint** over the normalised content the engine writes, without `revision`, so a reformatted file is not "different". An app update that changes the writer can still make it so; the fingerprint carries a format number, and another number compares as "unknown", with no warning.
  - **Texts,** a note with the role `note` under the toolbar, in place of and before the download note, one at a time, with "Hinweis schließen":
    - saved here: "Das ist Revision {own}. Am {date} wurde auf diesem Gerät die neuere Revision {newest} gespeichert." ("This is revision {own}. The newer revision {newest} was saved on this device on {date}.");
    - opened here: "Das ist Revision {own}. Am {date} wurde auf diesem Gerät die neuere Revision {newest} geöffnet." ("This is revision {own}. The newer revision {newest} was opened on this device on {date}.");
    - other content: "Diese Datei ist eine andere Fassung von Revision {own} als die, die auf diesem Gerät zuletzt gespeichert oder geöffnet wurde. Vergleiche beide, bevor du speicherst." ("This file is a different version of revision {own} than the one last saved or opened on this device. Compare both before you save.").
    - both end: "Willst du beide behalten, nimm „Speichern unter“." ("To keep both, use “Save as”.").
  - **Announced** through the hint line once after the open, by the same text: a note isn't a live region, and the focus is on the heading. It comes after the resting text is out of the way: the note has priority over the resting text.
  - It goes at the close button, the next successful Save or Save as, another plan, or Close. It comes again at the next open while it is true.
  - **After a restore** the list's line was shown before; the note shows again after it, with "Diese Änderungen bauen auf Revision {own} auf." ("These changes are based on revision {own}.") in place of "Das ist Revision {own}.".
  - **The download:** nothing can detect the cancel; it counts as saved by today's reference. Say it in the docs, not in the UI. The date wording stays true enough: "gespeichert".
  - A record never blocks, and a failure to read it warns of nothing.

### P17 – Opening a file with a copy: when, and which is "newer" (medium)

- **Where:** third flow, "Copy of this id newer?"; a file has no date.
- **What goes wrong:** "newer" isn't defined. A copy based on 2 is offered with file revision 2 (right), with 3 (the file already moved on) and with 1 (the copy is a later state). The offer before the report of a broken file mixes two decisions. A file equal to the copy (saved, deletion failed) would be offered too. Two copies of the `id` would make two questions.
- **Fix:**
  - After reading and checking, when the file would be accepted, look for offerable copies of this `id` (free lock, not the own one): with a base revision equal to or higher than the file's, and content other than the file's. A lower base isn't asked about here; its row on the start screen has the warning. A copy equal to the file is deleted silently when its lock is free.
  - **A page of the open dialog** after the list: title as before; text "Zu diesem Plan gibt es ungespeicherte Änderungen vom {time}. Sie bauen auf Revision {base} auf; die Datei ist Revision {own}." ("There are unsaved changes to this plan from {time}. They are based on revision {base}; the file is revision {own}."). With several copies, the newest is named and a line says "Weitere Kopien findest du auf dem Startbildschirm." ("You'll find more copies on the start screen."). The buttons are "Abbrechen", "Datei öffnen" ("Open file") and "Änderungen wiederherstellen" ("Restore changes"), primary and focused. A choice of the file keeps the copy (P1), and the page says so: "Die Kopie bleibt erhalten." ("The copy is kept.").
  - Escape is Cancel. For a plan file within a New run the page never shows, since it doesn't open.
  - **A restore from this page keeps no handle**, as the spec says, though the file was just picked: Save asks where, so the old file isn't overwritten without a look. Restoring here gives the copy its lock as in P8.
  - The name in the list and the toolbar is the copy's. A file that shares an `id` but has another name shows both: add "Kopie von: {name}" ("Copy of: {name}") when the names differ.

## Calls that hold

- **One IndexedDB database** and no localStorage: S3 of `docs/feasibility.md` supports it. (Within it, P7's field writes and P10's version rule.)
- **Written after each change, coalesced, plus on hide,** with no timer.
- **The example gets no copies.** `start-screen.md` says its changes are lost until saved as an own file, and its toolbar note says so while it is open. This answers issue 0025's open question.
- **Cancel in New keeps the copy,** "Nicht speichern" acts only on acceptance. The rule is right; P4 completes the cases.
- **Ignored copies stay,** as Word's "safest option" does.
- **Discard asks,** and "no expiry".
- **A restored plan has no file handle** and asks where to save.
- **The revision warning never blocks.**
- **The toolbar controls stay,** and the settings dialog doubles them; everything applies at once.
- **Recovery copies and revision records never in the settings export.**
- **The browser's close warning stays** while copies are on, since a copy is a safety net and not a save.
- **Colour schemes left out:** the spec lists them under device settings. The export "contains only the device settings listed above"; half-day times and the shortcuts switch are missing there, so the reference page must list them when the section moves.

## Revised flows

### Settings

```mermaid
flowchart TD
  ST["Startbildschirm: Einstellungen…"] --> D
  F["Datei / Mehr → Einstellungen…"] --> D["Dialog: Anzeige, Tastatur, Halbtagszeiten, Wiederherstellung, Sichern"]
  D -->|"change a valid value"| S["Applied; that field saved; live in other tabs: language, mode, shortcuts, copies"] --> D
  D -->|"copies off, some exist"| C{"Löschen und ausschalten?"}
  C -->|"Abbrechen"| D
  C -->|"yes"| DEL["Copies deleted, none written in any tab"] --> D
  D -->|"no storage"| N["Text in the dialog; values last until reload"] --> D
  D -->|"Exportieren"| E["Download, live line"] --> D
  D -->|"Importieren…"| P{"File"}
  P -->|"picker cancelled"| D
  P -->|"refused"| R["Reason as an alert"] --> D
  P -->|"nothing changes"| Z["Text, Zurück"] --> D
  P -->|"changes"| V["Preview; warning when copies would go"]
  V -->|"Zurück"| D
  V -->|"Übernehmen"| T["One transaction"] --> D
  D -->|"Schließen, Escape"| B["Focus back to the opener"]
```

### Recovery

```mermaid
flowchart TD
  O["Plan on screen: new copyId, its lock"] --> C["Change; switch read in the same transaction"]
  C --> W["Copy written"]
  W -->|"fails"| H["Hint line, once"]
  W -->|"Save / Save as committed"| X["Own copy deleted"]
  W -->|"unchanged again (undo)"| X
  W -->|"Nicht speichern, and the next plan is accepted / plan closed"| X
  W -->|"Nicht speichern, then cancelled or refused"| W
  W -->|"tab closed, reload, crash, dead worker"| A["Copy stays, lock free"]
  A --> ST["Start screen (also after Close): list above the buttons, status announced"]
  ST -->|"Wiederherstellen"| L{"Lock free and copy readable?"}
  L -->|"yes"| P["Reader and checks, plan open, changed, no handle; same copyId"] --> W
  L -->|"no"| G["Status: opened or deleted elsewhere"] --> ST
  L -->|"newer or damaged"| SF["Als Datei sichern"] --> ST
  ST -->|"Verwerfen…, confirmed"| DC["Copy deleted, focus to the next row"] --> ST
  ST -->|"Open, New, example"| K["Copy stays, offered at the next start screen"]
  ST -->|"checkbox, confirmed"| OFF["All copies deleted, switch off"]
```

### Opening a file with a newer copy or record

```mermaid
flowchart TD
  F["Open a file: read, checked, list"] --> Q{"Offerable copy: same id, not the own, base at least the file's, other content?"}
  Q -->|"yes"| OF["Page: Abbrechen / Datei öffnen / Änderungen wiederherstellen"]
  OF -->|"Abbrechen, Escape"| KEEP["Plan before stays, own copy too"]
  OF -->|"restore"| RS["Copy opened, changed, no handle"] --> V
  OF -->|"Datei öffnen"| AC["File accepted; that copy stays"]
  Q -->|"no"| AC
  AC --> OWN["Own copy of the plan before deleted after Nicht speichern"]
  OWN --> V{"Revision record"}
  V -->|"record higher"| N1["Note: older, date, saved or opened; announced once"]
  V -->|"same revision, other content"| N2["Note: a different version; announced once"]
  V -->|"file higher or no record"| REC["Record updated on open"]
  V -->|"same"| OK["Plan open"]
  N1 --> LK
  N2 --> LK
  REC --> LK
  OK --> LK{"Same id in another tab?"}
  LK -->|"yes"| N3["Note: also open in another tab"]
  N1 -->|"later: Save"| SV["Revision = max(own, record) + 1; note goes"]
```

## Decisions for the design

- **R1** A copy is keyed by `copyId`, one per plan shown; the plan `id` is a field (P1).
- **R2** Locks: exclusive per `copyId`, shared per plan `id`; the second tab gets a note (P2).
- **R3** Save and Save as delete the own copy after the worker's commit; the plan lock moves to the new `id` (P3).
- **R4** The table of P4 says when the own copy goes; an undo to the saved state deletes it too; deletes wait for running writes.
- **R5** The restore list has the spec's checkbox, with the same confirmation as the switch (P5).
- **R6** "Einstellungen…" is on the start screen, and last in "Datei" and "Mehr"; parts in the order of P6; everything at once, no Cancel.
- **R7** Settings are saved per field in one transaction; a late read never overwrites; view, weeks, align and half-day times stay per tab until the next start (P7).
- **R8** Restoring takes the lock first; the list is re-read after Close, on visibility and on messages (P8).
- **R9** Off is checked inside the copy's write transaction; an import that turns it off warns and renames its button (P9).
- **R10** No storage and a newer database are said in the settings; the first failed copy is announced once (P10).
- **R11** The list stands above the buttons, with named row buttons, status, focus rules and rows for unreadable copies (P11).
- **R12** Import: preview of changed fields only, each wrong file has its sentence, `settingsNotSupported` changes; export is a download with a line (P12).
- **R13** Half-day times save only when all four are valid; the hint texts change (P13).
- **R14** The shortcuts switch says what stays (P14).
- **R15** Privacy lines for Chromium, Firefox and the records in the settings; the first-save note names the copy; a copy is read as untrusted input (P15).
- **R16** The record is written on open and on Save; Save takes max(own, record) + 1; notes as in P16.
- **R17** The second chance is a page of the open dialog after the list, with "newer" as P17 defines it, and "Datei öffnen" keeps the copy.
