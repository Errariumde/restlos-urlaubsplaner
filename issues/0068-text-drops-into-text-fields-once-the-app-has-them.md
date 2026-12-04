---
status: done
priority: 3
area: UI
branch: wp-new-plan
created: 2026-11-21
closed: 2026-11-22
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Text drops into text fields once the app has them

## Problem

Every `dragenter`, `dragover` and `drop` is prevented on `window` (`src/ui/files/FileLayer.svelte`), and a drop that carries no file, such as dropped text, gives the `notOneFile` refusal ("Drop" in `docs/dev/en/reference/file-operations.md`). Today this is harmless, because the app has no text fields. Once it has them, a user who drags text into a field gets a refusal instead of the text.

## Context

- `src/ui/files/FileLayer.svelte` (the window's handlers) and `droppedFile` in `src/ui/files/picker.ts`.
- `docs/dev/en/reference/file-operations.md`, "Drop".
- `e2e/open-commands.spec.ts`, which drops files and text with `dropFiles` from `e2e/helpers.ts`.

## Acceptance criteria

- [x] A drop that carries no files on an editable target (a text field, a text area or a `contenteditable` element) is left to the browser and not refused, with an e2e test.
- [x] Files and links dropped anywhere else still never navigate, and the reference page says so.
- [x] `npm run check` passes.

## Notes

Do it with the first text field the app gets.
