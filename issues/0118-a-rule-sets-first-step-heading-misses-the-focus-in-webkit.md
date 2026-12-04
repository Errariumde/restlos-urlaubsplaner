---
status: done
priority: 2
area: ui, New dialog, controls
branch: wp-help
created: 2026-11-29
closed: 2026-11-29
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A rule set's first step heading misses the focus in WebKit

## Problem

In WebKit, when the New dialog opens again on a rule set's first step, the focus stays on the dialog's "?" instead of the step's heading.

Steps, on the built file (`dist/restlos-urlaubsplaner.html`) in WebKit, such as Playwright's WebKit from the dev shell, with the UI in German, at 1280 × 800, without File System Access (the file input picks the file):

1. On the start screen, press "Neuer Plan".
2. Press "Aus Regelwerk-Datei…" and pick `examples/rules/beispiel-gmbh.regeln.json`.
3. In the dialog "beispiel-gmbh.regeln.json öffnen", press "Plan damit anlegen".

What happens: the New dialog shows "Schritt 1 von 2: Deine Arbeitszeit", and the focus is on "Hilfe zu „Neuer Plan“".

What should happen: the focus is on the heading "Schritt 1 von 2: Deine Arbeitszeit", as `docs/dev/en/reference/new-plan.md` says for each step. Chromium and Firefox do this.

## Context

- Seen on the branch `help-guides` on 2026-11-29. A wrapper around `HTMLElement.prototype.focus` showed that `src/ui/controls/Dialog.svelte` does call `focus()` on the heading right after `showModal()`, on a heading that is on the page and inside the open dialog, and that WebKit then leaves the focus on the "?", which `showModal()` focused. When the wrapper also called `checkVisibility()` on the element first, which brings the style up to date, the heading took the focus. So WebKit seems to judge the heading not focusable from style that is not up to date yet, right after the dialog's content changed and the dialog opened.
- The e2e tests "new-plan: a rule set's steps open its section" and "new-plan: a rule set without a state opens its section on the place step too" in `e2e/help-dialogs.spec.ts` fail in WebKit on this. They failed the same way on the tree of commit 216b3d7 (merge of the plan help-dialogs, the same tree as 391de33), so no change on the branch `help-guides` brought it in.

## Acceptance criteria

- [x] In WebKit, after the steps above, the step's heading has the focus.
- [x] Both tests in `e2e/help-dialogs.spec.ts` pass in Chromium, Firefox and WebKit.

## Notes

- One way: `Dialog.svelte` checks after its `focus()` whether the element took the focus, and else tries once more after the next frame. Every modal dialog goes through this, so the whole e2e suite has to pass after it.
- Done another way: `Dialog.svelte` sets `autofocus` on the element it chooses for the first focus just before `showModal()` and removes it right after, so `showModal()` focuses that element itself, with the style brought up to date, and the "?" never takes the focus first. No `focus()` follows; the tests pass without one in all three browsers.
