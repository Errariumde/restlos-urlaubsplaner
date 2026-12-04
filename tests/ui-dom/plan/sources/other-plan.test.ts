// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import type { PlanPeriod } from "../../../../src/engine/counting/types.ts";
import type { EditFailure } from "../../../../src/engine/file/edit.ts";
import type { ImportNotice } from "../../../../src/engine/file/other-plan.ts";
import { LIMITS } from "../../../../src/engine/file/limits.ts";
import de from "../../../../src/ui/i18n/de.json";
import en from "../../../../src/ui/i18n/en.json";
import { OtherPlanPageState } from "../../../../src/ui/plan/sources/other-page.svelte.ts";
import type { SourceResult } from "../../../../src/ui/plan/sources/results.ts";
import { SourcesPage, type PickedFile } from "../../../../src/ui/plan/sources/sources.svelte.ts";
import type { OtherPlanReadOutcome, OtherPlanSetup, SourceMeta } from "../../../../src/ui/worker/protocol.ts";

const catalogs: Record<"de" | "en", Record<string, string>> = { de, en };

/** The catalog's text in `lang`, as the page shows it. */
function translate(lang: "de" | "en", key: string, args?: Record<string, string | number>): string {
  const message = catalogs[lang][key];
  if (message === undefined) throw new Error(`No message ${key}`);
  return String(new IntlMessageFormat(message, lang).format(args));
}

const PERIOD_2028: PlanPeriod = { from: { year: 2028, month: 1 }, to: { year: 2028, month: 12 } };

/** A read of the plan 2028, which the plan on screen doesn't show yet. */
const read = (rest: Partial<Extract<OtherPlanReadOutcome, { ok: true }>> = {}): OtherPlanReadOutcome => ({
  ok: true,
  plan: { id: "plan-2028", name: "Plan 2028", revision: 2 },
  period: PERIOD_2028,
  notices: [],
  days: 3,
  ...rest,
});

const OUTDATED: ImportNotice = { code: "outdatedCopyOfCurrent", copyRevision: 1 };

const source = (id: string, slot = 1, type: SourceMeta["type"] = "info"): SourceMeta => ({ id, name: id, type, color: { slot: `accent-${String(slot)}` }, visible: true });

const file = (name: string, text = '{"kind":"plan"}', size = text.length): PickedFile & { reads: number } => {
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
  readonly outcome?: OtherPlanReadOutcome | undefined;
  readonly answer?: boolean | EditFailure;
  /** The worker's reads, in place of `outcome`: each call's answer. */
  readonly read?: (text: string) => Promise<OtherPlanReadOutcome | undefined>;
  /** The fake add answers once this settles. */
  readonly addGate?: Promise<void>;
  /** The page's language; German unless given. */
  readonly lang?: "de" | "en";
}

/** The list and the other plan's page on a plan whose sources the fake add changes as the worker would. */
function setup(options: Options = {}) {
  let sources = [...(options.sources ?? [])];
  const texts: string[] = [];
  const unnamed: string[] = [];
  /** The files that the refusal's "Aus iCal-Datei…" handed to the iCal import, with their texts. */
  const toIcs: { name: string; size: number; text: string }[] = [];
  const lang = options.lang ?? "de";
  const adds: { setup: OtherPlanSetup; names: { de: string; en: string } }[] = [];
  const replaces: { source: string; names: { de: string; en: string } }[] = [];
  const list = new SourcesPage({
    sources: () => sources,
    lang: () => "de",
    edit: () => Promise.resolve(true),
    resultText: (result: SourceResult) => `text:${JSON.stringify(result)}`,
  });
  const other = new OtherPlanPageState(
    {
      sources: () => sources,
      read: (text, name) => {
        texts.push(text);
        unnamed.push(name);
        if (options.read !== undefined) return options.read(text);
        return Promise.resolve("outcome" in options ? options.outcome : read());
      },
      add: async (added, names) => {
        adds.push({ setup: added, names });
        await options.addGate;
        const answer = options.answer ?? true;
        if (answer !== true) return Promise.resolve(answer);
        sources = [...sources, { id: added.name.toLowerCase().replace(" ", "-"), name: added.name, type: "otherPlan", color: added.color, visible: true }];
        return Promise.resolve(true);
      },
      replace: (id, names) => {
        replaces.push({ source: id, names });
        return Promise.resolve(options.answer ?? true);
      },
      toIcs: (picked) => {
        void picked.text().then((text) => toIcs.push({ name: picked.name, size: picked.size, text }));
      },
      periodText: (period) => (period.from.year === period.to.year ? String(period.from.year) : `${String(period.from.year)}/${String(period.to.year)}`),
      t: (key, args) => translate(lang, key, args),
      locale: () => lang,
    },
    list,
  );
  list.reset();
  other.reset();
  return { list, other, texts, unnamed, toIcs, adds, replaces };
}

describe("the read", () => {
  it("sends the name of a calendar file without one in the page's language", async () => {
    const english = setup({ lang: "en" });
    await english.other.pick(file("urlaub-2028.ics", "BEGIN:VCALENDAR"));
    expect(english.unnamed).toEqual(["Leave"]);
    const german = setup();
    await german.other.pick(file("urlaub-2028.ics", "BEGIN:VCALENDAR"));
    expect(german.unnamed).toEqual(["Urlaub"]);
  });
});

describe("the page for a plan the plan on screen doesn't show", () => {
  it("explains whose leave it is for, presets the name and the colour, counts the days in the period and offers Hinzufügen", async () => {
    const { list, other, texts } = setup({ sources: [source("project", 1), source("kita", 2)], outcome: read({ notices: [OUTDATED] }) });
    await other.pick(file("urlaub-2028.urlaub.json"));
    expect(texts).toEqual(['{"kind":"plan"}']);
    expect(list.page).toBe("other");
    expect(other.focus).toBe("heading");
    expect(other.heading).toBe("Urlaub aus „urlaub-2028.urlaub.json“");
    expect(other.intro).toBe(
      "Für deinen eigenen Urlaub, den ein anderer Plan schon zählt, zum Beispiel der Plan des Vorjahres. Diese Tage kosten hier nichts. " +
        "Den Urlaub einer anderen Person zeigst du mit einer iCal-Datei und „Nur anzeigen“.",
    );
    expect(other.name).toBe("Urlaub 2028");
    expect(other.color).toBe("accent-3");
    expect(other.daysLine).toBe("3 Tage davon liegen im Zeitraum dieses Plans.");
    expect(other.notices).toEqual([
      "Diese Datei enthält deinen Urlaub aus diesem Plan auf einem älteren Stand. Öffne sie und ersetze dort diese Quelle, sonst zählt ein Tag vielleicht doppelt oder gar nicht.",
    ]);
    expect(other.replacing).toBe(false);
    expect(other.replaceLine).toBeUndefined();
    expect(other.submitText).toBe("Hinzufügen");
  });

  it("counts the events a calendar changed among the notices, after the read's own", async () => {
    const one = setup({ outcome: read({ changed: 1, notices: [OUTDATED] }) });
    await one.other.pick(file("Urlaub_2028.ics"));
    expect(one.other.notices).toEqual([
      "Diese Datei enthält deinen Urlaub aus diesem Plan auf einem älteren Stand. Öffne sie und ersetze dort diese Quelle, sonst zählt ein Tag vielleicht doppelt oder gar nicht.",
      "Ein Termin wurde im Kalender verändert und fehlt.",
    ]);
    expect(one.other.intro).toContain("Für deinen eigenen Urlaub");
    const many = setup({ outcome: read({ changed: 1200 }) });
    await many.other.pick(file("Urlaub_2028.ics"));
    expect(many.other.notices).toEqual(["1.200 Termine wurden im Kalender verändert und fehlen."]);
    const english = setup({ lang: "en", outcome: read({ changed: 2 }) });
    await english.other.pick(file("Leave_2028.ics"));
    expect(english.other.notices).toEqual(["2 events were changed in a calendar and are left out."]);
  });

  it("says when no day or one day lies in the period", async () => {
    const none = setup({ outcome: read({ days: 0 }) });
    await none.other.pick(file("urlaub-2024.urlaub.json"));
    expect(none.other.daysLine).toBe("Kein Tag davon liegt im Zeitraum dieses Plans.");
    const one = setup({ outcome: read({ days: 1 }) });
    await one.other.pick(file("urlaub-2026.urlaub.json"));
    expect(one.other.daysLine).toBe("Ein Tag davon liegt im Zeitraum dieses Plans.");
  });

  it("names a plan over two years by its period as New does", async () => {
    const { other } = setup({ outcome: read({ period: { from: { year: 2027, month: 7 }, to: { year: 2028, month: 6 } } }) });
    await other.pick(file("urlaub.urlaub.json"));
    expect(other.name).toBe("Urlaub 2027/2028");
  });

  it("Hinzufügen adds the plan as a new source; the list shows it with the focus on its checkbox and states the add", async () => {
    const { list, other, adds } = setup({ sources: [source("project", 1)] });
    await other.pick(file("urlaub-2028.urlaub.json"));
    await other.submit();
    expect(adds).toEqual([{ setup: { name: "Urlaub 2028", color: { slot: "accent-2" } }, names: { de: "Urlaub 2028", en: "Urlaub 2028" } }]);
    expect(list.page).toBe("list");
    expect(list.focus).toEqual({ row: "urlaub-2028", control: "visible" });
    expect(list.live).toBe('text:{"kind":"added","name":"Urlaub 2028"}');
  });

  it("adds the trimmed name, and an empty or long name shows its error with the focus on it and sends nothing", async () => {
    const { other, adds } = setup();
    await other.pick(file("urlaub-2028.urlaub.json"));
    other.inputName("   ");
    await other.submit();
    expect(other.nameError).toBe("empty");
    expect(other.focus).toBe("name");
    other.inputName("x".repeat(LIMITS.shortText + 1));
    expect(other.nameError).toBeUndefined();
    await other.submit();
    expect(other.nameError).toBe("long");
    expect(adds).toEqual([]);
    other.inputName("  Vorjahr ");
    other.chooseColor("accent-5");
    await other.submit();
    expect(adds.map((add) => add.setup)).toEqual([{ name: "Vorjahr", color: { slot: "accent-5" } }]);
  });

  it("a second press while the add runs sends nothing", async () => {
    const { other, adds } = setup();
    await other.pick(file("urlaub-2028.urlaub.json"));
    const first = other.submit();
    const second = other.submit();
    await Promise.all([first, second]);
    expect(adds).toHaveLength(1);
  });

  it("an add of an earlier opening changes nothing in the current one", async () => {
    let release: () => void = () => undefined;
    const { list, other, adds } = setup({ addGate: new Promise((resolve) => (release = resolve)) });
    await other.pick(file("urlaub-2028.urlaub.json"));
    const adding = other.submit();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(adds).toHaveLength(1);
    const finished = list.finish();
    list.reset();
    other.reset();
    release();
    await adding;
    expect(list.page).toBe("list");
    expect(list.focus).toBeUndefined();
    expect(other.focus).toBeUndefined();
    expect(list.live).toBe("");
    // The result goes to the earlier opening's close.
    expect(await finished).toEqual({ kind: "added", name: "Urlaub 2028" });
    expect(await list.finish()).toBeUndefined();
  });

  it("a refused add stays on the page with the reason at the top", async () => {
    const { list, other } = setup({ answer: "sourceDays" });
    await other.pick(file("urlaub-2028.urlaub.json"));
    await other.submit();
    expect(list.page).toBe("other");
    expect(list.refusal).toBe("Für diesen Zeitraum wären es zu viele Tage in den Kalenderquellen. Entferne zuerst eine andere Kalenderquelle.");
    expect(list.focus).toBe("refusal");
    const name = setup({ answer: "name" });
    await name.other.pick(file("urlaub-2028.urlaub.json"));
    await name.other.submit();
    expect(name.other.nameError).toBe("long");
    expect(name.list.refusal).toBeUndefined();
  });

  it("Abbrechen goes back to the list with the focus on its add button", async () => {
    const { list, other, adds } = setup();
    await other.pick(file("urlaub-2028.urlaub.json"));
    other.cancel();
    expect(list.page).toBe("list");
    expect(list.focus).toEqual({ adder: "other" });
    expect(adds).toEqual([]);
  });
});

describe("the page for a plan a source already shows", () => {
  const existing = { id: "urlaub-2028", name: { de: "Urlaub 2028", en: "Leave 2028" } };
  const sources = [source("project", 1), { ...source("urlaub-2028", 4, "otherPlan"), name: existing.name }];

  it("offers Ersetzen with what it keeps, without the name and the colour, and says when the file is older", async () => {
    const { list, other } = setup({ sources, outcome: read({ existing, notices: [{ code: "olderRevision", previousRevision: 3 }] }) });
    await other.pick(file("urlaub-2028.urlaub.json"));
    expect(list.page).toBe("other");
    expect(other.focus).toBe("heading");
    expect(other.replacing).toBe(true);
    expect(other.intro).toBeUndefined();
    expect(other.submitText).toBe("Ersetzen");
    expect(other.replaceLine).toBe(
      "Diesen Plan zeigt schon „Urlaub 2028“. „Ersetzen“ übernimmt den Urlaub aus dieser Datei in „Urlaub 2028“; Name, Farbe und Platz bleiben.",
    );
    expect(other.notices).toEqual(["Diese Datei ist ein älterer Stand als der, den „Urlaub 2028“ zeigt. Ersetzt du, zeigt „Urlaub 2028“ den älteren Urlaub."]);
    expect(other.daysLine).toBe("3 Tage davon liegen im Zeitraum dieses Plans.");
  });

  it("Ersetzen puts the read into that source; the list shows it with the focus on its checkbox and states the replacement", async () => {
    const { list, other, replaces, adds } = setup({ sources, outcome: read({ existing }) });
    await other.pick(file("urlaub-2028.urlaub.json"));
    await other.submit();
    expect(adds).toEqual([]);
    expect(replaces).toEqual([{ source: "urlaub-2028", names: { de: "Urlaub 2028", en: "Leave 2028" } }]);
    expect(list.page).toBe("list");
    expect(list.focus).toEqual({ row: "urlaub-2028", control: "visible" });
    expect(list.live).toBe('text:{"kind":"replaced","name":"Urlaub 2028"}');
  });

  it("never shows differentPlan, which the worker can't send for a source it found by the plan's id", async () => {
    const { other } = setup({ sources, outcome: read({ existing, notices: [{ code: "differentPlan", previousId: "plan-2027" }, OUTDATED] }) });
    await other.pick(file("urlaub-2028.urlaub.json"));
    expect(other.notices).toEqual([
      "Diese Datei enthält deinen Urlaub aus diesem Plan auf einem älteren Stand. Öffne sie und ersetze dort diese Quelle, sonst zählt ein Tag vielleicht doppelt oder gar nicht.",
    ]);
    const added = setup({ outcome: read({ notices: [{ code: "differentPlan", previousId: "plan-2027" }] }) });
    await added.other.pick(file("urlaub-2028.urlaub.json"));
    expect(added.other.notices).toEqual([]);
  });
});

describe("refused reads", () => {
  const refused = async (refusal: Extract<OtherPlanReadOutcome, { ok: false }>["refusal"]) => {
    const { list, other } = setup({ outcome: { ok: false, refusal } });
    await other.pick(file("plan.urlaub.json"));
    expect(list.page).toBe("list");
    expect(list.focus).toBe("refusal");
    return list.refusal;
  };

  it("names the plan itself, a rule set and a plan with too many leave spans", async () => {
    expect(await refused({ code: "selfImport" })).toBe("Das ist dieser Plan selbst.");
    expect(await refused({ code: "notAPlan" })).toBe("Das ist ein Regelwerk, kein Plan. Wähle eine Plandatei (.urlaub.json) oder einen Urlaubsexport (.ics).");
    expect(await refused({ code: "limitExceeded", data: { limit: "entriesPerSource" } })).toBe(
      "Dieser Plan hat zu viele Urlaubsabschnitte für eine Kalenderquelle, höchstens 2.000.",
    );
  });

  it("refuses another calendar with the way to Aus iCal-Datei…, which hands the file read to the iCal import", async () => {
    const { list, other, toIcs } = setup({ outcome: { ok: false, refusal: { code: "notOwnIcs" } } });
    const picked = file("Kita.ics", "BEGIN:VCALENDAR\r\nEND:VCALENDAR");
    await other.pick(picked);
    expect(list.page).toBe("list");
    expect(list.focus).toBe("refusal");
    expect(list.refusal).toBe("„Kita.ics“ ist kein Urlaubsexport von restlos. Seine Termine kannst du als iCal-Datei hinzufügen.");
    expect(list.refusalAction?.label).toBe("Als iCal-Datei hinzufügen…");
    list.refusalAction?.run();
    await Promise.resolve();
    expect(toIcs).toEqual([{ name: "Kita.ics", size: picked.size, text: "BEGIN:VCALENDAR\r\nEND:VCALENDAR" }]);
    // The file isn't read again.
    expect(picked.reads).toBe(1);
    // Another refusal, and another page, take the button away.
    list.refuse("Anders.");
    expect(list.refusalAction).toBeUndefined();
  });

  it("refuses an own export whose plan's details are damaged, without a button", async () => {
    const { list, other } = setup({ outcome: { ok: false, refusal: { code: "brokenOwnIcs" } } });
    await other.pick(file("Urlaub_2027.ics"));
    expect(list.refusal).toBe("„Urlaub_2027.ics“ ist ein Urlaubsexport von restlos, aber die Angaben zu seinem Plan fehlen oder sind beschädigt. Exportiere ihn neu.");
    expect(list.refusalAction).toBeUndefined();
    expect(list.focus).toBe("refusal");
  });

  it("refuses a text that starts as a calendar but can't be read as one, without a button", async () => {
    const { list, other } = setup({ outcome: { ok: false, refusal: { code: "unreadableIcs" } } });
    await other.pick(file("kaputt.ics"));
    expect(list.refusal).toBe("„kaputt.ics“ lässt sich nicht als Kalenderdatei lesen.");
    expect(list.refusalAction).toBeUndefined();
    expect(list.focus).toBe("refusal");
  });

  it("gives a calendar over the size or the event limit the iCal import's texts", async () => {
    const { list, other } = setup({ outcome: { ok: false, refusal: { code: "limitExceeded", data: { limit: "icsBytes" } } } });
    await other.pick(file("gross.ics"));
    expect(list.refusal).toBe("Die Datei ist größer als 5 MB.");
    const many = setup({ outcome: { ok: false, refusal: { code: "limitExceeded", data: { limit: "icsEvents" } } } });
    await many.other.pick(file("viele.ics"));
    expect(many.list.refusal).toBe("„viele.ics“ hat zu viele Termine für den Import. Exportiere aus deinem Kalender nur den Zeitraum, den du brauchst.");
  });

  it("gives the reader's refusals the Open dialog's texts", async () => {
    expect(await refused({ code: "notJson", data: { line: 1, column: 2 } })).toBe("Diese Datei ist kein gültiges JSON. Der Fehler steht in Zeile 1, Spalte 2.");
    expect(await refused({ code: "unknownSchema" })).toBe("Das ist keine restlos-Datei.");
    expect(await refused({ code: "limitExceeded", data: { limit: "notes" } })).toBe("Der Plan dieser Datei hat mehr als 2.000 Notizen.");
  });

  it("refuses a file over the reader's limit before reading it, and one the browser can't read", async () => {
    const { list, other, texts } = setup();
    const big = file("gross.urlaub.json", "x", LIMITS.fileBytes + 4);
    await other.pick(big);
    expect(big.reads).toBe(0);
    expect(texts).toEqual([]);
    expect(list.refusal).toBe("Diese Datei ist größer als 10 MB.");
    const broken = { name: "kaputt.urlaub.json", size: 10, text: () => Promise.reject(new Error("gone")) };
    await other.pick(broken);
    expect(list.refusal).toBe("Diese Datei ließ sich nicht lesen.");
    expect(list.page).toBe("list");
  });

  it("stays on the list without a word when the worker doesn't answer", async () => {
    const { list, other } = setup({ outcome: undefined });
    await other.pick(file("urlaub-2028.urlaub.json"));
    expect(list.page).toBe("list");
    expect(list.refusal).toBeUndefined();
  });
});

describe("a pick that is still reading", () => {
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };

  /** Reads the test answers by hand, in turn. */
  function slow() {
    const answers: ((outcome: OtherPlanReadOutcome) => void)[] = [];
    return {
      read: () => new Promise<OtherPlanReadOutcome>((resolve) => answers.push(resolve)),
      answer: (outcome: OtherPlanReadOutcome) => answers.shift()?.(outcome),
    };
  }

  it("ignores a second pick until the first answers, so a refusal can't cover the page of the first", async () => {
    const worker = slow();
    const { list, other, texts } = setup({ read: worker.read });
    const first = other.pick(file("urlaub-2028.urlaub.json", "A"));
    await settle();
    expect(list.picking).toBe(true);
    const second = file("plan.regeln.json", "B");
    await other.pick(second);
    expect(second.reads).toBe(0);
    worker.answer(read());
    await first;
    expect(texts).toEqual(["A"]);
    expect(list.page).toBe("other");
    expect(list.refusal).toBeUndefined();
    expect(list.picking).toBe(false);
  });

  it("changes nothing in a new opening of the dialog", async () => {
    const worker = slow();
    const { list, other } = setup({ read: worker.read });
    const first = other.pick(file("urlaub-2028.urlaub.json"));
    await settle();
    list.reset();
    other.reset();
    expect(list.picking).toBe(false);
    worker.answer(read());
    await first;
    expect(list.page).toBe("list");
    expect(other.focus).toBeUndefined();
  });
});
