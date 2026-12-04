// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { logoUrl } from "../../../src/ui/about/logo.ts";

const PREFIX = "data:image/svg+xml,";

describe("logoUrl", () => {
  it("puts the colour into the wordmark and encodes the SVG", () => {
    const svg = '<svg><path fill="#16324f"/><path fill="currentColor"/></svg>';
    const url = logoUrl(svg, "rgb(1, 2, 3)");
    expect(url.startsWith(PREFIX)).toBe(true);
    expect(decodeURIComponent(url.slice(PREFIX.length))).toBe('<svg><path fill="#16324f"/><path fill="rgb(1, 2, 3)"/></svg>');
    expect(url).not.toMatch(/[<>"#\s]/);
  });

  it("refuses an SVG without exactly one currentColor fill", () => {
    expect(() => logoUrl('<svg><path fill="#000"/></svg>', "red")).toThrow();
    expect(() => logoUrl('<svg><path fill="currentColor"/><path fill="currentColor"/></svg>', "red")).toThrow();
  });

  it("works with the committed logo", () => {
    const svg = readFileSync("src/ui/brand/restlos-logo.svg", "utf8");
    const url = logoUrl(svg, "rgb(10, 20, 30)");
    expect(url.startsWith(PREFIX)).toBe(true);
    const decoded = decodeURIComponent(url.slice(PREFIX.length));
    expect(decoded).not.toContain("currentColor");
    expect(decoded).toContain('fill="rgb(10, 20, 30)"');
  });
});
