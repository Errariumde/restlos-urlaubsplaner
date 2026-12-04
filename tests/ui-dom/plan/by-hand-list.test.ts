// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import { dayFromIso } from "../../../src/engine/days.ts";
import type { EditFailure, PlanEdit } from "../../../src/engine/file/edit.ts";
import de from "../../../src/ui/i18n/de.json";
import en from "../../../src/ui/i18n/en.json";
import type { Catalog } from "../../../src/ui/i18n/locale.ts";
import { ByHandListState } from "../../../src/ui/plan/by-hand-list.svelte.ts";
import type { ByHandList, ByHandRow } from "../../../src/ui/worker/protocol.ts";

const catalogs: Record<"de" | "en", Catalog> = { de, en };
const t =
  (locale: "de" | "en") =>
  (key: string, args?: Record<string, string | number>): string =>
    String(new IntlMessageFormat(catalogs[locale][key] ?? key, locale).format(args));

const day = dayFromIso;
const note = (iso: string, text: string, options: { cut?: boolean; inPeriod?: boolean } = {}): ByHandRow => ({
  kind: "note",
  day: day(iso),
  inPeriod: options.inPeriod ?? true,
  text,
  cut: options.cut ?? false,
});
const override = (iso: string, required: number, computed?: number, inPeriod = true): ByHandRow => ({
  kind: "override",
  day: day(iso),
  inPeriod,
  required,
  part: "end",
  ...(computed === undefined ? {} : { computed }),
});
const exception = (iso: string, sourceId: string, name: { de: string; en: string }, inPeriod = true): ByHandRow => ({
  kind: "exception",
  day: day(iso),
  inPeriod,
  sourceId,
  name,
});

/**
 * A list over `rows`; each edit is recorded and answered with `answer`, and a successful one takes the edited row
 * out, as the worker would; `said` is the result's words the status gives.
 */
function setup(initial: readonly ByHandRow[], options: { more?: number; answer?: boolean | EditFailure; locale?: "de" | "en" } = {}) {
  let rows = [...initial];
  const edits: PlanEdit[] = [];
  const years: boolean[] = [];
  let loads = 0;
  const list = new ByHandListState({
    load: () => {
      loads += 1;
      const answer: ByHandList = { rows, moreExceptions: options.more ?? 0 };
      return Promise.resolve(answer);
    },
    edit: (edit, withYear) => {
      edits.push(edit);
      years.push(withYear);
      const answer = options.answer ?? true;
      if (answer === true) {
        rows = rows.filter((row) => {
          if (row.day !== edit.day) return true;
          if (edit.kind === "note") return row.kind !== "note";
          if (edit.kind === "override") return row.kind !== "override";
          return !(row.kind === "exception" && edit.kind === "needExceptionRemove" && row.sourceId === edit.sourceId);
        });
      }
      return Promise.resolve(answer);
    },
    said: () => `said ${String(edits.length)}`,
    t: t(options.locale ?? "de"),
    locale: () => options.locale ?? "de",
  });
  return { list, edits, years, loads: () => loads };
}

const keyOf = (list: ByHandListState, index: number): string => {
  const row = list.groups.flatMap((group) => group.rows)[index];
  if (row === undefined) throw new Error(`No row ${String(index)}`);
  return row.key;
};

describe("the rows", () => {
  it("groups the rows under their months, and those outside the period at the end", async () => {
    const { list } = setup([
      note("2026-12-15", "Vorher", { inPeriod: false }),
      note("2027-05-03", "Brückentag"),
      override("2027-05-03", 240, 480),
      exception("2027-12-28", "kita", { de: "Kita", en: "Daycare" }),
      note("2028-03-01", "Nachher", { inPeriod: false }),
    ]);
    await list.open();
    expect(list.groups.map((group) => group.heading)).toEqual(["Mai 2027", "Dezember 2027", "Außerhalb des Planzeitraums"]);
    expect(list.groups.map((group) => group.rows.length)).toEqual([2, 1, 2]);
    const [may, december, outside] = list.groups;
    expect(may?.rows.map((row) => row.date)).toEqual(["Montag, 3. Mai 2027", "Montag, 3. Mai 2027"]);
    expect(may?.rows.every((row) => row.jump)).toBe(true);
    expect(december?.rows[0]?.jump).toBe(true);
    expect(outside?.rows.map((row) => row.jump)).toEqual([false, false]);
    expect(outside?.rows.map((row) => row.date)).toEqual(["Dienstag, 15. Dezember 2026", "Mittwoch, 1. März 2028"]);
    expect(list.empty).toBe(false);
  });

  it("says what each row holds, with the note's text isolated and cut with an ellipsis", async () => {
    const { list } = setup([
      note("2027-05-03", "Brückentag"),
      note("2027-05-04", "Ein langer Text", { cut: true }),
      override("2027-05-05", 240, 480),
      override("2027-05-06", 0, 240),
      override("2027-05-07", 480, 0),
      exception("2027-05-11", "kita", { de: "Kita", en: "Daycare" }),
      override("2026-12-15", 240, undefined, false),
    ]);
    await list.open();
    const texts = list.groups.flatMap((group) => group.rows.map((row) => row.text));
    expect(texts).toEqual([
      "Notiz: ⁨Brückentag⁩",
      "Notiz: ⁨Ein langer Text…⁩",
      "Soll: ½ Tag (wie berechnet: 1 Tag)",
      "Soll: frei (wie berechnet: ½ Tag)",
      "Soll: 1 Tag (wie berechnet: frei)",
      "Ausnahme: „⁨Kita⁩“ braucht an diesem Tag keine Freizeit",
      "Soll: ½ Tag",
    ]);
  });

  it("names each remove button by its kind and date, and an exception's by its source", async () => {
    const { list } = setup([
      note("2027-05-03", "Brückentag"),
      override("2027-05-03", 240, 480),
      exception("2027-05-03", "kita", { de: "Kita", en: "Daycare" }),
      exception("2027-05-03", "school", { de: "Schule", en: "School" }),
    ]);
    await list.open();
    expect(list.groups[0]?.rows.map((row) => row.removeLabel)).toEqual([
      "Notiz am 3. Mai entfernen",
      "Änderung am 3. Mai entfernen",
      "Ausnahme am 3. Mai in „⁨Kita⁩“ entfernen",
      "Ausnahme am 3. Mai in „⁨Schule⁩“ entfernen",
    ]);
  });

  it("names the year in a remove button outside the period, and inside it where the day and month come in two years", async () => {
    const kita = { de: "Kita", en: "Daycare" };
    const { list } = setup([
      exception("2025-01-01", "kita", kita, false),
      exception("2026-01-01", "kita", kita, false),
      note("2027-01-04", "Erster Montag"),
      note("2027-05-03", "Brückentag"),
      note("2028-01-04", "Wieder Montag"),
    ]);
    await list.open();
    const names = list.groups.flatMap((group) => group.rows.map((row) => row.removeLabel));
    expect(names).toEqual([
      "Notiz am 4. Jan. 2027 entfernen",
      "Notiz am 3. Mai entfernen",
      "Notiz am 4. Jan. 2028 entfernen",
      "Ausnahme am 1. Jan. 2025 in „⁨Kita⁩“ entfernen",
      "Ausnahme am 1. Jan. 2026 in „⁨Kita⁩“ entfernen",
    ]);
    expect(new Set(names).size).toBe(names.length);
  });

  it("asks for the year in the result where the remove button names it", async () => {
    const kita = { de: "Kita", en: "Daycare" };
    const { list, years } = setup([exception("2025-01-01", "kita", kita, false), note("2027-01-04", "Erster Montag"), note("2027-05-03", "Brückentag"), note("2028-01-04", "Wieder Montag")]);
    await list.open();
    // Rows: 4 Jan 2027, 3 May 2027, 4 Jan 2028, then 1 Jan 2025 outside the period.
    await list.remove(keyOf(list, 3));
    await list.remove(keyOf(list, 1));
    await list.remove(keyOf(list, 0));
    // The 4 Jan 2028 note is now the only 4 January: its name drops the year, and so does its result.
    await list.remove(keyOf(list, 0));
    expect(years).toEqual([true, false, true, false]);
  });

  it("speaks English too", async () => {
    const { list } = setup([note("2027-05-03", "Bridge day"), override("2027-05-04", 240, 480), exception("2027-05-11", "kita", { de: "Kita", en: "Daycare" })], {
      locale: "en",
    });
    await list.open();
    expect(list.groups[0]?.heading).toBe("May 2027");
    expect(list.groups[0]?.rows.map((row) => row.text)).toEqual([
      "Note: ⁨Bridge day⁩",
      "Required work: ½ day (as computed: 1 day)",
      "Exception: “⁨Daycare⁩” needs no time off on this day",
    ]);
    expect(list.groups[0]?.rows.map((row) => row.removeLabel)).toEqual(["Remove the note on 3 May", "Remove the change on 4 May", "Remove the exception on 11 May from “⁨Daycare⁩”"]);
  });

  it("is empty with a sentence that says where notes and changes are made", async () => {
    const { list } = setup([]);
    expect(list.empty).toBe(false);
    await list.open();
    expect(list.empty).toBe(true);
    expect(list.groups).toEqual([]);
    expect(list.emptyText).toBe("Keine Notizen und keine von Hand geänderten Tage. Beides legst du in den Details eines Tages an.");
  });

  it("says how many exceptions in the period it leaves out", async () => {
    const { list } = setup([exception("2027-05-11", "kita", { de: "Kita", en: "Daycare" })], { more: 1555 });
    await list.open();
    expect(list.more).toBe("1.555 weitere Ausnahmen werden nicht gezeigt.");
    const one = setup([exception("2027-05-11", "kita", { de: "Kita", en: "Daycare" })], { more: 1 });
    await one.list.open();
    expect(one.list.more).toBe("1 weitere Ausnahme wird nicht gezeigt.");
    const none = setup([exception("2027-05-11", "kita", { de: "Kita", en: "Daycare" })]);
    await none.list.open();
    expect(none.list.more).toBe("");
  });
});

describe("a removal", () => {
  const rows = (): ByHandRow[] => [
    note("2027-05-03", "Brückentag"),
    override("2027-05-03", 240, 480),
    exception("2027-12-28", "kita", { de: "Kita", en: "Daycare" }),
    note("2026-12-15", "Vorher", { inPeriod: false }),
  ];

  it("sends one edit per kind, from the list", async () => {
    const { list, edits } = setup(rows());
    await list.open();
    await list.remove(keyOf(list, 3));
    await list.remove(keyOf(list, 2));
    await list.remove(keyOf(list, 1));
    await list.remove(keyOf(list, 0));
    expect(edits).toEqual([
      { kind: "note", day: day("2026-12-15"), text: null },
      { kind: "needExceptionRemove", day: day("2027-12-28"), sourceId: "kita" },
      { kind: "override", day: day("2027-05-03"), required: null },
      { kind: "note", day: day("2027-05-03"), text: null },
    ]);
  });

  it("loads the rows again and says the result in the live line, announced again when the words repeat", async () => {
    const { list, loads } = setup(rows());
    await list.open();
    expect(list.live).toBe("");
    expect(loads()).toBe(1);
    await list.remove(keyOf(list, 0));
    expect(loads()).toBe(2);
    expect(list.groups.flatMap((group) => group.rows).length).toBe(3);
    expect(list.live).toBe("said 1");
    const first = list.count;
    await list.remove(keyOf(list, 0));
    expect(list.live).toBe("said 2");
    expect(list.count).toBe(first + 1);
  });

  it("moves the focus to the row in its place, else the last row, else the heading", async () => {
    const { list } = setup(rows());
    await list.open();
    // The first row of May: the next row (the change on the same day) takes its place.
    const second = keyOf(list, 1);
    await list.remove(keyOf(list, 0));
    expect(list.focus).toEqual({ key: second });
    // The last row of a month: the next month's row.
    const december = keyOf(list, 1);
    await list.remove(keyOf(list, 0));
    expect(list.focus).toEqual({ key: december });
    // The last row of the list: the row before it.
    const before = keyOf(list, 0);
    await list.remove(keyOf(list, 1));
    expect(list.focus).toEqual({ key: before });
    // The only row: the dialog's heading.
    await list.remove(keyOf(list, 0));
    expect(list.focus).toBe("heading");
    expect(list.empty).toBe(true);
  });

  it("keeps the rows on a refusal and says why", async () => {
    const { list } = setup(rows(), { answer: "sourceDays" });
    await list.open();
    await list.remove(keyOf(list, 2));
    expect(list.groups.flatMap((group) => group.rows).length).toBe(4);
    expect(list.live).toBe("Ohne diese Ausnahme hätten die Kalenderquellen zu viele Tage. Die Ausnahme bleibt eingetragen.");
    expect(list.focus).toBeUndefined();
  });

  it("does nothing when the edit didn't start, such as while a save runs", async () => {
    const { list, loads } = setup(rows(), { answer: false });
    await list.open();
    await list.remove(keyOf(list, 0));
    expect(loads()).toBe(1);
    expect(list.live).toBe("");
  });

  it("takes one removal at a time: a second press while the first runs does nothing", async () => {
    const { list, edits } = setup(rows());
    await list.open();
    const key = keyOf(list, 0);
    const first = list.remove(key);
    const second = list.remove(keyOf(list, 1));
    await Promise.all([first, second]);
    expect(edits).toHaveLength(1);
  });

  it("starts afresh on each opening: an empty live line and no focus", async () => {
    const { list } = setup(rows());
    await list.open();
    await list.remove(keyOf(list, 0));
    await list.open();
    expect(list.live).toBe("");
    expect(list.focus).toBeUndefined();
  });
});
