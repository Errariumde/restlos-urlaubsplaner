<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Holiday data

1. Read the [holiday rules](../reference/holiday-rules.md) reference, the [holiday sources](../explanation/holiday-sources.md) explanation and the [holiday data format](../reference/holiday-data-format.md).
2. Find the **official legal source** of each rule, as [sources](../reference/holiday-data-format.md#sources) defines it. Cite only documents you opened and read.
3. For a new country, create `src/data/holidays/<cc>.json` (lowercase country code), import it in `src/data/holidays/index.ts` and add it to `countries` under its code. `REUSE.toml` already covers `src/data/**`.
4. Express each rule as data in `src/data/holidays/<cc>.json` with the existing [date rules](../reference/holiday-data-format.md#date-rules), validity years and substitute days. Do not add special-case code. If a new rule type is needed, stop and ask. Do not add school holidays: they belong in calendar sources.
5. Add each document to the file's `sources` map, with `checked` set to the date you read it, and list its key in the rule's `sources`. The About page shows the oldest and the newest `checked` date of the file's sources as its data status ([About](../reference/about.md#the-data-block)). Cite the defining law and, where it matters, the amending law behind a change of validity.
6. Model a regional sub-area, such as Augsburg or the Catholic municipalities in Bavaria, as a [local rule](../reference/holiday-data-format.md#local-rules). Do not add municipality lists. For a new switch, add a variant in `tests/reference/variants.ts` and its mapping in `tests/reference/date-holidays.test.ts` and `scripts/python-holidays-reference.py`.
7. When you rename or remove a local-rule option, know that saved files lose the switch: the engine drops an option the holiday data no longer defines and reports it (`unknownLocalRule` in the [file format](../reference/file-format.md#loaded-with-a-report)). Add a table of renamed options only when you rename one that saved files can contain; until the first rename, none exists.
8. Add tests in `tests/data/holidays/<cc>.test.ts`: known dates for at least three years per rule, including the years before and after each rule change. Write them from the source, not from engine output. The validity test in `tests/data/holidays/de.test.ts` already runs for every entry of `countries`.
9. Cross-check against the reference models:
   - date-holidays runs inside `npm test`;
   - after rule changes, run `npm run reference:python` and commit the regenerated `tests/reference/python-holidays-de.json`.
   Fix every difference or explain it in `tests/reference/known-differences.ts` with the official source that settles it (the packages are oracles, not the authority). Both reference models cover only DE; for a new country, ask before extending them.
10. Add the translation keys used by the data (`nameKey`, `explanationKey`) to both message catalogs ([UI texts](ui-texts.md)).
11. Run `npm run check` (includes `reuse lint`).

## Example rule sets

For a rule set in `examples/rules/`, follow the [further rules](../reference/file-format.md#contract) for the example rule sets, then:

1. Open every link before you cite it, and set its `checked` to that date.
2. Replace a link that can't be opened with an official one that can.
3. Write no rule that goes beyond what its basis supports.
4. Raise `revision` by 1 with every change of a file, so a plan made from the older revision sees the new one as newer.
5. To embed a rule set in the page as a rule set from restlos, add its file name without `.regeln.json` to `BUNDLED_RULE_SETS` in `scripts/build/vite-restlos.ts`; it must be real, not fictional.
