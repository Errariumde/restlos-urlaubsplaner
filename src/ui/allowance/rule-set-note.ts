// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The note a rule set on screen shows in the place of the allowance (docs/dev/en/reference/rule-sets.md, "The rule
// set on screen"): what a rule set has and what the calendar shows, the nationwide holidays without a state, and the
// way to a plan. Pure: `RuleSetPanel.svelte` renders it.

/** The note's paragraphs, from the preview year and the rule set's state. */
export function ruleSetNote(
  ruleSet: { readonly previewYear: number; readonly state: string | undefined },
  t: (key: string, args?: Record<string, string | number>) => string,
): string[] {
  return [
    // As a string: a number argument would be formatted with a thousands separator.
    t("ruleSet.panel.note", { year: String(ruleSet.previewYear) }),
    ...(ruleSet.state === undefined ? [t("ruleSet.panel.noState")] : []),
    t("ruleSet.panel.ownPlan"),
  ];
}
