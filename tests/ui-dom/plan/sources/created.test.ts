// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import de from "../../../../src/ui/i18n/de.json";
import en from "../../../../src/ui/i18n/en.json";
import type { Catalog, Locale } from "../../../../src/ui/i18n/locale.ts";
import { createdCount, createdText } from "../../../../src/ui/plan/sources/created.ts";

const catalogs: Record<"de" | "en", Catalog> = { de, en };

function i18n(locale: "de" | "en"): { t: (key: string, args?: Record<string, string | number>) => string; locale: Locale } {
  return {
    locale,
    t: (key, args) => {
      const message = catalogs[locale][key];
      return message === undefined ? key : String(new IntlMessageFormat(message, locale).format(args));
    },
  };
}

describe("createdCount", () => {
  it("counts the plan's sources after a Create from a rule set only", () => {
    expect(createdCount("ruleSet", 2)).toBe(2);
    expect(createdCount("ruleSet", 0)).toBe(0);
    expect(createdCount("empty", 0)).toBe(0);
    expect(createdCount("next", 3)).toBe(0);
  });
});

describe("createdText", () => {
  it("says the plan was created and isn't saved", () => {
    expect(createdText(0, i18n("de"))).toBe("Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist.");
    expect(createdText(0, i18n("en"))).toBe("Plan created. It isn't saved yet; save it when you're done.");
  });

  it("counts the rule set's sources", () => {
    expect(createdText(1, i18n("de"))).toBe(
      "Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist. Eine Kalenderquelle kommt aus dem Regelwerk.",
    );
    expect(createdText(1, i18n("en"))).toBe("Plan created. It isn't saved yet; save it when you're done. One calendar source comes from the rule set.");
    expect(createdText(2, i18n("de"))).toBe(
      "Plan angelegt. Er ist noch nicht gespeichert; speichere ihn, wenn du fertig bist. 2 Kalenderquellen kommen aus dem Regelwerk.",
    );
    expect(createdText(2, i18n("en"))).toBe("Plan created. It isn't saved yet; save it when you're done. 2 calendar sources come from the rule set.");
  });
});
