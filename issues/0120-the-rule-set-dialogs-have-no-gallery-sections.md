---
status: open
priority: 3
area: ui, gallery, rule set dialogs
branch:
created: 2026-11-30
closed:
---
<!--
SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
SPDX-License-Identifier: CC-BY-4.0
-->

# The rule set dialogs and the rule set screen have no gallery sections

## Problem

The dialogs "Als Regelwerk speichern" ("Save as rule set", `src/ui/files/SaveRuleSetDialog.svelte`) and "Regeln aktualisieren" ("Update rules", `src/ui/plan/rules/UpdateRulesDialog.svelte`) have no section in the component gallery, and neither has a rule set on screen: the main screen in the rule set mode with its panel (`src/ui/allowance/RuleSetPanel.svelte`), "Regelwerkseinstellungen" ("Rule set settings", the Plan settings dialog in its rule set mode) and the dialog "Vorlagen" ("Templates", `src/ui/print/TemplatesDialog.svelte`). So no screenshot and no axe run covers them in the pseudo-locales en-XA (long texts) and en-XB (right to left), and a layout break with long texts, long part names or in right-to-left goes unseen. Their e2e tests check what they do, not how they look.

The rule set commands and the rule set editing added no section, because a new section's images have no screenshot baseline. Playwright writes a missing baseline on the first run, and a baseline the agents write themselves would approve images nobody looked at. A new baseline waits for the maintainer, as issue 0110 (approve the gallery images with the help button) does for changed ones.

## Context

- The dialogs: `docs/dev/en/reference/rule-sets.md`, "The dialog" and "The dialog of the update".
- The list of the rule sets from restlos: `docs/dev/en/reference/new-plan.md`, "Rule sets from restlos". No gallery section renders a page of the New dialog yet; the section needs the dialog's state set up outside New.
- The rule set screen: `docs/dev/en/reference/rule-sets.md`, "The rule set on screen"; `docs/dev/en/reference/plan-settings.md`, "A rule set on screen"; `docs/dev/en/reference/print.md`, "The Vorlagen dialog".
- The gallery runs every section in de, en, en-XA and en-XB, light and dark, through `e2e/gallery.spec.ts` (`docs/dev/en/reference/test-strategy.md`, "Test levels"). It skips WebKit.

## Acceptance criteria

- [ ] The gallery has a section for each dialog, in these states:
  - "Als Regelwerk speichern": a plan with a state, so the box for the state and the local rules shows, and a plan without one; both with sources and templates, a personal source under "Bleibt im Plan", and a group without parts;
  - "Regeln aktualisieren": rows in each group ("Vertrag", "Tagesregeln", "Kalenderquellen", "Vorlagen") and of each kind (not in the plan, differs, no longer in the rule set, an own part), with a contract row's hint and the warning; a refusal of the update and a refused file; a rule set that matches the plan, where nothing differs;
  - the main screen with a rule set on screen: the wide bar with "Regelwerk, Revision {n}" and "Vorschaujahr", the panel in the sidebar with a state and without one, and the compact bar with its sheet;
  - "Regelwerkseinstellungen": with "Kein Bundesland" chosen, and with the line on dated work weeks;
  - "Vorlagen": without templates, and with a template and its confirmation of a removal;
  - the New dialog's list of the rule sets from restlos ("Welches Regelwerk passt zu dir?", `src/ui/files/new/BundledPage.svelte`): before a choice, after a choice with the details, and with the footer's alert of a rule set that failed to open.
- [ ] Their screenshots and axe runs cover de, en, en-XA and en-XB, light and dark.
- [ ] The maintainer approved the new baselines.

