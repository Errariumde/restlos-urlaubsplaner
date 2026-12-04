// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { helpKeyAction } from "../../../src/ui/help/help-key";

const QUESTION = { key: "?", code: "Minus", ctrlKey: false, metaKey: false, shiftKey: true, altKey: false, repeat: false, defaultPrevented: false };
const FREE = { single: true, takesText: false, top: undefined };
const IN_DIALOG = { ...FREE, top: { target: { topic: "privacy", anchor: "browser" } } } as const;

describe("helpKeyAction", () => {
  it("opens the contents on ? outside fields and layers", () => {
    expect(helpKeyAction(QUESTION, FREE)).toBe("contents");
    expect(helpKeyAction({ ...QUESTION, shiftKey: false }, FREE)).toBe("contents");
    expect(helpKeyAction({ ...QUESTION, key: "v", code: "KeyV", shiftKey: false }, FREE)).toBeUndefined();
  });

  it("opens the top layer's topic", () => {
    expect(helpKeyAction(QUESTION, IN_DIALOG)).toEqual({ topic: "privacy", anchor: "browser" });
    expect(helpKeyAction({ ...QUESTION, key: "v", code: "KeyV", shiftKey: false }, IN_DIALOG)).toBeUndefined();
  });

  it("does nothing on a layer without a topic", () => {
    expect(helpKeyAction(QUESTION, { ...FREE, top: { target: undefined } })).toBeUndefined();
  });

  it("does nothing with the switch off, in a field, held, or prevented", () => {
    for (const context of [FREE, IN_DIALOG]) {
      expect(helpKeyAction(QUESTION, { ...context, single: false })).toBeUndefined();
      expect(helpKeyAction(QUESTION, { ...context, takesText: true })).toBeUndefined();
      expect(helpKeyAction({ ...QUESTION, repeat: true }, context)).toBeUndefined();
      expect(helpKeyAction({ ...QUESTION, defaultPrevented: true }, context)).toBeUndefined();
    }
  });
});
