---
status: open
priority: 2
area: counting, problems list
branch:
created: 2026-11-22
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Problem kind for leave finer than the plan's unit

## Problem

After "Übernehmen" with a coarser smallest leave unit in the Plan settings dialog, such as "Nur ganze Tage" in a plan with half days of leave, the leave that doesn't fit the new unit stays, as the dialog's warning says ("Er bleibt, bis du ihn änderst."). Nothing in the plan shows it afterwards: the day cells show the half day as before, and the "Probleme" list doesn't name it. The warning names at most three dates and how many more, and it goes with the dialog.

The only place that shows such leave is the reader's `notMultipleOfMinUnit` notice, after the file is saved and opened again.

Steps: open the example ("Beispiel ansehen"), set half days of leave on 1 March and 14 to 18 June 2027, open "Plan" → "Planeinstellungen…", choose "Nur ganze Tage" and press "Übernehmen". 1 March shows its half day with no problem mark, and "Probleme" lists nothing about the unit.

## Context

- `docs/dev/en/reference/plan-settings.md`, "Warnings": the line "Leave off the unit" and the leave that stays.
- `docs/dev/en/reference/problems.md`: the problem kinds the list shows.
- `Problem` in `src/engine/counting/plan.ts`; the reader's test `fitsMinUnit` in `src/engine/file/read-plan.ts`.

## Acceptance criteria

- The counting reports a problem kind for a leave day whose amount the plan's smallest leave unit doesn't divide.
- The "Probleme" list shows it, with a way to fix the day, such as rounding it to the unit or opening the day.
- The reference pages for the counting and the problems list name the kind, in the same commit.

## Notes

The Plan settings dialog's warning and the reader's notice stay; this issue adds what the plan shows after the edit.
