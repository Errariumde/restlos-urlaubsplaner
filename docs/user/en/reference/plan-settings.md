<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Plan settings

The dialog {ui:plan.settings.title} changes the terms of the plan on screen: its name, its place of work, its working time, its smallest leave unit, its period and its allowance. {ui:toolbar.planSettings} in the menu {ui:toolbar.plan}, or in {ui:toolbar.more} on the compact toolbar, opens it. The fields for the place, the working time and the period are those of the dialog [New plan](new-plan), with the differences below. While the dialog is open, the main screen's [keyboard shortcuts](keyboard-shortcuts) wait.

Every opening starts from the plan. No value is marked as coming from a rule set, since a plan's terms are its own. {ui:toolbar.updateRules} takes a rule set's values into the plan ([Update rules from a rule set](rule-sets#update)). When its data takes longer than 300 ms, the dialog shows {ui:new.loading}. When it can't start, an alert says so, and {ui:dialog.cancel} is the only button besides the help button.

## Name {#name}

- **{ui:plan.settings.nameLabel}:** shows in the toolbar and in the file. Without a name, the toolbar shows {ui:plan.untitled}. The field may be empty.
- **Start:** the plan's name in the language of the app, or empty.
- **A new name:** it is the same in German and English. When the plan's name has different texts in the two languages, a new one replaces both. An empty name removes the plan's name.

## Place of work {#place}

- **Country:** shown as text, not as a field. The plan keeps its country.
- **{ui:new.place.state}:** a list of states. It starts at the plan's state.
- **Local holidays:** the local holidays of the chosen state, each with a checkbox. They start as the plan has them. The plan gets those that apply in the chosen state and are checked.

Without a state, an error shows below {ui:new.place.state}.

## Working time {#working-time}

- **{ui:new.workingTime.week}:** one row per weekday with {ui:new.workingTime.free}, {ui:new.workingTime.half} and {ui:new.workingTime.full}. The rows start from the plan's work week on the period's first day. A weekday with another amount in that week gets the amount as a fourth option.
- **{ui:new.workingTime.minUnit}:** {ui:new.workingTime.halfDays} or {ui:new.workingTime.wholeDays}. A plan with another unit gets its own unit as a third option, named as a fraction of a day, such as ¼ day. The field starts at the plan's unit.

The box for 24 and 31 December doesn't show, since this dialog doesn't change the plan's day rules.

When the plan's work week changes within the period, a line above the week names the date. The plan's week changes only when a weekday differs from its value at the start. A changed weekday makes the week of this dialog hold for the whole period, from its first day.

How to set up a part-time week is shown in [Set up part-time work](part-time).

## Period and allowance {#period}

- **{ui:new.period.legend}:** the options of the dialog [New plan](new-plan#period), without the hint on the year from October. For January to December of one year, {ui:new.period.calendarYear} is chosen at the start. For January to the next January, {ui:new.period.yearAndJanuary} is chosen. Any other period starts as {ui:new.period.custom}, with the plan's first and last month. Its checks are those of the dialog [New plan](new-plan#period). An error shows below the last month or the year.
- **{ui:new.allowance.label}:** the plan's allowance in days, with at most two decimal places. Its hint and checks are those of the dialog [New plan](new-plan#period).

## Apply {#apply}

{ui:plan.settings.apply} checks the answers in the order of the form. The first error shows below its field, and the field takes the focus. An error clears once its field changes. Enter in a text field acts as {ui:plan.settings.apply}.

The plan can still refuse a change. Its reason shows below the field it concerns:

- **Period:** a period the plan can't have, or a period for which the calendar sources would hold too many days.
- **Allowance:** a number outside 0 to 400.
- **{ui:new.workingTime.minUnit}:** a unit that doesn't work for the plan.
- **Place of work:** a state and local holidays that don't fit together.
- **Name:** a name that is too long.

Any other refusal shows as an alert above the form.

### Before the change

A box above the buttons says what {ui:plan.settings.apply} would do to the plan's leave. It follows each change of the period, the unit, the work week, the state or the local holidays. A changed period counts only without an error. The check changes nothing in the plan. Without such a change, the box is empty. It has up to three lines:

- **Leave outside the period:** the days with leave in the current period that lie outside the changed one. The leave stays in the plan and is listed under problems, where it can be removed.
- **Leave off the unit:** the days whose leave doesn't fit the new unit. Up to three dates are named, then the number of the others. With exactly four days, all four are named. The leave stays until it is changed.
- **Leave on days off:** the days whose leave then lies on days off and no longer uses allowance. Only days without this problem in the current plan count. They are listed under problems.

### After the change

{ui:plan.settings.apply} sends only what changed. With nothing changed, it closes the dialog, and no step is added to undo. Otherwise all changes together are one step of the plan's undo history. The dialog closes, and the hint line says that the plan settings changed, with the days left. Undo and redo restore every field at once. The plan then counts as changed. This holds for the example too, whose save button is then {ui:toolbar.saveExample}.

While {ui:plan.settings.apply} waits for the plan, both buttons are disabled. While a save runs, {ui:plan.settings.apply} is disabled, and it is enabled again once the save ends.

{ui:dialog.cancel} and Escape close the dialog and change nothing. When the dialog closes, the focus goes back to {ui:toolbar.plan} or {ui:toolbar.more}, the button that opened it.

## A rule set {#rule-set}

With a rule set on screen, {ui:toolbar.ruleSetSettings} in the menu {ui:toolbar.ruleSet}, or in {ui:toolbar.more} on the compact toolbar, opens this dialog as {ui:plan.settings.ruleSetTitle} ([Edit a rule set](rule-sets#edit)). It has the name, the place of work and the working time, without the period, the allowance and the warnings.

- **State:** the first choice is {ui:new.place.noStateChoice}. Its hint says that only the nationwide holidays apply and that a new plan from the rule set asks for the state. Without a state, no local holidays show.
- **Work week:** it starts from the week that applies on 1 January of the preview year. A rule set with dated work weeks shows a line that counts them. A changed weekday makes the changed week apply to all days.
- **Apply:** one undo step. The hint line says that the rule set settings changed, without days left.
