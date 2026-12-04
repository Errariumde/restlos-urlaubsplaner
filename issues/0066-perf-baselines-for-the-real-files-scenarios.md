---
status: done
priority: 2
area: performance
branch: wp-new-plan
created: 2026-11-21
closed: 2026-11-21
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Perf baselines for the new scenarios of the real files package

## Problem

The work package for opening and saving real plan files adds scenarios to the performance gate (`tests/perf/scenarios.ts`). A new scenario has no entry in `tests/perf/baseline.json`, so `npm run perf` reports it as `noBaseline` and checks only how it grows, not whether it gets more expensive. Writing the baseline needs the maintainer's approval (`AGENTS.md`, "Hard rules", Performance).

## Context

The new scenarios, each with the problem or engine step it measures:

- `readAndCompute:mandatoryOnFreeTime`: reading and computing a plan of six months whose days carry n pieces of mandatory leave on time without work, from n − 1 rules and one source (`mandatoryOnFreeTimePlan` in `tests/engine/file/shapes.ts`), for issue 0051 (mandatory leave that lies wholly on time without work is silent). The pieces per day grow with n, so a step that is quadratic in a day's pieces fails the growth check.
- `read:manyDroppedEntries`: reading a plan file for 2027 to 2029 with n leave days whose `take` is invalid (`droppedDaysPlan` in `tests/engine/file/shapes.ts`), for issue 0017 (messages in the open dialog). Each day is dropped with one Error that is named by the day's date (`subject`), so the pass that adds the subjects grows with n.
- `read:notJsonAtEnd`: reading a plan file of n calendar ranges whose closing brace is cut, so that `JSON.parse` fails at the end and the scanner that finds the position of the syntax error reads the whole text, for issue 0017 (messages in the open dialog). The scanner is linear, so a growth near 2 is expected.
- `new:planFromRuleSetLimits`: building a plan file with New → From rule set from a rule set at its limits of rules and sources, the rule set "Save as rule set" makes of `limitsPlan` (`tests/engine/file/shapes.ts`), for the New plan package, with the period 2027. The main work is the check of the limit of source days, which expands the 100 range entries of the 50 sources, 25 × n days from 2027-01-01, in the computation window of 2027; at 16 × the window clips the ranges at its end. Besides it, every rule, source and template is copied once with its `origin`, and the rules grow with n. A growth between 1 and 2 is expected (1.18 when the source days check was added to the builder).
- `new:nextLimitsPlan`: building the next plan file with New → Based on the current file from a plan at its limits (`limitsPlan` in `tests/engine/file/shapes.ts`, read into its model), without the previous plan as a source, for the New plan package. The scenario keeps the plan's own period, 2027 to 2029, so that the computation window holds every day of the 50 sources' ranges from 2027-01-01 at both sizes; a period from 2028 on would clip them all away at 8 × and only part of them at 16 ×. The contract, the sources and the templates are kept as they are; besides parsing the model JSON, the work is the check of the limit of source days, which expands 25 × n days from the same 100 range entries. Each entry's walk over its years costs the same at every n, and the rules and plan days, which grow with n too, are only parsed, so a growth between 1 and 2 is expected (1.25 to 1.26 when the scenario was added).

## Acceptance criteria

- [x] The maintainer has decided on each scenario in the list.
- [x] The approved baselines are written with `npm run perf -- --update`, and the commit message records the approval.

## Notes

Question: may the baselines of the new scenarios be written, and any other change the package couldn't avoid?

Options:

- **(a)** Approve: write them with `npm run perf -- --update` and record the approval in the commit message.
- **(b)** Ask for a cheaper implementation first.

Recommendation: (a) for the new scenarios, since they only add counts; (b) for any existing scenario that rises over 5 %.

`readAndCompute:limitsPlan`, an existing scenario, sits at +3.5 % of its baseline since the pass that adds the subjects to the report: its fixture's report isn't empty, so the pass runs on it. That leaves about 1.5 % headroom below the 5 % limit.

On 2026-11-21 the maintainer approved the baselines of all five scenarios in the list. They were written with `npm run perf -- --update`, keeping the values of the scenarios that had a baseline before, so none of them was lowered or raised.
