// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { imageKey } from "../../../src/engine/file/image-key";

const KEY = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$|^_[A-Za-z0-9._-]{1,99}$/;

describe("imageKey", () => {
  it.each([
    ["Logo Firma.PNG", "Logo_Firma.PNG"],
    ["Ä.png", "A.png"],
    ["../x.png", "x.png"],
    ["con.png", "_con.png"],
    ["COM1.jpg", "_COM1.jpg"],
    ["lpt9", "_lpt9"],
    ["Con.tar.gz", "_Con.tar.gz"],
    ["console.png", "console.png"],
    ["com10.png", "com10.png"],
    ["a  //  b.svg", "a_b.svg"],
    ["-x.png", "x.png"],
    ["😀", "image"],
    ["", "image"],
    ["...", "image"],
    ["a.png.", "a.png"],
    ["con.", "_con"],
    ["Logo.PNG", "Logo.PNG"],
  ])("maps %j to %j", (name, key) => expect(imageKey(name)).toBe(key));

  it("cuts a long name to 100 characters", () => {
    expect(imageKey("a".repeat(150) + ".png")).toHaveLength(100);
    expect(imageKey("con." + "a".repeat(150))).toHaveLength(100);
    // A cut that ends in dots loses them.
    expect(imageKey("a".repeat(98) + "...b")).toBe("a".repeat(98));
  });

  it("gives a safe key, and the key of a key is itself", () => {
    fc.assert(
      fc.property(fc.oneof(fc.string({ unit: "binary", maxLength: 150 }), fc.string({ unit: fc.constantFrom("c", "o", "n", "C", ".", "_", "-", " ", "1", "Ä", "/", "a"), maxLength: 120 })), (name) => {
        const key = imageKey(name);
        expect(key).toMatch(KEY);
        expect(key.endsWith(".")).toBe(false);
        expect(imageKey(key)).toBe(key);
      }),
    );
  });
});
