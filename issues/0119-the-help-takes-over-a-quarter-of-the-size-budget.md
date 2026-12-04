---
status: open
priority: 3
area: build
branch:
created: 2026-11-29
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The help takes over a quarter of the size budget

## Problem

The built-in help's two data blocks are stored as plain JSON ([Help](../docs/dev/en/reference/help.md), "Uncompressed"). With the help's 23 topics, the build reports them at 393.7 KB in German and 363.9 KB in English, about 758 KB together, and the HTML at 1836.8 KB of its 2560 KB budget ([Single-file build](../docs/dev/en/reference/architecture.md#single-file-build)). Before the topics were written, [Help choices](../docs/dev/en/explanation/help-choices.md) estimated 90–150 KB for both languages, so the room left, about 723 KB, is much smaller than planned. Version 1 still adds parts that count against the same budget, and every new help topic adds to both blocks. The About page, with the licence texts of all components, is one such part that is now built (Context).

## Context

- Issue 0077 (the size budget is nearly used up) set the budget to 2.5 MB, measured uncompressed, and named compressing parts of the file as a later improvement; the budget counts every part at its uncompressed size.
- `DecompressionStream` is available in the current Firefox ESR. The help reads its block on the first opening, so a decompression there would make that step asynchronous, which [Help choices](../docs/dev/en/explanation/help-choices.md) weighs under "Uncompressed data blocks".
- The size lines come from the help plugin's report in `npm run build`.
- The About page is built: its `about` data block, with the licence texts of all bundled components and the logo, measures 69.4 KB (`About data block: 69.4 KB` in `npm run build`). With it, the build reports the help's blocks at 427.9 KB in German and 395.7 KB in English and the HTML at 2105.4 KB of 2560 KB, below the 2304 KB (within 10 % of the budget) at which the acceptance criteria ask for a decision.

## Acceptance criteria

- [ ] When a package's build comes within 10 % of the budget, or a planned part doesn't fit, the help's share is decided: keep it, make its tree's JSON smaller, or compress the blocks.
- [ ] The decision and the measured sizes stand in `help-choices.md` and `help.md`.

## Notes

Options:
1. **Leave it:** about 723 KB are left, enough for the planned parts that are known now.
2. **A smaller tree:** shorter keys or an array form for the help's tree in the blocks, read by `src/ui/help/data.ts`. The help stays synchronous; the saving depends on how much of each block is keys.
3. **Compressed blocks:** gzip at build time, base64 in the block, `DecompressionStream` on the first opening. The largest saving, at the cost of an asynchronous first opening. Since the budget counts every part uncompressed (issue 0077), this saves room only if that rule changes, which is the maintainer's decision.

Recommendation: option 1 until the acceptance criteria's condition holds, then option 2, which works within the budget's rule.
