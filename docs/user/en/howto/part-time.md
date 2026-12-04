<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Set up part-time work

In restlos, the work week says how much work each weekday has: {ui:new.workingTime.free} is none, {ui:new.workingTime.half} is half a day and {ui:new.workingTime.full} is a full day. A day of leave costs the work it frees. You enter the allowance yourself. Why part-time work can be counted in two ways is explained in [Counting part-time work](part-time-counting).

## Set the work week

1. Open {ui:new.title} with {ui:start.newPlan} on the start screen, or with {ui:toolbar.newPlan} in the menu {ui:toolbar.file}. On the compact toolbar, {ui:toolbar.newPlan} is in the menu {ui:toolbar.more}. With unsaved changes, restlos first asks about them ([Unsaved changes](files#unsaved)).
2. Choose {ui:new.ways.empty}. Answer the step on the place of work and press {ui:new.next}.
3. In the step {ui:new.workingTime.question}, choose under {ui:new.workingTime.week} for each weekday {ui:new.workingTime.free}, {ui:new.workingTime.half} or {ui:new.workingTime.full}. The rows start from the country's standard work week. Press {ui:new.next}.

For a plan you already have, open {ui:toolbar.planSettings} in the menu {ui:toolbar.plan}, or in {ui:toolbar.more} on the compact toolbar. The part {ui:plan.settings.workingTime} has the same rows. A changed weekday makes your week hold for the whole period, from its first day. Press {ui:plan.settings.apply}.

## Enter the allowance

1. In the step {ui:new.periodAndAllowance.question}, enter the days of leave for the period in {ui:new.allowance.label}. Include remaining leave from the previous year. The field takes 0 to 400 days with at most two decimal places, and it starts empty.
2. Press {ui:new.create}.

restlos doesn't work the allowance out from the work week. It keeps the number you enter to the nearest 1/480 day, its smallest unit, and never rounds it to whole days. In {ui:plan.settings.title}, a changed week leaves the allowance as it is. When the week changes, change {ui:new.allowance.label} under {ui:plan.settings.periodAndAllowance} too, if your allowance changes with it.

## See what a day costs

1. Open the [day detail](day-detail) for a day, for example with a right-click, a long press, or Enter on the focused day.
2. {ui:detail.required.label} shows the day's work, and {ui:detail.cost.label} what its leave costs.

On a {ui:new.workingTime.half} weekday, the work lies at the start of the day. A full day of leave there costs ½, and so does half a day in the morning. Leave that lies only in the afternoon costs nothing, since no work lies there: it changes nothing, and the day has a problem. The leave bar doesn't book such leave. On a {ui:new.workingTime.free} weekday without leave and without required work, the day detail says {ui:detail.notNeeded}, and the calendar's actions set no leave there.

## A change to part-time on a date

A rule set can hold a work week that changes on dates, so a contract with a change to part-time stays one file. What a plan takes from a rule set is in [New plan](new-plan#rule-set).

1. Get a rule set, a `.regeln.json` file, with the change from whoever keeps your employer's rules. Or write one yourself in a text editor. {ui:toolbar.ruleSetSettings} adds no dated week: a changed weekday there makes one week for all days ([Edit a rule set](rule-sets#edit)). Under `contract.week`, each week is an entry with its start date `from` and the work of all seven weekdays under `required`, such as `"1"` or `"1/2"`. The first week also holds before its date.
2. Open {ui:new.title} as in step 1 of the first section, and choose {ui:new.ways.ruleSet}. Pick the file and press {ui:open.createPlan}.
3. In the step {ui:new.workingTime.question}, check that the line above the week names the day of the change. Change no weekday: a changed weekday makes the week of the step hold for the whole period. Press {ui:new.next}.
4. Enter the allowance for the whole period, and press {ui:new.create}. The plan has one allowance.

{ui:plan.settings.title} shows the line on the change too.
