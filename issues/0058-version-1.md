---
status: in-progress
priority: 1
area: project
branch:
created: 2026-11-20
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Version 1

## Problem

Version 1, the standard HTML, is not finished. Its scope is the planned scope of version 1 in `docs/dev/en/explanation/roadmap.md`, and every spec section whose status line says "planned for version 1".

## Context

Agents build version 1 in work packages, one after another, as `docs/dev/en/howto/work-packages.md` describes. They choose each package from this issue and the open issues.

## Acceptance criteria

- Every item of version 1 on `docs/dev/en/explanation/roadmap.md` is built.
- No spec section's status line says "planned for version 1"; the built parts are in reference pages.
- `npm run check` and `npm run test:e2e` pass.
- The release checklist (`docs/dev/en/howto/release.md`) passes up to the steps that are the maintainer's: tagging, pushing and publishing.
- Every decision and every check that only the maintainer can make is in an issue with status `waiting`.

## Notes

- Version 2, the Pro HTML with Typst as WebAssembly, is out of scope.
- Version 1 is done when the maintainer has merged the last work package; the agents' part ends when the acceptance criteria hold on the newest work package branch.
