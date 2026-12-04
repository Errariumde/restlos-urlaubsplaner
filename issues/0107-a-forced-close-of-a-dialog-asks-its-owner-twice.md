---
status: done
priority: 2
area: ui, dialogs
branch: wp-exports
created: 2026-11-27
closed: 2026-11-27
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A forced close of a dialog asks its owner twice

## Problem

Chromium and Firefox ESR close a modal dialog on an Escape that follows another Escape without a click or key in between: they send a `cancel` event the page can't prevent (`cancelable` is false), then `close`. `src/ui/controls/Dialog.svelte` asks the owner for both: `handleCancel` calls `onescape()` whatever the event's `cancelable`, and `handleClose` calls it again for a close it didn't make. A dialog with pages therefore takes two steps back for one Escape:

- On the print dialog's "Vorlagen" page, the first call goes back to the main page and the second closes the dialog, so the focus lands on "Datei" or "Mehr" instead of "Vorlagen…". With `stays` set, the dialog still closes, because `open` is already false.
- In a confirmation on that page, one forced Escape cancels the confirmation and leaves the page.

Seen in Chromium every time after a long walk with many Escapes, and in firefox-esr 153.5.1 in 3 of 12 keyboard tries. print.md ("Leaving") and controls.md (`stays`) describe one step back, which the app doesn't do for this sequence.

## Context

The e2e test "a close the browser forces is Escape" in `e2e/typst-templates.spec.ts` calls only `dialog.close()`, so it passes on a path the browsers don't take. `e2e/restore.spec.ts` and `e2e/gallery.spec.ts` test forced closes the same way.

## Acceptance criteria

- [x] `Dialog.svelte` asks the owner once for a cancel the page can't prevent followed by `close` (for example: `handleCancel` returns without asking when `event.cancelable` is false, and `handleClose` asks).
- [x] The e2e tests of forced closes send `new Event("cancel", { cancelable: false })` before `close()`, in the print dialog's Vorlagen page and confirmation, and in the specs that test `stays` today.
- [x] print.md and controls.md stay true for this sequence.
- [x] The comment lines over 120 characters at `src/ui/print/print-dialog.svelte.ts:595`, `src/ui/print/typst/schema.ts:290` and `src/ui/print/typst/readme.ts:12` are wrapped.

## Notes

Every dialog that uses `Dialog.svelte` with more than one level (pages, confirmations) is affected, not only the print dialog.
