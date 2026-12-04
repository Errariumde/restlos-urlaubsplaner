<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# New plan: design

**Work package:** `wp-new-plan`, built on `wp-real-files` at `2b66701`. That branch waits for the maintainer's merge.

## Intent and why

Today a plan can come only from a file: the example, or a file someone wrote by hand. Someone who meets restlos for the first time can't create their own plan. New closes that gap.

New has three ways in:
- **Empty:** a short setup with country, state, work week, period, allowance and local rules.
- **From rule set…:** a `.regeln.json` file supplies the contract, and only the personal parts are asked.
- **Based on the current file:** next year's plan file, made from this year's.

New also gives the app its first form fields. These are a number for the allowance, a choice of state, and a choice of period. Every later editing area (the calendar sources, the rule set editor, the settings) builds on them.

This package works toward issue 0058 (version 1), at the start of the work order "engine → UI".

## Sources

- `docs/SPEC.md`:
  - "First start", the six setup steps;
  - "File operations", the New row, and "New asks Save / Don't save / Cancel";
  - "Work week per country";
  - "Region tree and German special cases".
- `docs/dev/en/reference/file-format.md`:
  - the contract: `region` with `country`, `state` and `options`, `minUnit`, `week`, `rules`;
  - the plan: `range` up to 36 months, `allowance`;
  - the personal sources;
  - "Smallest leave unit", where the contract dialog in version 1 offers "1" and "1/2".
- `src/data/holidays/`:
  - `CountryData` gives `workWeek`, `weekStart`, `regions`, and `localRules` with `nameKey`, `explanationKey` and `sources`.
  - Germany has 16 states and three local rules: `augsburg` and `assumption` for BY, `corpusChristi` for SN and TH.
- The issues:
  - 0030 (open real files in the UI: rule sets and the read report). Its criteria are ticked, and it hands planning with a rule set to New → From rule set.
  - 0048 (a calendar key for finer leave steps, and the smallest leave unit in the contract dialog).
  - 0068 (text drops into text fields once the app has them).

## Goals

1. **New, everywhere it belongs.** "Neu" ("New") is the primary button of the start screen. It is also the first command of the File menu, and of the More menu on the compact toolbar. With unsaved changes, the prompt (Save / Don't save / Cancel) comes first.
2. **The New dialog.** A modal dialog first offers the ways in: Empty, From rule set…, and Based on the current file, which shows only while a plan is open. The setup steps follow, one step at a time, with Back, Next and, on the last step, "Anlegen" ("Create").
3. **Empty** asks, step by step:
   1. **Language and region:** the UI language, with the same switch as the toolbar, then the country and the state.
   2. **Work week:** each weekday is free, half or full. The country's work week is the suggestion. The smallest leave unit is "Ganze Tage" or "Halbe Tage" ("Whole days" or "Half days").
   3. **Period:** "Kalenderjahr" ("Calendar year"), "Jahr + Januar" ("Year + January") or "Eigener Zeitraum" ("Custom"), with a year. Custom asks for a first and a last month. The period holds at most 36 months, counted inclusively, as the reader counts them.
   4. **Allowance:** one number, with the hint "Resturlaub aus dem Vorjahr hier mitzählen" ("Include remaining days from the previous year here").
   5. **Local rules:** the local rules of the chosen state. Each has its explanation and a link to its official source, and is phrased as "gilt an meinem Arbeitsort" ("applies at my place of work"). One more checkbox, "24. und 31. Dezember höchstens ½" ("24 Dec and 31 Dec at most ½"), adds two day rules.
4. **From rule set…** opens a `.regeln.json` through the existing open flow, with reading, checking and the list. Instead of the notice that restlos can't plan with it, the dialog offers "Plan damit anlegen" ("Create a plan from it"). Opening a rule set with Open offers the same.
   - The setup then asks only the language, the work week (preset from the rule set, adjustable), the period and the allowance.
   - It also asks the state or the local rules, if the rule set leaves them out.
   - The plan's contract, its non-personal sources, its templates and its theme come from the rule set. Each rule, source and template has `origin` set to the rule set's `id`, and `ruleSet` names the rule set.
   - The checkbox for the 24 and 31 December rules is not offered here, because the spec skips the local rules step for a rule set. Adding rules to a rule set at its limit of 1000 rules would also make the reader refuse the plan.
5. **Based on the current file** keeps the contract, the sources, the templates, the theme and `ruleSet`. It asks:
   - the period, preset to the current period shifted by one year;
   - the allowance, which starts empty;
   - one checkbox, "Diese Datei als Urlaub aus anderem Plan einbinden" ("Include this file as leave from another plan").

   The checkbox adds a source of type `otherPlan`, built from the plan as it is on screen (`importOtherPlan`). The new plan has no days, overrides or notes.
6. **A new plan is unsaved until its first save.**
   - Every new plan gets a new `id` and revision 1.
   - It counts as changed from the start, as a file opened with "Open without these parts" does. The title gets `•` and `beforeunload` is armed.
   - Save is Save as: there is no file yet, so the existing path suggests `ContractName_Year.urlaub.json` or `restlos_Year.urlaub.json`.
   - Until then, the title and the status line name the Save as suggestion.
7. **Text drops into the new fields** (issue 0068): a drop that carries no files is left to the browser on an editable target, and is not refused. Files and links dropped elsewhere still never navigate.

## Non-goals

- **Editing the contract of an open plan.** A contract dialog for an existing plan changes required work under booked leave. It comes with the rule set editor. Issue 0048 keeps its key part and the contract dialog for editing.
- **Editing a rule set**, "Save as rule set" and "Update rules from rule set".
- **The rule sets bundled with restlos offered as templates**, and the HTML self-copy that starts with "From rule set" (version 3).
- **The week start in the UI.** The file has no week start; it is a device setting for the settings package.
- **A contract name field.** The spec's setup doesn't ask for a name. Without one, the title and the file name use "restlos", as the format already defines.
- **Finer work week values than half days** in the setup. They come from files and rule sets, and the engine already handles them.
- **Other countries.** The holiday data has only Germany, so the country choice has one entry, built so that a second country only adds data.

## Anti-goals

- A setup that lets a user create a file the reader refuses. Every built file must read back with no Error and no Warning. The unit tests check this.
- A page that builds the file format itself. The engine builds the file, and the worker opens it. The page stays free of the reader and the writer, which keeps the HTML within its size budget.
- A dialog that can't be finished by keyboard alone, or that loses the user's answers on Back.

## Constraints

Every rule of `AGENTS.md` holds:
- 480 units per day;
- no `Date` in the engine;
- a perf scenario for engine code with input of variable size, in the same commit;
- no baseline written;
- both catalogs, rem sizes, native controls where they exist;
- the Firefox ESR;
- no `{@html}` and no network access;
- size limits on every import.

The plan builds on what `wp-real-files` built:
- one worker per open;
- `app.opening` and `#accept`;
- the token-confirmed save;
- `fileCommands` and its prompt (`next: "open" | "close"`, now also `"new"`);
- `Dialog.svelte`;
- the File menu and the More menu.

## Approaches

1. **The page builds the file text and opens it.** The engine's new builders and `writeFile` would move into the page bundle, the worker would read the text as for any file, and no protocol change would be needed.
   - Rejected: "From rule set" needs the rule set's contract on the page before its setup, which would put the whole reader with the holiday data into the page bundle as well. That breaks the size budget and the rule that the page computes nothing.
2. **The worker builds every new file (chosen).**
   - The engine gets pure builders, and the worker gets three requests: `create` (Empty), `plan` (from the rule set the worker holds) and `next` (Based on the current file).
   - The page sends only the answers, as plain data. It never sees a file model.
   - This costs three protocol messages, and in return the reader stays where it is.
3. **A separate "contract editor" first, and New on top of it.**
   - Rejected for this package: editing an open plan's contract is a different and larger problem (required work changing under booked leave). The setup only creates.

## Calls

### Engine

1. **`src/engine/file/new.ts`** has three pure builders, each returning a `PlanFile` that `writeFile` and `readFile` round-trip without a report entry:
   - `newPlanFile(setup: NewSetup, id: string): PlanFile`;
   - `planFromRuleSet(ruleSet: RuleSetFile, setup: PersonalSetup, id: string): PlanFile`;
   - `nextPlanFile(file: PlanFile, setup: NextSetup, id: string, previous?: OtherPlanImport): PlanFile`.

   The setups are plain data:
   - `NewSetup`: `country`, `state`, the `options` of the chosen local rules, `week` (`Record<Weekday, Units>`, the type of `src/engine/counting/types.ts`), `minUnit` (`Units`, the dialog offers whole and half days), `range`, `allowance` (`Units`) and `eves`.
   - `eves`: `undefined`, or the two labels of the eve rules as `Text`. The UI passes both catalog texts as `{ de, en }`, because the engine knows no catalogs.
   - The builders convert `Units` to the file's weight strings.
   - `PersonalSetup`: `week` (or `undefined` to keep the rule set's week), `range`, `allowance`, and the `state` and `options` when asked.
   - `NextSetup`: `range`, `allowance`, and `previousName`, the source's name as `Text` when the previous plan has no contract name.
   - `previous` is the successful result of `importOtherPlan`: its `plan` and `entries`.
   - The id a builder gives is replaced at the first save, because a plan that was never saved saves as a copy. That is harmless: a new file still gets a new `id`.
2. **The eve rules** are the shape of the example's rules:
   - match `{ type: "fixed", month: 12, day: 24 }`, with day 31 for the second;
   - `requiredAtMost: "1/2"`;
   - `part: "end"`.

   Their ids are `christmas-eve` and `new-years-eve`. They are only offered in Empty, whose contract has no other rules.
3. **The week.**
   - Empty writes one entry, from the first day of the period, with the seven weights.
   - From rule set presets each weekday from the rule set's week entry that applies on the period's first day: the newest entry whose `from` is not after that day, otherwise the first entry.
   - A weekday whose weight is not 0, ½ or 1 shows that weight as a fourth choice, labelled with its value.
   - While no weekday changes, the rule set's week entries are kept as they are. Once one changes, the plan gets one entry from the period's first day with the seven chosen weights, and the rule set's entries are dropped: the user chose their own week.
4. **`nextPlanFile`.**
   - It keeps the contract, the sources, the templates, the theme and `ruleSet` as they are, and sets `plan` to `{ range, allowance, days: [], overrides: [], notes: [] }`.
   - With `previous`, it adds a source of type `otherPlan`. The source has a new id, the previous plan's contract name (or `previousName`), the slot `accent-3`, `visible: true`, and the entries and `plan` of `previous`.
   - The source is left out when the file already has 50 sources, the limit, or when it alone pushes the source days of the new period's computation window over 50,000 (`left: "sourceDays"`), or when `importOtherPlan` refuses the plan, for example for more than 2000 spans. The `next` answer then says which, and the hint line says that the previous file wasn't included and why.
   - When the kept sources alone give more than 50,000 source days in the new window, for example after the user picks a longer period, `nextPlanFile` throws a `RangeError`, as the reader would refuse the file. The worker answers `failed`, and the dialog says the period is too long for this file's calendar sources.
   - The source's name is the previous plan's contract name, else `previousName`, else the previous plan's id: `importOtherPlan` names a plan without a contract name by its id.
5. **Period helpers.**
   - `calendarYear(year)`;
   - `yearAndJanuary(year)` (January to the January after);
   - `shiftedByYear(range)`;
   - `monthsBetween(range)`.

   They live in `src/engine/counting/period.ts` and use integer year-month values, never `Date`. The page may import them, as it imports `days.ts`. `architecture.md` lists them among the page's engine imports.
6. **Perf scenarios:** `new:planFromRuleSetLimits` (a rule set at its limits of rules and sources) and `new:nextLimitsPlan` (a plan at its limits). Each scenario grows with its input. Their baselines are the maintainer's call, so they are added to issue 0066 (perf baselines for the new scenarios).

### Worker

7. **Requests.**
   - `setupData` goes to the fresh worker that the New dialog starts when it opens. That worker answers with what the setup shows: for each country its name key, its states with their name keys, its standard work week, and its local rules. Each local rule comes with its states, its name and explanation keys, and its sources with title and URL. The page imports no holiday data, and Cancel stops the worker.
   - `create { setup: NewSetup }` goes to the same worker, which builds the file, opens it and answers `opened` with an empty list.
   - `plan { setup: PersonalSetup }` goes to the pending worker that read a rule set. That worker now keeps the rule set it read, and answers with `opened` for the new plan.
   - `next { setup: NextSetup, include: boolean }` goes to the worker of the plan on screen. It answers with the new file's `text` and, when `include` was set and the source was left out, the reason: `"sources"` (50 sources), `"sourceDays"` (the source alone pushes the source days over the limit), `"tooLarge"` (the file would pass the size limit only with the source) or `"refused"` (`importOtherPlan` refused the plan). The text is built by `writeFile(nextPlanFile(...))`, with the current leave as `previous` (through `importOtherPlan` on the written current file). The page then opens that text in a fresh worker. That way Cancel at any point leaves the plan on screen untouched.
8. **A rule set's answer.** `OpenedFile` for a rule set gains `ruleSet: RuleSetMeta`: its name, its `country`, its `state` and `options` when it has them, all its week entries (at most 100, because the preset depends on the period the user picks) and its `minUnit`. The local rules of its country come from `setupData`, which the same worker answers. The setup fills its presets from this.
   - A `plan` that fails keeps the rule set and leaves the worker as it was, so the user can correct the setup and create again.
   - A `failed` answer carries a reason the dialog can name: `"sourceDays"` (the period is too long for the file's calendar sources), `"tooLarge"` (the file would pass the size limit) or `"setup"` (an answer the builder refuses).
9. **An unsaved open.** The open request gains `unsaved: boolean`. A session opened from `create`, `plan` or an unsaved `open` counts as changed until its first commit, the way "dropped" does.

### UI

10. **Form controls** in `src/ui/controls/`, each a native element with the shared look of `control.css`:
    - `Select` (`<select>`);
    - `TextField` (`<input type="text">` with `inputmode`), with its label, a hint and an error text through `aria-describedby`;
    - `RadioGroup` (a `fieldset` of native radios).

    Each gets a gallery section, and a row on `controls.md`.
11. **The allowance number** accepts a decimal with a comma or a point, at most two decimal places. It is rounded to the nearest unit, and must lie between 0 and 400 days. A wrong value shows its error below the field, and Create stays possible only once every step is valid.
12. **The default year** is today's year from January to September, and the next year from October on, because planning for next year starts in the autumn.
    - The year field accepts 1583 to 9998, so that "Jahr + Januar" and the shift by one year stay within the reader's years, which end at 9999.
    - Based on the current file shows an error on the period step when the shifted period would end after 9999.
13. **The dialog.**
    - It is a `Dialog` titled "Neue Plandatei" ("New plan file"), with a step line "Schritt 2 von 5" ("Step 2 of 5"). Each step is a `fieldset` with a legend.
    - Next moves the focus to the next step's legend; Back keeps the answers.
    - Escape and Cancel close it without asking, because nothing was created yet.
    - From rule set skips the steps the rule set answers. The step line counts only the steps shown.
14. **Commands.**
    - `fileCommands.newPlan(opener)` runs through `#guarded` with `next: "new"`. The prompt's text gets a third case, and its Save continues to the New dialog.
    - The start screen's buttons become "Neu" ("New", primary), "Datei öffnen" ("Open file") and "Beispiel ansehen" ("View example").
    - The File menu gets "Neu…" ("New…") at its top, and the More menu likewise, before Open.
    - There is no key, because Ctrl+N belongs to the browser.
15. **Never saved.** `app.file` stays `undefined`, and the title and the status line show the Save as suggestion as the name. The status line says "noch nicht gespeichert" ("not saved yet") until the first save.
16. **Local rules.**
    - Each checkbox shows the rule's name, its explanation (`explanationKey`) and a link to each of its sources: the title as text and the URL as the link target, with `rel="noreferrer"`, opening in a new tab. The data doesn't record which source belongs to which state (Corpus Christi lists Saxony's and Thuringia's), so all of them are shown.
    - The legal proofreading of "gilt an meinem Arbeitsort" is a check before the first publication. It goes into issue 0059 (checks before the first publication), which waits for the maintainer, and the plan ships the wording as it is.
17. **Issue 0068.** The window's drop handler leaves a drop that carries no files to the browser when its target is an editable field, and doesn't refuse it. An e2e test drops text into the allowance field.

### Docs

18. **The moves:**
    - "First start", "Work week per country" (the first bullet) and "Region tree and German special cases" go to a new reference page, `docs/dev/en/reference/new-plan.md`.
    - The New row of "File operations" (Empty, From rule set…, Based on the current file) and "New asks Save / Don't save / Cancel" go to `file-operations.md`.
    - The week start bullet stays planned.

    `start-screen.md`, `controls.md` and `glossary.md` gain the new terms: "Zeitraum" / "Period" and "Arbeitsort" / "Place of work". The reasons go into `file-operations-choices.md`.

## Scope per plan

### Plan 1, `new-plan-engine`: the builders and the worker

Calls 1 to 9, and the page imports of call 5.
- **Unit tests:**
  - each builder's file round-trips through `writeFile` and `readFile` with an empty report;
  - the eve rules;
  - From rule set with and without `state`, with an existing `christmas-eve` rule, and with a changed weekday;
  - `nextPlanFile` with and without `previous`, and at 50 sources;
  - the period helpers at the year limits and at 36 months;
  - the session's `create`, `plan` and `next`;
  - the rule set meta;
  - "unsaved" until the first commit.
- **Perf:** the two scenarios. `architecture.md` lists the worker's new imports.

### Plan 2, `new-plan-dialog`: the controls and Empty

Calls 10 to 17 for Empty.
- **Unit tests:** the allowance parser, the default year, the step order, and `shortcut` unchanged.
- **E2e:**
  - New from the start screen to a plan, in Chromium, Firefox and WebKit;
  - the prompt before New;
  - keyboard-only through every step;
  - Back keeps the answers;
  - the error on a wrong allowance;
  - a text drop into the allowance field;
  - axe on each step;
  - the compact toolbar at 375 px;
  - Save as of the new plan.
- **Gallery:** the three controls and two steps.
- **Docs:** the moves of "First start", "Work week per country" and "Region tree"; `new-plan.md`; `start-screen.md`; `controls.md`; the glossary. It ticks the smallest leave unit part of issue 0048.

### Plan 3, `new-plan-bases`: From rule set and Based on the current file

Calls 4, 5, 7, 8 and 13 to 15 for the two bases.
- **E2e:**
  - From rule set with `examples/rules/beispiel-gmbh.regeln.json`, with a rule set without `state`, and from Open of a rule set;
  - Based on the current file with and without the previous file as a source;
  - Cancel at each step leaves the plan on screen.
- **Docs:** the New row of "File operations".

Issue 0030 is closed in the design commit, because its criteria are ticked.

## Issues

- **Issue 0030** is closed as done in the design commit: every criterion is ticked, and its first criterion hands planning with a rule set to New → From rule set.
- **Issue 0048** gets its smallest leave unit criterion ticked by plan 2, as far as New goes. The key and the contract dialog for an open plan stay.
- **Issue 0068** is closed by plan 2.
- **Issue 0059** gets the legal check of "gilt an meinem Arbeitsort" ("applies at my place of work").
- **Issue 0066** gets the two new perf scenarios.

Each plan sets `status: in-progress` and `branch: wp-new-plan` on the issues it works on, and sets `done`, `closed:` and `branch:` in the commit that finishes them.

## What's left to the builder

- The catalog keys and the exact wording, through the UI texts how-to and the glossary. The glossary's terms are Kontingent = Allowance, Arbeitswoche = Work week, Sonderschalter = Local rule and Kleinste Urlaubseinheit = Smallest leave unit.
- The layout of the steps at each width, within `screen-sizes.md`.
- The exact protocol shapes and the client API.
- Whether `Select`, `TextField` and `RadioGroup` share a base for their label, hint and error.

## Builder check

A second agent read the design against the code. Its questions were answered in the calls above:
- the holiday data reaches the setup through `setupData`;
- the 24 and 31 December rules only in Empty;
- From rule set carries the templates and the theme;
- the source name when the previous plan has none;
- the week preset from a rule set;
- the id replaced at the first save.

It also found places where the design contradicted the code, which are fixed in the calls above:
- the 36 months counted inclusively;
- the year field ending at 9998;
- the import refusal of more than 2000 spans;
- the `Units` types;
- every source link of a local rule, not the first;
- the period helpers among the page's imports.

## Plan 1 result: `new-plan-engine`

Merged into `wp-new-plan` as `8f0d763` on 2026-11-21. Every task of the six was reviewed; Tasks 4, 5 and 6 had one fix round each. A final review followed, with one fix wave (`6f93216`). `npm run check` passed with 1890 tests.

Rulings made during the plan, each with what it costs if wrong:

- **`RuleSetMeta.week`** carries all the rule set's week entries (at most 100), not the first and the newest. The preset depends on the period the user picks. Cost: a larger message, bounded by the limit.
- **The builders produce the in-memory model directly.** Its amounts are already `Units`, and `writeFile` formats them. Cost: none.
- **The source-days limit.**
  - When the previous plan alone would push the source days over 50,000, its source is left out (`left: "sourceDays"`).
  - When the kept sources alone are over, the builder throws, because the reader would refuse the file.
  - `planFromRuleSet` checks the same limit.

  Cost: one reason value.
- **The perf scenario `new:nextLimitsPlan`** is kept at a growth of 1.26. A gross step that grows faster than the input still fails the growth check, and the 5 % budget catches small ones once the maintainer writes the baselines (issue 0066, perf baselines for the new scenarios). Cost: a small quadratic constant over the rules could pass until then.
- **A failed `plan` keeps the rule set and the open plan.** `create` can retry after a failure.
- **Every `failed` answer of a builder carries a reason:** `setup`, `sourceDays` or `tooLarge`. Cost: none.
- **A state is required only for a country that has states**, as the reader requires. `NewSetup.state` is optional for that reason. Only Germany exists, so it has no test. Cost: none.
- **`planFromRuleSet` keeps only the local rules switched on.** The holiday engine acts only on `true`, so the plan computes the same. Cost: none.

For plan 2 and plan 3:

- The dialog starts its engine, calls `setupData`, and validates every answer on the page. A `failed` on Create is then an unexpected error, and its reason names it.
- The page may import `calendarYear`, `yearAndJanuary`, `shiftedByYear` and `monthsIn` (`src/engine/counting/period.ts`), and use their `RangeError` for the year field and for a shifted period that would end after 9999.
- Ask for the local rules whenever the rule set has no state. A rule set without a state reads as `options: {}`, because the reader drops every key, so `options === undefined` is not a safe test.
- `previousName` is needed only when `PlanMeta.name` is undefined.
- **Open:** `planFromRuleSet` with a week and an invalid month throws a `RangeError` without a reason, because `firstDay` runs before the period check. The dialog validates the period before it sends, so the page never reaches this. Moving the period check first takes two lines when plan 3 touches `planFromRuleSet`.
- **Open:** `left: "refused"` drops the import's refusal code. Plan 3 decides whether the hint line needs it.

## User flows

The first draft of the flows, drawn to think them through before the dialog was built. The UX review (`2026-11-21-new-plan-ux-review.md`, beside this design) checked them; "UX review result" below records what changed and redraws them. Where they disagree, "UX review result" holds.

### Entry points

```mermaid
flowchart TD
  S[Start screen] -->|Neu| ND[New dialog]
  S -->|Datei öffnen| PK[File picker] --> OD[Open dialog] --> E
  S -->|Beispiel ansehen| E[Editor: the calendar view]
  S -.->|later, with recovery copies| R[Restore page] --> E
  E -->|File menu / More: Neu…| G{Unsaved changes?}
  G -->|no| ND
  G -->|yes| P[Prompt: Cancel / Don't save / Save]
  P -->|Cancel, Escape| E
  P -->|Don't save| ND
  P -->|Save succeeds| ND
  P -->|Save cancelled or fails| E
  ND -->|Create| E2[Editor with the new plan, unsaved]
  ND -->|Cancel, Escape| BACK[Back where New came from: start screen or editor]
```

### The New dialog

```mermaid
flowchart TD
  O[Dialog opens: the worker loads the setup data] --> W{Ways in, plan 3}
  W -->|Leer| A1
  W -->|Aus Regelwerk…| RS[File picker → reading and checking a .regeln.json → list] --> RSP{Plan damit anlegen}
  RSP --> B1
  W -->|Auf Basis der aktuellen Datei, only with a plan open| N1

  subgraph Empty
    A1[1 Language, country, state] --> A2[2 Work week, smallest leave unit] --> A3[3 Period] --> A4[4 Allowance] --> A5[5 Local rules, 24 and 31 Dec at most ½]
    A5 -.->|later, calendar sources package| A6[6 Calendars: add iCal files]
  end
  subgraph FromRuleSet[From rule set]
    B1[Language; state and local rules only if the rule set has none] --> B2[Work week, preset from the rule set] --> B3[Period] --> B4[Allowance]
  end
  subgraph Based[Based on the current file]
    N1[Period, shifted by a year] --> N2[Allowance, empty] --> N3[Include this file as leave from another plan]
  end

  A5 --> C[Create]
  B4 --> C
  N3 --> C
  C -->|ok| ED[Editor: the new plan, unsaved, title • restlos_2027.urlaub.json]
  C -->|failed with a reason| AL[Alert in the dialog; answers kept; Create again]
  AL --> C
```

### Inside a step

```mermaid
flowchart LR
  F[Step with its fields] -->|Next| V{Step valid?}
  V -->|yes| NX[Next step, focus on its legend]
  V -->|no| ER[Errors below the fields, focus on the first one]
  ER --> F
  F -->|Back| PR[Previous step, answers kept]
  F -->|Language switch| F
  F -->|Escape, Cancel| X[Dialog closes, nothing created]
```

### Open questions for the UX review

- **Steps or one page.** The spec lists six steps. With about ten fields in all, one scrolling form with a section per step may be quicker and simpler for keyboard and screen reader users. A wizard focuses the user on one decision at a time.
- **The first save as part of creating.** Issue 0024 (UX proposals for the UI branch), proposal 1: make the first save part of creating a plan. Should Create ask where to save, at least in Chromium? Today the new plan stays unsaved until the user saves it.
- **The local rules step for a state without local rules.** For 13 of 16 states it holds only the 24 and 31 December box. Should that box move into another step, so that the step shows only where it has something to choose?
- **The smallest leave unit.** It sits in the work week step. Is it understood there, or does it belong elsewhere, or behind a hint?
- **The landing.** The user arrives in an empty calendar. What tells them how to book their first day, and that the plan isn't saved yet?

## UX review result

A UX review researched comparable apps and reviewed the flows above. It is kept beside this design as `2026-11-21-new-plan-ux-review.md`. It gives answers to the open questions, 20 ranked problems (P1 to P20), revised flows and a click-through list. Each problem was decided on its merits. This section holds where it disagrees with Goals, calls 10 to 17 or the dialog plan's decisions.

### Decided

- **Three steps for Empty, not five** (2.1, 2.3). The steps are:
  1. "Wo arbeitest du?" ("Where do you work?"): country, state, and that state's local rules below it, with a static line naming how many it has.
  2. "Deine Arbeitszeit" ("Your working time"): the work week, the 24 and 31 December box, and the smallest leave unit.
  3. "Zeitraum und Kontingent" ("Period and allowance"): the period, the allowance, and a summary of the earlier answers.
  - `NEW_STEPS` becomes `"place" | "workingTime" | "periodAndAllowance"`, and `setupOf` names the step that holds the error.
  - *Why:* only the state and the allowance lack a usable default. Five steps put three Next presses through screens that are all defaults.
  - *Cost if wrong:* the step boundaries move. The setup logic stays.
- **The language** (2.6, P9).
  - The language is not a step. The switch sits at the top of step 1, outside the fieldsets, and also on the start screen.
  - The states are sorted per UI language with `localeCompare`, and the chosen value is kept when the language changes.
- **No save at Create, in any browser** (2.2).
  - The landing shows a first-save note instead (P2):
    - It is placed and built like the download note, with `role="note"` and no close button.
    - Its text is "Dieser Plan ist noch nicht gespeichert. Speichere ihn als Datei, damit er nicht verloren geht."
    - Its "Speichern…" ("Save…") button runs Save as inside its click.
    - It goes at the first successful save and doesn't come back.
  - Proposal 1 of issue 0024 (UX proposals for the UI branch) is recorded as changed.
  - *Why:* in the Firefox ESR the save would be an empty download, and in Chromium the picker would have to open before the file exists. Desktop apps ask at the first Save.
- **A plan never saved is called "Neuer Plan" / "New plan"** (P2, P18). This replaces the Save as suggestion of the dialog plan's decisions.
  - The window title is "• Neuer Plan – restlos".
  - The status line says "Noch nicht gespeichert" ("Not saved yet") without a name.
  - The toolbar's heading for a plan without a contract name is "Urlaubsplan" ("Leave plan"), for every plan, not only new ones.
- **The landing's first action** (P3). Until a new plan's first change, the hint line shows a resting text, announced once, in pointer, touch and keyboard variants. The first change replaces it. The same text after "View example" is left for later.
- **The dialog's focus and Enter** (P1, P4, P5).
  - `Dialog` gains an optional `initialFocus`.
  - Each step is a `<form>` whose submit runs Next, or Create on the last step. Its legend holds a heading with `tabindex="-1"`, "Schritt n von 3: question", which takes the focus on open and on every step change.
  - The actions are Cancel · Back · Weiter/Plan anlegen, with the primary last. Back is left out on step 1.
  - While the setup data loads, "Weiter" already shows, disabled, so the action row has its final shape. *Why:* when the step appeared, "Weiter" pushed Cancel sideways, and a click aimed at Cancel at about 300 ms hit "Weiter" or nothing. *Cost if wrong:* one button state.
  - Enter on the focused step heading submits the step, as Enter in a field does. *Why:* the focus sits on the heading after each step change, and a step whose presets fit should cost one key, not a dozen Tab presses to "Weiter". *Cost if wrong:* one target in the form's key handler.
  - After a successful Create the toolbar's heading takes the focus from every entry point, the File and More menus included. *Why:* the new plan replaces the screen, and a closed menu's button is no place to land. *Cost if wrong:* one focus target.
- **The work week** (P6). It is seven `RadioGroup`s, one per weekday, with "frei / halb / ganz" ("free / half / full") written out, laid out as a grid. That is seven Tab stops, not 21. Each row repeats its three labels instead of showing them once as column heads on wide screens: every radio keeps its own visible name at every width, and the layout needs no second form (Task 5's call; cost if wrong: a slightly busier grid on wide screens).
- **The smallest leave unit** (2.4). It is phrased by what each option allows, half days first.
  - The hint names the contract.
  - "You can change it later" is added once the Plan settings dialog exists.
- **The period** (P7).
  - The presets carry their resulting range: "Kalenderjahr – Januar bis Dezember 2027", and "Kalenderjahr mit Januar danach – … so siehst du die Brückentage um Neujahr" ("… so you see the bridge days around New Year").
  - The year is a `Select` from this year −1 to this year +3, and the custom months and years are selects too.
  - From October, the year select's hint names the default.
  - `periodOf`'s `years` error stays as a guard that the dialog never shows.
- **Cancel keeps the answers** (P8). They stay in memory for the page session and are never written to the browser. The next New starts from them on step 1, and they go after a successful Create.
- **A failed `setupData`** (P10) shows an alert with Cancel as the only button. The progress text shows only after 300 ms.
- **Local rules** (P11). The checkbox label is the rule's name only. The explanation is tied to it with `aria-describedby`, and the source links follow as a list outside the label, each marked as a web page in a new tab.
- **Create** (P12).
  - While it runs, the button reads "Wird angelegt …" ("Creating…") and is disabled, and Back is disabled. Cancel stops the worker.
  - An allowance with more than two decimal places gets an error of its own, `allowanceDecimals`, "Gib höchstens zwei Nachkommastellen ein, zum Beispiel 27,5.", and a number below 0 gets the range text. *Why:* "27,555" and "-1" are numbers to the user, so the format text didn't say what was wrong. *Cost if wrong:* one error code and its texts.
  - A failure shows an alert at the top of the last step, with the focus on it, worded as P12 gives.
- **"Don't save" before New** (P13). It discards nothing until Create accepts the new plan. Cancel in New keeps the plan on screen as it was. `file-operations.md` states this, and the recovery package carries it: a "Don't save" is final only when the next plan is accepted.
- **The start screen** (P17).
  - Its buttons are "Neuer Plan" (primary), "Datei öffnen" and "Beispiel ansehen", with a line saying that Open also opens an employer's rule set.
  - The menus say "Neuer Plan…".
  - `controls.md` and `ui-principles.md` change with the primary button.
- **Touch** (P19). On a coarse pointer, radio and checkbox rows are at least 2.5rem high. A focused field scrolls into view. A real phone check is parked with the other human checks.

### For plan 3

- **P14:** a note on the ways-in page when Based on the current file is chosen with unsaved changes.
- **P15:** the allowance hint with last year's numbers, the include box preset by overlap, and the labels "Plan für den nächsten Zeitraum" and "Urlaub aus diesem Plan im neuen Plan zeigen".
- **P16:** "Aus Regelwerk…" closes the New dialog and opens the picker in its click. "Plan damit anlegen" opens New at its first remaining step, with a "Regelwerk: {name}" line. Back returns to the ways-in page. A rule set with an Error offers "Plan ohne diese Teile anlegen".

### For later packages

- **The calendar step** (P20). The maintainer wants New to let the user pick calendar sources. The reviewer warns that a fourth required step makes the shortest path the longest. Both hold if step 3 keeps "Plan anlegen" as the primary and offers "Kalender hinzufügen…" ("Add calendars…") as a secondary that opens an optional calendar step. The landing offers the same from the first-save note or the sources area. The calendar sources package designs this with its own flow diagrams and UX review.
- **Restore page** (P20). New, Open and the example stay reachable below the copies. A copy that was never saved is named "Neuer Plan {period} – {time}".

### Revised flows

```mermaid
flowchart TD
  S["Start screen: language switch · Neuer Plan (primary) · Datei öffnen · Beispiel ansehen"] -->|Neuer Plan| ND[New dialog]
  S -->|Datei öffnen| PK[File picker] --> OD[Open dialog]
  OD -->|plan file| E
  OD -->|"rule set: Plan damit anlegen (plan 3)"| NDR[New dialog at the first rule set step]
  S -->|Beispiel ansehen| E[Editor]
  S -.->|later, with recovery copies| R["Restore page: copies, and below them New · Open · Example"] --> E
  E -->|"File menu / More: Neuer Plan…"| G{Unsaved changes?}
  G -->|no| ND
  G -->|yes| P[Prompt: Cancel / Don't save / Save]
  P -->|Cancel, Escape| E
  P -->|"Don't save: nothing is discarded yet"| ND
  P -->|Save succeeds| ND
  P -->|Save cancelled or fails| E
  ND -->|Plan anlegen| L["Editor: heading 'Urlaubsplan', first-save note with Speichern…, hint line: Klicke auf einen Tag …"]
  ND -->|"Cancel, Escape: answers kept in memory"| BACK["Back where New came from; the plan on screen unchanged"]
  L -->|first save| L2["Note goes; the status line says saved at or downloaded at"]
```

```mermaid
flowchart TD
  O["Dialog opens; focus on the step heading; fields after setupData"] -->|setupData fails| F0["Alert: New couldn't start; Cancel only"]
  O --> W{"Ways in (plan 3)"}
  W -->|Leer| A1
  W -->|"Aus Regelwerk… (closes the dialog, picker in the click)"| RS["Picker → open dialog → list → Plan damit anlegen"]
  RS --> RQ{Rule set has a state?}
  RQ -->|no| A1R[Where do you work]
  RQ -->|yes| A2R
  A1R --> A2R[Your working time, preset from the rule set]
  A2R --> A3R[Period and allowance]
  W -->|"Plan für den nächsten Zeitraum (only with a plan open; save note if unsaved)"| N1["One page: the period shifted, the allowance with last year's numbers, the include box preset by overlap"]
  subgraph Empty
    A1["1 Where do you work: country, state, that state's local rules"] --> A2["2 Your working time: 7 weekday radio groups, 24 and 31 Dec, smallest leave unit"] --> A3["3 Period and allowance, with a summary"]
  end
  A3 -.->|"later: Kalender hinzufügen… (optional step)"| K[Calendars]
  K -.-> C
  A3 --> C[Plan anlegen]
  A3R --> C
  N1 --> C
  C -->|"busy: Wird angelegt …, Back disabled"| C2{Result}
  C2 -->|ok| ED[Landing]
  C2 -->|failed| AL["Alert at the top of the last step, focus on it; answers kept"]
  AL --> C
```

```mermaid
flowchart LR
  F["Step form: heading 'Schritt n von 3: question' has the focus"] -->|"Weiter or Enter (form submit)"| V{Step valid?}
  V -->|yes| NX[Next step, focus on its heading]
  V -->|no| ER["Errors below the fields; focus on the first invalid field"]
  ER --> F
  F -->|Zurück| PR["Previous step, answers kept, focus on its heading"]
  F -->|Escape in an open select| F
  F -->|Escape, Cancel| X["Dialog closes; answers kept for the next New in this page session"]
```

### Click-through

When the dialog and the landing are built, an agent drives them in headless Chromium and Firefox with section 5 of the UX review as its list. It takes screenshots, uses the keyboard alone, and tries 375 px and a coarse pointer. Its findings go into the plan's final fix wave.

## Plan 2 result: `new-plan-dialog`

Merged into `wp-new-plan` as `bc838bb` on 2026-11-22. All nine tasks were reviewed. Task 3 had one follow-up round and Task 6 one fix round.

Before the final review, an agent clicked through the built dialog and the landing in headless Chromium, Firefox and WebKit, at 1280 × 800 and at 375 × 740 with touch. Items 1–38 of the UX review's section 5 passed, with no blockers; it found 4 problems that should be fixed and 9 polish points.

The final review and the click-through went into one fix wave of three commits, `cfad1ce`, `14272e5` and `efec422`, followed by one scoped re-review. Two of its minor points were fixed in `6fc6149`; the third goes to plan 3.

`npm run check` passed with 1959 tests. The full e2e suite passed: Chromium and Firefox 947 tests, WebKit 265.

Rulings made during the plan, each with what it costs if wrong:

- **The start screen's "Neuer Plan" button came in Task 4**, because the e2e specs stub from outside and there is no test hook in the product. Cost: the start screen baselines were rewritten twice.
- **A file dropped on the allowance field is ignored, not opened**, because "Ignored drops" ignores every drop while a modal dialog other than the Open dialog is open. Cost: one e2e expectation and one reference line.
- **`dropForField` reads the drop target structurally.** Cost: a field type left out.
- **Issue 0048 (finer leave steps and the smallest leave unit):** its criterion for the contract dialog is ticked for New, and the Plan settings dialog will offer the unit for an open plan. Cost: the box reopens.
- **While the setup data loads, "Weiter" already shows, disabled**, so Cancel doesn't move sideways. Cost: one button state.
- **After a successful Create, the toolbar's heading takes the focus** from every entry point. Cost: one focus target.
- **A worker death while the dialog is ready sets no Create failure;** the next Create starts a fresh engine. Cost: a silent restart instead of an alert.
- **Enter on the focused step heading submits the step.** Cost: a screen reader user's Enter on the heading moves on.
- **The keyboard resting text says how to reach the calendar** ("Mit Tab kommst du in den Kalender. …"). Cost: one catalog text.
- **"-1" gives the range error, and a third decimal place gets an error of its own** (`allowanceDecimals`). Cost: one error code.
- **Parked:**
  - issue 0071: a click on a day without work gives no feedback, which is the calendar's hint line, not New;
  - issue 0072: the first-save note has no gallery section.

  Cost: a new user's first click on 1 January stays silent until issue 0071 is done.
- **Left as they are:**
  - at 375 px the primary action wraps alone onto a second line;
  - "Neuer Plan…" has no menu icon, because the icon set holds no fitting one;
  - the toolbar's "Speichern" for a never-saved plan has no ellipsis.

Opened during the plan:
- issue 0069 (local rule sources per state);
- issue 0070 (recovery copies and restore), which carries the rule that "Don't save" before New discards nothing until Create;
- issues 0071 and 0072.

Closed:
- issue 0057 (UI texts differ from the glossary terms);
- issue 0066 (perf baselines for the new scenarios);
- issue 0068 (text drops into text fields).

For plan 3:

- `NewDialog.svelte` sets `landing` on a successful Create but resets it only on Cancel and on a failed Create. Reset it when the dialog opens.
- `docs/SPEC.md`, "First start", still has the sentence with "steps 2 and 6 are skipped". Plan 3 moves it with New from a rule set.
- `start.openHint` says that Open also opens an employer's rule set. Plan 3 makes that true with "Plan damit anlegen".

## Plan 3 flow: the ways in, From rule set, and the next period

P14–P16 and "Revised flows" above give the outline. This section draws the details plan 3 builds. A UX review of the first draft (`2026-11-22-new-plan-bases-ux-review.md`, beside this design, problems Q1–Q19) changed it. Every fix was taken except Q11, which this section rules on. Every call here can be undone. Where this section and "UX review result" disagree, this section holds.

### The ways-in page

- **When it shows:** New always opens on a page of its own, before any step. That is from every entry point, after the prompt, and also with kept answers.
  - **The worker:** `setupData` still starts when the dialog opens. The page needs nothing from it, so it shows at once.
  - **A failed `setupData`** changes nothing on this page. Choosing Empty then shows the failure alert on the step page, with Zurück and Cancel (Q7).
- **The heading:** "Wie willst du anfangen?" ("How do you want to start?"), without a step line.
  - It takes the focus on open. On every return to the page, the focus goes to the button of the way the user left (Q17).
  - The language switch sits above it, and stays on Empty's step 1.
- **The ways** are buttons. Each one acts at once and has a hint under its label.
  1. **"Plan für den nächsten Zeitraum"** ("Plan for the next period") shows only while a plan other than the example is open (Q16). It comes first then, because it is a returning user's likely way (Q13). Its hint: "Übernimmt Arbeitswoche, Tagesregeln und Kalenderquellen aus „{name}“. Zeitraum und Kontingent gibst du neu an; die verplanten Tage bleiben im alten Plan." ("Keeps the work week, day rules and calendar sources of "{name}". You enter the period and allowance anew; the planned days stay in the old plan.") (Q12). {name} is the plan's contract name in the UI language, else its file name without `.revN` and the extension, else "Neuer Plan" ("New plan").
  2. **"Leerer Plan"** ("Empty plan"). Its hint: "Du gibst Arbeitsort, Arbeitszeit, Zeitraum und Kontingent selbst an." ("You enter your place of work, working time, period and allowance."). While Empty's answers are kept, the hint is "Deine Angaben vom letzten Mal sind noch da." ("Your answers from last time are still there.") (Q5).
  3. **"Aus Regelwerk…"** ("From rule set…"). Its hint: "Hat dein Arbeitgeber ein Regelwerk (.regeln.json), übernimmt der Plan dessen Regeln." ("If your employer has a rule set (.regeln.json), the plan takes its rules."). After Back from a rule set's first step, the hint is "Wähle das Regelwerk noch einmal, um damit weiterzumachen." ("Choose the rule set again to go on with it.") until the dialog closes (Q19).
- **The actions:** Cancel only.
- **Unsaved changes (P14, Q6).**
  - **When:** the plan on screen still has unsaved changes. That happens only after "Don't save", which discards nothing until Create.
  - **The note:** it sits above way 1: "Dieser Plan hat ungespeicherte Änderungen. Speichere ihn zuerst, wenn du sie behalten willst; der neue Plan ersetzt ihn auf dem Bildschirm." ("This plan has unsaved changes. Save it first if you want to keep them; the new plan replaces it on screen.") It holds for every way, which the first wording did not. Its "Speichern" button runs Save inside its click.
  - **A save that succeeds:** the note goes, and the focus moves to way 1. A polite live region in the dialog says "Gespeichert." ("Saved.").
  - **A save that is cancelled:** the note and the focus stay.
  - **A save that fails:** its message shows inside the note as `role="alert"`, and the button stays.
- **Why buttons:** "Aus Regelwerk…" must open the picker inside its click, which the Firefox ESR needs. One press per way is also the shortest path.

### Empty

- **Zurück on step 1:** step 1 gets "Zurück" ("Back") to the ways-in page, and Empty's answers stay kept (Q5).
- **Kept answers:** they now start on the ways-in page, not on step 1.
- **The rest** of Empty is as built.

### From rule set

```mermaid
flowchart TD
  W["Ways-in page"] -->|"Aus Regelwerk…: the dialog closes, the picker opens in the click"| PK[File picker]
  PK -->|cancelled| W
  PK -->|a file| OD["Open dialog: reading, checking, list"]
  OD -->|"a plan file"| PF["'Diese Datei ist eine Plandatei, kein Regelwerk.' Zurück · Andere Datei wählen… (focus)"]
  PF -->|"Zurück, Escape"| W
  PF -->|"Andere Datei wählen… (picker in the click)"| PK
  OD -->|refused| RF["Refusal; OK returns to the ways-in page"]
  OD -->|"rule set without an Error: focus on Plan damit anlegen"| L["New dialog, loading; described by 'Regelwerk: {name}'"]
  OD -->|"rule set with an Error: focus on Cancel; Plan ohne diese Teile anlegen"| L
  OD -->|"Cancel, Escape"| W
  L --> Q{Rule set has a state?}
  Q -->|no| P1["Schritt 1 von 3: Wo arbeitest du? Country as text"]
  Q -->|yes| P2
  P1 --> P2["Deine Arbeitszeit: week preset; a line on later week entries; the unit as a line"]
  P2 --> P3["Zeitraum und Kontingent; the summary with every row, fixed ones marked 'aus dem Regelwerk'"]
  P3 -->|Plan anlegen| C["planFromRuleSet → landing as for Empty"]
  P1 -->|"Zurück on the first rule set step"| W2["Ways-in page, focus on Aus Regelwerk…; the rule set's worker stops"]
  P2 -->|"Zurück on the first rule set step"| W2
```

- **"Aus Regelwerk…"** ends the New run as Cancel does: Empty's answers stay kept, the worker stops and the dialog closes. Then it opens the picker inside its click.
  - **A cancelled picker** reopens New on the ways-in page, without the prompt, which was answered already. The picker counts as cancelled when `showPicker` resolves `undefined`, or when the file input fires `cancel`.
- **The open dialog** runs as today: reading, checking and the list.
  - **Within a New run,** Cancel, Escape and the refusal's OK return to the ways-in page.
  - **A plan file within a New run never opens (Q1).** The dialog says "Diese Datei ist eine Plandatei, kein Regelwerk. Um sie zu öffnen, wähle „Datei öffnen“." ("This file is a plan file, not a rule set. To open it, choose "Open file".") On the main screen, whose button is "Öffnen" ("Open"), the text names that button instead.
    - Its buttons are "Zurück" ("Back") and "Andere Datei wählen…" ("Choose another file…"), which is primary, has the focus and opens the picker inside its click.
    - Escape works as Zurück.
    - The worker that read the file stops, and the plan on screen stays.
- **The rule set's notice (Q8):** "Diese Datei ist ein Regelwerk. Du kannst damit einen Plan anlegen. Regelwerke bearbeiten kann restlos noch nicht." ("This file is a rule set. You can create a plan from it. restlos can't edit rule sets yet.")
  - **The buttons:** Cancel and "Plan damit anlegen" ("Create a plan from it", primary), which has the focus.
  - **With an Error:** the notice starts with "Die Teile mit einem Fehler werden nicht übernommen." ("The parts with an Error aren't taken over."). The primary is "Plan ohne diese Teile anlegen" ("Create a plan without these parts"), and Cancel has the focus, as for a plan file with an Error.
  - **Plain Open** of a rule set offers the same notice and buttons. There, Cancel closes the dialog and the screen before stays.
- **"Plan damit anlegen":**
  - **The worker:** it opens the New dialog on the rule set's worker, which keeps the rule set and answers `setupData`. The dialog first shows its loading state.
  - **The source line:** "Regelwerk: {name}" ("Rule set: {name}") sits above the steps and is in the dialog's `aria-describedby` (Q9).
  - **The step line** counts only the steps shown, for example "Schritt 1 von 2" when the rule set has a state. The total is fixed from the first step on.
- **"Wo arbeitest du?"** shows only when the rule set has no state.
  - The country is fixed and shows as text: "Land: Deutschland" ("Country: Germany").
  - The state and its local rules are asked as in Empty.
- **"Deine Arbeitszeit":**
  - **The week preset:** each weekday is preset from the rule set's week entry on the first day of the default period. A weight other than 0, ½ or 1 is a fourth choice, labelled with its value.
  - **No change:** while no weekday changes, `PersonalSetup.week` stays `undefined`, and the plan keeps all the rule set's week entries.
  - **A later week entry (Q4):** when the rule set has a week entry that starts after the preset's day and no later than the default period's last day, a line above the week says "Das Regelwerk ändert die Arbeitswoche am {date}. Änderst du hier einen Tag, gilt deine Woche für den ganzen Zeitraum." ("The rule set changes the work week on {date}. If you change a day here, your week applies to the whole period.")
  - **No eve box:** the rule set brings its own rules.
  - **The smallest leave unit** is not asked. A line shows it, with "(aus dem Regelwerk)" ("(from the rule set)") (Q15):
    - 480: "Ganze Tage" ("Whole days");
    - 240: "Halbe Tage" ("Half days");
    - any other unit: "{fraction} Tag" ("{fraction} day"), with the fraction written as the day detail writes it.
- **"Zeitraum und Kontingent"** is as in Empty. The summary starts with the rule set's name and lists every row Empty lists. The rows the rule set fixed carry "(aus dem Regelwerk)" (Q10). Once a weekday has changed, the work week row adds "(eigene Woche, ersetzt die des Regelwerks)" ("(own week, replaces the rule set's)") (Q4).
- **Back on the first rule set step** returns to the ways-in page, with the focus on "Aus Regelwerk…". The rule set's worker stops, and a fresh worker starts for Empty's `setupData`.
- **Cancel** closes the dialog. The rule set's answers are not kept, because they belong to a file that is closed now. Empty's answers stay kept.
- **Create** sends `plan { setup: PersonalSetup }`, with success and failure as for Empty. A failure keeps the rule set, so a second Create can go out.

### The next period

```mermaid
flowchart TD
  W[Ways-in page] -->|"Plan für den nächsten Zeitraum"| N["One page: period shifted; allowance empty, its hint with the plan's numbers; include box by overlap"]
  N -->|"Zurück: answers kept while the dialog is open"| W
  N -->|"Cancel, Escape"| X["Closed; the plan on screen unchanged"]
  N -->|Plan anlegen| B["busy: next on the plan's worker"]
  B -->|"nothing left out"| O["the text opens in a fresh worker as unsaved"] --> L["Landing as for Empty"]
  B -->|"leave left out"| LW["Warning alert on the page, focus on it; primary 'Ohne diesen Urlaub anlegen'"]
  LW -->|"Ohne diesen Urlaub anlegen"| O
  LW -->|"a change to the period or the box drops the held text"| N
  B -->|failed| AL["Alert at the top of the page, focus on it; answers kept"]
  B -->|"Cancel while busy"| X
```

- **One page,** a form whose legend holds the focused heading "Plan für den nächsten Zeitraum", without a step line. The actions are Cancel · Zurück · "Plan anlegen".
- **Kept answers:** the page's answers stay while the dialog is open, so Zurück and the way back keep them (Q18). Cancel drops them, because they belong to the plan on screen.
- **The period:**
  - It uses the period controls of Empty's step 3, preset to the plan's period shifted by a year:
    - a calendar year goes to the next calendar year;
    - a year with January goes to the next one;
    - anything else goes to the custom months a year later.
  - When the shift would end after 9999, the error shows under the period, and the controls start at the plan's own period.
- **The allowance** starts empty. Its hint (Q3) uses the allowance panel's numbers for the plan on screen, formatted as the panel formats them, with ICU `plural` for the days:
  - **Nothing overdrawn:** "Im Plan {period} hattest du {allowance} Tage, davon sind {remaining} übrig. Gib dein Kontingent für den neuen Zeitraum ein: deinen Jahresurlaub, plus Resturlaub, wenn er übertragen wird." ("In the plan {period} you had {allowance} days, {remaining} of them left. Enter your allowance for the new period: your yearly leave, plus remaining leave if it carries over.") "übrig" is the allowance panel's word, and "Resturlaub" the word of Empty's hint.
  - **Overdrawn:** "Im Plan {period} hattest du {allowance} Tage und hast {over} Tage mehr verplant. Gib dein Kontingent für den neuen Zeitraum ein." ("In the plan {period} you had {allowance} days and planned {over} days more. Enter your allowance for the new period.")
- **The include box:**
  - **Label:** "Urlaub aus diesem Plan im neuen Plan zeigen" ("Show this plan's leave in the new plan").
  - **Checked or not:** checked when the two periods share a month. Without a shared month it is unchecked and disabled, because a source without days in the new period only counts against the limit of calendar sources. It follows the period until the user changes the box.
  - **Its hint with an overlap:** "So siehst du im neuen Plan die Tage, die dieser Plan schon verbucht, zum Beispiel im Januar." ("So the new plan shows the days this plan already books, for example in January.").
  - **Its hint without one (Q14):** "Die Zeiträume überschneiden sich nicht, der neue Plan zeigt damit keine Tage." ("The periods don't overlap; the new plan shows no days from it.")
- **Create:**
  - **The request:** it sends `next { setup, include }` to the worker of the plan on screen. Without `left`, the answer's text opens in a fresh worker with `unsaved: true`, and the plan is accepted as for Empty.
  - **A left-out leave (Q2):** the text is held, not opened. A warning alert above the actions takes the focus. It has the note style with the warning icon, not the red of an error, because the plan can still be created; and the primary becomes "Ohne diesen Urlaub anlegen" ("Create without this leave"), which opens the held text. Any change on the page (the period, the allowance or the include box) drops the held text, and the primary is "Plan anlegen" again, because the held file was built from the answers as they were. The landing then shows the normal resting text. The texts, with {name} as in way 1's hint:
    - `sources`: "Der Urlaub aus „{name}“ kann nicht gezeigt werden: Der Plan hat schon 50 Kalenderquellen." ("The leave from "{name}" can't be shown: the plan already has 50 calendar sources.")
    - `sourceDays`: "Der Urlaub aus „{name}“ kann nicht gezeigt werden: Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen. Mit einem kürzeren Zeitraum geht es." ("The leave from "{name}" can't be shown: for this period the calendar sources would hold too many days. A shorter period works.")
    - `tooLarge`: "Der Urlaub aus „{name}“ kann nicht gezeigt werden: Die Datei würde damit zu groß." ("The leave from "{name}" can't be shown: the file would get too large.")
    - `refused`: "Der Urlaub aus „{name}“ kann nicht gezeigt werden: restlos kann diesen Plan nicht als Kalenderquelle lesen." ("The leave from "{name}" can't be shown: restlos can't read this plan as a calendar source.") The import's refusal code is not shown.
  - **A failure** of `next` or of the open shows the Create alert. For the reason `sourceDays` it reads "Der Zeitraum ist zu lang für die Kalenderquellen dieses Plans. Wähle einen kürzeren Zeitraum." ("The period is too long for this plan's calendar sources. Choose a shorter period.").
  - **Cancel while `next` runs** drops its answer.
    - **Ruling on Q11:** the `next` request stays on the plan's worker. Splitting it into a fresh worker would need a new request type for a rare case: only a plan near its limits makes `next` slow.
    - **Cost if wrong:** after such a Cancel, the plan on screen answers late once, for the duration of one `next`.
    - Cancel while the text opens stops the fresh worker.
- **The source's name:** "Urlaub {period}" ("Leave {period}"), with the previous plan's period as the app writes a period. The new plan keeps the contract name, so a source named after the contract would read like the new plan itself. The page always passes the name as `previousName`, and `nextPlanFile` prefers it over the contract name.

### Engine

`planFromRuleSet` checks the period before it reads the week, so an invalid period fails with the reason `setup`, not with a bare `RangeError`.

## Plan 3 result: `new-plan-bases`

Merged into `wp-new-plan` as `d74e8d3` on 2026-11-22. All seven tasks were reviewed. Task 2 (the shared failure field) and Task 6 (the held file after an allowance change) had one fix round each.

The full e2e run of Task 7 found a regression from Task 3: a second polite live region behind the closed dialog. Task 7 fixed it.

A click-through in headless Chromium and Firefox drove the three ways at 1280 px, at 375 px with touch, and by keyboard. It found no blockers, 3 should-fix findings and 7 polish points. The final review and the click-through went into one fix wave (`ad5adab`, `12f0eff`, `6078858`), followed by a scoped re-review. The full e2e suite passed: Chromium and Firefox 1037 tests, WebKit 306.

Rulings made during the plan, each with what it costs if wrong:

- **Q11 (Cancel while `next` runs) declined.** `next` stays on the plan's worker, so after a Cancel during `next` the plan on screen answers late once. Cost: that one late answer.
- **The next period's failure has a field of its own (`nextFailed`)**, so a failed `setupData` never shows as a next-period Create failure. Cost: none.
- **Any change on the next-period page drops the held file**, the allowance included. Cost: one more Create press after an edit.
- **After an `EngineError`, the rule set's worker is kept and a second Create goes out.** A worker death, or a failure in the page itself, gives the failed stage with Back. Cost: none; this keeps the design's promise.
- **The plan-file page names the button of the screen it is on:** „Datei öffnen“ on the start screen, „Öffnen“ on the main screen. Cost: one catalog `select`.
- **The source of the previous period's leave is named "Urlaub {period}".** `nextPlanFile` prefers `previousName` over the contract name, because a source named after the contract read like the new plan. Cost: one engine priority.
- **The unsaved note says what holds for every way.** Cost: one text.
- **The include box is disabled while the periods share no month**, because an empty source would only count against the limit. Cost: one control state.
- **The left-out warning has the note style, not the error red.** Cost: none.
- **A plan that ends in December 9998 can't shift by a year**, because the year field ends at 9998. Cost: an error text that reads oddly while 9998 is selected.
- **The rule set's summary has no 24/31 December row**, because the page doesn't know the rule set's day rules. Cost: none.
- **Left as they are:**
  - at 375 px the primary action wraps alone, because visual order equals tab order;
  - two different odd weekday weights may leave "ganz" a pixel or two off.

For the package review:

- The steps' Enter submit has no `app.saving` guard (`NewDialog.svelte`), so a press during a save can come to nothing.
- The English allowance hint of Empty says "remaining days", against the glossary's "Remaining leave".

## Hand-off

**Base:** `wp-real-files` at `2b66701`, which still waits for the maintainer's merge. After that merge, `wp-new-plan` is rebased with `git rebase --rebase-merges --update-refs --onto main 2b66701 wp-new-plan`.

**Head:** the commit that adds this section, on top of `87b3a96`. The package was reviewed as a whole against its base, and the findings were fixed in `56bc1f8` and `87b3a96`. `npm run check` passed with 2006 unit tests. `npm run test:e2e` passed in Chromium and Firefox with 1037 tests, and in WebKit with 306.

### What the package changes

- **New, everywhere it belongs.** "Neuer Plan" is the start screen's primary button, and "Neuer Plan…" is the first entry of the File menu and of the More menu. With unsaved changes, the prompt comes first, and its "Don't save" discards nothing until Create accepts the new plan.
- **The New dialog** opens on a page with the ways in:
  - **Plan für den nächsten Zeitraum:** one page that builds next period's plan from the plan on screen. It can show this plan's leave in the new plan as a source named "Urlaub {period}".
  - **Leerer Plan:** three steps:
    1. place of work and local rules;
    2. working time;
    3. period and allowance, with a summary.
  - **Aus Regelwerk…:** an employer's rule set, through the picker and the open dialog, with only the personal steps left to answer.

  A plan file picked within a New run never opens.
- **A new plan stays unsaved until its first save.** Its title is "• Neuer Plan – restlos", the status line says "Noch nicht gespeichert", and a first-save note offers "Speichern…". The hint line shows a first-use text in pointer, touch and keyboard variants.
- **The app's first form controls:** `Select`, `TextField` and `RadioGroup`, with a gallery section. A text drop on a field is left to the browser.
- **The engine** gains three builders (`newPlanFile`, `planFromRuleSet`, `nextPlanFile`) with the worker requests `setupData`, `create`, `plan` and `next`, and two perf scenarios.
- **Docs:**
  - a new reference page, `new-plan.md`;
  - the New, Within a New run and Rule sets parts of `file-operations.md`;
  - the glossary rows Zeitraum, Arbeitsort and Resturlaub, and the short-label rule;
  - the reasons in `file-operations-choices.md`;
  - the spec's First start, Work week per country, Region tree and New parts moved out of the spec.

### The calls

Each plan's result above lists its rulings with what they cost if wrong: Plan 1 result, Plan 2 result and Plan 3 result. "UX review result" and "Plan 3 flow" record the design calls that two UX reviews and two click-throughs settled.

### Issues

- **Waiting for the maintainer:**
  - 0059 (checks before the first publication), which includes the legal proofreading of "gilt an meinem Arbeitsort";
  - 0067 (manual checks of opening and saving files), whose checks (k)–(q) are new from this package. (k), (m), (n) and (p) are recommended before the merge.
- **Chosen for the tooling package:** 0019 (sensitivity of the growth check: both checks) and 0060 (logo and icon: the files kept in the checkout are committed with the generator fixes), with the dated CI work.
- **Opened:**
  - 0069 (local rule sources per state);
  - 0070 (recovery copies and restore), which carries the "Don't save" rule;
  - 0071 (a click on a day without work gives no feedback);
  - 0072 (the first-save note has no gallery section).
- **Closed:**
  - 0030 (open real files in the UI);
  - 0038 (keep what matters from the AI design documents);
  - 0057 (UI texts differ from the glossary terms);
  - 0066 (perf baselines for the new scenarios);
  - 0068 (text drops into text fields).
- **Reopened as open:** 0048 (finer leave steps and the smallest leave unit). New offers the unit, and the Plan settings dialog is to come.

### Next

The next package builds on this one. It covers the calendar sources and iCal, New's optional calendar step and the Plan settings dialog on the main screen, which is the plan editor.
