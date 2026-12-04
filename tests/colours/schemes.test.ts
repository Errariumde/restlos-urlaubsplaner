// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The contrast and distance targets of each built-in colour scheme (docs/dev/en/reference/colors.md, "Contrast").
// Each colour is gamut-mapped by lowering its chroma, which approximates how a browser maps it into sRGB, before it is
// computed; a translucent foreground is mixed over its background in encoded sRGB first. Ratios and distances are never rounded.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrast, deltaEOk, inGamut, minDeltaE, mixSrgb, toSrgb, type Rgb } from "./colour-math";
import { readSchemes, type Mode, type Role, type Scheme } from "./tokens";

/** Every foreground role against every background role, in each of the modes. */
interface Pairs {
  readonly fg: readonly string[];
  readonly bg: readonly string[];
  readonly modes: readonly Mode[];
}

/** A pair of accents, by number, that may come closer than CLOSE in one mode. */
interface ClosePair {
  readonly accents: readonly [number, number];
  readonly mode: Mode;
}

type Target =
  /** The WCAG contrast ratio each pair reaches at least. */
  | (Pairs & { readonly kind: "ratio"; readonly min: number })
  /** The ΔE OK each pair keeps at least, under normal vision or as the minimum over it and the three simulations. */
  | (Pairs & { readonly kind: "distance"; readonly min: number; readonly visions: "normal" | "all" })
  /**
   * Every pair of the eight accents keeps at least `min` ΔE OK, minimum over normal vision and the simulations; the
   * pairs under CLOSE are exactly those listed in `close`.
   */
  | { readonly kind: "accent-pairs"; readonly modes: readonly Mode[]; readonly min: number; readonly close: readonly ClosePair[] }
  /** Every colour role lies in the sRGB gamut within 1e-4, so the browser draws it without mapping. */
  | { readonly kind: "gamut"; readonly modes: readonly Mode[] };

/** The distance under which a pair of accents counts as a known look-alike and must be listed. */
const CLOSE = 0.05;
const BOTH: readonly Mode[] = ["light", "dark"];
const SURFACES = ["--r-surface", "--r-surface-sunken", "--r-workday"];
const DAY_TYPES = ["--r-weekend", "--r-holiday", "--r-half-required"];
const LEAVE = ["--r-leave-full", "--r-leave-half"];
const ACCENT_COUNT = 8;
const ACCENTS = Array.from({ length: ACCENT_COUNT }, (_, i) => `--r-accent-${String(i + 1)}`);
const MARKS = [...LEAVE, "--r-mandatory", "--r-other-plan", "--r-today", "--r-selection"];

const STANDARD: readonly Target[] = [
  { kind: "ratio", fg: ["--r-text", "--r-text-muted", "--r-overdraft"], bg: SURFACES, modes: BOTH, min: 4.5 },
  { kind: "ratio", fg: ["--r-on-primary"], bg: ["--r-primary", "--r-primary-hover"], modes: BOTH, min: 4.5 },
  { kind: "ratio", fg: ["--r-border-strong"], bg: ["--r-surface", "--r-surface-sunken"], modes: BOTH, min: 3 },
  { kind: "ratio", fg: ["--r-focus", "--r-primary"], bg: ["--r-surface"], modes: BOTH, min: 3 },
  { kind: "ratio", fg: MARKS, bg: ["--r-surface"], modes: BOTH, min: 3 },
  { kind: "ratio", fg: ["--r-on-leave"], bg: LEAVE, modes: BOTH, min: 4.5 },
  // A share's number stands mostly on the surface; where the share's fill passes under it, its halo carries it.
  { kind: "ratio", fg: ["--r-on-share"], bg: ["--r-surface"], modes: BOTH, min: 4.5 },
  { kind: "ratio", fg: ["--r-on-mandatory"], bg: ["--r-mandatory"], modes: BOTH, min: 4.5 },
  { kind: "ratio", fg: ACCENTS, bg: ["--r-surface"], modes: BOTH, min: 3 },
  { kind: "distance", fg: ["--r-other-plan"], bg: [...ACCENTS, "--r-mandatory"], modes: BOTH, min: 0.08, visions: "normal" },
  { kind: "distance", fg: ACCENTS, bg: ["--r-mandatory"], modes: BOTH, min: 0.08, visions: "normal" },
];

const CONTRAST: readonly Target[] = [
  { kind: "ratio", fg: ["--r-text", "--r-text-muted", "--r-overdraft"], bg: SURFACES, modes: BOTH, min: 7 },
  // The day numbers and the leave switches' labels stand on these fills too.
  { kind: "ratio", fg: ["--r-text", "--r-text-muted"], bg: [...DAY_TYPES, "--r-leave-switch"], modes: BOTH, min: 7 },
  { kind: "ratio", fg: ["--r-on-primary"], bg: ["--r-primary", "--r-primary-hover"], modes: BOTH, min: 7 },
  // Every border, the controls' bottom edge included.
  { kind: "ratio", fg: ["--r-border", "--r-border-strong", "--r-control-edge"], bg: ["--r-surface", "--r-surface-sunken"], modes: BOTH, min: 7 },
  { kind: "ratio", fg: ["--r-focus", "--r-primary"], bg: ["--r-surface"], modes: BOTH, min: 7 },
  { kind: "ratio", fg: MARKS, bg: ["--r-surface"], modes: BOTH, min: 4.5 },
  // Leave stays the strongest mark: it stands out from each day type's fill as from the surface.
  { kind: "ratio", fg: LEAVE, bg: DAY_TYPES, modes: BOTH, min: 4.5 },
  { kind: "ratio", fg: ["--r-on-leave"], bg: LEAVE, modes: BOTH, min: 7 },
  // A share's number stands mostly on the surface; where the share's fill passes under it, its halo carries it.
  { kind: "ratio", fg: ["--r-on-share"], bg: ["--r-surface"], modes: BOTH, min: 7 },
  { kind: "ratio", fg: ["--r-on-mandatory"], bg: ["--r-mandatory"], modes: BOTH, min: 7 },
  { kind: "ratio", fg: ["--r-day-pattern"], bg: DAY_TYPES, modes: BOTH, min: 3 },
  { kind: "ratio", fg: ACCENTS, bg: ["--r-surface"], modes: ["light"], min: 4.5 },
  { kind: "ratio", fg: ACCENTS, bg: ["--r-surface"], modes: ["dark"], min: 7 },
  {
    kind: "accent-pairs",
    modes: BOTH,
    min: 0.02,
    close: [
      { accents: [1, 5], mode: "light" },
      { accents: [5, 6], mode: "light" },
      { accents: [3, 8], mode: "light" },
    ],
  },
  { kind: "distance", fg: ["--r-other-plan"], bg: [...ACCENTS, "--r-mandatory"], modes: BOTH, min: 0.08, visions: "normal" },
  { kind: "distance", fg: ACCENTS, bg: ["--r-mandatory"], modes: BOTH, min: 0.08, visions: "normal" },
  { kind: "gamut", modes: BOTH },
];

const CVD: readonly Target[] = [
  { kind: "ratio", fg: ["--r-text", "--r-text-muted", "--r-overdraft"], bg: SURFACES, modes: BOTH, min: 4.5 },
  // The day numbers and the leave switches' labels stand on these fills too; the holiday fill is the scheme's own.
  { kind: "ratio", fg: ["--r-text", "--r-text-muted"], bg: [...DAY_TYPES, "--r-leave-switch"], modes: BOTH, min: 4.5 },
  { kind: "ratio", fg: ["--r-on-primary"], bg: ["--r-primary", "--r-primary-hover"], modes: BOTH, min: 4.5 },
  { kind: "ratio", fg: ["--r-border-strong"], bg: ["--r-surface", "--r-surface-sunken"], modes: BOTH, min: 3 },
  { kind: "ratio", fg: ["--r-focus", "--r-primary"], bg: ["--r-surface"], modes: BOTH, min: 3 },
  { kind: "ratio", fg: MARKS, bg: ["--r-surface"], modes: BOTH, min: 3 },
  { kind: "ratio", fg: ["--r-on-leave"], bg: LEAVE, modes: BOTH, min: 4.5 },
  // A share's number stands mostly on the surface; where the share's fill passes under it, its halo carries it.
  { kind: "ratio", fg: ["--r-on-share"], bg: ["--r-surface"], modes: BOTH, min: 4.5 },
  { kind: "ratio", fg: ["--r-on-mandatory"], bg: ["--r-mandatory"], modes: BOTH, min: 4.5 },
  { kind: "ratio", fg: ACCENTS, bg: ["--r-surface"], modes: BOTH, min: 3 },
  // Colour alone tells leave from a source's lane and from mandatory leave's stripes, also under a simulation.
  { kind: "distance", fg: LEAVE, bg: [...ACCENTS, "--r-mandatory"], modes: BOTH, min: 0.08, visions: "all" },
  {
    kind: "accent-pairs",
    modes: BOTH,
    min: 0.02,
    // Lanes of such a pair are always told apart by the sources' names in the cell's label and in the day detail;
    // with the default colours of up to nine sources, also by their line style, which follows the source's place.
    close: [
      { accents: [1, 5], mode: "light" },
      { accents: [2, 4], mode: "light" },
      { accents: [2, 6], mode: "light" },
      { accents: [6, 7], mode: "light" },
      { accents: [3, 7], mode: "dark" },
      { accents: [5, 7], mode: "dark" },
      { accents: [6, 8], mode: "dark" },
    ],
  },
  { kind: "distance", fg: ["--r-other-plan"], bg: [...ACCENTS, "--r-mandatory"], modes: BOTH, min: 0.08, visions: "all" },
  // A source's lane, colour radio and legend entry don't take mandatory leave's colour.
  { kind: "distance", fg: ACCENTS, bg: ["--r-mandatory"], modes: BOTH, min: 0.08, visions: "normal" },
  { kind: "gamut", modes: BOTH },
];

/** The targets of each scheme. */
const TARGETS: Record<Scheme, readonly Target[]> = { standard: STANDARD, contrast: CONTRAST, cvd: CVD };

const schemes = readSchemes(readFileSync("src/ui/styles/tokens.css", "utf8"));

function role(roles: ReadonlyMap<string, Role>, name: string): Role {
  const found = roles.get(name);
  if (!found) throw new Error(`no colour role ${name}`);
  return found;
}

/** The encoded sRGB of the foreground as drawn over the background, and of the background. */
function pair(roles: ReadonlyMap<string, Role>, fg: string, bg: string, mode: Mode): [Rgb, Rgb] {
  const back = toSrgb(role(roles, bg)[mode]);
  const front = role(roles, fg)[mode];
  const drawn = front.alpha === undefined ? toSrgb(front) : mixSrgb(toSrgb(front), front.alpha, back);
  return [drawn, back];
}

function* each(pairs: Pairs): Generator<[string, string, Mode]> {
  for (const mode of pairs.modes) for (const fg of pairs.fg) for (const bg of pairs.bg) yield [fg, bg, mode];
}

function define(roles: ReadonlyMap<string, Role>, target: Target): void {
  switch (target.kind) {
    case "ratio":
      for (const [fg, bg, mode] of each(target)) {
        it(`${fg} on ${bg}, ${mode}: contrast ≥ ${target.min}`, () => {
          const ratio = contrast(...pair(roles, fg, bg, mode));
          expect(ratio >= target.min, `${fg} on ${bg}, ${mode}: ${ratio} < ${target.min}`).toBe(true);
        });
      }
      return;
    case "distance":
      for (const [fg, bg, mode] of each(target)) {
        it(`${fg} against ${bg}, ${mode}: ΔE OK ≥ ${target.min} (${target.visions === "normal" ? "normal" : "normal and simulated"})`, () => {
          const [a, b] = pair(roles, fg, bg, mode);
          const distance = target.visions === "normal" ? deltaEOk(a, b) : minDeltaE(a, b);
          expect(distance >= target.min, `${fg} against ${bg}, ${mode}, ${target.visions}: ${distance} < ${target.min}`).toBe(true);
        });
      }
      return;
    case "accent-pairs":
      it(`the close pairs name accents 1 to ${String(ACCENT_COUNT)}, the lower first, in a mode of the target`, () => {
        for (const { accents, mode } of target.close) {
          const [i, j] = accents;
          const valid = Number.isInteger(i) && Number.isInteger(j) && i >= 1 && i < j && j <= ACCENT_COUNT && target.modes.includes(mode);
          expect(valid, `close pair ${String(i)}–${String(j)}, ${mode}`).toBe(true);
        }
      });
      for (const mode of target.modes) {
        for (let i = 1; i <= ACCENT_COUNT; i++) {
          for (let j = i + 1; j <= ACCENT_COUNT; j++) {
            const listed = target.close.some((close) => close.mode === mode && close.accents[0] === i && close.accents[1] === j);
            const name = `--r-accent-${i} against --r-accent-${j}, ${mode}`;
            it(`${name}: ΔE OK ≥ ${target.min}, ${listed ? `listed under ${CLOSE}` : `≥ ${CLOSE}`} (normal and simulated)`, () => {
              const distance = minDeltaE(...pair(roles, `--r-accent-${i}`, `--r-accent-${j}`, mode));
              expect(distance >= target.min, `${name}: ${distance} < ${target.min}`).toBe(true);
              if (listed) expect(distance < CLOSE, `${name}: ${distance} ≥ ${CLOSE}, but listed as close`).toBe(true);
              else expect(distance >= CLOSE, `${name}: ${distance} < ${CLOSE}, but not listed as close`).toBe(true);
            });
          }
        }
      }
      return;
    case "gamut":
      for (const mode of target.modes) {
        it(`every colour role in the sRGB gamut, ${mode}`, () => {
          const outside = [...roles].filter(([, value]) => !inGamut(value[mode])).map(([name]) => name);
          expect(outside, `${mode}: outside the sRGB gamut`).toEqual([]);
        });
      }
      return;
  }
}

for (const scheme of Object.keys(TARGETS) as Scheme[]) {
  const targets = TARGETS[scheme];
  if (targets.length === 0) continue;
  describe(`colour scheme "${scheme}"`, () => {
    const colours = schemes.get(scheme)!;
    it("has a block of its own in tokens.css", () => {
      expect(colours.ownBlock, `no :root[data-scheme="${scheme}"] block`).toBe(true);
    });
    // Without a block the roles are Standard's; the targets still run, so their failures show what is missing.
    for (const target of targets) define(colours.roles, target);
  });
}

describe("copied values", () => {
  // Colorblind-friendly writes its leave halo as literals of Standard's text colour (light) and surface (dark).
  it("Colorblind-friendly's --r-leave-aura is Standard's --r-text in light mode and --r-surface in dark mode", () => {
    const standard = schemes.get("standard")!.roles;
    const aura = role(schemes.get("cvd")!.roles, "--r-leave-aura");
    expect(aura.light).toEqual(role(standard, "--r-text").light);
    expect(aura.dark).toEqual(role(standard, "--r-surface").dark);
  });
});

describe("translucent colours", () => {
  // --r-day-pattern is translucent: it is mixed over the weekend fill before the ratio is computed.
  const roles = schemes.get("standard")!.roles;
  for (const [mode, expected] of [
    ["light", 1.319],
    ["dark", 1.443],
  ] as const) {
    it(`--r-day-pattern over --r-weekend, ${mode}: contrast ${expected} against the bare fill`, () => {
      expect(Math.abs(contrast(...pair(roles, "--r-day-pattern", "--r-weekend", mode)) - expected)).toBeLessThan(0.01);
    });
  }
});
