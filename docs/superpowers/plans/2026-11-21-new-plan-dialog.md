<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# New plan: the dialog and Empty Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A user creates their own plan in the app. "New" on the start screen, in the File menu or in the More menu opens a modal dialog with the five steps of Empty. Its last step creates the plan, which stays unsaved until its first save.

**Architecture:**
- **The setup logic** is pure page code in `src/ui/files/new-setup.ts`. It covers the allowance parser, the default year, the period choice and the answers-to-setup conversion, and imports only the period helpers.
- **Form controls.** Three new controls in `src/ui/controls/` wrap native elements: `Select`, `TextField`, `RadioGroup`.
- **The app.** `app.svelte.ts` starts the dialog's own engine, fetches `setupData`, sends `create` and accepts the plan.
- **The dialog.** `src/ui/files/NewDialog.svelte` walks the steps.
- **The commands.** `fileCommands.newPlan` brings it up through the prompt over unsaved changes.

**Tech Stack:** TypeScript, Svelte 5, Vitest, Playwright, axe, ICU MessageFormat catalogs.

**Spec:** `docs/superpowers/specs/2026-11-21-new-plan-design.md`. The relevant parts are:
- Goals 1 to 3, 6 and 7;
- calls 10 to 17;
- "Plan 2";
- "Plan 1 result" with "For plan 2 and plan 3".

Executors read the calls they build.

## Global Constraints

- **Where to work:** in the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, on branch `new-plan-dialog`, made from `wp-new-plan`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, no `node scripts/…` calls.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs>`. Every wait for a browser event (a dialog, a download, a file chooser) starts before the action that triggers it. Only Task 7 runs the full `npm run test:e2e`.
  - Run the full check as `nice -n 19 npm run check`. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - Commit on the branch only, never on `main`. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then run, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes), `tests/perf/baseline.json`, `.claude/`.
- **Engine:**
  - No file under `src/engine/` changes. The page imports from the engine only what `docs/dev/en/reference/architecture.md` lists: values from `days.ts`, `weight.ts`, `file/text.ts`, `leave.ts`, `limits.ts` and `counting/period.ts`, and types from any module.
  - The page computes nothing about the plan itself. The worker builds and checks the file.
- **Security:**
  - No `{@html}` with data. Every text from the holiday data or a file is shown as text.
  - A source link is an `<a href>` with the data's URL, `target="_blank"` and `rel="noreferrer"`. The app itself fetches nothing.
- **i18n:**
  - Every user-visible text goes through `src/ui/i18n/de.json` and `en.json`, both in the same commit, written in ICU MessageFormat. No sentence concatenation, and no `#`.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary: Kontingent = Allowance, Arbeitswoche = Work week, Sonderschalter = Local rule, Kleinste Urlaubseinheit = Smallest leave unit, Plandatei = Plan file. German uses informal "du".
  - The labels of the 24 and 31 December rules go into the file as `{ de, en }` with both catalogs' texts.
- **Sizes:**
  - rem for font sizes, spacing, anything that holds text, and breakpoints. px only for borders, outlines, shadows and marks up to 16 px.
  - Styles go in `@layer components { … }`, with logical properties.
- **Browsers:** everything works in the current Firefox ESR (`firefox153`), using native form elements only.
- **Accessibility:**
  - Every field has a visible label.
  - Hints and errors are tied to their field with `aria-describedby`, and an invalid field gets `aria-invalid="true"`.
  - Each step is a `fieldset` with a `legend`.
  - Everything works by keyboard alone.
  - axe finds no violation.
- **Svelte:** for every new or changed component:
  - Look up the Svelte 5 docs with the Svelte MCP server.
  - Run its `svelte-autofixer` on the whole file until it reports no issue.
  - `npm run typecheck` is the authority, because the editor's diagnostics are often stale.
- **Screenshots:**
  - New ones only with `--update-snapshots=missing`.
  - Rewrite an existing baseline only when the change is exactly this task's new control. Read each changed PNG before committing it.
  - Name every rewritten baseline in the report.
- **REUSE:** every new file gets the SPDX header of its kind.
- **Docs rule:**
  - A feature commit updates the reference pages its task names.
  - Moving built spec text follows `docs/dev/en/howto/docs.md` in two commits:
    - Commit A moves the text unchanged. It updates the section's status line ("Status: partly implemented; <missing>, planned for version 1.") and the section's row in `issues/0055-move-the-spec-into-the-docs.md`.
    - Commit B rewrites the moved text in the reference style.
  - Nothing outside `issues/` cites `docs/SPEC.md`.
  - Normative statements go to reference pages, and reasons to explanation pages.
- **Repository text stands on its own.** No pointers to chats, reviews, `docs/superpowers/` or "Review Focus" items. An issue number always gets a short description next to it.

## Decisions this plan makes

The UX review's result in the design ("UX review result") changed several of these after Tasks 1 to 3 were planned. Where they disagree, that section holds; Tasks 4 to 9 below follow it.

Each one is undoable and keeps to the design.

- **New goes straight to the Empty steps in this plan.** The first page with the three ways in comes in plan 3 with From rule set and Based on the current file, because a page that offers only one way would be empty of choice.
- **Next checks the current step.** On an error it stays on the step, shows the error below the field and moves the focus there. Create on the last step checks every step and goes to the first step with an error. So Create never sends an invalid setup.
- **The country** is a `Select` even with one entry. A second country then adds only data.
- **Language.** The language switch is the toolbar's `Segmented`, at the top of the first step. Changing it changes the UI language at once, as on the toolbar.
- **The week step.**
  - Each weekday gets a `Segmented` with "frei", "½" and "ganz" ("free", "½", "full"), using the 0, 240 and 480 units of the country's work week.
  - The smallest leave unit is a `RadioGroup` with "Ganze Tage" and "Halbe Tage" ("Whole days" and "Half days"), preset to half days, which is the reader's default.
- **The period step.**
  - It has a `RadioGroup` with the three presets and one year field.
  - Custom shows two month selects with two year fields: the first month and the last month.
  - The errors are "more than 36 months", "the last month before the first", and a year outside 1583 to 9998.
- **A plan never saved** is named by its Save as suggestion (`saveAsName`) in the window title and the status line. The status line says "noch nicht gespeichert" ("not saved yet").
- **The prompt text** gets a third case, `new`: "Wenn du einen neuen Plan anlegst, gehen sie verloren." ("If you create a new plan, they are lost.")

## Review Focus

1. **Typing in a field.** A key typed in a field never triggers a calendar key or a toolbar shortcut. V, W and K stay text, and Ctrl+Z stays the field's own undo (Task 4).
2. **Cancel while the dialog's engine still loads `setupData`, or while `create` runs.** The engine stops, nothing opens, and the plan on screen stays (Task 3).
3. **A failed `create`.** It shows its reason in the dialog's alert line, and the dialog stays open with every answer kept (Task 3, Task 4).
4. **Switching the language mid-dialog.** Every text changes at once, and no answer is lost (Task 4).
5. **The allowance in German and English formats.** "27,5" is accepted in German and "27.5" in English, and the other separator is accepted too. "27,555", "-1", "401" and "abc" show their error (Task 1, Task 4).

---

### Task 1: The setup logic

**Files:**
- Create: `src/ui/files/new-setup.ts`, `tests/ui/files/new-setup.test.ts`

**Interfaces:**
- Consumes:
  - `calendarYear`, `yearAndJanuary` and `monthsIn` from `src/engine/counting/period.ts`;
  - `UNITS_PER_DAY` from `src/engine/weight.ts`;
  - the types `NewSetup` (`src/engine/file/new.ts`), `CountryMeta` (`src/ui/worker/protocol.ts`) and `PlanPeriod`.
- Produces:
  - `parseAllowance(text: string): { ok: true; units: Units } | { ok: false; error: "format" | "range" }`
  - `setupYear(today: YearMonth): number`
  - `type PeriodChoice = { kind: "calendarYear" | "yearAndJanuary"; year: number } | { kind: "custom"; from: YearMonth; to: YearMonth }`
  - `periodOf(choice: PeriodChoice): { ok: true; range: PlanPeriod } | { ok: false; error: "years" | "order" | "tooLong" }`
  - `interface NewAnswers { country: string; state: string | undefined; week: Record<Weekday, Units>; minUnit: Units; period: PeriodChoice; allowance: string; options: Record<string, boolean>; eves: boolean }`
  - `answersFor(country: CountryMeta, today: YearMonth): NewAnswers`, the presets
  - `setupOf(answers: NewAnswers, country: CountryMeta, eveLabels: { christmasEve: Text; newYearsEve: Text }): { ok: true; setup: NewSetup } | { ok: false; step: NewStep; error: string }`
  - `type NewStep = "region" | "week" | "period" | "allowance" | "localRules"` and `NEW_STEPS: readonly NewStep[]`

- [x] **Step 1: Write the failing tests:**
  - **`parseAllowance`:**
    - "30" → 14400;
    - "27,5" and "27.5" → 13200;
    - "0" → 0;
    - "400" → 192000;
    - " 30 " (trimmed) → 14400;
    - "27,25" → 13080;
    - "27,55" → 13224, because the rule is up to two decimal places, rounded to the nearest unit;
    - "27,555" → `format`;
    - "-1" → `format`;
    - "401" → `range`;
    - "abc" → `format`;
    - "" → `format`;
    - "1,000" → `format`, because there are no thousands separators.
  - **`setupYear`:**
    - `{ 2026, 9 }` → 2026;
    - `{ 2026, 10 }` → 2027;
    - `{ 2026, 12 }` → 2027;
    - `{ 9998, 12 }` → 9998, because the year field ends there.
  - **`periodOf`:**
    - Calendar year 2027 → 2027-01..2027-12.
    - Year + January 2027 → 2027-01..2028-01.
    - Custom 2027-03..2028-02 → ok.
    - Custom 2027-01..2029-12 → ok (36 months).
    - Custom 2027-01..2030-01 → `tooLong`.
    - Custom 2027-05..2027-04 → `order`.
    - Year 1582 or 9999 for a preset → `years`.
  - **`answersFor`** with a DE `CountryMeta`:
    - country `"DE"`, state `undefined`;
    - the week from `workWeek`;
    - `minUnit` 240;
    - `{ kind: "calendarYear", year: setupYear(today) }`;
    - allowance `""`, no options, `eves: false`.
  - **`setupOf`:**
    - Without a state, the error is on step `region`. With a wrong allowance, the error is on step `allowance`.
    - A full set of answers gives the `NewSetup`. It has only the local rules that are on and apply to the state.
    - `eves` gives the two labels.

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/ui/files/new-setup.test.ts`. Expected: FAIL (module not found).

- [x] **Step 3: Implement.** No `Date` is needed. The caller passes today as a `YearMonth`, from `src/ui/state/today.ts`.

- [x] **Step 4: Run them to verify they pass.** Use the same command. Expected: PASS.

- [x] **Step 5: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Add the setup logic of New on the page".

### Task 2: Form controls

**Files:**
- Create:
  - `src/ui/controls/Select.svelte`, `TextField.svelte`, `RadioGroup.svelte`
  - `src/gallery/sections/FormSection.svelte`
- Modify:
  - `src/gallery/Gallery.svelte`, `src/gallery/params.ts`
  - `src/gallery/i18n/*.json`
  - `src/ui/controls/control.css`, if the shared look needs a rule for fields
  - `e2e/gallery.spec.ts`
  - `docs/dev/en/reference/controls.md`, a new section "Form fields"
- Test: `e2e/gallery.spec.ts`, with new screenshots in Chromium and Firefox, and axe.

**Interfaces:**
- Produces:
  - **`Select`:** `{ label: string; options: readonly { value: string; label: string }[]; value: string | undefined; onchange: (value: string) => void; hint?: string; error?: string; placeholder?: string }`. With `value` undefined it shows the placeholder option, which is disabled.
  - **`TextField`:** `{ label: string; value: string; oninput: (value: string) => void; inputmode?: "text" | "decimal" | "numeric"; hint?: string; error?: string; width?: "short" | "full" }`.
  - **`RadioGroup`:** `{ legend: string; options: readonly { value: string; label: string; hint?: string }[]; value: string; onchange: (value: string) => void }`.
  - Each control exports an `element` prop that can be bound (`$bindable`), for the focus.

- [x] **Step 1: Write the failing e2e tests** in `e2e/gallery.spec.ts`:
  - **The new section `form`.** It shows each control in its plain state, with a hint, and with an error. It covers light, dark and forced colors in Chromium and Firefox, as the other sections do.
  - **axe** on the section finds no violation.
  - **Error state.** The field with the error has `aria-invalid="true"`. Its `aria-describedby` names the hint's and the error's ids.
  - **Keyboard.** The radio group is reached by Tab as one stop, and the arrow keys move within it.

- [x] **Step 2: Run them to verify they fail:** `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts -g "form"`. Expected: FAIL, because the section doesn't exist yet.

- [x] **Step 3: Implement.**
  - Use native elements, with the shared border and focus look of `control.css`.
  - The label sits above the field, and the hint and error sit below it. The error has the danger color plus a text marker, so it doesn't rely on color alone.
  - In the `RadioGroup`, each radio's label includes its hint.

- [x] **Step 4: Run the tests to verify they pass.** Run `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/gallery.spec.ts -g "form" --update-snapshots=missing`. Then read each new PNG.

- [x] **Step 5: Docs.** In `controls.md`, the section "Form fields" gives:
  - the three controls;
  - their label, hint and error;
  - `aria-describedby` and `aria-invalid`;
  - the keyboard.

- [x] **Step 6: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Add the form fields Select, TextField and RadioGroup".

### Task 3: The app's New: its engine, Create, and a plan never saved

**Files:**
- Modify:
  - `src/ui/state/app.svelte.ts`
  - `src/ui/files/commands.svelte.ts`
  - `src/ui/files/UnsavedPrompt.svelte`, if the prompt's text needs the third case
  - `src/ui/App.svelte` (the title)
  - `src/ui/screens/Toolbar.svelte` (the status line)
  - `src/ui/i18n/*.json`
- Test: `tests/ui-dom/state/app.test.ts`

**Interfaces:**
- Consumes: `Engine.setupData`, `Engine.create` and `EngineError.reason` from plan 1; `saveAsName` from `src/ui/files/names.ts`.
- Produces:
  - **App state:**
    - `app.newSetup: SetupData | undefined`: set while the New dialog's engine has answered.
    - `app.newStage: "loading" | "ready" | "creating" | undefined`.
    - `app.newFailed: BuildFailure | "other" | undefined`.
  - **App methods:**
    - `app.startNew(): void`. It starts a fresh pending engine and asks it for `setupData`. Like `openFile`, it does nothing while a file opens, a save runs, or New is already open.
    - `app.createPlan(setup: NewSetup): Promise<boolean>`. It sends `create`. On success it accepts the plan with `file` undefined, through the same path as `openExample`, and returns true. On failure it sets `newFailed`, keeps the engine for a retry, and returns false.
    - `app.cancelNew(): void`. It stops the dialog's engine and clears the New state.
  - **Commands:**
    - `fileCommands.newPlan(opener: HTMLElement | undefined): void`. It runs through `#guarded` with `next: "new"`. Its `then` and its `afterSave` both call `app.startNew()`.
    - `Prompt.next` gains `"new"`.
  - **The title and the status line** of a plan with `file` undefined that is not the example use `saveAsName(contract name, period.from.year)` as the name. The status line's state is `new` ("noch nicht gespeichert" / "not saved yet") while the plan has never been saved.

- [x] **Step 1: Write the failing tests** in `app.test.ts`, with its `FakeWorker`:
  - **"startNew starts an engine and asks for setupData":** one new worker, one `setupData` request, `newStage === "loading"`, then `"ready"` with the data.
  - **"createPlan accepts the new plan, unsaved, without a file":**
    - After `startNew`, `createPlan(setup)` posts `create` with a plain copy of the setup.
    - On the `opened` answer it resolves true, and afterwards:
      - `app.screen === "main"`;
      - `app.file === undefined`;
      - `app.state.changed === true`;
      - the New state is cleared.
  - **"a failed create keeps the engine and names its reason":** a `failed` answer with `reason: "setup"` resolves false, sets `newFailed === "setup"`, terminates no worker, and lets a second `createPlan` go out.
  - **"cancelNew stops the dialog's engine and keeps the plan on screen":** while `setupData` is pending, and while `create` is pending.
  - **"startNew does nothing while a file opens or a save runs".**
  - **"Save of a new plan is Save as with the copy name":** the existing path gives the name `restlos_2027.urlaub.json` for a plan without a contract name.
  - **"newPlan with unsaved changes asks first":** the prompt's `next` is `"new"`. "Don't save" calls `startNew`.

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/ui-dom/state/app.test.ts`. Expected: FAIL.

- [x] **Step 3: Implement.**
  - The dialog's engine is the app's `#pending` engine, so a file open can't start meanwhile.
  - The title's and the status line's text gets the `new` state in both catalogs. The prompt text gets its `new` case.

- [x] **Step 4: Run the tests to verify they pass.** Use the same command. Expected: PASS.

- [x] **Step 5: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Start New's engine, create the plan, and name a plan never saved".

### Task 4: The dialog frame and step 1, "Where do you work?"

**Files:**
- Create: `src/ui/files/NewDialog.svelte`, `src/ui/files/new/PlaceStep.svelte`, `e2e/new.spec.ts`
- Modify: `src/ui/controls/Dialog.svelte` (`initialFocus`), `src/ui/files/new-setup.ts`, `tests/ui/files/new-setup.test.ts`, `src/ui/state/app.svelte.ts` (a failed `setupData`, the kept answers), `tests/ui-dom/state/app.test.ts`, `src/ui/App.svelte` (mounts the dialog), `src/ui/i18n/*.json`, `docs/dev/en/reference/controls.md` ("Dialogs": `initialFocus`)
- Test: `e2e/new.spec.ts`, plus the unit tests named below

**Interfaces:**
- Consumes: Task 1's setup logic, Task 2's controls, Task 3's `app.newSetup`, `newStage`, `newFailed`, `createPlan` and `cancelNew`.
- Produces:
  - `NEW_STEPS = ["place", "workingTime", "periodAndAllowance"]`; `setupOf` names one of these. An unknown state is `noState` on `place`.
  - `Dialog`'s `initialFocus?: HTMLElement | undefined`.
  - `app.newStage` gains `"failed"` for a failed `setupData`.
  - `app.newAnswers: NewAnswers | undefined`: the answers kept for the page session. They are set on Cancel and cleared after a successful Create.
  - `NewDialog` props `{ open: boolean; opener: HTMLElement | undefined }`. Steps 2 and 3 are components that Task 5 fills; until then each is its form with its heading from the catalogs and no fields.
  - A test hook `window.__restlosTest.startNew()`, built only into the e2e build, as the existing test hooks are. Task 7 replaces it with the start screen's button.

- [x] **Step 1: Write the failing tests:**
  - **Unit:**
    - `setupOf` with a state not in `country.regions` → `{ ok: false, step: "place", error: "noState" }`.
    - `NEW_STEPS` has three entries.
    - `app`: a `failed` answer to `setupData` sets `newStage === "failed"`.
    - `cancelNew` keeps `newAnswers`, and `startNew` after it hands them back.
  - **E2e**, in Chromium, Firefox and WebKit:
    - **"the dialog opens with the focus on the step heading":** the heading reads "Schritt 1 von 3: Wo arbeitest du?" and is focused, and one Tab reaches the language switch or the first field.
    - **"Enter in the state select's form moves on, and an empty state shows its error":** the error sits under the field, the field gets `aria-invalid`, and the focus goes to it.
    - **"a state with local rules lists them below the state":** for BY, a static line and two boxes. Each box's label is only the rule's name, and its explanation is tied to it. The links come after the explanation, with `target="_blank"` and `rel="noreferrer"`.
    - **"the states are sorted per language and keep the choice when the language changes".**
    - **"Escape and Cancel close it; the next New starts from the kept answers".**
    - **"a failed setupData shows its alert with Cancel only":** with a worker that answers `failed`, through the e2e hook.
    - **"axe on step 1"**, not in WebKit.

- [x] **Step 2: Run them to verify they fail:** `npm test -- tests/ui/files/new-setup.test.ts tests/ui-dom/state/app.test.ts` and `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/new.spec.ts`. Expected: FAIL.

- [x] **Step 3: Implement:**
  - **The form.** Each step is a `<form>` with a `fieldset`. The legend holds an `<h2 tabindex="-1">` with "Schritt {n} von {total}" as a small caption line and the question.
  - **The actions.** They read Abbrechen · Zurück · Weiter (or Plan anlegen on the last step), with the primary last as the form's submit. Back is left out on step 1.
  - **The language switch.** It sits at the top, outside the fieldset: the toolbar's language `Segmented`.
  - **Loading.** The progress text shows only after 300 ms.
  - **Texts.** Every text goes through the catalogs, following the UX review's wording (P9 to P12, 2.3).

- [x] **Step 4: Run them to verify they pass.**

- [x] **Step 5: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Add the New dialog's frame and its first step".

### Task 5: Steps 2 and 3, and Create

**Files:**
- Create: `src/ui/files/new/WorkingTimeStep.svelte`, `src/ui/files/new/PeriodStep.svelte`, `docs/dev/en/reference/new-plan.md`
- Modify: `src/ui/files/NewDialog.svelte`, `src/ui/files/new-setup.ts` (the year choices), `tests/ui/files/new-setup.test.ts`, `src/ui/controls/RadioGroup.svelte` (an inline layout if the grid needs one), `src/ui/controls/control.css` (the coarse-pointer rows), `src/ui/i18n/*.json`, `e2e/new.spec.ts`, `docs/SPEC.md`, `issues/0055-…`, `docs/dev/en/explanation/file-operations-choices.md`
- Test: `e2e/new.spec.ts`, `tests/ui/files/new-setup.test.ts`, and a gallery screenshot if `RadioGroup` gains a layout

**Interfaces:**
- Consumes: Task 4's frame.
- Produces: `yearChoices(today: YearMonth): number[]`, from this year −1 to this year +3, in `new-setup.ts`.

- [x] **Step 1: Write the failing tests:**
  - **Unit:** `yearChoices({ 2026, 11 })` → `[2025, 2026, 2027, 2028, 2029]`.
  - **E2e "Empty creates a plan":** choose BY, then Assumption Day, then the 24 and 31 December box. Keep the week, the calendar year and the allowance 30. Then:
    - the main screen shows 2027;
    - the allowance panel shows 30 days;
    - 15 August is a holiday;
    - 24 December needs half a day.
  - **E2e "the week is seven Tab stops, the arrow keys choose".**
  - **E2e "the period presets show their range and follow the year select".**
  - **E2e "Next stays on a step with an error and focuses the field":**
    - allowance "abc";
    - allowance "401";
    - the custom period 2027-05 to 2027-04;
    - 37 months.
  - **E2e "Back keeps the answers".**
  - **E2e "keys typed in the allowance field stay in the field":** V and Ctrl+Z.
  - **E2e "Create shows its busy state, and a failed Create its alert":** through the e2e hook's failing worker. The focus is on the alert, and the answers are kept.
  - **E2e "every step by keyboard alone, Enter submits each step".**
  - **E2e "the dialog at 375 px":** no horizontal scroll, the actions are reachable, and the rows are at least 2.5rem on a coarse pointer.
  - **E2e "the language switch changes every text and keeps the answers".**
  - **E2e "axe on steps 2 and 3"**, not in WebKit.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement as the design's "UX review result" says:**
  - **The week.** It is seven `RadioGroup`s with frei, halb and ganz.
  - **The smallest leave unit.** Its options say what each one allows, with half days first, and a hint names the contract.
  - **The 24 and 31 December box** goes on step 2.
  - **The period.** The presets carry their range, the year is a `Select`, and from October a hint names the default.
  - **The summary** of the earlier answers sits above Plan anlegen.
  - **Create's busy state** is "Wird angelegt …", with Back disabled.
  - **The alert texts** for `setup`, `sourceDays`, `tooLarge` and `other` follow P12.

- [x] **Step 4: Run them to verify they pass.**

- [x] **Step 5: Commit A, the move.** Move these parts of `docs/SPEC.md` unchanged into the new page `docs/dev/en/reference/new-plan.md`:
  - "First start", steps 2 to 6, with step 1 only as far as New is concerned;
  - "Work week per country", the first bullet;
  - "Region tree and German special cases".

  From rule set and the week start stay planned. Update the status lines and the rows in issue 0055 (move the spec into the docs). Run `nice -n 19 npm run check`. Subject: "Move the first-start setup rules from the spec".

- [x] **Step 6: Commit B.** Commit the code, and rewrite the moved text as the reference for New: its three steps, its checks, its focus and Enter, its texts, and the kept answers. The reasons go to `file-operations-choices.md`:
  - three steps, not five;
  - the default year;
  - no save at Create;
  - the legal wording.

  Run `nice -n 19 npm run check`. Subject: "Create a plan with the New dialog's Empty steps".

### Task 6: The landing of a new plan

**Files:**
- Create: `src/ui/files/FirstSaveNote.svelte`
- Modify:
  - `src/ui/App.svelte` (the title "• Neuer Plan – restlos")
  - `src/ui/screens/Toolbar.svelte` (the status line "Noch nicht gespeichert"; the heading "Urlaubsplan" without a contract name)
  - `src/ui/screens/MainScreen.svelte` and the hint line (the resting text)
  - `src/ui/state/app.svelte.ts` (`app.isNew`: true from Create until the first save)
  - `src/ui/i18n/*.json`
  - `e2e/new.spec.ts`
  - the gallery's file status section, if the toolbar heading changes its screenshots
  - `docs/dev/en/reference/file-operations.md` ("Unsaved state"), `screen-sizes.md` (a row "First-save note" under "Download note"), `calendar-interaction.md` (the resting text)
- Test: `tests/ui-dom/state/app.test.ts`, `e2e/new.spec.ts`

**Interfaces:**
- Consumes: Task 3's never-saved state, which changes here from the Save as suggestion to "Neuer Plan".
- Produces: `app.isNew: boolean`.

- [x] **Step 1: Write the failing tests:**
  - **Unit:**
    - `isNew` is true after `createPlan` and false after the first successful save, a download included.
    - It is false for an opened file and for the example.
  - **E2e:**
    - **The landing:**
      - the title is "• Neuer Plan – restlos";
      - the status line says "Noch nicht gespeichert";
      - the heading is "Urlaubsplan";
      - the first-save note shows, with its "Speichern…" button;
      - the hint line shows the resting text.
    - **"Speichern…" saves:** in Chromium through the stubbed save picker, in Firefox as a download. Afterwards the note is gone and doesn't come back after a change.
    - **The first booking** replaces the resting text.
    - **The download note and the first-save note** never show together.
    - **A plan file without a contract name** shows "Urlaubsplan" as its heading.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.**
  - The note sits in the flow under the toolbar, as the download note does: `role="note"`, with no close button.
  - The resting text comes in pointer, touch and keyboard variants, chosen as the touch selection mode chooses. It is announced once through the hint line's live region.

- [x] **Step 4: Run them to verify they pass.**
  - Rewrite only the baselines that the heading change touches. Read each one.

- [x] **Step 5: Docs, check and commit.**
  - Issue 0024 (UX proposals for the UI branch), proposal 1, is recorded as changed: a first-save note instead of a save at Create.
  - Run `nice -n 19 npm run check`. Subject: "Show a new plan as new until its first save".

### Task 7: New on the start screen, in the File menu and in the More menu

**Files:**
- Modify:
  - `src/ui/screens/StartScreen.svelte` (the buttons, their line, the language switch), `src/ui/screens/Toolbar.svelte`
  - `src/ui/i18n/*.json`
  - `e2e/new.spec.ts`, `e2e/start.spec.ts`, `e2e/toolbar.spec.ts`
  - `docs/dev/en/reference/start-screen.md`, `controls.md`, `file-operations.md`
  - `docs/dev/en/explanation/ui-principles.md` (the start screen's primary button)
  - `docs/SPEC.md`, `issues/0055-…`
- Test: the e2e specs above, and the gallery baselines of the start screen and the toolbar menus.

**Interfaces:**
- Consumes: Task 3's `fileCommands.newPlan`.

- [x] **Step 1: Write the failing e2e tests:**
  - **The start screen:**
    - its buttons are "Neuer Plan" (primary), "Datei öffnen" and "Beispiel ansehen", with the line under them;
    - exactly one of them is primary;
    - the language switch changes the language.
  - **New from the start screen** opens the dialog. Cancel returns the focus to "Neuer Plan".
  - **The menus.** The File menu has "Neuer Plan…" first. On the compact toolbar at 375 px, the More menu has "Neuer Plan…" before "Öffnen".
  - **With unsaved changes:**
    - New asks first.
    - "Nicht speichern" opens the dialog, and Cancel there keeps the plan on screen with its changes.
    - "Speichern" saves, then opens the dialog.
    - Cancel keeps everything.
  - **Task 4's test hook** is replaced with the button.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.** From a menu, close the menu first and focus its button, as `fromMenu` does.

- [x] **Step 4: Run them to verify they pass.** Rewrite only the baselines that the new buttons and menu entries change, and read each one.

- [x] **Step 5: Commit A, the move.** Move these parts of `docs/SPEC.md` unchanged:
  - the Empty part of the New row of "File operations", and "New asks 'Save / Don't save / Cancel'", into `file-operations.md`;
  - "First start" step 1, into `start-screen.md`.

  Update the status lines and issue 0055. Run `nice -n 19 npm run check`. Subject: "Move the New command's rules from the spec".

- [x] **Step 6: Commit B.** Commit the code and the rewrite, including that "Don't save" before New discards nothing until Create. Run `nice -n 19 npm run check`. Subject: "Add New to the start screen and the menus".

### Task 8: Text drops into fields

**Files:**
- Modify:
  - `src/ui/files/FileLayer.svelte`, and `src/ui/files/picker.ts` if the decision lives there
  - `tests/ui/files/picker.test.ts`
  - `e2e/new.spec.ts`
  - `docs/dev/en/reference/file-operations.md`, "Drop"
  - `issues/0068-…`

**Interfaces:**
- Produces: `dropForField(target: EventTarget | null, transfer): boolean` in `picker.ts`, beside `carriesFiles`.

- [x] **Step 1: Write the failing tests:**
  - **Unit:**
    - `dropForField` is true for a text input, a textarea and a contenteditable target when the drop carries no files;
    - it is false when the drop carries files, and false for a button.
  - **E2e, a synthetic drop of the text "30" on the allowance field:**
    - the field holds the text;
    - no refusal shows;
    - the URL doesn't change.
  - **E2e, a drop of a file on the field** opens the file, with the prompt first.

- [x] **Step 2: Run them to verify they fail.**

- [x] **Step 3: Implement.** `dragover` and `drop` leave a text drop on an editable field to the browser. Every other drop stays caught.

- [x] **Step 4: Run them to verify they pass.**

- [x] **Step 5: Docs, issue and commit.**
  - "Drop" in `file-operations.md` states the exception.
  - Issue 0068 (text drops into text fields) is closed: `status: done`, `closed:`, `branch: wp-new-plan`.
  - Run `nice -n 19 npm run check`. Subject: "Leave a text drop on a field to the browser".

### Task 9: The glossary, the issues and the full e2e run

**Files:**
- Modify:
  - `docs/dev/en/reference/glossary.md`
  - `src/ui/i18n/*.json` (issue 0057), and the screenshots that change with it
  - `issues/0048-…`, `issues/0057-…`, `issues/0059-…`, `issues/0067-…`
  - `docs/dev/en/reference/new-plan.md`, if the run finds a gap

- [x] **Step 1: The glossary.**
  - Add the rows "Zeitraum" / "Period" (the months a plan covers, at most 36) and "Arbeitsort" / "Place of work" (where local rules apply, not the place of residence).
  - Add the rule that a short UI label may stand for its term where space is tight.

- [x] **Step 2: Issue 0057** (UI texts differ from the glossary terms), following `docs/dev/en/howto/ui-texts.md`:
  - "Taken" keeps the day detail's "Urlaub" / "Leave" under the short-label rule;
  - the English "Leave in another plan" becomes "Leave from another plan";
  - "Kalender" / "Calendars" in the day detail becomes "Kalenderquellen" / "Calendar sources".

  Rewrite only the screenshots that these texts change, and read each one. Close the issue.

- [x] **Step 3: Issue 0048** (a calendar key for finer leave steps, and the smallest leave unit in the contract dialog). Tick the smallest leave unit criterion as far as New goes, and note that the Plan settings dialog is to come.

- [x] **Step 4: Issues 0059 and 0067.**
  - Issue 0059 (checks before the first publication): add the legal check of "gilt an meinem Arbeitsort" ("applies at my place of work").
  - Issue 0067 (manual checks of opening and saving files): add the human checks of New:
    - Orca on the step headings;
    - a real phone with its keyboard;
    - Firefox ESR's first-save download.

- [x] **Step 5: Run the full e2e suite:** `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e`.
  - Expected: PASS in Chromium, Firefox and WebKit.
  - Repeat a timed-out test alone before you count it as a failure.

- [x] **Step 6: Check and commit.** Run `nice -n 19 npm run check`. Subject: "Add the New terms to the glossary, align three UI texts with it, and update the issues of New".

### After Task 9: the click-through

Before the final review, an agent drives the built dialog and the landing in headless Chromium and Firefox. It follows section 5 of the UX review (`docs/superpowers/specs/2026-11-21-new-plan-ux-review.md`):
- screenshots;
- the keyboard alone;
- 375 px;
- a coarse pointer.

Its findings go into the final review's fix wave.
