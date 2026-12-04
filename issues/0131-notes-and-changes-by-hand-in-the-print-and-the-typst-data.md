---
status: open
priority: 3
area: print, Typst export, calendar export
branch:
created: 2026-12-01
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Notes and changes by hand in the print and the Typst data

## Problem

A plan keeps a note per day and required work changed by hand (`plan.notes`, `plan.overrides`; `docs/dev/en/reference/file-format.md`), but no export carries either. The note dialog says so in its hint: "Wird mit dem Plan gespeichert. Steht nicht im Kalender-Export, nicht im Druck und nicht im Regelwerk." ("Saved with the plan. Not in the calendar export, the print or the rule set."; `docs/dev/en/reference/day-detail.md`, "Note dialog"). Someone who prints the leave overview for a manager, or writes a Typst template of their own, can't show the notes, nor which days' required work was set by hand.

## Context

- The print's data (`docs/dev/en/reference/print.md`) and the Typst data (`docs/dev/en/reference/typst-data.md`) are built from the counting result and the plan's leave. A change by hand already counts: the required work and the cost in them are the changed ones; only the fact that a day was changed, and its note, are missing.
- The overview's column "Hinweis" ("Note") holds the partial days of a row (`overview.lines[].note`), not the plan's notes, so a plan note there would need a column or a line of its own.
- Notes are free text of up to 2000 code points, at most 2000 per plan. Data reaches Typst only as JSON (`AGENTS.md`, "Security"), which free text in the JSON data keeps to.
- The calendar file (`docs/dev/en/reference/calendar-file.md`) is another export without the notes.

## Acceptance criteria

- [ ] The maintainer has decided whether notes and changes by hand go into the print, the Typst data, the calendar file, or none of them, and in which version.
- [ ] What goes in is in the data's reference, the schema and the field table (`npm run reference:typst`), the built-in sheets where it shows, and the note dialog's hint, in both catalogs.

## Notes

Options:

1. **Nothing in version 1** (as built): the hint says so; a later version adds them.
2. **Typst data only:** `days[]` (or a `notes` list) gets each day's note and a `byHand` flag; the built-in sheets stay as they are, and template authors decide. Small, and it doesn't change any printed page.
3. **Typst data and the built-in overview:** as 2, plus a list of the notes below the overview's table, cut at a length that fits A4, and a mark on days changed by hand.
4. **The calendar file too:** each note as the description of an all-day event; this mixes a private note into a file that is often shared.

Recommendation: option 2 after version 1. It gives template authors everything without a layout decision for the built-in sheets, and the note dialog's hint then says "nicht im Druck" only of the built-in sheets.
