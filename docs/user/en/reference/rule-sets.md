<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Rule sets

A rule set holds the rules of a company or a collective agreement without a plan: the place of work, the working time, the day rules, calendar sources and templates. Colleagues make their own plans from it, and whoever keeps it edits it for a new version. How a rule set opens is described in [Opening and saving](files#open).

## Edit a rule set {#edit}

{ui:open.editRuleSet} in the open dialog of a rule set puts it on screen in place of the plan ([Opening a file](files#open)). With an Error in the file, the button reads {ui:open.editWithout}. Saving then leaves out the parts with the Error, also for the plans that later update from the rule set.

- **The toolbar:** the rule set's name, its revision and the select {ui:toolbar.previewYear}. The preview year only shows the rule set in that year: it is never saved, it is no undo step and no unsaved change. The window title adds "(rule set)" after the file name.
- **The panel:** no period, allowance or leave. It says which year the calendar shows. A rule set without a state shows only the nationwide holidays, and a new plan from it asks for the state.
- **The calendar:** the views as for a plan, without leave. A click on a day opens its detail with the day's required work and its reasons. The keys, drags and week buttons that book leave in a plan book nothing: the hint line says that a rule set has no leave.
- **The menu {ui:toolbar.ruleSet}:** in the place of the menu {ui:toolbar.plan}, or in {ui:toolbar.more} on the compact toolbar. It holds three commands:
  - {ui:toolbar.ruleSetSettings} opens [Plan settings](plan-settings) for the rule set: its name, place of work, working time and smallest leave unit, without period and allowance. The state can be left out. A changed weekday makes one work week of a rule set with dated work weeks.
  - {ui:toolbar.planSources} opens [Calendar sources](calendar-sources) without {ui:sources.other.add} and without the meaning "Time off needed".
  - {ui:typ.templates} opens the templates page of the dialog [Print](print) alone, with {ui:dialog.close} and without {ui:typ.exportProject}. An [own template](typst-templates) loads there as in a plan.
- **The menu {ui:toolbar.file}:** {ui:toolbar.newPlan}, {ui:toolbar.saveAs}, {ui:toolbar.close} and {ui:settings.open}. A rule set has no printing, no calendar file and no update from a rule set.
- **Not editable:** the day rules, the references and the description stay as they were opened ([Day rules](day-rules)).

{ui:toolbar.save} keeps the rule set's ID and raises its revision by 1. It writes into the opened file where the browser allows it. Otherwise a save picker suggests the name with the new revision, such as `Name.rev2.regeln.json`, or the file downloads under that name. The hint line names the revision. {ui:toolbar.saveAs} makes a new rule set with an ID of its own and revision 1, named after the rule set's name.

A rule set on screen has no recovery copy, and the browser keeps no revision for it. Before another file opens, a new plan starts or the rule set closes, a question asks about unsaved changes, as for a plan ([Unsaved changes](files#unsaved)).

## Save as rule set {#save-as-rule-set}

{ui:toolbar.saveRuleSet} in the menu {ui:toolbar.file}, or in {ui:toolbar.more} on the compact toolbar, opens the dialog {ui:saveRuleSet.title}. It works for the example too. At the top, a hint says that each save makes a new rule set, and that a new version of a rule set comes from [Edit a rule set](#edit).

- **{ui:saveRuleSet.goesIn}:** the plan's name, its place of work, its work week and the number of its day rules. The work week is the one that applies on the first day of the period.
- **Calendar sources and templates:** one checkbox per source and per template, all checked at the start. A source of the types "Leave from another plan" and "Time off needed" isn't listed, as it never goes in. {ui:saveRuleSet.all} and {ui:saveRuleSet.none} check or clear a whole group. A group without parts shows {ui:saveRuleSet.empty}.
- **{ui:saveRuleSet.keepPlace}:** checked at the start. Without it, the rule set holds only the country, and a new plan from it asks for the state and the local holidays. The box shows only when the plan has a state.
- **{ui:saveRuleSet.stays}:** the period, the allowance, the leave, the notes and the manually changed days. Under it, each source of the types "Leave from another plan" and "Time off needed" by name.

{ui:saveRuleSet.save} asks where to save the file, with the name `Name.regeln.json` after the plan's name, or `restlos.regeln.json` for a plan without a name. Without a save picker, the file downloads under that name. The dialog then closes, and the hint line names the rule set. A cancel in the save picker leaves the dialog open. A failure shows in the dialog. {ui:dialog.cancel} and Escape close the dialog without saving.

The plan doesn't change: it gets no undo step, no unsaved change and no other file. Each save makes a new rule set with an ID of its own, also from the same plan.

## Update rules from a rule set {#update}

{ui:toolbar.updateRules} in the menu {ui:toolbar.plan}, or in {ui:toolbar.more} on the compact toolbar, asks for a rule set file. It works for the example too. A cancel changes nothing. Then the dialog {ui:updateRules.title} opens.

At the top, the dialog names the rule set and its revision. For a newer revision of the plan's own rule set, it adds the revision the plan comes from. Another rule set, a plan from no rule set, an older file and the same revision each get a sentence of their own. For another rule set, it names the plan's rule set, and for an older file the plan's revision. Under it, a hint that is always shown: {ui:updateRules.hint}

- **The rows:** one checkbox for each difference, in the groups "Contract", "Day rules", "Calendar sources" and "Templates". A group without differences is left out. The label names the part and says whether the plan lacks it, has it in another form, or still has it while the rule set no longer does. Under it stands what differs: for a field of the contract both values, for a day rule, source or template what is different. A part made in the plan itself says so. A source of the types "Leave from another plan" and "Time off needed" never gets a row and stays as it is, also when a source of the rule set has its ID.
- **What starts checked:** for a newer revision of the plan's own rule set, every row but the work week, the place of work, the name of a renamed plan, and a part made in the plan with the ID of one of the rule set's. The week and the place are often personal, for part-time work among others, so their rows have a hint. For another rule set and for a plan from no rule set, the parts the rule set no longer has start unchecked. For the same or an older revision, every row starts unchecked. In each group, the rows that start checked come first.
- **{ui:updateRules.all} and {ui:updateRules.none}** check or clear a whole group. The contract has neither.
- **Unchanged:** a line under the groups counts the parts and fields that match.
- **The warning** above the buttons says how many days of leave are left afterwards when that number changes. It also names leave that then falls on days off or doesn't fit a new smallest leave unit, as in [Plan settings](plan-settings). It is counted again after each change of a checkbox.

{ui:updateRules.update} applies the checked rows as one undo step. The dialog closes, and the hint line says how many changes the plan took. The plan then records the rule set's revision.

- **No row checked:** for a newer revision, for another rule set and for a plan from no rule set, {ui:updateRules.update} records only the rule set and its revision, also as one undo step. For the same or an older revision, the dialog asks to choose at least one change.
- **Nothing differs:** the dialog says that the plan matches the rule set. For the same or an older revision, {ui:dialog.close} is then the only button.
- **Over a limit:** an update after which the plan would have too many day rules, calendar sources, templates or references, or would be too large, is refused with the limit. Fewer checked rows help.

The update never changes the period, the allowance, the leave, the notes or the manually changed days. A calendar source keeps its name, color and visibility in the plan.

A plan file, a rule set with Errors and a file that can't be read are refused: the dialog says why, and {ui:open.pickAgain} picks another file. {ui:dialog.cancel} and Escape close the dialog without a change.
