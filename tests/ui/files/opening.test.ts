// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { ruleSetOffer, tooLargeToRead, type OpenStage } from "../../../src/ui/files/opening.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";
import type { OpenList } from "../../../src/ui/worker/protocol.ts";

const catalogs: Record<"de" | "en", Catalog> = { de, en };
const t = (lang: "de" | "en", key: string, args?: Record<string, string>): string => String(new IntlMessageFormat(catalogs[lang][key] ?? key, lang).format(args));

const list = (error: number): OpenList => ({ entries: [], total: error, counts: { error, warning: 0, info: 0 } });
const ruleSetList = (error: number): OpenStage => ({ step: "list", name: "firma.regeln.json", kind: "ruleSet", list: list(error) });

describe("tooLargeToRead", () => {
  it("reads up to the limit plus a byte-order mark", () => {
    // 10,485,760 bytes is the reader's limit; a UTF-8 byte-order mark adds three bytes that `file.size` counts.
    expect(tooLargeToRead(10_485_760)).toBe(false);
    expect(tooLargeToRead(10_485_763)).toBe(false);
    expect(tooLargeToRead(10_485_764)).toBe(true);
    expect(tooLargeToRead(0)).toBe(false);
  });
});

describe("ruleSetOffer", () => {
  it("offers editing a rule set besides a plan from it, and without these parts with an Error", () => {
    expect(ruleSetOffer(ruleSetList(0), false)).toEqual({ errors: false, edit: true });
    expect(ruleSetOffer(ruleSetList(2), false)).toEqual({ errors: true, edit: true });
  });

  it("offers no editing within a New run, which takes the rule set only for a plan", () => {
    expect(ruleSetOffer(ruleSetList(0), true)).toEqual({ errors: false, edit: false });
    expect(ruleSetOffer(ruleSetList(1), true)).toEqual({ errors: true, edit: false });
  });

  it("is nothing for a plan's list, another step and a copy", () => {
    expect(ruleSetOffer({ step: "list", name: "a.urlaub.json", kind: "plan", list: list(0) }, false)).toBeUndefined();
    expect(ruleSetOffer({ step: "reading", name: "a" }, false)).toBeUndefined();
    expect(ruleSetOffer(undefined, false)).toBeUndefined();
    expect(ruleSetOffer({ ...ruleSetList(0), copy: "start" }, false)).toBeUndefined();
  });

  it("has a notice that names the buttons that show", () => {
    expect(t("de", "open.ruleSet", { errors: "no", edit: "yes" })).toBe(
      "Diese Datei ist ein Regelwerk. Mit „Plan damit anlegen“ machst du daraus deinen Urlaubsplan. „Regelwerk bearbeiten“ ändert die Regeln selbst, für alle, die das Regelwerk bekommen.",
    );
    expect(t("de", "open.ruleSet", { errors: "yes", edit: "yes" })).toBe(
      "Die Teile mit einem Fehler werden nicht übernommen. Diese Datei ist ein Regelwerk. Mit „Plan ohne diese Teile anlegen“ machst du daraus deinen Urlaubsplan. „Ohne diese Teile bearbeiten“ ändert die Regeln selbst, für alle, die das Regelwerk bekommen. Speicherst du das Regelwerk, fehlen diese Teile auch in den Plänen, die daraus aktualisiert werden.",
    );
    expect(t("de", "open.ruleSet", { errors: "no", edit: "no" })).toBe("Diese Datei ist ein Regelwerk. Du kannst damit einen Plan anlegen.");
    expect(t("en", "open.ruleSet", { errors: "no", edit: "yes" })).toBe(
      "This file is a rule set. “Create a plan from it” makes your leave plan from it. “Edit rule set” changes the rules themselves, for everyone who gets the rule set.",
    );
    for (const lang of ["de", "en"] as const) {
      expect(t(lang, "open.ruleSet", { errors: "yes", edit: "yes" })).toContain(t(lang, "open.editWithout"));
      expect(t(lang, "open.ruleSet", { errors: "yes", edit: "yes" })).toContain(t(lang, "open.createWithout"));
      expect(t(lang, "open.ruleSet", { errors: "no", edit: "yes" })).toContain(t(lang, "open.editRuleSet"));
      expect(t(lang, "open.ruleSet", { errors: "no", edit: "yes" })).toContain(t(lang, "open.createPlan"));
    }
  });
});
