// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { PlanPeriod } from "../../engine/counting/types.ts";
import { dayFromYmd } from "../../engine/days.ts";
import { formatDate } from "../i18n/format.ts";
import { i18n, type Locale } from "../i18n/i18n.svelte.ts";

/**
 * A plan's period as the toolbar writes it, in the UI language unless `locale` names another: "Jan – Dez 2027"
 * within one year, else both months with their years, "Jan. 2027 – Jan. 2028" (`plan.period`).
 */
export function planPeriodText(period: PlanPeriod, locale: Locale = i18n.locale): string {
  const { from, to } = period;
  const start = dayFromYmd(from.year, from.month, 1);
  const end = dayFromYmd(to.year, to.month, 1);
  return i18n.t("plan.period", {
    sameYear: from.year === to.year ? "yes" : "no",
    from: formatDate(start, locale, "monthShort"),
    to: formatDate(end, locale, "monthShort"),
    year: String(to.year),
    fromFull: formatDate(start, locale, "monthYear"),
    toFull: formatDate(end, locale, "monthYear"),
  }, locale);
}
