// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days.ts";
import type { HolidayEvent, IcsEventOptions, LeaveEvent } from "../../../src/engine/export/ics-events.ts";
import { DEFAULT_HALVES, type IcsHalves } from "../../../src/engine/file/ics.ts";
import { utf8Length } from "../../../src/engine/file/limits.ts";
import { placeEvents } from "../../../src/export/ics/place.ts";
import { IcsDialogState, previewArgs } from "../../../src/ui/export/ics-dialog.svelte.ts";
import { LARGE_BYTES } from "../../../src/ui/export/months.ts";
import type { IdCrypto } from "../../../src/ui/export/ids.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog, Locale } from "../../../src/ui/i18n/locale.ts";
import type { IcsExport } from "../../../src/ui/worker/protocol.ts";

const browser = globalThis as unknown as { readonly crypto: IdCrypto };

const catalogs: Record<"de" | "en", Catalog> = { de, en };

const JUNE_14 = dayFromIso("2027-06-14");
const whole = (day: number): LeaveEvent => ({ kind: "leave", first: day, last: day, spans: [{ date: day, from: 0, to: 480, kind: "leave" }] });
const morning = (day: number): LeaveEvent => ({
  kind: "leave", first: day, last: day, position: { from: 0, to: 240 }, share: 240, place: "morning", spans: [{ date: day, from: 0, to: 240, kind: "leave" }],
});
const holiday: HolidayEvent = { kind: "holiday", first: JUNE_14, last: JUNE_14, ruleId: "h", nameKey: "holiday.ascension-day", substitute: false };
const PLAN = { id: "p", revision: 1, period: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } } };
const of = (events: readonly (LeaveEvent | HolidayEvent)[], extra: Partial<IcsExport> = {}): IcsExport => ({
  plan: PLAN, placed: placeEvents(PLAN, events, DEFAULT_HALVES, "Europe/Berlin"), zone: "Europe/Berlin", leftOut: 0, unsaved: false, ...extra,
});

interface Asked {
  readonly options: IcsEventOptions;
  readonly halves: IcsHalves;
  readonly zone: string;
  readonly answer: (made: IcsExport | undefined) => Promise<void>;
}

/** Lets what waits for an answer, a hash or the press go on. */
const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 20; turn++) await new Promise<void>((resolve) => (globalThis as unknown as { setTimeout(run: () => void): void }).setTimeout(resolve));
};

/** An open dialog; `asked` are its requests, and `files` what it downloaded. */
function setup(options: { readonly crypto?: IdCrypto; readonly example?: boolean; readonly locale?: Locale } = {}) {
  const asked: Asked[] = [];
  const files: { readonly name: string; readonly text: string }[] = [];
  const page = {
    state: {} as object,
    shows: 1,
    example: options.example ?? false,
    halves: DEFAULT_HALVES,
    dead: false,
    locale: options.locale ?? "en",
    now: Date.UTC(2027, 0, 2, 3, 4, 5),
  };
  const dialog = new IcsDialogState({
    state: () => page.state,
    shows: () => page.shows,
    example: () => page.example,
    dead: () => page.dead,
    zone: () => "Europe/Berlin",
    halves: () => page.halves,
    setHalves: (halves) => (page.halves = halves),
    ask: (choices, halves, zone) =>
      new Promise((resolve) => {
        asked.push({ options: choices, halves, zone, answer: async (made) => (resolve(made), settle()) });
      }),
    download: (text, name) => files.push({ name, text }),
    crypto: options.crypto ?? browser.crypto,
    now: () => page.now,
    i18n: {
      t: (key, args) => String(new IntlMessageFormat(catalogs[page.locale === "de" ? "de" : "en"][key] ?? key, page.locale).format(args)),
      get locale() {
        return page.locale;
      },
    },
  });
  dialog.opened();
  const answer = async (made: IcsExport | undefined, at = asked.length - 1): Promise<void> => asked[at]?.answer(made);
  return { dialog, asked, files, page, answer };
}

/** An open dialog with the worker's answer. */
async function answered(made = of([whole(JUNE_14)]), options: Parameters<typeof setup>[0] = {}) {
  const all = setup(options);
  await all.answer(made);
  return all;
}

const uids = (text: string | undefined): string[] => [...(text ?? "").matchAll(/^UID:(.*)\r$/gm)].map((match) => match[1] ?? "");
const summaries = (text: string | undefined): string[] => [...(text ?? "").matchAll(/^SUMMARY:(.*)\r$/gm)].map((match) => match[1] ?? "");

describe("the choices", () => {
  it("start off, with the device's zone and half-day times, and ask at once", () => {
    const { dialog, asked } = setup();
    expect(dialog.choices).toEqual({ timed: false, stretches: false, holidays: false });
    expect(asked).toMatchObject([{ options: { timed: false, stretches: false, holidays: false }, halves: DEFAULT_HALVES, zone: "Europe/Berlin" }]);
    expect(dialog.busy).toBe(true);
    expect(dialog.preview).toBeUndefined();
    expect(dialog.zoneShown).toBe(false);
  });

  it("another plan behind the open dialog starts them afresh, and drops the export of the plan before", async () => {
    const { dialog, asked, files, page, answer } = await answered();
    dialog.choose("holidays", true);
    dialog.setZone("UTC");
    dialog.inputTitle("Away");
    const exported = dialog.export();
    page.state = {};
    page.shows += 1;
    dialog.refresh();
    expect(dialog.title).toBe("Leave");
    expect(dialog.zone).toBe("Europe/Berlin");
    expect(dialog.preview).toBeUndefined();
    expect(asked.at(-1)).toMatchObject({ options: { timed: false, stretches: false, holidays: false }, zone: "Europe/Berlin" });
    // The stopped worker of the plan before gives no answer.
    await answer(undefined, asked.length - 2);
    await answer(of([whole(JUNE_14)]));
    await exported;
    expect(files).toEqual([]);
    await dialog.export();
    expect(dialog.live?.kind).toBe("done");
    page.shows += 1;
    dialog.refresh();
    expect(dialog.live).toBeUndefined();
  });

  it("each change asks again; stretches count only for all-day events, and come back", () => {
    const { dialog, asked } = setup();
    dialog.choose("stretches", true);
    dialog.choose("holidays", true);
    dialog.choose("timed", true);
    expect(asked.at(-1)?.options).toEqual({ timed: true, stretches: false, holidays: true });
    dialog.choose("timed", false);
    expect(asked.at(-1)?.options).toEqual({ timed: false, stretches: true, holidays: true });
    dialog.setZone("UTC");
    expect(asked.at(-1)?.zone).toBe("UTC");
    expect(asked).toHaveLength(6);
  });

  it("live while their plan is on screen, also through a save as; another plan starts afresh", () => {
    const { dialog, asked, page } = setup();
    dialog.choose("holidays", true);
    dialog.setZone("UTC");
    dialog.inputTitle("Away");
    dialog.closed();
    page.state = {};
    dialog.opened();
    expect(dialog.title).toBe("Away");
    expect(asked.at(-1)).toMatchObject({ options: { holidays: true }, zone: "UTC" });
    dialog.closed();
    page.shows += 1;
    dialog.opened();
    expect(dialog.title).toBe("Leave");
    expect(asked.at(-1)).toMatchObject({ options: { timed: false, stretches: false, holidays: false }, zone: "Europe/Berlin" });
  });

  it("only valid half-day times ask and are kept", async () => {
    const { dialog, asked, page } = await answered();
    dialog.setTime("morningTo", "");
    expect(dialog.times.errors).toEqual({ morningTo: "empty" });
    expect(asked).toHaveLength(1);
    expect(page.halves).toEqual(DEFAULT_HALVES);
    dialog.setTime("morningTo", "11:30");
    expect(asked).toHaveLength(2);
    expect(asked[1]?.halves.morning).toEqual({ from: 480, to: 690 });
    dialog.defaultTimes();
    expect(asked[2]?.halves).toEqual(DEFAULT_HALVES);
    dialog.refresh();
    expect(asked).toHaveLength(3);
  });

  it("an invalid time is said once when the focus leaves, and dropped by a close", async () => {
    const { dialog } = await answered();
    dialog.leaveTimes();
    expect(dialog.live).toBeUndefined();
    dialog.setTime("morningTo", "");
    dialog.leaveTimes();
    expect(dialog.live).toEqual({ kind: "halvesKept" });
    dialog.closed();
    dialog.opened();
    expect(dialog.live).toBeUndefined();
    expect(dialog.times.errors).toEqual({});
  });

  it("another state of the plan, or other half-day times, ask again", async () => {
    const { dialog, asked, page } = await answered();
    dialog.refresh();
    expect(asked).toHaveLength(1);
    page.state = {};
    dialog.refresh();
    expect(asked).toHaveLength(2);
    page.halves = { morning: { from: 540, to: 720 }, afternoon: DEFAULT_HALVES.afternoon };
    dialog.refresh();
    expect(asked[2]?.halves).toEqual(page.halves);
    expect(dialog.times.fields.morningFrom).toBe("09:00");
  });
});

describe("the preview", () => {
  it("has the number, the first and the last day and the first event's title", async () => {
    const { dialog, answer } = await answered(of([morning(JUNE_14), whole(JUNE_14 + 1), { ...whole(JUNE_14 + 2), last: JUNE_14 + 9 }, whole(JUNE_14 + 4)], { leftOut: 2 }));
    expect(dialog.busy).toBe(false);
    expect(dialog.preview).toEqual({ count: 4, first: JUNE_14, last: JUNE_14 + 9, sample: "Leave (½, morning)" });
    expect(dialog.leftOut).toBe(2);
    expect(dialog.zoneShown).toBe(true);
    dialog.inputTitle("Away");
    expect(dialog.preview?.sample).toBe("Away (½, morning)");
    dialog.choose("holidays", true);
    await answer(of([holiday, whole(JUNE_14)]));
    expect(dialog.preview?.sample).toBe("Ascension Day");
    expect(dialog.zoneShown).toBe(false);
  });

  it("without events has the number only", async () => {
    const { dialog } = await answered(of([], { leftOut: 1 }));
    expect(dialog.preview).toMatchObject({ count: 0 });
    expect(dialog.leftOut).toBe(1);
  });

  it("keeps the old text until the answer, and drops a late answer to older choices", async () => {
    const { dialog, answer } = await answered();
    dialog.choose("timed", true);
    dialog.choose("timed", false);
    dialog.choose("holidays", true);
    expect(dialog.busy).toBe(true);
    expect(dialog.preview?.count).toBe(1);
    await answer(of([holiday, whole(JUNE_14)]), 3);
    expect(dialog.busy).toBe(false);
    await answer(of([]), 1);
    expect(dialog.preview?.count).toBe(2);
  });

  it("drops an answer that comes after the close", async () => {
    const { dialog, asked, answer } = setup();
    dialog.closed();
    await answer(of([whole(JUNE_14)]), 0);
    expect(dialog.preview).toBeUndefined();
    dialog.opened();
    expect(asked).toHaveLength(2);
    expect(dialog.preview).toBeUndefined();
  });

  it("says where the first save changes the ids", async () => {
    expect((await answered()).dialog.unsaved).toBeUndefined();
    expect((await answered(of([], { unsaved: true }))).dialog.unsaved).toBe("new");
    expect((await answered(of([], { unsaved: true }), { example: true })).dialog.unsaved).toBe("example");
  });
});

describe("the title", () => {
  it("starts as the preset, which follows the language until it is typed over", () => {
    const { dialog, page } = setup({ locale: "de" });
    expect(dialog.title).toBe("Urlaub");
    page.locale = "en";
    expect(dialog.title).toBe("Leave");
    dialog.inputTitle("Frei");
    page.locale = "de";
    expect(dialog.title).toBe("Frei");
    expect(setup({ example: true, locale: "de" }).dialog.title).toBe("Urlaub (Beispiel)");
  });

  it.each([
    ["", "empty"],
    [" ‮\n", "empty"],
    ["\u200d", "empty"],
    [" \u200b\u2060\ufeff\u00ad\u034f\u180e\u3000 ", "empty"],
    ["x".repeat(64), "long"],
    ["🌴".repeat(64), "long"],
  ])("%j is refused with the focus, until it is edited", async (title, reason) => {
    const { dialog, files } = await answered();
    dialog.inputTitle(title);
    expect(dialog.titleError).toBeUndefined();
    await dialog.export();
    expect(dialog.titleError).toBe(reason);
    expect(dialog.focus).toBe("title");
    expect(files).toEqual([]);
    dialog.inputTitle(`${title}x`);
    expect(dialog.titleError).toBeUndefined();
  });

  it("keeps its invisible characters beside visible ones, such as the joiner of an emoji sequence", async () => {
    const { dialog, files } = await answered();
    dialog.inputTitle("\u200d\u{1F468}\u200d\u{1F469}");
    await dialog.export();
    expect(summaries(files[0]?.text)).toEqual(["\u200d\u{1F468}\u200d\u{1F469}"]);
  });

  it("of the most characters goes out whole, whatever they are", async () => {
    const { dialog, files } = await answered(of([morning(JUNE_14)]));
    dialog.inputTitle("🌴".repeat(dialog.maxTitle));
    await dialog.export();
    expect((files[0]?.text ?? "").replaceAll("\r\n ", "")).toContain(`SUMMARY:${"🌴".repeat(63)} (½\\, morning)\r\n`);
  });

  it("is checked against the language that shows", async () => {
    const { dialog, page, files } = await answered(of([whole(JUNE_14)]), { locale: "de" });
    dialog.inputTitle("x".repeat(70));
    page.locale = "en";
    await dialog.export();
    expect(dialog.titleError).toBe("long");
    expect(files).toEqual([]);
    page.locale = "de";
    expect(dialog.titleError).toBeUndefined();
    await dialog.export();
    expect(files).toHaveLength(1);
  });

  it("is made safe in the file", async () => {
    const { dialog, files } = await answered();
    dialog.inputTitle("A\r\nEND:VEVENT;‮,B");
    await dialog.export();
    expect(summaries(files[0]?.text)).toEqual(["A END:VEVENT\\;\\,B"]);
  });
});

describe("the export", () => {
  it("downloads the file and says its name; the next press exports again", async () => {
    const { dialog, files } = await answered();
    await dialog.export();
    expect(files[0]?.name).toBe("Leave_2027.ics");
    expect(files[0]?.text).toContain("DTSTAMP:20270102T030405Z\r\n");
    expect(dialog.live).toEqual({ kind: "done", name: "Leave_2027.ics", large: false, fixed: true });
    expect(dialog.focus).toBeUndefined();
    const count = dialog.liveCount;
    await dialog.export();
    expect(files[1]).toEqual(files[0]);
    expect(dialog.liveCount).toBe(count + 1);
  });

  it("holds what the preview says, in the language that shows", async () => {
    const { dialog, files } = await answered(of([morning(JUNE_14), whole(JUNE_14 + 3)]), { locale: "de" });
    const preview = dialog.preview;
    await dialog.export();
    expect(summaries(files[0]?.text)).toEqual(["Urlaub (½\\, vormittags)", "Urlaub"]);
    expect(preview).toEqual({ count: 2, first: JUNE_14, last: JUNE_14 + 3, sample: "Urlaub (½, vormittags)" });
  });

  it("waits for the answer on its way, and presses meanwhile make one file", async () => {
    const { dialog, files, answer } = await answered();
    dialog.choose("holidays", true);
    const first = dialog.export();
    await dialog.export();
    expect(files).toEqual([]);
    await answer(of([holiday, whole(JUNE_14)]));
    await first;
    expect(files).toHaveLength(1);
    expect(summaries(files[0]?.text)).toEqual(["Ascension Day", "Leave"]);
  });

  it("is of the choices that show when the answer is there, all of one state", async () => {
    const { dialog, files, answer } = await answered();
    dialog.choose("holidays", true);
    const exported = dialog.export();
    dialog.choose("holidays", false);
    dialog.inputTitle("Away");
    await answer(of([holiday, whole(JUNE_14)]), 1);
    expect(files).toEqual([]);
    await answer(of([whole(JUNE_14)]), 2);
    await exported;
    expect(summaries(files[0]?.text)).toEqual(["Away"]);
    expect(files).toHaveLength(1);
  });

  it("checks the title and the times again once the answer is there", async () => {
    const { dialog, files, answer } = setup();
    const exported = dialog.export();
    dialog.inputTitle("");
    await answer(of([whole(JUNE_14)]));
    await exported;
    expect(dialog.titleError).toBe("empty");
    expect(files).toEqual([]);
  });

  it("with an invalid time moves the focus there, after the title", async () => {
    const { dialog, files } = await answered();
    dialog.setTime("afternoonTo", "");
    dialog.inputTitle("");
    await dialog.export();
    expect(dialog.focus).toBe("title");
    dialog.inputTitle("x");
    await dialog.export();
    expect(dialog.focus).toBe("times");
    expect(files).toEqual([]);
  });

  it("without events moves the focus to the preview", async () => {
    const { dialog, files } = await answered(of([]));
    await dialog.export();
    expect(dialog.focus).toBe("preview");
    expect(files).toEqual([]);
    expect(dialog.live).toBeUndefined();
  });

  it("ends with a close, and the next opening exports anew", async () => {
    const { dialog, files, answer } = setup();
    const exported = dialog.export();
    dialog.closed();
    dialog.opened();
    await answer(of([whole(JUNE_14)]), 0);
    await answer(of([whole(JUNE_14)]), 1);
    await exported;
    expect(files).toEqual([]);
    await dialog.export();
    expect(files).toHaveLength(1);
  });

  it.each<[string, (dialog: IcsDialogState) => void]>([
    ["a choice", (dialog) => dialog.choose("timed", true)],
    ["the zone", (dialog) => dialog.setZone("UTC")],
    ["the title", (dialog) => dialog.inputTitle("x")],
    ["a time", (dialog) => dialog.setTime("morningTo", "11:00")],
    ["Standardzeiten", (dialog) => dialog.defaultTimes()],
  ])("a change empties the live line: %s", async (_, change) => {
    const { dialog } = await answered();
    await dialog.export();
    expect(dialog.live?.kind).toBe("done");
    change(dialog);
    expect(dialog.live).toBeUndefined();
  });

  it("says that a file is larger than 1 MB, counted in UTF-8", async () => {
    const days = (count: number) => of(Array.from({ length: count }, (_, i) => whole(JUNE_14 + i)));
    const { dialog, files, page, answer } = await answered(days(2200));
    dialog.inputTitle("🌴".repeat(60));
    await dialog.export();
    expect(utf8Length(files[0]?.text ?? "")).toBeGreaterThan(LARGE_BYTES);
    expect(files[0]?.text.length).toBeLessThan(LARGE_BYTES);
    expect(dialog.live).toMatchObject({ large: true });
    page.state = {};
    dialog.refresh();
    await answer(days(1000));
    await dialog.export();
    expect(dialog.live).toMatchObject({ large: false });
  });
});

describe("a failed request", () => {
  it("shows no events, keeps the choices and asks again at the press", async () => {
    const { dialog, asked, files, answer } = await answered(of([morning(JUNE_14)], { leftOut: 1 }));
    dialog.choose("holidays", true);
    await answer(undefined);
    expect(dialog).toMatchObject({ failed: "other", busy: false, preview: undefined, leftOut: 0, zoneShown: true });
    expect(dialog.choices.holidays).toBe(true);
    const exported = dialog.export();
    expect(asked).toHaveLength(3);
    await answer(undefined);
    await exported;
    expect(dialog).toMatchObject({ failed: "other", failedCount: 2 });
    expect(files).toEqual([]);
    const again = dialog.export();
    await answer(of([holiday]));
    await again;
    expect(dialog.failed).toBeUndefined();
    expect(files).toHaveLength(1);
  });

  it("of the press says so once", async () => {
    const { dialog, asked, files, answer } = setup();
    const exported = dialog.export();
    await answer(undefined);
    await exported;
    expect(asked).toHaveLength(1);
    expect(dialog).toMatchObject({ failed: "other", failedCount: 1 });
    expect(files).toEqual([]);
  });
});

describe("a dead worker", () => {
  it("is said, also at each press, which asks no more", async () => {
    const { dialog, asked, files, page, answer } = setup();
    page.dead = true;
    await answer(undefined);
    expect(dialog).toMatchObject({ failed: "dead", failedCount: 1 });
    await dialog.export();
    expect(dialog).toMatchObject({ failed: "dead", failedCount: 2 });
    expect(asked).toHaveLength(1);
    expect(files).toEqual([]);
  });

  it("leaves the answer that is there to export", async () => {
    const { dialog, files, page } = await answered();
    page.dead = true;
    await dialog.export();
    expect(files).toHaveLength(1);
  });
});

describe("the preview's text", () => {
  it.each([
    ["de", 0, "Ein Termin am 14. Juni 2027, zum Beispiel „x“."],
    ["de", 11, "Ein Termin vom 14. Juni 2027 bis 25. Juni 2027, zum Beispiel „x“."],
    ["en", 0, "One event on 14 Jun 2027, for example “x”."],
    ["en", 11, "One event from 14 Jun 2027 to 25 Jun 2027, for example “x”."],
  ] as const)("of one event, %s, %i days longer", (locale, longer, text) => {
    const args = previewArgs({ count: 1, first: JUNE_14, last: JUNE_14 + longer, sample: "x" }, locale);
    expect(String(new IntlMessageFormat(catalogs[locale]["ics.preview"] ?? "", locale).format(args)).replace(/\u00a0/g, " ")).toBe(text);
  });
});

describe("without WebCrypto", () => {
  const random: IdCrypto = { getRandomValues: (array) => browser.crypto.getRandomValues(array) };

  it.each<[string, IdCrypto, boolean]>([
    ["no subtle", random, true],
    ["a digest that rejects", { ...random, subtle: { digest: () => Promise.reject(new Error("no")) } }, false],
  ])("%s: the ids are random, which the live line says", async (_, crypto, noHash) => {
    const { dialog, files } = await answered(of([morning(JUNE_14), whole(JUNE_14 + 1)]), { crypto });
    expect(dialog.noHash).toBe(noHash);
    await dialog.export();
    await dialog.export();
    expect(dialog.live).toMatchObject({ fixed: false });
    const [first = "", second = ""] = files.map(({ text }) => text);
    expect(new Set([...uids(first), ...uids(second)]).size).toBe(4);
    const without = (text: string): string => text.replace(/^UID:.*$/gm, "");
    expect(without(first)).toBe(without(second));
  });

  it("with it the ids are fixed", async () => {
    const { dialog, files } = await answered();
    expect(dialog.noHash).toBe(false);
    await dialog.export();
    await dialog.export();
    expect(uids(files[0]?.text)).toEqual(uids(files[1]?.text));
    expect(dialog.live).toMatchObject({ fixed: true });
  });
});
