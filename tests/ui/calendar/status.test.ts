// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromYmd } from "../../../src/engine/days.ts";
import { announced, announces, statusText } from "../../../src/ui/calendar/status.ts";
import type { Catalog, Locale } from "../../../src/ui/i18n/locale.ts";
import type { PlanState } from "../../../src/ui/worker/protocol.ts";
import { Session } from "../../../src/ui/worker/session.ts";
import { openPlan } from "../../fixtures/open-plan.ts";

const catalogs: Record<"de" | "en", Catalog> = {
  de: JSON.parse(readFileSync("src/ui/i18n/de.json", "utf8")) as Catalog,
  en: JSON.parse(readFileSync("src/ui/i18n/en.json", "utf8")) as Catalog,
};

function i18n(locale: "de" | "en"): { t: (key: string, args?: Record<string, string | number>) => string; locale: Locale } {
  return {
    locale,
    t: (key, args) => {
      const message = catalogs[locale][key];
      return message === undefined ? key : String(new IntlMessageFormat(message, locale).format(args));
    },
  };
}

const example = readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8");
const friday = dayFromYmd(2027, 1, 15);

describe("statusText", () => {
  const session = new Session();
  const opened = openPlan(session, example, true);
  const planned = session.apply([{ day: friday, take: 480 }]);

  it("says what one changed day has now, and what is left", () => {
    expect(statusText({ kind: "day", day: friday }, planned, i18n("de"))).toBe("15. Jan.: ganzer Tag Urlaub. 7 Tage übrig.");
    expect(statusText({ kind: "day", day: friday }, planned, i18n("en"))).toBe("15 Jan: leave full. 7 days left.");
    expect(statusText({ kind: "day", day: friday }, opened, i18n("de"))).toBe("15. Jan.: kein Urlaub. 8 Tage übrig.");
  });

  it("says no leave on a removed day that the result doesn't cover, far outside the plan period", () => {
    // Leave on 3 January 2029, more than a year after the period, is a problem with a remove button; removing it
    // is reported for that day.
    const far = dayFromYmd(2029, 1, 3);
    const outside = new Session();
    outside.open(example, true);
    outside.apply([{ day: far, take: 480 }]);
    const removed = outside.apply([{ day: far, take: 0 }]);
    expect(statusText({ kind: "day", day: far }, removed, i18n("de"))).toBe("3. Jan.: kein Urlaub. 8 Tage übrig.");
    expect(statusText({ kind: "day", day: far }, removed, i18n("en"))).toBe("3 Jan: no leave. 8 days left.");
  });

  it("says that the recovery copy failed after the status before", () => {
    const failed = { de: "Die Wiederherstellungskopie konnte nicht geschrieben werden. Speichere den Plan als Datei.", en: "The recovery copy couldn't be written. Save the plan as a file." };
    for (const locale of ["de", "en"] as const) {
      const before = { kind: "day", day: friday } as const;
      const status = { kind: "copyFailed", before } as const;
      expect(statusText(status, planned, i18n(locale))).toBe(`${statusText(before, planned, i18n(locale))} ${failed[locale]}`);
      expect(statusText({ kind: "copyFailed", before: undefined }, planned, i18n(locale))).toBe(failed[locale]);
      expect(announces(status)).toBe(true);
    }
  });

  it("names the restored plan, and says what its file or its copy holds", () => {
    const say = (copy: "changed" | "downloaded" | "parts", locale: "de" | "en", name = "Plan"): string => statusText({ kind: "restored", copy, name }, undefined, i18n(locale));
    expect(say("changed", "de")).toBe("„Plan“ wiederhergestellt. Noch nicht als Datei gespeichert.");
    expect(say("changed", "en")).toBe("“Plan” restored. Not saved to a file yet.");
    expect(say("downloaded", "de")).toBe("„Plan“ wiederhergestellt. Fehlt dir die heruntergeladene Datei, speichere den Plan noch einmal.");
    expect(say("downloaded", "en")).toBe("“Plan” restored. If you don't have the downloaded file, save the plan again.");
    expect(say("parts", "de")).toBe("„Plan“ ohne die fehlerhaften Teile wiederhergestellt. Noch nicht als Datei gespeichert; die vollständige Kopie bleibt auf dem Startbildschirm.");
    expect(say("parts", "en")).toBe("“Plan” restored without the broken parts. Not saved to a file yet; the complete copy stays on the start screen.");
    expect(say("changed", "de", "")).toBe("„Kopie ohne Namen“ wiederhergestellt. Noch nicht als Datei gespeichert.");
    expect(announces({ kind: "restored", copy: "changed", name: "Plan" })).toBe(true);
  });

  it("names the file the plan was saved or downloaded as", () => {
    const name = "Plan.rev2.urlaub.json";
    expect(statusText({ kind: "saved", name, downloaded: false }, planned, i18n("de"))).toBe("Gespeichert als Plan.rev2.urlaub.json.");
    expect(statusText({ kind: "saved", name, downloaded: false }, planned, i18n("en"))).toBe("Saved as Plan.rev2.urlaub.json.");
    expect(statusText({ kind: "saved", name, downloaded: true }, planned, i18n("de"))).toBe("Heruntergeladen als Plan.rev2.urlaub.json.");
    expect(statusText({ kind: "saved", name, downloaded: true }, planned, i18n("en"))).toBe("Downloaded as Plan.rev2.urlaub.json.");
  });

  it("names the file a rule set was saved or downloaded as", () => {
    const name = "Beispiel GmbH.regeln.json";
    expect(statusText({ kind: "ruleSetSaved", name, downloaded: false }, planned, i18n("de"))).toBe("Regelwerk „Beispiel GmbH.regeln.json“ gespeichert.");
    expect(statusText({ kind: "ruleSetSaved", name, downloaded: false }, planned, i18n("en"))).toBe("Saved the rule set “Beispiel GmbH.regeln.json”.");
    expect(statusText({ kind: "ruleSetSaved", name, downloaded: true }, planned, i18n("de"))).toBe("Regelwerk als „Beispiel GmbH.regeln.json“ heruntergeladen.");
    expect(statusText({ kind: "ruleSetSaved", name, downloaded: true }, planned, i18n("en"))).toBe("Downloaded the rule set as “Beispiel GmbH.regeln.json”.");
  });

  it("says that a rule set has no leave, for H and the range keys", () => {
    expect(statusText({ kind: "ruleSetNoLeave" }, planned, i18n("de"))).toBe(
      "Ein Regelwerk hat keinen Urlaub. Wähle einen Tag, um zu sehen, wie viel an ihm zu arbeiten ist.",
    );
    expect(statusText({ kind: "ruleSetNoLeave" }, planned, i18n("en"))).toBe("A rule set has no leave. Choose a day to see how much work it has.");
  });

  it("says why a preview year was refused", () => {
    expect(statusText({ kind: "previewYearRefused", year: 2029, reason: "sourceDays" }, planned, i18n("de"))).toBe(
      "Im Jahr 2029 hätten die Kalenderquellen zu viele Tage. Wähle ein anderes Jahr.",
    );
    expect(statusText({ kind: "previewYearRefused", year: 2029, reason: "sourceDays" }, planned, i18n("en"))).toBe(
      "In 2029 the calendar sources would have too many days. Choose another year.",
    );
    expect(statusText({ kind: "previewYearRefused", year: 2029, reason: "range" }, planned, i18n("de"))).toBe("Das Jahr 2029 kann restlos nicht zeigen. Wähle ein anderes Jahr.");
    expect(statusText({ kind: "previewYearRefused", year: 2029, reason: "range" }, planned, i18n("en"))).toBe("restlos can’t show the year 2029. Choose another year.");
  });

  it("says the revision a rule set on screen was saved as, and the name of its download", () => {
    expect(statusText({ kind: "revisionSaved", revision: 4, name: "firma.regeln.json", downloaded: false }, planned, i18n("de"))).toBe("Als Revision 4 gespeichert.");
    expect(statusText({ kind: "revisionSaved", revision: 4, name: "firma.regeln.json", downloaded: false }, planned, i18n("en"))).toBe("Saved as revision 4.");
    expect(statusText({ kind: "revisionSaved", revision: 4, name: "firma.rev4.regeln.json", downloaded: true }, planned, i18n("de"))).toBe("Revision 4 heruntergeladen als firma.rev4.regeln.json.");
    expect(statusText({ kind: "revisionSaved", revision: 4, name: "firma.rev4.regeln.json", downloaded: true }, planned, i18n("en"))).toBe("Downloaded revision 4 as firma.rev4.regeln.json.");
  });

  it("counts the changes an update from a rule set took, and what is left", () => {
    expect(statusText({ kind: "rulesUpdated", count: 1 }, planned, i18n("de"))).toBe("Regeln aktualisiert: eine Änderung übernommen. 7 Tage übrig.");
    expect(statusText({ kind: "rulesUpdated", count: 1 }, planned, i18n("en"))).toBe("Rules updated: one change applied. 7 days left.");
    expect(statusText({ kind: "rulesUpdated", count: 3 }, planned, i18n("de"))).toBe("Regeln aktualisiert: 3 Änderungen übernommen. 7 Tage übrig.");
    expect(statusText({ kind: "rulesUpdated", count: 3 }, planned, i18n("en"))).toBe("Rules updated: 3 changes applied. 7 days left.");
  });

  it("says that an update only recorded the rule set's revision", () => {
    const status = { kind: "ruleSetRecorded", name: "Beispiel GmbH", revision: 4 } as const;
    expect(statusText(status, planned, i18n("de"))).toBe("Revision 4 von „Beispiel GmbH“ vermerkt, keine Regeln geändert.");
    expect(statusText(status, planned, i18n("en"))).toBe("Recorded revision 4 of “Beispiel GmbH”, no rules changed.");
    expect(statusText({ ...status, revision: 1234 }, planned, i18n("de"))).toBe("Revision 1234 von „Beispiel GmbH“ vermerkt, keine Regeln geändert.");
  });

  it("says that a rule set picked while a file opened or a save ran wasn't read", () => {
    expect(statusText({ kind: "ruleSetBusy" }, planned, i18n("de"))).toBe(
      "Das Regelwerk wurde nicht gelesen, weil gerade eine Datei gespeichert oder geöffnet wird. Wähle es danach noch einmal.",
    );
    expect(statusText({ kind: "ruleSetBusy" }, planned, i18n("en"))).toBe("The rule set wasn't read because a file is being saved or opened. Choose it again afterwards.");
  });

  it("names an update from a rule set that an undo or a redo moved over", () => {
    const step = { kind: "ruleSetUpdate", name: { de: "Beispiel GmbH", en: "Example Ltd" } } as const;
    expect(statusText({ kind: "undo", step }, opened, i18n("de"))).toBe("Rückgängig: Regeln aktualisiert. 8 Tage übrig.");
    expect(statusText({ kind: "undo", step }, opened, i18n("en"))).toBe("Undone: rules updated. 8 days left.");
    expect(statusText({ kind: "redo", step }, planned, i18n("de"))).toBe("Wiederholt: Regeln aktualisiert. 7 Tage übrig.");
    expect(statusText({ kind: "redo", step }, planned, i18n("en"))).toBe("Redone: rules updated. 7 days left.");
  });

  it("counts several changed days", () => {
    expect(statusText({ kind: "days", count: 5 }, planned, i18n("de"))).toBe("5 Tage geändert. 7 Tage übrig.");
    expect(statusText({ kind: "days", count: 5 }, planned, i18n("en"))).toBe("5 days changed. 7 days left.");
  });

  it("names undo and redo", () => {
    expect(statusText({ kind: "undo" }, opened, i18n("de"))).toBe("Rückgängig. 8 Tage übrig.");
    expect(statusText({ kind: "redo" }, planned, i18n("en"))).toBe("Redone. 7 days left.");
  });

  it("names the plan settings after an edit, an undo and a redo of them", () => {
    const step = { kind: "settings" } as const;
    expect(statusText({ kind: "edited", step }, planned, i18n("de"))).toBe("Planeinstellungen geändert. 7 Tage übrig.");
    expect(statusText({ kind: "edited", step }, planned, i18n("en"))).toBe("Plan settings changed. 7 days left.");
    expect(statusText({ kind: "undo", step }, opened, i18n("de"))).toBe("Rückgängig: Planeinstellungen. 8 Tage übrig.");
    expect(statusText({ kind: "undo", step }, opened, i18n("en"))).toBe("Undone: plan settings. 8 days left.");
    expect(statusText({ kind: "redo", step }, planned, i18n("de"))).toBe("Wiederholt: Planeinstellungen. 7 Tage übrig.");
    expect(statusText({ kind: "redo", step }, planned, i18n("en"))).toBe("Redone: plan settings. 7 days left.");
  });

  it("names a rule set's settings after an edit, an undo and a redo of them, without days left", () => {
    const ruleSet = { ...opened, meta: { ...opened.meta, kind: "ruleSet", previewYear: 2027, allowance: 0 } } as const;
    const step = { kind: "ruleSetSettings" } as const;
    expect(statusText({ kind: "edited", step }, ruleSet, i18n("de"))).toBe("Regelwerkseinstellungen geändert.");
    expect(statusText({ kind: "edited", step }, ruleSet, i18n("en"))).toBe("Rule set settings changed.");
    expect(statusText({ kind: "undo", step }, ruleSet, i18n("de"))).toBe("Rückgängig: Regelwerkseinstellungen.");
    expect(statusText({ kind: "undo", step }, ruleSet, i18n("en"))).toBe("Undone: rule set settings.");
    expect(statusText({ kind: "redo", step }, ruleSet, i18n("de"))).toBe("Wiederholt: Regelwerkseinstellungen.");
    expect(statusText({ kind: "redo", step }, ruleSet, i18n("en"))).toBe("Redone: rule set settings.");
    expect(statusText({ kind: "undo", step: { kind: "sourceMove" } }, ruleSet, i18n("de"))).toBe("Rückgängig: Reihenfolge der Kalenderquellen.");
  });

  it("says that a day's note was saved or deleted, without days left: a note changes no counting", () => {
    const may3 = dayFromYmd(2027, 5, 3);
    const saved = { kind: "edited", step: { kind: "note", day: may3, removed: false } } as const;
    const deleted = { kind: "edited", step: { kind: "note", day: may3, removed: true } } as const;
    expect(statusText(saved, planned, i18n("de"))).toBe("Notiz am 3.\u00a0Mai gespeichert.");
    expect(statusText(deleted, planned, i18n("de"))).toBe("Notiz am 3.\u00a0Mai gelöscht.");
    expect(statusText(saved, planned, i18n("en"))).toBe("Note on 3\u00a0May saved.");
    expect(statusText(deleted, planned, i18n("en"))).toBe("Note on 3\u00a0May deleted.");
  });

  it("says what a day's required work was changed to, or that its change went, with the days left", () => {
    const may3 = dayFromYmd(2027, 5, 3);
    const changed = new Session();
    openPlan(changed, example, true);
    const half = changed.edit({ kind: "override", day: may3, required: 240, part: "end" }, { de: "", en: "" });
    const step = { kind: "override", day: may3, removed: false } as const;
    expect(statusText({ kind: "edited", step }, half, i18n("de"))).toBe("Soll am 3.\u00a0Mai auf ½\u00a0Tag geändert. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "edited", step }, half, i18n("en"))).toBe("Required work on 3\u00a0May changed to ½\u00a0day. 8\u00a0days left.");
    const removed = changed.edit({ kind: "override", day: may3, required: null }, { de: "", en: "" });
    const gone = { kind: "edited", step: { ...step, removed: true } } as const;
    expect(statusText(gone, removed, i18n("de"))).toBe("Änderung am 3.\u00a0Mai entfernt. 8\u00a0Tage übrig.");
    expect(statusText(gone, removed, i18n("en"))).toBe("Change on 3\u00a0May removed. 8\u00a0days left.");
  });

  it("counts the plan's problems after a change of required work that added problems", () => {
    const lowered = new Session();
    openPlan(lowered, example, true);
    lowered.apply([{ day: friday, take: 480 }]);
    const off = lowered.edit({ kind: "override", day: friday, required: 0 }, { de: "", en: "" });
    const count = off.result.problems.length;
    expect(count).toBeGreaterThan(0);
    const status = { kind: "edited", step: { kind: "override", day: friday, removed: false }, problems: count } as const;
    const de = count === 1 ? "1\u00a0Problem" : `${String(count)}\u00a0Probleme`;
    const en = count === 1 ? "1\u00a0problem" : `${String(count)}\u00a0problems`;
    expect(statusText(status, off, i18n("de"))).toBe(`Soll am 15.\u00a0Jan. geändert: frei. Der Plan hat jetzt ${de}. 8\u00a0Tage übrig.`);
    expect(statusText(status, off, i18n("en"))).toBe(`Required work on 15\u00a0Jan changed: off. The plan has ${en}. 8\u00a0days left.`);
  });

  it("names a day's note and its required work after an undo and a redo", () => {
    const may3 = dayFromYmd(2027, 5, 3);
    const note = { kind: "note", day: may3, removed: false } as const;
    const override = { kind: "override", day: may3, removed: true } as const;
    expect(statusText({ kind: "undo", step: note }, opened, i18n("de"))).toBe("Rückgängig: Notiz am 3.\u00a0Mai. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "undo", step: override }, opened, i18n("de"))).toBe("Rückgängig: Soll am 3.\u00a0Mai. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "redo", step: note }, opened, i18n("de"))).toBe("Wiederholt: Notiz am 3.\u00a0Mai. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "redo", step: override }, opened, i18n("de"))).toBe("Wiederholt: Soll am 3.\u00a0Mai. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "undo", step: note }, opened, i18n("en"))).toBe("Undone: note on 3\u00a0May. 8\u00a0days left.");
    expect(statusText({ kind: "redo", step: override }, opened, i18n("en"))).toBe("Redone: required work on 3\u00a0May. 8\u00a0days left.");
  });

  it("says that a note or a change was removed from the list", () => {
    const may3 = dayFromYmd(2027, 5, 3);
    const note = { kind: "edited", step: { kind: "note", day: may3, removed: true }, listed: true } as const;
    const override = { kind: "edited", step: { kind: "override", day: may3, removed: true }, listed: true } as const;
    expect(statusText(note, opened, i18n("de"))).toBe("Notiz am 3.\u00a0Mai entfernt.");
    expect(statusText(note, opened, i18n("en"))).toBe("Note on 3\u00a0May removed.");
    expect(statusText(override, opened, i18n("de"))).toBe("Änderung am 3.\u00a0Mai entfernt. 8\u00a0Tage übrig.");
    expect(statusText(override, opened, i18n("en"))).toBe("Change on 3\u00a0May removed. 8\u00a0days left.");
  });

  it("names the year in a removal's result where the list's remove button named it", () => {
    const old = dayFromYmd(2025, 1, 1);
    const note = { kind: "edited", step: { kind: "note", day: old, removed: true }, listed: true, withYear: true } as const;
    const exception = { kind: "edited", step: { kind: "needExceptionRemove", day: old, name: { de: "Kita", en: "Daycare" } }, listed: true, withYear: true } as const;
    expect(statusText(note, opened, i18n("de"))).toBe("Notiz am 1. Jan. 2025 entfernt.");
    expect(statusText(note, opened, i18n("en"))).toBe("Note on 1 Jan 2025 removed.");
    expect(statusText(exception, opened, i18n("de"))).toBe("Ausnahme am 1. Jan. 2025 in „Kita“ entfernt.");
    expect(statusText(exception, opened, i18n("en"))).toBe("Exception on 1 Jan 2025 removed from “Daycare”.");
  });

  it("says that time off is no longer needed on a day for the sources the dismissal changed, without days left", () => {
    const may3 = dayFromYmd(2027, 5, 3);
    const one = { kind: "edited", step: { kind: "needException", day: may3, names: [{ de: "Kita", en: "Daycare" }] } } as const;
    const two = { kind: "edited", step: { kind: "needException", day: may3, names: [{ de: "Kita", en: "Daycare" }, "Schule"] } } as const;
    expect(statusText(one, opened, i18n("de"))).toBe("Freizeit am 3.\u00a0Mai für „Kita“ nicht mehr nötig.");
    expect(statusText(two, opened, i18n("de"))).toBe("Freizeit am 3.\u00a0Mai für „Kita“ und „Schule“ nicht mehr nötig.");
    expect(statusText(one, opened, i18n("en"))).toBe("Time off on 3\u00a0May no longer needed for “Daycare”.");
    expect(statusText(two, opened, i18n("en"))).toBe("Time off on 3\u00a0May no longer needed for “Daycare” and “Schule”.");
  });

  it("says that an exception was removed, without days left", () => {
    const may3 = dayFromYmd(2027, 5, 3);
    const removed = { kind: "edited", step: { kind: "needExceptionRemove", day: may3, name: { de: "Kita", en: "Daycare" } } } as const;
    expect(statusText(removed, opened, i18n("de"))).toBe("Ausnahme am 3.\u00a0Mai in „Kita“ entfernt.");
    expect(statusText(removed, opened, i18n("en"))).toBe("Exception on 3\u00a0May removed from “Daycare”.");
  });

  it("names the exception steps after an undo and a redo", () => {
    const may3 = dayFromYmd(2027, 5, 3);
    const added = { kind: "needException", day: may3, names: ["Kita", "Schule"] } as const;
    const removed = { kind: "needExceptionRemove", day: may3, name: "Kita" } as const;
    expect(statusText({ kind: "undo", step: added }, opened, i18n("de"))).toBe("Rückgängig: Freizeit am 3.\u00a0Mai nicht mehr nötig. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "redo", step: added }, opened, i18n("de"))).toBe("Wiederholt: Freizeit am 3.\u00a0Mai nicht mehr nötig. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "undo", step: removed }, opened, i18n("de"))).toBe("Rückgängig: Entfernen der Ausnahme am 3.\u00a0Mai. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "redo", step: removed }, opened, i18n("de"))).toBe("Wiederholt: Entfernen der Ausnahme am 3.\u00a0Mai. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "undo", step: added }, opened, i18n("en"))).toBe("Undone: time off on 3\u00a0May no longer needed. 8\u00a0days left.");
    expect(statusText({ kind: "redo", step: added }, opened, i18n("en"))).toBe("Redone: time off on 3\u00a0May no longer needed. 8\u00a0days left.");
    expect(statusText({ kind: "undo", step: removed }, opened, i18n("en"))).toBe("Undone: removing the exception on 3\u00a0May. 8\u00a0days left.");
    expect(statusText({ kind: "redo", step: removed }, opened, i18n("en"))).toBe("Redone: removing the exception on 3\u00a0May. 8\u00a0days left.");
  });

  it("ends an undo or redo text with one stop after a short month that has its own", () => {
    const nov11 = dayFromYmd(2027, 11, 11);
    const note = { kind: "note", day: nov11, removed: false } as const;
    const override = { kind: "override", day: nov11, removed: true } as const;
    const added = { kind: "needException", day: nov11, names: ["Kita"] } as const;
    const removed = { kind: "needExceptionRemove", day: nov11, name: "Kita" } as const;
    expect(statusText({ kind: "undo", step: note }, opened, i18n("de"))).toBe("Rückgängig: Notiz am 11.\u00a0Nov. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "redo", step: override }, opened, i18n("de"))).toBe("Wiederholt: Soll am 11.\u00a0Nov. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "undo", step: removed }, opened, i18n("de"))).toBe("Rückgängig: Entfernen der Ausnahme am 11.\u00a0Nov. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "redo", step: added }, opened, i18n("de"))).toBe("Wiederholt: Freizeit am 11.\u00a0Nov. nicht mehr nötig. 8\u00a0Tage übrig.");
    expect(statusText({ kind: "undo", step: note }, opened, i18n("en"))).toBe("Undone: note on 11\u00a0Nov. 8\u00a0days left.");
    expect(statusText({ kind: "redo", step: removed }, opened, i18n("en"))).toBe("Redone: removing the exception on 11\u00a0Nov. 8\u00a0days left.");
  });

  it("says that a source's entry is full of exceptions and where to remove one", () => {
    const refused = { kind: "exceptRefused", reason: "except", name: { de: "Kita", en: "Daycare" } } as const;
    const de = "Der Eintrag von „Kita“, der diesen Tag betrifft, hat schon 400 Ausnahmen. Entferne eine Ausnahme dieses Eintrags in „Notizen und von Hand geänderte Tage“.";
    expect(statusText(refused, opened, i18n("de"))).toBe(de);
    expect(statusText(refused, opened, i18n("en"))).toBe(
      "The entry of “Daycare” that covers this day already has 400 exceptions. Remove one of this entry's exceptions in “Notes and days changed by hand”.",
    );
    expect(statusText(refused, undefined, i18n("de"))).toBe(de);
  });

  it("says why a day wasn't taken out of time-off needs for any other reason", () => {
    const tooLarge = { kind: "exceptRefused", reason: "fileBytes" } as const;
    expect(statusText(tooLarge, opened, i18n("de"))).toBe("Mit dieser Ausnahme würde die Datei zu groß. Kürze oder lösche zuerst Notizen.");
    expect(statusText(tooLarge, opened, i18n("en"))).toBe("With this exception the file would get too large. Shorten or delete notes first.");
    const unknown = { kind: "exceptRefused", reason: "unknownSource" } as const;
    expect(statusText(unknown, opened, i18n("de"))).toBe("Das ließ sich nicht eintragen. Lade die Seite neu und versuche es noch einmal.");
    expect(statusText(unknown, opened, i18n("en"))).toBe("This couldn't be saved. Reload the page and try again.");
    // A full entry without a source to name reads as a plain refusal.
    expect(statusText({ kind: "exceptRefused", reason: "except" }, opened, i18n("en"))).toBe("This couldn't be saved. Reload the page and try again.");
  });

  it("keeps the plain undo and redo texts for a leave step", () => {
    expect(statusText({ kind: "undo", step: { kind: "leave" } }, opened, i18n("de"))).toBe("Rückgängig. 8 Tage übrig.");
    expect(statusText({ kind: "redo", step: { kind: "leave" } }, planned, i18n("en"))).toBe("Redone. 7 days left.");
  });

  it("names each source step an undo or a redo moved over, with the name in the UI language", () => {
    const name = { de: "Projektphase", en: "Project phase" };
    const cases = [
      ["sourceAdd", "Hinzufügen von „Projektphase“", "adding “Project phase”"],
      ["sourceRemove", "Entfernen von „Projektphase“", "removing “Project phase”"],
      ["sourceRename", "Umbenennen von „Projektphase“", "renaming “Project phase”"],
      ["sourceColor", "Farbe von „Projektphase“", "color of “Project phase”"],
      ["sourceVisible", "Anzeige von „Projektphase“", "showing “Project phase”"],
      ["sourceReplace", "Ersetzen von „Projektphase“", "replacing “Project phase”"],
    ] as const;
    for (const [kind, de, en] of cases) {
      const step = { kind, name };
      expect(statusText({ kind: "undo", step }, opened, i18n("de"))).toBe(`Rückgängig: ${de}. 8\u00a0Tage übrig.`);
      expect(statusText({ kind: "undo", step }, opened, i18n("en"))).toBe(`Undone: ${en}. 8\u00a0days left.`);
      expect(statusText({ kind: "redo", step }, planned, i18n("de"))).toBe(`Wiederholt: ${de}. 7\u00a0Tage übrig.`);
      expect(statusText({ kind: "redo", step }, planned, i18n("en"))).toBe(`Redone: ${en}. 7\u00a0days left.`);
    }
    const move = { kind: "sourceMove" } as const;
    expect(statusText({ kind: "undo", step: move }, opened, i18n("de"))).toBe("Rückgängig: Reihenfolge der Kalenderquellen. 8 Tage übrig.");
    expect(statusText({ kind: "undo", step: move }, opened, i18n("en"))).toBe("Undone: order of calendar sources. 8 days left.");
    expect(statusText({ kind: "redo", step: move }, planned, i18n("de"))).toBe("Wiederholt: Reihenfolge der Kalenderquellen. 7 Tage übrig.");
    expect(statusText({ kind: "redo", step: move }, planned, i18n("en"))).toBe("Redone: order of calendar sources. 7 days left.");
  });

  it("takes a source's name as it is when the step's name is one text for every language", () => {
    expect(statusText({ kind: "undo", step: { kind: "sourceRemove", name: "Kita" } }, opened, i18n("en"))).toBe("Undone: removing “Kita”. 8 days left.");
  });

  it("says what a source edit did, as the dialog states it", () => {
    const status = { kind: "source", result: { kind: "removed", name: "Kita" } } as const;
    expect(statusText(status, opened, i18n("de"))).toBe("„Kita“ entfernt. 8 Tage übrig.");
    expect(statusText(status, opened, i18n("en"))).toBe("Removed “Kita”. 8 days left.");
  });

  it("names each template step an undo or a redo moved over", () => {
    const name = "Mein Band";
    const cases = [
      ["templateAdd", "Laden der Vorlage „Mein Band“", "loading the template “Mein Band”"],
      ["templateReplace", "Ersetzen der Vorlage „Mein Band“", "replacing the template “Mein Band”"],
      ["templateRemove", "Entfernen der Vorlage „Mein Band“", "removing the template “Mein Band”"],
      ["templateImages", "Bilder der Vorlage „Mein Band“", "images of the template “Mein Band”"],
    ] as const;
    for (const [kind, de, en] of cases) {
      const step = { kind, name };
      expect(statusText({ kind: "undo", step }, opened, i18n("de"))).toBe(`Rückgängig: ${de}. 8\u00a0Tage übrig.`);
      expect(statusText({ kind: "undo", step }, opened, i18n("en"))).toBe(`Undone: ${en}. 8\u00a0days left.`);
      expect(statusText({ kind: "redo", step }, planned, i18n("de"))).toBe(`Wiederholt: ${de}. 7\u00a0Tage übrig.`);
      expect(statusText({ kind: "redo", step }, planned, i18n("en"))).toBe(`Redone: ${en}. 7\u00a0days left.`);
    }
  });

  it.each([
    ["loaded", "Vorlage „Mein Band“ geladen.", "Loaded the template “Mein Band”."],
    ["replaced", "Vorlage „Mein Band“ ersetzt.", "Replaced the template “Mein Band”."],
    ["removed", "Vorlage „Mein Band“ entfernt.", "Removed the template “Mein Band”."],
    ["images", "Bilder zur Vorlage „Mein Band“ hinzugefügt.", "Added images to the template “Mein Band”."],
  ] as const)("says what a template edit did (%s), as the Vorlagen page states it", (kind, de, en) => {
    const status = { kind: "template", result: { kind, name: "Mein Band" } } as const;
    expect(statusText(status, opened, i18n("de"))).toBe(`${de} 8\u00a0Tage übrig.`);
    expect(statusText(status, opened, i18n("en"))).toBe(`${en} 8\u00a0days left.`);
  });

  it("ends with how far the allowance is exceeded, and with half a day in the singular", () => {
    const over = { ...planned, result: { ...planned.result, totals: { ...planned.result.totals, remaining: -840 } } } as PlanState;
    expect(statusText({ kind: "days", count: 2 }, over, i18n("de"))).toBe("2 Tage geändert. 1¾ Tage über dem Kontingent.");
    expect(statusText({ kind: "days", count: 2 }, over, i18n("en"))).toBe("2 days changed. 1¾ days over the allowance.");
    const half = { ...planned, result: { ...planned.result, totals: { ...planned.result.totals, remaining: 240 } } } as PlanState;
    expect(statusText({ kind: "undo" }, half, i18n("de"))).toBe("Rückgängig. ½ Tag übrig.");
  });

  it("says why H did nothing in a plan without half days", () => {
    expect(statusText({ kind: "noHalfDays" }, planned, i18n("de"))).toBe("In diesem Plan gibt es keine halben Tage.");
  });

  it("says nothing without a plan", () => {
    expect(statusText({ kind: "undo" }, undefined, i18n("en"))).toBe("");
  });
});

describe("announces", () => {
  it("leaves a source edit's result out of the live region, which the dialog's live line said already", () => {
    expect(announces({ kind: "source", result: { kind: "added", name: "Kita" } })).toBe(false);
    expect(announces({ kind: "template", result: { kind: "loaded", name: "Mein Band" } })).toBe(false);
    expect(announces({ kind: "days", count: 2 })).toBe(true);
    expect(announces({ kind: "undo", step: { kind: "sourceAdd", name: "Kita" } })).toBe(true);
    expect(announces({ kind: "saved", name: "Plan.urlaub.json", downloaded: false })).toBe(true);
  });

  it("leaves a removal from the list of notes and days changed by hand out, which the list's live line said already", () => {
    expect(announces({ kind: "edited", step: { kind: "note", day: 100, removed: true }, listed: true })).toBe(false);
    expect(announces({ kind: "edited", step: { kind: "needExceptionRemove", day: 100, name: "Kita" }, listed: true })).toBe(false);
    expect(announces({ kind: "edited", step: { kind: "note", day: 100, removed: true } })).toBe(true);
  });
});

describe("announced", () => {
  it("makes the same words a new text every second time", () => {
    expect(announced("Undone.", 1)).toBe("Undone.\u00a0");
    expect(announced("Undone.", 2)).toBe("Undone.");
    expect(announced("Undone.", 3)).not.toBe(announced("Undone.", 4));
  });
});
