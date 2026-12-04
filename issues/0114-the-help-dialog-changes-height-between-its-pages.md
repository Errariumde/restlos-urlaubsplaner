---
status: open
priority: 3
area: ui
branch:
created: 2026-11-28
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The help dialog changes height between its pages

## Problem

The help dialog (`src/ui/help/HelpDialog.svelte`) takes the height of its page, up to the Dialog control's 85 % of the window. In a window of 1280 × 800 px, open the help from the start screen with "Hilfe": the Contents page lists two topics, so the dialog is short. Follow „Tastenkürzel“: the topic fills the dialog to 85 % of the window's height. The dialog is centred, so its bar with "Zurück", "Inhalt" and "Schließen" moves down. Press "Inhalt": the dialog shrinks again and the bar moves up. A mouse user who alternates "Inhalt" and "Zurück" has to find the buttons again after each click.

What should show: the bar stays where it is between pages, so the next click lands on the same place.

## Context

- The dialog's size: `docs/dev/en/reference/help.md`, "The dialog" ("Phones"), and `src/ui/controls/Dialog.svelte`.
- The bar keeps the space of a hidden button (`src/ui/help/HelpBar.svelte`), so the buttons don't move sideways; only the height changes.
- The steps above were seen while Contents listed two topics. With 23 topics, Contents is long and a short topic, such as `firefox-saving`, is short, so the jump is expected the other way: from Contents to a short topic the dialog shrinks, and the bar moves up. Re-check the steps with Contents and a short topic before working on this.

## Acceptance criteria

- [ ] The help dialog's bar stays at the same height in the window between Contents and a topic at 1280 × 800 px, or the reference says why it moves.
- [ ] `docs/dev/en/reference/help.md` states the dialog's block size.

## Notes

Options:

- **A fixed block size for the help dialog**, such as `block-size: min(85dvh, …)`: the bar never moves, at the cost of empty space under a short page.
- **Leave it:** once Contents lists all topics, it is about as tall as a topic, and the jump is gone.

Recommendation: the fixed block size, since a short topic page has the same effect as a short Contents page.
