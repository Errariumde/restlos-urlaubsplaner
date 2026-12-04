---
status: waiting
priority: 3
area: export, print
branch:
created: 2026-11-27
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Fill an employer's PDF form, and a CSV of the overview's rows

## Problem

Two ways to hand the leave overview to an employer are not in version 1:

- **A fillable PDF form:** many employers have a leave form as a PDF with fields (AcroForm). restlos could fill its fields with the overview's rows, the name and the allowance. That needs pdf-lib, a new package.
- **A CSV of the rows:** a file of the overview's rows (from, to, days, kind, note, left) for a mail merge or a spreadsheet.

## Context

- The leave overview: `docs/dev/en/reference/print.md`, "The leave overview" and "The leave overview sheet"; its rows come from `src/engine/export/overview.ts`.
- Until then, an employer's form is printed through an own Typst template, which the Vorlagen page of the print dialog loads and exports (`docs/dev/en/reference/typst-export.md`, "Own templates").
- A new package waits for the maintainer (`AGENTS.md`, "Decisions" under "Working style"; `docs/dev/en/reference/dependencies.md`).

## Acceptance criteria

- [ ] The maintainer has decided whether pdf-lib may be added, and whether a CSV of the rows is wanted.
- [ ] What is decided has a plan, or this issue is closed as `wontfix`.

## Notes

- **Options:** (a) both, with pdf-lib; (b) only the CSV, which needs no package; (c) neither, and the Typst templates stay the way for employers' forms.
- **Recommendation:** (b) first: the CSV is small, offline and needs no package. pdf-lib is a large dependency for one form, and a form's field names differ from employer to employer, so a mapping step would be needed too.
- **Questions for the CSV:** the separator (`;` for German spreadsheets, `,` for English ones) and the day amounts (decimal or fractions).
