---
status: open
priority: 3
area: settings
branch:
created: 2026-11-26
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Settings taken from another tab are not stored

## Problem

A tab whose device storage works takes the language, the mode, the shortcuts, the recovery copies' switch and the half-day times that another tab sets, but stores none of them (`#receive` in `src/ui/state/settings.svelte.ts` doesn't write). When the sending tab has no storage, the values are gone at the receiving tab's reload, while the hints of the half-day times say the app keeps them "on this device".

## Context

- `docs/dev/en/reference/settings.md` and `docs/dev/en/reference/files.md` on how settings reach other tabs.

## Acceptance criteria

- Either a tab with storage stores what it takes from a tab without, or the hints say what holds for that case; decided in the reference, with a test.

## Notes
