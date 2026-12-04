---
status: done
priority: 2
area: UI state (src/ui/state/app.svelte.ts), main screen
branch: wp-real-files
created: 2026-11-04
closed: 2026-11-21
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Engine failures are silent on the main screen

## Problem

When the engine worker answers an apply, undo, redo or preview with `failed` (an engine exception on some edit), or the worker has died, the promise rejects and nobody catches it: the calls are `void app.apply(…)`. The result is an unhandled rejection; the calendar just doesn't change, and only the console says why. Only the start screen has an error state (`app.openFailed`).

## Context

- `src/ui/state/app.svelte.ts`, `#change`, `preview` and `previewDay` (the day detail's preview while a drag along its leave bar goes on).
- The `void app.apply(…)` / `void app.preview(…)` calls in `gestures.svelte.ts`, `keyboard.svelte.ts`, `MonthTiles.svelte`, `MonthColumns.svelte`, `SelectionBar.svelte`, `MainScreen.svelte` and `app.select`; in the day detail, `LeaveBar.svelte`'s `run` (a press, "Ganzer Tag" and the release of a drag, `void run(…).finally(…)`), which applies through `DayDetail.svelte`'s `onapply`, `app.apply`. `LeaveBar.svelte` already catches a failed `app.previewDay`: it logs the error and shows the day's own values in "Kostet" and "Restarbeitszeit".
- Found at the end of branch `ui`. Acceptable for a slice that opens only the example, but later branches will copy the pattern.

## Acceptance criteria

- [x] `#change` (and `preview`, `previewDay`) catch the failure and set an error state on `app` (for example `app.engineError`); no unhandled rejection is left.
- [x] The main screen shows the error in a `role="alert"` line with a text from both catalogs; it goes away with the next successful change.
- [x] `applying` is reset after a failure, so the calendar takes input again. The `finally` in `#change` already does this.
- [x] An e2e test makes the worker fail (e.g. by intercepting `postMessage`, as `e2e/tiles.spec.ts` does) and checks the alert and that `expectNoPageProblems` sees no page error.
- [x] `npm run check` and `npm run test:e2e` pass.

## Notes

Decide whether a dead worker is restarted from the last state or the page asks to reload.

Decided: a dead worker is not restarted. Only the worker held the plan, so a restart would have nothing to start from; the alert says to reload the page and that unsaved changes are lost (`docs/dev/en/reference/architecture.md`, "Worker"). A failed change and a dead worker have their own texts (`main.engineFailed`, `main.engineDead`), and a death stays shown over later failures.
