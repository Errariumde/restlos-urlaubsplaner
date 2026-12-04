// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayFromYmd } from "../../../src/engine/days.ts";
import type { Text } from "../../../src/engine/file/types.ts";
import type { FileHandle, FileLike, PickedFile } from "../../../src/ui/files/opening.ts";
import { fileCommands } from "../../../src/ui/files/commands.svelte.ts";
import { download } from "../../../src/ui/files/writing.ts";
import { app } from "../../../src/ui/state/app.svelte.ts";
import type { EngineWorker } from "../../../src/ui/worker/client.ts";
import type { Hint, LeaveChange, OpenList, PlanState, Request, Response } from "../../../src/ui/worker/protocol.ts";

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
  app.cancelOpen();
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
    FakeWorker.all[3]!.answer("open", { type: "opened", opened: { kind: "ruleSet", list: list(2) } });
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
    expect(worker.opens()).toEqual([{ id: 1, type: "open", text: exampleText, example: true }]);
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
