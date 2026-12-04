<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Keyboard shortcuts

The overview of the keys: one row per key, with a short action and the page that describes it. Cmd works like Ctrl ([Calendar interaction, Keyboard](calendar-interaction.md#keyboard)).

## Calendar

The movement and action keys work while a day of the calendar grid has the focus. Undo and redo work on the whole main screen, with the exceptions that [Calendar interaction](calendar-interaction.md#keyboard) names.

| Key | Action | Described in |
| --- | --- | --- |
| Left, Right, Up, Down | move the focus by a day or a week; in the month columns, Left and Right change the month | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| Home, End | first or last day of the week | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| Ctrl+Home, Ctrl+End | first or last day of the month | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| PageUp, PageDown | the previous or the next month | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| Shift with a movement key | grows the selection | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| Space | full days on the selection; without one, toggles the focused day | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| H | half days on the selection, else on the focused day | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| Delete, Backspace | removes own leave on the selection, else on the focused day | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| Enter, context-menu key | opens the focused day's detail | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| Escape | ends the selection | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| Ctrl+Z | undo | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| Ctrl+Y, Ctrl+Shift+Z | redo | [Calendar interaction, Keyboard](calendar-interaction.md#keyboard) |
| Shift-click | full days from the anchor to the clicked day | [Calendar interaction, Mouse](calendar-interaction.md#mouse) |

In the day detail, the leave bar takes the arrow keys, Home, End, Space and Enter ([Day detail, Keyboard](day-detail.md#keyboard)).

## Views

| Key | Action | Described in |
| --- | --- | --- |
| V | switches between the month tiles and the month columns | [Calendar views](calendar-views.md) |
| W | turns the alignment by weekday on and off; only in the month columns | [Calendar views, Align by weekday](calendar-views.md#align-by-weekday) |
| K | shows or hides the calendar weeks | [Calendar views, Calendar weeks](calendar-views.md#calendar-weeks) |

- V, W and K work on the whole main screen, also while a day or a toolbar control has the focus. The key handler is in `src/ui/screens/MainScreen.svelte`.
- They do nothing in fields that take text input (text fields, select elements and editable content) and while a bottom sheet is open.
- With Ctrl, Cmd, Alt or Shift they do nothing.
- A held key acts once.

## Matching keys

- **Letters:** H, K, V, W, Y and Z match the typed letter in `event.key`, in upper or lower case. When `event.key` is no Latin letter, as on a Cyrillic layout or after a dead key, the physical key in `event.code` decides (`KeyH`, `KeyV`).
- **Typed letter first:** a typed Latin letter wins over the physical key. On a Dvorak layout, the key at `KeyV` types k and acts as K.
- **Other keys:** the arrows, Home, End, PageUp, PageDown, Space, Delete, Backspace, Enter, Escape and the context-menu key match `event.key` only.

The matching is in `src/ui/state/keys.ts` (`shortcut`), `src/ui/calendar/keyboard.svelte.ts` and `src/ui/calendar/grid-nav.ts` (`navKeyOf`).
