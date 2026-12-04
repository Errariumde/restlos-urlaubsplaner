// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AboutData } from "../../../src/ui/about/types.ts";

const DATA: AboutData = {
  version: "1.0.0",
  repository: "https://github.com/errariumde/restlos-urlaubsplaner",
  holidays: [{ country: "DE", nameKey: "country.DE", first: "2026-10-18", last: "2026-12-01" }],
  licence: { id: "EUPL-1.2", text: "EUPL text" },
  components: [
    { name: "ical.js", version: "2.2.1", licence: "MPL-2.0", text: "MPL text", source: "https://github.com/kewisch/ical.js" },
    { name: "svelte", version: "5.57.2", licence: "MIT", text: "MIT text" },
  ],
  logo: '<svg><path fill="currentColor"/></svg>',
};

/** A page whose data blocks have the given texts; an id without a text has no block. */
function page(blocks: Record<string, string>): void {
  vi.stubGlobal("document", { getElementById: (id: string) => (Object.hasOwn(blocks, id) ? { textContent: blocks[id] } : null) });
}

/** The module afresh, without the block an earlier test kept. */
async function fresh(): Promise<typeof import("../../../src/ui/about/data.ts")> {
  vi.resetModules();
  return import("../../../src/ui/about/data.ts");
}

describe("aboutData", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads and keeps the block", async () => {
    const { aboutData } = await fresh();
    const blocks = { about: JSON.stringify(DATA) };
    page(blocks);
    expect(aboutData()).toEqual(DATA);
    blocks.about = "{";
    expect(aboutData()).toEqual(DATA);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("gives undefined with one error for a missing block", async () => {
    const { aboutData } = await fresh();
    page({});
    expect(aboutData()).toBeUndefined();
    expect(aboutData()).toBeUndefined();
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith("The page has no #about data block.", expect.any(Error));
  });

  it("gives undefined with one error for a block that isn't JSON", async () => {
    const { aboutData } = await fresh();
    page({ about: "{" });
    expect(aboutData()).toBeUndefined();
    expect(aboutData()).toBeUndefined();
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith("The #about data block isn't valid JSON.", expect.any(Error));
    expect((vi.mocked(console.error).mock.calls[0]![1] as Error).cause).toBeInstanceOf(SyntaxError);
  });

  it("gives undefined with one error for JSON of the wrong shape", async () => {
    const { aboutData } = await fresh();
    page({ about: JSON.stringify({ ...DATA, logo: 1 }) });
    expect(aboutData()).toBeUndefined();
    expect(aboutData()).toBeUndefined();
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith("The #about data block isn't the About data.", expect.any(Error));
  });

  it("refuses data of the wrong shape", async () => {
    const { isAboutData } = await fresh();
    const withoutLogo: Record<string, unknown> = { ...DATA };
    delete withoutLogo.logo;
    const [first, second] = DATA.components as [AboutData["components"][0], AboutData["components"][0]];
    const withoutText: Record<string, unknown> = { ...first };
    delete withoutText.text;
    expect(isAboutData(DATA)).toBe(true);
    expect(isAboutData(null)).toBe(false);
    expect(isAboutData([])).toBe(false);
    expect(isAboutData(withoutLogo)).toBe(false);
    expect(isAboutData({ ...DATA, version: 1 })).toBe(false);
    const withoutLicence: Record<string, unknown> = { ...DATA };
    delete withoutLicence.licence;
    const holidayWithoutNameKey: Record<string, unknown> = { ...DATA.holidays[0] };
    delete holidayWithoutNameKey.nameKey;
    expect(isAboutData({ ...DATA, holidays: "DE" })).toBe(false);
    expect(isAboutData(withoutLicence)).toBe(false);
    expect(isAboutData({ ...DATA, licence: { id: "EUPL-1.2", text: 1 } })).toBe(false);
    expect(isAboutData({ ...DATA, holidays: [holidayWithoutNameKey] })).toBe(false);
    expect(isAboutData({ ...DATA, holidays: [{ ...DATA.holidays[0], last: "1.12.2026" }] })).toBe(false);
    expect(isAboutData({ ...DATA, holidays: [{ ...DATA.holidays[0], first: "18.10.2026" }] })).toBe(false);
    expect(isAboutData({ ...DATA, components: [withoutText, second] })).toBe(false);
    expect(isAboutData({ ...DATA, components: [{ ...first, source: 3 }] })).toBe(false);
    expect(isAboutData({ ...DATA, components: "x" })).toBe(false);
    expect(isAboutData({ ...DATA, logo: "<svg/>" })).toBe(false);
    expect(isAboutData({ ...DATA, logo: '<svg><path fill="currentColor"/><path fill="currentColor"/></svg>' })).toBe(false);
  });
});
