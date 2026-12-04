// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The page's window as the scopes that writing a file takes (./writing.ts). The download's scope is checked against
// the DOM types here, in the UI program; the save picker isn't in those types yet, so its scope is only cast, and
// `hasSavePicker` checks it at run time. `globalThis`, not `window`, so that importing this in Node doesn't throw.
import type { DownloadScope, SavePickerScope } from "./writing.ts";

/** The page's `document`, `URL` and `setTimeout`, for the download. */
export const pageDownload: DownloadScope<HTMLAnchorElement> = globalThis;

/** The page's window, for the save picker of File System Access. */
export const pageSavePicker = globalThis as unknown as SavePickerScope;
