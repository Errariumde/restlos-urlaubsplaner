// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { shortcut } from "../../../src/ui/state/keys";

const NONE = { key: "", code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
const press = (event: Partial<typeof NONE>) => shortcut({ ...NONE, ...event }, true);
const pressWithoutLetters = (event: Partial<typeof NONE>) => shortcut({ ...NONE, ...event }, false);

describe("shortcut", () => {
  it("maps Ctrl or Cmd with Z to undo, and with Shift to redo", () => {
    expect(press({ key: "z", code: "KeyZ", ctrlKey: true })).toBe("undo");
    expect(press({ key: "z", code: "KeyZ", metaKey: true })).toBe("undo");
    expect(press({ key: "Z", code: "KeyZ", ctrlKey: true, shiftKey: true })).toBe("redo");
    expect(press({ key: "z", code: "KeyZ", metaKey: true, shiftKey: true })).toBe("redo");
  });

  it("maps Ctrl or Cmd with Y to redo", () => {
    expect(press({ key: "y", code: "KeyY", ctrlKey: true })).toBe("redo");
    expect(press({ key: "y", code: "KeyY", metaKey: true })).toBe("redo");
    expect(press({ key: "Y", code: "KeyY", ctrlKey: true, shiftKey: true })).toBeUndefined();
  });

  it("maps V, W and K without modifiers, in either case", () => {
    expect(press({ key: "v", code: "KeyV" })).toBe("view");
    expect(press({ key: "W", code: "KeyW" })).toBe("align");
    expect(press({ key: "k", code: "KeyK" })).toBe("weeks");
  });

  it("falls back to the physical key when the layout isn't Latin", () => {
    expect(press({ key: "я", code: "KeyZ", ctrlKey: true })).toBe("undo");
    expect(press({ key: "я", code: "KeyV" })).toBe("view");
    expect(press({ key: "Dead", code: "KeyK" })).toBe("weeks");
  });

  it("prefers the typed Latin letter over the physical key", () => {
    // Dvorak: the key at KeyV types "k".
    expect(press({ key: "k", code: "KeyV" })).toBe("weeks");
  });

  it("opens with Ctrl+O and Cmd+O, also on a Cyrillic layout", () => {
    expect(press({ key: "o", code: "KeyO", ctrlKey: true })).toBe("open");
    expect(press({ key: "O", code: "KeyO", metaKey: true })).toBe("open");
    expect(press({ key: "щ", code: "KeyO", ctrlKey: true })).toBe("open");
    expect(press({ key: "O", code: "KeyO", ctrlKey: true, shiftKey: true })).toBeUndefined();
    expect(press({ key: "o", code: "KeyO", ctrlKey: true, altKey: true })).toBeUndefined();
    expect(press({ key: "o", code: "KeyO" })).toBeUndefined();
  });

  it("saves with Ctrl+S and Cmd+S, also on a Cyrillic layout", () => {
    expect(press({ key: "s", code: "KeyS", ctrlKey: true })).toBe("save");
    expect(press({ key: "s", code: "KeyS", metaKey: true })).toBe("save");
    expect(press({ key: "ы", code: "KeyS", ctrlKey: true })).toBe("save");
    expect(press({ key: "S", code: "KeyS", ctrlKey: true, shiftKey: true })).toBeUndefined();
    expect(press({ key: "s", code: "KeyS", ctrlKey: true, altKey: true })).toBeUndefined();
    expect(press({ key: "s", code: "KeyS" })).toBeUndefined();
  });

  it("ignores the letters with other modifiers", () => {
    expect(press({ key: "v", code: "KeyV", ctrlKey: true })).toBeUndefined();
    expect(press({ key: "v", code: "KeyV", metaKey: true })).toBeUndefined();
    expect(press({ key: "v", code: "KeyV", altKey: true })).toBeUndefined();
    expect(press({ key: "V", code: "KeyV", shiftKey: true })).toBeUndefined();
    expect(press({ key: "z", code: "KeyZ", ctrlKey: true, altKey: true })).toBeUndefined();
  });

  it("gives nothing for V, W and K while the letters are off", () => {
    expect(pressWithoutLetters({ key: "v", code: "KeyV" })).toBeUndefined();
    expect(pressWithoutLetters({ key: "w", code: "KeyW" })).toBeUndefined();
    expect(pressWithoutLetters({ key: "k", code: "KeyK" })).toBeUndefined();
  });

  it.each([{ ctrlKey: true }, { metaKey: true }])("keeps the keys with %j while the letters are off", (modifier) => {
    expect(pressWithoutLetters({ key: "z", code: "KeyZ", ...modifier })).toBe("undo");
    expect(pressWithoutLetters({ key: "Z", code: "KeyZ", shiftKey: true, ...modifier })).toBe("redo");
    expect(pressWithoutLetters({ key: "y", code: "KeyY", ...modifier })).toBe("redo");
    expect(pressWithoutLetters({ key: "o", code: "KeyO", ...modifier })).toBe("open");
    expect(pressWithoutLetters({ key: "s", code: "KeyS", ...modifier })).toBe("save");
  });

  it("maps ? to help, with or without Shift, only with the single keys on", () => {
    expect(press({ key: "?", code: "Minus" })).toBe("help");
    expect(press({ key: "?", code: "Minus", shiftKey: true })).toBe("help");
    expect(pressWithoutLetters({ key: "?", code: "Minus", shiftKey: true })).toBeUndefined();
    expect(press({ key: "?", code: "Slash", shiftKey: true, ctrlKey: true })).toBeUndefined();
    expect(press({ key: "?", code: "Slash", shiftKey: true, altKey: true })).toBeUndefined();
    expect(press({ key: "?", code: "Slash", shiftKey: true, metaKey: true })).toBeUndefined();
  });

  it("allows AltGr with ?, which Windows sends as Ctrl and Alt, but never Cmd", () => {
    const altGraph = (key: string) => key === "AltGraph";
    expect(shortcut({ ...NONE, key: "?", code: "Minus", ctrlKey: true, altKey: true, getModifierState: altGraph }, true)).toBe("help");
    expect(shortcut({ ...NONE, key: "?", code: "Minus", metaKey: true, getModifierState: altGraph }, true)).toBeUndefined();
    expect(shortcut({ ...NONE, key: "?", code: "Minus", ctrlKey: true, altKey: true, getModifierState: () => false }, true)).toBeUndefined();
  });

  it("ignores everything else", () => {
    expect(press({ key: "a", code: "KeyA" })).toBeUndefined();
    expect(press({ key: "z", code: "KeyZ" })).toBeUndefined();
    expect(press({ key: "Enter", code: "Enter" })).toBeUndefined();
  });
});
