---
status: open
priority: 3
area: ui, recovery, rule set editing
branch:
created: 2026-11-30
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A rule set on screen has no recovery copy and no revision note

## Problem

A rule set opened with "Regelwerk bearbeiten" ("Edit rule set") is edited without a recovery copy and without a revision record ([File operations, Editing a rule set](../docs/dev/en/reference/file-operations.md#editing-a-rule-set)). When the tab crashes or the browser closes without the leave-page question, the unsaved changes to the rule set are lost.

Without a revision record, opening an older revision of a rule set gives no revision note either. Two devices that each open revision 3 of one rule set and save it both write a revision 4 with the same `id`, with different contents. Nothing warns on either device, and a plan updated from one of them takes the other for the same revision: the update's defaults for the same revision start every row unchecked ([Rule sets, The update](../docs/dev/en/reference/rule-sets.md#the-update)).

## Context

Both stores, their pages and their texts are built for plans: a copy's record holds a plan's base, the start screen's list and the restore name plans, and the revision notes speak of plans. A rule set is edited rarely and briefly, and the prompt before Close, Open and New and the browser's leave-page question still stand before unsaved changes. So the rule set editing left both out.

## Acceptance criteria

- [ ] A rule set on screen with unsaved changes keeps a recovery copy, which the start screen offers and restores as a rule set on screen.
- [ ] The revision record covers rule sets, with notes whose texts name a rule set: opening an older revision than the newest one seen on the device says so, and so does a save over a revision that was already saved from another file.
- [ ] The reference pages `files.md` and `file-operations.md` say so, and the e2e tests cover a restore.

## Notes

The page skips both on `PlanMeta.kind === "ruleSet"` (`#acceptRuleSet` and `save` in `src/ui/state/app.svelte.ts`); the worker refuses `fingerprint` and `snapshot` for a rule set on screen, which a recovery copy would need.
