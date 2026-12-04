// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayFromYmd } from "../../../src/engine/days.ts";
import type { NewSetup, NextSetup, PersonalSetup } from "../../../src/engine/file/new.ts";
import type { Text } from "../../../src/engine/file/types.ts";
import type { FileHandle, FileLike, PickedFile } from "../../../src/ui/files/opening.ts";
import { fileCommands } from "../../../src/ui/files/commands.svelte.ts";
import { ruleSetSteps } from "../../../src/ui/files/new-bases.ts";
import { download } from "../../../src/ui/files/writing.ts";
import { app } from "../../../src/ui/state/app.svelte.ts";
import type { EngineWorker } from "../../../src/ui/worker/client.ts";
import type { Hint, LeaveChange, OpenList, PlanState, Request, Response, RuleSetMeta, SetupData } from "../../../src/ui/worker/protocol.ts";

/** A response without its id. */
type Answer = { [K in Response["type"]]: Omit<Extract<Response, { type: K }>, "id"> }[Response["type"]];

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
    expect(worker.opens()).toEqual([{ id: 1, type: "open", text: exampleText, example: true, unsaved: false }]);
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
    worker.answer("save", { type: "written", written: { text: "TEXT", fileId: "id", revision: 1, token: 1 } });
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

describe("app.otherPlanRead, app.otherPlanAdd and app.otherPlanReplace", () => {
  const setup = { name: "Urlaub 2027", color: { slot: "accent-4" } } as const;
  const names = { de: "Urlaub 2027", en: "Leave 2027" };
  const plan = { id: "other", name: "Other", revision: 2 };
  const period = { from: { year: 2026, month: 1 }, to: { year: 2026, month: 12 } };
  const kinds = (worker: { received: readonly { type: string }[] }) => worker.received.filter((r) => r.type.startsWith("otherPlan"));

  it("reads another plan in the plan's worker and answers its read or its refusal", async () => {
    const worker = await openPlan(1);
    const reading = app.otherPlanRead("{ plan }");
    expect(worker.received.at(-1)).toEqual({ id: worker.received.at(-1)?.id, type: "otherPlanRead", text: "{ plan }" });
    // A read changes no plan: the calendar takes input meanwhile.
    expect(app.applying).toBe(false);
    worker.answer("otherPlanRead", { type: "otherPlanRead", plan, period, notices: [], days: 3, existing: { id: "urlaub", name: "Urlaub" } });
    await expect(reading).resolves.toEqual({ ok: true, plan, period, notices: [], days: 3, existing: { id: "urlaub", name: "Urlaub" } });
    const self = app.otherPlanRead("{ self }");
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
    const reading = app.otherPlanRead("{ plan }");
    worker.answer("otherPlanRead", { type: "failed", message: "No plan is open" });
    await expect(reading).resolves.toBeUndefined();
    expect(app.engineError).toBe("failed");
    error.mockRestore();
  });

  it("does nothing while a file opens or New is open, nor after a close, which stops the worker with its read", async () => {
    const worker = await openPlan(1);
    const opening = app.openFile(picked("Other.urlaub.json", 10, () => new Promise(() => {})));
    await expect(app.otherPlanRead("{ plan }")).resolves.toBeUndefined();
    await expect(app.otherPlanAdd(setup, names)).resolves.toBe(false);
    await expect(app.otherPlanReplace("urlaub", names)).resolves.toBe(false);
    app.cancelOpen();
    await Promise.race([opening, settle()]);

    app.startNew();
    await expect(app.otherPlanRead("{ plan }")).resolves.toBeUndefined();
    await expect(app.otherPlanAdd(setup, names)).resolves.toBe(false);
    await expect(app.otherPlanReplace("urlaub", names)).resolves.toBe(false);
    app.cancelNew();
    expect(kinds(worker)).toHaveLength(0);

    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    app.close();
    expect(worker.terminated).toBe(true);
    await expect(app.otherPlanRead("{ plan }")).resolves.toBeUndefined();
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
  const written = (revision: number, token: number) => ({ type: "written", written: { text: "TEXT", fileId: "id", revision, token } }) as const;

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
    expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "Plan.rev2.urlaub.json"]);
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
    expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "Plan.rev2.urlaub.json"]);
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
    expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "Plan.rev2.urlaub.json"]);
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
    expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "Beispiel GmbH_2027.urlaub.json"]);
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

  // Inside app.save's block, for its plan states and its fake worker's answers.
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
      expect(vi.mocked(download).mock.calls[0]?.slice(1)).toEqual(["TEXT", "restlos_2027.urlaub.json"]);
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

      /** "Aus Regelwerk…" and a rule set picked: the open dialog shows its list; returns the rule set's worker. */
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
        expect(app.nextBasis).toEqual({ range: period, allowance: 30 * 480, remaining: 18 * 480, name: "Vertrag", previousName: source });
        await open(picked("Mein Plan.rev3.urlaub.json"), shown());
        expect(app.nextBasis).toMatchObject({ name: "Mein Plan", previousName: source });
        app.file = undefined;
        expect(app.nextBasis).toMatchObject({ name: "Neuer Plan", previousName: source });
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
        expect(fresh.received).toEqual([{ id: 1, type: "open", text: "NEXT", example: false, unsaved: true }]);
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
        expect(fresh.received).toMatchObject([{ type: "open", text: "HELD", example: false, unsaved: true }]);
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
          // "Aus Regelwerk…" and its picker cancelled: back on the ways.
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
