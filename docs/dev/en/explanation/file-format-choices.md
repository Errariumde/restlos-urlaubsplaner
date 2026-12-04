<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# File format choices

This page explains the choices behind the format of plan files and rule sets, and behind how restlos reads them. The facts are in [Plan files and rule sets](../reference/file-format.md), and the three kinds of files are explained in [File kinds](file-kinds.md).

## Why the format

- **The schema name `"restlos/1"`:** the first sketch used `"urlaubsplaner/1"`, but many other products use that generic word.
- **Nothing about when, where or by whom:** a file has no `savedAt` and nothing else about its saving, for privacy. A random UUID version 4 `id` and the `revision` identify it. Saving as a download, planned for version 1, suggests file names with `.revN`, which stand in for a date.
- **Calendar sources as entries only:** a source keeps no iCal text. Calendar exports carry descriptions, attendees and locations, which stay private that way. Nothing has to be read again on load, so no time zone is stored either. The [iCal import](../reference/calendar-sources.md#ical-import) reads a file once and keeps only the entries.
- **`contract.references`:** it is modelled on the `sources` of the holiday data. It is named `references` because calendar sources already use the name `sources`.
- **Spans for leave from another plan:** an `otherPlan` entry stores `from` and `to`, not `take` with `part`. A charged span in the middle of the day, stored at an edge instead, would charge time twice or flag leave falsely. Spans also let finer steps come later without a migration.
- **Nothing else of the other plan:** its notes, contract and allowance are not stored, for privacy and size. So nothing of it has to be migrated either.
- **A required `color` for a source:** no single default is right, since every source would get the same color.
- **A required `name` for a source and a template, an optional `label` for a rule:** the user tells sources and templates apart by their names, and the app has no neutral text to show instead. A rule is also described by its match and its effect.
- **A required `revision`:** it belongs to the file's identity together with `id`, and the [revision notes](../reference/file-operations.md#revision-notes) rely on it.
- **A required `contract.week` in rule sets too:** making it optional would add a question to "New → From rule set", which is UI work. The choice can be revisited once that dialog exists.
- **A required `url` and `checked` for a reference:** a reference exists so that the basis can be checked.

## Why reading works this way

- **Every problem in one report:** people write and edit plan files and rule sets by hand. A file with a problem gives them everything they need to fix it in one go, each problem at its exact place. Leaving out an optional key gives no report entry.
- **A stop only where nothing reliable can follow:** `schema` and `kind` decide what the rest of the file can contain. After an exceeded limit, reading on would cost what the limit prevents.
- **Skipped, not guessed:** every report entry is meant to be certainly correct about the loaded file. A broken value that decides how others are read makes reading skip the values that depend on it, instead of filling them with a default. So an unknown country, source type or match type gives one Error, not one per dependent value.
- **Follow-on entries stay:** where a value is dropped or replaced but the part that holds it loads, the entries that follow from it are kept. A citation of a dropped reference gets `unknownReference`. Leave checked against `"1/2"` after an invalid `minUnit` gets `notMultipleOfMinUnit`. An option in a rule set whose `state` was dropped gets `unknownLocalRule`. These entries are correct about the loaded file, and nothing is dropped silently.
- **Only Errors from what is not loaded:** a refused file or a dropped entry still reports its Errors, because they are all things to fix. Its Warnings and Infos describe values as loaded, as "loaded, but changed" or "loaded unchanged". That isn't true of something that wasn't loaded.
- **Leave that is not a multiple of `minUnit` is kept:** dropping someone's leave would be worse than computing it exactly.
- **A personal source in a rule set is dropped:** the app never writes one there, so it can only come from a hand edit.
- **A refused image drops only itself, a broken one its template:** an image over a limit, with a clashing key, with bytes of another type or an SVG that could load another file or run code is a picture the app won't pass on, not a broken file. The template still works without it: `rl-image` draws a framed box with the key where the image belongs, so the template compiles and shows what is missing. An image of a broken shape, such as invalid Base64, means the file itself is damaged, so its template is dropped as any other broken entry is.
- **An SVG is checked by scanning its text:** the reader runs in the worker and in Node, without an XML parser. A case-insensitive scan looks for declarations, the elements that load or run something under any namespace prefix, links that leave the file, a style sheet's `@import`, which loads another file, and character references in tags and `<style>` elements, which could spell such a link in a way the scan wouldn't see. It refuses more than it must, for example a link that stands only in a comment. It catches only these forms: a link spelled another way, such as with a CSS escape in a `<style>` element, passes it. Typst reads only what the scan lets through.
- **Paths in the text that was read:** they match what someone editing the file by hand sees and what `npm run plan` prints.
- **`dropped` on every Error:** the UI doesn't have to infer from the path what is not loaded.
- **A position for a syntax error:** the scanner runs only after `JSON.parse` failed, so valid files cost nothing. The position isn't taken from the error text of `JSON.parse`, because each browser words it differently, also by locale.
- **A subject from the text:** a dropped part exists only in the text, and its path means little to someone who didn't write the file. Its id, name or date is what someone recognizes. The report gives these values, not a sentence, and the app writes the sentence in the UI language. A value that is itself invalid is left out: it may be of any type or length, and the UI could not show it reliably.

## Rejected alternatives

- **Clock times (working hours) in the contract:** the counting model doesn't use them. The iCal import and the calendar file take their clock times from a device setting instead, the times of a morning and an afternoon half day, which both dialogs can change. A time zone is used only during an import or an export.
- **A text mini-syntax** such as `"12-31"` or `"08:00-12:00"`: a hyphen between two times is not a standard notation, and it would need its own parser. Fields have names instead.
