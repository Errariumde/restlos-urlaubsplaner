// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readSchemes } from "./tokens";

const WHITE = { l: 1, c: 0, h: 0 };

describe("token parser", () => {
  it("reads Standard's roles from tokens.css", () => {
    const schemes = readSchemes(readFileSync("src/ui/styles/tokens.css", "utf8"));
    const std = schemes.get("standard")!.roles;
    expect(std.get("--r-leave-full")).toEqual({ light: { l: 0.64, c: 0.14, h: 252 }, dark: { l: 0.52, c: 0.13, h: 250 } });
    expect(std.get("--r-text")!.light).toEqual({ l: 0.22, c: 0, h: 0 }); // calc(var(--nk) * 0.012) with --nk 0
    expect(std.get("--r-on-primary")).toEqual({ light: WHITE, dark: WHITE });
    expect(std.get("--r-leave-aura")).toEqual(std.get("--r-surface"));
    expect(std.get("--r-day-pattern")!.light.alpha).toBe(0.14);
    expect(std.has("--r-preview")).toBe(false);
    expect(std.has("--r-fill-weekend")).toBe(false);
    expect(std.has("--space-1")).toBe(false);
  });

  it("lets a scheme block override roles and inherit the rest", () => {
    const css = `@layer tokens {
      :root {
        --nh: 0;
        --nk: 0;
        --r-text: light-dark(oklch(22% 0 0), oklch(93% 0 0));
        --r-surface: light-dark(oklch(99.5% 0 0), oklch(21.5% 0 0));
      }
      :root[data-scheme="contrast"] {
        --r-text: light-dark(oklch(0% 0 0), oklch(100% 0 0));
      }
    }`;
    const schemes = readSchemes(css);
    const standard = schemes.get("standard")!;
    const contrast = schemes.get("contrast")!;
    expect(contrast.roles.get("--r-text")).toEqual({ light: { l: 0, c: 0, h: 0 }, dark: { l: 1, c: 0, h: 0 } });
    expect(contrast.roles.get("--r-surface")).toEqual(standard.roles.get("--r-surface"));
    expect(standard.roles.get("--r-text")!.light).toEqual({ l: 0.22, c: 0, h: 0 });
    expect(schemes.get("cvd")!.roles.get("--r-text")).toEqual(standard.roles.get("--r-text"));
  });

  it("reports which schemes have a block of their own", () => {
    const css = `@layer tokens {
      :root { --nh: 0; --nk: 0; --r-text: oklch(22% 0 0); }
      :root[data-scheme="contrast"] { --r-text: oklch(0% 0 0); }
    }`;
    const schemes = readSchemes(css);
    expect(schemes.get("standard")!.ownBlock).toBe(true);
    expect(schemes.get("contrast")!.ownBlock).toBe(true);
    expect(schemes.get("cvd")!.ownBlock).toBe(false);
  });

  it("counts a scheme block only inside @layer tokens", () => {
    const css = `@layer tokens {
      :root { --nh: 0; --nk: 0; --r-text: oklch(22% 0 0); }
    }
    :root[data-scheme="contrast"] { --r-text: oklch(0% 0 0); }`;
    const contrast = readSchemes(css).get("contrast")!;
    expect(contrast.ownBlock).toBe(false);
    expect(contrast.roles.get("--r-text")!.light).toEqual({ l: 0.22, c: 0, h: 0 });
  });

  it("ignores properties without the --r- prefix in a scheme block", () => {
    const css = `@layer tokens {
      :root { --nh: 0; --nk: 0; --r-text: oklch(22% 0 0); --text-halo: none; }
      :root[data-scheme="contrast"] { --text-halo: 0 0 2px var(--r-text); }
    }`;
    expect(readSchemes(css).get("contrast")!.roles.has("--text-halo")).toBe(false);
  });

  it("refuses a value it can't read, naming the property", () => {
    const css = `@layer tokens { :root { --nh: 0; --nk: 0; --r-x: hsl(10 50% 50%); } }`;
    expect(() => readSchemes(css)).toThrow(/--r-x/);
  });
});
