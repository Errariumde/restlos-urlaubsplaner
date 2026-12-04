// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The messages between the page and the engine worker (docs/dev/en/reference/architecture.md, "Worker"). Every
// message is a plain object: the model stays in the worker, the page receives only what it shows.
import type { Part, PlanPeriod, WorkWeekEntry, YearMonth } from "../../engine/counting/types.ts";
import type { PlanResult } from "../../engine/counting/plan.ts";
import type { Stretch } from "../../engine/counting/stretches.ts";
import type { DayNumber, Weekday } from "../../engine/days.ts";
import type { CheckCode } from "../../engine/file/check.ts";
import type { EditFailure, PlanEdit } from "../../engine/file/edit.ts";
import type { IcsExtent, IcsHalves, IcsRefusal, IcsSkip, IcsTimes } from "../../engine/file/ics.ts";
import type { IcsChoice, IcsSourceSetup } from "../../engine/file/ics-source.ts";
import type { ImportNotice, OtherPlanRefusal } from "../../engine/file/other-plan.ts";
import type { RefusalCode, ReportData, ReportEntry, ReportSubject } from "../../engine/file/report.ts";
import type { BuildFailure, NewSetup, NextSetup, PersonalSetup } from "../../engine/file/new.ts";
import type { Severity } from "../../engine/file/severity.ts";
import type { Color, FileSource, OtherPlanRef, Text } from "../../engine/file/types.ts";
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
 * The plan's terms as its contract stores them, for the Plan settings dialog to preset from: the region's country
 * and state codes, its local rules with the false flags, and all of the contract's week entries.
 */
export interface PlanTerms {
  readonly country: string;
  readonly state: string | undefined;
  readonly options: Readonly<Record<string, boolean>>;
  readonly week: readonly WorkWeekEntry[];
}

/**
 * What the page shows of the opened file besides the result. It changes with an edit of the plan's terms or
 * sources, and `example` turns `false` once the example is saved as its own file.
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
  readonly terms: PlanTerms;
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
   * The plan differs from the file as opened or last saved: its leave, contract, sources, period or allowance.
   * Also true from the open until the first save for a file whose report has an Error, because the open plan
   * lacks what was dropped, and for a plan that was never saved: one built by `create`, or opened with `unsaved`.
   */
  readonly changed: boolean;
  /** The revision of the file as opened or last saved. */
  readonly revision: number;
}

/**
 * What one step of the undo history did, for undo and redo to name: the opened file, a leave change, a settings
 * edit, or an edit of one source. `name` is the source's name as the page sent it, in German and English (`{ de, en }`).
 */
export type StepLabel =
  | { readonly kind: "opened" }
  | { readonly kind: "leave" }
  | { readonly kind: "settings" }
  | { readonly kind: "sourceAdd" | "sourceRemove" | "sourceRename" | "sourceColor" | "sourceVisible" | "sourceReplace"; readonly name: Text }
  | { readonly kind: "sourceMove" };

/** A settings edit, the only kind `settingsCheck` takes. */
export type SettingsEdit = Extract<PlanEdit, { kind: "settings" }>;

/**
 * What a settings edit would do to the plan's leave, without making it: `outside`, the leave days outside the
 * edited period; `offUnit`, the first four leave days, by date, whose amount the edited smallest leave unit
 * doesn't divide, and `offUnitCount`, all of them; `freeDays`, the leave days that would lie on days or time off,
 * a problem the current plan doesn't have on them.
 */
export interface SettingsCheck {
  readonly outside: number;
  readonly offUnit: readonly DayNumber[];
  readonly offUnitCount: number;
  readonly freeDays: number;
}

/** The most leave days `SettingsCheck.offUnit` lists. */
export const MAX_OFF_UNIT = 4;

/** Save keeps the file's id and raises its revision; Save as ("copy") gives a new id and revision 1. */
export type SaveMode = "same" | "copy";

/** Which state of which plan file is open: as opened or last saved. `fingerprint` leaves the revision out. */
export interface PlanIdentity {
  readonly id: string;
  readonly revision: number;
  readonly fingerprint: string;
}

/**
 * A file written for saving, not yet committed: the page writes `text`, then sends `saved` with `token`, and only
 * then the written leave becomes the baseline of `changed`.
 */
export interface Written {
  readonly text: string;
  readonly fileId: string;
  readonly revision: number;
  /** The written file's. */
  readonly fingerprint: string;
  readonly token: number;
}

/**
 * The plan on screen as the recovery copy keeps it, all of one moment: `text` is the current step's file with the id
 * and the revision of `base`, `changed` as in `PlanState`, and `base` the file as opened or last saved.
 */
export interface Snapshot {
  readonly text: string;
  readonly changed: boolean;
  readonly base: PlanIdentity;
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

/**
 * What the setup of a plan from a rule set presets from the rule set: its contract's name, region and smallest
 * leave unit, and all of its week entries, because the preset depends on the period the user chooses.
 */
export interface RuleSetMeta {
  readonly name?: Text;
  readonly country: string;
  readonly state?: string;
  readonly options?: Readonly<Record<string, boolean>>;
  readonly week: readonly WorkWeekEntry[];
  readonly minUnit: Units;
}

/** A file that was read and checked. A rule set has no plan to show; the worker keeps it for one `plan`. */
export type OpenedFile =
  /** `partSuggested`: the reader suggested a part of the day, with the holiday data, so another version may read another one. */
  | { readonly kind: "plan"; readonly state: PlanState; readonly list: OpenList; readonly partSuggested?: true }
  | { readonly kind: "ruleSet"; readonly list: OpenList; readonly ruleSet: RuleSetMeta };

export type OpenOutcome = OpenedFile | { readonly kind: "refused"; readonly refusal: OpenRefusal };

/** A local rule of a country, for the setup: the states it applies in, its texts' keys and its sources. */
export interface LocalRuleMeta {
  readonly id: string;
  readonly regions: readonly string[];
  readonly nameKey: string;
  readonly explanationKey: string;
  /** Every source of the rule, in the order of the country data. */
  readonly sources: readonly { readonly title: string; readonly url: string }[];
}

/** A country of the holiday data, for the setup: its name key, its states, its standard work week and its local rules. */
export interface CountryMeta {
  readonly id: string;
  readonly nameKey: string;
  readonly workWeek: Readonly<Record<Weekday, Units>>;
  readonly regions: readonly { readonly id: string; readonly nameKey: string }[];
  readonly localRules: readonly LocalRuleMeta[];
}

/** What the New dialog shows of the holiday data; the page imports none of it. */
export interface SetupData {
  readonly countries: readonly CountryMeta[];
}

/**
 * The page's view of a group of an iCal read, without its spans and repeats (`IcsGroup` in
 * src/engine/file/ics.ts). `offHalf`: the times of the group's first timed event that suggests nothing, for the
 * dialog's hint: the earliest such span by `from`, else the first such repeat in the order of the read. `times`:
 * the times of the group's first timed event with times, chosen the same way whatever it suggests; an event of no
 * length or over more than one day has none. `repeats`: the group has a simple or an expanded repeat.
 */
export interface IcsGroupView {
  readonly name: string;
  readonly count: number;
  readonly first: DayNumber;
  readonly last: DayNumber;
  readonly timed: boolean;
  readonly expanded: boolean;
  readonly suggested?: IcsExtent;
  readonly offHalf?: IcsTimes;
  readonly times?: IcsTimes;
  readonly repeats: boolean;
}

/**
 * What an iCal read asks for besides the plan period: without `text`, the worker reads the text of the last
 * `icsRead` again.
 */
export interface IcsReadOptions {
  readonly text?: string;
  readonly zone: string;
  readonly from?: YearMonth;
  readonly to?: YearMonth;
  readonly halves: IcsHalves;
}

/** What an iCal read gives the page: the groups and the skips, or the refusal. */
export type IcsReadOutcome =
  | { readonly ok: true; readonly calendarName?: string; readonly groups: readonly IcsGroupView[]; readonly skipped: readonly IcsSkip[] }
  | { readonly ok: false; readonly refusal: IcsRefusal };

/** The source an `icsAdd` builds, without its id: the worker derives the id from the name. */
export type IcsAddSetup = Omit<IcsSourceSetup, "id">;

/**
 * What a read of another plan's file gives the page: the plan's reference, its period, the import's notices,
 * `days`, the days of the period of the plan on screen that hold a span the plan charged, and `existing`, the
 * plan's source of leave from that plan if it has one; or the refusal.
 */
export type OtherPlanReadOutcome =
  | {
      readonly ok: true;
      readonly plan: OtherPlanRef;
      readonly period: PlanPeriod;
      readonly notices: readonly ImportNotice[];
      readonly days: number;
      readonly existing?: { readonly id: string; readonly name: Text };
    }
  | { readonly ok: false; readonly refusal: OtherPlanRefusal };

/** The source an `otherPlanAdd` builds from the kept read of another plan, without its id. */
export interface OtherPlanSetup {
  readonly name: string;
  readonly color: Color;
}

/**
 * The requests about the open plan; `respond` in session.ts answers each with one response: `apply`, `edit`,
 * `undo`, `redo` and `saved` with `state`, `preview` with `hint`, `save` with `written`. `undo` and `redo` answer
 * with the label of the step they moved over. `edit` changes the plan's terms or sources as one undo step;
 * `names` is the name of the source it edits, in German and English, for the step's label. `settingsCheck` is
 * answered with `settingsCheck`, what the settings edit would do, and changes nothing. A refused edit, also one
 * of `settingsCheck`, is answered with `failed` and its `edit` reason. `icsRead` reads an iCal file for the
 * plan period and is answered with `icsRead` or `icsRefused`; without `text`, it reads the kept text again, and
 * without a kept text it is answered with `failed`. `icsAdd` adds the chosen groups of the last read as one source,
 * as an `edit` with a `sourceAdd` does. `otherPlanRead` reads another plan's file as leave from another plan and is
 * answered with `otherPlanRead` or `otherPlanRefused`; `otherPlanAdd` adds the kept read as a new source, and
 * `otherPlanReplace` puts it into the source `source`, each as an `edit` does.
 */
export type ChangeRequest =
  | { readonly id: number; readonly type: "apply" | "preview"; readonly changes: readonly LeaveChange[] }
  | { readonly id: number; readonly type: "edit"; readonly edit: PlanEdit; readonly names: { readonly de: string; readonly en: string } }
  | { readonly id: number; readonly type: "settingsCheck"; readonly edit: SettingsEdit }
  | ({ readonly id: number; readonly type: "icsRead" } & IcsReadOptions)
  | {
      readonly id: number;
      readonly type: "icsAdd";
      readonly choices: readonly IcsChoice[];
      readonly setup: IcsAddSetup;
      readonly names: { readonly de: string; readonly en: string };
    }
  | { readonly id: number; readonly type: "otherPlanRead"; readonly text: string }
  | { readonly id: number; readonly type: "otherPlanAdd"; readonly setup: OtherPlanSetup; readonly names: { readonly de: string; readonly en: string } }
  | { readonly id: number; readonly type: "otherPlanReplace"; readonly source: string; readonly names: { readonly de: string; readonly en: string } }
  | { readonly id: number; readonly type: "undo" | "redo" }
  | { readonly id: number; readonly type: "save"; readonly mode: SaveMode }
  | { readonly id: number; readonly type: "saved"; readonly token: number };

/**
 * Why next year's file has no source of the plan on screen although it was asked for: the file has the most
 * sources a file may have (`sources`), the source's days would take the sources over the limit of source days in
 * the new period (`sourceDays`), the source would take the file over the size limit (`tooLarge`), or the import
 * of the plan refused it (`refused`).
 */
export type NextLeftOut = "sources" | "sourceDays" | "tooLarge" | "refused";

/** Next year's file as text, for the page to open in a fresh worker; `left` when the source asked for is left out. */
export interface NextFile {
  readonly text: string;
  readonly left?: NextLeftOut;
}

/**
 * The requests that `respond` answers with one response: the change requests, `fingerprint` with `fingerprint`,
 * `snapshot` with `snapshot`, `setupData` with `setupData`, `create`, which builds an Empty plan and opens it, and
 * `plan`, which opens a plan from the rule set read before, each with `opened` or `failed`, and `next` with
 * `nextFile` or `failed`. `next` leaves the open plan as it is; with `include`, next year's file gets the plan as it
 * is on screen as a source.
 */
export type DirectRequest =
  | ChangeRequest
  | { readonly id: number; readonly type: "fingerprint" }
  | { readonly id: number; readonly type: "snapshot" }
  | { readonly id: number; readonly type: "setupData" }
  | { readonly id: number; readonly type: "create"; readonly setup: NewSetup }
  | { readonly id: number; readonly type: "plan"; readonly setup: PersonalSetup }
  | { readonly id: number; readonly type: "next"; readonly setup: NextSetup; readonly include: boolean };

/**
 * An open is answered with progress messages and then `opened`, `refused` or `failed`. An open with `unsaved`
 * counts as changed until its first save. A skip carries the id of the open it skips and gets no answer of its own.
 */
export type Request =
  | DirectRequest
  | { readonly id: number; readonly type: "open"; readonly text: string; readonly example: boolean; readonly unsaved: boolean }
  | { readonly id: number; readonly type: "skip" };

export type Response =
  /** `step` only in the answers to `undo` and `redo`: the label of the step they moved over. */
  | { readonly id: number; readonly type: "state"; readonly state: PlanState; readonly step?: StepLabel }
  | { readonly id: number; readonly type: "hint"; readonly hint: Hint }
  | { readonly id: number; readonly type: "written"; readonly written: Written }
  | { readonly id: number; readonly type: "fingerprint"; readonly plan: PlanIdentity }
  | { readonly id: number; readonly type: "snapshot"; readonly snapshot: Snapshot }
  | { readonly id: number; readonly type: "setupData"; readonly data: SetupData }
  | ({ readonly id: number; readonly type: "settingsCheck" } & SettingsCheck)
  | {
      readonly id: number;
      readonly type: "icsRead";
      readonly calendarName?: string;
      readonly groups: readonly IcsGroupView[];
      readonly skipped: readonly IcsSkip[];
    }
  | { readonly id: number; readonly type: "icsRefused"; readonly refusal: IcsRefusal }
  | {
      readonly id: number;
      readonly type: "otherPlanRead";
      readonly plan: OtherPlanRef;
      readonly period: PlanPeriod;
      readonly notices: readonly ImportNotice[];
      readonly days: number;
      readonly existing?: { readonly id: string; readonly name: Text };
    }
  | { readonly id: number; readonly type: "otherPlanRefused"; readonly refusal: OtherPlanRefusal }
  | ({ readonly id: number; readonly type: "nextFile" } & NextFile)
  | { readonly id: number; readonly type: "progress"; readonly done: number; readonly total: number }
  | { readonly id: number; readonly type: "opened"; readonly opened: OpenedFile }
  | { readonly id: number; readonly type: "refused"; readonly refusal: OpenRefusal }
  /**
   * `reason` when the worker refused to build a file: `create`, `plan` and `next` (`BuildFailure`); `edit` when it
   * refused an edit of `edit`, `settingsCheck`, `icsAdd`, `otherPlanAdd` or `otherPlanReplace` (`EditFailure`).
   */
  | { readonly id: number; readonly type: "failed"; readonly message: string; readonly reason?: BuildFailure; readonly edit?: EditFailure };
