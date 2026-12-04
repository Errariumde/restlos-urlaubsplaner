// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ENTRY = {
  key: "a",
  file: {
    contract: {
      name: "A",
      description: "Description",
      references: { r: { title: "Title", version: "Version", url: "https://example.org/", checked: "2026-12-01" } },
      region: { country: "DE" },
    },
  },
};

/** A page whose data blocks have the given texts; an id without a text has no block. */
function page(blocks: Record<string, string>): ReturnType<typeof vi.fn> {
  const getElementById = vi.fn((id: string) => (Object.hasOwn(blocks, id) ? { textContent: blocks[id] } : null));
  vi.stubGlobal("document", { getElementById });
  return getElementById;
}

/** The module afresh, without the list an earlier test kept. */
async function fresh(): Promise<typeof import("../../../src/ui/files/new/bundled.ts")> {
  vi.resetModules();
  return import("../../../src/ui/files/new/bundled.ts");
}

describe("bundledRuleSets", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads the block once and keeps its entries", async () => {
    const { bundledRuleSets } = await fresh();
    const getElementById = page({ "rule-sets": JSON.stringify([ENTRY]) });
    expect(bundledRuleSets().map(({ key }) => key)).toEqual(["a"]);
    expect(bundledRuleSets().map(({ key }) => key)).toEqual(["a"]);
    expect(getElementById).toHaveBeenCalledTimes(1);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("is [] for a missing block, read once", async () => {
    const { bundledRuleSets } = await fresh();
    const getElementById = page({});
    expect(bundledRuleSets()).toEqual([]);
    expect(bundledRuleSets()).toEqual([]);
    expect(getElementById).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith("The page has no #rule-sets data block.", expect.any(Error));
  });

  it("is [] for a block that isn't valid JSON", async () => {
    const { bundledRuleSets } = await fresh();
    page({ "rule-sets": "[" });
    expect(bundledRuleSets()).toEqual([]);
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith("The #rule-sets data block isn't valid JSON.", expect.any(Error));
    expect((vi.mocked(console.error).mock.calls[0]![1] as Error).cause).toBeInstanceOf(SyntaxError);
  });
});
