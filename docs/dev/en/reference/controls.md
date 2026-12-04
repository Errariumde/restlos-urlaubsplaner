<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Controls, icons and fonts

The controls are the app's own Svelte components in `src/ui/controls/`. The app uses no component library, no icon package and no CSS framework. It has no date picker: days are chosen in the calendar. The reasons are in [UI principles](../explanation/ui-principles.md#why).

The UI shows no control for a feature that isn't built: no disabled placeholder and no button that does nothing. The start screen has only "Open file" and "View example" ([Start screen](start-screen.md)), and the overdraft line has no "Change allowance" ([Overdraft](allowance-display.md#overdraft)).

## Styles

The styles are plain CSS: global stylesheets in `src/ui/styles/` and the scoped `<style>` blocks of the Svelte components.

`src/ui/styles/layers.css` declares the cascade layers once, in this order: `reset`, `tokens`, `base`, `layout`, `components`. `src/ui/main.ts` and `src/gallery/main.ts` import it before the other stylesheets.

| Layer | Holds |
| --- | --- |
| `reset` | `src/ui/styles/reset.css` |
| `tokens` | `src/ui/styles/tokens.css` |
| `base` | `src/ui/styles/base.css` |
| `layout` | `src/ui/styles/layout.css` |
| `components` | `src/ui/controls/control.css` and every `<style>` block of a Svelte component |

Sizes are in rem or px as the ["Sizes" hard rule](../../../../AGENTS.md#hard-rules) states.

**CSS check:** `npm run check` runs `scripts/check-css.js` with the rules in `scripts/css-rules.ts`. It reads every `.css` and `.svelte` file under `src/ui/` and `src/gallery/`:

- each `.css` file;
- each `<style>` block of a `.svelte` file;
- in the markup of a `.svelte` file, outside comments, `<style>` and `<script>`: inline `style="…"` attributes, `style:` directives and the colour attributes `fill`, `stroke`, `color`, `stop-color` and `flood-color`.

It fails on:

- a literal colour outside `tokens.css`: a hex colour, a colour function such as `rgb()` or `oklch()`, or a CSS named colour. The rule is on [Colours](colors.md). Named colours are not looked for in properties whose values are words, such as `font-family`, `content` and `grid-template-areas`. A colour attribute fails on the same literals.
- a physical property or value, as listed under [Right-to-left](multilingual-support.md#right-to-left);
- `text-transform: uppercase` ([Checks](multilingual-support.md#checks));
- a `font-size` in px;
- a px value in the condition of a `@media` or `@container` rule;
- a px value over 16 in `inline-size`, `block-size` or their `min-` and `max-` forms;
- a `repeating-linear-gradient()`, `repeating-radial-gradient()` or `repeating-conic-gradient()` without `in srgb` in its first argument;
- in a `<style>` block of a Svelte component, anything at the top level other than `@layer components { … }`.

The `font-size` and box size rules skip declarations inside `@media print`. The rules on physical properties, uppercase, `font-size` and box sizes skip custom properties (`--…`). The colour and gradient rules check a custom property only when its name has no digit; a custom property such as `--space-2` gets no rule at all, issue 0063 (CSS check skips custom properties with a digit in their name). The gradient rule applies in `tokens.css` too.

## Buttons

`Button`, `IconButton` and the segments of `Segmented` share one look, the class `control` in `src/ui/controls/control.css`:

| Part | Value |
| --- | --- |
| border | 1px, `--r-border-strong` |
| bottom edge | 1px, `--r-control-edge`, darker than the border |
| fill | `--r-surface-raised`, one step lighter than `--r-surface` |
| fill on hover | `--r-control-hover` |
| corner radius | 6px (`--radius-control`) |
| height | at least 2.25rem; on a touch device the [tap target](screen-sizes.md#tap-targets) size |
| `IconButton` and the segments of an icon-only `Segmented` | as wide as they are tall |

The contrast of the border is under [Contrast](colors.md#contrast), the focus outline under [Contrast and focus](accessibility.md#contrast-and-focus) and the colours in forced colours under [Forced colours](accessibility.md#forced-colours).

- **Pressing:** while a control is pressed (`:active`), its bottom edge has the border colour.
- **Icon and text:** `Button` with `icon` shows that [icon](#icons) before its text. The text stays the button's name.
- **Primary button:** `Button` with `variant="primary"` is filled with `--r-primary`, `--r-primary-hover` on hover, with text in `--r-on-primary` ([Primary action colour](colors.md#primary-action-colour)). It keeps the border and the bottom edge.
- **Pressed toggle:** a control with `aria-pressed="true"` is filled with `--r-primary`, `--r-primary-hover` on hover, with text in `--r-on-primary`. It keeps the border, its bottom edge has the border colour, and a 1px ring in `--r-on-primary` lies inside the border.
- **Disabled:** a disabled control has an opacity of 0.5, its bottom edge has the border colour, and hover and pressing do not change it.
- **Hover:** a hover rule changes only the look of a control that shows anyway: its fill, border, ring or underline. No control shows only on hover. A day cell's `title` repeats its label and holds no action.
- **Buttons with a look of their own:** three kinds of button don't use the class `control`. The [calendar week](calendar-views.md#calendar-weeks) numbers are small boxes in the weekend colour, the switches of the [leave bar](day-detail.md#switches) are parts of the bar, and the rows of the problems list are text underlined like a link ([Allowance panel](problems.md#allowance-panel)).
- **One primary button per area:** an area has at most one primary button. The app has two: "Beispiel ansehen" ("View example") on the start screen and "Ganzer Tag" ("Full day") in the selection bar.

## Wide toolbar

The wide toolbar (`src/ui/screens/Toolbar.svelte`) holds its controls in four groups, in this order:

| Group | Controls |
| --- | --- |
| file | "Öffnen" ("Open"), the [Save button](#save-button), "Datei" ("File", the [File menu](#file-menu)) |
| view | the view switch, "Kalenderwochen" ("Calendar weeks"), "Nach Wochentag ausrichten" ("Align by weekday") |
| edit | "Auswählen" ("Select") when it shows, "Rückgängig" ("Undo"), "Wiederholen" ("Redo") |
| settings | the mode switch, the language switch |

- **Wrap:** the toolbar wraps only between groups. Each group is one flex item as wide as its controls, so it moves to the next row whole.
- **A group wider than the bar** wraps inside, so no control runs out of the bar.

The compact toolbar has no groups ([More menu](#more-menu)).

## Open button

"Öffnen" ("Open", `toolbar.open`) is a `Button` with the icon `open` before its text. It opens the file picker inside its click; with unsaved changes the [prompt](file-operations.md#unsaved-changes) comes first, and its "Nicht speichern" ("Don't save") opens the picker ([Open](file-operations.md#open)).

- **Wide toolbar:** "Öffnen" is the first control of the toolbar. After a file opens through it, it keeps the focus.
- **Compact toolbar:** "Öffnen" is the first control of the [More menu](#more-menu). Its click closes the menu, gives the focus to "Mehr" ("More") and opens the picker with "Mehr" as the opener.
- **Next to Ctrl+O:** "Öffnen" is there on both toolbars, even though Ctrl+O opens the [Open dialog](file-operations.md#open-dialog).

## Save button

"Speichern" ("Save", `toolbar.save`) runs [Save](file-operations.md#save) inside its click. In the example it reads "Als eigene Datei speichern" ("Save as own file", `toolbar.saveExample`) and runs [Save as](file-operations.md#save-as).

- **Wide toolbar:** a `Button` with the icon `save` before its text, after "Öffnen" ("Open").
- **Compact toolbar:** an `IconButton` with the icon `save`, the first control of the bar. Its text is its accessible name and title.
- **Focus:** the button keeps the focus.
- **Waiting:** while a file opens, a save runs or the prompt over unsaved changes shows, a click does nothing.
- **Ctrl+S** does the same ([Keyboard shortcuts, File](keyboard-shortcuts.md#file)).

## File menu

"Datei" ("File", `toolbar.file`) is a `Button` on the wide toolbar, after the Save button. It opens and closes the File menu, a dialog named "Dateibefehle" ("File commands", `toolbar.fileLabel`) with the id `toolbar-file`. The button is pressed (`aria-pressed="true"`) while the menu is open.

- **Form:** like the [More menu](#more-menu), a bottom sheet when the primary pointer is coarse, a popover at "Datei" otherwise. Escape closes it, and the focus goes back to "Datei".
- **Content:** plain buttons, no menubar and no `role="menu"` ([Settings switches](#settings-switches)): "Speichern unter" ("Save as", `toolbar.saveAs`), which runs [Save as](file-operations.md#save-as), and "Datei schließen" ("Close file", `toolbar.close`), which runs [Close](file-operations.md#close).
- **A command's click** closes the menu first, gives the focus to "Datei" and runs the command inside the same click, with "Datei" as the opener.
- **Compact toolbar:** there is no File menu. Its commands are at the top of the More menu.
- **Narrowing:** when the toolbar becomes compact, the File menu closes, and it stays closed when the toolbar is wide again.

## More menu

The toolbar is compact when the main screen is narrower than the compact toolbar's threshold under [Breakpoints](screen-sizes.md#breakpoints) (`COMPACT_BELOW` in `src/ui/screens/MainScreen.svelte`). The width is the main screen's own, not the window's.

The compact toolbar changes the toolbar (`src/ui/screens/Toolbar.svelte`):

- The view switch shows only its icons. The names "Kacheln" and "Spalten" ("Tiles" and "Columns") stay as accessible names and titles.
- The [Save button](#save-button) stays on the bar as an icon button, its first control.
- The button "Öffnen" ("Open") and the File menu's "Speichern unter" ("Save as") and "Datei schließen" ("Close file") move to the top of the More menu, in this order. A click on "Speichern unter" or "Datei schließen" closes the menu, gives the focus to "Mehr" ("More") and runs its command with "Mehr" as the opener, as "Öffnen" does.
- The checkboxes "Kalenderwochen" ("Calendar weeks") and "Nach Wochentag ausrichten" ("Align by weekday"), the mode switch and the language switch move into the More menu.
- "Rückgängig" ("Undo") and "Wiederholen" ("Redo") stay on the bar, and so does "Auswählen" ("Select") when it shows ([Touch](calendar-interaction.md#touch)).
- The icon button "Mehr" ("More") at the end of the bar opens and closes the menu. It is pressed (`aria-pressed="true"`) while the menu is open.

The More menu is a dialog named "Weitere Optionen" ("More options"). Each time it opens, it takes one of two forms:

- a bottom sheet when the primary pointer is coarse (`pointer: coarse`);
- a popover at the button "Mehr" otherwise.

Escape closes the menu, and the focus goes back to "Mehr". When the main screen grows to that threshold or wider, the menu closes, and it stays closed when the screen narrows again (`e2e/toolbar.spec.ts`).

## Settings switches

A settings switch is a native checkbox: `src/ui/controls/Checkbox.svelte` renders an `<input type="checkbox">` inside its `<label>`.

- The browser draws the box and the check mark, in the accent colour `--r-primary`.
- A click anywhere on the label switches it.
- The mixed state shows as the browser's `indeterminate` box.
- The checkbox shows the state its owner holds: a click asks the owner to change it.

The More menu shows the same checkboxes. The app has no menu with `menuitemcheckbox` items.

## Icons

The icons are 15 SVG files from Lucide in `src/ui/icons/`, copied from lucide-static 1.60.0. `ICON_FILES` in `src/ui/icons/names.ts` names the file behind each icon:

| Icon | File |
| --- | --- |
| `undo`, `redo` | `undo-2.svg`, `redo-2.svg` |
| `tiles`, `columns` | `layout-grid.svg`, `columns-3.svg` |
| `sun`, `moon`, `sun-moon` | `sun.svg`, `moon.svg`, `sun-moon.svg` |
| `languages` | `languages.svg` |
| `select` | `square-dashed-mouse-pointer.svg` |
| `close` | `x.svg` |
| `warning` | `triangle-alert.svg` |
| `check` | `check.svg` |
| `more` | `ellipsis.svg` |
| `open` | `folder-open.svg` |
| `save` | `save.svg` |

- **Build:** `src/ui/icons/index.ts` imports each file as text. `parseIcon` in `src/ui/icons/parse.ts` turns it into data when the module loads. It accepts only Lucide's root attributes and the shapes `path`, `circle`, `rect`, `line` and `polyline` with their geometry attributes, and throws on anything else. A unit test checks that the folder holds exactly the listed files (`tests/ui/icons/parse.test.ts`).
- **Rendering:** `src/ui/controls/Icon.svelte` renders the data as SVG elements, 1.25rem square, stroked in `currentColor`. The icon is hidden from assistive technology (`aria-hidden="true"`); the control around it carries the name.
- **Mirroring:** the icons mirrored in right-to-left text are under [Right-to-left](multilingual-support.md#right-to-left).
- **Licences:** the files' licences are under [Licenses](licensing.md#licenses).

## Dialogs and popovers

The app's dialogs are three components, each with an accessible name of its own. None relies on invoker commands or on `popover="hint"`.

**Popover** (`src/ui/controls/Popover.svelte`): an element with `popover="auto"` and `role="dialog"` next to an anchor element.

- `showPopover()` opens it, with the anchor as its source.
- CSS anchor positioning places it below the anchor at its inline start, and flips it when there is no room. A browser without `position-area` places it below the anchor by script, inside the window.
- It does not shade the page.
- On opening, the focus goes to the first enabled control in it, else to the popover.
- Escape and a click outside close it. The focus then goes back to the anchor when it was inside the popover or nowhere.

**Sheet** (`src/ui/controls/Sheet.svelte`): a modal `<dialog>` at the bottom of the window, as wide as the window and at most 85 % of its height.

- `showModal()` opens it. The page behind it is shaded and inert.
- It has the icon button "Schließen" ("Close"). On opening, the focus goes to its first focusable element, that button.
- Escape, "Schließen" and a press that starts and ends on the shade close it. The focus then goes back to the element that opened it.

**Dialog** (`src/ui/controls/Dialog.svelte`): a modal `<dialog>` in the middle of the window, at most 40rem wide with at least 1rem of the window on each side, and at most 85 % of the window's height. Its title is a level-2 heading and its accessible name. The content scrolls between the title and the buttons at the end.

- `showModal()` opens it. The page behind it is shaded and inert.
- On opening, the focus goes to the first enabled button at the end.
- While the content is taller than its box, the box is a Tab stop, a `group` named by the title, so keys scroll it. A `ResizeObserver` on the box and its content keeps this up to date.
- Escape asks the dialog's owner, which closes it: Escape is the cancel button, or the OK button where OK is the only choice. A close the browser makes itself, such as Chromium's on a second Escape, asks the owner the same way.
- A click on the shade does nothing.
- On close, the focus goes back to the element that opened it: the one the owner names, else the one that had the focus when it opened, if that is still on the page.

| Use | Form |
| --- | --- |
| day detail | popover or sheet ([Opening and closing](day-detail.md#opening-and-closing)) |
| allowance details of the compact bar | inline, or a sheet below the threshold in [Breakpoints](screen-sizes.md#breakpoints) |
| More menu | popover or sheet ([More menu](#more-menu)) |
| File menu | popover or sheet ([File menu](#file-menu)) |
| [open dialog](file-operations.md#opening): reading and checking a file, then its report | dialog |
| Open dialog of Ctrl+O, with "Choose file…" | dialog |
| prompt over unsaved changes before Open and before Close | dialog |

## Fonts

The UI uses the system fonts: `base.css` sets `font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif` on `body`. The app ships no font file and has no `@font-face` rule.
