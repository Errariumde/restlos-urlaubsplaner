<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Roadmap

This page describes the planned versions of a [hobby project](hobby-project.md), not a promise. restlos is planned in three versions: the standard HTML with the GitHub Pages version, the Pro HTML, and comfort features. Versions 2 and 3 each have a feature that waits for a feasibility test: the Pro HTML and the HTML self-copy.

## Why three versions

Each version is usable on its own.

## Versions

### Version 1: standard HTML and GitHub Pages

Version 1 is the standard HTML: one HTML file with everything inline, which runs offline and needs no installation. The same build is planned as a GitHub Pages version with a service worker. Its planned scope:

- German and English, properly internationalized, with a glossary.
- A country-neutral rule core with a work week per country and per contract, with validity, and local rules.
- Holiday data for Germany with regional special cases.
- The counting model: days with fractions, such as ½ on New Year's Eve, and a cost that is the overlap of the leave with the working time.
- One plan with exactly one allowance per file, without automatic carry-over.
- Several calendar sources at the same time, imported from iCal, each with its own name, type and color; they also show the days already taken from the previous year.
- Mandatory leave and "Leave from another plan" as source types.
- Two calendar views, month tiles and month columns, fluid from phone to widescreen, with a touch selection mode.
- Light and dark mode, three built-in color schemes and a simple color editor with one color per role.
- A plan file with rules, calendar sources, colors, own templates and one plan, with file operations as in an editor and the `revision` warning.
- A rule set with the same content without a plan, for colleagues, with "Save as rule set" and "Update rules from rule set".
- Device settings that can be exported.
- Exports: .ics, a `.typ` file for the PDF and a browser print view, with three templates.
- Help with a template starter pack, which is an example template and example data for own templates, and with the keyboard shortcuts.
- The built-in example plan.
- The security measures and the Content Security Policy.
- The project files README, SUPPORT, CONTRIBUTING and SECURITY.

### Version 2: Pro HTML

Version 2 is planned as the Pro HTML, a second build from the same sources with Typst as WebAssembly, also on GitHub Pages. Its planned scope:

- embedded Typst and a PDF with one click, compiled in the Web Worker;
- loading finished own templates, with a test compilation and error messages;
- optionally the contract part as a PDF attachment.

No template editor is planned. The Pro HTML is a separate file, so that the standard HTML stays small and fully usable while the Pro HTML waits for its feasibility test.

Before version 2, a feasibility test measures Typst as WebAssembly offline: its compressed size, its load time, fonts passed as bytes and compiling from `file://`.

### Version 3: comfort

Version 3 is only described: a contrast check in the color editor, bridge day hints, further countries as data files and the HTML self-copy.

The HTML self-copy waits for a feasibility test: can the app rewrite its original bytes unchanged, by carrying its source along as `type="text/plain"`?

## Risks

| Risk | Impact | Countermeasure |
| --- | --- | --- |
| Holiday rules wrong or outdated | wrong costs | [reference model tests](../reference/test-strategy.md#reference-models), [rule data with checked sources](../reference/holiday-data-format.md#sources); planned: the data status on the About page, iCal as an escape hatch |
| Municipality special cases incomplete | wrong required work on 1–2 days | planned: the switch "applies at my place of work" with a link to the official source, and overriding single dates |
| Browser storage with `file://` unreliable | settings lost | the [plan file](../reference/files.md) is the source of truth, [IndexedDB with app version and schema per record](../reference/architecture.md#browser-storage); the [settings dialog](../reference/settings.md#export-and-import) exports and imports the settings, also from the start screen. Storage from `file://` was tested on 2026-11-02 ([feasibility tests](../../../feasibility.md#storage-and-files)). |
| Old file versions in the download folder | user loads an old state | [`revision`](../reference/file-format.md#top-level) in the file and in its name (`.revN`), and the [revision notes](../reference/file-operations.md#revision-notes) |
| Month columns on narrow devices | poor UX on the phone | month tiles as the default view at every width, a fixed day column, the selection mode |
| Typst WASM large or not runnable offline | Pro HTML is delayed | planned: the feasibility test before version 2; the standard HTML is fully usable without Pro |
| Typst versions differ | templates break | the dev shells pin Typst, the templates name their lowest version, and `npm run check` compiles them in CI ([Typst export](../reference/typst-export.md#typst-version)); Typst 0.13 and 0.14 were checked by hand ([The compile check](../reference/typst-export.md#the-compile-check)) |
| iCal files inconsistent | wrong days | planned: an import preview with checkboxes and a list of skipped events |
| Translations drift apart | missing texts | the [catalog check and pseudo-localization](../reference/test-strategy.md#test-levels) |
