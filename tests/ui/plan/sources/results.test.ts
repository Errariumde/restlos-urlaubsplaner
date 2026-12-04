// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import type { Catalog, Locale } from "../../../../src/ui/i18n/locale.ts";
import { sourceResultText, type SourceResult } from "../../../../src/ui/plan/sources/results.ts";
import type { PlanState } from "../../../../src/ui/worker/protocol.ts";
import { Session } from "../../../../src/ui/worker/session.ts";
import { openPlan } from "../../../fixtures/open-plan.ts";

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

describe("sourceResultText", () => {
  // The example plan leaves 8 days.
  const opened = openPlan(new Session(), example, true);
  const text = (result: SourceResult, locale: "de" | "en", state: PlanState = opened): string => sourceResultText(result, state, i18n(locale));

  it("says what an add, a replacement and a removal did, and ends with the allowance left", () => {
    expect(text({ kind: "added", name: "Kita" }, "de")).toBe("„Kita“ hinzugefügt. 8 Tage übrig.");
    expect(text({ kind: "added", name: "Kita" }, "en")).toBe("Added “Kita”. 8 days left.");
    expect(text({ kind: "replaced", name: "Kita" }, "de")).toBe("„Kita“ ersetzt. 8 Tage übrig.");
    expect(text({ kind: "replaced", name: "Kita" }, "en")).toBe("Replaced “Kita”. 8 days left.");
    expect(text({ kind: "removed", name: "Kita" }, "de")).toBe("„Kita“ entfernt. 8 Tage übrig.");
    expect(text({ kind: "removed", name: "Kita" }, "en")).toBe("Removed “Kita”. 8 days left.");
  });

  it("counts the days an added source still needs time off for", () => {
    expect(text({ kind: "added", name: "Kita", uncovered: 1 }, "de")).toBe("„Kita“ hinzugefügt. Ein Tag braucht noch Freizeit. 8 Tage übrig.");
    expect(text({ kind: "added", name: "Kita", uncovered: 1 }, "en")).toBe("Added “Kita”. One day still needs time off. 8 days left.");
    expect(text({ kind: "added", name: "Kita", uncovered: 12 }, "de")).toBe("„Kita“ hinzugefügt. 12 Tage brauchen noch Freizeit. 8 Tage übrig.");
    expect(text({ kind: "added", name: "Kita", uncovered: 12 }, "en")).toBe("Added “Kita”. 12 days still need time off. 8 days left.");
  });

  it("gives the plain add text without days that need time off", () => {
    expect(text({ kind: "added", name: "Kita", uncovered: 0 }, "de")).toBe("„Kita“ hinzugefügt. 8 Tage übrig.");
    expect(text({ kind: "added", name: "Kita", uncovered: 0 }, "en")).toBe("Added “Kita”. 8 days left.");
  });

  it("names the old and the new name after a rename", () => {
    expect(text({ kind: "renamed", old: "Kita", name: "Kita Sonnenschein" }, "de")).toBe("„Kita“ heißt jetzt „Kita Sonnenschein“. 8 Tage übrig.");
    expect(text({ kind: "renamed", old: "Kita", name: "Kita Sonnenschein" }, "en")).toBe("“Kita” is now called “Kita Sonnenschein”. 8 days left.");
  });

  it("says whether the source shows in the calendar", () => {
    expect(text({ kind: "shown", name: "Kita" }, "de")).toBe("„Kita“ wird im Kalender gezeigt. 8 Tage übrig.");
    expect(text({ kind: "shown", name: "Kita" }, "en")).toBe("“Kita” is shown in the calendar. 8 days left.");
    expect(text({ kind: "hidden", name: "Kita" }, "de")).toBe("„Kita“ ist im Kalender ausgeblendet. 8 Tage übrig.");
    expect(text({ kind: "hidden", name: "Kita" }, "en")).toBe("“Kita” is hidden in the calendar. 8 days left.");
  });

  it("names the place a moved source has now, counted from 1", () => {
    expect(text({ kind: "moved", name: "Kita", place: 2, count: 3 }, "de")).toBe("„Kita“ steht jetzt an Stelle 2 von 3. 8 Tage übrig.");
    expect(text({ kind: "moved", name: "Kita", place: 2, count: 3 }, "en")).toBe("“Kita” is now in place 2 of 3. 8 days left.");
  });

  it("ends with how far the allowance is exceeded", () => {
    const over = { ...opened, result: { ...opened.result, totals: { ...opened.result.totals, remaining: -1680 } } } as PlanState;
    expect(text({ kind: "removed", name: "Kita" }, "de", over)).toBe("„Kita“ entfernt. 3½ Tage über dem Kontingent.");
    expect(text({ kind: "removed", name: "Kita" }, "en", over)).toBe("Removed “Kita”. 3½ days over the allowance.");
  });
});
