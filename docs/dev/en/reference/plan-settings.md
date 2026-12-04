<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Plan settings

The Plan settings dialog edits the terms of the plan on screen: its name, its place of work, its working time, its smallest leave unit, its period and its allowance. "Planeinstellungen…" ("Plan settings…") in the toolbar's [Plan menu](controls.md#plan-menu), or in the [More menu](controls.md#more-menu) on the compact toolbar, opens it. The dialog is `src/ui/plan/PlanSettingsDialog.svelte`, its open state and opener are in `src/ui/plan/commands.svelte.ts`, and its answers become the edit in `src/ui/plan/settings.ts`. It reuses the fields of the [New dialog](new-plan.md#steps) from `src/ui/files/new/`. "Übernehmen" ("Apply") applies every change as one settings edit, one step of the plan's undo history (`PlanEdit` in `src/engine/file/edit.ts`).

## Dialog

The dialog is a [Dialog](controls.md#dialogs-and-popovers) titled "Planeinstellungen" ("Plan settings", `plan.settings.title`), with a scroll cue.

- **Opening:** the title takes the focus (`titleFocus`). The worker of the plan on screen sends the setup data, as for New ([Architecture](architecture.md)), and the answers start from the plan once it is in. Every opening starts afresh from the plan.
- **Loading:** after 300 ms without the setup data, the dialog shows "Wird geladen …" ("Loading…", `new.loading`) in a `status` region. "Übernehmen" shows, disabled, so Cancel doesn't move when the form appears.
- **A failed start:** when the setup data fails, an alert says "„Planeinstellungen“ konnte nicht starten. Lade die Seite neu und versuche es noch einmal." ("“Plan settings” couldn't start. Reload the page and try again.", `plan.settings.setupFailed`). "Abbrechen" ("Cancel") is the only button besides the dialog's "?".
- **Help:** the dialog has the help target `plan-settings` ([Help, Entry points](help.md#entry-points)), without an anchor for a plan: its one page opens the topic at its title. For a rule set on screen it has the anchor `rule-set` ([A rule set on screen](#a-rule-set-on-screen)).
- **The actions:** "Abbrechen" ("Cancel") and the primary button "Übernehmen" ("Apply", `plan.settings.apply`), which submits the form. Enter in a text field submits it too.

## Form

One `<form>` with four fieldsets, in this order. Each `<legend>` holds a level-3 heading.

| Fieldset | Heading | Fields |
| --- | --- | --- |
| name | "Name" (`plan.settings.name`) | the plan's name |
| place | "Arbeitsort" ("Place of work", `plan.settings.place`) | the country as text, the state, the state's local rules |
| working time | "Arbeitszeit" ("Working time", `plan.settings.workingTime`) | the work week, the smallest leave unit |
| period and allowance | "Zeitraum und Kontingent" ("Period and allowance", `plan.settings.periodAndAllowance`) | the period, the allowance |

- **Name:** a `TextField` "Name des Plans" ("Plan name", `plan.settings.nameLabel`) with the hint "Steht in der Werkzeugleiste und in der Datei. Ohne Namen steht in der Werkzeugleiste „Urlaubsplan“." ("Shows in the toolbar and in the file. Without a name, the toolbar shows “Leave plan”.", `plan.settings.nameHint`). When the plan's name has different texts in German and English (`namesDiffer`), the hint goes on: "Ersetzt den Namen in allen Sprachen." ("Replaces the name in every language."). It may be empty.
- **Place:** New's [place fields](new-plan.md#place) (`PlaceStep` with `countryFixed`): the country shows as "Land: {country}" ("Country: {country}"), since the plan keeps its country; the state is a `Select`, and the state's local rules are checkboxes.
- **Working time:** New's [working time fields](new-plan.md#working-time) (`WorkingTimeStep`) without the 24 and 31 December box, since the plan's day rules are not edited here.
  - The work week has a `RadioGroup` per weekday, with a fourth option for a value of the plan's week that is none of "frei", "halb" and "ganz".
  - The smallest leave unit offers "Halbe Tage" ("Half days", 240 units) and "Nur ganze Tage" ("Whole days only", 480 units). A plan whose unit is neither gets its own unit as a third option, labelled as a fraction of a day, such as "¼ Tag" ("¼ day"), in its place by size.
- **Period and allowance:** New's [period controls](new-plan.md#period-and-allowance) (`PeriodFields`), without the October hint of the year, and the `TextField` "Kontingent in Tagen" ("Allowance in days") with New's hint and checks.

## Presets

The answers start from the plan's meta (`settingsAnswers`):

- **Name:** the contract's name in the UI language, else empty.
- **State and local rules:** those of the contract, as stored (`PlanMeta.terms`).
- **Week:** the contract's week entry valid on the period's first day.
- **Unit and allowance:** the plan's. The allowance shows in days with at most two decimal places and the UI language's decimal separator.
- **Period:** "Kalenderjahr" ("Calendar year") for January to December of one year, "Kalenderjahr mit Januar danach" ("Calendar year and the next January") for January to the next January, and else "Eigener Zeitraum" ("Custom period") with the plan's first and last month.

The dialog marks no value as coming from a rule set: a plan's terms are its own.

**A week that changes within the period:** when the contract has a week entry that starts after the period's first day and no later than its last, a line above the work week says "Die Arbeitswoche ändert sich am {date}. Änderst du hier einen Tag, gilt deine Woche für den ganzen Zeitraum." (in English: the work week changes on that date, and a day changed here makes the week apply to the whole period; `plan.settings.weekChange`). It describes the work week's fieldset (`aria-describedby`).

## Apply

"Übernehmen" checks the answers and sends only what changed (`settingsEdit`):

- **Name:** when the trimmed text differs from the preset's; an empty name removes the contract's name. A new name is written in German and English alike.
- **State and local rules:** both together, whenever the state or the set of local rules that are on changed. Only the rules that apply in the chosen state go in, those that are on.
- **Week:** only when a weekday differs from the preset. The plan's week entries then become one entry from the period's first day; otherwise they stay as they are.
- **Unit, period and allowance:** each when it changed; the period when its first or last month changed, the allowance when its number changed. A changed week or unit leaves the allowance as it is (`editSettings` in `src/engine/file/edit.ts`).

With nothing changed, "Übernehmen" closes the dialog without an edit, and no undo step is added. Otherwise the dialog closes once the worker took the edit, and the focus goes back to the opener, "Plan" or "Mehr" ("More"). The hint line says "Planeinstellungen geändert. {tail}" ("Plan settings changed. {tail}"), with the days left ([Screen sizes](screen-sizes.md)). Undo and redo restore every field at once and name the step "Planeinstellungen" ("plan settings"). The plan then counts as changed, also the example, whose Save is "Als eigene Datei speichern" ("Save as own file").

Cancel and Escape close the dialog and change nothing. While "Übernehmen" waits for the worker, both buttons are disabled. "Übernehmen" is also disabled while a save runs: a save can only have started before the dialog opened, and the button is enabled again by itself once the save ends.

## Errors

The page checks the answers in the order of the form, and the first error shows below its field with the focus on that field, as in New; the field's wrapper with its label, hint and error then scrolls into view (`reveal` in `src/ui/controls/reveal.ts`):

- **Place:** no state chosen, "Wähle das Bundesland, in dem du arbeitest." (`new.place.noState`), below the state.
- **Period:** New's period errors (`new.period.error`), below the last month or the year.
- **Allowance:** New's allowance errors (`new.allowance.error`), below the allowance.

An error clears once its field changes. When the worker refuses the edit (`EditFailure`), the reason shows the same way (`plan.settings.refused`):

| Reason | Field | Text |
| --- | --- | --- |
| `range` | period | "Diesen Zeitraum kann der Plan nicht haben. Wähle einen anderen." ("The plan can't have this period. Choose another one.") |
| `sourceDays` | period | "Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen. Wähle einen kürzeren Zeitraum." ("For this period the calendar sources would hold too many days. Choose a shorter period.") |
| `allowance` | allowance | "Gib eine Zahl von 0 bis 400 ein." ("Enter a number from 0 to 400.") |
| `minUnit` | unit | "Diese Einheit geht für den Plan nicht. Wähle eine andere." ("This unit doesn't work for the plan. Choose another one.") |
| `state`, `options` | place | "Bundesland und örtliche Feiertage passen nicht zusammen. Wähle sie noch einmal." ("The state and the local holidays don't fit together. Choose them again.") |
| `name` | name | "Der Name darf höchstens {max} Zeichen haben." ("The name can have at most {max} characters."), with {max} from `LIMITS.shortText` |
| any other, or an edit the app didn't send | above the form | "Die Einstellungen konnten nicht übernommen werden. Prüfe die Angaben oder lade die Seite neu." ("The settings couldn't be applied. Check them or reload the page."), as an alert that takes the focus |

## Warnings

A `status` region holds what "Übernehmen" would do to the plan's leave. It sits in the dialog's footer (`footer` of the [Dialog](controls.md#dialogs-and-popovers)), outside the scrolling content and directly above the actions, so it stays in view while it has text; while empty it takes no space. "Übernehmen" names it in `aria-describedby`. While it has lines, it has the note style of New's [left-out leave](new-plan.md#create-of-the-next-period) warning: the warning icon before the lines, in a bordered box in the normal text colour, not the red of an error.

Whenever the answers' period, unit, work week, state or local rules change, the dialog asks the worker (`settingsCheck` in `src/ui/state/app.svelte.ts`) with an edit of only these, built from those answers alone (`settingsCheckEdit`): the period when it has no error and its months changed, the unit, and the week, the state and the local rules as "Übernehmen" would send them. Another field's error doesn't change the edit; selects and radios change once per choice. The worker answers without changing the plan, and the region keeps the last answer until the next one comes. Without a change of these answers, the region is empty. It holds up to three lines, in this order:

- **Leave outside the period**, when the changed period moves leave days out of it: "{count} Tage mit Urlaub liegen dann außerhalb des Zeitraums. Sie bleiben im Plan und stehen unter „Probleme“, wo du sie entfernen kannst." (in English: that many days with leave then lie outside the period, stay in the plan and are listed under "Problems" for removal; `plan.settings.outside`). The count is that of the leave days inside the current period and outside the changed one; leave already outside the period isn't counted again. After "Übernehmen" the leave stays, and the [problems list](problems.md) shows it with "Urlaub entfernen" ("Remove leave").
- **Leave off the unit**, when the changed unit doesn't divide some leave days' amounts: "{count} Tage haben Urlaub, der nicht in die neue Einheit passt: {dates}. Er bleibt, bis du ihn änderst." (in English: that many days have leave that doesn't fit the new unit, named by {dates}, and the leave stays until it is changed; `plan.settings.offUnit`). {dates} names up to three dates in the short date style, then "und {n} weitere" ("and {n} more", `plan.settings.moreDates`); with exactly four days it names all four.
- **Leave on days off**, when the changed week, state or local rules give leave days a [problem](problems.md) of leave on a day or time off that they don't have in the current plan: "{count} Tage mit Urlaub liegen dann auf freien Tagen und kosten kein Kontingent mehr. Sie stehen unter „Probleme“." (in English: that many days with leave then lie on days off, no longer use allowance and are listed under "Problems"; `plan.settings.freeDays`). The count is the worker's `freeDays` ([Architecture](architecture.md)): the leave days with such a problem after the edit and without one in the current plan.

## A rule set on screen

For a rule set on screen (`PlanMeta.kind` `"ruleSet"`, [Rule sets, The rule set on screen](rule-sets.md#the-rule-set-on-screen)), "Regelwerkseinstellungen…" in the menu "Regelwerk" or the More menu opens the dialog in its rule set mode. The rest of the dialog is as for a plan.

- **Title:** "Regelwerkseinstellungen" ("Rule set settings", `plan.settings.ruleSetTitle`). The help target is `plan-settings` with the anchor `rule-set`, so the help opens at the section on a rule set.
- **Form:** the name, place and working time fieldsets; no period and allowance fieldset.
- **State:** the `Select` has a first choice "Kein Bundesland" ("No state", `new.place.noStateChoice`, `PlaceStep` with `noState`), with the hint "Ohne Bundesland gelten nur die bundesweiten Feiertage. Ein neuer Plan aus dem Regelwerk fragt dann nach dem Bundesland." ("Without a state, only the nationwide holidays apply. A new plan from the rule set then asks for the state.", `new.place.noStateHint`) below it. A rule set without a state shows that choice; choosing it clears the local rules, which show only with a state. No state is no error.
- **Week:** the preset is the week entry valid on 1 January of the preview year, the period's first day. A rule set with more than one week entry shows the line "Das Regelwerk hat {number} Arbeitswochen mit Datum. Änderst du einen Wochentag, gilt die geänderte Woche für alle Tage." (in English: the rule set has that many dated work weeks, and a changed weekday makes the changed week apply to all days; `plan.settings.datedWeeks`; `settingsDatedWeeks`) above the work week, in the place of the plan's line on a week change, which a rule set doesn't show. A changed weekday makes the week one entry from the first entry's `from` (the worker's `weekFrom`, [Rule sets, The rule set on screen](rule-sets.md#the-rule-set-on-screen)).
- **Refusal:** the worker's refusal `sourceDays` says "Für das Vorschaujahr wären es zu viele Tage in den Kalenderquellen." ("For the preview year the calendar sources would hold too many days.", `plan.settings.refused` with `doc`), without the plan's advice to choose a shorter period; the other refusals are as for a plan.
- **No warnings:** a rule set has no leave to warn about: `settingsCheckEdit` is undefined, the dialog asks the worker nothing, and the footer's region stays empty.
- **Apply:** one `settings` edit of the name, the place, the week and the unit as for a plan, without `range` and `allowance`. "Kein Bundesland" over a stored state sends `state: null`, which removes the state and the local rules. The worker labels the step `ruleSetSettings`: the hint line says "Regelwerkseinstellungen geändert." ("Rule set settings changed."), and undo and redo name the step "Regelwerkseinstellungen" ("rule set settings"), without the days left ([Screen sizes, Hint line](screen-sizes.md#hint-line)).

## Focus and keys

- The title has the focus on opening. Tab moves through the fields in the order of the form, then the actions.
- Escape is Cancel. The app's shortcuts don't act while the dialog is open.
- On close the focus goes back to the menu's button that opened the dialog: "Plan" on the wide toolbar, "Mehr" ("More") on the compact one.
- On a phone, a field that takes the focus scrolls into view again when the on-screen keyboard shrinks the visual viewport.
