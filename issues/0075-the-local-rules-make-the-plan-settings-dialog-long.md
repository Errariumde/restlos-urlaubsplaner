---
status: open
priority: 3
area: plan settings dialog, New dialog
branch:
created: 2026-11-22
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The local rules make the Plan settings dialog long

## Problem

In the Plan settings dialog the state's local rules come with their explanations and legal sources in full. For a Bavarian plan the two local rules with their explanations and three links fill most of the first screen, and "Arbeitszeit" starts on the second. The dialog is about four screens tall at 1280 × 800 and five at 375 × 740, so the fields below the place are hard to reach.

Steps: open the example ("Beispiel ansehen"), then "Plan" → "Planeinstellungen…", at 1280 × 800 and at 375 × 740.

## Context

- `docs/dev/en/reference/plan-settings.md`, "Form": the place fields are New's (`PlaceStep` in `src/ui/files/new/PlaceStep.svelte`).
- `docs/dev/en/reference/new-plan.md`, "Place": the same fields on step 1 of New, where they are one step of three.

## Acceptance criteria

- A design decision on how the local rules show in the Plan settings dialog and in New's step 1, recorded in the reference pages.
- If the decision shortens them, the first screen of the Plan settings dialog reaches "Arbeitszeit" at 1280 × 800.

## Notes

Option: show each rule's explanation and sources behind a disclosure such as "Mehr dazu", with the rule's checkbox and name always visible. Changing `PlaceStep` changes New's step 1 as well, so the choice is a design call for both dialogs.
