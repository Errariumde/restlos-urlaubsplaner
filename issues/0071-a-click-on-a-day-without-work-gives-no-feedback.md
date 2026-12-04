---
status: open
priority: 2
area: calendar, hint line
branch:
created: 2026-11-22
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A click on a day without work gives no feedback

## Problem

A click, or Space, on a day without required work changes nothing and says nothing. A first-time user reads that the click failed.

Steps: Chromium, 1280 × 800, German. Create a plan with "Neuer Plan": Berlin, the presets of step 2, an allowance of 30 days. The calendar starts with 1 January 2027, a holiday in every state. Click that day. The hint line keeps its resting text "Klicke auf einen Tag, um Urlaub einzutragen. …", and the cell stays "Feiertag Neujahr, kein Urlaub". Focus the same day and press Space: the same.

A new plan makes this visible first, because its first visible day is often a holiday, but it holds for every day without work in every plan, such as a weekend day.

## Context

- The hint line: `src/ui/calendar/HintLine.svelte`, with its place in `docs/dev/en/reference/screen-sizes.md`, "Hint line", and the resting text of a new plan in `docs/dev/en/reference/calendar-interaction.md`, "First steps". The line shows a result only for a change (`app.status`, `src/ui/calendar/status.ts`).
- The range rules leave a day without required work unchanged (`docs/dev/en/reference/calendar-interaction.md`, "Range rules").

## Acceptance criteria

- A click, a tap or Space on a day without required work shows a result line that names the day and says that no leave is needed there, for example "1. Januar: Feiertag – hier brauchst du keinen Urlaub." ("1 January: holiday – you need no leave here."), in both catalogs.
- The line replaces the resting text of a new plan, as a change's result does.
- The reference pages state it, and an e2e test covers a holiday and a weekend day.

## Notes
