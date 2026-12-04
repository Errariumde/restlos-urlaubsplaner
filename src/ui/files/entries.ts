// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The sentences of the open dialog: each entry of an opened file's list, its subject, and each refusal
// (docs/dev/en/reference/file-format.md, "Reading"). The engine's report carries codes and values, never sentences.
import { dayFromYmd } from "../../engine/days.ts";
import type { ReportData, ReportSubject } from "../../engine/file/report.ts";
import { textFor } from "../../engine/file/text.ts";
import type { Translate } from "../calendar/label.ts";
import { formatDate, formatList, formatNumber } from "../i18n/format.ts";
import { textLanguage, type Locale } from "../i18n/locale.ts";
import type { ListedEntry } from "../worker/protocol.ts";
import type { PageRefusal } from "./opening.ts";

interface I18n {
  readonly t: Translate;
  readonly locale: Locale;
}

/** A string value of `data`, or "" when it is absent or not a string; an unknown value falls to a select's `other`. */
function word(data: ReportData | undefined, key: string): string {
  const value = data?.[key];
  return typeof value === "string" ? value : "";
}

/** The choices of `data.oneOf`, each a key of the file, written in quotes as in the file; undefined without them. */
function choices(data: ReportData | undefined, locale: Locale): string | undefined {
  const oneOf = data?.oneOf;
  if (!Array.isArray(oneOf) || oneOf.length === 0) return undefined;
  return formatList(oneOf.map((key) => JSON.stringify(key)), locale);
}

/** The arguments of a sentence that may name the choices of a value. */
function choiceArgs(data: ReportData | undefined, locale: Locale): Record<string, string> {
  const list = choices(data, locale);
  return list === undefined ? { hasChoice: "no", choices: "" } : { hasChoice: "yes", choices: list };
}

/** The sentence of one list entry: a report entry, a check hint or the note that the check was skipped. */
export function entrySentence(entry: ListedEntry, i18n: I18n): string {
  const { t, locale } = i18n;
  const data = "data" in entry ? entry.data : undefined;
  switch (entry.code) {
    case "missingValue":
      return t("open.entry.missingValue", choiceArgs(data, locale));
    case "invalidValue":
      return t("open.entry.invalidValue", choiceArgs(data, locale));
    case "duplicateDate":
      return t("open.entry.duplicateDate");
    case "duplicateId":
      return t("open.entry.duplicateId");
    case "textTooLong": {
      const limit = data?.limit;
      return t("open.entry.textTooLong", { limit: formatNumber(typeof limit === "number" ? limit : 0, locale) });
    }
    case "sourceTooLarge":
      return t("open.entry.sourceTooLarge", { limit: word(data, "limit") });
    case "templateTooLarge":
      return t("open.entry.templateTooLarge");
    case "unknownReference":
      return t("open.entry.unknownReference", { reference: word(data, "reference") });
    case "unknownLocalRule":
      return t("open.entry.unknownLocalRule");
    case "personalSourceInRuleSet":
      return t("open.entry.personalSourceInRuleSet", { type: word(data, "type") });
    case "unknownField":
      return t("open.entry.unknownField");
    case "invalidMinUnit":
      return t("open.entry.invalidMinUnit");
    case "partSuggested":
      return t("open.entry.partSuggested", { part: word(data, "part") });
    case "imageDropped":
      return t("open.entry.imageDropped", { reason: word(data, "reason"), name: word(data, "name") });
    case "notMultipleOfMinUnit":
      return t("open.entry.notMultipleOfMinUnit");
    case "neverApplies":
      return t("open.entry.neverApplies");
    case "leapYearLength":
      return t("open.entry.leapYearLength");
    case "mixedRangeEnds":
      return t("open.entry.mixedRangeEnds");
    case "outsidePeriod":
      return t("open.entry.outsidePeriod");
    case "checkSkipped":
      return t("open.entry.checkSkipped");
  }
}

/**
 * What a list entry is about: the subject's name in the UI language with its id in parentheses, and its date, those
 * it has, in that order. Undefined without a subject or without any of them.
 */
export function subjectText(subject: ReportSubject | undefined, i18n: I18n): string | undefined {
  if (subject === undefined) return undefined;
  const names: string[] = [];
  const name = subject.name === undefined ? undefined : textFor(subject.name, textLanguage(i18n.locale));
  if (name !== undefined && subject.id !== undefined) names.push(i18n.t("open.subjectNamed", { name, id: subject.id }));
  else if (name !== undefined) names.push(name);
  else if (subject.id !== undefined) names.push(subject.id);
  if (subject.date !== undefined) {
    // A subject's date is a valid ISO date as written (YYYY-MM-DD), so its parts are numbers.
    const [year, month, day] = subject.date.split("-").map(Number);
    names.push(formatDate(dayFromYmd(year ?? 0, month ?? 1, day ?? 1), i18n.locale, "long"));
  }
  if (names.length === 0) return undefined;
  return i18n.t("open.subject", { names: formatList(names, i18n.locale) });
}

/** The sentence of a refusal: the reader's, or what the page found before or around it. */
export function refusalSentence(refusal: PageRefusal, t: Translate): string {
  const data = "data" in refusal ? refusal.data : undefined;
  switch (refusal.code) {
    case "notJson": {
      const line = data?.line;
      const column = data?.column;
      return typeof line === "number" && typeof column === "number"
        ? t("open.refused.notJson", { hasPosition: "yes", line, column })
        : t("open.refused.notJson", { hasPosition: "no", line: 0, column: 0 });
    }
    case "tooLarge":
      return t("open.refused.tooLarge");
    case "limitExceeded":
      return t("open.refused.limitExceeded", { limit: word(data, "limit") });
    case "unknownSchema":
      return t("open.refused.unknownSchema");
    case "newerSchema":
      return t("open.refused.newerSchema");
    case "unknownKind":
      return t("open.refused.unknownKind");
    case "settingsFile":
      return t("open.refused.settingsFile");
    case "kindMismatch":
      return t("open.refused.kindMismatch");
    case "invalidCore":
      return t("open.refused.invalidCore");
    case "notOneFile":
      return t("open.refused.notOneFile");
    case "unreadable":
      return t("open.refused.unreadable");
    case "failed":
      return t("open.refused.failed");
    case "damagedCopy":
      return t("restore.row.unreadable", { reason: "damaged" });
  }
}
