<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Typst data

The data a Typst template reads: one JSON object for one printed sheet, with its texts in the UI language.

## Purpose

- **One sheet:** the data holds what the chosen sheet shows ([Print](print.md)), no more. The leave overview's data holds the printed rows, the gap lines, the sum, the allowance block, the name, the date and the signatures. A wall sheet's data holds the period's days with their marks, holidays and printed calendar sources, the legend, the options and, with its switch on, the allowance line.
- **Same numbers:** the builder formats and selects only. The overview's lines come from the worker's answer `printOverview`, the days from the plan's result. The marks, amounts and sentences come from the helpers the browser's sheets use (`paperDay`, `markParts`, `paperLegend` and `src/ui/print/overview-text.ts`), so paper and Typst agree.
- **Interface:** `typstData(sheet, input)` in `src/ui/print/typst/data.ts` takes the sheet's options (`PrintSheet`) and the plan's result, meta and period, the language, the translator and the locale. It throws for the leave overview without the worker's answer.
- **Files:** the [Typst export](typst-export.md) writes the data into a single `.typ` file or a project zip.
- **Schema:** `TYPST_SCHEMA` in `src/ui/print/typst/schema.ts` holds every field with its type and its description in English and German. The field table below has the English ones, and the help's field table, `{typst:fields}` ([Placeholders](help.md#placeholders)), has those of the page's language. `checkTypstData(value)` gives the paths at which a value breaks it, empty when it holds. Both modules load in Node: they import no Svelte module and use no DOM.

## `api`

- **Version:** `api` is `1`. A template checks it before it reads a field.
- **Changes:** a field that is added keeps the version. A field that is renamed, removed or changes its meaning raises it.

## Shapes

- **Date:** `{iso, text}`, such as `{"iso": "2027-05-14", "text": "14.05.2027"}`. `iso` is the ISO date, `text` the date in the data's language in the sheets' numeric form: "14.05.2027" in German, "14/05/2027" in English.
- **Amount:** `{units, text}`, such as `{"units": 2160, "text": "4½"}`. `units` is an integer, 480 to a day ([Units](counting-model.md#units)); it may be negative where the field says so. `text` is the amount in the app's day format.
- **Sentences:** a field `text` holds the sheet's sentence for its object, and `overview.stand` the sentence `sheet.overview.stand` with the date in the numeric form, "Stand: 14.05.2027" or "As of 14/05/2027", resolved in the data's language, so a template needs no sentence of its own. `texts` holds no sentence filled with data.
- **Safe text:** every text from the plan or the print dialog's fields, the heading, the name and the names of holidays and calendar sources, is made safe as in the calendar file ([Text safety](calendar-file.md#text-safety)): lone surrogates become U+FFFD, control and bidirectional control characters go, each run of line breaks and tabs becomes one space, the text is trimmed, and at most 100 code points stay.
- **Empty:** a text without content is `""`, never missing. The allowance line of a wall sheet with its switch off is `null`.

## `texts`

The texts of the sheets in the data's language, by catalog key ([Multilingual support](multilingual-support.md)):

- **Labels:** every static label the sheets use, under its catalog key: the marks' letters (`sheet.mark.*`), `sheet.legend.off`, `sheet.overview.gap`, `sheet.overview.footnote` and `calendar.weekShort`.
- **Select values:** a `select` message is resolved per value as `{key}.{value}`: `sheet.overview.col.from` to `.left`, `sheet.overview.kind.leave` and `.mandatory`, and `sheet.overview.sign.name`, `.substitute`, `.signature` and `.manager`.
- **Numbers:** `sheet.week.1` to `sheet.week.53` are the calendar weeks' labels, such as "KW 23" in German and "Wk 23" in English.
- **Names:** `sheet.weekday.1` (Monday) to `.7` and `sheet.month.1` to `.12`, from `Intl` in the data's language. `sheet.name.overview`, `.band` and `.tiles` name the sheets without their paper.
- **Checks:** `typ.check.sheet`, `typ.check.field` and `typ.check.api` keep their placeholders `{sheet}`, `{path}`, `{api}` and `{data}` for the library to fill. They are the only texts with placeholders, and they have no `plural` or `select`.

## `images`

- **Built-in templates:** `images` is `{}`.
- **Entries:** an image's key maps to `{path: "images/{key}"}` in the project zip and to `{base64: "…"}` in the single file.

## Fields

The table is generated from `TYPST_SCHEMA`: `npm run reference:typst` rewrites it, and a test fails when it differs. A path joins fields with `.`, a list's items with `[]` and a map's entries with `{key}`.

<!-- The field table, generated from TYPST_SCHEMA by npm run reference:typst. -->

| Path | Type | Description |
| --- | --- | --- |
| `api` | integer: 1 | The version of the data interface. |
| `sheet` | string: "overview", "band", "tiles" | The sheet the data is for. |
| `language` | string: "de", "en" | The language of every text in the data. |
| `heading` | string | The sheet's heading as typed, made safe text; it may be empty. |
| `period` | object | The plan's period. |
| `period.from` | date | The period's first day. |
| `period.to` | date | The period's last day. |
| `period.text` | string | The period as the app writes it, by months. |
| `texts` | map of strings | The texts of the sheets in the data's language, by catalog key. |
| `texts.{key}` | string | A text; only `typ.check.sheet`, `typ.check.field` and `typ.check.api` keep placeholders. |
| `images` | map of images | The template's images by key; empty for the built-in templates. |
| `images.{key}` | image | An image: `{path}` in the project zip, `{base64}` in the single file. |
| `overview` | object | The leave overview. Only with `sheet` "overview". |
| `overview.name` | string | The name as typed, made safe text; it may be empty. |
| `overview.date` | date | The date of "Stand". |
| `overview.stand` | string | The sheet's "Stand" sentence with the date. |
| `overview.signatures` | boolean | The sheet has lines for signatures. |
| `overview.lines` | list of objects | The table's lines: printed rows and the rows left out between them, by last day. |
| `overview.lines[]` | object | A line of the table. |
| `overview.lines[].kind` | string: "leave", "mandatory", "gap" | A row of own or of mandatory leave, or a gap line for rows left out. |
| `overview.lines[].from` | date | The row's first day. Only with `kind` "leave" or "mandatory". |
| `overview.lines[].to` | date | The row's last day. Only with `kind` "leave" or "mandatory". |
| `overview.lines[].days` | amount | The line's charged days. |
| `overview.lines[].note` | string | The row's partial days, the column "Hinweis"; empty without one. Only with `kind` "leave" or "mandatory". |
| `overview.lines[].left` | amount | The allowance less all leave up to the line's last day; negative over the allowance. |
| `overview.sum` | object | The sum of the printed rows. |
| `overview.sum.leave` | amount | The printed rows' own leave. |
| `overview.sum.mandatory` | amount | The printed rows' mandatory leave. |
| `overview.sum.text` | string | The sheet's sum sentence. |
| `overview.allowance` | object | The allowance block. |
| `overview.allowance.allowance` | amount | The allowance of the plan's period. |
| `overview.allowance.planned` | amount | The leave planned in the period. |
| `overview.allowance.remaining` | amount | The allowance less the planned leave; negative over the allowance. |
| `overview.allowance.over` | boolean | The planned leave is over the allowance. |
| `overview.allowance.text` | string | The sheet's allowance sentence. |
| `wall` | object | The year band or the month tiles. Only with `sheet` "band" or "tiles". |
| `wall.weeks` | boolean | The sheet shows calendar weeks. |
| `wall.align` | boolean | The year band's months are aligned by weekday; the month tiles ignore it. |
| `wall.weekStart` | integer: 1, 2, 3, 4, 5, 6, 7 | The ISO weekday the weeks start on, Monday 1 to Sunday 7. |
| `wall.allowance` | object or null | The allowance line beside the heading; null with its switch off. |
| `wall.allowance.allowance` | amount | The allowance of the plan's period. |
| `wall.allowance.planned` | amount | The leave planned in the period. |
| `wall.allowance.remaining` | amount | The allowance less the planned leave; negative over the allowance. |
| `wall.allowance.over` | boolean | The planned leave is over the allowance. |
| `wall.allowance.text` | string | The sheet's allowance sentence. |
| `wall.months` | list of objects | The period's months in order. |
| `wall.months[]` | object | A month. |
| `wall.months[].year` | integer | The month's year. |
| `wall.months[].month` | integer | The month, 1 to 12. |
| `wall.months[].text` | string | The month's head as the browser's sheet writes it: in the year band the month's name, or its short name and its year over more than one calendar year; in the month tiles the name and the year. |
| `wall.months[].days` | list of objects | The month's days in order. |
| `wall.months[].days[]` | object | A day. |
| `wall.months[].days[].date` | date | The day. |
| `wall.months[].days[].weekday` | integer: 1, 2, 3, 4, 5, 6, 7 | The ISO weekday, Monday 1 to Sunday 7. |
| `wall.months[].days[].week` | integer | The ISO week number where the sheet shows it, else 0: in the year band on a week's first day and on the period's first day, in the month tiles on the first day in the month of each week row. |
| `wall.months[].days[].off` | boolean | No required work and no holiday: a weekend or a free day. |
| `wall.months[].days[].holiday` | string | The holiday's name, made safe text; empty without one. |
| `wall.months[].days[].frame` | string: "none", "leave", "mandatory" | The frame of the day's leave. |
| `wall.months[].days[].marks` | list of objects | The day's letters in the order the sheet writes them. |
| `wall.months[].days[].marks[]` | object | A letter. |
| `wall.months[].days[].marks[].letter` | string | The letter, which the legend explains. |
| `wall.months[].days[].marks[].share` | string | The share's amount before the letter; empty for a whole day. |
| `wall.months[].days[].marks[].slashed` | boolean | The share is written with a slash, such as 1/32. |
| `wall.months[].days[].shares` | list of objects | The spans of the day's leave on a day not wholly of one kind, which the paper fills where they lie; empty on a day wholly of one kind or without leave. |
| `wall.months[].days[].shares[]` | object | A span of a share. |
| `wall.months[].days[].shares[].kind` | string: "own", "mandatory" | Own or mandatory leave. |
| `wall.months[].days[].shares[].from` | integer | Where the span starts in the day, in units from 0. |
| `wall.months[].days[].shares[].to` | integer | Where the span ends in the day, in units up to 480. |
| `wall.months[].days[].sources` | list of objects | The day's printed calendar sources, in the order of the lanes the paper draws, not sorted by number. |
| `wall.months[].days[].sources[]` | object | A calendar source's line on the day. |
| `wall.months[].days[].sources[].number` | integer | Its legend number. |
| `wall.months[].days[].sources[].lane` | lane: 0, 1, 2, "more" | The paper's lane, 0 to 2 counted from the cell's edge, or "more" for a source beyond the third, which draws no line. |
| `wall.months[].days[].sources[].start` | boolean | The source's run starts on the day: in the year band its first day in the month, in the month tiles also its first day in a week row. The paper shows the number there. |
| `wall.legend` | object | The legend. |
| `wall.legend.marks` | list of objects | The letters that occur in the period, each once. |
| `wall.legend.marks[]` | object | A letter of the legend. |
| `wall.legend.marks[].kind` | string: "leave", "mandatory", "otherPlan", "holiday", "off" | What the letter marks, which gives its frame: own leave, mandatory leave, another plan's leave, a holiday, or no work. |
| `wall.legend.marks[].letter` | string | The letter. |
| `wall.legend.marks[].name` | string | What it marks. |
| `wall.legend.calendars` | list of objects | The printed calendar sources; empty with their switch off. |
| `wall.legend.calendars[]` | object | A calendar source of the legend. |
| `wall.legend.calendars[].number` | integer | Its number, from 1. |
| `wall.legend.calendars[].name` | string | Its name, made safe text. |
| `wall.legend.calendars[].text` | string | The legend's entry for it, number and name. |
| `wall.legend.calendars[].style` | string: "solid", "dashed", "dotted" | Its line style on paper and on screen. |

<!-- End of the generated field table. -->
