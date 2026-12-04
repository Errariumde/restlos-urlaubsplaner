<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Delivery format

restlos comes in two forms from the same build: a downloadable HTML file for offline use from the user's own computer, and a hosted version on GitHub Pages that can be installed as a web app on a phone and then also runs offline. The GitHub Pages version is planned for version 1. In both, the data stays on the device. There is no desktop wrapper. A user updates the HTML file either by replacing it under the same name or by keeping the new copy next to the old one under a new name, and both ways are supported. The facts are in [Browsers and file URLs](../reference/browsers-and-file-urls.md) and in [Architecture](../reference/architecture.md), "Single-file build".

## Why

- **A downloadable HTML file:** it runs offline from the user's computer, and the data never leaves it.
- **A GitHub Pages version:** hosting is free for public repositories, and a phone can install it as a web app that also runs offline.
- **The friendliest behaviour that works:** restlos uses the most user-friendly behaviour wherever a browser supports it. Wherever it doesn't, a calm fallback takes over, chosen at runtime. Nothing relies on unchecked behaviour without such a fallback, and no fallback loses data silently.
- **The Firefox ESR as the baseline:** a feature the ESR lacks would break the app for its users. A `build.target` that names the ESR keeps Vite from emitting syntax the ESR doesn't understand.
- **Nothing fetched from disk:** opened from `file://`, Chromium blocks a request for the page's own file and an image next to the page, while Firefox allows both ([feasibility tests](../../../feasibility.md#content-security-policy-from-meta-and-keyboard-shortcuts), C3 and C4). Built into the page, the holiday data and the images load the same way in both.
- **Two ways to update:** a user who downloads a new version either overwrites the old file or keeps both. Firefox keeps the storage of a local file per file path, so a copy under a new name starts with empty storage ([feasibility tests](../../../feasibility.md#storage-and-files), S2). The storage works with both. After overwriting, the settings, the [revision records](../reference/files.md#revision-record) and the [recovery copies](../reference/files.md#recovery-copy) are expected to be there still. A copy under a new name starts with the defaults and without both, while the old file keeps what it stored, its recovery copies included. A [settings export](../reference/settings.md#export-and-import) takes the settings along, and a plan is always in its own file. Chromium keeps one storage for all local files, so both ways keep it there.
- **IndexedDB, not localStorage:** localStorage refuses 10 MB in every tested browser, and after the browser was killed it lost values written 5 s earlier (Firefox) or 1 s earlier (Chromium). IndexedDB kept 10 MB, and kept both values written 1 s and 5 s before the kill (one trial each, `kill -9` of the browser, not a power loss; [feasibility tests](../../../feasibility.md#storage-and-files)). In Chromium all local copies of the app share the storage, so an older copy must not overwrite what a newer one wrote. The [records](../reference/architecture.md#browser-storage) carry their schema for that.
- **Where a download went:** without File System Access, Save downloads a new file into the downloads folder instead of writing into the opened one. Someone who expects an editor's Save looks for the file next to the old one and doesn't find it. Firefox's "Ask where to save files before downloading" shows a save dialog in which the old file can be overwritten, which is the closest Firefox comes to saving in place. The app can't read or change that setting, so after the first download of a page session a note says where the file went and names the setting. It shows once and closes for good: repeated after every Save, it would stand in the way.
- **No desktop wrapper:** the only real gain of one would be saving into the same file and opening a file by double-click in any browser. The installed Pages version covers that in Chrome ([File Handling API](https://developer.chrome.com/articles/file-handling), from version 102, desktop only). In Firefox, the setting "Ask where to save files before downloading" shows a save dialog in which the original file can be overwritten. The costs of a wrapper don't fit a stable hobby project.

## Rejected alternatives

- **A desktop wrapper: a local server .exe, Tauri or Electron.** The costs of a wrapper are builds for three operating systems, signing warnings, a second supply chain with Rust crates and a local server as attack surface.
