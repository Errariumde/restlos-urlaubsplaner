// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayFromYmd, isoFromDay } from "../../../src/engine/days.ts";
import { readFile } from "../../../src/engine/file/read.ts";
import { SEVERITY } from "../../../src/engine/file/severity.ts";
import type { OpenOutcome } from "../../../src/ui/worker/protocol.ts";
import { EXAMPLE_PLANNED_DAYS } from "../../fixtures/example-planned.ts";
import { openPlan } from "../../fixtures/open-plan.ts";
import { respond, Session } from "../../../src/ui/worker/session.ts";
import { BAVARIA_CONTRACT, MINIMAL_CONTRACT, minimal, planFile } from "../../engine/file/helpers.ts";

const example = readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8");
const june = (day: number): number => dayFromYmd(2027, 6, day);

/** A day rule that never applies: a once date before its first valid year (`neverApplies`). */
const oldClosure = { id: "old-closure", label: "Old closure", match: { type: "once", date: "2019-07-01" }, validFrom: 2020, requiredAtMost: "0" };

/** A plain day rule on a date of its own. */
const onceRule = (id: string, date: string) => ({ id, match: { type: "once", date }, requiredAtMost: "0" });

const listOf = (outcome: OpenOutcome) => {
  if (outcome.kind === "refused") throw new Error("Refused");
  return outcome.list;
};

describe("Session", () => {
  const s = new Session();
  const opened = openPlan(s, example, true);

  it("opens the example with its period and allowance", () => {
    expect(opened.meta.period).toEqual({ from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } });
    expect(opened.meta.allowance).toBe(30 * 480);
    expect(opened.meta).toMatchObject({ countryNameKey: "country.DE", regionNameKey: "region.DE.BY", weekStart: "mon", example: true });
    // The smallest leave unit, ½ day in the example; the actions follow it.
    expect(opened.meta.minUnit).toBe(240);
    expect(opened.canUndo).toBe(false);
    expect(opened.canRedo).toBe(false);
    expect(opened.changed).toBe(false);
  });

  it("passes on a plan's smallest leave unit", () => {
    const wholeDays = example.replace('"minUnit": "1/2"', '"minUnit": "1"');
    expect(wholeDays).not.toBe(example);
    expect(openPlan(new Session(), wholeDays, true).meta.minUnit).toBe(480);
  });

  // e2e/allowance.spec.ts uses the same constant.
  it("plans the pinned days of leave in the example", () => {
    expect(opened.result.totals.planned / 480).toBe(EXAMPLE_PLANNED_DAYS);
  });

  it("applies, undoes and redoes a change", () => {
    const day = june(14); // Monday, a working day
    const after = s.apply([{ day, take: 480 }]);
    expect(after.result.totals.planned).toBe(opened.result.totals.planned + 480);
    expect(after).toMatchObject({ canUndo: true, canRedo: false, changed: true });
    const undone = s.undo();
    expect(undone.result.totals.planned).toBe(opened.result.totals.planned);
    expect(undone).toMatchObject({ canUndo: false, canRedo: true, changed: false });
    expect(s.redo().result.totals.planned).toBe(opened.result.totals.planned + 480);
  });

  it("adds no undo step when nothing changes", () => {
    // Review Focus 4
    const fresh = new Session();
    openPlan(fresh, example, true);
    const state = fresh.apply([]);
    expect(state.canUndo).toBe(false);
    expect(state.changed).toBe(false);
    // Leave the example already has, and removing leave that isn't there, change nothing either.
    const same = fresh.apply([
      { day: dayFromYmd(2027, 1, 7), take: 480 },
      { day: june(14), take: 0 },
    ]);
    expect(same.canUndo).toBe(false);
    expect(same.changed).toBe(false);
  });

  it("is unchanged again when a change is taken back by hand", () => {
    const fresh = new Session();
    openPlan(fresh, example, true);
    fresh.apply([{ day: june(14), take: 480 }]);
    const back = fresh.apply([{ day: june(14), take: 0 }]);
    expect(back.changed).toBe(false);
    expect(back.canUndo).toBe(true);
  });

  it("drops the redo branch on a new change", () => {
    const fresh = new Session();
    openPlan(fresh, example, true);
    fresh.apply([{ day: june(14), take: 480 }]);
    fresh.undo();
    const state = fresh.apply([{ day: june(15), take: 240, part: "start" }]);
    expect(state.canRedo).toBe(false);
    expect(fresh.redo().canRedo).toBe(false);
  });

  it("keeps at most 200 undo steps", () => {
    const fresh = new Session();
    const start = openPlan(fresh, example, true);
    for (let i = 0; i < 201; i++) fresh.apply([{ day: june(14), take: i % 2 === 0 ? 480 : 0 }]);
    let undone = 0;
    while (fresh.undo().canUndo) undone++;
    expect(undone + 1).toBe(200);
    // The oldest step is gone: the state after it is as far back as undo goes.
    expect(fresh.undo().result.totals.planned).toBe(start.result.totals.planned + 480);
  });

  it("previews without changing the plan", () => {
    const fresh = new Session();
    const start = openPlan(fresh, example, true);
    const hint = fresh.preview([14, 15, 16].map((d) => ({ day: june(d), take: 480 as const })));
    expect(hint).toMatchObject({ days: 3, cost: 3 * 480, remaining: start.result.totals.remaining - 3 * 480 });
    expect(hint.stretch).toMatchObject({ start: { day: dayFromYmd(2027, 6, 12), offset: 0 }, listed: true });
    expect(fresh.apply([]).result.totals.planned).toBe(start.result.totals.planned);
  });

  it("counts only the days a preview alters", () => {
    const fresh = new Session();
    const start = openPlan(fresh, example, true);
    const hint = fresh.preview([
      { day: dayFromYmd(2027, 1, 7), take: 480 }, // already leave
      { day: june(14), take: 0 }, // no leave to remove
    ]);
    expect(hint).toEqual({ days: 0, cost: 0, remaining: start.result.totals.remaining, stretch: undefined });
  });

  it("gives the day's cost and work left for a one-day preview", () => {
    const fresh = new Session();
    openPlan(fresh, example, true);
    // 24 December: half a day of work in the morning; the morning's leave costs it all and leaves no work.
    expect(fresh.preview([{ day: dayFromYmd(2027, 12, 24), take: 240, part: "start" }]).day).toEqual({ cost: 240, remaining: 0 });
    expect(fresh.preview([{ day: june(14), take: 120, part: "end" }]).day).toEqual({ cost: 120, remaining: 360 });
    // Two days changed: no one day to tell.
    const two = fresh.preview([
      { day: june(14), take: 480 },
      { day: june(15), take: 480 },
    ]);
    expect(two.days).toBe(2);
    expect(two).not.toHaveProperty("day");
  });

  it("opens the example with an empty list", () => {
    // The bundled example opens without the dialog: its report and hints stay empty.
    expect(new Session().open(example, true)).toMatchObject({
      kind: "plan",
      list: { entries: [], total: 0, counts: { error: 0, warning: 0, info: 0 } },
    });
  });

  it("lists Errors, then Warnings, then Infos, the report before the hints", () => {
    const text = planFile(
      { days: [{ date: "2027-06-14", take: "1/4" }, { date: "2028-03-01", take: "1" }] },
      { contract: { ...BAVARIA_CONTRACT, rules: [oldClosure] }, extra: true },
    );
    const list = listOf(new Session().open(text, false));
    expect(list.entries.map((e) => e.code)).toEqual(["unknownField", "notMultipleOfMinUnit", "partSuggested", "neverApplies", "outsidePeriod"]);
    for (const entry of list.entries) expect(entry.severity).toBe(SEVERITY[entry.code]);
    expect(list.counts).toEqual({ error: 1, warning: 3, info: 1 });
    expect(list.total).toBe(5);
  });

  it("gives a check hint the subject of its rule or entry", () => {
    const carnival = { name: "Carnival", match: { type: "range", from: { type: "fixed", month: 2, day: 27 }, days: 4 } };
    const source = { id: "carnival", name: "Carnival", type: "info", color: { slot: "a" }, visible: true, entries: [carnival] };
    const unlabelled = { ...oldClosure, id: "no-label", label: undefined };
    const text = planFile({}, { contract: { ...BAVARIA_CONTRACT, rules: [oldClosure, unlabelled] }, sources: [source] });
    const entries = listOf(new Session().open(text, false)).entries;
    expect(entries).toContainEqual({
      code: "neverApplies",
      severity: "warning",
      path: "contract.rules[0]",
      subject: { id: "old-closure", name: "Old closure" },
    });
    expect(entries).toContainEqual({ code: "neverApplies", severity: "warning", path: "contract.rules[1]", subject: { id: "no-label" } });
    expect(entries.find((e) => e.code === "leapYearLength")).toMatchObject({ path: "sources[0].entries[0]", subject: { name: "Carnival" } });
  });

  it("lists at most 500 entries, with the total and the counts", () => {
    // Each day has an unknown field, an Error that drops only that key. 600 distinct dates run into 2028,
    // so the period covers both years: no day is outside it.
    const days = Array.from({ length: 600 }, (_, i) => ({ date: isoFromDay(dayFromYmd(2027, 1, 1) + i), take: "1", x: 1 }));
    const list = listOf(new Session().open(planFile({ range: { from: "2027-01", to: "2028-12" }, days }), false));
    expect(list.entries.length).toBe(500);
    expect(list.total).toBe(600);
    expect(list.counts.error).toBe(600);
    // The cut comes after sorting: an Info read before all the Errors is counted but not sent.
    const outside = { date: "2029-01-02", take: "1" };
    const sorted = listOf(new Session().open(planFile({ range: { from: "2027-01", to: "2028-12" }, days: [outside, ...days] }), false));
    expect(sorted.entries.length).toBe(500);
    expect(sorted.entries.every((e) => e.severity === "error")).toBe(true);
    expect(sorted.total).toBe(601);
    expect(sorted.counts).toEqual({ error: 600, warning: 0, info: 1 });
  });

  it("checks in steps", () => {
    const session = new Session();
    const text = planFile({}, { contract: { ...BAVARIA_CONTRACT, rules: [onceRule("a", "2027-03-01"), onceRule("b", "2027-03-02")] } });
    expect(session.read(text, false)).toEqual({ total: 2 });
    expect(session.checkSome(() => true)).toBe(1);
    expect(session.checkSome(() => true)).toBe(2);
    expect(session.checkSome(() => true)).toBe(2);
  });

  it("skips the check: no hints and checkSkipped last", () => {
    const session = new Session();
    const text = planFile({}, { contract: { ...BAVARIA_CONTRACT, rules: [onceRule("a", "2027-03-01"), oldClosure] } });
    session.read(text, false);
    session.checkSome(() => true);
    const entries = session.finish(true).list.entries;
    expect(entries.map((e) => e.code)).not.toContain("neverApplies");
    expect(entries.at(-1)).toEqual({ code: "checkSkipped", severity: "info", path: "" });
  });

  it("opens a rule set without a plan", () => {
    const session = new Session();
    const outcome = session.open(minimal({ contract: { ...MINIMAL_CONTRACT, rules: [oldClosure] } }), false);
    expect(outcome).toMatchObject({ kind: "ruleSet" });
    expect(outcome).not.toHaveProperty("state");
    expect(listOf(outcome).entries.filter((e) => e.code === "neverApplies")).toHaveLength(1);
    expect(respond(session, { id: 1, type: "undo" })).toMatchObject({ id: 1, type: "failed" });
  });

  it("refuses a broken file with its code and position", () => {
    const session = new Session();
    openPlan(session, example, true);
    expect(session.open("{\n  oops\n}", false)).toEqual({ kind: "refused", refusal: { code: "notJson", data: { line: 2, column: 3 } } });
    // A refusal keeps nothing, not even the plan opened before.
    expect(respond(session, { id: 1, type: "undo" })).toMatchObject({ id: 1, type: "failed" });
  });

  it("refuses invalidCore with the list of its Errors", () => {
    const text = '{"schema":"restlos/1","kind":"plan","id":"x","revision":1}';
    const outcome = new Session().open(text, false);
    if (outcome.kind !== "refused") throw new Error("Not refused");
    expect(outcome.refusal.code).toBe("invalidCore");
    const total = readFile(text).report.length;
    expect(total).toBeGreaterThan(0);
    expect(outcome.refusal.list?.total).toBe(total);
    for (const entry of outcome.refusal.list?.entries ?? []) expect(entry.severity).toBe("error");
  });
});

describe("saving", () => {
  /** A plan file at the revision, opened in a fresh session. */
  const openAt = (revision: number) => {
    const session = new Session();
    const state = openPlan(session, planFile({}, { revision }), false);
    return { session, state };
  };
  /** The parts of a written file the tests look at. */
  const parsed = (text: string) => JSON.parse(text) as { id: string; revision: number; plan: { days: unknown[] } };
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  it("save gives the text with the revision raised by 1 and commits nothing", () => {
    const { session } = openAt(4);
    session.apply([{ day: june(14), take: 480 }]);
    const written = session.save("same");
    const file = parsed(written.text);
    expect(file.revision).toBe(5);
    expect(written.revision).toBe(5);
    expect(written.fileId).toBe("test-plan");
    expect(file.plan.days).toEqual([{ date: "2027-06-14", take: "1" }]);
    // An empty apply changes nothing and gives the current state.
    expect(session.apply([])).toMatchObject({ changed: true, revision: 4 });
  });

  it("saved with the token makes the written leave the baseline", () => {
    const { session } = openAt(4);
    session.apply([{ day: june(14), take: 480 }]);
    const written = session.save("same");
    expect(session.saved(written.token)).toMatchObject({ changed: false, revision: 5 });
    expect(session.undo().changed).toBe(true);
    expect(session.redo().changed).toBe(false);
  });

  it("undo back to the saved leave is unchanged", () => {
    const { session } = openAt(4);
    session.apply([{ day: june(14), take: 480 }]);
    session.saved(session.save("same").token);
    expect(session.apply([{ day: june(15), take: 480 }]).changed).toBe(true);
    expect(session.undo().changed).toBe(false);
  });

  it("a save that isn't confirmed commits nothing", () => {
    const { session } = openAt(4);
    session.apply([{ day: june(14), take: 480 }]);
    session.save("same");
    expect(session.apply([]).changed).toBe(true);
    expect(session.save("same").revision).toBe(5);
  });

  it("only the newest token commits", () => {
    const { session } = openAt(4);
    session.apply([{ day: june(14), take: 480 }]);
    const first = session.save("same");
    const second = session.save("same");
    expect(session.saved(first.token)).toMatchObject({ changed: true, revision: 4 });
    expect(session.saved(second.token).changed).toBe(false);
  });

  it("the revision stays at Number.MAX_SAFE_INTEGER", () => {
    const { session } = openAt(Number.MAX_SAFE_INTEGER);
    const written = session.save("same");
    expect(written.revision).toBe(Number.MAX_SAFE_INTEGER);
    expect(parsed(written.text).revision).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("copy gives a new id and revision 1", () => {
    const { session } = openAt(4);
    const copy = session.save("copy");
    expect(copy.fileId).toMatch(UUID);
    expect(copy.fileId).not.toBe("test-plan");
    expect(copy.revision).toBe(1);
    expect(parsed(copy.text)).toMatchObject({ id: copy.fileId, revision: 1 });
    session.saved(copy.token);
    expect(session.save("same")).toMatchObject({ fileId: copy.fileId, revision: 2 });
  });

  it("the example saved as a copy is no longer the example", () => {
    const session = new Session();
    expect(openPlan(session, example, true).meta.example).toBe(true);
    const state = session.saved(session.save("copy").token);
    expect(state.meta.example).toBe(false);
  });

  it("a file opened with an Error counts as changed until its first save", () => {
    const session = new Session();
    const outcome = session.open(planFile({}, { extra: 1 }), false);
    if (outcome.kind !== "plan") throw new Error("Not opened as a plan");
    const entry = outcome.list.entries.find((e) => e.code === "unknownField");
    expect(entry && SEVERITY[entry.code]).toBe("error");
    expect(outcome.state.changed).toBe(true);
    const undone = session.undo();
    expect(undone).toMatchObject({ canUndo: false, changed: true });
    const written = session.save("same");
    // The dropped field isn't written back.
    expect(written.text).not.toContain('"extra"');
    expect(session.saved(written.token).changed).toBe(false);
  });

  it("apply then undo back to the opened leave keeps changed true until the first save", () => {
    const session = new Session();
    const outcome = session.open(planFile({}, { extra: 1 }), false);
    if (outcome.kind !== "plan") throw new Error("Not opened as a plan");
    expect(session.apply([{ day: june(14), take: 480 }]).changed).toBe(true);
    expect(session.undo()).toMatchObject({ canUndo: false, changed: true });
    expect(session.saved(session.save("same").token).changed).toBe(false);
    expect(session.redo().changed).toBe(true);
    expect(session.undo().changed).toBe(false);
  });

  it("a file opened with only Warnings is unchanged", () => {
    const session = new Session();
    const outcome = session.open(planFile({}, { contract: { ...BAVARIA_CONTRACT, rules: [oldClosure] } }), false);
    if (outcome.kind !== "plan") throw new Error("Not opened as a plan");
    expect(outcome.list.counts).toMatchObject({ error: 0, warning: 1 });
    expect(outcome.state.changed).toBe(false);
  });

  it("respond answers save with written and saved with state", () => {
    const { session } = openAt(4);
    const answer = respond(session, { id: 1, type: "save", mode: "same" });
    if (answer.type !== "written") throw new Error(`Not written: ${answer.type}`);
    expect(answer).toMatchObject({ id: 1, written: { fileId: "test-plan", revision: 5 } });
    expect(respond(session, { id: 2, type: "saved", token: answer.written.token })).toMatchObject({
      id: 2,
      type: "state",
      state: { revision: 5, changed: false },
    });
  });
});

describe("respond", () => {
  it("answers apply, preview and undo", () => {
    const session = new Session();
    openPlan(session, example, true);
    expect(respond(session, { id: 1, type: "apply", changes: [{ day: june(14), take: 480 }] })).toMatchObject({ id: 1, type: "state" });
    expect(respond(session, { id: 2, type: "preview", changes: [{ day: june(15), take: 480 }] })).toMatchObject({
      id: 2,
      type: "hint",
      hint: { days: 1, cost: 480 },
    });
    expect(respond(session, { id: 3, type: "undo" })).toMatchObject({ id: 3, type: "state", state: { canUndo: false } });
  });

  it("fails an apply with invalid typed input", () => {
    // A negative take is typed input out of range: computePlan throws RangeError.
    const session = new Session();
    openPlan(session, example, true);
    expect(respond(session, { id: 2, type: "apply", changes: [{ day: june(14), take: -1 }] })).toMatchObject({ id: 2, type: "failed" });
  });

  it("turns an exception into failed", () => {
    const answer = respond(new Session(), { id: 5, type: "apply", changes: [] });
    expect(answer).toMatchObject({ id: 5, type: "failed" });
  });
});
