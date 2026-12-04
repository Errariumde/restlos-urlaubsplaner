// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HelpData } from "../../../src/ui/help/tree.ts";

const DATA: HelpData = { topics: {}, order: ["privacy"], aliases: { old: "privacy" } };

/** A page whose data blocks have the given texts; an id without a text has no block. */
function page(blocks: Record<string, string>): void {
  vi.stubGlobal("document", { getElementById: (id: string) => (Object.hasOwn(blocks, id) ? { textContent: blocks[id] } : null) });
}

/** The module afresh, without the blocks an earlier test kept. */
async function fresh(): Promise<typeof import("../../../src/ui/help/data.ts")> {
  vi.resetModules();
  return import("../../../src/ui/help/data.ts");
}

describe("helpData", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads and keeps a language's block", async () => {
    const { helpData } = await fresh();
    const blocks = { "help-de": JSON.stringify(DATA), "help-en": JSON.stringify({ ...DATA, order: [] }) };
    page(blocks);
    expect(helpData("de")).toEqual(DATA);
    blocks["help-de"] = "{";
    expect(helpData("de")).toEqual(DATA);
    expect(helpData("en")).toEqual({ ...DATA, order: [] });
    expect(console.error).not.toHaveBeenCalled();
  });

  it("is undefined for a missing or broken block", async () => {
    const { helpData } = await fresh();
    page({ "help-de": "{" });
    expect(helpData("de")).toBeUndefined();
    expect(helpData("en")).toBeUndefined();
    expect(helpData("de")).toBeUndefined();
    expect(helpData("en")).toBeUndefined();
    expect(console.error).toHaveBeenCalledTimes(2);
    // The message names the block as text, with the error after it.
    expect(console.error).toHaveBeenNthCalledWith(1, "The #help-de data block isn't valid JSON.", expect.any(Error));
    expect(console.error).toHaveBeenNthCalledWith(2, "The page has no #help-en data block.", expect.any(Error));
    expect((vi.mocked(console.error).mock.calls[0]![1] as Error).cause).toBeInstanceOf(SyntaxError);
  });
});
