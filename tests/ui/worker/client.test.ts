// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it, vi } from "vitest";
import { EngineError, startEngine, type EngineWorker } from "../../../src/ui/worker/client.ts";
import type { NewSetup, NextSetup, PersonalSetup } from "../../../src/engine/file/new.ts";
import type { Hint, OpenedFile, OpenList, PlanState, Request, Response, SetupData } from "../../../src/ui/worker/protocol.ts";

/** Node's structured clone, which throws for what `postMessage` can't send (the tests have no DOM types). */
const clone = (globalThis as unknown as { structuredClone: <T>(value: T) => T }).structuredClone;

/** A response without its id, each member of the union on its own, so a type with two shapes keeps both. */
type Answer = Response extends infer R ? (R extends unknown ? Omit<R, "id"> : never) : never;

/** A worker that keeps every request until the test answers it. */
class FakeWorker implements EngineWorker {
  onmessage: ((event: { readonly data: Response }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onmessageerror: ((event: unknown) => void) | null = null;
  readonly received: Request[] = [];
  terminated = false;
  /** The next postMessage calls that throw, like a DataCloneError. */
  failing = 0;
  readonly url: string;
  constructor(url: string) {
    this.url = url;
  }
  postMessage(message: Request): void {
    if (this.failing > 0) {
      this.failing--;
      throw new Error("DataCloneError");
    }
    // Like structured cloning: a later change of the caller's objects doesn't reach the worker.
    this.received.push(clone(message));
  }
  terminate(): void {
    this.terminated = true;
  }
  /** Answers the request with this id. */
  answer(id: number, response?: Answer): void {
    const request = this.received.find((r) => r.id === id);
    if (!request) throw new Error(`No request ${id}`);
    const data = { id, ...(response ?? defaultAnswer(request)) } as Response;
    this.onmessage?.({ data });
  }
  /** Fails like a worker whose script throws. */
  fail(): void {
    this.onerror?.({});
  }
  /** Sends a raw response, whatever its id. */
  send(data: Response): void {
    this.onmessage?.({ data });
  }
  ids(type?: Request["type"]): number[] {
    return this.received.filter((r) => type === undefined || r.type === type).map((r) => r.id);
  }
}

const state = (planned: number): PlanState => ({ result: { totals: { planned } } }) as unknown as PlanState;
const hint = (days: number): Hint => ({ days, cost: days * 480, remaining: 0, stretch: undefined });

const emptyList: OpenList = { entries: [], total: 0, counts: { error: 0, warning: 0, info: 0 } };
const setupData: SetupData = { countries: [] };
const SETUP: NewSetup = {
  country: "DE",
  state: "BY",
  options: { augsburg: true },
  week: { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 },
  minUnit: 240,
  range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
  allowance: 30 * 480,
  eves: { christmasEve: { de: "Heiligabend", en: "Christmas Eve" }, newYearsEve: "Silvester" },
};
const opened = (planned: number): OpenedFile => ({ kind: "plan", state: state(planned), list: emptyList });
const ruleSetOpened: OpenedFile = {
  kind: "ruleSet",
  list: emptyList,
  ruleSet: { country: "DE", state: "BY", week: [{ from: 0, required: SETUP.week }], minUnit: 240 },
};
const PERSONAL: PersonalSetup = { range: SETUP.range, allowance: SETUP.allowance, options: { augsburg: true } };
const NEXT: NextSetup = { range: { from: { year: 2028, month: 1 }, to: { year: 2028, month: 12 } }, allowance: 30 * 480, previousName: { de: "Vorjahr", en: "Previous year" } };

function defaultAnswer(request: Request): Answer {
  if (request.type === "preview") return { type: "hint", hint: hint(request.changes.length) };
  if (request.type === "open" || request.type === "create" || request.type === "plan" || request.type === "editRuleSet") return { type: "opened", opened: opened(request.id) };
  if (request.type === "next") return { type: "nextFile", text: `next ${String(request.id)}` };
  if (request.type === "setupData") return { type: "setupData", data: setupData };
  return { type: "state", state: state(request.id) };
}

function setUp(onDeath?: (error: Error) => void): { engine: ReturnType<typeof startEngine>; worker: () => FakeWorker } {
  let worker: FakeWorker | undefined;
  const engine = startEngine("/* worker */", (url) => (worker = new FakeWorker(url)), onDeath);
  return {
    engine,
    worker: () => {
      if (!worker) throw new Error("The worker wasn't started");
      return worker;
    },
  };
}

/** Node's URL, typed only as far as the tests need it (the tests have no DOM or Node types). */
const nodeUrl = (globalThis as unknown as { URL: { revokeObjectURL(url: string): void } }).URL;

const day = (n: number): { day: number; take: 480 } => ({ day: n, take: 480 });

describe("startEngine", () => {
  it("starts the worker from a blob URL", () => {
    const { engine, worker } = setUp();
    expect(worker().url).toMatch(/^blob:/);
    engine.stop();
    expect(worker().terminated).toBe(true);
  });

  it("drops a preview superseded while another is in flight", async () => {
    // Review Focus 2
    const { engine, worker } = setUp();
    const first = engine.preview([day(1)]);
    const second = engine.preview([day(1), day(2)]);
    const third = engine.preview([day(1), day(2), day(3)]);
    expect(await second).toBeUndefined();
    expect(worker().received.map((r) => r.type)).toEqual(["preview"]);
    worker().answer(worker().ids("preview")[0]!);
    expect(await first).toMatchObject({ days: 1 });
    // Only now the newest waiting preview goes out.
    const previews = worker().received.filter((r) => r.type === "preview");
    expect(previews.map((r) => (r.type === "preview" ? r.changes.length : 0))).toEqual([1, 3]);
    worker().answer(worker().ids("preview")[1]!);
    expect(await third).toMatchObject({ days: 3 });
  });

  it("drops a hint that arrives after a newer apply", async () => {
    // Review Focus 2
    const { engine, worker } = setUp();
    const preview = engine.preview([day(1)]);
    const waiting = engine.preview([day(2)]);
    const applied = engine.apply([day(5)]);
    // The waiting preview was asked for before the apply: it is never sent.
    expect(await waiting).toBeUndefined();
    expect(worker().received.map((r) => r.type)).toEqual(["preview", "apply"]);
    const [previewId, applyId] = worker().ids();
    worker().answer(previewId!);
    worker().answer(applyId!);
    expect(await preview).toBeUndefined();
    expect(await applied).toMatchObject({ result: { totals: { planned: applyId } } });
    // A preview after the apply gets its hint again.
    const later = engine.preview([day(3)]);
    worker().answer(worker().ids().at(-1)!);
    expect(await later).toMatchObject({ days: 1 });
  });

  it("resolves requests in send order", async () => {
    const { engine, worker } = setUp();
    const order: string[] = [];
    const track = <T>(name: string, promise: Promise<T>): Promise<T> => promise.then((value) => (order.push(name), value));
    const all = Promise.all([
      track("open", engine.open("{}", false)),
      track("preview", engine.preview([day(1)])),
      track("apply", engine.apply([day(2)])),
      track("undo", engine.undo()),
      track("redo", engine.redo()),
    ]);
    const [open, preview, apply, undo, redo] = worker().ids();
    // Even when answers come out of order, each request resolves after all earlier ones.
    worker().answer(redo!);
    worker().answer(apply!);
    worker().answer(undo!);
    worker().answer(preview!);
    await Promise.resolve();
    expect(order).toEqual([]);
    worker().answer(open!);
    await all;
    expect(order).toEqual(["open", "preview", "apply", "undo", "redo"]);
  });

  it("reports progress without resolving the open", async () => {
    const { engine, worker } = setUp();
    const progress = vi.fn();
    let settled = false;
    const opening = engine.open("{}", false, progress).finally(() => (settled = true));
    const [id] = worker().ids();
    worker().send({ id: id!, type: "progress", done: 1, total: 4 });
    expect(progress).toHaveBeenCalledWith(1, 4);
    await Promise.resolve();
    expect(settled).toBe(false);
    worker().answer(id!);
    expect(await opening).toEqual(opened(id!));
    // Progress after the answer is ignored.
    worker().send({ id: id!, type: "progress", done: 2, total: 4 });
    expect(progress).toHaveBeenCalledTimes(1);
  });

  it("resolves a refused open with its refusal", async () => {
    const { engine, worker } = setUp();
    const opening = engine.open("{", false);
    const refusal = { code: "notJson", data: { line: 1, column: 2 } } as const;
    worker().answer(worker().ids()[0]!, { type: "refused", refusal });
    expect(await opening).toEqual({ kind: "refused", refusal });
  });

  it("sends skip with the open's id while it is pending, and nothing after", async () => {
    const { engine, worker } = setUp();
    engine.skip();
    expect(worker().received).toEqual([]);
    const opening = engine.open("{}", false);
    const [id] = worker().ids();
    engine.skip();
    expect(worker().received.at(-1)).toEqual({ id, type: "skip" });
    worker().answer(id!);
    await opening;
    engine.skip();
    expect(worker().ids("skip")).toEqual([id]);
    // A skip that can't be sent is ignored.
    const second = setUp();
    void second.engine.open("{}", false);
    second.worker().failing = 1;
    expect(() => second.engine.skip()).not.toThrow();
    expect(second.worker().ids("skip")).toEqual([]);
  });

  it("rejects a pending open when stopped, and ignores a later answer", async () => {
    const { engine, worker } = setUp();
    const progress = vi.fn();
    const opening = engine.open("{}", false, progress);
    const [id] = worker().ids();
    engine.stop();
    await expect(opening).rejects.toThrow("The engine was stopped");
    expect(worker().terminated).toBe(true);
    worker().send({ id: id!, type: "progress", done: 1, total: 2 });
    worker().answer(id!);
    expect(progress).not.toHaveBeenCalled();
    await expect(engine.open("{}", false)).rejects.toThrow("The engine was stopped");
    expect(worker().ids("open")).toEqual([id]);
  });

  it("calls onDeath when the worker fails, not when it is stopped", async () => {
    const onDeath = vi.fn();
    const { engine, worker } = setUp(onDeath);
    const opening = engine.open("{}", false);
    worker().fail();
    await expect(opening).rejects.toThrow("The engine worker failed");
    worker().fail();
    worker().onmessageerror?.({});
    engine.stop();
    expect(onDeath).toHaveBeenCalledTimes(1);
    expect(onDeath).toHaveBeenCalledWith(new Error("The engine worker failed"));
    const other = vi.fn();
    const stopped = setUp(other);
    stopped.engine.stop();
    stopped.worker().fail();
    expect(other).not.toHaveBeenCalled();
  });

  it("rejects a second open without sending it", async () => {
    const { engine, worker } = setUp();
    const first = engine.open("{}", false);
    await expect(engine.open("[]", false)).rejects.toThrow("This engine has already opened a file");
    expect(worker().ids("open")).toEqual([1]);
    worker().answer(1);
    expect(await first).toEqual(opened(1));
    // Also after the first open is answered.
    await expect(engine.open("[]", false)).rejects.toThrow("This engine has already opened a file");
    expect(worker().ids("open")).toEqual([1]);
  });

  it("rejects a failed request with its message", async () => {
    const { engine, worker } = setUp();
    const applied = engine.apply([]);
    worker().answer(worker().ids()[0]!, { type: "failed", message: "No plan is open" });
    await expect(applied).rejects.toThrow("No plan is open");
    await expect(applied).rejects.toBeInstanceOf(EngineError);
    await expect(applied).rejects.toMatchObject({ reason: undefined });
  });

  it("rejects a failure with its reason", async () => {
    const { engine, worker } = setUp();
    const next = engine.next(NEXT, false);
    worker().answer(1, { type: "failed", message: "The sources have too many days for the new period", reason: "sourceDays" });
    await expect(next).rejects.toBeInstanceOf(EngineError);
    await expect(next).rejects.toMatchObject({ message: "The sources have too many days for the new period", reason: "sourceDays" });
  });

  it("sends an edit with plain copies and resolves with its state and the label of its step", async () => {
    const { engine, worker } = setUp();
    const names = { de: "Projektphase", en: "Project phase" };
    const color = { rgb: "#123abc" };
    const edited = engine.edit({ kind: "sourceColor", id: "project", color }, names);
    // A later change of the caller's objects doesn't reach the worker.
    color.rgb = "#000000";
    names.de = "Anders";
    expect(worker().received).toEqual([
      { id: 1, type: "edit", edit: { kind: "sourceColor", id: "project", color: { rgb: "#123abc" } }, names: { de: "Projektphase", en: "Project phase" } },
    ]);
    worker().answer(1, { type: "state", state: state(1), step: { kind: "sourceColor", name: { de: "Projektphase", en: "Project phase" } } });
    expect(await edited).toEqual({ state: state(1), step: { kind: "sourceColor", name: { de: "Projektphase", en: "Project phase" } } });
  });

  it("sends a settings check with a plain copy and resolves with its consequences", async () => {
    const { engine, worker } = setUp();
    const range = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 6 } };
    const checked = engine.settingsCheck({ kind: "settings", range, minUnit: 480 });
    range.to.month = 12;
    expect(worker().received).toEqual([{ id: 1, type: "settingsCheck", edit: { kind: "settings", range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 6 } }, minUnit: 480 } }]);
    worker().answer(1, { type: "settingsCheck", outside: 3, offUnit: [10, 11], offUnitCount: 2, freeDays: 4 });
    expect(await checked).toEqual({ outside: 3, offUnit: [10, 11], offUnitCount: 2, freeDays: 4 });
  });

  it("rejects a refused settings check with its reason", async () => {
    const { engine, worker } = setUp();
    const checked = engine.settingsCheck({ kind: "settings", minUnit: 7 });
    worker().answer(1, { type: "failed", message: "The smallest leave unit must divide a day", edit: "minUnit" });
    await expect(checked).rejects.toBeInstanceOf(EngineError);
    await expect(checked).rejects.toMatchObject({ edit: "minUnit", reason: undefined });
  });

  it("sends an iCal read with plain copies and resolves with the groups or the refusal", async () => {
    const { engine, worker } = setUp();
    const halves = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } };
    const from = { year: 2027, month: 1 };
    const read = engine.icsRead({ text: "BEGIN:VCALENDAR", zone: "Europe/Berlin", from, halves });
    // A later change of the caller's objects doesn't reach the worker.
    from.month = 6;
    halves.morning.to = 700;
    const again = engine.icsRead({ zone: "Europe/Berlin", halves });
    expect(worker().received).toEqual([
      {
        id: 1,
        type: "icsRead",
        text: "BEGIN:VCALENDAR",
        zone: "Europe/Berlin",
        from: { year: 2027, month: 1 },
        halves: { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } },
      },
      { id: 2, type: "icsRead", zone: "Europe/Berlin", halves: { morning: { from: 480, to: 700 }, afternoon: { from: 750, to: 990 } } },
    ]);
    const group = { name: "Ferien", count: 1, first: 10, last: 12, timed: false, expanded: false, suggested: "full", repeats: false } as const;
    worker().answer(1, { type: "icsRead", calendarName: "Kalender", groups: [group], skipped: [] });
    worker().answer(2, { type: "icsRefused", refusal: "tooManyEvents" });
    expect(await read).toEqual({ ok: true, calendarName: "Kalender", groups: [group], skipped: [] });
    expect(await again).toEqual({ ok: false, refusal: "tooManyEvents" });
    const own = engine.icsRead({ text: "BEGIN:VCALENDAR", zone: "UTC", halves: { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } } });
    worker().answer(3, { type: "icsRead", own: true, groups: [group], skipped: [] });
    expect(await own).toEqual({ ok: true, own: true, groups: [group], skipped: [] });
  });

  it("sends an iCal add with plain copies, resolves with its state and rejects a refusal with its reason", async () => {
    const { engine, worker } = setUp();
    const choices = [{ name: "Ferien", extent: "start" as const }];
    const setup = { type: "holiday" as const, name: "Ferien", color: { slot: "accent-1" as const } };
    const names = { de: "Ferien", en: "Holidays" };
    const added = engine.icsAdd(choices, setup, names);
    choices[0]!.name = "Anders";
    setup.name = "Anders";
    names.en = "Other";
    expect(worker().received).toEqual([
      {
        id: 1,
        type: "icsAdd",
        choices: [{ name: "Ferien", extent: "start" }],
        setup: { type: "holiday", name: "Ferien", color: { slot: "accent-1" } },
        names: { de: "Ferien", en: "Holidays" },
      },
    ]);
    worker().answer(1);
    expect(await added).toEqual(state(1));
    const refused = engine.icsAdd(choices, setup, names);
    worker().answer(2, { type: "failed", message: "A source needs a name", edit: "name" });
    await expect(refused).rejects.toBeInstanceOf(EngineError);
    await expect(refused).rejects.toMatchObject({ edit: "name", reason: undefined });
  });

  it("reads another plan, resolves with its read or its refusal", async () => {
    const { engine, worker } = setUp();
    const read = engine.otherPlanRead("{ plan }", "Urlaub");
    const refused = engine.otherPlanRead("{", "Urlaub");
    expect(worker().received).toEqual([
      { id: 1, type: "otherPlanRead", text: "{ plan }", unnamed: "Urlaub" },
      { id: 2, type: "otherPlanRead", text: "{", unnamed: "Urlaub" },
    ]);
    const plan = { id: "other", name: "Other", revision: 2 };
    const period = { from: { year: 2026, month: 1 }, to: { year: 2026, month: 12 } };
    const notices = [{ code: "olderRevision", previousRevision: 3 }] as const;
    worker().answer(1, { type: "otherPlanRead", plan, period, notices, days: 4, existing: { id: "urlaub", name: "Urlaub" } });
    worker().answer(2, { type: "otherPlanRefused", refusal: { code: "notJson", data: { line: 1, column: 2 } } });
    expect(await read).toEqual({ ok: true, plan, period, notices, days: 4, existing: { id: "urlaub", name: "Urlaub" } });
    expect(await refused).toEqual({ ok: false, refusal: { code: "notJson", data: { line: 1, column: 2 } } });
    const without = engine.otherPlanRead("{ plan }", "Urlaub");
    worker().answer(3, { type: "otherPlanRead", plan, period, notices: [], days: 0 });
    expect(await without).toEqual({ ok: true, plan, period, notices: [], days: 0 });
    const edited = engine.otherPlanRead("BEGIN:VCALENDAR", "Urlaub");
    worker().answer(4, { type: "otherPlanRead", plan, period, notices: [], days: 2, changed: 3 });
    expect(await edited).toEqual({ ok: true, plan, period, notices: [], days: 2, changed: 3 });
    const notOwn = engine.otherPlanRead("BEGIN:VCALENDAR", "Urlaub");
    worker().answer(5, { type: "otherPlanRefused", refusal: { code: "notOwnIcs" } });
    expect(await notOwn).toEqual({ ok: false, refusal: { code: "notOwnIcs" } });
  });

  it("reads a rule set for an update and resolves with its view and check, its refused rows or the file's refusal", async () => {
    const { engine, worker } = setUp();
    const read = engine.ruleSetRead("{ rules }");
    const limited = engine.ruleSetRead("{ big }");
    const refused = engine.ruleSetRead("{ plan }");
    expect(worker().received).toEqual([
      { id: 1, type: "ruleSetRead", text: "{ rules }" },
      { id: 2, type: "ruleSetRead", text: "{ big }" },
      { id: 3, type: "ruleSetRead", text: "{ plan }" },
    ]);
    const view = {
      ruleSet: { id: "rules", name: "Beispiel GmbH", revision: 3 },
      planRuleSet: undefined,
      relation: "other",
      recordable: false,
      rows: [],
      unchanged: 0,
    } as const;
    const check = { before: 4800, after: 4320, freeDays: 1, offUnit: [], offUnitCount: 0 };
    worker().answer(1, { type: "ruleSetRead", view, check });
    worker().answer(2, { type: "ruleSetRead", view, refused: "fileBytes" });
    worker().answer(3, { type: "ruleSetRefused", refusal: { code: "notRuleSet" } });
    expect(await read).toEqual({ ok: true, view, check });
    expect(await limited).toEqual({ ok: true, view, refused: "fileBytes" });
    expect(await refused).toEqual({ ok: false, refusal: { code: "notRuleSet" } });
  });

  it("sends a rule set check and update with plain copies of the chosen rows, and rejects a refusal with its reason", async () => {
    const { engine, worker } = setUp();
    const chosen: `rule:${string}`[] = ["rule:a", "rule:b"];
    const checked = engine.ruleSetCheck(chosen);
    const updated = engine.ruleSetUpdate(chosen);
    chosen.push("rule:c");
    expect(worker().received).toEqual([
      { id: 1, type: "ruleSetCheck", chosen: ["rule:a", "rule:b"] },
      { id: 2, type: "ruleSetUpdate", chosen: ["rule:a", "rule:b"] },
    ]);
    worker().answer(1, { type: "ruleSetCheck", before: 4800, after: 4320, freeDays: 2, offUnit: [10], offUnitCount: 1 });
    worker().answer(2);
    expect(await checked).toEqual({ before: 4800, after: 4320, freeDays: 2, offUnit: [10], offUnitCount: 1 });
    expect(await updated).toEqual(state(2));
    const refusedCheck = engine.ruleSetCheck([]);
    const refusedUpdate = engine.ruleSetUpdate(["rule:a"]);
    worker().answer(3, { type: "failed", message: "Too many rules", edit: "rules" });
    worker().answer(4, { type: "failed", message: "No rule set is kept" });
    await expect(refusedCheck).rejects.toMatchObject({ edit: "rules", reason: undefined });
    await expect(refusedUpdate).rejects.toBeInstanceOf(EngineError);
    await expect(refusedUpdate).rejects.toMatchObject({ edit: undefined });
  });

  it("ruleSetText sends a plain copy of the choice, resolves with the text and the name and makes no hint stale", async () => {
    const { engine, worker } = setUp();
    const inFlight = engine.preview([day(1)]);
    const waiting = engine.preview([day(2)]);
    const choice = { keepPlace: true, sources: ["ferien"], templates: [] as string[] };
    const written = engine.ruleSetText(choice);
    choice.sources.push("kita");
    expect(worker().received[1]).toEqual({ id: 2, type: "ruleSetText", choice: { keepPlace: true, sources: ["ferien"], templates: [] } });
    worker().answer(1);
    worker().answer(2, { type: "ruleSetText", text: "RULES", name: { de: "Beispiel GmbH", en: "Example Ltd" } });
    expect(await inFlight).toBeDefined();
    expect(await written).toEqual({ text: "RULES", name: { de: "Beispiel GmbH", en: "Example Ltd" } });
    const unnamed = engine.ruleSetText(choice);
    worker().answer(4, { type: "ruleSetText", text: "RULES", name: undefined });
    worker().answer(3);
    expect(await waiting).toBeDefined();
    expect(await unnamed).toEqual({ text: "RULES", name: undefined });
  });

  it("dayByHand and byHandList send the request, resolve with the answer and make no hint stale", async () => {
    const { engine, worker } = setUp();
    const inFlight = engine.preview([day(1)]);
    const waiting = engine.preview([day(2)]);
    const asked = engine.dayByHand(12_000);
    const listed = engine.byHandList();
    expect(worker().received[1]).toEqual({ id: 2, type: "dayByHand", day: 12_000 });
    expect(worker().received[2]).toEqual({ id: 3, type: "byHandList" });
    const dayByHand = { note: "Arzt", override: { required: 240, part: "start" }, computed: { required: 480, free: "end" } } as const;
    const list = { rows: [{ kind: "note", day: 12_000, inPeriod: true, text: "Arzt", cut: false }], moreExceptions: 3 } as const;
    worker().answer(1);
    worker().answer(2, { type: "dayByHand", dayByHand });
    worker().answer(3, { type: "byHandList", list });
    expect(await inFlight).toBeDefined();
    expect(await asked).toEqual(dayByHand);
    expect(await listed).toEqual(list);
    worker().answer(4);
    expect(await waiting).toBeDefined();
    const refused = engine.dayByHand(1);
    worker().answer(5, { type: "failed", message: "The day lies outside the plan period" });
    await expect(refused).rejects.toBeInstanceOf(EngineError);
  });

  it("sends another plan's add and replace with plain copies, resolves with the state and rejects a refusal with its reason", async () => {
    const { engine, worker } = setUp();
    const setup = { name: "Urlaub 2027", color: { slot: "accent-4" } };
    const names = { de: "Urlaub 2027", en: "Leave 2027" };
    const added = engine.otherPlanAdd(setup, names);
    const replaced = engine.otherPlanReplace("urlaub-2027", names);
    setup.name = "Anders";
    setup.color.slot = "accent-1";
    names.en = "Other";
    expect(worker().received).toEqual([
      { id: 1, type: "otherPlanAdd", setup: { name: "Urlaub 2027", color: { slot: "accent-4" } }, names: { de: "Urlaub 2027", en: "Leave 2027" } },
      { id: 2, type: "otherPlanReplace", source: "urlaub-2027", names: { de: "Urlaub 2027", en: "Leave 2027" } },
    ]);
    worker().answer(1);
    worker().answer(2);
    expect(await added).toEqual(state(1));
    expect(await replaced).toEqual(state(2));
    const refused = engine.otherPlanAdd({ name: "", color: { rgb: "#123abc" } }, names);
    expect(worker().received.at(-1)).toMatchObject({ setup: { name: "", color: { rgb: "#123abc" } } });
    worker().answer(3, { type: "failed", message: "A source needs a name", edit: "name" });
    await expect(refused).rejects.toBeInstanceOf(EngineError);
    await expect(refused).rejects.toMatchObject({ edit: "name", reason: undefined });
    const unknown = engine.otherPlanReplace("nope", names);
    worker().answer(4, { type: "failed", message: "Unknown source", edit: "unknownSource" });
    await expect(unknown).rejects.toMatchObject({ edit: "unknownSource" });
  });

  it("asks an open plan's engine for the setup data", async () => {
    const { engine, worker } = setUp();
    const open = engine.open("{}", false);
    const data = engine.setupData();
    expect(worker().received.map((r) => r.type)).toEqual(["open", "setupData"]);
    worker().answer(1);
    worker().answer(2);
    expect(await open).toEqual(opened(1));
    expect(await data).toEqual(setupData);
  });

  it("rejects an exception refused for a full entry with the source it names", async () => {
    const { engine, worker } = setUp();
    const edited = engine.edit({ kind: "needException", day: 9500, sourceIds: ["kita", "schule"] }, { de: "", en: "" });
    worker().answer(1, { type: "failed", message: "An entry of schule already has 400 except dates", edit: "except", sourceId: "schule" });
    await expect(edited).rejects.toBeInstanceOf(EngineError);
    await expect(edited).rejects.toMatchObject({ edit: "except", sourceId: "schule", reason: undefined });
  });

  it("rejects a refused edit with its reason", async () => {
    const { engine, worker } = setUp();
    const edited = engine.edit({ kind: "sourceRemove", id: "nowhere" }, { de: "", en: "" });
    worker().answer(1, { type: "failed", message: "The plan has no source nowhere", edit: "unknownSource" });
    await expect(edited).rejects.toBeInstanceOf(EngineError);
    await expect(edited).rejects.toMatchObject({ message: "The plan has no source nowhere", edit: "unknownSource", reason: undefined, sourceId: undefined });
    // The engine takes the next request.
    const applied = engine.apply([day(1)]);
    worker().answer(2);
    expect(await applied).toEqual(state(2));
  });

  it("resolves undo and redo with the state and the label of the step", async () => {
    const { engine, worker } = setUp();
    const undone = engine.undo();
    const redone = engine.redo();
    worker().answer(1, { type: "state", state: state(1), step: { kind: "settings" } });
    worker().answer(2, { type: "state", state: state(2), step: { kind: "sourceRename", name: { de: "A", en: "B" } } });
    expect(await undone).toEqual({ state: state(1), step: { kind: "settings" } });
    expect(await redone).toEqual({ state: state(2), step: { kind: "sourceRename", name: { de: "A", en: "B" } } });
  });

  it("resolves an undo or a redo answered without a label with step undefined", async () => {
    const { engine, worker } = setUp();
    const undone = engine.undo();
    const redone = engine.redo();
    worker().answer(1, { type: "state", state: state(1) });
    worker().answer(2, { type: "state", state: state(2) });
    expect(await undone).toStrictEqual({ state: state(1), step: undefined });
    expect(await redone).toStrictEqual({ state: state(2), step: undefined });
  });

  it("rejects what is pending when the worker fails or stops", async () => {
    const { engine, worker } = setUp();
    const opened = engine.open("{}", false);
    worker().onerror?.({});
    await expect(opened).rejects.toThrow();
    const again = setUp();
    const undone = again.engine.undo();
    again.engine.stop();
    await expect(undone).rejects.toThrow();
    await expect(again.engine.redo()).rejects.toThrow();
  });
  it("keeps flowing when a message can't be sent", async () => {
    const { engine, worker } = setUp();
    worker().failing = 1;
    await expect(engine.apply([day(1)])).rejects.toThrow("DataCloneError");
    const applied = engine.apply([day(2)]);
    worker().answer(worker().ids("apply")[0]!);
    expect(await applied).toBeDefined();
    // A preview that can't be sent doesn't stay in flight.
    worker().failing = 1;
    await expect(engine.preview([day(3)])).rejects.toThrow("DataCloneError");
    const preview = engine.preview([day(4)]);
    worker().answer(worker().ids("preview")[0]!);
    expect(await preview).toMatchObject({ days: 1 });
  });

  it("rejects a waiting preview that can't be sent after the one in flight", async () => {
    const { engine, worker } = setUp();
    const first = engine.preview([day(1)]);
    const second = engine.preview([day(2)]);
    worker().failing = 1;
    worker().answer(worker().ids("preview")[0]!);
    expect(await first).toMatchObject({ days: 1 });
    await expect(second).rejects.toThrow("DataCloneError");
    const third = engine.preview([day(3)]);
    worker().answer(worker().ids("preview")[1]!);
    expect(await third).toMatchObject({ days: 1 });
  });

  it("sends plain copies of the changes", () => {
    const { engine, worker } = setUp();
    const change = { day: 7, take: 240 as const, part: "start" as const, extra: () => 1 };
    void engine.apply([change, { day: 8, take: 480 }]);
    expect(worker().received[0]).toEqual({ id: 1, type: "apply", changes: [{ day: 7, take: 240, part: "start" }, { day: 8, take: 480 }] });
    expect(Object.keys((worker().received[0] as unknown as { changes: object[] }).changes[1]!)).toEqual(["day", "take"]);
  });

  it("ignores an answer with an unknown or repeated id", async () => {
    const { engine, worker } = setUp();
    const opened = engine.open("{}", false);
    worker().send({ id: 99, type: "state", state: state(99) });
    const [id] = worker().ids();
    worker().answer(id!);
    worker().send({ id: id!, type: "failed", message: "late" });
    expect(await opened).toMatchObject({ kind: "plan", state: { result: { totals: { planned: id } } } });
    const undone = engine.undo();
    worker().answer(worker().ids().at(-1)!);
    expect(await undone).toBeDefined();
  });

  it("resolves a waiting preview with undefined when the worker fails", async () => {
    const { engine, worker } = setUp();
    const first = engine.preview([day(1)]);
    const waiting = engine.preview([day(2)]);
    worker().onerror?.({});
    expect(await waiting).toBeUndefined();
    await expect(first).rejects.toThrow();
  });

  it("drops the hint in flight when undo is sent", async () => {
    // Review Focus 2
    const { engine, worker } = setUp();
    const preview = engine.preview([day(1)]);
    const undone = engine.undo();
    const [previewId, undoId] = worker().ids();
    worker().answer(previewId!);
    worker().answer(undoId!);
    expect(await preview).toBeUndefined();
    expect(await undone).toBeDefined();
  });

  it("save and saved are queued like apply", async () => {
    const { engine, worker } = setUp();
    const order: string[] = [];
    const applied = engine.apply([day(2)]).then((value) => (order.push("apply"), value));
    const saving = engine.save("same").then((value) => (order.push("save"), value));
    expect(worker().received.map((r) => r.type)).toEqual(["apply", "save"]);
    expect(worker().received[1]).toMatchObject({ type: "save", mode: "same" });
    const [applyId, saveId] = worker().ids();
    const written = { text: "{}\n", fileId: "test-plan", revision: 5, fingerprint: "1:0123456789abcdef", token: 1 };
    worker().answer(saveId!, { type: "written", written });
    await Promise.resolve();
    expect(order).toEqual([]);
    worker().answer(applyId!);
    expect(await saving).toEqual(written);
    await applied;
    expect(order).toEqual(["apply", "save"]);
    const committed = engine.saved(1);
    expect(worker().received.at(-1)).toMatchObject({ type: "saved", token: 1 });
    worker().answer(worker().ids().at(-1)!);
    expect(await committed).toMatchObject({ result: { totals: { planned: worker().ids().at(-1) } } });
  });

  it("fingerprint is queued like apply", async () => {
    const { engine, worker } = setUp();
    const order: string[] = [];
    const applied = engine.apply([day(2)]).then((value) => (order.push("apply"), value));
    const asked = engine.fingerprint().then((value) => (order.push("fingerprint"), value));
    expect(worker().received[1]).toEqual({ id: 2, type: "fingerprint" });
    const plan = { id: "test-plan", revision: 5, fingerprint: "1:0123456789abcdef" };
    worker().answer(2, { type: "fingerprint", plan });
    await Promise.resolve();
    expect(order).toEqual([]);
    worker().answer(1);
    expect(await asked).toEqual(plan);
    await applied;
    expect(order).toEqual(["apply", "fingerprint"]);
  });

  it("rejects a fingerprint the worker can't answer", async () => {
    const { engine, worker } = setUp();
    const asked = engine.fingerprint();
    worker().answer(1, { type: "failed", message: "No plan is open" });
    await expect(asked).rejects.toThrow("No plan is open");
  });

  it("snapshot is queued like apply", async () => {
    const { engine, worker } = setUp();
    const order: string[] = [];
    const applied = engine.apply([day(2)]).then((value) => (order.push("apply"), value));
    const asked = engine.snapshot().then((value) => (order.push("snapshot"), value));
    expect(worker().received[1]).toEqual({ id: 2, type: "snapshot" });
    const snapshot = { text: "{}\n", changed: true, base: { id: "test-plan", revision: 5, fingerprint: "1:0123456789abcdef" } };
    worker().answer(2, { type: "snapshot", snapshot });
    await Promise.resolve();
    expect(order).toEqual([]);
    worker().answer(1);
    expect(await asked).toEqual(snapshot);
    await applied;
    expect(order).toEqual(["apply", "snapshot"]);
  });

  it("rejects a snapshot the worker can't answer, and one after the engine stopped", async () => {
    const { engine, worker } = setUp();
    const asked = engine.snapshot();
    worker().answer(1, { type: "failed", message: "No plan is open" });
    await expect(asked).rejects.toThrow("No plan is open");
    engine.stop();
    await expect(engine.snapshot()).rejects.toThrow("The engine was stopped");
  });

  it("a snapshot and a fingerprint leave the previews before them their hints, and a later apply makes them stale", async () => {
    for (const stale of [false, true]) {
      const { engine, worker } = setUp();
      const order: string[] = [];
      const inFlight = engine.preview([day(1)]);
      const waiting = engine.preview([day(2)]);
      const snapshot = { text: "{}\n", changed: true, base: { id: "test-plan", revision: 5, fingerprint: "1:0123456789abcdef" } };
      const reads = [engine.snapshot().then(() => order.push("snapshot")), engine.fingerprint().then(() => order.push("fingerprint"))];
      void inFlight.then(() => order.push("preview"));
      const applied = stale ? engine.apply([day(3)]) : undefined;
      worker().answer(2, { type: "snapshot", snapshot });
      worker().answer(3, { type: "fingerprint", plan: snapshot.base });
      await Promise.resolve();
      expect(order).toEqual([]);
      worker().answer(1);
      if (stale) {
        worker().answer(4);
        await applied;
        expect([await inFlight, await waiting]).toEqual([undefined, undefined]);
        expect(worker().received.filter(({ type }) => type === "preview")).toHaveLength(1);
      } else {
        expect(worker().received.at(-1)).toMatchObject({ id: 4, type: "preview", changes: [day(2)] });
        worker().answer(4);
        expect(await inFlight).toBeDefined();
        expect(await waiting).toBeDefined();
      }
      await Promise.all(reads);
      expect(order).toEqual(["preview", "snapshot", "fingerprint"]);
    }
  });

  it("setupData and create are queued like apply", async () => {
    const { engine, worker } = setUp();
    const order: string[] = [];
    const data = engine.setupData().then((value) => (order.push("setupData"), value));
    const created = engine.create(SETUP).then((value) => (order.push("create"), value));
    expect(worker().received).toEqual([
      { id: 1, type: "setupData" },
      { id: 2, type: "create", setup: SETUP },
    ]);
    worker().answer(2);
    await Promise.resolve();
    expect(order).toEqual([]);
    worker().answer(1);
    expect(await data).toEqual(setupData);
    expect(await created).toEqual(opened(2));
    expect(order).toEqual(["setupData", "create"]);
  });

  it("rejects a create that failed with its message", async () => {
    const { engine, worker } = setUp();
    const created = engine.create({ ...SETUP, state: "ZZ" });
    worker().answer(1, { type: "failed", message: "Unknown state ZZ", reason: "setup" });
    await expect(created).rejects.toThrow("Unknown state ZZ");
    await expect(created).rejects.toMatchObject({ reason: "setup" });
  });

  it("sends another create after one failed, and none once one succeeded", async () => {
    const { engine, worker } = setUp();
    const failed = engine.create({ ...SETUP, state: "ZZ" });
    // While the first is pending, the engine takes no other.
    await expect(engine.create(SETUP)).rejects.toThrow("This engine has already opened a file");
    worker().answer(1, { type: "failed", message: "Unknown state ZZ", reason: "setup" });
    await expect(failed).rejects.toThrow("Unknown state ZZ");
    // The worker clears before it builds, so a failed create left nothing open: the retry is sent.
    const retry = engine.create(SETUP);
    expect(worker().ids()).toEqual([1, 2]);
    worker().answer(2);
    expect(await retry).toEqual(opened(2));
    await expect(engine.create(SETUP)).rejects.toThrow("This engine has already opened a file");
    await expect(engine.open("{}", false)).rejects.toThrow("This engine has already opened a file");
    expect(worker().ids()).toEqual([1, 2]);
  });

  it("takes one open or create per engine", async () => {
    const { engine, worker } = setUp();
    void engine.create(SETUP);
    await expect(engine.open("{}", false)).rejects.toThrow("This engine has already opened a file");
    await expect(engine.create(SETUP)).rejects.toThrow("This engine has already opened a file");
    expect(worker().ids()).toEqual([1]);
  });

  it("planFromRuleSet and next go through the queue", async () => {
    const { engine, worker } = setUp();
    const order: string[] = [];
    const open = engine.open("{}", false);
    worker().answer(1, { type: "opened", opened: ruleSetOpened });
    expect(await open).toEqual(ruleSetOpened);
    const data = engine.setupData().then((value) => (order.push("setupData"), value));
    const planned = engine.planFromRuleSet(PERSONAL).then((value) => (order.push("plan"), value));
    const next = engine.next(NEXT, true).then((value) => (order.push("next"), value));
    expect(worker().received.slice(1)).toEqual([
      { id: 2, type: "setupData" },
      { id: 3, type: "plan", setup: PERSONAL },
      { id: 4, type: "next", setup: NEXT, include: true },
    ]);
    worker().answer(4, { type: "nextFile", text: "next", left: "sourceDays" });
    worker().answer(3);
    await Promise.resolve();
    expect(order).toEqual([]);
    worker().answer(2);
    expect(await data).toEqual(setupData);
    expect(await planned).toEqual(opened(3));
    expect(await next).toEqual({ text: "next", left: "sourceDays" });
    expect(order).toEqual(["setupData", "plan", "next"]);
  });

  it("plans from a rule set only once, and only after an open resolved with one", async () => {
    const before = setUp();
    void before.engine.open("{}", false);
    // The open isn't answered yet, so the worker has no rule set.
    await expect(before.engine.planFromRuleSet(PERSONAL)).rejects.toThrow("This engine has no rule set to plan from");
    before.worker().answer(1);
    await Promise.resolve();
    // A plan opened: no rule set either.
    await expect(before.engine.planFromRuleSet(PERSONAL)).rejects.toThrow("This engine has no rule set to plan from");
    expect(before.worker().ids()).toEqual([1]);

    const { engine, worker } = setUp();
    const open = engine.open("{}", false);
    worker().answer(1, { type: "opened", opened: ruleSetOpened });
    await open;
    const planned = engine.planFromRuleSet(PERSONAL);
    await expect(engine.planFromRuleSet(PERSONAL)).rejects.toThrow("This engine has no rule set to plan from");
    await expect(engine.open("{}", false)).rejects.toThrow("This engine has already opened a file");
    expect(worker().ids()).toEqual([1, 2]);
    worker().answer(2, { type: "failed", message: "A plan needs a state" });
    await expect(planned).rejects.toThrow("A plan needs a state");
    // A failed plan leaves the rule set in the worker: another try is sent, and once it succeeded no more.
    const retry = engine.planFromRuleSet(PERSONAL);
    expect(worker().ids()).toEqual([1, 2, 3]);
    worker().answer(3);
    expect(await retry).toEqual(opened(3));
    await expect(engine.planFromRuleSet(PERSONAL)).rejects.toThrow("This engine has no rule set to plan from");
    expect(worker().ids()).toEqual([1, 2, 3]);
  });

  it("opens the kept rule set for editing only once, keeps it after a refusal, and takes no plan after it", async () => {
    const before = setUp();
    void before.engine.open("{}", false);
    await expect(before.engine.editRuleSet(2027)).rejects.toThrow("This engine has no rule set to edit");
    expect(before.worker().ids()).toEqual([1]);

    const { engine, worker } = setUp();
    const open = engine.open("{}", false);
    worker().answer(1, { type: "opened", opened: ruleSetOpened });
    await open;
    const editing = engine.editRuleSet(2027);
    expect(worker().received.at(-1)).toEqual({ id: 2, type: "editRuleSet", year: 2027 });
    await expect(engine.editRuleSet(2027)).rejects.toThrow("This engine has no rule set to edit");
    await expect(engine.planFromRuleSet(PERSONAL)).rejects.toThrow("This engine has no rule set to plan from");
    worker().answer(2, { type: "failed", message: "Too many source days", edit: "sourceDays" });
    await expect(editing).rejects.toMatchObject({ edit: "sourceDays" });
    // A refused year leaves the rule set in the worker: another try is sent, and once it succeeded no more.
    const retry = engine.editRuleSet(2026);
    expect(worker().received.at(-1)).toEqual({ id: 3, type: "editRuleSet", year: 2026 });
    worker().answer(3);
    expect(await retry).toEqual(opened(3));
    await expect(engine.editRuleSet(2027)).rejects.toThrow("This engine has no rule set to edit");
    await expect(engine.planFromRuleSet(PERSONAL)).rejects.toThrow("This engine has no rule set to plan from");
    expect(worker().ids()).toEqual([1, 2, 3]);
  });

  it("sends a preview year through the queue, resolves with the state and rejects a refusal with its reason", async () => {
    const { engine, worker } = setUp();
    const shown = engine.previewYear(2028);
    expect(worker().received).toEqual([{ id: 1, type: "previewYear", year: 2028 }]);
    worker().answer(1);
    expect(await shown).toEqual(state(1));
    const refused = engine.previewYear(2029);
    worker().answer(2, { type: "failed", message: "Too many source days", edit: "sourceDays" });
    await expect(refused).rejects.toMatchObject({ edit: "sourceDays" });
  });

  it("sends plain copies of the personal setup and of next year's setup", () => {
    const { engine, worker } = setUp();
    void engine.open("{}", false);
    worker().answer(1, { type: "opened", opened: ruleSetOpened });
    void engine.planFromRuleSet(new Proxy({ ...PERSONAL, extra: () => 1 }, {}));
    void engine.next(new Proxy({ ...NEXT, extra: () => 1 }, {}), false);
    expect(worker().received.slice(1)).toEqual([
      { id: 2, type: "plan", setup: PERSONAL },
      { id: 3, type: "next", setup: NEXT, include: false },
    ]);
  });

  it.each(["saved", "changed", "never"] as const)("sends what is opened: %s", (as) => {
    const { engine, worker } = setUp();
    void engine.open("{}", false, undefined, as);
    expect(worker().received[0]).toEqual({ id: 1, type: "open", text: "{}", example: false, as });
  });

  it("opens a saved file by default", () => {
    const { engine, worker } = setUp();
    void engine.open("{}", true);
    expect(worker().received[0]).toEqual({ id: 1, type: "open", text: "{}", example: true, as: "saved" });
  });

  it("icsEvents is queued like apply, sends plain copies and makes no hint stale", async () => {
    const { engine, worker } = setUp();
    const order: string[] = [];
    const inFlight = engine.preview([day(1)]).then((value) => (order.push("preview"), value));
    const waiting = engine.preview([day(2)]);
    const options = { timed: true, stretches: false, holidays: true };
    const halves = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } };
    const proxied = <T extends object>(value: T): T => new Proxy({ ...value, extra: () => 1 }, {});
    const asked = engine.icsEvents(proxied(options), proxied({ morning: proxied(halves.morning), afternoon: proxied(halves.afternoon) }), "Europe/Berlin")
      .then((value) => (order.push("icsEvents"), value));
    expect(worker().received[1]).toEqual({ id: 2, type: "icsEvents", options, halves, zone: "Europe/Berlin" });
    const made = { plan: { id: "p", revision: 1, period: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } } }, placed: [], zone: "UTC", leftOut: 2, unsaved: true };
    worker().answer(2, { type: "icsEvents", made });
    await Promise.resolve();
    expect(order).toEqual([]);
    worker().answer(1);
    expect(await inFlight).toBeDefined();
    expect(await asked).toEqual(made);
    expect(order).toEqual(["preview", "icsEvents"]);
    worker().answer(3);
    expect(await waiting).toBeDefined();
  });

  it("rejects an icsEvents the worker can't answer, and one after the engine stopped", async () => {
    const { engine, worker } = setUp();
    const ask = () => engine.icsEvents({ timed: false, stretches: false, holidays: false }, { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } }, "UTC");
    const asked = ask();
    worker().answer(1, { type: "failed", message: "No plan is open" });
    await expect(asked).rejects.toThrow("No plan is open");
    engine.stop();
    await expect(ask()).rejects.toThrow("The engine was stopped");
  });

  it("printOverview is queued like apply, sends a plain copy of the ticked ids and makes no hint stale", async () => {
    const { engine, worker } = setUp();
    const order: string[] = [];
    const inFlight = engine.preview([day(1)]).then((value) => (order.push("preview"), value));
    const waiting = engine.preview([day(2)]);
    const ticked = new Proxy(["leave:1", "mandatory:2"], {});
    const asked = engine.printOverview(ticked).then((value) => (order.push("printOverview"), value));
    expect(worker().received[1]).toEqual({ id: 2, type: "printOverview", ticked: ["leave:1", "mandatory:2"] });
    const all = engine.printOverview(undefined);
    expect(worker().received[2]).toEqual({ id: 3, type: "printOverview" });
    const made = { rows: [], lines: [], sum: { leave: 0, mandatory: 0 }, totals: { allowance: 480, planned: 0, remaining: 480 } };
    worker().answer(2, { type: "printOverview", made });
    await Promise.resolve();
    expect(order).toEqual([]);
    worker().answer(1);
    expect(await inFlight).toBeDefined();
    expect(await asked).toEqual(made);
    expect(order).toEqual(["preview", "printOverview"]);
    worker().answer(3, { type: "printOverview", made });
    expect(await all).toEqual(made);
    worker().answer(4);
    expect(await waiting).toBeDefined();
  });

  it("rejects a printOverview the worker can't answer, and one after the engine stopped", async () => {
    const { engine, worker } = setUp();
    const asked = engine.printOverview(undefined);
    worker().answer(1, { type: "failed", message: "No plan is open" });
    await expect(asked).rejects.toThrow("No plan is open");
    engine.stop();
    await expect(engine.printOverview([])).rejects.toThrow("The engine was stopped");
  });

  it("template asks for a template's text and images, resolves undefined for none and makes no hint stale", async () => {
    const { engine, worker } = setUp();
    const inFlight = engine.preview([day(1)]);
    const waiting = engine.preview([day(2)]);
    const found = engine.template("t1");
    const none = engine.template("t2");
    expect(worker().received[1]).toEqual({ id: 2, type: "template", templateId: "t1" });
    const template = { typ: "#let x = 1", images: [{ name: "a.png", type: "image/png", data: "iVBORw0KGgo=" }] } as const;
    worker().answer(1);
    worker().answer(2, { type: "template", template });
    worker().answer(3, { type: "template" });
    expect(await inFlight).toBeDefined();
    expect(await found).toEqual(template);
    expect(await none).toBeUndefined();
    worker().answer(4);
    expect(await waiting).toBeDefined();
  });

  it("sourceIcsEvents is queued like apply, sends plain copies and makes no hint stale", async () => {
    const { engine, worker } = setUp();
    const order: string[] = [];
    const inFlight = engine.preview([day(1)]).then((value) => (order.push("preview"), value));
    const waiting = engine.preview([day(2)]);
    const months = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
    const halves = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } };
    const proxied = <T extends object>(value: T): T => new Proxy({ ...value, extra: () => 1 }, {});
    const asked = engine
      .sourceIcsEvents("kita", proxied({ from: proxied(months.from), to: proxied(months.to) }), proxied({ morning: proxied(halves.morning), afternoon: proxied(halves.afternoon) }), "Europe/Berlin")
      .then((value) => (order.push("sourceIcsEvents"), value));
    expect(worker().received[1]).toEqual({ id: 2, type: "sourceIcsEvents", sourceId: "kita", months, halves, zone: "Europe/Berlin" });
    const made = { source: { id: "kita", type: "needed", name: "Kita" }, planId: "p", placed: [], zone: "Europe/Berlin", unsaved: false } as const;
    worker().answer(2, { type: "sourceIcsEvents", made });
    worker().answer(1);
    expect(await inFlight).toBeDefined();
    expect(await asked).toEqual(made);
    expect(order).toEqual(["preview", "sourceIcsEvents"]);
    worker().answer(3);
    expect(await waiting).toBeDefined();
  });

  it("rejects a sourceIcsEvents the worker refuses with the refusal's code", async () => {
    const { engine, worker } = setUp();
    const halves = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } };
    const asked = engine.sourceIcsEvents("other", { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } }, halves, "UTC");
    worker().answer(1, { type: "failed", message: "Leave from another plan has no calendar file", sourceExport: "otherPlan" });
    await expect(asked).rejects.toMatchObject({ name: "EngineError", sourceExport: "otherPlan" });
  });

  it("sends a plain copy of the setup", () => {
    const { engine, worker } = setUp();
    const proxied = new Proxy({ ...SETUP, extra: () => 1 }, {});
    void engine.create(proxied);
    expect(worker().received[0]).toEqual({ id: 1, type: "create", setup: SETUP });
  });

  it("stops the worker and frees its URL after a worker error", async () => {
    const revoke = vi.spyOn(nodeUrl, "revokeObjectURL");
    const { engine, worker } = setUp();
    const opened = engine.open("{}", false);
    worker().onmessageerror?.({});
    await expect(opened).rejects.toThrow();
    expect(worker().terminated).toBe(true);
    expect(revoke).toHaveBeenCalledWith(worker().url);
    engine.stop();
    expect(revoke).toHaveBeenCalledTimes(1);
    revoke.mockRestore();
  });
});
