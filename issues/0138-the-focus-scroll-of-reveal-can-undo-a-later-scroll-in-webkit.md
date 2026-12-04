---
status: open
priority: 3
area: controls, dialogs
branch:
created: 2026-12-02
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The focus scroll of reveal can undo a later scroll in WebKit

## Problem

`reveal()` in `src/ui/controls/reveal.ts` focuses a field that shows an error and then scrolls the field's wrapper (`.field`, or a radio group's fieldset) into view, nearest. WebKit scrolls to a focused element a frame later. That late scroll can undo the wrapper's scroll and any scroll the caller makes after `reveal()`. In a field taller than its scroll box, with the error below the control, the error can then end out of view.

## Context

The list of the rule sets from restlos in New (`src/ui/files/new/BundledPage.svelte`) works around it: its field error focuses the first radio with `focus({ preventScroll: true })`, then scrolls the group's fieldset and the error into view. Its e2e test at 375 × 740 (`e2e/new-bundled.spec.ts`) passes in WebKit.

The other callers of `reveal()` are unchecked in WebKit for such a field:

- the steps of `src/ui/files/NewDialog.svelte`;
- `src/ui/files/new/NextPage.svelte`, the next period's page;
- `src/ui/plan/PlanSettingsDialog.svelte`, the Plan settings dialog.

## Acceptance criteria

- Each caller checked in WebKit at 375 × 740 with a field taller than its scroll box and its error below the control.
- `reveal()` changed, or the callers fixed, where the error ends out of view.
- An e2e test for one such field.

## Notes

A likely change is `focus({ preventScroll: true })` inside `reveal()` before the wrapper's scroll, as the list of the rule sets from restlos does. The focused control can then sit above the box's edge, which needs the same check as there (WCAG 2.4.7, focus visible).
