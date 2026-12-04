---
status: done
priority: 2
area: help, start screen, recovery copies, e2e
branch: help-guides
created: 2026-11-29
closed: 2026-11-29
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# "Mehr dazu" on a refused recovery copy opens no help

## Problem

The e2e test "files: Mehr dazu on a refused recovery copy opens its section over the dialog" (`e2e/help-dialogs.spec.ts`) fails in Chromium, Firefox and WebKit on the branch `help-guides` at commit c78f107 and after it. In Chromium it failed three times out of three when run alone.

Steps of the test, on the built file with the UI in German:

1. A recovery copy of the example whose `schema` is `restlos/2`, a newer version, is put into the browser's storage, and the page reloads.
2. On the start screen, "Wiederherstellen: „Plan“" opens the dialog "„Plan“ wiederherstellen". It shows "Diese Kopie ließ sich nicht wiederherstellen." and the sentence of a newer version, with the button "Mehr dazu" ("Mehr dazu: Abgelehnte Dateien").
3. A click on "Mehr dazu".

What happens: the help doesn't open. The dialog "„Plan“ wiederherstellen" stays open with the focus on "OK", and after 20 s the help's heading "Abgelehnte Dateien" is still not found.

What should happen: the help opens over the dialog at the section "Abgelehnte Dateien" of the topic `files`, as `docs/dev/en/reference/help.md`, "Entry points", says for "Mehr dazu".

## Context

- What was seen while tracing the test in Chromium:
  - `document.elementFromPoint` at the centre of "Mehr dazu" gives that button, so nothing covers it.
  - A click and focus listener on `document`, in the capture phase, set up just before Playwright's click, recorded nothing within a second after it.
  - An `evaluate` that clicked the button itself and then waited 300 ms with `setTimeout` never returned. Earlier `evaluate` calls, and one after a `waitForTimeout`, did return.
  - The page reported no console error and no uncaught error.

  This looks as if the page's main thread is starved after the refused restore. It is a reading of the trace, not a finding.
- The same test passed in Chromium at commit f9d0c3b. Since then, 5d4c70d added the tutorial's button "Neu hier? Erste Schritte" on the start screen (`src/ui/screens/StartScreen.svelte`), the link look of `Button` (`src/ui/controls/Button.svelte`, `src/ui/controls/control.css`) and the topic `first-plan`. No other code changed. Whether 5d4c70d causes this is unchecked.
- The test "files: Mehr dazu in the refusals newerSchema and settingsFile opens its section over the dialog", the same refusal from the Open dialog on the main screen, passes.
- The same run in WebKit also failed four other tests of `e2e/help-dialogs.spec.ts`: "new-plan: a rule set's steps open its section", "new-plan: a rule set without a state opens its section on the place step too" (the step's heading was not focused), "day detail: ? from the popover returns to the day" and "day detail: the key ? opens its topic" (the help's Contents heading was not found). All five failed again when run alone with one worker. Whether they relate to this one, or to issue 0115 (one Escape in a popover closes the dialog below in WebKit), is unchecked.

## Acceptance criteria

- [x] The cause is found, with the commit that brought it in.
- [x] "Mehr dazu" on a refused recovery copy opens the help at "Abgelehnte Dateien", and Escape gives the focus back to "Mehr dazu", in Chromium, Firefox and WebKit.
- [x] `e2e/help-dialogs.spec.ts` passes in all three browsers, or each WebKit failure that remains has an issue of its own.

## Notes

Found while running `e2e/help-guides.spec.ts`, `e2e/help-dialogs.spec.ts` and `e2e/help.spec.ts` on the branch `help-guides` on 2026-11-29.

## Resolution

The test was wrong, not the app. Its click on "Mehr dazu" came about 280 ms after its click on "Wiederherstellen: „Plan“" and about 11 px from it, after the dialog "„Plan“ wiederherstellen" had opened. That is the second press of a double one, which does nothing by design (`docs/dev/en/reference/calendar-interaction.md`, "Double press"): the app's capture listener on `window` stops all of its events, so no listener on `document` saw them.

- 5d4c70d (the tutorial and its link on the start screen) brought it in: the link "Neu hier? Erste Schritte" makes the start screen taller, and its centred content moved "Wiederherstellen" 22 px up, from 31 px to 11 px away from where "Mehr dazu" shows. Without the link's two lines in `src/ui/screens/StartScreen.svelte`, the test passed.
- The wait that "never returned" in the trace was the test's own: `patientLookUps` in `e2e/helpers.ts` makes every 300 ms timer of the page wait 20 s. The page's main thread was not busy.
- The fix: the test waits out the double press (`afterDoublePress`) before it presses "Mehr dazu".
- The four other WebKit failures of `e2e/help-dialogs.spec.ts` have other causes, and failed the same way on the tree of 216b3d7 (merge of the plan help-dialogs): issue 0117 (a dialog's opening leaves the day detail's help layer in WebKit) and issue 0118 (a rule set's first step heading misses the focus in WebKit).
