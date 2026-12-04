---
status: done
priority: 2
area: build
branch: wp-calendar-sources
created: 2026-11-22
closed: 2026-11-22
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The size budget is nearly used up

## Problem

The build fails when the HTML file is larger than 600 KB, 614,400 bytes ([Single-file build](../docs/dev/en/reference/architecture.md#single-file-build)). With the iCal reader and `ical.js` in the worker, the file is 589,872 bytes: 96 % of the budget, about 24.5 KB left. Before the reader it was 488,610 bytes.

Version 1 still adds the calendar sources dialog, New's calendar step, the settings and recovery screens, the exports and the in-app help. The budget is also planned to hold the help, the templates and one font ([PDF with Typst](../docs/dev/en/explanation/pdf-with-typst.md)). That doesn't fit in 24.5 KB.

## Context

- The page's scripts and styles are minified and inlined. The worker's code, with the engine, the holiday data and `ical.js`, is bundled into the page as one classic script and started from a `blob:` URL (`scripts/build/vite-restlos.ts`).
- The page's Content Security Policy already allows `worker-src blob:` (`standardPolicy` in `scripts/build/html.ts`).
- The whole file compresses with gzip to about 172 KB.
- `DecompressionStream` is available in the current Firefox ESR.

## Acceptance criteria

- [x] The size budget is 2.5 MB, 2,621,440 bytes, measured uncompressed (`MAX_BYTES` in `scripts/build/vite-restlos.ts`).
- [x] The architecture reference and the explanation pages state the new budget.

## Notes

Options:
1. **Compress the worker's code in the file:** gzip it at build time, store it as base64 and decompress it with `DecompressionStream` into the `blob:` worker the page already starts. The Content Security Policy doesn't change. Starting the app adds one decompression.
2. **Raise the budget:** this changes a goal the explanation pages state, and the file grows for every user.
3. **Compress the page's own script too:** this needs a `blob:` or similar script source, a change to the Content Security Policy, and so to the security rules, which is the maintainer's decision.

Decided by the maintainer on 2026-11-22: option 2, a budget of 2.5 MB, measured uncompressed. Compressing parts of the file, as in option 1, stays possible as a later improvement, but the budget counts every part at its uncompressed size, since a limit on compressed sizes is hard to keep.
