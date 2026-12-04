// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The page's side of the engine worker. Every request resolves in the order it was sent. Previews are
// coalesced: at most one is in flight, and only the newest waiting one is sent after it. A hint that is
// older than the newest request of another type resolves with `undefined`, so it never overwrites a newer
// state; a `snapshot`, a `fingerprint`, an `icsEvents`, a `sourceIcsEvents`, a `printOverview`, a `template`, a
// `ruleSetText`, a `dayByHand` and a `byHandList` only read the plan, so they make no hint stale. An open is answered with progress and then one outcome; one engine serves one open, so
// the page starts a fresh engine for every file (docs/dev/en/reference/architecture.md, "Worker").
import type { PlanPeriod } from "../../engine/counting/types.ts";
import type { DayNumber } from "../../engine/days.ts";
import type { IcsEventOptions } from "../../engine/export/ics-events.ts";
import type { EditFailure, PlanEdit } from "../../engine/file/edit.ts";
import type { IcsHalves } from "../../engine/file/ics.ts";
import type { IcsChoice } from "../../engine/file/ics-source.ts";
import type { BuildFailure, NewSetup, NextSetup, PersonalSetup } from "../../engine/file/new.ts";
import type { RowKey } from "../../engine/file/rule-set-diff.ts";
import type { Text } from "../../engine/file/types.ts";
import type { RuleSetChoice } from "../../engine/file/write.ts";
import type {
  ByHandList,
  DayByHand,
  Hint,
  IcsAddSetup,
  IcsExport,
  IcsReadOptions,
  IcsReadOutcome,
  IcsSourceExport,
  LeaveChange,
  NextFile,
  OpenedAs,
  OpenOutcome,
  OtherPlanReadOutcome,
  OtherPlanSetup,
  PlanIdentity,
  PlanState,
  PrintOverview,
  Request,
  RuleSetCheck,
  RuleSetReadOutcome,
  Response,
  SaveMode,
  SettingsCheck,
  SettingsEdit,
  SetupData,
  Snapshot,
  SourceExportRefusal,
  StepLabel,
  TemplateText,
  Written,
} from "./protocol.ts";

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
   * `onProgress` hears the check's progress until the open is answered. `as` says what is opened, a saved
   * file without it. One open per engine, `open` or `create`: a second one rejects without being sent, because the
   * worker would replace the first file with it.
   */
  open(text: string, example: boolean, onProgress?: (done: number, total: number) => void, as?: OpenedAs): Promise<OpenOutcome>;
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
   * Opens the rule set this engine's open read as the document on screen, in the preview year `year`. It follows the
   * open as `planFromRuleSet` does, and the two share the one rule set: once either succeeded, neither is sent any more.
   * A refused year rejects with an EngineError whose `edit` is the reason and leaves the rule set for another try.
   * Queued like `apply`.
   */
  editRuleSet(year: number): Promise<OpenOutcome>;
  /**
   * Shows the rule set on screen in the calendar year `year`, without an undo step and without changing `changed`. A
   * refused year rejects with an EngineError whose `edit` is the reason. Queued like `apply`.
   */
  previewYear(year: number): Promise<PlanState>;
  /**
   * Next year's file as text, from the open plan, which stays as it is. With `include`, the file gets the plan as
   * it is on screen as a source; `left` says why it is left out. A setup the file can't take rejects. Queued like
   * `apply`.
   */
  next(setup: NextSetup, include: boolean): Promise<NextFile>;
  apply(changes: readonly LeaveChange[]): Promise<PlanState>;
  /**
   * Edits the plan's terms or sources as one undo step; `names` is the edited source's name in German and English,
   * for the step's label. It resolves with the new state and the label of the step it made, as the worker gives it.
   * A refused edit rejects with an EngineError whose `edit` is the reason. Queued like `apply`.
   */
  edit(edit: PlanEdit, names: { readonly de: string; readonly en: string }): Promise<Moved>;
  /**
   * What the settings edit would do to the plan's leave, without changing the plan. A refused edit rejects with an
   * EngineError whose `edit` is the reason. Queued like `apply`.
   */
  settingsCheck(edit: SettingsEdit): Promise<SettingsCheck>;
  /**
   * Reads an iCal file for the open plan's period; without `text`, the worker reads the text of the last read
   * again, and without one it rejects. A refusal resolves (`ok: false`). Queued like `apply`.
   */
  icsRead(options: IcsReadOptions): Promise<IcsReadOutcome>;
  /**
   * Adds the chosen groups of the last iCal read as one source, one undo step labelled with `names`. A refused source
   * rejects with an EngineError whose `edit` is the reason. Queued like `apply`.
   */
  icsAdd(choices: readonly IcsChoice[], setup: IcsAddSetup, names: { readonly de: string; readonly en: string }): Promise<PlanState>;
  /**
   * Reads another plan's file, or a calendar file of restlos, as leave from another plan for the open plan; `unnamed`
   * is the plan's name when the calendar has none. A refusal resolves (`ok: false`). Queued like `apply`.
   */
  otherPlanRead(text: string, unnamed: string): Promise<OtherPlanReadOutcome>;
  /**
   * Adds the last read of another plan as a new source, one undo step labelled with `names`. A refused source rejects
   * with an EngineError whose `edit` is the reason. Queued like `apply`.
   */
  otherPlanAdd(setup: OtherPlanSetup, names: { readonly de: string; readonly en: string }): Promise<PlanState>;
  /**
   * Puts the last read of another plan into the source `source`, one undo step labelled with `names`. Rejects as
   * `otherPlanAdd` does. Queued like `apply`.
   */
  otherPlanReplace(source: string, names: { readonly de: string; readonly en: string }): Promise<PlanState>;
  /**
   * Reads a rule set for an update of the open plan and keeps it for `ruleSetCheck` and `ruleSetUpdate`. A refusal
   * resolves (`ok: false`); a rule set whose rows that start chosen can't be taken resolves with `refused`. Queued
   * like `apply`.
   */
  ruleSetRead(text: string): Promise<RuleSetReadOutcome>;
  /**
   * What the update with the `chosen` rows of the kept rule set would do, without making it. A refused update rejects
   * with an EngineError whose `edit` is the reason. Queued like `apply`.
   */
  ruleSetCheck(chosen: readonly RowKey[]): Promise<RuleSetCheck>;
  /** Updates the plan with the `chosen` rows of the kept rule set as one undo step. Rejects as `ruleSetCheck` does. Queued like `apply`. */
  ruleSetUpdate(chosen: readonly RowKey[]): Promise<PlanState>;
  /**
   * The plan on screen written as a new rule set with `choice`, and the contract's name. Resolves in the order it was
   * sent, and makes no hint stale.
   */
  ruleSetText(choice: RuleSetChoice): Promise<RuleSetText>;
  /** Goes back one step; `step` is the label of the step undone. */
  undo(): Promise<Moved>;
  /** Goes forward one step; `step` is the label of the step redone. */
  redo(): Promise<Moved>;
  /** The open plan's file written for saving; nothing is committed until `saved`. Queued like `apply`. */
  save(mode: SaveMode): Promise<Written>;
  /** Commits the save with this token once the page has written its text; queued like `apply`. */
  saved(token: number): Promise<PlanState>;
  /**
   * The id, revision and fingerprint of the file as opened or last saved. Rejects without an open plan. Resolves in
   * the order it was sent, and makes no hint stale.
   */
  fingerprint(): Promise<PlanIdentity>;
  /**
   * The plan on screen with whether it is changed and its base. Rejects without an open plan. Resolves in the order
   * it was sent, and makes no hint stale.
   */
  snapshot(): Promise<Snapshot>;
  /**
   * The events of the calendar file of the plan on screen, with the half-day times in the IANA time zone `zone`.
   * Rejects without an open plan. Resolves in the order it was sent, and makes no hint stale.
   */
  icsEvents(options: IcsEventOptions, halves: IcsHalves, zone: string): Promise<IcsExport>;
  /**
   * The events of the calendar file of the source `sourceId` of the plan on screen, for the chosen `months`, with the
   * half-day times in the IANA time zone `zone`. An unknown source (`unknownSource`), leave from another plan
   * (`otherPlan`), months whose first comes after their last (`monthsOrder`) and a file whose read-back would give the
   * source too many entries (`tooManyEvents`) reject with an EngineError whose `sourceExport` is the refusal; a month
   * that doesn't exist and no open plan reject without it. Resolves in the order it was sent, and makes no hint stale.
   */
  sourceIcsEvents(sourceId: string, months: PlanPeriod, halves: IcsHalves, zone: string): Promise<IcsSourceExport>;
  /**
   * The leave overview of the plan on screen, with the lines for the `ticked` row ids, or for all rows when `ticked` is
   * undefined. Rejects without an open plan. Resolves in the order it was sent, and makes no hint stale.
   */
  printOverview(ticked: readonly string[] | undefined): Promise<PrintOverview>;
  /**
   * The text and the images of the template `id` of the plan on screen, or undefined when the plan has none of that
   * id. Rejects without an open plan. Resolves in the order it was sent, and makes no hint stale.
   */
  template(id: string): Promise<TemplateText | undefined>;
  /**
   * The note and the override of `day` in the plan on screen and the required work the rules give it without the
   * override. Rejects for a day outside the period, for a rule set on screen and without an open plan. Resolves in the
   * order it was sent, and makes no hint stale.
   */
  dayByHand(day: DayNumber): Promise<DayByHand>;
  /**
   * The rows of the notes, overrides and exceptions of time-off needs of the plan on screen. Rejects for a rule set on
   * screen and without an open plan. Resolves in the order it was sent, and makes no hint stale.
   */
  byHandList(): Promise<ByHandList>;
  /** The hint for the changes, or `undefined` when a newer request made it stale. */
  preview(changes: readonly LeaveChange[]): Promise<Hint | undefined>;
  /** Skips the rest of the pending open's check; nothing when no open is pending. */
  skip(): void;
  /** Ends the worker; every pending call rejects. Doesn't call `onDeath`. */
  stop(): void;
}

/**
 * What an undo, a redo or an edit answers: the new state and the label of the step it moved over or made. `step` is
 * `undefined` only from a worker that sends no label.
 */
export interface Moved {
  readonly state: PlanState;
  readonly step: StepLabel | undefined;
}

/** A plan written as a new rule set: its file's text and its contract's name. */
export interface RuleSetText {
  readonly text: string;
  readonly name: Text | undefined;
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

/**
 * A plain copy of an edit, for the same reason. An edit is the data of a plan file (a source with its entries, a
 * color, numbers and texts), so a copy through JSON keeps all of it.
 */
const plainEdit = (edit: PlanEdit): PlanEdit => JSON.parse(JSON.stringify(edit)) as PlanEdit;

/** A plain copy of a text, for the same reason. */
const plainText = (text: Text): Text => (typeof text === "string" ? text : { ...text });

/** A plain copy of the half-day times, for the same reason. */
const plainHalves = ({ morning, afternoon }: IcsHalves): IcsHalves => ({
  morning: { from: morning.from, to: morning.to },
  afternoon: { from: afternoon.from, to: afternoon.to },
});

/** A plain copy of the options of an iCal read, for the same reason. */
const plainIcsRead = ({ text, zone, from, to, halves }: IcsReadOptions): IcsReadOptions => ({
  ...(text === undefined ? {} : { text }),
  zone,
  ...(from === undefined ? {} : { from: { year: from.year, month: from.month } }),
  ...(to === undefined ? {} : { to: { year: to.year, month: to.month } }),
  halves: plainHalves(halves),
});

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

type Answered = TemplateText | undefined | PlanState | Moved | Hint | OpenOutcome | Written | PlanIdentity | Snapshot | IcsExport | IcsSourceExport | PrintOverview | SetupData | NextFile | SettingsCheck | IcsReadOutcome | OtherPlanReadOutcome | RuleSetReadOutcome | RuleSetCheck | RuleSetText | DayByHand | ByHandList;

interface Pending {
  readonly id: number;
  readonly resolve: (value: Answered | undefined) => void;
  readonly reject: (error: Error) => void;
  /** Only for an open: hears its progress. */
  readonly onProgress?: ((done: number, total: number) => void) | undefined;
  readonly open?: boolean;
  /** Only for a `plan` and an `editRuleSet`: its failure leaves the worker's rule set kept. */
  readonly plan?: boolean;
  /** Only for a `create`: its failure leaves nothing open in the worker, so the engine takes another open. */
  readonly create?: boolean;
  /** Only for an `undo`, a `redo` and an `edit`: it resolves with the step's label besides the state. */
  readonly moves?: boolean;
  answer?: Response;
}

interface WaitingPreview {
  readonly changes: readonly LeaveChange[];
  readonly resolve: (hint: Hint | undefined) => void;
  readonly reject: (error: Error) => void;
}

const asError = (error: unknown): Error => (error instanceof Error ? error : new Error(String(error)));

/**
 * A request the worker answered with `failed`; `reason` when it refused to build a file, `edit` when it refused an
 * edit, `sourceId` with an `except` refusal of a `needException` (the first named source with a full entry), and
 * `sourceExport` when it refused a source's calendar file, for the page to name.
 */
export class EngineError extends Error {
  readonly reason: BuildFailure | undefined;
  readonly edit: EditFailure | undefined;
  readonly sourceExport: SourceExportRefusal | undefined;
  readonly sourceId: string | undefined;

  constructor(message: string, reason: BuildFailure | undefined, edit?: EditFailure, sourceExport?: SourceExportRefusal, sourceId?: string) {
    super(message);
    this.name = "EngineError";
    this.reason = reason;
    this.edit = edit;
    this.sourceExport = sourceExport;
    this.sourceId = sourceId;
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
  /** The id of the newest request other than a preview and the requests that only read the plan; older hints are stale. */
  let newestState = 0;
  let previewInFlight: number | undefined;
  let waiting: WaitingPreview | undefined;
  let stopped: Error | undefined;
  /** An open or a create was sent and hasn't failed as a create; the engine takes no other. */
  let opened = false;
  /**
   * The open resolved with a rule set, and no `plan` or `editRuleSet` was sent since: the worker keeps that rule set
   * for one.
   */
  let ruleSetKept = false;

  const settle = (entry: Pending, answer: Response): void => {
    switch (answer.type) {
      case "state":
        entry.resolve(entry.moves === true ? { state: answer.state, step: answer.step } : answer.state);
        break;
      case "hint":
        entry.resolve(answer.id < newestState ? undefined : answer.hint);
        break;
      case "written":
        entry.resolve(answer.written);
        break;
      case "fingerprint":
        entry.resolve(answer.plan);
        break;
      case "snapshot":
        entry.resolve(answer.snapshot);
        break;
      case "icsEvents":
      case "sourceIcsEvents":
      case "printOverview":
        entry.resolve(answer.made);
        break;
      case "template":
        entry.resolve(answer.template);
        break;
      case "dayByHand":
        entry.resolve(answer.dayByHand);
        break;
      case "byHandList":
        entry.resolve(answer.list);
        break;
      case "setupData":
        entry.resolve(answer.data);
        break;
      case "settingsCheck":
        entry.resolve({ outside: answer.outside, offUnit: answer.offUnit, offUnitCount: answer.offUnitCount, freeDays: answer.freeDays });
        break;
      case "icsRead": {
        const { calendarName, own, groups, skipped } = answer;
        entry.resolve({ ok: true, ...(calendarName === undefined ? {} : { calendarName }), ...(own === true ? { own } : {}), groups, skipped });
        break;
      }
      case "icsRefused":
        entry.resolve({ ok: false, refusal: answer.refusal });
        break;
      case "otherPlanRead": {
        const { plan, period, notices, days, existing, changed } = answer;
        entry.resolve({ ok: true, plan, period, notices, days, ...(existing === undefined ? {} : { existing }), ...(changed === undefined ? {} : { changed }) });
        break;
      }
      case "otherPlanRefused":
        entry.resolve({ ok: false, refusal: answer.refusal });
        break;
      case "ruleSetRead":
        entry.resolve("check" in answer ? { ok: true, view: answer.view, check: answer.check } : { ok: true, view: answer.view, refused: answer.refused });
        break;
      case "ruleSetRefused":
        entry.resolve({ ok: false, refusal: answer.refusal });
        break;
      case "ruleSetCheck":
        entry.resolve({ before: answer.before, after: answer.after, freeDays: answer.freeDays, offUnit: answer.offUnit, offUnitCount: answer.offUnitCount });
        break;
      case "ruleSetText":
        entry.resolve({ text: answer.text, name: answer.name });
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
        // A failed plan or edit of the rule set changes nothing in the worker, which still keeps the rule set for another try.
        if (entry.plan === true) ruleSetKept = true;
        // A failed create cleared the worker before it built, so another open or create may follow.
        if (entry.create === true) opened = false;
        entry.reject(new EngineError(answer.message, answer.reason, answer.edit, answer.sourceExport, answer.sourceId));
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
      plan: request.type === "plan" || request.type === "editRuleSet",
      create: request.type === "create",
      moves: request.type === "undo" || request.type === "redo" || request.type === "edit",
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

  /** A request that only reads the plan: the hints asked for before it stay true. */
  const read = <T extends Exclude<Answered, Hint>>(make: (id: number) => Request, onProgress?: Pending["onProgress"]): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      if (stopped) {
        reject(stopped);
        return;
      }
      send(make(nextId++), (value) => resolve(value as T), reject, onProgress);
    });

  const request = <T extends Exclude<Answered, Hint>>(make: (id: number) => Request, onProgress?: Pending["onProgress"]): Promise<T> => {
    if (!stopped) {
      newestState = nextId;
      // A preview still waiting was asked for before this request; its hint would be stale.
      waiting?.resolve(undefined);
      waiting = undefined;
    }
    return read<T>(make, onProgress);
  };

  return {
    open: (text, example, onProgress, as = "saved") => {
      if (opened && !stopped) return Promise.reject(new Error("This engine has already opened a file"));
      opened = true;
      return request<OpenOutcome>((id) => ({ id, type: "open", text, example, as }), onProgress);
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
    editRuleSet: (year) => {
      if (!ruleSetKept && !stopped) return Promise.reject(new Error("This engine has no rule set to edit"));
      ruleSetKept = false;
      return request<OpenOutcome>((id) => ({ id, type: "editRuleSet", year }));
    },
    previewYear: (year) => request<PlanState>((id) => ({ id, type: "previewYear", year })),
    next: (setup, include) => {
      const copy = plainNext(setup);
      return request<NextFile>((id) => ({ id, type: "next", setup: copy, include }));
    },
    apply: (changes) => {
      const copy = plain(changes);
      return request<PlanState>((id) => ({ id, type: "apply", changes: copy }));
    },
    edit: (edit, names) => {
      const copy = plainEdit(edit);
      const label = { de: names.de, en: names.en };
      return request<Moved>((id) => ({ id, type: "edit", edit: copy, names: label }));
    },
    settingsCheck: (edit) => {
      const copy = plainEdit(edit) as SettingsEdit;
      return request<SettingsCheck>((id) => ({ id, type: "settingsCheck", edit: copy }));
    },
    icsRead: (options) => {
      const copy = plainIcsRead(options);
      return request<IcsReadOutcome>((id) => ({ id, type: "icsRead", ...copy }));
    },
    icsAdd: (choices, setup, names) => {
      const copy = {
        choices: choices.map(({ name, extent }) => ({ name, extent })),
        setup: { type: setup.type, name: setup.name, color: "slot" in setup.color ? { slot: setup.color.slot } : { rgb: setup.color.rgb } },
        names: { de: names.de, en: names.en },
      };
      return request<PlanState>((id) => ({ id, type: "icsAdd", ...copy }));
    },
    otherPlanRead: (text, unnamed) => request<OtherPlanReadOutcome>((id) => ({ id, type: "otherPlanRead", text, unnamed })),
    otherPlanAdd: (setup, names) => {
      const copy = {
        setup: { name: setup.name, color: "slot" in setup.color ? { slot: setup.color.slot } : { rgb: setup.color.rgb } },
        names: { de: names.de, en: names.en },
      };
      return request<PlanState>((id) => ({ id, type: "otherPlanAdd", ...copy }));
    },
    otherPlanReplace: (source, names) => {
      const label = { de: names.de, en: names.en };
      return request<PlanState>((id) => ({ id, type: "otherPlanReplace", source, names: label }));
    },
    ruleSetRead: (text) => request<RuleSetReadOutcome>((id) => ({ id, type: "ruleSetRead", text })),
    ruleSetCheck: (chosen) => {
      const copy = [...chosen];
      return request<RuleSetCheck>((id) => ({ id, type: "ruleSetCheck", chosen: copy }));
    },
    ruleSetUpdate: (chosen) => {
      const copy = [...chosen];
      return request<PlanState>((id) => ({ id, type: "ruleSetUpdate", chosen: copy }));
    },
    ruleSetText: ({ keepPlace, sources, templates }) => {
      const choice = { keepPlace, sources: [...sources], templates: [...templates] };
      return read<RuleSetText>((id) => ({ id, type: "ruleSetText", choice }));
    },
    undo: () => request<Moved>((id) => ({ id, type: "undo" })),
    redo: () => request<Moved>((id) => ({ id, type: "redo" })),
    save: (mode) => request<Written>((id) => ({ id, type: "save", mode })),
    saved: (token) => request<PlanState>((id) => ({ id, type: "saved", token })),
    fingerprint: () => read<PlanIdentity>((id) => ({ id, type: "fingerprint" })),
    snapshot: () => read<Snapshot>((id) => ({ id, type: "snapshot" })),
    icsEvents: ({ timed, stretches, holidays }, halves, zone) => {
      const copy = { options: { timed, stretches, holidays }, halves: plainHalves(halves), zone };
      return read<IcsExport>((id) => ({ id, type: "icsEvents", ...copy }));
    },
    sourceIcsEvents: (sourceId, { from, to }, halves, zone) => {
      const copy = {
        sourceId,
        months: { from: { year: from.year, month: from.month }, to: { year: to.year, month: to.month } },
        halves: plainHalves(halves),
        zone,
      };
      return read<IcsSourceExport>((id) => ({ id, type: "sourceIcsEvents", ...copy }));
    },
    printOverview: (ticked) => {
      const copy = ticked === undefined ? {} : { ticked: [...ticked] };
      return read<PrintOverview>((id) => ({ id, type: "printOverview", ...copy }));
    },
    template: (templateId) => read<TemplateText | undefined>((id) => ({ id, type: "template", templateId })),
    dayByHand: (day) => read<DayByHand>((id) => ({ id, type: "dayByHand", day })),
    byHandList: () => read<ByHandList>((id) => ({ id, type: "byHandList" })),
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
