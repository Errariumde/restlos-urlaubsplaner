// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { HeldKey, isPress } from "../../../src/ui/controls/held-key.ts";

/** Presses the key, or repeats it, and says whether it was let through. */
function press(held: HeldKey, code: string, repeat = false, key = code): boolean {
  let prevented = 0;
  let stopped = 0;
  held.keydown({ code, key, repeat, preventDefault: () => void (prevented += 1), stopImmediatePropagation: () => void (stopped += 1) });
  expect(stopped).toBe(prevented);
  return prevented === 0;
}
const up = (held: HeldKey, code: string, key = code): void => held.keyup({ code, key });

/** A key that pressed something and is still down. */
function holding(code: string, key = code): HeldKey {
  const held = new HeldKey();
  expect(press(held, code, false, key)).toBe(true);
  held.hold();
  return held;
}

describe("a held key", () => {
  it.each([["Enter", "Enter"], ["NumpadEnter", "Enter"], ["Space", " "], ["", "Enter"], ["", " "]])("that pressed something does nothing until its release: code %j, key %j", (code, key) => {
    const held = holding(code, key);
    expect([press(held, code, true, key), press(held, code, true, key)]).toEqual([false, false]);
    up(held, code, key);
    expect([press(held, code, false, key), press(held, code, true, key)]).toEqual([true, true]);
  });

  it("that pressed nothing repeats", () => {
    const held = new HeldKey();
    expect([press(held, "Enter"), press(held, "Enter", true)]).toEqual([true, true]);
  });

  it.each(["ArrowDown", "KeyS", "Tab"])("that presses no button repeats: %s", (code) => {
    expect(press(holding(code), code, true)).toBe(true);
  });

  it("stays held when another key is released or pressed", () => {
    const held = holding("Enter");
    up(held, "ShiftLeft");
    expect(press(held, "ShiftLeft")).toBe(true);
    expect([press(held, "ShiftLeft", true), press(held, "Enter", true)]).toEqual([true, false]);
  });

  it("is free once the window loses the keys", () => {
    const held = holding("Enter");
    held.blur();
    expect(press(held, "Enter", true)).toBe(true);
  });

  it("is free with a fresh press of it, whose release never came", () => {
    const held = holding("Enter");
    expect([press(held, "Enter"), press(held, "Enter", true)]).toEqual([true, true]);
  });

  it("without a key down nothing is held", () => {
    const held = holding("Enter");
    up(held, "Enter");
    held.hold();
    expect(press(held, "Enter", true)).toBe(true);
  });

  it("says when the key down came as a repeat, until its release, the next fresh press or the blur", () => {
    const held = new HeldKey();
    expect(held.repeating).toBe(false);
    press(held, "Enter");
    expect(held.repeating).toBe(false);
    press(held, "Enter", true);
    expect(held.repeating).toBe(true);
    up(held, "ShiftLeft");
    expect(held.repeating).toBe(true);
    up(held, "Enter");
    expect(held.repeating).toBe(false);
    press(held, "Enter", true);
    press(held, "Enter");
    expect(held.repeating).toBe(false);
    press(held, "Enter", true);
    held.blur();
    expect(held.repeating).toBe(false);
  });
});

describe("a press", () => {
  it("is a click of a mouse or a key, not the second click of a double click", () => {
    const held = new HeldKey();
    expect([isPress(1, held), isPress(0, held), isPress(2, held), isPress(3, held)]).toEqual([true, true, false, false]);
  });

  it("holds the key that made it, so its repeats press nothing", () => {
    const held = new HeldKey();
    expect(press(held, "Enter")).toBe(true);
    expect(isPress(0, held)).toBe(true);
    expect(press(held, "Enter", true)).toBe(false);
    up(held, "Enter");
    expect(press(held, "Enter")).toBe(true);
  });

  it("is not a click of a key's repeat that went down while nothing took its press, until the key is released", () => {
    const held = new HeldKey();
    expect(press(held, "Enter", true)).toBe(true);
    expect(isPress(0, held)).toBe(false);
    // A mouse click is a press all the same.
    expect(isPress(1, held)).toBe(true);
    up(held, "Enter");
    expect(press(held, "Enter")).toBe(true);
    expect(isPress(0, held)).toBe(true);
  });
});
