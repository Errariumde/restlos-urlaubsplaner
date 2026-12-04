// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { baseName, fileYears, ruleSetName, safeBase, saveAsName, saveName } from "../../../src/ui/files/names.ts";

const count = (s: string): number => [...s].length;

describe("safeBase", () => {
  it("keeps letters, normalised to NFC", () => {
    const result = safeBase("Müller");
    expect(result).toBe("Müller");
    expect(count(result)).toBe(6);
  });

  it("turns path and reserved characters into a hyphen", () => {
    expect(safeBase('a/b\\c:d*e?f"g<h>i|j')).toBe("a-b-c-d-e-f-g-h-i-j");
  });

  it("counts only U+0020 as a space", () => {
    expect(safeBase("Plan\t2027")).toBe("Plan-2027");
    expect(safeBase("Plan   2027")).toBe("Plan 2027");
  });

  it("collapses runs of hyphens", () => {
    expect(safeBase("a//b")).toBe("a-b");
    expect(safeBase("Plan - 2027")).toBe("Plan - 2027");
  });

  it("cuts leading and trailing dots, spaces and hyphens", () => {
    expect(safeBase("..Plan.. ")).toBe("Plan");
    expect(safeBase("-Plan-")).toBe("Plan");
  });

  it("keeps underscores and parentheses", () => {
    expect(safeBase("Urlaub (Team) 2027_v2")).toBe("Urlaub (Team) 2027_v2");
  });

  it("cuts to 100 code points, then trims again", () => {
    expect(count(safeBase("ä".repeat(150)))).toBe(100);
    expect(safeBase("a".repeat(99) + " b")).toBe("a".repeat(99));
  });

  it("cuts to 200 UTF-8 bytes at whole code points, then trims again", () => {
    // 100 CJK letters are 300 bytes; 66 of them are 198.
    expect(safeBase("中".repeat(100))).toBe("中".repeat(66));
    // A letter outside the Basic Multilingual Plane is 4 bytes, so 50 fit: 200 bytes.
    const wide = safeBase("𠀀".repeat(100));
    expect(wide).toBe("𠀀".repeat(50));
    expect(safeBase("中".repeat(66) + " .b")).toBe("中".repeat(66));
  });

  it("drops marks and format characters left without their base character", () => {
    expect(safeBase("🎉")).toBe("restlos");
    expect(safeBase("🎉\uFE0F")).toBe("restlos");
    expect(safeBase("🏖\uFE0F Urlaub 👨\u200D👩\u200D👧")).toBe("Urlaub");
    expect(safeBase("Plan \u0301")).toBe("Plan");
    expect(safeBase("\u0301Plan")).toBe("Plan");
    expect(safeBase("Cafe\u0301")).toBe("Café");
    expect(saveAsName("🎉\uFE0F", 2027)).toBe("restlos_2027.urlaub.json");
    expect(baseName("🎉\uFE0F.urlaub.json")).toBe("restlos");
  });

  it("falls back to restlos for an empty result", () => {
    expect(safeBase("")).toBe("restlos");
    expect(safeBase("///")).toBe("restlos");
  });

  it("appends an underscore to a device name before the first dot", () => {
    expect(safeBase("CON")).toBe("CON_");
    expect(safeBase("com1")).toBe("com1_");
    expect(safeBase("LPT9")).toBe("LPT9_");
    expect(safeBase("nul.x")).toBe("nul_.x");
  });

  it("leaves names that only look like device names", () => {
    expect(safeBase("COM10")).toBe("COM10");
    expect(safeBase("CONSOLE")).toBe("CONSOLE");
    expect(safeBase("conx")).toBe("conx");
  });
});

describe("fileYears", () => {
  it("names one calendar year alone and two with the dash between them", () => {
    expect(fileYears({ from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } }, "-")).toBe("2027");
    expect(fileYears({ from: { year: 2027, month: 4 }, to: { year: 2028, month: 3 } }, "–")).toBe("2027–2028");
  });
});

describe("baseName", () => {
  it("strips the revision, the kind and the extension", () => {
    expect(baseName("Urlaub_2027.rev3.urlaub.json")).toBe("Urlaub_2027");
  });

  it("strips a browser's copy suffix", () => {
    expect(baseName("Urlaub_2027.rev3.urlaub(1).json")).toBe("Urlaub_2027");
    expect(baseName("Urlaub_2027.rev3.urlaub (2).json")).toBe("Urlaub_2027");
  });

  it("ignores case", () => {
    expect(baseName("Plan.URLAUB.JSON")).toBe("Plan");
    expect(baseName("Plan.REV2.urlaub.json")).toBe("Plan");
  });

  it("strips the rule set kind and a bare .json", () => {
    expect(baseName("Team.regeln.json")).toBe("Team");
    expect(baseName("notes.json")).toBe("notes");
  });

  it("leaves other extensions", () => {
    expect(baseName("plan.txt")).toBe("plan.txt");
  });

  it("strips a trailing .revN without an extension", () => {
    expect(baseName("Plan.rev12")).toBe("Plan");
    expect(baseName("Plan.revision.urlaub.json")).toBe("Plan.revision");
  });

  it("makes the base safe", () => {
    expect(baseName("a:b.urlaub.json")).toBe("a-b");
  });
});

describe("saveName", () => {
  it("names the file with the new revision", () => {
    expect(saveName("Urlaub_2027.rev3.urlaub (2).json", 4)).toBe("Urlaub_2027.rev4.urlaub.json");
  });

  it("names a rule set's file with the new revision and its own kind", () => {
    expect(saveName("firma.regeln.json", 4, "ruleSet")).toBe("firma.rev4.regeln.json");
    expect(saveName("firma.rev3.regeln (1).json", 4, "ruleSet")).toBe("firma.rev4.regeln.json");
  });
});

describe("saveAsName", () => {
  it("joins the contract name and the year", () => {
    expect(saveAsName("Beispiel GmbH", 2027)).toBe("Beispiel GmbH_2027.urlaub.json");
  });

  it("uses restlos without a usable contract name", () => {
    expect(saveAsName(undefined, 2027)).toBe("restlos_2027.urlaub.json");
    expect(saveAsName("///", 2027)).toBe("restlos_2027.urlaub.json");
  });

  it("guards a device name", () => {
    expect(saveAsName("CON", 2027)).toBe("CON__2027.urlaub.json");
  });
});

describe("ruleSetName", () => {
  it("is the contract name's safe base with .regeln.json", () => {
    expect(ruleSetName("Beispiel GmbH (Stand 2026)")).toBe("Beispiel GmbH (Stand 2026).regeln.json");
    expect(ruleSetName(undefined)).toBe("restlos.regeln.json");
    expect(ruleSetName("")).toBe("restlos.regeln.json");
  });

  it("drops what a file name can't hold, as saveAsName does", () => {
    expect(ruleSetName("Team/Nord: 2027")).toBe("Team-Nord- 2027.regeln.json");
    expect(saveAsName("Team/Nord: 2027", 2027)).toBe("Team-Nord- 2027_2027.urlaub.json");
  });
});
