---
status: open
priority: 3
area: ui
branch:
created: 2026-11-29
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# One Escape in a popover closes the dialog below in WebKit

## Problem

In WebKit, one Escape in a popover inside a modal dialog closes the popover and the dialog below it.

Steps, in the component gallery (`npm run build:gallery`, then `dist-gallery/gallery.html` in WebKit, such as Playwright's WebKit or Safari):

1. Open the section "dialog". Its dialog "Datei öffnen" ("Open a file") shows.
2. Press "Optionen" ("Options") in the dialog. The menu "Dateioptionen" ("File options"), a popover inside the dialog, opens and has the focus.
3. Press Escape once.

What happens: the menu and the dialog "Datei öffnen" both close.

What should happen: the one Escape closes only the menu, the dialog stays open, and the focus goes back to "Optionen". A second Escape closes the dialog. Chromium and Firefox behave this way.

## Context

- Found with the help in the dialogs: the gallery's dialog section got a menu for the tests of the key `?`. The test "? with a menu open does nothing" in `e2e/help-dialogs.spec.ts` closes the menu by its item instead of by Escape for this reason.
- Only the gallery has a popover inside a modal dialog. No dialog of the app has one, so users don't meet it.
- The popover is `src/ui/controls/Popover.svelte`, the dialog `src/ui/controls/Dialog.svelte`.

## Acceptance criteria

- [ ] In WebKit, one Escape in a popover inside a modal dialog closes only the popover, and the focus goes back to the popover's button.
- [ ] An e2e test checks this in Chromium, Firefox and WebKit, and the test "? with a menu open does nothing" closes the menu by Escape.

## Notes

- The cause may be WebKit's close watcher handling for a popover over a modal dialog. A fix in the page could stop the Escape's `keydown` in the popover, or ignore the dialog's `cancel` event that follows the popover's close within the same key press.
