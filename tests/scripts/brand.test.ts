// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND_DIR, brandFiles, iconSvg, logoSvg, num, type Outline } from "../../scripts/brand.ts";

const NAME: Outline = { d: "M0 0L10 0L10 10Z", left: 0, right: 10 };
const ids = (svg: string) => [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1] ?? "");

// The SPDX comment the SVG files start with, which REUSE must not read as this file's own.
// REUSE-IgnoreStart
const HEAD = /^<!--\nSPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors\nSPDX-License-Identifier: CC-BY-SA-4.0\n-->\n<svg /;
// REUSE-IgnoreEnd

/** The text without the wordmark's path, which needs the font; fails unless the path is there exactly once. */
function withoutWordmark(svg: string): string {
  const wordmark = /<path transform="translate\([^"]* 170\)" d="[^"]*" fill="currentColor"\/>/g;
  expect(svg.match(wordmark) ?? []).toHaveLength(1);
  return svg.replace(wordmark, "");
}

/** Checks the numbers of the drawing: the SPDX comment before `<svg` names CC-BY-SA-4.0, which isn't one. */
function expectShortNumbers(svg: string): void {
  const drawing = svg.slice(svg.indexOf("<svg"));
  expect(drawing).not.toMatch(/\d\.\d{3,}/);
  expect(drawing).not.toMatch(/\d\.\d*0(?![\d])/);
}

/** Checks that every clip path ID starts with the prefix and is used. */
function expectPrefixedIds(svg: string, prefix: string): void {
  expect(ids(svg).length).toBeGreaterThan(0);
  for (const id of ids(svg)) {
    expect(id.startsWith(prefix)).toBe(true);
    expect(svg).toContain(`url(#${id})`);
  }
}

describe("brand files", () => {
  it("rounds to two decimals without trailing zeros", () => {
    expect([29.650000000000002, 3.8, 4.5, 0.6, -2, 12, 105.5].map(num)).toEqual(["29.65", "3.8", "4.5", "0.6", "-2", "12", "105.5"]);
  });

  it("prefixes every clip path id with its file and uses each one", () => {
    expectPrefixedIds(iconSvg(), "restlos-icon-c");
    expectPrefixedIds(logoSvg(NAME, "currentColor"), "restlos-logo-c");
    expect(ids(iconSvg()).filter((id) => ids(logoSvg(NAME, "currentColor")).includes(id))).toEqual([]);
  });

  it("writes no number with more than two decimals or a trailing zero", () => {
    expectShortNumbers(iconSvg());
    expectShortNumbers(logoSvg(NAME, "currentColor"));
  });

  it("starts each file with its SPDX comment, CC-BY-SA-4.0", () => {
    for (const svg of [iconSvg(), logoSvg(NAME, "currentColor")]) {
      expect(svg).toMatch(HEAD);
      expect(svg.endsWith("</svg>\n")).toBe(true);
    }
  });

  it("makes the four files, the logos differing only in the wordmark's fill", () => {
    const files = brandFiles(NAME);
    expect([...files.keys()]).toEqual(["restlos-icon.svg", "restlos-logo.svg", "restlos-logo-light.svg", "restlos-logo-dark.svg"]);
    const logo = files.get("restlos-logo.svg")!;
    expect(files.get("restlos-icon.svg")).toBe(iconSvg());
    expect(files.get("restlos-logo-light.svg")).toBe(logo.replace('fill="currentColor"', 'fill="#16324f"'));
    expect(files.get("restlos-logo-dark.svg")).toBe(logo.replace('fill="currentColor"', 'fill="#f7f7f4"'));
    expect(logo.match(/currentColor/g)).toHaveLength(1);
  });

  it("keeps the committed files as the generator writes them", () => {
    const read = (file: string) => readFileSync(join(BRAND_DIR, file), "utf8");
    const icon = read("restlos-icon.svg");
    const logo = read("restlos-logo.svg");
    expect(icon).toBe(iconSvg());
    expect(withoutWordmark(logo)).toBe(withoutWordmark(logoSvg(NAME, "currentColor")));
    expect(icon).toMatch(HEAD);
    expect(icon).toContain('viewBox="0 0 64 64"');
    expectPrefixedIds(icon, "restlos-icon-c");
    expect(logo).toMatch(HEAD);
    expect(logo).toContain('viewBox="0 -30 560 210"');
    expectPrefixedIds(logo, "restlos-logo-c");
    expect(logo.match(/currentColor/g)).toHaveLength(1);
    expect(read("restlos-logo-light.svg")).toBe(logo.replace('fill="currentColor"', 'fill="#16324f"'));
    expect(read("restlos-logo-dark.svg")).toBe(logo.replace('fill="currentColor"', 'fill="#f7f7f4"'));
    expectShortNumbers(icon);
    expectShortNumbers(logo);
  });
});
