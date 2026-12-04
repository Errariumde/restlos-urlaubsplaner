---
status: open
priority: 3
area: i18n, checks
branch:
created: 2026-11-21
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Catalog check misses holiday-data keys absent from the catalogs

## Problem

A translation key of the holiday data (a country, region or holiday `nameKey`, or a local rule's `nameKey` or `explanationKey` in `src/data/holidays/`) that neither `src/ui/i18n/de.json` nor `src/ui/i18n/en.json` has passes `npm run check`. The UI then shows the bare key instead of the name.

## Context

- `checkCatalogs` in `scripts/catalog-rules.ts` reports "used in … but missing" only for keys of literal `t("…")` calls in the source code (the loop over `usedIn`).
- `dataKeys`, collected by `scripts/check-catalogs.js` from the holiday data, only exempts keys from "never used".
- No unit test goes through all data keys. All 45 keys of `src/data/holidays/de.json` are in both catalogs at the time of writing, so nothing is broken yet.
- `docs/dev/en/reference/multilingual-support.md`, "Checks", states the gap.

## Acceptance criteria

- [ ] A data key that neither catalog has fails the catalog check with a line that names the key.
- [ ] A unit test in `tests/scripts/catalog-rules.test.ts` pins it.
- [ ] `docs/dev/en/reference/multilingual-support.md`, "Checks", lists the new failure and drops the note on the gap.

## Notes

Likely fix: in `checkCatalogs`, also report every key of `input.dataKeys` that is in neither catalog, as for the keys of `t("…")` calls.
