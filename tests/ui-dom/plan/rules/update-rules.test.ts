// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import type { EditFailure } from "../../../../src/engine/file/edit.ts";
import { LIMITS } from "../../../../src/engine/file/limits.ts";
import type { RowKey } from "../../../../src/engine/file/rule-set-diff.ts";
import de from "../../../../src/ui/i18n/de.json";
import en from "../../../../src/ui/i18n/en.json";
import type { FileLike } from "../../../../src/ui/files/opening.ts";
import { UpdateRulesState } from "../../../../src/ui/plan/rules/update-rules.svelte.ts";
import type { CountryMeta, RuleSetCheck, RuleSetReadOutcome, RuleSetRowView, RuleSetView } from "../../../../src/ui/worker/protocol.ts";

const catalog: Record<string, string> = de;

/** The German catalog's text, as the dialog shows it. */
function t(key: string, args?: Record<string, string | number>): string {
  const message = catalog[key];
  if (message === undefined) throw new Error(`No message ${key}`);
  return String(new IntlMessageFormat(message, "de").format(args));
}

const COUNTRY: CountryMeta = { id: "DE", nameKey: "country.DE", workWeek: { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 }, regions: [], localRules: [] };

const row = (key: RowKey, group: RuleSetRowView["group"], checked: boolean, rest: Partial<RuleSetRowView> = {}): RuleSetRowView => ({
  key,
  group,
  kind: group === "contract" ? "field" : "differs",
  own: false,
  checked,
  name: group === "contract" ? undefined : { de: key },
  id: group === "contract" ? undefined : key,
  aspects: [],
  ...rest,
});

const ROWS: readonly RuleSetRowView[] = [
  row("contract:description", "contract", true),
  row("contract:week", "contract", false),
  row("rule:a", "rules", false, { own: true }),
  row("rule:b", "rules", true),
  row("rule:c", "rules", true, { kind: "missing" }),
  row("source:kita", "sources", true, { kind: "gone" }),
];

const view = (rest: Partial<RuleSetView> = {}): RuleSetView => ({
  ruleSet: { id: "firma", name: { de: "Firma 2027" }, revision: 4 },
  planRuleSet: { id: "firma", name: { de: "Firma 2027" }, revision: 3 },
  relation: "newer",
  recordable: true,
  rows: ROWS,
  unchanged: 2,
  ...rest,
});

const CHECK: RuleSetCheck = { before: 7 * 480, after: 7 * 480, freeDays: 0, offUnit: [], offUnitCount: 0 };

const file = (name: string, text = "{}", size = text.length): FileLike & { reads: number } => {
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

/** A promise and its resolve, for answers that come in another order. */
function later<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}

interface Options {
  readonly outcome?: RuleSetReadOutcome | undefined;
  /** The worker's reads, in place of `outcome`: each text's answer. */
  readonly read?: (text: string) => Promise<RuleSetReadOutcome | undefined>;
  /** The worker's checks, each chosen list's answer. */
  readonly check?: (chosen: readonly RowKey[]) => Promise<RuleSetCheck | EditFailure | undefined>;
  readonly update?: boolean | EditFailure;
  /** `app.occupied` at each pick. */
  readonly occupied?: () => boolean;
}

function setup(options: Options = {}) {
  const texts: string[] = [];
  const checks: (readonly RowKey[])[] = [];
  const updates: { chosen: readonly RowKey[]; count: number }[] = [];
  const state = new UpdateRulesState({
    read: (text) => {
      texts.push(text);
      if (options.read !== undefined) return options.read(text);
      return Promise.resolve("outcome" in options ? options.outcome : { ok: true, view: view(), check: CHECK });
    },
    check: (chosen) => {
      checks.push(chosen);
      return options.check?.(chosen) ?? Promise.resolve(CHECK);
    },
    update: (chosen, count) => {
      updates.push({ chosen, count });
      return Promise.resolve(options.update ?? true);
    },
    country: () => Promise.resolve(COUNTRY),
    occupied: () => options.occupied?.() ?? false,
    t,
    locale: () => "de",
  });
  return { state, texts, checks, updates };
}

/** Lets the pending answers of the fakes come in. */
const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

const keys = (state: UpdateRulesState): string[][] => state.groups.map((group) => group.rows.map((entry) => entry.key));

describe("the read", () => {
  it("shows the view with the rows that start checked, the file line and the hint", async () => {
    const { state, texts } = setup();
    expect(await state.pick(file("firma.rev4.regeln.json", "TEXT"))).toBe("shown");
    expect(texts).toEqual(["TEXT"]);
    expect(state.stage).toBe("ready");
    expect(state.fileLine).toBe("„Firma 2027“, Revision 4. Dein Plan stammt aus Revision 3.");
    expect(state.notice).toBeUndefined();
    expect(state.chosen).toEqual(["contract:description", "rule:b", "rule:c", "source:kita"]);
    expect(state.unchangedLine).toBe("Unverändert: 2");
    expect(state.country).toBe(COUNTRY);
    expect(state.focus).toBe("title");
  });

  it("puts the checked rows of a group first, each part in the view's order, and only groups with rows", async () => {
    const { state } = setup();
    await state.pick(file("a.regeln.json"));
    expect(state.groups.map((group) => [group.group, group.bulk])).toEqual([
      ["contract", false],
      ["rules", true],
      ["sources", true],
    ]);
    expect(keys(state)).toEqual([["contract:description", "contract:week"], ["rule:b", "rule:c", "rule:a"], ["source:kita"]]);
    // The order stays as the rows started, whatever is checked later.
    state.toggle("rule:a", true);
    state.toggle("rule:b", false);
    expect(keys(state)[1]).toEqual(["rule:b", "rule:c", "rule:a"]);
  });

  it("names the relation of another rule set, a plan without one, an older and the same revision", async () => {
    const cases: [RuleSetView["relation"], string][] = [
      [
        "other",
        "Dein Plan stammt aus „Firma 2026“, diese Datei ist ein anderes Regelwerk: „Firma 2027“. Teile aus „Firma 2026“, die es darin nicht gibt, stehen unter „nicht mehr im Regelwerk“.",
      ],
      ["none", "Dein Plan stammt aus keinem Regelwerk. Teile, die du selbst angelegt hast, bleiben."],
      ["older", "Diese Datei ist älter als die, aus der dein Plan stammt (Revision 5). Setzt du Häkchen, gehen diese Regeln auf den älteren Stand zurück."],
      ["same", "Diese Datei hat dieselbe Revision wie die, aus der dein Plan stammt. Was abweicht, wurde wahrscheinlich in deinem Plan geändert."],
    ];
    for (const [relation, notice] of cases) {
      const planRuleSet =
        relation === "none" ? undefined : { id: relation === "other" ? "alt" : "firma", name: { de: relation === "other" ? "Firma 2026" : "Firma 2027" }, revision: relation === "older" ? 5 : 4 };
      const { state } = setup({ outcome: { ok: true, view: view({ relation, planRuleSet }), check: CHECK } });
      await state.pick(file("a.regeln.json"));
      expect(state.fileLine).toBe("„Firma 2027“, Revision 4.");
      expect(state.notice).toBe(notice);
    }
  });

  it("names a rule set without a name by its id", async () => {
    const { state } = setup({ outcome: { ok: true, view: view({ ruleSet: { id: "firma", name: undefined, revision: 4 } }), check: CHECK } });
    await state.pick(file("a.regeln.json"));
    expect(state.fileLine).toBe("„firma“, Revision 4. Dein Plan stammt aus Revision 3.");
  });

  it("shows the refusal of the rows that start checked in the warning, and the rows can be unchecked", async () => {
    const { state, checks } = setup({ outcome: { ok: true, view: view(), refused: "sources" } });
    await state.pick(file("a.regeln.json"));
    expect(state.stage).toBe("ready");
    expect(state.warningLines).toEqual([`Ein Plan hat höchstens ${String(LIMITS.sources)} Kalenderquellen. Nimm Häkchen weg, um weniger zu übernehmen.`]);
    state.toggle("source:kita", false);
    await settle();
    expect(checks).toEqual([["contract:description", "rule:b", "rule:c"]]);
    expect(state.warningLines).toEqual([]);
  });

  it("gives nothing to show when the worker doesn't answer", async () => {
    const { state } = setup({ outcome: undefined });
    expect(await state.pick(file("a.regeln.json"))).toBe("failed");
  });

  it("reads nothing while the app is occupied: busy from the menu, the refusal inside the dialog", async () => {
    let occupied = true;
    const { state, texts } = setup({ occupied: () => occupied });
    expect(await state.pick(file("a.regeln.json"))).toBe("busy");
    expect(state.stage).toBe("empty");
    expect(state.picking).toBe(false);
    occupied = false;
    await state.pick(file("a.regeln.json"));
    expect(state.stage).toBe("ready");
    occupied = true;
    expect(await state.pick(file("b.regeln.json"))).toBe("shown");
    expect(state.stage).toBe("refused");
    expect(state.refusal).toEqual({ sentence: t("updateRules.busy"), entries: [] });
    expect(state.focus).toBe("title");
    expect(texts).toEqual(["{}"]);
  });
});

describe("the page's refusals", () => {
  it("refuses a file over the limit before reading it, and one that can't be read", async () => {
    const { state, texts } = setup();
    const big = file("gross.regeln.json", "x", LIMITS.fileBytes + 4);
    expect(await state.pick(big)).toBe("shown");
    expect(big.reads).toBe(0);
    expect(texts).toEqual([]);
    expect(state.stage).toBe("refused");
    expect(state.refusal?.sentence).toBe(t("open.refused.tooLarge"));
    // The byte-order mark doesn't count.
    await state.pick(file("bom.regeln.json", "{}", LIMITS.fileBytes + 3));
    expect(texts).toEqual(["{}"]);
    await state.pick({ unreadable: "weg.regeln.json" });
    expect(state.refusal?.sentence).toBe(t("open.refused.unreadable"));
    const broken: FileLike = { name: "b.regeln.json", size: 2, text: () => Promise.reject(new Error("gone")) };
    await state.pick(broken);
    expect(state.refusal?.sentence).toBe(t("open.refused.unreadable"));
  });
});

describe("the worker's refusals", () => {
  it("says a plan file is no rule set, lists the Errors, and words the reader's refusals as the open dialog does", async () => {
    const plan = setup({ outcome: { ok: false, refusal: { code: "notRuleSet" } } });
    await plan.state.pick(file("a.urlaub.json"));
    expect(plan.state.stage).toBe("refused");
    expect(plan.state.refusal).toEqual({ sentence: "Diese Datei ist eine Plandatei, kein Regelwerk.", entries: [] });
    const entry = { code: "duplicateId", path: "contract.rules[1].id" } as const;
    const errors = setup({ outcome: { ok: false, refusal: { code: "errors", report: [entry] } } });
    await errors.state.pick(file("b.regeln.json"));
    expect(errors.state.refusal).toEqual({ sentence: "Diese Datei hat Fehler. Öffne sie, um sie zu prüfen.", entries: [{ ...entry, severity: "error" }] });
    const json = setup({ outcome: { ok: false, refusal: { code: "newerSchema" } } });
    await json.state.pick(file("c.regeln.json"));
    expect(json.state.refusal?.sentence).toBe(t("open.refused.newerSchema"));
  });

  it("“Andere Datei wählen…” reads the next file, and an answer of the earlier one changes nothing", async () => {
    const first = later<RuleSetReadOutcome | undefined>();
    let reads = 0;
    const { state, texts } = setup({
      read: () => {
        reads++;
        return reads === 1 ? Promise.resolve({ ok: false, refusal: { code: "notRuleSet" } }) : reads === 2 ? first.promise : Promise.resolve({ ok: true, view: view(), check: CHECK });
      },
    });
    await state.pick(file("plan.urlaub.json", "ONE"));
    expect(state.stage).toBe("refused");
    const slow = state.pick(file("slow.regeln.json", "TWO"));
    await settle();
    expect(state.picking).toBe(true);
    expect(await state.pick(file("firma.regeln.json", "THREE"))).toBe("shown");
    expect(state.stage).toBe("ready");
    first.resolve({ ok: false, refusal: { code: "notRuleSet" } });
    expect(await slow).toBe("stale");
    expect(state.stage).toBe("ready");
    expect(state.picking).toBe(false);
    expect(texts).toEqual(["ONE", "TWO", "THREE"]);
  });
});

describe("the choice", () => {
  it("“Alle” and “Keine” check and clear a group; the contract has neither", async () => {
    const { state } = setup();
    await state.pick(file("a.regeln.json"));
    state.setGroup("rules", true);
    expect(state.chosen).toEqual(["contract:description", "rule:a", "rule:b", "rule:c", "source:kita"]);
    state.setGroup("rules", false);
    expect(state.chosen).toEqual(["contract:description", "source:kita"]);
    expect(state.groups.find((group) => group.group === "contract")?.bulk).toBe(false);
  });

  it("asks the worker again after each change, and shows only the newest answer", async () => {
    const answers = [later<RuleSetCheck | EditFailure | undefined>(), later<RuleSetCheck | EditFailure | undefined>()];
    let calls = 0;
    const { state, checks } = setup({ check: () => answers[calls++]!.promise });
    await state.pick(file("a.regeln.json"));
    expect(state.warningLines).toEqual([]);
    state.toggle("rule:a", true);
    state.toggle("contract:week", true);
    expect(checks).toEqual([
      ["contract:description", "contract:week", "rule:a", "rule:b", "rule:c", "source:kita"].filter((key) => key !== "contract:week"),
      ["contract:description", "contract:week", "rule:a", "rule:b", "rule:c", "source:kita"],
    ]);
    answers[1]!.resolve({ before: 7 * 480, after: 4 * 480, freeDays: 2, offUnit: [], offUnitCount: 0 });
    await settle();
    answers[0]!.resolve({ before: 7 * 480, after: 1 * 480, freeDays: 0, offUnit: [], offUnitCount: 0 });
    await settle();
    expect(state.warningLines).toEqual([
      "Danach bleiben 4\u00a0Tage Urlaub statt 7.",
      "2 Tage mit Urlaub liegen dann auf freien Tagen und kosten kein Kontingent mehr. Sie stehen unter „Probleme“.",
    ]);
  });

  it("words one day left, a fraction, and the leave off the new unit as Plan settings does", async () => {
    const { state } = setup({ check: () => Promise.resolve({ before: 960, after: 240, freeDays: 0, offUnit: [0, 1, 2, 3, 4], offUnitCount: 5 }) });
    await state.pick(file("a.regeln.json"));
    state.toggle("rule:a", true);
    await settle();
    expect(state.warningLines).toEqual([
      "Danach bleibt ½\u00a0Tag Urlaub statt 2.",
      "5 Tage haben Urlaub, der nicht in die neue Einheit passt: 1. Jan. 1970, 2. Jan. 1970, 3. Jan. 1970 und 2 weitere. Er bleibt, bis du ihn änderst.",
    ]);
  });
});

describe("the days left", () => {
  /** The warning's first line for the days left `before` and `after`, in units. */
  async function leftLine(before: number, after: number): Promise<string | undefined> {
    const { state } = setup({ check: () => Promise.resolve({ before, after, freeDays: 0, offUnit: [], offUnitCount: 0 }) });
    await state.pick(file("a.regeln.json"));
    state.toggle("rule:a", true);
    await settle();
    return state.warningLines[0];
  }

  it("writes an amount below zero as days over the allowance, as the allowance panel does, before and after", async () => {
    expect(await leftLine(2 * 480, 3 * 480)).toBe("Danach bleiben 3\u00a0Tage Urlaub statt 2.");
    expect(await leftLine(2 * 480, -480)).toBe("Danach: 1\u00a0Tag über dem Kontingent statt 2\u00a0Tage übrig.");
    expect(await leftLine(-480, 3 * 480)).toBe("Danach: 3\u00a0Tage übrig statt 1\u00a0Tag über dem Kontingent.");
    expect(await leftLine(-480, -2.5 * 480)).toBe("Danach: 2½\u00a0Tage über dem Kontingent statt 1.");
    expect(await leftLine(480, 0)).toBe("Danach bleiben 0\u00a0Tage Urlaub statt 1.");
  });

  it("says the same in English", async () => {
    const english = (key: string, args?: Record<string, string | number>): string => String(new IntlMessageFormat((en as Record<string, string>)[key] ?? "", "en").format(args));
    const line = async (before: number, after: number): Promise<string | undefined> => {
      const state = new UpdateRulesState({
        read: () => Promise.resolve({ ok: true, view: view(), check: { before, after, freeDays: 0, offUnit: [], offUnitCount: 0 } }),
        check: () => Promise.resolve(CHECK),
        update: () => Promise.resolve(true),
        country: () => Promise.resolve(COUNTRY),
        occupied: () => false,
        t: english,
        locale: () => "en",
      });
      await state.pick(file("a.regeln.json"));
      return state.warningLines[0];
    };
    expect(await line(2 * 480, 480)).toBe("Afterwards 1\u00a0day of leave is left instead of 2.");
    expect(await line(2 * 480, -480)).toBe("Afterwards: 1\u00a0day over the allowance instead of 2\u00a0days left.");
    expect(await line(-480, 3 * 480)).toBe("Afterwards: 3\u00a0days left instead of 1\u00a0day over the allowance.");
    expect(await line(-480, -2 * 480)).toBe("Afterwards: 2\u00a0days over the allowance instead of 1.");
  });
});

describe("“Aktualisieren”", () => {
  it("sends the chosen rows in the view's order with their number, and closes", async () => {
    const { state, updates } = setup();
    await state.pick(file("a.regeln.json"));
    state.toggle("rule:a", true);
    expect(await state.submit()).toBe(true);
    expect(updates).toEqual([{ chosen: ["contract:description", "rule:a", "rule:b", "rule:c", "source:kita"], count: 5 }]);
  });

  it("with no row checked records a recordable rule set", async () => {
    const { state, updates } = setup();
    await state.pick(file("a.regeln.json"));
    state.setGroup("contract", false);
    state.setGroup("rules", false);
    state.setGroup("sources", false);
    expect(await state.submit()).toBe(true);
    expect(updates).toEqual([{ chosen: [], count: 0 }]);
  });

  it("with no row checked refuses for the same or an older revision, with the focus on the first checkbox, until a box changes", async () => {
    const { state, updates } = setup({ outcome: { ok: true, view: view({ relation: "same", recordable: false, rows: ROWS.map((entry) => ({ ...entry, checked: false })) }), check: CHECK } });
    await state.pick(file("a.regeln.json"));
    expect(state.chosen).toEqual([]);
    expect(await state.submit()).toBe(false);
    expect(updates).toEqual([]);
    expect(state.noRow).toBe("Wähle mindestens eine Änderung.");
    expect(state.focus).toBe("first");
    state.toggle("rule:a", true);
    expect(state.noRow).toBeUndefined();
  });

  it("when nothing differs, records a recordable rule set, else offers only closing", async () => {
    const recordable = setup({ outcome: { ok: true, view: view({ rows: [] }), check: CHECK } });
    await recordable.state.pick(file("a.regeln.json"));
    expect(recordable.state.matches).toBe(true);
    expect(recordable.state.canUpdate).toBe(true);
    expect(recordable.state.groups).toEqual([]);
    expect(await recordable.state.submit()).toBe(true);
    expect(recordable.updates).toEqual([{ chosen: [], count: 0 }]);
    const same = setup({ outcome: { ok: true, view: view({ rows: [], relation: "same", recordable: false }), check: CHECK } });
    await same.state.pick(file("a.regeln.json"));
    expect(same.state.canUpdate).toBe(false);
  });

  it("shows a refused update with the limit, with the focus on it, and keeps the dialog", async () => {
    const { state } = setup({ update: "rules" });
    await state.pick(file("a.regeln.json"));
    expect(await state.submit()).toBe(false);
    expect(state.failure).toBe(`Ein Plan hat höchstens 1.000 Tagesregeln. Nimm Häkchen weg, um weniger zu übernehmen.`);
    expect(state.focus).toBe("failure");
    const failed = setup({ update: false });
    await failed.state.pick(file("a.regeln.json"));
    expect(await failed.state.submit()).toBe(false);
    expect(failed.state.failure).toBe("Die Regeln konnten nicht aktualisiert werden. Lade die Seite neu und versuche es noch einmal.");
  });

  it("an update of an earlier opening changes nothing after a reset", async () => {
    const gate = later<boolean | EditFailure>();
    const state = new UpdateRulesState({
      read: () => Promise.resolve({ ok: true, view: view(), check: CHECK }),
      check: () => Promise.resolve(CHECK),
      update: () => gate.promise,
      country: () => Promise.resolve(COUNTRY),
      occupied: () => false,
      t,
      locale: () => "de",
    });
    await state.pick(file("a.regeln.json"));
    const pending = state.submit();
    state.reset();
    gate.resolve("rules");
    expect(await pending).toBe(false);
    expect(state.failure).toBeUndefined();
    expect(state.stage).toBe("empty");
  });
});
