// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The paragraph the Kalenderquellen dialog shows when it opens right after a Create
// (docs/dev/en/reference/calendar-sources.md, "Opening"): the plan is created and not saved yet, and after a Create
// from a rule set, how many of its calendar sources came from the rule set.
import { formatNumber } from "../../i18n/format.ts";
import type { Locale } from "../../i18n/locale.ts";
import type { NewWay } from "../../state/app.svelte.ts";

/** The count the paragraph names: the plan's sources after a Create from a rule set, else 0. */
export function createdCount(way: NewWay, sources: number): number {
  return way === "ruleSet" ? sources : 0;
}

/** The paragraph for `count`, the rule set's sources. */
export function createdText(count: number, i18n: { readonly t: (key: string, args?: Record<string, string | number>) => string; readonly locale: Locale }): string {
  return i18n.t("sources.created", { count, n: formatNumber(count, i18n.locale) });
}
