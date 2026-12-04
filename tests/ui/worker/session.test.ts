// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { dayFromIso, dayFromYmd, isoFromDay, weekdayOf } from "../../../src/engine/days.ts";
import { readFile } from "../../../src/engine/file/read.ts";
import { LIMITS, utf8Length } from "../../../src/engine/file/limits.ts";
import { writeFile } from "../../../src/engine/file/write.ts";
import { newPlanFile, type NewSetup, type NextSetup, type PersonalSetup } from "../../../src/engine/file/new.ts";
import { fingerprint } from "../../../src/engine/file/fingerprint.ts";
import { EditError } from "../../../src/engine/file/edit.ts";
import { DEFAULT_HALVES } from "../../../src/engine/file/ics.ts";
import { readIcs } from "../../../src/import/ical/read.ts";
import { writeIcs } from "../../../src/export/ics/write.ts";
import type * as Fingerprint from "../../../src/engine/file/fingerprint.ts";
import type * as Model from "../../../src/engine/file/model.ts";
import type { FileSource, PlanFile, Template } from "../../../src/engine/file/types.ts";
import { SEVERITY } from "../../../src/engine/file/severity.ts";
import { countries } from "../../../src/data/holidays/index.ts";
import type { OpenOutcome } from "../../../src/ui/worker/protocol.ts";
import { EXAMPLE_PLANNED_DAYS } from "../../fixtures/example-planned.ts";
import { openPlan } from "../../fixtures/open-plan.ts";
import { respond, Session, writtenWithinLimit } from "../../../src/ui/worker/session.ts";
import { BAVARIA_CONTRACT, MINIMAL_CONTRACT, minimal, planFile } from "../../engine/file/helpers.ts";

/** How often the counting input was built from a plan file. */
const inputBuilds = vi.hoisted(() => ({ count: 0 }));
vi.mock("../../../src/engine/file/model.ts", async (importOriginal) => {
  const original = await importOriginal<typeof Model>();
  return {
    ...original,
    planInput: (file: Parameters<typeof original.planInput>[0]) => {
      inputBuilds.count++;
      return original.planInput(file);
    },
  };
});

/** How often the fingerprint of a plan file was computed. */
const fingerprints = vi.hoisted(() => ({ count: 0 }));
vi.mock("../../../src/engine/file/fingerprint.ts", async (importOriginal) => {
  const original = await importOriginal<typeof Fingerprint>();
  return {
    ...original,
    fingerprint: (file: PlanFile) => {
      fingerprints.count++;
      return original.fingerprint(file);
    },
  };
});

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
    const undone = s.undo().state;
    expect(undone.result.totals.planned).toBe(opened.result.totals.planned);
    expect(undone).toMatchObject({ canUndo: false, canRedo: true, changed: false });
    expect(s.redo().state.result.totals.planned).toBe(opened.result.totals.planned + 480);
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
    expect(fresh.redo().state.canRedo).toBe(false);
  });

  it("keeps at most 200 undo steps", () => {
    const fresh = new Session();
    const start = openPlan(fresh, example, true);
    for (let i = 0; i < 201; i++) fresh.apply([{ day: june(14), take: i % 2 === 0 ? 480 : 0 }]);
    let undone = 0;
    while (fresh.undo().state.canUndo) undone++;
    expect(undone + 1).toBe(200);
    // The oldest step is gone: the state after it is as far back as undo goes.
    expect(fresh.undo().state.result.totals.planned).toBe(start.result.totals.planned + 480);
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
    expect(session.undo().state.changed).toBe(true);
    expect(session.redo().state.changed).toBe(false);
  });

  it("undo back to the saved leave is unchanged", () => {
    const { session } = openAt(4);
    session.apply([{ day: june(14), take: 480 }]);
    session.saved(session.save("same").token);
    expect(session.apply([{ day: june(15), take: 480 }]).changed).toBe(true);
    expect(session.undo().state.changed).toBe(false);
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
    const undone = session.undo().state;
    expect(undone).toMatchObject({ canUndo: false, changed: true });
    const written = session.save("same");
    // The dropped field isn't written back.
    expect(written.text).not.toContain('"extra"');
    expect(session.saved(written.token).changed).toBe(false);
  });

  it("a file opened with a dropped template image lists an Error, counts as changed and writes only the kept image", () => {
    const session = new Session();
    const images = [
      { name: "logo.png", type: "image/png", data: "iVBORw0KGgo=" },
      { name: "bad.svg", type: "image/svg+xml", data: "PHN2Zz48c2NyaXB0Lz48L3N2Zz4=" }, // <svg><script/></svg>
    ];
    const outcome = session.open(planFile({}, { templates: [{ id: "t1", name: "Eigene", api: 1, typst: ">=0.14", typ: "", images }] }), false);
    if (outcome.kind !== "plan") throw new Error("Not opened as a plan");
    // An Error in the list: the open asks "Open without these parts" before it opens the plan.
    expect(outcome.list.counts.error).toBe(1);
    expect(outcome.list.entries).toContainEqual(expect.objectContaining({ code: "imageDropped", severity: "error", path: "templates[0].images[1]", data: { reason: "svg", name: "bad.svg" } }));
    expect(outcome.state.changed).toBe(true);
    const written = session.save("same");
    expect(written.text).toContain('"logo.png"');
    expect(written.text).not.toContain('"bad.svg"');
    expect(session.saved(written.token).changed).toBe(false);
  });

  it("apply then undo back to the opened leave keeps changed true until the first save", () => {
    const session = new Session();
    const outcome = session.open(planFile({}, { extra: 1 }), false);
    if (outcome.kind !== "plan") throw new Error("Not opened as a plan");
    expect(session.apply([{ day: june(14), take: 480 }]).changed).toBe(true);
    expect(session.undo().state).toMatchObject({ canUndo: false, changed: true });
    expect(session.saved(session.save("same").token).changed).toBe(false);
    expect(session.redo().state.changed).toBe(true);
    expect(session.undo().state.changed).toBe(false);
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

describe("fingerprint", () => {
  /** A plan at revision 4 with a half day of leave. */
  const text = planFile({ days: [{ date: "2027-06-15", take: "1/2", part: "end" }] }, { revision: 4 });
  /** The fingerprint of a file as the engine reads it. */
  const fingerprintOf = (written: string): string => {
    const read = readFile(written);
    if (!read.ok || read.file.kind !== "plan") throw new Error("Not a plan file");
    return fingerprint(read.file);
  };
  const reopened = (written: string) => {
    const session = new Session();
    openPlan(session, written, false);
    return session.fingerprint();
  };
  const open = () => {
    const session = new Session();
    openPlan(session, text, false);
    return session;
  };

  it("answers the id, the revision and the fingerprint of the opened file", () => {
    expect(open().fingerprint()).toEqual({ id: "test-plan", revision: 4, fingerprint: fingerprintOf(text) });
  });

  it("stays the opened file's after an edit, an undo and a save that isn't confirmed", () => {
    const session = open();
    const before = session.fingerprint();
    session.apply([{ day: june(14), take: 480 }]);
    expect(session.fingerprint()).toEqual(before);
    session.undo();
    expect(session.fingerprint()).toEqual(before);
    session.redo();
    session.save("same");
    expect(session.fingerprint()).toEqual(before);
    session.save("copy");
    expect(session.fingerprint()).toEqual(before);
  });

  it("is the written file's after saved, equal to that after opening the written text", () => {
    const session = open();
    const before = session.fingerprint();
    session.apply([{ day: june(14), take: 480 }]);
    const written = session.save("same");
    // An edit between the write and the commit isn't in the file.
    session.apply([{ day: june(16), take: 480 }]);
    session.saved(written.token);
    const after = session.fingerprint();
    expect(after).toEqual({ id: "test-plan", revision: 5, fingerprint: fingerprintOf(written.text) });
    expect(after.fingerprint).not.toBe(before.fingerprint);
    expect(reopened(written.text)).toEqual(after);
  });

  it("is what the save says of the file it writes", () => {
    const session = open();
    session.apply([{ day: june(14), take: 480 }]);
    for (const mode of ["same", "copy"] as const) {
      const written = session.save(mode);
      expect(written.fingerprint).toBe(fingerprintOf(written.text));
      session.saved(written.token);
      expect(session.fingerprint()).toEqual({ id: written.fileId, revision: written.revision, fingerprint: written.fingerprint });
    }
  });

  it.each([
    ["a leave change", (session: Session) => session.apply([{ day: june(14), take: 480 }])],
    ["a leave day's removal", (session: Session) => session.apply([{ day: june(15), take: 0 }])],
    [
      "a settings edit",
      (session: Session) =>
        session.edit(
          { kind: "settings", name: "Neu", state: "BE", options: {}, week: { ...SETUP.week, fri: 240 }, minUnit: 480, range: { from: { year: 2027, month: 2 }, to: { year: 2028, month: 1 } }, allowance: 25 * 480 },
          { de: "", en: "" },
        ),
    ],
    ["a source's name", (session: Session) => session.edit({ kind: "sourceRename", id: "club", name: "Verein" }, { de: "Verein", en: "Verein" })],
    ["a source's removal", (session: Session) => session.edit({ kind: "sourceRemove", id: "club" }, { de: "Club", en: "Club" })],
  ])("is the opened file's after undo and redo of %s, a save and a reopen", (_what, edit) => {
    const club = { id: "club", name: "Club", type: "info", color: { slot: "accent-1" }, visible: true, entries: [{ date: "2027-05-03", name: "Fest" }] };
    const school = { ...club, id: "school", name: "School" };
    const source = planFile(
      { days: [{ date: "2027-06-15", take: "1/2", part: "end" }] },
      { revision: 4, contract: { ...BAVARIA_CONTRACT, name: { de: "Name", en: "Name" } }, sources: [club, school] },
    );
    const session = new Session();
    openPlan(session, source, false);
    const before = session.fingerprint();
    edit(session);
    session.undo();
    const undone = session.save("same");
    session.saved(undone.token);
    expect(reopened(undone.text)).toEqual({ ...before, revision: 5 });

    // Redone, it is the same content as the edit without the detour.
    session.redo();
    const redone = session.save("same");
    session.saved(redone.token);
    expect(reopened(redone.text)).toEqual({ id: before.id, revision: 6, fingerprint: redone.fingerprint });
    const straight = new Session();
    openPlan(straight, source, false);
    edit(straight);
    expect(straight.save("same").fingerprint).toBe(redone.fingerprint);
    expect(redone.fingerprint).not.toBe(before.fingerprint);
  });

  it("is the same after a save that changes only the revision", () => {
    const session = open();
    const before = session.fingerprint();
    session.saved(session.save("same").token);
    expect(session.fingerprint()).toEqual({ ...before, revision: 5 });
  });

  it("has the new id and revision 1 after a Save as", () => {
    const session = open();
    const before = session.fingerprint();
    const copy = session.save("copy");
    session.saved(copy.token);
    expect(session.fingerprint()).toEqual({ id: copy.fileId, revision: 1, fingerprint: fingerprintOf(copy.text) });
    expect(session.fingerprint().fingerprint).not.toBe(before.fingerprint);
  });

  it("the open says whether a part was suggested, also when the list is cut", () => {
    const half = { date: "2027-06-15", take: "1/2" };
    const outcome = (text: string) => new Session().open(text, false);
    expect(outcome(planFile({ days: [half] }))).toMatchObject({ kind: "plan", partSuggested: true });
    expect(outcome(text)).not.toHaveProperty("partSuggested");
    // Each override is a Warning before the suggestion: a third isn't a multiple of the smallest leave unit.
    const overrides = Array.from({ length: 500 }, (_unused, i) => ({ date: isoFromDay(dayFromYmd(2030, 1, 1) + i), required: "1/3" }));
    const cut = outcome(planFile({ days: [half], overrides }));
    expect(listOf(cut).entries.some(({ code }) => code === "partSuggested")).toBe(false);
    expect(cut).toMatchObject({ kind: "plan", partSuggested: true });
  });

  it("is the same for a suggested part after a save and a reopen", () => {
    // The day before the half day is leave, so the reader suggests the first half.
    const session = new Session();
    openPlan(session, planFile({ days: [{ date: "2027-06-14", take: "1" }, { date: "2027-06-15", take: "1/2" }] }, { revision: 4 }), false);
    const before = session.fingerprint();
    const written = session.save("same");
    expect(written.text).toContain('"part": "start"');
    session.saved(written.token);
    expect(session.fingerprint()).toEqual({ ...before, revision: 5 });
    expect(reopened(written.text)).toEqual({ ...before, revision: 5 });
  });

  it("respond answers fingerprint, and failed without an open plan", () => {
    const session = open();
    expect(respond(session, { id: 1, type: "fingerprint" })).toEqual({ id: 1, type: "fingerprint", plan: session.fingerprint() });
    expect(respond(new Session(), { id: 2, type: "fingerprint" })).toMatchObject({ id: 2, type: "failed" });
    const ruleSet = new Session();
    expect(ruleSet.open(minimal(), false).kind).toBe("ruleSet");
    expect(respond(ruleSet, { id: 3, type: "fingerprint" })).toMatchObject({ id: 3, type: "failed" });
  });
});

describe("snapshot", () => {
  /** A plan at revision 4 with a half day of leave. */
  const text = planFile({ days: [{ date: "2027-06-15", take: "1/2", part: "end" }] }, { revision: 4 });
  const open = () => {
    const session = new Session();
    openPlan(session, text, false);
    return session;
  };
  const leave = [{ day: june(14), take: 480 }];
  /** The days of leave in a written plan. */
  const daysOf = (written: string) => planOf(written).plan.days.map(({ day }) => day);
  /** The snapshot, whose base is always the session's and whose text has the base's id and revision. */
  const snapshotOf = (session: Session) => {
    const snapshot = session.snapshot();
    expect(snapshot.base).toEqual(session.fingerprint());
    // An empty apply changes nothing and gives the current state.
    expect(snapshot.changed).toBe(session.apply([]).changed);
    const { id, revision } = planOf(snapshot.text);
    expect({ id, revision }).toEqual({ id: snapshot.base.id, revision: snapshot.base.revision });
    return snapshot;
  };

  it("after an open is the opened file", () => {
    const session = open();
    const snapshot = snapshotOf(session);
    expect(snapshot).toEqual({ text: writeFile(planOf(text)), changed: false, base: { id: "test-plan", revision: 4, fingerprint: fingerprint(planOf(text)) } });
  });

  it("has the edits, and after an undo to the base the base's text", () => {
    const session = open();
    const before = snapshotOf(session);
    session.apply(leave);
    const edited = snapshotOf(session);
    expect(edited).toMatchObject({ changed: true, base: before.base });
    expect(daysOf(edited.text)).toEqual([june(14), june(15)]);
    session.edit({ kind: "settings", allowance: 25 * 480 }, { de: "", en: "" });
    expect(planOf(snapshotOf(session).text).plan.allowance).toBe(25 * 480);
    session.undo();
    expect(snapshotOf(session)).toEqual(edited);
    session.undo();
    expect(snapshotOf(session)).toEqual(before);
  });

  it("its text opened again is the plan on screen", () => {
    const session = open();
    const { result } = session.apply(leave);
    const reopened = new Session();
    expect(openPlan(reopened, session.snapshot().text, false).result).toEqual(result);
  });

  it.each(["same", "copy"] as const)("after a save without saved (%s) keeps the base", (mode) => {
    const session = open();
    session.apply(leave);
    const before = snapshotOf(session);
    session.save(mode);
    expect(snapshotOf(session)).toEqual(before);
  });

  it.each(["same", "copy"] as const)("after saved (%s) is the written file, and undo is a change of it", (mode) => {
    const session = open();
    session.apply(leave);
    const written = session.save(mode);
    session.saved(written.token);
    const base = { id: written.fileId, revision: written.revision, fingerprint: written.fingerprint };
    expect(snapshotOf(session)).toEqual({ text: written.text, changed: false, base });
    session.undo();
    const undone = snapshotOf(session);
    expect(undone).toMatchObject({ changed: true, base });
    expect(daysOf(undone.text)).toEqual([june(15)]);
  });

  it("an edit between the write and the commit is a change of the written file", () => {
    const session = open();
    const written = session.save("same");
    session.apply(leave);
    session.saved(written.token);
    expect(snapshotOf(session)).toMatchObject({ changed: true, base: { revision: 5, fingerprint: written.fingerprint } });
  });

  it("is changed for a created plan and for a file opened with an Error, until their first save", () => {
    const created = new Session();
    created.create(SETUP);
    const broken = new Session();
    expect(broken.open(planFile({}, { extra: 1 }), false).kind).toBe("plan");
    for (const session of [created, broken]) {
      expect(snapshotOf(session).changed).toBe(true);
      session.saved(session.save("same").token);
      expect(snapshotOf(session).changed).toBe(false);
    }
  });

  it("of the example, also after its Save as, counts as changed as the state does", () => {
    const session = new Session();
    expect(openPlan(session, example, true).changed).toBe(snapshotOf(session).changed);
    const edited = session.apply([{ day: dayFromYmd(2027, 3, 1), take: 480 }]);
    expect([edited.changed, snapshotOf(session).changed]).toEqual([true, true]);
    const written = session.save("copy");
    const saved = session.saved(written.token);
    expect(saved).toMatchObject({ changed: false, meta: { example: false } });
    expect(snapshotOf(session)).toMatchObject({ text: written.text, changed: false, base: { id: written.fileId, revision: 1 } });
  });

  it("commits nothing: a pending save, the redo and a merging rename go on", () => {
    const club = { id: "club", name: "Club", type: "info", color: { slot: "accent-1" }, visible: true, entries: [{ date: "2027-05-03", name: "Fest" }] };
    const session = new Session();
    openPlan(session, planFile({}, { revision: 4, sources: [club] }), false);
    const rename = (name: string) => session.edit({ kind: "sourceRename", id: "club", name }, { de: name, en: name });
    rename("A");
    session.snapshot();
    rename("B");
    expect(session.undo().state.canUndo).toBe(false);
    const before = session.apply([]);
    session.snapshot();
    expect(session.apply([])).toEqual(before);
    expect(session.redo().step).toMatchObject({ kind: "sourceRename" });
    const written = session.save("same");
    session.snapshot();
    expect(session.saved(written.token)).toMatchObject({ changed: false, revision: 5 });
  });

  it("computes the base's fingerprint once, and takes a committed save's from the save", () => {
    const session = open();
    fingerprints.count = 0;
    session.snapshot();
    session.apply(leave);
    session.snapshot();
    session.fingerprint();
    expect(fingerprints.count).toBe(1);
    const written = session.save("same");
    expect(fingerprints.count).toBe(2);
    session.saved(written.token);
    session.snapshot();
    session.fingerprint();
    expect(fingerprints.count).toBe(2);
  });

  it("respond answers snapshot, and failed without an open plan", () => {
    const session = open();
    expect(respond(session, { id: 1, type: "snapshot" })).toEqual({ id: 1, type: "snapshot", snapshot: session.snapshot() });
    expect(respond(new Session(), { id: 2, type: "snapshot" })).toMatchObject({ id: 2, type: "failed" });
    const ruleSet = new Session();
    expect(ruleSet.open(minimal(), false).kind).toBe("ruleSet");
    expect(respond(ruleSet, { id: 3, type: "snapshot" })).toMatchObject({ id: 3, type: "failed" });
  });
});

describe("icsEvents", () => {
  const CHOICES = { timed: false, stretches: false, holidays: false };
  const PERIOD = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
  const exportOf = (session: Session, options = CHOICES, zone = "Europe/Berlin") => session.icsEvents(options, DEFAULT_HALVES, zone);
  /** The first days of the placed events, with their start. */
  const starts = (session: Session, options = CHOICES, zone?: string) => exportOf(session, options, zone).placed.map(({ start }) => start);
  /** A saved plan at revision 4: a full Tuesday, a half Wednesday and a Saturday that costs nothing. */
  const text = planFile(
    { days: [{ date: "2027-06-15", take: "1" }, { date: "2027-06-16", take: "1/2", part: "start" }, { date: "2027-06-19", take: "1" }] },
    { revision: 4 },
  );
  const open = () => {
    const session = new Session();
    openPlan(session, text, false);
    return session;
  };

  it("gives the placed events, what is left out, and the plan's id, revision and period", () => {
    const made = exportOf(open());
    expect(made).toMatchObject({ plan: { id: "test-plan", revision: 4, period: PERIOD }, zone: "Europe/Berlin", leftOut: 1, unsaved: false });
    expect(made.placed.map(({ start, end }) => [start, end])).toEqual([["20270615", "20270616"], ["20270616T060000Z", "20270616T100000Z"]]);
    expect(made.placed[0]?.key).toBe('["restlos-ics-1","test-plan","leave","20270615","20270616",["2027-06-15 0 1 leave"]]');
    expect(Object.keys(made.plan)).toEqual(["id", "revision", "period"]);
    expect(clone(made)).toEqual(made);
  });

  it("follows the options, the half-day times and the zone", () => {
    const session = open();
    expect(starts(session, { ...CHOICES, timed: true }, "UTC")).toEqual(["20270615T080000Z", "20270616T080000Z"]);
    expect(exportOf(session, { ...CHOICES, holidays: true }).placed.filter(({ event }) => event.kind === "holiday").length).toBeGreaterThan(8);
    const halves = { morning: { from: 540, to: 660 }, afternoon: { from: 700, to: 800 } };
    expect(session.icsEvents(CHOICES, halves, "UTC").placed[1]).toMatchObject({ start: "20270616T090000Z", end: "20270616T110000Z" });
  });

  it("is of the step on screen, after edits, undo and redo, with the base's id and revision", () => {
    const session = open();
    session.apply([{ day: june(14), take: 480 }]);
    expect(starts(session)).toEqual(["20270614", "20270615", "20270616T060000Z"]);
    session.edit({ kind: "settings", range: { from: { year: 2027, month: 6 }, to: { year: 2028, month: 1 } } }, { de: "", en: "" });
    expect(exportOf(session).plan).toEqual({ id: "test-plan", revision: 4, period: { from: { year: 2027, month: 6 }, to: { year: 2028, month: 1 } } });
    session.edit({ kind: "settings", range: { from: { year: 2027, month: 7 }, to: { year: 2027, month: 12 } } }, { de: "", en: "" });
    expect(exportOf(session)).toMatchObject({ placed: [], leftOut: 4 });
    session.undo();
    session.undo();
    session.undo();
    expect(exportOf(session)).toEqual(exportOf(open()));
    session.redo();
    expect(starts(session)).toHaveLength(3);
    session.apply([{ day: june(14), take: 0 }, { day: june(15), take: 0 }, { day: june(16), take: 0 }, { day: june(19), take: 0 }]);
    expect(exportOf(session)).toMatchObject({ placed: [], leftOut: 0 });
  });

  it("takes the revision of a save once it is committed, and the id of a copy", () => {
    const session = open();
    const written = session.save("same");
    expect(exportOf(session).plan.revision).toBe(4);
    session.saved(written.token);
    expect(exportOf(session).plan).toMatchObject({ id: "test-plan", revision: 5 });
    const copy = session.save("copy");
    session.saved(copy.token);
    expect(exportOf(session)).toMatchObject({ plan: { id: copy.fileId, revision: 1 }, unsaved: false });
  });

  it("says unsaved of a plan never saved and of the example, until the first save", () => {
    const created = new Session();
    created.create(SETUP);
    const fromRules = new Session();
    fromRules.open(ruleSetText, false);
    fromRules.plan(PERSONAL);
    const never = new Session();
    never.open(text, false, "never");
    const shown = new Session();
    openPlan(shown, example, true);
    for (const session of [created, fromRules, never, shown]) {
      const before = exportOf(session);
      expect(before.unsaved).toBe(true);
      session.apply([{ day: june(14), take: 480 }]);
      const pending = session.save("copy");
      expect(exportOf(session).unsaved).toBe(true);
      session.saved(pending.token);
      const after = exportOf(session);
      expect(after.unsaved).toBe(false);
      expect(after.plan.id).not.toBe(before.plan.id);
    }
  });

  it("says nothing of a saved plan that counts as changed: its id stays", () => {
    // A restored copy of a saved plan, one opened without its broken parts, and one with a change.
    const restored = new Session();
    openPlan(restored, text, false, "changed");
    const broken = new Session();
    expect(openPlan(broken, planFile({ days: [{ date: "2027-13-01", take: "1" }] }), false).changed).toBe(true);
    const changed = open();
    changed.apply([{ day: june(14), take: 480 }]);
    for (const session of [restored, broken, changed]) expect(exportOf(session)).toMatchObject({ plan: { id: "test-plan" }, unsaved: false });
  });

  it("changes nothing: the state, the redo, a merging rename and a pending save go on", () => {
    const club = { id: "club", name: "Club", type: "info", color: { slot: "accent-1" }, visible: true, entries: [{ date: "2027-05-03", name: "Fest" }] };
    const session = new Session();
    openPlan(session, planFile({ days: [{ date: "2027-06-15", take: "1" }] }, { revision: 4, sources: [club] }), false);
    const rename = (name: string) => session.edit({ kind: "sourceRename", id: "club", name }, { de: name, en: name });
    rename("A");
    exportOf(session);
    rename("B");
    expect(session.undo().state.canUndo).toBe(false);
    const before = session.apply([]);
    const file = session.snapshot();
    exportOf(session, { timed: true, stretches: true, holidays: true });
    expect(session.apply([])).toEqual(before);
    expect(session.snapshot()).toEqual(file);
    expect(session.redo().step).toMatchObject({ kind: "sourceRename" });
    const written = session.save("same");
    exportOf(session);
    expect(session.saved(written.token)).toMatchObject({ changed: false, revision: 5 });
  });

  it("respond answers icsEvents, and failed without an open plan", () => {
    const session = open();
    const request = { id: 1, type: "icsEvents", options: CHOICES, halves: DEFAULT_HALVES, zone: "UTC" } as const;
    expect(respond(session, request)).toEqual({ id: 1, type: "icsEvents", made: session.icsEvents(CHOICES, DEFAULT_HALVES, "UTC") });
    expect(respond(new Session(), request)).toMatchObject({ id: 1, type: "failed" });
    const ruleSet = new Session();
    expect(ruleSet.open(minimal(), false).kind).toBe("ruleSet");
    expect(respond(ruleSet, request)).toMatchObject({ id: 1, type: "failed" });
  });
});

describe("printOverview", () => {
  const FULL = 480;
  /** A saved plan: Monday to Wednesday with the Wednesday's morning, and the next Monday. */
  const text = planFile({
    days: [{ date: "2027-06-14", take: "1" }, { date: "2027-06-15", take: "1" }, { date: "2027-06-16", take: "1/2", part: "start" }, { date: "2027-06-21", take: "1" }],
  });
  const open = () => {
    const session = new Session();
    openPlan(session, text, false);
    return session;
  };
  const first = { id: `leave:${String(june(14))}`, kind: "leave", first: june(14), last: june(16), units: 1200, partial: [{ day: june(16), share: 240, place: "morning" }], left: 30 * FULL - 1200 };
  const second = { id: `leave:${String(june(21))}`, kind: "leave", first: june(21), last: june(21), units: FULL, partial: [], left: 30 * FULL - 1680 };
  const totals = { allowance: 30 * FULL, planned: 1680, remaining: 30 * FULL - 1680 };

  it("gives the rows, the lines and sums of every row, and the totals without a ticked list", () => {
    const made = open().printOverview(undefined);
    expect(made).toEqual({ rows: [first, second], lines: [first, second], sum: { leave: 1680, mandatory: 0 }, totals });
    expect(clone(made)).toEqual(made);
  });

  it("prints only the ticked rows, with a gap line for those left out before, and ignores unknown ids", () => {
    const session = open();
    expect(session.printOverview([second.id, "leave:1"])).toEqual({
      rows: [first, second],
      lines: [{ kind: "gap", units: 1200, left: first.left }, second],
      sum: { leave: FULL, mandatory: 0 },
      totals,
    });
    expect(session.printOverview([first.id])).toMatchObject({ lines: [first], sum: { leave: 1200, mandatory: 0 } });
    expect(session.printOverview([])).toMatchObject({ rows: [first, second], lines: [], sum: { leave: 0, mandatory: 0 } });
  });

  it("is of the step on screen, after edits and undo, and changes nothing", () => {
    const session = open();
    session.apply([{ day: june(21), take: 0 }]);
    expect(session.printOverview(undefined)).toMatchObject({ rows: [first], totals: { planned: 1200 } });
    session.undo();
    const before = session.apply([]);
    expect(session.printOverview(undefined).rows).toEqual([first, second]);
    expect(session.apply([])).toEqual(before);
    expect(session.redo().step).toBeDefined();
  });

  it("respond answers printOverview, and failed without an open plan", () => {
    const session = open();
    expect(respond(session, { id: 1, type: "printOverview", ticked: [first.id] })).toEqual({ id: 1, type: "printOverview", made: session.printOverview([first.id]) });
    expect(respond(session, { id: 2, type: "printOverview" })).toEqual({ id: 2, type: "printOverview", made: session.printOverview(undefined) });
    expect(respond(new Session(), { id: 3, type: "printOverview" })).toMatchObject({ id: 3, type: "failed" });
    const ruleSet = new Session();
    expect(ruleSet.open(minimal(), false).kind).toBe("ruleSet");
    expect(respond(ruleSet, { id: 4, type: "printOverview" })).toMatchObject({ id: 4, type: "failed" });
  });
});

describe("sourceIcsEvents", () => {
  const MONTHS = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
  const kita = {
    id: "kita",
    name: { de: "Kita", en: "Daycare" },
    type: "needed",
    color: { slot: "accent-1" },
    visible: true,
    entries: [{ date: "2027-05-03", take: "1/2", part: "start", name: "Abholen" }, { match: { type: "fixed", month: 12, day: 24 }, validFrom: 2027, take: "1" }, { date: "2026-05-03", take: "1" }],
  };
  const other = { id: "other", name: "Anderer Plan", type: "otherPlan", color: { slot: "accent-2" }, visible: true, plan: { id: "p2", name: "P2", revision: 1 }, entries: [] };
  const text = planFile({}, { revision: 4, sources: [kita, other] });
  const open = () => {
    const session = new Session();
    openPlan(session, text, false);
    return session;
  };

  it("gives the source's placed events with their keys, its id, type, name and plan id, and what is left out", () => {
    const made = open().sourceIcsEvents("kita", MONTHS, DEFAULT_HALVES, "Europe/Berlin");
    expect(made).toMatchObject({ source: { id: "kita", type: "needed", name: { de: "Kita", en: "Daycare" } }, planId: "test-plan", zone: "Europe/Berlin", leftOut: 1, unsaved: false });
    expect(made.placed.map(({ start, end }) => [start, end])).toEqual([["20270503T060000Z", "20270503T100000Z"], ["20271224", "20271225"]]);
    expect(made.placed[1]!.key).toBe('["restlos-ics-1","test-plan","source","kita","20271224","20271225","FREQ=YEARLY",[],"1",null]');
    expect(made.placed[0]!.event).toMatchObject({ kind: "source", type: "needed", name: "Abholen", take: 240, part: "start" });
    expect(clone(made)).toEqual(made);
    expect(open().sourceIcsEvents("kita", { from: { year: 2026, month: 1 }, to: { year: 2027, month: 12 } }, DEFAULT_HALVES, "UTC")).not.toHaveProperty("leftOut");
  });

  it("is of the step on screen, and says unsaved as icsEvents does", () => {
    const session = open();
    session.edit({ kind: "sourceRemove", id: "kita" }, { de: "Kita", en: "Daycare" });
    expect(() => session.sourceIcsEvents("kita", MONTHS, DEFAULT_HALVES, "UTC")).toThrow();
    session.undo();
    expect(session.sourceIcsEvents("kita", MONTHS, DEFAULT_HALVES, "UTC").placed).toHaveLength(2);
    const never = new Session();
    never.open(text, false, "never");
    expect(never.sourceIcsEvents("kita", MONTHS, DEFAULT_HALVES, "UTC").unsaved).toBe(true);
  });

  it("respond answers sourceIcsEvents, and refuses an unknown source and leave from another plan with codes of their own", () => {
    const session = open();
    const request = (sourceId: string) => ({ id: 1, type: "sourceIcsEvents", sourceId, months: MONTHS, halves: DEFAULT_HALVES, zone: "UTC" }) as const;
    expect(respond(session, request("kita"))).toEqual({ id: 1, type: "sourceIcsEvents", made: session.sourceIcsEvents("kita", MONTHS, DEFAULT_HALVES, "UTC") });
    expect(respond(session, request("none"))).toMatchObject({ id: 1, type: "failed", sourceExport: "unknownSource" });
    expect(respond(session, request("other"))).toMatchObject({ id: 1, type: "failed", sourceExport: "otherPlan" });
    expect(respond(new Session(), request("kita"))).toMatchObject({ id: 1, type: "failed" });
    expect(respond(new Session(), request("kita"))).not.toHaveProperty("sourceExport");
    const before = session.apply([]);
    expect(respond(session, { ...request("kita"), months: { from: { year: 2027, month: 13 }, to: MONTHS.to } })).toMatchObject({ type: "failed" });
    expect(respond(session, { ...request("kita"), months: { from: { year: 2027, month: 13 }, to: MONTHS.to } })).not.toHaveProperty("sourceExport");
    expect(respond(session, { ...request("kita"), months: { from: MONTHS.to, to: MONTHS.from } })).toMatchObject({ id: 1, type: "failed", sourceExport: "monthsOrder" });
    expect(session.apply([])).toEqual(before);
  });

  it("refuses months whose file would give a source more entries than it may hold, and gives as many as it may", () => {
    const year = { type: "range", from: { type: "fixed", month: 1, day: 1 }, to: { type: "fixed", month: 12, day: 31 } };
    const allDays = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
    // A weekly series over New Year, which the iCal import reads back as two entries, one for each calendar year.
    const overNewYear = { match: { type: "range", from: { type: "fixed", month: 12, day: 28 }, to: { type: "fixed", month: 1, day: 3 }, weekdays: allDays }, validFrom: 2027, validUntil: 2027, take: "1" };
    const quarters = (n: number) => Array.from({ length: n }, (_, i) => ({ date: isoFromDay(dayFromIso("2027-01-01") + i), take: "1/4" }));
    const opened = (...entries: object[]) => {
      const session = new Session();
      openPlan(session, planFile({}, { revision: 4, sources: [{ ...kita, entries: [{ match: year, take: "1/2" }, ...entries] }] }), false);
      return session;
    };
    // Every half day from January 2027 to May 2032 is 1,978 events; a source holds at most 2,000 entries.
    const months = { from: { year: 2027, month: 1 }, to: { year: 2032, month: 5 } };
    const ask = (session: Session) => session.sourceIcsEvents("kita", months, DEFAULT_HALVES, "UTC");
    const refused: unknown = expect.objectContaining({ refusal: "tooManyEvents" });
    expect(ask(opened(...quarters(22))).placed).toHaveLength(2000);
    expect(() => ask(opened(...quarters(23)))).toThrow(refused);
    expect(ask(opened(...quarters(20), overNewYear)).placed).toHaveLength(1999);
    expect(() => ask(opened(...quarters(21), overNewYear))).toThrow(refused);
    expect(respond(opened(...quarters(23)), { id: 1, type: "sourceIcsEvents", sourceId: "kita", months, halves: DEFAULT_HALVES, zone: "UTC" })).toMatchObject({ type: "failed", sourceExport: "tooManyEvents" });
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
    expect(session.undo().state).toMatchObject({ canUndo: false, changed: true });
    const written = session.save("copy");
    expect(session.saved(written.token).changed).toBe(false);
    // The written file opens again as it was built.
    expect(openPlan(new Session(), written.text, false).changed).toBe(false);
  });

  it("an unsaved open counts as changed until its first commit", () => {
    const session = new Session();
    expect(openPlan(session, example, true, "changed").changed).toBe(true);
    expect(session.apply([{ day: june(14), take: 480 }]).changed).toBe(true);
    // Back at the opened leave, the plan is still changed: it was never saved.
    expect(session.undo().state).toMatchObject({ canUndo: false, changed: true });
    expect(session.saved(session.save("copy").token).changed).toBe(false);
    expect(session.redo().state.changed).toBe(true);
    expect(session.undo().state.changed).toBe(false);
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
 * The compact text of the plan `planFile()` with 20 templates whose code fills it to `margin` bytes under the file
 * size limit.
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
  const compact = (plan: PlanFile): string => `${JSON.stringify(JSON.parse(writeFile(plan)))}\n`;
  const need = LIMITS.fileBytes - margin - utf8Length(compact(withTemplates(0, 0)));
  const each = Math.floor(need / 20);
  const text = compact(withTemplates(each, need - 19 * each));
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
    expect(session.undo().state.result.totals.planned).toBe(applied.result.totals.planned - 480);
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

describe("edits", () => {
  const SCHOOL = { de: "Schulferien", en: "School holidays" };
  const PROJECT = { de: "Projektphase", en: "Project phase" };
  const PREVIOUS = { de: "Urlaub 2026", en: "Leave 2026" };
  const NONE = { de: "", en: "" };
  /** A holiday source that frees one working day, Wednesday 16 June 2027. */
  const holiday: FileSource = {
    id: "school",
    name: SCHOOL,
    type: "holiday",
    color: { slot: "accent-1" },
    visible: true,
    entries: [{ date: june(16), required: 0 }],
  };
  const opened = () => {
    const session = new Session();
    const state = openPlan(session, example, true);
    return { session, state };
  };

  it("answers each edit kind with the edited meta", () => {
    const { session, state } = opened();
    expect(session.edit({ kind: "settings", allowance: 25 * 480, minUnit: 480 }, NONE).meta).toMatchObject({ allowance: 25 * 480, minUnit: 480 });
    expect(session.edit({ kind: "settings", name: "Neu" }, NONE).meta.name).toEqual({ de: "Neu", en: "Neu" });
    expect(session.edit({ kind: "sourceRename", id: "project", name: "Release" }, PROJECT).meta.sources[0]).toMatchObject({ id: "project", name: "Release" });
    expect(session.edit({ kind: "sourceColor", id: "project", color: { rgb: "#123abc" } }, PROJECT).meta.sources[0]?.color).toEqual({ rgb: "#123abc" });
    expect(session.edit({ kind: "sourceVisible", id: "project", visible: false }, PROJECT).meta.sources[0]?.visible).toBe(false);
    expect(session.edit({ kind: "sourceMove", id: "project", to: 1 }, PROJECT).meta.sources.map((s) => s.id)).toEqual(["previous-year", "project"]);
    const added = session.edit({ kind: "sourceAdd", source: holiday }, SCHOOL);
    expect(added.meta.sources.map((s) => s.id)).toEqual(["previous-year", "project", "school"]);
    // The holiday frees a working day: leave on it costs nothing.
    expect(session.apply([{ day: june(16), take: 480 }]).result.totals.planned).toBe(added.result.totals.planned);
    const replaced = session.edit(
      { kind: "sourceReplace", id: "previous-year", plan: { id: "7005d0ea-dbdf-48e9-a000-d7a22608ca76", name: PREVIOUS, revision: 10 }, entries: [] },
      PREVIOUS,
    );
    expect(replaced.meta.sources.map((s) => s.id)).toEqual(["previous-year", "project", "school"]);
    expect(session.edit({ kind: "sourceRemove", id: "project" }, PROJECT).meta.sources.map((s) => s.id)).toEqual(["previous-year", "school"]);
    expect(state.meta.allowance).toBe(30 * 480);
  });

  it("undoes and redoes across settings, leave and a source add, with the labels", () => {
    const { session, state } = opened();
    const settings = session.edit({ kind: "settings", allowance: 25 * 480 }, NONE);
    expect(settings).toMatchObject({ canUndo: true, canRedo: false, changed: true });
    const leave = session.apply([{ day: june(14), take: 480 }]);
    const added = session.edit({ kind: "sourceAdd", source: holiday }, SCHOOL);
    const undone = [session.undo(), session.undo(), session.undo()];
    expect(undone.map((u) => u.step)).toEqual([{ kind: "sourceAdd", name: SCHOOL }, { kind: "leave" }, { kind: "settings" }]);
    expect(undone.map((u) => u.state.changed)).toEqual([true, true, false]);
    expect(undone[0]?.state.meta.sources).toHaveLength(2);
    expect(undone[0]?.state.result.totals.planned).toBe(leave.result.totals.planned);
    expect(undone[1]?.state.result.totals.planned).toBe(settings.result.totals.planned);
    expect(undone[1]?.state.meta.allowance).toBe(25 * 480);
    expect(undone[2]?.state).toMatchObject({ canUndo: false, canRedo: true, changed: false });
    expect(undone[2]?.state.meta.allowance).toBe(30 * 480);
    expect(undone[2]?.state.result.totals).toEqual(state.result.totals);
    const redone = [session.redo(), session.redo(), session.redo()];
    expect(redone.map((r) => r.step)).toEqual([{ kind: "settings" }, { kind: "leave" }, { kind: "sourceAdd", name: SCHOOL }]);
    expect(redone.map((r) => r.state.changed)).toEqual([true, true, true]);
    expect(redone[2]?.state).toMatchObject({ canUndo: true, canRedo: false, changed: true });
    expect(redone[2]?.state.result.totals).toEqual(added.result.totals);
    expect(redone[2]?.state.meta).toEqual(added.meta);
  });

  it("answers the current step's label when there is nothing to undo or redo", () => {
    const { session } = opened();
    expect(session.undo().step).toEqual({ kind: "opened" });
    session.apply([{ day: june(14), take: 480 }]);
    expect(session.redo().step).toEqual({ kind: "leave" });
  });

  it("is unchanged when the settings return to the saved values", () => {
    const { session } = opened();
    expect(session.edit({ kind: "settings", allowance: 25 * 480 }, NONE).changed).toBe(true);
    expect(session.edit({ kind: "settings", allowance: 30 * 480 }, NONE)).toMatchObject({ changed: false, canUndo: true });
    // A new contract with the same written form is the same.
    expect(session.edit({ kind: "settings", minUnit: 480 }, NONE).changed).toBe(true);
    expect(session.edit({ kind: "settings", minUnit: 240 }, NONE).changed).toBe(false);
    session.undo();
    session.undo();
    expect(session.undo().state.changed).toBe(true);
    expect(session.undo().state).toMatchObject({ changed: false, canUndo: false });
  });

  it("merges two renames of one source into one step, but not a rename of another", () => {
    const { session } = opened();
    session.edit({ kind: "sourceRename", id: "project", name: "Release" }, PROJECT);
    session.edit({ kind: "sourceRename", id: "project", name: "Release 4" }, { de: "Release", en: "Release" });
    session.edit({ kind: "sourceRename", id: "previous-year", name: "2026" }, PREVIOUS);
    const first = session.undo();
    expect(first.step).toEqual({ kind: "sourceRename", name: PREVIOUS });
    expect(first.state.meta.sources.map((s) => s.name)).toEqual(["Release 4", PREVIOUS]);
    const second = session.undo();
    // The merged step keeps the old name from the first rename.
    expect(second.step).toEqual({ kind: "sourceRename", name: PROJECT });
    expect(second.state).toMatchObject({ canUndo: false, changed: false });
    expect(second.state.meta.sources[0]?.name).toEqual(PROJECT);
  });

  it("merges colour edits of one source, but not across an undo", () => {
    const { session } = opened();
    session.edit({ kind: "sourceColor", id: "project", color: { slot: "accent-4" } }, PROJECT);
    session.edit({ kind: "sourceColor", id: "project", color: { slot: "accent-5" } }, PROJECT);
    expect(session.undo().state.canUndo).toBe(false);
    session.redo();
    session.edit({ kind: "sourceColor", id: "project", color: { slot: "accent-6" } }, PROJECT);
    const undone = session.undo();
    expect(undone.state.meta.sources[0]?.color).toEqual({ slot: "accent-5" });
    expect(undone.state.canUndo).toBe(true);
  });

  it("doesn't merge a rename across a save", () => {
    const session = new Session();
    openPlan(session, example, false);
    session.edit({ kind: "sourceRename", id: "project", name: "Release" }, PROJECT);
    expect(session.saved(session.save("same").token).changed).toBe(false);
    const renamed = session.edit({ kind: "sourceRename", id: "project", name: "Release 4" }, { de: "Release", en: "Release" });
    expect(renamed.changed).toBe(true);
    const undone = session.undo();
    expect(undone.step).toEqual({ kind: "sourceRename", name: { de: "Release", en: "Release" } });
    expect(undone.state).toMatchObject({ canUndo: true, changed: false });
    expect(undone.state.meta.sources[0]?.name).toBe("Release");
  });

  it("reuses the computed result for a colour or visibility edit", () => {
    const { session, state } = opened();
    const coloured = session.edit({ kind: "sourceColor", id: "project", color: { slot: "accent-4" } }, PROJECT);
    expect(coloured.result).toBe(state.result);
    const hidden = session.edit({ kind: "sourceVisible", id: "previous-year", visible: false }, PREVIOUS);
    expect(hidden.result).toBe(state.result);
    expect(session.undo().state.result).toBe(state.result);
    expect(session.edit({ kind: "sourceAdd", source: holiday }, SCHOOL).result).not.toBe(state.result);
  });

  it("adds no step for an edit that changes nothing", () => {
    const { session, state } = opened();
    const nothing = [
      session.edit({ kind: "sourceMove", id: "project", to: 0 }, PROJECT),
      session.edit({ kind: "sourceColor", id: "project", color: state.meta.sources[0]!.color }, PROJECT),
      session.edit({ kind: "sourceVisible", id: "project", visible: true }, PROJECT),
      session.edit({ kind: "settings" }, NONE),
      session.edit({ kind: "settings", allowance: state.meta.allowance, minUnit: state.meta.minUnit, range: state.meta.period }, NONE),
    ];
    for (const after of nothing) expect(after).toMatchObject({ canUndo: false, canRedo: false, changed: false });
    expect(session.undo().step).toEqual({ kind: "opened" });
  });

  it("adds no step for a rename to the current name, and drops a merged rename back to the name before it", () => {
    const { session } = opened();
    session.edit({ kind: "sourceRename", id: "project", name: "A" }, PROJECT);
    const same = session.edit({ kind: "sourceRename", id: "project", name: "A" }, { de: "A", en: "A" });
    expect(same).toMatchObject({ canUndo: true, canRedo: false, changed: true });
    session.apply([{ day: june(14), take: 480 }]);
    session.edit({ kind: "sourceRename", id: "project", name: "B" }, { de: "A", en: "A" });
    const back = session.edit({ kind: "sourceRename", id: "project", name: "A" }, { de: "B", en: "B" });
    expect(back).toMatchObject({ canUndo: true, canRedo: false, changed: true });
    expect(back.meta.sources[0]?.name).toBe("A");
    // The renames to B and back are gone: the steps are the opened file, the rename to A and the leave change.
    expect(session.undo().step).toEqual({ kind: "leave" });
    expect(session.undo().step).toEqual({ kind: "sourceRename", name: PROJECT });
    expect(session.undo().state).toMatchObject({ canUndo: false, changed: false });
  });

  it("drops a merged colour edit that returns to the colour before it", () => {
    const { session, state } = opened();
    session.edit({ kind: "sourceColor", id: "project", color: { slot: "accent-4" } }, PROJECT);
    const back = session.edit({ kind: "sourceColor", id: "project", color: state.meta.sources[0]!.color }, PROJECT);
    expect(back).toMatchObject({ canUndo: false, canRedo: false, changed: false });
    expect(back.meta.sources[0]?.color).toEqual(state.meta.sources[0]?.color);
    // The next colour edit is a step of its own.
    session.edit({ kind: "sourceColor", id: "project", color: { slot: "accent-5" } }, PROJECT);
    expect(session.undo().state).toMatchObject({ canUndo: false, changed: false });
  });

  it("leaves the plan as it was when an edit is refused", () => {
    const { session } = opened();
    const before = session.apply([{ day: june(14), take: 480 }]);
    expect(() => session.edit({ kind: "sourceRename", id: "nope", name: "X" }, NONE)).toThrow(EditError);
    expect(() => session.edit({ kind: "settings", allowance: -1 }, NONE)).toThrow(EditError);
    const after = session.apply([]);
    expect(after).toMatchObject({ canUndo: true, canRedo: false, changed: true });
    expect(after.result).toBe(before.result);
    expect(after.meta).toBe(before.meta);
    expect(session.undo().step).toEqual({ kind: "leave" });
  });

  it("builds the input again only when the terms or the sources change", () => {
    const { session } = opened();
    const start = inputBuilds.count;
    session.apply([{ day: june(14), take: 480 }]);
    session.undo();
    session.redo();
    expect(inputBuilds.count).toBe(start);
    session.edit({ kind: "settings", allowance: 25 * 480 }, NONE);
    expect(inputBuilds.count).toBe(start + 1);
    session.apply([{ day: june(15), take: 480 }]);
    expect(inputBuilds.count).toBe(start + 1);
    session.undo();
    expect(inputBuilds.count).toBe(start + 1);
    session.undo();
    expect(inputBuilds.count).toBe(start + 2);
  });

  it("save after a settings edit writes it, and the save is the new baseline", () => {
    const session = new Session();
    openPlan(session, planFile({}, { revision: 4 }), false);
    session.edit({ kind: "settings", allowance: 25 * 480 }, NONE);
    const written = session.save("same");
    expect((JSON.parse(written.text) as { plan: { allowance: string } }).plan.allowance).toBe("25");
    expect(written.revision).toBe(5);
    expect(session.saved(written.token)).toMatchObject({ changed: false, revision: 5 });
    expect(session.undo().state.changed).toBe(true);
    expect(session.redo().state.changed).toBe(false);
    session.edit({ kind: "settings", allowance: 20 * 480 }, NONE);
    const again = session.save("same");
    expect(again.revision).toBe(6);
    expect(planOf(again.text)).toMatchObject({ id: "test-plan", revision: 6, plan: { allowance: 20 * 480 } });
  });

  it("next builds from the edited plan without a save", () => {
    const { session } = opened();
    const week = { mon: 240, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 };
    session.edit({ kind: "settings", week, allowance: 25 * 480 }, NONE);
    session.edit({ kind: "sourceAdd", source: holiday }, SCHOOL);
    session.apply([{ day: june(14), take: 480 }]);
    const file = planOf(session.next({ ...NEXT, allowance: session.apply([]).meta.allowance }, true).text);
    expect(file.plan.allowance).toBe(25 * 480);
    expect(file.contract.week).toEqual([{ from: dayFromYmd(2027, 1, 1), required: week }]);
    expect(file.sources.map((s) => s.id)).toEqual(["project", "previous-year", "school", "previous-plan"]);
    const included = file.sources.at(-1);
    if (included?.type !== "otherPlan") throw new Error("No source of leave from another plan");
    expect(included.plan.id).toBe(planOf(example).id);
    expect(included.entries.some((entry) => "date" in entry && entry.date === june(14))).toBe(true);
  });

  it("keeps at most 200 undo steps with mixed steps", () => {
    const { session } = opened();
    for (let i = 0; i < 201; i++) {
      if (i % 2 === 0) session.apply([{ day: june(14), take: i % 4 === 0 ? 480 : 0 }]);
      else session.edit({ kind: "settings", allowance: (20 + (i % 3)) * 480 }, NONE);
    }
    let undone = 0;
    while (session.undo().state.canUndo) undone++;
    expect(undone + 1).toBe(200);
    // The oldest step, the opened file, is gone: the floor is the first step kept, a leave change of 14 June.
    const floor = session.undo();
    expect(floor.step).toEqual({ kind: "leave" });
    expect(floor.state).toMatchObject({ canUndo: false, changed: true });
  });

  it("respond answers undo and redo with the state and the step's label", () => {
    const { session } = opened();
    session.edit({ kind: "settings", allowance: 25 * 480 }, NONE);
    expect(respond(session, { id: 1, type: "undo" })).toMatchObject({
      id: 1,
      type: "state",
      state: { canUndo: false, meta: { allowance: 30 * 480 } },
      step: { kind: "settings" },
    });
    expect(respond(session, { id: 2, type: "redo" })).toMatchObject({
      id: 2,
      type: "state",
      state: { canRedo: false, meta: { allowance: 25 * 480 } },
      step: { kind: "settings" },
    });
    // The other state answers carry no label.
    expect(respond(session, { id: 3, type: "apply", changes: [] })).not.toHaveProperty("step");
  });

  it("respond answers an edit with the state, and a refused edit with failed and its reason", () => {
    const { session } = opened();
    expect(respond(session, { id: 1, type: "edit", edit: { kind: "sourceRename", id: "project", name: "Release" }, names: PROJECT })).toMatchObject({
      id: 1,
      type: "state",
      state: { canUndo: true, meta: { sources: [{ id: "project", name: "Release" }, { id: "previous-year" }] } },
    });
    const refused = respond(session, { id: 2, type: "edit", edit: { kind: "sourceRemove", id: "nowhere" }, names: NONE });
    expect(refused).toMatchObject({ id: 2, type: "failed", edit: "unknownSource" });
    expect(refused).not.toHaveProperty("reason");
    // The refused edit left the plan as it was: one undo goes back to the opened file.
    expect(session.undo().step).toEqual({ kind: "sourceRename", name: PROJECT });
    expect(session.undo().state.canUndo).toBe(false);
  });
});

describe("terms", () => {
  it("the example's meta carries its region and its week as stored", () => {
    expect(openPlan(new Session(), example, true).meta.terms).toEqual({
      country: "DE",
      state: "BY",
      options: { assumption: true, augsburg: false },
      week: [{ from: dayFromYmd(2026, 1, 1), required: { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 } }],
    });
  });

  it("a plan from a rule set with two week entries carries both", () => {
    const twoWeeks = ruleSetText.replace(
      '"week": [',
      '"week": [{ "from": "2025-01-01", "required": { "mon": "1", "tue": "1", "wed": "1", "thu": "1", "fri": "1/2", "sat": "0", "sun": "0" } }, ',
    );
    expect(twoWeeks).not.toBe(ruleSetText);
    const session = new Session();
    expect(session.open(twoWeeks, false).kind).toBe("ruleSet");
    const opened = session.plan(PERSONAL);
    if (opened.kind !== "plan") throw new Error("Not opened as a plan");
    const full = { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 };
    // The built plan stores only the local rules set to true.
    expect(opened.state.meta.terms).toEqual({
      country: "DE",
      state: "BY",
      options: { assumption: true },
      week: [
        { from: dayFromYmd(2025, 1, 1), required: { ...full, fri: 240 } },
        { from: dayFromYmd(2026, 1, 1), required: full },
      ],
    });
    expect(clone(opened.state.meta)).toEqual(opened.state.meta);
  });

  it("an open plan's session answers setupData as New's does", () => {
    const session = new Session();
    openPlan(session, example, true);
    expect(session.setupData()).toEqual(new Session().setupData());
    expect(respond(session, { id: 1, type: "setupData" })).toEqual({ id: 1, type: "setupData", data: new Session().setupData() });
  });
});

describe("settingsCheck", () => {
  const opened = () => {
    const session = new Session();
    const state = openPlan(session, example, true);
    return { session, state };
  };
  const firstHalf = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 6 } };

  it("counts the leave days a shorter period leaves outside, as the counting reports them", () => {
    const { session } = opened();
    const days = planOf(example).plan.days;
    const expected = days.filter((d) => d.day > dayFromYmd(2027, 6, 30)).length;
    expect(expected).toBeGreaterThan(0);
    expect(expected).toBeLessThan(days.length);
    expect(session.settingsCheck({ kind: "settings", range: firstHalf })).toEqual({ outside: expected, offUnit: [], offUnitCount: 0, freeDays: 0 });
    // The same days the counting reports once the edit is made.
    const edited = session.edit({ kind: "settings", range: firstHalf }, { de: "", en: "" });
    expect(edited.result.problems.filter((p) => p.code === "leaveOutsidePeriod")).toHaveLength(expected);
  });

  it("counts only the leave days the changed period moves out, not those already outside", () => {
    const { session } = opened();
    // The example's August leave lies outside January to June once this edit is made.
    session.edit({ kind: "settings", range: firstHalf }, { de: "", en: "" });
    const days = planOf(example).plan.days;
    const april = dayFromYmd(2027, 4, 1);
    const june30 = dayFromYmd(2027, 6, 30);
    const movedOut = days.filter((d) => d.day >= april && d.day <= june30).length;
    expect(movedOut).toBeGreaterThan(0);
    const firstQuarter = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 3 } };
    expect(session.settingsCheck({ kind: "settings", range: firstQuarter })).toEqual({ outside: movedOut, offUnit: [], offUnitCount: 0, freeDays: 0 });
    // A longer period that still leaves August out moves nothing out.
    const toJuly = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 7 } };
    expect(session.settingsCheck({ kind: "settings", range: toJuly })).toEqual({ outside: 0, offUnit: [], offUnitCount: 0, freeDays: 0 });
  });

  it("lists the first four leave days a coarser unit doesn't fit, and counts them all", () => {
    const { session } = opened();
    const halves = [june(14), june(15), june(16), june(17), june(18)].map((day) => ({ day, take: 240 }));
    // Given in reverse, so the answer's order comes from the session.
    session.apply(halves.toReversed());
    expect(session.settingsCheck({ kind: "settings", minUnit: 480 })).toEqual({
      outside: 0,
      offUnit: [june(14), june(15), june(16), june(17)],
      offUnitCount: 5,
      freeDays: 0,
    });
    expect(session.settingsCheck({ kind: "settings", minUnit: 240 })).toEqual({ outside: 0, offUnit: [], offUnitCount: 0, freeDays: 0 });
  });

  it("counts the leave days a free Friday turns into problems", () => {
    const { session, state } = opened();
    const before = new Set(state.result.problems.map((p) => p.day));
    const fridays = planOf(example).plan.days.filter((d) => weekdayOf(d.day) === "fri" && !before.has(d.day)).length;
    expect(fridays).toBeGreaterThan(0);
    const full = { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 };
    expect(session.settingsCheck({ kind: "settings", week: { ...full, fri: 0 } })).toEqual({ outside: 0, offUnit: [], offUnitCount: 0, freeDays: fridays });
    // The same days the counting reports once the edit is made.
    const edited = session.edit({ kind: "settings", week: { ...full, fri: 0 } }, { de: "", en: "" });
    const now = edited.result.problems.filter((p) => (p.code === "leaveWithoutRequiredWork" || p.code === "leaveOnFreeTime") && !before.has(p.day));
    expect(now).toHaveLength(fridays);
  });

  it("counts the leave days a state's holiday turns into problems", () => {
    const { session } = opened();
    // Buß- und Bettag, a holiday in Saxony only, on a Wednesday.
    session.apply([{ day: dayFromYmd(2027, 11, 17), take: 480 }]);
    expect(session.settingsCheck({ kind: "settings", state: "SN", options: {} })).toMatchObject({ freeDays: 1 });
    expect(session.settingsCheck({ kind: "settings", state: "BY", options: { assumption: true } })).toMatchObject({ freeDays: 0 });
  });

  it("answers zeros for an edit without a period, a unit, a week, a state or local rules", () => {
    const { session } = opened();
    session.apply([{ day: june(14), take: 240 }]);
    expect(session.settingsCheck({ kind: "settings", allowance: 20 * 480, name: "Neu" })).toEqual({ outside: 0, offUnit: [], offUnitCount: 0, freeDays: 0 });
  });

  it("changes neither the plan nor its history", () => {
    const { session, state } = opened();
    session.settingsCheck({ kind: "settings", range: firstHalf, minUnit: 480 });
    const after = session.apply([]);
    expect(after).toMatchObject({ canUndo: false, canRedo: false, changed: false });
    expect(after.meta).toBe(state.meta);
    expect(after.result).toBe(state.result);
  });

  it("respond answers settingsCheck, and a refused edit with failed and its reason", () => {
    const { session } = opened();
    expect(respond(session, { id: 1, type: "settingsCheck", edit: { kind: "settings", range: firstHalf } })).toMatchObject({
      id: 1,
      type: "settingsCheck",
      offUnit: [],
      offUnitCount: 0,
    });
    const refused = respond(session, { id: 2, type: "settingsCheck", edit: { kind: "settings", minUnit: 7 } });
    expect(refused).toMatchObject({ id: 2, type: "failed", edit: "minUnit" });
    expect(refused).not.toHaveProperty("reason");
    expect(session.apply([]).canUndo).toBe(false);
  });
});

describe("iCal", () => {
  const kmk = readFileSync("tests/import/ical/fixtures/kmk.ics", "utf8");
  const READ = { zone: "Europe/Berlin", halves: DEFAULT_HALVES } as const;
  const FERIEN = { de: "Ferien Bayern", en: "Bavarian school holidays" };
  const SETUP_HOLIDAY = { type: "holiday", name: "Ferien Bayern", color: { slot: "accent-2" } } as const;
  const d = (y: number, m: number, day: number): number => dayFromYmd(y, m, day);
  const opened = () => {
    const session = new Session();
    const state = openPlan(session, example, true);
    return { session, state };
  };
  const calendar = (...lines: string[]): string => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//restlos//tests//EN", ...lines, "END:VCALENDAR", ""].join("\r\n");
  let uid = 0;
  const event = (...lines: string[]): string[] => ["BEGIN:VEVENT", `UID:session-${String(++uid)}`, "DTSTAMP:20261120T000000Z", ...lines, "END:VEVENT"];

  it("reads a file with the plan period, then reads the kept text again with another window", () => {
    const { session } = opened();
    const read = session.icsRead({ text: kmk, ...READ });
    expect(read).toMatchObject({ ok: true, calendarName: "Ferien Bayern 2026/2027", skipped: [] });
    if (!read.ok) throw new Error("refused");
    expect(read.groups.map((group) => group.name)).toEqual([
      "Herbstferien Bayern",
      "Buß- und Bettag Bayern",
      "Weihnachtsferien Bayern",
      "Frühjahrsferien Bayern",
      "Osterferien Bayern",
      "Pfingstferien Bayern",
      "Sommerferien Bayern",
    ]);
    // The page's view of a group: no spans or repeats.
    expect(read.groups[0]).toEqual({
      name: "Herbstferien Bayern",
      count: 1,
      first: d(2026, 11, 2),
      last: d(2026, 11, 6),
      timed: false,
      expanded: false,
      suggested: "full",
      repeats: false,
    });
    const again = session.icsRead({ ...READ, from: { year: 2027, month: 1 } });
    if (!again.ok) throw new Error("refused");
    expect(again.groups.map((group) => group.name)).toEqual([
      "Weihnachtsferien Bayern",
      "Frühjahrsferien Bayern",
      "Osterferien Bayern",
      "Pfingstferien Bayern",
      "Sommerferien Bayern",
    ]);
    expect(again.skipped).toEqual([
      { reason: "outsideWindow", name: "Buß- und Bettag Bayern", count: 1 },
      { reason: "outsideWindow", name: "Herbstferien Bayern", count: 1 },
    ]);
  });

  it("answers a refusal, and a read without a kept text with failed", () => {
    const { session } = opened();
    expect(respond(session, { id: 1, type: "icsRead", ...READ })).toMatchObject({ id: 1, type: "failed" });
    const refused = respond(session, { id: 2, type: "icsRead", text: "not a calendar", ...READ });
    expect(refused).toEqual({ id: 2, type: "icsRefused", refusal: "notIcs" });
    // The refused text is not kept: a read without text has nothing to read, and nothing can be added.
    expect(respond(session, { id: 3, type: "icsRead", ...READ })).toMatchObject({ id: 3, type: "failed" });
    expect(respond(session, { id: 4, type: "icsAdd", choices: [{ name: "x", extent: "full" }], setup: SETUP_HOLIDAY, names: FERIEN })).toMatchObject({
      id: 4,
      type: "failed",
    });
    const read = respond(session, { id: 5, type: "icsRead", text: kmk, ...READ });
    expect(read).toMatchObject({ id: 5, type: "icsRead", calendarName: "Ferien Bayern 2026/2027", skipped: [] });
    expect(clone(read)).toEqual(read);
  });

  it("drops a good read when a first read with text is refused", () => {
    const { session } = opened();
    session.icsRead({ text: kmk, ...READ });
    expect(session.icsRead({ text: "not a calendar", ...READ })).toEqual({ ok: false, refusal: "notIcs" });
    expect(respond(session, { id: 1, type: "icsRead", ...READ })).toMatchObject({ id: 1, type: "failed" });
    expect(respond(session, { id: 2, type: "icsAdd", choices: [{ name: "Sommerferien Bayern", extent: "full" }], setup: SETUP_HOLIDAY, names: FERIEN })).toMatchObject({
      id: 2,
      type: "failed",
    });
  });

  it("keeps the last good read and its text when a re-read without text is refused", { timeout: 30_000 }, () => {
    const { session } = opened();
    // A daily series of more days than a source may hold: a month of it reads, the whole of it is refused.
    const text = calendar(...event("SUMMARY:Täglich", "DTSTART;VALUE=DATE:20000101", `RRULE:FREQ=DAILY;COUNT=${String(LIMITS.sourceDays + 1)}`));
    const march = { year: 2027, month: 3 } as const;
    const first = session.icsRead({ text, ...READ, from: march, to: march });
    if (!first.ok) throw new Error(first.refusal);
    expect(first.groups.map(({ name, first, last }) => [name, first, last])).toEqual([["Täglich", d(2027, 3, 1), d(2027, 3, 31)]]);
    const wide = respond(session, { id: 1, type: "icsRead", ...READ, from: { year: 1583, month: 1 }, to: { year: 9999, month: 12 } });
    expect(wide).toEqual({ id: 1, type: "icsRefused", refusal: "tooManyEvents" });
    // The add builds from the last good read, of March.
    const added = session.icsAdd([{ name: "Täglich", extent: "full" }], { type: "info", name: "Täglich", color: { slot: "accent-3" } }, FERIEN);
    expect(added.meta.sources.at(-1)).toMatchObject({ id: "täglich", type: "info" });
    // The kept text is the good read's: a re-read of it with the plan's window reads again.
    const again = session.icsRead({ ...READ });
    if (!again.ok) throw new Error(again.refusal);
    expect(again.groups.map(({ name, first, last }) => [name, first, last])).toEqual([["Täglich", d(2026, 11, 2), d(2028, 2, 29)]]);
  });

  it("reads before a plan is open as failed", () => {
    expect(respond(new Session(), { id: 1, type: "icsRead", text: kmk, ...READ })).toMatchObject({ id: 1, type: "failed" });
  });

  it("gives a group the times of its first timed event that suggests nothing, spans before repeats", () => {
    const { session } = opened();
    const text = calendar(
      ...event("SUMMARY:Termin", "DTSTART:20270312T090000", "DTEND:20270312T110000"),
      ...event("SUMMARY:Termin", "DTSTART:20270320T110000", "DTEND:20270320T130000"),
      ...event("SUMMARY:Termin", "DTSTART:20270310T100000", "DTEND:20270310T140000"),
      ...event("SUMMARY:Termin", "DTSTART:20270305T150000", "DTEND:20270305T160000"),
      ...event("SUMMARY:Kurs", "DTSTART:20270302T103000", "DTEND:20270302T130000", "RRULE:FREQ=WEEKLY;UNTIL=20270330T235959"),
      ...event("SUMMARY:Morgens", "DTSTART:20270301T080000", "DTEND:20270301T110000"),
      ...event("SUMMARY:Ganztags", "DTSTART;VALUE=DATE:20270301"),
      ...event("SUMMARY:Punkt", "DTSTART:20270315T100000", "DTEND:20270315T100000"),
    );
    const raw = readIcs(text, { ...READ, range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } } });
    if (!raw.ok) throw new Error("refused");
    // The course is a simple repeat, so its times come from the repeat.
    expect(raw.groups.find((group) => group.name === "Kurs")?.repeats).toHaveLength(1);
    const read = session.icsRead({ text, ...READ });
    if (!read.ok) throw new Error("refused");
    const view = (name: string) => read.groups.find((group) => group.name === name);
    expect(view("Termin")).toMatchObject({ timed: true, offHalf: { from: 600, to: 840 } });
    expect(view("Termin")).not.toHaveProperty("suggested");
    expect(view("Kurs")).toMatchObject({ timed: true, offHalf: { from: 630, to: 780 } });
    expect(view("Morgens")).toMatchObject({ timed: true, suggested: "start" });
    expect(view("Morgens")).not.toHaveProperty("offHalf");
    expect(view("Ganztags")).not.toHaveProperty("offHalf");
    // `times`: the first timed event's, whatever it suggests; `repeats`: a simple or an expanded repeat.
    expect(view("Termin")).toMatchObject({ times: { from: 900, to: 960 }, repeats: false });
    expect(view("Kurs")).toMatchObject({ times: { from: 630, to: 780 }, repeats: true });
    expect(view("Morgens")).toMatchObject({ times: { from: 480, to: 660 }, repeats: false });
    expect(view("Ganztags")).toMatchObject({ repeats: false });
    expect(view("Ganztags")).not.toHaveProperty("times");
    // A timed event of no length has no times.
    expect(view("Punkt")).toMatchObject({ timed: true, repeats: false });
    expect(view("Punkt")).not.toHaveProperty("times");
  });

  it("gives the Outlook fixture's groups their times and no repeats", () => {
    const { session } = opened();
    const read = session.icsRead({ text: readFileSync("tests/import/ical/fixtures/outlook.ics", "utf8"), ...READ });
    if (!read.ok) throw new Error(read.refusal);
    expect(read.groups).toEqual([
      { name: "Teamtag", count: 2, first: d(2027, 7, 5), last: d(2027, 11, 8), timed: true, expanded: false, suggested: "full", times: { from: 480, to: 990 }, repeats: false },
      { name: "Betriebsferien", count: 1, first: d(2027, 12, 24), last: d(2027, 12, 26), timed: false, expanded: false, suggested: "full", repeats: false },
    ]);
  });

  it("gives an expanded repeat repeats", () => {
    const { session } = opened();
    // 23:30 UTC is 00:30 the next day in Berlin, so the days are not those of the rule: expanded.
    const read = session.icsRead({ text: calendar(...event("SUMMARY:Nachts", "DTSTART:20270301T233000Z", "DTEND:20270302T000000Z", "RRULE:FREQ=WEEKLY;COUNT=2")), ...READ });
    if (!read.ok) throw new Error(read.refusal);
    expect(read.groups[0]).toMatchObject({ expanded: true, repeats: true, times: { from: 30, to: 60 } });
  });

  it("adds the chosen groups as one source in one undo step, and undo removes it", () => {
    const { session, state } = opened();
    session.icsRead({ text: kmk, ...READ });
    const choices = [
      { name: "Pfingstferien Bayern", extent: "full" },
      { name: "Buß- und Bettag Bayern", extent: "start" },
    ] as const;
    const added = session.icsAdd(choices, SETUP_HOLIDAY, FERIEN);
    expect(added.meta.sources.map((s) => s.id)).toEqual(["project", "previous-year", "ferien-bayern"]);
    expect(added.meta.sources[2]).toEqual({ id: "ferien-bayern", name: "Ferien Bayern", type: "holiday", color: { slot: "accent-2" }, visible: true });
    expect(added).toMatchObject({ canUndo: true, canRedo: false, changed: true });
    // The holidays free working days: the plan's leave on Friday 28 May, a day of the Whitsun holidays, costs nothing.
    const may28 = d(2027, 5, 28);
    const costOn = (result: typeof state.result) => result.days.find((day) => day.day === may28)?.evaluation.cost;
    expect(costOn(state.result)).toBe(480);
    expect(costOn(added.result)).toBe(0);
    expect(added.result.totals.planned).toBe(state.result.totals.planned - 480);
    const undone = session.undo();
    expect(undone.step).toEqual({ kind: "sourceAdd", name: FERIEN });
    expect(undone.state.meta.sources.map((s) => s.id)).toEqual(["project", "previous-year"]);
    expect(undone.state).toMatchObject({ canUndo: false, canRedo: true });
    // The kept read serves another add; a taken id gets a free one.
    session.redo();
    const twice = respond(session, { id: 1, type: "icsAdd", choices: [{ name: "Sommerferien Bayern", extent: "full" }], setup: SETUP_HOLIDAY, names: FERIEN });
    expect(twice).toMatchObject({ id: 1, type: "state" });
    if (twice.type !== "state") throw new Error(twice.type);
    expect(twice.state.meta.sources.map((s) => s.id)).toEqual(["project", "previous-year", "ferien-bayern", "ferien-bayern-2"]);
  });

  it("adds to the current step after an undo and after a save", () => {
    const { session } = opened();
    session.icsRead({ text: kmk, ...READ });
    session.edit({ kind: "settings", allowance: 25 * 480 }, { de: "", en: "" });
    session.undo();
    const choice = [{ name: "Pfingstferien Bayern", extent: "full" }] as const;
    const afterUndo = session.icsAdd(choice, SETUP_HOLIDAY, FERIEN);
    // The add replaces the undone settings edit: the allowance stays, nothing can be redone.
    expect(afterUndo).toMatchObject({ canUndo: true, canRedo: false, meta: { allowance: 30 * 480 } });
    expect(afterUndo.meta.sources.map((s) => s.id)).toEqual(["project", "previous-year", "ferien-bayern"]);
    expect(session.undo().state.meta.sources.map((s) => s.id)).toEqual(["project", "previous-year"]);
    expect(session.redo().step).toEqual({ kind: "sourceAdd", name: FERIEN });

    session.saved(session.save("same").token);
    expect(session.apply([]).changed).toBe(false);
    const afterSave = session.icsAdd([{ name: "Sommerferien Bayern", extent: "full" }], SETUP_HOLIDAY, FERIEN);
    expect(afterSave).toMatchObject({ changed: true, canRedo: false });
    expect(afterSave.meta.sources.map((s) => s.id)).toEqual(["project", "previous-year", "ferien-bayern", "ferien-bayern-2"]);
    const undone = session.undo();
    expect(undone.step).toEqual({ kind: "sourceAdd", name: FERIEN });
    expect(undone.state).toMatchObject({ changed: false });
    expect(undone.state.meta.sources.map((s) => s.id)).toEqual(["project", "previous-year", "ferien-bayern"]);
  });

  it("derives the id from the name and builds from the last read", () => {
    const { session } = opened();
    session.icsRead({ text: kmk, ...READ });
    session.icsRead({ ...READ, from: { year: 2027, month: 1 } });
    const choice = [{ name: "Weihnachtsferien Bayern", extent: "full" }] as const;
    const added = session.icsAdd(choice, { type: "info", name: "  Schul-Ferien (BY) 2027!  ", color: { slot: "accent-3" } }, FERIEN);
    expect(added.meta.sources.at(-1)).toMatchObject({ id: "schul-ferien-by-2027", type: "info" });
    // A group left out of the last read can't be chosen.
    const gone = respond(session, { id: 1, type: "icsAdd", choices: [{ name: "Herbstferien Bayern", extent: "full" }], setup: SETUP_HOLIDAY, names: FERIEN });
    expect(gone).toMatchObject({ id: 1, type: "failed" });
    expect(gone).not.toHaveProperty("edit");
    const symbols = session.icsAdd(choice, { type: "info", name: "!!!", color: { slot: "accent-3" } }, FERIEN);
    expect(symbols.meta.sources.at(-1)?.id).toBe("calendar");
  });

  it("answers a refused add with failed and its reason, and the plan stays as it was", () => {
    const { session, state } = opened();
    session.icsRead({ text: kmk, ...READ });
    const refused = respond(session, {
      id: 1,
      type: "icsAdd",
      choices: [{ name: "Sommerferien Bayern", extent: "full" }],
      setup: { ...SETUP_HOLIDAY, name: "" },
      names: FERIEN,
    });
    expect(refused).toMatchObject({ id: 1, type: "failed", edit: "name" });
    const after = session.apply([]);
    expect(after).toMatchObject({ canUndo: false, changed: state.changed });
    expect(after.meta).toBe(state.meta);
  });

  it("drops the kept read on an open and a create", () => {
    const { session } = opened();
    session.icsRead({ text: kmk, ...READ });
    openPlan(session, example, true);
    expect(respond(session, { id: 1, type: "icsRead", ...READ })).toMatchObject({ id: 1, type: "failed" });
    expect(respond(session, { id: 2, type: "icsAdd", choices: [{ name: "Sommerferien Bayern", extent: "full" }], setup: SETUP_HOLIDAY, names: FERIEN })).toMatchObject({
      id: 2,
      type: "failed",
    });
    session.icsRead({ text: kmk, ...READ });
    session.create(SETUP);
    expect(respond(session, { id: 3, type: "icsRead", ...READ })).toMatchObject({ id: 3, type: "failed" });
  });
});

describe("leave from another plan", () => {
  const muster2027 = readFileSync("examples/plans/muster-ag-2027.urlaub.json", "utf8");
  const MUSTER_ID = "dacb09ce-a1c4-427c-8633-95857a146af5";
  const MUSTER_NAME = { de: "Muster AG (Testbeispiel)", en: "Muster AG (test example)" };
  const LEAVE_2027 = { de: "Urlaub 2027", en: "Leave 2027" };
  const SETUP_OTHER = { name: "Urlaub 2027", color: { slot: "accent-4" } } as const;
  const opened = () => {
    const session = new Session();
    const state = openPlan(session, example, true);
    return { session, state };
  };

  it("reads another plan: its reference, the notices and the days it charged in the plan period", () => {
    const { session } = opened();
    const read = respond(session, { id: 1, type: "otherPlanRead", text: muster2027, unnamed: "Urlaub" });
    // What 2027 charged in the example's period, January to December 2027: 4 Jan, 7 May, 2–13 Aug (10), 24 Dec (two
    // spans) and 27–31 Dec (5); not 3, 4, 5 and 7 Jan 2028, which lie only in the computation window.
    expect(read).toEqual({ id: 1, type: "otherPlanRead", plan: { id: MUSTER_ID, name: MUSTER_NAME, revision: 1 }, period: { from: { year: 2027, month: 1 }, to: { year: 2028, month: 1 } }, notices: [], days: 18 });
    expect(clone(read)).toEqual(read);
  });

  /** The calendar file the app exports of 2027, written as the page writes it. */
  const muster2027Ics = (name = "Urlaub 2027–2028"): string => {
    const session = new Session();
    openPlan(session, muster2027, false);
    const { plan, placed, zone } = session.icsEvents({ timed: false, stretches: true, holidays: true }, DEFAULT_HALVES, "Europe/Berlin");
    return writeIcs({ plan, name, stamp: "20261126T000000Z", zone, events: placed.map((event, i) => ({ placed: event, title: "Urlaub", uid: `uid-${String(i)}` })) });
  };

  it("reads a calendar file of restlos as its plan file, with the events changed in a calendar counted", () => {
    const { session } = opened();
    const ics = muster2027Ics();
    const read = respond(session, { id: 1, type: "otherPlanRead", text: ics, unnamed: "Urlaub" });
    expect(read).toEqual({ id: 1, type: "otherPlanRead", plan: { id: MUSTER_ID, name: "Urlaub 2027–2028", revision: 1 }, period: { from: { year: 2027, month: 1 }, to: { year: 2028, month: 1 } }, notices: [], days: 18 });
    // The kept read is the plan file's leave.
    const entriesOf = (text: string): unknown => {
      const reading = opened().session;
      reading.otherPlanRead(text, "Urlaub");
      reading.otherPlanAdd(SETUP_OTHER, LEAVE_2027);
      const { sources } = JSON.parse(reading.snapshot().text) as { sources: { type: string; entries: unknown[] }[] };
      return sources.find(({ type }) => type === "otherPlan")?.entries;
    };
    expect(entriesOf(ics)).toEqual(entriesOf(muster2027));
    expect(entriesOf(ics)).not.toEqual([]);
    // One event moved in a calendar: it isn't taken, and the answer counts it.
    const moved = ics.replace("DTSTART;VALUE=DATE:20270104", "DTSTART;VALUE=DATE:20270111").replace("DTEND;VALUE=DATE:20270105", "DTEND;VALUE=DATE:20270112");
    expect(moved).not.toBe(ics);
    expect(session.otherPlanRead(moved, "Urlaub")).toMatchObject({ ok: true, days: 17, changed: 1 });
    // Without a calendar name, the plan's name is the one the page gives.
    expect(session.otherPlanRead(ics.replace(/X-WR-CALNAME:[^\r]*\r\n/, ""), "Leave")).toMatchObject({ ok: true, plan: { name: "Leave" } });
  });

  it("refuses another calendar, a broken one and a calendar file of restlos that lost its plan", () => {
    const { session } = opened();
    const other = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:x\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART;VALUE=DATE:20270301\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
    expect(respond(session, { id: 1, type: "otherPlanRead", text: other, unnamed: "Urlaub" })).toEqual({ id: 1, type: "otherPlanRefused", refusal: { code: "notOwnIcs" } });
    expect(session.otherPlanRead(" ﻿begin:vcalendar\r\nbroken", "Urlaub")).toEqual({ ok: false, refusal: { code: "unreadableIcs" } });
    expect(session.otherPlanRead("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:2028\r\nSUMMARY:Urlaub\r\n", "Urlaub")).toEqual({ ok: false, refusal: { code: "unreadableIcs" } });
    expect(session.otherPlanRead(muster2027Ics().replace(/X-RESTLOS-REVISION:[^\r]*\r\n/, ""), "Urlaub")).toEqual({ ok: false, refusal: { code: "brokenOwnIcs" } });
    // A refused read keeps nothing to add.
    expect(respond(session, { id: 2, type: "otherPlanAdd", setup: SETUP_OTHER, names: LEAVE_2027 })).toMatchObject({ id: 2, type: "failed" });
  });

  it("tells a calendar file of restlos on the iCal import", () => {
    const { session } = opened();
    const read = respond(session, { id: 1, type: "icsRead", text: muster2027Ics(), zone: "Europe/Berlin", halves: DEFAULT_HALVES });
    expect(read).toMatchObject({ id: 1, type: "icsRead", own: true, calendarName: "Urlaub 2027–2028" });
    expect(session.icsRead({ text: muster2027Ics(), zone: "Europe/Berlin", halves: DEFAULT_HALVES })).toMatchObject({ ok: true, own: true });
  });

  it("counts only the days inside the plan period", () => {
    const session = new Session();
    // A plan for January 2028 alone: 3, 4, 5 and 7 Jan 2028; not December 2027, which its window holds.
    openPlan(session, writeFile(newPlanFile({ ...SETUP, range: { from: { year: 2028, month: 1 }, to: { year: 2028, month: 1 } } }, "january")), false);
    expect(session.otherPlanRead(muster2027, "Urlaub")).toMatchObject({ ok: true, days: 4 });
  });

  it("counts no day of a previous plan whose leave lies only in the computation window", () => {
    const session = new Session();
    // February to December 2028: the window starts on 3 December 2027 and holds 24 Dec, 27–31 Dec and 3–7 Jan; the
    // period holds none of them.
    openPlan(session, writeFile(newPlanFile({ ...SETUP, range: { from: { year: 2028, month: 2 }, to: { year: 2028, month: 12 } } }, "later")), false);
    expect(session.otherPlanRead(muster2027, "Urlaub")).toMatchObject({ ok: true, days: 0 });
  });

  it("refuses the plan itself, a rule set and a broken file", () => {
    const { session } = opened();
    expect(respond(session, { id: 1, type: "otherPlanRead", text: example, unnamed: "Urlaub" })).toEqual({ id: 1, type: "otherPlanRefused", refusal: { code: "selfImport" } });
    expect(respond(session, { id: 2, type: "otherPlanRead", text: "{", unnamed: "Urlaub" })).toMatchObject({ id: 2, type: "otherPlanRefused", refusal: { code: "notJson" } });
    // A refused read keeps nothing to add.
    expect(respond(session, { id: 3, type: "otherPlanAdd", setup: SETUP_OTHER, names: LEAVE_2027 })).toMatchObject({ id: 3, type: "failed" });
  });

  it("reads before a plan is open as failed", () => {
    expect(respond(new Session(), { id: 1, type: "otherPlanRead", text: muster2027, unnamed: "Urlaub" })).toMatchObject({ id: 1, type: "failed" });
  });

  it("adds the kept read as one source in one undo step", () => {
    const { session } = opened();
    session.otherPlanRead(muster2027, "Urlaub");
    const added = respond(session, { id: 1, type: "otherPlanAdd", setup: SETUP_OTHER, names: LEAVE_2027 });
    if (added.type !== "state") throw new Error(added.type);
    expect(added.state.meta.sources.map((s) => s.id)).toEqual(["project", "previous-year", "urlaub-2027"]);
    expect(added.state.meta.sources[2]).toEqual({ id: "urlaub-2027", name: "Urlaub 2027", type: "otherPlan", color: { slot: "accent-4" }, visible: true });
    expect(session.undo().step).toEqual({ kind: "sourceAdd", name: LEAVE_2027 });
    // The written file holds the source in the shape of the file format.
    session.redo();
    const written = readFile(session.save("same").text);
    if (!written.ok) throw new Error(written.refusal.code);
    const source = written.file.sources.at(-1);
    expect(source).toMatchObject({ id: "urlaub-2027", type: "otherPlan", name: "Urlaub 2027", color: { slot: "accent-4" }, visible: true, plan: { id: MUSTER_ID, revision: 1 } });
    if (source?.type !== "otherPlan") throw new Error("not otherPlan");
    expect(source.entries).toHaveLength(23);
  });

  it("answers a refused add with failed and its reason", () => {
    const { session, state } = opened();
    session.otherPlanRead(muster2027, "Urlaub");
    expect(respond(session, { id: 1, type: "otherPlanAdd", setup: { ...SETUP_OTHER, name: "" }, names: LEAVE_2027 })).toMatchObject({ id: 1, type: "failed", edit: "name" });
    expect(session.apply([]).meta).toBe(state.meta);
  });

  it("a second read of an added plan names its source, and the replace keeps the source in one step", () => {
    const { session } = opened();
    // The plan was added at revision 3; the file read now has revision 1.
    session.otherPlanRead(muster2027.replace('"revision": 1', '"revision": 3'), "Urlaub");
    session.otherPlanAdd(SETUP_OTHER, LEAVE_2027);
    session.edit({ kind: "sourceMove", id: "urlaub-2027", to: 0 }, LEAVE_2027);
    const again = respond(session, { id: 1, type: "otherPlanRead", text: muster2027, unnamed: "Urlaub" });
    expect(again).toEqual({
      id: 1,
      type: "otherPlanRead",
      plan: { id: MUSTER_ID, name: MUSTER_NAME, revision: 1 },
      period: { from: { year: 2027, month: 1 }, to: { year: 2028, month: 1 } },
      notices: [{ code: "olderRevision", previousRevision: 3 }],
      days: 18,
      existing: { id: "urlaub-2027", name: "Urlaub 2027" },
    });
    const before = session.apply([]);
    const replaced = respond(session, { id: 2, type: "otherPlanReplace", source: "urlaub-2027", names: LEAVE_2027 });
    if (replaced.type !== "state") throw new Error(replaced.type);
    expect(replaced.state.meta.sources).toEqual(before.meta.sources);
    const undone = session.undo();
    expect(undone.step).toEqual({ kind: "sourceReplace", name: LEAVE_2027 });
    expect(undone.state.meta.sources).toEqual(before.meta.sources);
    session.redo();
    const written = readFile(session.save("same").text);
    if (!written.ok) throw new Error(written.refusal.code);
    expect(written.file.sources[0]).toMatchObject({ id: "urlaub-2027", name: "Urlaub 2027", color: { slot: "accent-4" }, plan: { id: MUSTER_ID, revision: 1 } });
  });

  it("names the plan's own source of the plan read", () => {
    const session = new Session();
    openPlan(session, readFileSync("examples/plans/muster-ag-2028.urlaub.json", "utf8"), false);
    expect(session.otherPlanRead(muster2027, "Urlaub")).toMatchObject({ ok: true, notices: [], existing: { id: "previous-year", name: LEAVE_2027 } });
    expect(respond(session, { id: 1, type: "otherPlanReplace", source: "nope", names: LEAVE_2027 })).toMatchObject({ id: 1, type: "failed", edit: "unknownSource" });
  });

  it("drops the kept read on an open and a create", () => {
    const { session } = opened();
    session.otherPlanRead(muster2027, "Urlaub");
    openPlan(session, example, true);
    expect(respond(session, { id: 1, type: "otherPlanAdd", setup: SETUP_OTHER, names: LEAVE_2027 })).toMatchObject({ id: 1, type: "failed" });
    session.otherPlanRead(muster2027, "Urlaub");
    session.create(SETUP);
    expect(respond(session, { id: 2, type: "otherPlanAdd", setup: SETUP_OTHER, names: LEAVE_2027 })).toMatchObject({ id: 2, type: "failed" });
    expect(respond(session, { id: 3, type: "otherPlanReplace", source: "x", names: LEAVE_2027 })).toMatchObject({ id: 3, type: "failed" });
  });

  it("drops the kept read on a refused read", () => {
    const { session } = opened();
    session.otherPlanRead(muster2027, "Urlaub");
    session.otherPlanRead(example, "Urlaub");
    expect(respond(session, { id: 1, type: "otherPlanAdd", setup: SETUP_OTHER, names: LEAVE_2027 })).toMatchObject({ id: 1, type: "failed" });
  });
});

describe("templates", () => {
  const PNG = { name: "Logo Ä.png", type: "image/png", data: "iVBORw0KGgoAAA==" } as const; // 10 bytes
  const TYP = '#import "restlos.typ": *\n// restlos-template: api=1 typst=0.14 sheet=band name=Mein Band\n#image("x.png")\n';
  const template = (id: string, extra: Partial<Template> = {}): Template => ({ id, name: "Mein Band", api: 1, typst: ">=0.14", typ: TYP, ...extra });
  const opened = () => {
    const session = new Session();
    const state = openPlan(session, example, true);
    return { session, state };
  };
  const NAME = { de: "Mein Band", en: "Mein Band" };

  it("lists each template's meta in the plan's order", () => {
    const { session, state } = opened();
    expect(state.meta.templates).toEqual([]);
    session.edit({ kind: "templateAdd", template: template("t1", { images: [PNG] }) }, NAME);
    const next = session.edit({ kind: "templateAdd", template: template("t2", { typ: "#let x = 1", api: 2, typst: ">=0.15", name: { de: "Ohne", en: "None" } }) }, NAME);
    expect(next.meta.templates).toEqual([
      { id: "t1", name: "Mein Band", api: 1, typst: ">=0.14", sheet: "band", imageKeys: ["Logo_A.png"], imageBytes: 10, typBytes: utf8Length(TYP), calls: ["image"] },
      // Without a header, the sheet is undefined.
      { id: "t2", name: { de: "Ohne", en: "None" }, api: 2, typst: ">=0.15", sheet: undefined, imageKeys: [], imageBytes: 0, typBytes: 10, calls: [] },
    ]);
  });

  it.each([
    ["another first line", `#import "other.typ": *\n${TYP.slice(TYP.indexOf("\n") + 1)}`],
    ["a byte order mark", `\uFEFF${TYP}`],
    ["the import on line 2", `\n${TYP}`],
  ])("gives no sheet to a template with %s, which the writers refuse", (_, typ) => {
    const { session } = opened();
    expect(session.edit({ kind: "templateAdd", template: template("t1", { typ }) }, NAME).meta.templates[0]?.sheet).toBeUndefined();
  });

  it("reads a template with CRLF line endings as the writers do", () => {
    const { session } = opened();
    expect(session.edit({ kind: "templateAdd", template: template("t1", { typ: TYP.replaceAll("\n", "\r\n") }) }, NAME).meta.templates[0]?.sheet).toBe("band");
  });

  it("answers a template's text and images, and undefined for an unknown id", () => {
    const { session } = opened();
    session.edit({ kind: "templateAdd", template: template("t1", { images: [PNG] }) }, NAME);
    session.edit({ kind: "templateAdd", template: template("t2") }, NAME);
    expect(session.template("t1")).toEqual({ typ: TYP, images: [PNG] });
    expect(session.template("t2")).toEqual({ typ: TYP, images: [] });
    expect(session.template("t3")).toBeUndefined();
    expect(respond(session, { id: 4, type: "template", templateId: "t1" })).toEqual({ id: 4, type: "template", template: { typ: TYP, images: [PNG] } });
    expect(respond(session, { id: 5, type: "template", templateId: "t3" })).toEqual({ id: 5, type: "template" });
  });

  it("makes each template edit one undo step named for the template, which changes the plan", () => {
    const { session, state } = opened();
    const steps = [
      session.edit({ kind: "templateAdd", template: template("t1") }, NAME),
      session.edit({ kind: "templateImages", id: "t1", images: [PNG] }, NAME),
      session.edit({ kind: "templateReplace", id: "t1", typ: "#let y = 2", api: 1, typst: ">=0.14", name: "Anders" }, { de: "Anders", en: "Anders" }),
      session.edit({ kind: "templateRemove", id: "t1" }, { de: "Anders", en: "Anders" }),
    ];
    // The removal goes back to the opened file, which has no template.
    expect(steps.map((step) => step.changed)).toEqual([true, true, true, false]);
    expect(steps.map((step) => step.meta.templates.length)).toEqual([1, 1, 1, 0]);
    expect(steps[1]?.meta.templates[0]?.imageKeys).toEqual(["Logo_A.png"]);
    expect(steps[2]?.meta.templates[0]).toMatchObject({ name: "Anders", sheet: undefined, imageKeys: ["Logo_A.png"] });
    // A template edit leaves the result as it is.
    for (const step of steps) expect(step.result).toBe(state.result);
    const undone = [session.undo(), session.undo(), session.undo(), session.undo()];
    expect(undone.map((u) => u.step)).toEqual([
      { kind: "templateRemove", name: { de: "Anders", en: "Anders" } },
      { kind: "templateReplace", name: { de: "Anders", en: "Anders" } },
      { kind: "templateImages", name: NAME },
      { kind: "templateAdd", name: NAME },
    ]);
    expect(undone.map((u) => u.state.meta.templates.length)).toEqual([1, 1, 1, 0]);
    expect(undone.map((u) => u.state.changed)).toEqual([true, true, true, false]);
    expect(session.redo().state.meta.templates.map((t) => t.id)).toEqual(["t1"]);
  });

  it("counts a template edit that returns to the opened file as unchanged, and adds no step for one that changes nothing", () => {
    const { session } = opened();
    session.edit({ kind: "templateAdd", template: template("t1") }, NAME);
    const same = session.edit({ kind: "templateReplace", id: "t1", typ: TYP, api: 1, typst: ">=0.14", name: "Mein Band" }, NAME);
    expect(same).toMatchObject({ changed: true, canUndo: true });
    expect(session.edit({ kind: "templateRemove", id: "t1" }, NAME).changed).toBe(false);
    expect(session.undo().step).toEqual({ kind: "templateRemove", name: NAME });
    expect(session.undo()).toMatchObject({ step: { kind: "templateAdd", name: NAME }, state: { canUndo: false, changed: false } });
  });

  it("refuses an edit the reader would drop, and the plan stays", () => {
    const { session } = opened();
    expect(respond(session, { id: 1, type: "edit", edit: { kind: "templateAdd", template: template("t1", { images: [{ ...PNG, type: "image/jpeg" }] }) }, names: NAME })).toMatchObject({
      id: 1,
      type: "failed",
      edit: "template",
    });
    expect(respond(session, { id: 2, type: "edit", edit: { kind: "templateRemove", id: "t1" }, names: NAME })).toMatchObject({ type: "failed", edit: "unknownTemplate" });
    expect(session.apply([]).meta.templates).toEqual([]);
  });
});

describe("rule sets", () => {
  /** The written form of the example's rule set, as far as these tests change it. */
  interface RuleSetJson {
    id: string;
    revision: number;
    theme: unknown;
    contract: { name: { de: string; en: string }; week: unknown[]; rules: { id: string; label?: unknown; note?: unknown; [key: string]: unknown }[] };
    sources: unknown[];
  }
  const json = (): RuleSetJson => JSON.parse(ruleSetText) as RuleSetJson;
  const RULE_SET = json();
  /** The example's rule set at revision 2, changed by `change`. */
  const revision2 = (change: (file: RuleSetJson) => void = () => undefined): string => {
    const file = json();
    file.revision = 2;
    change(file);
    return JSON.stringify(file);
  };
  /** A mandatory source of two working days in the example's period: Monday and Tuesday, 14 and 15 June 2027. */
  const SUMMER = {
    id: "summer-closure",
    name: { de: "Sommerpause", en: "Summer break" },
    type: "mandatory",
    color: { slot: "accent-2" },
    visible: true,
    entries: [
      { date: "2027-06-14", take: "1" },
      { date: "2027-06-15", take: "1" },
    ],
  };
  const opened = () => {
    const session = new Session();
    const state = openPlan(session, example, true);
    return { session, state };
  };
  const read = (session: Session, text: string) => {
    const answer = respond(session, { id: 1, type: "ruleSetRead", text });
    if (answer.type !== "ruleSetRead") throw new Error(answer.type);
    if (!("check" in answer)) throw new Error(answer.refused);
    return answer;
  };
  const stateOf = (answer: ReturnType<typeof respond>) => {
    if (answer.type !== "state") throw new Error(answer.type);
    return answer;
  };
  /** The plan on screen as its recovery copy writes it. */
  const current = (session: Session): PlanFile => planOf(session.snapshot().text);

  it("ruleSetRead of the plan's own rule set at a newer revision gives its rows", () => {
    const { session, state } = opened();
    const answer = read(
      session,
      revision2((file) => {
        file.contract.rules[0]!.note = { de: "Neu", en: "New" };
      }),
    );
    expect(answer.view).toEqual({
      ruleSet: { id: RULE_SET.id, name: RULE_SET.contract.name, revision: 2 },
      planRuleSet: { id: RULE_SET.id, name: RULE_SET.contract.name, revision: 1 },
      relation: "newer",
      recordable: true,
      rows: [
        {
          key: "rule:christmas-eve",
          group: "rules",
          kind: "differs",
          own: false,
          checked: true,
          name: RULE_SET.contract.rules[0]!.label,
          id: "christmas-eve",
          aspects: ["note"],
        },
      ],
      // The six contract fields and the two other rules.
      unchanged: 8,
    });
    expect(answer.check.before).toBe(state.result.totals.remaining);
    expect(answer.check).toEqual({ before: answer.check.before, after: answer.check.before, freeDays: 0, offUnit: [], offUnitCount: 0 });
  });

  it("ruleSetRead gives a contract row both values, and a missing part the rule set's name", () => {
    const { session } = opened();
    const answer = read(
      session,
      revision2((file) => {
        file.sources.push(SUMMER);
        file.contract.rules.push({ id: "no-label", match: { type: "once", date: "2027-06-16" }, requiredAtMost: "0" });
        file.theme = { accent: "#123456" };
      }),
    );
    expect(answer.view.rows).toEqual([
      { key: "contract:theme", group: "contract", kind: "field", own: false, checked: true, name: undefined, id: undefined, aspects: [], inRuleSet: { field: "theme" }, inPlan: { field: "theme" } },
      { key: "rule:no-label", group: "rules", kind: "missing", own: false, checked: true, name: undefined, id: "no-label", aspects: [] },
      { key: "source:summer-closure", group: "sources", kind: "missing", own: false, checked: true, name: SUMMER.name, id: "summer-closure", aspects: [] },
    ]);
    const week = read(
      session,
      revision2((file) => {
        file.contract.week = [{ from: "2026-01-01", required: { mon: "1", tue: "1", wed: "1", thu: "1", fri: "1/2", sat: "0", sun: "0" } }];
      }),
    );
    const full = { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 };
    expect(week.view.rows).toEqual([
      {
        key: "contract:week",
        group: "contract",
        kind: "field",
        own: false,
        checked: false,
        name: undefined,
        id: undefined,
        aspects: [],
        inRuleSet: { field: "week", value: [{ from: dayFromIso("2026-01-01"), required: { ...full, fri: 240 } }] },
        inPlan: { field: "week", value: [{ from: dayFromIso("2026-01-01"), required: full }] },
      },
    ]);
  });

  it("ruleSetRead refuses a plan file, a rule set with an Error and text that isn't JSON", () => {
    const { session } = opened();
    expect(respond(session, { id: 1, type: "ruleSetRead", text: example })).toEqual({ id: 1, type: "ruleSetRefused", refusal: { code: "notRuleSet" } });
    const broken = revision2((file) => {
      file.contract.rules[0]!["bogus"] = 1;
    });
    const report = readFile(broken);
    if (!report.ok) throw new Error(report.refusal.code);
    const errors = report.report.filter((entry) => SEVERITY[entry.code] === "error");
    expect(errors.length).toBeGreaterThan(0);
    expect(respond(session, { id: 2, type: "ruleSetRead", text: broken })).toEqual({ id: 2, type: "ruleSetRefused", refusal: { code: "errors", report: errors } });
    expect(respond(session, { id: 3, type: "ruleSetRead", text: "{" })).toMatchObject({ id: 3, type: "ruleSetRefused", refusal: { code: "notJson" } });
  });

  it("a refused read keeps no rule set", () => {
    const { session } = opened();
    read(session, revision2());
    respond(session, { id: 1, type: "ruleSetRead", text: example });
    expect(respond(session, { id: 2, type: "ruleSetCheck", chosen: [] })).toMatchObject({ id: 2, type: "failed" });
  });

  it("ruleSetRead without an open plan is answered with failed", () => {
    expect(respond(new Session(), { id: 1, type: "ruleSetRead", text: ruleSetText })).toMatchObject({ id: 1, type: "failed" });
  });

  it("ruleSetCheck counts the days left after the chosen rows", () => {
    const { session } = opened();
    const answer = read(
      session,
      revision2((file) => {
        file.sources.push(SUMMER);
      }),
    );
    const { before } = answer.check;
    // The read's check counts the rows that start chosen.
    expect(answer.check.after).toBe(before - 2 * 480);
    expect(respond(session, { id: 2, type: "ruleSetCheck", chosen: ["source:summer-closure"] })).toEqual({
      id: 2,
      type: "ruleSetCheck",
      before,
      after: before - 2 * 480,
      freeDays: 0,
      offUnit: [],
      offUnitCount: 0,
    });
    expect(respond(session, { id: 3, type: "ruleSetCheck", chosen: [] })).toMatchObject({ type: "ruleSetCheck", before, after: before });
    // The check changes nothing.
    expect(session.apply([])).toMatchObject({ canUndo: false, changed: false });
  });

  it("ruleSetCheck counts the leave days a chosen week or unit turns into problems", () => {
    const { session } = opened();
    const state = session.apply([{ day: june(18), take: 240 }]);
    const problems = new Set(state.result.problems.map((p) => p.day));
    const days = [...planOf(example).plan.days, { day: june(18), take: 240 }].sort((a, b) => a.day - b.day);
    const fridays = days.filter((d) => weekdayOf(d.day) === "fri" && !problems.has(d.day)).length;
    const halves = days.filter((d) => d.take % 480 !== 0).map((d) => d.day);
    expect(halves).toContain(june(18));
    read(
      session,
      revision2((file) => {
        file.contract.week = [{ from: "2026-01-01", required: { mon: "1", tue: "1", wed: "1", thu: "1", fri: "0", sat: "0", sun: "0" } }];
        (file.contract as unknown as Record<string, unknown>)["minUnit"] = "1";
      }),
    );
    expect(respond(session, { id: 2, type: "ruleSetCheck", chosen: ["contract:week", "contract:minUnit"] })).toMatchObject({
      freeDays: fridays,
      offUnit: halves.slice(0, 4),
      offUnitCount: halves.length,
    });
    // Without the rows, neither.
    expect(respond(session, { id: 3, type: "ruleSetCheck", chosen: [] })).toMatchObject({ freeDays: 0, offUnit: [], offUnitCount: 0 });
  });

  it("ruleSetCheck counts no leave day already off the unit unless the unit changes", () => {
    const { session } = opened();
    // A quarter day under the example's half-day unit, which the reader keeps.
    session.apply([{ day: june(14), take: 120 }]);
    const answer = read(session, revision2());
    expect(answer.check).toMatchObject({ offUnit: [], offUnitCount: 0 });
    expect(respond(session, { id: 2, type: "ruleSetCheck", chosen: [] })).toMatchObject({ offUnit: [], offUnitCount: 0 });
    const days = [...planOf(example).plan.days, { day: june(14), take: 120 }].sort((a, b) => a.day - b.day);
    read(
      session,
      revision2((file) => {
        (file.contract as unknown as Record<string, unknown>)["minUnit"] = "1";
      }),
    );
    const offDay = days.filter((d) => d.take % 480 !== 0).map((d) => d.day);
    expect(offDay).toContain(june(14));
    expect(respond(session, { id: 4, type: "ruleSetCheck", chosen: ["contract:minUnit"] })).toMatchObject({ offUnit: offDay.slice(0, 4), offUnitCount: offDay.length });
  });

  it("ruleSetRead keeps a rule set whose rows that start chosen go over a limit", () => {
    const { session } = opened();
    // With the plan's two sources, 49 more make 51, one over the limit.
    const extra = Array.from({ length: 49 }, (_, i) => ({ ...SUMMER, id: `closure-${String(i)}`, entries: [SUMMER.entries[0]] }));
    const answer = respond(
      session,
      { id: 1, type: "ruleSetRead", text: revision2((file) => { file.sources.push(...extra); }) },
    );
    if (answer.type !== "ruleSetRead") throw new Error(answer.type);
    expect(answer).not.toHaveProperty("check");
    expect(answer).toMatchObject({ refused: "sources", view: { relation: "newer" } });
    expect(answer.view.rows.filter((row) => row.group === "sources")).toHaveLength(49);
    const fewer = extra.slice(1).map((source) => `source:${source.id}` as const);
    const check = respond(session, { id: 2, type: "ruleSetCheck", chosen: fewer });
    expect(check).toMatchObject({ type: "ruleSetCheck", freeDays: 0 });
    expect(respond(session, { id: 3, type: "ruleSetCheck", chosen: [...fewer, "source:closure-0"] })).toMatchObject({ type: "failed", edit: "sources" });
  });

  it("ruleSetUpdate is one undo step", () => {
    const { session, state } = opened();
    read(
      session,
      revision2((file) => {
        file.sources.push(SUMMER);
      }),
    );
    const updated = stateOf(respond(session, { id: 2, type: "ruleSetUpdate", chosen: ["source:summer-closure"] }));
    expect(updated.state.meta.sources.map((s) => s.id)).toEqual(["project", "previous-year", "summer-closure"]);
    expect(updated.state).toMatchObject({ canUndo: true, changed: true });
    expect(current(session).ruleSet).toEqual({ id: RULE_SET.id, name: RULE_SET.contract.name, revision: 2 });
    const undone = stateOf(respond(session, { id: 3, type: "undo" }));
    expect(undone.step).toEqual({ kind: "ruleSetUpdate", name: RULE_SET.contract.name });
    expect(undone.state.meta.sources).toEqual(state.meta.sources);
    expect(undone.state).toMatchObject({ canUndo: false, changed: false });
    const redone = stateOf(respond(session, { id: 4, type: "redo" }));
    expect(redone.state.meta.sources.map((s) => s.id)).toEqual(["project", "previous-year", "summer-closure"]);
  });

  it("ruleSetUpdate names a rule set without a name by its id", () => {
    const { session } = opened();
    const file = json();
    file.revision = 2;
    delete (file.contract as Partial<RuleSetJson["contract"]>).name;
    read(session, JSON.stringify(file));
    stateOf(respond(session, { id: 2, type: "ruleSetUpdate", chosen: [] }));
    expect(session.undo().step).toEqual({ kind: "ruleSetUpdate", name: RULE_SET.id });
  });

  it("ruleSetUpdate refuses noChoice for the same revision", () => {
    const { session } = opened();
    const answer = read(session, ruleSetText);
    expect(answer.view).toMatchObject({ relation: "same", recordable: false, rows: [] });
    expect(answer.check.after).toBe(answer.check.before);
    expect(respond(session, { id: 2, type: "ruleSetUpdate", chosen: [] })).toMatchObject({ id: 2, type: "failed", edit: "noChoice" });
    expect(session.apply([]).canUndo).toBe(false);
  });

  it("an update that only records the rule set is an undo step", () => {
    const { session } = opened();
    read(
      session,
      revision2((file) => {
        file.contract.week = [{ from: "2026-01-01", required: { mon: "1", tue: "1", wed: "1", thu: "1", fri: "1/2", sat: "0", sun: "0" } }];
      }),
    );
    expect(stateOf(respond(session, { id: 2, type: "ruleSetUpdate", chosen: [] })).state).toMatchObject({ canUndo: true, changed: true });
    expect(current(session).ruleSet?.revision).toBe(2);
    expect(session.undo().state.changed).toBe(false);
    expect(current(session).ruleSet?.revision).toBe(1);
  });

  it("an update that only takes the colour scheme is an undo step", () => {
    const { session } = opened();
    // The plan already records revision 2, so only the chosen theme changes it.
    read(session, revision2());
    session.ruleSetUpdate([]);
    read(
      session,
      revision2((file) => {
        file.theme = { accent: "#123456" };
      }),
    );
    // Nothing chosen records nothing new.
    expect(respond(session, { id: 1, type: "ruleSetUpdate", chosen: [] })).toMatchObject({ type: "failed", edit: "noChoice" });
    expect(stateOf(respond(session, { id: 2, type: "ruleSetUpdate", chosen: ["contract:theme"] })).state.canUndo).toBe(true);
    expect(current(session).theme).toEqual({ accent: "#123456" });
    expect(session.undo().step).toEqual({ kind: "ruleSetUpdate", name: RULE_SET.contract.name });
    expect(current(session).theme).toBeNull();
    expect(current(session).ruleSet?.revision).toBe(2);
  });

  it("ruleSetText writes a rule set and changes nothing", () => {
    const { session } = opened();
    session.apply([{ day: june(14), take: 480 }]);
    const answer = respond(session, { id: 1, type: "ruleSetText", choice: { keepPlace: false, sources: [], templates: [] } });
    if (answer.type !== "ruleSetText") throw new Error(answer.type);
    expect(answer.name).toEqual(RULE_SET.contract.name);
    const written = readFile(answer.text);
    if (!written.ok || written.file.kind !== "ruleSet") throw new Error("Not a rule set");
    expect(written.file.id).not.toBe(RULE_SET.id);
    expect(written.file.id).not.toBe(planOf(example).id);
    expect(written.file).toMatchObject({ revision: 1, sources: [], contract: { region: { country: "DE" } } });
    expect(written.file.contract.region.state).toBeUndefined();
    const withProject = respond(session, { id: 2, type: "ruleSetText", choice: { keepPlace: true, sources: ["project", "previous-year"], templates: [] } });
    if (withProject.type !== "ruleSetText") throw new Error(withProject.type);
    const second = readFile(withProject.text);
    if (!second.ok || second.file.kind !== "ruleSet") throw new Error("Not a rule set");
    // A personal source never goes in.
    expect(second.file.sources.map((s) => s.id)).toEqual(["project"]);
    expect(second.file.contract.region).toMatchObject({ country: "DE", state: "BY" });
    expect(session.apply([])).toMatchObject({ canUndo: true, canRedo: false, changed: true });
    expect(session.undo().step).toEqual({ kind: "leave" });
  });

  it("the plan's own rule set, written and read back, differs in nothing and records the new rule set", () => {
    const { session } = opened();
    const before = current(session).ruleSet;
    const meta = session.apply([]).meta;
    const written = respond(session, {
      id: 1,
      type: "ruleSetText",
      choice: { keepPlace: true, sources: meta.sources.map((s) => s.id), templates: meta.templates.map((t) => t.id) },
    });
    if (written.type !== "ruleSetText") throw new Error(written.type);
    const file = readFile(written.text);
    if (!file.ok || file.file.kind !== "ruleSet") throw new Error("Not a rule set");
    const answer = read(session, written.text);
    expect(answer.view).toMatchObject({ relation: "other", recordable: true });
    // A row the defaults leave unchecked may appear; none starts checked.
    expect(answer.view.rows.filter((row) => row.checked)).toEqual([]);
    expect(answer.check.after).toBe(answer.check.before);
    const updated = stateOf(respond(session, { id: 2, type: "ruleSetUpdate", chosen: [] }));
    expect(updated.state).toMatchObject({ canUndo: true, changed: true });
    expect(current(session).ruleSet).toEqual({ id: file.file.id, name: RULE_SET.contract.name, revision: 1 });
    const undone = stateOf(respond(session, { id: 3, type: "undo" }));
    expect(undone.step).toEqual({ kind: "ruleSetUpdate", name: RULE_SET.contract.name });
    expect(undone.state.canUndo).toBe(false);
    expect(current(session).ruleSet).toEqual(before);
  });

  it("ruleSetText works while a save runs", () => {
    const { session } = opened();
    const written = session.save("same");
    expect(respond(session, { id: 1, type: "ruleSetText", choice: { keepPlace: true, sources: [], templates: [] } })).toMatchObject({ type: "ruleSetText" });
    expect(session.saved(written.token).revision).toBe(2);
  });

  it("the kept rule set goes with a new open", () => {
    const { session } = opened();
    read(session, revision2());
    openPlan(session, example, true);
    expect(respond(session, { id: 1, type: "ruleSetCheck", chosen: [] })).toMatchObject({ id: 1, type: "failed" });
    expect(respond(session, { id: 2, type: "ruleSetUpdate", chosen: [] })).toMatchObject({ id: 2, type: "failed" });
    read(session, revision2());
    session.create(SETUP);
    expect(respond(session, { id: 3, type: "ruleSetCheck", chosen: [] })).toMatchObject({ id: 3, type: "failed" });
  });
});

describe("a rule set on screen", () => {
  const NONE = { de: "", en: "" };
  const SCHOOL = { de: "Schulferien", en: "School holidays" };
  const school: FileSource = {
    id: "school",
    name: SCHOOL,
    type: "holiday",
    color: { slot: "accent-1" },
    visible: true,
    entries: [{ date: dayFromYmd(2027, 6, 16), required: 0 }],
  };
  const year = (y: number) => ({ from: { year: y, month: 1 }, to: { year: y, month: 12 } });

  /** A session holding the rule set `text` on screen, previewed in `preview`. */
  const editing = (text = ruleSetText, preview = 2027) => {
    const session = new Session();
    expect(session.open(text, false).kind).toBe("ruleSet");
    const opened = session.editRuleSet(preview);
    if (opened.kind !== "plan") throw new Error("Not opened");
    return { session, state: opened.state };
  };

  /** Reads a written text as a rule set; throws when it is refused or not a rule set. */
  const ruleSetOf = (text: string) => {
    const read = readFile(text);
    if (!read.ok || read.file.kind !== "ruleSet") throw new Error("Not a rule set");
    return read.file;
  };

  const dayOf = (state: { readonly result: { readonly days: readonly { readonly day: number }[] } }, day: number) => {
    const found = state.result.days.find((d) => d.day === day);
    if (found === undefined) throw new Error("No such day");
    return found as (typeof state.result.days)[number] & { readonly facts: { readonly holidays: readonly unknown[] } };
  };

  it("opens the kept rule set as the document on screen, an empty plan over the preview year", () => {
    const { state } = editing();
    expect(state.meta).toMatchObject({ kind: "ruleSet", previewYear: 2027, period: year(2027), allowance: 0, example: false });
    expect(state.meta.name).toEqual({ de: "Beispiel GmbH (ohne Tarifvertrag, Stand 2026)", en: "Beispiel GmbH (no collective agreement, as of 2026)" });
    expect(state).toMatchObject({ canUndo: false, canRedo: false, changed: false, revision: 1 });
    expect(state.result.days.every((day) => day.leave.every((piece) => piece.kind !== "own"))).toBe(true);
    expect(clone(state)).toEqual(state);
  });

  it("a plan's meta says it is a plan, without a preview year", () => {
    const state = openPlan(new Session(), example, true);
    expect(state.meta.kind).toBe("plan");
    expect(state.meta).not.toHaveProperty("previewYear");
  });

  it("is answered through the editRuleSet request with opened, and only after a rule set was read", () => {
    const session = new Session();
    session.open(ruleSetText, false);
    expect(respond(session, { id: 1, type: "editRuleSet", year: 2028 })).toMatchObject({ id: 1, type: "opened", opened: { kind: "plan", state: { meta: { kind: "ruleSet", previewYear: 2028 } } } });
    expect(respond(new Session(), { id: 2, type: "editRuleSet", year: 2028 })).toMatchObject({ id: 2, type: "failed" });
    const plan = new Session();
    openPlan(plan, example, true);
    expect(respond(plan, { id: 3, type: "editRuleSet", year: 2028 })).toMatchObject({ id: 3, type: "failed" });
  });

  it("a rule set read with an Error counts as changed until its first save", () => {
    const session = new Session();
    const outcome = session.open(minimal({ templates: [{ id: "t", name: "T" }] }), false);
    if (outcome.kind !== "ruleSet") throw new Error("Not a rule set");
    expect(outcome.list.counts.error).toBeGreaterThan(0);
    const opened = session.editRuleSet(2027);
    if (opened.kind !== "plan") throw new Error("Not opened");
    expect(opened.state.changed).toBe(true);
    expect(session.saved(session.save("same").token).changed).toBe(false);
  });

  it("a preview year moves the period, adds no undo step and leaves changed", () => {
    const { session } = editing();
    const moved = session.previewYear(2028);
    expect(moved.meta).toMatchObject({ kind: "ruleSet", previewYear: 2028, period: year(2028) });
    expect(moved.result.period).toEqual({ from: dayFromYmd(2028, 1, 1), to: dayFromYmd(2028, 12, 31) });
    expect(moved).toMatchObject({ canUndo: false, changed: false });
    const edited = session.edit({ kind: "sourceAdd", source: school }, SCHOOL);
    expect(edited).toMatchObject({ canUndo: true, changed: true });
    expect(session.previewYear(2029)).toMatchObject({ canUndo: true, changed: true, meta: { period: year(2029) } });
    const undone = session.undo();
    expect(undone.step).toEqual({ kind: "sourceAdd", name: SCHOOL });
    expect(undone.state).toMatchObject({ canUndo: false, changed: false, meta: { previewYear: 2029, period: year(2029) } });
    expect(respond(session, { id: 1, type: "previewYear", year: 2030 })).toMatchObject({ id: 1, type: "state", state: { meta: { previewYear: 2030 } } });
  });

  it("a preview year is refused for a plan and for a year out of range", () => {
    const plan = new Session();
    openPlan(plan, example, true);
    expect(respond(plan, { id: 1, type: "previewYear", year: 2028 })).toMatchObject({ id: 1, type: "failed" });
    const { session } = editing();
    expect(respond(session, { id: 2, type: "previewYear", year: 10_000 })).toMatchObject({ id: 2, type: "failed", edit: "range" });
    expect(session.previewYear(2027).meta.previewYear).toBe(2027);
  });

  it("a rule set without a state computes the nationwide holidays only", () => {
    const { state } = editing(readFileSync("examples/rules/oeffentlicher-dienst.regeln.json", "utf8"));
    expect(state.meta.terms.state).toBeUndefined();
    expect(state.meta.regionNameKey).toBeUndefined();
    expect(dayOf(state, dayFromYmd(2027, 5, 1)).facts.holidays.length).toBeGreaterThan(0);
    expect(dayOf(state, dayFromYmd(2027, 1, 6)).facts.holidays).toEqual([]);
  });

  it("Save writes the rule set it is, with its id and the next revision", () => {
    const { session, state } = editing();
    const opened = ruleSetOf(ruleSetText);
    session.previewYear(2029);
    session.edit({ kind: "sourceAdd", source: school }, SCHOOL);
    const written = session.save("same");
    const json = JSON.parse(written.text) as Record<string, unknown>;
    expect(json.kind).toBe("ruleSet");
    expect(json).not.toHaveProperty("plan");
    expect(json).not.toHaveProperty("ruleSet");
    expect(written.text).not.toContain("2029");
    const file = ruleSetOf(written.text);
    expect(file).toMatchObject({ id: opened.id, revision: 2 });
    expect(file.sources.map((s) => s.id)).toEqual(["school"]);
    expect(file.contract.region).toEqual(opened.contract.region);
    expect(written).toMatchObject({ fileId: opened.id, revision: 2 });
    const saved = session.saved(written.token);
    expect(saved).toMatchObject({ revision: 2, changed: false, meta: { kind: "ruleSet", previewYear: 2029 } });
    expect(state.revision).toBe(1);
  });

  it("Save as writes the rule set with a new id at revision 1", () => {
    const { session } = editing();
    const written = session.save("copy");
    const file = ruleSetOf(written.text);
    expect(file.id).not.toBe(ruleSetOf(ruleSetText).id);
    expect(file.revision).toBe(1);
    expect(session.saved(written.token)).toMatchObject({ revision: 1, changed: false });
  });

  it("a changed weekday makes the week one entry from the first entry's from", () => {
    const { session } = editing(ruleSetText, 2028);
    const week = { mon: 480, tue: 480, wed: 480, thu: 480, fri: 240, sat: 0, sun: 0 };
    const state = session.edit({ kind: "settings", week }, NONE);
    expect(state.meta.terms.week).toEqual([{ from: dayFromYmd(2026, 1, 1), required: week }]);
    expect(ruleSetOf(session.save("same").text).contract.week).toEqual([{ from: dayFromYmd(2026, 1, 1), required: week }]);
  });

  it("state null leaves the country alone for a rule set, and is refused for a plan", () => {
    const { session } = editing();
    const state = session.edit({ kind: "settings", state: null }, NONE);
    expect(state.meta.terms).toMatchObject({ country: "DE", state: undefined, options: {} });
    expect(ruleSetOf(session.save("same").text).contract.region).toEqual({ country: "DE" });
    const plan = new Session();
    openPlan(plan, example, true);
    const names = NONE;
    expect(respond(plan, { id: 1, type: "edit", edit: { kind: "settings", state: null }, names })).toMatchObject({ id: 1, type: "failed", edit: "state" });
    expect(respond(plan, { id: 2, type: "settingsCheck", edit: { kind: "settings", state: null } })).toMatchObject({ id: 2, type: "failed", edit: "state" });
  });

  it("labels a settings edit of a rule set as the rule set's, in the edit's answer and for undo and redo", () => {
    const { session } = editing();
    const edit = { kind: "settings", name: "Neu" } as const;
    expect(respond(session, { id: 1, type: "edit", edit, names: NONE })).toMatchObject({ id: 1, type: "state", step: { kind: "ruleSetSettings" } });
    expect(session.undo().step).toEqual({ kind: "ruleSetSettings" });
    expect(session.redo().step).toEqual({ kind: "ruleSetSettings" });
    const plan = new Session();
    openPlan(plan, example, true);
    expect(respond(plan, { id: 2, type: "edit", edit, names: NONE })).toMatchObject({ id: 2, type: "state", step: { kind: "settings" } });
    const names = { de: "Projektphase", en: "Project phase" };
    const rename = { kind: "sourceRename", id: "project", name: "Release" } as const;
    expect(respond(plan, { id: 3, type: "edit", edit: rename, names })).toMatchObject({ step: { kind: "sourceRename", name: names } });
  });

  it("refuses the edits that mean a plan", () => {
    const { session } = editing();
    const names = NONE;
    const refused = (edit: Parameters<Session["edit"]>[0]) => respond(session, { id: 1, type: "edit", edit, names });
    expect(refused({ kind: "settings", range: year(2028) })).toMatchObject({ type: "failed", edit: "range" });
    expect(refused({ kind: "settings", allowance: 480 })).toMatchObject({ type: "failed", edit: "allowance" });
    expect(respond(session, { id: 2, type: "settingsCheck", edit: { kind: "settings", range: year(2028) } })).toMatchObject({ type: "failed", edit: "range" });
    const needed: FileSource = { id: "kita", name: { de: "Kita", en: "Daycare" }, type: "needed", color: { slot: "accent-1" }, visible: true, entries: [{ date: dayFromYmd(2027, 5, 3), take: 480 }] };
    expect(refused({ kind: "sourceAdd", source: needed })).toMatchObject({ type: "failed", edit: "source" });
    expect(refused({ kind: "sourceReplace", id: "x", plan: { id: "p", name: "P", revision: 1 }, entries: [] })).toMatchObject({ type: "failed", edit: "source" });
    expect(refused({ kind: "ruleSetUpdate", ruleSet: ruleSetOf(ruleSetText), chosen: [] })).toMatchObject({ type: "failed" });
    expect(session.settingsCheck({ kind: "settings", minUnit: 480 })).toMatchObject({ outside: 0, freeDays: 0 });
    expect(session.edit({ kind: "settings", name: "Neu" }, NONE)).toMatchObject({ canUndo: true, meta: { name: { de: "Neu", en: "Neu" } } });
  });

  it("refuses the requests that mean a plan", () => {
    const { session } = editing();
    const requests = [
      { id: 1, type: "apply", changes: [{ day: dayFromYmd(2027, 6, 1), take: 480 }] },
      { id: 2, type: "ruleSetRead", text: ruleSetText },
      { id: 3, type: "ruleSetCheck", chosen: [] },
      { id: 4, type: "ruleSetUpdate", chosen: [] },
      { id: 5, type: "ruleSetText", choice: { keepPlace: true, sources: [], templates: [] } },
      { id: 6, type: "otherPlanRead", text: example, unnamed: "x" },
      { id: 7, type: "otherPlanAdd", setup: { name: "A", color: { slot: "accent-1" } }, names: NONE },
      { id: 8, type: "otherPlanReplace", source: "x", names: NONE },
      { id: 9, type: "printOverview" },
      { id: 10, type: "icsEvents", options: {}, halves: DEFAULT_HALVES, zone: "UTC" },
      { id: 11, type: "next", setup: NEXT, include: false },
      { id: 12, type: "fingerprint" },
      { id: 13, type: "snapshot" },
    ] as unknown as Parameters<typeof respond>[1][];
    for (const request of requests) expect(respond(session, request)).toMatchObject({ id: request.id, type: "failed" });
    expect(session.undo().state).toMatchObject({ canUndo: false, changed: false });
  });

  it("reads an iCal file for the preview year", () => {
    const { session } = editing();
    session.previewYear(2029);
    const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//t//t//EN", "BEGIN:VEVENT", "UID:a", "DTSTAMP:20260101T000000Z", "SUMMARY:Ferien", "DTSTART;VALUE=DATE:20290610", "DTEND;VALUE=DATE:20290611", "END:VEVENT", "BEGIN:VEVENT", "UID:b", "DTSTAMP:20260101T000000Z", "SUMMARY:Alt", "DTSTART;VALUE=DATE:20270610", "DTEND;VALUE=DATE:20270611", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
    const read = session.icsRead({ text, zone: "UTC", halves: DEFAULT_HALVES });
    if (!read.ok) throw new Error("Refused");
    expect(read.groups.map((group) => group.name)).toEqual(["Ferien"]);
  });

  it("a year whose source days exceed the limit keeps the old year, and the open checks its year the same way", () => {
    // 140 times every day of 2028: over the source-day limit for 2028, within it for 2027.
    const base = ruleSetOf(minimal());
    const entries = Array.from({ length: 140 }, () => ({ match: { type: "range", from: { type: "once", date: "2028-01-01" }, to: { type: "once", date: "2028-12-31" } } }));
    const big = { id: "big", name: { de: "Big", en: "Big" }, type: "info" as const, color: { slot: "accent-1" as const }, visible: true, entries } as unknown as FileSource;
    const text = writeFile({ ...base, sources: [big] });
    const { session } = editing(text, 2027);
    expect(respond(session, { id: 1, type: "previewYear", year: 2028 })).toMatchObject({ id: 1, type: "failed", edit: "sourceDays" });
    expect(session.previewYear(2026).meta.period).toEqual(year(2026));
    const fresh = new Session();
    fresh.open(text, false);
    expect(respond(fresh, { id: 2, type: "editRuleSet", year: 2028 })).toMatchObject({ id: 2, type: "failed", edit: "sourceDays" });
    // The refused open keeps the rule set for another year.
    expect(fresh.editRuleSet(2027).kind).toBe("plan");
  });
});

describe("notes and overrides", () => {
  const NONE = { de: "", en: "" };
  const KITA = { de: "Kita", en: "Daycare" };
  const SCHOOL = { de: "Schule", en: "School" };
  /** A time-off need over the whole of June 2027, a match entry that covers every day of it. */
  const need = (id: string, name: typeof KITA): FileSource =>
    ({
      id,
      name,
      type: "needed",
      color: { slot: "accent-1" },
      visible: true,
      entries: [{ match: { type: "range", from: { type: "once", date: "2027-06-01" }, to: { type: "once", date: "2027-06-30" } }, take: 480 }],
    }) as unknown as FileSource;
  const opened = () => {
    const session = new Session();
    const state = openPlan(session, example, true);
    return { session, state };
  };
  const at = (state: { result: { days: readonly { day: number }[] } }, day: number) => {
    const found = state.result.days.find((d) => d.day === day);
    if (!found) throw new Error("No such day");
    return found as (typeof state.result.days)[number] & { required: { value: number; decidedBy: { kind: string } } };
  };

  it("a note edit is one step with its label, marks the plan changed and is undone", () => {
    const { session, state } = opened();
    expect(state.byHand.notes).toEqual([dayFromYmd(2027, 5, 7), dayFromYmd(2027, 5, 28)]);
    expect(state.byHand.overrides).toEqual([]);
    const edit = { kind: "note", day: june(14), text: "Arzt" } as const;
    const answer = respond(session, { id: 1, type: "edit", edit, names: NONE });
    expect(answer).toMatchObject({ type: "state", step: { kind: "note", day: june(14), removed: false }, state: { changed: true, canUndo: true } });
    if (answer.type !== "state") throw new Error(answer.type);
    expect(answer.state.byHand.notes).toEqual([dayFromYmd(2027, 5, 7), dayFromYmd(2027, 5, 28), june(14)]);
    const changed = session.edit({ kind: "note", day: june(14), text: "Zahnarzt" }, NONE);
    expect(changed.canUndo).toBe(true);
    const undone = session.undo();
    expect(undone.step).toEqual({ kind: "note", day: june(14), removed: false });
    // The old note is back: writing it again is no step.
    expect(session.edit({ kind: "note", day: june(14), text: "Arzt" }, NONE)).toMatchObject({ canRedo: true });
    const removed = respond(session, { id: 2, type: "edit", edit: { kind: "note", day: june(14), text: null }, names: NONE });
    expect(removed).toMatchObject({ step: { kind: "note", day: june(14), removed: true } });
    if (removed.type !== "state") throw new Error(removed.type);
    expect(removed.state.byHand.notes).toEqual([dayFromYmd(2027, 5, 7), dayFromYmd(2027, 5, 28)]);
    expect(session.undo().step).toEqual({ kind: "note", day: june(14), removed: true });
    expect(session.undo().step).toEqual({ kind: "note", day: june(14), removed: false });
    expect(session.undo().state).toMatchObject({ changed: false, canUndo: false, byHand: { notes: [dayFromYmd(2027, 5, 7), dayFromYmd(2027, 5, 28)] } });
  });

  it("a note edit, its undo and its redo keep the result, while byHand and changed follow", () => {
    const { session, state } = opened();
    const edited = session.edit({ kind: "note", day: june(14), text: "Arzt" }, NONE);
    expect(edited.result).toBe(state.result);
    expect(edited).toMatchObject({ changed: true, byHand: { notes: [dayFromYmd(2027, 5, 7), dayFromYmd(2027, 5, 28), june(14)] } });
    const undone = session.undo().state;
    expect(undone.result).toBe(state.result);
    expect(undone).toMatchObject({ changed: false, byHand: { notes: [dayFromYmd(2027, 5, 7), dayFromYmd(2027, 5, 28)] } });
    const redone = session.redo().state;
    expect(redone.result).toBe(state.result);
    expect(redone).toMatchObject({ changed: true, byHand: { notes: [dayFromYmd(2027, 5, 7), dayFromYmd(2027, 5, 28), june(14)] } });
  });

  it("an override set to the value and part it means, with the default part applied, makes no step", () => {
    const text = example.replace('"overrides": []', '"overrides": [{ "date": "2027-06-14", "required": "1/2" }, { "date": "2027-06-15", "required": "0", "part": "start" }]');
    expect(text).not.toBe(example);
    const session = new Session();
    const state = openPlan(session, text, true);
    expect(state.byHand.overrides).toEqual([june(14), june(15)]);
    expect(session.edit({ kind: "override", day: june(14), required: 240, part: "end" }, NONE)).toMatchObject({ canUndo: false, changed: false });
    expect(session.edit({ kind: "override", day: june(15), required: 0 }, NONE)).toMatchObject({ canUndo: false, changed: false });
    expect(session.edit({ kind: "override", day: june(14), required: 240, part: "start" }, NONE)).toMatchObject({ canUndo: true, changed: true });
  });

  it("an override edit counts the day with the new required work, and undo restores it", () => {
    const { session } = opened();
    const leave = session.apply([{ day: june(14), take: 480 }]);
    expect(at(leave, june(14)).required).toMatchObject({ value: 480, decidedBy: { kind: "workWeek" } });
    const answer = respond(session, { id: 1, type: "edit", edit: { kind: "override", day: june(14), required: 240, part: "start" }, names: NONE });
    expect(answer).toMatchObject({ type: "state", step: { kind: "override", day: june(14), removed: false }, state: { changed: true } });
    if (answer.type !== "state") throw new Error(answer.type);
    expect(at(answer.state, june(14)).required).toMatchObject({ value: 240, decidedBy: { kind: "override", value: 240, part: "start" } });
    expect(answer.state.result.totals.planned).toBe(leave.result.totals.planned - 240);
    expect(answer.state.byHand.overrides).toEqual([june(14)]);
    const undone = session.undo();
    expect(undone.step).toEqual({ kind: "override", day: june(14), removed: false });
    expect(at(undone.state, june(14)).required).toMatchObject({ value: 480, decidedBy: { kind: "workWeek" } });
    expect(undone.state.result.totals).toEqual(leave.result.totals);
    expect(undone.state.byHand.overrides).toEqual([]);
    const redone = session.redo();
    expect(redone.state.result.totals).toEqual(answer.state.result.totals);
    const removed = respond(session, { id: 2, type: "edit", edit: { kind: "override", day: june(14), required: null }, names: NONE });
    expect(removed).toMatchObject({ step: { kind: "override", day: june(14), removed: true } });
    if (removed.type !== "state") throw new Error(removed.type);
    expect(removed.state.result.totals).toEqual(leave.result.totals);
    expect(removed.state.byHand.overrides).toEqual([]);
  });

  it("setting a note or an override to what it is, or removing one that isn't there, makes no step", () => {
    const { session, state } = opened();
    expect(session.edit({ kind: "note", day: dayFromYmd(2027, 5, 7), text: "Brückentag" }, NONE)).toMatchObject({ canUndo: false, changed: false });
    expect(session.edit({ kind: "note", day: june(14), text: null }, NONE)).toMatchObject({ canUndo: false, changed: false });
    expect(session.edit({ kind: "override", day: june(14), required: null }, NONE)).toMatchObject({ canUndo: false, changed: false });
    session.edit({ kind: "override", day: june(14), required: 0 }, NONE);
    expect(session.edit({ kind: "override", day: june(14), required: 0 }, NONE)).toMatchObject({ canUndo: true, changed: true });
    expect(session.undo().state).toMatchObject({ canUndo: false, changed: false });
    expect(state.changed).toBe(false);
    // After a leave change the plan is changed; a no-op edit leaves it so.
    session.apply([{ day: june(15), take: 480 }]);
    expect(session.edit({ kind: "note", day: june(14), text: null }, NONE)).toMatchObject({ changed: true });
    session.undo();
    expect(session.undo().state.canUndo).toBe(false);
  });

  it("a note edit after a save, undone, leaves the plan unchanged", () => {
    const session = new Session();
    openPlan(session, planFile({}, { revision: 4 }), false);
    session.apply([{ day: june(14), take: 480 }]);
    session.saved(session.save("same").token);
    expect(session.edit({ kind: "note", day: june(14), text: "Arzt" }, NONE).changed).toBe(true);
    expect(session.undo().state.changed).toBe(false);
    expect(session.redo().state.changed).toBe(true);
    expect(session.edit({ kind: "override", day: june(14), required: 240 }, NONE).changed).toBe(true);
    session.undo();
    expect(session.undo().state.changed).toBe(false);
  });

  it("labels the exceptions with the sources' names", () => {
    const { session } = opened();
    session.edit({ kind: "sourceAdd", source: need("kita", KITA) }, KITA);
    session.edit({ kind: "sourceAdd", source: need("school", SCHOOL) }, SCHOOL);
    const edit = { kind: "needException", day: june(14), sourceIds: ["kita", "school", "kita"] } as const;
    expect(respond(session, { id: 1, type: "edit", edit, names: NONE })).toMatchObject({ type: "state", step: { kind: "needException", day: june(14), names: [KITA, SCHOOL] }, state: { changed: true } });
    const remove = { kind: "needExceptionRemove", day: june(14), sourceId: "school" } as const;
    expect(respond(session, { id: 2, type: "edit", edit: remove, names: NONE })).toMatchObject({ type: "state", step: { kind: "needExceptionRemove", day: june(14), name: SCHOOL } });
    expect(session.undo().step).toEqual({ kind: "needExceptionRemove", day: june(14), name: SCHOOL });
    expect(session.undo().step).toEqual({ kind: "needException", day: june(14), names: [KITA, SCHOOL] });
  });

  it("answers an exception refused for a full entry with the source it names", () => {
    const { session } = opened();
    session.edit({ kind: "sourceAdd", source: need("kita", KITA) }, KITA);
    const school = need("school", SCHOOL);
    const [entry] = school.entries as readonly object[];
    const except = Array.from({ length: LIMITS.exceptPerEntry }, (_, i) => dayFromYmd(2020, 1, 1) + i);
    session.edit({ kind: "sourceAdd", source: { ...school, entries: [{ ...entry, except }] } as unknown as FileSource }, SCHOOL);
    const edit = { kind: "needException", day: june(14), sourceIds: ["kita", "school"] } as const;
    expect(respond(session, { id: 1, type: "edit", edit, names: NONE })).toMatchObject({ id: 1, type: "failed", edit: "except", sourceId: "school" });
    const unknown = { kind: "needException", day: june(14), sourceIds: ["nope"] } as const;
    expect(respond(session, { id: 2, type: "edit", edit: unknown, names: NONE })).not.toHaveProperty("sourceId");
  });

  it("with a rule set on screen, refuses the four edits as the other plan-only work", () => {
    const session = new Session();
    expect(session.open(ruleSetText, false).kind).toBe("ruleSet");
    const opened = session.editRuleSet(2027);
    if (opened.kind !== "plan") throw new Error("Not opened");
    expect(opened.state.byHand).toEqual({ notes: [], overrides: [] });
    const day = dayFromYmd(2027, 6, 14);
    const edits = [
      { kind: "note", day, text: "Arzt" },
      { kind: "override", day, required: 0 },
      { kind: "needException", day, sourceIds: ["kita"] },
      { kind: "needExceptionRemove", day, sourceId: "kita" },
    ] as const;
    for (const edit of edits) {
      const answer = respond(session, { id: 1, type: "edit", edit, names: NONE });
      expect(answer).toMatchObject({ type: "failed" });
      expect(answer).not.toHaveProperty("edit");
    }
    expect(session.undo().state).toMatchObject({ canUndo: false, changed: false });
  });
});

describe("dayByHand and byHandList", () => {
  const KITA = { de: "Kita", en: "Daycare" };
  const SCHOOL = { de: "Schule", en: "School" };
  const LONG = "ä".repeat(99) + "😀" + "b".repeat(20);
  const range = (from: string, to: string) => ({ type: "range", from: { type: "once", date: from }, to: { type: "once", date: to } });
  /**
   * The example plan with notes (a short one, a long line, two lines, one before the period), overrides (240 with
   * the free part at the start on a Monday the rules give 480, one before the period) and two time-off needs whose
   * `except` dates repeat a day across entries, one before and one after the period, plus an Info entry with an
   * `except` date that no row shows.
   */
  const text = (() => {
    const file = JSON.parse(example) as {
      sources: Record<string, unknown>[];
      plan: { overrides: unknown[]; notes: unknown[] };
    };
    file.plan.notes = [
      { date: "2026-12-30", text: "Alt" },
      { date: "2027-05-07", text: "Brückentag" },
      { date: "2027-06-14", text: LONG },
      { date: "2027-06-15", text: "Arzt\nZahnarzt um 9" },
    ];
    file.plan.overrides = [
      { date: "2026-12-30", required: "0" },
      { date: "2027-06-14", required: "1/2", part: "start" },
    ];
    const project = file.sources.find((s) => s["id"] === "project") as { entries: Record<string, unknown>[] };
    const [projectEntry] = project.entries;
    if (!projectEntry) throw new Error("No project entry");
    projectEntry["except"] = ["2027-09-07"];
    file.sources.push(
      {
        id: "kita",
        name: KITA,
        type: "needed",
        color: { slot: "accent-1" },
        visible: true,
        entries: [
          { match: range("2027-06-01", "2027-06-30"), except: ["2027-06-16", "2027-06-14", "2026-12-30"] },
          { match: range("2027-06-10", "2027-06-20"), except: ["2027-06-14"] },
        ],
      },
      {
        id: "school",
        name: SCHOOL,
        type: "needed",
        color: { slot: "accent-4" },
        visible: true,
        entries: [
          { match: range("2027-06-01", "2027-06-30"), except: ["2027-06-14"] },
          { match: range("2027-12-01", "2028-01-31"), except: ["2028-01-03"] },
        ],
      },
    );
    return JSON.stringify(file);
  })();
  const opened = () => {
    const session = new Session();
    const state = openPlan(session, text, false);
    return { session, state };
  };
  const ruleSetOnScreen = () => {
    const session = new Session();
    expect(session.open(ruleSetText, false).kind).toBe("ruleSet");
    session.editRuleSet(2027);
    return session;
  };

  it("dayByHand on a day without a note or an override gives only the computed value", () => {
    const { session, state } = opened();
    const day = state.result.days.find((d) => d.day === june(16));
    if (!day) throw new Error("No such day");
    const answer = respond(session, { id: 1, type: "dayByHand", day: june(16) });
    expect(answer).toEqual({ id: 1, type: "dayByHand", dayByHand: { computed: { required: day.required.value, free: day.required.freePart } } });
  });

  it("dayByHand gives the override and the value the rules give without it", () => {
    const { session } = opened();
    expect(session.dayByHand(june(14))).toEqual({ note: LONG, override: { required: 240, part: "start" }, computed: { required: 480, free: "end" } });
    session.edit({ kind: "override", day: june(15), required: 0 }, { de: "", en: "" });
    expect(session.dayByHand(june(15))).toEqual({ note: "Arzt\nZahnarzt um 9", override: { required: 0, part: "end" }, computed: { required: 480, free: "end" } });
    expect(session.dayByHand(dayFromYmd(2027, 5, 7))).toMatchObject({ note: "Brückentag" });
    expect(session.dayByHand(dayFromYmd(2027, 5, 7))).not.toHaveProperty("override");
  });

  it("dayByHand refuses a day outside the period and a rule set", () => {
    const { session } = opened();
    expect(respond(session, { id: 1, type: "dayByHand", day: dayFromYmd(2026, 12, 30) })).toMatchObject({ id: 1, type: "failed" });
    expect(respond(session, { id: 2, type: "dayByHand", day: dayFromYmd(2028, 1, 1) })).toMatchObject({ id: 2, type: "failed" });
    const answer = respond(ruleSetOnScreen(), { id: 3, type: "dayByHand", day: june(14) });
    expect(answer).toMatchObject({ id: 3, type: "failed" });
    expect(answer).not.toHaveProperty("edit");
  });

  it("byHandList gives the rows by day, then note, override and exception in source order, the exceptions outside the period too", () => {
    const { session } = opened();
    const answer = respond(session, { id: 1, type: "byHandList" });
    expect(answer).toEqual({
      id: 1,
      type: "byHandList",
      list: {
        moreExceptions: 0,
        rows: [
        { kind: "note", day: dayFromYmd(2026, 12, 30), inPeriod: false, text: "Alt", cut: false },
        { kind: "override", day: dayFromYmd(2026, 12, 30), inPeriod: false, required: 0, part: "end" },
        { kind: "exception", day: dayFromYmd(2026, 12, 30), inPeriod: false, sourceId: "kita", name: KITA },
        { kind: "note", day: dayFromYmd(2027, 5, 7), inPeriod: true, text: "Brückentag", cut: false },
        { kind: "note", day: june(14), inPeriod: true, text: "ä".repeat(99) + "😀", cut: true },
        { kind: "override", day: june(14), inPeriod: true, required: 240, part: "start", computed: 480 },
        { kind: "exception", day: june(14), inPeriod: true, sourceId: "kita", name: KITA },
        { kind: "exception", day: june(14), inPeriod: true, sourceId: "school", name: SCHOOL },
        { kind: "note", day: june(15), inPeriod: true, text: "Arzt", cut: true },
        { kind: "exception", day: june(16), inPeriod: true, sourceId: "kita", name: KITA },
        { kind: "exception", day: dayFromYmd(2028, 1, 3), inPeriod: false, sourceId: "school", name: SCHOOL },
        ],
      },
    });
  });

  it("byHandList gives at most 2000 exception rows, those inside the period first by date, and counts the rest", () => {
    // Seven time-off needs over 2027, each with every day of the period in `except` (365), and one date after the
    // period: 2555 exceptions inside the period take the bound, and the rest counts the seven outside it too.
    const file = JSON.parse(text) as { sources: Record<string, unknown>[] };
    const year = Array.from({ length: 365 }, (_, i) => isoFromDay(dayFromYmd(2027, 1, 1) + i));
    const needs = Array.from({ length: 7 }, (_, i) => ({
      id: `need${String(i)}`,
      name: `Need ${String(i)}`,
      type: "needed",
      color: { slot: "accent-1" },
      visible: true,
      entries: [{ match: range("2027-01-01", "2027-12-31"), except: year }, { match: range("2028-01-01", "2028-01-31"), except: ["2028-01-10"] }],
    }));
    file.sources = [...file.sources.filter((s) => s["type"] !== "needed"), ...needs];
    const session = new Session();
    openPlan(session, JSON.stringify(file), false);
    const { rows, moreExceptions } = session.byHandList();
    const exceptions = rows.filter((row) => row.kind === "exception");
    expect(exceptions).toHaveLength(2000);
    expect(moreExceptions).toBe(562);
    expect(exceptions.every((row) => row.inPeriod)).toBe(true);
    expect(exceptions[0]).toEqual({ kind: "exception", day: dayFromYmd(2027, 1, 1), inPeriod: true, sourceId: "need0", name: "Need 0" });
    // The 2000th row: day 285 of the year (1999 / 7), the fifth source (1999 % 7).
    expect(exceptions[1999]).toEqual({ kind: "exception", day: dayFromYmd(2027, 1, 1) + 285, inPeriod: true, sourceId: "need4", name: "Need 4" });
    // Notes and overrides stay, all of them.
    expect(rows.filter((row) => row.kind !== "exception")).toHaveLength(6);
  });

  it("byHandList lists the exceptions outside the period without one inside it", () => {
    const file = JSON.parse(text) as { sources: Record<string, unknown>[] };
    file.sources = file.sources.filter((s) => s["id"] !== "kita");
    const school = file.sources.find((s) => s["id"] === "school") as { entries: unknown[] };
    school.entries = [{ match: range("2027-12-01", "2028-01-31"), except: ["2028-01-03"] }];
    const session = new Session();
    openPlan(session, JSON.stringify(file), false);
    const { rows, moreExceptions } = session.byHandList();
    expect(rows.filter((row) => row.kind === "exception")).toEqual([
      { kind: "exception", day: dayFromYmd(2028, 1, 3), inPeriod: false, sourceId: "school", name: SCHOOL },
    ]);
    expect(moreExceptions).toBe(0);
  });

  it("byHandList fills the bound with the exceptions outside the period, the earliest first, after those inside", () => {
    // One need with 1990 dates inside 2027 and 20 outside it, ten in 2026 and ten in 2028: all 1990 inside, then the
    // ten of 2026, leave no room for those of 2028, which the count holds.
    const file = JSON.parse(text) as { sources: Record<string, unknown>[] };
    const start = dayFromYmd(2027, 1, 1);
    const inside = Array.from({ length: 365 }, (_, i) => isoFromDay(start + i));
    const before = Array.from({ length: 10 }, (_, i) => isoFromDay(dayFromYmd(2026, 12, 1) + i));
    const after = Array.from({ length: 10 }, (_, i) => isoFromDay(dayFromYmd(2028, 2, 1) + i));
    // 1990 = 5 × 365 + 165: five needs with the whole year, a sixth with 165 days of it and the 20 outside.
    const needs = Array.from({ length: 6 }, (_, i) => ({
      id: `need${String(i)}`,
      name: `Need ${String(i)}`,
      type: "needed",
      color: { slot: "accent-1" },
      visible: true,
      entries: [{ match: range("2027-01-01", "2027-12-31"), except: i < 5 ? inside : [...after, ...inside.slice(0, 165), ...before] }],
    }));
    file.sources = [...file.sources.filter((s) => s["type"] !== "needed"), ...needs];
    const session = new Session();
    openPlan(session, JSON.stringify(file), false);
    const { rows, moreExceptions } = session.byHandList();
    const exceptions = rows.filter((row) => row.kind === "exception");
    expect(exceptions).toHaveLength(2000);
    expect(exceptions.filter((row) => row.inPeriod)).toHaveLength(1990);
    // The rows come in date order: the ten of December 2026 first, then the year.
    expect(exceptions.slice(0, 10).map((row) => [row.day, row.inPeriod])).toEqual(before.map((_, i) => [dayFromYmd(2026, 12, 1) + i, false]));
    expect(exceptions[10]).toEqual({ kind: "exception", day: start, inPeriod: true, sourceId: "need0", name: "Need 0" });
    expect(exceptions.some((row) => row.day >= dayFromYmd(2028, 1, 1))).toBe(false);
    expect(moreExceptions).toBe(10);
  });

  it("byHandList cuts a note only when more follows its first 100 code points", () => {
    const { session } = opened();
    const NONE = { de: "", en: "" };
    session.edit({ kind: "note", day: june(21), text: "x".repeat(100) }, NONE);
    session.edit({ kind: "note", day: june(22), text: "x".repeat(101) }, NONE);
    session.edit({ kind: "note", day: june(23), text: "x".repeat(100) + "\ny" }, NONE);
    const notes = session.byHandList().rows.filter((row) => row.kind === "note" && row.day >= june(21));
    expect(notes).toEqual([
      { kind: "note", day: june(21), inPeriod: true, text: "x".repeat(100), cut: false },
      { kind: "note", day: june(22), inPeriod: true, text: "x".repeat(100), cut: true },
      { kind: "note", day: june(23), inPeriod: true, text: "x".repeat(100), cut: true },
    ]);
  });

  it("byHandList takes a hand-written note's first line after trimming", () => {
    const file = JSON.parse(text) as { plan: { notes: unknown[] } };
    file.plan.notes = [
      { date: "2027-06-21", text: "\n\n  Arzt\nZahnarzt" },
      { date: "2027-06-22", text: "Termin\n \n" },
      { date: "2027-06-23", text: "\r\nKita zu" },
    ];
    const session = new Session();
    openPlan(session, JSON.stringify(file), false);
    expect(session.byHandList().rows.filter((row) => row.kind === "note")).toEqual([
      { kind: "note", day: june(21), inPeriod: true, text: "Arzt", cut: true },
      { kind: "note", day: june(22), inPeriod: true, text: "Termin", cut: false },
      { kind: "note", day: june(23), inPeriod: true, text: "Kita zu", cut: false },
    ]);
  });

  it("byHandList follows the edits and is refused for a rule set", () => {
    const { session } = opened();
    session.edit({ kind: "needExceptionRemove", day: june(14), sourceId: "kita" }, { de: "", en: "" });
    expect(session.byHandList().rows.filter((row) => row.kind === "exception" && row.day === june(14))).toEqual([
      { kind: "exception", day: june(14), inPeriod: true, sourceId: "school", name: SCHOOL },
    ]);
    const answer = respond(ruleSetOnScreen(), { id: 1, type: "byHandList" });
    expect(answer).toMatchObject({ id: 1, type: "failed" });
    expect(answer).not.toHaveProperty("edit");
  });
});
