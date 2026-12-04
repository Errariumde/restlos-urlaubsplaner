---
status: open
priority: 3
area: e2e, settings dialog
branch:
created: 2026-11-30
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A settings e2e test fails on the live line's no-break space

## Problem

The e2e test "an import with a field that can't be written leaves every field as it was stored" (`e2e/settings.spec.ts`, around line 331) checks the Settings dialog's live line with `toHaveText(/Settings last until you reload\.$/)`. The live line ends its text with a no-break space after every second message, so that a screen reader announces the same text again (`announced` in `src/ui/calendar/status.ts`, used with `liveCount` in `src/ui/settings/SettingsDialog.svelte`). When one more message than usual comes first, the text ends in "reload. " with that space, and the pattern's `$` doesn't match.

Seen once in WebKit during a full run with `--workers=1` under load, on 30 November 2026: received "The settings couldn't be stored. Settings last until you reload. " (with the no-break space at the end). The same spec passed alone right after (27 passed, 1 skipped), and the full WebKit run before it passed too. The app does what it should; only the test is too strict.

## Context

The hint line's e2e tests count the alternation on purpose (`e2e/rule-set-editing.spec.ts`, `recordHints`). This test only means the end of the message.

## Acceptance criteria

- [ ] The test accepts the live line's text with or without the trailing no-break space, for example with `/Settings last until you reload\.\s*$/`, and still fails on another message.
- [ ] Other e2e tests that match a live line's end with `$` are checked for the same case.

## Notes

A test-only change; no UI text changes.
