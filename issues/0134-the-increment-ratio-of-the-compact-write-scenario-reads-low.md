---
status: waiting
priority: 3
area: tests (performance gate)
branch: tooling-gate
created: 2026-12-01
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The increment ratio of the compact write scenario reads low

## Problem

The perf gate (`npm run perf`) runs every scenario at 4×, 8× and 16× its base size and fails a scenario whose increment ratio (work16 − work8) / (work8 − work4) is over its limit (`INCREMENT_LIMIT` in `scripts/perf-verdict.ts`). The scenario `write:compactPlan` writes a plan whose indented text is over the reader's size limit, so the writer writes it again without indentation. Its input at 8× (1000 notes of 4000 `€`) and 16× (2000 notes) crosses that limit; its input at 4× (500 notes) stays under it, so at 4× the writer writes the indented text only.

The work added from 4× to 8× therefore holds the whole compact pass of the 8× run, and the ratio comes out low: 1.55 where linear work gives about 2 (1.56 with the tools of nixos-26.11, measured on 2026-12-03). A step that grows faster than linear in the compact pass would raise the ratio less than in other scenarios, so the increment check is blind to part of it. The growth check (work16 / work8 at most 2.2) and the 5 % budget against `tests/perf/baseline.json` still apply.

No input at 4× can cross the limit while the inputs at 8× and 16×, which the baseline counted, stay byte for byte as they are: the note bytes make most of the text, and padding only the 4× input would add work at 4× that the larger inputs don't have.

## Context

Branch `tooling-gate`, where the increment ratio of issue 0019 (the growth check of the performance gate is not sensitive enough) was built; the scenario and its comment are in `tests/perf/scenarios.ts` (`COMPACT_NOTES`).

## Acceptance criteria

- The maintainer chooses an option below.
- With option 1: the scenario's inputs cross the limit at all three sizes, `npm run perf -- --update` writes its new counts with the maintainer's approval, and the guard in the scenario requires compact output at every size again.

## Notes

Options:

1. **New inputs at all three sizes:** inputs whose indented text is over the limit already at 4×, for example with longer notes. The counts at 8× and 16× change, so the baseline entry needs the maintainer's approval.
2. **Leave it:** the scenario keeps its low ratio; growth and the budget cover it.

Recommendation: option 1, since a scenario whose increment ratio measures a different path at 4× weakens the check the gate was given for exactly this kind of step; the baseline update of 2026-12-03 for issue 0127 (perf baselines for the note and override edits) and the nixos-26.11 tools went without it, so option 1 now needs an approved baseline update of its own.
