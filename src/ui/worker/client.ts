// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The page's side of the engine worker. Every request resolves in the order it was sent. Previews are
// coalesced: at most one is in flight, and only the newest waiting one is sent after it. A hint that is
// older than the newest request of another type resolves with `undefined`, so it never overwrites a newer
// state. An open is answered with progress and then one outcome; one engine serves one open,
// so the page starts a fresh engine for every file (docs/dev/en/reference/architecture.md, "Worker").
import type { Hint, LeaveChange, OpenOutcome, PlanState, Request, Response, SaveMode, Written } from "./protocol.ts";

/**
 * A handler type that TypeScript compares bivariantly, like a method, so that the DOM's `Worker` (whose
 * handlers take a `MessageEvent` or an `ErrorEvent`) fits this interface.
 */
type Handler<T> = { bivariant(event: T): void }["bivariant"];

/** What the client needs of a worker; a `Worker` in the browser, a fake in the tests. */
export interface EngineWorker {
  onmessage: Handler<{ readonly data: Response }> | null;
  onerror: Handler<unknown> | null;
  onmessageerror: Handler<unknown> | null;
  postMessage(message: Request): void;
  terminate(): void;
}

/** Starts a classic worker from a URL; in the page `(url) => new Worker(url)`. */
export type MakeWorker = (url: string) => EngineWorker;

export interface Engine {
  /**
   * Reads and checks the file. A refusal resolves (`kind: "refused"`); a failure, a stop and a dead worker reject.
   * `onProgress` hears the check's progress until the open is answered. One open per engine: a second one rejects
   * without being sent, because the worker would replace the first file with it.
   */
  open(text: string, example: boolean, onProgress?: (done: number, total: number) => void): Promise<OpenOutcome>;
  apply(changes: readonly LeaveChange[]): Promise<PlanState>;
  undo(): Promise<PlanState>;
  redo(): Promise<PlanState>;
  /** The open plan's file written for saving; nothing is committed until `saved`. Queued like `apply`. */
  save(mode: SaveMode): Promise<Written>;
  /** Commits the save with this token once the page has written its text; queued like `apply`. */
  saved(token: number): Promise<PlanState>;
  /** The hint for the changes, or `undefined` when a newer request made it stale. */
  preview(changes: readonly LeaveChange[]): Promise<Hint | undefined>;
  /** Skips the rest of the pending open's check; nothing when no open is pending. */
  skip(): void;
  /** Ends the worker; every pending call rejects. Doesn't call `onDeath`. */
  stop(): void;
}

/**
 * The browser objects the client uses for the `blob:` URL. The client is also type-checked without the DOM
 * types (its tests run in Node), so it names only what it needs.
 */
interface Browser {
  readonly Blob: new (parts: string[], options: { type: string }) => object;
  readonly URL: { createObjectURL(blob: object): string; revokeObjectURL(url: string): void };
}
const browser = globalThis as unknown as Browser;

/**
 * Plain copies of the changes. The caller may hand in reactive proxies or objects with extra fields, which
 * `postMessage` can't clone (DataCloneError) or would copy needlessly.
 */
const plain = (changes: readonly LeaveChange[]): LeaveChange[] =>
  changes.map(({ day, take, part }) => (part === undefined ? { day, take } : { day, take, part }));

interface Pending {
  readonly id: number;
  readonly resolve: (value: PlanState | Hint | OpenOutcome | Written | undefined) => void;
  readonly reject: (error: Error) => void;
  /** Only for an open: hears its progress. */
  readonly onProgress?: ((done: number, total: number) => void) | undefined;
  readonly open?: boolean;
  answer?: Response;
}

interface WaitingPreview {
  readonly changes: readonly LeaveChange[];
  readonly resolve: (hint: Hint | undefined) => void;
  readonly reject: (error: Error) => void;
}

const asError = (error: unknown): Error => (error instanceof Error ? error : new Error(String(error)));

/**
 * Starts the engine worker from its source code: a classic worker from a `blob:` URL (docs/dev/en/reference/architecture.md,
 * "Worker"). `onDeath` is called once when the worker fails, never after `stop()`.
 */
export function startEngine(source: string, makeWorker: MakeWorker, onDeath?: (error: Error) => void): Engine {
  const url = browser.URL.createObjectURL(new browser.Blob([source], { type: "text/javascript" }));
  const worker = makeWorker(url);
  /** The requests sent and not yet resolved, in send order. */
  const pending: Pending[] = [];
  let nextId = 1;
  /** The id of the newest request other than a preview; older hints are stale. */
  let newestState = 0;
  let previewInFlight: number | undefined;
  let waiting: WaitingPreview | undefined;
  let stopped: Error | undefined;
  /** An open was sent; the engine takes no other. */
  let opened = false;

  const settle = (entry: Pending, answer: Response): void => {
    switch (answer.type) {
      case "state":
        entry.resolve(answer.state);
        break;
      case "hint":
        entry.resolve(answer.id < newestState ? undefined : answer.hint);
        break;
      case "written":
        entry.resolve(answer.written);
        break;
      case "opened":
        entry.resolve(answer.opened);
        break;
      case "refused":
        entry.resolve({ kind: "refused", refusal: answer.refusal });
        break;
      case "failed":
        entry.reject(new Error(answer.message));
        break;
    }
  };

  /** Resolves the answered requests at the head of the queue, so that none overtakes an earlier one. */
  const flush = (): void => {
    while (pending[0]?.answer !== undefined) {
      const entry = pending.shift()!;
      settle(entry, entry.answer!);
    }
  };

  /**
   * Sends the request. A message that can't be sent rejects only its own call: its entry leaves the
   * queue, so later requests still resolve.
   */
  const send = (request: Request, resolve: Pending["resolve"], reject: Pending["reject"], onProgress?: Pending["onProgress"]): void => {
    const entry: Pending = { id: request.id, resolve, reject, onProgress, open: request.type === "open" };
    pending.push(entry);
    try {
      worker.postMessage(request);
    } catch (error) {
      pending.splice(pending.indexOf(entry), 1);
      if (previewInFlight === request.id) previewInFlight = undefined;
      reject(asError(error));
      flush();
    }
  };

  const sendPreview = (changes: readonly LeaveChange[], resolve: (hint: Hint | undefined) => void, reject: (error: Error) => void): void => {
    const id = nextId++;
    previewInFlight = id;
    send({ id, type: "preview", changes }, (value) => resolve(value as Hint | undefined), reject);
  };

  /** Ends the engine: the worker and its URL go, and every open call is answered. */
  const shutDown = (error: Error): void => {
    if (stopped) return;
    stopped = error;
    worker.terminate();
    browser.URL.revokeObjectURL(url);
    waiting?.resolve(undefined);
    waiting = undefined;
    previewInFlight = undefined;
    for (const entry of pending.splice(0)) entry.reject(error);
  };

  /** Ends the engine because the worker failed; `onDeath` hears it once. */
  const die = (error: Error): void => {
    if (stopped) return;
    shutDown(error);
    onDeath?.(error);
  };

  worker.onmessage = ({ data }) => {
    const entry = pending.find((p) => p.id === data.id);
    if (!entry || entry.answer !== undefined) return;
    if (data.type === "progress") {
      entry.onProgress?.(data.done, data.total);
      return;
    }
    entry.answer = data;
    if (data.id === previewInFlight) {
      previewInFlight = undefined;
      const next = waiting;
      waiting = undefined;
      if (next) sendPreview(next.changes, next.resolve, next.reject);
    }
    flush();
  };
  worker.onerror = () => die(new Error("The engine worker failed"));
  worker.onmessageerror = () => die(new Error("A message from the engine worker couldn't be read"));

  const request = <T extends PlanState | OpenOutcome | Written>(make: (id: number) => Request, onProgress?: Pending["onProgress"]): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      if (stopped) {
        reject(stopped);
        return;
      }
      const id = nextId++;
      newestState = id;
      // A preview still waiting was asked for before this request; its hint would be stale.
      waiting?.resolve(undefined);
      waiting = undefined;
      send(make(id), (value) => resolve(value as T), reject, onProgress);
    });

  return {
    open: (text, example, onProgress) => {
      if (opened && !stopped) return Promise.reject(new Error("This engine has already opened a file"));
      opened = true;
      return request<OpenOutcome>((id) => ({ id, type: "open", text, example }), onProgress);
    },
    apply: (changes) => {
      const copy = plain(changes);
      return request<PlanState>((id) => ({ id, type: "apply", changes: copy }));
    },
    undo: () => request<PlanState>((id) => ({ id, type: "undo" })),
    redo: () => request<PlanState>((id) => ({ id, type: "redo" })),
    save: (mode) => request<Written>((id) => ({ id, type: "save", mode })),
    saved: (token) => request<PlanState>((id) => ({ id, type: "saved", token })),
    preview: (changes) =>
      new Promise<Hint | undefined>((resolve, reject) => {
        if (stopped) {
          reject(stopped);
          return;
        }
        const copy = plain(changes);
        if (previewInFlight === undefined) {
          sendPreview(copy, resolve, reject);
          return;
        }
        waiting?.resolve(undefined);
        waiting = { changes: copy, resolve, reject };
      }),
    skip: () => {
      const open = pending.findLast((p) => p.open === true && p.answer === undefined);
      if (!open || stopped) return;
      try {
        worker.postMessage({ id: open.id, type: "skip" });
      } catch {
        // The skip only shortens the check; the open still ends with its own answer.
      }
    },
    stop: () => shutDown(new Error("The engine was stopped")),
  };
}
