---
status: open
priority: 3
area: file format
branch:
created: 2026-11-24
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Saving a large compact file writes one over the size limit

## Problem

The engine writes indented JSON. A plan file that was read in compact form can therefore be larger after a save than before, and over the 10 MB a reader accepts. The saved file can't be opened again, and the recovery copy of the plan counts as damaged (`readCopy` in `src/ui/recovery/record.ts` has the same limit).

Mostly fixed on 2026-11-25: `writeFile` writes the JSON without indentation when the indented text is over the limit. What remains is a file whose compact text is over it too. A plan within a few bytes of the limit gets there by its next save (a longer revision number, a key the file left out, such as `visible` or `theme`), and any large plan by edits that add to it. The saved file is then refused on the next open, and the app says nothing at the save. Its recovery copy isn't written, and the app says so as for any copy that fails.

## Context

Seen on 2026-11-24 in Chromium and Firefox with the file of `npm run perf -- --largest-file` (10.5 MB, compact): the worker's snapshot, which the copy keeps and a save writes in the same form, had 28.4 million characters; WebKit gave the same. The copy of a 1.72 MB compact file (40 sources, 14,400 entries) had 2.89 million characters. A plan the app wrote itself and that is within the limit isn't affected until it grows over it.

## Acceptance criteria

- [ ] A file the app opens can be saved and opened again (done while its compact text is within the limit), or the app says before or at the save that it can't.
- [x] The recovery copy of such a plan can be read back. When its text is over the limit even compact, none is written, the one before stays, and a copy of changes that fails is said as any other; that of a download shows as failed in the settings.

## Notes

- Found while the recovery copies were built (issue 0070, recovery copies and restore).
- Way for the rest: check the size at the save, and say it.
- The plan's own templates can't take a plan over the limit: each template may hold a text of 512 KB and images of 2 MB, so a few would, and `applyEdit` refuses an add, a replace or an images change of a template with `fileBytes` when the file written without indentation (`compactBytes` in `src/engine/file/write.ts`) would be over 10 MB. The other edits and the save still don't check the size.
