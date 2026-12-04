// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// What the hint line says after a change (docs/dev/en/reference/screen-sizes.md, "Hint line"): the changed day's
// leave, the number of changed days, an edit of the plan settings, the result of a calendar source or template edit, or undo
// and redo with the step they moved over, then the allowance left or how far it is exceeded; why a key did
// nothing; the name the plan was saved or downloaded as; that a copy was restored; or that a recovery copy failed,
// after the status before.
// The status is kept structured and turned into words from the current plan, so a language switch re-renders it and
// it stays true until the next preview or change replaces it.
import type { DayNumber } from "../../engine/days.ts";
import { textFor } from "../../engine/file/text.ts";
import { formatDate, formatDays, pluralCount } from "../i18n/format.ts";
import { textLanguage, type Locale } from "../i18n/locale.ts";
import type { SourceResult } from "../plan/sources/results.ts";
import type { PlanState, StepLabel } from "../worker/protocol.ts";
import { dayLeave } from "./day-leave.ts";
import { leaveText, type Translate } from "./label.ts";

/** What the Vorlagen page's last action did to the template `name`: loaded, replaced by a file, removed, or images added. */
export interface TemplateResult {
  readonly kind: "loaded" | "replaced" | "removed" | "images";
  readonly name: string;
}

export type Status =
  | { readonly kind: "noHalfDays" } // H in a plan whose smallest leave unit has no half days
  | { readonly kind: "day"; readonly day: DayNumber } // one day changed
  | { readonly kind: "days"; readonly count: number } // several days changed
  | { readonly kind: "edited"; readonly step: StepLabel } // an edit of the plan's terms or sources
  | { readonly kind: "undo"; readonly step?: StepLabel | undefined } // `step`: the step undone, as the worker labels it
  | { readonly kind: "redo"; readonly step?: StepLabel | undefined }
  | { readonly kind: "source"; readonly result: SourceResult } // the last result the Kalenderquellen dialog stated
  | { readonly kind: "template"; readonly result: TemplateResult } // the last result the Vorlagen page stated
  | { readonly kind: "saved"; readonly name: string; readonly downloaded: boolean } // the plan was saved as this file
  /** A copy was restored; `name` is cleaned, "" without one. `copy`: with changes, a download, or without its broken parts. */
  | { readonly kind: "restored"; readonly copy: "changed" | "downloaded" | "parts"; readonly name: string }
  | { readonly kind: "copyFailed"; readonly before: Status | undefined }; // a recovery copy failed; `before` was announced until then

/** A date or an amount without a line break inside: Intl separates its parts with a normal space. */
const unbroken = (text: string): string => text.replaceAll(" ", " ");

/** A source result's case in `status.text`: an add that leaves days of a needed source without time off is "needed". */
const sourceKind = (result: SourceResult): string => (result.kind === "added" && (result.uncovered ?? 0) > 0 ? "needed" : result.kind);

/** The status in words, from the plan as it is now; "" without a plan. */
export function statusText(status: Status, state: PlanState | undefined, i18n: { t: Translate; locale: Locale }): string {
  const { t, locale } = i18n;
  if (status.kind === "noHalfDays") return t("hint.noHalfDays");
  if (status.kind === "saved") return status.downloaded ? t("status.downloaded", { name: status.name }) : t("status.saved", { name: status.name });
  if (status.kind === "restored") return t("status.restored", { kind: status.copy, name: status.name === "" ? t("restore.noName") : status.name });
  if (status.kind === "copyFailed") {
    const result = status.before === undefined ? "" : statusText(status.before, state, i18n);
    return t("status.copyFailed", { has: result === "" ? "no" : "yes", result });
  }
  if (state === undefined) return "";
  const { result } = state;
  const remaining = result.totals.remaining;
  const first = result.days[0]?.day;
  const day = status.kind === "day" && first !== undefined ? result.days[status.day - first] : undefined;
  const step = status.kind === "edited" || status.kind === "undo" || status.kind === "redo" ? status.step : undefined;
  const source = status.kind === "source" ? status.result : undefined;
  const template = status.kind === "template" ? status.result : undefined;
  return t("status.text", {
    kind: status.kind,
    // The step's kind; the catalog names the plan settings and the source steps, and says only "undone" or
    // "redone" for the others.
    action: step?.kind ?? "none",
    // A source or template edit's result; an add that leaves days of a needed source without time off counts them.
    result: source !== undefined ? sourceKind(source) : (template?.kind ?? "none"),
    // The source's or template's name: the step's in the UI language, or the result's.
    name: step !== undefined && "name" in step ? textFor(step.name, textLanguage(locale)) : (source?.name ?? template?.name ?? ""),
    old: source?.kind === "renamed" ? source.old : "",
    uncovered: source?.kind === "added" ? (source.uncovered ?? 0) : 0,
    place: source?.kind === "moved" ? source.place : 0,
    places: source?.kind === "moved" ? source.count : 0,
    date: status.kind === "day" ? unbroken(formatDate(status.day, locale, "dayMonth")) : "",
    // A day the result doesn't cover lies far outside the plan period, where the only change is removing leave.
    leave: day === undefined ? t("day.leave.none") : leaveText(dayLeave(day), i18n),
    count: status.kind === "days" ? status.count : 0,
    over: remaining < 0 ? "yes" : "no",
    amount: formatDays(Math.abs(remaining), locale),
    amountCount: pluralCount(remaining),
  });
}

/**
 * Whether the hint line's live region announces the status. A source or template edit's result shows beside it:
 * the live line of the Kalenderquellen dialog or the Vorlagen page announced it already.
 */
export function announces(status: Status): boolean {
  return status.kind !== "source" && status.kind !== "template";
}

/**
 * The text for a live region that announces the `count`-th status: every second one ends in a no-break space, so
 * the same words twice are still a change of the region's text, which screen readers announce again.
 */
export function announced(text: string, count: number): string {
  return count % 2 === 0 ? text : `${text}\u00a0`;
}
