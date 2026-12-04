// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The messages between the page and the engine worker (docs/dev/en/reference/architecture.md, "Worker"). Every
// message is a plain object: the model stays in the worker, the page receives only what it shows.
import type { Part, PlanPeriod, WorkWeekEntry, YearMonth } from "../../engine/counting/types.ts";
import type { PlanResult } from "../../engine/counting/plan.ts";
import type { Stretch } from "../../engine/counting/stretches.ts";
import type { DayNumber, Weekday } from "../../engine/days.ts";
import type { CheckCode } from "../../engine/file/check.ts";
import type { HolidayEvent, IcsEventOptions, LeaveEvent } from "../../engine/export/ics-events.ts";
import type { OverviewLines, OverviewPlan } from "../../engine/export/overview.ts";
import type { SourceEvent, SourceType } from "../../engine/export/source-events.ts";
import type { EditFailure, PlanEdit } from "../../engine/file/edit.ts";
import type { IcsExtent, IcsGroup, IcsHalves, IcsRefusal, IcsSkip, IcsTimes } from "../../engine/file/ics.ts";
import type { IcsChoice, IcsSourceSetup } from "../../engine/file/ics-source.ts";
import type { ImportNotice, OtherPlanRefusal } from "../../engine/file/other-plan.ts";
import type { RefusalCode, ReportData, ReportEntry, ReportSubject } from "../../engine/file/report.ts";
import type { Relation, RowKey, RowKind } from "../../engine/file/rule-set-diff.ts";
import type { RuleSetChoice } from "../../engine/file/write.ts";
import type { BuildFailure, NewSetup, NextSetup, PersonalSetup } from "../../engine/file/new.ts";
import type { Severity } from "../../engine/file/severity.ts";
import type { Color, FileSource, OtherPlanRef, TemplateImage, Text } from "../../engine/file/types.ts";
import type { Units } from "../../engine/weight.ts";
import type { IcsPlan, PlacedEvent } from "../../export/ics/write.ts";
import type { SheetKind } from "../../export/typst/header.ts";

/** One day of the plan's own leave to set; `take: 0` removes it. `part` says where leave below a full day lies. */
export type LeaveChange = { readonly day: DayNumber; readonly take: Units; readonly part?: Part };

export interface SourceMeta {
  readonly id: string;
  readonly name: Text;
  readonly type: FileSource["type"];
  readonly color: Color;
  readonly visible: boolean;
}

/**
 * What the page sees of one of the plan's own Typst templates: `sheet` from the header on its second line, undefined
 * without one, when its first line isn't exactly the library's import, as the writers require (`templateHead`), or
 * when the header's `api` isn't the template's `api`;
 * `imageKeys`, its images' keys (`imageKey`); `imageBytes`, their decoded bytes together; `typBytes`, its text's
 * bytes in UTF-8; `calls`, the calls that read files outside the library (`templateCalls`).
 */
export interface TemplateMeta {
  readonly id: string;
  readonly name: Text;
  readonly api: number;
  readonly typst: string;
  readonly sheet: SheetKind | undefined;
  readonly imageKeys: readonly string[];
  readonly imageBytes: number;
  readonly typBytes: number;
  readonly calls: readonly string[];
}

/** A template's text and images, which the page asks for only to download it (the request `template`). */
export interface TemplateText {
  readonly typ: string;
  readonly images: readonly TemplateImage[];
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
 * sources or templates, and `example` turns `false` once the example is saved as its own file. `kind` says what
 * the document on screen is: a plan, or a rule set held as a plan without leave over its `previewYear`, which
 * then gives `period` (1 January to 31 December) and an `allowance` of 0.
 */
export interface PlanMeta {
  readonly kind: "plan" | "ruleSet";
  /** For a rule set only: the calendar year the screen shows it in; never written, never an undo step. */
  readonly previewYear?: number;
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
  /** The plan's own templates, in the plan's order. */
  readonly templates: readonly TemplateMeta[];
  readonly example: boolean;
}

export interface PlanState {
  readonly meta: PlanMeta;
  readonly result: PlanResult;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /**
   * The plan differs from the file as opened or last saved: its leave, contract, sources, templates, period,
   * allowance, notes or required work changed by hand.
   * Also true from the open until the first save for a file whose report has an Error, because the open plan
   * lacks what was dropped, and for a plan that was never saved: one built by `create`, or opened as "never".
   */
  readonly changed: boolean;
  /** The revision of the file as opened or last saved. */
  readonly revision: number;
  /** The dates of the plan's notes and of its required work changed by hand, each ascending; empty for a rule set. */
  readonly byHand: { readonly notes: readonly DayNumber[]; readonly overrides: readonly DayNumber[] };
}

/**
 * A day's note and required work changed by hand, for the day detail: `note`, the note's full text; `override`,
 * the required work set by hand and where its free time lies; `computed`, the required work and free part the rules
 * give that day without the override.
 */
export type DayByHand = {
  readonly note?: string;
  readonly override?: { readonly required: Units; readonly part: Part };
  readonly computed: { readonly required: Units; readonly free: Part };
};

/**
 * One row of the list of notes and days changed by hand: a note with the first line of its trimmed text, at most 100
 * code points (`cut` when more of the trimmed text follows), an override with the required work the rules give without it (`computed`, only in
 * the period), or a date a time-off need's source takes out (`exception`, from `except` of its match entries).
 */
export type ByHandRow =
  | { readonly kind: "note"; readonly day: DayNumber; readonly inPeriod: boolean; readonly text: string; readonly cut: boolean }
  | {
      readonly kind: "override";
      readonly day: DayNumber;
      readonly inPeriod: boolean;
      readonly required: Units;
      readonly part: Part;
      readonly computed?: Units;
    }
  | { readonly kind: "exception"; readonly day: DayNumber; readonly inPeriod: boolean; readonly sourceId: string; readonly name: Text };

/**
 * The list of notes and days changed by hand: all notes and overrides, and the exceptions, at most
 * `BY_HAND_EXCEPTIONS` rows, those inside the plan period first and then those outside it, each in date order;
 * `moreExceptions`, how many more there are, inside and outside the period.
 */
export interface ByHandList {
  readonly rows: readonly ByHandRow[];
  readonly moreExceptions: number;
}

/** At most this many exception rows in the list of notes and days changed by hand. */
export const BY_HAND_EXCEPTIONS = 2000;

/**
 * What one step of the undo history did, for undo and redo to name: the opened file, a leave change, a settings
 * edit (`ruleSetSettings` for the rule set on screen), an edit of one source or template, an update from a rule set,
 * a day's note or required work set or removed (`removed`), or a day taken out of time-off needs or put back. `name`
 * is the source's, template's or rule set's name as the page sent it, in German and English (`{ de, en }`); the
 * names of an exception's step are the time-off needs' names as the plan holds them, each once, in the edit's order.
 */
export type StepLabel =
  | { readonly kind: "opened" }
  | { readonly kind: "leave" }
  | { readonly kind: "settings" | "ruleSetSettings" }
  | { readonly kind: "sourceAdd" | "sourceRemove" | "sourceRename" | "sourceColor" | "sourceVisible" | "sourceReplace"; readonly name: Text }
  | { readonly kind: "sourceMove" }
  | { readonly kind: "templateAdd" | "templateReplace" | "templateRemove" | "templateImages"; readonly name: Text }
  | { readonly kind: "ruleSetUpdate"; readonly name: Text }
  | { readonly kind: "note" | "override"; readonly day: DayNumber; readonly removed: boolean }
  | { readonly kind: "needException"; readonly day: DayNumber; readonly names: readonly Text[] }
  | { readonly kind: "needExceptionRemove"; readonly day: DayNumber; readonly name: Text };

/** An edit of the plan's templates. */
export type TemplateEdit = Extract<PlanEdit, { kind: `template${string}` }>;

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

/**
 * The events of the calendar file of the plan on screen, all of one moment: `plan` has the id and the revision of the
 * file as opened or last saved and the current step's period, `placed` the events with their times and keys, `zone`
 * the time zone they were placed in, and `leftOut` the number of own leave entries that are in none. `unsaved`: the
 * plan was never saved or is the example, so its id changes at the first save.
 */
export interface IcsExport {
  readonly plan: IcsPlan;
  readonly placed: readonly PlacedEvent<LeaveEvent | HolidayEvent>[];
  readonly zone: string;
  readonly leftOut: number;
  readonly unsaved: boolean;
}

/**
 * The leave overview of the plan on screen, all of one moment: its `rows` and `totals`, and the `lines` and `sum`
 * printed for the ticked rows.
 */
export type PrintOverview = OverviewPlan & OverviewLines;

/**
 * The events of the calendar file of one calendar source of the plan on screen, all of one moment: `source` is the
 * source's id, type and name, `planId` the id of the file as opened or last saved, `placed` the events with their
 * times and keys, `zone` the time zone they were placed in, `leftOut` the number of the source's entries without an
 * event in the chosen months when there are any, and `unsaved` as in `IcsExport`. The page names the events.
 */
export interface IcsSourceExport {
  readonly source: { readonly id: string; readonly type: SourceType; readonly name: Text };
  readonly planId: string;
  readonly placed: readonly PlacedEvent<SourceEvent>[];
  readonly zone: string;
  readonly leftOut?: number;
  readonly unsaved: boolean;
}

/**
 * Why a source's calendar file isn't given: the plan on screen has no source of that id, it is leave from another
 * plan, the chosen months' first comes after their last, or the months hold more events than the iCal import reads.
 */
export type SourceExportRefusal = "unknownSource" | "otherPlan" | "monthsOrder" | "tooManyEvents";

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
 * length or over more than one day has none. `repeats`: the group has a simple or an expanded repeat. `exported`: the
 * share and part a source's file wrote on all of the group's events, as the group has it.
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
  readonly exported?: IcsGroup["exported"];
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

/** What an iCal read gives the page: the groups and the skips, `own` for a calendar file of restlos, or the refusal. */
export type IcsReadOutcome =
  | {
      readonly ok: true;
      readonly calendarName?: string;
      readonly own?: true;
      readonly groups: readonly IcsGroupView[];
      readonly skipped: readonly IcsSkip[];
    }
  | { readonly ok: false; readonly refusal: IcsRefusal };

/** The source an `icsAdd` builds, without its id: the worker derives the id from the name. */
export type IcsAddSetup = Omit<IcsSourceSetup, "id">;

/**
 * What a read of another plan's file gives the page: the plan's reference, its period, the import's notices,
 * `days`, the days of the period of the plan on screen that hold a span the plan charged, `existing`, the
 * plan's source of leave from that plan if it has one, and for a calendar file of restlos `changed`, the events
 * with spans that a calendar changed and that aren't taken, when there are any; or the refusal.
 */
export type OtherPlanReadOutcome =
  | {
      readonly ok: true;
      readonly plan: OtherPlanRef;
      readonly period: PlanPeriod;
      readonly notices: readonly ImportNotice[];
      readonly days: number;
      readonly existing?: { readonly id: string; readonly name: Text };
      readonly changed?: number;
    }
  | { readonly ok: false; readonly refusal: OtherPlanRefusal };

/** The group of a row of the update from a rule set: the contract's fields, or one of the lists. */
export type RuleSetGroup = "contract" | "rules" | "sources" | "templates";

/**
 * The value of a contract field as the update dialog shows it: the name or the description, the smallest leave
 * unit, all week entries, the state and the local rules, or only that the colour scheme differs.
 */
export type FieldValue =
  | { readonly field: "name" | "description"; readonly value: Text | undefined }
  | { readonly field: "minUnit"; readonly value: Units }
  | { readonly field: "week"; readonly value: readonly WorkWeekEntry[] }
  | { readonly field: "place"; readonly state: string | undefined; readonly options: Readonly<Record<string, boolean>> | undefined }
  | { readonly field: "theme" };

/**
 * One row of the difference between the plan on screen and a rule set (`ruleSetDiff` in
 * src/engine/file/rule-set-diff.ts). `kind` is "field" for a contract row; `checked`, whether the row starts chosen.
 * `name`: a source's or template's name, the plan's for `differs` and `gone` and the rule set's for `missing`; a
 * rule's label from the same side, undefined for a rule without one and for a contract row. `id`: the part's id,
 * undefined for a contract row. `inRuleSet` and `inPlan`: the field's two values, only on a contract row.
 */
export interface RuleSetRowView {
  readonly key: RowKey;
  readonly group: RuleSetGroup;
  readonly kind: RowKind | "field";
  readonly own: boolean;
  readonly checked: boolean;
  readonly name: Text | undefined;
  readonly id: string | undefined;
  readonly aspects: readonly string[];
  readonly inRuleSet?: FieldValue;
  readonly inPlan?: FieldValue;
}

/** A rule set by its id, its contract's name and its revision. */
export interface RuleSetRef {
  readonly id: string;
  readonly name: Text | undefined;
  readonly revision: number;
}

/**
 * What a read rule set would change in the plan on screen: `ruleSet`, the rule set read; `planRuleSet`, the plan's
 * `ruleSet`; `relation` and `recordable` as the difference has them; `rows` in the difference's order, the
 * contract rows, then the rules, the sources and the templates; `unchanged`, the parts and fields that match.
 */
export interface RuleSetView {
  readonly ruleSet: RuleSetRef;
  readonly planRuleSet: RuleSetRef | undefined;
  readonly relation: Relation;
  readonly recordable: boolean;
  readonly rows: readonly RuleSetRowView[];
  readonly unchanged: number;
}

/**
 * What an update with the chosen rows would do to the plan on screen, without making it: `before` and `after`, the
 * days left (`totals.remaining`) before and after it; `freeDays` as `SettingsCheck` has it, counted always;
 * `offUnit` and `offUnitCount` as `SettingsCheck` has them, counted only when the update changes the smallest leave
 * unit.
 */
export interface RuleSetCheck {
  readonly before: Units;
  readonly after: Units;
  readonly freeDays: number;
  readonly offUnit: readonly DayNumber[];
  readonly offUnitCount: number;
}

/**
 * Why a file read for an update isn't taken: it is a plan file (`notRuleSet`), its report has Errors (`errors`, with
 * those entries), or the reader refused it, as the open dialog has the refusal.
 */
export type RuleSetRefusal = { readonly code: "notRuleSet" } | { readonly code: "errors"; readonly report: readonly ReportEntry[] } | OpenRefusal;

/**
 * What a rule set read for an update gives: the view with the check of the rows that start chosen or, when the
 * update with them is refused, its reason (`refused`); or the refusal of the file.
 */
export type RuleSetReadOutcome =
  | { readonly ok: true; readonly view: RuleSetView; readonly check: RuleSetCheck }
  | { readonly ok: true; readonly view: RuleSetView; readonly refused: EditFailure }
  | { readonly ok: false; readonly refusal: RuleSetRefusal };

/** The source an `otherPlanAdd` builds from the kept read of another plan, without its id. */
export interface OtherPlanSetup {
  readonly name: string;
  readonly color: Color;
}

/**
 * The requests about the open plan; `respond` in session.ts answers each with one response: `apply`, `edit`,
 * `undo`, `redo` and `saved` with `state`, `preview` with `hint`, `save` with `written`. `undo` and `redo` answer
 * with the label of the step they moved over, `edit` with the label of the step it makes. `edit` changes the plan's terms, sources or templates as one undo
 * step; `names` is the name of the source or template it edits, in German and English, for the step's label. `settingsCheck` is
 * answered with `settingsCheck`, what the settings edit would do, and changes nothing. A refused edit, also one
 * of `settingsCheck`, is answered with `failed` and its `edit` reason. `icsRead` reads an iCal file for the
 * plan period and is answered with `icsRead` or `icsRefused`; without `text`, it reads the kept text again, and
 * without a kept text it is answered with `failed`. `icsAdd` adds the chosen groups of the last read as one source,
 * as an `edit` with a `sourceAdd` does. `otherPlanRead` reads another plan's file as leave from another plan, or a
 * calendar file of restlos with `unnamed` as the plan's name when the calendar has none, and is answered with
 * `otherPlanRead` or `otherPlanRefused`; `otherPlanAdd` adds the kept read as a new source, and
 * `otherPlanReplace` puts it into the source `source`, each as an `edit` does. `ruleSetRead` reads a rule set for an
 * update of the plan and keeps it, answered with `ruleSetRead`, its view and the check of the rows that start
 * chosen or, when `applyEdit` refuses their update, its reason as `refused`; or with `ruleSetRefused`, and a
 * refused read keeps none. `ruleSetCheck` is answered with `ruleSetCheck`, what
 * an update with the chosen rows of the kept rule set would do, and changes nothing. `ruleSetUpdate` applies them as
 * one undo step, labelled with the rule set's name, else its id. Both are answered with `failed` without a kept
 * rule set, and a refused update with its `edit` reason. `previewYear` shows a rule set on screen in another calendar
 * year: answered with `state`, without an undo step and without changing `changed`; a year whose source days exceed
 * the limit keeps the old year and is answered with `failed` and the `edit` reason `sourceDays`, a year out of range
 * with `range`, a plan with `failed`. For a rule set on screen, `apply`, the other-plan requests and the
 * update from a rule set are answered with `failed`, and `edit` refuses `range`, `allowance`, personal sources and
 * `sourceReplace`; for a plan, a `settings` edit with `state: null` is refused with `state`.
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
  | { readonly id: number; readonly type: "otherPlanRead"; readonly text: string; readonly unnamed: string }
  | { readonly id: number; readonly type: "otherPlanAdd"; readonly setup: OtherPlanSetup; readonly names: { readonly de: string; readonly en: string } }
  | { readonly id: number; readonly type: "otherPlanReplace"; readonly source: string; readonly names: { readonly de: string; readonly en: string } }
  | { readonly id: number; readonly type: "ruleSetRead"; readonly text: string }
  | { readonly id: number; readonly type: "ruleSetCheck"; readonly chosen: readonly RowKey[] }
  | { readonly id: number; readonly type: "ruleSetUpdate"; readonly chosen: readonly RowKey[] }
  | { readonly id: number; readonly type: "undo" | "redo" }
  | { readonly id: number; readonly type: "save"; readonly mode: SaveMode }
  | { readonly id: number; readonly type: "saved"; readonly token: number }
  | { readonly id: number; readonly type: "previewYear"; readonly year: number };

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
 * `snapshot` with `snapshot`, `icsEvents` with `icsEvents`, `sourceIcsEvents` with `sourceIcsEvents` or a `failed`
 * with its `sourceExport` refusal, `printOverview` with `printOverview`, the lines for the ticked row ids or, without
 * `ticked`, for all rows, `template` with `template`, the text and images of the template `templateId` or none for
 * an id the plan doesn't have, `setupData` with `setupData`, `create`, which builds an Empty plan and opens it, and
 * `plan`, which opens a plan from the rule set read before, and `editRuleSet`, which opens that rule set itself as the
 * document on screen in the preview year `year`, each with `opened` or `failed`, `next` with
 * `nextFile` or `failed`, and `ruleSetText` with `ruleSetText`, the plan on screen written as a new rule set with
 * `choice` and its contract's name, which changes nothing. `next` leaves the open plan as it is; with `include`, next year's file gets the plan as it
 * is on screen as a source. `dayByHand` is answered with `dayByHand`, the note and override of `day` in the period
 * and its required work without the override, a day outside the period with `failed`; `byHandList` with
 * `byHandList`, the rows of the notes, overrides and exceptions sorted by day, then note, override and exception,
 * then source order, the exceptions bounded as `ByHandList` says. For a rule set on screen, `fingerprint`, `snapshot`, `icsEvents`, `printOverview`, `next`,
 * `ruleSetText`, `dayByHand` and `byHandList` are answered with `failed`: they mean a plan.
 */
export type DirectRequest =
  | ChangeRequest
  | { readonly id: number; readonly type: "fingerprint" }
  | { readonly id: number; readonly type: "snapshot" }
  | { readonly id: number; readonly type: "icsEvents"; readonly options: IcsEventOptions; readonly halves: IcsHalves; readonly zone: string }
  | {
      readonly id: number;
      readonly type: "sourceIcsEvents";
      readonly sourceId: string;
      readonly months: PlanPeriod;
      readonly halves: IcsHalves;
      readonly zone: string;
    }
  | { readonly id: number; readonly type: "printOverview"; readonly ticked?: readonly string[] }
  | { readonly id: number; readonly type: "template"; readonly templateId: string }
  | { readonly id: number; readonly type: "setupData" }
  | { readonly id: number; readonly type: "create"; readonly setup: NewSetup }
  | { readonly id: number; readonly type: "plan"; readonly setup: PersonalSetup }
  | { readonly id: number; readonly type: "editRuleSet"; readonly year: number }
  | { readonly id: number; readonly type: "next"; readonly setup: NextSetup; readonly include: boolean }
  | { readonly id: number; readonly type: "ruleSetText"; readonly choice: RuleSetChoice }
  | { readonly id: number; readonly type: "dayByHand"; readonly day: DayNumber }
  | { readonly id: number; readonly type: "byHandList" };

/**
 * What is opened: the text of a file ("saved"), the changes of a plan that was saved ("changed"), or a plan that was
 * never saved ("never"), so a save gives it a new id.
 */
export type OpenedAs = "saved" | "changed" | "never";

/**
 * An open is answered with progress messages and then `opened`, `refused` or `failed`. A plan opened `as`
 * "changed" or "never" counts as changed until its first save. A skip carries the id of the open it skips and gets no answer of its own.
 */
export type Request =
  | DirectRequest
  | {
      readonly id: number;
      readonly type: "open";
      readonly text: string;
      readonly example: boolean;
      readonly as: OpenedAs;
    }
  | { readonly id: number; readonly type: "skip" };

export type Response =
  /** `step` only in the answers to `undo`, `redo` and `edit`: the label of the step they moved over or make. */
  | { readonly id: number; readonly type: "state"; readonly state: PlanState; readonly step?: StepLabel }
  | { readonly id: number; readonly type: "hint"; readonly hint: Hint }
  | { readonly id: number; readonly type: "written"; readonly written: Written }
  | { readonly id: number; readonly type: "fingerprint"; readonly plan: PlanIdentity }
  | { readonly id: number; readonly type: "snapshot"; readonly snapshot: Snapshot }
  | { readonly id: number; readonly type: "icsEvents"; readonly made: IcsExport }
  | { readonly id: number; readonly type: "sourceIcsEvents"; readonly made: IcsSourceExport }
  | { readonly id: number; readonly type: "printOverview"; readonly made: PrintOverview }
  | { readonly id: number; readonly type: "template"; readonly template?: TemplateText }
  | { readonly id: number; readonly type: "setupData"; readonly data: SetupData }
  | { readonly id: number; readonly type: "dayByHand"; readonly dayByHand: DayByHand }
  | { readonly id: number; readonly type: "byHandList"; readonly list: ByHandList }
  | ({ readonly id: number; readonly type: "settingsCheck" } & SettingsCheck)
  | {
      readonly id: number;
      readonly type: "icsRead";
      readonly calendarName?: string;
      readonly own?: true;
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
      readonly changed?: number;
    }
  | { readonly id: number; readonly type: "otherPlanRefused"; readonly refusal: OtherPlanRefusal }
  /** `check` for the rows that start chosen, or `refused`, why `applyEdit` refuses their update; never both. */
  | ({ readonly id: number; readonly type: "ruleSetRead"; readonly view: RuleSetView } & ({ readonly check: RuleSetCheck } | { readonly refused: EditFailure }))
  | { readonly id: number; readonly type: "ruleSetRefused"; readonly refusal: RuleSetRefusal }
  | ({ readonly id: number; readonly type: "ruleSetCheck" } & RuleSetCheck)
  | { readonly id: number; readonly type: "ruleSetText"; readonly text: string; readonly name: Text | undefined }
  | ({ readonly id: number; readonly type: "nextFile" } & NextFile)
  | { readonly id: number; readonly type: "progress"; readonly done: number; readonly total: number }
  | { readonly id: number; readonly type: "opened"; readonly opened: OpenedFile }
  | { readonly id: number; readonly type: "refused"; readonly refusal: OpenRefusal }
  /**
   * `reason` when the worker refused to build a file: `create`, `plan` and `next` (`BuildFailure`); `edit` when it
   * refused an edit of `edit`, `settingsCheck`, `icsAdd`, `otherPlanAdd`, `otherPlanReplace`, `ruleSetCheck` or
   * `ruleSetUpdate`, or a preview year of `previewYear` or `editRuleSet` (`EditFailure`), with `sourceId` beside an
   * `edit` of `except` that refused a `needException`: the first named source with an entry that already has its 400
   * exceptions; `sourceExport` when it refused a `sourceIcsEvents` (`SourceExportRefusal`).
   */
  | {
      readonly id: number;
      readonly type: "failed";
      readonly message: string;
      readonly reason?: BuildFailure;
      readonly edit?: EditFailure;
      readonly sourceId?: string;
      readonly sourceExport?: SourceExportRefusal;
    };
