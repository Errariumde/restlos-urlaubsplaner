---
status: open
priority: 3
area: gallery, first-save note
branch:
created: 2026-11-22
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The first-save note has no gallery section

## Problem

The first-save note of a plan never saved (`src/ui/files/FirstSaveNote.svelte`) has no section in the component gallery. So no screenshot and no axe run covers it in the pseudo-locales en-XA (long texts) and en-XB (right to left), and a layout break with long texts or in right-to-left goes unseen.

## Context

- The note: `docs/dev/en/reference/file-operations.md`, "First-save note", and its place in `docs/dev/en/reference/screen-sizes.md`, "First-save note".
- The gallery runs every section in de, en, en-XA and en-XB, light and dark, through `e2e/gallery.spec.ts` (`docs/dev/en/reference/test-strategy.md`, "Test levels").

## Acceptance criteria

- The gallery shows the first-save note, alone and at a narrow width.
- Its screenshots and axe runs cover en-XA and en-XB, light and dark.

## Notes
