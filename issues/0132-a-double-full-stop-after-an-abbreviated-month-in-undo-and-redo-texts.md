---
status: done
priority: 3
area: UI texts, hint line
branch: wp-notes
created: 2026-12-01
closed: 2026-12-01
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A double full stop after an abbreviated month in undo and redo texts

## Problem

The hint line's undo and redo texts of a day's note, its required work and its exceptions end with the date and a full stop: "Rückgängig: Notiz am {date}.", "Wiederholt: Ausnahme am {date}." and their English twins (`status.text` in both catalogs, `src/ui/calendar/status.ts`). The date is the short day and month, which ends with a full stop of its own wherever the month is abbreviated: in German for every month but März, Mai, Juni and Juli ("11. Nov."); the English short months have no stop ("11 Nov"). After undoing the exception of 7 September the line says "Rückgängig: Ausnahme am 7. Sept.. 8 Tage übrig." with two stops. Found while testing "An diesem Tag nicht nötig" (issue 0043, dismiss a time-off need for one day) in `e2e/need-exception.spec.ts`, which matches only the start of the text.

## Context

- Only the variants whose date is the last word before the stop are affected: `undo` and `redo` of `note`, `override`, `needException` and `needExceptionRemove`. The other texts put the date before more words ("Notiz am 11. Nov. gespeichert.").
- The date comes from `formatDate(day, locale, "dayMonth")` (`src/ui/i18n/format.ts`), which other texts use where its stop is right.

## Acceptance criteria

- [x] No undo or redo text shows two full stops in a row, in German and English, for every month.
- [x] A unit test in `tests/ui/calendar/status.test.ts` covers an abbreviated month in an undo and a redo text.

## Notes

Options: reword the variants so that the date isn't last ("Rückgängig: die Notiz am 11. Nov. ist wieder da."); or leave out the message's own stop when the formatted date ends with one, through a select argument (`{dateStop, select, yes {} other {.}}`), which keeps the texts as they are. Recommendation: the select, as it keeps every text and its translation unchanged.

Fixed with the select: the texts that end with the date take `dateStop`, and the undo and redo texts of a day taken out of time-off needs now put the date before more words ("Rückgängig: Freizeit am 11. Nov. nicht mehr nötig.").
