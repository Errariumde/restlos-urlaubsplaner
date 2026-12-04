// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The words for the time of a recovery copy.
import { dayFromYmd } from "../../engine/days.ts";
import type { Translate } from "../calendar/label.ts";
import { formatDate, formatTime } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";

/** The day and the time of a moment on this device, or that it isn't known. */
export function whenText(time: number | undefined, t: Translate, locale: Locale): string {
  if (time === undefined) return t("restore.when", { known: "no", date: "", time: "" });
  const at = new Date(time);
  const day = dayFromYmd(at.getFullYear(), at.getMonth() + 1, at.getDate());
  return t("restore.when", { known: "yes", date: formatDate(day, locale, "longNoWeekday"), time: formatTime(time, locale) });
}
