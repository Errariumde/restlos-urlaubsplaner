// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { fileBrowser } from "../../../src/ui/files/file-browser.ts";

const scope = (protocol: string, chromium: boolean, firefox: boolean) => ({
  location: { protocol },
  CSS: { supports: (property: string, value: string) => firefox && property === "-moz-appearance" && value === "none" },
  ...(chromium ? { showOpenFilePicker: () => Promise.resolve([]) } : {}),
});

describe("the browser of a page opened from disk", () => {
  it.each([
    ["file:", true, false, "chromium"],
    ["file:", false, true, "firefox"],
    ["file:", false, false, undefined],
    ["https:", true, false, undefined],
    ["https:", false, true, undefined],
  ] as const)("%s, with File System Access %s, with Firefox's own property %s: %s", (protocol, chromium, firefox, expected) => {
    expect(fileBrowser(scope(protocol, chromium, firefox))).toBe(expected);
  });
});
