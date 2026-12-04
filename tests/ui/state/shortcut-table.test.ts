// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import { calendarKeyOf } from "../../../src/ui/calendar/action-keys";
import { navKeyOf, type NavKey } from "../../../src/ui/calendar/grid-nav";
import { keyLabel } from "../../../src/ui/state/key-labels";
import { shortcut } from "../../../src/ui/state/keys";
import { ariaKeyshortcuts, SHORTCUTS, shortcutEntry, type KeyToken, type ShortcutAction } from "../../../src/ui/state/shortcut-table";

interface Press {
  key: string;
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/** The tokens that name one key, with what `event.key` holds for it. */
const NAMED: Readonly<Partial<Record<KeyToken, string>>> = {
  ArrowLeft: "ArrowLeft",
  ArrowRight: "ArrowRight",
  ArrowUp: "ArrowUp",
  ArrowDown: "ArrowDown",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  Space: " ",
  Delete: "Delete",
  Backspace: "Backspace",
  Enter: "Enter",
  ContextMenu: "ContextMenu",
  Escape: "Escape",
  "?": "?",
};
const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"] as KeyToken[];

/** Every named token and every letter A–Z, each with and without Ctrl and Shift. */
const EVERY_COMBO: readonly (readonly KeyToken[])[] = [...(Object.keys(NAMED) as KeyToken[]), ...LETTERS].flatMap((token) =>
  [[], ["Ctrl"], ["Shift"], ["Ctrl", "Shift"]].map((modifiers) => [...(modifiers as KeyToken[]), token]),
);

/** The key press of a combination without `Move`: Ctrl sets `ctrlKey`, a letter its lower case and `Key<L>`. */
function press(combo: readonly string[]): Press {
  const event: Press = { key: "", code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
  for (const token of combo) {
    if (token === "Ctrl") event.ctrlKey = true;
    else if (token === "Shift") event.shiftKey = true;
    else if (/^[A-Z]$/.test(token)) {
      event.key = token.toLowerCase();
      event.code = `Key${token}`;
    } else {
      event.key = NAMED[token as KeyToken] ?? token;
      event.code = token === "Space" ? "Space" : token;
    }
  }
  return event;
}

const NAV_ACTION: Readonly<Record<NavKey, ShortcutAction>> = {
  ArrowLeft: "move",
  ArrowRight: "move",
  ArrowUp: "move",
  ArrowDown: "move",
  Home: "weekEdge",
  End: "weekEdge",
  "Ctrl+Home": "monthEdge",
  "Ctrl+End": "monthEdge",
  PageUp: "month",
  PageDown: "month",
};

/** The calendar row a key press stands for in the calendar's own modules, or undefined. */
function calendarAction(event: Press): ShortcutAction | undefined {
  const nav = navKeyOf(event);
  if (nav !== undefined) return event.shiftKey ? "extend" : NAV_ACTION[nav];
  return calendarKeyOf(event);
}

const sameCombo = (a: readonly KeyToken[], b: readonly KeyToken[]) => a.length === b.length && a.every((token) => b.includes(token));
const CALENDAR = SHORTCUTS.filter((entry) => entry.by === "calendar");
/** The rows of the movement keys, which Shift turns into `extend`. */
const MOVEMENT = CALENDAR.filter((entry) => Object.values(NAV_ACTION).includes(entry.action));

describe("the shortcut table", () => {
  it("agrees with the calendar's keys", () => {
    // Every combination of every calendar row is recognised as its row.
    const moveKeys = shortcutEntry("move").keys;
    for (const entry of CALENDAR) {
      for (const combo of entry.keys) {
        const combos = combo.includes("Move") ? moveKeys.map((move) => [...combo.filter((token) => token !== "Move"), ...move]) : [combo];
        for (const each of combos) expect([each, calendarAction(press(each))]).toEqual([each, entry.action]);
      }
    }
    // Every key the calendar recognises is in a calendar row. Shift counts as the key without it for the action
    // keys (the calendar ignores it there), and Shift with a movement key is the row `extend`.
    for (const combo of EVERY_COMBO) {
      const action = calendarAction(press(combo));
      if (action === undefined) continue;
      const unshifted = combo.filter((each) => each !== "Shift");
      if (action === "extend") {
        expect(shortcutEntry("extend").keys).toContainEqual(["Shift", "Move"]);
        expect([combo, MOVEMENT.some((entry) => entry.keys.some((keys) => sameCombo(keys, unshifted)))]).toEqual([combo, true]);
      } else {
        const entry = shortcutEntry(action);
        expect([combo, entry.by, entry.keys.some((keys) => sameCombo(keys, unshifted))]).toEqual([combo, "calendar", true]);
      }
    }
  });

  it("shortcut() matches the shortcut rows and nothing else", () => {
    for (const entry of SHORTCUTS.filter((each) => each.by === "shortcut")) {
      for (const combo of entry.keys) {
        expect([combo, shortcut(press(combo), true)]).toEqual([combo, entry.action]);
        if (entry.single) expect([combo, shortcut(press(combo), false)]).toEqual([combo, undefined]);
      }
    }
    expect(shortcut(press(["Ctrl", "P"]), true)).toBeUndefined();
    // Nothing that no shortcut row has.
    for (const combo of EVERY_COMBO) {
      const result = shortcut(press(combo), true);
      if (result === undefined) continue;
      // `?` needs Shift on most layouts, so it matches with and without it.
      const pressed = combo.includes("?") ? combo.filter((token) => token !== "Shift") : combo;
      expect([combo, shortcutEntry(result).keys.some((keys) => sameCombo(keys, pressed))]).toEqual([combo, true]);
    }
  });

  it("has a description and key names in both catalogs", () => {
    const catalogs: Record<string, Record<string, string>> = { de, en };
    for (const [language, catalog] of Object.entries(catalogs)) {
      for (const entry of SHORTCUTS) expect([language, entry.describe, entry.describe in catalog]).toEqual([language, entry.describe, true]);
      const tokens = new Set(SHORTCUTS.flatMap((entry) => entry.keys.flat()));
      for (const token of tokens) {
        for (const mac of [false, true]) {
          keyLabel(
            token,
            (key) => {
              expect([language, key, key in catalog]).toEqual([language, key, true]);
              return catalog[key]!;
            },
            mac,
          );
        }
      }
    }
  });

  it("names the keys for aria-keyshortcuts", () => {
    expect(ariaKeyshortcuts("undo")).toBe("Control+Z Meta+Z");
    expect(ariaKeyshortcuts("redo")).toBe("Control+Y Meta+Y Control+Shift+Z Meta+Shift+Z");
    expect(ariaKeyshortcuts("help")).toBe("?");
    expect(ariaKeyshortcuts("view")).toBe("V");
  });

  it("the switch's hint names every single key", () => {
    const catalogs: Record<string, Record<string, string>> = { de, en };
    for (const [language, catalog] of Object.entries(catalogs)) {
      // The hint starts with the list of the keys, such as "V, W, K and ?.", before its first full stop.
      const list = catalog["settings.shortcutsHint"]!.split(".")[0]!.split(/, | and | und /);
      const single = SHORTCUTS.filter((entry) => entry.single).map((entry) => entry.keys[0]![0]!);
      expect([language, list]).toEqual([language, single]);
    }
  });
});
