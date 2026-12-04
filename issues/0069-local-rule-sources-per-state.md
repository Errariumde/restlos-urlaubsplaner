---
status: open
priority: 3
area: holiday data, New dialog
branch:
created: 2026-11-21
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Local rule sources per state

## Problem

A local rule that applies in more than one state lists the sources of every state. The New dialog's first step shows all of them below the rule, so a user in one state also sees another state's law. In the German data, the rule `corpusChristi` applies in Sachsen and Thüringen and lists the sources `sn-law`, `sn-corpus-christi` and `th-law`. Sachsen shows the Thuringian law, and Thüringen shows the two Saxon sources.

## Context

- The rule and its sources: `src/data/holidays/de.json`, the local rule `corpusChristi`.
- What the worker sends: `LocalRuleMeta` in `src/ui/worker/protocol.ts`, built by `setupData` in `src/ui/worker/session.ts`.
- Where they show: `src/ui/files/new/PlaceStep.svelte`.

## Acceptance criteria

- [ ] A local rule's sources say which states they belong to, in the holiday data or in `LocalRuleMeta`.
- [ ] The New dialog shows only the sources of the chosen state, with an e2e test for Sachsen and Thüringen.
- [ ] The holiday data's reference page and its format check follow the change.

## Notes

What the dialog shows today is correct and safe: every link is a real source of the rule. Only the state it belongs to isn't told apart.
