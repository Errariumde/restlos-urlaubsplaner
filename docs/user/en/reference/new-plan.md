<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# New plan

The dialog {ui:new.title} creates a plan from a few answers. The new plan is the one on screen, not saved yet. While the dialog is open, the main screen's [keyboard shortcuts](keyboard-shortcuts) wait.

## Ways in {#ways}

The dialog opens on the page {ui:new.ways.question}. Its ways act at once:

- **{ui:new.ways.next}:** builds the next period's plan from the plan on screen ([Next period](#next-period)). It shows only while a plan other than the example is on screen, never with a rule set on screen.
- **{ui:new.ways.empty}:** leads to three steps: the place of work, the working time, and the period with the allowance.
- **{ui:new.ways.bundled}:** lists the rule sets that come with restlos ([Rule sets from restlos](#bundled)).
- **{ui:new.ways.ruleSet}:** opens the file picker for a rule set, a `.regeln.json` file ([From a rule set](#rule-set)).

The language switch at the top of this page and of the first step of {ui:new.ways.empty} changes the language at once. The answers stay.

While the plan on screen has unsaved changes, a note above the ways says so. Its button {ui:new.unsaved.save} saves that plan.

{ui:dialog.cancel} and Escape close the dialog, and the plan on screen stays as it was. Once the steps showed, both keep the steps' answers in memory for the next {ui:new.title}, until the page is closed. Creating a plan clears them. They are never written to the browser's storage.

## Place of work {#place}

Each step's heading names its number and its question. {ui:new.back} shows the step before, or the ways from the first step. {ui:new.next} checks the answers so far. An error shows below its field, and the field takes the focus. Enter submits the step, as {ui:new.next} or, on the last step, {ui:new.create}.

The step {ui:new.place.question} has these fields:

- **{ui:new.place.country}:** starts at the first country. Another country starts from its own work week.
- **{ui:new.place.state}:** has no preset and must be chosen.
- **Local holidays:** the local holidays of the chosen state, each with a checkbox and its explanation. Each one links its sources, which open in a new tab. The plan gets the local holidays that are checked.

## Working time {#working-time}

The step {ui:new.workingTime.question} has these fields:

- **{ui:new.workingTime.week}:** one row per weekday, Monday to Sunday, with {ui:new.workingTime.free}, {ui:new.workingTime.half} and {ui:new.workingTime.full}. The rows start from the country's standard work week. A weekday with another amount in that week gets the amount as a fourth option.
- **{ui:new.workingTime.eves}:** off at the start. When the box is on, required work on 24 and 31 December is at most half a day, with the free half at the end of the day.
- **{ui:new.workingTime.minUnit}:** {ui:new.workingTime.halfDays} or {ui:new.workingTime.wholeDays}. With half days, leave can also be half a day. {ui:new.workingTime.halfDays} is chosen at the start.

How to set up a part-time week is shown in [Set up part-time work](part-time).

## Period and allowance {#period}

The step {ui:new.periodAndAllowance.question} has these fields:

- **{ui:new.period.legend}:** {ui:new.period.calendarYear}, {ui:new.period.yearAndJanuary} or {ui:new.period.custom}. Each option shows the months it gives. The first two take a year. From October on, it starts at the next year. A custom period runs from a first to a last month, at most 36 months.
- **{ui:new.allowance.label}:** the days of leave for the period, from 0 to 400, with at most two decimal places. It starts empty.
- **{ui:new.summary.title}:** the answers of all steps.
- **{ui:new.sources.after}:** unchecked at the start. When the box is checked, the dialog {ui:sources.title} opens on the new plan after it is created ([Calendar sources](calendar-sources)). Calendar sources show events from a file in the calendar, such as an iCal file (`.ics`).

{ui:new.create} checks every step and creates the plan. When that fails, an alert names the reason, and the answers stay.

## From a rule set {#rule-set}

A rule set is a file with the rules of an employer or a collective agreement, without a plan. A picked rule set goes through the open dialog, which offers a plan from it ([Opening a file](files#open)). A cancelled picker opens the ways again.

- **What the plan takes:** the rule set's country, its state and local holidays when it has a state, its day rules, calendar sources, templates and color scheme, and its smallest leave unit.
- **The steps:** they ask only for the rest. With a state, these are the working time and the period with the allowance. Without one, the place of work comes first, with the country fixed.
- **The source line:** the line above the steps names the rule set.
- **Working time:** each weekday starts from the rule set's work week. When the rule set changes the work week within the period, a line above the week names the day. A changed weekday makes the week of this step hold for the whole period. The box for 24 and 31 December doesn't show, and the smallest leave unit is shown, not asked.
- **Summary:** a mark below a value says that it comes from the rule set, or that an own week replaces the rule set's.

{ui:new.back} on the first step returns to the ways. {ui:dialog.cancel} and Escape close the dialog. In both cases the rule set's answers are not kept.

The plan records the rule set. {ui:toolbar.updateRules} takes the changes of a later file of the rule set into the plan ([Update rules from a rule set](rule-sets#update)).

## Rule sets from restlos {#bundled}

The page {ui:new.bundled.question} lists the rule sets that come with restlos. They hold the rules of some collective agreements and trades, such as the public sector, banks and construction.

- **The list:** each rule set shows when it was last checked, and the state it applies in, if it fixes one. No rule set is chosen at the start.
- **The chosen rule set:** below the list, its name shows as a heading. Under it, a line says whether the rule set fixes the state. Its description and its basis follow. The basis names each source with its version and the day it was last checked, and links the source, which opens in a new tab. A choice with the mouse or by touch scrolls the name into view.
- **The warning:** above the list, a line asks to check the rule set against the employment contract and collective agreement that apply. There is no guarantee that a rule set from restlos is correct, complete or up to date. The summary repeats the warning with the date of the last check.
- **{ui:new.next}:** opens the chosen rule set. Without a choice, an error asks for one.

A plan takes exactly one rule set and records it. The steps after the list are those of a rule set ([From a rule set](#rule-set)). {ui:new.back} on their first step returns to the list, with the choice kept.

An agreement that the list doesn't offer goes through {ui:new.ways.empty}, or through {ui:new.ways.ruleSet} with a rule set file from the employer.

## Next period {#next-period}

The page {ui:new.nextPeriod.question} builds a plan for the next period from the plan on screen. The new plan keeps the plan's contract, calendar sources, templates and color scheme. It starts with no leave, no manual changes and no notes. The plan on screen stays as it is.

- **{ui:new.period.legend}:** the options of the step [Period and allowance](#period). They start at the plan's period a year later, of the same kind.
- **{ui:new.allowance.label}:** starts empty. Its hint names the plan's allowance and what remains of it. When the plan is overdrawn, the hint names the overdrawn amount instead.
- **{ui:new.nextPeriod.include}:** checked when the new period shares a month with the plan's. The new plan then shows the plan's leave as a calendar source. Without a shared month, the box is unchecked and disabled.
- **{ui:new.sources.after}:** as on the step [Period and allowance](#period). A calendar source from an iCal file holds only the events of the months read at the import. Regular repeats go on.

When the plan's leave can't be shown in the new plan, a warning names the reason. {ui:new.nextPeriod.createWithout} then creates the plan without it. A change on the page drops the warning.
