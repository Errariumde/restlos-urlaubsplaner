// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// What the hint line says after a change (docs/dev/en/reference/screen-sizes.md, "Hint line"): the changed day's
// leave, the number of changed days, an edit of the plan settings, a day's note, required work or exceptions, the result of a calendar source or template edit, or undo
// and redo with the step they moved over, an update from a rule set with the number of changes it took, then the
// allowance left or how far it is exceeded; why a key did nothing, also that a rule set on screen has no leave and why
// it can't be shown in a preview year; the name the plan or a rule set from it was saved or
// downloaded as; the revision a rule set on screen was saved as; that an update only recorded a rule set's revision; that a rule set picked for an update wasn't read
// while a file opened or a save ran; that a copy was restored; or that a recovery
// copy failed, after the status before; or that a day couldn't be taken out of time-off needs.
// The status is kept structured and turned into words from the current plan, so a language switch re-renders it and
// it stays true until the next preview or change replaces it.
import type { DayNumber } from "../../engine/days.ts";
import { textFor } from "../../engine/file/text.ts";
import type { Text } from "../../engine/file/types.ts";
import { formatDate, formatDays, formatList, pluralCount } from "../i18n/format.ts";
import { textLanguage, type Locale } from "../i18n/locale.ts";
import type { SourceResult } from "../plan/sources/results.ts";
import type { EditFailure } from "../../engine/file/edit.ts";
import type { PlanState, StepLabel } from "../worker/protocol.ts";
import { dayLeave } from "./day-leave.ts";
import { amountText } from "./detail.ts";
import { leaveText, type Translate } from "./label.ts";

/** What the Vorlagen page's last action did to the template `name`: loaded, replaced by a file, removed, or images added. */
export interface TemplateResult {
  readonly kind: "loaded" | "replaced" | "removed" | "images";
  readonly name: string;
}

export type Status =
  | { readonly kind: "noHalfDays" } // H in a plan whose smallest leave unit has no half days
  | { readonly kind: "ruleSetNoLeave" } // H, a range key or a range gesture on a rule set, which has no leave
  /** The rule set on screen can't be shown in the preview year `year`; it stays in the year before. */
  | { readonly kind: "previewYearRefused"; readonly year: number; readonly reason: EditFailure }
  | { readonly kind: "day"; readonly day: DayNumber } // one day changed
  | { readonly kind: "days"; readonly count: number } // several days changed
  /**
   * An edit of the plan's terms, sources, a day's note or its required work, or a day taken out of time-off needs or
   * put back; `problems`, the plan's problems after a change of required work that added problems; `listed`, a note,
   * a change or an exception removed from the list of notes and days changed by hand; `withYear`, the date with its
   * year, as that list's remove button named it.
   */
  | {
      readonly kind: "edited";
      readonly step: StepLabel;
      readonly problems?: number | undefined;
      readonly listed?: boolean | undefined;
      readonly withYear?: boolean | undefined;
    }
  /**
   * A day wasn't taken out of time-off needs: `except`, an entry of the source `name` that covers the day already has
   * its 400 exceptions; `fileBytes`, the file would get too large; any other reason, a plain refusal.
   */
  | { readonly kind: "exceptRefused"; readonly reason: EditFailure; readonly name?: Text | undefined }
  | { readonly kind: "undo"; readonly step?: StepLabel | undefined } // `step`: the step undone, as the worker labels it
  | { readonly kind: "redo"; readonly step?: StepLabel | undefined }
  | { readonly kind: "source"; readonly result: SourceResult } // the last result the Kalenderquellen dialog stated
  | { readonly kind: "template"; readonly result: TemplateResult } // the last result the Vorlagen page stated
  | { readonly kind: "saved"; readonly name: string; readonly downloaded: boolean } // the plan was saved as this file
  | { readonly kind: "ruleSetSaved"; readonly name: string; readonly downloaded: boolean } // a rule set from the plan was saved as this file
  /** The rule set on screen was saved as `revision`, written through its handle or the save picker, or downloaded as `name`. */
  | { readonly kind: "revisionSaved"; readonly revision: number; readonly name: string; readonly downloaded: boolean }
  | { readonly kind: "rulesUpdated"; readonly count: number } // an update from a rule set took `count` chosen rows
  /** An update from a rule set changed no rules and only recorded the rule set `name` at `revision`. */
  | { readonly kind: "ruleSetRecorded"; readonly name: string; readonly revision: number }
  /** A rule set picked for an update wasn't read: a file opened or a save ran. */
  | { readonly kind: "ruleSetBusy" }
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
  if (status.kind === "ruleSetNoLeave") return t("hint.ruleSetNoLeave");
  if (status.kind === "previewYearRefused") return t("hint.previewYearRefused", { reason: status.reason, year: String(status.year) });
  if (status.kind === "saved") return status.downloaded ? t("status.downloaded", { name: status.name }) : t("status.saved", { name: status.name });
  if (status.kind === "ruleSetSaved") return status.downloaded ? t("status.ruleSetDownloaded", { name: status.name }) : t("status.ruleSetSaved", { name: status.name });
  if (status.kind === "revisionSaved") {
    const revision = String(status.revision);
    return status.downloaded ? t("status.revisionDownloaded", { revision, name: status.name }) : t("status.revisionSaved", { revision });
  }
  if (status.kind === "ruleSetBusy") return t("updateRules.busy");
  if (status.kind === "exceptRefused") {
    const reason = status.reason === "except" && status.name !== undefined ? "except" : status.reason === "fileBytes" ? "fileBytes" : "other";
    return t("needException.refused", { reason, name: status.name === undefined ? "" : textFor(status.name, textLanguage(locale)) });
  }
  if (status.kind === "ruleSetRecorded") return t("status.ruleSetRecorded", { name: status.name, revision: String(status.revision) });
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
  const byHand = step?.kind === "note" || step?.kind === "override" ? step : undefined;
  // A step of one day: a note, a required work, or a day taken out of time-off needs or put back.
  const stepDay = byHand?.day ?? (step?.kind === "needException" || step?.kind === "needExceptionRemove" ? step.day : undefined);
  const names = step?.kind === "needException" ? step.names : [];
  // A note or an exception changes no counting, so its result says nothing of the days left.
  const uncounted = step?.kind === "note" || step?.kind === "needException" || step?.kind === "needExceptionRemove";
  const valueDay = byHand?.kind === "override" && first !== undefined ? result.days[byHand.day - first] : undefined;
  // A rule set has no allowance: its texts end without the days left.
  const ruleSet = state.meta.kind === "ruleSet";
  const withYear = status.kind === "edited" && status.withYear === true;
  const date =
    status.kind === "day" ? unbroken(formatDate(status.day, locale, "dayMonth")) : stepDay !== undefined ? unbroken(formatDate(stepDay, locale, withYear ? "short" : "dayMonth")) : "";
  const text = t("status.text", {
    kind: status.kind,
    // The step's kind; the catalog names the plan settings, the rule set settings and the source steps, and says only "undone" or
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
    // The changed day, or the day of a note's, a required work's or an exception's step.
    date,
    // A short month that ends with a stop of its own ("11. Nov.") takes the place of the stop of a text that ends with
    // the date, so that no text shows two stops in a row.
    dateStop: date.endsWith(".") ? "yes" : "no",
    removed: byHand?.removed === true ? "yes" : "no",
    listed: status.kind === "edited" && status.listed === true ? "yes" : "no",
    // The time-off needs a day was taken out of, each quoted, as a list in the UI language.
    sources: formatList(
      names.map((name) => t("needException.source", { name: textFor(name, textLanguage(locale)) })),
      locale,
    ),
    // The required work a change by hand set, as the day has it now; none reads "frei" ("off"), as in the day detail.
    value: valueDay === undefined ? "" : valueDay.required.value === 0 ? t("detail.off") : amountText(valueDay.required.value, i18n),
    zero: valueDay?.required.value === 0 ? "yes" : "no",
    problems: status.kind === "edited" ? (status.problems ?? 0) : 0,
    // A day the result doesn't cover lies far outside the plan period, where the only change is removing leave.
    leave: day === undefined ? t("day.leave.none") : leaveText(dayLeave(day), i18n),
    count: status.kind === "days" || status.kind === "rulesUpdated" ? status.count : 0,
    over: ruleSet || (status.kind === "edited" && uncounted) ? "none" : remaining < 0 ? "yes" : "no",
    amount: formatDays(Math.abs(remaining), locale),
    amountCount: pluralCount(remaining),
  });
  return ruleSet || status.kind === "edited" ? text.trimEnd() : text;
}

/**
 * Whether the hint line's live region announces the status. A source or template edit's result and a removal from
 * the list of notes and days changed by hand show beside it: the live line of the Kalenderquellen dialog, the
 * Vorlagen page or the list announced it already.
 */
export function announces(status: Status): boolean {
  if (status.kind === "edited") return status.listed !== true;
  return status.kind !== "source" && status.kind !== "template";
}

/**
 * The text for a live region that announces the `count`-th status: every second one ends in a no-break space, so
 * the same words twice are still a change of the region's text, which screen readers announce again.
 */
export function announced(text: string, count: number): string {
  return count % 2 === 0 ? text : `${text}\u00a0`;
}
