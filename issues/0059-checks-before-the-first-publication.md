---
status: waiting
priority: 3
area: project
branch:
created: 2026-11-20
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Checks before the first publication

## Problem

Some checks have to be done once before restlos is published for the first time. They are not done yet.

## Context

The items came from `docs/SPEC.md`. Phase 3 of issue 0055 (move the spec into the docs) cut the parts that held them:

- the npm package name and the trademark search, which "Stages, risks, decisions" listed as still to check at project start;
- the legal check, from the "License:" paragraph of "Goals and scope": restlos gives no legal advice, and a one-time check before the first publication was suggested if doubts remain.

## Acceptance criteria

- [ ] The npm package name is checked (only if restlos is published on npm).
- [ ] A trademark search for "restlos" is done (DPMA register).
- [ ] The maintainer has decided whether a one-time legal check is needed before the first publication, and recorded the decision here.

## Notes

The trademark search and the decision on a legal check are the maintainer's; agents work around them (`AGENTS.md`, "Decisions"). The npm name check needs no decision.

- **Trademark search.**
  - Question: which registers does the search for "restlos" cover?
  - Options: (a) the DPMA register only, as the criterion says; (b) the DPMA register and the EU trade mark register, since an EU mark also applies in Germany.
  - Recommendation: (b); it costs only a second search, and the result is recorded here.
- **Legal check.**
  - Question: is a one-time legal check needed before the first publication?
  - Options: (a) none; (b) a one-time check.
  - Recommendation: decide after the trademark search, and have a check only if the search finds a conflicting mark.
