<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Test strategy

What the tests check and with which tools. `npm test` runs the Vitest tests in `tests/`, `npm run test:e2e` the Playwright tests in `e2e/`. The tests in `tests/ui-dom/` import Svelte state modules, such as `src/ui/state/app.svelte.ts`, so they are type-checked with the UI program (`tsconfig.ui.json`, with the DOM and Svelte types) and left out of `tsconfig.json`. The reasons are in [Architecture choices](../explanation/architecture-choices.md).

## Reference models

| Source | Role |
| --- | --- |
| [date-holidays](https://github.com/commenthol/date-holidays) (code ISC, data CC BY-SA 3.0) | reference model in the Vitest tests |
| [python-holidays](https://python-holidays.readthedocs.io/en/latest/_autosummary/holidays.countries.germany.html) (MIT) | second reference model, through a checked-in reference file |

- **Variants:** both models are compared for every variant in `tests/reference/variants.ts`, from 2000 to 2100. The variants are the 16 federal states and five with local rules: Assumption Day and Augsburg in BY, alone and together, and Corpus Christi in SN and TH.
- **date-holidays:** a development dependency ([Dependencies](dependencies.md)). `tests/reference/date-holidays.test.ts` calls it directly. It compares only entries of `type` `"public"`. The variants with local rules map to its closest regions:
  - BY+assumption to `KATH`;
  - BY+assumption+augsburg to `A`;
  - BY+augsburg to `A` without 15 August;
  - SN+corpusChristi to `BZ`;
  - TH+corpusChristi to `EIC`.
- **python-holidays:** version 0.97, from the Nix dev shell. `npm run reference:python` writes `tests/reference/python-holidays-de.json`, which is checked in; it must be regenerated after rule changes. `tests/reference/python-holidays.test.ts` checks its version, years and variants. In 0.97, Assumption Day in BY and Corpus Christi in SN and TH are in the opt-in category "catholic", and Augsburg is its own subdivision (`scripts/python-holidays-reference.py`). Further behaviour of 0.97, verified on 2026-10-17:
  - only the category `public` is on by default;
  - the subdivision `BYP` is still accepted and equals BY's `public` set;
  - the subdivision `Augsburg` has both 8 August and 15 August in `public`, so the variant BY+augsburg, without Assumption Day, is `Augsburg` without "Mariä Himmelfahrt";
  - holidays on the same day come joined with `"; "`, and the script splits them.
- **Differences:** a difference from either model must be listed in `KNOWN_DIFFERENCES` in `tests/reference/known-differences.ts`, with the side that is right (`correct`: `"restlos"` or `"reference"`), its reason and an official source. An unlisted difference and an unused entry fail the tests.

## Test levels

| Level | What | Tool |
| --- | --- | --- |
| Holidays | the rule set against both [reference models](#reference-models); cases for SL and MV in `tests/data/holidays/de.test.ts` | Vitest |
| Rule types | Easter early/late, valid-from year, one-off days, substitute day with the country's own weekend, 29 February, 2000 and 2100 | Vitest, table-driven |
| Counting model | the rules in [Counting model](counting-model.md): the cost of a day, the minimum of the lowering layers, 24/31 Dec on a weekend, a ½ source on a holiday, mandatory leave, a work week with a change and the totals; the property tests listed under [Units](counting-model.md#units) | Vitest + fast-check |
| Plans | sources "Leave from another plan" read from a .urlaub.json (`tests/engine/file/other-plan.test.ts`); they never count and appear in the day's facts (`tests/engine/counting/plan.test.ts`); the day cell, the day detail and the legend show them (`tests/ui/`, `e2e/detail.spec.ts`, `e2e/legend.spec.ts`) | Vitest, Playwright |
| Day numbers | the ESLint rule against `Date` in the engine ([Day numbers](architecture.md#day-numbers)) applies in `src/engine/` and only there (`tests/lint/no-date-in-engine.test.ts`) | Vitest, ESLint rule `no-restricted-globals` |
| Files | load(save(x)) = x: `readFile` of what `writeFile` wrote gives the same model back, with an empty report (`tests/engine/file/write.test.ts`); two plans that import each other charge every unit of a shared day once (property test in `tests/engine/file/other-plan.test.ts`); a saved file opened again gives no [revision note](file-operations.md#revision-notes), and an older one or another version of it does (`e2e/revisions.spec.ts`) | Vitest + fast-check, Playwright |
| iCal import | the rules in [iCal import](ical-import.md) on hand-written calendars and on exports in the shape of Google, Outlook, Thunderbird and the KMK (`tests/import/ical/read.test.ts`, `tests/import/ical/repeat.test.ts`, `tests/import/ical/fixtures/`); the matches of simple repeats against `ical.js`'s own iterator, and the bound on its steps by counting them (`tests/import/ical/repeat.test.ts`); fuzzing ([Verification](security.md#verification)); `ical.js` only in `src/import/ical/`, no `src/import/` in the engine and no `src/import/ical/` on the page (`tests/lint/import-boundaries.test.ts`) | Vitest + fast-check, ESLint rule `no-restricted-imports` |
| Required and optional keys | a full fixture built in the tests holds every optional key and reads with an empty report (`tests/engine/file/full.ts`); removing each required key gives `missingValue` and the outcome its rule says; removing each optional key gives no entry, except the notices the test lists (`tests/engine/file/required.test.ts`) | Vitest |
| Examples | every rule set in `examples/rules/` and plan in `examples/plans/` loads with an empty report and is canonical: `writeFile` gives the file text again; each is computed in tests whose expected values are worked out by hand, with the reasoning in the test (`tests/examples/rule-sets.test.ts`, `tests/examples/plans.test.ts`); the minimal examples read with an empty report and no hints and equal the blocks in [Minimal examples](file-format.md#minimal-examples) (`tests/examples/minimal.test.ts`) | Vitest |
| Performance | the gate of the "Performance" [hard rule](../../../../AGENTS.md#hard-rules); every scenario in `tests/perf/scenarios.ts` runs at 8× and 16× its base size and fails when twice the input costs more than 2.2× the work (`scripts/perf-verdict.ts`); a baseline counted with another Node or Valgrind version is not comparable, so the gate fails with a message naming both versions and still checks growth | `npm run perf` with V8 `--predictable` (`scripts/perf.js`); CI runs it through `npm run check` against the same baseline |
| Multilingual support | the catalogs, by the rules under [Checks](multilingual-support.md#checks) (`scripts/catalog-rules.ts`); the pseudo-locales en-XA (long) and en-XB (right to left), generated by `pseudoCatalog` in `src/ui/i18n/pseudo.ts` | `npm run check` with Vitest tests of the rules; Vitest for the generator |
| Types and style | TypeScript, Svelte components, lint | `tsc`, svelte-check, ESLint |
| End-to-end | standard HTML via `file://` in Firefox (Playwright build), Chromium, WebKit; the Firefox ESR is tested as the "Browsers" [hard rule](../../../../AGENTS.md#hard-rules) says, in the [release checklist](../howto/release.md); real files open through the page's file input (`e2e/open.spec.ts`), and for the tests of the progress and of Cancel a prelude slows the engine worker: `slowWorker` in `e2e/helpers.ts` puts it before the worker's source, and it slows each step of the check or delays each message but the built-in example's open; for the open commands (`e2e/open-commands.spec.ts`), `useFileInput` takes Chromium's `showOpenFilePicker` away, so the file input's file chooser shows, `stubFilePicker` puts a stand-in for it that records its options, and `dropFiles` drops files or text as synthetic `dragenter`, `dragover` and `drop` events with a `DataTransfer`; a synthetic drop never navigates, so whether the page prevented the drop stands for the navigation | Playwright |
| Components, accessibility, keyboard | a component gallery page (`npm run build:gallery`, not in the app) shows every section in each mode and language ([Pseudo-locales](multilingual-support.md#pseudo-locales)); Playwright screenshots of it, the main screen at 375, 768, 1100 and 1920 px; axe-core on the gallery and the main screens in Chromium and Firefox; keyboard end-to-end tests | Playwright, axe-core |

- **Timeouts:** tests make no wall-clock assertions. Test timeouts may stay as hang guards: Vitest's default timeout fails the million-character weight test in `tests/engine/weight.test.ts` when parsing grows faster than linearly.
- **Accessibility:** three checks test what the app gives assistive technology ([Accessibility](accessibility.md)).
  - **axe:** every axe violation must be fixed in the components. An axe rule must not be disabled. Where a colour fails contrast, the token changes, not the component. The gallery's groups marked `data-axe-skip` are left out (`e2e/gallery.spec.ts`; `skipAxe` in `src/gallery/sections/detail-situations.ts`, set in `src/gallery/sections/DayDetailSection.svelte`): the day details' group in sixteenths, until issue 0049 (leave bar parts below ¼ are under the target size) is fixed.
  - **Accessibility tree:** `e2e/screen-reader.spec.ts` compares it with ARIA snapshots: both calendar grids and their day labels, the day detail, the leave bar in halves and in sixteenths and the allowance panel. It checks that the hint line and the empty region of the [revision notes](file-operations.md#revision-notes) are the main screen's live regions at 1280 px, and that on a phone the allowance sheet has its own. Each is a `div`, polite and atomic; the hint line's and the sheet's state the result of a change.
  - **Orca:** before each release, `npm run orca` reads Orca's debug log after the fixed sequence of keys `STEPS` in the Firefox ESR (`scripts/orca-speech.ts`). The [release checklist](../howto/release.md) has the steps. Nothing has to be heard.
  - **What the Orca check fails on:** the results the app gave Orca differ from the results of `STEPS` in kind or order; Orca said fewer than half of them; or Orca said a text twice in a row, apart from the echo of a key pressed twice.
  - **What the Orca check lists without failing:** the results Orca dropped, as long as at least half are said, issue 0046 (Orca 50 drops some hint line results); texts longer than 200 characters.
