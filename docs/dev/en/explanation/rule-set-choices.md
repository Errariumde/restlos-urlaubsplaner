<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# Rule set choices

This page explains how restlos compares a plan with a rule set before an update, which rows it offers and which of them start checked, how the update applies them, how the two dialogs "Als Regelwerk speichern" ("Save as rule set") and "Regeln aktualisieren" ("Update rules") present them, and how a rule set is edited on screen. The facts are in [Rule sets, The difference](../reference/rule-sets.md#the-difference), [Rule sets, The update](../reference/rule-sets.md#the-update), [Rule sets, The dialog](../reference/rule-sets.md#the-dialog), [Rule sets, The dialog of the update](../reference/rule-sets.md#the-dialog-of-the-update) and [Rule sets, The rule set on screen](../reference/rule-sets.md#the-rule-set-on-screen).

## Why

- **Parts are matched by `id`, and `origin` says what is copied:** a plan holds a copy of its rule set, and each copied part keeps the rule set's `id` as its `origin`. The `id` finds the same part on both sides. The `origin` tells a part that came from the rule set from one the person added. The `id` of the plan's `ruleSet` counts too, so a rule set with a new `id`, such as next year's file, still finds the parts of the old one.
- **An own part with the rule set's `id` is offered, unchecked:** sources get their `id` from their name, so a colleague's own "Schulferien" and the rule set's meet often and are most likely the same thing. A row lets the person choose.
- **No `id` ever changes:** moving an own part aside under a new `id` would keep two of them. A source's `id` is part of its calendar file's event IDs, and a template's `id` has a form of its own, so a new `id` would change more than the plan.
- **Labels say how the file differs, not who changed what:** the plan keeps no copy of the parts as they came. Without it, "new" or "changed" would claim a direction the update can't know. "Not in your plan", "differs from your plan" and "no longer in the rule set" hold either way.
- **A person's own edits to copied parts show again:** without the copy as it came, the update can't tell the rule set's change from the person's. A copied template the person replaced shows as "differs from your plan" on each update, and a copied part they removed comes back as "not in your plan", both checked. New parts of a rule set, such as new closure days, matter more than a removal the plan doesn't record. Each row can be left out of the update, so the person can keep their edit.
- **Safer defaults for another rule set and for the same or an older revision:** a person keeps what starts checked. A wrong department's file, or an old mail attachment, would otherwise remove parts or take rules back by default. Only a newer revision of the plan's own rule set gets the checked defaults.
- **The week and the place start unchecked:** the work week is often personal, for part-time work, and the place of work is personal in the same way.
- **The name starts checked only when the person kept it:** the plan's `ruleSet` records the name the plan came with. A name that differs from it is one the person chose.
- **A source's name, colour and visibility belong to the plan:** the sources dialog changes them, and they are how the person sees the source. A colleague who renamed or recoloured a source would otherwise see a row on every update. Its type and entries are what the rule set says.
- **References have no row:** they exist only to be cited by rules, so a row for them would ask a question nobody can answer without the rules. They follow the rules they belong to.

## The update

- **Origins are rewritten for every copied part that stays:** a part the person kept against an unchosen row keeps the rule set's `id` as its `origin`. So the next update from the same rule set offers the row again, also after an update from a rule set with another `id`. An own part with the rule set's content becomes copied, so the keeper's own plan follows the rule set it made.
- **A rule set of another country has no place row:** the reader refuses a state of another country for the plan's country, so taking it would write a file that doesn't open.
- **A personal source keeps its `id` against the rule set:** a rule set never holds "Leave from another plan" or "Time off needed", so a rule set source with the same `id` is a clash of names, not a new version. Replacing the colleague's own source with it would turn their partner's leave into, say, school holidays of the same name. Since no `id` ever changes, the rule set's source can't come in under another one, so it is not offered.
- **The update computes the difference itself:** a caller can then never apply rows of another plan or another rule set.
- **References follow the rules:** a reference only matters to the rules that cite it. The plan keeps its references, so a rule the person kept still finds the key it cites. A rule taken from the rule set brings the rule set's references, so every cited key exists and the file opens without an Error.
- **An update with no row records the rule set:** for a newer revision, another rule set or none, the person may want to keep the plan as it is and still take the rule set as its source. The update then changes only `ruleSet` and the `origin`s, and the next update compares with that rule set. For the same or an older revision there is nothing to record, so the update is refused.
- **A file too old waits for the first dropped schema:** a plan file can stay unopened for years, until its next update. A release that stops reading its schema names the last release that reads it, so the person can open the file there once, save it and come back. No schema has been dropped, so restlos has no such refusal and no release to name.

## The dialogs

- **The plan stays as it is after "Als Regelwerk speichern…":** relinking its parts to the new rule set would change a plan the person only meant to share. A later update from the new rule set matches by `id` and takes over the parts whose content matches.
- **Checkboxes for the sources and templates of a new rule set:** a calendar of the family imported to show, or a template with an image of a signature, is personal without being "Leave from another plan" or "Time off needed". So each source and template has a box. They start checked, since most of them, school holidays among them, are meant for everyone.
- **The group hint's example is a family calendar:** German UI texts stay gender-neutral, and "einen Kalender deiner Familie" ("a calendar of your family") names a personal calendar without naming a partner.
- **The state is included by default:** a rule set from a plan is most often for colleagues at the same place.
- **The hint that "Als Regelwerk speichern…" makes a new rule set:** a keeper who reaches for it after each change would give colleagues a new `id` every time. Every update would then say "another rule set" and start with the safer defaults. The hint says so before the save, and it names "Regelwerk bearbeiten" ("Edit rule set"), which keeps the `id` and raises the revision.
- **Labels that say how the file differs, and a hint to uncheck own changes:** the labels hold either way, as [Why](#why) says, so they can't tell the person which rows are their own edits. The hint under the file line asks the person to uncheck those rows themselves.
- **No "Alle" in "Vertrag":** the group holds at most six rows. Its unchecked rows, the week, the place and the name of a renamed plan, are exactly those that "Alle" shouldn't take by accident.
- **A rule without a label is named by its ID:** the day detail names such a rule by its ID too, so the person finds the same rule under the same name in both places. A rule has no other text that names it.
- **The allowance in the warning:** leave that falls on days off is the cheap direction. A removed holiday, a new mandatory closure or a full-time week costs allowance. The person sees that number before "Aktualisieren", as each action shows its cost at once.

## Editing a rule set

- **The preview year is not saved:** a rule set has no period. Writing a year into it would make it look like a plan, and a plan made from it takes its own period anyway. So the year lives outside the history: changing it adds no undo step and no unsaved change.
- **Nationwide holidays without a state:** a rule set without a state fixes only the country. The calendar shows what holds in all of it, and the panel says that a plan asks for the state. A preview state picked on the screen would show holidays the rule set doesn't fix.
- **No recovery copy and no revision note for a rule set:** both stores, their pages and their texts are built for plans, and a rule set is edited rarely and briefly. The prompt before Close, Open and New and the browser's leave-page question still stand before unsaved changes. Issue 0121 (a rule set on screen has no recovery copy and no revision note) keeps the gap.
- **No editing of day rules, references or the description:** the app doesn't edit them in a plan either. The help's `day-rules` says how to write them in a text editor, and Save keeps them as they were opened.
- **The window title names the rule set:** "(Regelwerk)" after the file name tells a rule set's tab from a plan's of the same name. A Save there writes over the employer's file through its handle, so the person should see which kind of file the tab holds.
- **Inputs that book leave say why nothing happens:** a click opens the day detail, as it does in a plan. A week button, a drag, a Shift-click and the keys that book leave would otherwise do nothing without a word, so the hint line says that a rule set has no leave and what a day's click shows instead.
- **"Plan damit anlegen" stays primary in the open dialog:** most people who open a rule set got it to create their plan. "Regelwerk bearbeiten" says what it does: a bare "Bearbeiten" ("Edit") reads as "fill in my details", and a Save afterwards writes over the employer's file.
- **Kalenderquellen without personal sources and without addressing the employee:** a rule set holds no one's own leave, and it is for everyone who plans with it. So the dialog offers no "Urlaub aus anderem Plan…" and no "Freizeit nötig", and its texts speak of the company, not of "you".
- **The view's sheet names the rule set:** the menus offer no print for a rule set, but the browser's print still prints the view. A heading "Urlaub {years}" would make a file without leave look like a plan, so the sheet names the rule set and its preview year.
- **The open dialog's buttons wait while the rule set is built:** a press of "Plan damit anlegen" or "Regelwerk bearbeiten" in that moment would do nothing, so they are unavailable for a moment instead of looking ready. Cancel stays available, since it still stops the worker.
- **The templates in a dialog of their own:** the print dialog prints a sheet of a plan and mounts it while it is open, and a rule set has no leave to print. The dialog "Vorlagen" shows only the Vorlagen page, so loading, images and removing work as in a plan, without the sheet. A row has no project export, since a project's data is a plan's leave.

## Rejected alternatives

- **Replacing every copied part without a preview:** a removed holiday, a new closure or a full-time week would change the plan, and the person's leave, without a chance to see it first.
- **A three-way difference against a stored copy:** with the rule set's parts stored as they came, the update could tell the person's edits from the rule set's changes. Every plan file would then hold its rules twice, a change of the file format for one dialog.
