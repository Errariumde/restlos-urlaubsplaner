---
status: waiting
priority: 3
area: performance
branch: wp-notes
created: 2026-11-30
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Perf baselines for the note, override and exception edits and the list of both

## Problem

The perf gate (`npm run perf`) checks a scenario against `tests/perf/baseline.json` only when the baseline has an entry for it. Five scenarios have none, so only the growth check applies to them: the edits of a day's note, its required work and the exceptions of a time-off need, the removal of such an exception, and the worker's list of notes and days changed by hand:

- `edit:noteLimitsPlan`, a note replaced on a plan at its limits with 2000 notes of 2000 code points that mix multi-byte characters and line breaks (`fullNotesPlan` in `tests/engine/file/shapes.ts`);
- `edit:overrideLimitsPlan`, an override replaced on a plan at its limits with 2000 overrides (`overridesPlan`);
- `edit:needExceptionLimits`, a day taken out of a time-off need on `limitsPlan` whose last source is a `needed` source with two match entries of 399 `except` dates each, which the edit brings to 400 (`needExceptionInput` in `tests/perf/scenarios.ts`);
- `edit:needExceptionRemoveLimits`, the latest of those 399 `except` dates taken back out of both entries on the same input, with the check of the calendar sources' days;
- `session:byHandListLimitsPlan`, the rows of that list (`byHandList` in `src/ui/worker/session.ts`) on `fullNotesPlan` whose last 12 sources are `needed` sources, each with two match entries of the same 400 `except` dates, 4800 exceptions in the period, more than the list's 2000 exception rows, built 300 times after one open so that the list's work makes most of the count (`byHandInput`, `BY_HAND_NEEDS` and `BY_HAND_LISTS` in `tests/perf/scenarios.ts`).

Besides, the shape `limitsPlan`, which the scenarios `readAndCompute`, `write`, `fingerprint`, `otherPlanRead`, `settingsCheck` and the rule set ones read, holds no overrides, so those scenarios don't measure the reading, writing and counting of 2000 overrides. Adding them to `limitsPlan` raises those scenarios by up to 31 % against the baseline (`write:limitsPlan` +28 %, `fingerprint:limitsPlan` +31 %, `readAndCompute:limitsPlan` +11 % at 16×), so the change needs a new baseline. Today `overridesPlan` is `limitsPlan` with the overrides, and only the override edit reads it.

## Acceptance criteria

- The maintainer decides whether `limitsPlan` gets the overrides (the scenarios on it then read `overridesPlan`) and approves the new baseline.
- `npm run perf -- --update` writes the entries, and `npm run perf` passes with a baseline for the five scenarios.

## Notes

Options: (a) keep `limitsPlan` without overrides and only add the five baselines; (b) give `limitsPlan` the overrides and rewrite the baselines of every scenario on it. Recommendation: (b), with the five new baselines written at once in the same update, since a plan at its limits may hold 2000 overrides and the reader, the writer and the counting go over them.
