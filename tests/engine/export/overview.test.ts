// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computePlan } from "../../../src/engine/counting/plan";
import type { PlanResult } from "../../../src/engine/counting/plan";
import type { LeaveDay, Part, PlanInput, SourceDay } from "../../../src/engine/counting/types";
import { isoFromDay } from "../../../src/engine/days";
import { placeOf } from "../../../src/engine/export/ics-events";
import { overviewLines, overviewRows } from "../../../src/engine/export/overview";
import type { OverviewPlan, OverviewRow } from "../../../src/engine/export/overview";
import { planInput } from "../../../src/engine/file/model";
import { baseInput, d, FULL, HALF, span } from "../counting/helpers";
import { planFileModel } from "../file/arbitraries";
import { densePlan } from "./dense-plan";

const QUARTER = 120;
const ALLOWANCE = 30 * FULL;
const MON = "2027-06-07"; // June 2027 has no public holiday in Bavaria
const FRI = "2027-06-11";
const JUNE = { from: { year: 2027, month: 6 }, to: { year: 2027, month: 6 } };

const own = (iso: string, take = FULL, part: Part = "end"): LeaveDay => ({ day: d(iso), take, part });
const mandatory = (iso: string, take = FULL, part: Part = "end"): SourceDay => ({ type: "mandatory", day: d(iso), sourceId: "m", take, part });
const elsewhere = (iso: string, from: number, to: number): SourceDay => ({ type: "otherPlan", day: d(iso), sourceId: "o", from, to, kind: "leave" });
const work = (iso: string, required: number, part: Part = "end"): PlanInput["overrides"][number] => ({ day: d(iso), required, part });

const plan = (changes: Partial<PlanInput>): OverviewPlan => overviewRows(computePlan(baseInput(changes)));

/** A row with ISO dates and its notes as `date share place`. */
const brief = (row: OverviewRow): unknown => ({
  id: row.id,
  from: isoFromDay(row.first),
  to: isoFromDay(row.last),
  units: row.units,
  left: row.left,
  notes: row.partial.map((note) => `${isoFromDay(note.day)} ${String(note.share)} ${note.place}`),
});
const rows = (changes: Partial<PlanInput>) => plan(changes).rows.map(brief);
const id = (kind: OverviewRow["kind"], iso: string) => `${kind}:${String(d(iso))}`;

describe("overviewRows: runs", () => {
  it("gives no row without leave, and the plan's totals", () =>
    expect(plan({})).toEqual({ rows: [], totals: { allowance: ALLOWANCE, planned: 0, remaining: ALLOWANCE } }));

  it("joins two weeks over the weekend into one row of their working days", () => {
    const days = [...span(MON, FRI), ...span("2027-06-14", "2027-06-16")];
    expect(plan({ leave: days.map((iso) => own(iso)) })).toEqual({
      rows: [{ id: id("leave", MON), kind: "leave", first: d(MON), last: d("2027-06-16"), units: 8 * FULL, partial: [], left: ALLOWANCE - 8 * FULL }],
      totals: { allowance: ALLOWANCE, planned: 8 * FULL, remaining: ALLOWANCE - 8 * FULL },
    });
  });

  it("starts at the first and ends at the last charged day, without the free days around", () =>
    expect(rows({ leave: [own("2027-06-05"), own(FRI), own("2027-06-12"), own("2027-06-13")] })).toEqual([
      { id: id("leave", FRI), from: FRI, to: FRI, units: FULL, left: ALLOWANCE - FULL, notes: [] },
    ]));

  it.each<[string, Partial<PlanInput>]>([
    ["an override", { overrides: [work("2027-06-09", 0)] }],
    ["a closure", { sources: [{ type: "holiday", day: d("2027-06-09"), sourceId: "h", required: 0 }] }],
  ])("bridges a weekday without required work by %s", (_, changes) =>
    expect(rows({ ...changes, leave: ["2027-06-08", "2027-06-09", "2027-06-10"].map((iso) => own(iso)) })).toMatchObject([
      { from: "2027-06-08", to: "2027-06-10", units: 2 * FULL },
    ]));

  it("bridges a public holiday", () =>
    expect(rows({ leave: [own("2027-05-05"), own("2027-05-06"), own("2027-05-07")] })).toMatchObject([{ from: "2027-05-05", to: "2027-05-07", units: 2 * FULL }]));

  it.each<[string, Partial<PlanInput>]>([
    ["a working day without leave", {}],
    ["a working day with another plan's leave", { sources: [elsewhere("2027-06-09", 0, FULL)] }],
    ["a working day with only mandatory leave", { sources: [mandatory("2027-06-09")] }],
  ])("ends a run at %s", (_, changes) =>
    expect(rows({ ...changes, leave: [own("2027-06-08"), own("2027-06-10")] }).filter((row) => (row as { id: string }).id.startsWith("leave"))).toMatchObject([
      { from: "2027-06-08", to: "2027-06-08" },
      { from: "2027-06-10", to: "2027-06-10" },
    ]));

  it("keeps a run over a partial day", () =>
    expect(rows({ leave: [own("2027-06-08"), own("2027-06-09", HALF, "start"), own("2027-06-10")] })).toEqual([
      { id: id("leave", "2027-06-08"), from: "2027-06-08", to: "2027-06-10", units: 2 * FULL + HALF, left: ALLOWANCE - 2 * FULL - HALF, notes: ["2027-06-09 240 morning"] },
    ]));

  it("gives mandatory leave rows of its own, joined the same way", () =>
    expect(rows({ sources: span("2027-06-10", "2027-06-15").map((iso) => mandatory(iso)), leave: [own("2027-06-09"), own("2027-06-16")] })).toEqual([
      { id: id("leave", "2027-06-09"), from: "2027-06-09", to: "2027-06-09", units: FULL, left: ALLOWANCE - FULL, notes: [] },
      { id: id("mandatory", "2027-06-10"), from: "2027-06-10", to: "2027-06-15", units: 4 * FULL, left: ALLOWANCE - 5 * FULL, notes: [] },
      { id: id("leave", "2027-06-16"), from: "2027-06-16", to: "2027-06-16", units: FULL, left: ALLOWANCE - 6 * FULL, notes: [] },
    ]));

  it("puts a day with both kinds in one row of each, leave before mandatory leave", () =>
    expect(rows({ leave: [own(MON, HALF, "start")], sources: [mandatory(MON, HALF, "end")] })).toEqual([
      { id: id("leave", MON), from: MON, to: MON, units: HALF, left: ALLOWANCE - FULL, notes: [`${MON} 240 morning`] },
      { id: id("mandatory", MON), from: MON, to: MON, units: HALF, left: ALLOWANCE - FULL, notes: [`${MON} 240 afternoon`] },
    ]));

  it("sorts by the last day: a mandatory row inside a longer leave row comes first", () => {
    const leave = span(MON, FRI).map((iso) => own(iso));
    expect(rows({ leave, sources: [mandatory("2027-06-08", QUARTER, "start")] })).toEqual([
      { id: id("mandatory", "2027-06-08"), from: "2027-06-08", to: "2027-06-08", units: QUARTER, left: ALLOWANCE - 2 * FULL, notes: ["2027-06-08 120 morning"] },
      { id: id("leave", MON), from: MON, to: FRI, units: 5 * FULL - QUARTER, left: ALLOWANCE - 5 * FULL, notes: ["2027-06-08 360 end"] },
    ]);
  });

  it("sorts rows of the same last day by the first day, then leave before mandatory leave", () => {
    const leave = [own(MON), own("2027-06-08", HALF, "start"), own("2027-06-09", HALF, "start")];
    const sources = [mandatory("2027-06-08", HALF), mandatory("2027-06-09", HALF)];
    expect(plan({ leave, sources }).rows.map((row) => row.id)).toEqual([id("leave", MON), id("mandatory", "2027-06-08")]);
    const same = plan({ leave: [own(MON, HALF, "start")], sources: [mandatory(MON, HALF)] }).rows.map((row) => row.id);
    expect(same).toEqual([id("leave", MON), id("mandatory", MON)]);
  });
});

describe("overviewRows: partial days", () => {
  it.each<[string, Partial<PlanInput>, string[]]>([
    ["½ at the start", { leave: [own(MON, HALF, "start")] }, [`${MON} 240 morning`]],
    ["¼ at the end", { leave: [own(MON, QUARTER)] }, [`${MON} 120 afternoon`]],
    ["¾ at the start", { leave: [own(MON, 360, "start")] }, [`${MON} 360 start`]],
    ["¾ at the end", { leave: [own(MON, 360)] }, [`${MON} 360 end`]],
    ["1/32 at the start", { leave: [own(MON, 15, "start")] }, [`${MON} 15 morning`]],
    ["½ beside another plan's morning", { leave: [own(MON, HALF)], sources: [elsewhere(MON, 0, HALF)] }, [`${MON} 240 afternoon`]],
    ["a full day", { leave: [own(MON)] }, []],
    ["a full day on a Friday with half the work", { leave: [own(FRI)], overrides: [work(FRI, HALF)] }, []],
    ["work ¾ at the start, ½ at the end", { overrides: [work(FRI, 360)], leave: [own(FRI, HALF)] }, [`${FRI} 120 afternoon`]],
  ])("notes %s", (_, changes, notes) => expect(rows(changes)).toMatchObject([{ notes }]));

  it("notes each gapless run of a kind's spans on its own", () =>
    expect(rows({ sources: [mandatory(MON), elsewhere(MON, QUARTER, 360)] })).toEqual([
      { id: id("mandatory", MON), from: MON, to: MON, units: 2 * QUARTER, left: ALLOWANCE - 2 * QUARTER, notes: [`${MON} 120 morning`, `${MON} 120 afternoon`] },
    ]));

  it("notes the runs of each kind on a day with both", () =>
    expect(rows({ leave: [own(MON)], sources: [mandatory(MON, QUARTER, "start"), mandatory(MON, QUARTER, "end")] })).toMatchObject([
      { id: id("leave", MON), units: HALF, notes: [`${MON} 240 middle`] },
      { id: id("mandatory", MON), units: HALF, notes: [`${MON} 120 morning`, `${MON} 120 afternoon`] },
    ]));

  it("places each note as the calendar file does", () => {
    for (const [from, to] of [[0, 240], [0, 241], [1, 241], [239, 480], [240, 480]] as const) {
      const around = [...(from > 0 ? [elsewhere(MON, 0, from)] : []), ...(to < FULL ? [elsewhere(MON, to, FULL)] : [])];
      expect(plan({ sources: [mandatory(MON), ...around] }).rows[0]?.partial).toEqual([{ day: d(MON), share: to - from, place: placeOf(from, to) }]);
    }
  });
});

describe("overviewRows: the period's edges and the allowance left", () => {
  it("cuts a stretch at both edges of the period", () =>
    expect(rows({ period: JUNE, leave: span("2027-05-24", "2027-07-09").map((iso) => own(iso)) })).toMatchObject([
      { from: "2027-06-01", to: "2027-06-30", units: 22 * FULL },
    ]));

  it("cuts mandatory leave over Christmas at the end of the period", () =>
    expect(rows({ sources: span("2027-12-24", "2028-01-07").map((iso) => mandatory(iso)) })).toMatchObject([
      { id: id("mandatory", "2027-12-24"), from: "2027-12-24", to: "2027-12-31", units: 6 * FULL },
    ]));

  it("runs mandatory leave over New Year inside the period", () => {
    const period = { from: { year: 2027, month: 1 }, to: { year: 2028, month: 12 } };
    expect(rows({ period, sources: span("2027-12-24", "2028-01-07").map((iso) => mandatory(iso)) })).toMatchObject([
      { from: "2027-12-24", to: "2028-01-07", units: 10 * FULL },
    ]);
  });

  it("counts all cost of the period up to the row's last day, not another plan's leave", () => {
    const changes: Partial<PlanInput> = {
      leave: [own("2027-06-08"), own("2027-06-10", HALF), own("2027-06-17")],
      sources: [mandatory("2027-06-09"), elsewhere("2027-06-14", 0, FULL), mandatory("2027-06-14")],
    };
    expect(rows(changes)).toMatchObject([
      { from: "2027-06-08", to: "2027-06-08", left: ALLOWANCE - FULL },
      { from: "2027-06-09", to: "2027-06-09", left: ALLOWANCE - 2 * FULL },
      { from: "2027-06-10", to: "2027-06-10", left: ALLOWANCE - 2 * FULL - HALF },
      { from: "2027-06-17", to: "2027-06-17", left: ALLOWANCE - 3 * FULL - HALF },
    ]);
  });

  it("gives a 36-month plan its rows over three years, the last one with what remains", () => {
    const period = { from: { year: 2027, month: 1 }, to: { year: 2029, month: 12 } };
    const leave = ["2027-08-02", "2027-12-31", "2028-01-03", "2028-07-03", "2029-12-28", "2029-12-31"].map((iso) => own(iso));
    const result = plan({ period, allowance: 2 * FULL, leave });
    expect(result.rows.map(brief)).toMatchObject([
      { from: "2027-08-02", to: "2027-08-02" },
      { from: "2027-12-31", to: "2028-01-03" },
      { from: "2028-07-03", to: "2028-07-03" },
      { from: "2029-12-28", to: "2029-12-31", left: -4 * FULL },
    ]);
    expect(result.totals).toEqual({ allowance: 2 * FULL, planned: 6 * FULL, remaining: -4 * FULL });
  });
});

describe("overviewLines", () => {
  /** Four rows of one day each, two weeks apart from 2027-06-07 on, the last one ½. */
  const four = plan({ leave: [own(MON), own("2027-06-21"), own("2027-07-05"), own("2027-07-19", HALF)] });
  const [a, b, c, e] = four.rows as [OverviewRow, OverviewRow, OverviewRow, OverviewRow];
  const lines = (...ticked: OverviewRow[]) => overviewLines(four, new Set(ticked.map((row) => row.id)));

  it("prints every ticked row and sums it per kind", () =>
    expect(lines(a, b, c, e)).toEqual({ lines: [a, b, c, e], sum: { leave: 3 * FULL + HALF, mandatory: 0 } }));

  it("puts one gap line with the units and the last left of the rows left out before and between printed rows", () =>
    expect(lines(c)).toEqual({ lines: [{ kind: "gap", units: 2 * FULL, left: b.left }, c], sum: { leave: FULL, mandatory: 0 } }));

  it("puts a gap line between printed rows and none after the last", () =>
    expect(lines(a, c)).toEqual({ lines: [a, { kind: "gap", units: FULL, left: b.left }, c], sum: { leave: 2 * FULL, mandatory: 0 } }));

  it("ignores ids that name no row", () => expect(overviewLines(four, new Set(["leave:1", "x", a.id]))).toEqual(lines(a)));

  it("gives no line and sums of 0 with no row ticked", () => expect(lines()).toEqual({ lines: [], sum: { leave: 0, mandatory: 0 } }));

  it("sums both kinds", () => {
    const both = plan({ leave: [own(MON, HALF, "start")], sources: [mandatory(MON, HALF), mandatory("2027-06-09")] });
    expect(overviewLines(both, new Set(both.rows.map((row) => row.id))).sum).toEqual({ leave: HALF, mandatory: HALF + FULL });
  });
});

describe("overview: random plans", () => {
  const kindUnits = (day: PlanResult["days"][number], kind: OverviewRow["kind"]) =>
    day.evaluation.charged.reduce((sum, s) => (s.kind === kind ? sum + s.to - s.from : sum), 0);
  /** The ticked rows: row i is ticked when `ticks[i % ticks.length]` is. */
  const tickedOf = (overview: OverviewPlan, ticks: readonly boolean[]) =>
    new Set(overview.rows.filter((_, i) => ticks[i % ticks.length]).map((row) => row.id));

  it("covers every charged day of the period with one row of its kind, and only days without the kind's charge where no work is", () => {
    fc.assert(
      fc.property(fc.oneof(planFileModel, densePlan), (file) => {
        const result = computePlan(planInput(file));
        const overview = overviewRows(result);
        expect(overview.totals).toEqual({ allowance: result.totals.allowance, planned: result.totals.planned, remaining: result.totals.remaining });
        const period = result.days.filter((day) => day.inPeriod);
        for (const kind of ["leave", "mandatory"] as const) {
          const ofKind = overview.rows.filter((row) => row.kind === kind);
          for (const day of period) {
            const holding = ofKind.filter((row) => row.first <= day.day && day.day <= row.last);
            const units = kindUnits(day, kind);
            if (units > 0) expect(holding).toHaveLength(1);
            else if (day.required.value > 0) expect(holding).toHaveLength(0);
            // A partial day has a note per gapless run, whose shares add up to the kind's units.
            const notes = holding.flatMap((row) => row.partial.filter((note) => note.day === day.day));
            expect(notes.reduce((sum, note) => sum + note.share, 0)).toBe(units < day.required.value ? units : 0);
          }
          for (const row of ofKind) {
            const days = period.filter((day) => day.day >= row.first && day.day <= row.last);
            expect(row.id).toBe(`${kind}:${String(row.first)}`);
            expect([kindUnits(days[0]!, kind) > 0, kindUnits(days.at(-1)!, kind) > 0]).toEqual([true, true]);
            expect(row.units).toBe(days.reduce((sum, day) => sum + kindUnits(day, kind), 0));
            const spent = period.filter((day) => day.day <= row.last).reduce((sum, day) => sum + day.evaluation.cost, 0);
            expect(row.left).toBe(result.totals.allowance - spent);
          }
        }
        expect(overview.rows.reduce((sum, row) => sum + row.units, 0)).toBe(result.totals.planned);
        // By last day, then by first day, then leave before mandatory leave; `left` never rises from one row to the next.
        for (const [i, row] of overview.rows.entries()) {
          const before = overview.rows[i - 1];
          if (before === undefined) continue;
          const key = (r: OverviewRow) => [r.last, r.first, r.kind === "leave" ? 0 : 1] as const;
          const [a, b] = [key(before), key(row)];
          expect(a[0] < b[0] || (a[0] === b[0] && (a[1] < b[1] || (a[1] === b[1] && a[2] < b[2])))).toBe(true);
          expect(row.left).toBeLessThanOrEqual(before.left);
        }
      }),
      { numRuns: 150 },
    );
  }, 60_000);

  it("keeps the arithmetic of the lines for any ticked rows", () => {
    fc.assert(
      fc.property(fc.oneof(planFileModel, densePlan), fc.array(fc.boolean(), { minLength: 1, maxLength: 20 }), (file, ticks) => {
        const result = computePlan(planInput(file));
        const overview = overviewRows(result);
        const ticked = tickedOf(overview, ticks);
        const { lines, sum } = overviewLines(overview, ticked);
        const printed = overview.rows.filter((row) => ticked.has(row.id));
        expect(lines.filter((line) => line.kind !== "gap")).toEqual(printed);
        for (const kind of ["leave", "mandatory"] as const) {
          expect(sum[kind]).toBe(printed.filter((row) => row.kind === kind).reduce((total, row) => total + row.units, 0));
        }
        // The lines carry every row up to the last printed one: the rows left out before it are in the gaps.
        const lastIndex = overview.rows.findLastIndex((row) => ticked.has(row.id));
        const upTo = overview.rows.slice(0, lastIndex + 1);
        expect(lines.reduce((total, line) => total + line.units, 0)).toBe(upTo.reduce((total, row) => total + row.units, 0));
        for (const [i, line] of lines.entries()) {
          if (line.kind !== "gap") continue;
          const next = lines[i + 1];
          expect(next).toBeDefined();
          if (next === undefined || next.kind === "gap") throw new Error("a gap line must stand before a printed row");
          // Its left is that of the last row it stands for: the unticked row just before the printed one.
          const before = overview.rows[overview.rows.findIndex((row) => row.id === next.id) - 1];
          expect(before).toBeDefined();
          expect(ticked.has(before!.id)).toBe(false);
          expect(line.left).toBe(before!.left);
        }
        // With rows apart in time, as with one kind of leave, every line's left is the one before less its units.
        const apart = overview.rows.every((row, i) => i === 0 || overview.rows[i - 1]!.last < row.first);
        if (apart) {
          let left = result.totals.allowance;
          for (const line of lines) {
            left -= line.units;
            expect(line.left).toBe(left);
          }
        }
        // When the row that ends last is printed, the last line's left is what remains.
        const last = overview.rows.at(-1);
        if (last !== undefined && ticked.has(last.id)) expect(lines.at(-1)?.left).toBe(result.totals.remaining);
        // Left never rises from one line to the next.
        for (const [i, line] of lines.entries()) if (i > 0) expect(line.left).toBeLessThanOrEqual(lines[i - 1]!.left);
      }),
      { numRuns: 150 },
    );
  }, 60_000);

  it("changes nothing of its input", () => {
    fc.assert(
      fc.property(densePlan, (file) => {
        const result = computePlan(planInput(file));
        const before = JSON.stringify(result);
        const overview = overviewRows(result);
        const rowsBefore = JSON.stringify(overview);
        overviewLines(overview, new Set(overview.rows.map((row) => row.id)));
        expect([JSON.stringify(result), JSON.stringify(overview)]).toEqual([before, rowsBefore]);
      }),
      { numRuns: 20 },
    );
  }, 60_000);
});
