// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { contrast, deltaEOk, gamutMap, inGamut, minDeltaE, mixSrgb, simulate, toSrgb, type Rgb } from "./colour-math";

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as unknown as Rgb;

const OKABE_ITO = {
  orange: hex("#e69f00"),
  skyBlue: hex("#56b4e9"),
  green: hex("#009e73"),
  blue: hex("#0072b2"),
  vermilion: hex("#d55e00"),
  purple: hex("#cc79a7"),
};

describe("colour maths", () => {
  it("gives WCAG's extremes and known ratios", () => {
    expect(contrast(hex("#000000"), hex("#ffffff"))).toBeCloseTo(21, 10);
    expect(contrast(hex("#ffffff"), hex("#000000"))).toBeCloseTo(21, 10);
    const lightSurface = toSrgb({ l: 0.995, c: 0, h: 0 });
    expect(contrast(hex("#0072b2"), lightSurface)).toBeCloseTo(5.11, 2); // research, table 1, against the light surface
    expect(contrast(hex("#0072b2"), hex("#ffffff"))).toBeCloseTo(5.19, 2); // research, white digits on leave
    expect(contrast(hex("#0072b2"), toSrgb({ l: 0.215, c: 0, h: 0 }))).toBeCloseTo(3.38, 2); // against the dark surface
    expect(contrast(hex("#e69f00"), lightSurface)).toBeCloseTo(2.22, 2);
  });

  it("converts oklch to the research's hex values", () => {
    const blue = toSrgb({ l: 0.532, c: 0.131, h: 244 });
    const expected = hex("#0072b2");
    for (let i = 0; i < 3; i++) expect(Math.abs(blue[i]! - expected[i]!)).toBeLessThan(0.005);
    for (const channel of toSrgb({ l: 1, c: 0, h: 0 })) expect(channel).toBeCloseTo(1, 6);
    for (const channel of toSrgb({ l: 0, c: 0, h: 0 })) expect(channel).toBeCloseTo(0, 10);
  });

  it("maps an out-of-gamut colour by lowering chroma only", () => {
    const out = { l: 0.55, c: 0.18, h: 45 }; // Standard's light --r-today
    expect(inGamut(out)).toBe(false);
    const mapped = gamutMap(out);
    expect(inGamut(mapped)).toBe(true);
    expect([mapped.l, mapped.h]).toEqual([0.55, 45]);
    expect(mapped.c).toBeLessThan(0.18);
  });

  it("mixes a translucent colour in encoded sRGB", () => {
    expect(mixSrgb([0, 0, 0], 0.5, [1, 1, 1])).toEqual([0.5, 0.5, 0.5]);
  });

  it("simulates colour vision deficiencies", () => {
    const o = OKABE_ITO;
    expect(Math.abs(deltaEOk(o.green, o.purple, "deutan") - 0.079)).toBeLessThan(0.005);
    expect(Math.abs(deltaEOk(o.blue, o.purple, "protan") - 0.09)).toBeLessThan(0.005);
    expect(Math.abs(deltaEOk(o.orange, o.purple, "tritan") - 0.084)).toBeLessThan(0.005);
    expect(Math.abs(deltaEOk(o.orange, o.vermilion) - 0.156)).toBeLessThan(0.005);
    expect(deltaEOk(o.orange, o.vermilion, "normal")).toBe(deltaEOk(o.orange, o.vermilion));
    expect(minDeltaE(o.green, o.purple)).toBeLessThanOrEqual(deltaEOk(o.green, o.purple, "deutan"));
    expect(simulate(o.skyBlue, "normal")).toEqual(o.skyBlue);
  });

  it("takes Brettel's tritan matrix by the side of the separation plane", () => {
    // n = (0.03901, −0.02788, −0.01113): linear red has n·rgb > 0 and takes T1, linear blue has n·rgb < 0 and takes T2.
    // Each result is that matrix's column, clipped to 0–1 and encoded; the other matrix gives a different colour.
    const encoded = (linear: Rgb): Rgb =>
      linear.map((c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)) as unknown as Rgb;
    const close = (actual: Rgb, expected: Rgb): void => {
      for (let i = 0; i < 3; i++) expect(actual[i]).toBeCloseTo(expected[i]!, 6);
    };
    close(simulate([1, 0, 0], "tritan"), encoded([1, 0, 0.07589])); // T1's first column, clipped
    close(simulate([0, 0, 1], "tritan"), encoded([0, 0.1232, 0.24796])); // T2's third column, clipped
  });
});
