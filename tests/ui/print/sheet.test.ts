// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { pageRule, viewSheet, yearsOf } from "../../../src/ui/print/sheet.ts";

const period = (from: number, to: number) => ({ from: { year: from, month: 1 }, to: { year: to, month: 12 } });

describe("the sheets' options and paper", () => {
  it("names the period's calendar years", () => {
    expect(yearsOf(period(2027, 2027))).toBe("2027");
    expect(yearsOf({ from: { year: 2027, month: 7 }, to: { year: 2028, month: 6 } })).toBe("2027/28");
    expect(yearsOf(period(2099, 2100))).toBe("2099/00");
    expect(yearsOf(period(2027, 2029))).toBe("2027–2029");
  });

  it("puts the year band on A4 landscape and the other sheets on A4 portrait, with a margin of 10 mm", () => {
    expect(pageRule("band")).toBe("@page { size: 297mm 210mm; margin: 10mm; }");
    expect(pageRule("tiles")).toBe("@page { size: 210mm 297mm; margin: 10mm; }");
    expect(pageRule("overview")).toBe("@page { size: 210mm 297mm; margin: 10mm; }");
  });

  it("prints the sheet of the view with the app's weeks and alignment, the shown sources and no allowance", () => {
    expect(viewSheet("columns", { weeks: false, align: true }, "Leave 2027")).toEqual({
      sheet: "band", heading: "Leave 2027", weeks: false, align: true, sources: true, allowance: false,
    });
    expect(viewSheet("tiles", { weeks: true, align: false }, "Urlaub 2027")).toEqual({
      sheet: "tiles", heading: "Urlaub 2027", weeks: true, align: false, sources: true, allowance: false,
    });
  });
});
