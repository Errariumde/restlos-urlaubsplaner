<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# restlos-urlaubsplaner – Specification (single-file HTML)

As of: 2026-11-14

## Goals and scope

Status: moved to `docs/dev/en/explanation/goals-and-scope.md`.

## Delivery format

Status: partly implemented; the downloadable HTML file is built, the GitHub Pages version (the landing page, the app with manifest and service worker, the documentation website and their layout), the help's note on the Firefox download setting, saving through the phone's share menu, the message for a missing browser feature, the help's pointers for Safari and iPhone users and the embedded font are not, planned for version 1; WASM with the Pro HTML, planned for version 2.

| Variant | Size | Role |
| --- | --- | --- |
| Standard HTML for download (`file://`) | target under 2.5 MB | **main path on the computer** |
| Pro HTML for download | measure in feasibility test | version 2 |
| GitHub Pages with web app manifest and service worker | same as standard or Pro | **path for the phone** and quick start without download; usable offline after the first visit; installable as an app in Chrome/Edge on desktop with file association for `.urlaub.json` and `.regeln.json` |

**Pages layout:** a landing page at `/<repo>/` with no service worker; the app at `/<repo>/app/`, with its service worker and manifest scoped there; the documentation at `/<repo>/docs/de/`, `/docs/en/` and `/docs/dev/` (see Build and CI, "Documentation website").

**Supported browsers:** if a feature is missing, the app shows a clear message instead of a broken UI. The `file://` behaviour below was tested on 2026-11-02 in Firefox ESR 153, Firefox 159 and Chromium 147 (Playwright's headless build; Chrome and Edge are assumed to behave the same) unless it says otherwise ([results](feasibility.md)). Safari was not tested. According to its documentation, Safari probably keeps no storage for local files, and iOS probably doesn't run a local HTML file at all. The help therefore points Safari users, and every iPhone user, to the Pages version, and mentions that Safari deletes a website's storage after seven days without a visit. The app still works without storage there.

**Consequences of `file://` for the design**

- No `fetch()` on local files: fonts and WASM are embedded inline.
- Saving: for Firefox, the help explains the setting "Always ask you where to save files": a save dialog then appears in which the original file can be overwritten, instead of collecting copies like "(1)" in the download folder. On the phone via download or the share menu.
- **Where storage is kept:** the GitHub Pages version has its own, stable storage (its own origin), separate from the downloaded file.
- The service worker of the Pages version only loads the app's own files.

## Holiday sources and work week

Status: moved to `docs/dev/en/explanation/holiday-sources.md`.

### Rule types of the core

Status: moved to `docs/dev/en/reference/holiday-rules.md`.

### Work week per country

Status: partly implemented; the changeable week start is not built, planned for version 1.

- The week start in the UI is changeable.

### Region tree and German special cases

Status: moved to `docs/dev/en/reference/new-plan.md`.

### Multiple calendar sources (iCal)

Status: partly implemented; built are the reader of single events and repeats, building the source (`sourceFromIcs`) and the worker requests `icsRead` and `icsAdd` (`docs/dev/en/reference/ical-import.md`, "The source", and `docs/dev/en/reference/architecture.md`, "Worker"), and the Kalenderquellen dialog's list with its row actions: show and hide, rename, colour, order by up and down buttons, and remove, and the iCal import page with its first read, the meaning, the groups by name with their extents and the line of a group whose repeats were expanded to dates for the months, the name, the colour and the skipped events, and its re-reads for the half-day times the device remembers, the months and the time zone (`docs/dev/en/reference/calendar-sources.md`, "iCal import"), and the page for leave from another plan's `.urlaub.json` or calendar file of restlos, with its add and its "Ersetzen" of the source that shows that plan, which reports an older `revision` and an older copy of the current plan in the file (`docs/dev/en/reference/calendar-sources.md`, "Leave from another plan", and `docs/dev/en/reference/calendar-file.md`, "Reading back"), and the export of every source but leave from another plan as `.ics`, with its repeats as series where iCal can express them and dates for chosen months otherwise, read back "Wie exportiert" (`docs/dev/en/reference/calendar-sources.md`, "Export", and `docs/dev/en/reference/calendar-file.md`, "A source's file"); marking the same day with the same name from several sources or the built-in set as a duplicate, the help naming the sources, the preview of differences of "Update source", the update, the editing of entries and changing the type are not built, planned for version 1.

The same day with the same name from several sources or the built-in set is shown once and marked as a duplicate.

**Import:** update and editing are issue 0010 (iCal import and export of calendar sources).

**Update source** imports again. Its preview shows the differences with checkboxes, marks entries the user changed and doesn't preselect those for replacement. For a source from another `.urlaub.json` it reports when the newer file has a different `id` or a lower `revision`, and when that plan itself contains an older copy of the current plan ("plan 2028 contains an older copy of this plan; update it there").

**Editing:** entries can be removed, added (by clicking days) and changed (share, part of the day); a source can change its type and be created without any file.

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

Status: partly implemented; built are the support down to 1/32 day in the engine and the leave bar, the smallest leave unit in the Plan settings dialog, and the shares of an exported source's events (`docs/dev/en/reference/calendar-file.md`, "A source's file"); the rows of the table below and a calendar key and range actions for finer steps are not built, planned for version 1.

The template interface must be built so that planning down to **1/32 day** works everywhere without data migration and without changing the calculation logic. Anyone working on the code must observe this:

| Area | Requirement from version 1 |
| --- | --- |
| Display | the central formatting function for shares shows a decimal number instead of mixed fractions, depending on the setting |
| Templates | The data interface delivers shares as a number and as a fraction string; built-in templates must not contain fixed "half" assumptions. |

What is still missing later is also UI: a calendar key and range actions for finer steps (issue 0048, a calendar key for finer leave steps, and the smallest leave unit in the contract dialog).

### How a day's required work comes about

Status: planned for version 1.

Dismissing a time-off need for one day adds the date to the entry's exceptions.

### Work week with validity

Status: planned for version 1.

The help explains the two common counting methods for part-time ("day off has required work 0, allowance reduced" vs. "required work ½") and that partial entitlements can be rounded according to § 5 BUrlG (Federal Leave Act); the user enters the allowance themselves.

### Date arithmetic

Status: moved to `docs/dev/en/reference/architecture.md`.

## Files: plan file, rule set and settings

Status: partly implemented; built is the device settings export without own color schemes, the rest of this section is not, planned for version 1.

The device settings export also holds the own color schemes.

The plan file is operated like a document in a normal desktop editor: New, Open, Save, Save as, Close. For the next year you create a new plan file based on the old one. Changes to a rule set are pulled in explicitly with "Update rules from rule set". Color schemes live in the device settings.

### Content of the files

Status: moved to `docs/dev/en/reference/file-format.md`.

### File operations (editor behavior)

Status: partly implemented; the rule set commands (also opening a rule set for editing and Save as for a rule set), the double-click of the installed web app and the list of notes and manual changes are not built, planned for version 1.

| Command | Behavior |
| --- | --- |
| **Open** | (installed web app in Chrome/Edge) double-click. That Enter on the Open dialog's button "Choose file…" opens the file picker in the Firefox ESR is check (b) of issue 0067 (manual checks of opening and saving files). A rule set opens for editing: calendar with required work and calendar sources, without plan and allowance. |
| **Save as** | for a rule set: new file name and a new `id` (revision 1), suggestion `ContractName.regeln.json` |
| **Save as rule set** | in a plan file: writes contract, calendar sources (without "Leave from another plan" and "Time off needed"), templates and color scheme as a new `.regeln.json` with a new `id`; the plan is never included |
| **Update rules from rule set** | in a plan file: choose a `.regeln.json`; a preview lists every difference with a checkbox (like the iCal import). Parts copied from this rule set are updated, added or removed; parts added in the plan file itself are kept. The work week is not preselected, because it is often personal (part-time). The plan is never changed. |

- **Notes and manual changes:** a list shows all notes and all manual changes of the required work of the plan, each to jump to or delete, so they can be cleaned up.
- There is no list of recently opened files: browsers don't allow access to file paths.

### What is stored where

Status: partly implemented; the stored language, mode, view, alignment, calendar weeks, single-letter shortcuts, recovery copies switch with its control and half-day times with their export and import, the revision record and the recovery copy are built, the rest of this section is not, planned for version 1.

| Content | Location |
| --- | --- |
| Active color scheme, own color schemes | device settings (IndexedDB) |
| Color schemes in the exported and imported settings | `.einstellungen.json` |

If a plan file or rule set contains a color scheme, the app asks on first opening "Use colors from file?"; on "Yes" the scheme is added to the own color schemes in the device settings and activated. The answer is remembered via the file's `id`.

### Format

Status: planned for version 1.

- "Update rules from rule set" uses `origin` to tell copied parts from parts added in the plan file.
- Files too old for this version are refused with the way out ("open it once with restlos 1.x and save it").

### Sharing and validation

Status: partly implemented; the contract data rule for PDF is not built, planned for version 1; the HTML self-copy, planned for version 3.

- **HTML self-copy** (version 3, after feasibility test): a copy of the app with an embedded rule set and without personal settings; opens directly in "New → From rule set".
- **No contract data in .ics**, apart from what its spans show of a charged day's work (`docs/dev/en/reference/calendar-file.md`, "Contract data", which defines the term). In the PDF only on explicit request, and only the contract part without plan and notes.

## Operation (UI/UX)

Status: moved to `docs/dev/en/explanation/ui-principles.md`.

### View 1: Month tiles

Status: moved to `docs/dev/en/reference/calendar-views.md`.

### View 2: Month columns

Status: moved to `docs/dev/en/reference/print.md`.

### Day cell: what is shown how

Status: planned for version 1.

**Lanes:** the sources list shows each source's colour and line style.

### Screen sizes

Status: moved to `docs/dev/en/reference/screen-sizes.md`.

### First start

Status: partly implemented; a rule set that leaves out the local rules and the rule sets that come with restlos offered as templates are not built, planned for version 1; the start with "New → From rule set" from an HTML self-copy, planned for version 3.

1. If the HTML already contains a rule set (HTML self-copy, version 3), it starts directly with "New → From rule set".

A rule set that leaves out the local rules asks for them. When the rule sets that come with restlos are offered as templates, each one shows its basis (agreement or law with the paragraph), the version, the date it was checked and the warning that users must check it against their own contract and that there is no guarantee.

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

Status: partly implemented; the schemes besides "Standard", user schemes, their editor and a print palette for each scheme are not built, planned for version 1.

- **Color scheme:** built in besides "Standard" (`docs/dev/en/reference/colors.md`, "Colour schemes"): "High contrast", "Color vision deficiency" (Okabe-Ito); not changeable, only duplicable.
- **User schemes** are written with `style.setProperty()`, one value per role for both modes (`docs/dev/en/reference/colors.md`, "Mode").
- **Editor in version 1:** choose a color per role and mode, preview on a sample month. Contrast check with warning only in version 3.
- **Print/PDF** uses its own light print palette per scheme. The browser print of "Standard" takes its light values and the paper tokens (`docs/dev/en/reference/print.md`, "Paper").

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
| ? | help |

New is only available in the menu, like Save as and Close.

### Controls, icons and fonts

Status: planned for version 1.

- **File commands:** the "File" menu also holds New, like Save as and Close.

| Need | Solution |
| --- | --- |
| Icons | license notice on the license page |
| Color picking | `<input type="color">` |
| Order of calendar sources | up/down buttons instead of dragging (reliable by touch and keyboard) |
| Font for print/PDF | one embedded OFL font, only for Typst or the print view |

## Output: .ics and PDF

Status: moved to `docs/dev/en/explanation/pdf-with-typst.md`.

### .ics export (RFC 5545)

Status: partly implemented; built are the export of a plan's leave with its dialog, reading that file back as leave from another plan, and the export of calendar sources with its own machine-readable fields and the `UID`s of their events (`docs/dev/en/reference/calendar-file.md`, and `docs/dev/en/reference/calendar-sources.md`, "Export"); the help is not built, planned for version 1.

- The help says openly: import is not synchronization; deleted days must be removed from the calendar by hand, and some programs create duplicates on re-import. From documentation (not tested): Thunderbird refuses an event whose `UID` already exists and stops the import there; Nextcloud's web import refuses existing `UID`s; Google probably updates by `UID` but keeps deleted days; classic Outlook duplicates; Apple doesn't update. The workflow that works everywhere: a separate calendar for restlos, which is deleted and created again before importing a new export. The help doesn't recommend just emptying the calendar, because deleted events may still block their `UID`s (Nextcloud's trash bin; untested). The workflows themselves are issue 0010's.

### PDF: variants

Status: partly implemented; the browser print, the `.typ` export with its download in the print dialog and the built-in templates (`docs/dev/en/reference/typst-export.md`, "The templates") are built and moved, Typst WASM in the page (the Pro HTML) and its feasibility test are not, planned for version 2.

| Variant | Size | Role |
| --- | --- | --- |
| Typst WASM in the page ([typst.ts](https://myriad-dreamin.github.io/typst.ts/cookery/guide/all-in-one.html)) | measure in feasibility test | Pro HTML |

**Pro HTML feasibility test** (before version 2): pass WASM and fonts as bytes instead of loading them from the network; WASM gzip-compressed in a non-executed `<script type="application/octet-stream">`, unpacked with `DecompressionStream` on the first export; measure size and load time from `file://` in Firefox and Chromium. The browser has no system fonts, so fonts are bundled (with the OFL license text). `@preview` packages are not available offline.

### Own templates: workflow and help

Status: partly implemented; items 1, 2, 4, 5 and 6 are built and moved to `docs/dev/en/reference/typst-export.md`, "The library" and "Own templates", except the compile of a loaded template in the Pro HTML of item 5, which is planned for version 2; the help page and the data interface reference of item 3 in it are not built, planned for version 1.

Own templates are created outside the app. The help page "Create your own PDF template" (offline, bilingual) provides everything needed:

3. **Data interface**: reference of all fields (period, days with required work, selection, sources with colors, holiday names in the current language, stretches, totals, print colors, language, translations), generated from the schema at build time.
4. **Helper functions** in the bundled library: built as `rl-t(data, key, ..args)` for translations, with dates and amounts as texts in the data's language; moved to `docs/dev/en/reference/typst-export.md`, "The library".
5. **Load a finished template** in the Pro HTML: it is compiled once with example data; errors appear with line numbers.

## Architecture, technology and tests

Status: partly implemented; the outputs `.ics`, print CSS, `.typ` and the plan file's JSON are built, the About / Licenses page, help and a font in the size budget, the test of the iCal import with real exported files and the other planned parts of the test strategy are not, planned for version 1; the Pro HTML with its PDF made in the page, planned for version 2; the HTML copy, planned for version 3.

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

**Size budget:** standard HTML under 2.5 MB, measured uncompressed, including help, templates and one font. The Pro HTML is a second build target from the same sources plus Typst WASM; its size is measured in the feasibility test.

**Licenses in the build:** third-party licenses and NOTICE files are collected automatically and embedded as the "About / Licenses" page with a link to the source repository. The "About / Licenses" page names the source repository (the minified HTML is the executable form), contains the NOTICE and license texts of all components and says where to get the source code of MPL-2.0 components (ical.js).

**Test strategy** (engine first, like a DUT against reference models)

| Level | What | Tool |
| --- | --- | --- |
| Plans | sources "Leave from another plan" (.ics) are displayed and never count | Vitest |
| Date arithmetic | daylight saving time changes | Vitest |
| iCal | real example files (Google, Outlook, Thunderbird) | Vitest + ical.js |
| Files | migration | Vitest + fast-check |
| Colors | contrast of the schemes | small check scripts |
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

Status: partly implemented; the rows for iCal files, the .ics export, data in Typst and own templates in the `.typ` export moved to `docs/dev/en/reference/security.md`; the row for an HTML file from a foreign source is not built, planned for version 1; the row for own Typst templates, which is about running them in the Pro HTML's sandbox, planned for version 2.

| Input / risk | Example | Countermeasure |
| --- | --- | --- |
| Own Typst template | endless loop, file or network access | Typst runs as WASM in a Web Worker with a time limit; it only sees the passed data and the bundled fonts, no files, no network |
| HTML file from a foreign source | HTML self-copy or "release" by third parties with malicious code | the help warns: HTML only from the official repository or from people you trust; immutable releases with `SHA256SUMS`, GitHub build provenance (`actions/attest-build-provenance`) and GitHub's release attestation; verification instructions in the README |

### Content Security Policy

Status: planned for version 1.

- In the Pro HTML, `script-src` additionally has `'wasm-unsafe-eval'` for WebAssembly.
- In the Pages version `worker-src 'self' blob:` for the service worker.
- The Pages version additionally needs `manifest-src 'self'`: with `default-src 'none'` the web app manifest would otherwise be blocked and the app could not be installed.
- WebAssembly is compiled from embedded bytes (`WebAssembly.instantiate`), never fetched, since `connect-src 'none'` applies inside the worker too.

### Verification

Status: planned for version 1.

- Fuzzing of the parsers (iCal, template metadata) with fast-check: random and broken inputs may only lead to error messages, never to crashes or wrong data.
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
| `e2e` (planned) | pull requests with the label `e2e`, before every release, otherwise once a week only if there were commits since the last run | Playwright in Firefox, Chromium, WebKit |
| `release` (planned) | manual (tag) | build; create a draft GitHub Release, attach standard and Pro HTML, `SHA256SUMS` and the SPDX bill of materials, then publish it (immutable release); Pages version (landing page, web app and documentation website, from one folder in one deploy) on GitHub Pages |

### Consideration for upstream sources (caching)

Status: planned for version 1.

- **Playwright browsers:** cached with the Playwright version as key; only WebKit system packages are installed if needed.
- **Artifacts:** only the build result of `check`, with 3 days retention; releases live in GitHub Releases.

### Workflow security

Status: planned for version 1.

- Only actions from GitHub itself (`actions/upload-artifact`, `actions/attest-build-provenance`, Pages actions), each pinned by **commit SHA**. Tools without an official GitHub action are installed with checksum pinning (see caching).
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

In the help and README: no accounts, no tracking, no network access; all data stays in the browser or in the files you save yourself. The browser keeps the device settings, the revision record and, while a plan has unsaved changes and after it was saved by download, a recovery copy of it (the copies can be switched off in the settings). In Chrome and Edge, other HTML files opened from the computer can read them. The Pages version is served by GitHub; GitHub's terms apply to retrieving the page, but planning data doesn't leave the device.

## Stages, risks, decisions

Status: moved to `docs/dev/en/explanation/roadmap.md`.
