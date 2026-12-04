// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";
import { legendEntry, markParts, paperDay, paperLegend } from "../../../src/ui/print/marks.ts";
import type { PlanState } from "../../../src/ui/worker/protocol.ts";
import { Session } from "../../../src/ui/worker/session.ts";
import { openPlan } from "../../fixtures/open-plan.ts";

const EXAMPLE = "examples/plans/beispiel-gmbh-2027.urlaub.json";

type ExampleFile = Record<string, unknown> & { plan: Record<string, unknown>; sources: Record<string, unknown>[] };

function openExample(edit: (file: ExampleFile) => void = () => {}): PlanState {
  const file = JSON.parse(readFileSync(EXAMPLE, "utf8")) as ExampleFile;
  edit(file);
  return openPlan(new Session(), JSON.stringify(file), true);
}

const translator = (catalog: Catalog) => (key: string, args?: Record<string, string | number>) =>
  String(new IntlMessageFormat(catalog[key]!, "en").format(args));

describe("a day on paper", () => {
  const { meta, result } = openExample((file) => {
    file.plan.days = [
      { date: "2027-06-14", take: "1" },
      { date: "2027-06-15", take: "1/2", part: "start" },
      { date: "2027-06-16", take: "1/4", part: "end" },
    ];
  });
  const on = (iso: string) => paperDay(result.days[dayFromIso(iso) - result.days[0]!.day]!, meta);

  it("frames a whole day of own leave with one line and marks it with its letter", () =>
    expect(on("2027-06-14")).toEqual({ frame: "leave", shares: [], marks: [{ kind: "leave" }], off: false }));

  it("draws a share where it lies, with its amount before the letter", () => {
    const half = on("2027-06-15");
    expect(half.frame).toBe("leave");
    expect(half.marks).toEqual([{ kind: "leave", share: 240 }]);
    expect(half.shares).toEqual([{ kind: "own", units: 240, where: "morning", spans: [{ from: 0, to: 240 }] }]);
    expect(on("2027-06-16").shares[0]?.spans).toEqual([{ from: 360, to: 480 }]);
  });

  it("frames mandatory leave with a double line", () => {
    // The example's company closure.
    expect(on("2027-12-28")).toMatchObject({ frame: "mandatory", marks: [{ kind: "mandatory" }] });
  });

  it("marks another plan's leave, a holiday and a weekend by letters, and a weekend as off", () => {
    expect(on("2027-01-04").marks).toEqual([{ kind: "otherPlan" }]);
    expect(on("2027-01-01")).toEqual({ frame: "none", shares: [], marks: [{ kind: "holiday" }], off: false });
    expect(on("2027-01-02")).toEqual({ frame: "none", shares: [], marks: [{ kind: "off" }], off: true });
    expect(on("2027-01-11")).toEqual({ frame: "none", shares: [], marks: [], off: false });
  });

  it("writes the letters of the UI language, a share with its amount, and says when the amount has a slash", () => {
    const deT = translator(de);
    const enT = translator(en);
    expect(markParts({ kind: "leave" }, deT, "de")).toEqual({ letter: "U", slashed: false });
    expect(markParts({ kind: "leave", share: 240 }, deT, "de")).toEqual({ letter: "U", share: "½", slashed: false });
    expect(markParts({ kind: "mandatory", share: 15 }, deT, "de")).toEqual({ letter: "P", share: "1/32", slashed: true });
    expect(markParts({ kind: "leave", share: 465 }, enT, "en")).toEqual({ letter: "L", share: "31/32", slashed: true });
    expect(["leave", "mandatory", "otherPlan", "holiday", "off"].map((kind) => markParts({ kind } as never, enT, "en").letter)).toEqual(["L", "M", "O", "H", "."]);
  });
});

describe("the legend on paper", () => {
  it("explains the marks that occur, a weekend and a free day as one, and numbers the shown sources", () => {
    const { meta, result } = openExample();
    const legend = paperLegend(result, meta, true);
    expect(legend.marks).toEqual(["leave", "mandatory", "otherPlan", "holiday", "off"]);
    expect(legend.calendars.map(({ source, number, style }) => [source.id, number, style])).toEqual([
      ["project", 1, "solid"],
      ["previous-year", 2, "dashed"],
    ]);
    expect(paperLegend(result, meta, false).calendars).toEqual([]);
  });

  it("names each letter", () => {
    const t = translator(de);
    expect(legendEntry("leave", t)).toEqual({ letter: "U", name: "Urlaub" });
    expect(legendEntry("off", t)).toEqual({ letter: ".", name: "Frei" });
  });
});
