// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import type { PlanPeriod } from "../../engine/counting/types.ts";
import { i18n, type Locale } from "../i18n/i18n.svelte.ts";
import { periodText } from "./period-text.ts";

/**
 * A plan's period as the toolbar writes it, in the UI language unless `locale` names another: "Jan – Dez 2027"
 * within one year, else both months with their years, "Jan. 2027 – Jan. 2028" (`plan.period`).
 */
export function planPeriodText(period: PlanPeriod, locale: Locale = i18n.locale): string {
  return periodText(period, { t: (key, args) => i18n.t(key, args, locale), locale });
}
