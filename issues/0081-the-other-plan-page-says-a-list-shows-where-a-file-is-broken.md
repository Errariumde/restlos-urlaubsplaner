---
status: open
priority: 3
area: calendar sources, import
branch:
created: 2026-11-23
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The other plan's refusal `invalidCore` points to a list that isn't there

## Problem

"Urlaub aus anderem Plan…" in the Kalenderquellen dialog shows the reader's refusals with the Open dialog's texts. For `invalidCore` that text is "Ein nötiger Teil dieser Datei fehlt oder ist ungültig. Die Liste unten zeigt, wo." The Open dialog shows the reader's report under it; the Kalenderquellen dialog has no report to show, because `importOtherPlan` in `src/engine/file/other-plan.ts` and the worker's `otherPlanRead` pass on only the refusal.

## Context

- `refusalSentence` in `src/ui/files/entries.ts` makes the text; `OtherPlanPageState.pick` in `src/ui/plan/sources/other-page.svelte.ts` uses it.
- `readFile` returns the report with an `invalidCore` refusal.

## Acceptance criteria

- Either the worker passes the report of an `invalidCore` refusal on and the dialog lists it as the Open dialog does, or the dialog uses a text without the pointer to the list.

## Notes

Options:

1. **Pass the report on.** `otherPlanRefused` carries the reader's report of an `invalidCore` refusal, and the dialog lists it under the refusal, as the Open dialog does.
2. **A text of its own.** The dialog says "Ein nötiger Teil dieser Datei fehlt oder ist ungültig. Öffne sie, um zu sehen, wo." ("A required part of this file is missing or invalid. Open it to see where."), and the Open dialog shows the report.

Recommendation: option 2. The Open dialog already shows the report, and the Kalenderquellen dialog stays a short list.
