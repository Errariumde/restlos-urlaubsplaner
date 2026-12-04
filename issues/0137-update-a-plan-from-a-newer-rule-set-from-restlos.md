---
status: open
priority: 3
area: rule sets, New dialog
branch:
created: 2026-12-01
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Update a plan from a newer rule set from restlos

## Problem

A plan made from a rule set from restlos records that rule set's `id` and `revision` in its `ruleSet`. When a later version of restlos brings a newer revision of the same rule set, for example after a new collective agreement, the plan can't take the changes: "Regeln aus Regelwerk aktualisieren…" ("Update rules from rule set…") takes only a picked file, and the app offers no way to get the bundled rule set as a file.

## Context

- The rule sets from restlos are offered in New ("Regelwerk von restlos"); the list comes from the page's `rule-sets` data block.
- The update: `docs/dev/en/reference/rule-sets.md`, "The difference" and "The update"; `relation` is `newer` when the plan's `ruleSet` has the same `id` with a lower `revision`.

## Acceptance criteria

- A plan whose `ruleSet` names a rule set from restlos with a lower `revision` than the bundled one can take the newer revision's changes through the update dialog, without a file.
- The reference and the help describe how the plan learns that a newer revision exists.

## Notes

Not part of version 1. Options: the update dialog offers the bundled rule set of the same `id` beside "choose a file"; or the open plan shows a hint when the bundled revision is newer.
