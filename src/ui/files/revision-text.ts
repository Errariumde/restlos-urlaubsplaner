// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The words of a revision note (docs/dev/en/reference/file-operations.md, "Revision notes").
import type { Translate } from "../calendar/label.ts";
import { formatDate, formatNumber } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";
import type { RevisionNote } from "./revisions.ts";

export function revisionText(note: RevisionNote, t: Translate, locale: Locale): string {
  const date = formatDate(note.date, locale, "long");
  const own = formatNumber(note.own, locale);
  const { how } = note;
  if (!("newest" in note)) {
    return note.kind === "other" ? t("revision.other", { own, date, how }) : t("revision.restored", { kind: "other", own, newest: "", date, how });
  }
  const args = { own, newest: formatNumber(note.newest, locale), date, how };
  if (note.kind === "restoredOlder") return t("revision.restored", { kind: "older", ...args });
  return note.kind === "older" ? t("revision.older", args) : t("revision.clash", args);
}
