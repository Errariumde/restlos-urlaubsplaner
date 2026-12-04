---
status: waiting
priority: 3
area: performance
branch:
created: 2026-11-22
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Perf baselines for the edit scenarios

## Problem

The perf gate (`npm run perf`) checks a scenario against `tests/perf/baseline.json` only when the baseline has an entry for it. Without one, only the growth check applies, and a change that makes the work 5 % or more slower passes unnoticed. Four scenarios have no baseline:
- `session:sourceMoveLimits`, the worker's move of a source through the undo history, on a plan at its limits whose 50 sources hold 1000 dated entries each;
- `settingsCheck:limitsPlan`, the worker's check of a settings edit that shortens the period, takes whole days only and frees Fridays, on a plan at its limits;
- `fingerprint:limitsPlan`, the fingerprint of a plan at its limits, on the input of `write:limitsPlan`;
- `write:compactPlan`, a plan whose indented text is over the size limit, so it is written with indentation and then without.

Five scenarios of the calendar sources package have their entries since 2026-11-23, written with the maintainer's approval, with every existing entry unchanged:
- `edit:settingsLimitsPlan`, a settings edit of the period on a plan at its limits;
- `edit:sourceAddLimits`, a calendar source added up to the source-day limit;
- `ics:readLimits`, an iCal file of up to 10,000 events read, with single events, simple and expanded repeats, timed repeats in a file `VTIMEZONE`, exceptions and overrides;
- `icsSource:readLimits`, a calendar source built from all the groups of that read;
- `otherPlanRead:limitsPlan`, the worker's read of a plan at its limits as leave from another plan, with the days of that leave in the period of the plan on screen.

Raising or writing the baseline is the maintainer's decision.

## Context

- The scenarios are in `tests/perf/scenarios.ts`.
- The edits are `applyEdit` in `src/engine/file/edit.ts`; the iCal read is `readIcs` in `src/import/ical/read.ts`, and the source built from it is `sourceFromIcs` in `src/engine/file/ics-source.ts`; the other plan's read is `Session.otherPlanRead`, the move `Session.edit` and the settings check `Session.settingsCheck`, all in `src/ui/worker/session.ts`; the fingerprint is `fingerprint` in `src/engine/file/fingerprint.ts`.
- The gate is described in `AGENTS.md` ("Performance").

## Acceptance criteria

- [x] The five entries `edit:settingsLimitsPlan`, `edit:sourceAddLimits`, `ics:readLimits`, `icsSource:readLimits` and `otherPlanRead:limitsPlan` are written, and the existing entries are unchanged.
- [ ] The maintainer has approved writing the entries of `session:sourceMoveLimits`, `settingsCheck:limitsPlan`, `fingerprint:limitsPlan` and `write:compactPlan`.
- [ ] `npm run perf -- --update` has written only these four new entries, and the existing entries are unchanged.

## Notes

The worker's paths that grow with their input and had no scenario of their own, a source move through `Session.edit` and `Session.settingsCheck`, now have `session:sourceMoveLimits` and `settingsCheck:limitsPlan`. Each run also opens its plan, so the read and the first computation are part of the count.

The input of `ics:readLimits`, and with it of `icsSource:readLimits`, covers timed repeats, `EXDATE`, `RDATE`, `RECURRENCE-ID` overrides that share a UID with their repeats, a file `VTIMEZONE`, simple weekly series that reach past the read window, which the reader walks whole, and simple yearly repeats with an `EXDATE` in a year after the window.

Options:
- write the four entries at once;
- or wait for further scenarios of the next package.

Recommendation: write the four entries at once.
