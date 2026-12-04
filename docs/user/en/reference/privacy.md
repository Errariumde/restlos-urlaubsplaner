<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Privacy

restlos needs no account and has no tracking. It makes no network access: the page loads nothing and sends nothing.

## Where the plan is {#plan}

A plan stays in the browser and in the files saved from restlos. Nothing of it leaves the device.

## What the browser keeps {#browser}

The browser keeps three things for restlos, and no cookies:

- **Device settings:** the settings changed in {ui:settings.title}, such as the language. They apply on this device, not in the plan file.
- **Revision record:** for each plan that was saved or opened, its identifier, revision, date and a checksum, not its content. It serves the warning about an older file. It can be deleted in the browser's settings.
- **Recovery copies:** a copy of a plan while it has unsaved changes. After a save by download, the copy stays until the downloaded file is opened. A save into the file itself deletes the copy.

Turning off {ui:settings.recoveryCopies} in {ui:settings.title} deletes all recovery copies, and no new ones are kept. The browser can delete copies, and in a private window they go with the window. Only the file is safe.

## Chrome and Edge {#chrome-and-edge}

In Chrome, Edge and other Chromium browsers, other HTML files opened from the computer can read what the browser keeps for restlos. This applies when restlos is opened as a file from the computer.
