// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromYmd } from "../../../src/engine/days.ts";
import { revisionText } from "../../../src/ui/files/revision-text.ts";
import type { RevisionNote } from "../../../src/ui/files/revisions.ts";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";

const catalogs: Record<"de" | "en", Catalog> = {
  de: JSON.parse(readFileSync("src/ui/i18n/de.json", "utf8")) as Catalog,
  en: JSON.parse(readFileSync("src/ui/i18n/en.json", "utf8")) as Catalog,
};

/** The note's text. */
function text(note: RevisionNote, locale: "de" | "en"): string {
  const t = (key: string, args?: Record<string, string | number>): string => String(new IntlMessageFormat(catalogs[locale][key] ?? key, locale).format(args));
  return revisionText(note, t, locale);
}

const date = dayFromYmd(2026, 11, 3);
const VERBS = [
  ["saved", "gespeichert", "saved"],
  ["downloaded", "heruntergeladen", "downloaded"],
  ["opened", "geöffnet", "opened"],
] as const;

describe.each(VERBS)("revisionText, %s", (how, german, english) => {
  it("older", () => {
    const note: RevisionNote = { kind: "older", own: 2, newest: 1234, date, how };
    expect(text(note, "de")).toBe(
      `In dieser Datei steht Revision 2. Am Dienstag, 3. November 2026 wurde auf diesem Gerät schon Revision 1.234 dieses Plans ${german}. Suchst du diese, öffne ihre Datei. Willst du beide behalten, nimm „Speichern unter“.`,
    );
    expect(text(note, "en")).toBe(
      `This file holds revision 2. On Tuesday, 3 November 2026, revision 1,234 of this plan was already ${english} on this device. If you want that one, open its file. To keep both, use “Save as”.`,
    );
  });

  it("other", () => {
    const note: RevisionNote = { kind: "other", own: 1234, date, how };
    expect(text(note, "de")).toBe(
      `Diese Datei ist eine andere Fassung von Revision 1.234 als die, die am Dienstag, 3. November 2026 auf diesem Gerät ${german} wurde. Vergleiche beide, bevor du speicherst. Willst du beide behalten, nimm „Speichern unter“.`,
    );
    expect(text(note, "en")).toBe(
      `This file is a different version of revision 1,234 than the one ${english} on this device on Tuesday, 3 November 2026. Compare both before you save. To keep both, use “Save as”.`,
    );
  });

  it("clash", () => {
    const note: RevisionNote = { kind: "clash", own: 3, newest: 1234, date, how };
    expect(text(note, "de")).toBe(
      `Du hast Revision 3 gespeichert. Am Dienstag, 3. November 2026 wurde auf diesem Gerät aber schon Revision 1.234 dieses Plans mit anderem Inhalt ${german}, zum Beispiel in einem anderen Tab. Willst du beide behalten, nimm in einem der Tabs „Speichern unter“.`,
    );
    expect(text(note, "en")).toBe(
      `You saved revision 3. But on Tuesday, 3 November 2026, revision 1,234 of this plan with different content was already ${english} on this device, for example in another tab. To keep both, use “Save as” in one of the tabs.`,
    );
  });

  it("restored", () => {
    const older: RevisionNote = { kind: "restoredOlder", own: 2, newest: 1234, date, how };
    expect(text(older, "de")).toBe(
      `Der wiederhergestellte Plan baut auf Revision 2 auf. Am Dienstag, 3. November 2026 wurde auf diesem Gerät schon Revision 1.234 dieses Plans ${german}. Vergleiche beide, bevor du speicherst. Willst du beide behalten, nimm „Speichern unter“.`,
    );
    expect(text(older, "en")).toBe(
      `The restored plan is based on revision 2. On Tuesday, 3 November 2026, revision 1,234 of this plan was already ${english} on this device. Compare both before you save. To keep both, use “Save as”.`,
    );
    const other: RevisionNote = { kind: "restoredOther", own: 1234, date, how };
    expect(text(other, "de")).toBe(
      `Der wiederhergestellte Plan baut auf einer anderen Fassung von Revision 1.234 auf als der, die am Dienstag, 3. November 2026 auf diesem Gerät ${german} wurde. Vergleiche beide, bevor du speicherst. Willst du beide behalten, nimm „Speichern unter“.`,
    );
    expect(text(other, "en")).toBe(
      `The restored plan is based on a different version of revision 1,234 than the one ${english} on this device on Tuesday, 3 November 2026. Compare both before you save. To keep both, use “Save as”.`,
    );
  });
});

it("lets the date wrap at its spaces", () => {
  const t = (_key: string, args?: Record<string, string | number>): string => String(args?.date);
  expect(revisionText({ kind: "other", own: 1, date, how: "saved" }, t, "de")).toBe("Dienstag, 3. November 2026");
  expect(revisionText({ kind: "other", own: 1, date, how: "saved" }, t, "en")).toBe("Tuesday, 3 November 2026");
});
