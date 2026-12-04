// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import type { Problem } from "../../../src/engine/counting/plan.ts";
import { problemNames, problemRow, problemSentence, problemsByDay, problemText } from "../../../src/ui/calendar/problems.ts";
import type { PlanMeta } from "../../../src/ui/worker/protocol.ts";

describe("problemsByDay", () => {
  it("groups the problems' codes by day, in the result's order", () => {
    const problems: Problem[] = [
      { code: "leaveWithoutRequiredWork", day: 10 },
      { code: "leaveTakenInOtherPlan", day: 10, sourceIds: ["previous-year"] },
      { code: "uncoveredNeed", day: 12, sourceIds: ["kita"] },
    ];
    const byDay = problemsByDay(problems);
    expect(byDay.get(10)).toEqual(["leaveWithoutRequiredWork", "leaveTakenInOtherPlan"]);
    expect(byDay.get(12)).toEqual(["uncoveredNeed"]);
    expect(byDay.get(11)).toBeUndefined();
  });

  it("is empty without problems", () => {
    expect(problemsByDay([]).size).toBe(0);
  });
});

describe("problemText", () => {
  const catalog = (locale: "de" | "en") => {
    const entries = JSON.parse(readFileSync(`src/ui/i18n/${locale}.json`, "utf8")) as Record<string, string>;
    return (key: string) => entries[key] ?? key;
  };
  it("says that leave lies on time that is off anyway", () => {
    expect(problemText("leaveOnFreeTime", catalog("de"))).toBe("Dieser Urlaub liegt auf ohnehin freier Zeit.");
    expect(problemText("leaveOnFreeTime", catalog("en"))).toBe("This leave lies on time that is off anyway.");
  });
  // Formats the messages, so that a select shows the variant its arguments choose.
  const i18n = (locale: "de" | "en") => {
    const entries = JSON.parse(readFileSync(`src/ui/i18n/${locale}.json`, "utf8")) as Record<string, string>;
    return (key: string, args?: Record<string, string | number>) => {
      const message = entries[key];
      return message === undefined ? key : String(new IntlMessageFormat(message, locale).format(args));
    };
  };
  it("says that mandatory leave lies on time that is off anyway, with and without names", () => {
    expect(problemText("mandatoryOnFreeTime", i18n("en"))).toBe(
      "This mandatory leave lies on time that is off anyway. Look at its day rule or calendar source.",
    );
    expect(problemText("mandatoryOnFreeTime", i18n("en"), "Heiligabend")).toBe("This mandatory leave lies on time that is off anyway. Look at: Heiligabend.");
    expect(problemText("mandatoryOnFreeTime", i18n("de"))).toBe(
      "Dieser Pflichturlaub liegt auf ohnehin freier Zeit. Sieh dir seine Tagesregel oder Kalenderquelle an.",
    );
    expect(problemText("mandatoryOnFreeTime", i18n("de"), "Heiligabend")).toBe("Dieser Pflichturlaub liegt auf ohnehin freier Zeit. Sieh dir an: Heiligabend.");
  });
});

describe("problemRow", () => {
  // The catalogs formatted as the app formats them: a message whose arguments are missing throws.
  const i18n = (locale: "de" | "en") => {
    const entries = JSON.parse(readFileSync(`src/ui/i18n/${locale}.json`, "utf8")) as Record<string, string>;
    return {
      locale,
      t: (key: string, args?: Record<string, string | number>) => {
        const message = entries[key];
        return message === undefined ? key : String(new IntlMessageFormat(message, locale).format(args));
      },
    };
  };
  const day = 21176; // 24 December 2027
  const mandatory: Problem = { code: "mandatoryOnFreeTime", day, ruleIds: ["christmas-eve-noon"], sourceIds: [] };
  it("formats a mandatoryOnFreeTime row with the select's arguments", () => {
    expect(problemRow(mandatory, i18n("en"))).toBe(
      "24 Dec: This mandatory leave lies on time that is off anyway. Look at its day rule or calendar source.",
    );
    expect(problemRow(mandatory, i18n("de"))).toBe(
      "24. Dez.: Dieser Pflichturlaub liegt auf ohnehin freier Zeit. Sieh dir seine Tagesregel oder Kalenderquelle an.",
    );
  });
  it.each(["de", "en"] as const)("formats a row of every kind in %s", (locale) => {
    const problems: Problem[] = [
      { code: "leaveOutsidePeriod", day },
      { code: "leaveWithoutRequiredWork", day },
      { code: "leaveOnFreeTime", day },
      mandatory,
      { code: "leaveTakenInOtherPlan", day, sourceIds: ["p"] },
      { code: "conflictingForcedRules", day, ruleIds: ["a", "b"] },
      { code: "uncoveredNeed", day, sourceIds: ["kita"] },
    ];
    for (const problem of problems) expect(problemRow(problem, i18n(locale))).not.toContain("detail.problem");
  });
});

describe("problemNames and problemSentence", () => {
  const meta: Pick<PlanMeta, "rules" | "sources"> = {
    rules: [
      { id: "noon", label: { de: "Heiligabend mittags", en: "Christmas Eve noon" } },
      { id: "bare", label: undefined },
    ],
    sources: [{ id: "closure", name: "Betriebsruhe", type: "mandatory", color: { slot: "accent-1" }, visible: true }],
  };
  const i18n = (locale: "de" | "en") => {
    const entries = JSON.parse(readFileSync(`src/ui/i18n/${locale}.json`, "utf8")) as Record<string, string>;
    return {
      locale,
      t: (key: string, args?: Record<string, string | number>) => {
        const message = entries[key];
        return message === undefined ? key : String(new IntlMessageFormat(message, locale).format(args));
      },
    };
  };
  it("names the rules by label and the sources by name", () => {
    const problem: Problem = { code: "mandatoryOnFreeTime", day: 0, ruleIds: ["noon", "bare"], sourceIds: ["closure", "gone"] };
    expect(problemNames(problem, meta, "en")).toEqual(["Christmas Eve noon", "bare", "Betriebsruhe", "gone"]);
    expect(problemNames(problem, meta, "de")).toEqual(["Heiligabend mittags", "bare", "Betriebsruhe", "gone"]);
    expect(problemNames({ code: "leaveOnFreeTime", day: 0 }, meta, "en")).toEqual([]);
  });
  it("writes the sentence with the names in a list", () => {
    const problem: Problem = { code: "mandatoryOnFreeTime", day: 0, ruleIds: ["noon"], sourceIds: ["closure"] };
    expect(problemSentence(problem, meta, i18n("en"))).toBe(
      "This mandatory leave lies on time that is off anyway. Look at: Christmas Eve noon and Betriebsruhe.",
    );
    expect(problemSentence(problem, meta, i18n("de"))).toBe(
      "Dieser Pflichturlaub liegt auf ohnehin freier Zeit. Sieh dir an: Heiligabend mittags und Betriebsruhe.",
    );
    expect(problemSentence({ code: "leaveOnFreeTime", day: 0 }, meta, i18n("en"))).toBe(problemText("leaveOnFreeTime", i18n("en").t));
  });
  it("names the rule in the allowance panel's row when it has the meta", () => {
    const problem: Problem = { code: "mandatoryOnFreeTime", day: 21176, ruleIds: ["noon"], sourceIds: [] };
    expect(problemRow(problem, i18n("en"), meta)).toBe("24 Dec: This mandatory leave lies on time that is off anyway. Look at: Christmas Eve noon.");
  });
});
