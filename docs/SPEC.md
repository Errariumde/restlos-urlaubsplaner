<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# restlos-urlaubsplaner – Specification (single-file HTML)

As of: 2026-11-14

## Goals and scope

Status: moved to `docs/dev/en/explanation/goals-and-scope.md`.

## Delivery format

Status: partly implemented; the downloadable HTML file is built, the GitHub Pages version (the landing page, the app with manifest and service worker, the documentation website and their layout), saving, browser storage (IndexedDB), the message for a missing browser feature, the help's pointers for Safari and iPhone users, the embedded font and opening the user's own files (issue 0030 (open real files in the UI: rule sets and the read report) is open) are not, planned for version 1; WASM with the Pro HTML, planned for version 2.

| Variant | Size | Role |
| --- | --- | --- |
| Standard HTML for download (`file://`) | target under 600 KB | **main path on the computer** |
| Pro HTML for download | measure in feasibility test | version 2 |
| GitHub Pages with web app manifest and service worker | same as standard or Pro | **path for the phone** and quick start without download; usable offline after the first visit; installable as an app in Chrome/Edge on desktop with file association for `.urlaub.json` and `.regeln.json` |

**Pages layout:** a landing page at `/<repo>/` with no service worker; the app at `/<repo>/app/`, with its service worker and manifest scoped there; the documentation at `/<repo>/docs/de/`, `/docs/en/` and `/docs/dev/` (see Build and CI, "Documentation website").

**Supported browsers:** if a feature is missing, the app shows a clear message instead of a broken UI. The `file://` behaviour below was tested on 2026-11-02 in Firefox ESR 153, Firefox 159 and Chromium 147 (Playwright's headless build; Chrome and Edge are assumed to behave the same) unless it says otherwise ([results](feasibility.md)). Safari was not tested. According to its documentation, Safari probably keeps no storage for local files, and iOS probably doesn't run a local HTML file at all. The help therefore points Safari users, and every iPhone user, to the Pages version, and mentions that Safari deletes a website's storage after seven days without a visit. The app still works without storage there.

**Consequences of `file://` for the design**

- No `fetch()` on local files: fonts and WASM are embedded inline. The user's files only come in via the file picker or drag and drop.
- Saving: in Chrome/Edge the app writes directly back into the opened file via the File System Access API (on `file://` Chromium offers `showOpenFilePicker`, `showSaveFilePicker` and `getAsFileSystemHandle`; using them needs real dialogs and wasn't tested); Firefox and Safari don't have this interface ([web.dev](https://web.dev/articles/files/save-a-file)), there the file is downloaded, with the name of the opened file and the new revision as suggestion (see File operations). For Firefox, the help explains the setting "Always ask you where to save files": a save dialog then appears in which the original file can be overwritten, instead of collecting copies like "(1)" in the download folder. On the phone via download or the share menu.
- **Browser storage is a cache; the plan file is the only real record.** The app works fully when storage is empty, missing or throws, and checks everything it reads back like an imported file (size limits, schema, values).
- **Where storage is kept:** Firefox keeps one storage area per file path. A reload keeps it, and so do `?query` and `#hash`; a copy under a new name or the same name in another folder starts empty, and so does, according to the research, a renamed or moved file, while replacing the file under the same name keeps it (from the research, not tested). Chromium (Chrome, Edge) has one storage area for every HTML file opened from disk. It survives renaming, and every local HTML file can read and overwrite it. The GitHub Pages version has its own, stable storage (its own origin), separate from the downloaded file.
- **Empty storage is normal, not an error:** a fresh copy of restlos under a new name, another browser, Safari, a private window (not tested). The start screen then offers "Open plan file" and "Import device settings (`.einstellungen.json`)", which also brings the settings into a renamed copy.
- **IndexedDB, not localStorage:** localStorage refuses 10 MB in every tested browser, and after the browser was killed it lost values written 5 s earlier (Firefox) or 1 s earlier (Chromium). IndexedDB kept 10 MB, and kept both values written 1 s and 5 s before the kill (one trial each, `kill -9` of the browser, not a power loss). All records live in one IndexedDB database `urlaubsplaner` (object stores per record type). Every record carries the app version and the schema that wrote it. An older copy of restlos never overwrites a record that a newer one wrote, because in Chromium all local copies share storage.
- The service worker of the Pages version only loads the app's own files.

## Holiday sources and work week

Status: moved to `docs/dev/en/explanation/holiday-sources.md`.

### Rule types of the core

Status: moved to `docs/dev/en/reference/holiday-rules.md`.

### Work week per country

Status: planned for version 1.

- In the UI, the contract takes over the standard work week as a suggestion, and the work week is changeable.
- The week start in the UI is changeable.

### Region tree and German special cases

Status: planned for version 1.

After choosing the federal state, only its local rules appear, phrased as "applies at my **place of work**" (the place of work is decisive, not the place of residence; have it legally proofread before publication), with an explanatory text and a link to the official source.

### Multiple calendar sources (iCal)

Status: planned for version 1.

| Setting | Values |
| --- | --- |
| Priority | order via up/down buttons |

| Type | Effect on cost |
| --- | --- |
| Leave from another plan | The source can also be an .ics file. |

The same day with the same name from several sources or the built-in set is shown once and marked as a duplicate.

**Import (once):** choose file → preview of all recognized events with a checkbox per entry and a list **"not supported / skipped"** → set name, type, color → apply. Only the chosen events are stored, as entries; the `.ics` file is not kept. Import, update, editing and export are issue 0010 (iCal import and export of calendar sources).

- The user chooses the meaning, as easily as possible: the preview groups events by name (twelve "Schulferien" events or a repeating "Elternabend" are one decision) and offers every type, including Time off needed. Nothing is guessed silently; events that don't fit (e.g. 10:00–14:00, or shorter than `minUnit`) are the user's decision.
- Defaults without working hours: all-day events become full days; an event that ends by 12:00 suggests "½ start", one that starts at 12:00 or later "½ end"; one that spans noon gets no suggestion.
- Supported: all-day `VEVENT` (`DTSTART;VALUE=DATE`, `DTEND` exclusive, missing `DTEND` = 1 day), multi-day events, `DURATION`.
- Timed events are assigned to their calendar day in a time zone used only during the import: the browser's by default, changeable in the import dialog, never stored.
- Repeats: simple ones (weekly on weekdays, yearly on a date, with an end) become a `match`; anything else (exceptions, complex rules) is expanded to dates for a period chosen at import, and the preview says so. iCal exceptions (`EXDATE`) become `except` dates of the entry.

**Update source** imports again. Its preview shows the differences with checkboxes, marks entries the user changed and doesn't preselect those for replacement. For a source from another `.urlaub.json` it reports when the newer file has a different `id` or a lower `revision`, and when that plan itself contains an older copy of the current plan ("plan 2028 contains an older copy of this plan; update it there").

**Editing and export:** entries can be removed, added (by clicking days) and changed (share, part of the day); a source can be renamed, change its type and be created without any file. Every source can be exported as `.ics`, so the user doesn't maintain it in several programs: a `match` becomes a repeating event where iCal can express it, otherwise dates for a chosen period.

The help names sources, in this order:

1. **Kultusministerkonferenz (KMK, Standing Conference of the Ministers of Education):** official `.ics` file per federal state for the current school year ([KMK holiday calendar](https://www.kmk.org/service/ferienregelung/ferienkalender.html)).
2. **OpenHolidays API:** school holidays per federal state from 2020, also available as iCal ([openholidaysapi.org](https://www.openholidaysapi.org/en/)); the license of the data is not stated on the site.
3. Private offerings like schulferien.org: convenient, but without guarantee for the origin of the data.

The app doesn't download these files itself; the user imports the saved file.

### Reference models for tests

Status: moved to `docs/dev/en/reference/test-strategy.md`.

## Counting model (weights)

Status: moved to `docs/dev/en/explanation/counting-choices.md`.

### The one formula

Status: moved to `docs/dev/en/reference/counting-model.md`.

### Finer granularity: prepared, offered only in the leave bar

Status: planned for version 1.

The template interface must be built so that planning down to **1/32 day** works everywhere without data migration and without changing the calculation logic. Anyone working on the code must observe this:

| Area | Requirement from version 1 |
| --- | --- |
| Display | the central formatting function for shares shows a decimal number instead of mixed fractions, depending on the setting |
| .ics | Partial days as all-day events with share and part in the title, plus the machine-readable fields `X-RESTLOS-TAKE`, `X-RESTLOS-PART` and `X-RESTLOS-TYPE`; no working hours, no appointments with times. |
| Templates | The data interface delivers shares as a number and as a fraction string; built-in templates must not contain fixed "half" assumptions. |

What is still missing later is also UI: a calendar key and range actions for finer steps, and the `minUnit` setting in the contract dialog (issue 0048, a calendar key for finer leave steps, and the smallest leave unit in the contract dialog).

### How a day's required work comes about

Status: planned for version 1.

Dismissing a time-off need for one day adds the date to the entry's exceptions.

### Work week with validity

Status: planned for version 1.

The help explains the two common counting methods for part-time ("day off has required work 0, allowance reduced" vs. "required work ½") and that partial entitlements can be rounded according to § 5 BUrlG (Federal Leave Act); the user enters the allowance themselves.

### Date arithmetic

Status: moved to `docs/dev/en/reference/architecture.md`.

## Files: plan file, rule set and settings

Status: planned for version 1.

| File | Kind | Content | Typical use |
| --- | --- | --- | --- |
| `restlos.einstellungen.json` | device settings export | language, display options and own color schemes | moving personal settings to another browser or device |

The plan file is operated like a document in a normal desktop editor: New, Open, Save, Save as, Close. For the next year you create a new plan file based on the old one. Changes to a rule set are pulled in explicitly with "Update rules from rule set". Color schemes live in the device settings.

### Content of the files

Status: planned for version 1.

- **Own PDF templates**, individually exportable.

### File operations (editor behavior)

Status: partly implemented; only the bundled example opens, New, Open, Save, Save as, the rule set commands, Close, restore, the revision warning and the list of notes and manual changes are not built (issue 0030 (open real files in the UI: rule sets and the read report) is open), planned for version 1.

| Command | Behavior |
| --- | --- |
| **New** | Dialog: "Empty" (initial setup); "From rule set…": choose a `.regeln.json`, the initial setup takes its contract, calendar sources, templates and color scheme and asks only for the personal parts (see First start); if a plan file is open, "Based on the current file": takes over everything except the plan; plan empty, allowance empty, period shifted by one year. Every new file gets a new `id`. The last option offers to include the previous file as a source "Leave from another plan", so that e.g. January days from the previous year are visible. |
| **Open** | file picker, drag and drop or (installed web app in Chrome/Edge) double-click. Ctrl+O opens a small Open dialog of the app whose focused button "Choose file…" opens the file picker, because a key press can't open it in the Firefox ESR (that Enter on the button opens it there is to be checked in the UI branch). A plan file opens for planning; a rule set opens for editing: calendar with required work and calendar sources, without plan and allowance. |
| **Save** | raises `revision` by 1. Chrome/Edge: back into the same file, the name stays; Firefox/Safari: download with the suggestion `Name.revN.urlaub.json` (`N` the new revision, replacing an existing `.revN` in the name; for the Firefox note see Delivery format). The revision inside the file decides; the name is only a hint |
| **Save as** | new file name and a new `id` (revision 1), suggestion `ContractName_Year.urlaub.json` for a plan file, `ContractName.regeln.json` for a rule set |
| **Save as rule set** | in a plan file: writes contract, calendar sources (without "Leave from another plan" and "Time off needed"), templates and color scheme as a new `.regeln.json` with a new `id`; the plan is never included |
| **Update rules from rule set** | in a plan file: choose a `.regeln.json`; a preview lists every difference with a checkbox (like the iCal import). Parts copied from this rule set are updated, added or removed; parts added in the plan file itself are kept. The work week is not preselected, because it is often personal (part-time). The plan is never changed. |
| **Close** | back to the start screen |

- Exactly one file is open per browser tab; a second file is opened in a second tab.
- Unsaved changes: the title shows `• filename`. New, Open and Close ask "Save / Don't save / Cancel". When the tab is closed, a web page can only trigger the browser's generic warning dialog, without its own text and only after a user interaction ([beforeunload](https://docs.w3cub.com/dom/window/beforeunload_event)); the recovery copy catches the rest.
- **Restore (crash recovery, like LibreOffice):** while a plan has unsaved changes, a recovery copy is written to IndexedDB after each change, and again when the page is hidden (only an extra: in Chromium the IndexedDB write on `pagehide` didn't arrive in the test). It holds the plan file's content, the revision it is based on, the time and the app version. Saving and the app's own "Don't save" delete it; that is a clean end. Closing the tab with unsaved changes counts as an unclean end, because the page can't tell the browser's "Leave page" apart from a crash. There is no info bar while working.
  - Each open tab holds a Web Lock on its plan's `id`, so a plan open in another tab isn't offered for restore. Web Locks reach exactly the tabs that share storage: within one file in Firefox, across all local files in Chromium.
  - At start, if there are recovery copies of plans that no tab holds, a restore page lists them. For each it shows the plan's name (the name of the file it was opened from or last saved as, without `.revN` and the extension; for a plan never saved, the "Save as" suggestion), the time of the last change, the revision it is based on, and a warning when a newer revision was saved since (from the revision record). The page offers Restore or Discard, and a checkbox "Don't keep recovery copies anymore (you can change this in the settings)". On `file://` in Chromium, one more line says: "In Chrome and Edge, other HTML files you open from your computer can read these copies."
  - A restored plan is open with unsaved changes and is saved as usual. No file handle is kept for it, because whether a permission granted to one local file covers others was not tested. So in Chrome/Edge, too, Save after a restore asks where to save. Opening a file whose recovery copy is newer still offers the restore, as a second chance.
  - How several copies are restored at once (one tab per file) is left to the UI branch.
- **Revision warning:** the browser remembers per `id` the highest revision, the local date of saving it and a fingerprint of its content. Opening an older revision warns that a newer one was saved on that date; opening a file with the same `id` and revision but a different content warns that it is a different file. The file itself carries no date.
- **Notes and manual changes:** a list shows all notes and all manual changes of the required work of the plan, each to jump to or delete, so they can be cleaned up.
- There is no list of recently opened files: browsers don't allow access to file paths.

### What is stored where

Status: planned for version 1.

| Content | Location |
| --- | --- |
| Language, light/dark/automatic, active color scheme, own color schemes, view, "Align by weekday", show calendar weeks, "Recovery copies: on / off" | device settings (IndexedDB); exportable and importable as `.einstellungen.json` |
| Recovery copy of a plan with unsaved changes (see File operations, Restore) | IndexedDB, deleted on Save and "Don't save" |
| Revision record per `id` (highest revision, date, fingerprint) | IndexedDB |

"Recovery copies: off" writes no copies and shows no restore page; the browser's warning when closing a tab with unsaved changes stays. In Chromium on `file://`, the setting carries the same sentence as the restore page: other local HTML files can read these copies.

If a plan file or rule set contains a color scheme, the app asks on first opening "Use colors from file?"; on "Yes" the scheme is added to the own color schemes in the device settings and activated. The answer is remembered via the file's `id`.

### Format

Status: planned for version 1.

- "Update rules from rule set" uses `origin` to tell copied parts from parts added in the plan file.
- Files too old for this version are refused with the way out ("open it once with restlos 1.x and save it").
- The device settings export (`.einstellungen.json`) has `"kind": "settings"` and contains only the device settings listed above.

### Sharing and validation

Status: planned for version 1.

- **HTML self-copy** (version 3, after feasibility test): a copy of the app with an embedded rule set and without personal settings; opens directly in "New → From rule set".
- **No contract data in .ics.** In the PDF only on explicit request, and only the contract part without plan and notes.
- **Loading:** if the recovery copy of the same `id` is newer, the app offers to restore it (see File operations); then the revision warning applies. Opening runs in two steps in a Web Worker, with a progress bar from the start. **Reading:** its bar has no measure, and Cancel stops opening. **Checking:** its bar shows "rule n of N", Skip opens the file without the hints, and Cancel stops opening. The opened file shows the lists of reading and checking together, sorted by severity; with at least one Error the choice is "Open without these parts" or "Cancel", otherwise "OK".
- **Refused at once:** one message says why.
- **Refused with a list:** one dialog lists every Error reading found, each with its own message, so all of them can be fixed in one go.

## Operation (UI/UX)

Status: moved to `docs/dev/en/explanation/ui-principles.md`.

### View 1: Month tiles

Status: moved to `docs/dev/en/reference/calendar-views.md`.

### View 2: Month columns

Status: planned for version 1.

**Option "Align by weekday":** The setting is a personal display preference and is stored in the **device settings**, not in the plan file; the year band template gets the same switch as a template parameter.

**Calendar weeks:** Stored in the device settings; the print templates have the same switch as a parameter.

### Day cell: what is shown how

Status: planned for version 1.

**Lanes:** the sources list shows each source's colour and line style.

### Screen sizes

Status: moved to `docs/dev/en/reference/screen-sizes.md`.

### First start

Status: planned for version 1.

1. Start screen: **Open file** · **New**. If the HTML already contains a rule set (HTML self-copy, version 3), it starts directly with "New → From rule set".
2. On "New": language (preset), country/federal state.
3. Work week (suggestion from the country data, part-time adjustable).
4. Period: presets "Calendar year", "Year + January", "Custom".
5. Allowance: one number, hint "Include remaining days from the previous year here".
6. Local rules of the country; optionally "24 Dec and 31 Dec at most ½" with one click.

With "From rule set", country, region, local rules and day rules come from the rule set and steps 2 and 6 are skipped (only the language is asked); the work week is preset from the rule set and can be adjusted. A rule set that leaves out the federal state or the local rules asks for them. When the rule sets that come with restlos are offered as templates, each one shows its basis (agreement or law with the paragraph), the version, the date it was checked and the warning that users must check it against their own contract and that there is no guarantee.

### Calendar interaction

Status: planned for version 1.

- **Mouse:** Right-click = detail view (`docs/dev/en/reference/day-detail.md`, "Opening and closing"), with note and change of required work for this date.
- An equivalent control of full size for the leave bar's parts finer than ¼, and the checks on them, are issue 0049 (leave bar parts below ¼ are under the target size).

### Allowance display

Status: planned for version 1.

- **Overdraft:** the warning line (`docs/dev/en/reference/allowance-display.md`, "Overdraft") offers "Change allowance".
- Bridge day hints (version 3): working days that yield many days off with little leave; can be turned off.

### Problems

Status: planned for version 1.

Dismissing a problem of time off needed for one day is not built yet: issue 0043 (dismiss a time-off need for one day).

### Colors, light and dark mode

Status: planned for version 1.

- **Color scheme:** built in besides "Standard" (`docs/dev/en/reference/colors.md`, "Colour schemes"): "High contrast", "Color vision deficiency" (Okabe-Ito); not changeable, only duplicable.
- **User schemes** are written with `style.setProperty()`, one value per role for both modes (`docs/dev/en/reference/colors.md`, "Mode").
- **Editor in version 1:** choose a color per role and mode, preview on a sample month. Contrast check with warning only in version 3.
- **Print/PDF** uses its own light print palette per scheme.

### Multilingual support (from the start)

Status: planned for version 1.

- Names from iCal stay unchanged (`docs/dev/en/reference/multilingual-support.md`, "Catalogs").
- Help and built-in PDF templates bilingual.
- `Intl.Collator` for sorted lists; the locale's decimal separator is accepted in number fields.

### Accessibility

Status: planned for version 1.

Forced colours for the day types and the allowance bar are not built yet: issue 0040 (forced colours: day types and the allowance bar).

### Built-in help

Status: planned for version 1.

Offline, bilingual, context-sensitive ("?" on every dialog). Chapters: Getting started, Work week and part-time, Day rules, Calendar sources (incl. showing the previous year), Plan and allowance, Plan file, rule set and saving (incl. the Firefox setting for overwriting and installing the web app with file association), Colors, Keyboard shortcuts, Privacy (incl. what the browser stores: device settings, recovery copies and the revision record, and that in Chrome and Edge other local HTML files can read them), **Own PDF templates** (see Output), About/Licenses.

**Sources:** one Markdown file per topic. English is the source and is written first, under `docs/user/en/`; German is required and current, under the same path in `docs/user/de/`, changed in the same commit. A sync file records, per translation, a hash of the English text it matches: a German file whose recorded hash differs from the current English fails the check, a German-only fix such as a typo passes, and one command re-records the hash after someone has checked the German. The hashes are of content, not of git commits, because `main` has only squash merges. Further languages are optional: a mismatch or a missing file only warns, the website marks an outdated page, and a missing page falls back to English. The style rules for the help sources are on `docs/dev/en/reference/documentation-style.md`.

**Build:** a build-only Vite plugin parses both languages with markdown-it, imported from the package root, with `html: true`, so raw HTML fails the build loudly. A converter turns the tokens into the project's own closed, typed help tree of about ten node kinds; the checks run on that tree and report file and line from markdown-it's block ranges, and a link allowlist is the real defence. The build embeds one JSON data block per language with `insertDataBlock`, which escapes every `<`. `HelpTopic.svelte` renders the tree with two recursive snippets and no `{@html}`. Estimated size: about 90–150 KB for both languages, or 40–70 KB stored compressed with `DecompressionStream`; measured against the size budget.

**Help syntax:** `{ui:catalog.key}` for UI labels, resolved per language at build time; `{shortcut:action}` for keys, from one shortcut table in code that both the key handling and the help read, so the help's overview of the keyboard shortcuts is generated from it (on macOS the help shows Cmd); `{#id}` for anchors.

**Topic IDs:** generated `HelpTopicId` types, checked in both directions. An alias list maps old IDs to new ones and also feeds the website's redirects.

**Help dialog:** the WAI-ARIA dialog pattern: on open the topic heading has focus, Escape closes only the help, focus returns to the "?" that opened it, and a Back action leads between topics.

**Keyboard shortcuts** (in the help as an overview, in menus next to the entries):

| Key | Action |
| --- | --- |
| Ctrl+S | save (taken over: the browser's "Save page" doesn't appear; tested in the Firefox ESR) |
| Ctrl+O | opens the app's Open dialog (see File operations, Open; taken over: the Firefox ESR doesn't open the file picker from a key press) |
| ? | help |

New, Save as and Close are only available in the menu: Ctrl+N, Ctrl+T and Ctrl+W are reserved by the browser and don't reach the page ([Mozilla bug 1203059](https://bugzilla.mozilla.org/show_bug.cgi?id=1203059)), and Ctrl+Shift+S opens screenshots in Firefox ([Mozilla help](https://support.mozilla.org/en-US/kb/take-screenshots-firefox)). Save and Open stay visible as buttons, because Firefox users can stop pages from taking over shortcuts ("Override Keyboard Shortcuts" in Page Info). A file dropped anywhere on the page is caught, so the browser never navigates away from unsaved changes.

**View example:** "Save as own file" turns it into an own plan file.

### Controls, icons and fonts

Status: planned for version 1.

- **File commands:** Open and Save are visible buttons, everything else is in a "File" menu button. No menubar (a `role="menubar"` would collide with the browser's Alt menu). On the phone the File menu merges into the menu button; Save stays visible.

| Need | Solution |
| --- | --- |
| Icons | license notice on the license page |
| Color picking | `<input type="color">` |
| Order of calendar sources | up/down buttons instead of dragging (reliable by touch and keyboard) |
| Font for print/PDF | one embedded OFL font, only for Typst or the print view |

## Output: .ics and PDF

Status: moved to `docs/dev/en/explanation/pdf-with-typst.md`.

### .ics export (RFC 5545)

Status: planned for version 1.

- Mandatory: `VERSION:2.0`, `PRODID`, per event `UID` and `DTSTAMP`; TEXT values correctly escaped (`,` `;` `\`, line breaks).
- All-day events only: `DTSTART;VALUE=DATE`, `DTEND` exclusive. Partial days are all-day events with share and part in the title ("Leave (½, morning)") plus the machine-readable fields `X-RESTLOS-TAKE`, `X-RESTLOS-PART` and `X-RESTLOS-TYPE`, so restlos reads its own export back exactly. No working hours, no times, no `TZID` or `VTIMEZONE`.
- Default: **one event per leave day**. Stretches as one event are selectable; their `UID` changes when a stretch changes, which the dialog notes.
- **`UID`:** a one-way hash (SHA-256 via the browser's WebCrypto, `crypto.subtle.digest`) of the plan's random `id` and everything the event says: what it is (own leave, mandatory leave, a holiday exported along, a source's entry), the source or rule it comes from (by `id`), its date or dates or repeat rule, its share and part. It never contains an element's position in the file. It is not the contract ID, because colleagues with the same rule set share that, and RFC 7986 asks for `UID`s that identify nothing. So only an exact copy gets the same `UID`, and the export writes an exact copy only once. An edit the event doesn't show (a colour, a note) keeps the `UID`; any edit it shows (full ↔ half day, another part, a moved day) gives a new one; "Save as" (a new `id`) gives all new ones. An event never changes under its `UID`. The trade-off is accepted: apps that update events by `UID` show a changed day twice, old and new. The engine supplies the text to hash; the export step, which is asynchronous anyway, calls WebCrypto. The project has no hash code of its own. The exact encoding, and the fixed list of fields per kind of event, are issue 0010's.
- **Without WebCrypto** (it needs a secure context; `file://` is one in Firefox and Chromium): random `UID`s from `crypto.getRandomValues`. The export dialog then says why and what it means, for example: "This browser doesn't offer the function restlos uses to give calendar events fixed IDs, so this export gets new ones. If you import it into a calendar that still holds an earlier export, every event appears twice: delete that calendar first, or subscribe to the file."
- Leave: `TRANSP:OPAQUE`, `X-MICROSOFT-CDO-BUSYSTATUS:OOF`. Holidays exported along with it: `TRANSP:TRANSPARENT`, without OOF.
- Line folding after 75 octets, without splitting UTF-8 characters ("½" is 2 bytes); CRLF.
- Titles in the current UI language. No contract data in the .ics.
- The help says openly: import is not synchronization; deleted days must be removed from the calendar by hand, and some programs create duplicates on re-import. From documentation (not tested): Thunderbird refuses an event whose `UID` already exists and stops the import there; Nextcloud's web import refuses existing `UID`s; Google probably updates by `UID` but keeps deleted days; classic Outlook duplicates; Apple doesn't update. The workflow that works everywhere: a separate calendar for restlos, which is deleted and created again before importing a new export. The help doesn't recommend just emptying the calendar, because deleted events may still block their `UID`s (Nextcloud's trash bin; untested). The workflows themselves are issue 0010's.
- The exported .ics can be loaded again next year as a source "Leave from another plan"; `X-RESTLOS-TYPE` marks mandatory leave, so it comes back too.
- Calendar sources can be exported as .ics as well (see Multiple calendar sources).

### PDF: variants

Status: planned for version 1.

| Variant | Size | Role |
| --- | --- | --- |
| Browser print (`@media print`) | \~0 | fallback without Typst |
| `.typ` export, user compiles with `typst compile` | \~0 | standard HTML |
| Typst WASM in the page ([typst.ts](https://myriad-dreamin.github.io/typst.ts/cookery/guide/all-in-one.html)) | measure in feasibility test | Pro HTML |

**Pro HTML feasibility test** (before version 2): pass WASM and fonts as bytes instead of loading them from the network; WASM gzip-compressed in a non-executed `<script type="application/octet-stream">`, unpacked with `DecompressionStream` on the first export; measure size and load time from `file://` in Firefox and Chromium. The browser has no system fonts, so fonts are bundled (with the OFL license text). `@preview` packages are not available offline.

**Typst version:** the build pins a Typst version. Templates declare a minimum version; the lower bound is **0.13**, because `pdf.embed` (file attachments in the PDF) was added there ([Typst 0.13 changelog](https://typst.app/docs/changelog/0.13.0/)). The exported `.typ` names the expected version and the bundled font names with fallback.

**Built-in templates** (MIT-0, bilingual): year band A4 landscape (13 months on one page, matches the month columns view), month tiles A4 portrait, request list with stretches, cost, remaining days and signature fields.

### Own templates: workflow and help

Status: planned for version 1.

Own templates are created outside the app. The help page "Create your own PDF template" (offline, bilingual) provides everything needed:

1. **Starter pack for download**: example template (\~40 commented lines) and a file with **example data** in the interface format; plus "Export current plan as data" to test with real data.
2. **Working with Typst locally**: `typst watch template.typ` shows changes immediately. The help names the required Typst version and the bundled fonts.
3. **Data interface**: reference of all fields (period, days with required work, selection, sources with colors, holiday names in the current language, stretches, totals, print colors, language, translations), generated from the schema at build time.
4. **Helper functions** in the bundled library: `t("key")` for translations, date and fraction formatting matching the language.
5. **Load a finished template**: the app checks the `api` version and the Typst minimum version. In the Pro HTML it is compiled once with example data; errors appear with line numbers. The template is saved in the plan file or rule set.
6. Built-in templates can be downloaded as a starting point.

## Architecture, technology and tests

Status: partly implemented; the About / Licenses page, the .ics, PDF and JSON outputs, help, templates and a font in the size budget, the iCal and PDF/Typst tests and the other planned parts of the test strategy are not built, planned for version 1; the Pro HTML, planned for version 2.

```text
Architecture: one engine calculates, all outputs read the same state

Built-in rules (Easter ± n, local rules) ---------\
Calendar sources (iCal; any number, type, color) ---> Calendar engine --> Plan state --> Calendar + bar
Plan/rule set (JSON; load, migration, validation) -/   (required work per     (selection,   --> .ics export
                                                        day as minimum,        undo,         --> print CSS / .typ
                                                        cost in 1/480 day,     recovery)     --> JSON + HTML copy
                                                        stretches, totals
                                                        per year; pure
                                                        functions, no UI)
```

All outputs (.ics, PDF, JSON) read the same computed state; no output recalculates costs itself.

**Worker:** the worker inherits the page's CSP: WebAssembly only with `'wasm-unsafe-eval'` (Pro HTML).

**Size budget:** standard HTML under 600 KB including help, templates and one font. The Pro HTML is a second build target from the same sources plus Typst WASM; its size is measured in the feasibility test.

**Licenses in the build:** third-party licenses and NOTICE files are collected automatically and embedded as the "About / Licenses" page with a link to the source repository. The "About / Licenses" page names the source repository (the minified HTML is the executable form), contains the NOTICE and license texts of all components and says where to get the source code of MPL-2.0 components (ical.js).

**Test strategy** (engine first, like a DUT against reference models)

| Level | What | Tool |
| --- | --- | --- |
| Plans | sources "Leave from another plan" (.ics) are displayed and never count | Vitest |
| Date arithmetic | daylight saving time changes | Vitest |
| iCal | round trip export → ical.js → same days; mandatory fields; UTF-8-safe folding; real example files (Google, Outlook, Thunderbird) | Vitest + ical.js |
| Files | migration, `revision` warning | Vitest + fast-check |
| Colors | contrast of the schemes | small check scripts |
| PDF/Typst | every template × DE/EN with example data, pinned Typst version | Typst CLI |
| End-to-end | Pro HTML via `file://` in Firefox (Playwright build), Chromium, WebKit | Playwright |
| Components, accessibility, keyboard | the component gallery shows every component in the three schemes | Playwright |

## Dependencies and supply chain

Status: moved to `docs/dev/en/explanation/supply-chain.md`.

### Dependencies

Status: moved to `docs/dev/en/reference/dependencies.md`.

### Measures against supply chain attacks

Status: moved to `docs/dev/en/reference/dependencies.md`.

## Security

Status: moved to `docs/dev/en/explanation/security-choices.md`.

### Threats and countermeasures

Status: planned for version 1.

| Input / risk | Example | Countermeasure |
| --- | --- | --- |
| iCal file from the internet | script in event names, endless `RRULE`, millions of events | size limit (5 MB) and event limit; recurrences stored as a `match` or expanded only for a period chosen at import; names always displayed as text |
| Own Typst template | endless loop, file or network access | Typst runs as WASM in a Web Worker with a time limit; it only sees the passed data and the bundled fonts, no files, no network |
| Data in Typst | injecting Typst code via holiday or note names | data is never inserted into Typst source code, but passed as JSON input and read there |
| .ics export | broken lines due to commas, semicolons, line breaks | RFC 5545 escaping of all TEXT values, tested |
| File names when saving | path characters in the contract name | file names reduced to safe characters |
| HTML file from a foreign source | HTML self-copy or "release" by third parties with malicious code | the help warns: HTML only from the official repository or from people you trust; immutable releases with `SHA256SUMS`, GitHub build provenance (`actions/attest-build-provenance`) and GitHub's release attestation; verification instructions in the README |

### Content Security Policy

Status: planned for version 1.

- In the Pro HTML, `script-src` additionally has `'wasm-unsafe-eval'` for WebAssembly.
- In the Pages version `worker-src 'self' blob:` for the service worker.
- The Pages version additionally needs `manifest-src 'self'`: with `default-src 'none'` the web app manifest would otherwise be blocked and the app could not be installed.
- WebAssembly is compiled from embedded bytes (`WebAssembly.instantiate`), never fetched, since `connect-src 'none'` applies inside the worker too.

### Verification

Status: planned for version 1.

- Fuzzing of the parsers (iCal, settings export, template metadata) with fast-check: random and broken inputs may only lead to error messages, never to crashes or wrong data.
- CI test: the end-to-end test of the CSP and network access in `docs/dev/en/reference/security.md` runs in CI (issue 0029 (run the build and the end-to-end tests in CI) is open).

## Build and CI (GitHub Free and local)

Status: moved to `docs/dev/en/reference/build-and-ci.md`.

### Documentation website

Status: planned for version 1.

The user documentation and the developer documentation are published as a website on GitHub Pages (layout under Delivery format, "Pages layout").

- **Tool:** mdBook 0.5.2 from nixpkgs in the dev shell (approved 2026-11-14; no npm package).
- **Three books, de, en and dev:** after the checks, the project's build writes them with generated `book.toml` and `SUMMARY.md` files. User pages come from the help's checked tree, as resolved Markdown. Developer pages come from `docs/dev/en/`, with links to source files rewritten to GitHub links at the release tag.
- **Language link:** each user page gets a link to its twin in the other language as its first line, with `hreflang` set. It needs no JavaScript.
- **Redirects:** `[output.html.redirect]` is generated from the help's alias list of old topic IDs.
- **German interface text:** after `mdbook build`, a Node step replaces mdBook's English strings in the German book with strings from a `docsSite.*` catalog group, about 25 strings plus 5 theme names. The step fails if the mdBook version differs from the pinned one, if a rule matches nowhere, or if text outside `<main>` is identical in the German and English output.
- **Search:** per book. German has no stemming; if that proves too weak, Pagefind over the output is tried first (needs the maintainer's approval).
- **Not published:** `SPEC.md`, `issues/` and the component gallery.
- **Deployment:** together with each release, from one folder, in one deploy (see Workflows, `release`).
- **Test build first:** before the website is planned in detail, a test build confirms the string list, the search script's file name, that the rewrite leaves page content alone, the identity check, the language links under the site URL, the redirects, a German 404 page, German search, that there are no outside requests, and Firefox ESR, Chromium, WebKit and Orca.
- **Fallback:** if the string rewrite proves unreliable, Hugo with an own layout and Pagefind (both need the maintainer's approval). Hugo also becomes the better choice if the site grows beyond help pages.

### Workflows

Status: planned for version 1.

| Workflow | Trigger | Content |
| --- | --- | --- |
| `templates` (planned) | only on changes to templates or the Typst version | compile templates × DE/EN with the pinned Typst version |
| `e2e` (planned) | pull requests with the label `e2e`, before every release, otherwise once a week only if there were commits since the last run | Playwright in Firefox, Chromium, WebKit |
| `release` (planned) | manual (tag) | build; create a draft GitHub Release, attach standard and Pro HTML, `SHA256SUMS` and the SPDX bill of materials, then publish it (immutable release); Pages version (landing page, web app and documentation website, from one folder in one deploy) on GitHub Pages |

### Consideration for upstream sources (caching)

Status: planned for version 1.

- **Playwright browsers:** cached with the Playwright version as key; only WebKit system packages are installed if needed.
- **Typst CLI:** official release binary of a fixed version, checksum checked against a checked-in value, cached with the version as key.
- **No pointless runs:** a path filter for `templates`.
- **Artifacts:** only the build result of `check`, with 3 days retention; releases live in GitHub Releases.

### Workflow security

Status: planned for version 1.

- Only actions from GitHub itself (`actions/upload-artifact`, `actions/attest-build-provenance`, Pages actions), each pinned by **commit SHA**. Tools without an official GitHub action (Typst CLI) are installed with checksum pinning (see caching).
- Only `release` gets `contents: write`, `pages: write`, `id-token: write` and `attestations: write`.

## Project operations and contributing

Status: moved to `docs/dev/en/explanation/hobby-project.md`.

### Hobby project notice

Status: moved to `README.md`.

### Files in the repository

Status: planned for version 1.

| File | Content |
| --- | --- |
| `README.md` | screenshot, download/Pages link, verification of checksums and attestations |

### Repository settings on GitHub

Status: planned for version 1.

| Settings → | Setting | Reason |
| --- | --- | --- |
| Pages | source "GitHub Actions" | deployment by the `release` workflow |
| Environments → `github-pages` | deployments also allowed from tags `v*` | Pages is deployed from the release tag; by default only the default branch may deploy |

### License compliance with REUSE

Status: planned for version 1.

| Component | License (SPDX) | Stated via |
| --- | --- | --- |
| Third-party files (fonts) | original license (fonts e.g. `OFL-1.1`) with the original copyright | `REUSE.toml`, license text in `LICENSES/` |

- Every release additionally contains an SPDX bill of materials (`reuse spdx`) of the repository files.
- REUSE covers the files in the repository. The npm packages bundled into the HTML are collected during the build and listed on the "About / Licenses" page (see License).

### AI tools in the repository

Status: moved to `docs/ai-tooling.md`.

### Releases and updates

Status: planned for version 1.

- The version and the data status of the holiday rules are shown on the "About" page.
- The Pages version updates via the service worker and shows "New version available – reload".
- Older versions reject newer files with a clear message.
- The `release` workflow creates a draft, attaches all files and only then publishes it.

### Maintaining holiday data

Status: planned for version 1.

- No obligation to review annually; the help says openly that data can become outdated and that own day rules or iCal files take precedence.

### Privacy

Status: planned for version 1.

In the help and README: no accounts, no tracking, no network access; all data stays in the browser or in the files you save yourself. The browser keeps the device settings, the revision record and, while a plan has unsaved changes, a recovery copy of it (it can be switched off in the settings). In Chrome and Edge, other HTML files opened from the computer can read them. The Pages version is served by GitHub; GitHub's terms apply to retrieving the page, but planning data doesn't leave the device.

## Stages, risks, decisions

Status: moved to `docs/dev/en/explanation/roadmap.md`.
