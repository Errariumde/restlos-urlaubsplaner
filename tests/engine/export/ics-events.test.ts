// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computePlan } from "../../../src/engine/counting/plan";
import type { LeaveDay, Part, PlanInput, SourceDay } from "../../../src/engine/counting/types";
import { isoFromDay } from "../../../src/engine/days";
import { icsEvents } from "../../../src/engine/export/ics-events";
import type { HolidayEvent, IcsEventOptions, LeaveEvent } from "../../../src/engine/export/ics-events";
import { planInput } from "../../../src/engine/file/model";
import { importOtherPlan } from "../../../src/engine/file/other-plan";
import { writeFile } from "../../../src/engine/file/write";
import { BAVARIA, baseInput, CHRISTMAS_EVE_RULES, d, FULL, HALF, span } from "../counting/helpers";
import { planFileModel } from "../file/arbitraries";
import { densePlan } from "./dense-plan";

const QUARTER = 120;
const MON = "2027-06-07"; // June 2027 has no public holiday in Bavaria
const FRI = "2027-06-11";
const PLAIN: IcsEventOptions = { timed: false, stretches: false, holidays: false };
const TIMED: IcsEventOptions = { ...PLAIN, timed: true };
const RUNS: IcsEventOptions = { ...PLAIN, stretches: true };
const HOLIDAYS: IcsEventOptions = { ...PLAIN, holidays: true };

const own = (iso: string, take = FULL, part: Part = "end"): LeaveDay => ({ day: d(iso), take, part });
const mandatory = (iso: string, take: number, part: Part): SourceDay => ({ type: "mandatory", day: d(iso), sourceId: "m", take, part });
const elsewhere = (iso: string, from: number, to: number): SourceDay => ({ type: "otherPlan", day: d(iso), sourceId: "o", from, to, kind: "leave" });
const work = (iso: string, required: number, part: Part = "end"): PlanInput["overrides"][number] => ({ day: d(iso), required, part });

const run = (changes: Partial<PlanInput>, options: IcsEventOptions = PLAIN) => {
  const input = baseInput(changes);
  return icsEvents(computePlan(input), input.leave, options);
};

/** An event without its constants, with ISO dates and the spans as `date from to kind`. */
const brief = (event: LeaveEvent | HolidayEvent): unknown =>
  event.kind === "holiday"
    ? event
    : {
        ...(event.first === event.last ? { on: isoFromDay(event.first) } : { on: isoFromDay(event.first), until: isoFromDay(event.last) }),
        ...(event.position === undefined ? {} : { at: [event.position.from, event.position.to] }),
        ...(event.share === undefined ? {} : { share: event.share }),
        ...(event.place === undefined ? {} : { place: event.place }),
        spans: event.spans.map((s) => `${isoFromDay(s.date)} ${String(s.from)} ${String(s.to)} ${s.kind}`),
      };
const briefly = (changes: Partial<PlanInput>, options: IcsEventOptions = PLAIN) => run(changes, options).events.map(brief);

/** The expected brief form of a partial event on one day. */
const partial = (iso: string, from: number, to: number, place: string, kind = "leave") =>
  ({ on: iso, at: [from, to], share: to - from, place, spans: [`${iso} ${String(from)} ${String(to)} ${kind}`] });
/** The expected brief form of an all-day event on one day with one span. */
const allDay = (iso: string, from = 0, to = FULL, kind = "leave") => ({ on: iso, spans: [`${iso} ${String(from)} ${String(to)} ${kind}`] });

describe("icsEvents: one day's leave", () => {
  it.each<[string, Partial<PlanInput>, unknown[]]>([
    ["a full day", { leave: [own(MON)] }, [allDay(MON)]],
    ["½ at the start", { leave: [own(MON, HALF, "start")] }, [partial(MON, 0, HALF, "morning")]],
    ["½ at the end", { leave: [own(MON, HALF)] }, [partial(MON, HALF, FULL, "afternoon")]],
    ["¼ at the start", { leave: [own(MON, QUARTER, "start")] }, [partial(MON, 0, QUARTER, "morning")]],
    ["¼ at the end", { leave: [own(MON, QUARTER)] }, [partial(MON, 360, FULL, "afternoon")]],
    ["¾ at the start", { leave: [own(MON, 360, "start")] }, [partial(MON, 0, 360, "start")]],
    ["¾ at the end", { leave: [own(MON, 360)] }, [partial(MON, QUARTER, FULL, "end")]],
    ["3/32 at the start", { leave: [own(MON, 45, "start")] }, [partial(MON, 0, 45, "morning")]],
    [
      "½ own at the start and ½ mandatory at the end: one all-day event",
      { leave: [own(MON, HALF, "start")], sources: [mandatory(MON, HALF, "end")] },
      [{ on: MON, spans: [`${MON} 0 240 leave`, `${MON} 240 480 mandatory`] }],
    ],
    ["a full mandatory day", { sources: [mandatory(MON, FULL, "end")] }, [allDay(MON, 0, FULL, "mandatory")]],
    [
      "a full own day with mandatory quarters at both ends: one all-day event",
      { leave: [own(MON)], sources: [mandatory(MON, QUARTER, "start"), mandatory(MON, QUARTER, "end")] },
      [{ on: MON, spans: [`${MON} 0 120 mandatory`, `${MON} 120 360 leave`, `${MON} 360 480 mandatory`] }],
    ],
    ["¼ own beside ¼ mandatory: one partial event", { leave: [own(MON, HALF, "start")], sources: [mandatory(MON, QUARTER, "start")] },
      [{ on: MON, at: [0, 240], share: 240, place: "morning", spans: [`${MON} 0 120 mandatory`, `${MON} 120 240 leave`] }]],
    ["a Friday with work at its start, full leave", { overrides: [work(FRI, HALF)], leave: [own(FRI)] }, [allDay(FRI, 0, HALF)]],
    ["a Friday with work at its end, full leave", { overrides: [work(FRI, HALF, "start")], leave: [own(FRI)] }, [allDay(FRI, HALF, FULL)]],
    ["a Friday with work at its end, a quarter of it", { overrides: [work(FRI, HALF, "start")], leave: [own(FRI, QUARTER)] }, [partial(FRI, 360, FULL, "afternoon")]],
    ["work ¾ at the start, ½ at the end", { overrides: [work(FRI, 360)], leave: [own(FRI, HALF)] }, [partial(FRI, HALF, 360, "afternoon")]],
    ["24 December with work in the morning, ½ at the end", { contract: { ...BAVARIA, rules: CHRISTMAS_EVE_RULES }, leave: [own("2027-12-24", HALF)] }, []],
    ["a Saturday, a public holiday and days outside the period", { leave: [own("2027-06-12"), own("2027-05-06"), own("2026-12-30"), own("2030-01-02")] }, []],
    ["½ own at the end beside another plan's morning", { leave: [own(MON, HALF)], sources: [elsewhere(MON, 0, HALF)] }, [partial(MON, HALF, FULL, "afternoon")]],
    ["work of 1/480", { overrides: [work(MON, 1)], leave: [own(MON)] }, [allDay(MON, 0, 1)]],
    ["work of 1/480 at the day's end", { overrides: [work(MON, 1, "start")], leave: [own(MON)] }, [allDay(MON, 479, FULL)]],
    ["mandatory leave on time without work", { overrides: [work(MON, HALF)], sources: [mandatory(MON, HALF, "end")] }, []],
    ["mandatory leave partly on time without work", { overrides: [work(MON, 360)], sources: [mandatory(MON, HALF, "end")] }, [partial(MON, HALF, 360, "afternoon", "mandatory")]],
    ["mandatory leave in another plan's leave", { leave: [own(MON, HALF, "start")], sources: [mandatory(MON, HALF, "end"), elsewhere(MON, HALF, FULL)] }, [partial(MON, 0, HALF, "morning")]],
    [
      "another plan's leave in the middle of mandatory leave: two partial events",
      { sources: [mandatory(MON, FULL, "end"), elsewhere(MON, QUARTER, 360)] },
      [partial(MON, 0, QUARTER, "morning", "mandatory"), partial(MON, 360, FULL, "afternoon", "mandatory")],
    ],
    ["no leave, but another plan's, a need, an info and a holiday source", {
      sources: [
        elsewhere(MON, 0, FULL),
        { type: "needed", day: d(FRI), sourceId: "n", take: FULL },
        { type: "info", day: d(FRI), sourceId: "i" },
        { type: "holiday", day: d(FRI), sourceId: "h", required: HALF, part: "end" },
      ],
      overrides: [work("2027-06-08", HALF)],
    }, []],
    ["the first and the last day of the period", { leave: [own("2027-12-31"), own("2027-01-04")] }, [allDay("2027-01-04"), allDay("2027-12-31")]],
  ])("%s", (_, changes, expected) => {
    expect(briefly(changes)).toEqual(expected);
  });
  it("takes the first day of the period and not the day before it, whose mandatory leave isn't charged", () => {
    const period = { from: { year: 2027, month: 6 }, to: { year: 2027, month: 6 } };
    const sources = span("2027-05-31", "2027-07-01").map((iso) => mandatory(iso, FULL, "end"));
    const events = run({ period, sources }, RUNS).events;
    expect(events.map(brief)).toMatchObject([{ on: "2027-06-01", until: "2027-06-30" }]);
  });
  it.each<[number, number, string]>([
    [0, 239, "morning"],
    [0, 240, "morning"],
    [0, 241, "start"],
    [1, 240, "morning"],
    [1, 241, "middle"],
    [1, 479, "middle"],
    [239, 241, "middle"],
    [239, 480, "end"],
    [240, 479, "afternoon"],
    [240, 480, "afternoon"],
    [241, 480, "afternoon"],
  ])("places a charged span from %d to %d as %s", (from, to, place) => {
    // Another plan's leave around it leaves this span of a mandatory day.
    const around = [...(from > 0 ? [elsewhere(MON, 0, from)] : []), ...(to < FULL ? [elsewhere(MON, to, FULL)] : [])];
    expect(briefly({ sources: [mandatory(MON, FULL, "end"), ...around] })).toEqual([partial(MON, from, to, place, "mandatory")]);
  });
});

describe("icsEvents: full days with times", () => {
  it.each<[string, Partial<PlanInput>, unknown[]]>([
    ["a full day", { leave: [own(MON)] }, [{ ...allDay(MON), at: [0, FULL] }]],
    ["a half Friday", { overrides: [work(FRI, HALF)], leave: [own(FRI)] }, [{ ...allDay(FRI, 0, HALF), at: [0, HALF] }]],
    ["a half Friday with work at its end", { overrides: [work(FRI, HALF, "start")], leave: [own(FRI)] }, [{ ...allDay(FRI, HALF, FULL), at: [HALF, FULL] }]],
    ["two spans", { leave: [own(MON, HALF, "start")], sources: [mandatory(MON, HALF, "end")] },
      [{ on: MON, at: [0, FULL], spans: [`${MON} 0 240 leave`, `${MON} 240 480 mandatory`] }]],
    ["a partial day stays partial", { leave: [own(MON, HALF)] }, [partial(MON, HALF, FULL, "afternoon")]],
  ])("%s", (_, changes, expected) => {
    expect(briefly(changes, TIMED)).toEqual(expected);
  });
  it("ignores runs of days", () => {
    const changes = { leave: span(MON, FRI).map((iso) => own(iso)) };
    expect(run(changes, { ...TIMED, stretches: true })).toEqual(run(changes, TIMED));
    expect(run(changes, TIMED).events).toHaveLength(5);
  });
});

describe("icsEvents: runs of days", () => {
  const twoWeeks = [...span(MON, FRI), ...span("2027-06-14", "2027-06-16")];
  it("joins two weeks over the weekend, with a span per charged day", () => {
    expect(briefly({ leave: twoWeeks.map((iso) => own(iso)) }, RUNS)).toEqual([
      { on: MON, until: "2027-06-16", spans: twoWeeks.map((iso) => `${iso} 0 480 leave`) },
    ]);
    expect(run({ leave: twoWeeks.map((iso) => own(iso)) }).events).toHaveLength(8);
  });
  it.each<[string, Partial<PlanInput>]>([
    ["a working day without leave", { leave: twoWeeks.filter((iso) => iso !== FRI).map((iso) => own(iso)) }],
    ["another plan's day", { leave: twoWeeks.filter((iso) => iso !== FRI).map((iso) => own(iso)), sources: [elsewhere(FRI, 0, FULL)] }],
  ])("ends a run at %s", (_, changes) => {
    expect(briefly(changes, RUNS)).toMatchObject([{ on: MON, until: "2027-06-10" }, { on: "2027-06-14", until: "2027-06-16" }]);
  });
  it("ends a run at a partial day, which stays its own event", () => {
    const leave = twoWeeks.map((iso) => (iso === FRI ? own(iso, HALF, "start") : own(iso)));
    expect(briefly({ leave }, RUNS)).toMatchObject([{ on: MON, until: "2027-06-10" }, partial(FRI, 0, HALF, "morning"), { on: "2027-06-14", until: "2027-06-16" }]);
  });
  it("starts at the first and ends at the last leave day, without the free days around", () =>
    expect(briefly({ leave: [own(FRI)] }, RUNS)).toEqual([allDay(FRI)]));
  it("joins own days, mandatory days and shorter days that are whole", () =>
    expect(briefly({ leave: [own(MON), own("2027-06-09")], sources: [mandatory("2027-06-08", FULL, "end")], overrides: [work("2027-06-09", QUARTER, "start")] }, RUNS)).toEqual([
      { on: MON, until: "2027-06-09", spans: [`${MON} 0 480 leave`, "2027-06-08 0 480 mandatory", "2027-06-09 360 480 leave"] },
    ]));
  it("runs over a holiday on a Saturday", () =>
    expect(briefly({ leave: [own("2027-04-30"), own("2027-05-03")] }, RUNS)).toMatchObject([{ on: "2027-04-30", until: "2027-05-03" }]));
  it.each<[string, Partial<PlanInput>]>([
    ["an override", { overrides: [work("2027-06-09", 0)] }],
    ["a closure", { sources: [{ type: "holiday", day: d("2027-06-09"), sourceId: "h", required: 0 }] }],
  ])("runs over a weekday without required work by %s", (_, changes) =>
    expect(briefly({ ...changes, leave: ["2027-06-08", "2027-06-09", "2027-06-10"].map((iso) => own(iso)) }, RUNS)).toEqual([
      { on: "2027-06-08", until: "2027-06-10", spans: ["2027-06-08 0 480 leave", "2027-06-10 0 480 leave"] },
    ]));
  it("ends at the last leave day before a weekday without required work, and starts after one", () => {
    const changes = { overrides: [work("2027-06-08", 0), work("2027-06-10", 0)], leave: [own("2027-06-09"), own("2027-06-11", HALF)] };
    expect(briefly(changes, RUNS)).toEqual([allDay("2027-06-09"), partial("2027-06-11", HALF, FULL, "afternoon")]);
  });
  it("runs over New Year", () => {
    const period = { from: { year: 2027, month: 12 }, to: { year: 2028, month: 1 } };
    expect(briefly({ period, leave: [own("2027-12-31"), own("2028-01-03")] }, RUNS)).toMatchObject([{ on: "2027-12-31", until: "2028-01-03" }]);
  });
});

describe("icsEvents: holidays", () => {
  const may2008 = { from: { year: 2008, month: 5 }, to: { year: 2008, month: 5 } };
  it("gives none without the option", () => expect(run({}).events).toEqual([]));
  it("gives every holiday of the period and no other, two on one day as two events", () => {
    const events = run({ period: may2008 }, HOLIDAYS).events as readonly HolidayEvent[];
    expect(events.map((e) => [isoFromDay(e.first), isoFromDay(e.last)])).toEqual(["2008-05-01", "2008-05-01", "2008-05-12", "2008-05-22"].map((iso) => [iso, iso]));
    expect(new Set(events.map((e) => e.ruleId)).size).toBe(4);
    expect(events.every((e) => e.kind === "holiday" && !e.substitute && e.nameKey !== "")).toBe(true);
  });
  it("gives a substitute day beside its holiday", () => {
    const { country } = baseInput();
    const holidays = country.holidays.map((rule) => (rule.id === "labour-day" ? { ...rule, substitute: { when: ["sat", "sun"] as const } } : rule));
    const period = { from: { year: 2027, month: 5 }, to: { year: 2027, month: 5 } };
    const [holiday, substitute] = run({ country: { ...country, holidays }, period }, HOLIDAYS).events as readonly HolidayEvent[];
    expect(holiday).toMatchObject({ kind: "holiday", first: d("2027-05-01"), substitute: false });
    expect(substitute).toEqual({ ...holiday, first: d("2027-05-03"), last: d("2027-05-03"), substitute: true });
  });
  it("gives no event for a day of a calendar source that counts as a holiday", () =>
    expect(run({ period: { from: { year: 2027, month: 6 }, to: { year: 2027, month: 6 } }, sources: [{ type: "holiday", day: d(MON), sourceId: "h", required: HALF, part: "end" }] }, HOLIDAYS).events).toEqual([]));
  it("sorts by the first day, leave before holidays, then by position, with every option", () => {
    const period = { from: { year: 2027, month: 5 }, to: { year: 2027, month: 5 } };
    const work6 = work("2027-05-06", FULL); // work on Ascension Day
    const changes: Partial<PlanInput> = {
      period, overrides: [work6], leave: [own("2027-05-05"), own("2027-05-07")],
      sources: [mandatory("2027-05-06", FULL, "end"), elsewhere("2027-05-06", QUARTER, 360)],
    };
    const order = (options: IcsEventOptions) => run(changes, options).events.map((e) => [isoFromDay(e.first).slice(8), e.kind, e.kind === "leave" ? e.position?.from : undefined]);
    expect(order({ timed: true, stretches: true, holidays: true })).toEqual([
      ["01", "holiday", undefined],
      ["05", "leave", 0],
      ["06", "leave", 0],
      ["06", "leave", 360],
      ["06", "holiday", undefined],
      ["07", "leave", 0],
      ["17", "holiday", undefined],
      ["27", "holiday", undefined],
    ]);
    // A run starts on the first of its days, so the holidays inside it follow it.
    expect(briefly({ period, leave: [own("2027-04-30"), own("2027-05-05"), own("2027-05-07")] }, { ...RUNS, holidays: true })).toMatchObject([
      { first: d("2027-05-01"), kind: "holiday" },
      { on: "2027-05-05", until: "2027-05-07" },
      { first: d("2027-05-06"), kind: "holiday" },
      { first: d("2027-05-17") },
      { first: d("2027-05-27") },
    ]);
  });
});

describe("icsEvents: leave left out", () => {
  it("counts own entries outside the period, beyond the computed days and on days without cost", () =>
    expect(run({
      leave: [own(MON), own("2027-06-12"), own("2027-05-06"), own("2026-12-30"), own("2028-01-03"), own("1900-01-02"), own("2035-01-02"), own("2027-12-24", HALF)],
      contract: { ...BAVARIA, rules: CHRISTMAS_EVE_RULES },
    }).leftOut).toBe(7));
  it("counts no day that is charged only for mandatory leave, and no mandatory leave without cost", () => {
    const sources = [mandatory(MON, FULL, "end"), mandatory("2027-06-12", FULL, "end")];
    expect(run({ leave: [own(MON)], sources }).leftOut).toBe(0);
  });
});

describe("icsEvents: random plans", () => {
  const options = [true, false].flatMap((timed) => [true, false].flatMap((stretches) => [true, false].map((holidays) => ({ timed, stretches, holidays }))));
  it("gives exactly the spans another plan imports, with and without each option", () => {
    fc.assert(
      fc.property(fc.oneof(planFileModel, densePlan), (file) => {
        const imported = importOtherPlan(writeFile(file), { id: "another plan", revision: 1 });
        if (!imported.ok) {
          expect(imported.refusal).toMatchObject({ code: "limitExceeded", data: { limit: "entriesPerSource" } });
          return;
        }
        const result = computePlan(planInput(file));
        for (const choice of options) {
          const { events } = icsEvents(result, file.plan.days, choice);
          const leave = events.filter((event) => event.kind === "leave");
          expect(leave.flatMap((event) => event.spans)).toEqual(imported.entries);
          for (const event of leave) {
            const { spans, position } = event;
            expect([spans[0]?.date, spans[spans.length - 1]?.date]).toEqual([event.first, event.last]);
            if (event.first !== event.last) expect(choice.stretches && !choice.timed && position === undefined).toBe(true);
            if (position !== undefined) expect([spans[0]?.from, spans[spans.length - 1]?.to]).toEqual([position.from, position.to]);
            expect(event.share).toBe(event.place === undefined ? undefined : (position?.to ?? 0) - (position?.from ?? 0));
            if (choice.timed) expect(position).toBeDefined();
            else expect(event.share === undefined).toBe(position === undefined);
            // Without a share every day of the event is whole: its spans add up to the day's work.
            if (event.share === undefined) {
              for (const day of result.days.filter((x) => x.day >= event.first && x.day <= event.last)) {
                expect(spans.filter((s) => s.date === day.day).reduce((sum, s) => sum + s.to - s.from, 0)).toBe(day.required.value);
              }
            }
          }
          const days = new Map(result.days.map((day) => [day.day, day]));
          // A partial event has less than the day's work.
          for (const event of leave) if (event.share !== undefined) expect(event.share).toBeLessThan(days.get(event.first)!.required.value);
          for (const [i, event] of leave.entries()) {
            const next = leave[i + 1];
            if (next?.first !== event.first) continue;
            // Two events of a day don't touch: their spans would be one run.
            expect(event.position!.to).toBeLessThan(next.position!.from);
          }
          if (choice.stretches && !choice.timed) {
            const allDays = leave.filter((event) => event.position === undefined);
            for (const [i, event] of allDays.entries()) {
              const next = allDays[i + 1];
              if (next !== undefined) expect(result.days.some(({ day, required }) => day > event.last && day < next.first && required.value > 0)).toBe(true);
            }
          }
          const keys = events.map((event) => event.first * 2 + (event.kind === "leave" ? 0 : 1));
          expect(keys).toEqual(keys.toSorted((a, b) => a - b));
        }
      }),
      { numRuns: 150 },
    );
  }, 60_000);
  it("changes nothing of its input", () => {
    fc.assert(
      fc.property(densePlan, (file) => {
        const result = computePlan(planInput(file));
        const before = JSON.stringify([result, file.plan.days]);
        for (const choice of options) icsEvents(result, file.plan.days, choice);
        expect(JSON.stringify([result, file.plan.days])).toBe(before);
      }),
      { numRuns: 20 },
    );
  }, 60_000);
});
