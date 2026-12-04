// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { jsonErrorPosition } from "../../../src/engine/file/json-position";

const parses = (text: string): boolean => {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
};
/** The scanner finds an error exactly when `JSON.parse` throws. */
const agrees = (text: string): boolean => (jsonErrorPosition(text) === undefined) === parses(text);

const ALPHABET = [..."{}[]\",:0123456789-+.eEtrufalsn \t\n\r\\", "x", "\u0001", "😀"];
const character = fc.constantFrom(...ALPHABET);
const jsonText = fc.json();

describe("jsonErrorPosition", () => {
  it.each([
    ["{", 1, 2],
    ["", 1, 1],
    ["   ", 1, 4],
    ["{}x", 1, 3],
    ["01", 1, 2],
    ["-", 1, 2],
    ["1.", 1, 3],
    ["[1,]", 1, 4],
    ['{"a":1,}', 1, 8],
    ["trux", 1, 4],
    ['"\\x"', 1, 3],
    ['{\r\n  "a": tru\r\n}', 2, 11],
    ['{\r"a" 1}', 2, 5],
    ['{\n"a" 1}', 2, 5],
    ['["😀" x]', 1, 6],
  ])("finds the error in %j at %i:%i", (text, line, column) => expect(jsonErrorPosition(text)).toEqual({ line, column }));

  it("agrees with JSON.parse on strings", () => {
    expect(jsonErrorPosition("\"a\u0001\"")).toEqual({ line: 1, column: 3 });
    expect(jsonErrorPosition("\"\uD800\"")).toBeUndefined();
    expect(jsonErrorPosition("\"\u007F\"")).toBeUndefined();
    expect(jsonErrorPosition("\" \"")).toBeUndefined();
  });

  it("finds the end of a deep nest without recursion", () =>
    expect(jsonErrorPosition("[".repeat(1_000_000))).toEqual({ line: 1, column: 1_000_001 }));

  it("finds no error in a JSON text", () =>
    fc.assert(fc.property(jsonText, (text) => jsonErrorPosition(text) === undefined)));
  it("agrees with JSON.parse on any text of JSON characters", () =>
    fc.assert(fc.property(fc.string({ unit: character, maxLength: 20 }), agrees), { numRuns: 2000 }));
  it("agrees with JSON.parse on a JSON text with one character deleted", () =>
    fc.assert(
      fc.property(jsonText, fc.nat(), (text, index) => {
        const at = text.length === 0 ? 0 : index % text.length;
        return agrees(text.slice(0, at) + text.slice(at + 1));
      }),
      { numRuns: 1000 },
    ));
  it("agrees with JSON.parse on a JSON text with one character inserted", () =>
    fc.assert(
      fc.property(jsonText, fc.nat(), character, (text, index, inserted) => {
        const at = index % (text.length + 1);
        return agrees(text.slice(0, at) + inserted + text.slice(at));
      }),
      { numRuns: 1000 },
    ));
});
