---
status: done
priority: 2
area: ui, controls, help
branch: wp-help
created: 2026-11-29
closed: 2026-11-29
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A dialog's opening leaves the day detail's help layer in WebKit

## Problem

In WebKit, a modal dialog that opens while a popover is open closes the popover without its `beforetoggle` and `toggle` events. `src/ui/controls/Popover.svelte` takes its layer off the stack that the key `?` reads only on these events, so the closed popover's layer stays on the stack, and its owner never hears of the close.

Steps, on the built file (`dist/restlos-urlaubsplaner.html`) in WebKit, such as Playwright's WebKit from the dev shell, with the UI in German, at 1280 × 800:

1. Open the example from the start screen ("Beispiel ansehen").
2. Focus the day 14 June 2027 in the calendar and press Enter. The day detail "Details für Montag, 14. Juni 2027" opens with the focus on "Ganzer Tag".
3. Press `?`. The help opens at the topic "Tagesdetail" and the day detail closes.
4. Press Escape. The help closes and the focus goes to the day.
5. Press `?` again.

What happens: the help opens at "Tagesdetail" again.

What should happen: with no layer open, the key opens the help's Contents page ("Inhalt"), as `docs/dev/en/reference/help.md`, "The key `?`", says. Chromium and Firefox do this.

## Context

- Seen on the branch `help-guides` on 2026-11-29: with a capture listener on `document` for `beforetoggle` and `toggle`, Chromium reports both events for the popover (`open` → `closed`) when the help's `showModal()` runs; WebKit reports only the help dialog's own events.
- The e2e tests "day detail: ? from the popover returns to the day" and "day detail: the key ? opens its topic" in `e2e/help-dialogs.spec.ts` fail in WebKit on this, in the step that presses `?` with no layer open (`expectNoLayerLeft`). They failed the same way on the tree of commit 216b3d7 (merge of the plan help-dialogs, the same tree as 391de33), so no change on the branch `help-guides` brought it in.
- Related: issue 0115 (one Escape in a popover closes the dialog below in WebKit), another difference of WebKit between a popover and a modal dialog.

## Acceptance criteria

- [x] In WebKit, after the steps above, the key `?` opens the Contents page, and Enter on the day opens the day detail again.
- [x] Both day detail tests in `e2e/help-dialogs.spec.ts` pass in Chromium, Firefox and WebKit.

## Notes

- Done this way: `Dialog.svelte` and `Sheet.svelte` call `hidePopoversBefore` in `src/ui/controls/modals.svelte.ts`, which hides the open popovers with `hidePopover()` before their `showModal()`, apart from one that holds the dialog, and before the dialog notes the element to give the focus back to. The spec's `showModal()` hides them anyway; `hidePopover()` fires the events in every browser. Every modal dialog goes through this, so the whole e2e suite has to pass after it.
- Another: the layer of a popover leaves the stack when its element no longer matches `:popover-open`, read in `topLayer()`. That leaves the owner's `open` set, so the popover may not open again.
- Not the cause of the leave bar's drag failing in WebKit on the branch `help-guides`, found on 2026-11-29. That one came from the placement: on a page that scrolls, WebKit doesn't flip an anchored popover that runs past the window's bottom, and the day detail's taller heading row with the "?" pushed the leave bar below the window's edge, where the mouse reached nothing. `Popover.svelte` now places such a popover by script. The missing toggle events here were a separate WebKit difference. With them, the popover's reset of its script placement on close now runs in WebKit too.
