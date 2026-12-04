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

restlos now ships its own readings of six collective agreements and practices as the rule sets from restlos (`examples/rules/`, `BUNDLED_RULE_SETS` in `scripts/build/vite-restlos.ts`), each with its sources and the warning to check it against one's own contract, with no guarantee (`docs/dev/en/reference/new-plan.md`, "Rule sets from restlos"). This is relevant to the pending decision on a legal check.

The wording of the local rules comes from the spec's "Region tree and German special cases", which asked for a legal proofreading of "applies at my place of work" before publication. New ships the wording as it is until then.

## Acceptance criteria

- [ ] The npm package name is checked (only if restlos is published on npm).
- [ ] A trademark search for "restlos" is done (DPMA register).
- [ ] The maintainer has decided whether a one-time legal check is needed before the first publication, and recorded the decision here.
- [ ] The wording of the local rules in the New dialog is proofread legally: a local holiday applies at the place of work, not at the place of residence (the rule texts `localRule.*.help` and the summary's "Arbeitsort", `docs/dev/en/reference/new-plan.md`).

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
