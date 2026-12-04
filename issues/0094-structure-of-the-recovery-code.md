---
status: open
priority: 2
area: recovery copies, state
branch:
created: 2026-11-25
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Structure of the recovery code

## Problem

The code of the recovery copies works, but it is hard to change safely: two classes do several jobs each, and some names say too little.

- `Recovery` (`src/ui/recovery/recovery.svelte.ts`) holds the copy of the plan on screen and also everything about the copies of nobody: `list`, `look`, `others`, `take`, `discard`, `exported`, `removeSame` and the channel. The wrapper around `locks.copy` that collects the locks' `free` is there twice, in `discard` and in `removeSame`.
- `App` (`src/ui/state/app.svelte.ts`) holds the restore flow beside opening, New and saving. Three engines can be alive at once: the plan's (`#engine`), the opening file's (`#pending`) and the restore's (`Restore.engine`). Each place that asks for one, such as `skipCheck`, `acceptOpen` and `#died`, has its own order of precedence.
- **Names:** `own` in `Recovery.#keep` and `original` in `CopyQueue` mean the same condition from two sides. `hasDownload` is also true for a restored download without a text of its own. `#freed` in `App`, `settled` and `free` in `Recovery` all mean that a lock can be taken again, of different copies.

- **Unreadable records:** their digest, bounded walk, summary and JSON export (`rowOf`, `isRow` and `exportOf` in `src/ui/recovery/list.ts`) are much code for records the app doesn't write. Do they need more than "save the text if there is one, discard by lock"?
- **Documentation:** the contracts of the modules and the behaviour of the copies are mixed in `docs/dev/en/reference/architecture.md`, "Browser storage", and spread over `docs/dev/en/reference/file-operations.md`.

## Context

Noticed in the restore of recovery copies. The behaviour is in `docs/dev/en/reference/file-operations.md`, "Recovery copies" and "Restoring a copy", and in `docs/dev/en/reference/start-screen.md`, "Recovery copies".

## Acceptance criteria

- [ ] The copies of nobody have a module of their own with the list, the look, the other copies of a plan, take, discard, export, the deletion of copies with a file's text, and the channel. The wrapper that collects locks is there once.
- [ ] The restore flow is out of `App`. The precedence of the three engines is stated and decided in one place.
- [ ] The names `own`/`original`, `hasDownload` and `#freed`/`settled`/`free` say what they mean, and one condition has one name.
- [ ] It is decided, with the reason, whether unreadable records need more than "save the text if there is one, discard by lock", and the code is reduced to what is decided.
- [ ] The copies have a reference page of their own, and `docs/dev/en/reference/architecture.md` keeps only the modules' contracts.
- [ ] Apart from what is decided for unreadable records, no behaviour changes: the unit and e2e tests pass without a change of what they expect.

## Notes
