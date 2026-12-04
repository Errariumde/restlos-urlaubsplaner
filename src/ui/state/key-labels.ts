// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The names of the keys of the shortcut table, for the help and the tooltips (docs/dev/en/reference/keyboard-shortcuts.md,
// "The shortcut table"). Pure: the caller passes the catalog lookup and whether the page runs on a Mac.
import { ariaKeyshortcuts, shortcutEntry, type KeyToken, type ShortcutAction } from "./shortcut-table.ts";

type Translate = (key: string) => string;

type Letter = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L" | "M" | "N" | "O" | "P" | "Q" | "R" | "S" | "T" | "U" | "V" | "W" | "X" | "Y" | "Z";
/** The tokens that show as they are. Every other token has a catalog key, so no English name shows in German. */
type Character = Extract<KeyToken, Letter | "?">;

function isCharacter(token: KeyToken): token is Character {
  return /^[A-Z?]$/.test(token);
}

/** The name of one key in the language of `t`; letters and `?` show as they are, Ctrl as Cmd on a Mac. */
export function keyLabel(token: KeyToken, t: Translate, mac: boolean): string {
  if (isCharacter(token)) return token;
  switch (token) {
    case "Ctrl":
      return mac ? t("key.cmd") : t("key.ctrl");
    case "Shift":
      return t("key.shift");
    case "Move":
      return t("key.move");
    case "ArrowLeft":
      return t("key.arrowLeft");
    case "ArrowRight":
      return t("key.arrowRight");
    case "ArrowUp":
      return t("key.arrowUp");
    case "ArrowDown":
      return t("key.arrowDown");
    case "Home":
      return t("key.home");
    case "End":
      return t("key.end");
    case "PageUp":
      return t("key.pageUp");
    case "PageDown":
      return t("key.pageDown");
    case "Space":
      return t("key.space");
    case "Delete":
      return t("key.delete");
    case "Backspace":
      return t("key.backspace");
    case "Enter":
      return t("key.enter");
    case "ContextMenu":
      return t("key.contextMenu");
    case "Escape":
      return t("key.escape");
    default: {
      const named: never = token;
      throw new Error(`No name for the key ${String(named)}`);
    }
  }
}

/** The name of a combination, its keys joined by "+", as in "Strg+Umschalt+Z". */
export function comboLabel(combo: readonly KeyToken[], t: Translate, mac: boolean): string {
  return combo.map((token) => keyLabel(token, t, mac)).join("+");
}

/**
 * What a control says of its action's keys: `aria-keyshortcuts`, and a title naming the main combination for a
 * control whose title is apart from its name. A key the single-key switch turns off has neither while `single` is off.
 */
export function controlKeys(action: ShortcutAction, single: boolean, t: Translate, mac: boolean): { keyshortcuts: string | undefined; title: string | undefined } {
  const entry = shortcutEntry(action);
  if (entry.single && !single) return { keyshortcuts: undefined, title: undefined };
  return { keyshortcuts: ariaKeyshortcuts(action), title: comboLabel(entry.keys[0]!, t, mac) };
}
