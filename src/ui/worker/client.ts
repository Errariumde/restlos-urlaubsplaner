// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The page's side of the engine worker. Every request resolves in the order it was sent. Previews are
// coalesced: at most one is in flight, and only the newest waiting one is sent after it. A hint that is
// older than the newest request of another type resolves with `undefined`, so it never overwrites a newer
// state. An open is answered with progress and then one outcome; one engine serves one open,
// so the page starts a fresh engine for every file (docs/dev/en/reference/architecture.md, "Worker").
import type { BuildFailure, NewSetup, NextSetup, PersonalSetup } from "../../engine/file/new.ts";
import type { Text } from "../../engine/file/types.ts";
import type { Hint, LeaveChange, NextFile, OpenOutcome, PlanState, Request, Response, SaveMode, SetupData, Written } from "./protocol.ts";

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
   * `onProgress` hears the check's progress until the open is answered. With `unsaved`, the plan counts as
   * changed until its first save. One open per engine, `open` or `create`: a second one rejects without being
   * sent, because the worker would replace the first file with it.
   */
  open(text: string, example: boolean, onProgress?: (done: number, total: number) => void, unsaved?: boolean): Promise<OpenOutcome>;
  /** What the New dialog shows of the holiday data; queued like `apply`. */
  setupData(): Promise<SetupData>;
  /**
   * Builds an Empty plan from the setup and opens it; it counts as changed until its first save. An invalid
   * setup rejects, and the engine then takes another `create` or `open`. Queued like `apply`, and once it
   * succeeded it is the engine's one open, as `open` is.
   */
  create(setup: NewSetup): Promise<OpenOutcome>;
  /**
   * Builds a plan from the rule set this engine's open read and opens it; it counts as changed until its first
   * save. It follows the open: only after the open resolved with a rule set, and once it succeeded no more;
   * otherwise, and while one is pending, it rejects without being sent. An invalid setup rejects and leaves the
   * rule set for another try. Queued like `apply`.
   */
  planFromRuleSet(setup: PersonalSetup): Promise<OpenOutcome>;
  /**
   * Next year's file as text, from the open plan, which stays as it is. With `include`, the file gets the plan as
   * it is on screen as a source; `left` says why it is left out. A setup the file can't take rejects. Queued like
   * `apply`.
   */
  next(setup: NextSetup, include: boolean): Promise<NextFile>;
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

/** A plain copy of a text, for the same reason. */
const plainText = (text: Text): Text => (typeof text === "string" ? text : { ...text });

/** A plain copy of the setup, for the same reason. */
const plainSetup = (setup: NewSetup): NewSetup => {
  const { country, state, options, week, minUnit, range, allowance, eves } = setup;
  return {
    country,
    ...(state === undefined ? {} : { state }),
    options: { ...options },
    week: { mon: week.mon, tue: week.tue, wed: week.wed, thu: week.thu, fri: week.fri, sat: week.sat, sun: week.sun },
    minUnit,
    range: { from: { year: range.from.year, month: range.from.month }, to: { year: range.to.year, month: range.to.month } },
    allowance,
    ...(eves === undefined ? {} : { eves: { christmasEve: plainText(eves.christmasEve), newYearsEve: plainText(eves.newYearsEve) } }),
  };
};

/** A plain copy of the personal setup, for the same reason. */
const plainPersonal = (setup: PersonalSetup): PersonalSetup => {
  const { week, range, allowance, state, options } = setup;
  return {
    ...(week === undefined ? {} : { week: { mon: week.mon, tue: week.tue, wed: week.wed, thu: week.thu, fri: week.fri, sat: week.sat, sun: week.sun } }),
    range: { from: { year: range.from.year, month: range.from.month }, to: { year: range.to.year, month: range.to.month } },
    allowance,
    ...(state === undefined ? {} : { state }),
    ...(options === undefined ? {} : { options: { ...options } }),
  };
};

/** A plain copy of the setup of next year's file, for the same reason. */
const plainNext = (setup: NextSetup): NextSetup => {
  const { range, allowance, previousName } = setup;
  return {
    range: { from: { year: range.from.year, month: range.from.month }, to: { year: range.to.year, month: range.to.month } },
    allowance,
    ...(previousName === undefined ? {} : { previousName: plainText(previousName) }),
  };
};

type Answered = PlanState | Hint | OpenOutcome | Written | SetupData | NextFile;

interface Pending {
  readonly id: number;
  readonly resolve: (value: Answered | undefined) => void;
  readonly reject: (error: Error) => void;
  /** Only for an open: hears its progress. */
  readonly onProgress?: ((done: number, total: number) => void) | undefined;
  readonly open?: boolean;
  /** Only for a `plan`: its failure leaves the worker's rule set kept. */
  readonly plan?: boolean;
  /** Only for a `create`: its failure leaves nothing open in the worker, so the engine takes another open. */
  readonly create?: boolean;
  answer?: Response;
}

interface WaitingPreview {
  readonly changes: readonly LeaveChange[];
  readonly resolve: (hint: Hint | undefined) => void;
  readonly reject: (error: Error) => void;
}

const asError = (error: unknown): Error => (error instanceof Error ? error : new Error(String(error)));

/** A request the worker answered with `failed`; `reason` when it refused to build a file, for the page to name. */
export class EngineError extends Error {
  readonly reason: BuildFailure | undefined;

  constructor(message: string, reason: BuildFailure | undefined) {
    super(message);
    this.name = "EngineError";
    this.reason = reason;
  }
}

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
  /** An open or a create was sent and hasn't failed as a create; the engine takes no other. */
  let opened = false;
  /** The open resolved with a rule set, and no `plan` was sent since: the worker keeps that rule set for one. */
  let ruleSetKept = false;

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
      case "setupData":
        entry.resolve(answer.data);
        break;
      case "nextFile":
        entry.resolve(answer.left === undefined ? { text: answer.text } : { text: answer.text, left: answer.left });
        break;
      case "opened":
        if (entry.open === true && answer.opened.kind === "ruleSet") ruleSetKept = true;
        entry.resolve(answer.opened);
        break;
      case "refused":
        entry.resolve({ kind: "refused", refusal: answer.refusal });
        break;
      case "failed":
        // A failed plan changes nothing in the worker, which still keeps the rule set for another try.
        if (entry.plan === true) ruleSetKept = true;
        // A failed create cleared the worker before it built, so another open or create may follow.
        if (entry.create === true) opened = false;
        entry.reject(new EngineError(answer.message, answer.reason));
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
    const entry: Pending = {
      id: request.id,
      resolve,
      reject,
      onProgress,
      open: request.type === "open",
      plan: request.type === "plan",
      create: request.type === "create",
    };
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

  const request = <T extends Exclude<Answered, Hint>>(make: (id: number) => Request, onProgress?: Pending["onProgress"]): Promise<T> =>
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
    open: (text, example, onProgress, unsaved = false) => {
      if (opened && !stopped) return Promise.reject(new Error("This engine has already opened a file"));
      opened = true;
      return request<OpenOutcome>((id) => ({ id, type: "open", text, example, unsaved }), onProgress);
    },
    setupData: () => request<SetupData>((id) => ({ id, type: "setupData" })),
    create: (setup) => {
      if (opened && !stopped) return Promise.reject(new Error("This engine has already opened a file"));
      opened = true;
      const copy = plainSetup(setup);
      return request<OpenOutcome>((id) => ({ id, type: "create", setup: copy }));
    },
    planFromRuleSet: (setup) => {
      if (!ruleSetKept && !stopped) return Promise.reject(new Error("This engine has no rule set to plan from"));
      ruleSetKept = false;
      const copy = plainPersonal(setup);
      return request<OpenOutcome>((id) => ({ id, type: "plan", setup: copy }));
    },
    next: (setup, include) => {
      const copy = plainNext(setup);
      return request<NextFile>((id) => ({ id, type: "next", setup: copy, include }));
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
