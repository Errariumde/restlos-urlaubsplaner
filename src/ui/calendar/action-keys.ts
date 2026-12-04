// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The calendar's action keys (docs/dev/en/reference/calendar-interaction.md, "Keyboard"); the movement keys are in
// grid-nav.ts. A test holds both to the calendar rows of the shortcut table. Pure: no DOM types.

/** An action key, named as its row in the shortcut table. */
export type CalendarKey = "toggle" | "half" | "remove" | "detail" | "endSelection";

/**
 * The action a key press stands for in the calendar grid, or undefined. With Ctrl, Cmd or Alt it is none. Shift
 * doesn't change it: it is often still held from growing the selection. H is matched by the typed letter or, on
 * other layouts, by the physical key.
 */
export function calendarKeyOf(event: {
  readonly key: string;
  readonly code: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
}): CalendarKey | undefined {
  if (event.altKey || event.ctrlKey || event.metaKey) return undefined;
  switch (event.key) {
    case " ":
    case "Spacebar":
      return "toggle";
    case "Delete":
    case "Backspace":
      return "remove";
    case "Enter":
    case "ContextMenu":
      return "detail";
    case "Escape":
      return "endSelection";
  }
  if (/^[hH]$/.test(event.key) || (!/^[A-Za-z]$/.test(event.key) && event.code === "KeyH")) return "half";
  return undefined;
}
