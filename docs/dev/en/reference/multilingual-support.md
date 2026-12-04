<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Multilingual support

The app ships German and English. The "i18n" [hard rule](../../../../AGENTS.md#hard-rules) states the catalogs and the rule against sentences built from parts.

## Catalogs

- The UI texts are messages in `src/ui/i18n/de.json` and `src/ui/i18n/en.json`, one per key, in ICU MessageFormat. `i18n.t` in `src/ui/i18n/i18n.svelte.ts` formats them with intl-messageformat.
- A key missing from the catalog shows as the key itself.
- Each catalog has the keys `meta.lang`, the language code, and `meta.dir`, the text direction.
- The catalogs hold the texts of the holiday data's translation keys ([Holiday data format](holiday-data-format.md)).
- Names and other free texts from files are shown as the file has them. A language map shows the text for the UI language ([Texts](file-format.md#texts)). The pseudo-locales show the English texts: `textLanguage` in `src/ui/i18n/locale.ts` and the catalog's `meta.lang` both give `en` for them.
- Files hold only language-neutral values and no text from the catalogs ([Plan files and rule sets](file-format.md)).

## Formatting

The formatters are in `src/ui/i18n/format.ts`. German formats with the tag `de`. English and the pseudo-locales format with `en-GB`, which writes the day before the month.

- **Dates:** `formatDate` uses `Intl.DateTimeFormat` in UTC on the day number. The device's time zone does not change the date. Month and weekday names come from the same formatter.
- **Lists:** `formatList` joins items with `Intl.ListFormat`: "A, B and C", "A, B und C".
- **Day amounts:** `formatDays` writes the whole days with `Intl.NumberFormat` and the fraction as under [Units](counting-model.md#units).
- **Plurals:** a message chooses its plural form with ICU `plural`, by the plural rules of German or English. The pseudo-locales use the English rules. A message gets the formatted amount as an argument of its own and never uses `#`.
- **Plural of a day amount:** the number that chooses the form is `pluralCount`, the absolute amount rounded up to whole days. ½ and 1 day take the singular, 1½ days the plural.
- **Week start:** where it comes from is under [Work week and week start](holiday-rules.md#work-week-and-week-start).
- **Sorted lists:** the states of a country in the place of work's select are sorted by their names in the UI language, with `localeCompare` and the UI's locale (`stateOptions` in `src/ui/files/new-setup.ts`, [New, Place](new-plan.md#place)).
- **Decimal numbers:** the allowance field takes a decimal comma or a decimal point in either language (`parseAllowance` in `src/ui/files/new-setup.ts`, [New, Period and allowance](new-plan.md#period-and-allowance)). Plan settings shows the plan's allowance with the UI language's decimal separator ([Plan settings](plan-settings.md)).

## Help and PDF templates

- **Help:** every help page is in English and German, the German page at the English page's path ([Help, Translations](help.md#translations)). The help dialog shows the pages of the UI language ([Help, The dialog](help.md#the-dialog)).
- **PDF templates:** the built-in Typst templates take their texts from the data, which holds them in the UI language ([Typst data](typst-data.md)). The starter template comes in German and in English ([Typst export, The templates](typst-export.md#the-templates)).

## Language

- Until the user chooses a language, the app is in German when the browser's language (`navigator.language`) is "de" or starts with "de-", in either case. Otherwise it is in English (`localeForLanguage` in `src/ui/i18n/locale.ts`).
- The language does not depend on the plan's country or region.
- The main screen's toolbar switches the language with "Sprache" ("Language"): "DE" and "EN". In the [compact toolbar](controls.md#more-menu) the control sits in the "Mehr" ("More") menu. The start screen, step 1 of the [New dialog](new-plan.md#dialog) and the [settings dialog](settings.md#controls) show the same switch with the visible label "Sprache / Language" (`language.label`) and the icon `languages` before it; the label names the switch (`aria-labelledby`). The switch takes effect at once, without a reload.
- The device remembers the language chosen with the switch ([What is stored where](files.md#what-is-stored-where)). The next start shows it once the stored settings are read or the wait for them is over. When the wait ends first, the first content is in the browser's language; a late read may still set the stored one.
- `src/ui/App.svelte` sets `lang` on `<html>` from the catalog's `meta.lang`.

## Right-to-left

German and English are left to right. The app has no right-to-left language, and the en-XB [pseudo-locale](#pseudo-locales) runs the UI right to left.

- `src/ui/App.svelte` sets `dir` on `<html>` from the catalog's `meta.dir`: `rtl` when it is "rtl", `ltr` otherwise.
- The styles use logical properties and values only:
  - no `margin`, `padding`, `border`, `inset`, `scroll-margin` or `scroll-padding` with `-left`, `-right`, `-top` or `-bottom`;
  - no `left`, `right`, `top` or `bottom`;
  - no `width`, `height` or their `min-` and `max-` forms, except inside `@media print`; the printed sheets use `inline-size` and `block-size` there too;
  - no `text-align`, `float` or `clear` with `left` or `right`.
- In the calendar grid, Left and Right follow the reading direction ([Keyboard](calendar-interaction.md#keyboard)).
- The icons that point in the reading direction are mirrored in right-to-left text: `undo` and `redo` (`MIRRORED_ICONS` in `src/ui/icons/names.ts`). `src/ui/controls/Icon.svelte` turns them with `scale: -1 1` under `:dir(rtl)`.

## Pseudo-locales

The two pseudo-locales are made from the English catalog by `pseudoCatalog` in `src/ui/i18n/pseudo.ts`. Both keep the ICU syntax of the messages and the `meta.*` keys.

| Locale | Messages |
| --- | --- |
| en-XA, long | every ASCII letter of the text accented, also inside `plural`, `select` and `selectordinal` branches; argument names, selectors and quoted parts unchanged; then padded with "·", as many as 40 % of the message's length, rounded up |
| en-XB, right to left | each message between U+202E RIGHT-TO-LEFT OVERRIDE and U+202C POP DIRECTIONAL FORMATTING; `meta.dir` is "rtl" |

- Only the component gallery registers them, in `src/gallery/main.ts`, with `registerCatalog` before anything renders. It registers its own texts in German and English there too, and builds the pseudo-locales from the app's and its own English texts.
- The app's catalogs are German and English only. A locale without a catalog falls back to English.
- The gallery shows every section in light and dark mode, each in de, en, en-XA and en-XB (`LOCALES` in `src/gallery/params.ts`).
- At 375 px in en-XA, the page doesn't scroll sideways and every toolbar control is reachable (`e2e/narrow.spec.ts`). In en-XB, the allowance panel sits left of the calendar, and screenshots pin the main screen and the day cells (`e2e/gallery.spec.ts`).

## Checks

`npm run check` runs the catalog check and the CSS rules of this page.

- **Catalog check:** `scripts/check-catalogs.js`, with the rules in `scripts/catalog-rules.ts`. It checks the app's catalogs against the code in `src/ui/` and in `scripts/build/help/`, the keys of the holiday data and the description keys of the [shortcut table](keyboard-shortcuts.md#the-shortcut-table). It checks the gallery's catalogs in `src/gallery/i18n/` against the code in `src/gallery/`, which may also use the app's keys. It fails on:
  - a key in one language's catalog only;
  - a key other than `meta.*` that no `t("…")` call with that literal key uses and that is no `nameKey` or `explanationKey` of the holiday data and no `describe` of the shortcut table;
  - a key a `t("…")` call uses that neither catalog has;
  - a key in both the app's and the gallery's catalogs;
  - a message that is not valid ICU MessageFormat;
  - a message that contains `#`.

  A key of the holiday data that neither catalog has passes the check: issue 0062 (catalog check misses holiday-data keys absent from the catalogs).
- **CSS rules:** `scripts/css-rules.ts` enforces two rules of this page in all styles of `src/ui/` and `src/gallery/`: logical properties only, as listed under [Right-to-left](#right-to-left), and no `text-transform: uppercase`. The same script checks further rules, among them the colour rule on [Colours](colors.md); all its rules are under [Styles](controls.md#styles).

Apart from these checks, the unit tests of the month layout and the grid keys use a Saturday week start as well (`tests/ui/calendar/months.test.ts`, `tests/ui/calendar/grid-nav.test.ts`).
