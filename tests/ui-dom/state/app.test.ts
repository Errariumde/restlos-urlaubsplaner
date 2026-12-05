// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayFromYmd } from "../../../src/engine/days.ts";
import type { NewSetup, NextSetup, PersonalSetup } from "../../../src/engine/file/new.ts";
import { textFor } from "../../../src/engine/file/text.ts";
import type { Text } from "../../../src/engine/file/types.ts";
import type { FileHandle, FileLike, PickedFile } from "../../../src/ui/files/opening.ts";
import { fileCommands } from "../../../src/ui/files/commands.svelte.ts";
import { ruleSetSteps } from "../../../src/ui/files/new-bases.ts";
import type { RevisionNote, SeenPlan } from "../../../src/ui/files/revisions.ts";
import { download } from "../../../src/ui/files/writing.ts";
import { i18n } from "../../../src/ui/i18n/i18n.svelte.ts";
import type { CopyRow } from "../../../src/ui/recovery/list.ts";
import { webLocks } from "../../../src/ui/recovery/locks.ts";
import type { CopyRecord } from "../../../src/ui/recovery/record.ts";
import { app, LOOK_LIMIT_MS } from "../../../src/ui/state/app.svelte.ts";
import { Revisions } from "../../../src/ui/state/revisions.ts";
import { wrap } from "../../../src/ui/storage/records.ts";
import type { EngineWorker } from "../../../src/ui/worker/client.ts";
import type { Hint, LeaveChange, OpenList, PlanState, Request, Response, RuleSetMeta, SetupData } from "../../../src/ui/worker/protocol.ts";

import bankenText from "../../../examples/rules/banken.regeln.json?raw";
import metallText from "../../../examples/rules/metall-elektro-bw.regeln.json?raw";
import { makeRecovery } from "../recovery/fakes.ts";

/** A response without its id. */
/** A response without its id, each member of the union on its own, so a type with two shapes keeps both. */
type Answer = Response extends infer R ? (R extends unknown ? Omit<R, "id"> : never) : never;

// The tests in tests/ui-dom/ are type-checked with the UI program (tsconfig.ui.json), which has the DOM and Svelte
// types and declares this module (src/ui/vite-env.d.ts). Vitest hoists the mock above the imports.
vi.mock("virtual:restlos-worker", () => ({ default: "/* worker */" }));
// The download needs a document; the tests only see what it was given. Writing through a handle and the save
// picker stay real and run against the fakes below.
vi.mock("../../../src/ui/files/writing.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../src/ui/files/writing.ts")>()),
  download: vi.fn(),
}));

/** A worker that keeps every request until the test answers it. */
class FakeWorker implements EngineWorker {
  static all: FakeWorker[] = [];
  onmessage: ((event: { readonly data: Response }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onmessageerror: ((event: unknown) => void) | null = null;
  readonly received: Request[] = [];
  terminated = false;
  constructor() {
    FakeWorker.all.push(this);
  }
  postMessage(message: Request): void {
    this.received.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }
  opens(): Request[] {
    return this.received.filter((r) => r.type === "open");
  }
  /** Answers the newest request of this type. */
  answer(type: Request["type"], data: Answer): void {
    const request = this.received.findLast((r) => r.type === type);
    if (!request) throw new Error(`No ${type} request`);
    this.onmessage?.({ data: { id: request.id, ...data } });
  }
}

const period = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
const state = (planned: number): PlanState => ({ meta: { period }, result: { totals: { planned } } }) as unknown as PlanState;
const list = (total: number): OpenList => ({ entries: [], total, counts: { error: 0, warning: total, info: 0 } });
const picked = (name: string, size = 10, text: () => Promise<string> = () => Promise.resolve("{}")): PickedFile => ({
  file: { name, size, text } satisfies FileLike,
});
/** Lets the awaited promises in the app run. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

/** Opens a plan file whose list is empty, so it is accepted at once; returns its worker. */
async function openPlan(planned: number, name = "plan.urlaub.json"): Promise<FakeWorker> {
  const opening = app.openFile(picked(name));
  await settle();
  const worker = FakeWorker.all.at(-1)!;
  worker.answer("open", { type: "opened", opened: { kind: "plan", state: state(planned), list: list(0) } });
  await opening;
  return worker;
}

/**
 * `app` is the page's singleton. Each test starts from no plan and no open; only the private current engine of an
 * earlier test survives, and a later acceptance stops that fake worker, which no test looks at again.
 */
beforeEach(() => {
  vi.stubGlobal("Worker", FakeWorker);
  vi.mocked(download).mockClear();
  app.newRun = undefined;
  app.cancelOpen();
  app.cancelNew();
  app.newAnswers = undefined;
  app.newSources = false;
  app.sourcesAfterCreate = undefined;
  app.state = undefined;
  app.file = undefined;
  app.screen = "start";
  app.openFailed = false;
  app.engineError = undefined;
  app.revisions = undefined;
  app.recovery = undefined;
  app.closeRevisionNote();
  FakeWorker.all = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("app.openFile", () => {
  it("starts a fresh worker for every file and never sends an open to the worker with the plan", async () => {
    const first = app.openFile(picked("a.urlaub.json"));
    await settle();
    const [one] = FakeWorker.all;
    one!.answer("open", { type: "opened", opened: { kind: "plan", state: state(1), list: list(0) } });
    await first;
    expect(app.state).toEqual(state(1));
    expect(app.file).toEqual({ name: "a.urlaub.json" });
    expect(app.screen).toBe("main");

    const second = app.openFile(picked("b.urlaub.json"));
    await settle();
    const [, two] = FakeWorker.all;
    expect(two).toBeDefined();
    two!.answer("open", { type: "progress", done: 1, total: 4 });
    expect(app.opening).toEqual({ step: "checking", name: "b.urlaub.json", done: 1, total: 4 });
    two!.answer("open", { type: "opened", opened: { kind: "plan", state: state(2), list: list(3) } });
    await second;
    // The list shows; the plan before stays in its worker until the user accepts.
    expect(app.opening).toMatchObject({ step: "list", kind: "plan" });
    expect(app.state).toEqual(state(1));
    expect(one!.terminated).toBe(false);
    app.acceptOpen();
    expect(app.state).toEqual(state(2));
    expect(app.opening).toBeUndefined();
    expect(one!.terminated).toBe(true);
    expect(two!.terminated).toBe(false);
    // One open per worker, and the changes go to the worker that holds the plan.
    expect(FakeWorker.all.map((worker) => worker.opens().length)).toEqual([1, 1]);
    const applied = app.apply([{ day: 20_100, take: 480 }]);
    expect(two!.received.at(-1)?.type).toBe("apply");
    expect(one!.received.map((r) => r.type)).toEqual(["open"]);
    two!.answer("apply", { type: "state", state: state(3) });
    await applied;
  });

  it("starts nothing while another file opens", async () => {
    const reading = app.openFile(picked("a.urlaub.json", 10, () => new Promise(() => {})));
    await app.openFile(picked("b.urlaub.json"));
    expect(app.opening).toEqual({ step: "reading", name: "a.urlaub.json" });
    expect(FakeWorker.all).toEqual([]);
    app.cancelOpen();
    await Promise.race([reading, settle()]);
  });

  it("refuses a file over the limit plus a byte-order mark without reading it", async () => {
    const text = vi.fn(() => Promise.resolve("{}"));
    await app.openFile(picked("big.urlaub.json", 10_485_764, text));
    expect(text).not.toHaveBeenCalled();
    expect(app.opening).toEqual({ step: "refused", name: "big.urlaub.json", refusal: { code: "tooLarge" } });
    expect(FakeWorker.all).toEqual([]);
  });

  it("stops the new worker on a refusal, on Cancel and when it dies, and keeps the plan", async () => {
    await openPlan(1);
    const before = app.state;
    const refused = app.openFile(picked("bad.urlaub.json"));
    await settle();
    FakeWorker.all[1]!.answer("open", { type: "refused", refusal: { code: "notJson" } });
    await refused;
    expect(app.opening).toEqual({ step: "refused", name: "bad.urlaub.json", refusal: { code: "notJson" } });
    expect(FakeWorker.all[1]!.terminated).toBe(true);
    app.acceptOpen();
    expect(app.opening).toBeUndefined();

    const cancelled = app.openFile(picked("c.urlaub.json"));
    await settle();
    app.cancelOpen();
    await cancelled;
    expect(FakeWorker.all[2]!.terminated).toBe(true);
    expect(app.opening).toBeUndefined();

    const dying = app.openFile(picked("d.urlaub.json"));
    await settle();
    FakeWorker.all[3]!.answer("open", { type: "opened", opened: { kind: "ruleSet", list: list(2), ruleSet: { country: "DE", week: [], minUnit: 480 } } });
    await dying;
    expect(app.opening).toMatchObject({ step: "list", kind: "ruleSet" });
    FakeWorker.all[3]!.onerror?.({});
    expect(app.opening).toEqual({ step: "refused", name: "d.urlaub.json", refusal: { code: "failed" } });
    expect(app.state).toBe(before);
  });

  it("sends skip to the worker of the file that opens", async () => {
    const opening = app.openFile(picked("a.urlaub.json"));
    await settle();
    app.skipCheck();
    const [worker] = FakeWorker.all;
    expect(worker!.received.map((r) => r.type)).toEqual(["open", "skip"]);
    app.cancelOpen();
    await opening;
  });

  it("gives the failed message when the new worker dies while its open is awaited, and keeps the plan", async () => {
    const current = await openPlan(1);
    const opening = app.openFile(picked("d.urlaub.json"));
    await settle();
    const worker = FakeWorker.all.at(-1)!;
    worker.answer("open", { type: "progress", done: 1, total: 4 });
    expect(app.opening).toMatchObject({ step: "checking" });
    worker.onerror?.({});
    await opening;
    expect(app.opening).toEqual({ step: "refused", name: "d.urlaub.json", refusal: { code: "failed" } });
    expect(worker.terminated).toBe(true);
    expect(current.terminated).toBe(false);
    expect(app.state).toEqual(state(1));
    // The dialog's OK only closes it, and a new file opens in a fresh worker again.
    app.acceptOpen();
    expect(app.opening).toBeUndefined();
    await openPlan(2);
    expect(app.state).toEqual(state(2));
  });

  it("ignores progress and the answer of a worker cancelled while checking", async () => {
    await openPlan(1);
    const opening = app.openFile(picked("c.urlaub.json"));
    await settle();
    const worker = FakeWorker.all.at(-1)!;
    worker.answer("open", { type: "progress", done: 1, total: 4 });
    app.cancelOpen();
    expect(worker.terminated).toBe(true);
    expect(app.opening).toBeUndefined();
    worker.answer("open", { type: "progress", done: 2, total: 4 });
    worker.answer("open", { type: "opened", opened: { kind: "plan", state: state(9), list: list(0) } });
    await opening;
    expect(app.opening).toBeUndefined();
    expect(app.state).toEqual(state(1));
  });
});

describe("app.openExample", () => {
  const exampleText = '{"kind":"plan"}';
  beforeEach(() => {
    vi.stubGlobal("document", { getElementById: (id: string) => (id === "example-plan" ? { textContent: exampleText } : null) });
  });

  it("opens the example in a fresh worker without the dialog and stops the worker of the plan before", async () => {
    const current = await openPlan(1);
    const opening = app.openExample();
    const worker = FakeWorker.all.at(-1)!;
    expect(worker).not.toBe(current);
    expect(worker.opens()).toEqual([{ id: 1, type: "open", text: exampleText, example: true, as: "saved" }]);
    expect(current.opens()).toHaveLength(1);
    // Its list doesn't stop it: the example opens without the dialog.
    worker.answer("open", { type: "opened", opened: { kind: "plan", state: state(2), list: list(3) } });
    await opening;
    expect(app.opening).toBeUndefined();
    expect(app.state).toEqual(state(2));
    expect(app.file).toBeUndefined();
    expect(app.screen).toBe("main");
    expect(current.terminated).toBe(true);
    expect(worker.terminated).toBe(false);
  });

  it("says that the example failed when it isn't a plan, and keeps the plan", async () => {
    await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const opening = app.openExample();
    const worker = FakeWorker.all.at(-1)!;
    worker.answer("open", { type: "refused", refusal: { code: "notJson" } });
    await opening;
    expect(app.openFailed).toBe(true);
    expect(worker.terminated).toBe(true);
    expect(app.state).toEqual(state(1));
    error.mockRestore();
  });
});

describe("engine failures on the main screen", () => {
  const change = { day: 20_100, take: 480 };

  it("sets failed when a change fails, takes input again, and the next change clears it", async () => {
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = app.apply([change]);
    expect(app.applying).toBe(true);
    worker.answer("apply", { type: "failed", message: "RangeError" });
    await failing;
    expect(app.engineError).toBe("failed");
    expect(app.applying).toBe(false);
    expect(app.state).toEqual(state(1));
    const next = app.apply([change]);
    worker.answer("apply", { type: "state", state: state(2) });
    await next;
    expect(app.engineError).toBeUndefined();
    expect(app.state).toEqual(state(2));
    error.mockRestore();
  });

  it("sets failed when a preview fails, and when the day detail's preview fails it also rejects", async () => {
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const preview = app.preview([change]);
    worker.answer("preview", { type: "failed", message: "RangeError" });
    await preview;
    expect(app.engineError).toBe("failed");
    app.engineError = undefined;
    const day = app.previewDay(change);
    worker.answer("preview", { type: "failed", message: "RangeError" });
    await expect(day).rejects.toThrow("RangeError");
    expect(app.engineError).toBe("failed");
    error.mockRestore();
  });

  it("sets dead when the worker of the plan dies, keeps it over later failures, and a new file clears it", async () => {
    // The death of the worker that holds the plan asks for a reload and leaves no unhandled rejection.
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const inFlight = app.apply([change]);
    worker.onerror?.({});
    await inFlight;
    expect(app.engineError).toBe("dead");
    expect(worker.terminated).toBe(true);
    // The dead worker isn't restarted: a change rejects at once and the alert stays.
    await app.apply([change]);
    await app.preview([change]);
    expect(app.engineError).toBe("dead");
    expect(FakeWorker.all).toHaveLength(1);
    await openPlan(2);
    expect(app.engineError).toBeUndefined();
    error.mockRestore();
  });

  it("counts every failure shown, so the alert is inserted again for a second one in a row", async () => {
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const before = app.engineErrorCount;
    for (const expected of [1, 2]) {
      const failing = app.apply([change]);
      worker.answer("apply", { type: "failed", message: "RangeError" });
      await failing;
      expect(app.engineErrorCount).toBe(before + expected);
    }
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });

  it("logs a death once, and neither logs nor counts the requests that reject after it", async () => {
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    worker.onerror?.({});
    const count = app.engineErrorCount;
    expect(error).toHaveBeenCalledTimes(1);
    // A drag's previews after the death, and the day detail's.
    for (let move = 0; move < 3; move++) await app.preview([change]);
    await expect(app.previewDay(change)).rejects.toThrow();
    await app.apply([change]);
    expect(error).toHaveBeenCalledTimes(1);
    expect(app.engineErrorCount).toBe(count);
    expect(app.engineError).toBe("dead");
    error.mockRestore();
  });

  it("never rejects a change or a preview while no plan is open", async () => {
    // A fresh page: the singleton of the other tests keeps the engine of their last plan.
    vi.resetModules();
    const { app: page } = await import("../../../src/ui/state/app.svelte.ts");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await page.apply([change]);
    await page.preview([change]);
    await expect(page.previewDay(change)).resolves.toBeUndefined();
    expect(page.engineError).toBeUndefined();
    expect(page.applying).toBe(false);
    expect(error).toHaveBeenCalledTimes(3);
    error.mockRestore();
  });

  it("says nothing about requests to a worker stopped because another file was accepted", async () => {
    // Accepting a file stops the worker of the plan before; its requests in flight reject with that stop.
    const old = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const applying = app.apply([change]);
    const previewing = app.preview([change]);
    const day = app.previewDay(change);
    await openPlan(2);
    expect(old.terminated).toBe(true);
    await applying;
    await previewing;
    await expect(day).resolves.toBeUndefined();
    expect(app.engineError).toBeUndefined();
    expect(app.state).toEqual(state(2));
    expect(app.applying).toBe(false);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});

describe("app.dayByHand", () => {
  const byHand = { note: "Arzt", computed: { required: 480, free: "end" } } as const;

  it("passes the day to the plan's worker and gives its answer", async () => {
    const worker = await openPlan(1);
    const day = dayFromYmd(2027, 5, 3);
    const asked = app.dayByHand(day);
    expect(worker.received.at(-1)).toMatchObject({ type: "dayByHand", day });
    worker.answer("dayByHand", { type: "dayByHand", dayByHand: byHand });
    await expect(asked).resolves.toEqual(byHand);
  });

  it("gives undefined for an answer of a worker stopped because another file was accepted", async () => {
    await openPlan(1);
    const asked = app.dayByHand(dayFromYmd(2027, 5, 3));
    await openPlan(2);
    await expect(asked).resolves.toBeUndefined();
    expect(app.engineError).toBeUndefined();
  });
});

describe("app.byHandList", () => {
  const listed = { rows: [{ kind: "note", day: 9500, inPeriod: true, text: "Arzt", cut: false }], moreExceptions: 4 } as const;

  it("asks the plan's worker for the list's rows and gives its answer", async () => {
    const worker = await openPlan(1);
    const asked = app.byHandList();
    expect(worker.received.at(-1)).toMatchObject({ type: "byHandList" });
    worker.answer("byHandList", { type: "byHandList", list: listed });
    await expect(asked).resolves.toEqual(listed);
  });

  it("gives undefined for a rule set on screen without asking the worker", async () => {
    const worker = await openPlan(1);
    app.state = { ...state(1), meta: { period, kind: "ruleSet" } } as unknown as PlanState;
    await expect(app.byHandList()).resolves.toBeUndefined();
    expect(worker.received.filter((r) => r.type === "byHandList")).toHaveLength(0);
  });
});

describe("app.edit", () => {
  const rename = { kind: "sourceRename", id: "project", name: "Release" } as const;
  const names = { de: "Projektphase", en: "Project phase" };
  /** A plan state with undo and redo, as `app.undo` and `app.redo` need. */
  const undoable = (planned: number): PlanState => ({ ...state(planned), canUndo: true, canRedo: true });

  it("sends the edit to the plan's worker and takes its state", async () => {
    const worker = await openPlan(1);
    const editing = app.edit(rename, names);
    expect(app.applying).toBe(true);
    expect(worker.received.at(-1)).toMatchObject({ type: "edit", edit: rename, names });
    worker.answer("edit", { type: "state", state: state(2) });
    await expect(editing).resolves.toBe(true);
    expect(app.state).toEqual(state(2));
    expect(app.applying).toBe(false);
  });

  it("returns the reason of a refused edit and keeps the state, without an alert", async () => {
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const editing = app.edit({ kind: "settings", allowance: -1 }, { de: "", en: "" });
    worker.answer("edit", { type: "failed", message: "The allowance is out of range", edit: "allowance" });
    await expect(editing).resolves.toBe("allowance");
    expect(app.state).toEqual(state(1));
    expect(app.engineError).toBeUndefined();
    expect(app.applying).toBe(false);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("returns the source a refused exception names, and the plain reason without one, which the hint line says", async () => {
    const worker = await openPlan(1);
    const unnamed = { ...state(1), meta: { period, sources: [] } } as unknown as PlanState;
    app.state = unnamed;
    const except = { kind: "needException", day: 9500, sourceIds: ["kita", "schule"] } as const;
    const full = app.edit(except, { de: "", en: "" });
    worker.answer("edit", { type: "failed", message: "An entry of schule already has 400 except dates", edit: "except", sourceId: "schule" });
    await expect(full).resolves.toEqual({ reason: "except", sourceId: "schule" });
    expect(app.status).toEqual({ kind: "exceptRefused", reason: "except", name: "schule" });
    const unknown = app.edit(except, { de: "", en: "" });
    worker.answer("edit", { type: "failed", message: "The plan has no source schule", edit: "unknownSource" });
    await expect(unknown).resolves.toBe("unknownSource");
    expect(app.status).toEqual({ kind: "exceptRefused", reason: "unknownSource" });
    const tooLarge = app.edit(except, { de: "", en: "" });
    worker.answer("edit", { type: "failed", message: "The file would be too large", edit: "fileBytes" });
    await expect(tooLarge).resolves.toBe("fileBytes");
    expect(app.status).toEqual({ kind: "exceptRefused", reason: "fileBytes" });
    expect(app.state).toEqual(unnamed);
    expect(app.engineError).toBeUndefined();
  });

  it("says what an exception edit did and names the source of a refused one in the hint line", async () => {
    const worker = await openPlan(1);
    const sources = [{ id: "kita", name: { de: "Kita", en: "Daycare" } }, { id: "schule", name: "Schule" }];
    const withSources = { ...undoable(1), meta: { period, sources } } as unknown as PlanState;
    app.state = withSources;
    const except = { kind: "needException", day: 9500, sourceIds: ["kita", "schule"] } as const;
    const adding = app.edit(except, { de: "", en: "" });
    const added = { kind: "needException", day: 9500, names: [{ de: "Kita", en: "Daycare" }, "Schule"] } as const;
    worker.answer("edit", { type: "state", state: withSources, step: added });
    await adding;
    expect(app.status).toEqual({ kind: "edited", step: added });
    const removing = app.edit({ kind: "needExceptionRemove", day: 9500, sourceId: "kita" }, { de: "", en: "" });
    const removed = { kind: "needExceptionRemove", day: 9500, name: { de: "Kita", en: "Daycare" } } as const;
    worker.answer("edit", { type: "state", state: withSources, step: removed });
    await removing;
    expect(app.status).toEqual({ kind: "edited", step: removed });
    const full = app.edit(except, { de: "", en: "" });
    worker.answer("edit", { type: "failed", message: "An entry of schule already has 400 except dates", edit: "except", sourceId: "schule" });
    await expect(full).resolves.toEqual({ reason: "except", sourceId: "schule" });
    expect(app.status).toEqual({ kind: "exceptRefused", reason: "except", name: "Schule" });
  });

  it("marks a note or a change removed from the list", async () => {
    const worker = await openPlan(1);
    app.state = undoable(1);
    const removing = app.edit({ kind: "note", day: 100, text: null }, { de: "", en: "" }, { listed: true });
    worker.answer("edit", { type: "state", state: undoable(1), step: { kind: "note", day: 100, removed: true } });
    await removing;
    expect(app.status).toEqual({ kind: "edited", step: { kind: "note", day: 100, removed: true }, listed: true });
  });

  it("marks an exception removed from the list", async () => {
    const worker = await openPlan(1);
    app.state = undoable(1);
    const removing = app.edit({ kind: "needExceptionRemove", day: 9500, sourceId: "kita" }, { de: "", en: "" }, { listed: true });
    const removed = { kind: "needExceptionRemove", day: 9500, name: { de: "Kita", en: "Daycare" } } as const;
    worker.answer("edit", { type: "state", state: undoable(1), step: removed });
    await removing;
    expect(app.status).toEqual({ kind: "edited", step: removed, listed: true });
  });

  it("returns false and shows the failure when the worker fails without a reason or dies", async () => {
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = app.edit(rename, names);
    worker.answer("edit", { type: "failed", message: "RangeError" });
    await expect(failing).resolves.toBe(false);
    expect(app.engineError).toBe("failed");
    const dying = app.edit(rename, names);
    worker.onerror?.({});
    await expect(dying).resolves.toBe(false);
    expect(app.engineError).toBe("dead");
    expect(app.state).toEqual(state(1));
    error.mockRestore();
  });

  it("does nothing while a save runs, a file opens or New is open", async () => {
    const worker = await openPlan(1);
    const saving = app.save("saveAs");
    await settle();
    const count = worker.received.length;
    await expect(app.edit(rename, names)).resolves.toBe(false);
    expect(worker.received).toHaveLength(count);
    worker.answer("save", { type: "written", written: { text: "TEXT", fileId: "id", revision: 1, fingerprint: "1:0123456789abcdef", token: 1 } });
    for (let i = 0; i < 100 && !worker.received.some((r) => r.type === "saved"); i++) await Promise.resolve();
    worker.answer("saved", { type: "state", state: state(2) });
    await saving;

    const opening = app.openFile(picked("Other.urlaub.json", 10, () => new Promise(() => {})));
    await expect(app.edit(rename, names)).resolves.toBe(false);
    app.cancelOpen();
    await Promise.race([opening, settle()]);

    app.startNew();
    await expect(app.edit(rename, names)).resolves.toBe(false);
    app.cancelNew();
    expect(worker.received.filter((r) => r.type === "edit")).toHaveLength(0);
  });

  it("reports a settings edit and the step an undo or a redo moved over, and clears the status after a source edit", async () => {
    const worker = await openPlan(1);
    app.state = undoable(1);
    const editing = app.edit({ kind: "settings", allowance: 20 }, { de: "", en: "" });
    worker.answer("edit", { type: "state", state: undoable(2) });
    await editing;
    expect(app.status).toEqual({ kind: "edited", step: { kind: "settings" } });
    const undoing = app.undo();
    worker.answer("undo", { type: "state", state: undoable(3), step: { kind: "settings" } });
    await undoing;
    expect(app.status).toEqual({ kind: "undo", step: { kind: "settings" } });
    const redoing = app.redo();
    worker.answer("redo", { type: "state", state: undoable(4), step: { kind: "leave" } });
    await redoing;
    expect(app.status).toEqual({ kind: "redo", step: { kind: "leave" } });
    const renaming = app.edit(rename, names);
    worker.answer("edit", { type: "state", state: undoable(5) });
    await renaming;
    expect(app.status).toBeUndefined();
  });

  it("names a day's note and its required work after an edit that made a step, says nothing after one that made none, and counts problems the change added", async () => {
    const worker = await openPlan(1);
    const withProblems = (count: number): PlanState => ({ ...undoable(1), result: { ...undoable(1).result, problems: Array.from({ length: count }, () => ({})) } }) as unknown as PlanState;
    app.state = withProblems(1);
    const noting = app.edit({ kind: "note", day: 100, text: "Zahnarzt" }, { de: "", en: "" });
    worker.answer("edit", { type: "state", state: withProblems(1), step: { kind: "note", day: 100, removed: false } });
    await noting;
    expect(app.status).toEqual({ kind: "edited", step: { kind: "note", day: 100, removed: false } });
    // An empty note on a day without one changes nothing: no step comes back, and nothing is said.
    const empty = app.edit({ kind: "note", day: 101, text: null }, { de: "", en: "" });
    worker.answer("edit", { type: "state", state: withProblems(1) });
    await empty;
    expect(app.status).toBeUndefined();
    // "Wie berechnet" on a day without a change neither.
    const computed = app.edit({ kind: "override", day: 101, required: null }, { de: "", en: "" });
    worker.answer("edit", { type: "state", state: withProblems(1) });
    await computed;
    expect(app.status).toBeUndefined();
    const lowering = app.edit({ kind: "override", day: 100, required: 0 }, { de: "", en: "" });
    worker.answer("edit", { type: "state", state: withProblems(3), step: { kind: "override", day: 100, removed: false } });
    await lowering;
    expect(app.status).toEqual({ kind: "edited", step: { kind: "override", day: 100, removed: false }, problems: 3 });
    const removing = app.edit({ kind: "override", day: 100, required: null }, { de: "", en: "" });
    worker.answer("edit", { type: "state", state: withProblems(1), step: { kind: "override", day: 100, removed: true } });
    await removing;
    expect(app.status).toEqual({ kind: "edited", step: { kind: "override", day: 100, removed: true } });
  });

  describe("the focused day after a period change", () => {
    const next = { from: { year: 2028, month: 1 }, to: { year: 2028, month: 12 } };
    /** A plan state whose period is `over`, with undo and redo. */
    const over = (planned: number, within: typeof period): PlanState => ({ ...undoable(planned), meta: { period: within } }) as unknown as PlanState;

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2026, 10, 30, 12));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("moves to the new period's initial day when a settings edit moves the period away from it, and back on undo", async () => {
      const worker = await openPlan(1);
      app.focusDay = dayFromYmd(2027, 6, 14);
      const editing = app.edit({ kind: "settings", allowance: 20 }, { de: "", en: "" });
      worker.answer("edit", { type: "state", state: over(2, next) });
      await editing;
      expect(app.focusDay).toBe(dayFromYmd(2028, 1, 1));
      const undoing = app.undo();
      worker.answer("undo", { type: "state", state: over(3, period), step: { kind: "settings" } });
      await undoing;
      expect(app.focusDay).toBe(dayFromYmd(2027, 1, 1));
    });

    it("stays where it is when the new period still holds it", async () => {
      const worker = await openPlan(1);
      app.focusDay = dayFromYmd(2027, 6, 14);
      const wider = { from: { year: 2027, month: 4 }, to: { year: 2028, month: 3 } };
      const editing = app.edit({ kind: "settings", allowance: 20 }, { de: "", en: "" });
      worker.answer("edit", { type: "state", state: over(2, wider) });
      await editing;
      expect(app.focusDay).toBe(dayFromYmd(2027, 6, 14));
    });
  });

  it("shows a source edit's result as the status, which the next change or preview replaces", async () => {
    const worker = await openPlan(1);
    const before = app.statusCount;
    app.sourceResult({ kind: "removed", name: "Kita" });
    expect(app.status).toEqual({ kind: "source", result: { kind: "removed", name: "Kita" } });
    expect(app.statusCount).toBe(before + 1);
    const applying = app.apply([{ day: 20_100, take: 480 }]);
    worker.answer("apply", { type: "state", state: state(2) });
    await applying;
    expect(app.status).toEqual({ kind: "day", day: 20_100 });
    app.sourceResult({ kind: "shown", name: "Kita" });
    // The line announces what it extends, and this was announced already.
    app.reportCopyFailed();
    expect(app.status).toEqual({ kind: "copyFailed", before: undefined });
    app.report({ kind: "day", day: 20_100 });
    app.reportCopyFailed();
    app.reportCopyFailed();
    expect(app.status).toEqual({ kind: "copyFailed", before: { kind: "day", day: 20_100 } });
    const previewing = app.preview([{ day: 20_101, take: 480 }]);
    worker.answer("preview", { type: "hint", hint: { days: 1, cost: 480, remaining: 0, stretch: undefined } });
    await previewing;
    expect(app.status).toBeUndefined();
  });

  it("undo, redo and edit clear a selection's hint, and apply keeps it", async () => {
    const worker = await openPlan(1);
    const hint = { days: 2, cost: 960, remaining: 0, stretch: undefined } satisfies Hint;
    app.state = undoable(1);
    app.hint = hint;
    const applying = app.apply([{ day: 20_100, take: 480 }]);
    worker.answer("apply", { type: "state", state: undoable(2) });
    await applying;
    expect(app.hint).toBe(hint);

    const answers = [
      () => {
        const undoing = app.undo();
        worker.answer("undo", { type: "state", state: undoable(3), step: { kind: "leave" } });
        return undoing;
      },
      () => {
        const redoing = app.redo();
        worker.answer("redo", { type: "state", state: undoable(4), step: { kind: "leave" } });
        return redoing;
      },
      async () => {
        const editing = app.edit(rename, names);
        worker.answer("edit", { type: "state", state: undoable(5) });
        await editing;
      },
    ];
    for (const answer of answers) {
      app.hint = hint;
      await answer();
      expect(app.hint).toBeUndefined();
    }
  });
});

describe("app.icsRead and app.icsAdd", () => {
  const halves = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } };
  const choices = [{ name: "Ferien", extent: "full" }] as const;
  const setup = { type: "holiday", name: "Ferien", color: { slot: "accent-1" } } as const;
  const names = { de: "Ferien", en: "Holidays" };
  const group = { name: "Ferien", count: 1, first: 10, last: 12, timed: false, expanded: false, suggested: "full", repeats: false } as const;

  it("reads a file in the plan's worker with the device's time zone and answers the groups or the refusal", async () => {
    const worker = await openPlan(1);
    const reading = app.icsRead({ text: "BEGIN:VCALENDAR", from: { year: 2027, month: 1 }, halves });
    expect(worker.received.at(-1)).toEqual({
      id: worker.received.at(-1)?.id,
      type: "icsRead",
      text: "BEGIN:VCALENDAR",
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      from: { year: 2027, month: 1 },
      halves,
    });
    // A read changes no plan: the calendar takes input meanwhile.
    expect(app.applying).toBe(false);
    worker.answer("icsRead", { type: "icsRead", groups: [group], skipped: [] });
    await expect(reading).resolves.toEqual({ ok: true, groups: [group], skipped: [] });
    const again = app.icsRead({ halves });
    worker.answer("icsRead", { type: "icsRefused", refusal: "tooManyEvents" });
    await expect(again).resolves.toEqual({ ok: false, refusal: "tooManyEvents" });
    expect(app.state).toEqual(state(1));
  });

  it("reads with the zone it is given", async () => {
    const worker = await openPlan(1);
    const reading = app.icsRead({ text: "BEGIN:VCALENDAR", halves, zone: "America/New_York" });
    expect(worker.received.at(-1)).toMatchObject({ type: "icsRead", zone: "America/New_York" });
    worker.answer("icsRead", { type: "icsRead", groups: [group], skipped: [] });
    await expect(reading).resolves.toEqual({ ok: true, groups: [group], skipped: [] });
  });

  it("adds the groups as a source in one step and takes its state, without a status", async () => {
    const worker = await openPlan(1);
    app.report({ kind: "days", count: 2 });
    const adding = app.icsAdd(choices, setup, names);
    expect(app.applying).toBe(true);
    expect(worker.received.at(-1)).toMatchObject({ type: "icsAdd", choices, setup, names });
    worker.answer("icsAdd", { type: "state", state: state(2) });
    await expect(adding).resolves.toBe(true);
    expect(app.state).toEqual(state(2));
    expect(app.status).toBeUndefined();
    expect(app.applying).toBe(false);
  });

  it("returns the reason of a refused add and keeps the state, without an alert", async () => {
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const adding = app.icsAdd(choices, { ...setup, name: "" }, names);
    worker.answer("icsAdd", { type: "failed", message: "A source needs a name", edit: "name" });
    await expect(adding).resolves.toBe("name");
    expect(app.state).toEqual(state(1));
    expect(app.engineError).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("shows a failed read and returns undefined", async () => {
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const reading = app.icsRead({ halves });
    worker.answer("icsRead", { type: "failed", message: "No iCal file was read" });
    await expect(reading).resolves.toBeUndefined();
    expect(app.engineError).toBe("failed");
    error.mockRestore();
  });

  it("does nothing while a file opens or New is open, nor after a close, which stops the worker with its read", async () => {
    const worker = await openPlan(1);
    const opening = app.openFile(picked("Other.urlaub.json", 10, () => new Promise(() => {})));
    await expect(app.icsRead({ text: "BEGIN:VCALENDAR", halves })).resolves.toBeUndefined();
    await expect(app.icsAdd(choices, setup, names)).resolves.toBe(false);
    app.cancelOpen();
    await Promise.race([opening, settle()]);

    app.startNew();
    await expect(app.icsRead({ text: "BEGIN:VCALENDAR", halves })).resolves.toBeUndefined();
    await expect(app.icsAdd(choices, setup, names)).resolves.toBe(false);
    app.cancelNew();
    expect(worker.received.filter((r) => r.type === "icsRead" || r.type === "icsAdd")).toHaveLength(0);

    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    app.close();
    expect(worker.terminated).toBe(true);
    await expect(app.icsRead({ halves })).resolves.toBeUndefined();
    await expect(app.icsAdd(choices, setup, names)).resolves.toBe(false);
    expect(worker.received.filter((r) => r.type === "icsRead" || r.type === "icsAdd")).toHaveLength(0);
    error.mockRestore();
  });
});

describe("app.icsEvents", () => {
  const choices = { timed: false, stretches: true, holidays: false };
  const halves = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } };
  const made = { plan: { id: "p", revision: 1, period }, placed: [], zone: "UTC", leftOut: 0, unsaved: false };
  const ask = () => app.icsEvents(choices, halves, "UTC");

  it("asks the worker of the plan on screen, also while a save runs", async () => {
    const worker = await openPlan(1);
    void app.save("save");
    expect(app.saving).toBe(true);
    const asking = ask();
    expect(worker.received.at(-1)).toMatchObject({ type: "icsEvents", options: choices, halves, zone: "UTC" });
    worker.answer("save", { type: "failed", message: "no" });
    worker.answer("icsEvents", { type: "icsEvents", made });
    await expect(asking).resolves.toEqual(made);
  });

  it("drops the answer of a plan that another one replaced", async () => {
    await openPlan(1);
    const asking = ask();
    await openPlan(2);
    await expect(asking).resolves.toBeUndefined();
    expect(app.engineError).toBeUndefined();
  });

  it("shows a worker that fails, and one that dies", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const worker = await openPlan(1);
    const failing = ask();
    worker.answer("icsEvents", { type: "failed", message: "no" });
    await expect(failing).resolves.toBeUndefined();
    expect(app.engineError).toBe("failed");
    const dying = ask();
    worker.onerror?.({});
    await expect(dying).resolves.toBeUndefined();
    expect(app.engineError).toBe("dead");
    error.mockRestore();
  });
});

describe("app.printOverview", () => {
  const made = { rows: [], lines: [], sum: { leave: 0, mandatory: 0 }, totals: { allowance: 480, planned: 0, remaining: 480 } };

  it("asks the worker of the plan on screen, also while a save runs", async () => {
    const worker = await openPlan(1);
    void app.save("save");
    expect(app.saving).toBe(true);
    const asking = app.printOverview(["leave:1"]);
    expect(worker.received.at(-1)).toMatchObject({ type: "printOverview", ticked: ["leave:1"] });
    worker.answer("save", { type: "failed", message: "no" });
    worker.answer("printOverview", { type: "printOverview", made });
    await expect(asking).resolves.toEqual(made);
    const all = app.printOverview(undefined);
    const request = worker.received.at(-1);
    expect(request).toMatchObject({ type: "printOverview" });
    expect(request).not.toHaveProperty("ticked");
    worker.answer("printOverview", { type: "printOverview", made });
    await expect(all).resolves.toEqual(made);
  });

  it("drops the answer of a plan that another one replaced", async () => {
    await openPlan(1);
    const asking = app.printOverview(undefined);
    await openPlan(2);
    await expect(asking).resolves.toBeUndefined();
    expect(app.engineError).toBeUndefined();
  });

  it("shows a worker that fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const worker = await openPlan(1);
    const failing = app.printOverview(undefined);
    worker.answer("printOverview", { type: "failed", message: "no" });
    await expect(failing).resolves.toBeUndefined();
    expect(app.engineError).toBe("failed");
    error.mockRestore();
  });
});

describe("app.sourceIcsEvents", () => {
  const halves = { morning: { from: 480, to: 720 }, afternoon: { from: 750, to: 990 } };
  const months = { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } };
  const made = { source: { id: "kita", type: "needed" as const, name: "Kita" }, planId: "p", placed: [], zone: "UTC", unsaved: false };
  const ask = () => app.sourceIcsEvents("kita", months, halves, "UTC");

  it("asks the worker of the plan on screen, and gives its refusal without showing a failure", async () => {
    const worker = await openPlan(1);
    const asking = ask();
    expect(worker.received.at(-1)).toMatchObject({ type: "sourceIcsEvents", sourceId: "kita", months, halves, zone: "UTC" });
    worker.answer("sourceIcsEvents", { type: "sourceIcsEvents", made });
    await expect(asking).resolves.toEqual(made);
    const refused = ask();
    worker.answer("sourceIcsEvents", { type: "failed", message: "too many", sourceExport: "tooManyEvents" });
    await expect(refused).resolves.toBe("tooManyEvents");
    expect(app.engineError).toBeUndefined();
  });

  it("drops the answer of a plan that another one replaced, and shows a worker that fails", async () => {
    await openPlan(1);
    const asking = ask();
    await openPlan(2);
    await expect(asking).resolves.toBeUndefined();
    expect(app.engineError).toBeUndefined();
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const worker = await openPlan(3);
    const failing = ask();
    worker.answer("sourceIcsEvents", { type: "failed", message: "no" });
    await expect(failing).resolves.toBeUndefined();
    expect(app.engineError).toBe("failed");
    error.mockRestore();
  });
});

describe("app.otherPlanRead, app.otherPlanAdd and app.otherPlanReplace", () => {
  const setup = { name: "Urlaub 2027", color: { slot: "accent-4" } } as const;
  const names = { de: "Urlaub 2027", en: "Leave 2027" };
  const plan = { id: "other", name: "Other", revision: 2 };
  const period = { from: { year: 2026, month: 1 }, to: { year: 2026, month: 12 } };
  const kinds = (worker: { received: readonly { type: string }[] }) => worker.received.filter((r) => r.type.startsWith("otherPlan"));

  it("reads another plan in the plan's worker and answers its read or its refusal", async () => {
    const worker = await openPlan(1);
    const reading = app.otherPlanRead("{ plan }", "Urlaub");
    expect(worker.received.at(-1)).toEqual({ id: worker.received.at(-1)?.id, type: "otherPlanRead", text: "{ plan }", unnamed: "Urlaub" });
    // A read changes no plan: the calendar takes input meanwhile.
    expect(app.applying).toBe(false);
    worker.answer("otherPlanRead", { type: "otherPlanRead", plan, period, notices: [], days: 3, existing: { id: "urlaub", name: "Urlaub" } });
    await expect(reading).resolves.toEqual({ ok: true, plan, period, notices: [], days: 3, existing: { id: "urlaub", name: "Urlaub" } });
    const self = app.otherPlanRead("{ self }", "Urlaub");
    worker.answer("otherPlanRead", { type: "otherPlanRefused", refusal: { code: "selfImport" } });
    await expect(self).resolves.toEqual({ ok: false, refusal: { code: "selfImport" } });
    expect(app.state).toEqual(state(1));
  });

  it("adds and replaces in one step each and takes the state, without a status", async () => {
    const worker = await openPlan(1);
    app.report({ kind: "days", count: 2 });
    const adding = app.otherPlanAdd(setup, names);
    expect(app.applying).toBe(true);
    expect(worker.received.at(-1)).toMatchObject({ type: "otherPlanAdd", setup, names });
    worker.answer("otherPlanAdd", { type: "state", state: state(2) });
    await expect(adding).resolves.toBe(true);
    expect(app.state).toEqual(state(2));
    expect(app.status).toBeUndefined();
    const replacing = app.otherPlanReplace("urlaub-2027", names);
    expect(worker.received.at(-1)).toMatchObject({ type: "otherPlanReplace", source: "urlaub-2027", names });
    worker.answer("otherPlanReplace", { type: "state", state: state(3) });
    await expect(replacing).resolves.toBe(true);
    expect(app.state).toEqual(state(3));
    expect(app.status).toBeUndefined();
    expect(app.applying).toBe(false);
  });

  it("returns the reason of a refused add or replace and keeps the state, without an alert", async () => {
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const adding = app.otherPlanAdd({ ...setup, name: "" }, names);
    worker.answer("otherPlanAdd", { type: "failed", message: "A source needs a name", edit: "name" });
    await expect(adding).resolves.toBe("name");
    const replacing = app.otherPlanReplace("nope", names);
    worker.answer("otherPlanReplace", { type: "failed", message: "Unknown source", edit: "unknownSource" });
    await expect(replacing).resolves.toBe("unknownSource");
    expect(app.state).toEqual(state(1));
    expect(app.engineError).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("shows a failed read and returns undefined", async () => {
    const worker = await openPlan(1);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const reading = app.otherPlanRead("{ plan }", "Urlaub");
    worker.answer("otherPlanRead", { type: "failed", message: "No plan is open" });
    await expect(reading).resolves.toBeUndefined();
    expect(app.engineError).toBe("failed");
    error.mockRestore();
  });

  it("does nothing while a file opens or New is open, nor after a close, which stops the worker with its read", async () => {
    const worker = await openPlan(1);
    const opening = app.openFile(picked("Other.urlaub.json", 10, () => new Promise(() => {})));
    await expect(app.otherPlanRead("{ plan }", "Urlaub")).resolves.toBeUndefined();
    await expect(app.otherPlanAdd(setup, names)).resolves.toBe(false);
    await expect(app.otherPlanReplace("urlaub", names)).resolves.toBe(false);
    app.cancelOpen();
    await Promise.race([opening, settle()]);

    app.startNew();
    await expect(app.otherPlanRead("{ plan }", "Urlaub")).resolves.toBeUndefined();
    await expect(app.otherPlanAdd(setup, names)).resolves.toBe(false);
    await expect(app.otherPlanReplace("urlaub", names)).resolves.toBe(false);
    app.cancelNew();
    expect(kinds(worker)).toHaveLength(0);

    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    app.close();
    expect(worker.terminated).toBe(true);
    await expect(app.otherPlanRead("{ plan }", "Urlaub")).resolves.toBeUndefined();
    await expect(app.otherPlanAdd(setup, names)).resolves.toBe(false);
    await expect(app.otherPlanReplace("urlaub", names)).resolves.toBe(false);
    expect(kinds(worker)).toHaveLength(0);
    error.mockRestore();
  });
});

describe("app.save", () => {
  /** A plan state as the worker sends it, with what saving reads. */
  const plan = (over: { revision?: number; changed?: boolean; example?: boolean; name?: Text } = {}): PlanState =>
    ({
      meta: { period, name: over.name, example: over.example ?? false },
      result: { totals: { planned: 0 } },
      canUndo: false,
      canRedo: false,
      changed: over.changed ?? true,
      revision: over.revision ?? 1,
    }) as unknown as PlanState;
  const errors: OpenList = { entries: [], total: 1, counts: { error: 1, warning: 0, info: 0 } };
  const written = (revision: number, token: number) => ({ type: "written", written: { text: "TEXT", fileId: "id", revision, fingerprint: "1:0123456789abcdef", token } }) as const;

  /** A File System Access handle whose permission and writes the test sets and reads back. */
  function fakeHandle(name: string, options: { permission?: "granted" | "denied"; failWrite?: boolean } = {}) {
    const texts: string[] = [];
    const requestPermission = vi.fn(() => Promise.resolve(options.permission ?? "granted"));
    const handle: FileHandle = {
      kind: "file",
      name,
      getFile: () => Promise.resolve({ name, size: 2, text: () => Promise.resolve("{}") }),
      requestPermission,
      createWritable: () =>
        Promise.resolve({
          write: (text: string) => (options.failWrite === true ? Promise.reject(new Error("disk full")) : (texts.push(text), Promise.resolve())),
          close: () => Promise.resolve(),
          abort: () => Promise.resolve(),
        }),
    };
    return { handle, texts, requestPermission };
  }

  /** Opens a file whose list is `opened`'s, accepting it; returns its worker. */
  async function open(file: PickedFile, opened: PlanState, openList: OpenList = list(0)): Promise<FakeWorker> {
    const opening = app.openFile(file);
    await settle();
    const worker = FakeWorker.all.at(-1)!;
    worker.answer("open", { type: "opened", opened: { kind: "plan", state: opened, list: openList } });
    await opening;
    if (openList.total > 0) app.acceptOpen();
    return worker;
  }

  /** Waits until the app has posted `count` requests of this type. */
  async function posted(worker: FakeWorker, type: Request["type"], count = 1): Promise<void> {
    for (let i = 0; i < 100; i++) {
      if (worker.received.filter((r) => r.type === type).length >= count) return;
      await Promise.resolve();
    }
    throw new Error(`No ${type} request`);
  }

  /** Lets the app run until nothing more comes. */
  const drain = async (): Promise<void> => {
    for (let i = 0; i < 100; i++) await Promise.resolve();
  };

  const withHandle = (name: string, handle: FileHandle | Promise<FileHandle | undefined>): PickedFile => ({ ...picked(name), handle });

  it("Save without a save picker downloads Base.revN and commits", async () => {
    const worker = await open(picked("Plan.rev1.urlaub.json"), plan({ revision: 1 }));
    const downloads = app.downloads;
    const saving = app.save("save");
    expect(worker.received.at(-1)).toMatchObject({ type: "save", mode: "same" });
    worker.answer("save", written(2, 7));
    await posted(worker, "saved");
    expect(download).toHaveBeenCalledTimes(1);
    expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "Plan.rev2.urlaub.json", "application/json"]);
    expect(worker.received.at(-1)).toMatchObject({ type: "saved", token: 7 });
    worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
    await expect(saving).resolves.toBe(true);
    expect(app.state?.changed).toBe(false);
    expect(app.file?.name).toBe("Plan.rev2.urlaub.json");
    expect(app.file?.saved?.downloaded).toBe(true);
    expect(app.downloads).toBe(downloads + 1);
    expect(app.status).toEqual({ kind: "saved", name: "Plan.rev2.urlaub.json", downloaded: true });
    expect(app.saving).toBe(false);
    expect(app.applying).toBe(false);
  });

  it("Save with a granted handle writes through it and keeps the name", async () => {
    const { handle, texts } = fakeHandle("Plan.urlaub.json");
    const worker = await open(withHandle("Plan.urlaub.json", handle), plan({ revision: 4 }));
    const downloads = app.downloads;
    const saving = app.save("save");
    worker.answer("save", written(5, 1));
    await posted(worker, "saved");
    expect(texts).toEqual(["TEXT"]);
    expect(download).not.toHaveBeenCalled();
    worker.answer("saved", { type: "state", state: plan({ revision: 5, changed: false }) });
    await expect(saving).resolves.toBe(true);
    expect(app.file?.name).toBe("Plan.urlaub.json");
    expect(app.file?.handle).toBe(handle);
    expect(app.file?.saved?.downloaded).toBe(false);
    expect(app.downloads).toBe(downloads);
    expect(app.status).toEqual({ kind: "saved", name: "Plan.urlaub.json", downloaded: false });
  });

  it("Save asks for write permission inside the call", async () => {
    const { handle, requestPermission } = fakeHandle("Plan.urlaub.json");
    const worker = await open(withHandle("Plan.urlaub.json", handle), plan());
    const saving = app.save("save");
    // Nothing was awaited yet: the browser still counts the click.
    expect(requestPermission).toHaveBeenCalledWith({ mode: "readwrite" });
    worker.answer("save", written(2, 1));
    await posted(worker, "saved");
    worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
    await saving;
  });

  it.each([
    ["a refused permission", { permission: "denied" as const }],
    ["a failing write", { failWrite: true }],
  ])("%s falls back to the download", async (_, options) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { handle, texts } = fakeHandle("Plan.urlaub.json", options);
    const worker = await open(withHandle("Plan.urlaub.json", handle), plan({ revision: 1 }));
    const saving = app.save("save");
    worker.answer("save", written(2, 3));
    await posted(worker, "saved");
    expect(texts).toEqual([]);
    expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "Plan.rev2.urlaub.json", "application/json"]);
    worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
    await expect(saving).resolves.toBe(true);
    expect(app.file?.handle).toBe(handle);
    expect(app.file?.name).toBe("Plan.urlaub.json");
    expect(app.file?.saved?.downloaded).toBe(true);
    expect(app.status).toEqual({ kind: "saved", name: "Plan.rev2.urlaub.json", downloaded: true });
    error.mockRestore();
  });

  it("a save picker that fails downloads under the Save name", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("showSaveFilePicker", vi.fn(() => Promise.reject(new DOMException("Not allowed.", "SecurityError"))));
    const worker = await open(picked("Plan.rev1.urlaub.json"), plan({ revision: 1 }));
    const saving = app.save("save");
    worker.answer("save", written(2, 1));
    await posted(worker, "saved");
    expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "Plan.rev2.urlaub.json", "application/json"]);
    expect(error).toHaveBeenCalledTimes(1);
    worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
    await expect(saving).resolves.toBe(true);
    expect(app.file).toMatchObject({ name: "Plan.rev2.urlaub.json", saved: { downloaded: true } });
    error.mockRestore();
  });

  it("Save without a handle opens the save picker with the Save name", async () => {
    const chosen = fakeHandle("Chosen.urlaub.json");
    const showSaveFilePicker = vi.fn(() => Promise.resolve(chosen.handle));
    vi.stubGlobal("showSaveFilePicker", showSaveFilePicker);
    const worker = await open(picked("Plan.rev1.urlaub.json"), plan({ revision: 1 }));
    const saving = app.save("save");
    expect(showSaveFilePicker).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: "Plan.rev2.urlaub.json" }));
    expect(worker.received.at(-1)).toMatchObject({ type: "save", mode: "same" });
    worker.answer("save", written(2, 1));
    await posted(worker, "saved");
    expect(chosen.texts).toEqual(["TEXT"]);
    expect(download).not.toHaveBeenCalled();
    worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
    await expect(saving).resolves.toBe(true);
    expect(app.file?.handle).toBe(chosen.handle);
    expect(app.file?.name).toBe("Chosen.urlaub.json");
  });

  it("a cancelled save picker commits nothing", async () => {
    vi.stubGlobal("showSaveFilePicker", vi.fn(() => Promise.reject(new DOMException("The user aborted a request.", "AbortError"))));
    const worker = await open(picked("Plan.urlaub.json"), plan({ revision: 1 }));
    const file = app.file;
    const saving = app.save("save");
    worker.answer("save", written(2, 1));
    await expect(saving).resolves.toBe(false);
    await drain();
    expect(worker.received.some((r) => r.type === "saved")).toBe(false);
    expect(download).not.toHaveBeenCalled();
    expect(app.state?.changed).toBe(true);
    expect(app.file).toBe(file);
    expect(app.saving).toBe(false);
  });

  it("Save as gives the copy name and a copy", async () => {
    const showSaveFilePicker = vi.fn(() => Promise.resolve(fakeHandle("Beispiel GmbH_2027.urlaub.json").handle));
    vi.stubGlobal("showSaveFilePicker", showSaveFilePicker);
    const worker = await open(picked("Plan.rev3.urlaub.json"), plan({ revision: 3, name: "Beispiel GmbH" }));
    const saving = app.save("saveAs");
    expect(showSaveFilePicker).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: "Beispiel GmbH_2027.urlaub.json" }));
    expect(worker.received.at(-1)).toMatchObject({ type: "save", mode: "copy" });
    worker.answer("save", written(1, 1));
    await posted(worker, "saved");
    worker.answer("saved", { type: "state", state: plan({ revision: 1, changed: false, name: "Beispiel GmbH" }) });
    await expect(saving).resolves.toBe(true);
    expect(app.file?.name).toBe("Beispiel GmbH_2027.urlaub.json");

    // Without the save picker, the download has the copy name, and the file keeps no handle.
    vi.unstubAllGlobals();
    vi.stubGlobal("Worker", FakeWorker);
    const again = app.save("saveAs");
    worker.answer("save", written(1, 2));
    await posted(worker, "saved", 2);
    expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "Beispiel GmbH_2027.urlaub.json", "application/json"]);
    worker.answer("saved", { type: "state", state: plan({ revision: 1, changed: false }) });
    await expect(again).resolves.toBe(true);
    expect(app.file).toMatchObject({ name: "Beispiel GmbH_2027.urlaub.json", saved: { downloaded: true } });
    expect(app.file?.handle).toBeUndefined();
  });

  it("Save in the example is Save as", async () => {
    vi.stubGlobal("document", { getElementById: () => ({ textContent: "{}" }) });
    const opening = app.openExample();
    const worker = FakeWorker.all.at(-1)!;
    worker.answer("open", { type: "opened", opened: { kind: "plan", state: plan({ example: true, name: { de: "Muster AG", en: "Sample Inc" } }), list: list(0) } });
    await opening;
    expect(app.file).toBeUndefined();
    const saving = app.save("save");
    expect(worker.received.at(-1)).toMatchObject({ type: "save", mode: "copy" });
    worker.answer("save", written(1, 1));
    await posted(worker, "saved");
    const [name] = vi.mocked(download).mock.calls[0]!.slice(2);
    expect(["Muster AG_2027.urlaub.json", "Sample Inc_2027.urlaub.json"]).toContain(name);
    worker.answer("saved", { type: "state", state: plan({ revision: 1, changed: false }) });
    await expect(saving).resolves.toBe(true);
    expect(app.file?.name).toBe(name);
  });

  it("after Open without these parts the file has no handle", async () => {
    const { handle, requestPermission } = fakeHandle("Plan.urlaub.json");
    const showSaveFilePicker = vi.fn(() => Promise.reject(new DOMException("The user aborted a request.", "AbortError")));
    vi.stubGlobal("showSaveFilePicker", showSaveFilePicker);
    const worker = await open(withHandle("Plan.urlaub.json", handle), plan({ revision: 1 }), errors);
    expect(app.file).toEqual({ name: "Plan.urlaub.json" });
    const saving = app.save("save");
    expect(showSaveFilePicker).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: "Plan.rev2.urlaub.json" }));
    expect(requestPermission).not.toHaveBeenCalled();
    worker.answer("save", written(2, 1));
    await saving;
  });

  it("a drop's handle replaces its promise when it resolves", async () => {
    const { handle } = fakeHandle("Plan.urlaub.json");
    let resolve: (value: FileHandle | undefined) => void = () => {};
    const promise = new Promise<FileHandle | undefined>((done) => (resolve = done));
    await open(withHandle("Plan.urlaub.json", promise), plan());
    expect(app.file?.handle).toBe(promise);
    resolve(handle);
    await drain();
    expect(app.file).toEqual({ name: "Plan.urlaub.json", handle });

    // A drop that gave no file handle leaves none.
    await open(withHandle("Other.urlaub.json", Promise.resolve(undefined)), plan());
    await drain();
    expect(app.file).toEqual({ name: "Other.urlaub.json" });
  });

  it("input waits and a second save does nothing while a save runs", async () => {
    const worker = await open(picked("Plan.urlaub.json"), plan());
    const saving = app.save("save");
    expect(app.applying).toBe(true);
    expect(app.saving).toBe(true);
    const count = worker.received.length;
    await expect(app.save("saveAs")).resolves.toBe(false);
    expect(worker.received).toHaveLength(count);
    worker.answer("save", written(2, 1));
    await posted(worker, "saved");
    expect(app.applying).toBe(true);
    worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
    await saving;
    expect(app.applying).toBe(false);
    expect(app.saving).toBe(false);
  });

  it("Open does nothing while a save runs", async () => {
    const worker = await open(picked("Plan.urlaub.json"), plan());
    const saving = app.save("save");
    const workers = FakeWorker.all.length;
    await app.openFile(picked("Other.urlaub.json"));
    expect(FakeWorker.all).toHaveLength(workers);
    expect(app.opening).toBeUndefined();
    vi.stubGlobal("document", { getElementById: () => ({ textContent: "{}" }) });
    await app.openExample();
    expect(FakeWorker.all).toHaveLength(workers);
    worker.answer("save", written(2, 1));
    await posted(worker, "saved");
    worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
    await saving;
  });

  it("a worker death during a save commits nothing", async () => {
    const worker = await open(picked("Plan.urlaub.json"), plan());
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const file = app.file;
    const saving = app.save("save");
    worker.onerror?.({});
    await expect(saving).resolves.toBe(false);
    expect(app.engineError).toBe("dead");
    expect(app.file).toBe(file);
    expect(download).not.toHaveBeenCalled();
    expect(app.saving).toBe(false);
    error.mockRestore();
  });

  it("Save with a dead worker asks for nothing and commits nothing", async () => {
    const { handle, requestPermission } = fakeHandle("Plan.urlaub.json");
    const showSaveFilePicker = vi.fn(() => Promise.resolve(fakeHandle("Copy.urlaub.json").handle));
    vi.stubGlobal("showSaveFilePicker", showSaveFilePicker);
    const worker = await open(withHandle("Plan.urlaub.json", handle), plan());
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    worker.onerror?.({});
    expect(app.engineError).toBe("dead");
    const count = worker.received.length;
    await expect(app.save("save")).resolves.toBe(false);
    await expect(app.save("saveAs")).resolves.toBe(false);
    expect(requestPermission).not.toHaveBeenCalled();
    expect(showSaveFilePicker).not.toHaveBeenCalled();
    expect(worker.received).toHaveLength(count);
    expect(download).not.toHaveBeenCalled();
    expect(app.saving).toBe(false);
    error.mockRestore();
  });

  it("a failing save in the worker sets failed and commits nothing", async () => {
    const worker = await open(picked("Plan.urlaub.json"), plan());
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const file = app.file;
    const saving = app.save("save");
    worker.answer("save", { type: "failed", message: "RangeError" });
    await expect(saving).resolves.toBe(false);
    expect(app.engineError).toBe("failed");
    expect(app.file).toBe(file);
    expect(worker.received.some((r) => r.type === "saved")).toBe(false);
    expect(download).not.toHaveBeenCalled();
    expect(app.saving).toBe(false);
    error.mockRestore();
  });

  // Inside app.save's block, for its plan states, its handles and its fake worker's answers.
  describe("app.saveRuleSet", () => {
    const choice = { keepPlace: true, sources: ["ferien"], templates: [] };
    const answered = { type: "ruleSetText", text: "RULES", name: "Beispiel GmbH" } as const;

    it("starts the save picker inside the call, writes the rule set and leaves the plan, its file and its state as they were", async () => {
      const chosen = fakeHandle("Beispiel GmbH.regeln.json");
      const showSaveFilePicker = vi.fn(() => Promise.resolve(chosen.handle));
      vi.stubGlobal("showSaveFilePicker", showSaveFilePicker);
      const worker = await open(picked("Plan.rev3.urlaub.json"), plan({ revision: 3, name: "Beispiel GmbH" }));
      const file = app.file;
      const before = app.state;
      const downloads = app.downloads;
      const saving = app.saveRuleSet(choice);
      // Nothing was awaited yet: the browser still counts the click.
      expect(showSaveFilePicker).toHaveBeenCalledWith({
        suggestedName: "Beispiel GmbH.regeln.json",
        types: [{ description: i18n.t("ruleSet.pickerType"), accept: { "application/json": [".json"] } }],
      });
      expect(worker.received.at(-1)).toMatchObject({ type: "ruleSetText", choice });
      worker.answer("ruleSetText", answered);
      await expect(saving).resolves.toBe(true);
      expect(chosen.texts).toEqual(["RULES"]);
      expect(download).not.toHaveBeenCalled();
      expect(app.file).toBe(file);
      expect(app.state).toBe(before);
      expect(app.state?.changed).toBe(true);
      expect(app.downloads).toBe(downloads);
      expect(worker.received.some((r) => r.type === "save" || r.type === "saved")).toBe(false);
      expect(app.status).toEqual({ kind: "ruleSetSaved", name: "Beispiel GmbH.regeln.json", downloaded: false });
      expect(app.saving).toBe(false);
    });

    it("marks the app as saving while the picker and the write run, so it is occupied", async () => {
      const texts: string[] = [];
      let written: () => void = () => {};
      const handle: FileHandle = {
        kind: "file",
        name: "Beispiel GmbH.regeln.json",
        getFile: () => Promise.resolve({ name: "Beispiel GmbH.regeln.json", size: 2, text: () => Promise.resolve("{}") }),
        requestPermission: () => Promise.resolve("granted"),
        createWritable: () =>
          Promise.resolve({
            write: (text: string) => new Promise<void>((resolve) => (written = () => (texts.push(text), resolve()))),
            close: () => Promise.resolve(),
            abort: () => Promise.resolve(),
          }),
      };
      let pick: (chosen: FileHandle) => void = () => {};
      vi.stubGlobal("showSaveFilePicker", vi.fn(() => new Promise<FileHandle>((resolve) => (pick = resolve))));
      const worker = await open(picked("Plan.urlaub.json"), plan({ name: "Beispiel GmbH" }));
      expect(app.occupied).toBe(false);
      const saving = app.saveRuleSet(choice);
      expect(app.saving).toBe(true);
      expect(app.occupied).toBe(true);
      worker.answer("ruleSetText", answered);
      pick(handle);
      await drain();
      // The write runs.
      expect(texts).toEqual([]);
      expect(app.occupied).toBe(true);
      written();
      await expect(saving).resolves.toBe(true);
      expect(texts).toEqual(["RULES"]);
      expect(app.saving).toBe(false);
      expect(app.occupied).toBe(false);
    });

    it("a cancelled save picker writes nothing and returns false", async () => {
      vi.stubGlobal("showSaveFilePicker", vi.fn(() => Promise.reject(new DOMException("The user aborted a request.", "AbortError"))));
      const worker = await open(picked("Plan.urlaub.json"), plan({ name: "Beispiel GmbH" }));
      app.report({ kind: "days", count: 2 });
      const saving = app.saveRuleSet(choice);
      worker.answer("ruleSetText", answered);
      await expect(saving).resolves.toBe(false);
      await drain();
      expect(download).not.toHaveBeenCalled();
      expect(app.status).toEqual({ kind: "days", count: 2 });
    });

    it("without a save picker downloads the rule set and counts the download", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const file = app.file;
      const downloads = app.downloads;
      const saving = app.saveRuleSet(choice);
      worker.answer("ruleSetText", { type: "ruleSetText", text: "RULES", name: undefined });
      await expect(saving).resolves.toBe(true);
      expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["RULES", "restlos.regeln.json", "application/json"]);
      expect(app.downloads).toBe(downloads + 1);
      expect(app.file).toBe(file);
      expect(app.status).toEqual({ kind: "ruleSetSaved", name: "restlos.regeln.json", downloaded: true });
    });

    it("a failing text in the worker sets failed and writes nothing", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const saving = app.saveRuleSet(choice);
      worker.answer("ruleSetText", { type: "failed", message: "RangeError" });
      await expect(saving).resolves.toBe(false);
      expect(app.engineError).toBe("failed");
      expect(download).not.toHaveBeenCalled();
      error.mockRestore();
    });

    it("with a dead worker asks for nothing", async () => {
      const showSaveFilePicker = vi.fn(() => Promise.resolve(fakeHandle("x.regeln.json").handle));
      vi.stubGlobal("showSaveFilePicker", showSaveFilePicker);
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      worker.onerror?.({});
      const count = worker.received.length;
      await expect(app.saveRuleSet(choice)).resolves.toBe(false);
      expect(showSaveFilePicker).not.toHaveBeenCalled();
      expect(worker.received).toHaveLength(count);
      error.mockRestore();
    });
  });

  describe("app.ruleSetRead, app.ruleSetCheck and app.ruleSetUpdate", () => {
    const view = {
      ruleSet: { id: "rules", name: { de: "Beispiel GmbH", en: "Example Ltd" }, revision: 4 },
      planRuleSet: undefined,
      relation: "other",
      recordable: true,
      rows: [],
      unchanged: 0,
    } as const;
    const check = { before: 4800, after: 4320, freeDays: 0, offUnit: [], offUnitCount: 0 };

    it("reads a rule set in the plan's worker and answers its view or its refusal, without changing the plan", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const before = app.state;
      const reading = app.ruleSetRead("{ rules }");
      expect(worker.received.at(-1)).toEqual({ id: worker.received.at(-1)?.id, type: "ruleSetRead", text: "{ rules }" });
      expect(app.applying).toBe(false);
      worker.answer("ruleSetRead", { type: "ruleSetRead", view, check });
      await expect(reading).resolves.toEqual({ ok: true, view, check });
      const limited = app.ruleSetRead("{ big }");
      worker.answer("ruleSetRead", { type: "ruleSetRead", view, refused: "fileBytes" });
      await expect(limited).resolves.toEqual({ ok: true, view, refused: "fileBytes" });
      const refused = app.ruleSetRead("{ plan }");
      worker.answer("ruleSetRead", { type: "ruleSetRefused", refusal: { code: "notRuleSet" } });
      await expect(refused).resolves.toEqual({ ok: false, refusal: { code: "notRuleSet" } });
      expect(app.state).toBe(before);
    });

    it("checks the chosen rows and answers the check or the reason of a refusal", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const checking = app.ruleSetCheck(["rule:a"]);
      expect(worker.received.at(-1)).toMatchObject({ type: "ruleSetCheck", chosen: ["rule:a"] });
      worker.answer("ruleSetCheck", { type: "ruleSetCheck", ...check });
      await expect(checking).resolves.toEqual(check);
      const refused = app.ruleSetCheck([]);
      worker.answer("ruleSetCheck", { type: "failed", message: "Too many rules", edit: "rules" });
      await expect(refused).resolves.toBe("rules");
      expect(app.engineError).toBeUndefined();
      expect(error).not.toHaveBeenCalled();
      error.mockRestore();
    });

    it("updates in one step and counts the chosen rows, or names the revision it only recorded", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const reading = app.ruleSetRead("{ rules }");
      worker.answer("ruleSetRead", { type: "ruleSetRead", view, check });
      await reading;
      const updating = app.ruleSetUpdate(["rule:a", "rule:b"], 2);
      expect(app.applying).toBe(true);
      expect(worker.received.at(-1)).toMatchObject({ type: "ruleSetUpdate", chosen: ["rule:a", "rule:b"] });
      worker.answer("ruleSetUpdate", { type: "state", state: plan({ revision: 2 }) });
      await expect(updating).resolves.toBe(true);
      expect(app.state).toEqual(plan({ revision: 2 }));
      expect(app.status).toEqual({ kind: "rulesUpdated", count: 2 });
      const recording = app.ruleSetUpdate([], 0);
      worker.answer("ruleSetUpdate", { type: "state", state: plan({ revision: 3 }) });
      await expect(recording).resolves.toBe(true);
      expect(app.status).toEqual({ kind: "ruleSetRecorded", name: textFor(view.ruleSet.name, i18n.lang), revision: 4 });
      const refused = app.ruleSetUpdate(["rule:a"], 1);
      worker.answer("ruleSetUpdate", { type: "failed", message: "Too large", edit: "fileBytes" });
      await expect(refused).resolves.toBe("fileBytes");
      expect(app.state).toEqual(plan({ revision: 3 }));
    });

    it("names a rule set without a name by its id", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const reading = app.ruleSetRead("{ rules }");
      worker.answer("ruleSetRead", { type: "ruleSetRead", view: { ...view, ruleSet: { id: "rules", name: undefined, revision: 1 } }, check });
      await reading;
      const recording = app.ruleSetUpdate([], 0);
      worker.answer("ruleSetUpdate", { type: "state", state: plan() });
      await recording;
      expect(app.status).toEqual({ kind: "ruleSetRecorded", name: "rules", revision: 1 });
    });

    it("reads and updates nothing while a file opens", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const opening = app.openFile(picked("Other.urlaub.json", 10, () => new Promise(() => {})));
      await expect(app.ruleSetRead("{ rules }")).resolves.toBeUndefined();
      await expect(app.ruleSetUpdate([], 0)).resolves.toBe(false);
      expect(worker.received.some((r) => r.type.startsWith("ruleSet"))).toBe(false);
      app.cancelOpen();
      await Promise.race([opening, settle()]);
    });
  });

  // Inside app.save's block, for its plan states and its fake worker's answers.
  // Inside app.save's block, for its handles, its fake worker's answers and its waits.
  describe("a rule set for editing", () => {
    const rules = (over: { revision?: number; changed?: boolean; name?: Text; year?: number } = {}): PlanState =>
      ({
        meta: { kind: "ruleSet", previewYear: over.year ?? 2027, period, name: over.name, example: false },
        result: { totals: { planned: 0 } },
        canUndo: false,
        canRedo: false,
        changed: over.changed ?? false,
        revision: over.revision ?? 3,
      }) as unknown as PlanState;
    const meta: RuleSetMeta = { name: "Firma", country: "DE", week: [], minUnit: 240 };
    /** Every call of a recovery or a revision record, by its method's name. */
    let calls: string[];
    const recorder = <T extends object>(kind: string): T =>
      new Proxy({} as T, {
        get: (_target, key) => (...args: unknown[]) => {
          calls.push(`${kind}.${String(key)}`);
          void args;
          return undefined;
        },
      });

    /** From now on every call of the recovery and of the revision record is in `calls`. */
    const record = (): void => {
      calls = [];
      app.recovery = recorder("recovery");
      app.revisions = recorder("revisions");
    };

    beforeEach(() => {
      record();
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(2026, 10, 30, 12));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    /** Picks `file`, whose read answers a rule set with `openList`; returns its worker with the list on show. */
    async function pickRuleSet(file: PickedFile, openList: OpenList = list(0)): Promise<FakeWorker> {
      const opening = app.openFile(file);
      await settle();
      const worker = FakeWorker.all.at(-1)!;
      worker.answer("open", { type: "opened", opened: { kind: "ruleSet", list: openList, ruleSet: meta } });
      await opening;
      expect(app.opening).toMatchObject({ step: "list", kind: "ruleSet" });
      return worker;
    }

    /** Edits the rule set on show: the worker answers `editRuleSet` with `state`. */
    async function edit(worker: FakeWorker, state: PlanState = rules()): Promise<void> {
      app.editRuleSet();
      worker.answer("editRuleSet", { type: "opened", opened: { kind: "plan", state, list: list(0) } });
      await drain();
    }

    it("says the rule set is being built for editing from the press until the worker answers", async () => {
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      expect(app.editingRuleSet).toBe(false);
      app.editRuleSet();
      expect(app.editingRuleSet).toBe(true);
      worker.answer("editRuleSet", { type: "opened", opened: { kind: "plan", state: rules(), list: list(0) } });
      await drain();
      expect(app.opening).toBeUndefined();
      expect(app.editingRuleSet).toBe(false);
    });

    it("puts the rule set on screen in New's starting year, with its handle, and without a recovery copy or a revision look-up", async () => {
      const { handle } = fakeHandle("firma.regeln.json");
      app.recovery = undefined;
      app.revisions = undefined;
      const before = await openPlan(1);
      record();
      const worker = await pickRuleSet(withHandle("firma.regeln.json", handle));
      app.editRuleSet();
      expect(worker.received.at(-1)).toEqual({ id: worker.received.at(-1)?.id, type: "editRuleSet", year: 2027 });
      // The list stays until the worker answers; a second click sends nothing.
      expect(app.opening).toMatchObject({ step: "list", kind: "ruleSet" });
      app.editRuleSet();
      app.acceptOpen();
      expect(worker.received.filter((r) => r.type === "editRuleSet")).toHaveLength(1);
      expect(app.opening).toMatchObject({ step: "list", kind: "ruleSet" });
      worker.answer("editRuleSet", { type: "opened", opened: { kind: "plan", state: rules(), list: list(0) } });
      await drain();
      expect(app.opening).toBeUndefined();
      expect(app.state).toEqual(rules());
      expect(app.screen).toBe("main");
      expect(app.file).toEqual({ name: "firma.regeln.json", handle });
      expect(app.isNew).toBe(false);
      expect(before.terminated).toBe(true);
      expect(worker.terminated).toBe(false);
      expect(worker.received.some((r) => r.type === "fingerprint" || r.type === "snapshot")).toBe(false);
      expect(calls.filter((call) => call.startsWith("revisions.") || ["recovery.accepted", "recovery.others", "recovery.removeSame"].includes(call))).toEqual([]);
    });

    it("sends the next year from October on, as New's year select starts with", async () => {
      vi.setSystemTime(new Date(2026, 8, 30, 12));
      const september = await pickRuleSet(picked("firma.regeln.json"));
      app.editRuleSet();
      expect(september.received.at(-1)).toMatchObject({ type: "editRuleSet", year: 2026 });
      app.cancelOpen();
      vi.setSystemTime(new Date(2026, 9, 1, 12));
      const october = await pickRuleSet(picked("firma.regeln.json"));
      app.editRuleSet();
      expect(october.received.at(-1)).toMatchObject({ type: "editRuleSet", year: 2027 });
    });

    it("keeps no handle after an Error, whose parts the open left out", async () => {
      const { handle } = fakeHandle("firma.regeln.json");
      const errors: OpenList = { entries: [], total: 1, counts: { error: 1, warning: 0, info: 0 } };
      const worker = await pickRuleSet(withHandle("firma.regeln.json", handle), errors);
      await edit(worker, rules({ changed: true }));
      expect(app.file).toEqual({ name: "firma.regeln.json" });
    });

    it("edits nothing within a New run, where the rule set is only for a plan", async () => {
      app.newRun = { back: "ruleSet" };
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      app.editRuleSet();
      expect(worker.received.some((r) => r.type === "editRuleSet")).toBe(false);
      expect(app.opening).toMatchObject({ step: "list", kind: "ruleSet" });
    });

    it("says why when the starting year has too many source days, and keeps the plan on screen", async () => {
      app.recovery = undefined;
      app.revisions = undefined;
      await openPlan(1);
      const before = app.state;
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      app.editRuleSet();
      worker.answer("editRuleSet", { type: "failed", message: "Too many source days", edit: "sourceDays" });
      await drain();
      expect(app.opening).toEqual({ step: "refused", name: "firma.regeln.json", refusal: { code: "limitExceeded", path: "sources", data: { limit: "sourceDays" } } });
      expect(worker.terminated).toBe(true);
      expect(app.state).toBe(before);
      app.acceptOpen();
      expect(app.opening).toBeUndefined();
    });

    it("Cancel while the worker builds the rule set keeps the plan on screen", async () => {
      app.recovery = undefined;
      app.revisions = undefined;
      await openPlan(1);
      const before = app.state;
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      app.editRuleSet();
      app.cancelOpen();
      expect(worker.terminated).toBe(true);
      worker.answer("editRuleSet", { type: "opened", opened: { kind: "plan", state: rules(), list: list(0) } });
      await drain();
      expect(app.state).toBe(before);
      expect(app.opening).toBeUndefined();
    });

    it("Save writes through the handle with the revision raised, says the revision and writes no record", async () => {
      const { handle, texts } = fakeHandle("firma.regeln.json");
      const worker = await pickRuleSet(withHandle("firma.regeln.json", handle));
      await edit(worker, rules({ revision: 3, changed: true }));
      calls = [];
      const saving = app.save("save");
      expect(worker.received.at(-1)).toMatchObject({ type: "save", mode: "same" });
      worker.answer("save", written(4, 2));
      await posted(worker, "saved");
      expect(texts).toEqual(["TEXT"]);
      worker.answer("saved", { type: "state", state: rules({ revision: 4 }) });
      await expect(saving).resolves.toBe(true);
      await drain();
      expect(app.file).toMatchObject({ name: "firma.regeln.json", handle, saved: { downloaded: false } });
      expect(app.status).toEqual({ kind: "revisionSaved", revision: 4, name: "firma.regeln.json", downloaded: false });
      expect(calls.filter((call) => call.startsWith("revisions.") || call === "recovery.saved")).toEqual([]);
    });

    it("Save without a handle asks the save picker for Base.revN.regeln.json as a rule set", async () => {
      const chosen = fakeHandle("firma.rev4.regeln.json");
      const showSaveFilePicker = vi.fn(() => Promise.resolve(chosen.handle));
      vi.stubGlobal("showSaveFilePicker", showSaveFilePicker);
      const worker = await pickRuleSet(picked("firma.rev3.regeln.json"));
      await edit(worker, rules({ revision: 3, changed: true }));
      const saving = app.save("save");
      expect(showSaveFilePicker).toHaveBeenCalledWith({
        suggestedName: "firma.rev4.regeln.json",
        types: [{ description: i18n.t("ruleSet.pickerType"), accept: { "application/json": [".json"] } }],
      });
      worker.answer("save", written(4, 1));
      await posted(worker, "saved");
      worker.answer("saved", { type: "state", state: rules({ revision: 4 }) });
      await expect(saving).resolves.toBe(true);
      expect(chosen.texts).toEqual(["TEXT"]);
    });

    it("Save without a save picker downloads Base.revN.regeln.json and names the download", async () => {
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      await edit(worker, rules({ revision: 1, changed: true }));
      const saving = app.save("save");
      worker.answer("save", written(2, 1));
      await posted(worker, "saved");
      expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "firma.rev2.regeln.json", "application/json"]);
      worker.answer("saved", { type: "state", state: rules({ revision: 2 }) });
      await expect(saving).resolves.toBe(true);
      expect(app.status).toEqual({ kind: "revisionSaved", revision: 2, name: "firma.rev2.regeln.json", downloaded: true });
    });

    it("Save as never writes through the handle and suggests the contract's name as a rule set", async () => {
      const { handle, texts, requestPermission } = fakeHandle("firma.regeln.json");
      const chosen = fakeHandle("Firma.regeln.json");
      const showSaveFilePicker = vi.fn(() => Promise.resolve(chosen.handle));
      vi.stubGlobal("showSaveFilePicker", showSaveFilePicker);
      const worker = await pickRuleSet(withHandle("firma.regeln.json", handle));
      await edit(worker, rules({ revision: 3, name: { de: "Firma", en: "Company" } }));
      const saving = app.save("saveAs");
      expect(requestPermission).not.toHaveBeenCalled();
      expect(showSaveFilePicker).toHaveBeenCalledWith({
        suggestedName: `${i18n.lang === "de" ? "Firma" : "Company"}.regeln.json`,
        types: [{ description: i18n.t("ruleSet.pickerType"), accept: { "application/json": [".json"] } }],
      });
      expect(worker.received.at(-1)).toMatchObject({ type: "save", mode: "copy" });
      worker.answer("save", written(1, 1));
      await posted(worker, "saved");
      worker.answer("saved", { type: "state", state: rules({ revision: 1 }) });
      await expect(saving).resolves.toBe(true);
      expect(texts).toEqual([]);
      expect(chosen.texts).toEqual(["TEXT"]);
      expect(app.file).toMatchObject({ name: "Firma.regeln.json", handle: chosen.handle });
      expect(app.status).toEqual({ kind: "saved", name: "Firma.regeln.json", downloaded: false });
    });

    it("previewYear asks the worker for the year and returns its refusal", async () => {
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      await edit(worker);
      calls = [];
      const shown = app.previewYear(2028);
      expect(worker.received.at(-1)).toEqual({ id: worker.received.at(-1)?.id, type: "previewYear", year: 2028 });
      worker.answer("previewYear", { type: "state", state: rules({ year: 2028 }) });
      await expect(shown).resolves.toBe(true);
      expect(app.state).toEqual(rules({ year: 2028 }));
      const refused = app.previewYear(2029);
      worker.answer("previewYear", { type: "failed", message: "Too many source days", edit: "sourceDays" });
      await expect(refused).resolves.toBe("sourceDays");
      expect(app.state).toEqual(rules({ year: 2028 }));
      expect(app.engineError).toBeUndefined();
      expect(calls.filter((call) => call !== "recovery.keep" && call !== "recovery.changed")).toEqual([]);
    });

    it("a preview year without the focused day moves the focus to the new year's initial day", async () => {
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      await edit(worker);
      app.focusDay = dayFromYmd(2027, 6, 14);
      const later = { from: { year: 2029, month: 1 }, to: { year: 2029, month: 12 } };
      const year = (state: PlanState, within: typeof period): PlanState => ({ ...state, meta: { ...state.meta, period: within } });
      const shown = app.previewYear(2029);
      worker.answer("previewYear", { type: "state", state: year(rules({ year: 2029 }), later) });
      await expect(shown).resolves.toBe(true);
      expect(app.focusDay).toBe(dayFromYmd(2029, 1, 1));
      app.focusDay = dayFromYmd(2029, 3, 5);
      const same = app.previewYear(2029);
      worker.answer("previewYear", { type: "state", state: year(rules({ year: 2029 }), later) });
      await same;
      expect(app.focusDay).toBe(dayFromYmd(2029, 3, 5));
    });

    it("a refused preview year says why in the hint line, and a shown one clears it", async () => {
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      await edit(worker);
      const refused = app.previewYear(2029);
      worker.answer("previewYear", { type: "failed", message: "Too many source days", edit: "sourceDays" });
      await expect(refused).resolves.toBe("sourceDays");
      expect(app.status).toEqual({ kind: "previewYearRefused", year: 2029, reason: "sourceDays" });
      const shown = app.previewYear(2028);
      worker.answer("previewYear", { type: "state", state: rules({ year: 2028 }) });
      await expect(shown).resolves.toBe(true);
      expect(app.status).toBeUndefined();
    });

    it("books no leave: apply, preview and the day detail's preview send nothing to the worker", async () => {
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      await edit(worker);
      const sent = worker.received.length;
      const day = dayFromYmd(2027, 6, 14);
      await app.apply([{ day, take: 480 }]);
      await app.preview([{ day, take: 480 }]);
      await expect(app.previewDay({ day, take: 480 })).resolves.toBeUndefined();
      app.select({ anchor: day, head: day + 2 }, [{ day, take: 480 }]);
      expect(app.selection).toBeUndefined();
      await drain();
      expect(worker.received.slice(sent)).toEqual([]);
      expect(app.hint).toBeUndefined();
      expect(app.leaveChanged).toBe(false);
    });

    it("asks the worker for no day's note or change: dayByHand gives undefined", async () => {
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      await edit(worker);
      const sent = worker.received.length;
      await expect(app.dayByHand(dayFromYmd(2027, 6, 14))).resolves.toBeUndefined();
      expect(worker.received.slice(sent)).toEqual([]);
    });

    it("has no selection mode and no next period", async () => {
      const worker = await pickRuleSet(picked("firma.regeln.json"));
      await edit(worker);
      app.selectMode = true;
      expect(app.selectMode).toBe(false);
      expect(app.nextBasis).toBeUndefined();
    });
  });

  describe("app.close", () => {
    it("close stops the worker and clears the plan", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const day = dayFromYmd(2027, 6, 14);
      app.hint = {} as Hint;
      app.report({ kind: "undo" });
      app.selection = { anchor: day, head: day };
      app.engineError = "failed";
      app.close();
      expect(worker.terminated).toBe(true);
      expect(app.screen).toBe("start");
      expect(app.state).toBeUndefined();
      expect(app.file).toBeUndefined();
      expect(app.hint).toBeUndefined();
      expect(app.status).toBeUndefined();
      expect(app.selection).toBeUndefined();
      expect(app.engineError).toBeUndefined();
    });

    it("close during a save does nothing", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const file = app.file;
      const saving = app.save("save");
      app.close();
      expect(worker.terminated).toBe(false);
      expect(app.screen).toBe("main");
      expect(app.file).toBe(file);
      worker.answer("save", written(2, 1));
      await posted(worker, "saved");
      worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
      await expect(saving).resolves.toBe(true);
      expect(app.state?.revision).toBe(2);
    });

    it("close while a file opens does nothing", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const opening = app.openFile(picked("Other.urlaub.json"));
      await settle();
      expect(app.opening).toBeDefined();
      app.close();
      expect(worker.terminated).toBe(false);
      expect(app.screen).toBe("main");
      expect(app.state).toBeDefined();
      app.cancelOpen();
      await opening;
    });

    it("a change in flight at Close that answers after it changes nothing", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const day = dayFromYmd(2027, 6, 14);
      const change: LeaveChange = { day, take: 480 };
      const applying = app.apply([change]);
      await posted(worker, "apply");
      app.close();
      worker.answer("apply", { type: "state", state: plan({ revision: 1 }) });
      await applying;
      expect(app.screen).toBe("start");
      expect(app.state).toBeUndefined();
      expect(app.status).toBeUndefined();
      expect(app.engineError).toBeUndefined();
      expect(app.applying).toBe(false);
    });

    it("while the prompt's Save runs, Ctrl+O and a drop don't ask again, and the Open dialog follows the save", async () => {
      vi.stubGlobal("HTMLElement", class {});
      vi.stubGlobal("document", { activeElement: null });
      const worker = await open(picked("Plan.urlaub.json"), plan({ changed: true }));
      fileCommands.openKey();
      expect(fileCommands.prompt?.next).toBe("open");
      fileCommands.promptSave();
      expect(fileCommands.prompt).toBeUndefined();
      expect(app.saving).toBe(true);
      const workers = FakeWorker.all.length;
      fileCommands.openKey();
      fileCommands.dropped(picked("Other.urlaub.json"));
      expect(fileCommands.prompt).toBeUndefined();
      expect(fileCommands.choosing).toBe(false);
      expect(FakeWorker.all).toHaveLength(workers);
      worker.answer("save", written(2, 1));
      await posted(worker, "saved");
      worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
      await drain();
      expect(fileCommands.choosing).toBe(true);
      expect(fileCommands.prompt).toBeUndefined();
      fileCommands.cancelChoose();
    });

    it("a drop of several files while the prompt's Save runs shows no refusal, and Close follows the save", async () => {
      vi.stubGlobal("HTMLElement", class {});
      vi.stubGlobal("document", { activeElement: null });
      const worker = await open(picked("Plan.urlaub.json"), plan({ changed: true }));
      fileCommands.close({} as HTMLElement);
      expect(fileCommands.prompt?.next).toBe("close");
      fileCommands.dropped("notOne");
      expect(app.opening).toBeUndefined();
      fileCommands.promptSave();
      expect(app.saving).toBe(true);
      fileCommands.dropped("notOne");
      app.refuse({ code: "notOneFile" });
      expect(app.opening).toBeUndefined();
      worker.answer("save", written(2, 1));
      await posted(worker, "saved");
      worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
      await drain();
      expect(app.screen).toBe("start");
      expect(worker.terminated).toBe(true);
    });
  });

  // Inside app.save's block, for its plan states and its fake worker's answers.
  describe("New", () => {
    const setupData: SetupData = { countries: [] };
    const day = 480;
    const setup: NewSetup = {
      country: "DE",
      state: "BY",
      options: { assumption: true },
      week: { mon: day, tue: day, wed: day, thu: day, fri: day, sat: 0, sun: 0 },
      minUnit: 240,
      range: period,
      allowance: 30 * 480,
    };
    const created = (): Answer => ({ type: "opened", opened: { kind: "plan", state: plan({ changed: true, revision: 0 }), list: list(0) } });

    /** Starts New, answers its setupData and chooses Empty; returns the dialog's worker. */
    async function started(): Promise<FakeWorker> {
      app.startNew();
      const worker = FakeWorker.all.at(-1)!;
      worker.answer("setupData", { type: "setupData", data: setupData });
      await drain();
      app.chooseWay("empty");
      return worker;
    }

    it("startNew starts an engine and asks for setupData", async () => {
      app.startNew();
      expect(FakeWorker.all).toHaveLength(1);
      const [worker] = FakeWorker.all;
      expect(worker!.received.map((r) => r.type)).toEqual(["setupData"]);
      expect(app.newStage).toBe("loading");
      expect(app.newSetup).toBeUndefined();
      worker!.answer("setupData", { type: "setupData", data: setupData });
      await drain();
      expect(app.newStage).toBe("ready");
      expect(app.newSetup).toEqual(setupData);
      // New is open: a second start does nothing.
      app.startNew();
      expect(FakeWorker.all).toHaveLength(1);
    });

    it("createPlan accepts the new plan, unsaved, without a file", async () => {
      const before = await open(picked("Plan.urlaub.json"), plan({ changed: false }));
      const worker = await started();
      const creating = app.createPlan(setup);
      expect(app.newStage).toBe("creating");
      const request = worker.received.at(-1);
      expect(request).toMatchObject({ type: "create", setup });
      expect(request?.type === "create" && request.setup).not.toBe(setup);
      worker.answer("create", created());
      await expect(creating).resolves.toBe(true);
      expect(app.screen).toBe("main");
      expect(app.file).toBeUndefined();
      expect(app.state?.changed).toBe(true);
      expect(app.newStage).toBeUndefined();
      expect(app.newSetup).toBeUndefined();
      expect(app.newFailed).toBeUndefined();
      expect(before.terminated).toBe(true);
      expect(worker.terminated).toBe(false);
      // The new plan's engine takes the changes.
      const applied = app.apply([{ day: 20_100, take: 480 }]);
      expect(worker.received.at(-1)?.type).toBe("apply");
      worker.answer("apply", { type: "state", state: plan() });
      await applied;
    });

    it("a failed create keeps the engine and names its reason", async () => {
      const worker = await started();
      const first = app.createPlan(setup);
      worker.answer("create", { type: "failed", message: "RangeError", reason: "setup" });
      await expect(first).resolves.toBe(false);
      expect(app.newFailed).toBe("setup");
      expect(app.newStage).toBe("ready");
      expect(FakeWorker.all.some((w) => w.terminated)).toBe(false);
      const second = app.createPlan(setup);
      expect(app.newFailed).toBeUndefined();
      expect(worker.received.filter((r) => r.type === "create")).toHaveLength(2);
      worker.answer("create", created());
      await expect(second).resolves.toBe(true);
      expect(app.screen).toBe("main");
    });

    it("a failed setupData sets the failed stage, and Cancel closes New", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      app.startNew();
      const worker = FakeWorker.all.at(-1)!;
      worker.answer("setupData", { type: "failed", message: "TypeError" });
      await drain();
      expect(app.newStage).toBe("failed");
      expect(app.newFailed).toBe("other");
      expect(app.newSetup).toBeUndefined();
      expect(worker.terminated).toBe(true);
      // Create waits for a ready dialog.
      await expect(app.createPlan(setup)).resolves.toBe(false);
      app.cancelNew();
      expect(app.newStage).toBeUndefined();
      expect(app.newFailed).toBeUndefined();
    });

    it("a worker that dies before setupData answers sets the failed stage", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      app.startNew();
      const worker = FakeWorker.all.at(-1)!;
      worker.onerror?.({ message: "boom" });
      await drain();
      expect(app.newStage).toBe("failed");
      expect(app.newFailed).toBe("other");
    });

    it("a worker that dies while the dialog is ready shows no failure, and the next Create starts a fresh engine", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      const worker = await started();
      worker.onerror?.({ message: "boom" });
      await drain();
      expect(app.newStage).toBe("ready");
      expect(app.newFailed).toBeUndefined();
      const workers = FakeWorker.all.length;
      const creating = app.createPlan(setup);
      expect(FakeWorker.all).toHaveLength(workers + 1);
      const fresh = FakeWorker.all.at(-1)!;
      expect(fresh.received.map((r) => r.type)).toEqual(["create"]);
      fresh.answer("create", created());
      await expect(creating).resolves.toBe(true);
    });

    it("cancelNew keeps the answers, startNew after it hands them back, and a successful create clears them", async () => {
      const answers = {
        country: "DE",
        state: "BY",
        week: setup.week,
        minUnit: 240,
        period: { kind: "calendarYear" as const, year: 2027 },
        allowance: "30",
        options: { assumption: true },
        eves: false,
      };
      await started();
      expect(app.newAnswers).toBeUndefined();
      app.cancelNew(answers);
      expect(app.newStage).toBeUndefined();
      expect(app.newAnswers).toEqual(answers);
      // A Cancel without answers, while setupData is pending, keeps the ones before.
      app.startNew();
      expect(app.newAnswers).toEqual(answers);
      app.cancelNew();
      expect(app.newAnswers).toEqual(answers);
      const worker = await started();
      expect(app.newAnswers).toEqual(answers);
      const creating = app.createPlan(setup);
      worker.answer("create", created());
      await expect(creating).resolves.toBe(true);
      expect(app.newAnswers).toBeUndefined();
    });

    it("cancelNew stops the dialog's engine and keeps the plan on screen", async () => {
      const current = await open(picked("Plan.urlaub.json"), plan({ changed: false }));
      const shown = app.state;
      // While setupData is pending.
      app.startNew();
      const loading = FakeWorker.all.at(-1)!;
      app.cancelNew();
      await drain();
      expect(loading.terminated).toBe(true);
      expect(app.newStage).toBeUndefined();
      expect(app.newFailed).toBeUndefined();
      expect(app.newSetup).toBeUndefined();
      // While create is pending.
      const creatingWorker = await started();
      const creating = app.createPlan(setup);
      app.cancelNew();
      await expect(creating).resolves.toBe(false);
      expect(creatingWorker.terminated).toBe(true);
      expect(app.newStage).toBeUndefined();
      expect(app.newFailed).toBeUndefined();
      expect(app.state).toBe(shown);
      expect(app.screen).toBe("main");
      expect(current.terminated).toBe(false);
      // A file opens again afterwards.
      const opening = app.openFile(picked("Other.urlaub.json"));
      await settle();
      expect(app.opening).toBeDefined();
      app.cancelOpen();
      await opening;
    });

    it("startNew does nothing while a file opens or a save runs", async () => {
      const worker = await open(picked("Plan.urlaub.json"), plan());
      const opening = app.openFile(picked("Other.urlaub.json"));
      await settle();
      const workers = FakeWorker.all.length;
      app.startNew();
      expect(FakeWorker.all).toHaveLength(workers);
      expect(app.newStage).toBeUndefined();
      app.cancelOpen();
      await opening;

      const saving = app.save("save");
      app.startNew();
      expect(FakeWorker.all).toHaveLength(workers);
      expect(app.newStage).toBeUndefined();
      worker.answer("save", written(2, 1));
      await posted(worker, "saved");
      worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
      await saving;

      // And the reverse: while New is open, no file opens and the plan doesn't close.
      await started();
      const count = FakeWorker.all.length;
      await app.openFile(picked("Third.urlaub.json"));
      expect(FakeWorker.all).toHaveLength(count);
      expect(app.opening).toBeUndefined();
      app.close();
      expect(app.screen).toBe("main");
      expect(worker.terminated).toBe(false);
    });

    it("Save of a new plan is Save as with the copy name", async () => {
      const worker = await started();
      const creating = app.createPlan(setup);
      worker.answer("create", created());
      await creating;
      const saving = app.save("save");
      expect(worker.received.at(-1)).toMatchObject({ type: "save", mode: "copy" });
      worker.answer("save", written(1, 1));
      await posted(worker, "saved");
      expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "restlos_2027.urlaub.json", "application/json"]);
      worker.answer("saved", { type: "state", state: plan({ revision: 1, changed: false }) });
      await expect(saving).resolves.toBe(true);
      expect(app.file?.name).toBe("restlos_2027.urlaub.json");
    });

    it("isNew is true from Create until the first save, a download included", async () => {
      const worker = await started();
      expect(app.isNew).toBe(false);
      const creating = app.createPlan(setup);
      worker.answer("create", created());
      await creating;
      expect(app.isNew).toBe(true);
      // A change keeps it new.
      const applied = app.apply([{ day: 20_100, take: 480 }]);
      worker.answer("apply", { type: "state", state: plan() });
      await applied;
      expect(app.isNew).toBe(true);
      const saving = app.save("save");
      worker.answer("save", written(1, 1));
      await posted(worker, "saved");
      // Written, but not yet committed by the worker: still new.
      expect(app.isNew).toBe(true);
      worker.answer("saved", { type: "state", state: plan({ revision: 1, changed: false }) });
      await expect(saving).resolves.toBe(true);
      expect(app.file?.saved?.downloaded).toBe(true);
      expect(app.isNew).toBe(false);
    });

    it("a cancelled save picker keeps isNew", async () => {
      vi.stubGlobal("showSaveFilePicker", vi.fn(() => Promise.reject(new DOMException("The user aborted a request.", "AbortError"))));
      const worker = await started();
      const creating = app.createPlan(setup);
      worker.answer("create", created());
      await creating;
      const saving = app.save("save");
      worker.answer("save", written(1, 1));
      await expect(saving).resolves.toBe(false);
      await drain();
      expect(worker.received.some((r) => r.type === "saved")).toBe(false);
      expect(app.isNew).toBe(true);
    });

    it("a failed save keeps isNew", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const worker = await started();
      const creating = app.createPlan(setup);
      worker.answer("create", created());
      await creating;
      const saving = app.save("save");
      worker.answer("save", { type: "failed", message: "RangeError" });
      await expect(saving).resolves.toBe(false);
      expect(app.engineError).toBe("failed");
      expect(app.isNew).toBe(true);
      error.mockRestore();
    });

    describe("leaveChanged", () => {
      /** A plan state with a step to undo and one to redo. */
      const undoable = (): PlanState => ({ ...plan(), canUndo: true, canRedo: true });

      /** Creates a plan from Empty; returns its worker. */
      async function createdPlan(): Promise<FakeWorker> {
        const worker = await started();
        const creating = app.createPlan(setup);
        worker.answer("create", created());
        await creating;
        return worker;
      }

      it("a booking sets leaveChanged", async () => {
        const worker = await createdPlan();
        expect(app.leaveChanged).toBe(false);
        const applying = app.apply([{ day: 20_100, take: 480 }]);
        worker.answer("apply", { type: "state", state: undoable() });
        await applying;
        expect(app.leaveChanged).toBe(true);
      });

      it("undo of the booking keeps leaveChanged", async () => {
        const worker = await createdPlan();
        const applying = app.apply([{ day: 20_100, take: 480 }]);
        worker.answer("apply", { type: "state", state: undoable() });
        await applying;
        const undoing = app.undo();
        worker.answer("undo", { type: "state", state: plan(), step: { kind: "leave" } });
        await undoing;
        expect(app.leaveChanged).toBe(true);
      });

      it("source and settings edits leave it false", async () => {
        const worker = await createdPlan();
        const edits = [
          { edit: { kind: "sourceRename", id: "project", name: "Release" }, step: { kind: "sourceRename", name: { de: "Projekt", en: "Project" } } },
          { edit: { kind: "settings", allowance: 20 * 480 }, step: { kind: "settings" } },
        ] as const;
        for (const { edit, step } of edits) {
          const editing = app.edit(edit, { de: "Projekt", en: "Project" });
          worker.answer("edit", { type: "state", state: undoable() });
          await editing;
          const undoing = app.undo();
          worker.answer("undo", { type: "state", state: undoable(), step });
          await undoing;
          const redoing = app.redo();
          worker.answer("redo", { type: "state", state: undoable(), step });
          await redoing;
        }
        expect(worker.received.filter((r) => r.type === "edit" || r.type === "undo" || r.type === "redo")).toHaveLength(6);
        expect(app.leaveChanged).toBe(false);
      });

      it("opening another plan clears it", async () => {
        const worker = await createdPlan();
        const applying = app.apply([{ day: 20_100, take: 480 }]);
        worker.answer("apply", { type: "state", state: undoable() });
        await applying;
        expect(app.leaveChanged).toBe(true);
        await open(picked("Plan.urlaub.json"), plan({ changed: false }));
        expect(app.leaveChanged).toBe(false);
      });
    });

    it("isNew is false for an opened file and for the example", async () => {
      let worker = await started();
      let creating = app.createPlan(setup);
      worker.answer("create", created());
      await creating;
      expect(app.isNew).toBe(true);
      await open(picked("Plan.urlaub.json"), plan({ changed: false }));
      expect(app.isNew).toBe(false);

      worker = await started();
      creating = app.createPlan(setup);
      worker.answer("create", created());
      await creating;
      expect(app.isNew).toBe(true);
      vi.stubGlobal("document", { getElementById: () => ({ textContent: "{}" }) });
      const opening = app.openExample();
      FakeWorker.all.at(-1)!.answer("open", { type: "opened", opened: { kind: "plan", state: plan({ example: true }), list: list(0) } });
      await opening;
      expect(app.isNew).toBe(false);
    });

    it("isNew goes with Close", async () => {
      const worker = await started();
      const creating = app.createPlan(setup);
      worker.answer("create", created());
      await creating;
      expect(app.isNew).toBe(true);
      app.close();
      expect(app.isNew).toBe(false);
    });

    it("newPlan with unsaved changes asks first", async () => {
      vi.stubGlobal("HTMLElement", class {});
      vi.stubGlobal("document", { activeElement: null });
      await open(picked("Plan.urlaub.json"), plan({ changed: true }));
      const workers = FakeWorker.all.length;
      fileCommands.newPlan(undefined);
      expect(fileCommands.prompt?.next).toBe("new");
      expect(FakeWorker.all).toHaveLength(workers);
      fileCommands.dontSave();
      expect(fileCommands.prompt).toBeUndefined();
      expect(FakeWorker.all).toHaveLength(workers + 1);
      expect(FakeWorker.all.at(-1)!.received.map((r) => r.type)).toEqual(["setupData"]);
      expect(app.newStage).toBe("loading");
    });

    it("newPlan's prompt Save, once the save succeeded, starts New", async () => {
      vi.stubGlobal("HTMLElement", class {});
      vi.stubGlobal("document", { activeElement: null });
      const worker = await open(picked("Plan.urlaub.json"), plan({ changed: true }));
      const workers = FakeWorker.all.length;
      fileCommands.newPlan(undefined);
      expect(fileCommands.prompt?.next).toBe("new");
      fileCommands.promptSave();
      expect(app.saving).toBe(true);
      expect(FakeWorker.all).toHaveLength(workers);
      worker.answer("save", written(2, 1));
      await posted(worker, "saved");
      worker.answer("saved", { type: "state", state: plan({ revision: 2, changed: false }) });
      await drain();
      expect(FakeWorker.all).toHaveLength(workers + 1);
      expect(FakeWorker.all.at(-1)!.received.map((r) => r.type)).toEqual(["setupData"]);
    });

    it("newPlan's prompt Cancel starts nothing", async () => {
      vi.stubGlobal("HTMLElement", class {});
      vi.stubGlobal("document", { activeElement: null });
      await open(picked("Plan.urlaub.json"), plan({ changed: true }));
      const workers = FakeWorker.all.length;
      fileCommands.newPlan(undefined);
      expect(fileCommands.prompt?.next).toBe("new");
      fileCommands.cancelPrompt();
      expect(fileCommands.prompt).toBeUndefined();
      expect(FakeWorker.all).toHaveLength(workers);
      expect(app.newStage).toBeUndefined();
    });

    describe("the ways in", () => {
      const ruleSet: RuleSetMeta = { name: "Beispiel GmbH", country: "DE", state: "BY", week: [], minUnit: 240 };
      const personal: PersonalSetup = { range: period, allowance: 30 * 480 };
      const nextSetup: NextSetup = { range: { from: { year: 2028, month: 1 }, to: { year: 2028, month: 12 } }, allowance: 30 * 480 };
      /** A plan as the next period's page reads it: the allowance panel's numbers and a contract name. */
      const shown = (over: { name?: Text; example?: boolean; changed?: boolean } = {}): PlanState =>
        ({
          meta: { period, name: over.name, example: over.example ?? false, allowance: 30 * 480 },
          result: { totals: { planned: 12 * 480, remaining: 18 * 480 } },
          canUndo: true,
          canRedo: false,
          changed: over.changed ?? false,
          revision: 1,
        }) as unknown as PlanState;

      /** Starts New on the ways-in page and answers its setupData; returns the dialog's worker. */
      async function ways(): Promise<FakeWorker> {
        app.startNew();
        const worker = FakeWorker.all.at(-1)!;
        worker.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        return worker;
      }

      /**
       * "Aus Regelwerk-Datei…" and a rule set picked: the open dialog shows its list; returns the rule set's worker.
       */
      async function ruleSetPicked(openList: OpenList = list(1)): Promise<FakeWorker> {
        await ways();
        app.leaveForRuleSet();
        const opening = app.openFile(picked("rules.regeln.json"));
        await settle();
        const worker = FakeWorker.all.at(-1)!;
        worker.answer("open", { type: "opened", opened: { kind: "ruleSet", list: openList, ruleSet } });
        await opening;
        return worker;
      }

      /** The rule set's steps, ready; returns the rule set's worker. */
      async function ruleSetReady(): Promise<FakeWorker> {
        const worker = await ruleSetPicked();
        app.acceptOpen();
        worker.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        return worker;
      }

      it("New opens on the ways-in page, and chooseWay gives Empty's steps", async () => {
        await ways();
        expect(app.newMode).toBeUndefined();
        expect(app.newBack).toBeUndefined();
        app.chooseWay("empty");
        expect(app.newMode).toEqual({ kind: "empty" });
        app.backToWays();
        expect(app.newMode).toBeUndefined();
        expect(app.newBack).toBe("empty");
        // Without a plan on screen there is no next period.
        app.chooseWay("next");
        expect(app.newMode).toBeUndefined();
      });

      it("startNew takes the way to focus and the rule set hint", () => {
        app.startNew({ back: "ruleSet", ruleSetAgain: true });
        expect(app.newBack).toBe("ruleSet");
        expect(app.newRuleSetAgain).toBe(true);
        app.cancelNew();
        expect(app.newBack).toBeUndefined();
        expect(app.newRuleSetAgain).toBe(false);
      });

      it("a failed setupData leaves the ways usable", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        await open(picked("Plan.urlaub.json"), shown());
        app.startNew();
        FakeWorker.all.at(-1)!.answer("setupData", { type: "failed", message: "TypeError" });
        await drain();
        expect(app.newStage).toBe("failed");
        app.chooseWay("next");
        expect(app.newMode).toEqual({ kind: "next" });
        app.backToWays();
        app.chooseWay("empty");
        expect(app.newMode).toEqual({ kind: "empty" });
        expect(app.newFailed).toBe("other");
        app.backToWays();
        expect(app.newMode).toBeUndefined();
        expect(app.newStage).toBe("failed");
      });

      it("createPlan waits for Empty's steps", async () => {
        const worker = await ways();
        await expect(app.createPlan(setup)).resolves.toBe(false);
        expect(worker.received.map((r) => r.type)).toEqual(["setupData"]);
      });

      it("chooseWay and leaveForRuleSet wait for the ways-in page's save", async () => {
        const worker = await open(picked("Plan.urlaub.json"), shown({ changed: true }));
        const dialog = await ways();
        const saving = app.save("save");
        expect(app.saving).toBe(true);
        app.chooseWay("empty");
        app.chooseWay("next");
        expect(app.newMode).toBeUndefined();
        app.leaveForRuleSet();
        expect(app.newRun).toBeUndefined();
        expect(app.newStage).toBe("ready");
        expect(dialog.terminated).toBe(false);
        worker.answer("save", written(2, 1));
        await posted(worker, "saved");
        worker.answer("saved", { type: "state", state: shown({ changed: false }) });
        await expect(saving).resolves.toBe(true);
        app.chooseWay("empty");
        expect(app.newMode).toEqual({ kind: "empty" });
      });

      it("leaveForRuleSet ends New as Cancel does, keeps Empty's answers and starts the run", async () => {
        const answers = {
          country: "DE",
          state: "BY",
          week: setup.week,
          minUnit: 240,
          period: { kind: "calendarYear" as const, year: 2027 },
          allowance: "30",
          options: {},
          eves: false,
        };
        app.newAnswers = answers;
        const worker = await ways();
        app.leaveForRuleSet();
        expect(worker.terminated).toBe(true);
        expect(app.newStage).toBeUndefined();
        expect(app.newAnswers).toEqual(answers);
        expect(app.newRun).toEqual({ back: "ruleSet" });
        const changed = { ...answers, allowance: "28" };
        await ways();
        app.leaveForRuleSet(changed);
        expect(app.newAnswers).toEqual(changed);
      });

      it("a plan file inside a run never opens, and the plan on screen stays as it is", async () => {
        const current = await open(picked("Plan.urlaub.json"), shown({ changed: true }));
        const before = app.state;
        await ways();
        app.leaveForRuleSet();
        const opening = app.openFile(picked("Other.urlaub.json"));
        await settle();
        const worker = FakeWorker.all.at(-1)!;
        worker.answer("open", { type: "opened", opened: { kind: "plan", state: shown(), list: list(0) } });
        await opening;
        expect(app.opening).toEqual({ step: "notRuleSet", name: "Other.urlaub.json" });
        expect(worker.terminated).toBe(true);
        expect(current.terminated).toBe(false);
        expect(app.state).toBe(before);
        expect(app.state?.changed).toBe(true);
        expect(app.newRun).toEqual({ back: "ruleSet" });
        // Zurück, also Escape: the ways-in page again.
        app.cancelOpen();
        expect(app.opening).toBeUndefined();
        expect(app.newStage).toBe("loading");
        expect(app.newBack).toBe("ruleSet");
        expect(app.newRun).toBeUndefined();
      });

      it("acceptOpen on a rule set gives its steps on its own engine and ends the run", async () => {
        const worker = await ruleSetPicked();
        expect(app.opening).toMatchObject({ step: "list", kind: "ruleSet" });
        app.acceptOpen();
        expect(app.opening).toBeUndefined();
        expect(app.newRun).toBeUndefined();
        // The mode keeps the raw file name; the dialog names the rule set in the UI language.
        expect(app.newMode).toEqual({ kind: "ruleSet", meta: ruleSet, name: "rules.regeln.json", steps: ruleSetSteps(ruleSet) });
        expect(app.newStage).toBe("loading");
        expect(worker.received.map((r) => r.type)).toEqual(["open", "setupData"]);
        worker.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        expect(app.newStage).toBe("ready");
        expect(worker.terminated).toBe(false);
      });

      it("a rule set's mode keeps its raw file name, also without a contract name", async () => {
        await ways();
        app.leaveForRuleSet();
        const opening = app.openFile(picked("firma.regeln.json"));
        await settle();
        FakeWorker.all.at(-1)!.answer("open", { type: "opened", opened: { kind: "ruleSet", list: list(0), ruleSet: { country: "DE", week: [], minUnit: 480 } } });
        await opening;
        app.acceptOpen();
        expect(app.newMode).toMatchObject({ kind: "ruleSet", name: "firma.regeln.json", steps: ["place", "workingTime", "periodAndAllowance"] });
      });

      it("cancelOpen and a refusal's OK inside a run reopen the ways with the focus on the rule set", async () => {
        const worker = await ruleSetPicked();
        app.cancelOpen();
        expect(worker.terminated).toBe(true);
        expect(app.opening).toBeUndefined();
        expect(app.newMode).toBeUndefined();
        expect(app.newStage).toBe("loading");
        expect(app.newBack).toBe("ruleSet");
        expect(app.newRun).toBeUndefined();
        const fresh = FakeWorker.all.at(-1)!;
        expect(fresh).not.toBe(worker);
        expect(fresh.received.map((r) => r.type)).toEqual(["setupData"]);

        fresh.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        app.leaveForRuleSet();
        const refused = app.openFile(picked("bad.json"));
        await settle();
        FakeWorker.all.at(-1)!.answer("open", { type: "refused", refusal: { code: "notJson" } });
        await refused;
        expect(app.opening).toMatchObject({ step: "refused" });
        app.acceptOpen();
        expect(app.opening).toBeUndefined();
        expect(app.newStage).toBe("loading");
        expect(app.newBack).toBe("ruleSet");
      });

      it("Cancel outside a run closes the open dialog without New", async () => {
        const opening = app.openFile(picked("rules.regeln.json"));
        await settle();
        FakeWorker.all.at(-1)!.answer("open", { type: "opened", opened: { kind: "ruleSet", list: list(0), ruleSet } });
        await opening;
        app.cancelOpen();
        expect(app.opening).toBeUndefined();
        expect(app.newStage).toBeUndefined();
      });

      it("backToWays from a rule set stops its engine and asks a fresh one for Empty's setup data", async () => {
        const worker = await ruleSetReady();
        app.backToWays();
        expect(worker.terminated).toBe(true);
        expect(app.newMode).toBeUndefined();
        expect(app.newBack).toBe("ruleSet");
        expect(app.newRuleSetAgain).toBe(true);
        expect(app.newStage).toBe("loading");
        const fresh = FakeWorker.all.at(-1)!;
        expect(fresh.received.map((r) => r.type)).toEqual(["setupData"]);
        fresh.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        expect(app.newStage).toBe("ready");
      });

      it("createFromRuleSet: a failure with a reason keeps the engine, and success gives the new plan", async () => {
        const worker = await ruleSetReady();
        const first = app.createFromRuleSet(personal);
        expect(app.newStage).toBe("creating");
        expect(worker.received.at(-1)).toMatchObject({ type: "plan", setup: personal });
        worker.answer("plan", { type: "failed", message: "RangeError", reason: "setup" });
        await expect(first).resolves.toBe(false);
        expect(app.newFailed).toBe("setup");
        expect(app.newStage).toBe("ready");
        expect(worker.terminated).toBe(false);
        const second = app.createFromRuleSet(personal);
        worker.answer("plan", created());
        await expect(second).resolves.toBe(true);
        expect(app.isNew).toBe(true);
        expect(app.screen).toBe("main");
        expect(app.file).toBeUndefined();
        expect(app.newStage).toBeUndefined();
        expect(app.newMode).toBeUndefined();
        expect(worker.terminated).toBe(false);
      });

      it("createFromRuleSet: a failure without a reason keeps the engine, and a second Create goes out to it", async () => {
        const worker = await ruleSetReady();
        const first = app.createFromRuleSet(personal);
        worker.answer("plan", { type: "failed", message: "TypeError" });
        await expect(first).resolves.toBe(false);
        expect(app.newFailed).toBe("other");
        expect(app.newStage).toBe("ready");
        expect(worker.terminated).toBe(false);
        const plans = worker.received.filter((r) => r.type === "plan").length;
        const second = app.createFromRuleSet(personal);
        expect(worker.received.filter((r) => r.type === "plan")).toHaveLength(plans + 1);
        worker.answer("plan", created());
        await expect(second).resolves.toBe(true);
      });

      it("a death during the rule set's Create gives the failed stage", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        const worker = await ruleSetReady();
        const creating = app.createFromRuleSet(personal);
        worker.onerror?.({ message: "boom" });
        await expect(creating).resolves.toBe(false);
        expect(app.newStage).toBe("failed");
        expect(app.newFailed).toBe("other");
        expect(app.newMode).toMatchObject({ kind: "ruleSet" });
      });

      it("a Create after the rule set's worker died while ready gives the failed stage", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        const worker = await ruleSetReady();
        worker.onerror?.({ message: "boom" });
        await drain();
        expect(app.newStage).toBe("ready");
        const workers = FakeWorker.all.length;
        await expect(app.createFromRuleSet(personal)).resolves.toBe(false);
        expect(FakeWorker.all).toHaveLength(workers);
        expect(app.newStage).toBe("failed");
        expect(app.newFailed).toBe("other");
      });

      it("nextBasis is undefined without a plan and for the example, and else reads the plan on screen", async () => {
        expect(app.nextBasis).toBeUndefined();
        vi.stubGlobal("document", { getElementById: () => ({ textContent: "{}" }) });
        const example = app.openExample();
        FakeWorker.all.at(-1)!.answer("open", { type: "opened", opened: { kind: "plan", state: shown({ example: true }), list: list(0) } });
        await example;
        expect(app.nextBasis).toBeUndefined();
        await ways();
        app.chooseWay("next");
        expect(app.newMode).toBeUndefined();
        app.cancelNew();

        await open(picked("Mein Plan.rev3.urlaub.json"), shown({ name: { de: "Vertrag", en: "Contract" } }));
        // The source is named after the plan's period in both languages, whatever the plan's name.
        const source = { de: "Urlaub Jan – Dez 2027", en: "Leave Jan – Dec 2027" };
        // The plan's name is in the UI language, which follows the system's locale under Node.
        const name = i18n.lang === "de" ? "Vertrag" : "Contract";
        expect(app.nextBasis).toEqual({ range: period, allowance: 30 * 480, remaining: 18 * 480, name, previousName: source });
        await open(picked("Mein Plan.rev3.urlaub.json"), shown());
        expect(app.nextBasis).toMatchObject({ name: "Mein Plan", previousName: source });
        app.file = undefined;
        expect(app.nextBasis).toMatchObject({ name: i18n.t("plan.newName"), previousName: source });
      });

      it("createNext without a left-out leave opens the text in a fresh worker, unsaved", async () => {
        const current = await open(picked("Plan.urlaub.json"), shown());
        const setupWorker = await ways();
        app.chooseWay("next");
        const creating = app.createNext(nextSetup, true);
        expect(app.nextCreating).toBe(true);
        expect(current.received.at(-1)).toMatchObject({ type: "next", setup: nextSetup, include: true });
        current.answer("next", { type: "nextFile", text: "NEXT" });
        await drain();
        const fresh = FakeWorker.all.at(-1)!;
        expect(fresh.received).toEqual([{ id: 1, type: "open", text: "NEXT", example: false, as: "never" }]);
        fresh.answer("open", created());
        await expect(creating).resolves.toBe("created");
        expect(app.isNew).toBe(true);
        expect(app.file).toBeUndefined();
        expect(app.newStage).toBeUndefined();
        expect(app.nextCreating).toBe(false);
        expect(current.terminated).toBe(true);
        expect(setupWorker.terminated).toBe(true);
        expect(fresh.terminated).toBe(false);
      });

      it("createNext with a left-out leave holds the text, and createHeld opens it", async () => {
        const current = await open(picked("Plan.urlaub.json"), shown());
        await ways();
        app.chooseWay("next");
        const workers = FakeWorker.all.length;
        const creating = app.createNext(nextSetup, true);
        current.answer("next", { type: "nextFile", text: "HELD", left: "sourceDays" });
        await expect(creating).resolves.toBe("sourceDays");
        expect(app.heldNext).toEqual({ text: "HELD", left: "sourceDays" });
        expect(app.nextCreating).toBe(false);
        expect(FakeWorker.all).toHaveLength(workers);
        app.dropHeld();
        expect(app.heldNext).toBeUndefined();
        await expect(app.createHeld()).resolves.toBe(false);

        const again = app.createNext(nextSetup, true);
        current.answer("next", { type: "nextFile", text: "HELD", left: "sourceDays" });
        await again;
        const opening = app.createHeld();
        const fresh = FakeWorker.all.at(-1)!;
        expect(fresh.received).toMatchObject([{ type: "open", text: "HELD", example: false, as: "never" }]);
        fresh.answer("open", created());
        await expect(opening).resolves.toBe(true);
        expect(app.isNew).toBe(true);
        expect(app.heldNext).toBeUndefined();
      });

      it("a failed next names its reason in nextFailed, leaves newFailed alone and keeps the page", async () => {
        const current = await open(picked("Plan.urlaub.json"), shown());
        await ways();
        app.chooseWay("next");
        const creating = app.createNext(nextSetup, false);
        current.answer("next", { type: "failed", message: "BuildError", reason: "sourceDays" });
        await expect(creating).resolves.toBe(false);
        expect(app.nextFailed).toBe("sourceDays");
        expect(app.newFailed).toBeUndefined();
        expect(app.nextCreating).toBe(false);
        expect(app.newMode).toEqual({ kind: "next" });
        expect(current.terminated).toBe(false);
        expect(app.engineError).toBeUndefined();
        // The next Create clears it.
        const again = app.createNext(nextSetup, false);
        expect(app.nextFailed).toBeUndefined();
        current.answer("next", { type: "failed", message: "TypeError" });
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        await again;
        expect(app.nextFailed).toBe("other");
        expect(app.newFailed).toBeUndefined();
      });

      it("a failed setupData never shows as a failure of the next period", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        await open(picked("Plan.urlaub.json"), shown());
        app.startNew();
        FakeWorker.all.at(-1)!.answer("setupData", { type: "failed", message: "TypeError" });
        await drain();
        expect(app.newFailed).toBe("other");
        app.chooseWay("next");
        expect(app.newMode).toEqual({ kind: "next" });
        expect(app.nextFailed).toBeUndefined();
        app.cancelNew();

        // A slow setupData that fails while the next period's page shows, by a refusal and by a death.
        app.startNew();
        app.chooseWay("next");
        FakeWorker.all.at(-1)!.answer("setupData", { type: "failed", message: "TypeError" });
        await drain();
        expect(app.newStage).toBe("failed");
        expect(app.nextFailed).toBeUndefined();
        app.cancelNew();
        app.startNew();
        app.chooseWay("next");
        FakeWorker.all.at(-1)!.onerror?.({ message: "boom" });
        await drain();
        expect(app.newStage).toBe("failed");
        expect(app.nextFailed).toBeUndefined();
      });

      it("a next period's failure doesn't carry over to Empty", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        const current = await open(picked("Plan.urlaub.json"), shown());
        app.startNew();
        FakeWorker.all.at(-1)!.answer("setupData", { type: "failed", message: "TypeError" });
        await drain();
        app.chooseWay("next");
        const creating = app.createNext(nextSetup, true);
        current.answer("next", { type: "failed", message: "BuildError", reason: "sourceDays" });
        await creating;
        expect(app.nextFailed).toBe("sourceDays");
        app.backToWays();
        expect(app.nextFailed).toBeUndefined();
        app.chooseWay("empty");
        expect(app.newFailed).not.toBe("sourceDays");
        expect(app.newFailed).toBe("other");
      });

      it("Cancel while next runs drops its answer and keeps the plan's engine; Cancel while the text opens stops the fresh one", async () => {
        const current = await open(picked("Plan.urlaub.json"), shown({ changed: true }));
        const before = app.state;
        await ways();
        app.chooseWay("next");
        const workers = FakeWorker.all.length;
        const creating = app.createNext(nextSetup, true);
        app.cancelNew();
        current.answer("next", { type: "nextFile", text: "NEXT" });
        await expect(creating).resolves.toBe(false);
        expect(FakeWorker.all).toHaveLength(workers);
        expect(current.terminated).toBe(false);
        expect(app.state).toBe(before);
        expect(app.newStage).toBeUndefined();
        const applied = app.apply([{ day: 20_100, take: 480 }]);
        expect(current.received.at(-1)?.type).toBe("apply");
        current.answer("apply", { type: "state", state: shown({ changed: true }) });
        await applied;

        await ways();
        app.chooseWay("next");
        const second = app.createNext(nextSetup, true);
        current.answer("next", { type: "nextFile", text: "NEXT" });
        await drain();
        const fresh = FakeWorker.all.at(-1)!;
        expect(fresh.opens()).toHaveLength(1);
        app.cancelNew();
        expect(fresh.terminated).toBe(true);
        await expect(second).resolves.toBe(false);
        expect(current.terminated).toBe(false);
        expect(app.screen).toBe("main");
      });

      describe("the box for calendar sources", () => {
        it("Cancel and a fresh New drop it", async () => {
          await ways();
          app.newSources = true;
          app.cancelNew();
          expect(app.newSources).toBe(false);
          app.newSources = true;
          app.startNew();
          expect(app.newSources).toBe(false);
        });

        it("a failed Create keeps it", async () => {
          const worker = await ways();
          app.chooseWay("empty");
          app.newSources = true;
          const creating = app.createPlan(setup);
          worker.answer("create", { type: "failed", message: "RangeError", reason: "setup" });
          await expect(creating).resolves.toBe(false);
          expect(app.newSources).toBe(true);
          expect(app.sourcesAfterCreate).toBeUndefined();
        });

        it("a successful Create turns it into the hand-over", async () => {
          // Empty.
          let worker = await ways();
          app.chooseWay("empty");
          app.newSources = true;
          const empty = app.createPlan(setup);
          worker.answer("create", created());
          await expect(empty).resolves.toBe(true);
          expect(app.sourcesAfterCreate).toBe("empty");
          expect(app.newSources).toBe(false);
          app.sourcesAfterCreate = undefined;

          // A rule set, kept through the open dialog that hands it to New.
          await ways();
          app.newSources = true;
          worker = await ruleSetReady();
          expect(app.newSources).toBe(true);
          const fromRuleSet = app.createFromRuleSet(personal);
          worker.answer("plan", created());
          await expect(fromRuleSet).resolves.toBe(true);
          expect(app.sourcesAfterCreate).toBe("ruleSet");
          expect(app.newSources).toBe(false);
          app.sourcesAfterCreate = undefined;

          // The next period.
          let current = await open(picked("Plan.urlaub.json"), shown());
          await ways();
          app.chooseWay("next");
          app.newSources = true;
          const next = app.createNext(nextSetup, true);
          current.answer("next", { type: "nextFile", text: "NEXT" });
          await drain();
          FakeWorker.all.at(-1)!.answer("open", created());
          await expect(next).resolves.toBe("created");
          expect(app.sourcesAfterCreate).toBe("next");
          expect(app.newSources).toBe(false);
          app.sourcesAfterCreate = undefined;

          // A held file of the next period.
          current = await open(picked("Plan.urlaub.json"), shown());
          await ways();
          app.chooseWay("next");
          app.newSources = true;
          const held = app.createNext(nextSetup, true);
          current.answer("next", { type: "nextFile", text: "HELD", left: "sourceDays" });
          await expect(held).resolves.toBe("sourceDays");
          const opening = app.createHeld();
          FakeWorker.all.at(-1)!.answer("open", created());
          await expect(opening).resolves.toBe(true);
          expect(app.sourcesAfterCreate).toBe("next");
          expect(app.newSources).toBe(false);
          app.sourcesAfterCreate = undefined;

          // Without the box.
          worker = await ways();
          app.chooseWay("empty");
          const without = app.createPlan(setup);
          worker.answer("create", created());
          await expect(without).resolves.toBe(true);
          expect(app.sourcesAfterCreate).toBeUndefined();
        });
      });

      describe("fileCommands", () => {
        beforeEach(() => {
          vi.stubGlobal("HTMLElement", class {});
          vi.stubGlobal("document", { activeElement: null });
          fileCommands.opener = undefined;
        });

        it("fromRuleSet with a cancelled picker reopens the ways with the focus on the rule set", async () => {
          const show = vi.fn(() => Promise.reject(new DOMException("The user aborted a request.", "AbortError")));
          vi.stubGlobal("window", { showOpenFilePicker: show });
          const worker = await ways();
          fileCommands.fromRuleSet();
          expect(show).toHaveBeenCalledTimes(1);
          expect(worker.terminated).toBe(true);
          expect(app.newStage).toBeUndefined();
          expect(app.newRun).toEqual({ back: "ruleSet" });
          await drain();
          expect(app.newStage).toBe("loading");
          expect(app.newBack).toBe("ruleSet");
          expect(app.newRun).toBeUndefined();
        });

        it("fromRuleSet opens a picked file as a rule set", async () => {
          const file = picked("rules.regeln.json");
          vi.stubGlobal("window", { showOpenFilePicker: () => Promise.resolve([{ kind: "file", name: "rules.regeln.json", getFile: () => Promise.resolve(file.file) }]) });
          await ways();
          fileCommands.fromRuleSet();
          await drain();
          expect(app.opening).toMatchObject({ name: "rules.regeln.json" });
          expect(app.newRun).toEqual({ back: "ruleSet" });
          app.cancelOpen();
        });

        it("without File System Access, the file input's cancel reopens the ways and its file opens", async () => {
          vi.stubGlobal("window", {});
          const click = vi.fn();
          fileCommands.input = { click } as unknown as HTMLInputElement;
          await ways();
          fileCommands.fromRuleSet();
          expect(click).toHaveBeenCalledTimes(1);
          fileCommands.inputCancelled();
          expect(app.newStage).toBe("loading");
          expect(app.newBack).toBe("ruleSet");
          // A cancel of a later plain Open doesn't reopen New.
          app.cancelNew();
          fileCommands.chooseFile();
          fileCommands.inputCancelled();
          expect(app.newStage).toBeUndefined();

          await ways();
          fileCommands.fromRuleSet();
          fileCommands.inputPicked(picked("rules.regeln.json").file);
          await settle();
          expect(app.opening).toMatchObject({ name: "rules.regeln.json" });
          expect(app.newRun).toEqual({ back: "ruleSet" });
          app.cancelOpen();
          fileCommands.input = undefined;
        });

        it("the box lasts for the New run", async () => {
          vi.stubGlobal("window", {});
          fileCommands.input = { click: vi.fn() } as unknown as HTMLInputElement;
          const worker = await ways();
          app.chooseWay("empty");
          app.newSources = true;
          // Back to the ways and Next again.
          app.backToWays();
          app.chooseWay("empty");
          app.backToWays();
          expect(app.newSources).toBe(true);
          // "Aus Regelwerk-Datei…" and its picker cancelled: back on the ways.
          fileCommands.fromRuleSet();
          expect(worker.terminated).toBe(true);
          expect(app.newSources).toBe(true);
          fileCommands.inputCancelled();
          expect(app.newStage).toBe("loading");
          expect(app.newSources).toBe(true);
          // A plan file within the run, and its dialog cancelled: back on the ways.
          fileCommands.fromRuleSet();
          const opening = app.openFile(picked("Other.urlaub.json"));
          await settle();
          FakeWorker.all.at(-1)!.answer("open", { type: "opened", opened: { kind: "plan", state: shown(), list: list(0) } });
          await opening;
          expect(app.opening).toMatchObject({ step: "notRuleSet" });
          app.cancelOpen();
          expect(app.newStage).toBe("loading");
          expect(app.newSources).toBe(true);
          fileCommands.input = undefined;
        });

        it("a run whose picker cancel was never reported doesn't keep the box for a plain New or Open", async () => {
          vi.stubGlobal("window", {});
          fileCommands.input = { click: vi.fn() } as unknown as HTMLInputElement;
          // A plain New after the run's picker closed without a word.
          await ways();
          app.chooseWay("empty");
          app.newSources = true;
          app.backToWays();
          fileCommands.fromRuleSet();
          expect(app.newRun).toEqual({ back: "ruleSet" });
          fileCommands.newPlan(undefined);
          expect(app.newStage).toBe("loading");
          expect(app.newSources).toBe(false);
          // A plain Open after the same: a rule set it opens starts without the box.
          app.cancelNew();
          await ways();
          app.chooseWay("empty");
          app.newSources = true;
          app.backToWays();
          fileCommands.fromRuleSet();
          expect(app.newRun).toEqual({ back: "ruleSet" });
          fileCommands.openButton({} as HTMLElement);
          expect(app.newRun).toBeUndefined();
          expect(app.newSources).toBe(false);
          fileCommands.inputCancelled();
          fileCommands.input = undefined;
        });

        it("pickAgain closes the plan file's dialog and opens the picker, keeping the run", async () => {
          vi.stubGlobal("window", {});
          const click = vi.fn();
          fileCommands.input = { click } as unknown as HTMLInputElement;
          await ways();
          app.leaveForRuleSet();
          const opening = app.openFile(picked("Other.urlaub.json"));
          await settle();
          FakeWorker.all.at(-1)!.answer("open", { type: "opened", opened: { kind: "plan", state: shown(), list: list(0) } });
          await opening;
          expect(app.opening).toMatchObject({ step: "notRuleSet" });
          fileCommands.pickAgain();
          expect(app.opening).toBeUndefined();
          expect(click).toHaveBeenCalledTimes(1);
          expect(app.newRun).toEqual({ back: "ruleSet" });
          fileCommands.inputCancelled();
          expect(app.newStage).toBe("loading");
          expect(app.newBack).toBe("ruleSet");
          fileCommands.input = undefined;
        });
      });
    });

    describe("the rule sets from restlos", () => {
      const metall: RuleSetMeta = { name: "Metall- und Elektroindustrie BW", country: "DE", state: "BW", week: [], minUnit: 240 };
      /** The page's data block: two of the example rule sets, as the build embeds them. */
      const block = JSON.stringify([
        { key: "metall-elektro-bw", file: JSON.parse(metallText) as unknown },
        { key: "banken", file: JSON.parse(bankenText) as unknown },
      ]);
      const metallOpened = (openList: OpenList = list(0)): Answer => ({ type: "opened", opened: { kind: "ruleSet", list: openList, ruleSet: metall } });

      beforeEach(() => {
        // The list is read on its first use and kept; every test here gives the same block.
        vi.stubGlobal("document", { getElementById: (id: string) => (id === "rule-sets" ? { textContent: block } : null) });
      });

      /** New on the ways-in page, its setupData answered, and the list shown; returns the ways-in page's worker. */
      async function listed(): Promise<FakeWorker> {
        app.startNew();
        const worker = FakeWorker.all.at(-1)!;
        worker.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        app.chooseWay("bundled");
        return worker;
      }

      /** The list, `metall-elektro-bw` chosen and "Weiter": returns the worker that opens it. */
      async function opening(): Promise<FakeWorker> {
        await listed();
        app.selectBundled("metall-elektro-bw");
        app.chooseBundled("metall-elektro-bw");
        await settle();
        return FakeWorker.all.at(-1)!;
      }

      /** The rule set's steps, ready; returns its worker. */
      async function stepsReady(): Promise<FakeWorker> {
        const worker = await opening();
        worker.answer("open", metallOpened());
        await drain();
        worker.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        return worker;
      }

      it('chooseWay("bundled") shows the list and keeps the ways-in page\'s worker', async () => {
        const worker = await listed();
        expect(app.newMode).toEqual({ kind: "bundled" });
        expect(app.newBack).toBe("bundled");
        expect(app.newBundled).toBeUndefined();
        expect(worker.terminated).toBe(false);
        expect(FakeWorker.all).toHaveLength(1);
      });

      it("chooseBundled opens the text in a fresh worker and shows the rule set's steps with its key", async () => {
        const ways = await listed();
        app.selectBundled("metall-elektro-bw");
        expect(app.newBundled).toBe("metall-elektro-bw");
        app.chooseBundled("metall-elektro-bw");
        await settle();
        expect(ways.terminated).toBe(true);
        expect(app.newBundledOpening).toBe(true);
        const worker = FakeWorker.all.at(-1)!;
        expect(worker).not.toBe(ways);
        expect(worker.received).toMatchObject([{ type: "open", text: JSON.stringify(JSON.parse(metallText)), example: false }]);
        worker.answer("open", metallOpened());
        await drain();
        expect(app.newBundledOpening).toBe(false);
        expect(app.newMode).toEqual({ kind: "ruleSet", meta: metall, name: "metall-elektro-bw.regeln.json", steps: ruleSetSteps(metall), bundled: "metall-elektro-bw" });
        expect(app.newMode).toMatchObject({ steps: ["workingTime", "periodAndAllowance"] });
        expect(app.newStage).toBe("loading");
        expect(worker.received.map((r) => r.type)).toEqual(["open", "setupData"]);
        worker.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        expect(app.newStage).toBe("ready");
        expect(app.newRuleSetAgain).toBe(false);
      });

      it("a report entry or a refusal fails the open and loads Empty again", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        for (const answer of [metallOpened(list(1)), { type: "refused", refusal: { code: "notJson" } } as Answer]) {
          const worker = await opening();
          worker.answer("open", answer);
          await drain();
          expect(worker.terminated).toBe(true);
          expect(app.newBundledOpening).toBe(false);
          expect(app.newBundledFailed).toBe("open");
          expect(app.newMode?.kind).toBe("bundled");
          expect(app.newBundled).toBe("metall-elektro-bw");
          const fresh = FakeWorker.all.at(-1)!;
          expect(fresh).not.toBe(worker);
          expect(fresh.received.map((r) => r.type)).toEqual(["setupData"]);
          // A new choice clears the failure.
          app.selectBundled("banken");
          expect(app.newBundledFailed).toBeUndefined();
          app.cancelNew();
        }
        expect(console.error).toHaveBeenCalledTimes(2);
      });

      it("a worker that dies during the open shows the dead failure", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        const worker = await opening();
        worker.onerror?.({});
        await drain();
        expect(app.newBundledOpening).toBe(false);
        expect(app.newBundledFailed).toBe("dead");
        expect(app.newMode?.kind).toBe("bundled");
        const fresh = FakeWorker.all.at(-1)!;
        expect(fresh).not.toBe(worker);
        expect(fresh.received.map((r) => r.type)).toEqual(["setupData"]);
        fresh.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        expect(app.newStage).toBe("ready");
      });

      it("selectBundled during the open drops the old answer", async () => {
        const worker = await opening();
        app.selectBundled("banken");
        expect(worker.terminated).toBe(true);
        expect(app.newBundledOpening).toBe(false);
        expect(app.newBundled).toBe("banken");
        const fresh = FakeWorker.all.at(-1)!;
        expect(fresh.received.map((r) => r.type)).toEqual(["setupData"]);
        worker.answer("open", metallOpened());
        await drain();
        expect(app.newMode?.kind).toBe("bundled");
        expect(app.newBundledFailed).toBeUndefined();
      });

      it("Back from the first step returns to the list with the choice, then Weiter opens it again", async () => {
        const worker = await stepsReady();
        app.backToWays();
        expect(worker.terminated).toBe(true);
        expect(app.newMode).toEqual({ kind: "bundled" });
        expect(app.newBundled).toBe("metall-elektro-bw");
        expect(app.newRuleSetAgain).toBe(false);
        expect(app.newStage).toBe("loading");
        const empty = FakeWorker.all.at(-1)!;
        expect(empty.received.map((r) => r.type)).toEqual(["setupData"]);
        empty.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        app.chooseBundled("metall-elektro-bw");
        await settle();
        expect(empty.terminated).toBe(true);
        const again = FakeWorker.all.at(-1)!;
        expect(again.received.map((r) => r.type)).toEqual(["open"]);
        again.answer("open", metallOpened());
        await drain();
        expect(app.newMode).toMatchObject({ kind: "ruleSet", bundled: "metall-elektro-bw" });
      });

      it("Back from the list returns to the ways with the focus way bundled", async () => {
        const worker = await listed();
        app.backToWays();
        expect(app.newMode).toBeUndefined();
        expect(app.newBack).toBe("bundled");
        expect(worker.terminated).toBe(false);
        expect(FakeWorker.all).toHaveLength(1);
      });

      it("Back from the list while it opens drops the open", async () => {
        const worker = await opening();
        app.backToWays();
        expect(worker.terminated).toBe(true);
        expect(app.newBundledOpening).toBe(false);
        expect(app.newMode).toBeUndefined();
        expect(FakeWorker.all.at(-1)!.received.map((r) => r.type)).toEqual(["setupData"]);
        worker.answer("open", metallOpened());
        await drain();
        expect(app.newMode).toBeUndefined();
      });

      it("Back from the list clears its failure, so a later visit shows no old alert", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        const worker = await opening();
        worker.answer("open", metallOpened(list(1)));
        await drain();
        expect(app.newBundledFailed).toBe("open");
        app.backToWays();
        expect(app.newMode).toBeUndefined();
        expect(app.newBundledFailed).toBeUndefined();
        FakeWorker.all.at(-1)!.answer("setupData", { type: "setupData", data: setupData });
        await drain();
        app.chooseWay("bundled");
        expect(app.newMode).toEqual({ kind: "bundled" });
        expect(app.newBundledFailed).toBeUndefined();
        expect(app.newBundled).toBe("metall-elektro-bw");
      });

      it("Cancel forgets the choice", async () => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        const worker = await opening();
        worker.answer("open", metallOpened(list(1)));
        await drain();
        app.chooseBundled("metall-elektro-bw");
        expect(app.newBundledOpening).toBe(true);
        app.cancelNew();
        expect(app.newBundled).toBeUndefined();
        expect(app.newBundledOpening).toBe(false);
        expect(app.newBundledFailed).toBeUndefined();
        expect(FakeWorker.all.at(-1)!.terminated).toBe(true);
      });
    });
  });

  it("a stopped engine's late written answer does nothing", async () => {
    const { handle, texts } = fakeHandle("Plan.urlaub.json");
    const worker = await open(withHandle("Plan.urlaub.json", handle), plan());
    // Another file waits in its dialog; accepting it while the save runs stops the worker that saves.
    const opening = app.openFile(picked("Other.urlaub.json"));
    await settle();
    FakeWorker.all.at(-1)!.answer("open", { type: "opened", opened: { kind: "plan", state: plan(), list: list(2) } });
    await opening;
    const saving = app.save("save");
    app.acceptOpen();
    expect(worker.terminated).toBe(true);
    worker.answer("save", written(2, 1));
    await expect(saving).resolves.toBe(false);
    await drain();
    expect(texts).toEqual([]);
    expect(download).not.toHaveBeenCalled();
    expect(app.file).toEqual({ name: "Other.urlaub.json" });
  });
});

describe("the revision record", () => {
  const A = "1:0123456789abcdef";
  const B = "1:fedcba9876543210";
  const older: RevisionNote = { kind: "older", own: 2, newest: 5, date: dayFromYmd(2026, 11, 3), how: "saved" };
  const clash: RevisionNote = { kind: "clash", own: 3, newest: 3, date: dayFromYmd(2026, 11, 24), how: "downloaded" };
  const identity = { id: "id", revision: 2, fingerprint: A };
  const errors: OpenList = { entries: [], total: 1, counts: { error: 1, warning: 0, info: 0 } };
  const plan = (example = false): PlanState =>
    ({ meta: { period, example, allowance: 0 }, result: { totals: { planned: 0, remaining: 0 } }, changed: true, revision: 2 }) as unknown as PlanState;
  const opened = (openList = list(0), example = false): Answer => ({ type: "opened", opened: { kind: "plan", state: plan(example), list: openList } });
  const fingerprint = (revision = 2): Answer => ({ type: "fingerprint", plan: { ...identity, revision } });

  const day = 480;
  const setup: NewSetup = {
    country: "DE",
    state: "BY",
    options: { assumption: true },
    week: { mon: day, tue: day, wed: day, thu: day, fri: day, sat: 0, sun: 0 },
    minUnit: 240,
    range: period,
    allowance: 30 * 480,
  };

  let revisions: Revisions;
  /** What the app asked of the record, in order. */
  let calls: string[];
  /** The look-ups and the saves that wait for their answer. */
  let looks: ((note?: RevisionNote) => void)[];
  let saves: ((note?: RevisionNote) => void)[];

  const drain = async (): Promise<void> => {
    for (let i = 0; i < 100; i++) await Promise.resolve();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    calls = [];
    looks = [];
    saves = [];
    revisions = new Revisions(Promise.resolve({ unavailable: "missing" }), () => 0);
    vi.spyOn(revisions, "look").mockImplementation((seen) => {
      calls.push(`look ${JSON.stringify(seen)}`);
      return new Promise((resolve) => looks.push(resolve));
    });
    vi.spyOn(revisions, "opened").mockImplementation((seen) => {
      calls.push(`opened ${JSON.stringify(seen)}`);
      return Promise.resolve();
    });
    vi.spyOn(revisions, "saved").mockImplementation((seen, how) => {
      calls.push(`saved ${how} ${JSON.stringify(seen)}`);
      return new Promise((resolve) => saves.push(resolve));
    });
    app.revisions = revisions;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const seen = (over: Partial<SeenPlan> = {}): string => JSON.stringify({ ...identity, ...over });

  /** Opens a file up to the answered check; returns its worker and the open. */
  async function checked(answer: Answer = opened()): Promise<{ worker: FakeWorker; opening: Promise<void> }> {
    const opening = app.openFile(picked("Plan.urlaub.json"));
    await drain();
    const worker = FakeWorker.all.at(-1)!;
    worker.answer("open", answer);
    await drain();
    return { worker, opening };
  }

  /** Opens a file whose look-up gives `note`. */
  async function open(note?: RevisionNote): Promise<FakeWorker> {
    const { worker, opening } = await checked();
    worker.answer("fingerprint", fingerprint());
    await drain();
    looks.at(-1)!(note);
    await opening;
    await drain();
    return worker;
  }

  /** Saves with the worker's commit; the written file has the fingerprint `B`. */
  async function save(worker: FakeWorker, mode: "save" | "saveAs" = "save", revision = 3): Promise<void> {
    const saving = app.save(mode);
    await drain();
    worker.answer("save", { type: "written", written: { text: "TEXT", fileId: "id", revision, fingerprint: B, token: 1 } });
    await drain();
    worker.answer("saved", { type: "state", state: { ...plan(), revision } });
    await expect(saving).resolves.toBe(true);
  }

  it("an open sets the note with the acceptance, and writes the record after it", async () => {
    const { worker, opening } = await checked();
    expect(worker.received.at(-1)?.type).toBe("fingerprint");
    worker.answer("fingerprint", fingerprint());
    await drain();
    expect(calls).toEqual([`look ${seen()}`]);
    expect(app.screen).toBe("start");
    expect(app.opening).toBeDefined();
    looks[0]!(older);
    await opening;
    expect(app.screen).toBe("main");
    expect(app.revisionNote).toEqual(older);
    await drain();
    expect(calls).toEqual([`look ${seen()}`, `opened ${seen()}`]);
    expect(vi.getTimerCount()).toBe(0);
    app.closeRevisionNote();
    expect(app.revisionNote).toBeUndefined();
  });

  it("an open without a note writes the record too", async () => {
    await open();
    expect(app.revisionNote).toBeUndefined();
    expect(calls).toEqual([`look ${seen()}`, `opened ${seen()}`]);
  });

  it.each([
    ["the fingerprint", false],
    ["the look-up", true],
  ])("accepts after the limit when %s doesn't answer, and its late answer still sets the note", async (_name, first) => {
    const { worker, opening } = await checked();
    if (first) worker.answer("fingerprint", fingerprint());
    await vi.advanceTimersByTimeAsync(LOOK_LIMIT_MS - 1);
    expect(app.screen).toBe("start");
    await vi.advanceTimersByTimeAsync(1);
    await opening;
    expect(app.screen).toBe("main");
    expect(app.revisionNote).toBeUndefined();
    if (!first) worker.answer("fingerprint", fingerprint());
    await drain();
    expect(calls).toEqual([`look ${seen()}`]);
    looks[0]!(older);
    await drain();
    expect(app.revisionNote).toEqual(older);
    expect(calls).toEqual([`look ${seen()}`, `opened ${seen()}`]);
  });

  it("a late answer sets nothing after Close, another open, a save or the worker's death", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    /** Opens a file whose look-up is late. */
    const late = async (): Promise<FakeWorker> => {
      const { worker, opening } = await checked();
      worker.answer("fingerprint", fingerprint());
      await vi.advanceTimersByTimeAsync(LOOK_LIMIT_MS);
      await opening;
      return worker;
    };
    await late();
    app.close();
    looks.at(-1)!(older);
    await drain();
    expect(app.revisionNote).toBeUndefined();

    await late();
    const answer = looks.at(-1)!;
    await open();
    answer(older);
    await drain();
    expect(app.revisionNote).toBeUndefined();

    await save(await late());
    looks.at(-1)!(older);
    await drain();
    expect(app.revisionNote).toBeUndefined();

    const worker = await late();
    worker.onerror?.({});
    looks.at(-1)!(older);
    await drain();
    expect(app.revisionNote).toBeUndefined();
    vi.mocked(console.error).mockRestore();
  });

  it("Cancel and a death during the wait drop the answer and write nothing", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const cancelled = await checked();
    app.cancelOpen();
    await vi.advanceTimersByTimeAsync(LOOK_LIMIT_MS);
    await cancelled.opening;
    expect(app.screen).toBe("start");
    expect(app.opening).toBeUndefined();
    // Cancel stopped the worker: that is no failure.
    expect(error).not.toHaveBeenCalled();

    const looking = await checked();
    looking.worker.answer("fingerprint", fingerprint());
    await drain();
    app.cancelOpen();
    looks[0]!(older);
    await looking.opening;
    await drain();
    expect(app.screen).toBe("start");
    expect(app.revisionNote).toBeUndefined();

    const dying = await checked();
    dying.worker.onerror?.({});
    await dying.opening;
    expect(app.opening).toMatchObject({ step: "refused", refusal: { code: "failed" } });
    expect(calls).toEqual([`look ${seen()}`]);
    expect(error).toHaveBeenCalledTimes(1);
    app.acceptOpen();

    // While a list shows, with the look-up answered.
    const listed = await checked(opened(list(1)));
    listed.worker.answer("fingerprint", fingerprint());
    await drain();
    listed.worker.onerror?.({});
    await drain();
    expect(app.opening).toMatchObject({ step: "refused", refusal: { code: "failed" } });
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });

  it("looks up while a list shows, and OK accepts at once with the note", async () => {
    const { worker, opening } = await checked(opened(list(1)));
    await opening;
    expect(app.opening).toMatchObject({ step: "list" });
    worker.answer("fingerprint", fingerprint());
    await drain();
    looks[0]!(older);
    await drain();
    expect(app.revisionNote).toBeUndefined();
    expect(calls).toEqual([`look ${seen()}`]);
    app.acceptOpen();
    expect(app.revisionNote).toEqual(older);
    await drain();
    expect(calls).toEqual([`look ${seen()}`, `opened ${seen()}`]);
  });

  it("OK on a list doesn't wait for a late answer, and Cancel drops it", async () => {
    const { worker } = await checked(opened(list(1)));
    app.acceptOpen();
    expect(app.screen).toBe("main");
    expect(app.revisionNote).toBeUndefined();
    worker.answer("fingerprint", fingerprint());
    await drain();
    looks[0]!(older);
    await drain();
    expect(app.revisionNote).toEqual(older);

    app.close();
    const second = await checked(opened(list(1)));
    second.worker.answer("fingerprint", fingerprint());
    await drain();
    app.cancelOpen();
    looks[1]!(older);
    await drain();
    expect(app.revisionNote).toBeUndefined();
    expect(calls.filter((call) => call.startsWith("opened"))).toHaveLength(1);
  });

  it("a file opened without its broken parts has no fingerprint", async () => {
    const { worker } = await checked(opened(errors));
    worker.answer("fingerprint", fingerprint());
    await drain();
    looks[0]!();
    app.acceptOpen();
    await drain();
    const left = JSON.stringify({ id: "id", revision: 2 });
    expect(calls).toEqual([`look ${left}`, `opened ${left}`]);
  });

  it("a file opened with a suggested part has no fingerprint", async () => {
    const { worker } = await checked({ type: "opened", opened: { kind: "plan", state: plan(), list: list(1), partSuggested: true } });
    worker.answer("fingerprint", fingerprint());
    await drain();
    looks[0]!();
    app.acceptOpen();
    await drain();
    const left = JSON.stringify({ id: "id", revision: 2 });
    expect(calls).toEqual([`look ${left}`, `opened ${left}`]);
  });

  it("the example, a rule set, a refused file and a plan file in a New run never look up and never write", async () => {
    vi.stubGlobal("document", { getElementById: () => ({ textContent: "{}" }) });
    const example = app.openExample();
    FakeWorker.all.at(-1)!.answer("open", opened(list(0), true));
    await example;
    await checked({ type: "opened", opened: { kind: "ruleSet", list: list(1), ruleSet: { country: "DE", week: [], minUnit: 480 } } });
    app.cancelOpen();
    await checked({ type: "refused", refusal: { code: "notJson" } });
    app.cancelOpen();
    app.newRun = { back: "ruleSet" };
    await checked();
    app.newRun = undefined;
    app.cancelOpen();
    await drain();
    expect(calls).toEqual([]);
    expect(FakeWorker.all.flatMap((worker) => worker.received).filter((r) => r.type === "fingerprint")).toEqual([]);
  });

  it("a Create and the next period never look up and never write, and clear the note", async () => {
    await open(older);
    const before = calls.length;
    app.startNew();
    const worker = FakeWorker.all.at(-1)!;
    worker.answer("setupData", { type: "setupData", data: { countries: [] } });
    await drain();
    app.chooseWay("empty");
    const creating = app.createPlan(setup);
    worker.answer("create", opened());
    await expect(creating).resolves.toBe(true);
    expect(app.revisionNote).toBeUndefined();

    const current = await open(older);
    app.startNew();
    FakeWorker.all.at(-1)!.answer("setupData", { type: "setupData", data: { countries: [] } });
    await drain();
    app.chooseWay("next");
    const next = app.createNext({ range: period, allowance: 30 * 480 }, true);
    current.answer("next", { type: "nextFile", text: "NEXT" });
    await drain();
    FakeWorker.all.at(-1)!.answer("open", opened());
    await expect(next).resolves.toBe("created");
    expect(app.revisionNote).toBeUndefined();
    await drain();
    expect(calls.slice(before)).toEqual([`look ${seen()}`, `opened ${seen()}`]);
  });

  it("the example, Close and another open clear the note", async () => {
    await open(older);
    await open();
    expect(app.revisionNote).toBeUndefined();
    await open(older);
    app.close();
    expect(app.revisionNote).toBeUndefined();
    await open(older);
    vi.stubGlobal("document", { getElementById: () => ({ textContent: "{}" }) });
    const example = app.openExample();
    FakeWorker.all.at(-1)!.answer("open", opened(list(0), true));
    await example;
    expect(app.revisionNote).toBeUndefined();
  });

  it("a save clears the note, doesn't wait for the record, and a warned plan gets no other note", async () => {
    const worker = await open(older);
    app.revisionNoteShown();
    await save(worker);
    expect(app.revisionNote).toBeUndefined();
    expect(app.saving).toBe(false);
    await drain();
    expect(calls.at(-1)).toBe(`saved downloaded ${seen({ revision: 3, fingerprint: B })}`);
    saves[0]!(clash);
    await drain();
    expect(app.revisionNote).toBeUndefined();
  });

  it("a plan warned by a note the user closed counts as warned", async () => {
    const worker = await open(older);
    app.revisionNoteShown();
    app.closeRevisionNote();
    await save(worker);
    await drain();
    saves[0]!(clash);
    await drain();
    expect(app.revisionNote).toBeUndefined();
  });

  it("a save of a plan that wasn't warned sets clash, once", async () => {
    const worker = await open();
    await save(worker);
    await drain();
    saves[0]!(clash);
    await drain();
    expect(app.revisionNote).toEqual(clash);
    app.revisionNoteShown();
    await save(worker, "save", 4);
    expect(app.revisionNote).toBeUndefined();
    await drain();
    saves[1]!({ ...clash, own: 4, newest: 9 });
    await drain();
    expect(app.revisionNote).toBeUndefined();
  });

  it("a save followed at once by Close still raises the record, with the written file's values", async () => {
    const worker = await open();
    await save(worker);
    app.close();
    await drain();
    expect(worker.terminated).toBe(true);
    expect(worker.received.filter((r) => r.type === "fingerprint")).toHaveLength(1);
    expect(calls.at(-1)).toBe(`saved downloaded ${seen({ revision: 3, fingerprint: B })}`);
    saves[0]!(clash);
    await drain();
    expect(app.revisionNote).toBeUndefined();
  });

  it("a save compares after the worker's commit, not before", async () => {
    const worker = await open();
    const saving = app.save("save");
    await drain();
    worker.answer("save", { type: "written", written: { text: "TEXT", fileId: "id", revision: 3, fingerprint: B, token: 1 } });
    await drain();
    expect(saves).toHaveLength(0);
    worker.answer("saved", { type: "state", state: { ...plan(), revision: 3 } });
    await saving;
    expect(saves).toHaveLength(1);
  });

  it("a save keeps a clash that hasn't shown yet, and takes one that showed", async () => {
    const worker = await open();
    await save(worker);
    await drain();
    saves[0]!(clash);
    await drain();
    expect(app.revisionNote).toEqual(clash);
    // The note is held, as by a pressed pointer. The next save has nothing to say.
    await save(worker, "save", 4);
    await drain();
    saves[1]!();
    await drain();
    expect(app.revisionNote).toEqual(clash);
    app.revisionNoteShown();
    await save(worker, "save", 5);
    expect(app.revisionNote).toBeUndefined();
  });

  it("Save as takes a clash that hasn't shown yet", async () => {
    const worker = await open();
    await save(worker);
    await drain();
    saves[0]!(clash);
    await drain();
    await save(worker, "saveAs", 1);
    expect(app.revisionNote).toBeUndefined();
  });

  it("a save sets no note once the worker died", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const worker = await open();
    await save(worker);
    await drain();
    worker.onerror?.({});
    saves[0]!(clash);
    await drain();
    expect(app.revisionNote).toBeUndefined();
    error.mockRestore();
  });

  it("a note that a save takes away before it showed doesn't count as a warning", async () => {
    const worker = await open(older);
    await save(worker);
    await drain();
    saves[0]!(clash);
    await drain();
    expect(app.revisionNote).toEqual(clash);
    // Nor does a clash that another one replaces before it showed.
    await save(worker, "save", 4);
    await drain();
    saves[1]!({ ...clash, own: 4, newest: 9 });
    await drain();
    expect(app.revisionNote).toMatchObject({ own: 4, newest: 9 });
  });

  it("without a note, revisionNoteShown warns of nothing", async () => {
    const worker = await open();
    app.revisionNoteShown();
    await save(worker);
    await drain();
    saves[0]!(clash);
    await drain();
    expect(app.revisionNote).toEqual(clash);
  });

  it("a save through a handle is saved, not downloaded", async () => {
    const handle: FileHandle = {
      kind: "file",
      name: "Plan.urlaub.json",
      getFile: () => Promise.reject(new Error("unused")),
      requestPermission: () => Promise.resolve("granted"),
      createWritable: () => Promise.resolve({ write: () => Promise.resolve(), close: () => Promise.resolve() }),
    };
    const worker = await open();
    app.file = { name: "Plan.urlaub.json", handle };
    await save(worker);
    await drain();
    expect(calls.at(-1)).toBe(`saved saved ${seen({ revision: 3, fingerprint: B })}`);
  });

  it("sets no note after a save when the plan is closed or replaced meanwhile, nor at the highest revision", async () => {
    const max = Number.MAX_SAFE_INTEGER;
    const first = await open();
    await save(first);
    await drain();
    app.close();
    saves[0]!(clash);
    await drain();
    expect(app.revisionNote).toBeUndefined();

    const second = await open();
    await save(second);
    await drain();
    const third = await open();
    saves[1]!(clash);
    await drain();
    expect(app.revisionNote).toBeUndefined();

    await save(third, "save", max);
    await drain();
    saves[2]!({ ...clash, own: max, newest: max });
    await drain();
    expect(app.revisionNote).toBeUndefined();
    expect(calls.at(-1)).toContain("saved");
  });

  it("Save as clears the warned flag and drops the answer of the save before it", async () => {
    const worker = await open(older);
    await save(worker, "saveAs", 1);
    expect(app.revisionNote).toBeUndefined();
    await drain();
    saves[0]!({ ...clash, own: 1, newest: 1 });
    await drain();
    expect(app.revisionNote).toMatchObject({ kind: "clash", own: 1 });

    const other = await open();
    await save(other);
    await drain();
    await save(other, "saveAs", 1);
    saves[1]!(clash);
    await drain();
    expect(app.revisionNote).toBeUndefined();
  });

  it("a cancelled Save as keeps the note", async () => {
    vi.stubGlobal("showSaveFilePicker", () => Promise.reject(new DOMException("The user aborted a request.", "AbortError")));
    const worker = await open(older);
    const saving = app.save("saveAs");
    await drain();
    worker.answer("save", { type: "written", written: { text: "TEXT", fileId: "id", revision: 1, fingerprint: "1:0123456789abcdef", token: 1 } });
    await expect(saving).resolves.toBe(false);
    expect(app.revisionNote).toEqual(older);
  });

  it("a failed fingerprint request is logged, is no engine error and gives no note", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { worker, opening } = await checked();
    worker.answer("fingerprint", { type: "failed", message: "RangeError" });
    await opening;
    expect(app.screen).toBe("main");
    expect(app.engineError).toBeUndefined();
    expect(error).toHaveBeenCalledTimes(1);
    await drain();
    expect(calls).toEqual([]);
    // A save needs no request: the written file has its fingerprint.
    await save(worker);
    expect(calls).toEqual([`saved downloaded ${seen({ revision: 3, fingerprint: B })}`]);
    // A death is logged once, by itself, also with a request in flight; Close stops a request without a word.
    /** Opens a file whose fingerprint is late. */
    const late = async (): Promise<FakeWorker> => {
      const next = await checked();
      await vi.advanceTimersByTimeAsync(LOOK_LIMIT_MS);
      await next.opening;
      return next.worker;
    };
    (await late()).onerror?.({});
    await drain();
    expect(app.engineError).toBe("dead");
    expect(error).toHaveBeenCalledTimes(2);
    await late();
    app.close();
    await drain();
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});

describe("the recovery copies", () => {
  const A = "1:0123456789abcdef";
  const B = "1:fedcba9876543210";

  /** A worker that answers what only reads its plan: `text`, changed as `changed` says, on the base `revision`. */
  class PlanWorker extends FakeWorker {
    text = "base";
    changed = false;
    revision = 2;
    silent = false;
    override postMessage(message: Request): void {
      super.postMessage(message);
      if (this.silent || (message.type !== "fingerprint" && message.type !== "snapshot")) return;
      const base = { id: "id", revision: this.revision, fingerprint: this.revision === 2 ? A : B };
      const { text, changed } = this;
      queueMicrotask(() => {
        if (message.type === "snapshot") this.answer("snapshot", { type: "snapshot", snapshot: { text, changed, base } });
        else this.answer("fingerprint", { type: "fingerprint", plan: base });
      });
    }
    /** The answer of a change. */
    become(text: string, type: Request["type"] = "apply"): void {
      this.text = text;
      this.changed = text !== "base";
      this.answer(type, { type: "state", state: plan(this.changed) });
    }
  }

  const plan = (changed: boolean, example = false, name?: Text): PlanState =>
    ({ meta: { period, example, name, allowance: 0 }, result: { totals: { planned: 0, remaining: 0 } }, changed, revision: 2, canUndo: changed }) as unknown as PlanState;
  const opened = (state: PlanState, openList = list(0)): Answer => ({ type: "opened", opened: { kind: "plan", state, list: openList } });
  const errors: OpenList = { entries: [], total: 1, counts: { error: 1, warning: 0, info: 0 } };
  const change: LeaveChange = { day: 20_100, take: 480 };
  const handle = (): FileHandle => ({
    kind: "file",
    name: "Plan.urlaub.json",
    getFile: () => Promise.reject(new Error("unused")),
    requestPermission: () => Promise.resolve("granted"),
    createWritable: () => Promise.resolve({ write: () => Promise.resolve(), close: () => Promise.resolve() }),
  });

  let made: ReturnType<typeof makeRecovery>;
  const workers = (): PlanWorker[] => FakeWorker.all as PlanWorker[];
  const button = {} as HTMLElement;

  const drain = async (): Promise<void> => {
    for (let i = 0; i < 5; i++) await made.frame();
  };

  beforeEach(() => {
    app.close();
    FakeWorker.all = [];
    vi.stubGlobal("Worker", PlanWorker);
    vi.stubGlobal("HTMLElement", class {});
    vi.stubGlobal("document", { activeElement: null, getElementById: () => ({ textContent: "{}" }) });
    vi.stubGlobal("window", {});
    fileCommands.input = { click: () => undefined } as unknown as HTMLInputElement;
    fileCommands.opener = undefined;
    made = makeRecovery();
    app.recovery = made.recovery;
  });

  afterEach(() => {
    fileCommands.prompt = undefined;
    fileCommands.choosing = false;
    app.cancelOpen();
    app.cancelNew();
    app.close();
  });

  async function open(openList = list(0), name = "Plan.rev2.urlaub.json"): Promise<PlanWorker> {
    const opening = app.openFile(picked(name));
    await drain();
    const worker = workers().at(-1)!;
    worker.answer("open", opened(plan(openList.counts.error > 0), openList));
    await opening;
    if (openList.total > 0) app.acceptOpen();
    await drain();
    return worker;
  }
  async function book(worker: PlanWorker, text = "x"): Promise<void> {
    const applying = app.apply([change]);
    worker.become(text);
    await applying;
    await drain();
  }
  async function edited(): Promise<PlanWorker> {
    const worker = await open();
    await book(worker);
    expect(made.record()).toMatchObject({ text: "x" });
    return worker;
  }
  async function save(worker: PlanWorker, mode: "save" | "saveAs" = "save"): Promise<void> {
    const saving = app.save(mode);
    await drain();
    worker.answer("save", { type: "written", written: { text: worker.text, fileId: mode === "save" ? "id" : "new", revision: 3, fingerprint: B, token: 1 } });
    await drain();
    worker.revision = 3;
    worker.changed = false;
    worker.answer("saved", { type: "state", state: plan(false) });
    await expect(saving).resolves.toBe(true);
    await drain();
  }
  /** Picks a file in the file input, whose check ends. */
  async function pick(openList = list(0)): Promise<void> {
    fileCommands.inputPicked(picked("Other.urlaub.json").file);
    await drain();
    workers().at(-1)!.answer("open", opened(plan(false), openList));
    await drain();
  }
  async function startNew(): Promise<PlanWorker> {
    const worker = workers().at(-1)!;
    worker.answer("setupData", { type: "setupData", data: { countries: [] } });
    await drain();
    app.chooseWay("empty");
    return worker;
  }
  async function create(worker: PlanWorker): Promise<void> {
    const creating = app.createPlan({ country: "DE", state: "BY", options: {}, week: { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 }, minUnit: 240, range: period, allowance: 0 });
    worker.changed = true;
    worker.answer("create", opened(plan(true)));
    await creating;
    await drain();
  }

  it("a change is written, with the file's base name, and undo to the base deletes it", async () => {
    const worker = await edited();
    expect(made.record()).toMatchObject({ id: "id", revision: 2, fingerprint: A, name: "Plan", neverSaved: false, downloaded: false, changed: true });
    const undoing = app.undo();
    worker.become("base", "undo");
    await undoing;
    await drain();
    expect(made.record()).toBeUndefined();
  });

  it("an edit is a change too", async () => {
    const worker = await open();
    const editing = app.edit({ kind: "settings" } as never, { de: "", en: "" });
    worker.become("x", "edit");
    await editing;
    await drain();
    expect(made.record()).toMatchObject({ text: "x" });
  });

  it("a file opened without parts: no copy before its first change, and no fingerprint", async () => {
    const worker = await open(errors);
    expect(made.record()).toBeUndefined();
    await book(worker);
    expect(made.record()).toMatchObject({ changed: true });
    expect(made.record()).not.toHaveProperty("fingerprint");
  });

  it("a file whose part of a day was suggested has no fingerprint", async () => {
    const opening = app.openFile(picked("Plan.urlaub.json"));
    await drain();
    const worker = workers().at(-1)!;
    worker.answer("open", { type: "opened", opened: { kind: "plan", state: plan(false), list: list(1), partSuggested: true } });
    await opening;
    app.acceptOpen();
    await drain();
    await book(worker);
    expect(made.record()).not.toHaveProperty("fingerprint");
  });

  it("the example has none until it is saved", async () => {
    const opening = app.openExample();
    await drain();
    const worker = workers().at(-1)!;
    worker.answer("open", opened(plan(false, true)));
    await opening;
    const applying = app.apply([change]);
    worker.answer("apply", { type: "state", state: plan(true, true) });
    await applying;
    await drain();
    expect(made.store.records.recovery.size).toBe(0);
    expect(worker.received.some(({ type }) => type === "snapshot" || type === "fingerprint")).toBe(false);
    await save(worker);
    expect(made.record()).toMatchObject({ text: "base", downloaded: true, changed: false });
  });

  it("a new plan has one at once, named as Save as suggests", async () => {
    fileCommands.newPlan(undefined);
    await create(await startNew());
    expect(made.record()).toMatchObject({ neverSaved: true, changed: true, name: "restlos_2027" });
    const worker = workers().at(-1)!;
    const applying = app.apply([change]);
    worker.answer("apply", { type: "state", state: plan(true, false, { de: "Vertrag", en: "Contract" }) });
    await applying;
    await drain();
    // The plan's name is in the UI language, which follows the system's locale under Node.
    expect(made.record()).toMatchObject({ name: `${i18n.lang === "de" ? "Vertrag" : "Contract"}_2027` });
  });

  it("a save by download keeps the written text, Save as with the new id", async () => {
    const worker = await edited();
    await save(worker);
    expect(made.record()).toMatchObject({ id: "id", text: "x", revision: 3, fingerprint: B, downloaded: true, changed: false });
    worker.text = "y";
    await save(worker, "saveAs");
    expect(made.record()).toMatchObject({ id: "new", text: "y", downloaded: true, changed: false });
    expect(made.store.records.recovery.size).toBe(1);
  });

  it("a save through a handle deletes it", async () => {
    const worker = await edited();
    app.file = { name: "Plan.urlaub.json", handle: handle() };
    await save(worker);
    expect(made.record()).toBeUndefined();
  });

  it.each(["cancelled", "failed", "dead"])("a save that is %s keeps it", async (how) => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const worker = await edited();
    if (how === "cancelled") vi.stubGlobal("showSaveFilePicker", () => Promise.reject(new DOMException("", "AbortError")));
    const saving = app.save("saveAs");
    await drain();
    worker.answer("save", { type: "written", written: { text: "x", fileId: "id", revision: 3, fingerprint: B, token: 1 } });
    await drain();
    if (how === "failed") worker.answer("saved", { type: "failed", message: "no" });
    if (how === "dead") worker.onerror?.({});
    await expect(saving).resolves.toBe(false);
    await drain();
    expect(made.record()).toMatchObject({ text: "x", changed: true });
    error.mockRestore();
  });

  describe("Don't save", () => {
    const ways: [string, () => Promise<void>][] = [
      ["Close", () => { fileCommands.close(button); fileCommands.dontSave(); return Promise.resolve(); }],
      ["Open", async () => { fileCommands.openButton(button); fileCommands.dontSave(); await pick(); }],
      ["Ctrl+O", async () => { fileCommands.openKey(); fileCommands.dontSave(); fileCommands.chooseFile(); await pick(); }],
      ["a drop", async () => {
        fileCommands.dropped(picked("Other.urlaub.json"));
        fileCommands.dontSave();
        await drain();
        workers().at(-1)!.answer("open", opened(plan(false)));
      }],
      ["New", async () => { fileCommands.newPlan(undefined); fileCommands.dontSave(); await create(await startNew()); }],
    ];
    it.each(ways)("of %s deletes it", async (_name, go) => {
      const worker = await edited();
      await go();
      await drain();
      expect(made.record()).toBeUndefined();
      expect(worker.terminated).toBe(true);
    });

    it.each(ways)("of %s leaves the downloaded text", async (_name, go) => {
      const worker = await edited();
      await save(worker);
      await book(worker, "y");
      expect(made.record()).toMatchObject({ text: "y", changed: true, downloaded: true });
      await go();
      await drain();
      expect(made.record()).toMatchObject({ text: "x", changed: false, downloaded: true });
    });

    it.each(ways)("of %s with a dead worker keeps it", async (_name, go) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const worker = await edited();
      worker.onerror?.({});
      await go();
      await drain();
      expect(made.record()).toMatchObject({ text: "x", changed: true });
      error.mockRestore();
    });

    const cancels: [string, () => Promise<void>][] = [
      ["the picker's cancel", () => { fileCommands.openButton(button); fileCommands.dontSave(); fileCommands.inputCancelled(); return Promise.resolve(); }],
      ["a pick without a file", () => { fileCommands.openButton(button); fileCommands.dontSave(); fileCommands.inputPicked(undefined); return Promise.resolve(); }],
      ["Chromium's picker's cancel", async () => {
        vi.stubGlobal("window", { showOpenFilePicker: () => Promise.reject(new DOMException("", "AbortError")) });
        fileCommands.openButton(button);
        fileCommands.dontSave();
        await drain();
      }],
      ["a file that can't be got", async () => {
        vi.stubGlobal("window", { showOpenFilePicker: () => Promise.resolve([{ kind: "file", name: "a", getFile: () => Promise.reject(new Error("no")) }]) });
        fileCommands.openButton(button);
        fileCommands.dontSave();
        await drain();
        app.acceptOpen();
      }],
      ["the Open dialog's cancel", () => { fileCommands.openKey(); fileCommands.dontSave(); fileCommands.cancelChoose(); return Promise.resolve(); }],
      ["the list's cancel", async () => { fileCommands.openButton(button); fileCommands.dontSave(); await pick(errors); expect(app.opening?.step).toBe("list"); app.cancelOpen(); }],
      ["a refusal", async () => {
        fileCommands.openButton(button);
        fileCommands.dontSave();
        fileCommands.inputPicked(picked("big.json", 10_485_764).file);
        await drain();
        app.acceptOpen();
      }],
      ["a drop of two files", () => { fileCommands.openKey(); fileCommands.dontSave(); fileCommands.dropped("notOne"); app.acceptOpen(); return Promise.resolve(); }],
      ["New's cancel", async () => { fileCommands.newPlan(undefined); fileCommands.dontSave(); await startNew(); app.cancelNew(); }],
      ["a New run's refusal", async () => {
        fileCommands.newPlan(undefined);
        fileCommands.dontSave();
        fileCommands.fromRuleSet();
        await pick();
        expect(app.opening?.step).toBe("notRuleSet");
        app.acceptOpen();
        app.cancelNew();
      }],
    ];
    it.each(cancels)("then %s keeps it, also when a file is accepted later", async (_name, go) => {
      await edited();
      await go();
      await drain();
      expect(made.record()).toMatchObject({ text: "x" });
      app.close();
      await drain();
      expect(made.record()).toMatchObject({ text: "x", changed: true });
    });

    it.each(["apply", "failed save", "prompt"])("then a later %s keeps it", async (what) => {
      const worker = await edited();
      fileCommands.openButton(button);
      fileCommands.dontSave();
      if (what === "apply") await book(worker, "y");
      else if (what === "prompt") {
        fileCommands.openButton(button);
        fileCommands.cancelPrompt();
      } else {
        vi.stubGlobal("showSaveFilePicker", () => Promise.reject(new DOMException("", "AbortError")));
        const saving = app.save("saveAs");
        await drain();
        worker.answer("save", { type: "written", written: { text: "x", fileId: "id", revision: 3, fingerprint: B, token: 1 } });
        await saving;
      }
      // The picker was still open.
      await pick();
      expect(made.record()).toMatchObject({ text: what === "apply" ? "y" : "x", changed: true });
    });

    it("then a change in flight at the acceptance keeps it, with the change", async () => {
      const worker = await edited();
      fileCommands.openButton(button);
      fileCommands.dontSave();
      const applying = app.apply([change]);
      // The worker made the change; its answer comes after the next file's.
      worker.text = "y";
      await pick();
      expect(app.applying).toBe(false);
      expect(made.record()).toMatchObject({ text: "x" });
      worker.become("y");
      await applying;
      await drain();
      expect(made.record()).toMatchObject({ text: "y", changed: true });
      expect(app.state?.changed).toBe(false);
      expect(worker.terminated).toBe(true);
    });
  });

  it("a plan replaced before its change was asked for: the old worker ends once it is written", async () => {
    const worker = await open();
    const opening = app.openFile(picked("Other.urlaub.json"));
    await drain();
    worker.silent = true;
    const applying = app.apply([change]);
    worker.become("x");
    await applying;
    workers().at(-1)!.answer("open", opened(plan(false)));
    await opening;
    expect(worker.terminated).toBe(false);
    expect(app.state?.changed).toBe(false);
    await drain();
    expect(worker.received.at(-1)?.type).toBe("snapshot");
    worker.answer("snapshot", { type: "snapshot", snapshot: { text: "x", changed: true, base: { id: "id", revision: 2, fingerprint: A } } });
    await drain();
    expect(made.record()).toMatchObject({ text: "x", name: "Plan" });
    expect(worker.terminated).toBe(true);
    // Its death before would have said nothing either.
    expect(app.engineError).toBeUndefined();
  });

  it("an unchanged plan's worker stops at once", async () => {
    const worker = await open();
    const opening = app.openFile(picked("Other.urlaub.json"));
    await drain();
    workers().at(-1)!.answer("open", opened(plan(false)));
    await opening;
    expect(worker.terminated).toBe(true);
  });

  it("a replaced plan's day preview is none", async () => {
    const worker = await open();
    const opening = app.openFile(picked("Other.urlaub.json"));
    await drain();
    worker.silent = true;
    const applying = app.apply([change]);
    worker.become("x");
    await applying;
    const day = app.previewDay(change);
    workers().at(-1)!.answer("open", opened(plan(false)));
    await opening;
    worker.answer("preview", { type: "hint", hint: {} as Hint });
    await expect(day).resolves.toBeUndefined();
    worker.onerror?.({});
  });

  it("a replaced plan's late answers and its death reach nothing", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const worker = await open();
    const opening = app.openFile(picked("Other.urlaub.json"));
    await drain();
    worker.silent = true;
    const applying = app.apply([change]);
    worker.become("x");
    await applying;
    const preview = app.preview([change]);
    const day = app.previewDay(change);
    const late = app.apply([change]);
    workers().at(-1)!.answer("open", opened(plan(false)));
    await opening;
    await drain();
    expect(worker.terminated).toBe(false);
    worker.onerror?.({});
    await Promise.all([preview, day, late]);
    await drain();
    expect(app.engineError).toBeUndefined();
    expect(app.hint).toBeUndefined();
    expect(app.applying).toBe(false);
    expect(app.state?.changed).toBe(false);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  describe("restore", () => {
    const LOCK = "restlos-copy:old";
    const U: CopyRecord = { id: "id", text: "stored", revision: 2, fingerprint: A, neverSaved: false, downloaded: false, changed: true, name: "Plan", time: 1_800_000_000_000 };
    const D: CopyRecord = { ...U, downloaded: true, changed: false };
    const N: CopyRecord = { ...U, neverSaved: true };
    const kinds: [string, CopyRecord][] = [["changes", U], ["changes since a download", { ...U, downloaded: true }], ["a download", D], ["never saved", N]];
    const isD = (copy: CopyRecord): boolean => copy.downloaded && !copy.changed;

    async function row(copy: CopyRecord = U): Promise<CopyRow> {
      made.page.now = 1_800_000_001_000;
      made.store.records.recovery.set("old", wrap(copy));
      await made.copies.ready;
      return (await made.recovery.list())[0]!;
    }
    async function readingAgain(restoring: Promise<unknown>): Promise<{ worker: PlanWorker; restoring: Promise<unknown> }> {
      await drain();
      const worker = workers().at(-1)!;
      worker.text = U.text;
      worker.changed = true;
      return { worker, restoring };
    }
    /** The worker that reads the copy, up to its open. */
    async function reading(copy: CopyRecord = U): Promise<{ worker: PlanWorker; restoring: Promise<unknown> }> {
      const restoring = app.restore(await row(copy));
      await drain();
      const worker = workers().at(-1)!;
      worker.text = copy.text;
      worker.changed = !isD(copy);
      return { worker, restoring };
    }
    const answer = (worker: PlanWorker, copy: CopyRecord = U, openList = list(0)): void =>
      worker.answer("open", opened(plan(!isD(copy) || openList.counts.error > 0), openList));
    async function restore(copy: CopyRecord = U, openList = list(0)): Promise<PlanWorker> {
      const { worker, restoring } = await reading(copy);
      answer(worker, copy, openList);
      await drain();
      if (openList.total > 0) app.acceptOpen();
      await restoring;
      await drain();
      expect(app.screen).toBe("main");
      return worker;
    }
    const untouched = async (copy: CopyRecord = U): Promise<void> => {
      await drain();
      expect(made.record("old")).toEqual(copy);
      expect([...made.store.records.recovery.keys()]).toEqual(["old"]);
      expect(made.fakeLocks.names(LOCK)).toEqual([]);
    };

    it.each(kinds)("%s: opens the text as untrusted, with its state, name and status", async (_name, copy) => {
      const worker = await restore(copy);
      expect(worker.opens()).toEqual([expect.objectContaining({ text: "stored", example: false, as: copy.neverSaved ? "never" : isD(copy) ? "saved" : "changed" })]);
      expect(app.state?.changed).toBe(!isD(copy));
      expect(app.file).toEqual(copy.neverSaved ? undefined : { name: "Plan" });
      expect(app.isNew).toBe(copy.neverSaved);
      expect(app.status).toBeUndefined();
      expect(app.restoredDue).toEqual({ kind: "restored", copy: isD(copy) ? "downloaded" : "changed", name: "Plan" });
      app.tellRestored();
      expect(app.status).toEqual({ kind: "restored", copy: isD(copy) ? "downloaded" : "changed", name: "Plan" });
      expect(app.restoredDue).toBeUndefined();
      expect(made.record("old")).toEqual(copy);
      expect(made.fakeLocks.names(LOCK)).toEqual([LOCK]);
    });

    it.each(kinds)("%s: a change is written under the same key with the record's base", async (_name, copy) => {
      const worker = await restore(copy);
      await book(worker);
      expect(made.record("old")).toEqual({ ...copy, text: "x", changed: true, time: made.page.now, name: copy.neverSaved ? "restlos_2027" : "Plan" });
      expect([...made.store.records.recovery.keys()]).toEqual(["old"]);
    });

    it.each(kinds)("%s: without the parts with an error, the original stays and is free", async (_name, copy) => {
      const worker = await restore(copy, errors);
      expect(app.restoredDue).toEqual({ kind: "restored", copy: "parts", name: "Plan" });
      expect(app.file).toEqual(copy.neverSaved ? undefined : { name: "Plan" });
      expect(app.isNew).toBe(copy.neverSaved);
      await untouched(copy);
      await book(worker);
      expect(made.record("old")).toEqual(copy);
      expect(made.record("copy1")).toMatchObject({ text: "x", changed: true, downloaded: false, neverSaved: copy.neverSaved, revision: 2 });
      expect(made.record("copy1")).not.toHaveProperty("fingerprint");
    });

    it("a list without an Error restores the copy itself", async () => {
      await restore(U, list(2));
      expect(made.fakeLocks.names("restlos-copy:")).toEqual([LOCK]);
      expect(app.restoredDue).toMatchObject({ copy: "changed" });
    });

    it("the dialog shows from the press on, with the copy's name; a second press does nothing", async () => {
      const first = await row();
      const restoring = app.restore(first);
      expect(app.opening).toEqual({ step: "reading", name: "Plan", copy: "start" });
      await expect(app.restore(first)).resolves.toBeUndefined();
      await drain();
      expect(workers()).toHaveLength(1);
      workers()[0]!.answer("open", { type: "progress", done: 1, total: 4 });
      expect(app.opening).toEqual({ step: "checking", name: "Plan", done: 1, total: 4, copy: "start" });
      app.skipCheck();
      expect(workers()[0]!.received.at(-1)?.type).toBe("skip");
      answer(workers()[0]!);
      await restoring;
      expect(app.screen).toBe("main");
    });

    it("cleans the name", async () => {
      await restore({ ...U, name: "a‮<b>\nc" });
      expect(app.file).toEqual({ name: "a-b-c" });
    });

    it("without a usable name there is a file all the same", async () => {
      await restore({ ...U, name: "‮" });
      expect(app.file).toEqual({ name: "restlos" });
      expect(app.restoredDue).toMatchObject({ name: "" });
    });

    it("gone or unavailable: the dialog goes, and nothing opens", async () => {
      const first = await row();
      const other = await made.fakeLocks.locks("other").copy("old");
      await expect(app.restore(first)).resolves.toBe("gone");
      expect(app.opening).toBeUndefined();
      if (typeof other === "object") other.release();
      await drain();
      made.store.failGet = true;
      await expect(app.restore(first)).resolves.toBe("unavailable");
      made.store.failGet = false;
      expect(app.opening).toBeUndefined();
      expect(workers()).toEqual([]);
      expect(made.recovery.refused.size).toBe(0);
      await untouched();
    });

    describe("the ways out leave the copy as it is and free", () => {
      it("Cancel before the record is read", async () => {
        const restoring = app.restore(await row());
        app.cancelOpen();
        expect(app.opening).toBeUndefined();
        await restoring;
        expect(workers()).toEqual([]);
        await untouched();
      });

      it("Cancel while the text is read, and while it is checked", async () => {
        for (const progress of [false, true]) {
          const { worker, restoring } = await reading();
          if (progress) worker.answer("open", { type: "progress", done: 1, total: 4 });
          app.cancelOpen();
          await restoring;
          expect(app.opening).toBeUndefined();
          expect(worker.terminated).toBe(true);
          answer(worker);
          await untouched();
          expect(app.screen).toBe("start");
        }
      });

      it("Cancel while its identity is asked for", async () => {
        const { worker, restoring } = await reading();
        worker.silent = true;
        answer(worker);
        await drain();
        app.cancelOpen();
        await restoring;
        await untouched();
        expect(app.screen).toBe("start");
      });

      it("Cancel on the list", async () => {
        const { worker, restoring } = await reading();
        answer(worker, U, errors);
        await restoring;
        expect(app.opening).toMatchObject({ step: "list", kind: "plan", name: "Plan", copy: "start" });
        app.cancelOpen();
        expect(worker.terminated).toBe(true);
        await untouched();
        // It can be restored again, and a file can be opened.
        await restore();
      });

      it("a newer open after it", async () => {
        const { restoring } = await reading();
        app.cancelOpen();
        await open();
        expect(app.opening?.step).toBe("copy");
        app.acceptOpen();
        await restoring;
        expect(app.file?.name).toBe("Plan.rev2.urlaub.json");
        await untouched();
      });

      const refusals: [string, Answer, object, "newer" | "damaged"][] = [
        ["no JSON", { type: "refused", refusal: { code: "notJson" } }, { code: "notJson" }, "damaged"],
        ["a newer schema", { type: "refused", refusal: { code: "newerSchema" } }, { code: "newerSchema" }, "newer"],
        ["a rule set", { type: "opened", opened: { kind: "ruleSet", list: list(1), ruleSet: { country: "DE", week: [], minUnit: 480 } as unknown as RuleSetMeta } }, { code: "damagedCopy" }, "damaged"],
      ];
      it.each(refusals)("refused: %s", async (_name, response, refusal, reason) => {
        const { worker, restoring } = await reading();
        worker.answer("open", response);
        await restoring;
        expect(app.opening).toEqual({ step: "refused", name: "Plan", refusal, copy: "start" });
        expect(worker.terminated).toBe(true);
        expect([...made.recovery.refused]).toEqual([["old", reason]]);
        await untouched();
        app.acceptOpen();
        expect(app.opening).toBeUndefined();
        expect(app.newStage).toBeUndefined();
      });

      it.each([["id", { id: "another" }], ["revision", { revision: 7 }]])("refused: the text has another %s than its record", async (_name, other) => {
        const copy = { ...U, ...other };
        const { worker, restoring } = await reading(copy);
        answer(worker);
        await restoring;
        expect(app.opening).toMatchObject({ step: "refused", refusal: { code: "damagedCopy" } });
        expect([...made.recovery.refused]).toEqual([["old", "damaged"]]);
        expect(worker.terminated).toBe(true);
        await untouched(copy);
      });

      it("the new worker fails or dies, at any step", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        for (const step of ["open", "failed", "identity", "list"]) {
          const { worker, restoring } = await reading();
          if (step === "identity") worker.silent = true;
          if (step === "identity" || step === "list") answer(worker, U, step === "list" ? errors : list(0));
          if (step === "failed") worker.answer("open", { type: "failed", message: "RangeError" });
          else {
            await drain();
            worker.onerror?.({});
          }
          await restoring;
          expect(app.opening).toEqual({ step: "refused", name: "Plan", refusal: { code: "failed" }, copy: "start" });
          expect(worker.terminated).toBe(true);
          expect(made.recovery.refused.get("old")).toBe("damaged");
          expect(error).toHaveBeenCalledTimes(1);
          error.mockClear();
          await untouched();
          app.acceptOpen();
        }
        error.mockRestore();
      });

      it("the page comes back from the browser's cache, where its lock may have gone", async () => {
        const { worker, restoring } = await reading();
        app.backFromCache();
        await restoring;
        expect(app.opening).toBeUndefined();
        expect(worker.terminated).toBe(true);
        await untouched();
      });

      it("the page comes back from the browser's cache while the copy is being taken", async () => {
        const restoring = app.restore(await row());
        app.backFromCache();
        expect(app.opening).toBeUndefined();
        await restoring;
        expect(workers()).toEqual([]);
        await untouched();
      });

      it("a refusal stays when the page comes back from the browser's cache", async () => {
        const { worker, restoring } = await reading();
        worker.answer("open", { type: "refused", refusal: { code: "notJson" } });
        await restoring;
        app.backFromCache();
        expect(app.opening?.step).toBe("refused");
      });

      it("a second press of the row right after Cancel waits until the copy is free", async () => {
        const first = await row();
        const before = app.restore(first);
        app.cancelOpen();
        const { worker, restoring } = await readingAgain(app.restore(first));
        await expect(before).resolves.toBeUndefined();
        // Its lock is held now, and goes with Cancel.
        app.cancelOpen();
        const third = await readingAgain(app.restore(first));
        expect(worker.terminated).toBe(true);
        answer(third.worker);
        await expect(Promise.all([restoring, third.restoring])).resolves.toEqual([undefined, undefined]);
        expect(app.screen).toBe("main");
      });

      it("Close later", async () => {
        await restore();
        app.close();
        await untouched();
      });
    });

    it("does nothing while a file opens, New is open or the example runs", async () => {
      const first = await row();
      const opening = app.openFile(picked("a.urlaub.json", 10, () => new Promise(() => {})));
      await expect(app.restore(first)).resolves.toBeUndefined();
      app.cancelOpen();
      await Promise.race([opening, drain()]);
      app.startNew();
      await expect(app.restore(first)).resolves.toBeUndefined();
      app.cancelNew();
      const example = app.openExample();
      await expect(app.restore(first)).resolves.toBeUndefined();
      workers().at(-1)!.answer("open", opened(plan(false, true)));
      await example;
      expect(workers().filter((worker) => worker.opens().some((request) => request.type === "open" && request.text === "stored"))).toEqual([]);
      expect(made.fakeLocks.names(LOCK)).toEqual([]);
    });

    it("starts no New run and ends one that is left over", async () => {
      app.newRun = { back: "ruleSet" };
      fileCommands.restore(await row(), { focus: () => undefined } as HTMLElement, () => undefined);
      await drain();
      expect(app.newRun).toBeUndefined();
      answer(workers().at(-1)!);
      await drain();
      expect(app.screen).toBe("main");
      expect(app.newSources).toBe(false);
    });

    it("the commands wait for the prompt, and tell what failed", async () => {
      const first = await row();
      const failed: string[] = [];
      fileCommands.prompt = { next: "close", kind: "plan", restored: false, then: () => undefined, afterSave: () => undefined };
      fileCommands.restore(first, { focus: () => undefined } as HTMLElement, (why) => void failed.push(why));
      await drain();
      expect(app.opening).toBeUndefined();
      fileCommands.prompt = undefined;
      made.store.records.recovery.delete("old");
      fileCommands.restore(first, { focus: () => undefined } as HTMLElement, (why) => void failed.push(why));
      await drain();
      expect(failed).toEqual(["gone"]);
    });

    it("the plan before and its discard mark: used only at the acceptance", async () => {
      const before = await edited();
      app.recovery!.dontSave();
      const { worker, restoring } = await reading();
      expect(made.record("copy1")).toMatchObject({ text: "x" });
      app.cancelOpen();
      await restoring;
      expect(worker.terminated).toBe(true);
      expect(app.state?.changed).toBe(true);
      expect(before.terminated).toBe(false);
      app.close();
      await drain();
      expect(made.record("copy1")).toMatchObject({ text: "x" });

      // Accepted, the mark counts.
      const again = await edited2();
      expect(again.terminated).toBe(false);
      app.recovery!.dontSave();
      const second = await reading();
      answer(second.worker);
      await second.restoring;
      await drain();
      expect(again.terminated).toBe(true);
      expect([...made.store.records.recovery.keys()].sort()).toEqual(["copy1", "old"]);
    });
    /** Another plan with a copy, "copy2", whose file is chosen before the copies there are. */
    async function edited2(): Promise<PlanWorker> {
      const worker = await open();
      app.acceptOpen();
      await drain();
      await book(worker);
      expect(made.record("copy2")).toMatchObject({ text: "x" });
      return worker;
    }

    describe("the prompt", () => {
      it.each(kinds)("%s: says that the copy stays as restored, and Don't save does it", async (_name, copy) => {
        const worker = await restore(copy);
        if (isD(copy)) {
          fileCommands.close(button);
          expect(fileCommands.prompt).toBeUndefined();
          await untouched(copy);
          return;
        }
        await book(worker);
        fileCommands.close(button);
        expect(fileCommands.prompt).toMatchObject({ next: "close", restored: true });
        fileCommands.dontSave();
        await untouched(copy);
      });

      it("a changed download has the same", async () => {
        const worker = await restore(D);
        await book(worker);
        fileCommands.close(button);
        expect(fileCommands.prompt).toMatchObject({ restored: true });
        fileCommands.dontSave();
        await untouched(D);
      });

      it("the usual one after a save, with copies off, without the copy, for parts and for a dead worker", async () => {
        const usual = (): void => {
          fileCommands.close(button);
          expect(fileCommands.prompt).toMatchObject({ restored: false });
          fileCommands.cancelPrompt();
        };
        let worker = await restore();
        await book(worker);
        await save(worker);
        await book(worker, "y");
        usual();
        app.close();
        await drain();
        made.store.records.recovery.clear();

        await restore();
        made.store.records.settings.set("recovery", wrap(false));
        made.copies.switched(false);
        await drain();
        usual();
        app.close();
        made.store.records.settings.set("recovery", wrap(true));
        made.copies.switched(true);
        await drain();
        made.store.records.recovery.clear();

        await restore(U, errors);
        usual();
        app.close();
        await drain();

        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        worker = await restore();
        worker.onerror?.({});
        usual();
        fileCommands.close(button);
        fileCommands.dontSave();
        await untouched();
        error.mockRestore();
      });
    });

    describe("the notes", () => {
      const older: RevisionNote = { kind: "restoredOlder", own: 2, newest: 5, date: dayFromYmd(2026, 11, 3), how: "saved" };
      let seen: SeenPlan[];
      let give: (note?: RevisionNote) => void;
      let raised: string[];
      beforeEach(() => {
        seen = [];
        raised = [];
        const revisions = new Revisions(Promise.resolve({ unavailable: "missing" }), () => 0);
        vi.spyOn(revisions, "restored").mockImplementation((base) => {
          seen.push(base);
          return new Promise((resolve) => (give = resolve));
        });
        vi.spyOn(revisions, "look").mockImplementation(() => Promise.resolve(void raised.push("look")));
        vi.spyOn(revisions, "opened").mockImplementation(() => Promise.resolve(void raised.push("opened")));
        vi.spyOn(revisions, "saved").mockImplementation(() => Promise.resolve(void raised.push("saved")));
        app.revisions = revisions;
      });

      it.each(kinds.slice(0, 2))("%s: compares the record's base, sets the note with the acceptance, and raises nothing", async (_name, copy) => {
        const { worker, restoring } = await reading({ ...copy, fingerprint: B });
        answer(worker, copy);
        await drain();
        expect(app.screen).toBe("start");
        expect(seen).toEqual([{ id: "id", revision: 2, fingerprint: B }]);
        give(older);
        await restoring;
        expect(app.screen).toBe("main");
        expect(app.revisionNote).toEqual(older);
        await drain();
        expect(raised).toEqual([]);
        app.revisionNoteShown();
        await book(worker);
        await save(worker);
        expect(raised).toEqual(["saved"]);
        expect(app.revisionNote).toBeUndefined();
      });

      it("a download compares the text itself", async () => {
        const { worker, restoring } = await reading({ ...D, fingerprint: B });
        answer(worker, D);
        await drain();
        expect(seen).toEqual([{ id: "id", revision: 2, fingerprint: A }]);
        give();
        await restoring;
        expect(app.revisionNote).toBeUndefined();
      });

      it("without parts no fingerprint is compared, and the look-up runs while the list shows", async () => {
        const { worker, restoring } = await reading();
        answer(worker, U, errors);
        await restoring;
        expect(seen).toEqual([{ id: "id", revision: 2, fingerprint: undefined }]);
        give(older);
        await drain();
        app.acceptOpen();
        expect(app.revisionNote).toEqual(older);
      });

      it("a plan never saved has none", async () => {
        await restore(N);
        expect(seen).toEqual([]);
        expect(app.revisionNote).toBeUndefined();
      });

      it("an answer after the limit still shows, and Cancel during the wait frees the copy", async () => {
        vi.useFakeTimers();
        const a = await reading();
        answer(a.worker);
        await vi.advanceTimersByTimeAsync(LOOK_LIMIT_MS);
        await a.restoring;
        expect(app.screen).toBe("main");
        give(older);
        await drain();
        expect(app.revisionNote).toEqual(older);
        expect(raised).toEqual([]);
        app.close();
        await drain();
        const b = await reading();
        answer(b.worker);
        await drain();
        app.cancelOpen();
        await vi.advanceTimersByTimeAsync(LOOK_LIMIT_MS);
        await b.restoring;
        vi.useRealTimers();
        expect(app.screen).toBe("start");
        await untouched();
      });
    });

    describe("the page when a file of its plan opens", () => {
      const E: CopyRecord = { ...U, text: "{}" };
      const other = { code: "failed" } as const;
      const keep = async (...seeds: [string, CopyRecord][]): Promise<void> => {
        made.page.now = 1_800_000_001_000;
        for (const [key, copy] of seeds) made.store.records.recovery.set(key, wrap(copy));
        await made.copies.ready;
      };
      /** Opens a file whose check ended, up to what shows then. */
      async function file(openList = list(0), revision = 2): Promise<PlanWorker> {
        void app.openFile(picked("Plan.rev2.urlaub.json"));
        await drain();
        const worker = workers().at(-1)!;
        worker.revision = revision;
        worker.answer("open", opened(plan(openList.counts.error > 0), openList));
        await drain();
        return worker;
      }
      /** The page with U; the file's worker. */
      async function page(copy: CopyRecord = U, openList = list(0)): Promise<PlanWorker> {
        await keep(["old", copy]);
        const worker = await file(openList);
        if (openList.total > 0) app.acceptOpen();
        expect(app.opening).toMatchObject({ step: "copy", state: "offered" });
        return worker;
      }
      /** "Restore" on the page, up to the copy's open. */
      async function pressed(copy: CopyRecord = U): Promise<{ worker: PlanWorker; restoring: Promise<unknown> }> {
        const restoring = app.restoreOffered();
        await drain();
        const worker = workers().at(-1)!;
        worker.text = copy.text;
        worker.changed = !isD(copy);
        return { worker, restoring };
      }
      const offered = (): string | undefined => (app.opening?.step === "copy" ? app.opening.row.copyId : undefined);

      it("shows instead of the plan, which stays with its worker until the choice", async () => {
        const before = await open();
        await keep(["old", U]);
        const worker = await file();
        expect(app.opening).toEqual({
          step: "copy", name: "Plan.rev2.urlaub.json", row: expect.objectContaining({ copyId: "old", name: "Plan", kind: "unsaved" }) as CopyRow, base: 2, own: 2, more: 0, state: "offered",
        });
        expect(before.terminated).toBe(false);
        expect(worker.terminated).toBe(false);
        expect(JSON.stringify(app.opening)).not.toContain("stored");
        app.acceptOpen();
        expect(app.screen).toBe("main");
        expect(app.opening).toBeUndefined();
        expect(app.file?.name).toBe("Plan.rev2.urlaub.json");
        await untouched();
        expect(before.terminated).toBe(true);
        expect(worker.terminated).toBe(false);
      });

      it("the file's handle goes with it, and not without the broken parts", async () => {
        const h = handle();
        for (const openList of [list(0), errors]) {
          await keep(["old", U]);
          void app.openFile({ ...picked("Plan.rev2.urlaub.json"), handle: h });
          await drain();
          workers().at(-1)!.answer("open", opened(plan(false), openList));
          await drain();
          if (openList.total > 0) app.acceptOpen();
          expect(app.opening?.step).toBe("copy");
          app.acceptOpen();
          expect(app.file).toEqual(openList.total > 0 ? { name: "Plan.rev2.urlaub.json" } : { name: "Plan.rev2.urlaub.json", handle: h });
        }
      });

      const offers: [string, CopyRecord, number, boolean][] = [
        ["changes on the file's revision", U, 2, true],
        ["changes on a higher revision", U, 1, true],
        ["changes on a lower revision", U, 3, false],
        ["the file's text", E, 2, false],
        ["another plan's", { ...U, id: "other" }, 2, false],
        ["a download above the file", D, 1, true],
        ["a download with the file's content", D, 2, false],
        ["a download of the same revision with other content", { ...D, fingerprint: B }, 2, true],
        ["a download of the same revision without a fingerprint", { ...D, fingerprint: undefined } as unknown as CopyRecord, 2, false],
        ["a download below the file", D, 3, false],
        ["a damaged one", { ...U, time: -1 }, 2, false],
      ];
      it.each(offers)("%s", async (_name, copy, revision, shows) => {
        await keep(["old", JSON.parse(JSON.stringify(copy)) as CopyRecord]);
        await file(list(0), revision);
        expect(offered()).toBe(shows ? "old" : undefined);
        if (!shows) expect(app.screen).toBe("main");
      });

      it("the changes come first, and then the newest; the others are counted", async () => {
        await keep(["a", { ...D, fingerprint: B, time: U.time + 9 }], ["b", U], ["c", { ...U, time: U.time + 1 }], ["d", { ...U, time: 1 }], ["e", E]);
        await file();
        expect(app.opening).toMatchObject({ row: { copyId: "c" }, more: 3 });
      });

      it("never the copy of the plan on screen, one a tab holds, or one refused in this page", async () => {
        await edited();
        await keep(["held", U], ["refused", U]);
        await made.fakeLocks.locks("another").copy("held");
        made.recovery.refuse("refused", "damaged");
        await file();
        expect(app.opening).toBeUndefined();
      });

      it("without locks, never the copy of the plan on screen", async () => {
        made = makeRecovery({ locks: webLocks(undefined) });
        app.recovery = made.recovery;
        await edited();
        await file();
        expect(app.opening).toBeUndefined();
        await keep(["old", U]);
        await file();
        expect(offered()).toBe("old");
      });

      it("never while the copies are off, without storage or with a failing one", async () => {
        await keep(["old", U]);
        made.store.records.settings.set("recovery", wrap(false));
        made.copies.switched(false);
        await file();
        expect(app.opening).toBeUndefined();
        app.close();
        made.copies.switched(true);
        made.store.failGet = true;
        await file();
        expect(app.opening).toBeUndefined();
        app.close();
        made = makeRecovery({ opening: Promise.resolve({ unavailable: "missing" }) });
        app.recovery = made.recovery;
        await file();
        expect(app.opening).toBeUndefined();
        expect(app.screen).toBe("main");
      });

      it("never for a rule set, a New run or the example", async () => {
        await keep(["old", U]);
        app.newRun = { back: "ruleSet" };
        await file();
        expect(app.opening).toMatchObject({ step: "notRuleSet" });
        app.newRun = undefined;
        app.cancelOpen();
        void app.openFile(picked("a.regeln.json"));
        await drain();
        workers().at(-1)!.answer("open", { type: "opened", opened: { kind: "ruleSet", list: list(1), ruleSet: { country: "DE", week: [], minUnit: 480 } as unknown as RuleSetMeta } });
        await drain();
        expect(app.opening).toMatchObject({ step: "list", kind: "ruleSet" });
        app.cancelOpen();
        const example = app.openExample();
        workers().at(-1)!.answer("open", opened(plan(false, true)));
        await example;
        expect(app.opening).toBeUndefined();
        expect(app.screen).toBe("main");
      });

      it("too late: the file opens, the look-up ends, and the copy stays", async () => {
        vi.useFakeTimers();
        await keep(["a", U], ["b", U], ["c", U]);
        const gets = made.store.gets;
        let go = (): void => undefined;
        made.store.gate = new Promise((resolve) => (go = resolve));
        await file();
        await vi.advanceTimersByTimeAsync(LOOK_LIMIT_MS - 1);
        expect(app.screen).toBe("start");
        await vi.advanceTimersByTimeAsync(1);
        expect(app.screen).toBe("main");
        go();
        await drain();
        vi.useRealTimers();
        expect(app.opening).toBeUndefined();
        // The look-up read one, and what goes after the acceptance reads each.
        expect(made.store.gets - gets).toBeLessThanOrEqual(1 + 3 + 3);
        expect([...made.store.records.recovery.keys()]).toEqual(["a", "b", "c"]);
      });

      it("after a list: its button leads to the page, also within the limit, and Escape there ends the open", async () => {
        vi.useFakeTimers();
        await keep(["old", U]);
        let go = (): void => undefined;
        made.store.gate = new Promise((resolve) => (go = resolve));
        await file(errors);
        expect(app.opening?.step).toBe("list");
        app.acceptOpen();
        app.acceptOpen();
        expect(app.opening?.step).toBe("list");
        go();
        await drain();
        expect(offered()).toBe("old");
        app.cancelOpen();
        expect(app.opening).toBeUndefined();
        await untouched();

        // Past the limit, nothing waits.
        made.store.gate = new Promise((resolve) => (go = resolve));
        await file(list(1));
        await vi.advanceTimersByTimeAsync(LOOK_LIMIT_MS);
        app.acceptOpen();
        expect(app.screen).toBe("main");
        go();
        await drain();
        expect(app.opening).toBeUndefined();
        vi.useRealTimers();
      });

      it("a Cancel of the list while it waits drops the answer", async () => {
        await keep(["old", U]);
        let go = (): void => undefined;
        made.store.gate = new Promise((resolve) => (go = resolve));
        await file(list(1));
        app.acceptOpen();
        app.cancelOpen();
        go();
        await drain();
        expect(app.opening).toBeUndefined();
        expect(app.screen).toBe("start");
      });

      it("Cancel ends the open: the plan before stays, and a Don't save before counts no more", async () => {
        const before = await edited();
        app.recovery!.dontSave();
        await keep(["old", { ...U, time: U.time + 5 }]);
        const worker = await file();
        expect(offered()).toBe("old");
        app.cancelOpen();
        expect(app.opening).toBeUndefined();
        expect(worker.terminated).toBe(true);
        expect(before.terminated).toBe(false);
        app.close();
        await drain();
        expect(made.record("copy1")).toMatchObject({ text: "x" });
      });

      it.each(["the file", "the copy"])("a Don't save before counts with the acceptance of %s", async (which) => {
        await edited();
        app.recovery!.dontSave();
        await keep(["old", U]);
        await file();
        await drain();
        expect(made.record("copy1")).toMatchObject({ text: "x" });
        if (which === "the file") app.acceptOpen();
        else {
          const { worker, restoring } = await pressed();
          expect(made.record("copy1")).toMatchObject({ text: "x" });
          answer(worker);
          await restoring;
        }
        await drain();
        expect([...made.store.records.recovery.keys()]).toEqual(["old"]);
      });

      it.each(kinds)("restores %s: the copy's plan is on screen, and the file's worker ends", async (_name, copy) => {
        const kept = { ...copy, fingerprint: B };
        const first = await page(kept);
        const { worker, restoring } = await pressed(kept);
        expect(app.opening).toEqual({ step: "reading", name: "Plan", copy: "page" });
        expect(first.terminated).toBe(false);
        answer(worker, kept);
        await restoring;
        await drain();
        expect(app.screen).toBe("main");
        expect(app.opening).toBeUndefined();
        expect(app.file).toEqual(copy.neverSaved ? undefined : { name: "Plan" });
        expect(app.restoredDue).toMatchObject({ kind: "restored" });
        expect(first.terminated).toBe(true);
        expect(worker.terminated).toBe(false);
        expect(made.record("old")).toEqual(kept);
        expect(made.fakeLocks.names(LOCK)).toEqual([LOCK]);
      });

      it("a second press does nothing, and neither does one without the page", async () => {
        await app.restoreOffered();
        expect(workers()).toEqual([]);
        await page();
        const { worker, restoring } = await pressed();
        await app.restoreOffered();
        expect(workers()).toHaveLength(2);
        answer(worker);
        await restoring;
        expect(app.screen).toBe("main");
      });

      it("Cancel while the copy is read, checked or on its list leads back to the page, and the file can be opened", async () => {
        const first = await page();
        for (const step of ["read", "checked", "list"]) {
          const { worker, restoring } = await pressed();
          if (step === "checked") worker.answer("open", { type: "progress", done: 1, total: 4 });
          if (step === "list") {
            answer(worker, U, errors);
            await restoring;
            expect(app.opening).toMatchObject({ step: "list", copy: "page" });
          }
          app.cancelOpen();
          await restoring;
          expect(worker.terminated).toBe(true);
          expect(app.opening).toMatchObject({ step: "copy", state: "back", row: { copyId: "old" } });
          expect(first.terminated).toBe(false);
          await untouched();
        }
        app.acceptOpen();
        expect(app.file?.name).toBe("Plan.rev2.urlaub.json");
        await untouched();
      });

      it("a Don't save before still counts after a way back, and no more after Cancel on the page", async () => {
        await edited();
        app.recovery!.dontSave();
        await keep(["old", U]);
        await file();
        const { restoring } = await pressed();
        app.cancelOpen();
        await restoring;
        app.acceptOpen();
        await drain();
        expect([...made.store.records.recovery.keys()]).toEqual(["old"]);
      });

      it("a refusal's OK leads back to the page, which doesn't restore any more", async () => {
        const first = await page();
        const { worker, restoring } = await pressed();
        worker.answer("open", { type: "refused", refusal: { code: "notJson" } });
        await restoring;
        expect(app.opening).toEqual({ step: "refused", name: "Plan", refusal: { code: "notJson" }, copy: "page" });
        app.acceptOpen();
        expect(app.opening).toMatchObject({ step: "copy", state: "refused" });
        await app.restoreOffered();
        expect(app.opening).toMatchObject({ step: "copy", state: "refused" });
        expect(first.terminated).toBe(false);
        app.acceptOpen();
        expect(app.screen).toBe("main");
        await untouched();
      });

      it("gone leads back to the page, which doesn't restore any more; unavailable can be tried again", async () => {
        await page();
        made.store.failGet = true;
        await app.restoreOffered();
        expect(app.opening).toMatchObject({ step: "copy", state: "unavailable" });
        made.store.failGet = false;
        made.store.records.recovery.set("old", wrap({ ...U, text: "other" }));
        await app.restoreOffered();
        expect(app.opening).toMatchObject({ step: "copy", state: "gone" });
        await app.restoreOffered();
        expect(app.opening).toMatchObject({ step: "copy", state: "gone" });
        app.acceptOpen();
        expect(app.screen).toBe("main");
      });

      it("the copy's worker dies: refused, and back to the page", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        await page();
        const { worker, restoring } = await pressed();
        worker.onerror?.({});
        await restoring;
        expect(app.opening).toEqual({ step: "refused", name: "Plan", refusal: other, copy: "page" });
        app.acceptOpen();
        expect(app.opening).toMatchObject({ step: "copy", state: "refused" });
        error.mockRestore();
      });

      it("the file's worker dies while the page shows: the file's refusal", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        const first = await page();
        first.onerror?.({});
        expect(app.opening).toEqual({ step: "refused", name: "Plan.rev2.urlaub.json", refusal: other });
        await app.restoreOffered();
        app.acceptOpen();
        expect(app.opening).toBeUndefined();
        await untouched();
        error.mockRestore();
      });

      it.each(["Cancel", "refused", "restored"])("the file's worker dies while the copy opens: %s", async (way) => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        const first = await page();
        const { worker, restoring } = await pressed();
        const { opening } = app;
        first.onerror?.({});
        expect(app.opening).toBe(opening);
        expect(first.terminated).toBe(true);
        if (way === "Cancel") app.cancelOpen();
        else if (way === "refused") worker.answer("open", { type: "refused", refusal: { code: "notJson" } });
        else answer(worker);
        await restoring;
        if (way === "refused") {
          expect(app.opening).toMatchObject({ refusal: { code: "notJson" }, copy: "page" });
          app.acceptOpen();
        }
        if (way === "restored") expect(app.screen).toBe("main");
        else {
          expect(app.opening).toEqual({ step: "refused", name: "Plan.rev2.urlaub.json", refusal: other });
          app.acceptOpen();
          expect(app.opening).toBeUndefined();
          await untouched();
        }
        error.mockRestore();
      });

      it("back from the browser's cache, the copy that opened leads back to the page", async () => {
        await page();
        app.backFromCache();
        expect(app.opening).toMatchObject({ step: "copy", state: "offered" });
        const { restoring } = await pressed();
        app.backFromCache();
        await restoring;
        expect(app.opening).toMatchObject({ step: "copy", state: "back" });
        await untouched();
      });

      it("nothing else starts while it shows", async () => {
        await page();
        const { opening } = app;
        await app.openFile(picked("b.urlaub.json"));
        app.startNew();
        await app.restore(await row());
        app.refuse({ code: "notOneFile" });
        app.close();
        expect(app.opening).toBe(opening);
        expect(app.newStage).toBeUndefined();
        expect(workers()).toHaveLength(1);
      });

      describe("the copies whose text is the file's", () => {
        it.each([["a plan", list(0)], ["one without its broken parts", errors]])("go with the acceptance of %s, and no other", async (_name, openList) => {
          await keep(["old", U], ["same", E], ["sameD", { ...E, downloaded: true, changed: false, fingerprint: B }], ["held", E]);
          await made.fakeLocks.locks("another").copy("held");
          await file(openList);
          if (openList.total > 0) app.acceptOpen();
          expect(app.opening?.step).toBe("copy");
          await drain();
          expect(made.store.records.recovery.size).toBe(4);
          app.acceptOpen();
          await drain();
          expect([...made.store.records.recovery.keys()].sort()).toEqual(["held", "old"]);
          expect(made.fakeLocks.names("restlos-copy:")).toHaveLength(2);
        });

        it("stay with Cancel, a restore and a copy that was changed", async () => {
          await keep(["old", U], ["same", E]);
          await file();
          app.cancelOpen();
          await drain();
          expect(made.record("same")).toEqual(E);
          await file();
          const { worker, restoring } = await pressed();
          answer(worker);
          await restoring;
          await drain();
          expect(app.screen).toBe("main");
          expect(made.record("same")).toEqual(E);
        });

        it("not that of the plan which left for the file", async () => {
          const worker = await open();
          await book(worker, "{}");
          expect(made.record("copy1")).toMatchObject({ text: "{}" });
          await file();
          await drain();
          expect(app.screen).toBe("main");
          expect(made.record("copy1")).toMatchObject({ text: "{}" });
        });

        it("tell the other tabs", async () => {
          const posted: unknown[] = [];
          made = makeRecovery({ channel: { onmessage: null, postMessage: (message) => void posted.push(message) } });
          app.recovery = made.recovery;
          await file();
          expect(posted).toEqual([]);
          app.close();
          await drain();
          posted.length = 0;
          await keep(["same", E]);
          await file();
          await drain();
          expect(made.store.records.recovery.size).toBe(0);
          expect(posted).toEqual(["copies"]);
        });
      });
    });

    it("a dead worker says what the copy holds", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const worker = await edited();
      const applying = app.apply([change]);
      worker.onerror?.({});
      await applying;
      expect(app.recovery?.afterDeath).toBe("some");
      app.close();
      (await edited2()).onerror?.({});
      expect(app.recovery?.afterDeath).toBe("all");
      error.mockRestore();
    });
  });
});
