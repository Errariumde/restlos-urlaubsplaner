---
status: open
priority:
area: repository, tests
branch:
created: 2026-11-08
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# "Review Focus" pointers in code and tests

## Problem

Comments and test names still point to "Review Focus 1" to "Review Focus 5", numbered points of a review that isn't in the repository. A reader can't look them up, and `AGENTS.md` ("Text in the repository") forbids pointers to reviews. The reference check (`scripts/reference-rules.ts`) doesn't catch this form, so it passed.

Found on 2026-11-09 with `grep -rn "Review Focus" src tests e2e`; the lines as of 2026-11-21:

- `e2e/narrow.spec.ts:4`
- `tests/engine/file/read-contract.test.ts:52, 235` (test names)
- `tests/engine/file/read-envelope.test.ts:22, 83, 96` (test names), `122`
- `tests/engine/file/read-plan.test.ts:126` (a test name)
- `tests/engine/file/read-sources.test.ts:327` (a test name)
- `tests/engine/file/text.test.ts:44` (a test name)
- `tests/ui/calendar/range.test.ts:120, 129, 143, 195`
- `tests/ui/worker/client.test.ts:96, 113, 323`
- `tests/ui/worker/session.test.ts:67`

## Context

- `scripts/reference-rules.ts` (`FORBIDDEN`) and its test `tests/scripts/reference-rules.test.ts`.
- `AGENTS.md`, "Text in the repository": write the reason or the rule itself.

## Acceptance criteria

- [ ] Each pointer is replaced by the rule or the reason it stands for, or removed where the comment already says it.
- [ ] The reference check fails on "Review Focus" followed by a number, with a test; done issues and `docs/superpowers/` stay exempt as for the other patterns.
- [ ] `npm run check` passes.

## Notes

The one in `src/ui/calendar/gestures.svelte.ts` was removed with the edge autoscroll (its sentence already stated the rule), and the one in a test name of `tests/engine/counting/leave.test.ts` ("places a span by day position, not by work block") was dropped, as the name already says it. The one in `src/ui/worker/client.ts` was removed with the work on saving files, as its sentence already states the rule.

### What the numbers stand for

The numbers mean different things in the engine's file tests and in the UI's tests; the pointer's file tells which list applies. Replace each pointer by the rule it stands for.

In the file reader and its tests (`tests/engine/file/`):

1. A leading byte-order mark, as Windows Notepad writes it, is ignored.
2. A German decimal comma (`"0,5"`) or a date that doesn't exist (`"2027-02-29"`, `"2027-2-3"`) drops and reports the entry. It never crashes and never becomes 0.
3. Huge numbers (`"99999999999999999999"`, `1e300`) are refused as invalid core values, never read as `Infinity` or rounded.
4. Length limits count code points, so 200 emoji are a valid name and 201 are not.
5. Other-plan spans are day positions, not work-block positions, so a span covers the same clock time in two plans with different contracts.

In the UI's gestures, worker client and narrow layout (`src/ui/worker/client.ts`, `e2e/narrow.spec.ts`, `tests/ui/`):

1. A drag that ends outside the grid (over the toolbar, outside the window, or by `pointercancel`) applies or discards exactly once.
2. A stale worker answer never overwrites a newer preview, and an apply wins over pending previews.
3. A range across a tile gap or past the period end.
4. A gesture that changes nothing adds no undo step and doesn't mark the plan changed.
5. At 375 px in the long pseudo-locale there is no horizontal page scroll, and every toolbar control is visible or in "More".
