---
status: in-progress
priority: 2
area: docs
branch: wp-help
created: 2026-11-15
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Move the spec into the docs

## Problem

`docs/SPEC.md` still holds built behaviour, rationale and project status, and code, tests and docs cite it. It should hold only planned work: built behaviour belongs in reference pages under `docs/dev/en/reference/`, rationale in explanation pages under `docs/dev/en/explanation/`, procedures in how-tos under `docs/dev/en/howto/`, and what users read in the help under `docs/user/<language>/`. When the spec holds no planned work, it is deleted.

## Context

The authority rule in `AGENTS.md` (the "Authority" bullet under "Project"): reference pages are authoritative; `docs/SPEC.md` is being emptied; a section whose status line says "implemented" is authoritative until it moves; docs and code never cite the spec. Every `##` and `###` section of the spec has a status line directly under its heading, and `npm run check` enforces it. A section whose text has fully moved keeps its heading and one line, ``Status: moved to `<path>`.``, with the repository path of the page it moved to.

This issue is the single list that gives every spec section its destination and the phase that moves it.

## Acceptance criteria

- Every row of the table below is done.
- Stage 2 of the citation rule is on: no mention of `SPEC.md` anywhere except `issues/`, `docs/superpowers/`, the spec itself, the checks of the spec with their tests, the one rule in `AGENTS.md` and the one line of move steps in `docs/dev/en/howto/docs.md`.
- The indirect mentions listed under Notes are reworded to cite the page their text moved to.

## Notes

### Phases

Each phase is one or more small branches, with `npm run check` passing after every commit. Phase 1 set up the guard rails: the status lines, the style page, the how-tos, the reference and citation checks, and this issue.

- **Phase 2, move what is already reference.** First the two spec sections the how-to allowlist of the citation check depends on, "Dependencies and supply chain" and "Holiday sources and work week". Then:
  - move the three format references unchanged into `docs/dev/en/reference/`, as `docs/dev/en/reference/file-format.md`, `docs/dev/en/reference/day-rules-format.md` and `docs/dev/en/reference/holiday-data-format.md`;
  - move the "Adding a country" section of `docs/dev/en/reference/holiday-data-format.md` into the holiday-data how-to, `docs/dev/en/howto/holiday-data.md`;
  - cut the text of the spec's "Format" and "Sharing and validation" that the file format reference already says;
  - move the glossary to its own reference page (`docs/dev/en/reference/glossary.md`, done) and re-point `AGENTS.md` to it in the same commit;
  - keep one canonical copy each of the hobby project notice (`README.md`, done), the release checklist (`docs/dev/en/howto/release.md`, done) and the holiday-data procedure (`docs/dev/en/howto/holiday-data.md`, done);
  - remove the allowlist entries of the citation check for those two sections.
- **Phase 3, explanation and status.**
  - The "Recommendation:" paragraphs become plain statements plus explanation pages; rejected alternatives move to explanation.
  - No decision records beyond 0001 (documentation model): the licences need no recorded reasons, and the other choices have explanation pages.
  - Fold in issue 0038 (keep what matters from the AI design documents).
  - Versions, risks and "still to check" items go into issues or a short roadmap page.
- **Phase 4, built UI behaviour.**
  - Calendar interaction, Day cell, Screen sizes, Problems, Allowance display and Accessibility move into reference pages.
  - The bold labels "Detail view", "Leave bar" and "Range rules" become headings.
  - Each move is one commit with the unchanged text and every citation update, then one commit that rewrites the moved text.
  - Then stage 2 of the citation rule goes on.
- **Phase 5, help foundation:** when the help is scheduled. Help content goes to `docs/user/<language>/`.
- **Phase 6, website:** with the first GitHub Pages release.
- **Ongoing:** a feature commit that builds a planned part moves it into reference in the same commit and rewrites its citations.

### The citation rule

- **Stage 1 (on from phase 1 to the end of phase 4, replaced by stage 2):** no mention of `SPEC.md` in `docs/user/`, `docs/dev/` and `.claude/skills/`, except the files on the check's allowlist.
- **Stage 2 (on since the end of phase 4):** no mention of `SPEC.md` anywhere, by path or by the word `SPEC` (`checkSpecCitations`, `scripts/citation-rules.ts`). Exempt (`SPEC_CITATION_EXEMPT`): `issues/`, where open issues may cite the section they implement and done issues are history; `docs/superpowers/`, which is outside the repository by rule; `docs/SPEC.md` itself; and the checks of the spec with their tests, which name the file they check. The allowlist (`SPEC_CITATION_ALLOWLIST`) allows one citing line per file, and a second one fails: the authority rule in `AGENTS.md` and the move steps in `docs/dev/en/howto/docs.md`, both removed when `docs/SPEC.md` is deleted. Besides the code comments that cited moved sections, these lines were rewritten before it went on:
  - `README.md` L12 and L41: point to the developer documentation in `docs/dev/en/` and the roadmap;
  - `AGENTS.md` L40: "feasibility tests (`docs/feasibility.md`)";
  - `CONTRIBUTING.md` L26: "including `docs/SPEC.md`" cut;
  - `docs/ai-tooling.md` L16: the spec's row in the table of instruction files cut;
  - `docs/feasibility.md` L8: names the reference and explanation pages that build on the results.

### Doing a row early

A feature branch may do a row before its phase. The steps of a move are in `docs/dev/en/howto/docs.md`: one commit moves the unchanged text, updates every citation and ticks the row by changing `[ ]` to `[x]`, so `npm run check` passes after it; a second commit rewrites the moved text. A row is done when its built parts have moved and their citations point to the new page; planned parts that stay as tracking don't keep a row open.

### Destinations

- A path followed by ` (new)` is a page that doesn't exist yet. Several sections may share a page.
- "stays as tracking": planned work, which stays in the spec until a feature commit builds it and moves it.
- A partly built row names the page for its built part and its phase; its planned parts stay as tracking.
- "help": text users read, written into `docs/user/<language>/` in phase 5. Help text about features that are still planned stays as tracking until they are built.
- A `##` row covers only its own intro text; its subsections have rows of their own.
- "counting-model", "architecture", "security" and "build-and-ci" appear as both a reference and an explanation page, so each explanation page gets another name when its row moves: `counting-choices.md` for the counting model, `architecture-choices.md` for the architecture, `security-choices.md` for security, `build-and-ci-choices.md` for build and CI.

### Sections

| Section | Status | Destination | Phase |
| --- | --- | --- | --- |
| [x] Goals and scope | not a requirement | `docs/dev/en/explanation/goals-and-scope.md` (new) | 3 |
| [x] Delivery format | partly implemented | the browsers and the built part of the first `file://` bullet: `docs/dev/en/reference/browsers-and-file-urls.md`, phase 2; the recommendation and "No desktop wrapper": `docs/dev/en/explanation/delivery-format.md`, phase 2; the bullet on network access: `docs/dev/en/reference/security.md`, phase 2; "The user's files only come in via the file picker or drag and drop": `docs/dev/en/reference/browsers-and-file-urls.md`, "Opened from disk", moved with the open commands; the saving bullet's File System Access and download parts: `docs/dev/en/reference/browsers-and-file-urls.md`, "Opened from disk", moved with Save; the IndexedDB bullet: `docs/dev/en/explanation/delivery-format.md` and `docs/dev/en/reference/architecture.md`, "Browser storage", and where the downloaded file's storage is kept: `docs/dev/en/reference/files.md`, moved with the settings store; that the storage is a cache and what is read back is checked: `docs/dev/en/reference/files.md`, "What is stored where", and `docs/dev/en/reference/security.md`, "Stored records", moved with the recovery copies; the Firefox help note of the saving bullet: the help's how-to `docs/user/en/howto/firefox-saving.md`, with the download note's "Mehr dazu" in `docs/dev/en/reference/file-operations.md`, phase 5, moved; the Pages version, its layout, its storage and its service worker, the rest of the saving bullet (the share menu), the message for a missing feature, the help's pointers for Safari and iPhone users and the embedded fonts and WASM stay as tracking | 2, 5 |
| [x] Holiday sources and work week | not a requirement | the recommendation: `docs/dev/en/explanation/holiday-sources.md` | 2 |
| [x] Rule types of the core | implemented | `docs/dev/en/reference/holiday-rules.md` | 2 |
| [x] Work week per country | partly implemented | `docs/dev/en/reference/holiday-rules.md`, phase 2; the first bullet (the contract takes over the standard work week as a suggestion, changeable in the UI): `docs/dev/en/reference/new-plan.md`, moved with New; the week start stays as tracking | 2 |
| [x] Region tree and German special cases | implemented | `docs/dev/en/reference/holiday-rules.md`, phase 2; the local rules after the state: `docs/dev/en/reference/new-plan.md`, moved with New | 2 |
| [x] Multiple calendar sources (iCal) | partly implemented | cut where `docs/dev/en/reference/file-format.md` or the spec's "Day cell: what is shown how" says it already; the rest to `docs/dev/en/reference/file-format.md` and `docs/dev/en/reference/holiday-rules.md`; planned parts stay as tracking | 2 |
| [x] Reference models for tests | implemented | `docs/dev/en/reference/test-strategy.md` | 2 |
| [x] Counting model (weights) | not a requirement | the recommendation: `docs/dev/en/explanation/counting-choices.md` | 2 |
| [x] The one formula | implemented | `docs/dev/en/reference/counting-model.md` | 2 |
| [x] Finer granularity: prepared, offered only in the leave bar | partly implemented | `docs/dev/en/reference/counting-model.md`; planned parts stay as tracking | 2 |
| [x] How a day's required work comes about | partly implemented | `docs/dev/en/reference/counting-model.md`, with the sentence on dismissing a time-off need for one day under "Required work" | 2 |
| [x] Work week with validity | partly implemented | `docs/dev/en/reference/counting-model.md`, phase 2; the text on part-time counting and § 5 BUrlG: the help's explanation `docs/user/en/explanation/part-time-counting.md`, phase 5, moved; nothing planned is left | 2, 5 |
| [x] Date arithmetic | implemented | `docs/dev/en/reference/architecture.md` | 2 |
| [x] Files: plan file, rule set and settings | partly implemented | the use of each file and what is stored where: `docs/dev/en/reference/files.md`; the recommendation: `docs/dev/en/explanation/file-kinds.md`; the paragraph on New, Open, Save, Save as, Close, the next period and "Update rules from rule set": `docs/dev/en/reference/file-operations.md`, "New", "Open", "Save", "Save as" and "Close", and `docs/dev/en/reference/rule-sets.md`, "The update"; the own color schemes in the device settings export, the planned part, stay as tracking | 2 |
| [x] Content of the files | partly implemented | `docs/dev/en/reference/file-format.md`; the own templates, the last planned part, moved there with their export one by one in `docs/dev/en/reference/typst-export.md`, "Own templates" | 2 |
| [x] File operations (editor behavior) | partly implemented | opening the bundled example: `docs/dev/en/reference/start-screen.md`; the built part of Open (the file picker, the drop, the Ctrl+O dialog, a plan file opens for planning) and the bullet on one file per tab: `docs/dev/en/reference/file-operations.md`, "Open"; the Save row and the plan file part of the Save as row: `docs/dev/en/reference/file-operations.md`, "Save" and "Save as"; the Close row and the Open and Close part of the unsaved bullet ("Open and Close ask 'Save / Don't save / Cancel'"): `docs/dev/en/reference/file-operations.md`, "Close" and "Unsaved changes"; the title and the tab closing part of the unsaved bullet (the title shows `• filename`; the browser's generic warning dialog when the tab is closed): `docs/dev/en/reference/file-operations.md`, "Unsaved state"; the Empty part of the New row and the New part of the unsaved bullet ("New asks 'Save / Don't save / Cancel'"): `docs/dev/en/reference/file-operations.md`, "New"; the From rule set part of the New row: `docs/dev/en/reference/file-operations.md`, "New"; the Based on the current file part of the New row: `docs/dev/en/reference/file-operations.md`, "New"; the bullet on the revision warning: `docs/dev/en/reference/file-operations.md`, "Revision notes", and `docs/dev/en/reference/files.md`, "Revision record"; the writing and deleting of Restore with the lock and the tab closing part of the unsaved bullet: `docs/dev/en/reference/file-operations.md`, "Recovery copies"; the rest of the Restore bullet: `docs/dev/en/reference/start-screen.md`, "Recovery copies", and `docs/dev/en/reference/file-operations.md`, "Restoring a copy" and "The page for a copy"; the Save as rule set and Update rules from rule set rows: `docs/dev/en/reference/rule-sets.md`, "Save as rule set" and "The update", with their dialogs; the Open row's rule set opened for editing: `docs/dev/en/reference/file-operations.md`, "Editing a rule set", and `docs/dev/en/reference/rule-sets.md`, "The rule set on screen"; the Save as row for a rule set: `docs/dev/en/reference/file-operations.md`, "Save as", and `docs/dev/en/reference/rule-sets.md`, "The rule set on screen"; the bullet on notes and manual changes: `docs/dev/en/reference/notes-and-changes.md`; planned parts (the double-click of the installed web app, the Firefox ESR check of Enter on "Choose file…") stay as tracking | 4 |
| [x] What is stored where | partly implemented | `docs/dev/en/reference/files.md`, with the built device settings, the active colour scheme among them, the revision record and the recovery copy; planned parts (the own colour schemes) stay as tracking | 2 |
| [x] Format | implemented | cut where the file format reference says it already, the rest to `docs/dev/en/reference/file-format.md`; the bullet on `origin` for Update rules from rule set: `docs/dev/en/reference/file-format.md`, "Rule sets", and `docs/dev/en/reference/rule-sets.md`, "The difference"; the bullet on files too old: `docs/dev/en/reference/file-format.md`, "Kinds and versions" | 2 |
| [x] Sharing and validation | partly implemented | cut where the file format reference says it already (done); what remains, the worker and the handover to the page: `docs/dev/en/reference/architecture.md`, phase 2; the opening steps of Loading, Refused at once and Refused with a list, the revision warning and the restore offer of Loading: `docs/dev/en/reference/file-operations.md`; planned parts stay as tracking | 2 |
| [x] Operation (UI/UX) | not a requirement | the recommendation: `docs/dev/en/explanation/ui-principles.md` (new) | 3 |
| [x] View 1: Month tiles | implemented | `docs/dev/en/reference/calendar-views.md` | 4 |
| [x] View 2: Month columns | implemented | `docs/dev/en/reference/calendar-views.md`, with "Align by weekday" and calendar weeks; the browser print's switches and the Typst templates' switches: `docs/dev/en/reference/print.md` | 4 |
| [x] Day cell: what is shown how | partly implemented | `docs/dev/en/reference/day-cell.md`; planned parts stay as tracking | 4 |
| [x] Screen sizes | implemented | `docs/dev/en/reference/screen-sizes.md` | 4 |
| [x] First start | partly implemented | `docs/dev/en/reference/start-screen.md`, phase 4; New on the start screen and steps 2 to 6: `docs/dev/en/reference/new-plan.md`, moved with New; the From rule set sentence on the skipped steps and the preset work week: `docs/dev/en/reference/new-plan.md`, "From rule set"; the rule set that leaves out the local rules: already `docs/dev/en/reference/new-plan.md`, "Place from a rule set"; the rule sets that come with restlos offered as templates: `docs/dev/en/reference/new-plan.md`, "Rule sets from restlos"; the start from an HTML self-copy stays as tracking | 4 |
| [x] Calendar interaction | partly implemented | `docs/dev/en/reference/calendar-interaction.md`, with "Range rules" as a heading; "Detail view" and "Leave bar" as headings of `docs/dev/en/reference/day-detail.md`; the Mouse bullet (the detail with the note and the change of required work): `docs/dev/en/reference/day-detail.md`, "Note and required work by hand"; planned parts stay as tracking | 4 |
| [x] Allowance display | partly implemented | `docs/dev/en/reference/allowance-display.md`; planned parts stay as tracking | 4 |
| [x] Problems | partly implemented | `docs/dev/en/reference/problems.md`, with the sentence on dismissing a time-off need for one day under "Allowance panel" | 4 |
| [x] Colors, light and dark mode | partly implemented | `docs/dev/en/reference/colors.md`; the browser print's palette: `docs/dev/en/reference/print.md`; the built-in schemes "High contrast" and "Colorblind-friendly": `docs/dev/en/reference/colors.md`, "Colour schemes", with their print palette and the `.typ` export's independence of the scheme in `docs/dev/en/reference/print.md`, "Paper", and the reasons in `docs/dev/en/explanation/colour-choices.md`, moved; duplicating a built-in scheme, user schemes and their editor stay as tracking (issue 0144, own colour schemes and their editor) | 4 |
| [x] Multilingual support (from the start) | partly implemented | the glossary: `docs/dev/en/reference/glossary.md`, phase 2, moved; the rest: `docs/dev/en/reference/multilingual-support.md`, phase 4; the bilingual help and PDF templates, the sorted lists and the decimal separator: `docs/dev/en/reference/multilingual-support.md`, "Help and PDF templates" and "Formatting", phase 5, moved; nothing planned is left | 2, 4, 5 |
| [x] Accessibility | partly implemented | `docs/dev/en/reference/accessibility.md`; the screen reader check: `docs/dev/en/reference/test-strategy.md`; the contrast of the built-in schemes: `docs/dev/en/reference/accessibility.md`, "Contrast approach", moved with the built-in colour schemes | 4 |
| [x] Built-in help | partly implemented | the calendar's keys, V, W and K: `docs/dev/en/reference/keyboard-shortcuts.md`, phase 4, moved; "View example": `docs/dev/en/reference/start-screen.md`, phase 4, moved; the chapters: the help's topics, mapped to the subjects in `docs/dev/en/reference/help.md`, "Topics", phase 5, moved, except installing the web app with file association and About/Licenses; the chapter Colors: the help topic `colors`, mapped in `docs/dev/en/reference/help.md`, "Topics", moved with the built-in colour schemes; the chapter About/Licenses: built as the help dialog's About page, `docs/dev/en/reference/about.md`, "The page", and `docs/dev/en/reference/help.md`, "The dialog", moved; the Ctrl+O row: `docs/dev/en/reference/keyboard-shortcuts.md`, "File", moved; the file drop: `docs/dev/en/reference/file-operations.md`, "Drop", moved; the Open part of "Save and Open stay visible as buttons": `docs/dev/en/reference/controls.md`, "Open button", moved; the Ctrl+S row and the menu-only sentence with "Save stays visible as a button": `docs/dev/en/reference/keyboard-shortcuts.md`, "File", moved with the save commands; "View example: Save as own file": `docs/dev/en/reference/start-screen.md`, moved with the save commands; Close: `docs/dev/en/reference/keyboard-shortcuts.md`, "File", the "Without a key" bullet, and the reason in `docs/dev/en/explanation/ui-principles.md`, moved; the parser and converter sentences of "Build" and the syntax `{ui:catalog.key}` and `{#id}`: `docs/dev/en/reference/help.md`, phase 5, moved with the help converter; the sync file of "Sources" and "Topic IDs": `docs/dev/en/reference/help.md`, phase 5, moved with the help checks; the data block and size sentences of "Build": `docs/dev/en/reference/help.md`, "Build and data", phase 5, moved with the help data blocks; the `HelpTopic.svelte` sentence of "Build" and "Help syntax": `docs/dev/en/reference/help.md`, "Rendering", phase 5, moved with the renderer; "Help dialog" but its "?": `docs/dev/en/reference/help.md`, "The dialog", phase 5, moved with the help dialog; the `?` row and "in menus next to the entries": `docs/dev/en/reference/keyboard-shortcuts.md`, "Help", phase 5, moved with the key `?`; the overview of the keys in the help: `docs/dev/en/reference/keyboard-shortcuts.md`, "In the help", phase 5, moved with the topic `keyboard-shortcuts`; the rest of the sources and of the build: `docs/dev/en/reference/help.md`, "Sources", "Links" and "Errors", and the reason for the link allowlist in `docs/dev/en/explanation/help-choices.md`, phase 5, moved; the "?" on every dialog: `docs/dev/en/reference/help.md`, "Entry points", moved; New only in the menu: `docs/dev/en/reference/keyboard-shortcuts.md`, "File", the "Without a key" bullet, moved; planned parts (the chapter on installing the web app with file association) stay as tracking | 4, 5 |
| [x] Controls, icons and fonts | partly implemented | `docs/dev/en/reference/controls.md`; the Open part of the File commands ("Open … is a visible button"): `docs/dev/en/reference/controls.md`, "Open button", moved; the rest of the File commands bullet (the Save button, the "File" menu, no menubar, the phone's merged menu): `docs/dev/en/reference/controls.md`, "File menu", moved with the save commands; Close in the File menu: `docs/dev/en/reference/controls.md`, "File menu", moved; New in the File menu: `docs/dev/en/reference/controls.md`, "File menu", moved; the order of calendar sources with up and down buttons: `docs/dev/en/reference/calendar-sources.md`, moved; the icons' licence notice: `docs/dev/en/reference/controls.md`, "Icons", moved; planned parts (the colour picker) stay as tracking; the font row's built parts: `docs/dev/en/reference/controls.md`, "Fonts", and `docs/dev/en/reference/typst-export.md`, "Typst version", its "Fonts" bullet; the embedded font left version 1 for issue 0124 (version 2: an embedded font for the print view) and issue 0125 (version 2: fonts users give to Typst) | 4 |
| [x] Output: .ics and PDF | not a requirement | the recommendation: `docs/dev/en/explanation/pdf-with-typst.md` (new) | 3 |
| [x] .ics export (RFC 5545) | partly implemented | the events, the text of the file, its times, its `UID`s, its text safety and the export dialog: `docs/dev/en/reference/calendar-file.md`, written with the code; the security row: `docs/dev/en/reference/security.md`; the calendar sources' files and reading back: `docs/dev/en/reference/calendar-file.md`, written with the code; the help: the help's how-to `docs/user/en/howto/calendar-apps.md` and `docs/dev/en/reference/calendar-file.md`, "Calendar apps", phase 5, moved; nothing planned is left | 5 |
| [x] PDF: variants | partly implemented | the rejected alternatives: `docs/dev/en/explanation/pdf-with-typst.md` (new); the browser print row: `docs/dev/en/reference/print.md`, "Printing"; the Typst version, the `.typ` export row and the built-in templates: `docs/dev/en/reference/typst-export.md`; the Pro HTML row and its feasibility test stay as tracking | 3 |
| [x] Own templates: workflow and help | partly implemented | item 4, the helper functions: `docs/dev/en/reference/typst-export.md`, "The library"; items 1, 2, 5 and 6, the starter, working locally, loading a template and the built-in templates as a start: `docs/dev/en/reference/typst-export.md`, "Own templates"; the help page and item 3: the help pages `docs/user/en/howto/typst-templates.md` and `docs/user/en/reference/typst-data.md`, with `docs/dev/en/reference/typst-data.md` and the placeholder `{typst:fields}` in `docs/dev/en/reference/help.md`, "Placeholders", phase 5, moved; the Pro HTML's compile of item 5 stays as tracking | 3, 5 |
| [x] Architecture, technology and tests | partly implemented | the engine, the worker, the single-file build and the size budget: `docs/dev/en/reference/architecture.md`, phase 2; the test strategy: `docs/dev/en/reference/test-strategy.md`, phase 2, with the row "PDF/Typst" once built and the rows "Colors" and "Components, accessibility, keyboard" moved with the built-in colour schemes; the recommendation: `docs/dev/en/explanation/architecture-choices.md`, phase 2; the paragraph "Licenses in the build": `docs/dev/en/reference/about.md`, "The page", moved; the open feasibility tests: issues or the roadmap page, phase 3; planned parts stay as tracking | 2, 3 |
| [x] Dependencies and supply chain | not a requirement | the recommendation: `docs/dev/en/explanation/supply-chain.md` | 2 |
| [x] Dependencies | partly implemented | the whole table to `docs/dev/en/reference/dependencies.md`: it is the list of approved packages, and an approval applies today also for a package that isn't installed yet (ical.js, markdown-it, mdBook, typst.ts); the page marks which packages are installed. The same commit re-points `AGENTS.md` L58 ("only packages listed in the spec") to that page | 2 |
| [x] Measures against supply chain attacks | implemented | `docs/dev/en/reference/dependencies.md` | 2 |
| [x] Security | partly implemented | the intro facts (files from outside are untrusted, no network access): `docs/dev/en/reference/security.md`; the recommendation: `docs/dev/en/explanation/security-choices.md`, phase 2; its planned parts are tracked in the subsections | 2 |
| [x] Threats and countermeasures | partly implemented | `docs/dev/en/reference/security.md`; planned parts stay as tracking | 2 |
| [x] Content Security Policy | partly implemented | `docs/dev/en/reference/security.md`; planned parts stay as tracking | 2 |
| [x] Verification | partly implemented | `docs/dev/en/reference/security.md`; planned parts stay as tracking | 2 |
| [x] Build and CI (GitHub Free and local) | implemented | the local setup and its commands: `docs/dev/en/reference/build-and-ci.md`, phase 2; the recommendation: `docs/dev/en/explanation/build-and-ci-choices.md`, phase 2 | 2 |
| [ ] Documentation website | planned | stays as tracking; `docs/dev/en/reference/documentation-website.md` (new) once it is built | 6 |
| [x] Workflows | partly implemented | `docs/dev/en/reference/build-and-ci.md`, with the NixOS release check and the job `templates`, which `check` replaced; planned parts stay as tracking | 2 |
| [x] Consideration for upstream sources (caching) | partly implemented | `docs/dev/en/reference/build-and-ci.md`, with Typst from the CI shell instead of a release binary and its path filter; planned parts stay as tracking | 2 |
| [x] Workflow security | partly implemented | `docs/dev/en/reference/build-and-ci.md`; planned parts stay as tracking | 2 |
| [x] Project operations and contributing | not a requirement | the recommendation: `docs/dev/en/explanation/hobby-project.md` | 2 |
| [x] Hobby project notice | not a requirement | `README.md`, the canonical copy | 2 |
| [x] Files in the repository | partly implemented | `docs/dev/en/reference/repository-files.md`; planned parts stay as tracking | 2 |
| [x] Repository settings on GitHub | not a requirement | `docs/dev/en/reference/github-settings.md`; the rows "Pages" and "Environments → `github-pages`" stay as tracking until the `release` workflow is built | 2 |
| [x] License compliance with REUSE | partly implemented | `docs/dev/en/reference/licensing.md`; the bullet on the npm packages bundled into the HTML: `docs/dev/en/reference/licensing.md`, "In the built HTML", moved; planned parts stay as tracking | 2 |
| [x] AI tools in the repository | implemented | `docs/ai-tooling.md`, cut where it says it already | 2 |
| [x] Releases and updates | partly implemented | the release checklist: `docs/dev/en/howto/release.md`, the canonical copy, which gained the four steps only the spec's checklist had: the size budget, checking the data status of the holiday rules, and the `.typ` export and the Pages version on a phone, both marked as planned for version 1; the version and update rules: `docs/dev/en/reference/releases.md`; the version and the data status on the About page: `docs/dev/en/reference/releases.md`, "Versions", moved; planned parts stay as tracking | 2 |
| [x] Maintaining holiday data | partly implemented | `docs/dev/en/howto/holiday-data.md`, the canonical copy, phase 2; the notice that data can become outdated: the help page `docs/user/en/reference/day-rules.md`, "Outdated holiday data", phase 5, moved; why there is no yearly review: `docs/dev/en/explanation/hobby-project.md`, phase 5, moved | 2, 5 |
| [x] Privacy | partly implemented | the notes for the help and README: `README.md`, moved, and the help page `docs/user/en/reference/privacy.md`, written from them with the help checks; the sentence on the Pages version stays as tracking | 5 |
| [x] Stages, risks, decisions | not a requirement | the versions and risks: `docs/dev/en/explanation/roadmap.md`; the items still to check: issue 0059 (checks before the first publication); the decisions: cut where a page, an issue or `AGENTS.md` states them | 3 |

### Indirect mentions

Found with `git grep -n -i -E "the spec('s)?\b|\bSPEC\b"` in `src`, `scripts`, `e2e`, `tests` and `docs`: these lines refer to `docs/SPEC.md` without its file name, so the citation check doesn't see them. Each is reworded when the text it points to moves.

- `docs/feasibility.md` L69: "The spec relies on documentation", the calendar apps' behaviour on re-import in ".ics export (RFC 5545)"; reworded with the .ics export to "The export relies on documentation", which `docs/dev/en/reference/calendar-file.md`, "Calendar apps", states (done).

More lines name the spec in a rule or in the description of a check, not as a citation, and go when `docs/SPEC.md` is deleted:

- `docs/dev/en/howto/docs.md` L18 ("Docs never cite the spec");
- `docs/ai-tooling.md` L20 ("The spec file is deliberately not imported") and L66 ("text from the spec moved unchanged");
- `AGENTS.md` L28 (the check fails on spec section names that don't resolve and on citations of the spec), L35 and L80 (the spec status check), and L44 (a call that "keeps to the reference and the spec");
- `CONTRIBUTING.md` L14, `docs/dev/en/howto/release.md` L13 and `docs/dev/en/reference/build-and-ci.md` L28 (each names the spec status check in the list of what `npm run check` runs);
- `.claude/skills/docs/SKILL.md` L3 (the skill's description: "moving text out of the spec").

### Facts and reasons to write in when a section moves

These are decided, but their text isn't in any page yet. Whoever moves the section writes the note in, in the register of the destination page.

- **"Built-in help" and "Documentation website":** planned work for the help (phase 5) and the website (phase 6). User docs have no quadrant in the website URL (`/docs/de/day-rules.html`). The twin check compares headings, anchors, topic links and placeholders. The converter fails on unresolved placeholders and unknown node types, and allows links only to topic IDs or allowlisted `https:` URLs.
