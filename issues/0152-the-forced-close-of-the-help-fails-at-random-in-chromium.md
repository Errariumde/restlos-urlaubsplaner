---
status: open
priority: 3
area: tests, e2e
branch:
created: 2026-12-04
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The forced close of the help fails at random in Chromium

## Problem

The e2e test "the forced close of the help leaves the dialog open" (`e2e/help-dialogs.spec.ts`) failed once in Chromium in each of two separate long e2e runs under load, on 3 and 4 December 2026. Both times the key `?`, pressed after the forced close, didn't open the dialog's help topic within the 20 s of `expect`: the topic's heading never got the focus. It passed on every rerun.

## Context

The test's steps:

1. It opens the component gallery's section `dialog` in German and light mode, and waits for the file dialog.
2. It clicks the dialog's question button and waits until the help topic's heading has the focus.
3. It closes the help dialog by force (`forceClose` from the e2e helpers), then waits until the help is hidden, the file dialog still shows and the question button has the focus.
4. It presses `?` and waits until the topic's heading has the focus again: this step failed.
5. It checks that the page reported no problems.

The step checks that the help's layer left the stack of layers when the help closed by force, so the key reads the file dialog's target again.

## Acceptance criteria

- The maintainer has chosen one of the options under "Notes", and it is done.
- The test passes in Chromium in repeated long e2e runs under load, or it is marked as flaky with the reason in the test.

## Notes

Options:

- Find the race: for example, the key may be pressed before the forced close has removed the help's layer, or before the focus has settled on the question button, so the key reaches the help's own layer without a target. A fix would wait for that state, not for time.
- Give step 4 a longer wait.
- Mark the test as flaky (Playwright's retries or an annotation) for the maintainer to decide.

Recommendation: find the race first; a longer wait only hides it.
