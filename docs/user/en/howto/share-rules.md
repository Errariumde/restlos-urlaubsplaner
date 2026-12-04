<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Pass an employer's rules on as a rule set

A rule set is a `.regeln.json` file with your employer's rules and no plan. You make it from your plan, and your colleagues create their own plans from it. What it holds is in [Rule sets](rule-sets).

## Decide: a new rule set or a new version {#decide}

A rule set has an ID and a revision. Each save from a plan gives a new rule set with an ID of its own and revision 1, also from the same plan.

- **A new rule set:** for rules you haven't passed on yet, such as those of another department. The steps under [Make the rule set from your plan](#make) make one.
- **A new version of a rule set you passed on:** it keeps the rule set's ID and has a higher revision. You make it by editing the rule set itself ([Make a new version](#new-version)).

If you pass a change on as a new rule set, your colleagues' update treats it as another rule set. The parts it no longer has then start unchecked, and every other row starts as for a new version.

## Make the rule set from your plan {#make}

1. Open a plan with your employer's rules: its place of work, work week, day rules, calendar sources and templates.
2. Choose {ui:toolbar.saveRuleSet} in the menu {ui:toolbar.file}, or in {ui:toolbar.more} on the compact toolbar.
3. In the section {ui:saveRuleSet.goesIn}, check the name, the place of work, the work week and the number of day rules. The work week is the one that applies on the first day of the period.
4. Uncheck each calendar source and template that concerns only you, such as a calendar of your family or a template with an image of your signature. Sources of the types "Leave from another plan" and "Time off needed" never go in.
5. If your colleagues work in other states, uncheck {ui:saveRuleSet.keepPlace}. A new plan from the rule set then asks for the state and the local holidays. The box shows only when your plan has a state.
6. Press {ui:saveRuleSet.save} and choose where to save the file. Without a save picker, it downloads.

Your plan doesn't change. What else the dialog shows is in [Rule sets, Save as rule set](rule-sets#save-as-rule-set).

## Pass the file on {#pass-on}

Give the file to your colleagues, for example by mail or on a shared drive. It holds none of your leave, notes or manually changed days, and no period or allowance.

## Your colleagues create their plans {#create}

1. Each colleague opens {ui:new.title} with {ui:start.newPlan} on the start screen, or with {ui:toolbar.newPlan} in the menu {ui:toolbar.file}. On the compact toolbar, {ui:toolbar.newPlan} is in the menu {ui:toolbar.more}.
2. They choose {ui:new.ways.ruleSet}, pick the file and press {ui:open.createPlan}.
3. They answer the remaining steps: their working time, and their period with their allowance. Without a state in the rule set, the place of work comes first.

What a plan takes from the rule set is in [New plan, From a rule set](new-plan#rule-set).

## Make a new version of the rule set {#new-version}

1. Open the rule set file with {ui:toolbar.open}, or with {ui:start.openFile} on the start screen.
2. Press {ui:open.editRuleSet}. The rule set shows on screen, with its revision on the toolbar.
3. Change it with the commands in the menu {ui:toolbar.ruleSet}: {ui:toolbar.ruleSetSettings}, {ui:toolbar.planSources} and {ui:typ.templates}. On the compact toolbar they are in {ui:toolbar.more}.
4. Press {ui:toolbar.save}. The rule set keeps its ID, and its revision goes up by 1. Where the browser asks where to save, keep the suggested name with the new revision.
5. Pass the new file on as before ([Pass the file on](#pass-on)).
6. Update your own plan from the new file, as your colleagues do ([Your colleagues update their plans](#update)).

The day rules can't be changed on screen ([Day rules](day-rules)). What else the rule set on screen shows is in [Rule sets, Edit a rule set](rule-sets#edit).

## Your colleagues update their plans from a later file {#update}

1. With their plan on screen, each colleague chooses {ui:toolbar.updateRules} in the menu {ui:toolbar.plan}, or in {ui:toolbar.more} on the compact toolbar.
2. They pick the later file, such as the new revision. The dialog {ui:updateRules.title} opens.
3. They check the rows. They uncheck each row for something they changed or removed in their plan themselves. The work week and the place of work start unchecked; they check them only when the rule set's apply to them.
4. They read the warning above the buttons. It says how many days of leave are left afterwards when that number changes.
5. They press {ui:updateRules.update} and save the plan ([Saving](files#save)).

The update never changes the period, the allowance, the leave, the notes or the manually changed days. What each row means is in [Update rules from a rule set](rule-sets#update).
