---
status: open
priority: 3
area: calendar sources, i18n
branch:
created: 2026-11-26
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Bidi controls in source names turn texts around

## Problem

A source's name can hold bidirectional control characters: a file brings them, and the rename field takes them too (typed `Kita‮neu`, U+202E right-to-left override, is kept). A message that puts such a name into a sentence shows the rest of the sentence turned around after an unclosed control, for example "„Kita‮neu“ bearbeiten" as the label of a row's edit button.

The heading of the export page ("„{name}“ als .ics exportieren") already isolates the name between U+2068 and U+2069 (`isolated` in `src/ui/i18n/format.ts`, `docs/dev/en/reference/calendar-sources.md`, "The page"). The other places that show a source's name in a text don't:

- the rows: `sources.editLabel` and `sources.removeConfirm`, and the row's checkbox label (`src/ui/plan/sources/SourceRow.svelte`);
- the iCal import page: `sources.ics.sameName` and `sources.ics.already`;
- the page for another plan's leave: `sources.other.replaceLine` and `sources.other.notice`;
- the results and the undo and redo lines of `status.text` (`sourceResultText` in `src/ui/plan/sources/results.ts`).

Plan names, contract names and copy names in other messages (`app.title`, `plan.fileStatus`, `restore.*`, `new.ways.nextHint`) are put in the same way.

The print dialog's heading and name are the same question: what is typed reaches the paper (`src/ui/print/OverviewSheet.svelte`, `src/ui/print/SheetHead.svelte`) and the window title while a sheet is mounted (`print.windowTitle`) with its bidi controls unfiltered. A heading typed as `‮tset‬` prints as "test", and an unclosed U+202E in it turns the rest of the window title around, the file name too.

## Context

- Found on the export page in firefox-esr 153.5.1: a source named `Kita‮neu` from a file gave the heading „Kitanereitropxe sci. sla “uen.
- The calendar file itself is clean: `safeText` removes bidi controls from `X-WR-CALNAME` and `SUMMARY`.

## Acceptance criteria

- [ ] Every message that puts a source's name into a text passes it through `isolated`, or the reference says why a place doesn't need it.
- [ ] A test with a name holding an unclosed U+202E for each of these texts.
- [ ] The rename field's handling of control characters is decided: kept and isolated, or refused.
- [ ] The print dialog's heading and name are handled the same way on paper and in the window title, or the reference says why not.

## Notes
