// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The colour maths of the contrast check: oklch to sRGB, the gamut test, WCAG contrast and ΔE OK under colour vision
// deficiencies.
// - oklch to linear sRGB and back with the matrices of Björn Ottosson's OKLab post, https://bottosson.github.io/posts/oklab/.
// - Relative luminance and contrast ratio as WCAG 2.2 defines them,
//   https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html; ratios are never rounded.
// - Colour vision deficiencies as libDaltonLens simulates them, on linear RGB: Viénot 1999 for protan and deutan,
//   Brettel 1997 for tritan, https://github.com/DaltonLens/libDaltonLens (libDaltonLens.c).
// - ΔE OK is the Euclidean distance in OKLab.

/** Encoded sRGB, each channel 0–1. */
export type Rgb = readonly [number, number, number];

/** An oklch colour: `l` 0–1, `c` chroma, `h` hue in degrees, `alpha` 0–1 (opaque when absent). */
export interface Oklch {
  readonly l: number;
  readonly c: number;
  readonly h: number;
  readonly alpha?: number;
}

export type Vision = "normal" | "protan" | "deutan" | "tritan";

type Matrix = readonly [Rgb, Rgb, Rgb];

const apply = (m: Matrix, v: Rgb): Rgb => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
];

/** Linear sRGB of an oklch colour, not gamut-mapped: a channel may lie outside 0–1. */
export function oklchToLinear(colour: Oklch): Rgb {
  const hue = (colour.h * Math.PI) / 180;
  const a = colour.c * Math.cos(hue);
  const b = colour.c * Math.sin(hue);
  const l = (colour.l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (colour.l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (colour.l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** OKLab [L, a, b] of linear sRGB. */
function linearToOklab(rgb: Rgb): Rgb {
  const [l, m, s] = apply(
    [
      [0.4122214708, 0.5363325363, 0.0514459929],
      [0.2119034982, 0.6806995451, 0.1073969566],
      [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    rgb,
  ).map(Math.cbrt) as unknown as Rgb;
  return apply(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    [l, m, s],
  );
}

/** Whether every linear sRGB channel of the colour lies in 0–1, within the tolerance. */
export function inGamut(colour: Oklch, tolerance = 1e-4): boolean {
  return oklchToLinear(colour).every((channel) => channel >= -tolerance && channel <= 1 + tolerance);
}

/** The colour with its chroma lowered in steps of 0.002 until it is in gamut; lightness and hue stay. */
export function gamutMap(colour: Oklch): Oklch {
  let mapped = colour;
  for (let step = 1; !inGamut(mapped) && mapped.c > 0; step++) {
    mapped = { ...colour, c: Math.max(0, colour.c - step * 0.002) };
  }
  return mapped;
}

const decode = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const encode = (c: number): number => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const clip = (c: number): number => Math.min(1, Math.max(0, c));
const toLinear = (rgb: Rgb): Rgb => rgb.map(decode) as unknown as Rgb;

/** Encoded sRGB of an oklch colour, gamut-mapped first; its alpha is ignored. */
export function toSrgb(colour: Oklch): Rgb {
  return oklchToLinear(gamutMap(colour)).map((c) => encode(clip(c))) as unknown as Rgb;
}

/** WCAG 2.2 relative luminance of encoded sRGB. */
export function luminance(rgb: Rgb): number {
  const [r, g, b] = toLinear(rgb);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.2 contrast ratio, the lighter colour over the darker, unrounded. */
export function contrast(a: Rgb, b: Rgb): number {
  const [ya, yb] = [luminance(a), luminance(b)];
  return (Math.max(ya, yb) + 0.05) / (Math.min(ya, yb) + 0.05);
}

/** `top` at `alpha` drawn over the opaque `bottom`, mixed in encoded sRGB as `in srgb` draws it. */
export function mixSrgb(top: Rgb, alpha: number, bottom: Rgb): Rgb {
  return [0, 1, 2].map((i) => top[i]! * alpha + bottom[i]! * (1 - alpha)) as unknown as Rgb;
}

const VIENOT_PROTAN: Matrix = [
  [0.11238, 0.88762, 0],
  [0.11238, 0.88762, 0],
  [0.00401, -0.00401, 1],
];
const VIENOT_DEUTAN: Matrix = [
  [0.29275, 0.70725, 0],
  [0.29275, 0.70725, 0],
  [-0.02234, 0.02234, 1],
];
const BRETTEL_TRITAN_NORMAL: Rgb = [0.03901, -0.02788, -0.01113];
const BRETTEL_TRITAN_1: Matrix = [
  [1.01277, 0.13548, -0.14826],
  [-0.01243, 0.86812, 0.14431],
  [0.07589, 0.805, 0.11911],
];
const BRETTEL_TRITAN_2: Matrix = [
  [0.93678, 0.18979, -0.12657],
  [0.06154, 0.81526, 0.1232],
  [-0.37562, 1.12767, 0.24796],
];

function simulateLinear(linear: Rgb, vision: Vision): Rgb {
  switch (vision) {
    case "normal":
      return linear;
    case "protan":
      return apply(VIENOT_PROTAN, linear).map(clip) as unknown as Rgb;
    case "deutan":
      return apply(VIENOT_DEUTAN, linear).map(clip) as unknown as Rgb;
    case "tritan": {
      const side = BRETTEL_TRITAN_NORMAL.reduce((sum, n, i) => sum + n * linear[i]!, 0);
      return apply(side >= 0 ? BRETTEL_TRITAN_1 : BRETTEL_TRITAN_2, linear).map(clip) as unknown as Rgb;
    }
  }
}

/** Encoded sRGB as a person with the given vision sees it; "normal" returns the colour unchanged. */
export function simulate(rgb: Rgb, vision: Vision): Rgb {
  if (vision === "normal") return rgb;
  return simulateLinear(toLinear(rgb), vision).map(encode) as unknown as Rgb;
}

/** ΔE OK between two encoded sRGB colours, both simulated for the given vision first (normal when absent). */
export function deltaEOk(a: Rgb, b: Rgb, vision: Vision = "normal"): number {
  const [la, lb] = [a, b].map((rgb) => linearToOklab(simulateLinear(toLinear(rgb), vision)));
  return Math.hypot(la![0] - lb![0], la![1] - lb![1], la![2] - lb![2]);
}

const VISIONS: readonly Vision[] = ["normal", "protan", "deutan", "tritan"];

/** The smallest ΔE OK between two colours over normal vision and the three simulations. */
export function minDeltaE(a: Rgb, b: Rgb): number {
  return Math.min(...VISIONS.map((vision) => deltaEOk(a, b, vision)));
}
