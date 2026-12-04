// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { PrintController, type PrintPage } from "../../../src/ui/print/print.svelte.ts";
import type { PrintSheet } from "../../../src/ui/print/sheet.ts";

const band: PrintSheet = { sheet: "band", heading: "Urlaub 2027", weeks: true, align: false, sources: true, allowance: false };
const tiles: PrintSheet = { ...band, sheet: "tiles" };

/** A controller whose page records what it was told. */
function setup() {
  const told: string[] = [];
  const page: PrintPage = {
    show: (sheet) => told.push(`show ${sheet.sheet}`),
    hide: () => told.push("hide"),
  };
  return { told, print: new PrintController(page) };
}

describe("the print root's mount rules", () => {
  it("mounts nothing at first", () => {
    const { print } = setup();
    expect(print.mounted).toBeUndefined();
    expect(print.owner).toBeUndefined();
  });

  it("mounts the sheet of the view at beforeprint, and removes it at afterprint or the next input", () => {
    const { print, told } = setup();
    print.beforePrint(band);
    expect(print.mounted).toEqual(band);
    expect(print.owner).toBe("view");
    print.printed();
    expect(print.mounted).toBeUndefined();
    print.printed();
    expect(told).toEqual(["show band", "hide"]);
  });

  it("mounts the sheet of the view anew at every beforeprint", () => {
    const { print, told } = setup();
    print.beforePrint(band);
    print.beforePrint(tiles);
    expect(print.mounted).toEqual(tiles);
    expect(told).toEqual(["show band", "show tiles"]);
  });

  it("removes an old sheet of the view at a beforeprint without a plan", () => {
    const { print, told } = setup();
    print.beforePrint(band);
    print.beforePrint(undefined);
    expect(print.mounted).toBeUndefined();
    print.beforePrint(undefined);
    expect(told).toEqual(["show band", "hide"]);
  });

  it("keeps the dialog's sheet at beforeprint, afterprint and input, and updates its options", () => {
    const { print, told } = setup();
    print.mount(tiles);
    expect(print.owner).toBe("dialog");
    print.beforePrint(band);
    print.printed();
    expect(print.mounted).toEqual(tiles);
    const weeksOff = { ...tiles, weeks: false };
    print.mount(weeksOff);
    expect(print.mounted).toEqual(weeksOff);
    print.unmount();
    expect(print.mounted).toBeUndefined();
    expect(told).toEqual(["show tiles", "show tiles", "hide"]);
  });

  it("gives a sheet of the view that is still mounted to the dialog that mounts its own", () => {
    const { print } = setup();
    print.beforePrint(band);
    print.mount(tiles);
    print.printed();
    expect(print.mounted).toEqual(tiles);
    expect(print.owner).toBe("dialog");
  });
});
