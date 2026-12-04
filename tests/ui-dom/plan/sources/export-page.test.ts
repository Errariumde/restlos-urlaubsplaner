// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import type { PlanPeriod } from "../../../../src/engine/counting/types.ts";
import { dayFromIso } from "../../../../src/engine/days.ts";
import { sourceEvents, type ExportedSource } from "../../../../src/engine/export/source-events.ts";
import { DEFAULT_HALVES, type IcsHalves } from "../../../../src/engine/file/ics.ts";
import { placeSourceEvents } from "../../../../src/export/ics/place.ts";
import type { IdCrypto } from "../../../../src/ui/export/ids.ts";
import de from "../../../../src/ui/i18n/de.json";
import en from "../../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../../src/ui/i18n/locale.ts";
import { ExportPageState } from "../../../../src/ui/plan/sources/export-page.svelte.ts";
import type { SourceResult } from "../../../../src/ui/plan/sources/results.ts";
import { SourcesPage } from "../../../../src/ui/plan/sources/sources.svelte.ts";
import type { IcsSourceExport, SourceExportRefusal, SourceMeta } from "../../../../src/ui/worker/protocol.ts";

const browser = globalThis as unknown as { readonly crypto: IdCrypto };
const catalogs: Record<"de" | "en", Catalog> = { de, en };

const d = dayFromIso;
const PERIOD: PlanPeriod = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
const KITA: ExportedSource = {
  id: "kita",
  name: { de: "Kita", en: "Daycare" },
  type: "needed",
  color: { slot: "accent-1" },
  visible: true,
  entries: [
    { date: d("2027-05-03"), take: 240, part: "start", name: { de: "Abholen", en: "Pick-up" } },
    { match: { type: "fixed", month: 12, day: 24 }, validFrom: 2027, take: 480 },
  ],
};

const meta = (source: { id: string; name: SourceMeta["name"]; type: SourceMeta["type"] }): SourceMeta => ({ ...source, color: { slot: "accent-1" }, visible: true });

/** What the worker answers for `source` in `months`, as its session does. */
function made(source: ExportedSource, months: PlanPeriod, halves: IcsHalves = DEFAULT_HALVES, zone = "Europe/Berlin", unsaved = false): IcsSourceExport {
  const { events, leftOut } = sourceEvents(source, PERIOD, months);
  return {
    source: { id: source.id, type: source.type, name: source.name },
    planId: "plan",
    placed: placeSourceEvents({ planId: "plan", sourceId: source.id }, events, halves, zone),
    zone,
    ...(leftOut === 0 ? {} : { leftOut }),
    unsaved,
  };
}

interface Asked {
  readonly sourceId: string;
  readonly months: PlanPeriod;
  readonly halves: IcsHalves;
  readonly zone: string;
  readonly answer: (made: IcsSourceExport | SourceExportRefusal | undefined) => Promise<void>;
}

/** Lets what waits for an answer, a hash or the press go on. */
const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 20; turn++) await new Promise<void>((resolve) => (globalThis as unknown as { setTimeout(run: () => void): void }).setTimeout(resolve));
};

/** The dialog's list and the export page on a plan with the source `KITA` and a source of another plan's leave. */
function setup(options: { readonly crypto?: IdCrypto; readonly lang?: "de" | "en"; readonly source?: ExportedSource } = {}) {
  const source = options.source ?? KITA;
  const asked: Asked[] = [];
  const files: { readonly name: string; readonly text: string }[] = [];
  const plan = {
    sources: [meta(source), meta({ id: "other", name: "Plan 2026", type: "otherPlan" })],
    state: {} as object,
    halves: DEFAULT_HALVES,
    lang: options.lang ?? "de",
    example: false,
    dead: false,
  };
  const list = new SourcesPage({
    sources: () => plan.sources,
    lang: () => plan.lang,
    edit: () => Promise.resolve(true),
    resultText: (result: SourceResult) => `text:${JSON.stringify(result)}`,
  });
  const page = new ExportPageState(
    {
      sources: () => plan.sources,
      state: () => plan.state,
      period: () => PERIOD,
      example: () => plan.example,
      dead: () => plan.dead,
      deadText: () => "Die Berechnung ist ausgefallen.",
      zone: () => "Europe/Berlin",
      halves: () => plan.halves,
      setHalves: (halves) => (plan.halves = halves),
      ask: (sourceId, months, halves, zone) =>
        new Promise((resolve) => {
          asked.push({ sourceId, months, halves, zone, answer: async (answer) => (resolve(answer), settle()) });
        }),
      download: (text, name) => files.push({ name, text }),
      crypto: options.crypto ?? browser.crypto,
      now: () => Date.UTC(2027, 0, 2, 3, 4, 5),
      lang: () => plan.lang,
      i18n: {
        t: (key, args) => String(new IntlMessageFormat(catalogs[plan.lang][key] ?? key, plan.lang).format(args)),
        get locale() {
          return plan.lang;
        },
      },
    },
    list,
  );
  list.reset();
  /** Answers request `at`, the newest by default, as the worker would, or with `answer`. */
  const answer = async (answer: IcsSourceExport | SourceExportRefusal | "worker" = "worker", at = asked.length - 1): Promise<void> => {
    const request = asked[at]!;
    await request.answer(answer === "worker" ? made(source, request.months, request.halves, request.zone) : answer);
  };
  /** Request `at` fails in the worker. */
  const fail = async (at = asked.length - 1): Promise<void> => asked[at]!.answer(undefined);
  return { list, page, asked, files, plan, answer, fail };
}

/** The export page for `KITA` with the worker's first answer. */
async function shown(options: Parameters<typeof setup>[0] = {}) {
  const all = setup(options);
  all.page.open("kita");
  await all.answer();
  return all;
}

const lines = (text: string): string[] => text.replaceAll("\r\n ", "").split("\r\n");
const values = (text: string, name: string): string[] => lines(text).filter((line) => line.startsWith(name)).map((line) => line.slice(line.indexOf(":") + 1));

describe("the page", () => {
  it("opens for a source with the plan period, the device's zone, the heading's focus and a request", () => {
    const { list, page, asked } = setup();
    page.open("kita");
    expect(list.page).toBe("export");
    expect(page.heading).toBe("„\u2068Kita\u2069“ als .ics exportieren");
    expect(page.focus).toBe("heading");
    expect([page.from, page.to, page.zone]).toEqual([PERIOD.from, PERIOD.to, "Europe/Berlin"]);
    expect(asked).toMatchObject([{ sourceId: "kita", months: PERIOD, halves: DEFAULT_HALVES, zone: "Europe/Berlin" }]);
    expect(page.busy).toBe(true);
    expect(page.previewText).toBe("");
    expect(page.years).toContain(2016);
    expect(page.years).toContain(2038);
  });

  it("doesn't open for leave from another plan or a source that isn't there", () => {
    const { list, page, asked } = setup();
    page.open("other");
    page.open("none");
    expect(list.page).toBe("list");
    expect(asked).toHaveLength(0);
  });

  it("previews the events, what is left out, and shows the times and the zone only with a timed event", async () => {
    const { page, answer } = await shown();
    expect(page.previewText).toBe("2 Termine, mit ihren Namen.");
    expect(page.leftOut).toBe(0);
    expect(page.timed).toBe(true);
    page.setMonth("to", "month", 4);
    await answer();
    expect(page.previewText).toBe("Keine Termine zum Exportieren.");
    expect(page.leftOut).toBe(2);
    expect(page.timed).toBe(false);
    page.setMonth("to", "month", 5);
    await answer();
    expect(page.previewText).toBe("Ein Termin, mit seinem Namen.");
    expect(page.leftOut).toBe(1);
  });

  it("shows months in the wrong order as on the iCal import page, and asks nothing for them", async () => {
    const { page, asked, answer } = await shown();
    page.setMonth("from", "year", 2028);
    expect(page.monthsError).toBe("order");
    expect(page.monthsMessage).toBe("Der letzte Monat liegt vor dem ersten.");
    expect(asked).toHaveLength(1);
    expect(page.previewText).toBe("");
    page.setMonth("to", "year", 2028);
    expect(page.monthsError).toBeUndefined();
    expect(asked.at(-1)?.months).toEqual({ from: { year: 2028, month: 1 }, to: { year: 2028, month: 12 } });
    await answer();
    expect(page.previewText).toBe("Ein Termin, mit seinem Namen.");
  });

  it("shows the worker's refusal of too many events under the first month and in the live line", async () => {
    const { list, page, answer, files } = await shown();
    page.setMonth("to", "year", 2054);
    await answer("tooManyEvents");
    expect(page.monthsError).toBe("tooMany");
    expect(page.monthsMessage).toBe("Für diese Monate wären es zu viele Termine, um sie wieder einzulesen. Wähle weniger Monate.");
    expect(list.live).toBe(page.monthsMessage);
    expect(page.previewText).toBe("");
    await page.export();
    expect(page.focus).toBe("months");
    expect(files).toHaveLength(0);
    page.setMonth("to", "year", 2027);
    expect(page.monthsError).toBeUndefined();
    await answer();
    expect(page.previewText).toBe("2 Termine, mit ihren Namen.");
  });

  it("asks again for a changed zone, half-day times and plan, and only the newest answer counts", async () => {
    const { page, asked, plan, answer } = await shown();
    page.setZone("UTC");
    page.setTime("morningTo", "11:00");
    expect(plan.halves.morning.to).toBe(660);
    expect(asked.slice(1).map(({ zone, halves }) => [zone, halves.morning.to])).toEqual([["UTC", 720], ["UTC", 660]]);
    await answer(made(KITA, PERIOD, DEFAULT_HALVES, "UTC"), 1);
    expect(page.busy).toBe(true);
    await answer();
    expect(page.busy).toBe(false);
    page.setTime("morningTo", "");
    expect(asked).toHaveLength(3);
    plan.state = {};
    page.refresh();
    expect(asked).toHaveLength(4);
    page.refresh();
    expect(asked).toHaveLength(4);
  });

  it("goes back to the list on Zurück with the focus on the row's action, and drops a late answer", async () => {
    const { list, page, answer } = setup();
    page.open("kita");
    page.back();
    expect(list.page).toBe("list");
    expect(list.focus).toEqual({ row: "kita", control: "export" });
    await answer();
    expect(page.previewText).toBe("");
  });

  it("goes back to the list when the source is gone, and when the worker no longer knows it", async () => {
    const { list, page, plan } = await shown();
    plan.sources = plan.sources.filter((source) => source.id !== "kita");
    plan.state = {};
    page.refresh();
    expect(list.page).toBe("list");
    expect(list.focus).toBe("add");
    const again = await shown();
    again.page.setZone("UTC");
    await again.answer("unknownSource");
    expect(again.list.page).toBe("list");
  });
});

describe("Exportieren", () => {
  it("downloads one file of the newest answer, named after the source, with the entries' names in the UI language", async () => {
    const { list, page, files } = await shown();
    await page.export();
    expect(files.map(({ name }) => name)).toEqual(["Kita.ics"]);
    const text = files[0]!.text;
    expect(values(text, "X-WR-CALNAME")).toEqual(["Kita"]);
    expect(values(text, "X-RESTLOS-SOURCE")).toEqual(["needed"]);
    expect(values(text, "SUMMARY")).toEqual(["Abholen", "Kita"]);
    expect(values(text, "DTSTAMP")).toEqual(["20270102T030405Z", "20270102T030405Z"]);
    expect(values(text, "UID").every((uid) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(uid))).toBe(true);
    expect(list.live).toBe("Heruntergeladen als Kita.ics.");
    await page.export();
    // The same name again is still a change of the live line.
    expect(list.live).toBe("Heruntergeladen als Kita.ics. ");
    expect(values(files[1]!.text, "UID")).toEqual(values(text, "UID"));
  });

  it("names the file and the events in English for an English UI", async () => {
    const { page, files } = await shown({ lang: "en" });
    await page.export();
    expect(files[0]?.name).toBe("Daycare.ics");
    expect(values(files[0]!.text, "SUMMARY")).toEqual(["Pick-up", "Daycare"]);
  });

  it("gives a second press while the first waits nothing, and takes the answer to the newest choices", async () => {
    const { page, asked, files, answer } = await shown();
    page.setMonth("to", "month", 5);
    const first = page.export();
    const second = page.export();
    expect(files).toHaveLength(0);
    await answer();
    await Promise.all([first, second]);
    expect(files).toHaveLength(1);
    expect(values(files[0]!.text, "SUMMARY")).toEqual(["Abholen"]);
    expect(asked).toHaveLength(2);
  });

  it("drops a late answer to older choices", async () => {
    const { page, asked, files, answer, fail } = await shown();
    page.setMonth("to", "month", 5);
    page.setMonth("to", "month", 12);
    const pressed = page.export();
    await fail(1);
    expect(files).toHaveLength(0);
    await answer();
    await pressed;
    expect(values(files[0]!.text, "SUMMARY")).toEqual(["Abholen", "Kita"]);
    expect(asked).toHaveLength(3);
  });

  it("puts the focus on an invalid time, on the months and, without an event, on the preview, and downloads nothing", async () => {
    const { page, files, answer } = await shown();
    page.setTime("afternoonTo", "");
    await page.export();
    expect(page.focus).toBe("times");
    page.setTime("afternoonTo", "16:30");
    await answer();
    page.setMonth("from", "year", 2028);
    await page.export();
    expect(page.focus).toBe("months");
    page.setMonth("from", "year", 2027);
    page.setMonth("to", "month", 4);
    await answer();
    await page.export();
    expect(page.focus).toBe("preview");
    expect(files).toHaveLength(0);
  });

  it("says that the ids are random where the browser can't hash, and asks again after a failure", async () => {
    const { list, page, files, asked, answer, fail } = setup({ crypto: { getRandomValues: (array) => array } });
    page.open("kita");
    await fail();
    expect(page.failed).toBe("other");
    expect(page.noHash).toBe(true);
    const pressed = page.export();
    expect(asked).toHaveLength(2);
    await answer();
    await pressed;
    expect(files).toHaveLength(1);
    expect(list.live).toBe(
      "Heruntergeladen als Kita.ics. Dieser Browser bietet die Funktion nicht, mit der restlos feste Kennungen für Termine bildet. Dieser Export bekommt neue. Ist ein früherer Export noch im Kalender, erscheint jeder Termin doppelt: Lösche diesen Kalender vorher.",
    );
  });

  it("asks a dead worker nothing again on a press, and downloads nothing", async () => {
    const { page, plan, files, asked, fail } = setup();
    page.open("kita");
    plan.dead = true;
    await fail();
    expect(page.failed).toBe("dead");
    await page.export();
    await page.export();
    expect(asked).toHaveLength(1);
    expect(files).toHaveLength(0);
    expect(page.previewText).toBe("");
  });

  it("takes the focus to the first month for a press before the first answer that the worker refuses as too many events", async () => {
    const { page, files, answer } = setup();
    page.open("kita");
    const pressed = page.export();
    await answer("tooManyEvents");
    await pressed;
    expect(page.monthsError).toBe("tooMany");
    expect(page.focus).toBe("months");
    expect(files).toHaveLength(0);
  });

  it("says an invalid time when the focus leaves the fields, as the plan's dialog does, and a press first empties the live line", async () => {
    const { list, page, files } = await shown();
    await page.export();
    expect(list.live).toBe("Heruntergeladen als Kita.ics.");
    page.leaveTimes();
    expect(list.live).toBe("Heruntergeladen als Kita.ics.");
    page.setTime("morningTo", "07:00");
    expect(list.live).toBe("");
    page.leaveTimes();
    expect(list.live.trim()).toBe("Noch nicht alle Zeiten stimmen. Bis dahin gelten 08:00–12:00 und 12:30–16:30.");
    await page.export();
    expect(page.focus).toBe("times");
    expect(list.live).toBe("");
    expect(files).toHaveLength(1);
  });

  it("says the dead worker again on each press", async () => {
    const { list, page, plan, fail } = setup();
    page.open("kita");
    plan.dead = true;
    await fail();
    await page.export();
    expect(list.live).toBe("Die Berechnung ist ausgefallen.");
    await page.export();
    expect(list.live).toBe("Die Berechnung ist ausgefallen.\u00a0");
  });

  it("gives each of two named entries on one day its event with its name, as many as the preview counts, with the same ids each time", async () => {
    const school: ExportedSource = {
      id: "kita",
      name: "Schule",
      type: "info",
      color: { slot: "accent-1" },
      visible: true,
      entries: [{ date: d("2027-03-01"), name: "Projekttag" }, { date: d("2027-03-01"), name: "Elternabend" }, { date: d("2027-03-02") }],
    };
    const { page, files } = await shown({ source: school });
    expect(page.previewText).toBe("3 Termine, mit ihren Namen.");
    await page.export();
    await page.export();
    expect(values(files[0]!.text, "SUMMARY")).toEqual(["Projekttag", "Elternabend", "Schule"]);
    expect(new Set(values(files[0]!.text, "UID")).size).toBe(3);
    expect(values(files[1]!.text, "UID")).toEqual(values(files[0]!.text, "UID"));
  });

  it.each([
    ["an empty", ""],
    ["a blank", " \u200D "],
  ])("names the file and the events of a source with %s name after its type", async (_, name) => {
    const blank: ExportedSource = { ...KITA, name, entries: [{ date: d("2027-05-03"), take: 480 }, { date: d("2027-05-04"), take: 480, name: "Eigener" }] };
    const { page, files } = await shown({ source: blank });
    await page.export();
    expect(files[0]?.name).toBe("Freizeit nötig.ics");
    expect(values(files[0]!.text, "X-WR-CALNAME")).toEqual(["Freizeit nötig"]);
    expect(values(files[0]!.text, "SUMMARY")).toEqual(["Freizeit nötig", "Eigener"]);
  });

  it("says when the plan is unsaved or the example, since the first save gives the events other ids", async () => {
    const { page, plan, answer } = setup();
    page.open("kita");
    await answer(made(KITA, PERIOD, DEFAULT_HALVES, "Europe/Berlin", true));
    expect(page.unsaved).toBe("new");
    plan.example = true;
    expect(page.unsaved).toBe("example");
  });

  it("downloads nothing for a press of a showing the user left", async () => {
    const { page, files, answer } = await shown();
    page.setZone("UTC");
    const pressed = page.export();
    page.back();
    await answer();
    await pressed;
    expect(files).toHaveLength(0);
  });
});
