<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Bundled Rule Sets: New Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** New's ways-in page offers "Regelwerk von restlos"; its page lists the six rule sets from restlos with their basis, version, checked date and the warning, and Continue leads into the steps of a plan from that rule set.

**Architecture:** A page module reads the `rule-sets` data block into typed entries; the app state gets a `bundled` way and mode, a choice and an open through the worker's `engine.open`, which yields the existing rule set mode with a `bundled` key; a new `BundledPage.svelte` renders the list in the New dialog, which also renames the file's way and marks the summary's row. Docs, help and e2e follow.

**Tech Stack:** Svelte 5, TypeScript, Vitest (with the DOM tests' `FakeWorker`), Playwright, ICU catalogs, Markdown help.

**Spec:** `docs/superpowers/specs/2026-12-01-bundled-rule-sets-design.md` ("The way", "The list page", "The steps", "Docs", "Checks and tests", "Calls" with "Calls made while planning Plan 2 (New)"). UX review: `docs/superpowers/specs/2026-12-01-bundled-rule-sets-ux-review.md`.

## Global Constraints

- Branch `bundled-rule-sets-new` in `/home/ai/Projekte/restlos-urlaubsplaner`; no other branch, no worktree.
- A bundled rule set has the steps, checks, Create and plan of the same file picked through the file's way. It differs only in: Back from its first step and the dead worker's "Zurück" return to the list page; the summary's "Regelwerk" row has a mark; a failed open shows on the list page.
- UI texts only through `src/ui/i18n/de.json` and `en.json`, both in the same commit (`docs/dev/en/howto/ui-texts.md`): ICU, no concatenated sentences, German "du", English sentence case; glossary terms (`docs/dev/en/reference/glossary.md`). No `{@html}`; links are plain `<a href target="_blank" rel="noreferrer">`.
- Sizes in rem (px only for borders, outlines, shadows and marks up to 16 px); only features of the current Firefox ESR.
- Svelte components: run the Svelte MCP server's autofixer on every new or changed component, and fix language-server diagnostics in touched files.
- User docs: English in `docs/user/en/`, German at the same path in the same commit; after a checked German page, `npm run help:sync -- de <page>`; `npm run help:topics` after an anchor change. Developer docs in English; reference states what is built; no pointers to plans, reviews or `docs/superpowers/`; docs never cite `docs/SPEC.md`; an issue number carries a short description.
- Commands: npm scripts only, never `npx`, `npm exec` or `node_modules/.bin`; one check, build or test suite at a time, `free -m` first, none under 3 GB available; e2e at low priority: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <spec> …`. `npm run check:fast` before each commit of a task, `npm run check` before its last.
- Git: `git add` in its own Bash call, then `git commit -m … -m … -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call; never `git stash`, `git reset`, `git checkout --`, `git restore`, `git show HEAD:<path> > <path>`; never push, tag, sign or amend.

## Review Focus

1. A data block that is missing, not JSON or holds a malformed entry (a reference without `checked`, a name that isn't a text): the page must list the good entries, hide the way when none is left, and log once; never throw. Task 1 tests each case.
2. The radio choice changed while "Weiter" waits for the worker: the old worker's late answer must not open the old rule set. Task 2 tests it with a held `open`.
3. Back from the rule set's first step, then "Weiter" again on the same choice: a fresh worker opens it again, and Empty's setup data still loads for "Leerer Plan". Task 2 tests the round trip.
4. A rule set with a state (Metall-Elektro BW) against one without (Banken): the step count, the place line on the list and the summary's marks. Task 6's e2e covers both.
5. Keyboard and screen reader use of the list: arrow keys read only names and the checked line (the details are not part of a radio's description), the field error moves the focus to the group, and the footer's status and alert are announced. Task 4 sets the attributes, Task 6's e2e asserts the focus and axe finds nothing.

---

### Task 1: Read the `rule-sets` block in the page

**Files:**
- Create: `src/ui/files/new/bundled.ts`
- Modify: `src/ui/files/new-bases.ts` (export `textIn`, line 180)
- Test: `tests/ui/files/bundled.test.ts` (pure reader), `tests/ui-dom/files/bundled.test.ts` (the DOM block)

**Interfaces:**
- Consumes: the block written by `embedRuleSets` in `scripts/build/vite-restlos.ts` (`[{ key, file }]`, `file` a parsed rule set); `Text` from `src/engine/file/types.ts`; `dayFromIso` and `DayNumber` from `src/engine/days.ts`.
- Produces, in `src/ui/files/new/bundled.ts`:
  - `export const RULE_SETS_BLOCK_ID = "rule-sets";` (the build's id; the page can't import the build script)
  - `export interface BundledReference { readonly title: Text; readonly version: Text; readonly url: string; readonly checked: DayNumber }`
  - `export interface BundledRuleSet { readonly key: string; readonly fileName: string; readonly text: string; readonly name: Text; readonly description: Text; readonly references: readonly BundledReference[]; readonly state: string | undefined; readonly checked: DayNumber }` — `fileName` is `` `${key}.regeln.json` ``, `text` is `JSON.stringify(file)`, `checked` the oldest of the references' days.
  - `export function readBundled(json: unknown): readonly BundledRuleSet[]` — keeps the entries whose `key` is a non-empty string and whose `file.contract` has a `name` and a `description` that are texts, at least one reference with a text `title` and `version`, an `https://` `url` and a valid ISO `checked`, and a `region.state` that is a string or absent; skips any other entry with one `console.error` naming its index; a value that isn't an array gives `[]` with one `console.error`.
  - `export function bundledRuleSets(): readonly BundledRuleSet[]` — reads `document.getElementById(RULE_SETS_BLOCK_ID)?.textContent` once and caches the result (also `[]`); a missing block or invalid JSON logs as `src/ui/help/data.ts` does and gives `[]`.
  - `export function sortedBundled(list: readonly BundledRuleSet[], locale: "de" | "en"): readonly BundledRuleSet[]` — by `textIn(name, locale)` with `Intl.Collator(locale)`.
  - `export function textIn(text: Text, locale: "de" | "en"): string | undefined` exported from `src/ui/files/new-bases.ts` unchanged.

- [x] **Step 1: Write the failing tests**

`tests/ui/files/bundled.test.ts`:
- "reads the six rule sets of the build": `readBundled(BUNDLED_RULE_SETS.map((key) => ({ key, file: JSON.parse(readFileSync(\`${RULE_SETS_DIR}/${key}.regeln.json\`, "utf8")) })))` has six entries with the keys in order; `metall-elektro-bw` has `state` `"BW"`, `banken` `undefined`; every `text` parses back to its file; `checked` equals `dayFromIso("2026-12-01")` for each (Tasks 1–3 of the data plan set them so).
- "takes the oldest checked date": an entry with references checked `2026-10-18` and `2026-12-01` gives `dayFromIso("2026-10-18")`.
- "skips a malformed entry and logs it": a list of a good entry, an entry without `checked`, one with a `name` of `42`, one with an `http://` url and `null` keeps one entry; `console.error` called four times.
- "gives [] for a value that isn't a list", once logged.
- "sorts by the name in the UI language": `sortedBundled` on the six gives `Banken …` first and `Versicherungen …` last in `de`, and in `en` the order of the English names.

`tests/ui-dom/files/bundled.test.ts` on the pattern of `tests/ui-dom/help/data.test.ts` (stubbed `document.getElementById`, `vi.resetModules()` per test, spied `console.error`): a block gives its entries and is read once; a missing block and invalid JSON give `[]` and log.

- [x] **Step 2: Run them to verify they fail**

Run: `npm test -- tests/ui/files/bundled.test.ts tests/ui-dom/files/bundled.test.ts`
Expected: FAIL: module `src/ui/files/new/bundled.ts` not found.

- [x] **Step 3: Implement `src/ui/files/new/bundled.ts` and export `textIn`**

The guard checks only what the page shows; the worker's reader checks the whole file when it is opened.

- [x] **Step 4: Run the tests**

Run: `npm test -- tests/ui/files/bundled.test.ts tests/ui-dom/files/bundled.test.ts`
Expected: PASS.

- [x] **Step 5: Run `npm run check:fast` and commit**

```bash
git add src/ui/files/new/bundled.ts src/ui/files/new-bases.ts tests/ui/files/bundled.test.ts tests/ui-dom/files/bundled.test.ts
```
```bash
git commit -m "Read the rule sets from restlos from the page's data block" -m "readBundled keeps the entries whose name, description and references the list can show; bundledRuleSets reads the block once." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: The `bundled` way, choice and open in the app state

**Files:**
- Modify: `src/ui/state/app.svelte.ts` (`NewWay` 179, `NewMode` 182–191, the New state 356–402, `#died` 509–538, `chooseWay` 1262, `backToWays` 1276, `#endNew` 1497)
- Test: `tests/ui-dom/state/app.test.ts` (a new `describe("the rule sets from restlos")` after `describe("the ways in")`, line 2401)

**Interfaces:**
- Consumes: `bundledRuleSets()` and `BundledRuleSet` (Task 1); `ruleSetSteps` (`src/ui/files/new-bases.ts`); `engine.open(text, false)` with `OpenOutcome`.
- Produces on `app`:
  - `NewWay = "next" | "empty" | "ruleSet" | "bundled"`; `NewMode` gains `{ readonly kind: "bundled" }`, and its `ruleSet` variant gains `readonly bundled?: string` (the key).
  - `newBundled: string | undefined` (`$state`): the list's choice, kept until New ends.
  - `newBundledOpening: boolean` (`$state`): "Weiter" waits for the worker.
  - `newBundledFailed: "open" | "dead" | undefined` (`$state`).
  - `chooseWay(way: "empty" | "next" | "bundled")`: `bundled` shows the list (`newMode = { kind: "bundled" }`, `newBack = "bundled"`); nothing happens when `bundledRuleSets()` is empty.
  - `selectBundled(key: string): void`: sets `newBundled`, clears `newBundledFailed`; while `newBundledOpening`, stops that worker, clears `newBundledOpening` and loads Empty's setup data on a fresh worker.
  - `chooseBundled(key: string): void`: only while `newMode.kind === "bundled"`, no open runs, no Create and no save runs; stops the ways-in page's worker, starts a fresh one and sends `engine.open(entry.text, false)`. A `ruleSet` outcome with `list.total === 0` sets `newMode = { kind: "ruleSet", meta, name: entry.fileName, steps: ruleSetSteps(meta), bundled: key }` and loads its setup data as `acceptOpen` does. Any other outcome stops the worker, sets `newBundledFailed = "open"`, logs the outcome and loads Empty's setup data on a fresh worker. A late answer of a worker that is no longer `#pending` does nothing.
  - `#died` during `newBundledOpening` (the dying engine is `#pending`): `newBundledOpening = false`, `newBundledFailed = "dead"`, Empty's setup data on a fresh worker.
  - `backToWays()` from `{ kind: "ruleSet", bundled }`: `newMode = { kind: "bundled" }`, the choice kept, `newRuleSetAgain` untouched, the worker stopped and Empty's setup data on a fresh one. From `{ kind: "bundled" }`: the ways-in page with `newBack = "bundled"`, no worker change.
  - `#endNew` resets `newBundled`, `newBundledOpening` and `newBundledFailed`.

- [x] **Step 1: Write the failing tests**

In the new describe, with the existing `FakeWorker` and a stubbed `rule-sets` block (two entries built from `examples/rules/metall-elektro-bw.regeln.json` and `banken.regeln.json`):
- "chooseWay(\"bundled\") shows the list and keeps the ways-in page's worker"
- "chooseBundled opens the text in a fresh worker and shows the rule set's steps with its key": the old worker is stopped; the open's answer (a `ruleSet` outcome, empty list, `meta.state` `"BW"`) gives `newMode` `{ kind: "ruleSet", name: "metall-elektro-bw.regeln.json", bundled: "metall-elektro-bw", steps: ["workingTime", "periodAndAllowance"] }`, and `setupData` is asked of the same worker.
- "a report entry or a refusal fails the open and loads Empty again": `newBundledFailed` `"open"`, `newMode.kind` still `"bundled"`, `newBundled` kept, a fresh worker asked for `setupData`.
- "a worker that dies during the open shows the dead failure"
- "selectBundled during the open drops the old answer": hold the first `open`, `selectBundled("banken")`, then answer the first open: `newMode.kind` stays `"bundled"`.
- "Back from the first step returns to the list with the choice, then Weiter opens it again"
- "Back from the list returns to the ways with the focus way bundled"
- "Cancel forgets the choice"

- [x] **Step 2: Run them to verify they fail**

Run: `npm test -- tests/ui-dom/state/app.test.ts`
Expected: FAIL in the new describe only.

- [x] **Step 3: Implement it in `src/ui/state/app.svelte.ts`**

Doc comments in the file's style on each new member.

- [x] **Step 4: Run the tests**

Run: `npm test -- tests/ui-dom/state/app.test.ts`
Expected: PASS, the existing New tests included.

- [x] **Step 5: Run `npm run check:fast` and commit**

```bash
git add src/ui/state/app.svelte.ts tests/ui-dom/state/app.test.ts
```
```bash
git commit -m "Choose and open a rule set from restlos in New's state" -m "The bundled way shows the list; chooseBundled opens the entry in a fresh worker and leads into the rule set's steps; Back returns to the list." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: The way on the ways-in page and the file's way renamed

**Files:**
- Modify: `src/ui/files/new/WaysPage.svelte` (ways 43–55), `src/ui/files/NewDialog.svelte` (`choose`, 215–229), `src/ui/i18n/de.json`, `src/ui/i18n/en.json` (`new.ways.*` 744–752, `ruleSet.panel.ownPlan` 622)
- Test: `tests/ui/allowance/rule-set-note.test.ts` (27, 39), `tests/ui-dom/state/app.test.ts` comments at 2425 and 3028

**Interfaces:**
- Consumes: `app.chooseWay("bundled")`, `bundledRuleSets()`.
- Produces: catalog keys `new.ways.bundled` and `new.ways.bundledHint`; `new.ways.ruleSet` with the new value.

- [x] **Step 1: The texts**

| Key | de | en |
| --- | --- | --- |
| `new.ways.bundled` | Regelwerk von restlos | Rule set from restlos |
| `new.ways.bundledHint` | Regeln für einige Tarifverträge und Branchen, etwa den öffentlichen Dienst, Banken und das Baugewerbe, mit ihren Quellen. | Rules for some collective agreements and trades, such as the public sector, banks and construction, with their sources. |
| `new.ways.ruleSet` | Aus Regelwerk-Datei… | From rule set file… |
| `ruleSet.panel.ownPlan` | the current text with „Aus Regelwerk-Datei…“ | the current text with “From rule set file…” |

- [x] **Step 2: Update the tests that pin the old label, run them to verify they fail**

Run: `npm test -- tests/ui/allowance/rule-set-note.test.ts`
Expected: FAIL on the old label.

- [x] **Step 3: The way**

`ways` becomes `["empty", "bundled", "ruleSet"]`, with `"next"` first when `basis` is set; `bundled` is left out when `bundledRuleSets()` is empty; `labels` and `hints` cover it. `choose("bundled")` in `NewDialog.svelte` calls `app.chooseWay("bundled")`; the list page's focus comes in Task 4.

- [x] **Step 4: Run the tests, the Svelte autofixer on `WaysPage.svelte`, and `npm run check:fast`**

Expected: PASS; the catalog check passes with both keys in both catalogs.

- [x] **Step 5: Commit**

```bash
git add src/ui/files/new/WaysPage.svelte src/ui/files/NewDialog.svelte src/ui/i18n/de.json src/ui/i18n/en.json tests
```
```bash
git commit -m "Offer the rule sets from restlos as a way into New and name the file's way" -m "\"Regelwerk von restlos\" sits after \"Leerer Plan\"; \"Aus Regelwerk…\" becomes \"Aus Regelwerk-Datei…\"." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: The list page, the dialog's footer and the summary's mark

**Files:**
- Create: `src/ui/files/new/BundledPage.svelte`
- Modify: `src/ui/files/NewDialog.svelte` (the switch 381–392, `helpAnchor` 119–121, actions 474–508, a `footer` snippet), `src/ui/files/new/PeriodStep.svelte` (Regelwerk row 117–122), `src/ui/i18n/de.json`, `src/ui/i18n/en.json`
- Test: a component test `tests/ui-dom/files/bundled-page.test.ts` if the repository's DOM tests can mount the component; otherwise Task 6's e2e covers the page and this task's tests are the app state's (Task 2)

**Interfaces:**
- Consumes: Task 1's `sortedBundled`, `bundledRuleSets`, `BundledRuleSet`; Task 2's `app.newBundled`, `selectBundled`, `chooseBundled`, `newBundledOpening`, `newBundledFailed`, `newMode.bundled`; `RadioGroup` (`value=""` checks no radio); `formatDate(day, locale, "longNoWeekday")` (`src/ui/i18n/format.ts`); `app.newSetup`'s countries and states for the state's `nameKey`.
- Produces: `BundledPage.svelte` with props `formId: string`, `heading = $bindable()`, `group = $bindable()` (the radio group's element, for the focus), and exported `focus()` (the chosen radio, else the heading); help anchor `bundled` for the topic `new-plan` (Task 5 adds the anchor to the help).

- [x] **Step 1: The texts**

| Key | de | en |
| --- | --- | --- |
| `new.bundled.question` | Welches Regelwerk passt zu dir? | Which rule set fits you? |
| `new.bundled.warning` | Prüfe das Regelwerk an deinem eigenen Arbeitsvertrag und Tarifvertrag. Es gibt keine Gewähr, dass es stimmt, vollständig oder aktuell ist. | Check the rule set against your own employment contract and collective agreement. There is no guarantee that it is correct, complete or up to date. |
| `new.bundled.legend` | Regelwerk | Rule set |
| `new.bundled.groupHint` | Unter der Liste stehen die Grundlagen des gewählten Regelwerks. Passt keines, gehe zurück und wähle „Leerer Plan“. | The basis of the chosen rule set shows below the list. If none fits, go back and choose “Empty plan”. |
| `new.bundled.checked` | Zuletzt geprüft am {date} | Last checked on {date} |
| `new.bundled.checkedState` | Zuletzt geprüft am {date} · Gilt in {state} | Last checked on {date} · Applies in {state} |
| `new.bundled.basis` | Grundlagen | Basis |
| `new.bundled.placeFixed` | Gilt in {state}; das Bundesland ist damit festgelegt. | Applies in {state}; this sets the state. |
| `new.bundled.placeAsked` | Das Bundesland wählst du im nächsten Schritt. | You choose the state in the next step. |
| `new.bundled.required` | Wähle ein Regelwerk. | Choose a rule set. |
| `new.bundled.openFailed` | „{name}“ lässt sich wegen eines Fehlers in restlos nicht öffnen. Wähle ein anderes Regelwerk oder gehe zurück. | “{name}” can't be opened because of an error in restlos. Choose another rule set or go back. |
| `new.summary.bundledMark` | von restlos, zuletzt geprüft am {date} – prüfe es an deinem Vertrag | from restlos, last checked on {date} – check it against your contract |

Check the English "Empty plan" against `new.ways.empty`'s English value and use that value.

- [x] **Step 2: `BundledPage.svelte`**

A `<form id={formId} novalidate>` with one `<fieldset>`, `<legend><h3 bind:this={heading} tabindex="-1">` with `new.bundled.question`, as `NextPage.svelte`; the warning as a `<p class="field-hint">` that describes the fieldset (`aria-describedby`); a `RadioGroup` with legend `new.bundled.legend`, `hint` `new.bundled.groupHint`, `error` `new.bundled.required` while the page's error is set, `value={app.newBundled ?? ""}`, `onchange={app.selectBundled}`, one option per `sortedBundled(bundledRuleSets(), i18n.locale)` entry with `label` its name and `description` `new.bundled.checked` or `new.bundled.checkedState` (state name from `app.newSetup`, else its code); below the group, only with a choice, a `<section>` (no `aria-live`, not referenced by the radios) with a level-4 heading of the name, the description's text, a level-5 heading `new.bundled.basis` and a list: per reference a link with `new.place.source` (`title` in the UI language), the version text, `new.bundled.checked`; then `new.bundled.placeFixed` or `new.bundled.placeAsked`. Submit: without a choice, set the error and focus the group; with one, `app.chooseBundled(key)`. Enter on a radio submits, as `NextPage`'s `enter`.

- [x] **Step 3: Wire it into `NewDialog.svelte`**

- `mode.kind === "bundled"` renders `BundledPage` (between the ways-in page and the next period's page); `choose("bundled")` focuses its heading, a return from a rule set's first step focuses the chosen radio (`focus()`).
- `helpAnchor`: `"bundled"` for `mode.kind === "bundled"`.
- Actions for the list: "Abbrechen", "Zurück" (`app.backToWays()`, focus on the way), and the primary "Weiter" submitting `formId`, with `aria-disabled` while `app.newBundledOpening` (the [controls reference](../../dev/en/reference/controls.md) "unavailable for a moment" pattern, as `SaveRuleSetDialog.svelte` does).
- A `footer` snippet for the list only: a `role="status"` paragraph that says `new.loading` after `LOADING_DELAY_MS` of `newBundledOpening`, and a `role="alert"` paragraph with `new.bundled.openFailed` (`{name}` the chosen entry's name) or `new.setupFailed` for `newBundledFailed` `"open"` and `"dead"`.
- The steps' failed state (`stage === "failed"`) "Zurück" already calls `backToWays()`, which now returns a bundled rule set to the list.

- [x] **Step 4: The summary's mark**

`PeriodStep.svelte` gets a prop `bundledChecked: DayNumber | undefined`; with it, the "Regelwerk" row renders through the `value(text, mark)` snippet with `new.summary.bundledMark` and the date in `longNoWeekday`. `NewDialog.svelte` passes the chosen entry's `checked` when `ruleSet.bundled` is set.

- [x] **Step 5: Run the Svelte autofixer on the three components, then the tests and `npm run check`**

Run: `npm test -- tests/ui-dom tests/ui`, then `npm run check`.
Expected: PASS; no diagnostics in the touched files.

- [x] **Step 6: Look at it**

`npm run build`, then open `dist/restlos-urlaubsplaner.html` in headless Chromium (`env -u LD_LIBRARY_PATH`, Playwright's chrome-headless-shell) at 1280 × 800 and 375 × 740: New → "Regelwerk von restlos" → no choice → Weiter (error) → Öffentlicher Dienst (details) → Weiter → step 1 → Zurück (the list, choice kept). Save the screenshots in the scratchpad and name in the report what you saw.

- [x] **Step 7: Commit**

```bash
git add src/ui/files/new/BundledPage.svelte src/ui/files/NewDialog.svelte src/ui/files/new/PeriodStep.svelte src/ui/i18n/de.json src/ui/i18n/en.json tests
```
```bash
git commit -m "List the rule sets from restlos in New with their basis and the warning" -m "The page shows each rule set's checked date, the chosen one's description and sources, and opens it into the rule set's steps; the summary marks a rule set from restlos." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Reference, glossary, spec move and help

**Files:**
- Modify: `docs/dev/en/reference/new-plan.md` (Dialog's help anchors, the ways-in table and its bullets, a new section "Rule sets from restlos" after "From rule set", "Focus and keys", "Kept answers", every "Aus Regelwerk…"), `docs/dev/en/reference/file-operations.md` (68, 405, 407), `docs/dev/en/reference/rule-sets.md` (246), `docs/dev/en/explanation/file-operations-choices.md` (36), `docs/dev/en/reference/glossary.md` (a row after "Regelwerk"), `docs/SPEC.md` ("First start"), `issues/0055-move-the-spec-into-the-docs.md` (row "First start", line 111), `issues/0067-manual-checks-of-opening-and-saving-files.md` (43), `issues/0118-a-rule-sets-first-step-heading-misses-the-focus-in-webkit.md` (23)
- Modify: `docs/user/en/reference/new-plan.md` and `docs/user/de/reference/new-plan.md` (a section `{#bundled}` after `{#rule-set}`; the ways list), `docs/user/en/tutorials/first-plan.md` and its German twin (step "Create a plan"), `src/ui/help/topics.ts` (regenerated), `docs/user/sync.json` (by `help:sync`)

**Interfaces:**
- Consumes: the behaviour of Tasks 2–4, the catalog keys of Tasks 3 and 4.
- Produces: the help anchor `bundled` in `new-plan` (the dialog's help target of Task 4).

- [x] **Step 1: Developer reference**

`new-plan.md`, section "Rule sets from restlos": the way (label, hint, place, hidden without entries), the list page (heading, warning, the group with its option descriptions and hint, no preset, the details section and what it holds, the field error, "Weiter", the footer's status and alert, the help anchor, no language switch), what the steps take from it (those of [From rule set](#from-rule-set)), and the differences in one list (Back from the first step and the dead worker's "Zurück" to the list, the summary's mark, the failed open on the list, Cancel forgets the choice); the data comes from the block `rule-sets` ([Architecture](architecture.md), `src/ui/files/new/bundled.ts`). The spec's "First start" body moves here: its sentence on the basis, version, checked date and warning, and "A rule set that leaves out the local rules asks for them" is already [Place from a rule set](#place-from-a-rule-set). Rename "Aus Regelwerk…" to "Aus Regelwerk-Datei…" ("From rule set file…") everywhere in the developer docs and the two issues.

- [x] **Step 2: Glossary, spec and issue 0055**

Glossary row: `| Regelwerk von restlos | Rule set from restlos | one of the example rule sets that restlos brings and offers in New, listed in BUNDLED_RULE_SETS; see [New plan, Rule sets from restlos](new-plan.md#rule-sets-from-restlos) |`. In `docs/SPEC.md`, "First start" keeps only item 1 with the status line "Status: partly implemented; the built parts moved to `docs/dev/en/reference/new-plan.md`; the start with "New → From rule set" from an HTML self-copy, planned for version 3." (follow `docs/dev/en/howto/docs.md` for the move and the status check). Issue 0055's row says that the rule sets from restlos moved.

- [x] **Step 3: Help, English then German**

`new-plan`, `## Rule sets from restlos {#bundled}` / `## Regelwerke von restlos {#bundled}`: what the list offers, that each shows when it was last checked and the chosen one its basis, the warning, that a plan takes exactly one rule set and records it, that the steps are those of a rule set ([From a rule set](#rule-set)), that Back on the first step returns to the list, and that an agreement not in the list goes through "Leerer Plan" or an employer's file (`{ui:new.ways.empty}`, `{ui:new.ways.ruleSet}`). The ways list names `{ui:new.ways.bundled}`. `first-plan`'s step "Create a plan" names the way in one sentence. Run `npm run help:topics`, check the German pages against the English, then `npm run help:sync -- de reference/new-plan.md` and `npm run help:sync -- de tutorials/first-plan.md`.

- [x] **Step 4: Run `npm run check`**

Expected: exit 0 (help, docs, reference, citation and spec status checks).

- [x] **Step 5: Commit**

```bash
git add docs issues src/ui/help/topics.ts
```
```bash
git commit -m "Describe the rule sets from restlos in New and move the spec's first start" -m "Reference, glossary and help in both languages; the file's way is named \"Aus Regelwerk-Datei…\" throughout." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: End-to-end tests

**Files:**
- Create: `e2e/new-bundled.spec.ts`
- Modify: `e2e/new.spec.ts` (157–301: the ways' order and the old label), `e2e/new-rule-set.spec.ts` (`ruleSetWay` 67 and the other old-label lines), `e2e/help-dialogs.spec.ts` (178–183), `e2e/rule-set-editing.spec.ts` (455)

**Interfaces:**
- Consumes: the UI of Tasks 3–5; helpers of `e2e/helpers.ts` (`openApp`, `expectNoPageProblems`, `axeViolations`, `writes`, `stubSavePicker`) and the summary's `expectRow` pattern of `e2e/new-rule-set.spec.ts`.

- [x] **Step 1: Write `e2e/new-bundled.spec.ts`**

With the clock fixed as in `new-rule-set.spec.ts`:
- "the way sits after Leerer Plan and shows the list without a choice": the ways in order, the list's heading focused, no radio checked, no details section.
- "Weiter without a choice shows the error on the group"
- "Metall-Elektro BW: the details, two steps and the summary's mark, then Create": the option's line "Zuletzt geprüft am 1. Dezember 2026 · Gilt in Baden-Württemberg", the details' "Grundlagen" with the MTV's link text and version, "Weiter" → "Schritt 1 von 2", the source line, the summary's "Regelwerk" row with its mark, "Plan anlegen" → the toolbar's heading shows the rule set's name.
- "Banken: the place step first, and Zurück returns to the list with the choice": "Schritt 1 von 3", "Zurück" → the list, Banken checked and focused.
- "Zurück on the list returns to the ways with the focus on the way"
- "axe finds nothing on the list" at 320 and 1280 px, light and dark, before and after a choice.

- [x] **Step 2: Run it**

Run: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/new-bundled.spec.ts`
Expected: PASS in Chromium, Firefox and WebKit (WebKit runs with `WEBKIT_SKIA_ENABLE_CPU_RENDERING=1` if `playwright.config.ts` doesn't set it).

- [x] **Step 3: Update the specs that name the old label or the ways' order, and run them**

Run: `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/new.spec.ts e2e/new-rule-set.spec.ts e2e/help-dialogs.spec.ts e2e/rule-set-editing.spec.ts`
Expected: PASS in the three browsers. A test that times out once is run again before it counts as failed.

- [x] **Step 4: Run `npm run check:fast` and commit**

```bash
git add e2e
```
```bash
git commit -m "Test the rule sets from restlos in New end to end" -m "The list, the details, both kinds of rule set, Back, the error and axe; the specs follow the renamed file's way." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Click-through review

**Files:**
- Create: `docs/superpowers/specs/2026-12-02-bundled-rule-sets-click-through.md`

- [x] **Step 1: Click through the built page**

A fresh agent builds (`npm run build`) and drives `dist/restlos-urlaubsplaner.html` in headless Chromium (`env -u LD_LIBRARY_PATH`) and Firefox (BiDi, `remote.prefs.recommended` off): mouse and keyboard only, at 1280 × 800, 768 × 1024 and 375 × 740, light and dark, German and English. Flows: start screen → New → "Regelwerk von restlos" → each of the six rule sets' details → Weiter → steps → Create; Back at each point; Cancel; a rule set with and without a state. It records each finding with the element, the state, what happened, what was expected and the browser and width, with screenshots in the scratchpad.

- [x] **Step 2: Write the findings file and commit it**

```bash
git add docs/superpowers/specs/2026-12-02-bundled-rule-sets-click-through.md
```
```bash
git commit -m "Record the click-through of the rule sets from restlos" -m "Findings by element, state and browser for the final fixes." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

The findings go to the plan's final review and its fix wave.
