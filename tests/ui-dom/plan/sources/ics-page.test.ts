// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Problem } from "../../../../src/engine/counting/plan.ts";
import { dayFromIso } from "../../../../src/engine/days.ts";
import type { EditFailure } from "../../../../src/engine/file/edit.ts";
import { DEFAULT_HALVES, type IcsHalves, type IcsSkip } from "../../../../src/engine/file/ics.ts";
import type { IcsChoice } from "../../../../src/engine/file/ics-source.ts";
import { LIMITS } from "../../../../src/engine/file/limits.ts";
import de from "../../../../src/ui/i18n/de.json";
import en from "../../../../src/ui/i18n/en.json";
import { IcsPageState } from "../../../../src/ui/plan/sources/ics-page.svelte.ts";
import { OtherPlanPageState } from "../../../../src/ui/plan/sources/other-page.svelte.ts";
import type { SourceResult } from "../../../../src/ui/plan/sources/results.ts";
import { SourcesPage, type PickedFile } from "../../../../src/ui/plan/sources/sources.svelte.ts";
import type { IcsAddSetup, IcsGroupView, IcsReadOptions, IcsReadOutcome, OtherPlanReadOutcome, SourceMeta } from "../../../../src/ui/worker/protocol.ts";

const catalog: Record<string, string> = de;

/** The German catalog's text, as the page shows it. */
function t(key: string, args?: Record<string, string | number>): string {
  const message = catalog[key];
  if (message === undefined) throw new Error(`No message ${key}`);
  return String(new IntlMessageFormat(message, "de").format(args));
}

const day = (iso: string): number => dayFromIso(iso);

/** A group of one all-day event; `undefined` in `rest` leaves a key out. */
const group = (name: string, rest: { readonly [K in keyof IcsGroupView]?: IcsGroupView[K] | undefined } = {}): IcsGroupView =>
  Object.fromEntries(
    Object.entries({ name, count: 1, first: day("2027-03-10"), last: day("2027-03-10"), timed: false, expanded: false, suggested: "full", repeats: false, ...rest }).filter(
      ([, value]) => value !== undefined,
    ),
  ) as unknown as IcsGroupView;

// A read with all-day groups and every kind of timed group the lines tell apart.
const GROUPS: readonly IcsGroupView[] = [
  group("Herbstferien", { count: 2, first: day("2026-11-02"), last: day("2027-03-12") }),
  group("Schließtag", { repeats: true }),
  group("Zahnarzt", { timed: true, suggested: "start", times: { from: 480, to: 690 } }),
  group("Sportfest", { timed: true, suggested: undefined, offHalf: { from: 660, to: 900 }, times: { from: 660, to: 900 } }),
  group("Elternabend", { timed: true, suggested: undefined, offHalf: { from: 1170, to: 1260 }, times: { from: 1170, to: 1260 } }),
  group("Frühdienst", { timed: true, suggested: undefined, offHalf: { from: 360, to: 450 }, times: { from: 360, to: 450 } }),
  group("Berufsschule", { timed: true, suggested: undefined, times: { from: 480, to: 690 } }),
  group("Erinnerung", { timed: true, suggested: undefined }),
];

const source = (id: string, slot = 1): SourceMeta => ({ id, name: id, type: "info", color: { slot: `accent-${String(slot)}` }, visible: true });

const file = (name: string, text = "BEGIN:VCALENDAR", size = text.length): PickedFile & { reads: number } => {
  const picked = {
    name,
    size,
    reads: 0,
    text: () => {
      picked.reads++;
      return Promise.resolve(text);
    },
  };
  return picked;
};

interface Options {
  readonly sources?: readonly SourceMeta[];
  readonly outcome?: IcsReadOutcome;
  readonly minUnit?: number;
  readonly answer?: boolean | EditFailure;
  readonly uncovered?: number;
  /** The worker's reads after the first, in place of `outcome`: each call's answer. */
  readonly reread?: (options: IcsReadOptions) => Promise<IcsReadOutcome | undefined>;
  /** The worker's reads with a text, in place of `outcome`: each call's answer. */
  readonly first?: (options: IcsReadOptions) => Promise<IcsReadOutcome | undefined>;
  /** The worker's reads of another plan, on the dialog's page for another plan's leave. */
  readonly otherRead?: (text: string) => Promise<OtherPlanReadOutcome | undefined>;
  /** The fake add answers once this settles. */
  readonly addGate?: Promise<void>;
  /** The document on screen is a rule set. */
  readonly ruleSet?: boolean;
}

/** The two page states on a plan whose sources the fake add changes as the worker would. */
function setup(options: Options = {}) {
  let sources = [...(options.sources ?? [])];
  let problems: Problem[] = [];
  const reads: IcsReadOptions[] = [];
  let halves: IcsHalves = DEFAULT_HALVES;
  const adds: { choices: readonly IcsChoice[]; setup: IcsAddSetup; names: { de: string; en: string } }[] = [];
  const list = new SourcesPage({
    sources: () => sources,
    lang: () => "de",
    edit: () => Promise.resolve(true),
    resultText: (result: SourceResult) => `text:${JSON.stringify(result)}`,
  });
  const ics = new IcsPageState(
    {
      sources: () => sources,
      minUnit: () => options.minUnit ?? 240,
      problems: () => problems,
      period: () => ({ from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } }),
      zone: () => "Europe/Berlin",
      halves: () => halves,
      setHalves: (times) => {
        halves = times;
      },
      read: (read) => {
        reads.push(read);
        if (read.text === undefined && options.reread !== undefined) return options.reread(read);
        if (read.text !== undefined && options.first !== undefined) return options.first(read);
        return Promise.resolve(options.outcome ?? { ok: true, calendarName: "Kita", groups: GROUPS, skipped: [] });
      },
      add: async (choices, added, names) => {
        adds.push({ choices, setup: added, names });
        await options.addGate;
        const answer = options.answer ?? true;
        if (answer !== true) return Promise.resolve(answer);
        const id = added.name.toLowerCase();
        sources = [...sources, { id, name: added.name, type: added.type, color: added.color, visible: true }];
        problems = Array.from({ length: options.uncovered ?? 0 }, (_, index) => ({ code: "uncoveredNeed", day: day("2027-03-10") + index, sourceIds: [id] }));
        return Promise.resolve(true);
      },
      t,
      locale: () => "de",
      ruleSet: () => options.ruleSet ?? false,
    },
    list,
  );
  const otherTexts: string[] = [];
  const other = new OtherPlanPageState(
    {
      sources: () => sources,
      read: (text) => {
        otherTexts.push(text);
        return options.otherRead?.(text) ?? Promise.resolve(undefined);
      },
      add: () => Promise.resolve(true),
      replace: () => Promise.resolve(true),
      toIcs: (picked) => void ics.pick(picked),
      periodText: (period) => String(period.from.year),
      t,
      locale: () => "de",
    },
    list,
  );
  list.reset();
  ics.reset();
  other.reset();
  /** A new opening of the dialog. */
  const reopen = (): void => {
    list.reset();
    ics.reset();
    other.reset();
  };
  /** Another tab sets the half-day times. */
  const halvesElsewhere = (times: IcsHalves): void => {
    halves = times;
    ics.halvesChanged();
  };
  /** Another tab sets the half-day times while the page isn't on screen, so its effect doesn't run. */
  const halvesHidden = (times: IcsHalves): void => {
    halves = times;
  };
  return { list, ics, other, otherTexts, reopen, reads, adds, sources: () => sources, halves: () => halves, halvesElsewhere, halvesHidden };
}

const checked = (ics: IcsPageState): string[] => [...ics.choices].filter(([, choice]) => choice.checked).map(([name]) => name);

describe("the first read", () => {
  it("opens the page with the all-day groups checked and the timed ones not, in two lists, with the focus on the heading", async () => {
    const { list, ics, reads } = setup();
    await ics.pick(file("Kita.ics"));
    // The preset months: the plan period with 60 days on either side, in whole months.
    expect(reads).toEqual([
      {
        text: "BEGIN:VCALENDAR",
        zone: "Europe/Berlin",
        from: { year: 2026, month: 11 },
        to: { year: 2028, month: 2 },
        halves: { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } },
      },
    ]);
    expect(list.page).toBe("ics");
    expect(ics.focus).toBe("heading");
    expect(ics.heading).toBe("Termine aus „Kita.ics“");
    expect(checked(ics)).toEqual(["Herbstferien", "Schließtag"]);
    expect(ics.lists.map((item) => [item.kind, item.groups.map((entry) => entry.name)])).toEqual([
      ["allDay", ["Herbstferien", "Schließtag"]],
      ["timed", ["Zahnarzt", "Sportfest", "Elternabend", "Frühdienst", "Berufsschule", "Erinnerung"]],
    ]);
    // The name from X-WR-CALNAME, the colour in the first slot no source uses.
    expect(ics.name).toBe("Kita");
    expect(ics.type).toBeUndefined();
  });

  it("has one list when the read has one kind, and names the file without its extension when it has no calendar name", async () => {
    const { ics } = setup({ outcome: { ok: true, groups: [GROUPS[0]!], skipped: [] } });
    await ics.pick(file("Ferien Bayern.ics"));
    expect(ics.lists.map((item) => item.kind)).toEqual(["allDay"]);
    expect(ics.name).toBe("Ferien Bayern");
  });

  it("presets the colour to the first slot no source uses, and notes a source of the same name", async () => {
    const { ics } = setup({ sources: [source("Kita", 1), source("b", 2)] });
    await ics.pick(file("Kita.ics"));
    expect(ics.color).toBe("accent-3");
    expect(ics.sameName).toBe("„Kita“ enthält vielleicht schon Termine aus dieser Datei.");
  });

  it("refuses a file over the limit before reading it", async () => {
    const { list, ics, reads } = setup();
    const big = file("Gross.ics", "x", LIMITS.icsBytes + 1);
    await ics.pick(big);
    expect(big.reads).toBe(0);
    expect(reads).toEqual([]);
    expect(list.page).toBe("list");
    expect(list.refusal).toBe("Die Datei ist größer als 5 MB.");
    expect(list.focus).toBe("refusal");
  });

  it("refuses a file that isn't iCal, and says where a plan file belongs", async () => {
    const notIcs = setup({ outcome: { ok: false, refusal: "notIcs" } });
    await notIcs.ics.pick(file("Notizen.txt"));
    expect(notIcs.list.refusal).toBe("Das ist keine iCal-Datei (.ics).");
    await notIcs.ics.pick(file("Partner.urlaub.json"));
    expect(notIcs.list.refusal).toBe("Das ist keine iCal-Datei (.ics). Einen Plan fügst du mit „Urlaub aus anderem Plan…“ hinzu.");
    const many = setup({ outcome: { ok: false, refusal: "tooManyEvents" } });
    await many.ics.pick(file("Arbeit.ics"));
    expect(many.list.refusal).toBe("„Arbeit.ics“ hat zu viele Termine für den Import. Exportiere aus deinem Kalender nur den Zeitraum, den du brauchst.");
    expect(many.list.page).toBe("list");
  });

  it("says when the file is a leave export of restlos, and preselects nothing", async () => {
    const { ics } = setup({ outcome: { ok: true, calendarName: "Urlaub 2028", groups: [GROUPS[0]!], skipped: [], own: true } });
    expect(ics.ownExport).toBeUndefined();
    await ics.pick(file("Urlaub_2028.ics"));
    expect(ics.ownExport).toBe("„Urlaub_2028.ics“ ist ein Urlaubsexport von restlos. Ist es dein eigener Urlaub aus einem anderen Plan, nimm „Urlaub aus anderem Plan…“.");
    expect(ics.type).toBeUndefined();
    ics.setType("info");
    await ics.add();
    ics.again();
    expect(ics.ownExport).toBe("„Urlaub_2028.ics“ ist ein Urlaubsexport von restlos. Ist es dein eigener Urlaub aus einem anderen Plan, nimm „Urlaub aus anderem Plan…“.");
    const other = setup();
    await other.ics.pick(file("Kita.ics"));
    expect(other.ics.ownExport).toBeUndefined();
  });

  it("opens from the refusal of another calendar in Urlaub aus anderem Plan… with the file read there", async () => {
    const { list, ics, other, reads } = setup({ otherRead: () => Promise.resolve({ ok: false, refusal: { code: "notOwnIcs" } }) });
    const picked = file("Kita.ics", "BEGIN:VCALENDAR\r\nX-WR-CALNAME:Kita\r\nEND:VCALENDAR");
    await other.pick(picked);
    expect(list.refusalAction?.label).toBe("Als iCal-Datei hinzufügen…");
    list.refusalAction?.run();
    await settle();
    expect(picked.reads).toBe(1);
    expect(reads.at(-1)).toMatchObject({ text: "BEGIN:VCALENDAR\r\nX-WR-CALNAME:Kita\r\nEND:VCALENDAR" });
    expect(list.page).toBe("ics");
    expect(ics.file).toBe("Kita.ics");
    expect(ics.focus).toBe("heading");
    expect(list.refusal).toBeUndefined();
    expect(list.refusalAction).toBeUndefined();
  });

  it("refuses a file without events the app can add, with what it skipped", async () => {
    const skipped: IcsSkip[] = [
      { reason: "todo", name: "Einkaufen", count: 3 },
      { reason: "cancelled", name: "Treffen", count: 1 },
      ...["A", "B", "C", "D", "E", "F", "G"].map((name) => ({ reason: "badDate" as const, name, count: 1 })),
    ];
    const { list, ics } = setup({ outcome: { ok: true, groups: [], skipped } });
    await ics.pick(file("Aufgaben.ics"));
    expect(list.page).toBe("list");
    expect(list.refusal).toBe("In „Aufgaben.ics“ gibt es keine Termine, die die App übernehmen kann.");
    expect(list.refusalDetails).toEqual([
      "3 Aufgaben",
      "Ein abgesagter Termin",
      "7 Termine, die die App nicht lesen kann: A, B, C, D, E und 2 weitere",
    ]);
  });
});

describe("the groups", () => {
  it("checks and unchecks all of one list with Alle and Keine", async () => {
    const { ics } = setup();
    await ics.pick(file("Kita.ics"));
    ics.all("timed");
    expect(checked(ics)).toHaveLength(8);
    ics.none("allDay");
    expect(checked(ics)).toEqual(["Zahnarzt", "Sportfest", "Elternabend", "Frühdienst", "Berufsschule", "Erinnerung"]);
    ics.none("timed");
    expect(checked(ics)).toEqual([]);
  });

  it("says how many events, whether they repeat and when", async () => {
    const { ics } = setup();
    await ics.pick(file("Kita.ics"));
    const lines = (name: string): readonly string[] => ics.lines(ics.groups.find((entry) => entry.name === name)!);
    expect(lines("Herbstferien")).toEqual(["2 Termine · 2. Nov. 2026 – 12. März 2027"]);
    expect(lines("Schließtag")).toEqual(["Ein Termin, wiederholt sich · 10. März 2027"]);
  });

  it("says when a group's repeats were expanded to dates for the chosen months", () => {
    const { ics } = setup();
    expect(ics.lines(group("Probe", { count: 3, last: day("2027-03-24"), expanded: true, repeats: true }))).toEqual([
      "3 Termine, wiederholt sich, nur in den gewählten Monaten · 10. März 2027 – 24. März 2027",
    ]);
    expect(ics.lines(group("Probe", { repeats: true }))).toEqual(["Ein Termin, wiederholt sich · 10. März 2027"]);
    const english = (repeats: string): string =>
      String(new IntlMessageFormat(en["sources.ics.count"], "en").format({ count: 3, number: "3", repeats, same: "no", first: "Mar 10, 2027", last: "Mar 24, 2027" }));
    expect(english("expanded")).toBe("3 events, repeats, only in the chosen months · Mar 10, 2027 – Mar 24, 2027");
    expect(english("yes")).toBe("3 events, repeats · Mar 10, 2027 – Mar 24, 2027");
  });

  it("says why a timed group isn't chosen, with its times, and why it suggests no extent", async () => {
    const { ics } = setup();
    await ics.pick(file("Kita.ics"));
    const notes = (name: string): readonly string[] => ics.lines(ics.groups.find((entry) => entry.name === name)!).slice(1);
    expect(notes("Zahnarzt")).toEqual(["Termine mit Uhrzeit, zum Beispiel 08:00–11:30, darum nicht ausgewählt."]);
    expect(notes("Sportfest")).toEqual([
      "Termine mit Uhrzeit, zum Beispiel 11:00–15:00, darum nicht ausgewählt.",
      "Uhrzeit 11:00–15:00 passt zu keinem halben Tag.",
    ]);
    expect(notes("Elternabend")).toEqual([
      "Termine mit Uhrzeit, zum Beispiel 19:30–21:00, darum nicht ausgewählt.",
      "Uhrzeit 19:30–21:00 liegt außerhalb der Halbtagszeiten.",
    ]);
    expect(notes("Frühdienst")).toEqual([
      "Termine mit Uhrzeit, zum Beispiel 06:00–07:30, darum nicht ausgewählt.",
      "Uhrzeit 06:00–07:30 liegt außerhalb der Halbtagszeiten.",
    ]);
    // Suggestions that differ: the extent starts at a full day.
    expect(notes("Berufsschule")).toEqual([
      "Termine mit Uhrzeit, zum Beispiel 08:00–11:30, darum nicht ausgewählt.",
      "Die Termine liegen zu verschiedenen Tageszeiten.",
    ]);
    ics.setType("needed");
    expect(ics.extentOf(ics.groups.find((entry) => entry.name === "Berufsschule")!)).toBe("full");
    expect(ics.extentOf(ics.groups.find((entry) => entry.name === "Zahnarzt")!)).toBe("start");
    // No times: an event of no length, or one over several days.
    expect(notes("Erinnerung")).toEqual(["Termine mit Uhrzeit, darum nicht ausgewählt.", "Die Uhrzeit passt zu keinem halben Tag."]);
  });

  it("drops why a timed group isn't chosen once it is checked", async () => {
    const { ics } = setup();
    await ics.pick(file("Kita.ics"));
    const notes = (name: string): readonly string[] => ics.lines(ics.groups.find((entry) => entry.name === name)!).slice(1);
    ics.setChecked("Zahnarzt", true);
    ics.setChecked("Erinnerung", true);
    expect(notes("Zahnarzt")).toEqual(["Termine mit Uhrzeit, zum Beispiel 08:00–11:30."]);
    expect(notes("Erinnerung")).toEqual(["Termine mit Uhrzeit.", "Die Uhrzeit passt zu keinem halben Tag."]);
    ics.setChecked("Zahnarzt", false);
    expect(notes("Zahnarzt")).toEqual(["Termine mit Uhrzeit, zum Beispiel 08:00–11:30, darum nicht ausgewählt."]);
  });

  it("keeps a hand-chosen extent through a type without extents and back", async () => {
    const { ics } = setup();
    await ics.pick(file("Kita.ics"));
    const ferien = ics.groups[0]!;
    expect(ics.hasExtent).toBe(false);
    ics.setType("needed");
    expect(ics.hasExtent).toBe(true);
    ics.setExtent("Herbstferien", "start");
    ics.setType("info");
    expect(ics.hasExtent).toBe(false);
    ics.setChecked("Herbstferien", false);
    ics.setChecked("Herbstferien", true);
    ics.setType("needed");
    expect(ics.extentOf(ferien)).toBe("start");
    expect(ics.choices.get("Herbstferien")).toEqual({ checked: true, extent: "start", byHand: true });
  });

  it("shows no extent for Pflichturlaub in a plan without half days, and adds full days", async () => {
    const { ics, adds } = setup({ minUnit: 480 });
    await ics.pick(file("Kita.ics"));
    ics.setType("needed");
    expect(ics.hasExtent).toBe(true);
    expect(ics.wholeDays).toBeUndefined();
    ics.setChecked("Zahnarzt", true);
    ics.setType("mandatory");
    expect(ics.hasExtent).toBe(false);
    expect(ics.wholeDays).toBe("In diesem Plan gibt es keine halben Tage: Pflichturlaub zählt hier immer als ganzer Tag.");
    await ics.add();
    expect(adds[0]?.choices).toEqual([
      { name: "Herbstferien", extent: "full" },
      { name: "Schließtag", extent: "full" },
      { name: "Zahnarzt", extent: "full" },
    ]);
  });
});

describe("a group of a source's file", () => {
  // Groups whose events carry their share, as a source's file of restlos writes them.
  const EXPORTED: readonly IcsGroupView[] = [
    group("Brückentag", { timed: true, suggested: "start", times: { from: 480, to: 720 }, exported: { take: 240, part: "start" } }),
    group("Kita", { timed: true, suggested: undefined, exported: { take: "mixed", part: "mixed" } }),
    group("Betriebsurlaub", { exported: { take: 480 } }),
    group("Spät", { exported: { take: 120 } }),
    group("Frei", { exported: { take: 0 } }),
    group("Nachmittag", { exported: { take: 240, part: "end" } }),
    group("Herbstferien"),
  ];
  const outcome: IcsReadOutcome = { ok: true, calendarName: "Betrieb", groups: EXPORTED, skipped: [] };
  const named = (ics: IcsPageState, name: string) => ics.groups.find((entry) => entry.name === name)!;

  it("offers Wie exportiert first, with the share as the page writes it, and suggests it; the meaning stays unchosen", async () => {
    const { ics } = setup({ outcome });
    await ics.pick(file("Betrieb.ics"));
    expect(ics.type).toBeUndefined();
    ics.setType("mandatory");
    expect(ics.extentsOf(named(ics, "Brückentag"))).toEqual(["exported", "full", "start", "end"]);
    expect(ics.extentsOf(named(ics, "Herbstferien"))).toEqual(["full", "start", "end"]);
    expect(EXPORTED.slice(0, 6).map((entry) => ics.exportedLabel(entry))).toEqual([
      "Wie exportiert (½, vormittags)",
      "Wie exportiert (verschieden)",
      "Wie exportiert (ganzer Tag)",
      "Wie exportiert (¼)",
      "Wie exportiert (nicht frei)",
      "Wie exportiert (½, nachmittags)",
    ]);
    // A holiday's share of nothing frees no time.
    expect(new IntlMessageFormat(en["sources.ics.exportedExtent"], "en").format({ kind: "none", share: "0" })).toBe("As exported (not off)");
    for (const entry of EXPORTED.slice(0, 6)) expect(ics.extentOf(entry)).toBe("exported");
    expect(ics.extentOf(named(ics, "Herbstferien"))).toBe("full");
  });

  it("adds a group as exported, or with the extent chosen by hand, and full days for Pflichturlaub without half days", async () => {
    const { ics, adds } = setup({ outcome });
    await ics.pick(file("Betrieb.ics"));
    ics.setType("needed");
    ics.all("timed");
    ics.setExtent("Spät", "full");
    await ics.add();
    expect(adds[0]?.choices).toEqual([
      { name: "Brückentag", extent: "exported" },
      { name: "Kita", extent: "exported" },
      { name: "Betriebsurlaub", extent: "exported" },
      { name: "Spät", extent: "full" },
      { name: "Frei", extent: "exported" },
      { name: "Nachmittag", extent: "exported" },
      { name: "Herbstferien", extent: "full" },
    ]);
    const whole = setup({ outcome, minUnit: 480 });
    await whole.ics.pick(file("Betrieb.ics"));
    whole.ics.setType("mandatory");
    await whole.ics.add();
    expect(whole.adds[0]?.choices.every((choice) => choice.extent === "full")).toBe(true);
  });
});

describe("Hinzufügen", () => {
  it("asks for the type first, then for a group, and sends nothing until both are there", async () => {
    const { ics, adds } = setup();
    await ics.pick(file("Kita.ics"));
    await ics.add();
    expect(ics.typeError).toBe("Wähle aus, was die Termine bedeuten.");
    expect(ics.focus).toBe("type");
    ics.setType("info");
    expect(ics.typeError).toBeUndefined();
    ics.none("allDay");
    await ics.add();
    expect(ics.groupError).toBe("Wähle mindestens eine Gruppe.");
    expect(ics.focus).toBe("group");
    expect(adds).toEqual([]);
    ics.setChecked("Zahnarzt", true);
    expect(ics.groupError).toBeUndefined();
  });

  it("with groups, the meaning still comes first", async () => {
    const { ics, adds } = setup();
    await ics.pick(file("Kita.ics"));
    await ics.add();
    expect(ics.typeError).toBe("Wähle aus, was die Termine bedeuten.");
    expect(ics.focus).toBe("type");
    expect(ics.noneError).toBe(false);
    expect(adds).toEqual([]);
  });

  it("an add of an earlier opening changes nothing in the current one", async () => {
    let release: () => void = () => undefined;
    const { list, ics, adds, reopen } = setup({ addGate: new Promise((resolve) => (release = resolve)) });
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    const adding = ics.add();
    await settle();
    expect(adds).toHaveLength(1);
    const finished = list.finish();
    reopen();
    release();
    await adding;
    expect(list.page).toBe("list");
    expect(list.focus).toBeUndefined();
    expect(ics.focus).toBeUndefined();
    expect(list.live).toBe("");
    expect(ics.againFile).toBeUndefined();
    // The result goes to the earlier opening's close.
    expect(await finished).toEqual({ kind: "added", name: "Kita" });
    expect(await list.finish()).toBeUndefined();
  });

  it.each([
    ["a limit's refusal", "entries"],
    ["a name the worker refuses", "name"],
  ] as const)("%s from an earlier opening's add shows nothing in the current one", async (_label, answer) => {
    let release: () => void = () => undefined;
    const { list, ics, adds, reopen } = setup({ answer, addGate: new Promise((resolve) => (release = resolve)) });
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    const adding = ics.add();
    await settle();
    expect(adds).toHaveLength(1);
    const finished = list.finish();
    reopen();
    release();
    await adding;
    expect(list.page).toBe("list");
    expect(list.refusal).toBeUndefined();
    expect(list.focus).toBeUndefined();
    expect(ics.nameError).toBeUndefined();
    expect(ics.focus).toBeUndefined();
    expect(list.live).toBe("");
    expect(await finished).toBeUndefined();
  });

  it("asks for a name", async () => {
    const { ics, adds } = setup();
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    ics.inputName("  ");
    await ics.add();
    expect(ics.nameError).toBe("empty");
    expect(ics.focus).toBe("name");
    expect(adds).toEqual([]);
  });

  it("adds the checked groups as one source, back on the list with the new row focused and the result stated", async () => {
    const { list, ics, adds } = setup({ sources: [source("a", 1)] });
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    await ics.add();
    expect(adds).toEqual([
      {
        choices: [
          { name: "Herbstferien", extent: "full" },
          { name: "Schließtag", extent: "full" },
        ],
        setup: { type: "info", name: "Kita", color: { slot: "accent-2" } },
        names: { de: "Kita", en: "Kita" },
      },
    ]);
    expect(list.page).toBe("list");
    expect(list.focus).toEqual({ row: "kita", control: "visible" });
    expect(list.last).toEqual({ kind: "added", name: "Kita" });
    expect(list.live).toBe(`text:${JSON.stringify({ kind: "added", name: "Kita" })}`);
  });

  it("counts the days of an added need that still lack time off", async () => {
    const { list, ics } = setup({ uncovered: 2 });
    await ics.pick(file("Kita.ics"));
    ics.setType("needed");
    ics.setChecked("Zahnarzt", true);
    await ics.add();
    expect(list.last).toEqual({ kind: "added", name: "Kita", uncovered: 2 });
  });

  it("shows a limit's refusal at the top of the page, with the focus on it, and stays on the page", async () => {
    const { list, ics } = setup({ answer: "entries" });
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    await ics.add();
    expect(list.page).toBe("ics");
    expect(list.refusal).toBe("Die Quelle hätte mehr als 2.000 Einträge. Wähle weniger Gruppen.");
    expect(list.focus).toBe("refusal");
    expect(list.last).toBeUndefined();
  });

  it("Abbrechen goes back to the list, with the focus on the button that opened the page", async () => {
    const { list, ics, adds } = setup();
    await ics.pick(file("Kita.ics"));
    ics.cancel();
    expect(list.page).toBe("list");
    expect(list.focus).toEqual({ adder: "ics" });
    expect(adds).toEqual([]);
  });
});

describe("a second pass over the same file", () => {
  it("starts the added groups unchecked, names their source, and presets the name to the calendar and the type", async () => {
    const { list, ics, reads } = setup();
    expect(ics.againFile).toBeUndefined();
    await ics.pick(file("Kita.ics"));
    ics.setType("needed");
    await ics.add();
    expect(ics.againFile).toBe("Kita.ics");
    ics.again();
    // The file is read once: the page shows the kept read again.
    expect(reads).toHaveLength(1);
    expect(list.page).toBe("ics");
    expect(checked(ics)).toEqual([]);
    expect(ics.lines(ics.groups[0]!)).toContain("Schon in „Kita“");
    expect(ics.lines(ics.groups[2]!)).not.toContain("Schon in „Kita“");
    // The same-name notice gives way to the group lines.
    expect(ics.sameName).toBeUndefined();
    expect(ics.name).toBe("Kita");
    ics.setType("info");
    expect(ics.name).toBe("Kita – Nur anzeigen");
    ics.setType("holiday");
    expect(ics.name).toBe("Kita – Arbeitsfrei wie ein Feiertag");
    ics.inputName("Kita Termine");
    ics.setType("info");
    expect(ics.name).toBe("Kita Termine");
    ics.cancel();
    expect(list.focus).toEqual({ adder: "again" });
  });

  it("is offered only while the file has groups not yet added, and not after another file's read or a new opening", async () => {
    const { ics } = setup();
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    ics.all("timed");
    await ics.add();
    expect(ics.againFile).toBeUndefined();
    const second = setup();
    await second.ics.pick(file("Kita.ics"));
    second.ics.setType("info");
    await second.ics.add();
    expect(second.ics.againFile).toBe("Kita.ics");
    second.ics.reset();
    expect(second.ics.againFile).toBeUndefined();
  });
});

/** A read the test answers by hand. */
function deferred(): { reread: (options: IcsReadOptions) => Promise<IcsReadOutcome | undefined>; answer: (outcome: IcsReadOutcome) => Promise<void>; waiting: () => number } {
  const answers: ((outcome: IcsReadOutcome) => void)[] = [];
  return {
    reread: () => new Promise((resolve) => answers.push(resolve)),
    answer: async (outcome) => {
      answers.shift()?.(outcome);
      await settle();
    },
    waiting: () => answers.length,
  };
}

/** Lets the page's promises run. */
async function settle(): Promise<void> {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

/** Answers every re-read with the outcomes in turn, the last one again once they run out. */
function answers(...outcomes: IcsReadOutcome[]): (options: IcsReadOptions) => Promise<IcsReadOutcome> {
  return () => Promise.resolve(outcomes.length > 1 ? outcomes.shift()! : outcomes[0]!);
}

const read = (groups: readonly IcsGroupView[], skipped: readonly IcsSkip[] = []): IcsReadOutcome => ({ ok: true, calendarName: "Kita", groups, skipped });

describe("re-reads", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("coalesces option changes during a read into one more read with the newest options; Hinzufügen waits", async () => {
    const worker = deferred();
    const { ics, reads, adds } = setup({ reread: worker.reread });
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    ics.setMonth("to", "year", 2029);
    expect(ics.reading).toBe(true);
    expect(reads.at(-1)).toEqual({ zone: "Europe/Berlin", from: { year: 2026, month: 11 }, to: { year: 2029, month: 2 }, halves: DEFAULT_HALVES });
    await ics.add();
    expect(adds).toEqual([]);
    ics.setZone("America/New_York");
    ics.setMonth("from", "year", 2025);
    ics.setZone("Asia/Tokyo");
    expect(reads).toHaveLength(2);
    await worker.answer(read(GROUPS));
    expect(reads).toHaveLength(3);
    expect(reads.at(-1)).toEqual({ zone: "Asia/Tokyo", from: { year: 2025, month: 11 }, to: { year: 2029, month: 2 }, halves: DEFAULT_HALVES });
    expect(ics.reading).toBe(true);
    await worker.answer(read(GROUPS));
    expect(reads).toHaveLength(3);
    expect(ics.reading).toBe(false);
    await ics.add();
    expect(adds).toHaveLength(1);
  });

  it("says after 0.5 s without an answer that the file is read again, then what changed", async () => {
    vi.useFakeTimers();
    const worker = deferred();
    const { list, ics } = setup({ reread: worker.reread });
    await ics.pick(file("Kita.ics"));
    ics.setZone("Asia/Tokyo");
    await vi.advanceTimersByTimeAsync(499);
    expect(list.live).toBe("");
    await vi.advanceTimersByTimeAsync(1);
    expect(list.live).toBe("Die Datei wird neu gelesen…");
    await worker.answer(read(GROUPS));
    expect(list.live).toBe("Keine Gruppe hat sich geändert.");
  });

  it("says on the list after 0.5 s that a picked file is being read", async () => {
    vi.useFakeTimers();
    let answer: (outcome: IcsReadOutcome) => void = () => undefined;
    const list = new SourcesPage({ sources: () => [], lang: () => "de", edit: () => Promise.resolve(true), resultText: () => "" });
    const ics = new IcsPageState(
      {
        sources: () => [],
        minUnit: () => 240,
        problems: () => [],
        period: () => ({ from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } }),
        zone: () => "Europe/Berlin",
        halves: () => DEFAULT_HALVES,
        setHalves: () => undefined,
        read: () => new Promise((resolve) => (answer = resolve)),
        add: () => Promise.resolve(true),
        t,
        locale: () => "de",
      },
      list,
    );
    const picking = ics.pick(file("Kita.ics"));
    await vi.advanceTimersByTimeAsync(500);
    expect(list.live).toBe("„Kita.ics“ wird gelesen…");
    answer(read(GROUPS));
    await picking;
    expect(list.page).toBe("ics");
    expect(list.live).toBe("");
  });

  it("keeps the old groups after a refused re-read; Hinzufügen focuses the first month and sends nothing until a re-read succeeds", async () => {
    const { ics, adds, reads } = setup({ reread: answers({ ok: false, refusal: "tooManyEvents" }, read(GROUPS.slice(0, 3))) });
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    ics.setMonth("from", "year", 2020);
    await settle();
    expect(ics.groups).toBe(GROUPS);
    expect(ics.monthsError).toBe("tooMany");
    expect(ics.monthsMessage).toBe("Für diese Monate hat die Datei zu viele Termine. Wähle weniger Monate.");
    await ics.add();
    expect(ics.focus).toBe("months");
    expect(adds).toEqual([]);
    ics.setMonth("from", "year", 2025);
    await settle();
    expect(reads).toHaveLength(3);
    expect(ics.monthsError).toBeUndefined();
    expect(ics.groups.map((entry) => entry.name)).toEqual(["Herbstferien", "Schließtag", "Zahnarzt"]);
    await ics.add();
    expect(adds).toHaveLength(1);
  });

  it("re-reads only while the first month isn't after the last, and says so", async () => {
    const { ics, reads, adds } = setup();
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    ics.setMonth("from", "year", 2029);
    expect(ics.monthsError).toBe("order");
    expect(ics.monthsMessage).toBe("Der letzte Monat liegt vor dem ersten.");
    ics.setZone("Asia/Tokyo");
    expect(reads).toHaveLength(1);
    await ics.add();
    expect(ics.focus).toBe("months");
    expect(adds).toEqual([]);
    ics.setMonth("to", "year", 2030);
    await settle();
    expect(ics.monthsError).toBeUndefined();
    expect(reads.at(-1)).toMatchObject({ zone: "Asia/Tokyo", from: { year: 2029, month: 11 }, to: { year: 2030, month: 2 } });
  });
});

describe("after a re-read", () => {
  const winter = group("Winterferien");
  const late = group("Spätdienst", { timed: true, suggested: "end", times: { from: 780, to: 990 } });

  it("says what changed, and keeps the choices by name, also of a group that went away and came back", async () => {
    const zahnarztEnd = { ...GROUPS[2]!, suggested: "end" as const };
    const { list, ics } = setup({
      reread: answers(
        read([...GROUPS.slice(1), winter]),
        read(GROUPS),
        read([GROUPS[0]!, GROUPS[1]!, zahnarztEnd, ...GROUPS.slice(3)]),
        read([GROUPS[0]!, GROUPS[1]!, zahnarztEnd, ...GROUPS.slice(3)]),
        read([winter, late]),
      ),
    });
    await ics.pick(file("Kita.ics"));
    ics.setType("needed");
    ics.setChecked("Herbstferien", false);
    ics.setChecked("Zahnarzt", true);
    ics.setZone("Asia/Tokyo");
    await settle();
    expect(list.live).toBe("Eine neue Gruppe. Eine Gruppe fällt weg.");
    // A new all-day group starts checked, as on the first read.
    expect(ics.checked("Winterferien")).toBe(true);
    ics.setZone("Europe/Berlin");
    await settle();
    expect(list.live).toBe("Eine neue Gruppe. Eine Gruppe fällt weg.");
    expect(ics.checked("Herbstferien")).toBe(false);
    // The checked Zahnarzt follows its new suggestion.
    ics.setZone("Asia/Tokyo");
    await settle();
    expect(list.live).toBe("Ein Umfang folgt den neuen Zeiten.");
    expect(ics.extentOf(ics.groups[2]!)).toBe("end");
    ics.setZone("Europe/Berlin");
    await settle();
    expect(list.live).toBe("Keine Gruppe hat sich geändert.");
    ics.setZone("Asia/Tokyo");
    await settle();
    expect(list.live).toBe("2 neue Gruppen. 8 Gruppen fallen weg.");
  });

  it("starts new groups as Alle or Keine of their list set them", async () => {
    const { ics } = setup({ reread: answers(read([...GROUPS, winter, late])) });
    await ics.pick(file("Kita.ics"));
    ics.none("allDay");
    ics.all("timed");
    ics.setZone("Asia/Tokyo");
    await settle();
    expect(ics.checked("Winterferien")).toBe(false);
    expect(ics.checked("Spätdienst")).toBe(true);
  });
});

describe("the half-day times", () => {
  it("shows an error per field and re-reads only once all four are valid, keeping them for the session", async () => {
    const { ics, reads, halves } = setup();
    await ics.pick(file("Kita.ics"));
    expect(ics.times).toEqual({ morningFrom: "08:00", morningTo: "12:00", afternoonFrom: "12:30", afternoonTo: "16:30" });
    expect(ics.fullDayLine).toBe("Ganzer Tag: 08:00–16:30");
    expect(ics.defaultsShown).toBe(false);
    ics.setTime("morningTo", "");
    expect(ics.timeErrors).toEqual({ morningTo: "empty" });
    ics.setTime("morningTo", "07:00");
    expect(ics.timeErrors).toEqual({ morningTo: "order" });
    ics.setTime("morningTo", "13:00");
    expect(ics.timeErrors).toEqual({ morningTo: "overlap" });
    expect(reads).toHaveLength(1);
    expect(halves()).toBe(DEFAULT_HALVES);
    // Any whole minute counts, off the spinner's 5-minute step too.
    ics.setTime("afternoonFrom", "13:03");
    expect(ics.timeErrors).toEqual({});
    await settle();
    const changed = { morning: { from: 480, to: 780 }, afternoon: { from: 783, to: 990 } };
    expect(halves()).toEqual(changed);
    expect(reads.at(-1)).toMatchObject({ halves: changed });
    expect(ics.defaultsShown).toBe(true);
    ics.setTime("afternoonTo", "17:00");
    await settle();
    expect(ics.fullDayLine).toBe("Ganzer Tag: 08:00–17:00");
    // The next file starts with the kept times.
    ics.cancel();
    await ics.pick(file("Kita.ics"));
    expect(reads.at(-1)).toMatchObject({ text: "BEGIN:VCALENDAR", halves: { morning: { from: 480, to: 780 }, afternoon: { from: 783, to: 1020 } } });
    expect(ics.times).toEqual({ morningFrom: "08:00", morningTo: "13:00", afternoonFrom: "13:03", afternoonTo: "17:00" });
  });

  it("set in another tab show in the fields and read the file again", async () => {
    const { ics, reads, halvesElsewhere } = setup();
    await ics.pick(file("Kita.ics"));
    const later = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 1050 } };
    halvesElsewhere(later);
    await settle();
    expect(ics.times).toEqual({ morningFrom: "08:00", morningTo: "12:00", afternoonFrom: "12:30", afternoonTo: "17:30" });
    expect(reads).toHaveLength(2);
    expect(reads.at(-1)).toMatchObject({ halves: later });
    halvesElsewhere(later);
    await settle();
    expect(reads).toHaveLength(2);
    // A change of this page's own fields reads once.
    ics.setTime("afternoonTo", "17:00");
    halvesElsewhere({ morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 1020 } });
    await settle();
    expect(reads).toHaveLength(3);
  });

  it("set in another tab while a field has an error keep the entry, read the file again and say which times apply", async () => {
    const { ics, reads, halvesElsewhere } = setup();
    await ics.pick(file("Kita.ics"));
    ics.setTime("morningTo", "");
    expect(ics.fullDayLine).toBe("Noch nicht alle Zeiten stimmen. Bis dahin gelten 08:00–12:00 und 12:30–16:30.");
    const later = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 1050 } };
    halvesElsewhere(later);
    await settle();
    expect(ics.times).toEqual({ morningFrom: "08:00", morningTo: "", afternoonFrom: "12:30", afternoonTo: "16:30" });
    expect(reads).toHaveLength(2);
    expect(reads.at(-1)).toMatchObject({ halves: later });
    expect(ics.fullDayLine).toBe("Noch nicht alle Zeiten stimmen. Bis dahin gelten 08:00–12:00 und 12:30–17:30.");
    ics.setTime("morningTo", "12:00");
    await settle();
    expect(ics.fullDayLine).toBe("Ganzer Tag: 08:00–16:30");
  });

  it("set in another tab while a pick reads: the page reads the file again with them once it shows", async () => {
    const worker = deferred();
    const { list, ics, reads, halvesHidden } = setup({ first: worker.reread });
    const picking = ics.pick(file("Kita.ics"));
    await settle();
    const later = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 1050 } };
    halvesHidden(later);
    await worker.answer(read(GROUPS));
    await picking;
    await settle();
    expect(ics.times.afternoonTo).toBe("17:30");
    // Nothing changed on the page that just opened, so the live line says nothing of the read.
    expect(list.live).toBe("");
    expect(reads).toHaveLength(2);
    expect(reads.at(-1)).toEqual({ zone: "Europe/Berlin", from: { year: 2026, month: 11 }, to: { year: 2028, month: 2 }, halves: later });
  });

  it("set in another tab while the list shows: Weitere Quelle reads the file again with them", async () => {
    const { list, ics, reads, halvesHidden } = setup();
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    await ics.add();
    const later = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 1050 } };
    halvesHidden(later);
    ics.again();
    await settle();
    expect(ics.times.afternoonTo).toBe("17:30");
    // Nothing changed on the page that just opened, so the live line says nothing of the read.
    expect(list.live).toBe("");
    expect(reads).toHaveLength(2);
    expect(reads.at(-1)).toMatchObject({ halves: later });
    // With the times unchanged, the next showing reads nothing.
    ics.cancel();
    ics.again();
    await settle();
    expect(reads).toHaveLength(2);
  });

  it("set in another tab before a file is read show in the fields", () => {
    const { ics, reads, halvesElsewhere } = setup();
    halvesElsewhere({ morning: { from: 420, to: 720 }, afternoon: { from: 750, to: 990 } });
    expect(ics.times.morningFrom).toBe("07:00");
    expect(reads).toEqual([]);
  });

  it("Standardzeiten sets the defaults, re-reads and moves the focus to the first time", async () => {
    const { ics, reads, halves } = setup();
    await ics.pick(file("Kita.ics"));
    ics.setTime("morningFrom", "07:30");
    await settle();
    expect(ics.defaultsShown).toBe(true);
    ics.defaultTimes();
    await settle();
    expect(ics.times).toEqual({ morningFrom: "08:00", morningTo: "12:00", afternoonFrom: "12:30", afternoonTo: "16:30" });
    expect(halves()).toEqual(DEFAULT_HALVES);
    expect(reads.at(-1)).toMatchObject({ halves: DEFAULT_HALVES });
    expect(reads).toHaveLength(3);
    expect(ics.defaultsShown).toBe(false);
    expect(ics.focus).toBe("times");
  });

  it("names a timed group's times after the read's half-day times", async () => {
    const { ics } = setup({ reread: answers(read(GROUPS)) });
    await ics.pick(file("Kita.ics"));
    const elternabend = (): readonly string[] => ics.lines(ics.groups[4]!);
    expect(elternabend()).toContain("Uhrzeit 19:30–21:00 liegt außerhalb der Halbtagszeiten.");
    // With the afternoon until 22:00 the evening lies inside the full day.
    ics.setTime("afternoonTo", "22:00");
    await settle();
    expect(elternabend()).toContain("Uhrzeit 19:30–21:00 passt zu keinem halben Tag.");
  });

  it("shows only with a timed group and a type whose extent has half days", async () => {
    const half = setup();
    await half.ics.pick(file("Kita.ics"));
    expect(half.ics.halvesShown).toBe(false);
    for (const [type, shown] of [["info", false], ["paidClosure", false], ["needed", true], ["holiday", true], ["mandatory", true]] as const) {
      half.ics.setType(type);
      expect(half.ics.halvesShown, type).toBe(shown);
    }
    const whole = setup({ minUnit: 480 });
    await whole.ics.pick(file("Kita.ics"));
    whole.ics.setType("mandatory");
    expect(whole.ics.halvesShown).toBe(false);
    whole.ics.setType("needed");
    expect(whole.ics.halvesShown).toBe(true);
    const allDay = setup({ outcome: read(GROUPS.slice(0, 2)) });
    await allDay.ics.pick(file("Kita.ics"));
    allDay.ics.setType("needed");
    expect(allDay.ics.halvesShown).toBe(false);
    expect(allDay.ics.zoneShown).toBe(false);
    expect(half.ics.zoneShown).toBe(true);
  });
});

describe("the months", () => {
  const outside = (count: number): IcsSkip => ({ reason: "outsideWindow", name: "Sommerferien", count });

  it("show only with a group of expanded repeats or with events outside the months, which a line counts", async () => {
    const plain = setup({ outcome: read(GROUPS) });
    await plain.ics.pick(file("Kita.ics"));
    expect(plain.ics.monthsShown).toBe(false);
    const expanded = setup({ outcome: read([group("Probe", { expanded: true, repeats: true })]) });
    await expanded.ics.pick(file("Kita.ics"));
    expect(expanded.ics.monthsShown).toBe(true);
    expect(expanded.ics.outsideLine).toBeUndefined();
    const skipped = setup({ outcome: read(GROUPS, [outside(2), { reason: "todo", name: "", count: 1 }, outside(1)]) });
    await skipped.ics.pick(file("Kita.ics"));
    expect(skipped.ics.monthsShown).toBe(true);
    expect(skipped.ics.outsideLine).toBe("3 Termine liegen außerhalb dieser Monate.");
    expect(skipped.ics.from).toEqual({ year: 2026, month: 11 });
    expect(skipped.ics.to).toEqual({ year: 2028, month: 2 });
  });

  it("Hinzufügen on a page without groups goes to the first month and asks for no group", async () => {
    const { ics, adds } = setup({ outcome: read([], [outside(1)]) });
    await ics.pick(file("alt.ics"));
    ics.setType("info");
    await ics.add();
    expect(ics.focus).toBe("months");
    expect(ics.groupError).toBeUndefined();
    expect(adds).toEqual([]);
  });

  it("a page without groups asks for other months before the meaning", async () => {
    const { ics, adds } = setup({ outcome: read([], [outside(1)]) });
    await ics.pick(file("alt.ics"));
    expect(ics.noneError).toBe(false);
    await ics.add();
    expect(ics.focus).toBe("months");
    expect(ics.typeError).toBeUndefined();
    expect(ics.noneError).toBe(true);
    expect(adds).toEqual([]);
  });

  it("the no-events error goes when the months change", async () => {
    const { ics } = setup({ outcome: read([], [outside(1)]) });
    await ics.pick(file("alt.ics"));
    await ics.add();
    expect(ics.noneError).toBe(true);
    ics.setMonth("from", "month", 3);
    expect(ics.noneError).toBe(false);
    await settle();
  });

  it.each([
    ["the zone", (ics: IcsPageState) => ics.setZone("Asia/Tokyo")],
    ["a time", (ics: IcsPageState) => ics.setTime("morningFrom", "07:30")],
  ] as const)("the no-events error goes when a re-read from %s brings groups", async (_label, change) => {
    const { ics } = setup({ outcome: read([], [outside(1)]), reread: answers(read(GROUPS.slice(0, 1))) });
    await ics.pick(file("alt.ics"));
    await ics.add();
    expect(ics.noneError).toBe(true);
    change(ics);
    await settle();
    expect(ics.groups.map((entry) => entry.name)).toEqual(["Herbstferien"]);
    expect(ics.noneError).toBe(false);
  });

  it("the no-events error keeps no meaning error from before, whose field the page no longer asks for", async () => {
    const { ics } = setup({ outcome: read(GROUPS), reread: answers(read([], [outside(1)])) });
    await ics.pick(file("Kita.ics"));
    await ics.add();
    expect(ics.typeError).toBe("Wähle aus, was die Termine bedeuten.");
    ics.setMonth("from", "month", 6);
    await settle();
    expect(ics.groups).toEqual([]);
    await ics.add();
    expect(ics.noneError).toBe(true);
    expect(ics.typeError).toBeUndefined();
  });

  it("the no-events error keeps no group error from before, since no group is left to choose", async () => {
    const { ics } = setup({ outcome: read(GROUPS), reread: answers(read([], [outside(1)])) });
    await ics.pick(file("Kita.ics"));
    ics.setType("info");
    ics.none("allDay");
    await ics.add();
    expect(ics.groupError).toBe("Wähle mindestens eine Gruppe.");
    ics.setMonth("from", "month", 6);
    await settle();
    expect(ics.groups).toEqual([]);
    await ics.add();
    expect(ics.noneError).toBe(true);
    expect(ics.groupError).toBeUndefined();
  });

  it("show after a refused re-read, so its error has a place and Hinzufügen a month to go to", async () => {
    const { ics, list } = setup({ outcome: read(GROUPS), reread: answers({ ok: false, refusal: "tooManyEvents" }) });
    await ics.pick(file("Kita.ics"));
    expect(ics.monthsShown).toBe(false);
    ics.setZone("Asia/Tokyo");
    await settle();
    expect(ics.monthsError).toBe("tooMany");
    expect(ics.monthsShown).toBe(true);
    expect(list.live).toBe("Für diese Monate hat die Datei zu viele Termine. Wähle weniger Monate.");
  });

  it("show for a file with events only outside them, so the months can be widened", async () => {
    const { list, ics } = setup({ outcome: read([], [outside(1)]), reread: answers(read(GROUPS.slice(0, 1))) });
    await ics.pick(file("Ferien.ics"));
    expect(list.page).toBe("ics");
    expect(ics.lists).toEqual([]);
    expect(ics.monthsShown).toBe(true);
    expect(ics.outsideLine).toBe("Ein Termin liegt außerhalb dieser Monate.");
    ics.setMonth("from", "year", 2020);
    await settle();
    expect(ics.groups.map((entry) => entry.name)).toEqual(["Herbstferien"]);
    expect(ics.checked("Herbstferien")).toBe(true);
    // The fieldset stays for the page, so the focus in it stays too.
    expect(ics.monthsShown).toBe(true);
  });
});

describe("a re-read and the read the worker adds from", () => {
  const winter = group("Winterferien");
  const tokyo = { from: { year: 2026, month: 11 }, to: { year: 2028, month: 2 }, zone: "Asia/Tokyo" };

  /** The page after an add from Kita.ics, back on the list, with every re-read answered by hand. */
  async function added() {
    const worker = deferred();
    const state = setup({ reread: worker.reread });
    await state.ics.pick(file("Kita.ics"));
    state.ics.setType("info");
    await state.ics.add();
    return { ...state, worker };
  }

  it("after Abbrechen during a read sends none of the options that waited, and the page stays on the list", async () => {
    const worker = deferred();
    const { list, ics, reads } = setup({ reread: worker.reread });
    await ics.pick(file("Kita.ics"));
    ics.setZone("Asia/Tokyo");
    ics.setMonth("from", "year", 2025);
    ics.cancel();
    await worker.answer(read([winter]));
    expect(reads).toHaveLength(2);
    expect(worker.waiting()).toBe(0);
    expect(list.page).toBe("list");
    expect(list.live).toBe("");
    expect(ics.reading).toBe(false);
  });

  it("after Abbrechen and Weitere Quelle during a read keeps Hinzufügen waiting, then shows the read the worker keeps", async () => {
    const { ics, adds, worker } = await added();
    ics.again();
    ics.setZone("Asia/Tokyo");
    ics.cancel();
    ics.again();
    // The page shows the kept read from before the re-read, which the worker no longer adds from.
    expect(ics.groups).toBe(GROUPS);
    expect(ics.zone).toBe("Europe/Berlin");
    ics.setType("info");
    ics.setChecked("Zahnarzt", true);
    await ics.add();
    expect(adds).toHaveLength(1);
    await worker.answer(read([GROUPS[2]!, winter]));
    expect(ics.groups.map((entry) => entry.name)).toEqual(["Zahnarzt", "Winterferien"]);
    expect({ from: ics.from, to: ics.to, zone: ics.zone }).toEqual(tokyo);
    await ics.add();
    expect(adds.at(-1)?.choices).toEqual([
      { name: "Zahnarzt", extent: "start" },
      { name: "Winterferien", extent: "full" },
    ]);
  });

  it("sends a change made on the next showing after the read that runs, and shows its answer", async () => {
    const { ics, reads, worker } = await added();
    ics.again();
    ics.setZone("Asia/Tokyo");
    ics.cancel();
    ics.again();
    ics.setMonth("to", "year", 2029);
    await worker.answer(read([winter]));
    expect(reads).toHaveLength(3);
    expect(reads.at(-1)).toMatchObject({ zone: "Europe/Berlin", to: { year: 2029, month: 2 } });
    // The newer read follows, so the first answer leaves the fields as they are.
    expect(ics.to).toEqual({ year: 2029, month: 2 });
    await worker.answer(read([GROUPS[0]!, winter]));
    expect(ics.groups.map((entry) => entry.name)).toEqual(["Herbstferien", "Winterferien"]);
    expect(ics.zone).toBe("Europe/Berlin");
    expect(ics.reading).toBe(false);
  });

  it("keeps a success before a refusal: the page shows it with the error, and the next showing shows it too", async () => {
    const { ics, worker } = await added();
    ics.again();
    ics.setZone("Asia/Tokyo");
    ics.setMonth("from", "year", 2020);
    await worker.answer(read([GROUPS[0]!, winter]));
    await worker.answer({ ok: false, refusal: "tooManyEvents" });
    expect(ics.groups.map((entry) => entry.name)).toEqual(["Herbstferien", "Winterferien"]);
    expect(ics.monthsError).toBe("tooMany");
    expect(ics.from).toEqual({ year: 2020, month: 11 });
    ics.cancel();
    ics.again();
    expect(ics.groups.map((entry) => entry.name)).toEqual(["Herbstferien", "Winterferien"]);
    expect(ics.monthsError).toBeUndefined();
    expect({ from: ics.from, to: ics.to, zone: ics.zone }).toEqual(tokyo);
  });

  it("shows a success with its months and zone when it and a refusal came from an earlier showing", async () => {
    const { ics, adds, worker } = await added();
    ics.again();
    ics.setZone("Asia/Tokyo");
    ics.setMonth("from", "year", 2020);
    await worker.answer(read([GROUPS[0]!, winter]));
    // The refused read runs while the page shows again.
    ics.cancel();
    ics.again();
    await worker.answer({ ok: false, refusal: "tooManyEvents" });
    expect(ics.groups.map((entry) => entry.name)).toEqual(["Herbstferien", "Winterferien"]);
    expect({ from: ics.from, to: ics.to, zone: ics.zone }).toEqual(tokyo);
    expect(ics.monthsError).toBeUndefined();
    ics.setType("info");
    await ics.add();
    expect(adds).toHaveLength(2);
  });

  it("keeps the months of a refusal sent on this showing after a success from an earlier one", async () => {
    const { ics, adds, worker } = await added();
    ics.again();
    ics.setZone("Asia/Tokyo");
    ics.cancel();
    ics.again();
    ics.setMonth("from", "year", 2020);
    await worker.answer(read([GROUPS[0]!, winter]));
    await worker.answer({ ok: false, refusal: "tooManyEvents" });
    expect(ics.groups.map((entry) => entry.name)).toEqual(["Herbstferien", "Winterferien"]);
    expect(ics.from).toEqual({ year: 2020, month: 11 });
    expect(ics.zone).toBe("Europe/Berlin");
    expect(ics.monthsError).toBe("tooMany");
    ics.setType("info");
    await ics.add();
    expect(ics.focus).toBe("months");
    expect(adds).toHaveLength(1);
  });

  it("keeps the months and their order error of this showing over a success from an earlier one", async () => {
    const { ics, adds, worker } = await added();
    ics.again();
    ics.setZone("Asia/Tokyo");
    ics.cancel();
    ics.again();
    ics.setMonth("from", "year", 2029);
    expect(ics.monthsError).toBe("order");
    await worker.answer(read([GROUPS[0]!, winter]));
    expect(ics.groups.map((entry) => entry.name)).toEqual(["Herbstferien", "Winterferien"]);
    expect(ics.monthsError).toBe("order");
    expect(ics.from).toEqual({ year: 2029, month: 11 });
    expect(ics.zone).toBe("Europe/Berlin");
    ics.setType("info");
    await ics.add();
    expect(ics.focus).toBe("months");
    expect(adds).toHaveLength(1);
  });

  it("ignores a re-read of a file that another pick replaced", async () => {
    const worker = deferred();
    const { ics, reads } = setup({ reread: worker.reread });
    await ics.pick(file("Kita.ics"));
    ics.setZone("Asia/Tokyo");
    ics.setMonth("from", "year", 2025);
    ics.cancel();
    await ics.pick(file("Neu.ics"));
    await worker.answer(read([winter]));
    expect(reads.filter((entry) => entry.text === undefined)).toHaveLength(1);
    expect(ics.file).toBe("Neu.ics");
    expect(ics.groups).toBe(GROUPS);
    expect(ics.zone).toBe("Europe/Berlin");
  });
});

describe("a pick that is still reading", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const winter = group("Winterferien");
  const plan: OtherPlanReadOutcome = {
    ok: true,
    plan: { id: "plan-2028", name: "Plan 2028", revision: 1 },
    period: { from: { year: 2028, month: 1 }, to: { year: 2028, month: 12 } },
    notices: [],
    days: 0,
  };

  /** The page after an add from A.ics, back on the list; every later read with a text is answered by hand. */
  async function addedFromA(options: Options = {}) {
    const worker = deferred();
    let slow = false;
    const state = setup({ ...options, first: (read) => (slow ? worker.reread(read) : Promise.resolve({ ok: true, calendarName: "Kita", groups: GROUPS, skipped: [] })) });
    await state.ics.pick(file("A.ics"));
    state.ics.setType("info");
    await state.ics.add();
    slow = true;
    return { ...state, worker };
  }

  const textReads = (reads: readonly IcsReadOptions[]): number => reads.filter((entry) => entry.text !== undefined).length;

  it("disables the add area, so Weitere Quelle does nothing until the read answers, and then the page shows that read", async () => {
    const { list, ics, reads, adds, worker } = await addedFromA();
    expect(ics.againFile).toBe("A.ics");
    expect(list.picking).toBe(false);
    const picking = ics.pick(file("B.ics"));
    await settle();
    expect(list.picking).toBe(true);
    ics.again();
    expect(list.page).toBe("list");
    expect(adds).toHaveLength(1);
    await worker.answer(read([winter]));
    await picking;
    expect(list.picking).toBe(false);
    expect(list.page).toBe("ics");
    expect(ics.file).toBe("B.ics");
    expect(ics.groups).toEqual([winter]);
    expect(textReads(reads)).toBe(2);
  });

  it("ignores a second pick of an iCal file while the first reads", async () => {
    const { list, ics, reads, worker } = await addedFromA();
    const picking = ics.pick(file("B.ics"));
    await settle();
    const second = file("C.ics");
    await ics.pick(second);
    expect(second.reads).toBe(0);
    expect(textReads(reads)).toBe(2);
    await worker.answer(read([winter]));
    await picking;
    expect(ics.file).toBe("B.ics");
    expect(list.refusal).toBeUndefined();
  });

  it("ignores another plan picked while an iCal file reads, and an iCal file picked while another plan reads", async () => {
    let answer: (outcome: OtherPlanReadOutcome) => void = () => undefined;
    const { list, ics, other, otherTexts, reads, worker } = await addedFromA({ otherRead: () => new Promise((resolve) => (answer = resolve)) });
    const picking = ics.pick(file("B.ics"));
    await settle();
    await other.pick(file("urlaub-2028.urlaub.json"));
    expect(otherTexts).toEqual([]);
    await worker.answer(read([winter]));
    await picking;
    expect(list.page).toBe("ics");
    ics.cancel();
    const planPick = other.pick(file("urlaub-2028.urlaub.json"));
    await settle();
    await ics.pick(file("C.ics"));
    expect(textReads(reads)).toBe(2);
    answer(plan);
    await planPick;
    expect(list.page).toBe("other");
    expect(list.picking).toBe(false);
  });

  it("changes nothing in a new opening of the dialog, neither the page nor the live line, and a new pick reads", async () => {
    vi.useFakeTimers();
    const { list, ics, reopen, worker } = await addedFromA();
    const picking = ics.pick(file("B.ics"));
    await vi.advanceTimersByTimeAsync(0);
    reopen();
    expect(list.picking).toBe(false);
    await vi.advanceTimersByTimeAsync(500);
    expect(list.live).toBe("");
    const next = ics.pick(file("C.ics"));
    await vi.advanceTimersByTimeAsync(0);
    expect(list.picking).toBe(true);
    await worker.answer(read([winter]));
    await picking;
    expect(list.page).toBe("list");
    expect(list.picking).toBe(true);
    expect(ics.againFile).toBeUndefined();
    await worker.answer(read(GROUPS));
    await next;
    expect(list.page).toBe("ics");
    expect(ics.file).toBe("C.ics");
    expect(list.picking).toBe(false);
  });

  it("shows no refusal of a pick from an earlier opening", async () => {
    const { list, ics, reopen, worker } = await addedFromA();
    const picking = ics.pick(file("B.ics"));
    await settle();
    reopen();
    await worker.answer({ ok: false, refusal: "notIcs" });
    await picking;
    expect(list.refusal).toBeUndefined();
    expect(list.focus).toBeUndefined();
  });
});

describe("the live line during a re-read the user left", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("is neither written nor cleared by a re-read after Abbrechen", async () => {
    vi.useFakeTimers();
    const worker = deferred();
    const { list, ics } = setup({ reread: worker.reread });
    await ics.pick(file("Kita.ics"));
    ics.setZone("Asia/Tokyo");
    ics.cancel();
    list.live = "„Projekt“ entfernt.";
    await vi.advanceTimersByTimeAsync(500);
    expect(list.live).toBe("„Projekt“ entfernt.");
    await worker.answer(read(GROUPS));
    expect(list.live).toBe("„Projekt“ entfernt.");
  });

  it("isn't cleared by a re-read whose notice showed before Abbrechen", async () => {
    vi.useFakeTimers();
    const worker = deferred();
    const { list, ics } = setup({ reread: worker.reread });
    await ics.pick(file("Kita.ics"));
    ics.setZone("Asia/Tokyo");
    await vi.advanceTimersByTimeAsync(500);
    expect(list.live).toBe("Die Datei wird neu gelesen…");
    ics.cancel();
    expect(list.live).toBe("");
    list.live = "„Projekt“ entfernt.";
    await worker.answer(read(GROUPS));
    expect(list.live).toBe("„Projekt“ entfernt.");
  });
});

describe("a rule set's sources", () => {
  it("offers every meaning but Freizeit nötig, with texts that don't address the employee", () => {
    const plan = setup();
    expect(plan.ics.typeOptions.map((option) => option.value)).toEqual(["info", "needed", "holiday", "paidClosure", "mandatory"]);
    expect(plan.ics.typeOptions[4]?.hint).toBe("Dein Arbeitgeber legt Urlaub auf diese Tage. Er wird von deinem Kontingent abgezogen.");
    const { ics } = setup({ ruleSet: true });
    expect(ics.typeOptions).toEqual([
      { value: "info", label: "Nur anzeigen", hint: "Zeigt die Tage im Kalender und zählt nichts. Zum Beispiel Schulferien." },
      { value: "holiday", label: "Arbeitsfrei wie ein Feiertag", hint: "Senkt das Soll an diesen Tagen, Urlaub kostet dort nichts. Zum Beispiel ein Feiertag, den die App nicht kennt." },
      { value: "paidClosure", label: "Bezahlte Betriebsruhe", hint: "Der Betrieb schließt: An diesen Tagen wird nicht gearbeitet, und es braucht keinen Urlaub." },
      { value: "mandatory", label: "Pflichturlaub", hint: "Der Betrieb legt Urlaub auf diese Tage. Er wird vom Kontingent abgezogen." },
    ]);
  });

  it("names no other plan's leave in its refusal and its note on a leave export", async () => {
    const notIcs = setup({ outcome: { ok: false, refusal: "notIcs" }, ruleSet: true });
    await notIcs.ics.pick(file("Partner.urlaub.json"));
    expect(notIcs.list.refusal).toBe("Das ist keine iCal-Datei (.ics).");
    const own = setup({ outcome: { ok: true, calendarName: "Urlaub 2028", groups: [GROUPS[0]!], skipped: [], own: true }, ruleSet: true });
    await own.ics.pick(file("Urlaub_2028.ics"));
    expect(own.ics.ownExport).toBe(
      "„Urlaub_2028.ics“ ist ein Urlaubsexport von restlos, also der Urlaub einer Person. Füge ihn nur hinzu, wenn er für alle gilt, die mit dem Regelwerk planen.",
    );
  });

  it("says that the rule set has no half days, and reads the window from the period it is given", async () => {
    const { ics, reads } = setup({ minUnit: 480, ruleSet: true });
    await ics.pick(file("Kita.ics"));
    ics.setType("mandatory");
    expect(ics.wholeDays).toBe("In diesem Regelwerk gibt es keine halben Tage: Pflichturlaub zählt hier immer als ganzer Tag.");
    expect(reads[0]).toMatchObject({ from: { year: 2026, month: 11 }, to: { year: 2028, month: 2 } });
    expect(ics.monthsHint).toBe("Termine außerhalb dieser Monate werden nicht übernommen. Regelmäßige Wiederholungen gelten auch darüber hinaus.");
  });
  it.each([
    ["sources", "Ein Regelwerk hat höchstens 50 Kalenderquellen. Entferne zuerst eine.", "Ein Plan hat höchstens 50 Kalenderquellen. Entferne zuerst eine."],
    [
      "sourceDays",
      "Für das Vorschaujahr wären es zu viele Tage in den Kalenderquellen. Wähle weniger Gruppen oder entferne eine andere Kalenderquelle.",
      "Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen. Wähle weniger Gruppen oder entferne eine andere Kalenderquelle.",
    ],
  ] as const)("refuses an add over the limit %s in the rule set's words, and a plan's stay", async (answer, ruleSetText, planText) => {
    for (const [ruleSet, text] of [
      [true, ruleSetText],
      [false, planText],
    ] as const) {
      const { list, ics } = setup({ answer, ruleSet });
      await ics.pick(file("Kita.ics"));
      ics.setType("info");
      await ics.add();
      expect(list.refusal).toBe(text);
    }
  });
});
