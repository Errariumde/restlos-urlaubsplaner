---
status: wontfix
priority: 3
area: engine (file format, other plans)
branch:
created: 2026-10-23
closed: 2026-11-30
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The Error list of a refused other plan

## Problem

`readFile` now refuses a file whose own parts are broken with `invalidCore` together with every Error it found, so the open dialog can list them all. `importOtherPlan` passes on only the refusal, not that list: importing a hand-written plan as "Leave from another plan" can say only that the file is refused, not where.

## Context

`src/engine/file/other-plan.ts`, `importOtherPlan`: `if (!read.ok) return { ok: false, refusal: read.refusal };`. Noticed when a refused file started to list every Error: that change reached `ReadResult` but not `OtherPlanImport`.

## Acceptance criteria

- [ ] It is decided whether the import shows the Error list of a refused plan, or only says that the plan can't be read and should be opened to fix it.
- [ ] If it shows the list: the refused branch of `OtherPlanImport` carries the reader's `report`, `docs/dev/en/reference/file-format.md` (Leave from another plan) says so, and a test covers it.

## Notes

Closed on 2026-11-30 as a duplicate of issue 0081 (the other plan's refusal `invalidCore` points to a list that isn't there), which describes the same gap in `importOtherPlan` with its options and a recommendation.
