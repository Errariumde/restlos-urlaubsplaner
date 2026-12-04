// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The app's shortcuts: the rows `by: "shortcut"` of the shortcut table, matched as keyboard-shortcuts.md says
// (docs/dev/en/reference/keyboard-shortcuts.md, "Matching keys").
import { SHORTCUTS, type KeyToken, type ShortcutEntry } from "./shortcut-table.ts";

export type Shortcut = "undo" | "redo" | "open" | "save" | "view" | "align" | "weeks" | "help";

/** The fields of a KeyboardEvent that count (declared by hand: tests are type-checked without the DOM types). */
interface KeyEvent {
  readonly key: string;
  readonly code: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  getModifierState?(key: string): boolean;
}

/** The rows `shortcut()` matches; `by: "shortcut"` holds exactly the actions of `Shortcut`. */
const ROWS = SHORTCUTS.filter((entry): entry is ShortcutEntry & { readonly action: Shortcut } => entry.by === "shortcut");

/**
 * The Latin letter a key press stands for, lower case. The typed letter wins (so Dvorak and AZERTY users get
 * the letter on their keycap); when it isn't a Latin letter (Cyrillic, a dead key), the physical key (`KeyZ`) decides.
 */
function letterOf(event: KeyEvent): string | undefined {
  if (/^[A-Za-z]$/.test(event.key)) return event.key.toLowerCase();
  const physical = /^Key([A-Z])$/.exec(event.code);
  return physical?.[1]?.toLowerCase();
}

/**
 * Whether a key press is `?`: the typed character only, with Shift or not (most layouts need it). Ctrl, Cmd and
 * Alt rule it out, apart from AltGr, which Windows sends as Ctrl and Alt; Cmd never goes with it.
 */
function isQuestionMark(event: KeyEvent): boolean {
  if (event.key !== "?" || event.metaKey) return false;
  return !(event.ctrlKey || event.altKey) || event.getModifierState?.("AltGraph") === true;
}

/** Whether a combination of Ctrl, Shift and one letter is pressed: the modifiers exactly, never with Alt. */
function matchesLetter(combo: readonly KeyToken[], letter: string | undefined, event: KeyEvent): boolean {
  const key = combo.find((token) => token !== "Ctrl" && token !== "Shift");
  if (letter === undefined || key?.toLowerCase() !== letter || event.altKey) return false;
  return combo.includes("Ctrl") === (event.ctrlKey || event.metaKey) && combo.includes("Shift") === event.shiftKey;
}

/**
 * The app shortcut for a key press, or undefined. Ctrl/Cmd+Z undoes, Ctrl/Cmd+Y and Ctrl/Cmd+Shift+Z redo,
 * Ctrl/Cmd+O opens, Ctrl/Cmd+S saves; V, W, K and `?` stand alone, and only with `single`.
 */
export function shortcut(event: KeyEvent, single: boolean): Shortcut | undefined {
  const letter = letterOf(event);
  for (const entry of ROWS) {
    if (entry.single && !single) continue;
    for (const combo of entry.keys) {
      if (combo.length === 1 && combo[0] === "?" ? isQuestionMark(event) : matchesLetter(combo, letter, event)) return entry.action;
    }
  }
  return undefined;
}
