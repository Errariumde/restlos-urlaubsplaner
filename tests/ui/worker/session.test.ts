// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayFromYmd, isoFromDay } from "../../../src/engine/days.ts";
import { readFile } from "../../../src/engine/file/read.ts";
import { LIMITS, utf8Length } from "../../../src/engine/file/limits.ts";
import { writeFile } from "../../../src/engine/file/write.ts";
import { newPlanFile, type NewSetup, type NextSetup, type PersonalSetup } from "../../../src/engine/file/new.ts";
import type { PlanFile } from "../../../src/engine/file/types.ts";
import { SEVERITY } from "../../../src/engine/file/severity.ts";
import { countries } from "../../../src/data/holidays/index.ts";
import type { OpenOutcome } from "../../../src/ui/worker/protocol.ts";
import { EXAMPLE_PLANNED_DAYS } from "../../fixtures/example-planned.ts";
import { openPlan } from "../../fixtures/open-plan.ts";
import { respond, Session, writtenWithinLimit } from "../../../src/ui/worker/session.ts";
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

/** Node's structured clone, which throws for what `postMessage` can't send (the tests have no DOM types). */
const clone = (globalThis as unknown as { structuredClone: <T>(value: T) => T }).structuredClone;

/** An Empty plan in Bavaria for 2027: Monday to Friday, half days, 30 days of allowance. */
const SETUP: NewSetup = {
  country: "DE",
  state: "BY",
  options: {},
  week: { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 },
  minUnit: 240,
  range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
  allowance: 30 * 480,
};

describe("setupData", () => {
  const data = new Session().setupData();
  const de = data.countries.find((country) => country.id === "DE");
  const source = (key: string) => {
    const found = countries.DE!.sources[key]!;
    return { title: found.title, url: found.url };
  };

  it("has DE with its 16 states, Bavaria among them with its name key", () => {
    expect(de?.nameKey).toBe("country.DE");
    expect(de?.regions).toHaveLength(16);
    expect(de?.regions).toContainEqual({ id: "BY", nameKey: "region.DE.BY" });
  });

  it("has the three local rules with their states and every source's title and URL", () => {
    expect(de?.localRules).toEqual([
      { id: "augsburg", regions: ["BY"], nameKey: "localRule.DE.augsburg", explanationKey: "localRule.DE.augsburg.help", sources: [source("by-law")] },
      {
        id: "assumption",
        regions: ["BY"],
        nameKey: "localRule.DE.assumption",
        explanationKey: "localRule.DE.assumption.help",
        sources: [source("by-law"), source("by-assumption")],
      },
      {
        id: "corpusChristi",
        regions: ["SN", "TH"],
        nameKey: "localRule.DE.corpusChristi",
        explanationKey: "localRule.DE.corpusChristi.help",
        sources: [source("sn-law"), source("sn-corpus-christi"), source("th-law")],
      },
    ]);
    expect(source("by-law")).toEqual({ title: "Gesetz über den Schutz der Sonn- und Feiertage (Feiertagsgesetz – FTG), Art. 1", url: "https://www.gesetze-bayern.de/Content/Document/BayFTG-1" });
  });

  it("gives the work week in units: Monday to Friday a full day, the weekend 0", () => {
    expect(de?.workWeek).toEqual({ mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 });
  });

  it("is plain data that a message can carry", () => {
    expect(clone(data)).toEqual(data);
  });
});

describe("create", () => {
  it("create opens an unsaved plan", () => {
    const session = new Session();
    const opened = session.create(SETUP);
    if (opened.kind !== "plan") throw new Error("Not opened as a plan");
    expect(opened.list).toEqual({ entries: [], total: 0, counts: { error: 0, warning: 0, info: 0 } });
    expect(opened.state).toMatchObject({ changed: true, revision: 1, canUndo: false, meta: { example: false, regionNameKey: "region.DE.BY", minUnit: 240 } });
    expect(session.apply([{ day: june(14), take: 480 }]).changed).toBe(true);
    expect(session.undo()).toMatchObject({ canUndo: false, changed: true });
    const written = session.save("copy");
    expect(session.saved(written.token).changed).toBe(false);
    // The written file opens again as it was built.
    expect(openPlan(new Session(), written.text, false).changed).toBe(false);
  });

  it("an unsaved open counts as changed until its first commit", () => {
    const session = new Session();
    expect(openPlan(session, example, true, true).changed).toBe(true);
    expect(session.apply([{ day: june(14), take: 480 }]).changed).toBe(true);
    // Back at the opened leave, the plan is still changed: it was never saved.
    expect(session.undo()).toMatchObject({ canUndo: false, changed: true });
    expect(session.saved(session.save("copy").token).changed).toBe(false);
    expect(session.redo().changed).toBe(true);
    expect(session.undo().changed).toBe(false);
  });

  it("replaces the plan opened before, as a second open does", () => {
    const session = new Session();
    openPlan(session, example, true);
    const opened = session.create(SETUP);
    expect(opened.kind === "plan" && opened.state.meta.example).toBe(false);
    expect(session.apply([]).result.totals.planned).toBe(0);
  });

  it("create with an invalid setup answers failed", () => {
    const session = new Session();
    expect(respond(session, { id: 4, type: "create", setup: { ...SETUP, state: "ZZ" } })).toMatchObject({ id: 4, type: "failed", reason: "setup" });
    // Nothing is open after it.
    expect(respond(session, { id: 5, type: "undo" })).toMatchObject({ id: 5, type: "failed", message: "No plan is open" });
  });

  it("respond answers setupData and create", () => {
    const session = new Session();
    expect(respond(session, { id: 1, type: "setupData" })).toEqual({ id: 1, type: "setupData", data: session.setupData() });
    expect(respond(session, { id: 2, type: "create", setup: SETUP })).toMatchObject({ id: 2, type: "opened", opened: { kind: "plan", state: { changed: true } } });
  });

  it("refuses to write a built file larger than the reader takes", () => {
    const file = newPlanFile(SETUP, "big");
    expect(writtenWithinLimit(file)).toContain('"kind": "plan"');
    const big = { ...file, contract: { ...file.contract, name: "x".repeat(LIMITS.fileBytes) } };
    expect(() => writtenWithinLimit(big)).toThrow(RangeError);
    expect(() => writtenWithinLimit(big)).toThrow(expect.objectContaining({ reason: "tooLarge" }));
    // Counted in UTF-8 bytes, not in code units: "ä" is one code unit and two bytes, and the writer keeps it as it is.
    const wide = { ...file, contract: { ...file.contract, name: "ä".repeat(LIMITS.fileBytes / 2 + 1) } };
    const text = writeFile(wide);
    expect(text).toContain("ää");
    expect(text.length).toBeLessThan(LIMITS.fileBytes);
    expect(utf8Length(text)).toBeGreaterThan(LIMITS.fileBytes);
    expect(() => writtenWithinLimit(wide)).toThrow(RangeError);
  });
});

const ruleSetText = readFileSync("examples/rules/beispiel-gmbh.regeln.json", "utf8");

/** A plan of 2027 from the rule set, with 30 days of allowance and the rule set's week. */
const PERSONAL: PersonalSetup = { range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } }, allowance: 30 * 480 };

/** Next year's plan after the example: 2028, with 30 days of allowance. */
const NEXT: NextSetup = { range: { from: { year: 2028, month: 1 }, to: { year: 2028, month: 12 } }, allowance: 30 * 480 };

/** Reads the text as a plan file; throws when it is refused or not a plan. */
const planOf = (text: string): PlanFile => {
  const read = readFile(text);
  if (!read.ok || read.file.kind !== "plan") throw new Error("Not a plan");
  return read.file;
};

/**
 * The text of the plan `planFile()` with 20 templates whose code fills it to `margin` bytes under the file size
 * limit.
 */
function nearLimit(margin: number): string {
  const read = readFile(planFile());
  if (!read.ok || read.file.kind !== "plan") throw new Error("Not a plan");
  const file = read.file;
  const template = (index: number, typ: string) => ({ id: `t${String(index)}`, name: "T", api: 1, typst: ">=0.13", typ });
  const withTemplates = (each: number, last: number): PlanFile => ({
    ...file,
    templates: Array.from({ length: 20 }, (_, index) => template(index, "x".repeat(index === 19 ? last : each))),
  });
  const need = LIMITS.fileBytes - margin - utf8Length(writeFile(withTemplates(0, 0)));
  const each = Math.floor(need / 20);
  const text = writeFile(withTemplates(each, need - 19 * each));
  expect(utf8Length(text)).toBe(LIMITS.fileBytes - margin);
  return text;
}

describe("plan from a rule set", () => {
  it("a rule set's answer carries its meta", () => {
    const opened = new Session().open(ruleSetText, false);
    if (opened.kind !== "ruleSet") throw new Error("Not opened as a rule set");
    expect(opened.ruleSet).toEqual({
      name: { de: "Beispiel GmbH (ohne Tarifvertrag, Stand 2026)", en: "Beispiel GmbH (no collective agreement, as of 2026)" },
      country: "DE",
      state: "BY",
      options: { assumption: true, augsburg: false },
      week: [{ from: dayFromYmd(2026, 1, 1), required: { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 } }],
      minUnit: 240,
    });
    expect(clone(opened)).toEqual(opened);
    const stateless = new Session().open(minimal(), false);
    if (stateless.kind !== "ruleSet") throw new Error("Not opened as a rule set");
    expect(stateless.ruleSet.state).toBeUndefined();
    expect(stateless.ruleSet.country).toBe("DE");
  });

  it("plan builds an unsaved plan from the rule set read before", () => {
    const session = new Session();
    expect("total" in session.read(ruleSetText, false)).toBe(true);
    session.checkSome(() => false);
    expect(session.finish(false).kind).toBe("ruleSet");
    const opened = session.plan(PERSONAL);
    if (opened.kind !== "plan") throw new Error("Not opened as a plan");
    expect(opened.state).toMatchObject({ changed: true, revision: 1, canUndo: false, meta: { regionNameKey: "region.DE.BY", minUnit: 240, example: false } });
    expect(opened.list).toEqual({ entries: [], total: 0, counts: { error: 0, warning: 0, info: 0 } });
    const file = planOf(session.save("copy").text);
    const ruleSetId = "9491dab8-261f-4a8e-b0d1-f92e22673b98";
    expect(file.ruleSet?.id).toBe(ruleSetId);
    expect(file.contract.rules.length).toBeGreaterThan(0);
    for (const rule of file.contract.rules) expect(rule.origin).toBe(ruleSetId);
  });

  it("plan without a state for a rule set that has none answers failed", () => {
    const session = new Session();
    session.open(minimal(), false);
    expect(respond(session, { id: 1, type: "plan", setup: PERSONAL })).toMatchObject({ id: 1, type: "failed", reason: "setup" });
  });

  it("a second plan request answers failed", () => {
    const session = new Session();
    session.open(ruleSetText, false);
    // A plan that fails keeps the rule set: the corrected setup then succeeds.
    expect(respond(session, { id: 1, type: "plan", setup: { ...PERSONAL, state: "ZZ" } })).toMatchObject({ id: 1, type: "failed" });
    expect(respond(session, { id: 2, type: "plan", setup: PERSONAL })).toMatchObject({ id: 2, type: "opened", opened: { kind: "plan" } });
    // A plan that succeeded uses the rule set up.
    expect(respond(session, { id: 3, type: "plan", setup: PERSONAL })).toMatchObject({ id: 3, type: "failed" });
    // The plan opened before stays open.
    expect(respond(session, { id: 4, type: "apply", changes: [] })).toMatchObject({ id: 4, type: "state", state: { changed: true } });
  });

  it("plan without a rule set read before answers failed", () => {
    const none = respond(new Session(), { id: 1, type: "plan", setup: PERSONAL });
    expect(none).toMatchObject({ id: 1, type: "failed", message: "No rule set was read" });
    // Without a rule set there is nothing to build, so the failure has no reason.
    expect(none).not.toHaveProperty("reason");
    const session = new Session();
    const before = openPlan(session, example, true);
    expect(respond(session, { id: 2, type: "plan", setup: PERSONAL })).toMatchObject({ id: 2, type: "failed" });
    // The open plan stays open as it was.
    expect(session.apply([])).toMatchObject({ changed: before.changed, meta: { example: true } });
    // A later open drops the rule set read before.
    const replaced = new Session();
    replaced.open(ruleSetText, false);
    openPlan(replaced, example, true);
    expect(respond(replaced, { id: 3, type: "plan", setup: PERSONAL })).toMatchObject({ id: 3, type: "failed" });
  });
});

describe("next", () => {
  it("next gives the text of next year's file", () => {
    const session = new Session();
    openPlan(session, example, true);
    const applied = session.apply([{ day: june(14), take: 480 }]);
    const { text, left } = session.next(NEXT, false);
    expect(left).toBeUndefined();
    const file = planOf(text);
    expect(file.plan).toEqual({ range: NEXT.range, allowance: NEXT.allowance, days: [], overrides: [], notes: [] });
    expect(file.revision).toBe(1);
    expect(file.id).not.toBe(planOf(example).id);
    expect(file.sources.map((source) => source.id)).toEqual(planOf(example).sources.map((source) => source.id));
    // The session's state is unchanged.
    const now = session.apply([]);
    expect(now.changed).toBe(applied.changed);
    expect(now.canUndo).toBe(true);
    expect(now.result.totals.planned).toBe(applied.result.totals.planned);
    expect(session.undo().result.totals.planned).toBe(applied.result.totals.planned - 480);
  });

  it("next with include adds the plan as on screen as a source", () => {
    const session = new Session();
    openPlan(session, example, true);
    session.apply([{ day: june(14), take: 480 }]);
    const { text, left } = session.next(NEXT, true);
    expect(left).toBeUndefined();
    const file = planOf(text);
    const added = file.sources.at(-1);
    if (added?.type !== "otherPlan") throw new Error("No source of leave from another plan");
    expect(added.plan.id).toBe(planOf(example).id);
    expect(added.entries.some((entry) => "date" in entry && entry.date === june(14))).toBe(true);
    // The leave as saved has no leave on 14 June; the source has it from the plan on screen.
    expect(planOf(example).plan.days.some((entry) => entry.day === june(14))).toBe(false);
    expect(session.apply([]).changed).toBe(true);
  });

  it("a save pending across next still commits", () => {
    const session = new Session();
    openPlan(session, example, true);
    session.apply([{ day: june(14), take: 480 }]);
    const written = session.save("same");
    session.next(NEXT, true);
    const committed = session.saved(written.token);
    expect(committed).toMatchObject({ changed: false, revision: written.revision });
  });

  it("next with include says refused when the plan on screen can't be imported", () => {
    // Leave added on screen takes the text of a plan just under the file size limit over it, so the import's
    // read refuses it as too large.
    const text = nearLimit(300);
    const session = new Session();
    openPlan(session, text, false);
    const days = Array.from({ length: 20 }, (_, index) => ({ day: dayFromYmd(2027, 3, 1) + index, take: 480 }));
    session.apply(days);
    expect(utf8Length(session.save("copy").text)).toBeGreaterThan(LIMITS.fileBytes);
    const next = session.next(NEXT, true);
    expect(next.left).toBe("refused");
    expect(utf8Length(next.text)).toBeLessThanOrEqual(LIMITS.fileBytes);
    const file = planOf(next.text);
    expect(file.plan.days).toEqual([]);
    expect(file.sources.some((source) => source.type === "otherPlan")).toBe(false);
  }, 30_000);

  it("next with include says tooLarge when only the source takes the file over the size limit", () => {
    // 100 bytes under the limit: one day of leave on screen still imports, but the source with its plan reference
    // takes next year's file over the limit, while the file without it, with its longer id, stays within it.
    const text = nearLimit(100);
    const session = new Session();
    openPlan(session, text, false);
    session.apply([{ day: dayFromYmd(2027, 3, 1), take: 480 }]);
    expect(utf8Length(session.save("copy").text)).toBeLessThanOrEqual(LIMITS.fileBytes);
    const next = session.next(NEXT, true);
    expect(next.left).toBe("tooLarge");
    expect(utf8Length(next.text)).toBeLessThanOrEqual(LIMITS.fileBytes);
    const file = planOf(next.text);
    expect(file.sources.some((source) => source.type === "otherPlan")).toBe(false);
    // The file without the source fails too when it alone is too large: its new id is longer than "test-plan".
    const full = new Session();
    openPlan(full, nearLimit(10), false);
    expect(respond(full, { id: 1, type: "next", setup: NEXT, include: true })).toMatchObject({ id: 1, type: "failed", reason: "tooLarge" });
    expect(respond(full, { id: 2, type: "next", setup: NEXT, include: false })).toMatchObject({ id: 2, type: "failed", reason: "tooLarge" });
  }, 30_000);

  it("next answers failed with sourceDays when the kept sources have too many days for the new period", () => {
    // 45 times every day of 2027 to 2031: within the limit for 2028, over it for 2028 to 2030.
    const model = planOf(example);
    const years: PlanFile["sources"][number]["entries"][number][] = [];
    for (let year = 2027; year <= 2031; year++) {
      years.push({ match: { type: "range", from: { type: "once", date: `${String(year)}-01-01` }, to: { type: "once", date: `${String(year)}-12-31` } } });
    }
    const big = { id: "big", name: "Big", type: "info" as const, color: { slot: "accent-1" as const }, visible: true, entries: Array.from({ length: 45 }, () => years).flat() };
    const session = new Session();
    openPlan(session, writeFile({ ...model, sources: [...model.sources, big] }), false);
    expect(respond(session, { id: 1, type: "next", setup: NEXT, include: false })).toMatchObject({ id: 1, type: "nextFile" });
    const threeYears = { ...NEXT, range: { from: { year: 2028, month: 1 }, to: { year: 2030, month: 12 } } };
    expect(respond(session, { id: 2, type: "next", setup: threeYears, include: false })).toMatchObject({ id: 2, type: "failed", reason: "sourceDays" });
  });

  it("next with include at 50 sources says sources", () => {
    const json = JSON.parse(example) as { sources: unknown[] };
    const extra = Array.from({ length: 50 - json.sources.length }, (_, index) => ({
      id: `extra-${String(index)}`,
      name: "Extra",
      type: "info",
      color: { slot: "accent-1" },
      visible: true,
      entries: [],
    }));
    const full = JSON.stringify({ ...json, sources: [...json.sources, ...extra] });
    const session = new Session();
    openPlan(session, full, false);
    const { text, left } = session.next(NEXT, true);
    expect(left).toBe("sources");
    expect(planOf(text).sources).toHaveLength(50);
  });

  it("respond answers next with nextFile, and an invalid setup with failed", () => {
    const session = new Session();
    openPlan(session, example, true);
    const answer = respond(session, { id: 1, type: "next", setup: NEXT, include: true });
    expect(answer).toMatchObject({ id: 1, type: "nextFile" });
    expect(answer.type === "nextFile" && planOf(answer.text).plan.range).toEqual(NEXT.range);
    expect(respond(session, { id: 2, type: "next", setup: { ...NEXT, allowance: -1 }, include: false })).toMatchObject({ id: 2, type: "failed", reason: "setup" });
    const none = respond(new Session(), { id: 3, type: "next", setup: NEXT, include: false });
    expect(none).toMatchObject({ id: 3, type: "failed", message: "No plan is open" });
    expect(none).not.toHaveProperty("reason");
  });
});
