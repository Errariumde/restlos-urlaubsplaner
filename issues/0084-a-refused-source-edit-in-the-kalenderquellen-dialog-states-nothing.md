---
status: open
priority: 3
area: calendar sources, UI
branch:
created: 2026-11-23
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# A refused source edit in the Kalenderquellen dialog states nothing

## Problem

When the worker refuses an edit of a row in the Kalenderquellen dialog, the dialog changes nothing and says nothing: the person doesn't learn that the action didn't happen, nor why.

- **Remove:** a refused `sourceRemove` leaves the row and its confirmation as they were, without a word.
- **Rename:** a rename refused for a reason other than `name` (a long name, which the name field's error states) leaves the old name, without a word.
- **Show, hide and move:** the same holds for a refused `sourceVisible` and `sourceMove`.
- **Another plan's add:** on the page for another plan's leave, an add after the worker lost its kept read is answered with `failed` without a reason. The page then stays without a word, while the main screen shows the engine error.

None of these refusals can happen with today's edit model: `applyEdit` (`src/engine/file/edit.ts`) has no `EditFailure` for a remove, a show, a hide, a move, or a rename other than `name`. It throws a `RangeError` for a source id or a place that isn't there, which the worker answers as a failure without a reason, and the dialog sends only ids and places of the plan on screen. The reference states the behaviour ("A refused action changes nothing and states nothing", `docs/dev/en/reference/calendar-sources.md`, "Panel").

## Context

- `SourcesPage.remove`, `commitName`, `setVisible` and `move` in `src/ui/plan/sources/sources.svelte.ts` return when `edit` answers anything but `true`; `commitName` only shows the name field's error for `name`.
- `OtherPlanPageState.submit` in `src/ui/plan/sources/other-page.svelte.ts` returns on `false`.
- `app.edit` in `src/ui/state/app.svelte.ts` answers `false` when the worker failed, which `engineError` shows, and the `EditFailure` when `applyEdit` refused the edit.
- `Session.otherPlanAdd` in `src/ui/worker/session.ts` throws without a kept read; the worker answers `failed` without an `edit`.

## Acceptance criteria

- One of the options below is chosen, with its reason, and the reference states it.
- A test checks what the dialog shows for a refused remove and a refused rename.

## Notes

Options:

1. **A generic refusal on the list.** An `EditFailure` of a row's edit shows the list's refusal, for example "Das hat nicht geklappt. Lade die Seite neu." ("That didn't work. Reload the page."), with the focus on it. `false` stays silent, since the main screen already shows the engine error.
2. **A text per reason.** Each `EditFailure` a row's edit can get has a text of its own, as the import pages' adds have.
3. **Leave it as it is.** None of the refusals can happen today.

Recommendation: option 1. It costs one text, keeps a later change of the edit model from failing without a word, and needs no text for reasons that can't occur.
