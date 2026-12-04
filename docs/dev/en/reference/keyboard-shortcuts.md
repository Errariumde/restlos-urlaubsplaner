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
- **Switch:** with the device setting `shortcuts` off, which the [settings dialog](settings.md#controls) switches ([What is stored where](files.md#what-is-stored-where)), they do nothing, and neither does [`?`](#help). H and the other keys of the [calendar](#calendar) and the shortcuts with Ctrl or Cmd aren't affected.

## File

| Key | Action | Described in |
| --- | --- | --- |
| Ctrl+O | opens the app's Open dialog, whose button opens the file picker | [File operations, Open dialog](file-operations.md#open-dialog) |
| Ctrl+S | saves; in the example, saves as an own file | [File operations, Save](file-operations.md#save) |
| Ctrl+P | the browser's print, which prints the sheet of the view, or with the print dialog open the dialog's sheet | [Print, Mount rules](print.md#mount-rules) |

- Ctrl+O works on the start screen and on the main screen, Ctrl+S on the main screen; both also while the focus is in a field.
- The browser's own Open and "Save page" never come: Ctrl+O and Ctrl+S are taken over (`preventDefault`) on both screens, also when they do nothing. In the Firefox ESR no "Save page" dialog appears (feasibility test K1, Ctrl+S taken over).
- While a modal dialog is open, Ctrl+O and Ctrl+S do nothing, and Ctrl+S does nothing on the start screen. The key handler is in `src/ui/files/FileLayer.svelte`.
- Ctrl+S does what the [Save button](controls.md#save-button) does, and nothing while a file opens, a save runs or the prompt over unsaved changes shows.
- With Shift or Alt, Ctrl+O and Ctrl+S do nothing. A held key acts once.
- Ctrl+P isn't taken over: the browser prints, and the page mounts the [sheet of the view](print.md#the-sheet-of-the-view) before. With the print dialog open, it prints the [dialog's sheet](print.md#the-dialogs-sheet) instead.
- **Without a key:** Save as and Close are only in the [File menu](controls.md#file-menu), or in the [More menu](controls.md#more-menu) on the compact toolbar; New is there too, and on the [start screen](start-screen.md#start-screen). Open and Save are also buttons.

## Help

| Key | Action | Described in |
| --- | --- | --- |
| ? | opens the help on its Contents page, or in a dialog with help at the dialog's topic, or in the day detail at its topic | [Help, The key `?`](help.md#the-key-) |

- `?` works on the start screen and on the main screen, also while a day or a toolbar control has the focus, and in a dialog, sheet or popover with a help target while it is the top layer. The key handler is in `src/ui/help/HelpDialog.svelte`.
- It does nothing in fields that take text input, where it types the character, and while the top layer has no help target, such as a menu or the help itself.
- Shift is allowed, and AltGr ([Matching keys](#matching-keys)). A held key acts once.
- **Switch:** with the device setting `shortcuts` off, `?` does nothing, as V, W and K do ([Views](#views)). The "Hilfe" ("Help") buttons still open the help.

## In the help

The help topic `keyboard-shortcuts` is the overview of the keys (`docs/user/en/reference/keyboard-shortcuts.md`, with its German twin):

- **Groups:** one section per group, in the order of `SHORTCUT_GROUPS`, with the group as its anchor. Each names where its keys work, and its `{shortcuts:<group>}` paragraph shows the group's rows ([Help, Placeholders](help.md#placeholders)).
- **Switch:** the section `single-key` names the device setting `shortcuts` by its label and the keys it turns off, each as `{shortcut:<action>}`, in table order. It also names the keys that stay, the screen reader's browse mode ([Help, The key `?`](help.md#the-key-)) and the "Hilfe" button.
- **Test:** `tests/scripts/help-shortcuts-topic.test.ts` holds both languages to the table: one overview per group, in order, and in the section `single-key` exactly the actions of the rows that the setting turns off.

## Keys on the controls

The controls that a key presses name it, from the [shortcut table](#the-shortcut-table) (`controlKeys` in `src/ui/state/key-labels.ts`):

| Control | Key |
| --- | --- |
| "Hilfe" ("Help") on the start screen and in the wide toolbar | `?` |
| "Rückgängig" ("Undo") | Ctrl+Z |
| "Wiederholen" ("Redo") | Ctrl+Y, Ctrl+Shift+Z |
| "Speichern" ("Save"), on the wide and the compact toolbar | Ctrl+S |
| the view switch, on the wide and the compact toolbar | V |
| "Kalenderwochen" ("Calendar weeks") | K |
| "Nach Wochentag ausrichten" ("Align by weekday") | W |

- **`aria-keyshortcuts`:** each of these controls has the action's value from `ariaKeyshortcuts`; the view switch has it on its group. A key that the device setting `shortcuts` turns off is left out while the setting is off.
- **Titles:** a text button and a checkbox also get a hover title that names the main combination with `comboLabel`, such as "Strg+S", or "Cmd+S" on a Mac. A checkbox has it on its whole label. An icon button keeps its label as its title, since the title is its name too.
- "Öffnen" ("Open") names no key: Ctrl+O opens the Open dialog, not the file picker.
- No menu shows a key as visible text next to an entry. In the More menu, the attributes and titles of "Kalenderwochen" and "Nach Wochentag ausrichten" take that place.
- "Hilfe" in the More menu names no key: the menu is a layer without a target, where `?` does nothing ([The key `?`](help.md#the-key-)).

## Matching keys

- **Letters:** H, K, O, S, V, W, Y and Z match the typed letter in `event.key`, in upper or lower case. When `event.key` is no Latin letter, as on a Cyrillic layout or after a dead key, the physical key in `event.code` decides (`KeyH`, `KeyV`).
- **Typed letter first:** a typed Latin letter wins over the physical key. On a Dvorak layout, the key at `KeyV` types k and acts as K.
- **Other keys:** the arrows, Home, End, PageUp, PageDown, Space, Delete, Backspace, Enter, Escape and the context-menu key match `event.key` only.
- **`?`:** matches `event.key` `?` only, with or without Shift, since most layouts need Shift for it. It has no `event.code` fallback, because `?` has no fixed physical key. With Ctrl, Cmd or Alt it matches nothing, apart from AltGr: when `getModifierState("AltGraph")` is true, Ctrl and Alt are allowed, since Windows sends AltGr as both. Cmd never is. The device setting `shortcuts` turns it off, as it does V, W and K.

The matching is in `src/ui/state/keys.ts` (`shortcut`), `src/ui/calendar/action-keys.ts` (`calendarKeyOf`) and `src/ui/calendar/grid-nav.ts` (`navKeyOf`).

## The shortcut table

`src/ui/state/shortcut-table.ts` lists every key of the app, in `SHORTCUTS`. It has no Svelte and no DOM, so the build imports it too.

- **Row:** an action, its group, its keys, whether the device setting `shortcuts` turns it off, who matches it and the catalog key of its short description, `shortcut.<action>`.
- **Keys:** a list of alternatives, each a combination of key tokens; the first is the main one. `Ctrl` stands for Ctrl or Cmd, `Move` for any movement key.
- **Groups:** `calendar`, `views`, `file` and `help`, in this order (`SHORTCUT_GROUPS`).
- **Who matches it:**
  - `shortcut`: `shortcut()` in `src/ui/state/keys.ts` walks these rows, with the rules of [Matching keys](#matching-keys);
  - `calendar`: `navKeyOf` and `calendarKeyOf`. The test `tests/ui/state/shortcut-table.test.ts` holds them to the table: each combination of a calendar row is that row's action, and each key they recognise is in a calendar row. Shift counts as the same key without it for the action keys, and Shift with a movement key is the row `extend`;
  - `browser`: Ctrl+P, which the app doesn't take over.
- **Key names:** `keyLabel` and `comboLabel` in `src/ui/state/key-labels.ts` name the tokens from the catalog keys `key.<name>`, a combination joined by `+`. Letters and `?` show as they are; on a Mac, `Ctrl` shows as Cmd in both languages (`isMac` in `src/ui/state/platform.ts`).
- **`aria-keyshortcuts`:** `ariaKeyshortcuts` gives an action's combinations separated by spaces, each with Ctrl as both `Control` and `Meta`, as in `Control+Z Meta+Z` for undo.
- **The help:** `{shortcut:<action>}` and `{shortcuts:<group>}` name rows and groups of the table ([Help, Placeholders](help.md#placeholders)).
