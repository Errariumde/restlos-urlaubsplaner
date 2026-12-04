// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { insertFavicon, scriptHashes } from "../../scripts/build/html.ts";
import { ICON_FILE } from "../../scripts/build/vite-restlos.ts";

const PAGE = `<html><head><meta charset="utf-8"><title>restlos</title></head><body><script type="module">a()</script></body></html>`;
const SVG = readFileSync(ICON_FILE, "utf8");

describe("the favicon", () => {
  it("adds one SVG icon link at the end of the head", () => {
    const html = insertFavicon(PAGE, SVG);
    expect(html.match(/<link\b/g)).toHaveLength(1);
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,');
    expect(html.indexOf("<link")).toBeGreaterThan(html.indexOf("<title>"));
    expect(html.indexOf("<link")).toBeLessThan(html.indexOf("</head>"));
  });

  it("carries the icon's text, with nothing raw that could end the attribute or the URL", () => {
    const href = /href="data:image\/svg\+xml,([^"]*)"/.exec(insertFavicon(PAGE, SVG))![1]!;
    expect(decodeURIComponent(href)).toBe(SVG);
    expect(href).not.toMatch(/[<>"#\s]/);
  });

  it("changes no CSP hash", () => {
    expect(scriptHashes(insertFavicon(PAGE, SVG))).toEqual(scriptHashes(PAGE));
  });

  it("fails on a page without a head's end", () => {
    expect(() => insertFavicon("<html><body></body></html>", SVG)).toThrow(/<\/head>/);
  });
});
