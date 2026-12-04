---
status: done
priority: 3
area: performance
branch: wp-print-font-scope
created: 2026-11-22
closed: 2026-11-30
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Perf baselines for the edit scenarios

## Problem

The perf gate (`npm run perf`) checks a scenario against `tests/perf/baseline.json` only when the baseline has an entry for it. Without one, only the growth check applies, and a change that makes the work 5 % or more slower passes unnoticed. Twenty-one scenarios have no baseline:
- `session:sourceMoveLimits`, the worker's move of a source through the undo history, on a plan at its limits whose 50 sources hold 1000 dated entries each;
- `settingsCheck:limitsPlan`, the worker's check of a settings edit that shortens the period, takes whole days only and frees Fridays, on a plan at its limits;
- `fingerprint:limitsPlan`, the fingerprint of a plan at its limits, on the input of `write:limitsPlan`;
- `icsEvents:longRun`, the events of the calendar file of a computed plan whose leave is one run over up to 32 months;
- `icsWrite:longRun`, the text of the calendar file of that plan, as one run of days and with times;
- `icsRequest:longRun`, the worker's answers to a request for the events of the calendar file of that plan;
- `ownIcs:longRun`, the read back of the calendar files of that plan, with an event per day and with times, as leave from another plan;
- `write:compactPlan`, a plan whose indented text is over the size limit, so it is written with indentation and then without;
- `sourceEvents:longRun`, the events of the calendar file of a source of up to 1600 entries over 36 months: whole and partial days, yearly dates with an exception, weekly ranges and partial ranges;
- `sourceIcsRequest:longRun`, the worker's answers to a request for the events of that source's calendar file, with their keys;
- `overview:longRun`, the rows of the leave overview of a computed plan of up to 32 months with leave on every day but Fridays and a half day on Wednesdays, and its lines with every other row ticked;
- `printRequest:longRun`, the worker's answers to a request for that plan's leave overview, with all rows and with every other row ticked;
- `typstData:longRun`, the data the Typst templates read, built on the page for that plan's leave overview with every other row ticked and for both wall sheets with calendar weeks, sources and the allowance line;
- `typstWrite:longRun`, the single `.typ` file and the project zip of the Typst export for those three sheets' data;
- `typstWrite:images`, the single `.typ` file and the project zip of an own template of the year band with two images of up to 512 KB each, as Base64 in the single file and decoded in the zip;
- `readTemplates:images`, the read of a plan file with 20 templates, each with two SVG images of up to 128 KB that the reader decodes and checks;
- `templateEdit:add`, a template added to a plan with 19 others, each with a text of up to 128 KB and a PNG of up to 256 KB, which the edit reads back as the reader would and whose file it writes without indentation to check its size;
- `templateLoad:large`, the page's load of a template file of up to 512 KB and the list of its calls;
- `templateImage:encode`, the Vorlagen page's check of a picked PNG of up to 1 MB and its Base64;
- `ruleSetDiff:limits`, the difference between a plan at its limits, copied from a rule set, and the next revision of that rule set, with rules, sources and templates that differ, are missing and are gone (67.5 M instructions at 8 ×, 111.8 M at 16 ×);
- `ruleSetUpdate:limits`, the update of that plan from that rule set with every row of the difference chosen (259.4 M instructions at 8 ×, 363.7 M at 16 ×).

Five scenarios of the calendar sources package have their entries since 2026-11-23, written with the maintainer's approval, with every existing entry unchanged:
- `edit:settingsLimitsPlan`, a settings edit of the period on a plan at its limits;
- `edit:sourceAddLimits`, a calendar source added up to the source-day limit;
- `ics:readLimits`, an iCal file of up to 10,000 events read, with single events, simple and expanded repeats, timed repeats in a file `VTIMEZONE`, exceptions and overrides;
- `icsSource:readLimits`, a calendar source built from all the groups of that read;
- `otherPlanRead:limitsPlan`, the worker's read of a plan at its limits as leave from another plan, with the days of that leave in the period of the plan on screen.

Raising or writing the baseline is the maintainer's decision.

## Context

- The scenarios are in `tests/perf/scenarios.ts`.
- The edits are `applyEdit` in `src/engine/file/edit.ts`; the iCal read is `readIcs` in `src/import/ical/read.ts`, and the source built from it is `sourceFromIcs` in `src/engine/file/ics-source.ts`; the other plan's read is `Session.otherPlanRead`, the move `Session.edit` and the settings check `Session.settingsCheck`, all in `src/ui/worker/session.ts`; the fingerprint is `fingerprint` in `src/engine/file/fingerprint.ts`; the events are `icsEvents` in `src/engine/export/ics-events.ts`, the text is `placeEvents` in `src/export/ics/place.ts` and `writeIcs` in `src/export/ics/write.ts`, the Typst export's files are `singleFile`, `projectFiles` and `zipStore` in `src/export/typst/`, the template images' read is `readTemplates` in `src/engine/file/read-templates.ts`, the template edits are `applyEdit` too, the difference between a plan and a rule set is `ruleSetDiff` in `src/engine/file/rule-set-diff.ts` and the update `applyRuleSetUpdate` in `src/engine/file/rule-set-update.ts`, the load of a template file is `loadTemplate` and `templateCalls` in `src/ui/print/typst/load.ts`, the request is `Session.icsEvents`, and the read back is `readOwnIcs` in `src/import/ical/own.ts`; a source's events are `sourceEvents` in `src/engine/export/source-events.ts`, placed by `placeSourceEvents`, and their request is `Session.sourceIcsEvents`; the leave overview's rows and lines are `overviewRows` and `overviewLines` in `src/engine/export/overview.ts`, and their request is `Session.printOverview`.
- The gate is described in `AGENTS.md` ("Performance").

## Acceptance criteria

- [x] The five entries `edit:settingsLimitsPlan`, `edit:sourceAddLimits`, `ics:readLimits`, `icsSource:readLimits` and `otherPlanRead:limitsPlan` are written, and the existing entries are unchanged.
- [x] The maintainer has approved writing the entries of `session:sourceMoveLimits`, `settingsCheck:limitsPlan`, `fingerprint:limitsPlan`, `icsEvents:longRun`, `icsWrite:longRun`, `icsRequest:longRun`, `ownIcs:longRun`, `write:compactPlan`, `sourceEvents:longRun`, `sourceIcsRequest:longRun`, `overview:longRun`, `printRequest:longRun`, `typstData:longRun`, `typstWrite:longRun`, `typstWrite:images`, `readTemplates:images`, `templateEdit:add`, `templateLoad:large`, `templateImage:encode`, `ruleSetDiff:limits` and `ruleSetUpdate:limits`.
- [x] `npm run perf -- --update` has written only these twenty-one new entries, and the existing entries are unchanged.

## Notes

The worker's paths that grow with their input and had no scenario of their own, a source move through `Session.edit` and `Session.settingsCheck`, now have `session:sourceMoveLimits` and `settingsCheck:limitsPlan`. Each run also opens its plan, so the read and the first computation are part of the count.

The input of `ics:readLimits`, and with it of `icsSource:readLimits`, covers timed repeats, `EXDATE`, `RDATE`, `RECURRENCE-ID` overrides that share a UID with their repeats, a file `VTIMEZONE`, simple weekly series that reach past the read window, which the reader walks whole, and simple yearly repeats with an `EXDATE` in a year after the window.

Options:
- write the twenty-one entries at once;
- or wait for further scenarios of the next package.

Recommendation: write the twenty-one entries at once.

The maintainer approved the twenty-one entries on 30 November 2026. They were written with `npm run perf -- --update` and only they were added; the existing entries stayed as they were. In that run these existing scenarios counted differently from their entries (8 × / 16 ×): `read:manyDroppedEntries` +1.8 % / +1.3 %, `readAndCompute:limitsPlan` -0.8 % / +3.9 %, `check:earlyEasterRanges` -1.4 % / -0.2 %, `check:calendarRangesOffWeekday` +2.6 % / -0.4 %, `write:limitsPlan` +1.1 % / +1.1 %, `icsSource:readLimits` +2.6 % / +3.5 %; the others stayed within 1 %.
