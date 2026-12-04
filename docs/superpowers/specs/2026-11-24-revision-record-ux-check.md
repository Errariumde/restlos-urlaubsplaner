<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# UX check: the revision record and the note slot (plan 3 of the settings and recovery package)

Checked on paper against the draft in the appendix, design call 12 and the code on `settings-dialog`.

## Decisions on Q1-Q10

- **Q1 – after a Save:** a note only when the conflict is *new to the user*; otherwise none.
  - A plan that had a revision note at its open, or after a Save, counts as warned (one flag per accepted plan; Save as, another plan and Close clear it). Warned: no note after Save.
  - Not warned: after Save, if the record's revision is higher, or equal with another fingerprint, a third text (`revision.clash`). This is the two-tab case: both tabs opened revision 2 without a note, both save 3. In Chromium the second save has already overwritten the first file. The other-tab note of plan 4 is in the second-opened tab only, so it doesn't cover it.
  - Never `revision.other` after a Save: "Vergleiche beide, bevor du speicherst" is too late. Call 12 ("Opening or saving … shows the note") and its flow ("later: Save … note goes until the next open") contradict each other.
  - At the revision cap (`Number.MAX_SAFE_INTEGER`) no check after Save, else each Save warns.
- **Q2 – reformatted file / dropped parts:** reformatting: no harm. Dropped parts: harm. The fingerprint of what was loaded differs from the whole file's, so a newer app that reads those parts, or the same file repaired, gives a false "different version". For a plan opened with "Ohne diese Teile öffnen", only the revisions are compared, and a record written then has no fingerprint (= "unknown", never "different").
- **Q3 – colleague's higher revision:** raise it. "geöffnet" makes the later warning understandable; the verb must never say "saved" for it.
- **Q4 – two people, one `id`:** right. Notes come at opens where the numbers cross, not at each. The text tells what ends it, "Speichern unter", as an own plan. The limit in M1 goes into the reference page.
- **Q5 – length:** keep, with shorter texts below: at 375 px by estimate 5-6 lines (about 130 px) in the flow, not sticky. No heading. A decorative `warning` icon (exists), so it isn't told from the download note by position or colour alone. At 200 % text it is about twice as high, and scrolls away.
- **Q6 – announcement:** announce it, also after an open dialog with a list (another matter). A live region mounted together with the note is the weak form; keep one permanent empty region in the slot (see "Element"). `role="note"` goes inside it, not around it.
- **Q7 – New, "Aus Regelwerk…", next period, example, calendar source:** right, no note, no record. Record only after *acceptance*: not at Cancel, refusal, or a plan file picked in a New run.
- **Q8 – privacy line:** with this plan; the data exists from here on. A paragraph at the end of the settings dialog's controls, after the last fieldset, only while the storage works. Plan 4 moves it into "Wiederherstellung". `files.md` changes in the same commit.
- **Q9 – clock:** no harm. The date is display only and never decides. A future date shows as it is. Store it as an ISO date string; an invalid one makes the record read as absent.
- **Q10 – editing:** stays; the fact holds until Save.

## Problems

### High

**H1 – The second of two tabs that save gets no warning** (draft: node `N3`, "KEEP … no note until the next open"). See Q1. Fix: the warned flag and `revision.clash`. The record read after Save and its raise are one transaction; the outcome of that transaction decides the note.

**H2 – The note can be off screen** (draft node O: "main screen, heading focused"). That is true only from the start screen or New. When a file replaces a plan already on the main screen, `MainScreen.svelte` doesn't remount and its focus effect (heading, `createdPlans`) doesn't run; the dialog's focus return applies and the scroll position stays. With Ctrl+O or a drop on a scrolled calendar, the note appears above the view; sighted users miss it, and the layout may shift. Fix: when a revision note appears, scroll the window to the top; move no focus. Also after a Save with `revision.clash`. Test: scroll to December, Ctrl+O, open an old file: the note is in view.

### Medium

**M1 – A diverged history with a higher number is not seen** (fault of the decided model). Two people edit revision 3; mine becomes 4, theirs is saved twice and becomes 5. Opening theirs: higher, no note, record raised to 5. My own 4 is then called older. One highest number per `id` can't detect this. Don't fix here (needs a parent fingerprint in the file); say it in the reference page: no note is no proof that a file holds all your changes.

**M2 – "die neuere Revision" is not always true** (fault in P16's texts; the design says "it stays true"). Record 5 from 3 Nov; opened 2 and saved as 3 today: at the next open, 5 is called newer than today's work. Higher number is not later. Fix: name the number, not an order in time: "schon Revision 5".

**M3 – "zuletzt gespeichert oder geöffnet" is false** (P16, other content). The record keeps the *first* content seen at the highest revision. Fix: date and verb of the record.

**M4 – A cancelled download is called "gespeichert"** (P16 calls it true enough). The user hunts for a file that never existed. The app says "heruntergeladen" elsewhere. Fix: the record's `how` has three values: `saved`, `downloaded`, `opened`; the text says "heruntergeladen", which points to the download folder and the cancel. One value more than the design's two, nothing else.

**M5 – Live region in the note is injected on demand** (draft, "Element"). Design call 12 says the *slot* has a region of its own; the draft's "no live region while there is no note" departs from it. Fix: "Element".

**M6 – The late result shifts the calendar or hits the wrong plan.** Fingerprint and record are read after acceptance; a slow disk brings the note during a click or drag. Fix: compute and read between reading and acceptance, where the open dialog still shows; wait at most 300 ms (as the settings at start), then accept. A later answer still shows the note, but is held while a gesture or a change runs (`app.hint`, `applying`). Each answer carries the accepted plan's token; one for a replaced plan is dropped. The write follows acceptance, in one compare-and-raise transaction. The note decision uses the record as it stood before it.

**M7 – "Revision" is not in the UI so far, and the file's name may say another number.** Through a handle the name stays `Plan.rev2…` while the file holds 7. "Das ist Revision 7" looks wrong. Fix: "In dieser Datei steht Revision {own}." Add "Revision" ("revision") to the glossary: the number in the file, raised by each Save, not the one in the name.

**M8 – Focus is lost when the note goes under the focus.** Ctrl+S with the focus on "Hinweis schließen": the note goes after the save. Fix: if the focus is inside the note when it goes, Save takes it (More when compact), also for Save as and a late other removal. With Close or another file, their own focus rules hold.

**M9 – The fingerprint must survive a round trip.** The fingerprint at Save must equal the one computed when that written file is opened, else each ordinary reopening warns. Test: for all example files `fp(read(write(m)))` = `fp(m)`, also with undo history, and revision 1 against 2 of equal content. A pinned fingerprint of a fixture fails when the writer changes without a new format number.

### Low

- **L1 – A file with a huge revision** (hostile or damaged) raises the record for good: a note at each open of the true file. "Speichern unter" ends it (new `id`). Enough; say it in the reference page.
- **L2 – No storage or cleared storage:** no note, no text. The first file opened then starts the record, even if old. Right, but the reference page must say it.
- **L3 – Firefox on `file:`** keeps records per HTML file path; a moved app starts empty. Covered by the general text in `files.md`.
- **L4 – "Speichern unter" gives a new `id`**, so calendar sources in other plans that point to the old one don't follow. Not for the note; one sentence in the reference.
- **L5 – A language change** re-renders the region's text, so it is announced again in the new language. Accept.
- **L6 – Shared folder with lagging sync:** a stale 4 opens without a note on a computer that has never seen 5. Same limit as M1.
- **L7 – Records are never deleted,** small; the browser's site data clears them, which the privacy line says. No UI.

## Walked

| Who | Outcome with the fixes |
| --- | --- |
| Old file by mistake | note in view, names 5 with its date, says to open that one |
| Going back on purpose | note at open; Saves silent (warned); note again at later opens until the number passes the record. Repetition accepted (waiting question) |
| Firefox, cancelled download | still open: next Save is one higher, no note. Closed and old file reopened: "heruntergeladen", M4 |
| Two people, copies | equal numbers: `other`; lower: `older`; diverged higher: nothing, M1 |
| Two computers, shared folder | works when the folder is in sync; L6 |
| Mailed back and forth | first divergent equal number warns; M1 otherwise |
| Keyboard | Tab reaches the close button after the toolbar, before the calendar; closing: Save/More. Escape does nothing |
| Screen reader | polite, once, after dialog and heading; readable at its place later |
| 375 px | text wraps, icon and close button keep their size |
| No storage, cleared storage | nothing; L2 |
| Two tabs | the second saver gets `clash` |

## Texts

`how`: `saved`, `downloaded`, else opened. `{date}` with year from `formatDate` (its parts unbroken); `{own}` and `{newest}` from `formatNumber`, not raw ICU numbers.

`revision.older`
- de: `In dieser Datei steht Revision {own}. Am {date} wurde auf diesem Gerät {how, select, saved {schon Revision {newest} dieses Plans gespeichert} downloaded {schon Revision {newest} dieses Plans heruntergeladen} other {schon Revision {newest} dieses Plans geöffnet}}. Suchst du diese, öffne ihre Datei. Willst du beide behalten, nimm „Speichern unter“.`
- en: `This file holds revision {own}. On {date}, revision {newest} of this plan was already {how, select, saved {saved} downloaded {downloaded} other {opened}} on this device. If you want that one, open its file. To keep both, use “Save as”.`

`revision.other`
- de: `Diese Datei ist eine andere Fassung von Revision {own} als die, die am {date} auf diesem Gerät {how, select, saved {gespeichert} downloaded {heruntergeladen} other {geöffnet}} wurde. Vergleiche beide, bevor du speicherst. Willst du beide behalten, nimm „Speichern unter“.`
- en: `This file is a different version of revision {own} than the one {how, select, saved {saved} downloaded {downloaded} other {opened}} on this device on {date}. Compare both before you save. To keep both, use “Save as”.`

`revision.clash` (after a Save, only when not warned; its record is never this save's own)
- de: `Du hast Revision {own} gespeichert. Am {date} wurde auf diesem Gerät aber {how, select, saved {schon Revision {newest} dieses Plans mit anderem Inhalt gespeichert} downloaded {schon Revision {newest} dieses Plans mit anderem Inhalt heruntergeladen} other {schon Revision {newest} dieses Plans mit anderem Inhalt geöffnet}}, zum Beispiel in einem anderen Tab. Willst du beide behalten, nimm in einem der Tabs „Speichern unter“.`
- en: `You saved revision {own}. But on {date}, revision {newest} of this plan with different content was already {how, select, saved {saved} downloaded {downloaded} other {opened}} on this device, for example in another tab. To keep both, use “Save as” in one of the tabs.`
- For a higher record the fingerprints are compared too: equal content, no note. Unknown fingerprint: no note.

`revision.close`: reuse the existing key `save.downloadNoteClose` ("Hinweis schließen" / "Close note"); rename it to `note.close` so all notes share it. No third key.

`settings.revisions` (privacy line)
- de: `Für die Warnung vor älteren Dateien merkt sich restlos in diesem Browser von gespeicherten und geöffneten Plänen Kennung, Revision, Datum und eine Prüfsumme, nicht den Inhalt. Löschen kannst du das in den Einstellungen des Browsers.`
- en: `To warn about older files, restlos remembers in this browser the identifier, revision, date and a checksum of plans you saved or opened, not their content. You can delete this in your browser's settings.`

P15's line omits the checksum and opened plans, and so is false for call 12.

## Element

```html
<!-- permanent on the main screen, under the toolbar, in the flow -->
<div class="note-slot">
  <div class="revision-note" class:shown>           <!-- no role; no padding or border while empty -->
    <div aria-live="polite" aria-atomic="true">     <!-- always there, empty without a note; never display:none -->
      {#if text}<div role="note"><Icon name="warning" /> <p>…</p></div>{/if}
    </div>
    {#if text}<IconButton icon="close" label=… />{/if}
  </div>
  {#if !text && downloadNote}…{:else if !text && app.isNew}…{/if}
</div>
```

- **Announced:** once, when the text goes in: one frame after the main screen is in place and the last modal dialog has closed (the pattern of the hint line's resting text). Icon `aria-hidden`. For `clash`, one frame after the hint line's "Gespeichert als …", so that comes first; both polite. Use `announced` (no-break space) so an equal note at the next open is a change; the region is emptied between plans.
- **Docs:** `accessibility.md`, "Live regions" lists this third region; `screen-sizes.md` gets the slot. Tests that expect one live region on the main screen must be told.
- **Order:** revision, (other tab, plan 4), download, first-save. In `MainScreen` this stays one expression that picks the first due; download over first-save keeps today's `!isNew` rule.
- **A lower note becomes due while a higher shows:** it waits, unannounced, and shows when the higher goes, by close or by itself. It isn't announced then: download and first-save have the hint line and status line. In plan 4 the other-tab note, if waiting, is announced when it shows, through the same region.
- **A higher one becomes due while a lower shows:** it takes the place (only `clash` can, after a download). If the lower note's button had the focus, M8's rule applies; after the first-save button, its rule (Save/More) already does. The download note comes after the close.
- **Revision and first-save never meet here:** a new plan has no record, its first save a new `id`.
- **Goes:** close button; a successful Save or Save as (a cancelled or failed one keeps it); another plan; Close. Closing it doesn't clear the warned flag.
- **Focus after close:** Save, or More on the compact toolbar, also when the next note shows.

## Faults in what was decided

1. Call 12 contradicts its own flow on saving (Q1).
2. "Neuere" and "zuletzt" in P16 are untrue in reachable states (M2, M3); design option 1's "It stays true" holds only with the new text.
3. Two values for how, where the app elsewhere keeps saved and downloaded apart (M4).
4. P15's privacy line is incomplete (checksum, opened plans), and scheduling it in plan 4 is late (Q8).
5. One number per `id` can't see diverged copies (M1). Max(own, record) + 1 wouldn't fix it either; it fixes only the repeated note. It should stay with the maintainer.

## Prior art

- MediaWiki: "You are editing an out-of-date revision of this page. If you publish it, any changes made since this revision will be lost.": not blocking, says the consequence ([copy of the message](https://cyber.harvard.edu/is2011/MediaWiki:Editingold)). Here Save doesn't lose the other, hence no such sentence.
- Dropbox keeps both as a "conflicted copy" and advises to compare and merge by hand ([Dropbox](https://help.dropbox.com/organize/conflicted-copy)); read from search results only. Supports "Vergleiche beide" and "Speichern unter".
- Live regions: an empty one in the DOM that is filled later is "the most robust way"; adding one on demand is least reliable ([O'Hara](https://www.scottohara.me/blog/2022/02/05/are-we-live.html)); the attribute must be in place before the change ([MDN](https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Guides/Live_regions), search result); an injected `role="status"` wasn't announced by one screen reader ([report](https://github.com/FreedomScientific/standards-support/issues/696), search result).
- Office's and VS Code's exact wording: searched, not found.

## Not checked

No build, no test run, no browser, no Orca. Line counts at 375 px are estimates. ICU texts not compiled. The `older`/`clash` German sentence order not read by a second native speaker. The drop's and Ctrl+O's focus return were read in the code of `MainScreen` only, not traced through the dialog. That "next period" and a plan from a rule set give a new `id` was taken from the draft. Whether `revisions` writes are durable at once after a Save and a closed tab. `crypto.subtle` on `file:` is taken from `docs/feasibility.md` (S1), and its use in the worker not checked.

## Appendix: the draft that was checked

Built on: design `docs/superpowers/specs/2026-11-23-settings-recovery-design.md` (call 12, "What the revision record does after Save", "Opening a file with a newer copy or record") and the package's UX review `docs/superpowers/specs/2026-11-23-settings-recovery-ux-review.md` (P16, R16; P2 for the other-tab note that comes with plan 4). Those decide: a record per plan `id` with the highest revision known, its local date, whether it was saved or opened, and a fingerprint of the content without `revision`; notes never block; Save still raises the revision by 1 (max(own, record)+1 waits for the maintainer). Recovery copies, restore and the other-tab note are NOT part of this plan, but the slot must take them later.

### What is built

1. Record: written on open and on Save (a download counts as saved), never for the example and for a plan never saved; one transaction that only raises.
2. After an open: compare with the record.
3. Note slot under the toolbar: one note at a time, order revision, (other tab, plan 4), download, first-save; closing one shows the next.

### Flow

```mermaid
flowchart TD
  O["A file is accepted: main screen, heading focused"] --> F["Worker: fingerprint of the content without revision"]
  F --> R{"Record of this id"}
  R -->|"no storage, read fails"| OK["No note, nothing written"]
  R -->|"none, or lower revision"| W["Record written: revision, today, opened, fingerprint"] --> OK
  R -->|"same revision, same fingerprint or another fingerprint format"| OK
  R -->|"higher revision"| N1["Note: older revision; announced once"]
  R -->|"same revision, other fingerprint"| N2["Note: a different version; announced once"]
  N1 -->|"Hinweis schließen"| NX["Next note of the slot (download, first-save) or none; focus on Save / More"]
  N2 -->|"Hinweis schließen"| NX
  N1 -->|"Save, Save as, another plan, Datei schließen"| G["Note goes"]
  N2 -->|"Save, Save as, another plan, Datei schließen"| G
  S["Save or Save as committed"] --> FS["Fingerprint of the saved content"] --> RS{"Record of this id"}
  RS -->|"none or lower"| WS["Record written: revision, today, saved"]
  RS -->|"higher (saved on an older file)"| KEEP["Record stays, no note until the next open"]
  RS -->|"same revision, other fingerprint"| N3["Note: a different version? (Q1)"]
```

### Texts (from P16)

- older, saved here: "Das ist Revision {own}. Am {date} wurde auf diesem Gerät die neuere Revision {newest} gespeichert. Willst du beide behalten, nimm „Speichern unter“."
- older, opened here: the same with "geöffnet".
- other content: "Diese Datei ist eine andere Fassung von Revision {own} als die, die auf diesem Gerät zuletzt gespeichert oder geöffnet wurde. Vergleiche beide, bevor du speicherst. Willst du beide behalten, nimm „Speichern unter“."
- Close button: "Hinweis schließen" (exists).

### Element

`<div role="note">` with the text in `<div aria-live="polite" aria-atomic="true">`, mounted with the note, empty, and filled one frame after the last modal dialog has closed, so it is announced once; and the icon button "Hinweis schließen". Same look as the download note. No live region on the page while there is no revision note (the hint line's is the only one then).

### Open questions

- Q1: Saving revision 3 on top of an old revision 2 while the record says revision 3 with other content (the normal case after opening an older file once). The design says the note "a different version" shows after that Save. Its text says "Vergleiche beide, bevor du speicherst", which is too late there. What should the user see after such a Save: nothing, this note, or another text? Same for saving on top of a much older revision (record higher).
- Q2: The same file opened twice a day after a reformat by hand (whitespace, key order): the fingerprint is the same, no note. A file with dropped parts ("Ohne diese Teile öffnen"): fingerprint of what was loaded. Any harm?
- Q3: Record on open: opening a colleague's copy with a higher revision raises the record. Is the later warning ("opened here") understandable when the user's own file is then "older"?
- Q4: Two people's plans with one `id` (a file copied in the file manager; each saves on). The notes will come at nearly every open. Is that right, and does the note say what to do ("Speichern unter" gives a new id and ends it)?
- Q5: Is the text too long for 375 px (note height, pushing the calendar down), and does it need a heading or an icon (triangle) to stand out from the download note?
- Q6: Announcement timing: the heading takes the focus at open; the note is announced politely after. Is the role `note` around a live region sensible? Should the note be announced at all when the open dialog listed warnings just before?
- Q7: A plan opened by "Aus Regelwerk…", New, next period: no note. A plan that was imported as a calendar source (other plan): no record. Right?
- Q8: The settings dialog tells what is stored only in plan 4 (privacy line). This plan already stores id, revision, date and fingerprint. Should the privacy line come with this plan (and where, as the part "Wiederherstellung" doesn't exist yet)?
- Q9: The clock: the date is the device's local date at the save. A wrong clock shows a wrong date. Any harm?
- Q10: Undo history, changes: the note stays while the user edits. Right?
