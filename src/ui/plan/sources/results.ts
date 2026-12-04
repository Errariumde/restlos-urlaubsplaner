// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// What an action of the Kalenderquellen dialog did (docs/dev/en/reference/screen-sizes.md, "Hint line"): the
// dialog states it in its live line, and after it closes the hint line shows the last one. Each text ends with the
// allowance left or how far it is exceeded, as the hint line's other results do (catalog key `status.text`).
import type { Locale } from "../../i18n/locale.ts";
import type { PlanState } from "../../worker/protocol.ts";
import type { Translate } from "../../calendar/label.ts";
import { statusText } from "../../calendar/status.ts";

export type SourceResult =
  | { readonly kind: "added"; readonly name: string; readonly uncovered?: number } // uncovered: days of a needed source still without time off
  | { readonly kind: "replaced" | "removed" | "shown" | "hidden"; readonly name: string }
  | { readonly kind: "renamed"; readonly old: string; readonly name: string }
  | { readonly kind: "moved"; readonly name: string; readonly place: number; readonly count: number }; // place and count from 1

/** The result in words, from the plan as it is now; ends with the allowance left. */
export function sourceResultText(result: SourceResult, state: PlanState, i18n: { t: Translate; locale: Locale }): string {
  return statusText({ kind: "source", result }, state, i18n);
}
