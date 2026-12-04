<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Calendar sources: New's calendar step Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A box on New's last step, "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien", makes Create open Kalenderquellen on the new plan. The hint line's resting text waits until no dialog is open, and only the plan's first leave change ends it.

**Architecture:**
- **Task 1** finishes the import page and the add area from the last plan's re-review.
- **Task 2** changes the resting text's rule:
  - a reactive count of open modal dialogs, raised and lowered by `Dialog.svelte` and `Sheet.svelte`;
  - a sticky `app.leaveChanged`;
  - `HintLine.svelte` reading both.
- **Task 3** builds the hand-over:
  - the box's state for one New run, and the flag that Create turns it into, both in `app.svelte.ts`;
  - the main screen's `createdPlans` effect, which opens Kalenderquellen with the toolbar's heading as the opener;
  - the dialog's "Plan angelegt" paragraph.
- **Task 4** puts the box on the three pages: Empty's last step, a rule set's last step and the next period's page. It also writes the docs and the e2e tests that run from New to an imported source.

**Tech Stack:** TypeScript, Svelte 5, Vitest, Playwright, axe, ICU MessageFormat catalogs.

**Spec:** `docs/superpowers/specs/2026-11-22-calendar-sources-design.md`. The relevant parts:
- "Approaches" → "New's calendar step";
- call 14 and call 15;
- the user flow "New's calendar step";
- the end of "Plan 4 result", "For the next plans", which gives the carry task.

The plan's own UX review is `docs/superpowers/specs/2026-11-23-calendar-sources-new-ux-review.md`, problems P1–P9 and decisions N1–N10. All ten decisions are adopted, and the exact texts below are its texts. Where it and call 14 differ, the review holds:
- the next period's page gets the box (N6);
- source and settings edits don't end the resting text (N2).

## Global Constraints

- **Where to work:** the checkout `/home/ai/Projekte/restlos-urlaubsplaner`, branch `calendar-sources-new`, made from `wp-calendar-sources`. Don't switch branches, and don't create branches or worktrees.
- **Subagents:** implementers and reviewers run on Opus at medium effort. Every dispatch prompt names the branch and the directory and repeats these constraints.
- **Commands:**
  - Run tools only through npm scripts (`npm run …`, `npm test`). A single test file: `npm test -- tests/<path>.test.ts`.
  - Never `npx` in any form, not even `npx --no-install`. No `npm exec`, no `node_modules/.bin` calls, and **never `node scripts/…`, not even for a read-only check**. When no npm script fits, report NEEDS_CONTEXT instead of finding another way.
  - Never `git stash` (not even `git stash list`), `git reset` or `git checkout -- <file>`.
  - Run e2e specs at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> [--project=<chromium|firefox|webkit>] [-g "<title>"]`. `npm run test:e2e -- <spec>` reaches only the WebKit run, so don't use it for one spec. Every wait for a browser event starts before the action that triggers it.
  - Run the full check as `nice -n 19 npm run check`. It must pass before every commit.
- **Packages:** never add, remove or update one.
- **Commits:**
  - Commit on the branch only. Never push, tag or sign.
  - Run `git add <files>` as its own Bash call. Then run, as its own Bash call: `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.
  - Subjects are plain sentences.
- **Never touch:** `docs/superpowers/` (except this plan's checkboxes, which the controller ticks), `tests/perf/baseline.json`, `.claude/`. Never run `npm run perf -- --update`. Never `--update-snapshots` other than `=missing` for new screenshots.
- **Engine and page:** the page computes nothing about the plan itself; the worker does. Reading a count the worker sent, such as `meta.sources.length`, is not computing.
- **i18n:**
  - Every user-visible text goes through both catalogs in the same commit, in ICU MessageFormat with `plural` for counts. Don't put sentences together from separate keys, and don't use `#`: pass the formatted count as an argument.
  - Follow `docs/dev/en/howto/ui-texts.md` and the glossary. German uses informal "du".
- **Sizes:** rem for font sizes, spacing, anything that holds text and breakpoints; px only for borders, outlines, shadows and marks up to 16 px. Styles go in `@layer components`, with logical properties.
- **Browsers:** everything works in the Firefox ESR, with native form elements.
- **Accessibility:**
  - Every field has a visible label. Hints and errors are tied to their field with `aria-describedby`, and an invalid field has `aria-invalid="true"`.
  - Everything works by keyboard alone, and axe finds no violation.
- **Svelte:** for every new or changed component, look up the Svelte 5 docs with the Svelte MCP server and run its `svelte-autofixer` on the whole file until it reports no issue. `npm run typecheck` is the authority; the editor's diagnostics may be stale.
- **REUSE:** every new file gets the SPDX header of its kind, or a `REUSE.toml` entry.
- **Docs rule:**
  - A feature commit updates the reference pages its task names.
  - Normative statements go to reference pages, and reasons to explanation pages.
  - Nothing outside `issues/` cites `docs/SPEC.md`. No part of `docs/SPEC.md` describes this feature, so nothing moves.
- **Repository text stands on its own:** no pointers to chats, reviews, `docs/superpowers/`, "N", "P" or "D" numbers or "Review Focus" items. An issue number always gets a short description next to it.

## Decisions this plan makes

Each one can be undone and keeps to the design or the UX review.

- **Leave change:**
  - `app.leaveChanged` becomes true after a successful `apply`, and stays true until the next plan is accepted (`#accept`).
  - An undo or redo can't be a plan's first leave change: the history starts afresh at `#accept`, so a leave step in it comes from an `apply` since then. The worker isn't asked.
- **The modal count** lives in a small module of the controls, `src/ui/controls/modals.svelte.ts`. Every `<dialog>` opened with `showModal()` counts, the details sheet too: the page behind each of them is inert.
- **The box's state** is one value per New run in `app.svelte.ts`, never in `newAnswers` and never stored in the browser.
- **The "Plan angelegt" paragraph** names the rule set's sources only after a Create from a rule set. After the next period, the box's own hint has already said what to do with the copied sources.
- **The issue for copied iCal sources** (N6) is a new issue, not a criterion of issue 0010 (iCal import and export of calendar sources). "Update source" there is one way to fix it; the row's notice is another.

## Review Focus

- **A screen reader user who checks the box and adds nothing.** After Escape, the toolbar's heading has the focus and the resting text is announced, once (Task 2 ui-dom test, Task 4 e2e).
- **A source added in the hand-over, then the dialog closed.**
  - The hint line shows the resting text, not "„…“ hinzugefügt. …".
  - Ctrl+Z announces "Rückgängig: Hinzufügen von „…“. …".
  - The first booking ends the resting text, and it stays ended after that booking is undone (Task 2 e2e).
- **Kalenderquellen opened from "Plan" before, then New with the box.** Escape returns the focus to the toolbar's heading, not to "Plan" (Task 3 ui-dom test, Task 4 e2e).
- **A failed Create with the box checked.** The alert takes the focus, nothing opens, and the box stays checked. The next successful Create opens the dialog (Task 3 state test, Task 4 e2e).
- **The next period with a copied iCal source.** The box and its hint show, and the box also acts when the primary is "Ohne diesen Urlaub anlegen" (Task 4 e2e).

---

### Task 1: The import page's adding order and the add area while a file is read

**Files:**
- Modify:
  - `src/ui/plan/sources/ics-page.svelte.ts` (`add()`'s order, the no-events error, the add from an earlier opening), `IcsPage.svelte`, `ReadWindow.svelte`;
  - `src/ui/plan/sources/other-page.svelte.ts` (the add from an earlier opening), `SourcesDialog.svelte`;
  - `src/ui/controls/Button.svelte`, `src/ui/controls/control.css`;
  - `src/ui/i18n/de.json`, `src/ui/i18n/en.json`;
  - `docs/dev/en/reference/calendar-sources.md` ("Dialog", "Adding"), `docs/dev/en/reference/controls.md` ("Buttons");
  - `issues/0085-manual-checks-of-the-kalenderquellen-dialog.md`.
- Test: `tests/ui-dom/plan/sources/ics-page.test.ts`, `other-plan.test.ts`, `sources.test.ts`, `e2e/calendar-sources.spec.ts`.

**Interfaces:**
- **Consumes:**
  - `SourcesPage.picking`, `startPick` and `endPick`, and the opening ticket that `reset()` bumps (`sources.svelte.ts`);
  - `IcsPageState.add()` and `focus`;
  - `OtherPageState.submit()`.
- **Produces:**
  - `Button`'s new prop `ariaDisabled?: boolean`. It sets `aria-disabled="true"` and ignores clicks while true, and it takes the disabled look.
  - `IcsPageState.noneError: boolean`: true after a "Hinzufügen" on a page without groups, false again once the months change.

- [x] **Step 1: Write the failing tests:**
  - **ui-dom (`ics-page.test.ts`):**
    - **"a page without groups asks for other months before the meaning":** no groups and no type chosen; `add()` sets `focus` to `"months"`, `typeError` stays `undefined`, `noneError` is `true`, and nothing is sent.
    - **"the no-events error goes when the months change":** after that, a change of a month sets `noneError` back to `false`.
    - **"with groups, the meaning still comes first":** groups and no type chosen; `add()` sets `typeError` and the focus `"type"`.
    - **The DOM:** with `noneError`, the first "Monat" select has `aria-invalid="true"`, and the line "In diesen Monaten gibt es keine Termine. Wähle andere Monate." has the error style class the months' errors use.
  - **ui-dom (`sources.test.ts`):**
    - **"a focused add button keeps the focus while its file is read":**
      1. Focus "Aus iCal-Datei…" and start a pick that waits.
      2. `document.activeElement` is still that button, with `aria-disabled="true"` and without `disabled`.
      3. A click on it doesn't open a second picker: spy on the input's `click`.
    - **At 50 sources** the buttons have `disabled`, not `aria-disabled`.
  - **ui-dom (`ics-page.test.ts` and `other-plan.test.ts`):** **"an add of an earlier opening changes nothing in the current one":**
    1. Start an add and hold its answer.
    2. Close the dialog and open it again (`reset()`).
    3. Answer the add.
    4. The page stays `"list"`, the focus target stays unset, and the live line stays empty.
  - **e2e (`calendar-sources.spec.ts`):** change the existing no-groups step:
    1. Press "Hinzufügen" with no type chosen.
    2. The first "Monat" has the focus, with `aria-invalid="true"`.
    3. The radio group shows no error.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
  - **`add()` checks in the reference's order:**
    1. the months' error;
    2. a group at all;
    3. a meaning;
    4. a checked group;
    5. a name.
  - **The text:** `sources.ics.noneInMonths` becomes "In diesen Monaten gibt es keine Termine. Wähle andere Monate." ("There are no events in these months. Choose other months."). It shows in the error style while `noneError` is true.
  - **While picking**, every add button gets `ariaDisabled`. At 50 sources they keep `disabled`.
  - **`control.css`** styles `.control[aria-disabled="true"]` exactly as `.control:disabled`, and the `:hover`/`:active` rules exclude it.
  - **Both add paths** check the opening ticket after their `await`. An answer from an earlier opening calls neither `show()` nor `announce`, and doesn't set `focus`. Its result still goes to the earlier opening's close, as "Opening" says.
- [x] **Step 4: Docs and issue.**
  - **`calendar-sources.md`:**
    - "Dialog": the add area while picking (`aria-disabled`, the focus stays) and the add from an earlier opening.
    - "Adding": check 2 shows the new text as an error, with `aria-invalid` on the first "Monat".
  - **`controls.md` "Buttons":** a button that is unavailable only for a moment uses `aria-disabled`, so it keeps the focus. One that stays unavailable uses `disabled`.
  - **Issue 0085 gains two Orca checks:**
    - a radio group's error is in the fieldset's and in each radio's description: is it read twice when the group is entered?
    - in firefox-esr, does Orca announce the focused add button's change to unavailable and back, and does `aria-busy` on the add area keep the live line's "„{file}“ wird gelesen…" quiet?
- [x] **Step 5: Run the tests, `npm run check` and `calendar-sources.spec.ts` in Chromium, Firefox and WebKit, then commit.** Subject: "Ask for other months before the meaning, and keep the focus on an add button while its file is read".

### Task 2: The resting text waits for the dialogs and outlasts source and settings edits

**Files:**
- Create: `src/ui/controls/modals.svelte.ts`, `tests/ui-dom/controls/modals.test.ts`, `tests/ui-dom/calendar/hint-line.test.ts`.
- Modify:
  - `src/ui/controls/Dialog.svelte`, `src/ui/controls/Sheet.svelte`;
  - `src/ui/state/app.svelte.ts` (`leaveChanged`, the comment on `edit`), `src/ui/calendar/HintLine.svelte`;
  - `docs/dev/en/reference/calendar-interaction.md` ("First steps"), `file-operations.md` ("Unsaved state"), `new-plan.md` ("Create", "Success"), `calendar-sources.md` ("Dialog", "The action").
- Test: `tests/ui-dom/state/app.test.ts`, `e2e/new.spec.ts`.

**Interfaces:**
- **Produces:**
  - `modals` from `src/ui/controls/modals.svelte.ts`, with:
    - `readonly count: number`, reactive;
    - `opened(): () => void`, which raises the count and returns the function that lowers it once.
  - `Dialog` and `Sheet` call `opened()` at `showModal()`, and the returned function at the close and when they are destroyed while open.
  - `app.leaveChanged: boolean`, a `$state`.

- [x] **Step 1: Write the failing tests:**
  - **ui-dom (`modals.test.ts`):**
    - **"two open dialogs count two, and each close lowers by one":** open two `Dialog`s, `count` is 2; close one, 1; destroy the other while open, 0.
    - **"a returned function lowers only once":** calling it twice leaves the count at 0, not −1.
  - **ui-dom (`app.test.ts`):**
    - **"a booking sets leaveChanged":** a new plan, then `apply` → `true`.
    - **"undo of the booking keeps leaveChanged":** then `undo` → still `true`.
    - **"source and settings edits leave it false":** a new plan, an `edit` of a source and a settings `edit`, an undo and a redo of each → `false`.
    - **"opening another plan clears it":** `true`, then open another file → `false`.
  - **ui-dom (`hint-line.test.ts`):** mount `HintLine` with `resting="keyboard"` on a new plan.
    - **"the resting text waits until no modal dialog is open":**
      1. With `modals.count` 1, after two animation frames the live region is empty and `app.restingAnnounced` is `false`.
      2. Lower the count to 0. After two frames the live region holds "Mit Tab kommst du in den Kalender. …" and `restingAnnounced` is `true`.
    - **"a quiet source result doesn't displace it":** `app.status` a source result (`announces` false) → the line shows the resting text, not the result.
    - **"an announced status shows in its place":** `app.status` `{ kind: "undo", step: { kind: "sourceAdd", … } }` → the line shows "Rückgängig: Hinzufügen von „…“. …".
    - **"after the first leave change the quiet result shows":** `app.leaveChanged` `true` and the same source status → the line shows the result, quietly, as today.
  - **e2e (`new.spec.ts`):** **"source edits on a new plan keep the resting text":**
    1. Create a plan from Empty.
    2. "Plan" → "Kalenderquellen…", then add `e2e/fixtures/kmk.ics` as "Nur anzeigen", then close.
    3. The hint line shows the resting text. Its live region holds no "hinzugefügt".
    4. Ctrl+Z announces "Rückgängig: Hinzufügen von „…“", and Ctrl+Y announces "Wiederholt: …".
    5. Book a day: the resting text is gone.
    6. Undo the booking: the resting text doesn't come back.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
  - **`HintLine`:**
    - `restingText` is empty unless `app.isNew && !app.leaveChanged`.
    - While it isn't empty, the line shows:
      1. the preview (`app.hint`);
      2. else an announced status;
      3. else the resting text.
    - A status for which `announces` is false is not shown then.
    - The effect that puts the resting text into the live region runs only while `modals.count === 0`. It sets `restingAnnounced` a frame after that.
  - **The comment on `app.edit`** says what the line shows after a source edit on a new plan and on any other plan.
- [x] **Step 4: Docs.**
  - **`calendar-interaction.md` "First steps":**
    - the resting text shows until the plan's first leave change, made, undone or redone;
    - preview, then announced status, then resting text;
    - a calendar source's result doesn't replace it;
    - it is announced a frame after the last modal dialog closes.
  - **`file-operations.md` "Unsaved state":** the bullet on a new plan says "until its first leave change".
  - **`new-plan.md` "Create" → "Success":** the same.
  - **`calendar-sources.md` "The action":** after the close, the hint line shows the last result, except on a new plan before its first leave change, where the resting text stays.
- [x] **Step 5: Run the tests, `npm run check` and `new.spec.ts`, `status.spec.ts`, `screen-reader.spec.ts` and `calendar-sources.spec.ts` in Chromium and Firefox, then commit.** Subject: "Keep a new plan's resting text through source and settings edits, and announce it once no dialog is open".

### Task 3: Create hands the new plan to Kalenderquellen

**Files:**
- Modify:
  - `src/ui/state/app.svelte.ts` (the box's state for the run, the hand-over flag);
  - `src/ui/screens/MainScreen.svelte` (the `createdPlans` effect), `src/ui/plan/commands.svelte.ts`, `src/ui/App.svelte`;
  - `src/ui/plan/sources/SourcesDialog.svelte`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`;
  - `docs/dev/en/reference/calendar-sources.md` ("Dialog", "Opening").
- Test: `tests/ui-dom/state/app.test.ts`, `tests/ui-dom/plan/sources/sources.test.ts`.

**Interfaces:**
- **Consumes:** `NewWay` (`"next" | "empty" | "ruleSet"`), `#created`, `startNew`, `cancelNew`, `leaveForRuleSet`, `planCommands.openSources(opener)`.
- **Produces:**
  - **`app.newSources: boolean`**, a `$state`: the box's state for the New run, which Task 4's boxes bind to.
    - Kept: Back, Next, the ways-in page, a failed Create, and the "Aus Regelwerk…" hand-off with its open dialog and its Cancel back to the ways.
    - Set to `false`: `startNew()`, `cancelNew()` other than through `leaveForRuleSet`, and a successful Create.
  - **`app.sourcesAfterCreate: NewWay | undefined`**: `#created` sets it to the way of the Create when `newSources` was true, and sets `newSources` to `false`. The main screen takes it and clears it.
  - **`planCommands.openSources(opener: HTMLElement, created?: NewWay): void`** and **`planCommands.sourcesCreated: NewWay | undefined`**: set by that call, cleared by `closeSources()` and by every opening without `created`.
  - **`SourcesDialog`'s new prop `created?: NewWay | undefined`.**

- [x] **Step 1: Write the failing tests:**
  - **ui-dom (`app.test.ts`):**
    - **"the box lasts for the New run":** set `newSources`, go Back and Next, then go to "Aus Regelwerk…" and cancel its picker → still `true`.
    - **"Cancel and a fresh New drop it":** Cancel → `false`; set it again, `startNew()` → `false`.
    - **"a failed Create keeps it":** a Create that the worker refuses → still `true`, and `sourcesAfterCreate` stays `undefined`.
    - **"a successful Create turns it into the hand-over":**
      - Create from Empty → `sourcesAfterCreate` is `"empty"` and `newSources` is `false`;
      - from a rule set → `"ruleSet"`;
      - from the next period and from a held file → `"next"`;
      - without the box → `undefined`.
  - **ui-dom (`sources.test.ts`):**
    - **"an opening from Create focuses Aus iCal-Datei…":** with `created="empty"`, "Aus iCal-Datei…" has the focus. A paragraph under the live line says "Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist.". Its id comes first in the button's `aria-describedby`, before the empty paragraph's.
    - **"from a rule set it counts the rule set's sources":** with `created="ruleSet"` and two sources, the paragraph ends "2 Kalenderquellen kommen aus dem Regelwerk."; with one, "Eine Kalenderquelle kommt aus dem Regelwerk.".
    - **"at 50 sources the title takes the focus":** with `created="ruleSet"` and 50 sources, the title has the focus.
    - **"the paragraph is for that opening only":** after a change to the import page and back, it is gone. In the next opening without `created`, the title takes the focus and there is no paragraph.
    - **"Escape returns the focus to the heading":** open with the heading as opener and `created`, after an earlier opening from another opener; Escape → the focus is on the heading.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
  - **The main screen's `createdPlans` effect** focuses the toolbar's heading after its `tick()`, as today. Then, when `app.sourcesAfterCreate` is set, it takes the value, clears the flag, and calls `planCommands.openSources(heading, way)`. So the heading is both the opener and the element that had the focus.
  - **`App.svelte`** passes `created={planCommands.sourcesCreated}`.
  - **`SourcesDialog`** sets `initialFocus` to "Aus iCal-Datei…" for that opening when it is enabled, else it leaves the title focus.
  - **The paragraph** (`sources.created`) shows only on the list of that opening. It isn't a live region.
  - **Texts:**
    - `sources.created`, German: "{count, plural, =0 {Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist.} one {Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist. Eine Kalenderquelle kommt aus dem Regelwerk.} other {Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist. {n} Kalenderquellen kommen aus dem Regelwerk.}}";
    - English: the same shape with "Plan created. It isn't saved yet; save it when you're done.", "One calendar source comes from the rule set." and "{n} calendar sources come from the rule set.";
    - `count` is the plan's number of sources after a Create from a rule set, else 0. `n` is that number formatted.
- [x] **Step 4: Docs.** `calendar-sources.md` "Dialog":
  - "Opening" gains the opening from Create: the opener is the toolbar's heading, and the focus goes to "Aus iCal-Datei…", or to the title at 50 sources;
  - the paragraph and its place in the button's description.
- [x] **Step 5: Run the tests, `npm run check` and `calendar-sources.spec.ts` in Chromium, then commit.** Subject: "Open Kalenderquellen from the toolbar's heading after a Create that asks for it".

### Task 4: The box on New's last step and on the next period's page

**Files:**
- Modify:
  - `src/ui/files/NewDialog.svelte` (Empty's and the rule set's last step), `src/ui/files/new/NextPage.svelte`;
  - `src/ui/i18n/de.json`, `src/ui/i18n/en.json`;
  - `docs/dev/en/reference/new-plan.md`: "Period and allowance", "Summary from a rule set", "Create from a rule set", "Next period", "Create of the next period", "Create" and "Kept answers";
  - `docs/dev/en/reference/glossary.md`, only if the how-to's glossary check asks for it.
- Create: a new issue, the next free number (0086 unless taken): "A copied iCal source says when it has no events in the new period".
- Test: `e2e/new.spec.ts`, `e2e/new-rule-set.spec.ts`, `e2e/new-next.spec.ts`, and `e2e/a11y.spec.ts` if it covers New's last step.

**Interfaces:**
- **Consumes:** `app.newSources` and the hand-over from Task 3.
- **Produces:** the box `Checkbox` bound to `app.newSources` on:
  - Empty's last step;
  - a rule set's last step;
  - the next period's page.

- [x] **Step 1: Write the failing tests (e2e):**
  - **`new.spec.ts`:**
    - **"the box on the last step opens Kalenderquellen after Create":**
      1. From the start screen's "Neuer Plan", go to Empty's last step. The box "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien" is unchecked, after the summary and before the actions, and describes itself with "Kalenderquellen zeigen Termine aus einer Datei im Kalender, etwa aus einer iCal-Datei (.ics). Das geht auch später über „Plan“ → „Kalenderquellen…“.".
      2. Check it and press Enter in the step.
      3. The dialog "Kalenderquellen" is open, with the focus on "Aus iCal-Datei…" and the paragraph "Plan angelegt. …".
      4. Pick `kmk.ics`, add it as "Nur anzeigen", and press Escape.
      5. The focus is on the toolbar's heading, and the hint line's live region holds the resting text.
    - **"with the box and nothing added, Escape announces the resting text once".**
    - **"the box lasts through Back and Next and goes with Cancel":** check it, Zurück, Weiter → checked; Cancel, then New again → unchecked.
    - **"a failed Create keeps the box and opens nothing":** extend "Create shows its busy state, and a failed Create its alert". After the failure the box is still checked and no dialog "Kalenderquellen" is open.
    - **"an earlier opener doesn't take the focus back":**
      1. On a plan, open "Plan" → "Kalenderquellen…" and close it.
      2. Run New with the box.
      3. Press Escape in Kalenderquellen.
      4. The focus is on the toolbar's heading, not on "Plan".
  - **`new-rule-set.spec.ts`:** **"from a rule set with sources, the paragraph counts them":** use the rule set fixture with calendar sources, or add one to `e2e/fixtures/` under its `REUSE.toml` entry.
  - **`new-next.spec.ts`:**
    - **"the next period's page has the box with its hint":** the box with "Eine Kalenderquelle aus einer iCal-Datei hat nur die Termine der Monate, die beim Import gelesen wurden; regelmäßige Wiederholungen gehen weiter. Für den neuen Zeitraum fügst du die Datei, zum Beispiel die Schulferien, noch einmal hinzu.".
    - **"the box acts on Ohne diesen Urlaub anlegen":** with the box checked, "Ohne diesen Urlaub anlegen" creates and opens Kalenderquellen.
  - **At 375 px:** the box's row wraps without horizontal scroll, and axe finds no violation on the last step with the box.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement.**
  - **On Empty's and a rule set's last step**, the box sits after the step's `<fieldset>`, inside its `<form>`. So Enter in it creates, and it is the last control before the actions. It is not part of the summary.
  - **On the next period's page**, it sits after the fieldset, inside the form, with its own hint.
  - **Each box** is a `Checkbox` whose hint is tied by `aria-describedby`.
  - **Texts:**
    - `new.sources.after`: "Danach Kalenderquellen hinzufügen, zum Beispiel Schulferien" / "Then add calendar sources, for example school holidays".
    - `new.sources.afterHint`: "Kalenderquellen zeigen Termine aus einer Datei im Kalender, etwa aus einer iCal-Datei (.ics). Das geht auch später über „Plan“ → „Kalenderquellen…“." / "Calendar sources show events from a file in the calendar, such as an iCal file (.ics). You can also do this later through “Plan” → “Calendar sources…”."
    - `new.nextPeriod.sourcesHint`: "Eine Kalenderquelle aus einer iCal-Datei hat nur die Termine der Monate, die beim Import gelesen wurden; regelmäßige Wiederholungen gehen weiter. Für den neuen Zeitraum fügst du die Datei, zum Beispiel die Schulferien, noch einmal hinzu." / "A calendar source from an iCal file holds only the events of the months read at the import; regular repeats go on. For the new period, add the file again, for example the school holidays."
- [x] **Step 4: Docs and issue.**
  - **`new-plan.md`:**
    - the box on each last step and on the next period's page, with its place and default;
    - what Create does with it, including the held file's "Ohne diesen Urlaub anlegen";
    - its lifetime in "Kept answers": kept for the run, never kept across a Cancel.
  - **The new issue** follows `issues/_template.md`:
    - **The problem:** a copied iCal source of single events has none in the new period, and its row and the legend don't say so.
    - **The options:** a notice in the row; issue 0010's "Update source" (iCal import and export of calendar sources) replacing it.
    - **A recommendation.**
- [x] **Step 5: Run the tests, `npm run check` and `new.spec.ts`, `new-rule-set.spec.ts`, `new-next.spec.ts`, `calendar-sources.spec.ts` and `a11y.spec.ts` in Chromium, Firefox and WebKit, then commit.** Subject: "Offer Kalenderquellen after Create on New's last step and on the next period's page".
