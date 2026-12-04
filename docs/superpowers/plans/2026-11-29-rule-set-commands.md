<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Rule set commands Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The two rule set commands of a plan on screen: "Als Regelwerk speichern…" ("Save as rule set…") with its dialog, and "Regeln aus Regelwerk aktualisieren…" ("Update rules from rule set…") with its preview dialog, their worker requests, menu entries, texts, help and e2e tests.

**Architecture:** The worker keeps the plan; new requests read a picked rule set into a difference view (`ruleSetRead`), recount its warning for a choice (`ruleSetCheck`), apply the update as one undo step (`ruleSetUpdate`) and write a rule set's text (`ruleSetText`). The page adds two dialogs mounted in `App.svelte` and opened from the File, Plan and More menus through `fileCommands` and `planCommands`, a status text for each result, and the help topic `rule-sets` with the how-to `share-rules`.

**Tech Stack:** Svelte 5 runes, TypeScript, ICU catalogs, Vitest (unit and jsdom), Playwright e2e with axe.

**Spec:** `docs/superpowers/specs/2026-11-29-rule-sets-design.md`: "User flows" (Entry points, Flows A, C, D, E), "The difference" (defaults, the warning), "The commands in a plan", "Docs and tracking" (the help, the issues), "Tests" (worker, page, e2e), "Calls". The engine is built (Plan 1): `docs/dev/en/reference/rule-sets.md`.

## Global Constraints

- Branch `rule-set-commands` in `/home/ai/Projekte/restlos-urlaubsplaner`; don't switch branches or create worktrees.
- Every picker opens inside the click or key press that asks for it, before any `await` (Firefox ESR). A file input outside an open modal dialog is inert, so a picker opened from inside a dialog uses an input inside that dialog, as `SourcesDialog.svelte` does for "Urlaub aus anderem Plan…".
- The page computes nothing about the plan: the difference, its warning and the update come from the worker.
- "Als Regelwerk speichern…" changes nothing in the plan: no undo step, `changed` stays, `app.file` and the revision stay, no `saved` commit.
- Texts in both catalogs (`src/ui/i18n/de.json`, `en.json`), ICU, no concatenated sentences; labels that say what happens; every choice has a hint that is always shown. German texts as the design's flows give them; English as their translations there.
- Dialogs: `Dialog.svelte` with `titleFocus`, a `help` target, `footer` for the warning, as `PlanSettingsDialog.svelte`.
- User help: English in `docs/user/en/`, German at the same path in the same commit, `npm run help:topics` after a new topic or anchor, `npm run help:sync -- de <page>` after a checked translation. User pages link by topic ID.
- Docs: reference states facts about what is built, explanation gives reasons; every issue number gets a short description; no pointers to reviews, sessions or `docs/superpowers/`; never cite `docs/SPEC.md`.
- No new gallery sections (a new image has no baseline); no `--update-snapshots`.
- Commands: `npm run check:fast` between a task's commits, `npm run check` before its last; one check, suite or e2e at a time, `free -m` first, no start under 3 GB available. e2e only as `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- <specs> --project=chromium --project=firefox`, and `--project=webkit --workers=1` separately; `test:e2e:file` builds first. npm scripts only: never `npx`, `npm exec`, `node_modules/.bin` or `node scripts/…` by hand.
- Git: `git add <files>` in its own call, then `git commit -m "<subject>" -m "<body>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"` in its own call. Never push, tag, sign or amend; never `git stash` (not even `git stash list`), `git reset`, `git checkout --`, `git restore`, `git show HEAD:<path> > <path>`.

## Review Focus

1. **A plan whose rule set was just saved from it** (Flow A, then Flow C with that file): the dialog says the plan matches, or lists only the rows the defaults leave unchecked, and an update records the rule set. Pinned in Task 1 and Task 6.
2. **A cancelled or failing save picker, and a download:** the dialog stays open (cancel) or shows the failure (error); a download counts for the download note; the plan stays unchanged and not marked changed in every case. Pinned in Task 3 and Task 6.
3. **Checkbox changes while a recount is under way:** an older answer never overwrites a newer one, and "Aktualisieren" applies the rows on screen. Pinned in Task 4.
4. **A refused file** (a plan file, a rule set with an Error, too large, not JSON) and then "Andere Datei wählen…" from inside the open dialog: the picker opens, and a good file shows its rows. Pinned in Task 4 and Task 6.
5. **Undo after an update:** one press brings every changed part back and the hint line says "Rückgängig: Regeln aktualisiert."; redo applies it again. Pinned in Task 1 and Task 6.

---

### Task 1: The worker's rule set requests

**Files:**
- Modify: `src/ui/worker/protocol.ts` (`ChangeRequest`, `Response`, `StepLabel`, new types), `src/ui/worker/session.ts` (`Session`, `labelOf`, `sourceOf`, `respond`)
- Test: `tests/ui/worker/session.test.ts` (new `describe("rule sets")`)

**Interfaces:**
- Consumes (Plan 1): `ruleSetDiff(plan, ruleSet): RuleSetDiff`, `RowKey`, `ContractField`, `RowKind`, `Relation` (`src/engine/file/rule-set-diff.ts`); `applyEdit(file, { kind: "ruleSetUpdate", ruleSet, chosen })` and its failures `rules`, `references`, `noChoice`, `sources`, `templates`, `sourceDays`, `fileBytes` (`src/engine/file/edit.ts`); `toRuleSet(file, id, choice?)`, `RuleSetChoice` (`src/engine/file/write.ts`); `readFile`.
- Produces (protocol):
  ```ts
  export type RuleSetGroup = "contract" | "rules" | "sources" | "templates";
  export type FieldValue =
    | { readonly field: "name" | "description"; readonly value: Text | undefined }
    | { readonly field: "minUnit"; readonly value: Units }
    | { readonly field: "week"; readonly value: readonly WorkWeekEntry[] }
    | { readonly field: "place"; readonly state: string | undefined; readonly options: Readonly<Record<string, boolean>> | undefined }
    | { readonly field: "theme" };
  export interface RuleSetRowView {
    readonly key: RowKey;
    readonly group: RuleSetGroup;
    readonly kind: RowKind | "field";          // "field" for a contract row
    readonly own: boolean;
    readonly checked: boolean;                 // the default
    readonly name: Text | undefined;           // the plan's name of the part, else the rule set's; a rule: its label, else undefined (the page shows its ID)
    readonly id: string | undefined;           // the part's id; undefined for a contract row
    readonly aspects: readonly string[];       // the diff's aspects
    readonly inRuleSet?: FieldValue;           // contract rows only
    readonly inPlan?: FieldValue;              // contract rows only
  }
  export interface RuleSetRef { readonly id: string; readonly name: Text | undefined; readonly revision: number }
  export interface RuleSetView {
    readonly ruleSet: RuleSetRef;              // the picked file
    readonly planRuleSet: RuleSetRef | undefined; // the plan's `ruleSet`
    readonly relation: Relation;
    readonly recordable: boolean;
    readonly rows: readonly RuleSetRowView[];  // the diff's order: contract rows, then rules, sources, templates
    readonly unchanged: number;
  }
  export interface RuleSetCheck {
    readonly before: Units;                    // the days left now (`totals.remaining`)
    readonly after: Units;                     // the days left after the chosen rows
    readonly freeDays: number;                 // as SettingsCheck.freeDays
    readonly offUnit: readonly DayNumber[];    // as SettingsCheck
    readonly offUnitCount: number;
  }
  export type RuleSetRefusal =
    | { readonly code: "notRuleSet" }          // a plan file
    | { readonly code: "errors"; readonly report: readonly ReportEntry[] } // a rule set with an Error
    | OpenRefusal;                             // the reader's refusals, as the open dialog has them
  // requests
  | { readonly id: number; readonly type: "ruleSetRead"; readonly text: string }
  | { readonly id: number; readonly type: "ruleSetCheck"; readonly chosen: readonly RowKey[] }
  | { readonly id: number; readonly type: "ruleSetUpdate"; readonly chosen: readonly RowKey[] }
  | { readonly id: number; readonly type: "ruleSetText"; readonly choice: RuleSetChoice }
  // responses
  | { readonly id: number; readonly type: "ruleSetRead"; readonly view: RuleSetView; readonly check: RuleSetCheck }
  | { readonly id: number; readonly type: "ruleSetRefused"; readonly refusal: RuleSetRefusal }
  | ({ readonly id: number; readonly type: "ruleSetCheck" } & RuleSetCheck)
  | { readonly id: number; readonly type: "ruleSetText"; readonly text: string; readonly name: Text | undefined }
  // StepLabel gains
  | { readonly kind: "ruleSetUpdate"; readonly name: Text }
  ```
  `ruleSetRead` keeps the read rule set in the session (`#ruleSetRead`, cleared like `#otherPlan` on open, create and a refused read); `ruleSetCheck` and `ruleSetUpdate` work on it and fail with `failed` when there is none. `ruleSetUpdate` is answered with `state` and pushes one undo step labelled `{ kind: "ruleSetUpdate", name }`, `name` the rule set's contract name, else its id. `ruleSetText` writes `toRuleSet(current file, crypto.randomUUID(), choice)` with `writeFile` and changes nothing; it works while a save runs, as `icsEvents` does.

- [x] **Step 1: Write the failing tests**

In `session.test.ts`, `describe("rule sets")`, with a plan opened from `examples/plans/beispiel-gmbh-2027.urlaub.json` and rule sets made from it in the test:
- `ruleSetRead of the plan's own rule set at a newer revision gives its rows` — the rule set of `examples/rules/beispiel-gmbh.regeln.json` at revision 2 with one rule's note changed: `relation` `"newer"`, one row `rule:<id>` with `kind` `"differs"`, `checked` true, `name` the rule's label; `check.before` equals `check.after`.
- `ruleSetRead refuses a plan file, a rule set with an Error and text that isn't JSON` — `refusal.code` `"notRuleSet"`, `"errors"` with the report's Error entries, `"notJson"`. A rule set of a country without holiday data is the reader's refusal; no other country has data, so there is no refusal of its own for another country.
- `ruleSetCheck counts the days left after the chosen rows` — a rule set with a new `mandatory` source of two working days in the period: `after` is `before` minus 2 × 480 for `["source:<id>"]`, equal for `[]`.
- `ruleSetUpdate is one undo step` — after it the state's sources include the new one; `undo` brings the plan back and answers `step` `{ kind: "ruleSetUpdate", name }`; `redo` applies it again.
- `ruleSetUpdate refuses noChoice for the same revision` — answered with `failed` and `edit: "noChoice"`.
- `an update that only records the rule set is an undo step` — a newer revision whose only row is the week, nothing chosen: the plan's `ruleSet` names the new revision, and `undo` brings the old one back; likewise for a chosen `contract:theme` alone.
- `ruleSetText writes a rule set and changes nothing` — the text reads back with `readFile` as kind `ruleSet` with a new `id` and revision 1, without the sources left out of `choice`; the plan's `changed` and history stay.
- `the kept rule set goes with a new open` — after `open`, `ruleSetCheck` answers `failed`.

- [x] **Step 2: Run them to verify they fail**

Run: `npm test -- tests/ui/worker/session.test.ts`
Expected: FAIL (unknown request types).

- [x] **Step 3: Implement the requests in `protocol.ts` and `session.ts`**

The view: one `RuleSetRowView` per diff row, names looked up in the plan for `differs` and `gone` and in the rule set for `missing`; contract rows carry `inRuleSet` and `inPlan`. The check: `computePlan` of the file after `applyRuleSetUpdate` with the chosen rows, `totals.remaining` before and after, `freeDays` and `offUnit` counted as `settingsCheck` counts them (share the counting with it rather than copying it). `labelOf` gets the new kind (`sourceOf` already returns undefined for it); `respond` answers each request. `sameTerms` (`session.ts`, which `Session.edit` uses to skip an edit that changes nothing) compares `ruleSet` and `theme` too, so an update that only records the rule set, or only takes its colour scheme, makes its undo step.

- [x] **Step 4: Run the tests to verify they pass**

Run: `npm test -- tests/ui/worker/session.test.ts`, then `npm run typecheck`
Expected: PASS.

- [x] **Step 5: Docs**

`docs/dev/en/reference/architecture.md`, "Worker": the four requests and their answers, as the other requests are stated there.

- [x] **Step 6: Check and commit**

`npm run check`, then commit with the subject "Read, check and apply a rule set in the plan's worker".

---

### Task 2: The page's side: client, app, names and status

**Files:**
- Modify: `src/ui/worker/client.ts` (`Engine`, the mapping), `src/ui/state/app.svelte.ts`, `src/ui/files/names.ts`, `src/ui/calendar/status.ts`, `src/ui/i18n/de.json`, `src/ui/i18n/en.json`
- Test: `tests/ui/worker/client.test.ts`, `tests/ui/files/names.test.ts`, `tests/ui-dom/state/` (the app test that covers `settingsCheck` and `otherPlanRead`), `tests/ui/calendar/status.test.ts` (or where `statusText` is tested)

**Interfaces:**
- Consumes: Task 1's protocol.
- Produces:
  ```ts
  // client Engine
  ruleSetRead(text: string): Promise<RuleSetReadOutcome>;   // { ok: true; view; check } | { ok: false; refusal }
  ruleSetCheck(chosen: readonly RowKey[]): Promise<RuleSetCheck>;
  ruleSetUpdate(chosen: readonly RowKey[]): Promise<PlanState>;
  ruleSetText(choice: RuleSetChoice): Promise<{ text: string; name: Text | undefined }>;
  // app
  app.ruleSetRead(text: string): Promise<RuleSetReadOutcome | undefined>;          // undefined while occupied or after a failure, as otherPlanRead
  app.ruleSetCheck(chosen: readonly RowKey[]): Promise<RuleSetCheck | EditFailure | undefined>; // as settingsCheck
  app.ruleSetUpdate(chosen: readonly RowKey[], count: number): Promise<boolean | EditFailure>;  // as #change; reports the status below
  app.saveRuleSet(choice: RuleSetChoice): Promise<boolean>; // false on a cancelled picker; starts the save picker before any await
  // names.ts
  export function ruleSetName(contractName: string | undefined): string; // `${safeBase(name ?? "")}.regeln.json`
  // status.ts Status gains
  | { readonly kind: "ruleSetSaved"; readonly name: string; readonly downloaded: boolean }
  | { readonly kind: "rulesUpdated"; readonly count: number }       // count of chosen rows
  | { readonly kind: "ruleSetRecorded"; readonly name: string; readonly revision: number }
  ```
  `app.saveRuleSet` names the file `ruleSetName` of the contract name in the UI language (as `copyName` takes it), calls `saveTarget(undefined, name)` with the picker type "Regelwerk" (`ruleSet.pickerType`; give `saveTarget` the description as a parameter), runs `engine.ruleSetText(choice)` in parallel (`Promise.all`, as `app.save`), writes with `writeOut`, counts a download for the download note as `app.save` does, and reports `ruleSetSaved`. It changes neither `app.file`, nor `changed`, nor the revision record.
  `app.ruleSetUpdate` reports `rulesUpdated` when `count` > 0, else `ruleSetRecorded` with the rule set's name and revision; undo and redo of the step say "Rückgängig: Regeln aktualisiert." and "Wiederholt: Regeln aktualisiert." (`status.text` cases `ruleSetUpdate`).
  Texts (de; en as translations): `ruleSetSaved` "Regelwerk „{name}“ gespeichert." / downloaded "Regelwerk als „{name}“ heruntergeladen."; `rulesUpdated` "{count, plural, one {Regeln aktualisiert: eine Änderung übernommen.} other {Regeln aktualisiert: {number} Änderungen übernommen.}}" with the days-left tail the hint line adds to edits; `ruleSetRecorded` "Revision {revision} von „{name}“ vermerkt, keine Regeln geändert."

- [x] **Step 1: Write the failing tests**
- `client.test.ts`: each request's message and the mapping of each answer, `ruleSetRefused` to `{ ok: false, refusal }`.
- `names.test.ts`: `ruleSetName("Beispiel GmbH (Stand 2026)")` is `"Beispiel GmbH (Stand 2026).regeln.json"`; `ruleSetName(undefined)` is `"restlos.regeln.json"`; a name with `/` and `:` loses them as `saveAsName` does.
- The app test: `saveRuleSet` starts the save picker before the worker answers (a recorder sees `showSaveFilePicker` called synchronously), writes the text, leaves `app.file` and `app.state.changed` as they were; a cancelled picker returns false and writes nothing; a download raises `app.downloads`.
- The status test: the three new kinds and the undo/redo labels give the texts above in German and English.

- [x] **Step 2: Run them to verify they fail**

Run: `npm test -- tests/ui/worker/client.test.ts tests/ui/files/names.test.ts` and the app and status tests.
Expected: FAIL.

- [x] **Step 3: Implement** the client methods, the app methods, `ruleSetName`, the status kinds and the catalog keys (`ruleSet.pickerType` "Regelwerk" / "Rule set", the status texts).

- [x] **Step 4: Run the tests to verify they pass**, then `npm run typecheck`.

- [x] **Step 5: Docs** — `docs/dev/en/reference/file-operations.md`: "Save as rule set" writes a new file without touching the plan's file, handle, revision record or unsaved state (link `rule-sets.md`); `docs/dev/en/reference/calendar-interaction.md` or the page that lists the hint line's status texts: the three new ones.

- [x] **Step 6: Check and commit** — `npm run check:fast`, then commit "Give the page the rule set requests, the rule set's file name and its status texts".

---

### Task 3: The dialog "Als Regelwerk speichern"

**Files:**
- Create: `src/ui/files/SaveRuleSetDialog.svelte`, `src/ui/files/save-rule-set.ts` (the dialog's lists and choice from `PlanMeta`, node-safe)
- Modify: `src/ui/files/commands.svelte.ts` (`saveRuleSetOpen`, `openSaveRuleSet(opener)`, `closeSaveRuleSet()`), `src/ui/App.svelte` (mount), `src/ui/screens/Toolbar.svelte` (`fileContent` and `menuContent`, after "Speichern unter"), the catalogs, `docs/dev/en/reference/rule-sets.md` ("Save as rule set": the dialog, with its files); create `docs/user/en/reference/rule-sets.md` and `docs/user/de/reference/rule-sets.md` with the section `## Save as rule set {#save-as-rule-set}`, `docs/user/help.json` (order: after `files`), `docs/user/sync.json` (by `npm run help:sync`)
- Test: `tests/ui/files/save-rule-set.test.ts`, `tests/ui-dom/files/` (commands)

**Interfaces:**
- Consumes: `app.saveRuleSet(choice)` (Task 2), `PlanMeta` (`name`, `terms`, `rules`, `sources`, `templates`).
- Produces: `fileCommands.openSaveRuleSet(opener: HTMLElement)`; the help topic `rule-sets` with the anchor `save-as-rule-set`.

The dialog as Flow A of the design, in this order: the hint "Das gibt ein neues Regelwerk. …"; "Kommt ins Regelwerk": the name, "Arbeitsort: {place}" (the state and, when on, the local rules; only the country while the place checkbox is off), the working time (the week as Plan settings shows it), "{count} Tagesregeln"; the group "Kalenderquellen" (every source but `otherPlan` and `needed`) and the group "Vorlagen", each a level-3 heading, "Alle" and "Keine", one checkbox per part labelled by its name, all checked, the group hint "Nimm heraus, was nur dich betrifft, …" (an empty group shows "Keine" as text, no checkboxes); the checkbox "Bundesland und lokale Regeln ins Regelwerk übernehmen", checked, with its hint, only when the plan's region has a state; "Bleibt im Plan": "Zeitraum, Kontingent, Urlaub, Notizen und von Hand geänderte Tage" and the names of the `otherPlan` and `needed` sources. Actions: "Abbrechen" and primary "Speichern…", which calls `app.saveRuleSet` inside its click. A cancelled picker leaves the dialog open; a failure shows as `role="alert"` in the dialog and takes the focus; success closes it, and the focus goes back to the menu button. Its "?" opens `{ topic: "rule-sets", anchor: "save-as-rule-set" }`. Shows for the example too.

- [x] **Step 1: Write the failing tests** — `save-rule-set.test.ts`: from a `PlanMeta`, the lists (personal sources only under "Bleibt im Plan"), the choice for all checked (`keepPlace` true, every non-personal source id, every template id), for one source unchecked, for the place off; no place choice for a region without state. The commands test: `openSaveRuleSet` sets the flag and the opener, a no-op without a plan.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement** the module, the component (run the Svelte MCP autofixer on it), the commands, the mount, the menu entries "Als Regelwerk speichern…" (`toolbar.saveRuleSet`), the texts.
- [x] **Step 4: The help page and the dev facts** — `docs/dev/en/reference/rule-sets.md`, "Save as rule set": the dialog's facts (what it lists, the choice it builds, the picker, the name, the status, what it leaves alone), with its files; every sentence of the help page below has its fact there. The user page `rule-sets.md` (en and de): a reference topic, opening with what a rule set is for and a link to `files`; `## Save as rule set {#save-as-rule-set}`: what goes in, the choices, what stays, the file name, that the plan doesn't change, and that each save gives a new rule set with an ID of its own. How to make a new version of a rule set already passed on waits for Plan 3, which builds editing. `help.json`, `npm run help:topics`, `npm run help:sync -- de reference/rule-sets.md`.
- [x] **Step 5: Run the tests to verify they pass**, `npm run typecheck`.
- [x] **Step 6: e2e** — the existing specs that list menu entries or every dialog's "?" (`e2e/toolbar.spec.ts`, `e2e/help-dialogs.spec.ts`; grep `e2e/` for "Speichern unter"): run them and fit them to the new entry.
- [x] **Step 7: Check and commit** — `npm run check`, then commit "Save a plan's rules as a new rule set".

---

### Task 4: The dialog "Regeln aktualisieren"

**Files:**
- Create: `src/ui/plan/rules/UpdateRulesDialog.svelte`, `src/ui/plan/rules/RuleRows.svelte` (one group), `src/ui/plan/rules/update-rules.svelte.ts` (the dialog's state: stage, rows, choice, recount, refusal), `src/ui/plan/rules/row-text.ts` (a row's label and description lines, node-safe)
- Modify: `src/ui/plan/commands.svelte.ts` (`updateRulesOpen`, `pickRuleSet(opener)`), `src/ui/files/picker.ts` (a pick without the early write permission), `src/ui/files/FileLayer.svelte` or the dialog (the file input), `src/ui/App.svelte`, `src/ui/screens/Toolbar.svelte` (`planContent` and `menuContent`, after "Kalenderquellen…"), the catalogs, `docs/dev/en/reference/rule-sets.md` ("The update": the dialog, with its files), `docs/user/{en,de}/reference/rule-sets.md` (`## Update rules from a rule set {#update}`)
- Test: `tests/ui/plan/rules/row-text.test.ts`, `tests/ui-dom/plan/rules/update-rules.test.ts`, `tests/ui-dom/plan/commands.test.ts`

**Interfaces:**
- Consumes: `app.ruleSetRead`, `app.ruleSetCheck`, `app.ruleSetUpdate` (Task 2); `RuleSetView`, `RuleSetCheck`, `RuleSetRefusal` (Task 1); `refusalSentence` (`src/ui/files/entries.ts`) for the reader's refusals.
- Produces: `planCommands.pickRuleSet(opener: HTMLElement)`; the anchor `update` of `rule-sets`.

The flow is Flows C and D of the design:
- **The pick:** the menu entry opens the picker inside its click with the type "Regelwerke" (`ruleSet.pickerTypes`), without asking for write permission; a cancel does nothing. The page reads at most `LIMITS.fileBytes` and the byte order mark (`tooLargeToRead`) and refuses a larger or unreadable file itself. Then the dialog opens.
- **The dialog** titled "Regeln aktualisieren", `titleFocus`, `describedby` the file line and the relation's notice. The file line: "„{name}“, Revision {revision}." plus "Dein Plan stammt aus Revision {plan revision}." for `newer`; the notices of Flow D for `other`, `none`, `older`, `same`. The hint "Hast du etwas davon in deinem Plan selbst geändert oder entfernt, nimm das Häkchen weg." Then the groups "Vertrag" (no "Alle"/"Keine"), "Tagesregeln", "Kalenderquellen", "Vorlagen" (each with "Alle"/"Keine"), level-3 headings, only groups with rows; one checkbox per row, its label "{name} – nicht in deinem Plan" / "– anders als in deinem Plan" / "– nicht mehr im Regelwerk" (a contract row: "Arbeitswoche – anders als in deinem Plan", with the field's name), a rule without a label named by its ID as the day detail names it; its description lines (`aria-describedby`): for a contract row "Im Regelwerk: …" and "In deinem Plan: …" (a week as Plan settings shows it, the unit as its select names it, the place as state and local rules, the name and description as text, the colour scheme as "anders"), for a part row the aspects ("Andere Tage", "Andere Gültigkeit", …) and, for `own`, "Die Quelle in deinem Plan hast du selbst angelegt." (rule, template likewise); the always-shown hints of Flow C for unchecked contract rows (week, place, name). Within a group checked rows come first, then unchecked, each in the view's order. "Unverändert: {count}" under the groups when `unchanged` > 0.
- **The warning** in the `footer`, `role="status"`, which "Aktualisieren" names in `describedby`: "Danach bleiben {after} statt {before} Urlaub." when they differ (amounts as the allowance panel writes them), the `freeDays` and `offUnit` lines as Plan settings words them. Each checkbox change asks `app.ruleSetCheck` again; an older answer is dropped (a run counter, as Plan settings does).
- **Actions:** "Abbrechen" and primary "Aktualisieren". No row checked: for `recordable` it records the rule set; else it shows "Wähle mindestens eine Änderung." under the groups (`role="alert"`) and the focus goes to the first checkbox. Nothing differs: "Dein Plan stimmt mit diesem Regelwerk überein."; for `recordable` the actions stay, else only "Schließen". A refused update shows the failure as Plan settings shows `plan.settings.refused`, with the limit.
- **Refusals:** the dialog shows the sentence (`notRuleSet`: "Diese Datei ist eine Plandatei, kein Regelwerk."; `errors`: "Diese Datei hat Fehler. Öffne sie, um sie zu prüfen." with the open dialog's list of the Errors; the reader's codes with `refusalSentence`) and the actions "Abbrechen" and primary "Andere Datei wählen…", which opens the picker inside its click from inside the dialog.
- **After "Aktualisieren":** the dialog closes and the focus goes back to "Plan" or "Mehr"; the status of Task 2.
- Its "?" opens `{ topic: "rule-sets", anchor: "update" }`.

- [x] **Step 1: Write the failing tests** — `row-text.test.ts`: a label and its lines for each row kind, a contract row of each field, an `own` row, a rule without a label; German and English. `update-rules.test.ts` (fake deps as `ics-page.test.ts` has them): the defaults from the view, "Alle"/"Keine" per group and none for "Vertrag", the order checked-first, a recount per change with an older answer dropped (Review Focus 3), the no-row cases (record or the refusal with the focus target), nothing differs, a refusal and "Andere Datei wählen…" reading the next file (Review Focus 4), the update's failure. The commands test: `pickRuleSet` opens the picker synchronously.
- [x] **Step 2: Run them to verify they fail.**
- [x] **Step 3: Implement** the modules, the components (Svelte MCP autofixer), the picker variant, the commands, the mount, the menu entries "Regeln aus Regelwerk aktualisieren…" (`toolbar.updateRules`), the texts.
- [x] **Step 4: The help section and the dev facts** — `docs/dev/en/reference/rule-sets.md`, "The update": the dialog's facts (the pick, the file line and notices, the groups and rows, the warning, the actions and refusals, the focus), with its files. The user page `rule-sets.md` (en and de), `## Update rules from a rule set {#update}`: the steps' facts (what a row says, which rows start unchecked and why in a sentence, the warning, one undo step, the record without a row, what never changes); `npm run help:topics`, `npm run help:sync -- de reference/rule-sets.md`.
- [x] **Step 5: Run the tests to verify they pass**, `npm run typecheck`.
- [x] **Step 6: e2e of the touched specs** — as Task 3, Step 6, for "Kalenderquellen…".
- [x] **Step 7: Check and commit** — `npm run check`, then commit "Update a plan's rules from a rule set after a preview".

---

### Task 5: The how-to, the user pages and the dev docs

**Files:**
- Create: `docs/user/en/howto/share-rules.md`, `docs/user/de/howto/share-rules.md`
- Modify: `docs/user/help.json`, `docs/user/sync.json`; the user pages that name rule sets (`files`, `new-plan`, `plan-settings`, `calendar-sources`): a link to `rule-sets` where they speak of making or updating a rule set (leave "restlos can't edit rule sets" as it is: Plan 3 builds editing); `docs/dev/en/reference/controls.md` (the menus), `docs/dev/en/reference/glossary.md` ("Regeln aktualisieren" / "Update rules", "Als Regelwerk speichern" / "Save as rule set"), `docs/dev/en/reference/help.md` (the topic table), `docs/dev/en/explanation/rule-set-choices.md` (the page's reasons: the checkboxes for sources and templates, the hint that it makes a new rule set, the labels, no "Alle" in "Vertrag", the allowance in the warning, a rule named by its ID); a new issue for the gallery sections of the two dialogs; the spec's "File operations (editor behavior)": the rows "Save as rule set" and "Update rules from rule set" move into `rule-sets.md`, its status line names what is left (opening a rule set for editing and its Save as, the double-click of the installed web app, the list of notes and manual changes); issue 0055 (move the spec into the docs) gets the rows.

The how-to `share-rules` (en and de): "Pass an employer's rules on as a rule set": the decision first (a new rule set or a new version of one already passed on: a new version needs the rule set opened for editing, which isn't built yet, so the how-to covers making one and updating plans from one); steps: make it from a plan ("Als Regelwerk speichern…", what to uncheck), pass the file on, colleagues create plans from it (link `new-plan#rule-set`), colleagues update their plans from a later file (link `rule-sets#update`). Each step's facts come from the reference pages; facts the code shows go into the dev page in the same commit.

- [x] **Step 1: Write the pages and docs**, `npm run help:topics`, `npm run help:sync -- de howto/share-rules.md` and for every changed German twin.
- [x] **Step 2: Check** — `npm run check:fast`; run the help e2e that lists every topic (`e2e/help-guides.spec.ts` or the spec that opens each topic; grep `e2e/` for `help.json` or the Contents page) and fit it.
- [x] **Step 3: Commit** — `npm run check`, then commit "Explain how to pass rules on as a rule set and move the commands out of the spec".

---

### Task 6: e2e of the two commands

**Files:**
- Create: `e2e/rule-set-commands.spec.ts`
- Modify: `e2e/helpers.ts` only for a helper two tests share

**Interfaces:**
- Consumes: the built dialogs; `e2e/helpers.ts` (`openApp`, `openEditedExample`, `exampleText`, `editedPlan`, `jsonFile`, `stubFilePicker`, `stubSavePicker`, `useFileInput`, `useDownload`, `downloadedText`, `axeViolations`, `hintLive`).

Tests, in German (`locale: "de-DE"`), at 1280 px unless named:
- **Flow A:** "Als Regelwerk speichern…" from the File menu with a saved example plan; uncheck one source; "Speichern…" with `stubSavePicker`: the written text is a rule set without that source, named `{name}.regeln.json`; the hint line says "Regelwerk „…“ gespeichert."; the plan isn't marked changed. With `useDownload`: a download, and the download note shows. A cancelled picker: the dialog stays open, nothing written.
- **Flow C:** the example plan (made from `examples/rules/beispiel-gmbh.regeln.json` at revision 1) and an edited copy of that rule set at revision 2, one rule changed and a mandatory source added, built in the test from the file's JSON; "Regeln aus Regelwerk aktualisieren…": the rows, the warning "Danach bleiben …", "Aktualisieren": the source shows in the calendar, the hint line says "Regeln aktualisiert: 2 Änderungen übernommen."; Ctrl+Z brings it back with "Rückgängig: Regeln aktualisiert." (Review Focus 5).
- **Flow D:** another rule set's `id` (the "nicht mehr im Regelwerk" rows unchecked); an older revision (every row unchecked); a plan file refused, then "Andere Datei wählen…" with a good file (Review Focus 4); nothing differs; no row checked under `same` ("Wähle mindestens eine Änderung."); the record with no row under `newer`: a copy at revision 2 whose only difference is the week (Review Focus 1).
- **Keyboard:** the update dialog's heading has the focus; Tab reaches "Alle" of "Tagesregeln" before its first checkbox; Escape closes and the focus goes back to "Plan".
- **Compact (375 px):** both entries in "Mehr"; the update dialog's actions in view.
- **axe** on both dialogs at 320 px and 1280 px, light and dark.

- [x] **Step 1: Write the spec.**
- [x] **Step 2: Run it** — `ulimit -c 0; nice -n 19 taskset -c 0-3 npm run test:e2e:file -- e2e/rule-set-commands.spec.ts --project=chromium --project=firefox`, then `--project=webkit --workers=1`.
Expected: all pass in the three browsers.
- [x] **Step 3: Check and commit** — `npm run check`, then commit "Test the rule set commands end to end".
