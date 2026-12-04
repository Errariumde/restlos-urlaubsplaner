---
status: done
priority: 2
area: calendar sources, UI
branch: wp-calendar-sources
created: 2026-10-19
closed: 2026-11-23
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Check the source-day limit before adding an imported source

## Problem

The reader refuses a plan file whose calendar sources give more than 50,000 days over the computation window (`limitExceeded` with `sourceDays`). Adding a source to a plan near this limit, for example an imported "Leave from another plan" with up to 2000 entries or an iCal import with repeating entries, produces a plan the app can save but then refuses to read.

## Context

- `expandSources` in `src/engine/file/model.ts` and its check in `readFile` (`src/engine/file/read.ts`); the limits are in `src/engine/file/limits.ts` and `docs/dev/en/reference/file-format.md`, "Limits".
- `importOtherPlan` in `src/engine/file/other-plan.ts` checks only the 2000-entry limit of the one source it creates, not the plan it is added to.
- Noticed on the `file-format` branch.

## Acceptance criteria

- [x] Before the app adds a source (any type, imported or created by hand), it checks the plan against the reader's limits: source days in total, entries per source, number of sources.
- [x] When the result would exceed a limit, the source is not added and the user gets a message.
- [x] A test adds a source to a plan just below the source-day limit and checks that it is refused.

## Notes

Adding entries to an existing source and lengthening the plan period (a longer computation window) can reach the same limits; the same check fits there.

A second route: a rule set is read without the source-day check, because it has no period and so no computation window. A plan made from it with "New → From rule set" can exceed the limit and become unreadable after saving, so the UI must check the new plan there too.

### Done

- The edit model checks every added or replaced source against the reader's limits: `sources`, `entries` and `except` of the source, and `sourceDays` of all sources in the period's computation window (`applyEdit` in `src/engine/file/edit.ts`). The Kalenderquellen dialog names each refusal (`docs/dev/en/reference/calendar-sources.md`, "Adding" and "Adding and replacing"). `tests/engine/file/edit.test.ts` adds a source up to the source-day limit and refuses one day more.
- A longer period in the Plan settings is checked the same way (`sourceDays` of the `settings` edit).
- New from a rule set checks the rule set's sources in the new period: `planFromRuleSet` in `src/engine/file/new.ts` throws a `BuildError` with `reason: "sourceDays"`, which New shows as "Der Zeitraum ist zu lang. Wähle einen kürzeren Zeitraum." (`new.failed`); `tests/engine/file/new.test.ts` covers it. The next period checks the kept sources too (`nextPlanFile`).
- Editing entries of an existing source and a source created by hand aren't built yet; issue 0082 (entry editing, a source's type change, and a source without a file) keeps them, and its edits go through the same checks.
