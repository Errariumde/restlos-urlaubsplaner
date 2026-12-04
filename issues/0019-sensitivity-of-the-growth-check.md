---
status: done
priority: 2
area: tests (performance gate)
branch: tooling-gate
created: 2026-10-23
closed: 2026-12-01
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The growth check of the performance gate is not sensitive enough

## Problem

The approved growth check (`work16 / work8 <= 2.2`) assumed that linear code measures about 1.95x. At the plan's base sizes it measures less, because V8's fixed JIT and compile cost weighs on small inputs.

- `read:earlyEasterRanges` at base 1000 grows 1.69x (801.0 M instructions at 8x, 1,355.0 M at 16x, when the growth check was added).
- A planted quadratic `indexOf` loop in a new scenario reached about 2.08 and passed. A quadratic step must be over roughly 22 % of a scenario's 8x work to fail growth.
- The 5 % budget still catches such a regression in an existing scenario.
- Growth of all seven scenarios in the last run on branch `file-format`: `read:earlyEasterRanges` 1.67, `read:easterRangesJustOutOfReach` 1.65, `read:calendarRangesOffWeekday` 1.69, `readAndCompute:limitsPlan` 1.41, `check:earlyEasterRanges` 1.70, `check:calendarRangesOffWeekday` 1.54, `write:limitsPlan` 1.52.

## Context

Branch `file-format`, where the performance gate was built, and the decisions in issue 0015 (worst-case read time of crafted files).

## Acceptance criteria

- [x] The maintainer has chosen how the growth check is made sensitive enough to catch a quadratic step in a new scenario.
- [x] The gate and its docs (SPEC test strategy, AGENTS.md) follow the choice.

## Notes

Two options; the maintainer decides, because this changes approved parameters:

1. **Larger base sizes,** so that linear code measures close to 2x. This makes the gate slower.
2. **Measure growth on the increments between 4x, 8x and 16x,** e.g. (work16 - work8) / (work8 - work4), which cancels the fixed cost. Earlier scratch measurements (2026-10-19, with hints in reading) gave increment ratios of about 2.15-2.22 for linear reading; a quadratic step would give about 4. This needs one more run per scenario and a new limit.

- 2026-10-24 (issue 0020): the gate now measures without garbage collection, which moved the growth values closer to 2 but did not solve this issue. Growth in the new baseline: `read:earlyEasterRanges` 1.75, `read:easterRangesJustOutOfReach` 1.73, `read:calendarRangesOffWeekday` 1.72, `readAndCompute:limitsPlan` 1.44, `check:earlyEasterRanges` 1.77, `check:calendarRangesOffWeekday` 1.71, `write:limitsPlan` 1.52. The counts are now repeatable to within 0.1 % (1 % for `write:limitsPlan`), so a limit for the increments of option 2 can be set more tightly than before.

Question for the maintainer: which option makes the growth check sensitive enough? Recommendation: option 2, because it cancels the fixed cost instead of hiding it under larger inputs, separates linear (about 2.2) from quadratic (about 4) clearly, and costs one run per scenario at 4x rather than larger runs at every size. Agents keep adding scenarios under the current check until then.

On 2026-11-21 the maintainer chose to add the increment ratio (option 2) beside the current growth check: a scenario fails when either check trips.

- 2026-12-01: done on branch `tooling-gate`. Every scenario also runs at 4×, and a scenario fails when its increment ratio is over 3.3 (`INCREMENT_LIMIT` in `scripts/perf-verdict.ts`) or its growth over 2.2. The 43 scenarios (38 with a baseline, five without) measured 0.88 to 3.02; the highest, `sourceEvents:longRun`, compiles more functions with V8's optimizing compiler at 16× than at 4× and 8×. A quadratic `indexOf` loop planted beside a fixed read measured 3.98 in two runs and failed; with a quarter of its quadratic work it failed the increment ratio while its growth stayed under 2.2. The measurements and the rules are in `docs/dev/en/reference/test-strategy.md` ("Perf gate growth rules"). The scenario `write:compactPlan` measures a different path at 4×: issue 0134 (the increment ratio of the compact write scenario reads low).
