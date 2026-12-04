<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Browsers and file URLs

Which browsers restlos supports and what follows from opening it from disk. The reasons are in [Delivery format](../explanation/delivery-format.md).

## Supported browsers

- **Firefox:** the current Firefox ESR and the current Firefox.
- **Chrome:** the two newest versions.

Edge and Safari are not tested and not supported. A problem reported in one of them may be fixed, without a promise.

The current Firefox ESR is the baseline for browser features, as the "Browsers" [hard rule](../../../../AGENTS.md#hard-rules) says. Every function of the app works with what the current Firefox ESR has. A feature that only newer browsers have may add to a function behind feature detection, as long as the ESR path is complete. There are two such features: File System Access (saving into the opened file and the save picker, see "Opened from disk") and the CSS `position-area` property (placing popups). `build.target` in `vite.config.ts` is `firefox153` and must name the current ESR. The browsers the end-to-end tests run in are in [Test strategy](test-strategy.md). The browser versions tested from `file://` are in the [feasibility tests](../../../feasibility.md).

## Opened from disk

The app must not `fetch()` a local file; everything it needs is part of the built page ([Single-file build](architecture.md#single-file-build)). The user's files come in only through the file picker and a drop ([File operations, Open](file-operations.md#open)).

- **Saving:** where the browser has File System Access (Chromium), Save writes back into the opened file through its handle, and the app asks where to save through `showSaveFilePicker`. The Firefox ESR and WebKit lack it ([web.dev](https://web.dev/articles/files/save-a-file)); there the file downloads, under the name of the opened file with the new revision ([File operations, Save](file-operations.md#save)). On `file://`, Chromium offers `showOpenFilePicker`, `showSaveFilePicker` and `getAsFileSystemHandle`. Whether their real dialogs work from `file://` is check (a) of issue 0067 (manual checks of opening and saving files).
