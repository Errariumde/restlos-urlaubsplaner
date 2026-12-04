---
status: done
priority:
area: docs
branch: wp-new-plan
created: 2026-11-07
closed: 2026-11-21
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Keep what matters from the AI design documents

## Problem

`docs/superpowers/` holds 16 design and plan documents written with AI tools: eight designs and eight plans from 2026-10-17 to 2026-11-08. Nothing in the repository links to them any more, and they may disappear at any time (`AGENTS.md`, "Text in the repository"). Some of them may still hold reasons or results that are written nowhere else. The files read for this issue also include the design of the documentation rework (2026-11-14), which sits in the same folder.

## Context

- Already moved out: the feasibility results (`docs/feasibility.md`) and the UI rulings that still describe behaviour (the UI reference pages under `docs/dev/en/reference/`: `calendar-views.md`, `calendar-interaction.md`, `day-cell.md`, `day-detail.md`, `screen-sizes.md`, `allowance-display.md`, `problems.md`, `colors.md`, `controls.md` and `accessibility.md`).
- The designs cover the holiday engine, the counting model, the file format, required and optional parts, CI, the feasibility tests, the UI main screen, and leave that costs only where it overlaps the working time with the leave bar in the plan's unit; the plans are the matching implementation plans.
- Only the maintainer may delete the folder or anything in it.

## Acceptance criteria

- [x] Each of the 16 files and the documentation rework design is read, and whatever still matters and isn't already in a page under `docs/dev/en/`, `docs/feasibility.md`, `docs/ai-tooling.md` or an issue is moved there, with its reason; never into `docs/SPEC.md`.
- [x] The maintainer decides whether the folder stays.

## Notes

Places worth a look first: the "Calls made in this design" sections, which list choices the maintainer was asked to check, and the numbered decisions of the CI design, whose outcome is in `docs/dev/en/reference/build-and-ci.md` and `docs/dev/en/explanation/build-and-ci-choices.md` but maybe not every reason.

The second criterion is the maintainer's to decide: does `docs/superpowers/` stay? Recommendation: keep it. The work package procedure (`docs/dev/en/howto/work-packages.md`) writes its designs and plans there, so the folder stays in use whatever happens to the older documents.

On 2026-11-21 the maintainer decided that `docs/superpowers/` stays: the work package procedure writes its designs and plans there, and nothing else links to it.
