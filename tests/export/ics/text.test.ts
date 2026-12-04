// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { utf8Length } from "../../../src/engine/file/limits";
import { escapeText, foldLine } from "../../../src/export/ics/text";
import { safeText } from "../../../src/export/text";

const anyText = fc.oneof(
  fc.string({ unit: "binary", maxLength: 300 }),
  // UTF-16 units, so lone surrogates too.
  fc.array(fc.integer({ min: 0, max: 0xffff }), { maxLength: 300 }).map((units) => String.fromCharCode(...units)),
);

describe("safeText", () => {
  it.each<[string, string, string]>([
    ["plain text as it is", "Urlaub (½, vormittags)", "Urlaub (½, vormittags)"],
    ["CR, LF and tabs as one space", "a\r\nb\n\n\tc\u2028d", "a b c d"],
    ["no other control characters", "a\0b\u0007c\u007fd\u009be", "abcde"],
    ["no bidirectional control characters", "a\u202eb\u2066c\u200fd\u061ce", "abcde"],
    ["no control character between line breaks", "a\n\u202e\0\nb", "a b"],
    ["lone surrogates as U+FFFD", "a\ud800b\udc00", "a\ufffdb\ufffd"],
    ["no surrogates joined by a removed character", "\ud83d\0\ude00", "\ufffd\ufffd"],
    ["trimmed", " \n a \t ", "a"],
    ["a formula as it is", "=cmd|' /C calc'!A0", "=cmd|' /C calc'!A0"],
    ["100 code points", "😀".repeat(10_000), "😀".repeat(100)],
    ["trimmed after the cut", `${"a".repeat(99)} b`, "a".repeat(99)],
  ])("gives %s", (_, text, expected) => { expect(safeText(text)).toBe(expected); });
  it("gives safe text for any text, and the same again", () => {
    fc.assert(fc.property(anyText, (text) => {
      const safe = safeText(text);
      expect(safe).not.toMatch(/\p{Cc}|\p{Bidi_Control}|\p{Cs}/u);
      expect(safe.trim()).toBe(safe);
      expect([...safe].length).toBeLessThanOrEqual(100);
      expect(safeText(safe)).toBe(safe);
    }));
  });
});

describe("escapeText", () => {
  it("escapes backslashes, semicolons, commas and line breaks", () => {
    expect(escapeText("a\\b;c,d:e\r\nf\ng\rh\"")).toBe("a\\\\b\\;c\\,d:e\\nf\\ng\\nh\"");
  });
});

describe("foldLine", () => {
  it("leaves a line of 75 octets and folds one of 76", () => {
    expect(foldLine("x".repeat(75))).toBe("x".repeat(75));
    expect(foldLine("x".repeat(76))).toBe(`${"x".repeat(75)}\r\n x`);
    expect(foldLine("x".repeat(150))).toBe(`${"x".repeat(75)}\r\n ${"x".repeat(74)}\r\n x`);
  });
  it.each(Array.from({ length: 12 }, (_, i) => 66 + i))("never splits ½ after %d octets", (before) => {
    const line = `${"x".repeat(before)}½${"y".repeat(100)}`;
    const folded = foldLine(line).split("\r\n");
    expect(folded[0]).toBe(before <= 73 ? `${"x".repeat(before)}½${"y".repeat(73 - before)}` : "x".repeat(Math.min(before, 75)));
    expect(folded.map((part, i) => (i === 0 ? part : part.slice(1))).join("")).toBe(line);
  });
  it("gives lines of at most 75 octets that unfold to the line", () => {
    fc.assert(fc.property(anyText, (text) => {
      const line = text.replace(/[\r\n]/g, "");
      const folded = foldLine(line);
      for (const part of folded.split("\r\n")) expect(utf8Length(part)).toBeLessThanOrEqual(75);
      expect(folded.replaceAll("\r\n ", "")).toBe(line);
    }));
  });
});
