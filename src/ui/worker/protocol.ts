// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The messages between the page and the engine worker (docs/dev/en/reference/architecture.md, "Worker"). Every
// message is a plain object: the model stays in the worker, the page receives only what it shows.
import type { Part, PlanPeriod } from "../../engine/counting/types.ts";
import type { PlanResult } from "../../engine/counting/plan.ts";
import type { Stretch } from "../../engine/counting/stretches.ts";
import type { DayNumber, Weekday } from "../../engine/days.ts";
import type { CheckCode } from "../../engine/file/check.ts";
import type { RefusalCode, ReportData, ReportEntry, ReportSubject } from "../../engine/file/report.ts";
import type { Severity } from "../../engine/file/severity.ts";
import type { Color, FileSource, Text } from "../../engine/file/types.ts";
import type { Units } from "../../engine/weight.ts";

/** One day of the plan's own leave to set; `take: 0` removes it. `part` says where leave below a full day lies. */
export type LeaveChange = { readonly day: DayNumber; readonly take: Units; readonly part?: Part };

export interface SourceMeta {
  readonly id: string;
  readonly name: Text;
  readonly type: FileSource["type"];
  readonly color: Color;
  readonly visible: boolean;
}

/** A day rule of the contract, for naming it where it decides a day's required work (the detail popover). */
export interface RuleMeta {
  readonly id: string;
  readonly label: Text | undefined;
}

/**
 * What the page shows of the opened file besides the result. It doesn't change while the file is open, except
 * `example`, which turns `false` once the example is saved as its own file.
 */
export interface PlanMeta {
  readonly name: Text | undefined; // contract.name
  readonly countryNameKey: string;
  readonly regionNameKey: string | undefined;
  readonly weekStart: Weekday;
  readonly weekend: readonly Weekday[];
  readonly period: PlanPeriod;
  readonly allowance: Units;
  /** The smallest leave unit (contract.minUnit): the actions offer only amounts it divides, so no half day under "1". */
  readonly minUnit: Units;
  readonly sources: readonly SourceMeta[];
  readonly rules: readonly RuleMeta[];
  readonly example: boolean;
}

export interface PlanState {
  readonly meta: PlanMeta;
  readonly result: PlanResult;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /**
   * The plan's own leave differs from the leave it was opened with or last saved with; also true from the
   * open of a file whose report has an Error until its first save, because the open plan lacks what was dropped.
   */
  readonly changed: boolean;
  /** The revision of the file as opened or last saved. */
  readonly revision: number;
}

/** Save keeps the file's id and raises its revision; Save as ("copy") gives a new id and revision 1. */
export type SaveMode = "same" | "copy";

/**
 * A file written for saving, not yet committed: the page writes `text`, then sends `saved` with `token`, and only
 * then the written leave becomes the baseline of `changed`.
 */
export interface Written {
  readonly text: string;
  readonly fileId: string;
  readonly revision: number;
  readonly token: number;
}

/** What a change would do, for the hint line while a gesture is going on, and for the day detail during a drag. */
export interface Hint {
  readonly days: number; // the days the change would alter
  readonly cost: Units; // planned after − planned before
  readonly remaining: Units; // after the change
  readonly stretch: Stretch | undefined; // the listed stretch after the change that contains the first changed day
  /** When exactly one day changes: that day's cost and the work left on it after the change. */
  readonly day?: { readonly cost: Units; readonly remaining: Units };
}

/** A hint of the check (named after `CheckEntry`), with the subject of its rule or entry from the loaded file. */
export interface CheckHint {
  readonly code: CheckCode;
  readonly path: string;
  readonly subject?: ReportSubject;
}

/** One entry of the open dialog's list: a report entry, a check hint, or the note that the check was skipped. */
export type ListedEntry =
  | (ReportEntry & { readonly severity: Severity })
  | (CheckHint & { readonly severity: "warning" })
  | { readonly code: "checkSkipped"; readonly severity: "info"; readonly path: "" };

/** The most entries the worker sends of a list; every entry is still in the file. */
export const MAX_LISTED = 500;

/** The report and the hints: Errors, then Warnings, then Infos, each in reading order, the report before the hints. */
export interface OpenList {
  /** At most `MAX_LISTED`, after sorting. */
  readonly entries: readonly ListedEntry[];
  /** `total` and `counts` cover every entry, also those not sent. */
  readonly total: number;
  readonly counts: Readonly<Record<Severity, number>>;
}

/** Why a file is not opened. `list` only for `invalidCore`: every Error reading found. */
export interface OpenRefusal {
  readonly code: RefusalCode;
  readonly path?: string;
  readonly data?: ReportData;
  readonly list?: OpenList;
}

/** A file that was read and checked. A rule set has no plan to show. */
export type OpenedFile =
  | { readonly kind: "plan"; readonly state: PlanState; readonly list: OpenList }
  | { readonly kind: "ruleSet"; readonly list: OpenList };

export type OpenOutcome = OpenedFile | { readonly kind: "refused"; readonly refusal: OpenRefusal };

/**
 * The requests about the open plan; `respond` in session.ts answers each with one response: `save` with
 * `written`, `saved` with `state`.
 */
export type ChangeRequest =
  | { readonly id: number; readonly type: "apply" | "preview"; readonly changes: readonly LeaveChange[] }
  | { readonly id: number; readonly type: "undo" | "redo" }
  | { readonly id: number; readonly type: "save"; readonly mode: SaveMode }
  | { readonly id: number; readonly type: "saved"; readonly token: number };

/**
 * An open is answered with progress messages and then `opened`, `refused` or `failed`. A skip carries the id of
 * the open it skips and gets no answer of its own.
 */
export type Request =
  | ChangeRequest
  | { readonly id: number; readonly type: "open"; readonly text: string; readonly example: boolean }
  | { readonly id: number; readonly type: "skip" };

export type Response =
  | { readonly id: number; readonly type: "state"; readonly state: PlanState }
  | { readonly id: number; readonly type: "hint"; readonly hint: Hint }
  | { readonly id: number; readonly type: "written"; readonly written: Written }
  | { readonly id: number; readonly type: "progress"; readonly done: number; readonly total: number }
  | { readonly id: number; readonly type: "opened"; readonly opened: OpenedFile }
  | { readonly id: number; readonly type: "refused"; readonly refusal: OpenRefusal }
  | { readonly id: number; readonly type: "failed"; readonly message: string };
