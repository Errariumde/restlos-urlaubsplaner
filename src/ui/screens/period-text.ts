// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { PlanPeriod } from "../../engine/counting/types.ts";
import { dayFromYmd } from "../../engine/days.ts";
import type { Translate } from "../calendar/label.ts";
import { formatDate } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";

/**
 * A plan's period as the toolbar writes it: "Jan – Dez 2027" within one year, else both months with their years,
 * "Jan. 2027 – Jan. 2028" (`plan.period`). No Svelte module, so Node can load it.
 */
export function periodText(period: PlanPeriod, i18n: { readonly t: Translate; readonly locale: Locale }): string {
  const { from, to } = period;
  const start = dayFromYmd(from.year, from.month, 1);
  const end = dayFromYmd(to.year, to.month, 1);
  return i18n.t("plan.period", {
    sameYear: from.year === to.year ? "yes" : "no",
    from: formatDate(start, i18n.locale, "monthShort"),
    to: formatDate(end, i18n.locale, "monthShort"),
    year: String(to.year),
    fromFull: formatDate(start, i18n.locale, "monthYear"),
    toFull: formatDate(end, i18n.locale, "monthYear"),
  });
}
