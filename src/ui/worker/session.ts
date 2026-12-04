// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The open plan inside the engine worker: the file, its leave with undo and redo, and the computed result;
// also opening a file in steps: reading, the check, and the list of the report and the hints; and saving it in
// two steps: writing the text, then committing once the page has written it.
// Pure: the message loop lives in serve.ts, the worker wiring (`self`) in engine-worker.ts.
import { countries } from "../../data/holidays/index.ts";
import { computePlan } from "../../engine/counting/plan.ts";
import type { DayResult, PlanResult } from "../../engine/counting/plan.ts";
import type { LeaveDay, PlanInput } from "../../engine/counting/types.ts";
import type { DayNumber } from "../../engine/days.ts";
import { checkCount, checkSteps, type CheckEntry } from "../../engine/file/check.ts";
import { planInput } from "../../engine/file/model.ts";
import { readFile } from "../../engine/file/read.ts";
import { prepareSave, writeFile } from "../../engine/file/write.ts";
import type { ReportEntry, ReportSubject } from "../../engine/file/report.ts";
import { SEVERITY, type Severity } from "../../engine/file/severity.ts";
import type { AnyFile, PlanFile } from "../../engine/file/types.ts";
import { UNITS_PER_DAY } from "../../engine/weight.ts";
import {
  MAX_LISTED,
  type ChangeRequest,
  type CheckHint,
  type Hint,
  type LeaveChange,
  type ListedEntry,
  type OpenedFile,
  type OpenList,
  type OpenOutcome,
  type OpenRefusal,
  type PlanMeta,
  type PlanState,
  type Response,
  type SaveMode,
  type Written,
} from "./protocol.ts";

/**
 * The worker's `crypto`; Node has the same. The worker code is type-checked without the DOM types, so it names
 * only what it needs.
 */
const { crypto } = globalThis as unknown as { readonly crypto: { randomUUID(): string } };

/** The most undo steps a session keeps; the oldest goes first. */
export const MAX_UNDO_STEPS = 200;

type Leave = readonly LeaveDay[];

/** Whether two leave entries of the same day mean the same; the part only counts below a full day. */
function sameEntry(a: LeaveDay | undefined, b: LeaveDay | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.day === b.day && a.take === b.take && (a.take >= UNITS_PER_DAY || (a.part ?? "end") === (b.part ?? "end"));
}

function byDay(leave: Leave): Map<DayNumber, LeaveDay> {
  return new Map(leave.map((entry) => [entry.day, entry]));
}

/** Two leave lists with the same entries, in any order. */
function sameLeave(a: Leave, b: Leave): boolean {
  if (a.length !== b.length) return false;
  const days = byDay(b);
  return a.every((entry) => sameEntry(entry, days.get(entry.day)));
}

interface Changed {
  readonly leave: Leave;
  readonly altered: readonly DayNumber[]; // the changed days, each once, in the order of the changes
}

/** The leave after the changes. Days whose entry stays the same keep their entry object. */
function applyChanges(leave: Leave, changes: readonly LeaveChange[]): Changed {
  const days = byDay(leave);
  const before = new Map(days);
  for (const change of changes) {
    if (change.take === 0) days.delete(change.day);
    else if (change.take >= UNITS_PER_DAY) days.set(change.day, { day: change.day, take: change.take });
    else days.set(change.day, { day: change.day, take: change.take, part: change.part ?? "end" });
  }
  const altered: DayNumber[] = [];
  const seen = new Set<DayNumber>();
  for (const { day } of changes) {
    if (seen.has(day)) continue;
    seen.add(day);
    const old = before.get(day);
    const now = days.get(day);
    if (sameEntry(old, now)) {
      if (old) days.set(day, old);
    } else {
      altered.push(day);
    }
  }
  if (altered.length === 0) return { leave, altered };
  return { leave: [...days.values()].sort((a, b) => a.day - b.day), altered };
}

/** The result's day, if the result has it. */
function dayAt(result: PlanResult, day: DayNumber): DayResult | undefined {
  const found = result.days[day - (result.days[0]?.day ?? 0)];
  return found?.day === day ? found : undefined;
}

/** The listed stretch of the result that contains the day, if any. */
function stretchAt(result: PlanResult, day: DayNumber): Hint["stretch"] {
  return result.stretches.find(
    (s) => s.listed && s.start.day <= day && (day < s.end.day || (day === s.end.day && s.end.offset > 0)),
  );
}

function metaOf(file: PlanFile, example: boolean): PlanMeta {
  const { region } = file.contract;
  const country = Object.hasOwn(countries, region.country) ? countries[region.country] : undefined;
  if (!country) throw new RangeError("Unknown country");
  return {
    name: file.contract.name,
    countryNameKey: country.nameKey,
    regionNameKey: country.regions.find((r) => r.id === region.state)?.nameKey,
    weekStart: country.weekStart,
    weekend: country.weekend,
    period: file.plan.range,
    allowance: file.plan.allowance,
    minUnit: file.contract.minUnit,
    sources: file.sources.map(({ id, name, type, color, visible }) => ({ id, name, type, color, visible })),
    rules: file.contract.rules.map(({ id, label }) => ({ id, label })),
    example,
  };
}

/**
 * The subject of each check step, in the order of `checkSteps`: a contract rule's id and label, then each
 * source's match entries by name. Undefined when the entry has no name.
 */
function* checkSubjects(file: AnyFile): Generator<ReportSubject | undefined, void, undefined> {
  for (const rule of file.contract.rules) {
    yield rule.label === undefined ? { id: rule.id } : { id: rule.id, name: rule.label };
  }
  for (const source of file.sources) {
    for (const entry of source.entries) {
      if ("match" in entry) yield entry.name === undefined ? undefined : { name: entry.name };
    }
  }
}

const CHECK_SKIPPED: ListedEntry = Object.freeze({ code: "checkSkipped", severity: "info", path: "" });

/**
 * The list of the report and the hints in one pass: Errors, then Warnings, then Infos, each in the order given;
 * at most `MAX_LISTED` entries, with the total and the counts of all.
 */
function listOf(report: readonly ReportEntry[], hints: readonly CheckHint[], skipped: boolean): OpenList {
  const buckets: Record<Severity, ListedEntry[]> = { error: [], warning: [], info: [] };
  for (const entry of report) {
    const severity = SEVERITY[entry.code];
    buckets[severity].push({ ...entry, severity });
  }
  for (const hint of hints) buckets.warning.push({ ...hint, severity: "warning" });
  if (skipped) buckets.info.push(CHECK_SKIPPED);
  const all = [...buckets.error, ...buckets.warning, ...buckets.info];
  return {
    entries: all.length > MAX_LISTED ? all.slice(0, MAX_LISTED) : all,
    total: all.length,
    counts: { error: buckets.error.length, warning: buckets.warning.length, info: buckets.info.length },
  };
}

/** A file that was read and waits for its check. */
interface Reading {
  readonly file: AnyFile;
  readonly report: readonly ReportEntry[];
  readonly example: boolean;
  readonly total: number;
  readonly steps: Generator<readonly CheckEntry[], void, undefined>;
  readonly subjects: Generator<ReportSubject | undefined, void, undefined>;
  readonly hints: CheckHint[];
  done: number;
}

interface Opened {
  /** The file as opened or last saved: its leave is the baseline of `changed`. */
  file: PlanFile;
  readonly input: PlanInput;
  meta: PlanMeta;
  /** The read report has an Error: the open plan lacks what was dropped, so it differs from the file until saved. */
  dropped: boolean;
  /** The newest file written and not yet committed; an older token commits nothing. */
  saving: { readonly token: number; readonly file: PlanFile; readonly copy: boolean } | undefined;
  /** Leave lists from the oldest kept to the newest; `at` is the current one. */
  readonly history: Leave[];
  at: number;
  result: PlanResult;
}

export class Session {
  #open: Opened | undefined;
  #reading: Reading | undefined;
  #tokens = 0;

  /**
   * Reads a file from its text; a loaded file waits for its check, which takes `total` steps. Whatever was
   * open before is gone, and a refusal keeps nothing.
   *
   * One open per worker: the page starts a fresh worker for every Open. A second read on the same session
   * replaces the first without a word, and a refusal clears the plan opened before.
   */
  read(text: string, example: boolean): { readonly refused: OpenRefusal } | { readonly total: number } {
    this.#open = undefined;
    this.#reading = undefined;
    const read = readFile(text);
    if (!read.ok) {
      const { code, path, data } = read.refusal;
      const refusal: OpenRefusal = {
        code,
        ...(path === undefined ? {} : { path }),
        ...(data === undefined ? {} : { data }),
        ...(code === "invalidCore" ? { list: listOf(read.report, [], false) } : {}),
      };
      return { refused: refusal };
    }
    const total = checkCount(read.file);
    this.#reading = {
      file: read.file,
      report: read.report,
      example,
      total,
      steps: checkSteps(read.file, read.positions),
      subjects: checkSubjects(read.file),
      hints: [],
      done: 0,
    };
    return { total };
  }

  /**
   * Takes check steps until all are done or `stop()` is true after a step; at least one step when any is
   * left. Returns the steps done so far.
   */
  checkSome(stop: () => boolean): number {
    const reading = this.#currentReading();
    while (reading.done < reading.total) {
      const step = reading.steps.next();
      const subject = reading.subjects.next();
      if (step.done === true) {
        reading.done = reading.total; // checkSteps takes checkCount steps; this only guards the loop
        break;
      }
      for (const { code, path } of step.value) {
        reading.hints.push(subject.value === undefined ? { code, path } : { code, path, subject: subject.value });
      }
      reading.done++;
      if (stop()) break;
    }
    return reading.done;
  }

  /** Ends the open with the list; a skipped check gives no hints and `checkSkipped`. A rule set keeps no plan. */
  finish(skipped: boolean): OpenedFile {
    const reading = this.#currentReading();
    this.#reading = undefined;
    const list = listOf(reading.report, skipped ? [] : reading.hints, skipped);
    const { file } = reading;
    if (file.kind !== "plan") return { kind: "ruleSet", list };
    const input = planInput(file);
    this.#open = {
      file,
      input,
      meta: metaOf(file, reading.example),
      // Every Error of the report is in the list's counts; the check's hints are only Warnings.
      dropped: list.counts.error > 0,
      saving: undefined,
      history: [file.plan.days],
      at: 0,
      result: computePlan(input),
    };
    return { kind: "plan", state: this.#state(), list };
  }

  /** Reads, checks and opens a file at once: for the tests and the bundled example. */
  open(text: string, example: boolean): OpenOutcome {
    const read = this.read(text, example);
    if ("refused" in read) return { kind: "refused", refusal: read.refused };
    this.checkSome(() => false);
    return this.finish(false);
  }

  #currentReading(): Reading {
    if (!this.#reading) throw new Error("No file is being opened");
    return this.#reading;
  }

  /** Applies the changes as one undo step; changes that alter no day add no step. */
  apply(changes: readonly LeaveChange[]): PlanState {
    const open = this.#current();
    const { leave, altered } = applyChanges(open.history[open.at]!, changes);
    if (altered.length === 0) return this.#state();
    const result = this.#compute(leave);
    open.history.splice(open.at + 1);
    open.history.push(leave);
    if (open.history.length > MAX_UNDO_STEPS + 1) open.history.shift();
    open.at = open.history.length - 1;
    open.result = result;
    return this.#state();
  }

  /** What the changes would do, without changing the plan. */
  preview(changes: readonly LeaveChange[]): Hint {
    const open = this.#current();
    const before = open.result.totals;
    const { leave, altered } = applyChanges(open.history[open.at]!, changes);
    const first = altered[0];
    if (first === undefined) return { days: 0, cost: 0, remaining: before.remaining, stretch: undefined };
    const after = this.#compute(leave);
    const day = altered.length === 1 ? dayAt(after, first) : undefined;
    return {
      days: altered.length,
      cost: after.totals.planned - before.planned,
      remaining: after.totals.remaining,
      stretch: stretchAt(after, first),
      ...(day === undefined ? {} : { day: { cost: day.evaluation.cost, remaining: day.evaluation.remaining } }),
    };
  }

  /**
   * The file with the current leave, written for saving: Save raises the revision, Save as ("copy") gives a new
   * id and revision 1. Commits nothing: the page sends `saved` with the token once it has written the text.
   */
  save(mode: SaveMode): Written {
    const open = this.#current();
    const current: PlanFile = { ...open.file, plan: { ...open.file.plan, days: open.history[open.at]! } };
    const copy = mode === "copy";
    const file = prepareSave(current, copy ? crypto.randomUUID() : undefined) as PlanFile;
    const text = writeFile(file);
    const token = ++this.#tokens;
    open.saving = { token, file, copy };
    return { text, fileId: file.id, revision: file.revision, token };
  }

  /**
   * Commits the save with this token: its file and leave become the baseline of `changed`, and the example saved
   * as a copy is no longer the example. A token other than the newest save's commits nothing.
   */
  saved(token: number): PlanState {
    const open = this.#current();
    const saving = open.saving;
    if (saving?.token !== token) return this.#state();
    open.saving = undefined;
    open.file = saving.file;
    open.dropped = false;
    if (saving.copy && open.meta.example) open.meta = { ...open.meta, example: false };
    return this.#state();
  }

  undo(): PlanState {
    return this.#step(-1);
  }

  redo(): PlanState {
    return this.#step(1);
  }

  #step(by: -1 | 1): PlanState {
    const open = this.#current();
    const at = open.at + by;
    if (at < 0 || at >= open.history.length) return this.#state();
    open.result = this.#compute(open.history[at]!);
    open.at = at;
    return this.#state();
  }

  #compute(leave: Leave): PlanResult {
    return computePlan({ ...this.#current().input, leave });
  }

  #current(): Opened {
    if (!this.#open) throw new Error("No plan is open");
    return this.#open;
  }

  #state(): PlanState {
    const open = this.#current();
    return {
      meta: open.meta,
      result: open.result,
      canUndo: open.at > 0,
      canRedo: open.at < open.history.length - 1,
      changed: open.dropped || !sameLeave(open.history[open.at]!, open.file.plan.days),
      revision: open.file.revision,
    };
  }
}

/** The answer to one change request; an exception becomes `failed`. */
export function respond(session: Session, request: ChangeRequest): Response {
  const { id } = request;
  try {
    switch (request.type) {
      case "apply":
        return { id, type: "state", state: session.apply(request.changes) };
      case "preview":
        return { id, type: "hint", hint: session.preview(request.changes) };
      case "undo":
        return { id, type: "state", state: session.undo() };
      case "redo":
        return { id, type: "state", state: session.redo() };
      case "save":
        return { id, type: "written", written: session.save(request.mode) };
      case "saved":
        return { id, type: "state", state: session.saved(request.token) };
    }
  } catch (error) {
    return { id, type: "failed", message: error instanceof Error ? error.message : String(error) };
  }
}
