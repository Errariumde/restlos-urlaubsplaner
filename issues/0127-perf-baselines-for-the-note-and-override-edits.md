---
status: done
priority: 3
area: performance
branch: tooling-nixos
created: 2026-11-30
closed: 2026-12-03
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Perf baselines for the note, override and exception edits, the list of both, and the nixos-26.11 tools

## Problem

The perf gate (`npm run perf`) checks a scenario against `tests/perf/baseline.json` only when the baseline has an entry for it. Five scenarios have none, so only the growth check applies to them: the edits of a day's note, its required work and the exceptions of a time-off need, the removal of such an exception, and the worker's list of notes and days changed by hand:

- `edit:noteLimitsPlan`, a note replaced on a plan at its limits with 2000 notes of 2000 code points that mix multi-byte characters and line breaks (`fullNotesPlan` in `tests/engine/file/shapes.ts`);
- `edit:overrideLimitsPlan`, an override replaced on a plan at its limits with 2000 overrides (`overridesPlan` when the issue was filed, removed when `limitsPlan` got the overrides);
- `edit:needExceptionLimits`, a day taken out of a time-off need on `limitsPlan` whose last source is a `needed` source with two match entries of 399 `except` dates each, which the edit brings to 400 (`needExceptionInput` in `tests/perf/scenarios.ts`);
- `edit:needExceptionRemoveLimits`, the latest of those 399 `except` dates taken back out of both entries on the same input, with the check of the calendar sources' days;
- `session:byHandListLimitsPlan`, the rows of that list (`byHandList` in `src/ui/worker/session.ts`) on `fullNotesPlan` whose last 12 sources are `needed` sources, each with two match entries of the same 400 `except` dates, 4800 exceptions in the period, more than the list's 2000 exception rows, built 300 times after one open so that the list's work makes most of the count (`byHandInput`, `BY_HAND_NEEDS` and `BY_HAND_LISTS` in `tests/perf/scenarios.ts`).

Besides, the shape `limitsPlan`, which the scenarios `readAndCompute`, `write`, `fingerprint`, `otherPlanRead`, `settingsCheck` and the rule set ones read, held no overrides, so those scenarios didn't measure the reading, writing and counting of 2000 overrides. Adding them to `limitsPlan` raised those scenarios by up to 31 % against the baseline of the old tools (Node v24.21.0 and valgrind-3.26.0: `write:limitsPlan` +28 %, `fingerprint:limitsPlan` +31 %, `readAndCompute:limitsPlan` +11 % at 16×), so the change needed a new baseline. At the time, `overridesPlan` was `limitsPlan` with the overrides, and only the override edit read it; it was removed when `limitsPlan` got the overrides (see "Resolution").

## The nixos-26.11 tools

The dev shell on nixos-26.11 brings Node 24.22.3 (was 24.21.0) and Valgrind 3.27.1 (was 3.26.0). `tests/perf/baseline.json` was counted with Node v24.21.0 and valgrind-3.26.0, so every run of the gate in the new shell fails with `otherEnvironment` and checks only growth and the increment ratio, for all 43 scenarios, not just the five above. A new baseline from the new tools covers both: it writes the five missing entries and recounts the other 38 with the tools the gate now runs.

Counts of `npm run perf -- --no-cache` on 2026-12-03 with Node v24.22.3 and valgrind-3.27.1, in millions of instructions after startup and imports (1330.5 M) are subtracted. The baseline columns hold the old counts with the old tools, and the difference is the new count against them. All 43 scenarios pass both growth rules: the highest work16 / work8 is 1.97 (`write:compactPlan`, limit 2.2), the highest increment ratio 3.01 (`sourceEvents:longRun`, limit 3.3, 3.02 when the limit was set). The only failure is `otherEnvironment`.

| Scenario | 8× (M) | 16× (M) | work16 / work8 | Increment ratio | Baseline 8× / 16× (M) | Difference 8× / 16× |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `read:earlyEasterRanges` | 554.1 | 968.5 | 1.75 | 2.21 | 557.8 / 974.9 | −0.7 % / −0.7 % |
| `read:easterRangesJustOutOfReach` | 518.0 | 895.5 | 1.73 | 2.24 | 521.5 / 901.1 | −0.7 % / −0.6 % |
| `read:calendarRangesOffWeekday` | 720.2 | 1235.8 | 1.72 | 1.84 | 725.8 / 1245.6 | −0.8 % / −0.8 % |
| `read:manyDroppedEntries` | 89.4 | 145.1 | 1.62 | 1.75 | 111.9 / 195.5 | −20.1 % / −25.8 % |
| `read:notJsonAtEnd` | 378.6 | 731.2 | 1.93 | 2.01 | 378.5 / 733.8 | 0.0 % / −0.4 % |
| `readTemplates:images` | 1889.5 | 3594.6 | 1.90 | 1.92 | 1891.4 / 3596.6 | −0.1 % / −0.1 % |
| `readAndCompute:limitsPlan` | 634.4 | 955.9 | 1.51 | 1.71 | 644.8 / 928.0 | −1.6 % / +3.0 % |
| `readAndCompute:mandatoryOnFreeTime` | 687.2 | 980.8 | 1.43 | 1.43 | 689.7 / 984.0 | −0.4 % / −0.3 % |
| `check:earlyEasterRanges` | 1326.1 | 2378.2 | 1.79 | 1.76 | 1355.6 / 2398.4 | −2.2 % / −0.8 % |
| `check:calendarRangesOffWeekday` | 846.1 | 1407.6 | 1.66 | 1.67 | 837.7 / 1435.9 | +1.0 % / −2.0 % |
| `write:limitsPlan` | 55.7 | 84.6 | 1.52 | 1.41 | 56.3 / 85.9 | −1.1 % / −1.5 % |
| `write:compactPlan` | 1194.4 | 2353.6 | 1.97 | 1.56 | 1176.3 / 2316.1 | +1.5 % / +1.6 % |
| `fingerprint:limitsPlan` | 111.9 | 178.2 | 1.59 | 1.72 | 113.3 / 180.1 | −1.2 % / −1.1 % |
| `new:planFromRuleSetLimits` | 158.3 | 187.7 | 1.19 | 0.92 | 160.5 / 189.6 | −1.4 % / −1.0 % |
| `ruleSetDiff:limits` | 66.3 | 109.8 | 1.66 | 2.17 | 67.9 / 111.9 | −2.4 % / −1.9 % |
| `ruleSetUpdate:limits` | 256.5 | 359.4 | 1.40 | 1.61 | 259.8 / 364.1 | −1.3 % / −1.3 % |
| `edit:settingsLimitsPlan` | 162.0 | 204.5 | 1.26 | 1.25 | 162.8 / 205.3 | −0.5 % / −0.4 % |
| `edit:noteLimitsPlan` | 516.6 | 986.8 | 1.91 | 1.91 | none | — |
| `edit:overrideLimitsPlan` | 81.1 | 124.3 | 1.53 | 1.38 | none | — |
| `edit:needExceptionLimits` | 151.1 | 183.8 | 1.22 | 1.52 | none | — |
| `edit:needExceptionRemoveLimits` | 168.1 | 214.6 | 1.28 | 1.34 | none | — |
| `edit:sourceAddLimits` | 173.1 | 218.6 | 1.26 | 1.32 | 175.0 / 220.6 | −1.1 % / −0.9 % |
| `templateEdit:add` | 408.7 | 779.2 | 1.91 | 2.01 | 410.0 / 781.4 | −0.3 % / −0.3 % |
| `templateLoad:large` | 142.1 | 252.6 | 1.78 | 2.00 | 142.7 / 253.3 | −0.4 % / −0.3 % |
| `templateImage:encode` | 424.2 | 796.0 | 1.88 | 1.98 | 423.6 / 795.1 | +0.1 % / +0.1 % |
| `ics:readLimits` | 3948.8 | 7551.8 | 1.91 | 2.29 | 4070.7 / 7745.2 | −3.0 % / −2.5 % |
| `icsSource:readLimits` | 82.5 | 149.2 | 1.81 | 2.01 | 81.5 / 146.2 | +1.2 % / +2.0 % |
| `otherPlanRead:limitsPlan` | 647.0 | 953.4 | 1.47 | 1.71 | 652.1 / 960.5 | −0.8 % / −0.7 % |
| `session:sourceMoveLimits` | 1164.9 | 1844.4 | 1.58 | 1.82 | 1176.1 / 1861.1 | −1.0 % / −0.9 % |
| `session:byHandListLimitsPlan` | 5233.1 | 8746.2 | 1.67 | 2.40 | none | — |
| `settingsCheck:limitsPlan` | 827.8 | 1270.5 | 1.53 | 2.01 | 833.7 / 1279.6 | −0.7 % / −0.7 % |
| `icsEvents:longRun` | 363.4 | 587.8 | 1.62 | 1.66 | 363.9 / 588.5 | −0.1 % / −0.1 % |
| `icsWrite:longRun` | 2215.4 | 4197.5 | 1.89 | 1.97 | 2253.4 / 4259.1 | −1.7 % / −1.4 % |
| `icsRequest:longRun` | 1839.7 | 3294.4 | 1.79 | 1.84 | 1872.9 / 3346.3 | −1.8 % / −1.6 % |
| `overview:longRun` | 230.0 | 350.2 | 1.52 | 2.12 | 231.2 / 351.4 | −0.5 % / −0.3 % |
| `printRequest:longRun` | 256.0 | 308.0 | 1.20 | 0.89 | 258.1 / 311.2 | −0.8 % / −1.0 % |
| `typstData:longRun` | 791.4 | 1187.4 | 1.50 | 1.52 | 804.9 / 1253.5 | −1.7 % / −5.3 % |
| `typstWrite:longRun` | 730.3 | 1260.8 | 1.73 | 1.67 | 734.6 / 1269.6 | −0.6 % / −0.7 % |
| `typstWrite:images` | 236.6 | 380.9 | 1.61 | 1.89 | 236.7 / 380.2 | 0.0 % / +0.2 % |
| `ownIcs:longRun` | 1259.9 | 2137.0 | 1.70 | 1.78 | 1279.7 / 2167.5 | −1.5 % / −1.4 % |
| `sourceEvents:longRun` | 283.2 | 534.6 | 1.89 | 3.01 | 285.2 / 538.7 | −0.7 % / −0.8 % |
| `sourceIcsRequest:longRun` | 1200.0 | 2122.7 | 1.77 | 2.51 | 1216.9 / 2151.3 | −1.4 % / −1.3 % |
| `new:nextLimitsPlan` | 165.5 | 208.0 | 1.26 | 1.25 | 167.6 / 210.3 | −1.2 % / −1.1 % |

- Of the 38 scenarios with a baseline, the largest rise is `readAndCompute:limitsPlan` at 16× with +3.0 %; no scenario rises more than the gate's 5 %.
- The largest drops are `read:manyDroppedEntries` (−20.1 % / −25.8 %) and `typstData:longRun` at 16× (−5.3 %). The gate never fails on a lower count, so a drop may stem from code changed since its entry was written as well as from the new tools.
- The maintainer approved the new baseline on 2026-12-03; `npm run perf -- --update` in the dev shell wrote it with Node v24.22.3 and valgrind-3.27.1 (see "Resolution").

## Acceptance criteria

- The maintainer decides whether `limitsPlan` gets the overrides (the scenarios on `limitsPlan` then measure the overrides) and approves the new baseline, counted with Node v24.22.3 and valgrind-3.27.1 from the nixos-26.11 dev shell.
- `npm run perf -- --update` writes the entries for all scenarios with those tools, and `npm run perf` passes with a baseline for the five scenarios and without `otherEnvironment`.

## Notes

Options: (a) keep `limitsPlan` without overrides and only add the five baselines; (b) give `limitsPlan` the overrides and rewrite the baselines of every scenario on it. Recommendation: (b), with the five new baselines and the recount with the nixos-26.11 tools written at once in the same update, since a plan at its limits may hold 2000 overrides and the reader, the writer and the counting go over them.

## Resolution

On 2026-12-03 the maintainer took option (b) and approved the new baseline, for the five scenarios above and for the recount with the nixos-26.11 tools. `limitsPlan` in `tests/engine/file/shapes.ts` now holds n overrides on every second day from 2026-10-01 on, and `overridesPlan` is gone: `edit:overrideLimitsPlan` and the reader's test at the limits read `limitsPlan`. `npm run perf -- --update` wrote `tests/perf/baseline.json` with Node v24.22.3 and valgrind-3.27.1, for all 43 scenarios.

The 16× counts that moved by 0.5 % or more against the table above, which was counted with the same tools on `limitsPlan` without overrides, in millions of instructions; the new column holds the values the update wrote, which differ from a second count by a few tenths of a percent. All 43 scenarios still pass both growth rules; the highest increment ratio stays 3.01 (`sourceEvents:longRun`). `edit:overrideLimitsPlan` is unchanged, since it already read the shape with the overrides.

| Scenario | 16× without overrides (M) | 16× with overrides, the baseline (M) | Change |
| --- | ---: | ---: | ---: |
| `fingerprint:limitsPlan` | 178.2 | 234.0 | +31.3 % |
| `write:limitsPlan` | 84.6 | 108.2 | +27.9 % |
| `edit:needExceptionLimits` | 183.8 | 209.2 | +13.8 % |
| `otherPlanRead:limitsPlan` | 953.4 | 1019.4 | +6.9 % |
| `readAndCompute:limitsPlan` | 955.9 | 1020.4 | +6.7 % |
| `ruleSetUpdate:limits` | 359.4 | 382.6 | +6.5 % |
| `settingsCheck:limitsPlan` | 1270.5 | 1343.8 | +5.8 % |
| `ruleSetDiff:limits` | 109.8 | 115.0 | +4.7 % |
| `session:sourceMoveLimits` | 1844.4 | 1919.8 | +4.1 % |
| `edit:settingsLimitsPlan` | 204.5 | 209.3 | +2.3 % |
| `new:nextLimitsPlan` | 208.0 | 212.8 | +2.3 % |
| `edit:needExceptionRemoveLimits` | 214.6 | 219.6 | +2.3 % |
| `edit:sourceAddLimits` | 218.6 | 223.4 | +2.2 % |
| `write:compactPlan` | 2353.6 | 2390.2 | +1.6 % |
