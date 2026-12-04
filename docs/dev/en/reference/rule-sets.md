<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Rule sets

This page describes how restlos makes rule sets from plan files, compares a plan file with a rule set, updates the plan from it and holds a rule set on screen for editing; the format of a rule set is in [File format, Rule sets](file-format.md#rule-sets).

## Save as rule set

`toRuleSet(file, id, choice?)` in `src/engine/file/write.ts` makes the rule set of a plan file with the new `id` and `revision` 1. It leaves out the plan, `ruleSet`, every `origin` and the personal sources (`otherPlan` and `needed`), and keeps the contract (with its rules, without their `origin`) and the color scheme.

The optional `choice` (`RuleSetChoice`) says what else goes in:

| Field | Value |
| --- | --- |
| `keepPlace` | `false`: `contract.region` is `{ country }` alone, without `state` and `options`; `true`: the region as in the plan file |
| `sources` | the ids of the plan file's sources that go in |
| `templates` | the ids of the plan file's templates that go in |

- Without `choice`, the region, every source other than a personal one and every template go in.
- A personal source never goes in, even when its id is in `choice.sources`.
- Sources and templates keep the plan file's order.

### The dialog

"Als Regelwerk speichern…" ("Save as rule set…", `toolbar.saveRuleSet`) in the File menu, after "Speichern unter", and in the More menu on the compact toolbar, opens the dialog "Als Regelwerk speichern" ("Save as rule set") on the plan on screen, the example included (`fileCommands.openSaveRuleSet`). Without a plan it does nothing. The dialog is `src/ui/files/SaveRuleSetDialog.svelte`; its lists and its choice come from `src/ui/files/save-rule-set.ts`, and the saving from `app.saveRuleSet` ([File operations, Save as rule set](file-operations.md#save-as-rule-set)).

- **Opening:** the title takes the focus. Every opening starts with every box checked. The dialog asks the plan's worker for the setup data, for the names of the local rules (`app.planSetup`). When it takes longer than 300 ms, the dialog shows "Wird geladen …" ("Loading…"). When the data doesn't come, an alert says "„Als Regelwerk speichern“ konnte nicht starten. Lade die Seite neu und versuche es noch einmal." ("“Save as rule set” couldn't start. Reload the page and try again."), and "Abbrechen" is the only action.
- **The hint:** first, always shown, and the dialog's description: "Das gibt ein neues Regelwerk. Für eine neue Version eines Regelwerks, das du schon weitergegeben hast, öffne es und wähle „Regelwerk bearbeiten“." (`"This makes a new rule set. For a new version of a rule set you already passed on, open it and choose “Edit rule set”."`, `saveRuleSet.newHint`; [The rule set on screen](#the-rule-set-on-screen)).
- **"Kommt ins Regelwerk"** ("Goes into the rule set"), a level-3 heading, then four lines of text:
  - the contract name in the UI language as "Name: {name}", or "Ohne Namen" ("No name");
  - the place as "Arbeitsort: {state}, {country}" ("Place of work: …"), followed by "; örtliche Feiertage: {names}" ("; local holidays: …") with the local rules that are on and apply in the plan's state (`placeRuleKeys`). While the place's box is off, and for a region without a state, it is "Arbeitsort: {country}";
  - the work week as "Arbeitswoche: Mo–Do ganz, Fr halb und Sa–So frei" ("Work week: Mon–Thu full, Fri half and Sat–Sun free"): the week entry valid on the period's first day, as the Plan settings dialog starts from it, from Monday to Sunday, with neighbouring days of the same amount joined (`weekRuns`). An amount is "frei", "halb" or "ganz" ("free", "half", "full"), any other amount a fraction of a day;
  - the number of day rules, "{count} Tagesregeln" ("{count} day rules").
- **The groups:** the hint "Nimm heraus, was nur dich betrifft, zum Beispiel einen Kalender deiner Familie." (`"Take out what concerns only you, such as a calendar of your family."`, `saveRuleSet.partsHint`), then the group "Kalenderquellen" ("Calendar sources") with every source not of the types `otherPlan` and `needed`, and the group "Vorlagen" ("Templates") with every template, each in the plan's order. Each group has a level-3 heading, the buttons "Alle" ("All") and "Keine" ("None"), and one checkbox per part, labelled by its name in the UI language. A group without parts shows "Keine" ("None") as text, without buttons and checkboxes. The hint shows only when at least one group has parts, and it describes the groups that have parts.
- **The place's box:** "Bundesland und örtliche Feiertage ins Regelwerk übernehmen" ("Include the state and the local holidays in the rule set"), checked, with the hint "Ohne Häkchen fragt ein neuer Plan aus dem Regelwerk nach dem Bundesland und den örtlichen Feiertagen." ("Without it, a new plan from the rule set asks for the state and the local holidays."). It shows only when the plan's region has a state.
- **"Bleibt im Plan"** ("Stays in the plan"), a level-3 heading, then the line "Zeitraum, Kontingent, Urlaub, Notizen und von Hand geänderte Tage" ("Period, allowance, leave, notes and manually changed days") and one line per source of the types `otherPlan` and `needed`, by name.
- **The choice** (`saveRuleSetChoice`): `keepPlace` is the place's box, and true for a region without a state; `sources` and `templates` are the ids of the checked parts, in the plan's order. A source of the types `otherPlan` and `needed` is never in it.
- **"Speichern…"** ("Save…"), the primary action, calls `app.saveRuleSet` with the choice inside its click, so the save picker opens with the suggestion `{contract name}.regeln.json`, or `restlos.regeln.json` for a plan without a contract name (`ruleSetName`, [File operations, Names](file-operations.md#names)). While the save runs, and while a plan's save runs, it ignores clicks (`aria-disabled`).
  - A save closes the dialog. The focus goes back to the menu's button, "Datei" ("File") or "Mehr" ("More"), and the hint line names the rule set ([Hint line](screen-sizes.md#hint-line)).
  - A cancel in the save picker leaves the dialog open, with its checks.
  - A failure shows in the dialog as an alert above the lines, which takes the focus: "Das hat wegen eines Fehlers in restlos nicht geklappt." ("That didn't work because of an error in restlos."), or the text for a worker that died.
- **The plan stays as it is:** no undo step, no unsaved change, the same file.
- **"Abbrechen"** ("Cancel") and Escape close the dialog without saving; the focus goes back to the menu's button.
- **Help:** its "?" opens the help topic `rule-sets` at `save-as-rule-set`.

## The difference

`ruleSetDiff(plan, ruleSet)` in `src/engine/file/rule-set-diff.ts` compares a plan file with a rule set and gives the rows of their difference (`RuleSetDiff`), which an update can apply. The reasons for its rows and defaults are in [Rule set choices](../explanation/rule-set-choices.md).

### Relation

`relation` compares the plan's `ruleSet` with the rule set:

| `relation` | Plan's `ruleSet` |
| --- | --- |
| `newer` | the rule set's `id`, with a lower `revision` |
| `same` | the rule set's `id`, with the same `revision` |
| `older` | the rule set's `id`, with a higher `revision` |
| `other` | another `id` |
| `none` | absent |

`recordable` is true for `newer`, `other` and `none`: an update with no row checked records the rule set in the plan's `ruleSet`. For `same` and `older` it is false.

### Copied parts

- Rules, sources and templates are matched by `id` within their list, whatever their `origin`.
- A plan part is **copied** when its `origin` is the rule set's `id` or the `id` of the plan's `ruleSet`. Every other plan part is **own**.
- A personal source (`otherPlan` or `needed`) is always own, whatever its `origin`.
- A personal source that shares its `id` with a source of the rule set gives no row, like an own part the rule set lacks: the plan keeps it, and the rule set's source of that `id` is not offered, since no `id` ever changes.

Each row (`PartRow`) has `key` (`rule:<id>`, `source:<id>` or `template:<id>`), `list`, `id`, `kind`, `own`, `checked` and `aspects`:

| Rule set | Plan | `kind` | `own` | `checked` for `newer` |
| --- | --- | --- | --- | --- |
| part `X` | no part `X` | `missing` | false | true |
| part `X` | copied `X`, other content | `differs` | false | true |
| part `X` | copied or own `X`, same content | no row | | |
| part `X` | own `X`, other content | `differs` | true | false |
| no part `X` | copied `X` | `gone` | false | true |
| no part `X` | own `X` | no row | | |

- For `other` and `none`, `gone` rows start unchecked; the other rows start as for `newer`.
- For `same` and `older`, every row starts unchecked, the contract's rows included.
- `aspects` names what differs in a `differs` row. It is empty for `missing` and `gone`.
- `parts` holds the rules, then the sources, then the templates. Within each list, the rows follow the rule set's order, then the plan's `gone` parts follow in the plan's order.

### What content means

Parts compare by the form `writeFile` writes them in, without `origin`:

| Part | Compared | `aspects` |
| --- | --- | --- |
| rule | every written field but `origin` | `label`; `match`; `validity` (`validFrom`, `validUntil`); `effect` (`requiredAtMost`, `requiredExactly`, `mandatory`); `part`; `note`; `references` |
| source | `type` and `entries` | `type`; `entries` |
| template | `name`, `api`, `typst`, `typ` and `images` | `name`; `code` (`api`, `typst`, `typ`); `images` |

A source's `name`, `color` and `visible` are not compared.

### The contract's fields

Each contract field that differs is a row (`ContractRow`) with `key` `contract:<field>`, `field` and `checked`. `contract` lists them in this order:

| `field` | A row when | `checked` for `newer`, `other` and `none` |
| --- | --- | --- |
| `name` | the names differ | when the plan has a `ruleSet` and its `contract.name` equals `ruleSet.name`, or it has no name and `ruleSet.name` is `ruleSet.id` |
| `description` | the descriptions differ | true |
| `minUnit` | the smallest leave units differ | true |
| `week` | the lists of week entries differ | false |
| `place` | the rule set has a `state` and the plan's country, and the state or the local rules that are set to true differ from the plan's | false |
| `theme` | the color schemes differ as stored | true |

- For `same` and `older`, every contract row starts unchecked.
- A rule set without a `state` has no `place` row.
- A rule set of another country has no `place` row either.
- The country and the references have no row.

`unchanged` counts the parts that have the same content on both sides and the contract fields that are compared and match.

## The update

A plan takes the changes of a rule set only through this update, from "Regeln aus Regelwerk aktualisieren…" ("Update rules from rule set…") ([The dialog of the update](#the-dialog-of-the-update)). `applyRuleSetUpdate(plan, ruleSet, chosen)` in `src/engine/file/rule-set-update.ts` applies the rows of `ruleSetDiff(plan, ruleSet)` whose `key` is in `chosen` and returns the updated plan file. It computes the difference itself. A key that is no row of that difference is ignored. The edit `{ kind: "ruleSetUpdate", ruleSet, chosen }` of `applyEdit` in `src/engine/file/edit.ts` calls it, with `chosen` as a list of keys. The reasons are in [Rule set choices, The update](../explanation/rule-set-choices.md#the-update).

### Parts

| Row | Chosen | Not chosen |
| --- | --- | --- |
| `missing` | added at the end of its list, in the rule set's order, with `origin` the rule set's `id` | not added |
| `differs` | replaced in its place by the rule set's part, with `origin` the rule set's `id`; a source keeps the plan's `name`, `color` and `visible` | kept as the plan has it |
| `gone` | removed | kept |

- Every copied part that stays in the plan gets the rule set's `id` as its `origin`, whether its row was chosen or not.
- Every own part with the same content as the rule set's part of its `id` gets the rule set's `id` as its `origin` too.
- A personal source (`otherPlan` or `needed`) stays as it is, with its `origin`: it has no row, also when it shares its `id` with a source of the rule set.
- No part gets a new `id`.

### The contract

A chosen contract row takes the rule set's value:

| `field` | Value |
| --- | --- |
| `name`, `description` | the rule set's; absent when the rule set has none |
| `minUnit` | the rule set's |
| `week` | every entry of the rule set's `week` |
| `place` | the plan's country with the rule set's `state` and `options`; without `options` when the rule set has none |
| `theme` | the rule set's |

- A rule set without a `state` has no `place` row, so the plan keeps its `state` and `options`.
- The plan's references stay. For each key that a rule added or replaced by a chosen row cites, the plan gets the rule set's reference, which replaces the plan's reference of that key.
- Without a chosen rule row, the references don't change.

### After the update

- `ruleSet` is `{ id, name, revision }` of the rule set, with `name` its `contract.name` or else its `id`, as a plan made from the rule set has it.
- `plan` stays the same object.

### Refusals

The update throws an `EditError` and leaves the plan unchanged:

| `reason` | When |
| --- | --- |
| `noChoice` | `chosen` names no row, and `recordable` is false |
| `rules` | the result has more than 1000 rules |
| `sources` | the result has more than 50 sources |
| `templates` | the result has more than 20 templates |
| `references` | the result has more than 100 references |
| `sourceDays` | the sources of the result hold more days in the period's computation window than the limit |
| `fileBytes` | the result, written without indentation, is larger than the limit of the file size and larger than the plan before |

An empty `chosen` with `recordable` true records the rule set: only `ruleSet` and the `origin`s change.

### The dialog of the update

"Regeln aus Regelwerk aktualisieren…" ("Update rules from rule set…", `toolbar.updateRules`) in the Plan menu, after "Kalenderquellen…", and in the More menu on the compact toolbar, after "Kalenderquellen…", picks a rule set for the plan on screen, the example included (`planCommands.pickRuleSet`). Without a plan it does nothing. The dialog "Regeln aktualisieren" ("Update rules") is `src/ui/plan/rules/UpdateRulesDialog.svelte`, with one group per `src/ui/plan/rules/RuleRows.svelte`. Its state is `UpdateRulesState` in `src/ui/plan/rules/update-rules.svelte.ts` (`planCommands.updateRules`), and the texts of a row come from `rowText` in `src/ui/plan/rules/row-text.ts`. The rows, their defaults, the warning and the update come from the plan's worker, through `app.ruleSetRead`, `app.ruleSetCheck` and `app.ruleSetUpdate` ([Architecture, Worker](architecture.md#worker)).

- **The pick:** the picker opens synchronously inside the click, with the type "Regelwerke" ("Rule sets", `ruleSet.pickerTypes`), `application/json` with `.json`. It doesn't ask for write permission (`showReadPicker` in `src/ui/files/picker.ts`). Without File System Access, or when its picker fails for another reason than a cancel, the page's one file input does, whose next file then goes to the update in place of an open (`fileCommands.readThroughInput`); from inside the dialog, the dialog's own file input does. A cancel changes nothing. The page refuses a file larger than `LIMITS.fileBytes` plus a byte-order mark before reading it (`tooLargeToRead`), and one it can't read. Otherwise it sends the text to the worker (`ruleSetRead`) and asks for the setup data, for the names of states and local rules (`app.planSetup`). The dialog opens once the read or the refusal is in. When the worker doesn't answer, nothing opens, and an open dialog closes. While a file opens or a save runs (`app.occupied`), the page doesn't send the text: a pick from the menu opens nothing, and the hint line says why ([Hint line](screen-sizes.md#hint-line)); a pick from inside the dialog keeps it open and shows "Das Regelwerk wurde nicht gelesen, weil gerade eine Datei gespeichert oder geöffnet wird. Wähle es danach noch einmal." (`"The rule set wasn't read because a file is being saved or opened. Choose it again afterwards."`, `updateRules.busy`) as its refusal.
- **Opening:** the title takes the focus, and so it does after each pick. The dialog's description is the file line and the relation's notice.
- **The file line:** "„{name}“, Revision {revision}." ("“{name}”, revision {revision}.") with the rule set's contract name in the UI language, else its `id`. For `newer` it adds "Dein Plan stammt aus Revision {revision}." (`"Your plan comes from revision {revision}."`), with the plan's revision.
- **The notice**, one paragraph after the file line, by `relation`:

| `relation` | Notice |
| --- | --- |
| `other` | "Dein Plan stammt aus „{plan's rule set}“, diese Datei ist ein anderes Regelwerk: „{name}“. Teile aus „{plan's rule set}“, die es darin nicht gibt, stehen unter „nicht mehr im Regelwerk“." (`"Your plan comes from “…”; this file is another rule set: “…”. Parts of “…” it doesn't have are listed as “no longer in the rule set”."`) |
| `none` | "Dein Plan stammt aus keinem Regelwerk. Teile, die du selbst angelegt hast, bleiben." (`"Your plan comes from no rule set. Parts you added yourself stay."`) |
| `older` | "Diese Datei ist älter als die, aus der dein Plan stammt (Revision {revision}). Setzt du Häkchen, gehen diese Regeln auf den älteren Stand zurück." (`"This file is older than the one your plan comes from (revision {revision}). Checked rows take these rules back to the older state."`), with the plan's revision |
| `same` | "Diese Datei hat dieselbe Revision wie die, aus der dein Plan stammt. Was abweicht, wurde wahrscheinlich in deinem Plan geändert." (`"This file has the same revision as the one your plan comes from. What differs was most likely changed in your plan."`) |

- **The hint:** "Hast du etwas davon in deinem Plan selbst geändert oder entfernt, nimm das Häkchen weg." (`"If you changed or removed any of this in your plan yourself, uncheck it."`, `updateRules.hint`), always shown while there are rows.
- **The groups:** "Vertrag" ("Contract"), "Tagesregeln" ("Day rules"), "Kalenderquellen" ("Calendar sources") and "Vorlagen" ("Templates"), in this order, each with a level-3 heading; a group without rows is left out. All groups but "Vertrag" have the buttons "Alle" ("All") and "Keine" ("None"), which check and clear the group. Within a group, the rows whose `checked` is true come first, then the others, each in the view's order; the order doesn't change while boxes change. Each read starts with the rows whose `checked` is true checked ([Copied parts](#copied-parts), [The contract's fields](#the-contracts-fields)).
- **A row's label** is the part's name with how the file differs: "{name} – nicht in deinem Plan" (`"– not in your plan"`) for `missing`, "– anders als in deinem Plan" (`"– differs from your plan"`) for `differs` and for a contract row, "– nicht mehr im Regelwerk" ("– no longer in the rule set") for `gone`. The name is a source's or template's `name` or a rule's label in the UI language, a rule without a label by its `id`, as the day detail names it. A contract row is named by its field: "Name", "Beschreibung" ("Description"), "Kleinste Urlaubseinheit" ("Smallest leave unit"), "Arbeitswoche" ("Work week"), "Arbeitsort" ("Place of work") or "Farbschema" ("Color scheme").
- **A row's description** (`aria-describedby`), shown under its label, one line each:
  - a contract row: "Im Regelwerk: {value}" ("In the rule set: …") and "In deinem Plan: {value}" (`"In your plan: …"`). A name or a description is its text in the UI language, or "ohne Namen" ("no name") and "ohne Beschreibung" ("no description"). The smallest leave unit is named as its select names it: "Halbe Tage" ("Half days"), "Nur ganze Tage" ("Whole days only"), else the fraction of a day. The week is each entry's days as runs, as "Als Regelwerk speichern" writes them ("Mo–Do ganz, Fr halb und Sa–So frei"), and a later entry follows after "; " as "ab {date}: …" ("from {date}: …"). The place is the state by its name and "; örtliche Feiertage: {names}" ("; local holidays: …") for the local rules that are on and apply in that state, in the country's order (`stateRuleKeys`, which `placeRuleKeys` uses too), or "ohne Bundesland" ("no state"); without the setup data, the state and the rules that are on are named by their ids. The color scheme has one line, "Im Regelwerk: anders" ("In the rule set: different");
  - a part row: one line per aspect that differs. A rule: "Anderer Name" (`label`), "Andere Tage" (`match`), "Andere Gültigkeit" (`validity`), "Andere Wirkung" (`effect`), "Anderer Tagesteil" (`part`), "Andere Notiz" (`note`), "Andere Grundlagen" (`references`). A source: "Andere Art" (`type`), "Andere Einträge" (`entries`). A template: "Anderer Name" (`name`), "Anderer Vorlagentext" (`code`), "Andere Bilder" (`images`). The English lines start with "Different". An `own` row adds "Die Tagesregel in deinem Plan hast du selbst angelegt." (`"You made the day rule in your plan yourself."`), or "Die Quelle …" ("the source") and "Die Vorlage …" ("the template").
- **The hints of the contract rows:** a row of the name, the week or the place whose `checked` is false has a hint that is always shown, part of its description: "Dein Plan kann einen eigenen Namen haben. Mit Häkchen bekommt er den Namen des Regelwerks." (`"Your plan may have a name of its own. Checked, it takes the rule set's name."`), "Deine Woche kann von der des Regelwerks abweichen, zum Beispiel bei Teilzeit. Mit Häkchen gilt die Woche des Regelwerks." (`"Your week may differ from the rule set's, for example for part-time work. Checked, the rule set's week applies."`), "Dein Arbeitsort kann von dem des Regelwerks abweichen. Mit Häkchen gelten das Bundesland und die örtlichen Feiertage des Regelwerks." (`"Your place of work may differ from the rule set's. Checked, the rule set's state and local holidays apply."`).
- **Unchanged:** "Unverändert: {count}" ("Unchanged: {count}") under the groups, with `unchanged`, when it is more than 0.
- **Nothing differs:** without rows, the dialog says "Dein Plan stimmt mit diesem Regelwerk überein." (`"Your plan matches this rule set."`) in the place of the hint.
- **The warning:** in the dialog's footer, above the actions, a polite live region (`role="status"`) that "Aktualisieren" names in its description, always there while the read shows. Its lines: when `before` and `after` differ, the days left as the allowance panel writes them, an amount below 0 as days over the allowance: "Danach bleiben {after} Tage Urlaub statt {before}." (`"Afterwards {after} days of leave are left instead of {before}."`) with both at 0 or more; "Danach: {after} Tage über dem Kontingent statt {before} Tage übrig." ("Afterwards: {after} days over the allowance instead of {before} days left.") with only `after` below 0; "Danach: {after} Tage übrig statt {before} Tage über dem Kontingent." ("Afterwards: {after} days left instead of {before} days over the allowance.") with only `before` below 0; "Danach: {after} Tage über dem Kontingent statt {before}." ("Afterwards: {after} days over the allowance instead of {before}.") with both below 0. Each amount is written without its sign, with a no-break space before "Tag" or "Tage" ("day" or "days"), singular up to one day (`pluralCount`); then the leave off a new unit and the leave on days off in the words of Plan settings ([Plan settings](plan-settings.md)). A refused check shows its refusal there instead, in the words of a refused update. Each checkbox change, "Alle" and "Keine" ask `app.ruleSetCheck` again; an answer older than the newest request is dropped. The first warning is the read's.
- **"Aktualisieren"** ("Update"), the primary action, calls `app.ruleSetUpdate` with the checked keys in the view's order and their number. While it runs, and while a save runs, it ignores clicks (`aria-disabled`), and "Abbrechen" and Escape do nothing. An update closes the dialog; the focus goes back to the menu's button, "Plan" or "Mehr" ("More"), and the hint line says what the update did ([Hint line](screen-sizes.md#hint-line)).
  - No row checked: for a `recordable` view it records the rule set. Otherwise "Wähle mindestens eine Änderung." ("Choose at least one change.") shows under the groups as an alert, and the focus goes to the first checkbox. A checkbox change clears it.
  - Nothing differs: for a `recordable` view the actions stay "Abbrechen" and "Aktualisieren", which records the rule set. Otherwise the only action is "Schließen" ("Close").
  - A refusal shows as an alert above the file line, with the focus on it, and the dialog stays:

| `reason` | Text |
| --- | --- |
| `rules`, `sources`, `templates`, `references` | "Ein Plan hat höchstens {max} Tagesregeln." ("A plan has at most {max} day rules."), with "Kalenderquellen", "Vorlagen" or "Grundlagen" and the limit, and "Nimm Häkchen weg, um weniger zu übernehmen." ("Uncheck rows to take fewer.") |
| `sourceDays` | "Die Kalenderquellen hätten danach zu viele Tage im Zeitraum." ("The calendar sources would then hold too many days in the period."), with the same second sentence |
| `fileBytes` | "Die Plandatei wäre danach größer als 10 MB." ("The plan file would then be larger than 10 MB."), with the same second sentence |
| `noChoice` | "Wähle mindestens eine Änderung." ("Choose at least one change.") |
| any other, and an update that fails | "Die Regeln konnten nicht aktualisiert werden. Lade die Seite neu und versuche es noch einmal." ("The rules couldn't be updated. Reload the page and try again.") |

- **Refusals of the file:** the dialog shows the sentence: for `notRuleSet` "Diese Datei ist eine Plandatei, kein Regelwerk." ("This file is a plan file, not a rule set."); for `errors` "Diese Datei hat Fehler. Öffne sie, um sie zu prüfen." ("This file has Errors. Open it to check it."), followed by the Error entries as the open dialog lists them, with their subject and path; for the reader's refusals and the page's own the open dialog's sentence (`refusalSentence` in `src/ui/files/entries.ts`). The actions are "Abbrechen" and, primary, "Andere Datei wählen…" ("Choose another file…"), which opens the picker inside its click, through the dialog's own file input where there is no File System Access. While the picked file is read, it ignores clicks.
- **"Abbrechen"** ("Cancel") and Escape close the dialog without a change; the focus goes back to the menu's button. Answers that come for a closed dialog change nothing.
- **Help:** its "?" opens the help topic `rule-sets` at `update`.

## The rule set on screen

The worker holds a rule set for editing as a document (`Session` in `src/ui/worker/session.ts`).

- **Open:** after an open that read a rule set, `editRuleSet` with a `year` turns the kept rule set into the document on screen and is answered with `opened`, as `plan` and `create` are: `kind: "plan"`, the state and an empty list. The page sends the year that New's year select starts with (`setupYear` in `src/ui/files/new-setup.ts`: this year until September, the next from October; `app.editRuleSet`, [File operations, Editing a rule set](file-operations.md#editing-a-rule-set)). On the page the request comes from "Regelwerk bearbeiten" or "Ohne diese Teile bearbeiten" in the open dialog; `serve` treats it as `plan` and `create`, which make a pending open stale, and the client sends it only after an open resolved with a rule set and no `plan` or `editRuleSet` followed (`src/ui/worker/client.ts`). Without a kept rule set it is answered with `failed`.
- **The document:** a plan file with the rule set's `id`, `revision`, contract, sources, templates and theme, and an empty plan: allowance 0, no leave, overrides or notes. The history's files keep one fixed period; the counting, the meta and the iCal read see the document with the preview year's period, 1 January to 31 December, and the source-day check of an edit sees that period too.
- **Meta:** `PlanMeta.kind` is `"ruleSet"` and `previewYear` the year shown; `period` is that year and `allowance` 0. A plan's meta has `kind: "plan"` and no `previewYear`. `PlanState.revision` is the rule set's revision as opened or last saved.
- **Preview year:** `previewYear` with a `year` computes the document again in that year and is answered with `state`. It adds no undo step, leaves `changed` as it is and is never written. A year in which the sources of any step of the history have more than `LIMITS.sourceDays` days in the computation window keeps the old year and is answered with `failed` and the `edit` reason `sourceDays`; a year out of range with `range`. `editRuleSet` checks its year the same way and keeps the rule set after a refusal. For a plan, `previewYear` is answered with `failed`.
- **Holidays:** a rule set without a state gives the nationwide holidays only ([Architecture, Engine](architecture.md#engine)).
- **Changed:** as for a plan, from the contract, the sources, the templates and the theme. A rule set whose read report had an Error counts as changed until its first save, as a plan does.
- **Edits:** a `settings` edit with `range` is refused with `range`, one with `allowance` with `allowance`. The step of a `settings` edit is labelled `ruleSetSettings`, a plan's `settings`; the answer to `edit` carries the label of the step it makes, as `undo` and `redo` carry the step they moved over. A changed `week` starts at the first week entry's `from`, unless the edit gives `weekFrom`. `state: null` leaves the country alone. A `sourceAdd` of a personal source (`otherPlan`, `needed`) and a `sourceReplace` are refused with `source`, an update from a rule set with `failed`. The same holds for `settingsCheck`.
- **Save:** `save` writes the current step's document as the rule set it is: `kind: "ruleSet"`, without `plan` and `ruleSet`, and the writer leaves out every `origin` and personal source. Save (`"same"`) keeps the `id` and raises the revision by 1; Save as (`"copy"`) gives a new `id` and revision 1. `written` carries the rule set's fingerprint; `saved` commits as for a plan.
- **Refused requests:** for a rule set on screen, the requests that mean a plan are answered with `failed`: `apply`, `ruleSetRead`, `ruleSetCheck`, `ruleSetUpdate`, `ruleSetText`, `otherPlanRead`, `otherPlanAdd`, `otherPlanReplace`, `printOverview`, `icsEvents`, `next`, `fingerprint` and `snapshot`. A rule set on screen has no recovery copy and no revision record, so the page asks for neither `fingerprint` nor `snapshot`: it branches on `PlanMeta.kind`, not on the open's `opened.kind`, which is `"plan"` for the document.
- **Unchanged requests:** `undo`, `redo`, `preview`, `icsRead`, `icsAdd`, `sourceIcsEvents`, `template` and `setupData` work as for a plan; `icsRead` and `sourceIcsEvents` take the preview year as the period.

### On the page

The page branches on `PlanMeta.kind`: with `"ruleSet"` the main screen shows the rule set without leave or allowance, and the plan's controls stay as they are for a plan.

- **Heading:** the contract name in the UI language, else the file name without `.revN` and the extension, else "Regelwerk" ("Rule set", `ruleSet.untitled`; `planName` in `src/ui/files/new-bases.ts`).
- **In the place of the period:** "Regelwerk, Revision {n}" ("Rule set, revision {n}", `toolbar.revision`), with `PlanState.revision`, and the select "Vorschaujahr" ("Preview year", `toolbar.previewYear`) with the hint "Nur zur Ansicht, wird nicht gespeichert." ("For viewing only, not saved.", `toolbar.previewYearHint`) below it (`src/ui/screens/Toolbar.svelte`). Its years are those of New's year select, `yearChoices` of today's month, with the year shown added (`yearsWith` in `src/ui/files/new-setup.ts`); it shows `PlanMeta.previewYear`. A choice calls `app.previewYear`. A refused year keeps the select at the year shown, and the hint line says why ([Screen sizes, Hint line](screen-sizes.md#hint-line)).
- **Print:** Ctrl+P and the browser's print menu print the sheet of the view, headed "Regelwerk „{name}“ – {year}" ("Rule set “{name}” – {year}", `print.wall.headingRuleSet`), with the contract name in the UI language, else the file's name, and the preview year ([Print, The sheet of the view](print.md#the-sheet-of-the-view)). The menus offer no print for a rule set.
- **Window title:** "{name} (Regelwerk) – restlos" ("{name} (rule set) – restlos", `app.titleRuleSet`), with "• " in front while there are unsaved changes; the name is the file's name with its extension.
- **Menus:** the File menu, the menu "Regelwerk" and the More menu hold no plan commands ([Controls, Rule set on the toolbar](controls.md#rule-set-on-the-toolbar)). "Auswählen" ("Select") doesn't show.
- **Panel:** in the sidebar, below the compact bar and in its sheet, `RuleSetPanel` (`src/ui/allowance/RuleSetPanel.svelte`) takes the place of the allowance panel; its region is named "Regelwerk" ("Rule set", `ruleSet.panel.label`). It shows the note of `ruleSetNote` (`src/ui/allowance/rule-set-note.ts`), then the legend with its button that opens the Kalenderquellen dialog ([Allowance display, Legend](allowance-display.md#legend)). No allowance, totals, stretches, problems or period.
  - "Ein Regelwerk hat keinen Zeitraum, kein Kontingent und keinen Urlaub. Der Kalender zeigt, wie viel an jedem Tag des Jahres {year} zu arbeiten ist." ("A rule set has no period, allowance or leave. The calendar shows how much work each day of {year} has.", `ruleSet.panel.note`), with the preview year.
  - Without a state: "Ohne Bundesland zeigt der Kalender nur die bundesweiten Feiertage; ein neuer Plan fragt nach dem Bundesland." ("Without a state the calendar shows only the nationwide holidays; a new plan asks for the state.", `ruleSet.panel.noState`).
  - Last: "Einen eigenen Plan legst du mit „Neuer Plan…“ → „Aus Regelwerk-Datei…“ an." (in English: a plan of one's own comes from “New plan…” → “From rule set file…”; `ruleSet.panel.ownPlan`).
- **Compact bar:** one line, "Regelwerk – ohne Urlaub und Kontingent" ("Rule set – no leave or allowance", `ruleSet.bar`), and "Details", which shows the panel as it shows a plan's allowance panel: below the bar, or in the sheet on a compact main screen. No allowance bar and no problem count.
- **Calendar:** the views and their cells as for a plan; no input books or previews leave ([Calendar interaction, A rule set on screen](calendar-interaction.md#a-rule-set-on-screen)). The hint line's resting text is "Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist." ("Choose a day to see how much work it has.", `hint.ruleSetIdle`), shown beside its live region whenever it has nothing else to say.
- **Day detail:** without the leave part, the cost, the work left and the problems ([Day detail, Detail view](day-detail.md#detail-view)).
- **Regelwerkseinstellungen:** the Plan settings dialog in its rule set mode, titled "Regelwerkseinstellungen", without the period, the allowance and the warnings, and with "Kein Bundesland" as the state's first choice ([Plan settings, A rule set on screen](plan-settings.md#a-rule-set-on-screen)).
- **Kalenderquellen:** the dialog without "Urlaub aus anderem Plan…" and without the meaning "Freizeit nötig", with texts that don't address the employee ([Calendar sources, A rule set on screen](calendar-sources.md#a-rule-set-on-screen)).
- **Vorlagen:** the print dialog's Vorlagen page alone, in the dialog "Vorlagen", with "Schließen" and without "Als Projekt exportieren" ([Print, The Vorlagen dialog](print.md#the-vorlagen-dialog)).
- **What can't be edited:** the day rules, the references and the description of a rule set have no dialog, as in a plan; Save writes them as they were opened.
- **New:** the ways-in page has no "Plan für den nächsten Zeitraum" ([New plan, Ways-in page](new-plan.md#ways-in-page)): `app.nextBasis` is `undefined` for a rule set.
- **The safety net:** `app.apply`, `app.preview`, `app.previewDay` and `app.select` send nothing to the worker for a rule set, and `app.selectMode` stays off (`src/ui/state/app.svelte.ts`).

