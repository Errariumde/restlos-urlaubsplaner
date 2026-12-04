// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { allCombinations, combinationFrom, searchFor } from "../../src/gallery/params";

describe("combinationFrom", () => {
  it("reads one section, locale and mode", () => {
    expect(combinationFrom("?section=controls&locale=en-XB&mode=dark")).toEqual({ section: "controls", locale: "en-XB", mode: "dark", scheme: "standard" });
  });

  it("reads a colour scheme, and without one the scheme is \"standard\"", () => {
    expect(combinationFrom("?section=controls&locale=de&mode=dark&scheme=contrast")).toEqual({ section: "controls", locale: "de", mode: "dark", scheme: "contrast" });
    expect(combinationFrom("?section=controls&locale=de&mode=light&scheme=cvd")?.scheme).toBe("cvd");
    expect(combinationFrom("?section=controls&locale=de&mode=dark")?.scheme).toBe("standard");
  });

  it("is undefined (the overview) when a parameter is missing or unknown", () => {
    expect(combinationFrom("")).toBeUndefined();
    expect(combinationFrom("?section=controls&locale=de")).toBeUndefined();
    expect(combinationFrom("?section=nope&locale=de&mode=light")).toBeUndefined();
    expect(combinationFrom("?section=controls&locale=fr&mode=light")).toBeUndefined();
    expect(combinationFrom("?section=controls&locale=de&mode=auto")).toBeUndefined();
    expect(combinationFrom("?section=controls&locale=de&mode=light&scheme=nope")).toBeUndefined();
  });

  it("leaves the scheme out of searchFor for \"standard\", so the existing links stay", () => {
    expect(searchFor({ section: "controls", locale: "de", mode: "light", scheme: "standard" })).toBe("?section=controls&locale=de&mode=light");
    expect(searchFor({ section: "controls", locale: "de", mode: "dark", scheme: "contrast" })).toBe("?section=controls&locale=de&mode=dark&scheme=contrast");
  });

  it("reads back what searchFor writes", () => {
    for (const combination of allCombinations()) expect(combinationFrom(searchFor(combination))).toEqual(combination);
  });
});

describe("allCombinations", () => {
  it("repeats every section for light and dark in de, en, en-XA and en-XB, and in the other schemes in de", () => {
    const controls = allCombinations().filter((combination) => combination.section === "controls");
    expect(controls.map(({ scheme, mode, locale }) => `${scheme} ${mode} ${locale}`)).toEqual([
      "standard light de", "standard light en", "standard light en-XA", "standard light en-XB",
      "standard dark de", "standard dark en", "standard dark en-XA", "standard dark en-XB",
      "contrast light de", "contrast dark de", "cvd light de", "cvd dark de",
    ]);
  });
});
