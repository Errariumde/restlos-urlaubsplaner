// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { BUNDLED_RULE_SETS, RULE_SETS_BLOCK_ID as BUILD_BLOCK_ID, RULE_SETS_DIR } from "../../../scripts/build/vite-restlos.ts";
import { dayFromIso } from "../../../src/engine/days.ts";
import { RULE_SETS_BLOCK_ID, readBundled, sortedBundled } from "../../../src/ui/files/new/bundled.ts";
import { textIn } from "../../../src/ui/files/new-bases.ts";

/** The tests in Node are type-checked without the DOM types. */
const { console } = globalThis as unknown as { readonly console: { error(...data: unknown[]): void } };

/** The block's entries as the build writes them. */
function buildEntries(): { key: string; file: unknown }[] {
  return BUNDLED_RULE_SETS.map((key) => ({ key, file: JSON.parse(readFileSync(`${RULE_SETS_DIR}/${key}.regeln.json`, "utf8")) as unknown }));
}

/** The oldest `checked` date of the file's references, read from the file. */
function oldestChecked(file: unknown): string {
  const { references } = (file as { contract: { references: Record<string, { checked: string }> } }).contract;
  return Object.values(references)
    .map(({ checked }) => checked)
    .sort()[0]!;
}

/** A rule set whose references were checked on the given dates. */
function entry(key: string, checked: readonly unknown[], change: Record<string, unknown> = {}): { key: string; file: unknown } {
  const references = Object.fromEntries(
    checked.map((date, index) => [`r${String(index)}`, { title: "Title", version: { de: "Fassung", en: "Version" }, url: "https://example.org/", checked: date }]),
  );
  return {
    key,
    file: { kind: "ruleSet", contract: { name: { de: "Name", en: "Name" }, description: "Description", references, region: { country: "DE" }, ...change } },
  };
}

describe("readBundled", () => {
  let logged: MockInstance;

  beforeEach(() => {
    logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses the build's block id", () => {
    expect(RULE_SETS_BLOCK_ID).toBe(BUILD_BLOCK_ID);
  });

  it("reads the six rule sets of the build", () => {
    const entries = buildEntries();
    const list = readBundled(entries);
    expect(list.map(({ key }) => key)).toEqual([...BUNDLED_RULE_SETS]);
    expect(list.find(({ key }) => key === "metall-elektro-bw")?.state).toBe("BW");
    expect(list.find(({ key }) => key === "banken")?.state).toBeUndefined();
    list.forEach((read, index) => {
      expect(read.fileName).toBe(`${read.key}.regeln.json`);
      expect(JSON.parse(read.text)).toEqual(entries[index]?.file);
      expect(read.checked).toBe(dayFromIso(oldestChecked(entries[index]?.file)));
      expect(read.references.length).toBeGreaterThan(0);
    });
    expect(logged).not.toHaveBeenCalled();
  });

  it("takes the oldest checked date", () => {
    const [read] = readBundled([entry("a", ["2026-12-01", "2026-10-18"])]);
    expect(read?.checked).toBe(dayFromIso("2026-10-18"));
    expect(read?.references.map(({ checked }) => checked)).toEqual([dayFromIso("2026-12-01"), dayFromIso("2026-10-18")]);
  });

  it("skips a malformed entry and logs it", () => {
    const withoutChecked = entry("b", ["2026-12-01"]);
    const references = (withoutChecked.file as { contract: { references: Record<string, Record<string, unknown>> } }).contract.references;
    delete references["r0"]!["checked"];
    const httpUrl = entry("d", ["2026-12-01"]);
    (httpUrl.file as { contract: { references: Record<string, Record<string, unknown>> } }).contract.references["r0"]!["url"] = "http://example.org/";
    const list = readBundled([entry("a", ["2026-12-01"]), withoutChecked, entry("c", ["2026-12-01"], { name: 42 }), httpUrl, null]);
    expect(list.map(({ key }) => key)).toEqual(["a"]);
    expect(logged).toHaveBeenCalledTimes(4);
  });

  it("skips entries without a key, a reference or a valid state or date", () => {
    const list = readBundled([
      { ...entry("x", ["2026-12-01"]), key: "" },
      entry("y", []),
      entry("z", ["2026-02-30"]),
      entry("w", ["2026-12-01"], { region: { country: "DE", state: 7 } }),
    ]);
    expect(list).toEqual([]);
    expect(logged).toHaveBeenCalledTimes(4);
  });

  it("gives [] for a value that isn't a list", () => {
    expect(readBundled({ key: "a" })).toEqual([]);
    expect(logged).toHaveBeenCalledTimes(1);
  });
});

describe("sortedBundled", () => {
  it("sorts by the name in the UI language", () => {
    const list = readBundled(buildEntries());
    const de = sortedBundled(list, "de").map(({ name }) => textIn(name, "de"));
    expect(de[0]).toMatch(/^Banken /);
    expect(de.at(-1)).toMatch(/^Versicherungen /);
    expect(sortedBundled(list, "de").map(({ key }) => key)).toEqual([
      "banken",
      "bauhauptgewerbe",
      "karneval-rheinland",
      "metall-elektro-bw",
      "oeffentlicher-dienst",
      "versicherungen",
    ]);
    expect(sortedBundled(list, "en").map(({ key }) => key)).toEqual([
      "banken",
      "karneval-rheinland",
      "bauhauptgewerbe",
      "versicherungen",
      "metall-elektro-bw",
      "oeffentlicher-dienst",
    ]);
  });
});
