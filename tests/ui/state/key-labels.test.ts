// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import deCatalog from "../../../src/ui/i18n/de.json";
import enCatalog from "../../../src/ui/i18n/en.json";
import { comboLabel, controlKeys, keyLabel } from "../../../src/ui/state/key-labels";
import { SHORTCUTS } from "../../../src/ui/state/shortcut-table";

const de = (key: string): string => (deCatalog as Record<string, string>)[key] ?? `missing ${key}`;
const en = (key: string): string => (enCatalog as Record<string, string>)[key] ?? `missing ${key}`;

describe("key labels", () => {
  it("names the keys in the language, with Cmd for Ctrl on a Mac", () => {
    expect(comboLabel(["Ctrl", "Shift", "Z"], de, false)).toBe("Strg+Umschalt+Z");
    expect(comboLabel(["Ctrl", "Shift", "Z"], de, true)).toBe("Cmd+Umschalt+Z");
    expect(comboLabel(["Ctrl", "O"], en, false)).toBe("Ctrl+O");
    expect(comboLabel(["Ctrl", "O"], en, true)).toBe("Cmd+O");
    expect(comboLabel(["Shift", "Move"], en, false)).toBe("Shift+movement key");
    expect(comboLabel(["Shift", "Move"], de, false)).toBe("Umschalt+Bewegungstaste");
  });

  it("shows letters and ? as they are", () => {
    expect(keyLabel("?", en, false)).toBe("?");
    expect(keyLabel("H", de, true)).toBe("H");
  });

  it("names every other key of the table from the catalog, not by its token", () => {
    for (const token of new Set(SHORTCUTS.flatMap((entry) => entry.keys.flat()))) {
      if (/^[A-Z?]$/.test(token)) continue;
      expect(keyLabel(token, de, false)).not.toMatch(/^missing /);
      expect(keyLabel(token, de, false)).not.toBe(token);
    }
  });

  it("gives a control its keys and the title of the main one, a single key only while the switch is on", () => {
    expect(controlKeys("save", false, de, false)).toEqual({ keyshortcuts: "Control+S Meta+S", title: "Strg+S" });
    expect(controlKeys("redo", true, en, true)).toEqual({ keyshortcuts: "Control+Y Meta+Y Control+Shift+Z Meta+Shift+Z", title: "Cmd+Y" });
    expect(controlKeys("help", true, de, false)).toEqual({ keyshortcuts: "?", title: "?" });
    expect(controlKeys("weeks", false, de, false)).toEqual({ keyshortcuts: undefined, title: undefined });
  });
});
