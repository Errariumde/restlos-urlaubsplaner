// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// Every key of the app, in one table (docs/dev/en/reference/keyboard-shortcuts.md, "The shortcut table").
// `shortcut()` in keys.ts matches its rows `by: "shortcut"`; a test holds the calendar's own key modules to the rows
// `by: "calendar"`; the help names its rows and groups. Pure: no Svelte and no DOM, since the build imports it.

/** The groups of the help's overview, in its order. */
export type ShortcutGroup = "calendar" | "views" | "file" | "help";
export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = ["calendar", "views", "file", "help"];

/** One key of a combination. `Ctrl` stands for Ctrl or Cmd, `Move` for any movement key. */
export type KeyToken =
  | "Ctrl"
  | "Shift"
  | "Move"
  | "ArrowLeft"
  | "ArrowRight"
  | "ArrowUp"
  | "ArrowDown"
  | "Home"
  | "End"
  | "PageUp"
  | "PageDown"
  | "Space"
  | "Delete"
  | "Backspace"
  | "Enter"
  | "ContextMenu"
  | "Escape"
  | "?"
  | "H"
  | "K"
  | "O"
  | "P"
  | "S"
  | "V"
  | "W"
  | "Y"
  | "Z";

export type ShortcutAction =
  | "move"
  | "weekEdge"
  | "monthEdge"
  | "month"
  | "extend"
  | "toggle"
  | "half"
  | "remove"
  | "detail"
  | "endSelection"
  | "undo"
  | "redo"
  | "view"
  | "align"
  | "weeks"
  | "open"
  | "save"
  | "print"
  | "help";

export interface ShortcutEntry {
  readonly action: ShortcutAction;
  readonly group: ShortcutGroup;
  /** The alternatives, each a combination; the first is the main one. */
  readonly keys: readonly (readonly KeyToken[])[];
  /** Whether the single-key switch (device setting `shortcuts`) turns it off. */
  readonly single: boolean;
  /** Who matches it: `shortcut()` in keys.ts, the calendar's modules, or the browser (not taken over). */
  readonly by: "shortcut" | "calendar" | "browser";
  /** The catalog key of the short description. */
  readonly describe: `shortcut.${ShortcutAction}`;
}

function row(
  action: ShortcutAction,
  group: ShortcutGroup,
  keys: readonly (readonly KeyToken[])[],
  single: boolean,
  by: ShortcutEntry["by"],
): ShortcutEntry {
  return { action, group, keys, single, by, describe: `shortcut.${action}` };
}

export const SHORTCUTS: readonly ShortcutEntry[] = [
  row("move", "calendar", [["ArrowLeft"], ["ArrowRight"], ["ArrowUp"], ["ArrowDown"]], false, "calendar"),
  row("weekEdge", "calendar", [["Home"], ["End"]], false, "calendar"),
  row("monthEdge", "calendar", [["Ctrl", "Home"], ["Ctrl", "End"]], false, "calendar"),
  row("month", "calendar", [["PageUp"], ["PageDown"]], false, "calendar"),
  row("extend", "calendar", [["Shift", "Move"]], false, "calendar"),
  row("toggle", "calendar", [["Space"]], false, "calendar"),
  row("half", "calendar", [["H"]], false, "calendar"),
  row("remove", "calendar", [["Delete"], ["Backspace"]], false, "calendar"),
  row("detail", "calendar", [["Enter"], ["ContextMenu"]], false, "calendar"),
  row("endSelection", "calendar", [["Escape"]], false, "calendar"),
  row("undo", "calendar", [["Ctrl", "Z"]], false, "shortcut"),
  row("redo", "calendar", [["Ctrl", "Y"], ["Ctrl", "Shift", "Z"]], false, "shortcut"),
  row("view", "views", [["V"]], true, "shortcut"),
  row("align", "views", [["W"]], true, "shortcut"),
  row("weeks", "views", [["K"]], true, "shortcut"),
  row("open", "file", [["Ctrl", "O"]], false, "shortcut"),
  row("save", "file", [["Ctrl", "S"]], false, "shortcut"),
  row("print", "file", [["Ctrl", "P"]], false, "browser"),
  row("help", "help", [["?"]], true, "shortcut"),
];

/** The row of an action. */
export function shortcutEntry(action: ShortcutAction): ShortcutEntry {
  return SHORTCUTS.find((entry) => entry.action === action)!;
}

/**
 * The `aria-keyshortcuts` value of an action: its combinations, separated by spaces, each with Ctrl as both Control
 * and Meta, and `Move` as each of the movement keys of the row `move`. The tokens are the names the attribute uses.
 */
export function ariaKeyshortcuts(action: ShortcutAction): string {
  const values: string[] = [];
  for (const combo of shortcutEntry(action).keys) {
    const moves = combo.includes("Move") ? shortcutEntry("move").keys.map((keys) => keys[0]!) : [undefined];
    for (const move of moves) {
      const rest = combo.filter((token) => token !== "Ctrl").map((token) => (token === "Move" ? move! : token));
      if (combo.includes("Ctrl")) values.push(["Control", ...rest].join("+"), ["Meta", ...rest].join("+"));
      else values.push(rest.join("+"));
    }
  }
  return values.join(" ");
}
