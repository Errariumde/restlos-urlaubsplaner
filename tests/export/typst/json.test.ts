// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { asciiJson, checkRawJson, wellFormedStrings } from "../../../src/export/typst/json";

/** Any text, as UTF-16 units, so with lone surrogates, control characters and backticks too. */
const anyText = fc.oneof(
  fc.string({ unit: "binary", maxLength: 60 }),
  fc.array(fc.integer({ min: 0, max: 0xffff }), { maxLength: 60 }).map((units) => String.fromCharCode(...units)),
  fc.constantFrom("```", "`", "\n", "\u2028", "\u007f", "*/", "//", "#", "]", "\\", '"'),
);

/** Any JSON value, with any texts as strings and as keys. */
const anyJson = fc.letrec((tie) => ({
  value: fc.oneof(
    { depthSize: "small" },
    fc.constant(null),
    fc.boolean(),
    fc.integer(),
    fc.double({ noNaN: true, noDefaultInfinity: true }).filter((x) => !Object.is(x, -0)),
    anyText,
    fc.array(tie("value"), { maxLength: 4 }),
    fc.dictionary(anyText, tie("value"), { maxKeys: 4 }),
  ),
})).value;

/** Every string of a JSON value, keys too. */
function texts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(texts);
  if (typeof value === "object" && value !== null) return Object.entries(value).flatMap(([key, item]) => [key, ...texts(item)]);
  return [];
}

describe("asciiJson", () => {
  it.each<[string, unknown, string]>([
    ["a letter outside ASCII", "ä", '"\\u00e4"'],
    ["a character above U+FFFF as its UTF-16 pair", "😀", '"\\ud83d\\ude00"'],
    ["a backtick", "`", '"\\u0060"'],
    ["DEL", "\u007f", '"\\u007f"'],
    ["the line separator", "\u2028", '"\\u2028"'],
    ["a lone surrogate, still escaped", "a\ud800b", '"a\\ud800b"'],
    ["a line break as JSON escapes it", "a\nb", '"a\\nb"'],
    ["an object, compact", { a: [1, "x"], b: null }, '{"a":[1,"x"],"b":null}'],
  ])("writes %s", (_, value, text) => {
    expect(asciiJson(value)).toBe(text);
  });

  it("writes JSON that passes the check, holds no line break and reads back equal", () => {
    fc.assert(
      fc.property(anyJson, (value) => {
        const text = asciiJson(value);
        expect(() => checkRawJson(text)).not.toThrow();
        expect(text).not.toMatch(/[\n\r]/);
        expect(JSON.parse(text)).toEqual(value);
      }),
      { seed: 20261127, numRuns: 500 },
    );
  });

  it("throws for a value JSON can't hold", () => {
    expect(() => asciiJson(undefined)).toThrow();
  });
});

describe("checkRawJson", () => {
  it.each<[string, string]>([
    ["a backtick", '{"a":"`"}'],
    ["a line break", '{"a":1,\n"b":2}'],
    ["a letter outside ASCII", '{"a":"é"}'],
    ["a tab", '{"a":\t1}'],
    ["DEL", '{"a":"\u007f"}'],
  ])("throws on %s", (_, text) => {
    expect(() => checkRawJson(text)).toThrow();
  });

  it("passes printable ASCII without a backtick", () => {
    expect(() => checkRawJson('{"a":"\\u0060 ~ !"}')).not.toThrow();
  });
});

describe("wellFormedStrings", () => {
  it("puts U+FFFD for each lone surrogate, in strings and keys, at any depth", () => {
    expect(wellFormedStrings({ "k\udc00": ["a\ud800", { b: "😀" }, 1, null, true] })).toEqual({ "k\ufffd": ["a\ufffd", { b: "😀" }, 1, null, true] });
  });

  it("leaves no lone surrogate and changes nothing else", () => {
    fc.assert(
      fc.property(anyJson, (value) => {
        const fixed = wellFormedStrings(value);
        expect(texts(fixed).some((text) => /\p{Cs}/u.test(text))).toBe(false);
        expect(JSON.stringify(fixed)).toBe(JSON.stringify(value).replace(/\\ud[89a-f][0-9a-f]{2}/g, "\ufffd"));
      }),
      { seed: 20261127, numRuns: 300 },
    );
  });
});
