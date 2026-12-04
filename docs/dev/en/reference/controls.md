<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Controls, icons and fonts

The controls are the app's own Svelte components in `src/ui/controls/`. The app uses no component library, no icon package and no CSS framework. It has no date picker: days are chosen in the calendar. The reasons are in [UI principles](../explanation/ui-principles.md#why).

The UI shows no control for a feature that isn't built: no disabled placeholder and no button that does nothing. Apart from the controls of the recovery copies, the start screen has only the language switch, "Settings…", "Help", "New plan", "Open file", "View example" and "New here? Getting started" ([Start screen](start-screen.md)), and the overdraft line has no "Change allowance" ([Overdraft](allowance-display.md#overdraft)).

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

The `font-size` and box size rules skip declarations inside `@media print`. The printed sheets give their text sizes in pt and their boxes in mm, all inside `@media print` ([Paper](print.md#paper)). The rules on physical properties, uppercase, `font-size` and box sizes skip custom properties (`--…`). The colour and gradient rules check a custom property only when its name has no digit; a custom property such as `--space-2` gets no rule at all, issue 0063 (CSS check skips custom properties with a digit in their name). The gradient rule applies in `tokens.css` too.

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
- **Description:** `Button` with `describedby` sets `aria-describedby` to that id, such as the warnings that "Übernehmen" ("Apply") names in the [Plan settings](plan-settings.md#warnings) dialog.
- **Keys:** `Button`, `IconButton` and `Checkbox` with `keyshortcuts` set `aria-keyshortcuts`, and `Segmented` sets it on its group. `Button` and `Checkbox` with `title` set the hover title, on the button or on the checkbox's whole label. The toolbar's values are under [Keys on the controls](keyboard-shortcuts.md#keys-on-the-controls).
- **Name:** `Button` with `label` sets `aria-label`, for a name that says more than the text and contains it, such as "„Kita“ bearbeiten" ("Edit “Kita”") on a "Bearbeiten" ("Edit") button of the [Kalenderquellen](calendar-sources.md#rows) dialog.
- **Submit button:** `Button` with `type="submit"` submits its form. With `form`, the id of that form, it may sit outside the form, as the primary button of the New dialog does among the dialog's buttons.
- **Primary button:** `Button` with `variant="primary"` is filled with `--r-primary`, `--r-primary-hover` on hover, with text in `--r-on-primary` ([Primary action colour](colors.md#primary-action-colour)). It keeps the border and the bottom edge.
- **Link look:** `Button` with `variant="link"` keeps the class `control`, its height, its tap target and its focus outline, but has no border, fill or bottom edge. Its text is muted (`--r-text-muted`) and underlined, with a 2px underline on hover. Its text wraps. It is for a way aside from the area's buttons that opens something in place, not a page: the start screen's "Neu hier? Erste Schritte" ("New here? Getting started", [Start screen](start-screen.md#start-screen)).
- **Pressed toggle:** a control with `aria-pressed="true"` is filled with `--r-primary`, `--r-primary-hover` on hover, with text in `--r-on-primary`. It keeps the border, its bottom edge has the border colour, and a 1px ring in `--r-on-primary` lies inside the border.
- **Disabled:** a disabled control has an opacity of 0.5, its bottom edge has the border colour, and hover and pressing do not change it. A control with `aria-disabled="true"` looks the same.
- **Unavailable for a moment:** a button that is unavailable only for a moment, such as the add buttons of the [Kalenderquellen](calendar-sources.md#dialog) dialog while a picked file is read or "Importieren…" ("Import…") of the [settings dialog](settings.md#export-and-import), is `Button` with `ariaDisabled`: it sets `aria-disabled="true"`, ignores clicks and keeps the focus. A button that stays unavailable uses `disabled`, which takes it out of the Tab order.
- **Hover:** a hover rule changes only the look of a control that shows anyway: its fill, border, ring or underline. No control shows only on hover. A day cell's `title` repeats its label and holds no action.
- **Buttons with a look of their own:** three kinds of button don't use the class `control`. The [calendar week](calendar-views.md#calendar-weeks) numbers are small boxes in the weekend colour, the switches of the [leave bar](day-detail.md#switches) are parts of the bar, and the rows of the problems list are text underlined like a link ([Allowance panel](problems.md#allowance-panel)).
- **One primary button per area:** an area has at most one primary button. The primary buttons are "Neuer Plan" ("New plan") on the start screen, "Ganzer Tag" ("Full day") in the selection bar, "Speichern" ("Save") in the [prompt over unsaved changes](file-operations.md#unsaved-changes), "Datei wählen…" ("Choose file…") in the [Open dialog](file-operations.md#open-dialog), "Ohne diese Teile öffnen" ("Open without these parts"), "Plan damit anlegen" ("Create a plan from it"), "Plan ohne diese Teile anlegen" ("Create a plan without these parts") or "OK" in the [open dialog](file-operations.md#opening), "Andere Datei wählen…" ("Choose another file…") on its [plan-file page](file-operations.md#within-a-new-run), "Weiter" ("Continue"), "Plan anlegen" ("Create plan") or, on the [next-period page](new-plan.md#create-of-the-next-period), "Ohne diesen Urlaub anlegen" ("Create without this leave") in the [New dialog](new-plan.md#dialog), "Übernehmen" ("Apply") in the [Plan settings](plan-settings.md#dialog) dialog, "Speichern…" ("Save…") in the dialog [Als Regelwerk speichern](rule-sets.md#the-dialog), "Aktualisieren" ("Update") or "Andere Datei wählen…" ("Choose another file…") in the dialog [Regeln aktualisieren](rule-sets.md#the-dialog-of-the-update), "Exportieren" ("Export") in the [dialog of the calendar file](calendar-file.md#the-dialog), "Drucken…" ("Print…") in the [print dialog](print.md#the-print-dialog), and "Übernehmen" on the [import page](settings.md#import-page) of the settings dialog.

## Wide toolbar

The wide toolbar (`src/ui/screens/Toolbar.svelte`) holds its controls in five groups, in this order:

| Group | Controls |
| --- | --- |
| file | "Öffnen" ("Open"), the [Save button](#save-button), "Datei" ("File", the [File menu](#file-menu)), "Plan" (the [Plan menu](#plan-menu)) |
| view | the view switch, "Kalenderwochen" ("Calendar weeks"), "Nach Wochentag ausrichten" ("Align by weekday") |
| edit | "Auswählen" ("Select") when it shows, "Rückgängig" ("Undo"), "Wiederholen" ("Redo") |
| settings | the mode switch, the language switch |
| help | "Hilfe" ("Help", `help.name`), a `Button` with the icon `help`, which opens the [help](help.md#entry-points) on its Contents page |

- **Wrap:** the toolbar wraps only between groups. Each group is one flex item as wide as its controls, so it moves to the next row whole.
- **A group wider than the bar** wraps inside, so no control runs out of the bar.

The compact toolbar has no groups ([More menu](#more-menu)).

## Open button

"Öffnen" ("Open", `toolbar.open`) is a `Button` with the icon `open` before its text. It opens the file picker inside its click; with unsaved changes the [prompt](file-operations.md#unsaved-changes) comes first, and its "Nicht speichern" ("Don't save") opens the picker ([Open](file-operations.md#open)).

- **Wide toolbar:** "Öffnen" is the first control of the toolbar. After a file opens through it, it keeps the focus.
- **Compact toolbar:** "Öffnen" is the second control of the [More menu](#more-menu), after "Neuer Plan…" ("New plan…"). Its click closes the menu, gives the focus to "Mehr" ("More") and opens the picker with "Mehr" as the opener.
- **Next to Ctrl+O:** "Öffnen" is there on both toolbars, even though Ctrl+O opens the [Open dialog](file-operations.md#open-dialog).

## Save button

"Speichern" ("Save", `toolbar.save`) runs [Save](file-operations.md#save) inside its click. In the example it reads "Als eigene Datei speichern" ("Save as own file", `toolbar.saveExample`) and runs [Save as](file-operations.md#save-as).

- **Wide toolbar:** a `Button` with the icon `save` before its text, after "Öffnen" ("Open").
- **Compact toolbar:** an `IconButton` with the icon `save`, the first control of the bar. Its text is its accessible name and title.
- **Focus:** the button keeps the focus.
- **Waiting:** while a file opens, a save runs or the prompt over unsaved changes shows, a click does nothing.
- **Ctrl+S** does the same ([Keyboard shortcuts, File](keyboard-shortcuts.md#file)).

## File menu

"Datei" ("File", `toolbar.file`) is a `Button` on the wide toolbar, after the Save button. It opens and closes the File menu, a dialog named "Dateibefehle und Einstellungen" ("File commands and settings", `toolbar.fileLabel`) with the id `toolbar-file`. The button is pressed (`aria-pressed="true"`) while the menu is open.

- **Form:** like the [More menu](#more-menu), a bottom sheet when the primary pointer is coarse, a popover at "Datei" otherwise. Escape closes it, and the focus goes back to "Datei".
- **Content:** plain buttons, no menubar and no `role="menu"` ([Settings switches](#settings-switches)): "Neuer Plan…" ("New plan…", `toolbar.newPlan`), which runs [New](file-operations.md#new), "Speichern unter" ("Save as", `toolbar.saveAs`), which runs [Save as](file-operations.md#save-as), "Als Regelwerk speichern…" ("Save as rule set…", `toolbar.saveRuleSet`), which opens the dialog [Als Regelwerk speichern](rule-sets.md#the-dialog), "Als Kalenderdatei exportieren…" ("Export as calendar file…", `toolbar.exportIcs`), which opens the [dialog of the calendar file](calendar-file.md#the-dialog), "Drucken…" ("Print…", `toolbar.print`), which opens the [print dialog](print.md#the-print-dialog), and "Datei schließen" ("Close file", `toolbar.close`), which runs [Close](file-operations.md#close). Last, "Einstellungen…" ("Settings…", `settings.open`) opens the [settings dialog](settings.md), set apart from them by a gap twice the menu's own.
- **A command's click** closes the menu first, gives the focus to "Datei" and runs the command inside the same click, with "Datei" as the opener.
- **Compact toolbar:** there is no File menu. Its file commands are at the top of the More menu, and "Einstellungen…" is its last control, after "Hilfe".
- **Narrowing:** when the toolbar becomes compact, the File menu closes, and it stays closed when the toolbar is wide again.

## Plan menu

"Plan" (`toolbar.plan`) is a `Button` on the wide toolbar, after "Datei" ("File"). It opens and closes the Plan menu, a dialog named "Planbefehle" ("Plan commands", `toolbar.planLabel`) with the id `toolbar-plan`. The button is pressed (`aria-pressed="true"`) while the menu is open.

- **Form:** like the [File menu](#file-menu), a bottom sheet when the primary pointer is coarse, a popover at "Plan" otherwise. Escape closes it, and the focus goes back to "Plan".
- **Content:** four plain buttons, "Planeinstellungen…" ("Plan settings…", `toolbar.planSettings`), which opens the [Plan settings](plan-settings.md) dialog, "Kalenderquellen…" ("Calendar sources…", `toolbar.planSources`), which opens the [Kalenderquellen](calendar-sources.md) dialog, "Notizen und von Hand geänderte Tage…" ("Notes and days changed by hand…", `toolbar.byHand`), which opens the dialog of the same name ([Notes and days changed by hand](notes-and-changes.md)), and "Regeln aus Regelwerk aktualisieren…" ("Update rules from rule set…", `toolbar.updateRules`), which picks a rule set for the dialog [Regeln aktualisieren](rule-sets.md#the-dialog-of-the-update).
- **A command's click** closes the menu first, gives the focus to "Plan" and opens its dialog, or the picker of the rule set, with "Plan" as the opener (`src/ui/plan/commands.svelte.ts`).
- **Compact toolbar:** there is no Plan menu. Its commands follow the file commands in the More menu.
- **Narrowing:** when the toolbar becomes compact, the Plan menu closes, and it stays closed when the toolbar is wide again.

## More menu

The toolbar is compact when the main screen is narrower than the compact toolbar's threshold under [Breakpoints](screen-sizes.md#breakpoints) (`COMPACT_BELOW` in `src/ui/screens/MainScreen.svelte`). The width is the main screen's own, not the window's.

The compact toolbar changes the toolbar (`src/ui/screens/Toolbar.svelte`):

- The view switch shows only its icons. The names "Kacheln" and "Spalten" ("Tiles" and "Columns") stay as accessible names and titles.
- The [Save button](#save-button) stays on the bar as an icon button, its first control.
- The File menu's "Neuer Plan…" ("New plan…"), the button "Öffnen" ("Open"), and the File menu's "Speichern unter" ("Save as"), "Als Regelwerk speichern…" ("Save as rule set…"), "Als Kalenderdatei exportieren…" ("Export as calendar file…"), "Drucken…" ("Print…") and "Datei schließen" ("Close file") move to the top of the More menu, in this order. The Plan menu's "Planeinstellungen…" ("Plan settings…"), "Kalenderquellen…" ("Calendar sources…"), "Notizen und von Hand geänderte Tage…" ("Notes and days changed by hand…") and "Regeln aus Regelwerk aktualisieren…" ("Update rules from rule set…") follow them, in this order, set apart from them by a gap twice the menu's own. A click on "Neuer Plan…", "Speichern unter", "Als Regelwerk speichern…", "Als Kalenderdatei exportieren…", "Drucken…", "Datei schließen", "Planeinstellungen…", "Kalenderquellen…", "Notizen und von Hand geänderte Tage…" or "Regeln aus Regelwerk aktualisieren…" closes the menu, gives the focus to "Mehr" ("More") and runs its command with "Mehr" as the opener, as "Öffnen" does.
- The checkboxes "Kalenderwochen" ("Calendar weeks") and "Nach Wochentag ausrichten" ("Align by weekday"), the mode switch and the language switch move into the More menu.
- "Hilfe" ("Help", `help.name`) and "Einstellungen…" ("Settings…") are the last controls of the More menu, in this order, set apart by the same gap. "Hilfe" opens the [help](help.md#entry-points) on its Contents page, and "Einstellungen…" the [settings dialog](settings.md). A click on either closes the menu and gives the focus to "Mehr", the opener.
- "Rückgängig" ("Undo") and "Wiederholen" ("Redo") stay on the bar, and so does "Auswählen" ("Select") when it shows ([Touch](calendar-interaction.md#touch)).
- The icon button "Mehr" ("More"), showing three dots (`more`), at the end of the bar opens and closes the menu. It is pressed (`aria-pressed="true"`) while the menu is open.

With a rule set on screen the More menu holds other commands ([Rule set on the toolbar](#rule-set-on-the-toolbar)).

The More menu is a dialog named "Weitere Optionen" ("More options"). Each time it opens, it takes one of two forms:

- a bottom sheet when the primary pointer is coarse (`pointer: coarse`);
- a popover at the button "Mehr" otherwise.

Escape closes the menu, and the focus goes back to "Mehr". When the main screen grows to that threshold or wider, the menu closes, and it stays closed when the screen narrows again (`e2e/toolbar.spec.ts`).

## Rule set on the toolbar

With a rule set on screen ([Rule sets, On the page](rule-sets.md#on-the-page)) the toolbar keeps its controls and their places, with these changes (`ruleSetFileContent`, `ruleSetContent` and `ruleSetMenuContent` in `src/ui/screens/Toolbar.svelte`):

- **File menu:** "Neuer Plan…" ("New plan…"), "Speichern unter" ("Save as") and "Datei schließen" ("Close file"), then "Einstellungen…" ("Settings…") apart. No "Als Regelwerk speichern…", "Als Kalenderdatei exportieren…" or "Drucken…".
- **The menu "Regelwerk":** the button "Regelwerk" ("Rule set", `toolbar.ruleSet`) stands in the place of "Plan" and opens the dialog "Regelwerksbefehle" ("Rule set commands", `toolbar.ruleSetLabel`), with the id `toolbar-plan`, as the [Plan menu](#plan-menu) does. It holds "Regelwerkseinstellungen…" ("Rule set settings…", `toolbar.ruleSetSettings`), which opens the [Plan settings](plan-settings.md#a-rule-set-on-screen) dialog in its rule set mode, "Kalenderquellen…" ("Calendar sources…"), which opens the [Kalenderquellen](calendar-sources.md#a-rule-set-on-screen) dialog in its rule set mode, and "Vorlagen…" ("Templates…"), which opens the dialog [Vorlagen](print.md#the-vorlagen-dialog).
- **More menu:** "Neuer Plan…", "Öffnen", "Speichern unter" and "Datei schließen"; apart from them "Regelwerkseinstellungen…", "Kalenderquellen…" and "Vorlagen…"; then the checkboxes, the switches, "Hilfe" and "Einstellungen…" as for a plan.
- **"Auswählen"** ("Select") doesn't show: a rule set has no leave to select.
- A command's click closes its menu and runs as on a plan's menus.

## Settings switches

A settings switch is a native checkbox: `src/ui/controls/Checkbox.svelte` renders an `<input type="checkbox">` inside its `<label>`.

- The browser draws the box and the check mark, in the accent colour `--r-primary`.
- A click anywhere on the label switches it.
- The mixed state shows as the browser's `indeterminate` box.
- The checkbox shows the state its owner holds: a click asks the owner to change it.
- Its label is its text only. `describedby` names the ids of the texts that describe it, such as an explanation below it, as `aria-describedby`. `labelId` gives the label's text an id, so another control's name can include it.
- With `ariaDisabled` the checkbox is unavailable for a reason that its description gives (`aria-disabled`): it looks disabled and keeps its Tab stop and the focus, and a press changes nothing.
- A bindable `element`, the `<input>`, is for the owner's focus.

The More menu shows the same checkboxes. The app has no menu with `menuitemcheckbox` items.

## Form fields

The form fields are four components in `src/ui/controls/`, each around a native element:

| Component | Element | Props |
| --- | --- | --- |
| `Select` | `<select>` | `label`, `options` (value, label and an optional `disabled`), `value`, `onchange`, `hint`, `error`, `placeholder`, `describedby`, `invalid`, `labelledby` |
| `TextField` | `<input type="text">` | `label`, `value`, `oninput`, `inputmode` (`text`, `decimal` or `numeric`), `hint`, `error`, `width` (`short` or `full`), `onkeydown`, `onblur` |
| `TextArea` | `<textarea>` | `label`, `value`, `oninput`, `rows`, `hint`, `error`, `counter`, `describedby`, `invalid` |
| `RadioGroup` | `<fieldset>` of `<input type="radio">` | `legend`, `options` (value, label, an optional hint, an optional description and an optional column), `value`, `onchange`, `hint`, `note`, `error`, `layout` (`column`, `row` or `wrap`), `legendSize`, `columns`, `swatch` |

- **Owner:** the owner holds the value. `Select` and `RadioGroup` show the value the owner left after `onchange`, as the [settings switches](#settings-switches) do. `TextField` and `TextArea` pass each edit's text to `oninput`; an edit the owner ignores stays in the field until `value` changes.
- **Placeholder:** while its `value` is `undefined`, `Select` shows the `placeholder` as a disabled first option.
- **Disabled options:** an option with `disabled` shows but can't be chosen; its label says why.
- **Focus:** each component has a bindable `element` for the owner's focus: the `<select>`, the `<input>`, the `<textarea>`, or in `RadioGroup` the radio that Tab reaches: the chosen one, else the first.
- **Ids:** each component makes its ids with `$props.id()`.

**Label, hint and error:**

- The label is a `<label>` above the field, in bold. In `RadioGroup` it is the fieldset's `<legend>`.
- The hint is a line below the field in `--r-text-muted`.
- `TextArea`'s `counter` is a line below the hint in `--r-text-muted`, such as how many characters are left. It is not a live region; an owner that announces it does so itself.
- The error is a line below the hint (in `TextArea` below the counter) in `--r-overdraft`, in bold, after the icon `warning`, so it doesn't rely on the colour alone. The field's border then has the colour `--r-overdraft`.
- In `RadioGroup`, an option's hint is a line below its label, inside the `<label>`, so it is part of the radio's accessible name. An option's description is a line below the `<label>`, always shown, that describes its radio (`aria-describedby`) and isn't part of its name; it is meant for the `column` layout. The group's own `hint` is a line below the options, its `note` a second line below the hint for a passing state, such as the forced-colours hint of the [settings](settings.md#controls), and its `error` a line below them; all three describe the fieldset (`aria-describedby`), and the error describes each radio too, so the radio that has the focus carries it. The fieldset gets no `aria-invalid`.

**ARIA:**

- `aria-describedby` on the field names the hint's id, in `TextArea` the counter's id, and then the error's id, each when it shows. While none of them shows it is not set. `Select` and `TextArea` put the ids of their `describedby`, texts outside the field such as a line of the page, before them.
- `Select` with `labelledby` gets `aria-labelledby` with those ids and then its label's, so its name starts with the item it sets, such as a group's name before "Umfang".
- `aria-invalid="true"` is set while an error shows, and is not set otherwise. `Select` with `invalid` sets it too, for an error outside the field that its `describedby` names, such as the line of an iCal read without groups ([Adding](calendar-sources.md#adding)). `TextArea` with `invalid` sets it for a value that is invalid before an error shows, such as a note over its limit while the counter says how much.

**Look:** the classes `field`, `field-label`, `field-input`, `field-hint` and `field-error` in `src/ui/controls/control.css`.

- `field-input` has the border, fill and corner radius of a [button](#buttons), without the darker bottom edge, and the same height.
- The focus outline is the default one under [Contrast and focus](accessibility.md#contrast-and-focus).
- A radio is 1.125rem square in the accent colour `--r-primary`, as a checkbox is.
- `TextField` with `width="short"` is 8rem wide, with `full` as wide as its container. `Select` is at least 12rem wide. `TextArea` is as wide as its container and `rows` lines high; the user can make it taller, not wider. It has no `maxlength`. It takes the direction of its text (`dir="auto"`), so a text in Hebrew or Arabic is written right to left on a left-to-right page.
- `RadioGroup` with `layout="column"`, the default, puts its options below the legend, one per row. With `row` the legend floats at the inline start, `legendSize` wide (8rem by default), and the options follow it on one line that wraps below it when it is too narrow. Groups with the same `legendSize` line up as a grid, as the weekdays of the [New dialog](new-plan.md#working-time) do. With `columns`, one label per column, the row layout's options sit in a grid of those columns, each as wide as its options, on one line that doesn't wrap. Each option takes the column it names; an empty column keeps its label's width with an invisible copy, so the columns of groups with the same labels line up. In a window narrower than 32.5rem the legend is at most 6rem wide and the options sit closer. With `wrap` the options follow the legend side by side and wrap where the line ends.
- `RadioGroup` with `swatch`, a snippet of the option's value, draws it between each radio and its label, hidden from screen readers, such as the colour swatches of the [Kalenderquellen](calendar-sources.md#panel) dialog.
- On a coarse pointer every radio row, and the legend of the row layout, is at least 2.5rem high ([Tap targets](screen-sizes.md#tap-targets)).

**Keyboard:** the browser's own keys.

- `Select`, `TextField` and `TextArea` are one Tab stop each. In `TextArea`, Enter starts a new line.
- `RadioGroup` is one Tab stop for Tab and Shift+Tab, on the chosen radio. With none chosen, Tab lands on the first radio and Shift+Tab on the last. The arrow keys move to the previous or next radio and choose it (`e2e/gallery.spec.ts`).

## Icons

The icons are 16 SVG files from Lucide in `src/ui/icons/`, copied from lucide-static 1.60.0. `ICON_FILES` in `src/ui/icons/names.ts` names the file behind each icon:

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
| `help` | `circle-help.svg` |

- **Build:** `src/ui/icons/index.ts` imports each file as text. `parseIcon` in `src/ui/icons/parse.ts` turns it into data when the module loads. It accepts only Lucide's root attributes and the shapes `path`, `circle`, `rect`, `line` and `polyline` with their geometry attributes, and throws on anything else. A unit test checks that the folder holds exactly the listed files (`tests/ui/icons/parse.test.ts`).
- **Rendering:** `src/ui/controls/Icon.svelte` renders the data as SVG elements, 1.25rem square, stroked in `currentColor`. The icon is hidden from assistive technology (`aria-hidden="true"`); the control around it carries the name.
- **Mirroring:** the icons mirrored in right-to-left text are under [Right-to-left](multilingual-support.md#right-to-left).
- **Licences:** the files' licences are under [Licenses](licensing.md#licenses). The About page shows Lucide's licence text ([About](about.md#the-page)).
- **New version:** icon files copied from another lucide-static version also update `LUCIDE` (its version) in `scripts/build/about/components.ts`, `src/ui/icons/LICENSE.txt` and the comment in `REUSE.toml`.

## Logo and icon

The logo and the icon are four SVG files in `src/ui/brand/`, drawn by a generator:

| File | What it is |
| --- | --- |
| `restlos-icon.svg` | the icon: a month page of July 2027 with a two-week leave block, blue wave lines and a sailing ship |
| `restlos-logo.svg` | the logo: six month pages from May to October 2027, the ship large over the third and fourth, the wordmark "restlos" below it in `currentColor`, which takes the colour of the text around an inlined copy |
| `restlos-logo-light.svg` | the logo with the wordmark in the ink `#16324f`, for light backgrounds |
| `restlos-logo-dark.svg` | the logo with the wordmark in the paper `#f7f7f4`, for dark backgrounds |

- **Colours:** ink `#16324f`, main sail and public holidays `#d9694a`, front sail `#eab676`, water and leave `#1f7a8c`, paper `#f7f7f4`, workdays `#c5cdd6`, weekends `#9aa6b4`, and white `#fff` for the edge around the shapes.
- **Generator:** `scripts/brand.ts` draws the four files as text, `scripts/brand-font.ts` turns the wordmark into path data from the glyph outlines of a TrueType font, and `scripts/make-brand.js` reads the font and writes the files. `npm run brand -- <path to Lexend-Medium.ttf>` regenerates them. A unit test checks the rules below and the committed files (`tests/scripts/brand.test.ts`).
- **Font:** the wordmark is Lexend Medium. `nix build --no-link --print-out-paths --inputs-from . nixpkgs#lexend` fetches it, and the file is `<out>/share/fonts/truetype/lexend/lexend/Lexend-Medium.ttf`. Only the generator reads it; no font file ships.
- **Rules the generator keeps:** every clip path ID starts with its file's name (`restlos-icon-c1`, `restlos-logo-c1` and so on), so files inlined on one page don't collide; each file starts with an SPDX comment before `<svg`; every number has at most two decimals and no trailing zero; the light and dark logos differ from `restlos-logo.svg` only in the wordmark's fill.
- **Uses:** the icon is the page's favicon ([Architecture](architecture.md#single-file-build)). The logo shows on the About page, with the wordmark in the text's colour ([About](about.md#the-page)).
- **Licences:** under [Licenses](licensing.md#licenses).

## Dialogs and popovers

The app's dialogs are three components, each with an accessible name of its own. None relies on invoker commands or on `popover="hint"`.

**Popover** (`src/ui/controls/Popover.svelte`): an element with `popover="auto"` and `role="dialog"` next to an anchor element.

- `showPopover()` opens it, with the anchor as its source.
- CSS anchor positioning places it below the anchor at its inline start, and flips it when there is no room.
- A script places it instead in a browser without `position-area`, and, until the popover closes, once the CSS placement leaves it partly outside the window: when neither side has room, after a scroll, and in WebKit on a page that scrolls.
- The script puts it below the anchor, or above it when only there is room, at least `--space-1` from the window's edges. It follows scrolling, the window's size and the popover's own size.
- A popover taller than the window keeps its top at that distance and runs past the window's bottom; its content doesn't scroll. Issue 0088 (dialogs at 200 % text on a phone's width) records this for the More menu.
- It does not shade the page.
- On opening, the focus goes to the first enabled control in it outside an element marked `data-help-button`, such as the day detail's "?", or `data-not-first`, such as the day detail's buttons at its end, else to the popover.
- Escape and a click outside close it. The focus then goes back to the anchor when it was inside the popover or nowhere.
- While it is open, it is a layer for the key `?`, with `help` as its target, or none ([The key `?`](help.md#the-key-)). Its anchor is the layer's opener: the help's opening closes the popover, so the focus goes to the anchor when the help closes.

**Sheet** (`src/ui/controls/Sheet.svelte`): a modal `<dialog>` at the bottom of the window, as wide as the window and at most 85 % of its height.

- `showModal()` opens it. The page behind it is shaded and inert. Open popovers close first, with `hidePopover()`, which fires their toggle events in every browser; WebKit's `showModal()` closes them without these events. A popover that holds the sheet stays open.
- It has the icon button "Schließen" ("Close"). On opening, the focus goes to its first focusable element, that button.
- Escape, "Schließen" and a press that starts and ends on the shade close it. The focus then goes back to the element that opened it.
- While it is open, it is a layer for the key `?`, with `help` as its target, or none ([The key `?`](help.md#the-key-)).

**Dialog** (`src/ui/controls/Dialog.svelte`): a modal `<dialog>` in the middle of the window, at most 40rem wide with at least 1rem of the window on each side, and at most 85 % of the window's height. Its title is a level-2 heading and its accessible name. With `describedby`, the elements of those ids inside the dialog are its description (`aria-describedby`), read when it opens, such as the New dialog's line naming a rule set. The content scrolls between the title and the buttons at the end. With `footer`, what it renders stays in view directly above the buttons, outside the scrolling content, and takes no space while it renders nothing; the Plan settings dialog keeps its warnings there, and the settings dialog its live line and the refusal of a file.

- `showModal()` opens it. The page behind it is shaded and inert. Open popovers close first, as for the sheet, before the dialog notes the element that has the focus: the one the popover gave the focus back to.
- With `help`, a topic and an optional anchor, the title row ends with the "?", an icon button that opens the help there ([Entry points](help.md#entry-points)). While the dialog is open, it is a layer for the key `?` with that target ([The key `?`](help.md#the-key-)); without `help`, a layer without one. `help` is read at the press, so an owner with several pages passes the target of the page that shows.
- With `nameAs: "label"`, the title is a paragraph at the top of the scrolling content instead of the heading above it. It is still the dialog's name. The content brings its own level-2 heading, as in the [help dialog](help.md#the-dialog).
- With `scroller` bound, the owner gets the box that scrolls the content, to keep and restore its scroll position, as the help dialog does for "Zurück".
- On opening, the focus goes to the first enabled button at the end. With `initialFocus`, it goes to that element instead, such as the heading of the New dialog's ways-in page, which has `tabindex="-1"`. With `titleFocus`, the title gets `tabindex="-1"` and takes the focus, as in the Plan settings dialog and the settings dialog. The chosen element carries `autofocus` during the `showModal()` call, so the dialog's own first focus lands on it, and no other element, such as the "?", has the focus before it.
- While the content is taller than its box, the box is a Tab stop, a `group` named by the title, so keys scroll it. A `ResizeObserver` on the box and its content keeps this up to date.
- With `scrollCue`, a shadow at the box's top or bottom edge shows while content lies beyond that edge. It is made of backgrounds alone: covers in the dialog's colour that scroll with the content (`background-attachment: local`) hide the shadows at an edge the content reaches. Forced colours drop it.
- With `page`, the name of the page of a dialog with several, a change scrolls the content to its top, before the owner moves the focus, and counts as a change for a [double press](calendar-interaction.md#double-press). With `pageCounts` false it doesn't count there, as in the open dialog, which names its buttons to that rule itself. The settings dialog uses it for its [import](settings.md#import-page) and [confirmation](settings.md#confirmation-page) pages, the open dialog for its steps.
- Escape asks the dialog's owner, which closes it: Escape is the cancel button, or the OK button where OK is the only choice. A close the browser makes itself, such as Chromium's and the Firefox ESR's on a second Escape, asks the owner the same way, once: the `cancel` the page can't prevent before it asks nothing, the close asks. With `stays` the dialog opens again when the owner answers it with another page, as the [open dialog](file-operations.md#the-page-for-a-copy) can and the [print dialog](print.md#the-vorlagen-page) does on its Vorlagen page. A `cancel` event that bubbles up from an element inside the dialog, such as a file input's when its picker closes without a file, is no Escape: the dialog stays open (`e2e/calendar-sources.spec.ts`).
- A click on the shade does nothing.
- On close, the focus goes back to the element that opened it: the one the owner names, else the one that had the focus when it opened, if that is still on the page. When both are gone, such as after the toolbar changed its form, it goes to the screen's level-1 heading (`h1` with `tabindex="-1"`), but only if it is lost: nothing on the page outside the closed dialog has it. A screen that replaced another has focused its heading by then. With `returnFocus` false, read at the close, it gives no focus back and the owner moves it, as the New dialog does after a successful Create.

| Use | Form |
| --- | --- |
| day detail | popover or sheet ([Opening and closing](day-detail.md#opening-and-closing)) |
| allowance details of the compact bar | inline, or a sheet below the threshold in [Breakpoints](screen-sizes.md#breakpoints) |
| More menu | popover or sheet ([More menu](#more-menu)) |
| File menu | popover or sheet ([File menu](#file-menu)) |
| Plan menu | popover or sheet ([Plan menu](#plan-menu)) |
| [open dialog](file-operations.md#opening): reading and checking a file, then its report | dialog |
| Open dialog of Ctrl+O, with "Choose file…" | dialog |
| prompt over unsaved changes before Open, before New and before Close | dialog |
| New dialog | dialog |
| Plan settings dialog | dialog |
| [notes and days changed by hand](notes-and-changes.md) | dialog |
| [settings dialog](settings.md) | dialog |
| [dialog of the calendar file](calendar-file.md#the-dialog) | dialog |

## More about this button

`MoreButton` (`src/ui/help/MoreButton.svelte`) is a plain `Button` with the text `help.more` ("Mehr dazu", "More about this"), for a note, a refusal or a group of controls whose topic differs from its dialog's. `subject` names what it is about, in its accessible name `help.moreAbout` ("Mehr dazu: {subject}", "More about this: {subject}"). A click opens the help at `target`, a topic and an optional anchor, with the button as the opener ([Entry points](help.md#entry-points)).

## Fonts

The UI uses the system fonts: `base.css` sets `font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif` on `body`. The print view sets no font of its own and prints in the same fonts. The app ships no font file and has no `@font-face` rule.
