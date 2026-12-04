<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Rule sets: design of the work package `wp-rule-sets`

**Base:** `wp-help` at `be29b3d` ("Hand off the help work package"). It waits for the maintainer's merge, as do `wp-exports` at `5b9741b` and the packages below it that its hand-off names. After those merges, `wp-rule-sets` is rebased with `git rebase --rebase-merges --update-refs --onto main be29b3d wp-rule-sets`.

**Scope source:** the spec's sections "Files: plan file, rule set and settings", "File operations (editor behavior)" (the rule set rows) and "Format". The roadmap's version 1 lists "Save as rule set" and "Update rules from rule set".

**Issues:** none covers these commands; the spec's status lines track them. Issue 0055 (move the spec into the docs) gets the rows of the sections this package moves.

## Intent

An employer's rules reach a plan through a rule set (`.regeln.json`). Today a person can create a plan from a rule set, and nothing else: restlos can't make a rule set, change one, or bring a changed one into a plan made from it. The person who keeps the rules for colleagues (someone in HR, a works council, the one colleague who sorted out the closure days) has to write JSON by hand, and the colleagues' plans never learn of a change.

This package closes that loop:

1. A plan becomes a rule set: "Als Regelwerk speichern…" ("Save as rule set…").
2. A rule set is opened and changed in the calendar, and saved as a new revision of the same rule set: "Regelwerk bearbeiten" ("Edit rule set") in the open dialog, then Save and Save as.
3. A plan takes the changes of its rule set's new revision, after a preview with a checkbox per difference: "Regeln aus Regelwerk aktualisieren…" ("Update rules from rule set…").

### Goals

- A rule set can be made, changed, saved and brought into a plan without writing JSON.
- The preview shows each difference in words. Nothing changes without a checkbox the person can see. The plan's leave, notes and period never change.
- A colleague whose plan came from revision 3 of a rule set gets revision 4's changes without losing what they added to their plan themselves.
- What leaves the plan through "Als Regelwerk speichern…" is listed before the file is written, and the person chooses its sources and templates. Leave, notes, the allowance and the personal sources never go into a rule set.

### Non-goals

- **Editing day rules, references and the description in the app.** Day rules are written by hand for plans as well ([Day rules format](../../dev/en/reference/day-rules-format.md)). The rule set editor edits what the app edits in a plan: the name, the place, the working time, the calendar sources and the templates.
- **A week list with dates in a dialog.** The rule set settings edit the week as Plan settings do. A rule set whose week changes on a date keeps its entries until a weekday is changed (see "Rule set settings").
- **The list of notes and manual changes.** It needs the day detail's note and override editing, which the spec's "Calendar interaction" plans and nothing has built yet. It stays in the spec.
- **The bundled rule sets and the question for left-out local rules of "First start".** A package of their own: they need the size budget (issue 0119, the help takes over a quarter of the size budget) and a way to mark a rule set that leaves the local rules out.
- **"Use colors from file?"** The colour package builds it. `theme` travels through every command here unchanged.
- **A recovery copy and a revision note for a rule set on screen.** See "Calls".
- **"Plan from this rule set" with a rule set on screen.** New's "Aus Regelwerk…" after a Save does it.
- **New gallery sections.** A new section's images have no baseline, and Playwright would write one. An issue lists the sections for the maintainer.

### Anti-goals

- An update that removes or replaces something the person added to their plan.
- A rule set that carries anything personal: leave, notes, the allowance, the period, "Leave from another plan" or "Time off needed" sources.
- A preview that says "changed" without saying what.
- A rule set on screen that looks like a plan: an allowance of 0, a period that isn't saved, or a click that seems to book leave.

## Constraints

- **Format:** `origin` on rules, sources and templates is the `id` of the rule set the part was copied from; a part without `origin` was added in the plan ([Plan files and rule sets](../../dev/en/reference/file-format.md), "Rule sets"). `ruleSet` is "the rule set the plan was created from or last updated from". A rule set is written without `plan`, `ruleSet`, `origin`, `otherPlan` and `needed` sources. No format change is needed.
- **Engine first:** the difference and the update are engine functions with tests before the UI uses them (`AGENTS.md`, "Working style"). Engine code over input of variable size gets a perf scenario in the same commit; its baseline waits for the maintainer.
- **The page computes nothing about the plan:** the worker computes the differences, applies the update and counts its warnings, as for Plan settings ([File operations choices](../../dev/en/explanation/file-operations-choices.md), "The warnings come from the worker").
- **Pickers inside the click:** every command that picks or saves a file opens the picker in its own click or key press, for the Firefox ESR.
- **Dialogs:** `Dialog` with the WAI-ARIA dialog pattern, a "?" with a help target, headings that take the focus, as the iCal import page and Plan settings do ([Controls](../../dev/en/reference/controls.md)).
- **Texts:** German and English in the ICU catalogs, labels that say what happens ("Speichern…" opens a picker), every choice with a hint that is always shown.
- **Security:** a picked rule set goes through `readFile` with its limits; nothing new reaches Typst.

## Approaches

### The rule set on screen

1. **The calendar with a preview year (chosen).** The worker computes the rule set like a plan without leave over one calendar year that the person picks on the screen and that is never saved. The calendar shows the required work, the holidays and the sources, as the spec asks ("calendar with required work and calendar sources, without plan and allowance"). Plan settings, the sources dialog and the Vorlagen page are reused in a rule set mode.
2. **A form of the rule set's parts, without a calendar.** Simpler, but the person can't see what the rules do on a day, and it is not what the spec describes.
3. **No editing; rule sets only from plans.** "Als Regelwerk speichern…" gives a new `id` every time, so the colleagues' plans would never match the new file, and "Regeln aus Regelwerk aktualisieren…" could only add everything again.

### The update

1. **A difference by `id` and `origin`, one row per part (chosen).** Each rule, source and template is matched by its `id`. A part counts as copied when its `origin` is the chosen rule set's `id` or the `id` in the plan's `ruleSet`. The contract's fields, which carry no `origin`, are compared one by one.
2. **Replace every copied part without a preview.** The spec asks for the preview.
3. **A three-way difference against the copy as it came.** It would tell the rule set's changes from the person's own, but the plan file holds only its own copy; keeping the original would need a format change and double the rules' size in every plan file.

## User flows

### Entry points

| Command | Where | Shows for |
| --- | --- | --- |
| "Als Regelwerk speichern…" ("Save as rule set…") | File menu after "Speichern unter"; More menu after "Speichern unter" | a plan, the example included |
| "Regeln aus Regelwerk aktualisieren…" ("Update rules from rule set…") | Plan menu after "Kalenderquellen…"; More menu after "Kalenderquellen…" | a plan, the example included |
| "Regelwerk bearbeiten" ("Edit rule set") | the open dialog of a rule set, on plain Open and on a drop | a rule set, not within a New run |
| "Regelwerkseinstellungen…" ("Rule set settings…"), "Kalenderquellen…", "Vorlagen…" ("Templates…") | the menu "Regelwerk" ("Rule set") in the place of "Plan"; the More menu in the place of the plan's entries | a rule set on screen |

### Flow A: a plan becomes a rule set

1. A person has a plan whose sources and templates their colleagues need too. File, "Als Regelwerk speichern…".
2. The dialog "Als Regelwerk speichern" ("Save as rule set") opens with its heading focused. A hint that is always shown: "Das gibt ein neues Regelwerk. Für eine neue Fassung eines Regelwerks, das du schon weitergegeben hast, öffne es und wähle „Regelwerk bearbeiten“." ("This makes a new rule set. For a new version of a rule set you already passed on, open it and choose “Edit rule set”.").
3. "Kommt ins Regelwerk" ("Goes into the rule set"): the name, the place, the working time and the number of day rules as text. Then the calendar sources and the templates as checkbox groups, each with "Alle" and "Keine", all checked. The group hint: "Nimm heraus, was nur dich betrifft, zum Beispiel den Urlaub deines Partners." ("Take out what concerns only you, such as your partner's leave.").
4. One checkbox: "Bundesland und lokale Regeln ins Regelwerk übernehmen" ("Include the state and the local rules in the rule set"), checked. Its hint: without it, a new plan from the rule set asks for the state and the local rules. The place in the list above follows it ("Arbeitsort: Deutschland" when unchecked). A plan whose country has no states shows no checkbox.
5. "Bleibt im Plan" ("Stays in the plan"): the period, the allowance, the leave, the notes, the manual changes, and by name every source of the types "Leave from another plan" and "Time off needed".
6. "Speichern…" ("Save…") opens the save picker inside the click, with the name `{contract name}.regeln.json`; without a picker it downloads the file. The dialog closes, and the hint line says "Regelwerk „firma.regeln.json“ gespeichert." ("Rule set “firma.regeln.json” saved."). After a download the download note shows as after a plan's download.
7. The plan on screen doesn't change and isn't marked as changed. Its `ruleSet` and `origin` stay.

### Flow B: a rule set is changed

1. The keeper of the rule set opens `firma.regeln.json` (Open, Ctrl+O or a drop). The open dialog shows the list as today and the notice "Diese Datei ist ein Regelwerk. Mit „Plan damit anlegen“ machst du daraus deinen Urlaubsplan. „Regelwerk bearbeiten“ ändert die Regeln selbst, für alle, die das Regelwerk bekommen." ("This file is a rule set. “Create a plan from it” makes your leave plan from it. “Edit rule set” changes the rules themselves, for everyone who gets the rule set.").
2. Buttons: "Abbrechen", "Regelwerk bearbeiten" and, primary, "Plan damit anlegen". With an Error: "Ohne diese Teile bearbeiten" ("Edit without these parts") and "Plan ohne diese Teile anlegen"; the notice then adds "Speicherst du das Regelwerk, fehlen diese Teile auch in den Plänen, die daraus aktualisiert werden." ("If you save the rule set, these parts are missing from the plans updated from it too.").
3. "Regelwerk bearbeiten": the rule set replaces the screen. The heading is its name. Beside it, where a plan shows its period, stand "Regelwerk, Revision {n}" ("Rule set, revision {n}") and the select "Vorschaujahr" ("Preview year") with the hint "Nur zur Ansicht, wird nicht gespeichert." ("For viewing only, not saved."). Its years and its default are those of New's year select. The window title names it as a rule set.
4. The sidebar and the sheet show, in the place of the allowance, a note: "Ein Regelwerk hat keinen Zeitraum, kein Kontingent und keinen Urlaub. Der Kalender zeigt, wie viel an jedem Tag des Jahres {year} zu arbeiten ist." ("A rule set has no period, allowance or leave. The calendar shows how much work each day of {year} has."). Without a state it adds: "Ohne Bundesland zeigt der Kalender nur die bundesweiten Feiertage; ein neuer Plan fragt nach dem Bundesland." ("Without a state the calendar shows only the nationwide holidays; a new plan asks for the state."). It ends with "Einen eigenen Plan legst du mit „Neuer Plan…“ → „Aus Regelwerk…“ an." ("To make your own plan, choose “New plan…” → “From rule set…”."). Then the legend and "Kalenderquellen…". The compact bar shows one line, "Regelwerk – ohne Urlaub und Kontingent" ("Rule set – no leave or allowance"), and opens the sheet.
5. A click, Enter or Space on a day opens its day detail: the required work and its reasons, no leave bar, no cost.
6. "Regelwerk", "Kalenderquellen…": the keeper imports the company's closure days from an iCal file. "Regelwerk", "Regelwerkseinstellungen…": changes the smallest leave unit. "Regelwerk", "Vorlagen…": loads a template.
7. Save (Ctrl+S, "Speichern") writes `firma.regeln.json` through its handle with the same `id` and the revision raised by 1, else through the save picker as `firma.rev4.regeln.json`, else as a download. The hint line says "Als Revision 4 gespeichert." ("Saved as revision 4."), and the toolbar shows the new revision.

### Flow C: a plan takes the rule set's changes

1. A colleague's plan came from revision 3. They get revision 4 by mail. Plan, "Regeln aus Regelwerk aktualisieren…".
2. The file picker opens inside the click, its type described as "Regelwerke" ("Rule sets"). A cancel leaves everything as it was.
3. The dialog "Regeln aktualisieren" ("Update rules") opens with its heading focused. Its description, read with the heading, names the file: "„Firma 2027“, Revision 4. Dein Plan stammt aus Revision 3." ("“Firma 2027”, revision 4. Your plan comes from revision 3."). Under it a hint that is always shown: "Hast du etwas davon in deinem Plan selbst geändert oder entfernt, nimm das Häkchen weg." ("If you changed or removed any of this in your plan yourself, uncheck it.").
4. Groups with level-3 headings: "Vertrag" ("Contract"), then "Tagesregeln" ("Day rules"), "Kalenderquellen" ("Calendar sources") and "Vorlagen" ("Templates"), each of those three with "Alle" and "Keine". One checkbox per difference, its label the part's name as the plan knows it and how the file differs from the plan: "Betriebsruhe – nicht in deinem Plan" ("Closure – not in your plan"), "Heiligabend – anders als in deinem Plan" ("Christmas Eve – differs from your plan"), "Rosenmontag – nicht mehr im Regelwerk" ("Carnival Monday – no longer in the rule set"). Its description says what differs, on two lines: "Im Regelwerk: Mo–Do 8 Std., Fr 6 Std." and "In deinem Plan: Mo–Fr 8 Std.".
5. Every row is checked but the work week, the state and the local rules, the name when the person renamed the plan, and a part the plan added itself that has the `id` of one of the rule set's. Each unchecked contract row has a hint that is always shown, for the week "Deine Woche kann von der des Regelwerks abweichen, zum Beispiel bei Teilzeit. Mit Häkchen gilt die Woche des Regelwerks." ("Your week may differ from the rule set's, for example for part-time work. Checked, the rule set's week applies."). Within a group, checked rows come first. A line under "Unverändert" ("Unchanged") counts the parts that match.
6. Above the actions, in a polite live region that "Aktualisieren" names in its description, the worker's warning for the checked rows: the allowance when it changes, "Danach bleiben 4 Tage Urlaub statt 7." ("Afterwards 4 days of leave are left instead of 7."), and the leave that falls on days off, as Plan settings says it.
7. "Aktualisieren" ("Update") applies the checked rows as one undo step, "Rückgängig: Regeln aktualisiert" ("Undone: rules updated"). The dialog closes, the focus goes back to "Plan" or "Mehr", and the hint line says "Regeln aktualisiert: 5 Änderungen übernommen." with the days left. The plan's `ruleSet` names revision 4.

### Flow D: another rule set, another revision, a wrong file

The defaults of Flow C hold for a newer revision of the plan's own rule set. The other cases:

- **A rule set with another `id`** (a Save as copy, or the employer's new file): "Dein Plan stammt aus „Firma 2026“, diese Datei ist ein anderes Regelwerk: „Firma 2027“. Teile aus „Firma 2026“, die es darin nicht gibt, stehen unter „nicht mehr im Regelwerk“." ("Your plan comes from “Firma 2026”; this file is another rule set: “Firma 2027”. Parts of “Firma 2026” it doesn't have are listed as “no longer in the rule set”."). Those rows start unchecked.
- **A plan without `ruleSet`:** "Dein Plan stammt aus keinem Regelwerk. Teile, die du selbst angelegt hast, bleiben." ("Your plan comes from no rule set. Parts you added yourself stay.").
- **An older revision:** "Diese Datei ist älter als die, aus der dein Plan stammt (Revision 5). Setzt du Häkchen, gehen diese Regeln auf den älteren Stand zurück." ("This file is older than the one your plan comes from (revision 5). Checked rows take these rules back to the older state."). Every row starts unchecked.
- **The same revision:** "Diese Datei hat dieselbe Revision wie die, aus der dein Plan stammt. Was abweicht, wurde wahrscheinlich in deinem Plan geändert." ("This file has the same revision as the one your plan comes from. What differs was most likely changed in your plan."). Every row starts unchecked.
- **No row checked:** for a newer revision, another rule set or a plan without `ruleSet`, "Aktualisieren" records the rule set alone, as one undo step, and the hint line says "Revision 4 von „Firma 2027“ vermerkt, keine Regeln geändert." ("Revision 4 of “Firma 2027” recorded, no rules changed."). So a part-timer who keeps their week isn't asked about revision 3 forever. For the same or an older revision it is refused with "Wähle mindestens eine Änderung." ("Choose at least one change."), and the focus goes to the first checkbox.
- **Nothing differs:** "Dein Plan stimmt mit diesem Regelwerk überein." ("Your plan matches this rule set."). For a newer revision, another rule set or a plan without `ruleSet` the actions stay "Abbrechen" and "Aktualisieren", which records it; otherwise the only action is "Schließen".
- **A plan file, a file with an Error, another country, a refusal of the reader:** the dialog says why in the open dialog's sentence for that case, with "Andere Datei wählen…" ("Choose another file…", primary) and "Abbrechen". A rule set with an Error is refused: a part the reader drops would show as no longer in the rule set and take the plan's copy with it.

### Flow E: keyboard, screen reader, phone

- Every dialog's heading takes the focus; Tab reaches the groups in order, "Alle" and "Keine" first where a group has them. A checkbox's description is read after its label.
- The warning changes only after a checkbox changes.
- On the compact toolbar, the More menu holds the new entries in the places the table names. The dialogs scroll inside, and the warning and the actions stay in view, as in Plan settings; issue 0088 (dialogs at 200 % text on a phone's width) holds that layout's open case.
- With a rule set on screen, H and the range keys put "Ein Regelwerk hat keinen Urlaub. Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist." ("A rule set has no leave. Choose a day to see how much work it has.") into the hint line.

## The difference

`ruleSetDiff(plan: PlanFile, ruleSet: RuleSetFile): RuleSetDiff` in `src/engine/file/` compares the plan with the rule set. `applyRuleSetUpdate(plan, ruleSet, chosen)` applies the chosen rows; through the edit `ruleSetUpdate` it is one undo step.

### Copied parts

Parts are matched by their `id` within their list, whatever their `origin`. A rule, source or template of the plan is **copied** when its `origin` is the rule set's `id`, or the `id` in the plan's `ruleSet`. Every other part was added in the plan, or comes from a third rule set; both count as the plan's **own**.

| Rule set | Plan | Row | Checked | Applied |
| --- | --- | --- | --- | --- |
| part `X` | no part `X` | not in your plan | yes | added with `origin` the rule set's `id` |
| part `X` | copied `X`, other content | differs from your plan | yes | replaced by the rule set's |
| part `X` | copied `X`, same content | none | | |
| part `X` | own `X`, same content | none | | taken over: `origin` the rule set's `id` |
| part `X` | own `X`, other content | differs from your plan, and the description says the plan's part is its own | no | replaced by the rule set's; unchecked, the own part stays and the rule set's isn't added |
| no part `X` | copied `X` | no longer in the rule set | yes | removed |
| no part `X` | own `X` | none | | kept |

The "Checked" column holds for a newer revision of the plan's own rule set. **The cases of Flow D** change it: for another `id`, the rows "no longer in the rule set" start unchecked; for the same or an older revision, every row starts unchecked. The rule set's revision is compared with the plan's `ruleSet` only when their `id`s are equal.

- **`origin` after the update:** every copied part that stays in the plan, checked or not, gets the rule set's `id` as its `origin`. So an unchecked row "differs from your plan" or "no longer in the rule set" is offered again by the next update from this rule set, also after an update from a rule set with another `id`.
- **No `id` changes:** the update never gives a part a new `id`. A source's `id` is part of its calendar file's event IDs, and a template's `id` has a form of its own (`TEMPLATE_ID`), so moving an own part aside would change more than the plan.
- **The keeper's own plan:** after Flow A, the rule set's parts have the `id`s of the plan's own parts, so an update of that plan from the rule set takes them over where they match and offers the rest as changed.

### What content means

- **A day rule:** every field the file writes but `origin`. The description names what differs: the days (`match`), the validity (`validFrom`, `validUntil`), the effect, the part of the day, the note, the references.
- **A source:** its type and entries. Its name, colour and visibility belong to the plan, which can change them in the sources dialog: a replaced source keeps the plan's, an added one takes the rule set's. The row is labelled with the plan's name.
- **A template:** its name, `api`, `typst`, text and images. The description names which.
- **A source or template's place in its list:** a replaced one keeps its place, added ones come at the end in the rule set's order.

### The contract's fields

The contract's fields have no `origin`; each one that differs is a row of the group "Vertrag".

| Field | Checked | Why |
| --- | --- | --- |
| name | only when the plan's name is still the name its `ruleSet` records | a name the person changed is theirs |
| description | yes | |
| smallest leave unit | yes | the warning names the leave that doesn't fit |
| work week (all its entries) | no | often personal, for part-time (spec) |
| state and local rules | no | the place of work is personal, and New takes them from a rule set with a state without asking |
| colour scheme (`theme`) | yes | compared as stored |

- **The country** has no row: a rule set of another country is refused.
- **A rule set without a state** has no row for the state or the local rules; the plan keeps its own.
- **References** follow the rules, without a row. The plan's references stay, and for every key that a rule taken from the rule set by a checked row cites, the rule set's reference comes in, its content winning where the plan has the key too. So nothing changes in the references without a checked rule row, no rule cites a key the plan lacks, and the result opens without an Error.

### After the update

- `ruleSet` is `{id, name, revision}` of the chosen rule set, whatever rows were checked, none included where Flow D allows it.
- `plan` (period, allowance, leave, overrides, notes) is never touched.
- The limits of the file format hold: an update after which the plan would have more than 1000 rules, 50 sources, 20 templates, 50,000 source days in its computation window or a file over 10 MB is refused, with the limit's sentence.
- **No row checked:** Flow D says when "Aktualisieren" records the rule set alone and when it is refused, as the iCal import page refuses an add without a group.

### The warning

The worker counts, for the checked rows, what Plan settings' `settingsCheck` counts: leave that a new week, state, local rule, day rule or source puts on days off, and leave that a new unit doesn't fit. It also gives the days left before and after the update, and the page shows them when they differ, so a removed holiday, a new mandatory closure or a full-time week shows its cost before "Aktualisieren". It is recounted after each checkbox change.

## The rule set on screen

### In the worker

- **The document:** the session holds a rule set as a plan file whose plan is empty: period the preview year (1 January to 31 December), allowance 0, no leave, overrides or notes. Save writes it back as the rule set it is, never with `plan`.
- **The preview year** lives in the session, outside the history: changing it recomputes and adds no undo step, and it doesn't mark the rule set as changed. It is never written.
- **Holidays without a state:** `RegionSelection.state` becomes optional. Without it, `holidaysBetween` takes only the rules with `regions: "all"`, and options are refused. `planInput` uses that selection for a rule set without a state; a plan still needs its state.
- **Limits:** the open checks the 50,000 source days for the preview year, as a plan's open does for its period. A year change that would exceed them keeps the old year and says why.
- **Changed:** the rule set counts as changed as a plan does, from its contract, sources, templates and theme.

### On the page

- **Heading:** the contract name in the UI language, else the file name without `.revN` and the extension, else "Regelwerk".
- **Toolbar:** "Regelwerk, Revision {n}" and the select "Vorschaujahr" in the place of the period. The window title names the file as a rule set. Menus: the File menu has "Neuer Plan…", "Speichern unter", "Datei schließen" and "Einstellungen…"; the menu "Regelwerk" ("Rule set", label "Regelwerkbefehle", "Rule set commands") has "Regelwerkseinstellungen…", "Kalenderquellen…" and "Vorlagen…". No print, no calendar file, no "Als Regelwerk speichern…", no "Regeln aus Regelwerk aktualisieren…".
- **Panel:** the note of Flow B, the legend and "Kalenderquellen…", in the sidebar and the sheet; the compact bar has the one line of Flow B. No allowance, totals, stretches, problems or period.
- **Calendar:** the views and their cells as for a plan, without leave. A click, Enter or Space opens the day detail. The selection mode, the range actions and H are off; H and the range keys say why in the hint line (Flow E). The hint line's resting text: "Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist." ("Choose a day to see how much work it has.").
- **Day detail:** the day's required work and its reasons. No leave bar, no cost, no problems.
- **New:** the ways-in page without "Plan für den nächsten Zeitraum". With unsaved changes the prompt comes first, as for a plan, with "Dieses Regelwerk hat ungespeicherte Änderungen." in its text.
- **Close, Open, drop:** as for a plan, with the prompt's rule set text.

### Rule set settings

Plan settings in a rule set mode, titled "Regelwerkseinstellungen":

- **Name, working time, smallest leave unit:** as in Plan settings.
- **Place:** the country as text; the state with a first choice "Kein Bundesland" ("No state"), whose hint says that a new plan asks for it; the local rules only with a state.
- **Week:** the preset is the entry valid on 1 January of the preview year. A rule set with more than one week entry shows the line "Das Regelwerk hat {count} Arbeitswochen mit Datum. Änderst du einen Wochentag, gilt die geänderte Woche für alle Tage." ("The rule set has {count} dated work weeks. If you change a weekday, the changed week applies to all days."). A changed weekday makes the week one entry with the first entry's `from`.
- **No period and allowance, no warnings:** a rule set has no leave to warn about.
- **Apply:** one `settings` edit, "Rückgängig: Regelwerkseinstellungen".

### Sources and templates

- **The sources dialog:** without "Urlaub aus anderem Plan…" and without the iCal meaning "Benötigte Freistellung" ("Time off needed"). The iCal read window and a source's export months come from the preview year. Texts that address the employee ("dein Arbeitgeber", "deinem Kontingent") say it in the third person in the rule set mode, such as "Wird vom Kontingent abgezogen." ("Is taken from the allowance.").
- **"Vorlagen…":** opens the print dialog on its Vorlagen page alone, titled "Vorlagen", with "Schließen" in the place of "Zurück". Loading, images, removing and the starter work as in a plan. A row has no "Als Projekt exportieren": a rule set has no leave to export.

### Save and Save as

- **Save:** keeps the `id`, raises `revision` by 1, writes through the handle, else through the save picker as `{base}.rev{N}.regeln.json`, else as a download. The picker's type is "Regelwerk" (`.regeln.json`).
- **Save as:** a new `id`, revision 1, the suggestion `{contract name}.regeln.json`, never through the handle.
- **The handle:** "Regelwerk bearbeiten" keeps the opened file's handle with the early write permission, as a plan's open does. "Ohne diese Teile bearbeiten" keeps none, for the plan's reason.
- **The download note and the status line** as for a plan. There is no first-save note: a rule set on screen always came from a file.

## The commands in a plan

### "Als Regelwerk speichern…"

- `toRuleSet(file, id, choice)` with `choice` `{keepPlace, sources, templates}`: with `keepPlace` false, the region is the country alone; `sources` and `templates` are the `id`s that go in. The rest as built: the contract with its rules, the sources without the personal ones, without `origin`; `theme`; revision 1.
- The dialog's lists come from `PlanMeta`; the place checkbox shows only when the plan's region has a state. The name comes from a new `ruleSetName(contractName)`, `{name}.regeln.json`, with the base rules of `saveAsName` and its fallback.
- A failed or cancelled picker leaves the dialog open, with the failure as an alert in it.

### "Regeln aus Regelwerk aktualisieren…"

- The command opens the picker inside its click, with the type "Regelwerke" (`.regeln.json`). The page reads the file with the open's size limit and sends its text to the plan's worker (`ruleSetRead`), which reads it with `readFile`, refuses as Flow D says, and answers with the `RuleSetDiff` and the warning for the default rows.
- Each checkbox change asks the worker for the warning (`ruleSetCheck`). "Aktualisieren" sends the chosen rows (`ruleSetUpdate`), which applies `applyRuleSetUpdate` as the edit `ruleSetUpdate` with the step label `ruleSetUpdate`.
- Rows have stable keys (`rule:{id}`, `source:{id}`, `template:{id}`, `contract:{field}`), so a recount and the update name the same rows.

## Docs and tracking

- **Reference:** a new `docs/dev/en/reference/rule-sets.md`: the rule set on screen, "Als Regelwerk speichern…", the update and its difference with the tables above. Changes in `file-operations.md` (the open dialog's rule set notice and buttons, Save and Save as of a rule set), `file-format.md` (how the update uses `origin` and `ruleSet`; the refusal of a file too old, see "Calls"), `plan-settings.md` (the rule set mode), `calendar-sources.md`, `print.md` (the Vorlagen page alone), `day-detail.md`, `calendar-interaction.md`, `controls.md` (menus), `new-plan.md` (the ways-in page with a rule set on screen), `holiday-rules.md` or the engine page that states the region selection, `glossary.md` (Regelwerk bearbeiten, Vorschaujahr, Regeln aktualisieren), `help.md` (the topics).
- **Explanation:** a new `docs/dev/en/explanation/rule-set-choices.md` with the reasons from "Calls".
- **Help:** a reference topic `rule-sets` (the rule set on screen, `#save-as-rule-set`, `#update`), a how-to `share-rules` (keep an employer's rules as a rule set: make it from a plan, change it, save a new revision, update the plans), both in English and German. The pages that say restlos can't edit rule sets change: `files`, `new-plan`, `day-rules`, `plan-settings`, `calendar-sources`, `settings`, `part-time`, `part-time-counting`. The new dialogs' "?" open `rule-sets` at their anchors.
- **Spec:** the rule set rows of "File operations (editor behavior)" move into `file-operations.md` and `rule-sets.md`; its status line keeps the double-click of the installed web app and the list of notes and manual changes. "Files: plan file, rule set and settings" keeps only the own colour schemes in the settings export. "Format" moves entirely. Issue 0055 gets the rows.
- **Issues:** a new one for the recovery copy and the revision note of a rule set on screen, which also names two devices that each save a revision 4 of one rule set; a new one for the gallery sections of the two dialogs and the rule set screen; issue 0073 (perf baselines for the edit scenarios) gets the new scenarios.

## Tests

- **Engine:** `ruleSetDiff` for each row of the tables, the copied test with the rule set's `id`, with the plan's `ruleSet` `id` and with neither; a source's name, colour and visibility kept; references after the update, a key cited only by an unchecked rule and a key both sides have included; `origin` after an update from another `id`, with the next update offering the unchecked rows again; Flow A followed by an update of the same plan; the limits; `ruleSet` rewritten and `plan` untouched. Properties over random plans and rule sets: the result of any choice of rows reads back with `readFile` without an Error; after every row is applied, `ruleSetDiff` of the result and the same rule set is empty; applying no row changes only `ruleSet` and `origin`. `ruleSetDiff(plan, toRuleSet(plan, id, every part))` is empty. The defaults of each case of Flow D. `toRuleSet` with `keepPlace` false and with parts left out. `holidaysBetween` without a state gives exactly the `all` rules.
- **Perf:** scenarios for `ruleSetDiff` and `applyRuleSetUpdate` at the limits (1000 rules, 50 sources with 2000 entries, 20 templates).
- **Worker and page:** `ruleSetRead`, `ruleSetCheck` with the days left before and after, `ruleSetUpdate`, the preview year, Save of a rule set (same `id`, revision + 1), Save as (new `id`, revision 1); the rule set mode of the main screen, Plan settings and the sources dialog.
- **e2e:** one spec per flow (A, B, C with D's cases), in Chromium, Firefox and WebKit, with axe on each new dialog and on the rule set screen at 320 px and 1280 px, light and dark.

## Plans

1. **`rule-set-engine`:** the region without a state, `toRuleSet`'s choice, `ruleSetDiff`, `applyRuleSetUpdate` and the edit `ruleSetUpdate`, their tests and perf scenarios, and the reference of the difference.
2. **`rule-set-commands`:** the worker requests, the dialogs "Als Regelwerk speichern" and "Regeln aktualisieren", their menu entries, names and texts, the help topic `rule-sets` with its two anchors and the how-to `share-rules` without the editing steps, the e2e of Flows A, C and D.
3. **`rule-set-editing`:** the rule set in the worker with its preview year, the main screen, Plan settings, the sources dialog and the Vorlagen page in the rule set mode, "Regelwerk bearbeiten" in the open dialog, Save and Save as of a rule set, the help's editing parts and the pages that say restlos can't edit rule sets, the spec moves, the e2e of Flow B.

## Calls

- **The plan stays as it is after "Als Regelwerk speichern…":** relinking its parts to the new rule set would change a plan the person only meant to share. An update from the new rule set later matches by `id` and takes over the parts whose content matches.
- **The state is included by default:** a rule set from a plan is most often for colleagues at the same place. The hint says what unchecking does.
- **An own part with the rule set's `id` is offered, unchecked:** sources get their `id` from their name, so a colleague's own "Schulferien" and the rule set's meet often and are most likely the same thing. A row lets the person choose; moving one aside under a new `id` would keep two of them and change the source's event IDs in calendar files.
- **A person's own edits to a copied part:** without the copy as it came, the update can't tell the rule set's change from the person's. A replaced copied template shows as "differs from your plan", checked, on each update, and a copied part the person removed comes back as "not in your plan", checked: new parts of a rule set, such as new closure days, matter more than a removal the plan doesn't record. The hint under the file line asks the person to uncheck such rows. The explanation says so.
- **A rule set with an Error is refused for the update:** a dropped part would show as "no longer in the rule set" and remove the plan's copy.
- **The work week, the state and the local rules start unchecked; the name only when renamed:** the spec gives the week's reason, and the same reason holds for the place of work. The plan's `ruleSet` records the name it came with, so a renamed plan is known.
- **A source's name, colour and visibility belong to the plan:** the sources dialog changes them, and they are how the person sees the source; a colleague who renamed or recoloured a source would see a row on every update otherwise. Its type and entries are what the rule set says.
- **References follow the rules:** they exist only to be cited, so a row for them would ask a question nobody can answer without the rules.
- **Nationwide holidays without a state:** a rule set without a state fixes only the country, so the calendar shows what holds in all of it, and the note says what a plan will add. A preview state picked on the screen would show holidays the rule set doesn't fix.
- **The preview year is not saved:** a rule set has no period, and writing one would make it look like a plan.
- **A rule set on screen has no recovery copy and no revision note:** both stores, their pages and their texts are built for plans, and a rule set is edited rarely and briefly. The prompt before Close, Open and New, and the browser's leave-page question, still stand before unsaved changes. An issue keeps the gap.
- **No editing of day rules, references or the description:** the app doesn't edit them in a plan either; the help's `day-rules` says how to write them.
- **Files too old:** no schema before `restlos/1` exists, so nothing can be refused yet. The rule moves into `file-format.md`: a release that drops a schema refuses its files with a sentence that names the last release that reads them and says to open and save the file there once. The code comes with the first dropped schema.
- **"Plan damit anlegen" stays primary in the open dialog, and the other button says "Regelwerk bearbeiten":** most people who open a rule set got it to create their plan. A bare "Bearbeiten" reads as "fill in my details", and a Save afterwards writes over the employer's file through its handle; the notice says what each button does.
- **Labels that say how the file differs, not who changed what:** without the copy as it came, "neu" or "geändert" would claim a direction the update can't know. "Nicht in deinem Plan", "anders als in deinem Plan" and "nicht mehr im Regelwerk" hold either way, and the hint under the file line asks the person to uncheck what they changed themselves.
- **Safer defaults for another rule set and for the same or an older revision:** a person keeps what starts checked. A wrong department's file, or an old mail attachment, would otherwise remove parts or take rules back by default. Only a newer revision of the plan's own rule set gets the checked defaults.
- **No "Alle" in "Vertrag":** the group holds at most six rows, and its unchecked ones (the week, the place, a renamed name) are exactly those that "Alle" shouldn't take by accident.
- **An update with no row checked records the rule set:** a part-timer who keeps their week would otherwise be told that the plan comes from revision 3 at every later update, and the same-revision defaults would never apply to them.
- **The allowance in the warning:** the leave that falls on days off is the cheap direction. A removed holiday, a new mandatory closure or a full-time week costs allowance, and the person sees that number before "Aktualisieren", as each action shows its cost at once.
- **Checkboxes for the sources and templates of a new rule set:** a partner's leave imported to show, or a template with a signature image, is personal without being "Leave from another plan" or "Time off needed". They start checked, since most sources, school holidays among them, are meant for everyone.
- **The hint that "Als Regelwerk speichern…" makes a new rule set:** a keeper who reaches for it after each change would give colleagues a new `id` every time, and every update would say "another rule set". The hint points to "Regelwerk bearbeiten".

### Calls made while building Plan 1 (rule set engine)

- **References change only through checked rule rows:** the plan's references stay, and a reference of the rule set comes in only for a key that a rule taken by a checked row cites, its content winning on a key both have. An update with no row checked leaves the references as they are, as "nothing changes without a checkbox" asks.
- **A personal source is always the plan's own,** whatever its `origin`: a rule set never holds one, so it never shows as "no longer in the rule set".
- **No place row for a rule set of another country:** the update could otherwise write a state of another country into the plan, which the reader refuses. The worker refuses such a file before the preview anyway.
- **A local rule set to false counts as left out** in the place row, as the holiday engine and `planFromRuleSet` treat it; otherwise every plan made from a rule set with a `false` option would show a place row.
- **A `{de, en}` text is compared in its key order:** restlos keeps the order of the texts it copies, so its own files never differ by order; a hand-edited file may show one row too many.
- **`EditError` and `EditFailure` live in `edit-error.ts`,** re-exported from `edit.ts`, so `edit.ts` and `rule-set-update.ts` don't import each other.
- **For Plan 2:** the worker skips an edit whose result has the same terms (`sameTerms` in `session.ts`); it has to compare `ruleSet` and `theme` too, or an update that only records the rule set, or only takes its colour scheme, makes no undo step.

### Calls made while building Plan 2 (rule set commands)

- **No refusal of its own for another country:** only one country has holiday data, the reader refuses a rule set of a country without data, and the difference gives no place row for another country. A second country's data needs this decided again.
- **A read whose checked rows go over a limit still opens the dialog:** the worker keeps the rule set and answers with the view and the limit, which the warning shows, so the person can uncheck rows instead of meeting a refusal they can't get past.
- **The save dialog's top hint names no editing yet:** "Das gibt ein neues Regelwerk mit eigener Kennung, auch wenn du aus diesem Plan schon eines gespeichert hast." Plan 3, which builds editing, gives it the pointer to "Regelwerk bearbeiten".
- **The group hint's example is a family calendar,** not a partner's leave: German UI texts stay gender-neutral.
- **The menu's pick reads through the page's one file input,** and "Andere Datei wählen…" through an input inside the dialog: an input outside an open modal is inert, and the page keeps a single input for every other pick.
- **Over the allowance, the warning says so as the panel does:** "Danach: 1 Tag über dem Kontingent statt 2 Tage übrig." and its three other forms, never a negative number of days left.
- **A pick while the app saves or opens a file says why it isn't read,** in the hint line from the menu and in the dialog from "Andere Datei wählen…".
- **An undo between the pick and the dialog stays possible:** the update computes its difference again on the plan as it is, so it can't apply a row the plan no longer has.

### Calls made while building Plan 3 (rule set editing)

- **The engine applies `state: null` to any file; the worker refuses it for a plan:** the engine holds a rule set on screen as a plan file and can't tell the two apart, the session can.
- **"Vorlagen…" came with its dialog,** never as an entry that does nothing between two tasks.
- **After a rule set's download the hint line names both the revision and the file:** "Revision {n} heruntergeladen als {name}.", as "Als Revision {n} gespeichert." does for a save.
- **The week buttons stay, and say why nothing books:** a week button, a drag, a Shift-click, H and Delete report in the hint line that a rule set has no leave; a plain click, a tap, Enter and Space open the day detail.
- **The window title names the rule set:** "{name} (Regelwerk) – restlos", so the taskbar tells a rule set from a plan.
- **The worker labels the step:** its answer to an edit carries the step's label, so "Rückgängig: Regelwerkseinstellungen" is decided where the document lives; the page only formats it.
- **A rule set's hint line leaves out the days left,** which would always read "0 Tage übrig".
- **Texts that named a plan have a rule set form** through a `doc` select (removing a source, the source limit, the day-limit refusals, the Vorlagen texts); a plan's texts stay word for word.
- **The Vorlagen dialog is a small dialog of its own** over the print dialog's Vorlagen page: it mounts no print sheet and has no "Als Projekt exportieren"; its "?" opens the templates topic, as the print dialog's page does.
- **A Select shows its owner's value after every choice:** the preview year showed a field that kept an earlier choice; the fix holds for every Select.
- **When the period on screen no longer holds the focused day, the focus day moves to the period's initial day,** for a rule set's preview year and for a plan whose period changes alike, so Tab always reaches the calendar.
- **The day cells' screen reader names stay as for a plan,** "kein Urlaub" included: it is true, and the cells are as for a plan.
- **Opening refuses a rule set whose sources go over the day limit in today's year** rather than trying another year; issue 0122 (editing a rule set tries only one preview year) holds the question.

## Left to the builder

- The module and component names, as long as the reference names the files.
- The exact texts within the style rules; the examples above show their content.
- How the session types the rule set document, as long as the behaviour above holds.
- The order of the rows within the checked and within the unchecked rows of a group.

## Hand-off

**Base:** `wp-help` at `be29b3d`, which still waits for the maintainer's merge, as do the packages below it (`wp-calendar-sources`, `wp-settings-recovery`, `wp-exports`). After those merges, `wp-rule-sets` is rebased with `git rebase --rebase-merges --update-refs --onto main be29b3d wp-rule-sets`.

**Head:** the commit that adds this section. The three plans were merged with `--no-ff` (`f0b39b0`, `f15f9b7`, `4df4aa9`), each after its own final review and one fix wave. The package was then reviewed as a whole against its base, once for the code and once for the docs and their facts, and the findings were fixed in `2fbba12` to `84a0752`, with a scoped re-review. `npm run check` passed with 5172 tests in 188 files; its perf gate passed at `84a0752` and skipped after it, as nothing it measures changed. `npm run test:e2e` at `84a0752` passed 2428 tests in Chromium and Firefox and failed 62: the gallery images of issue 0110 (approve the gallery images with the help button), the 31 images per browser that the issue lists by name and no other. WebKit then ran on its own with `--workers=1`: 919 passed, 357 skipped by their own conditions, and 1 failed, a settings test whose live line ended in its alternating no-break space under the run's load; the spec passed alone (27 passed), and issue 0123 (a settings e2e test fails on the live line's no-break space) holds it.

### What the package changes

- **"Als Regelwerk speichern…"** in a plan's menu "Plan" writes a new rule set (`.regeln.json`) from the plan: the contract with its rules, the place (or the country alone), the chosen sources and templates, never the leave, the personal sources or anything of another person. The dialog shows what goes in and what stays out, each with its hint. Reference: `rule-sets.md` ("Save as rule set"); reasons: `rule-set-choices.md`.
- **"Regeln aus Regelwerk aktualisieren…"** reads a rule set and shows the difference to the plan by part id: rows for what is missing, what differs and what is gone, the contract's fields, and the relation of the two revisions. Nothing changes without a checkbox; what starts checked depends on the relation. The update is one undo step, records the rule set's id and revision, rewrites the `origin` of copied parts, and never changes an id. A personal source never shows as a row. Engine: `rule-set-diff.ts`, `rule-set-update.ts`, `edit-error.ts`, with perf scenarios `ruleSetDiff:limits` and `ruleSetUpdate:limits`.
- **Editing a rule set:** "Regelwerk bearbeiten" in the open dialog (and "Ohne diese Teile bearbeiten" for a rule set with a broken part) puts it on the main screen. There it shows without leave or allowance, with "Regelwerk, Revision {n}" and a preview year that is never saved. A panel says what a rule set is, the hint line says why a leave input books nothing, and Ctrl+P prints a sheet headed with the rule set's name. Regelwerkseinstellungen (with "Kein Bundesland"), Kalenderquellen (without the personal sources) and a small Vorlagen dialog have a rule set mode. Save keeps the id and raises the revision; Save as gives a new id at revision 1.
- **Shared parts:** a `Select` shows its owner's value after every choice, and when the period on screen no longer holds the focused day, the focus day moves to the period's initial day, for plans too.
- **Docs:** the reference page `rule-sets.md` and the explanation `rule-set-choices.md`; rows in `file-operations.md`, `files.md`, `controls.md`, `plan-settings.md`, `calendar-sources.md`, `calendar-interaction.md`, `day-detail.md`, `print.md`, `new-plan.md`, `screen-sizes.md`, `architecture.md` and the glossary; the help topic `rule-sets` with its anchors `#save`, `#update` and `#edit`, the how-to `share-rules`, and the pages that used to say restlos can't edit rule sets, in English and German; the spec's rule set rows of "File operations (editor behavior)" and the built paragraph of "Files: plan file, rule set and settings" moved out, with issue 0055's rows.

### The calls

The design's "Calls" and the calls made while building Plans 1 to 3 above stand. The package fix made these:

- **Ctrl+P with a rule set on screen prints the view's sheet headed "Regelwerk „{name}“ – {year}"**, not "Urlaub {year}": the browser prints something anyway, and a sheet called "Urlaub" for a file without leave would mislead. A plan's sheet is unchanged.
- **A personal source of the plan that shares its id with a rule set source gives no row and stays:** nobody wants it swapped for a source of another type, and no id ever changes, so the rule set's source with that id isn't offered.
- **While the worker builds the rule set, the open dialog's edit and create buttons are unavailable; Cancel stays available,** since it still stops the worker.
- **"Als Regelwerk speichern" marks the app as saving** while its picker and write run, as Save does.
- **The UI and help say "örtliche Feiertage" / "local holidays"** for the local rules, as New's place step does, "Version" for a rule set's version, and "Regelwerksbefehle" with the linking s for the menu's label.
- **The "?" of Regelwerkseinstellungen opens `plan-settings` at its rule set section;** the Vorlagen dialog's "?" opens `typst-templates`, which now says how a rule set's templates are loaded.
- **Each checkbox change in the update dialog writes the updated plan once to count its bytes:** linear and in the worker; left for version 1.

### Issues

- **Waiting for the maintainer, approved on 30 November 2026 for the next package:** 0073 (perf baselines for the edit scenarios: now 21 scenarios with `ruleSetDiff:limits` and `ruleSetUpdate:limits`) and 0110 (approve the gallery images with the help button: the same 62 images).
- **Opened:** 0120 (the rule set dialogs and the rule set screen have no gallery sections), 0121 (a rule set on screen has no recovery copy and no revision note, with the case of two devices that each save the same revision; priority 3, the scale's lowest), 0122 (editing a rule set tries only one preview year), 0123 (a settings e2e test fails on the live line's no-break space).
- **Updated:** 0055 (move the spec into the docs: the rule set rows of "File operations (editor behavior)" and the built paragraph of "Files: plan file, rule set and settings"), 0111 (search in the help), 0114 (the help dialog changes height between its pages) and 0119 (the help takes over a quarter of the size budget), each with the help's 23 topics; 0119 measured the HTML at 1836.8 KB of its 2560 KB budget.
- **Left open on purpose:** the spec's "First start" status line still names "a rule set that leaves out the local rules" as not built, although New asks for the state of a rule set without one (`new-plan.md`); the package that builds the rule sets that come with restlos moves that section.

### Next

The next package is the mini package the maintainer asked for on 29 November 2026, named after its content, `wp-print-font-scope`: the embedded print font leaves version 1 (the spec's status lines of "Delivery format", "Controls, icons and fonts" and "Architecture, technology and tests", the size budget sentence, `pdf-with-typst.md` and issue 0119), two version 2 issues on fonts (whether the print view gets a font of its own or only Typst has one; whether and how users give Typst their own fonts), and the approved baselines of issues 0110 and 0073. Then the next package is chosen as the work-packages how-to says; the About / Licenses package takes the logo (issue 0060, logo and icon).
