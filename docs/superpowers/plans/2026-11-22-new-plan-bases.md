<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# New plan: the ways in, From rule set and the next period Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** New offers three ways in: an empty plan, a plan from an employer's rule set, and the plan for the next period made from the plan on screen.

**Architecture:**
- **The ways-in page.** The New dialog opens on a page of its own, before any step.
- **The setup logic.** The logic for the two bases is pure page code in a new `src/ui/files/new-bases.ts`, beside `new-setup.ts`.
- **The app** (`app.svelte.ts`) gains:
  - the dialog's mode;
  - the New run across the picker and the open dialog;
  - the rule set's setup on its own worker;
  - `next` on the plan's worker, with a held text.
- **The dialog.** `NewDialog.svelte` switches between the ways-in page, Empty's steps, the rule set's steps and the next-period page.
- **The open dialog** offers "Plan damit anlegen" for a rule set, and refuses a plan file within a New run.

**Tech Stack:** TypeScript, Svelte 5, Vitest, Playwright, axe, ICU MessageFormat catalogs.

**Spec:** `docs/superpowers/specs/2026-11-21-new-plan-design.md`. The relevant parts are:
- Goals 4 and 5, and calls 3, 4, 7, 8 and 13 to 15;
- "Plan 3";
- "Plan 1 result", with "For plan 2 and plan 3";
- "UX review result" (P14–P16);
- "Plan 3 flow", which holds where it differs from the earlier sections.

Executors read the parts they build.

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `new-plan-bases`, made from `wp-new-plan`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, no `node scripts/…` calls.
  - Never `git stash`, `git reset` or `git checkout -- <file>`.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs>`. Every wait for a browser event (a dialog, a download, a file chooser) starts before the action that triggers it. A test waits for the step's fields before it clicks Cancel or Back. Only Task 7 runs the full `npm run test:e2e`.
  - Run the full check as `nice -n 19 npm run check`. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - Commit on the branch only, never on `main`. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then run, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`.
- **Engine:**
  - In `src/engine/`, only `planFromRuleSet` in `src/engine/file/new.ts` changes (Task 1).
  - The page imports from the engine only what `docs/dev/en/reference/architecture.md` lists. Add a line there when the page needs a value it doesn't list yet.
  - The page computes nothing about the plan itself. The worker builds and checks the file. Comparing two periods' months is not plan computation.
- **Security:**
  - No `{@html}` with data. Every text from the holiday data or a file is shown as text, the rule set's name too.
- **i18n:**
  - Every user-visible text goes through `src/ui/i18n/de.json` and `en.json`, both in the same commit, written in ICU MessageFormat, with `plural` for counts. No sentence concatenation, and no `#`.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary: Regelwerk = Rule set, Kalenderquelle = Calendar source, Tagesregel = Day rule, Kontingent = Allowance, Arbeitswoche = Work week, Kleinste Urlaubseinheit = Smallest leave unit. German uses informal "du".
  - Take the exact texts from "Plan 3 flow" in the design.
- **Sizes:**
  - rem for font sizes, spacing, anything that holds text, and breakpoints. px only for borders, outlines, shadows and marks up to 16 px.
  - Styles go in `@layer components { … }`, with logical properties.
- **Browsers:** everything works in the current Firefox ESR (`firefox153`), using native form elements only. The picker opens inside the click that asks for it.
- **Accessibility:**
  - Every field has a visible label. Hints and errors are tied to their field with `aria-describedby`, and an invalid field gets `aria-invalid="true"`.
  - Each page and step is a `form` whose `fieldset` legend holds the focused heading.
  - Everything works by keyboard alone, and axe finds no violation.
- **Svelte:** for every new or changed component:
  - Look up the Svelte 5 docs with the Svelte MCP server.
  - Run its `svelte-autofixer` on the whole file until it reports no issue.
  - `npm run typecheck` is the authority, because the editor's diagnostics are often stale.
- **Screenshots:**
  - New ones only with `--update-snapshots=missing`.
  - Rewrite an existing baseline only when this task's change alters its pixels. Read each changed PNG before committing it, and name every rewritten baseline in the report.
- **REUSE:** every new file gets the SPDX header of its kind.
- **Docs rule:**
  - A feature commit updates the reference pages its task names: `new-plan.md`, `file-operations.md` and `controls.md`.
  - Moving built spec text follows `docs/dev/en/howto/docs.md` in two commits:
    - Commit A moves the text unchanged. It updates the section's status line and the section's row in `issues/0055-move-the-spec-into-the-docs.md`.
    - Commit B rewrites it in the reference style.
  - Nothing outside `issues/` cites `docs/SPEC.md`.
  - Normative statements go to reference pages, and reasons to `docs/dev/en/explanation/file-operations-choices.md`.
- **Repository text stands on its own.** No pointers to chats, reviews, `docs/superpowers/` or "Review Focus" items. An issue number always gets a short description next to it.

## Decisions this plan makes

Each one can be undone and keeps to the design.

- **The dialog's mode** is one value in the app, `app.newMode`, with these values:
  - `undefined` on the ways-in page;
  - `{ kind: "empty" }`;
  - `{ kind: "ruleSet"; meta: RuleSetMeta; name: string; steps: readonly NewStep[] }`;
  - `{ kind: "next" }`.

  The dialog renders from it. The New run across the picker and the open dialog is `app.newRun: { back: NewWay } | undefined`, the way to give the focus back to on the return.
- **The bases' logic lives in `new-bases.ts`,** so that `new-setup.ts` stays Empty's. `setupOf`'s checks are reused, not copied: `personalSetupOf` calls the same period and allowance checks.
- **The rule set's steps reuse Empty's step components** with a `ruleSet` prop, not copies.
- **The next-period page** is one component, `new/NextPage.svelte`. It reuses `PeriodStep`'s period part, which this plan splits out as `new/PeriodFields.svelte`, and `TextField`.

## Review Focus

- **A plan file picked from "Aus Regelwerk…" with unsaved changes on screen.** It must never open, and the plan with its changes stays (Task 4).
- **Cancel or Escape at every point** leaves the plan on screen with its title, its status line and Undo unchanged: the picker, the open dialog, each step, while busy, and while a held text waits (Tasks 4 to 6).
- **The language switch on the ways-in page,** then the rule set's steps: every text changes, the rule set's name shows in the new language, and the step line keeps its total (Task 5).
- **A rule set with a ¼ unit, a weekday weight of ¾ and a second week entry inside the period:** the unit line, the fourth choice and the later-entry line show, and an unchanged week keeps both entries (Task 5).
- **The next period of a plan never saved and without a contract name, and of a plan ending in 9998:** the name "Neuer Plan" in the hint and the source, and the period error for a shift past 9999 (Task 6).

---

### Task 1: The bases' setup logic and the engine's period check

**Files:**
- Create: `src/ui/files/new-bases.ts`, `tests/ui/files/new-bases.test.ts`
- Modify: `src/engine/file/new.ts` (`planFromRuleSet`), `tests/engine/file/new.test.ts`

**Interfaces:**
- **Consumes:**
  - from `new-setup.ts`: `NewAnswers`, `NewStep`, `NEW_STEPS`, `PeriodChoice`, `periodOf`, `parseAllowance`, `setupYear`, `answersFor`;
  - from `protocol.ts`: `RuleSetMeta`, `CountryMeta`;
  - from `src/engine/file/new.ts`: `PersonalSetup`, `NextSetup`;
  - from `counting/period.ts`: `shiftedByYear`, `calendarYear`, `yearAndJanuary`.
- **Produces:**
  - `ruleSetSteps(meta: RuleSetMeta): readonly NewStep[]`: without `meta.state`, `NEW_STEPS`; with it, `["workingTime", "periodAndAllowance"]`.
  - `weekOn(entries: RuleSetMeta["week"], day: number): Record<Weekday, Units>`: the newest entry whose `from` is not after `day`, else the first entry.
  - `laterWeekChange(entries: RuleSetMeta["week"], range: PlanPeriod): number | undefined`: the day number of the first entry that starts after the range's first day and no later than its last day.
  - `ruleSetAnswers(meta: RuleSetMeta, country: CountryMeta, today: YearMonth): NewAnswers`:
    - `answersFor(country, today)`, with the state, options and `minUnit` of `meta`;
    - the week is `weekOn` at the default period's first day;
    - `eves` is false.
  - `personalSetupOf(answers: NewAnswers, meta: RuleSetMeta, country: CountryMeta, preset: Record<Weekday, Units>)`. It returns `{ ok: true; setup: PersonalSetup }` or `{ ok: false; step: NewStep; error: string }`, with the same error codes as `setupOf`.
    - `week` is `undefined` while `answers.week` equals `preset`.
    - `state` and `options` are set only when `meta.state` is undefined.
  - `NextAnswers = { period: PeriodChoice; allowance: string; include: boolean; includeTouched: boolean }`.
  - `nextChoice(range: PlanPeriod): PeriodChoice | undefined`: the shifted choice, or `undefined` when the shift ends after 9999.
  - `periodsOverlap(a: PlanPeriod, b: PlanPeriod): boolean`.
  - `nextAnswers(range: PlanPeriod): NextAnswers`: the shifted choice (or the plan's own period), an empty allowance, and `include` by overlap.
  - `nextSetupOf(answers: NextAnswers, previousName: Text | undefined)`. It returns `{ ok: true; setup: NextSetup; include: boolean }` or `{ ok: false; error: string }`.
  - `planName(name: Text | undefined, fileName: string | undefined, locale: "de" | "en", fallback: string): string`: the contract name in the locale, else the file name without `.revN` and the extension, else `fallback`.

- [x] **Step 1: Write the failing tests** in `tests/ui/files/new-bases.test.ts`:
  - `ruleSetSteps` gives two steps for `examples/rules/beispiel-gmbh.regeln.json`'s meta (state BY), and three without a state.
  - `weekOn`: with entries from 2026-01-01 and 2027-07-01, the 2027-03-01 lookup gives the first entry's week and 2027-08-01 the second's. A day before every entry gives the first entry's week.
  - `laterWeekChange` is the day of 2027-07-01 for the 2027 calendar year, and `undefined` for 2026.
  - `personalSetupOf`:
    - an unchanged week gives `week: undefined`;
    - a changed Wednesday gives the seven weights;
    - with a state in the meta, `state` and `options` stay out;
    - without one, a missing state gives `noState` on `place`;
    - the allowance "27,555" gives the same error as `setupOf` does.
  - `nextChoice`:
    - calendar year 2026 → calendar year 2027;
    - year and January 2026 → 2027;
    - April 2026 to March 2027 → April 2027 to March 2028 (custom);
    - a period ending in 9999 → `undefined`.
  - `periodsOverlap`: January 2026 to January 2027 against calendar year 2027 → true; calendar years 2026 and 2027 → false.
  - `planName`: a contract name; `Muster_2026.rev3.urlaub.json` → `Muster_2026`; the fallback.

- [x] **Step 2: The engine test** in `tests/engine/file/new.test.ts`: "planFromRuleSet with a week and an invalid month fails with the reason setup". The test passes the meta's week and the month 13; the result is a `BuildError` with `reason: "setup"`.

- [x] **Step 3: Run them to verify they fail.** `npm test -- tests/ui/files/new-bases.test.ts tests/engine/file/new.test.ts`

- [x] **Step 4: Implement.** In `planFromRuleSet`, run the period check before the first use of the week. Write `new-bases.ts` against the interfaces above.

- [x] **Step 5: Run them to verify they pass.** Then `nice -n 19 npm run check`. Subject: "Add the setup logic for New from a rule set and for the next period".

### Task 2: The app's modes, the New run, and the two Creates

**Files:**
- Modify: `src/ui/state/app.svelte.ts`, `src/ui/files/commands.svelte.ts`, `src/ui/files/picker.ts` (picker cancel), `tests/ui-dom/state/app.test.ts`, `tests/ui/files/commands.test.ts` (or wherever `fileCommands` is tested)

**Interfaces:**
- **Consumes:** Task 1's functions; `Engine.planFromRuleSet`, `Engine.next`, and `Engine.open(text, false, onProgress, true)` from `client.ts`.
- **Produces:**
  - `type NewWay = "next" | "empty" | "ruleSet"`.
  - `app.newMode`, as in the decisions above.
  - `app.newRun: { back: NewWay } | undefined`.
  - `app.startNew(options?: { back?: NewWay; ruleSetAgain?: boolean }): void`.
    - It opens on the ways-in page, with `newMode === undefined`. `back` is the way whose button takes the focus. `ruleSetAgain` shows the hint "Wähle das Regelwerk noch einmal …".
    - `newStage` keeps its meaning for Empty's data (`loading`, `failed`, `ready`, `creating`). The ways-in page shows in every stage, and only Empty's step page shows the `failed` alert.
  - `app.chooseWay(way: "empty" | "next"): void`.
  - `app.backToWays(): void`. From a rule set, it stops the rule set's engine and starts a fresh one for `setupData`.
  - `app.leaveForRuleSet(): void`. It works like `cancelNew` and sets `newRun = { back: "ruleSet" }`.
  - `app.openFile(picked)` inside a New run: a plan file gives `opening = { step: "notRuleSet", name }` and stops the engine. A rule set gives the list, as today.
  - `app.acceptOpen()` for a rule set: it sets `newMode` to `ruleSet`, keeps the engine as the New engine, calls `setupData` on it, and ends `newRun`.
  - `app.cancelOpen()` and the refusal's OK inside a New run: `startNew({ back: newRun.back })`.
  - `app.createFromRuleSet(setup: PersonalSetup): Promise<boolean>`: the same stages and failures as `createPlan`.
  - `app.nextBasis: { range: PlanPeriod; allowance: Units; remaining: Units; name: string; previousName: Text | undefined } | undefined`. It is derived from the plan on screen, and `undefined` for the example and without a plan.
  - `app.createNext(setup: NextSetup, include: boolean): Promise<"created" | NextLeftOut | false>`.
    - Without `left`, the text opens in a fresh engine with `unsaved: true`, and the plan is accepted with `isNew = true`.
    - With `left`, the text is held as `app.heldNext` and the reason is returned.
  - `app.createHeld(): Promise<boolean>` opens the held text. `app.dropHeld(): void`.
  - `fileCommands.fromRuleSet(): void`. It runs `app.leaveForRuleSet()`, then the picker inside the click. A cancel gives `app.startNew({ back: "ruleSet" })`, and a file gives `app.openFile`.
  - `fileCommands.pickAgain(): void`, for "Andere Datei wählen…": the picker inside the click, keeping `newRun`.

- [x] **Step 1: Write the failing unit tests**, each against a stub engine as the existing New tests do:
  - New opens with `newMode === undefined`.
  - `chooseWay("empty")` gives `{ kind: "empty" }`.
  - A failed `setupData` leaves the ways usable.
  - `leaveForRuleSet` keeps Empty's answers and sets `newRun`.
  - A plan file inside a run gives `notRuleSet`, the plan on screen and `state.changed` unchanged.
  - `acceptOpen` on a rule set gives the `ruleSet` mode with `ruleSetSteps`.
  - `cancelOpen` inside a run reopens the ways with `back: "ruleSet"`.
  - `backToWays` from a rule set stops that engine.
  - `createFromRuleSet` success sets `isNew`, and a failure with a reason keeps the engine.
  - `nextBasis` is undefined for the example.
  - `createNext`:
    - without `left`, it opens with `unsaved`;
    - with `left: "sourceDays"`, it holds the text;
    - `createHeld` then opens it;
    - Cancel during `next` drops the answer and keeps `#engine`.
  - `fileCommands.fromRuleSet` with a cancelled picker reopens the ways.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.** Picker cancel:
  - `showPicker` resolves `undefined` on a cancelled `showOpenFilePicker`.
  - For the file input, listen for its `cancel` event in `FileLayer.svelte` and route it to the pending pick.

- [x] **Step 4: Run them to verify they pass.** Then `nice -n 19 npm run check`. Subject: "Add the ways in, the rule set's setup and the next period to the app".

### Task 3: The ways-in page and Empty's Back

**Files:**
- Create: `src/ui/files/new/WaysPage.svelte`
- Modify: `src/ui/files/NewDialog.svelte`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`, `e2e/new.spec.ts`, and every e2e spec whose helper opens New, which then also chooses "Leerer Plan"; `docs/dev/en/reference/new-plan.md`

**Interfaces:**
- **Consumes:** Task 2's `app.newMode`, `app.chooseWay`, `app.backToWays`, `app.nextBasis`, `app.newRun`, `fileCommands.fromRuleSet`, `app.save`.
- **Produces:** `WaysPage` with the props `{ onchoose: (way: NewWay) => void; focusWay: NewWay | undefined }`.

- [x] **Step 1: Write the failing e2e tests:**
  - New opens on "Wie willst du anfangen?", with the focus on the heading.
  - The order of the ways:
    - with the example open: "Leerer Plan", "Aus Regelwerk…";
    - with a plan file open: "Plan für den nächsten Zeitraum" first, with the hint naming the contract name.
  - "Leerer Plan" goes to step 1, where "Zurück" returns with the focus on "Leerer Plan".
  - Cancel at step 2, then New again: the hint "Deine Angaben vom letzten Mal sind noch da." shows, and the answers are back.
  - A failed `setupData`: the ways show, and "Leerer Plan" shows the alert with Zurück and Cancel.
  - After "Don't save", the note shows above way 1. Its "Speichern" saves, the note goes, the focus is on way 1, and "Gespeichert." is in the dialog's live region. A cancelled save picker keeps the note.
  - axe on the page.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.**
  - Update the shared `openNew` helpers so that the existing tests choose "Leerer Plan" first.
  - `NewDialog.svelte` resets its `landing` flag whenever the dialog opens. Today it is reset only by Cancel and a failed Create, so a later close path that skips `cancel()` would lose the focus.

- [x] **Step 4: Run** `e2e/new.spec.ts`, `e2e/start.spec.ts` and `e2e/toolbar.spec.ts` in all three browsers.

- [x] **Step 5: Docs and commit.** `new-plan.md` describes:
  - the ways-in page;
  - the note;
  - Zurück on step 1;
  - the kept answers on the ways-in page;
  - the `setupData` failure.

  Subject: "Open New on a page with the ways in".

### Task 4: The open dialog for rule sets and within a New run

**Files:**
- Modify: `src/ui/files/OpenDialog.svelte`, the catalogs, `e2e/open-commands.spec.ts` (or a new `e2e/new-rule-set.spec.ts`), `docs/dev/en/reference/file-operations.md` ("Rule sets", "The list" table, "Open dialog")

**Interfaces:**
- **Consumes:** Task 2's `opening.step === "notRuleSet"`, `newRun`, `acceptOpen`, `cancelOpen`, `fileCommands.pickAgain`.

- [x] **Step 1: Write the failing e2e tests:**
  - **Open of `examples/rules/beispiel-gmbh.regeln.json`:** the new notice text, the buttons Cancel and "Plan damit anlegen", and the focus on the latter. Cancel closes, and the screen before stays.
  - **A rule set with an Error** (a copy with one broken rule): the extra sentence, the primary "Plan ohne diese Teile anlegen", and the focus on Cancel.
  - **Within a run, via "Aus Regelwerk…":**
    - a cancelled picker returns to the ways with the focus on "Aus Regelwerk…";
    - Cancel in the open dialog returns there too;
    - a refusal's OK returns there.
  - **A plan file within a run,** with unsaved changes on screen: "Diese Datei ist eine Plandatei, kein Regelwerk. …", "Zurück" back to the ways, and "Andere Datei wählen…" opening the picker. The plan on screen keeps its title, its status and Undo.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.**

- [x] **Step 4: Run them to verify they pass,** in all three browsers.

- [x] **Step 5: Docs and commit.** `file-operations.md` states the notice, the buttons, the focus, the plan file within a New run, and the returns. Subject: "Offer a plan from a rule set in the open dialog".

### Task 5: The rule set's steps

**Files:**
- Modify:
  - `src/ui/files/NewDialog.svelte`
  - `src/ui/files/new/PlaceStep.svelte`, `WorkingTimeStep.svelte`, `PeriodStep.svelte` (the summary)
  - the catalogs
  - `e2e/new.spec.ts` or `e2e/new-rule-set.spec.ts`
  - `docs/dev/en/reference/new-plan.md`, `docs/SPEC.md`, `issues/0055-move-the-spec-into-the-docs.md`
- Test fixtures: rule set texts built in the spec from `beispiel-gmbh.regeln.json`:
  - without `region.state`;
  - with `minUnit: "1/4"`, Friday `"3/4"` and a second week entry from 2027-07-01.

**Interfaces:**
- **Consumes:** Task 1's `ruleSetSteps`, `ruleSetAnswers`, `weekOn`, `laterWeekChange` and `personalSetupOf`; Task 2's `app.newMode.kind === "ruleSet"`, `app.createFromRuleSet` and `app.backToWays`.
- **Produces:** a `ruleSet?: RuleSetMeta` prop on `PlaceStep`, `WorkingTimeStep` and `PeriodStep`.

- [x] **Step 1: Write the failing e2e tests:**
  - **Beispiel GmbH:**
    - "Regelwerk: Beispiel GmbH …" shows and is in the dialog's description;
    - the step line reads "Schritt 1 von 2: Deine Arbeitszeit";
    - there is no eve box, and the unit line reads "Halbe Tage (aus dem Regelwerk)";
    - the summary marks the place of work and the local holidays "(aus dem Regelwerk)";
    - Create gives the landing with the toolbar heading "Beispiel GmbH (ohne Tarifvertrag, Stand 2026)", "• Neuer Plan – restlos" and the first-save note.
  - **Without a state:** "Schritt 1 von 3: Wo arbeitest du?", "Land: Deutschland" as text, and the state asked.
  - **The ¼ fixture:**
    - the unit line "¼ Tag (aus dem Regelwerk)";
    - a fourth choice "¾" on Friday;
    - the later-entry line with "1. Juli 2027" for the 2027 period;
    - an unchanged week keeps both entries (saved file's `contract.week` has two entries);
    - a changed Wednesday gives one entry and the summary's "(eigene Woche, ersetzt die des Regelwerks)".
  - **Zurück on the first rule set step:** back to the ways, with the focus on "Aus Regelwerk…" and the hint "Wähle das Regelwerk noch einmal …".
  - **The language:** EN on the ways page, then the rule set's steps are in English, and the step line keeps "of 2".
  - **Cancel** at each step leaves the plan on screen unchanged.
  - axe on each step.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.**

- [x] **Step 4: Run them to verify they pass,** in all three browsers.

- [x] **Step 5: Commit A, the move.** Move unchanged:
  - the "From rule set…" part of the spec's New row (`docs/SPEC.md`, "File operations (editor behavior)") into `file-operations.md` "New";
  - the "From rule set" sentence of "First start" (the one with "steps 2 and 6 are skipped") into `new-plan.md`.

  Update both status lines and issue 0055's rows. Subject: "Move the rules of New from a rule set from the spec".

- [x] **Step 6: Commit B.** Commit the code and the rewrite in the reference style, describing the rule set's steps as built. Subject: "Create a plan from a rule set".

### Task 6: The next-period page

**Files:**
- Create: `src/ui/files/new/NextPage.svelte`, `src/ui/files/new/PeriodFields.svelte` (split out of `PeriodStep.svelte`)
- Modify:
  - `src/ui/files/new/PeriodStep.svelte`, `NewDialog.svelte`
  - the catalogs
  - `e2e/new.spec.ts` or `e2e/new-next.spec.ts`
  - `docs/dev/en/reference/new-plan.md`, `file-operations.md`, `docs/SPEC.md`, issue 0055

**Interfaces:**
- **Consumes:** Task 1's `nextAnswers`, `nextChoice`, `periodsOverlap`, `nextSetupOf` and `planName`; Task 2's `app.nextBasis`, `app.createNext`, `app.heldNext`, `app.createHeld` and `app.dropHeld`.
- **Produces:** `PeriodFields` with the props of `PeriodStep`'s period part (`answers`, `onchange`, `today`, `periodError`, the bindable elements).

- [x] **Step 1: Write the failing e2e tests** on the example saved as a plan file (opened through the input):
  - **The page:** "Plan für den nächsten Zeitraum" with the focus, the period preset to 2028, and an empty allowance.
  - **The allowance hint** reads "Im Plan 2027 hattest du 30 Tage, … davon sind noch nicht verplant. …" with the panel's numbers. With an overdrawn plan fixture, the second text.
  - **The include box:** unchecked with the no-overlap hint. Switching to "Kalenderjahr mit Januar danach" leaves it unchecked: calendar year 2027 and January 2028 to January 2029 share no month. A plan fixture with January 2027 to January 2028 gives it checked by default.
  - **Create** without the box: the landing, "• Neuer Plan – restlos", no days, and the contract kept.
  - **Create** with the box on the January fixture: the new plan shows the previous plan's January leave as a source.
  - **A stubbed `next` answer with `left: "sourceDays"`:**
    - the warning alert with "Der Urlaub aus „…“ kann nicht gezeigt werden: …" takes the focus;
    - the primary reads "Ohne diesen Urlaub anlegen";
    - a change of the period brings back "Plan anlegen";
    - "Ohne diesen Urlaub anlegen" opens the plan.
  - **Zurück, then the way again:** the typed allowance is kept.
  - **Cancel** while `next` is held back: the plan on screen is unchanged.
  - **A plan never saved and without a contract name:** the way's hint names "Neuer Plan".
  - **A plan ending in December 9998:** the period error, and the controls at the plan's own period.
  - axe on the page.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.** Split `PeriodFields` out first, with Empty's tests staying green, then write `NextPage`.

- [x] **Step 4: Run them to verify they pass,** in all three browsers.

- [x] **Step 5: Commit A, the move.** Move unchanged the "Based on the current file" part of the spec's New row into `file-operations.md` "New". Update the status line and issue 0055's row. Subject: "Move the rules of New based on the current file from the spec".

- [x] **Step 6: Commit B.** Commit the code and the rewrite, with the page, the hints, the include box, the held text and the reasons. Subject: "Create the plan for the next period from the plan on screen".

### Task 7: Texts, issues and the full e2e run

**Files:**
- Modify: `docs/dev/en/reference/glossary.md` (if a new term appears), `docs/dev/en/explanation/file-operations-choices.md`, `issues/0055-…`, `issues/0067-…`, `docs/dev/en/reference/start-screen.md` (the line about rule sets now holds)

- [x] **Step 1: The reasons.** `file-operations-choices.md` gets the reasons for:
  - the ways-in page as buttons;
  - a plan file never opening within a New run;
  - the held text before a left-out leave;
  - `next` staying on the plan's worker.

- [x] **Step 2: Issue 0067 (manual checks of opening and saving files)** gets two human checks, in the style of its others:
  - (p) In the Firefox ESR, "Aus Regelwerk…" opens the real file picker, and its Cancel returns to the ways-in page.
  - (q) Orca reads "Regelwerk: {name}" when the dialog opens on a rule set.

- [x] **Step 3: Run the full e2e suite:** `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e`.
  - Expected: PASS in Chromium, Firefox and WebKit.
  - Repeat a timed-out test alone before you count it as a failure.

- [x] **Step 4: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Record the reasons of the ways in and add their human checks".

### After Task 7: the click-through

Before the final review, an agent drives the three ways in headless Chromium and Firefox:
- at 1280 × 800, and at 375 × 740 with a coarse pointer;
- with the keyboard alone;
- with screenshots, which it reads.

It follows "Plan 3 flow" in the design and the UX review's items 41–47. Its findings go into the final review's fix wave.
