// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hash } from "../../src/engine/hash";
import { fingerprint } from "../../src/engine/file/fingerprint";
import { readFile } from "../../src/engine/file/read";
import { writeIndented } from "../../src/engine/file/write";

describe("hash", () => {
  it("is the fingerprint's", () => {
    const read = readFile(readFileSync("examples/minimal/minimal.urlaub.json", "utf8"));
    if (!read.ok || read.file.kind !== "plan") throw new Error("Not read as a plan file");
    expect(fingerprint(read.file)).toBe(`1:${hash(writeIndented({ ...read.file, revision: 1 }))}`);
  });

  it("is of a module that imports nothing, so that the page takes nothing else with it", () => {
    expect(readFileSync("src/engine/hash.ts", "utf8")).not.toMatch(/^import\b/m);
  });
});
