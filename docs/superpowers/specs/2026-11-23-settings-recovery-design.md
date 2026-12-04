<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Settings and recovery: design

**Work package:** `wp-settings-recovery`, built on `wp-calendar-sources` at `9182bf0`. That branch waits for the maintainer's merge.

## Intent and why

Today restlos keeps nothing in the browser. A crash or a closed tab loses unsaved leave, every start begins with the default language, view and theme, and an older file opens without a word about a newer one. This package makes the device remember what belongs to the device and protects what isn't saved yet. The plan file stays the source of truth.

## Sources

- `docs/SPEC.md`: "File operations (editor behavior)" (Restore, Revision warning), "What is stored where", "Format" (settings export), "Sharing and validation" (Loading).
- Issues: 0070 (recovery copies and restore), 0039 (off switch for single-letter shortcuts), 0024 (UX proposals for the UI branch), 0025 (browser behaviour left untested by the feasibility run: does the example get recovery copies?).
- `docs/feasibility.md`, S1–S5: IndexedDB survives `kill -9`, localStorage doesn't; Firefox keeps storage per file path, Chromium shares it across all local files; Web Locks follow the storage.

## Goals

1. **Device settings** are remembered: language, light/dark/automatic, view, "Align by weekday", calendar weeks, the half-day times, "Recovery copies" and "Single-letter shortcuts".
2. **A settings dialog** shows and changes them, and exports and imports them as `.einstellungen.json`.
3. **Recovery copies:** a plan with unsaved changes survives a crash or a closed tab, and the start screen offers it back.
4. **Revision record:** opening an older revision, or a different file with the same `id` and revision, warns.

## Non-goals

- Color schemes, the color editor and "Use colors from file?": a package of their own.
- The GitHub Pages version and its service worker.
- A list of recent files, and sync between devices.

## Anti-goals

- A settings failure that blocks planning: without storage the app works as today and says so in the settings dialog.
- A restore offer that interrupts a plan that is open.
- Contract data in the settings export.

## Constraints

- No network, no new package, CSP unchanged. No engine code touches storage.
- Firefox ESR is the floor. Everything works by keyboard and at 375 px.
- The page writes to IndexedDB; the worker doesn't.

## Approaches

### Where the records live

1. **One IndexedDB database with three stores** (`settings`, `recovery`, `revisions`), each record with the app version and a schema number. A failed or newer database means "no storage".
2. **localStorage for the settings, IndexedDB for the rest.** localStorage lost values after a crash (feasibility S3), and two storages need two failure paths.
3. **The plan file holds the settings.** It breaks "never personal settings in the plan".

**Chosen: 1.** The start reads the settings for at most 300 ms, then uses the defaults and never hangs on storage.

### Where settings are changed

1. **A dialog "Einstellungen…"** on the start screen, last in "Datei" and last in "Mehr". The toolbar keeps its controls.
2. **Only in place.** Nowhere to put the recovery switch, the shortcuts switch, export and import, and not reachable before a plan is open.

**Chosen: 1.**

### What a recovery copy is keyed by

1. **A `copyId`, new each time a plan becomes the plan on screen,** with the plan `id` as a field.
2. **The plan's `id`,** as the spec says. Two tabs, two people's copied files, and a declined restore then overwrite each other's copy.

**Chosen: 1.** The spec's sentence on the lock moves to the reference in this form: an exclusive lock per `copyId` (a copy is offered when it is free) and a shared lock per plan `id` (the note that the plan is open in another tab).

### What the revision record does after Save

1. **The record keeps the highest revision (the spec as written),** and Save still raises the file's revision by 1. Saving on an older revision leaves a lower number than the record's, so the note comes again when that file is opened. It stays true.
2. **Save sets the record to the revision it wrote.** Later files then count as older than the newest, and the user's newest file is warned about.
3. **Save writes max(own, record) + 1.** It ends the repeated note and keeps numbers and file names unique. It changes the built rule "raised by 1" in `file-operations.md` and `file-format.md`, and the page must ask the record before the worker writes.

**Chosen: 1,** which keeps to the spec and the reference. Option 3 is the better experience, but it changes a built rule for files that live outside the app, so it goes into a waiting issue with this comparison (see "Waiting for the maintainer"). Until then, saving on an older revision can propose the name of a later file that exists, as today; the note names that revision, and the browser asks before it overwrites.

## Calls

The exact German and English texts are those of `2026-11-23-settings-recovery-ux-review.md` (problems P1–P17, decisions R1–R17), adopted except where a call below says otherwise. Where its text assumes max(own, record) + 1 (P16, R16 and the last node of its third flow), option 1 above holds.

1. **Store module** (`src/ui/storage/`): `open()` answers a store or "unavailable" (blocked, newer database, blocked upgrade); typed reads, writes and deletes; a tab closes its connection on `versionchange`. No field changes the database version. A record with a higher schema number than this version knows is read as absent and never overwritten, in every store.
2. **Settings (R7).** Each field is validated alone. A change is one read-modify-write of that field in one transaction. A late read fills only fields this tab hasn't touched, and after the first input only the recovery and shortcut switches. Language, mode, shortcuts and the recovery switch apply live in other tabs through a BroadcastChannel; view, weeks, align and half-day times apply at the next start.
3. **Half-day times (R13)** become a device setting, saved only when all four are valid. The import page goes on writing them.
4. **Single-letter shortcuts (R14, issue 0039):** one shared check in `keys.ts`; V, W and K do nothing when off. `?` follows when it exists.
5. **The settings dialog (R6):** parts in the order of P6, changes at once, no Cancel, focus back to the opener. The recovery switch deletes existing copies after a confirmation (P5) and carries the privacy lines (R15).
6. **Export and import (R12):** a download `restlos.einstellungen.json`; the import previews changed fields only and names what it ignores; a file that turns copies off says so on its button (R9). `settingsNotSupported` changes.
7. **Recovery copies (R1, R3, R4):** keyed by `copyId`; the plan file's content, base revision, time and app version; written after each change, coalesced, plus on hide; a write reads the recovery switch in its own transaction (R9). The table in P4 says when the own copy goes, including an undo back to the saved state. A delete waits for a running write. The example has none, which answers issue 0025 (browser behaviour left untested by the feasibility run).
   - **Fields:** `copyId`, plan `id`, the plan file's content, the base revision and the base's fingerprint, whether the plan was never saved, the file's name, the time and the app version.
   - **First copy:** a new plan's at once. A restored plan keeps its existing copy. A plan from "Open without these parts" gets one at its first change only, since the file is the original.
   - **A save by download** can't prove that a file exists, and it is the normal save in Firefox. The copy then stays, marked as downloaded. It goes when a file with the same `id`, the same or a higher revision and the same fingerprint is opened, when the user discards it, or at the next save that isn't a download. The start screen names it as downloaded.
   - **Never silently:** a copy equal to an opened file is deleted only when the raw text is identical and the file has been accepted.
8. **Locks (R2):** as in "What a recovery copy is keyed by". A lock error counts as not held for listing. Without working locks, restoring makes a new `copyId` and leaves the original until the user discards it or saves.
9. **Restore (R5, R8, R11):** the list stands above the start screen's buttons, with the checkbox "Keine Wiederherstellungskopien mehr behalten". Restoring takes the lock first. A restore that drops parts gets a new `copyId`; the original stays until the user discards it or saves. On `file://` in Chromium the list keeps the sentence of the spec. A restored plan is untrusted input: the same reader, limits and checks as a file; changed until its first Save, no handle, its own Close text.
10. **The second chance on opening a file (R17):** a page of the open dialog after its list, when a copy of the same `id` is at least as new in base revision and differs in content. A restore from there runs the previous plan's cleanup (P4) as the file path does.
11. **Failure (R10):** the settings say that storage is missing or newer; the first failed copy of a page session is announced once in the hint line; the dead worker's alert adds the sentence of P10 when a copy was written. The first-save note takes the text of P15 only with copies on and storage available.
12. **Revision record (R16):** per `id` the highest revision known, with its local date, whether it was saved or opened, and a fingerprint of the normalised content without `revision`, with a format number.
   - **Update:** one read-modify-write transaction that only raises. Opening or saving the record's own revision with another fingerprint leaves the record and shows the note. A stale tab can't lower it. A restore writes no record.
   - **A restored plan** is compared by its base: the note "different version" comes only when the record has the base's revision and another fingerprint than the copy's base fingerprint. The restore also runs the check for another tab.
   - **Notes:** one slot under the toolbar that shows one note at a time, in the order revision, other tab, download, first-save; closing one shows the next. The slot has a polite live region of its own, so a note never competes with the hint line's status. Notes never block.
13. **Docs that become false** change in the same commit as the code: `files.md` ("stores nothing in the browser"), `multilingual-support.md` and `colors.md` (no stored choice), `start-screen.md`, `file-operations.md`, `keyboard-shortcuts.md`, `calendar-sources.md`, `controls.md`, `file-format.md`, `architecture.md`, `screen-sizes.md`, `new-plan.md` and the glossary. The spec sections and their status lines move with each part. The spec's start-screen "Import device settings" for empty storage becomes the start screen's "Einstellungen…", which is a deviation this design makes.

## Plans

1. **`settings-store`:** calls 1–4 and the failure path of call 11, without the recovery switch.
2. **`settings-dialog`:** calls 5 and 6 without the recovery switch and its import warning.
3. **`revision-record`:** call 12 and the note slot, on open and Save.
4. **`recovery-copies`:** calls 7, 8 and the copy texts of call 11, the recovery switch in the dialog and the import warning.
5. **`restore`:** calls 9 and 10, with the revision line in the rows.

Each plan gets a flow and UX check before its UI tasks and a click-through before its final review. Plans 2, 4 and 5 close proposals 7, 1 and 4 of issue 0024 (UX proposals for the UI branch).

## Waiting for the maintainer

- **A new waiting issue with plan 3:** whether Save writes max(own, record) + 1 instead of "raised by 1", with the comparison above. Recommendation: adopt it, together with the two reference pages.
- **A new waiting issue with plan 5:** Orca on the restore list and the notes, and the Firefox `file://` texts.

## User flows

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
  L -->|"yes"| P["Reader and checks, plan open, changed, no handle; same copyId, or a new one when parts were dropped; base checked against the record, other tab checked"] --> W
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
  OF -->|"restore"| RS["Copy opened, changed, no handle; the previous plan's own copy goes as P4 says"] --> VR["Base checked against the record; no record written"] --> LK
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
  N1 -->|"later: Save"| SV["Revision raised by 1; note goes until the next open"]
```

## What's left to the builder

- The exact texts, through the UI texts how-to and the glossary.
- The dialog's layout at each width.
- The names of the store's types.
- The exact timing of the 300 ms wait, if a measurement says otherwise.

## Plan 1 result: `settings-store`

Merged into `wp-settings-recovery` as `3f603de`. Two tasks were reviewed and approved without a fix round. A whole-branch review found no Critical or Important problem. A click-through in Chromium, Firefox, WebKit and the real firefox-esr 153.5.1 found no high or medium one. One fix wave of two commits (`ac4da84`, `3460de2`) and a scoped re-review followed. `npm run check` passed with the wave (2519 unit tests before it). `npm run test:e2e` at `3460de2` ended with exit code 0: Chromium and Firefox 1209 passed with 55 skipped, WebKit 391 passed with 241 skipped.

What changed against the calls:

- **Call 1:** `Store.onlost` takes several listeners. `main.ts` owns the store and never closes it.
- **Call 2:** WebKit on `file:` delivers no BroadcastChannel message, even within one page (measured with controls: http in WebKit, `file:` in Chromium and Firefox). A change then shows in another tab only after a reload; `files.md` says so.
- **Call 2:** `i18n.locale` is read-only. `choose()` is the user's choice; `override` is the gallery's and is never stored.
- **Call 4** (the shortcuts switch) moves to plan 2, as its plan said.
- **The half-day hint** says "until you reload the page" when storage is missing. While an `open` never answers, it goes on promising to remember, because nothing is known then.

Left, with the reason:

- **Before the app mounts (at most 300 ms):** a dropped file gets the browser's own handling. A stored Dark on a light system shows a light background first. Nothing is lost, and no synchronous storage is allowed.
- **Two early runs of the ESR check hung** for a reason the agent did not find; later runs passed. The half-day times, a late start and the case without storage were not tried in the ESR. The package hand-off repeats the ESR check.
- **Wording:** `file-operations.md` line 30 and the end of line 32 are unqualified against the moment before the mount; `security.md` line 22 says "a known schema" where the code accepts any schema that isn't newer. Plan 2's first task corrects both.
- **Small:** the settings state imports `half-times.ts` from a feature folder; a throwing `onlost` listener stops the others; the newer-record rule on delete is tested only with the fake.

For plans 3 to 5, the store lacks and needs a decision on: listing a store's records; transactions over several fields or stores (the recovery switch read in the copy's write transaction); deleting a newer record; a schema per store; the "newer" reason that `main.ts` drops today, which the dialog text of call 11 needs; and how durable a write must be.

## Plan 2 result: `settings-dialog`

Merged into `wp-settings-recovery` as `5bc79df`. A UX check of the dialog's flow came first (`2026-11-24-settings-dialog-ux-check.md`). Four tasks; two had one fix round each. The whole-branch review found no Critical problem and one Important one (the dialog's screen reader checks were parked nowhere). The click-through in Chromium, Firefox, WebKit and the real firefox-esr 153.5.1 found no high problem and three medium ones. One fix wave (`4ed248b`, `47a14d7`) and a scoped re-review followed. `npm run check` passed at the merged content, and `npm run test:e2e` ended with exit code 0: Chromium and Firefox 1365 passed with 55 skipped, WebKit 454 passed with 256 skipped. No gallery image changed. The app has 705,775 bytes.

What changed against the calls and the package's UX review:

- **Export:** it always holds all seven fields, the language as the one that shows. There is no way back to the browser's language.
- **Import:** "Übernehmen" writes every valid field of the file in one transaction. The rows say "jetzt …, danach …" without an arrow.
- **Dialog:** its title stays on the import page. The live line and the refusal are in the footer and at most a quarter of the window high. The half-day sentence in the live line is for screen readers only, since the fieldset shows it.
- **`Dialog`:** its last focus target is the screen's heading, only when the focus is lost. It scrolls the content to its top on a page change.
- **Storage:** the reason is "missing" or "newer"; `Store.update` takes several keys; `onlost` gives the reason. The refusal code `settingsNotSupported` is now `settingsFile`.
- **Escape on the import page** can close the dialog where the browser forces it (Chromium and the Firefox ESR, on a repeated Escape). The reference says so.

Left:

- **Waiting:** issue 0087 (manual checks of the settings dialog: Orca, the native file picker, a phone). Issue 0085 (manual checks of the Kalenderquellen dialog) has new evidence: typed times work in the ESR.
- **Open:** issue 0088 (dialogs at 200 % text on a phone's width). Issue 0039 (off switch for single-letter shortcuts) waits for the help.
- **Not tested against the real IndexedDB:** a transaction that aborts among several keys. Plan 4 tests it when copies depend on it.
- **Small, accepted:** "Diese Datei ändert nichts." compares what this tab shows; "Einstellungen importiert." says nothing about a newer record that stayed; a clicked Export button that doesn't take the focus (reported for Safari on macOS, not tested) isn't scrolled into view.

## Plan 3 result: `revision-record`

Merged into `wp-settings-recovery` as `7120c4e`. A UX check of the notes' flow came first (`2026-11-24-revision-record-ux-check.md`). Three tasks; the third had one fix round. The whole-branch review found two Important problems (a save followed at once by Close never reached the record; the pinned fingerprint covered too little), and the click-through in Chromium, Firefox, WebKit and the real firefox-esr 153.5.1 one high one (the note off screen after a drop or Ctrl+O with the focus on a scrolled day). One fix wave (`cf7747a`) and a scoped re-review followed. `npm run check` passed at the merged content, and `npm run test:e2e` ended with exit code 0: Chromium and Firefox 1462 passed with 56 skipped, WebKit 497 passed with 262 skipped. No gallery image changed. The app has 715,798 bytes. The fix wave was not repeated in the ESR; the package's hand-off does that.

What changed against call 12 and the package's UX review:

- **After a Save** a third text, `revision.clash`, comes when the record holds other content at this revision or a higher one and this plan showed no note before. Call 12's "different version" never comes after a Save.
- **The record** says `saved`, `downloaded` or `opened`. A plan whose parts weren't all loaded, or with a part the reader suggested, has no fingerprint in it.
- **The fingerprint** is the engine's own 64-bit hash with a format number; the order of a text's languages, of references and of theme keys counts.
- **Texts** name the number and the date, not "neuer" or "zuletzt".
- **The privacy line** is the last paragraph of the settings dialog's controls. Plan 4 moves it into its part.
- **The slot's live region** is always on the main screen. A note waits only while a pointer is pressed on the calendar or the leave bar and while a change runs.
- **`Dialog`** counts as open until it gave the focus back.
- **`Written`** carries the written file's fingerprint.

Left:

- **Waiting:** issue 0089 (which number Save writes after an older revision). Issue 0073 (perf baselines for the edit scenarios) has a third scenario without a baseline, `fingerprint:limitsPlan`.
- **Plan 5's waiting issue** takes the notes' Orca check, as the design says.
- **Small, accepted:** with the day detail open, a clash note scrolls the window; Escape in a held drag lets a note show; a storage that takes a second can give a note late, or none for a file opened right after a newer one; the privacy line stays after failed writes; at 200 % text on a phone's width the clash note may be more than one screen high.

## Plan 4 result: `recovery-copies`

Merged into `wp-settings-recovery` as `c54f394`. A UX check of the copies' flow came first (`2026-11-24-recovery-copies-ux-check.md`); its state table was the requirement. Five tasks; Tasks 1, 2 and 5 had one fix round each, and Task 3's small points were the first commit of Task 4. The whole-branch review found no Critical or Important problem; the click-through in Chromium, Firefox, WebKit and the real firefox-esr 153.5.1 (also with the process killed and a real full quota) found nothing that loses or leaks work. One fix wave (`4b4d09c`) with sixteen items and a scoped re-review followed. `npm run check` passed at the merged content, and `npm run test:e2e` ended with exit code 0: Chromium and Firefox 1688 passed with 56 skipped, WebKit 597 passed with 275 skipped. No gallery image changed. The app has 747,290 bytes. The fix wave was not repeated in the ESR; the package's hand-off does that.

What changed against the design:

- **After a download the copy stays**, with the downloaded text, as unchanged: the app can't see whether the file exists. Opening the downloaded file deletes it. "Nicht speichern" after a download puts the downloaded text back. Call 7's "Save deletes the copy" holds only for a save through a handle.
- **With a dead worker** nothing but the switch or the opened file deletes a copy.
- **The switch and the copies** change in one transaction over both stores, and a deletion because of the switch reads it there. "Off" from a message alone deletes nothing.
- **The confirmation page** freezes the copies it names; more copies by then change nothing. A press counts 1 s after that at the earliest.
- **On** is a transaction of its own too, with a failure text. An import leaves the switch out where copies aren't possible.
- **A switch of a newer app** has its own text and refuses writes.
- **A held key** that closes a note no longer presses what the focus moves to.
- **Other-tab note:** a clash note that showed ends it.

Left:

- **New issues:** 0090 (saving a large compact file writes one over the size limit; plan 5's first task), 0091 (a worker that stops answering without an error), 0092 (key presses faster than the worker lose a day). Issue 0088 (dialogs at 200 % text on a phone's width) names more places.
- **For plan 5:** the base's facts and the download's text are one value in the queue and have to be split; a restored plan's base comes from the record; `leave()` has to end observably; `Copies` needs a list and a discard that compares; `stored` and "nothing pending" have to be readable.
- **Small, accepted:** "off" with a full quota fails with a true alert; a reload within 20 ms of a change can miss it; a worker that never answers keeps its copy's lock until the tab closes; on a phone the message of a failed copy waits until the bottom sheet closes; two stale off messages in a row show "off" until the next write.

## Plan 5 result: `restore`

Merged into `wp-settings-recovery` as `aca8737`. A UX check of the flow came first (`2026-11-25-restore-ux-check.md`); its table was the requirement. Four tasks; Tasks 1 and 3 had two fix rounds each, and Task 2's small points were the first commit of Task 3. The whole-branch review found no Critical or Important problem; the click-through in Chromium, Firefox, WebKit and the real firefox-esr 153.5.1 (also with the process killed, twice) found nothing that loses or leaks work, and a start screen without copies pixel-equal to the one before. One fix wave (`b631a7f`, corrected by `d309ccd`) with thirteen items and a scoped re-review followed. `npm run check` passed at the merged content, and `npm run test:e2e` ended with exit code 0: Chromium and Firefox 1918 passed with 56 skipped, WebKit 703 passed with 284 skipped. No gallery image changed. The app has 805,776 bytes. The fix wave was not repeated in the ESR; the package's hand-off does that.

What changed against the design:

- **Copies of downloads that are unchanged** stand in a collapsed line below the start screen's buttons, silent; unsaved and unreadable copies stand above them.
- **"Nicht speichern" of a restored plan** puts the copy back as it was restored, until the first committed save. Call 9 said nothing about it, and call 7's rule would have deleted it.
- **A restored download is unchanged** until the user's first change.
- **Every deletion from the list** takes the copy's lock and compares a digest of the content in its transaction.
- **No waiting lock request:** the list asks `locks.query()`, at 1, 3 and 10 s again while a stored copy's lock is held.
- **The base of a restored plan** comes from its record until the first save.
- **A second press of a double one** does nothing on a screen, a plan or an open dialog's step that just appeared, in the whole app.
- **A plan file over the size limit** is written without indentation.

Left:

- **Waiting:** issue 0093 (manual checks of the recovery copies). Issue 0073 (perf baselines for the edit scenarios) has a fourth scenario without a baseline, `write:compactPlan`.
- **New issues:** 0094 (structure of the recovery code, priority 2), 0095 (small texts of the restore list). Issue 0088 (dialogs at 200 % text on a phone's width) has priority 2 now. Issue 0090 (saving a large compact file writes one over the size limit) stays open for a text that is over the limit when compact.
- **For the hand-off's fix wave:** `contextmenu` in the double press rule, and three doc sentences on the copies' messages.
- **Small, accepted:** a restored copy after the browser's cache has the usual prompt; without Web Locks no copy is written after off and on until the next change; the page for a copy is skipped when the look-up takes over 300 ms.

## Hand-off

`wp-settings-recovery` is ready for the maintainer's review. It is built on `wp-calendar-sources` at `9182bf0`, which waits for its own merge. All five plans are merged with `--no-ff`:
- `3f603de`, the settings store;
- `5bc79df`, the settings dialog;
- `7120c4e`, the revision record;
- `c54f394`, the recovery copies;
- `aca8737`, restore.

A fresh review of the whole package against its base found no path that loses or leaks work, and three things to fix:
- **A double press could confirm the deletion of copies**, since a question opens under the pressed button; the prompt's "Nicht speichern" was the same. The rule for a second press now covers every dialog (`1df61be`).
- **`architecture.md`'s list of what the page imports from the engine** was false. The hash is a module of its own now.
- **Issue 0024** (UX proposals for the UI branch) lacked what restore did with its proposals 3 and 4. Proposal 4's "Als Datei sichern" stands only on unreadable rows: a readable copy is restored and saved, which also runs the checks.

The rest were sentences in the docs (`20bc4b6`). A scoped re-review confirmed all seven items.

The whole package was then checked in the real firefox-esr 153.5.1 at `7f94057`, headless over WebDriver BiDi: start, settings, revision notes, recovery with killed processes, restore, the double press, held keys, sizes and the console. It found no defect. The fix wave after it wasn't repeated there. The two hung runs of plan 1 weren't seen again; one `session.new` got no answer for 30 s, before the app loaded.

At `20bc4b6`:
- `npm run check` passes;
- `npm run test:e2e` passes: Chromium and Firefox 1934 passed with 56 skipped, WebKit 711 passed with 284 skipped;
- the built file is 806,082 bytes, 30.7 % of the 2.5 MB budget.

### What the package changes

- **Device settings** are kept in IndexedDB: language, mode, view, alignment, calendar weeks, half-day times, recovery copies and single-letter shortcuts. They follow in other tabs, and a settings dialog changes, exports and imports them.
- **Revision notes:** opening an older revision, or other content at a known one, says so once, as does a save after another tab's.
- **Recovery copies:** unsaved changes survive a crash, a reload and a closed tab. A copy stays after a download until the downloaded file is opened.
- **Restore:** the start screen lists the copies, with restore, "Als Datei sichern", "Verwerfen…" and the switch; opening a file of the same plan offers the copy.
- **A second press of a double one** does nothing on what just appeared, in the whole app. **A held key** that pressed a button presses nothing else.
- **A plan file over the size limit** is written without indentation.

### Calls the package made

Each plan's result above lists what changed against the design. Every ruling with its cost was reported to the maintainer when its plan was merged.

### Waiting for the maintainer

- **Issue 0073** (perf baselines for the edit scenarios): `session:sourceMoveLimits`, `settingsCheck:limitsPlan`, `fingerprint:limitsPlan` and `write:compactPlan`.
- **Issue 0089** (which number Save writes after an older revision).
- **Issues 0087** (manual checks of the settings dialog) **and 0093** (manual checks of the recovery copies): Orca, the texts on `file://`, a phone.
- **Issues 0059** (checks before the first publication), **0067** (manual checks of opening and saving files) **and 0085** (manual checks of the Kalenderquellen dialog), from earlier packages.
- **Gallery images** of `8337a94`, updated without the announced permission prompt: keep or revert.

### Opened for later

0088 (dialogs at 200 % text on a phone's width, priority 2), 0090 (saving a large compact file writes one over the size limit, for text that is over it when compact), 0091 (a worker that stops answering without an error), 0092 (key presses faster than the worker lose a day), 0094 (structure of the recovery code, priority 2), 0095 (small texts of the restore list), 0096 (the steps of New and Kalenderquellen and the double press).

### For the next package

The exports package starts from this branch's last commit. The half-day times are a device setting now, so the export dialog shows and changes the same one as the import. Issue 0039 (off switch for single-letter shortcuts) waits for the help page that names it.
