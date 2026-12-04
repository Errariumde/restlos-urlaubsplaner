// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Which browser's storage a page opened from disk uses, for what the settings dialog says of it
// (docs/dev/en/reference/settings.md, "Recovery"). File System Access is only in Chromium, the property
// `-moz-appearance` only in Firefox, also in the ESR.
import { hasFilePicker } from "./picker.ts";

export interface BrowserScope {
  readonly location: { readonly protocol: string };
  readonly CSS: { supports(property: string, value: string): boolean };
}

/** The browser, if the page is opened from disk; `undefined` also for any other browser. */
export function fileBrowser(scope: BrowserScope): "chromium" | "firefox" | undefined {
  if (scope.location.protocol !== "file:") return undefined;
  if (hasFilePicker(scope)) return "chromium";
  return scope.CSS.supports("-moz-appearance", "none") ? "firefox" : undefined;
}
