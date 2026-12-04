<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Typst data

The data that a [Typst template](typst-templates) reads is one JSON object for one printed [sheet](print#sheets), with its texts in the language of the app. The Typst download writes it into the single `.typ` file, or as `data.json` into the project ([Print](print#typst)).

- **One sheet:** the data holds what the chosen sheet shows, no more. The leave overview's data holds the printed rows, the lines for periods not printed, the sum, the allowance block, the name, the date and the signatures. A wall sheet's data holds the period's days with their marks, holidays and printed calendar sources, the legend, the options and, with its switch on, the allowance line.
- **Same numbers:** the marks, amounts and sentences come from the same place as those of the browser's sheets, so paper and Typst agree.
- **Version:** `api` is `1`. A template checks it before it reads a field.
- **Changes:** a field that is added keeps the version. A field that is renamed, removed or changes its meaning raises it.

## Shapes {#shapes}

- **Date:** `{iso, text}`, such as `{"iso": "2027-05-14", "text": "14/05/2027"}`. `iso` is the ISO date, `text` the date in the data's language in the sheets' numeric form, `14.05.2027` in German.
- **Amount:** `{units, text}`, such as `{"units": 2160, "text": "4½"}`. `units` is an integer, 480 to a day; it may be negative where the field says so. `text` is the amount as the app writes day amounts.
- **Sentences:** a field `text` holds the sheet's sentence for its object, and `overview.stand` the sheet's sentence with the date, `As of 14/05/2027`. They are in the data's language, so a template needs no sentence of its own. `texts` holds no sentence filled with data.
- **Safe text:** every text from the plan or the print dialog's fields, that is the heading, the name and the names of holidays and calendar sources, is made safe. Lone surrogates become U+FFFD, control and bidirectional control characters go, and each run of line breaks and tabs becomes one space. White space at its start and end goes, and at most 100 code points stay.
- **Empty:** a text without content is `""`, never missing. The allowance line of a wall sheet with its switch off is `null`.

## Texts {#texts}

`texts` holds the texts of the sheets in the data's language, by the key of the app's message catalog:

- **Labels:** every static label the sheets use, under its key: the marks' letters (`sheet.mark.*`), `sheet.legend.off`, `sheet.overview.gap`, `sheet.overview.footnote` and `calendar.weekShort`.
- **Select values:** a `select` message, which chooses its text by a value, is resolved per value as `{key}.{value}`: `sheet.overview.col.from` to `.left`, `sheet.overview.kind.leave` and `.mandatory`, and `sheet.overview.sign.name`, `.substitute`, `.signature` and `.manager`.
- **Numbers:** `sheet.week.1` to `sheet.week.53` are the calendar weeks' labels, such as `Wk 23`.
- **Names:** `sheet.weekday.1` (Monday) to `.7` and `sheet.month.1` to `.12`, in the data's language. `sheet.name.overview`, `.band` and `.tiles` name the sheets without their paper.
- **Checks:** `typ.check.sheet`, `typ.check.field` and `typ.check.api` keep their placeholders `{sheet}`, `{path}`, `{api}` and `{data}`, which the helper library `restlos.typ` fills. They are the only texts with placeholders, and they have no `plural` or `select`.

## Images {#images}

- **Built-in templates:** `images` is `{}`.
- **Entries:** an image's key maps to `{path: "images/{key}"}` in the project and to `{base64: "…"}` in the single file.

## Fields {#fields}

The table lists every field of the data. A path joins fields with `.`, a list's items with `[]` and a map's entries with `{key}`. A type `list[…]` or `map[…]` names the type of its items, and `| null` marks a field that may be `null`. `date` and `amount` are the [shapes](#shapes), `image` an entry of [images](#images).

{typst:fields}
