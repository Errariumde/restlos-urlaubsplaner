---
status: open
priority: 3
area: ui, rule set editing
branch:
created: 2026-11-30
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Editing a rule set tries only one preview year

## Problem

"Regelwerk bearbeiten" in the open dialog of a rule set puts it on screen in the preview year that New's year select starts with. When the rule set's calendar sources hold more days than the reader's source-day limit in that year's computation window, the worker refuses the year (`sourceDays`) and the open dialog shows the refusal "too many source days". Another preview year might fit, but the user can't choose one: the year select is on the screen the refusal never reaches.

The case is rare: the limit is generous, and a rule set that passed the reader holds sources that fit its own computation. The refusal is honest, so nothing is lost; the rule set just can't be edited from this file.

## Context

- `#editRuleSet` in `src/ui/state/app.svelte.ts`: the year comes from `setupYear` of today's month, and a `sourceDays` refusal stops the engine and shows `limitExceeded` with `sources`.
- The worker keeps the rule set after a refused year, so another `editRuleSet` with another year works (`src/ui/worker/client.ts`, `editRuleSet`; `docs/dev/en/reference/rule-sets.md`, "The rule set on screen").
- The select "Vorschaujahr" and its years: `docs/dev/en/reference/rule-sets.md`, "On the page" under "The rule set on screen".

## Options

1. **Try the next years:** on a `sourceDays` refusal, try the other years of New's year select in order and open with the first that fits; the hint line names the year shown. Only when no year fits does the refusal show.
2. **Offer the year in the refusal:** the refusal in the open dialog gets a year select and a button to try again, while the worker keeps the rule set.

## Recommendation

Option 1: it needs no new control and no new text in the open dialog, and the user lands on the screen where the year select already is. It costs one source-day check per year tried, which the worker already makes.

## Acceptance criteria

- [ ] A rule set whose sources exceed the limit in the starting year but fit in another year of the select opens for editing.
- [ ] A rule set that fits in no year still shows the refusal.
- [ ] A test in `tests/ui-dom/state/app.test.ts` covers both.
