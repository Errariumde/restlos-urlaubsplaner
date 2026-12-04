// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The settings and their values in words (docs/dev/en/reference/settings.md, "Import page").
import type { Translate } from "../calendar/label.ts";
import { halfMinutes } from "../half-days/half-times.ts";
import { formatClock } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";
import type { Settings } from "../state/settings.svelte.ts";

/** A setting's name: the label of its control. */
export function settingName(field: keyof Settings, t: Translate): string {
  switch (field) {
    case "language":
      return t("toolbar.language");
    case "mode":
      return t("toolbar.mode");
    case "scheme":
      return t("settings.scheme");
    case "view":
      return t("toolbar.view");
    case "weeks":
      return t("toolbar.weeks");
    case "align":
      return t("toolbar.align");
    case "shortcuts":
      return t("settings.shortcuts");
    case "recovery":
      return t("settings.recoveryCopies");
    case "halves":
      return t("sources.ics.halves");
  }
}

/** The value of `field` in `values`; `language` is the language's value, also when `values` has none. */
export function settingValue(field: keyof Settings, values: Settings, language: "de" | "en", t: Translate, locale: Locale): string {
  switch (field) {
    case "language":
      return t("settings.import.language", { language });
    case "mode":
      return { light: t("toolbar.mode.light"), dark: t("toolbar.mode.dark"), auto: t("toolbar.mode.auto") }[values.mode];
    case "scheme":
      return { standard: t("settings.scheme.standard"), contrast: t("settings.scheme.contrast"), cvd: t("settings.scheme.cvd") }[values.scheme];
    case "view":
      return { tiles: t("toolbar.view.tiles"), columns: t("toolbar.view.columns") }[values.view];
    case "weeks":
    case "align":
    case "shortcuts":
    case "recovery":
      return t("settings.import.switch", { on: values[field] ? "yes" : "no" });
    case "halves": {
      const at = halfMinutes(values.halves);
      return t("settings.halvesValue", {
        morningFrom: formatClock(at.morningFrom, locale),
        morningTo: formatClock(at.morningTo, locale),
        afternoonFrom: formatClock(at.afternoonFrom, locale),
        afternoonTo: formatClock(at.afternoonTo, locale),
      });
    }
  }
}
