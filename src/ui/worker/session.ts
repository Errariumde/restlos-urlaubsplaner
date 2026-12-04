// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The open plan inside the engine worker: the file, its history of plan files with undo and redo, and the computed result;
// also opening a file in steps: reading, the check, and the list of the report and the hints; and saving it in
// two steps: writing the text, then committing once the page has written it; building a new plan from the setup,
// with the holiday data the setup shows, or from the rule set read before; writing next year's file; reading an iCal
// file and adding its chosen groups as a calendar source; reading another plan's file and adding or replacing it as
// leave from another plan; the events of the plan's calendar file; and the plan's own templates.
// Pure: the message loop lives in serve.ts, the worker wiring (`self`) in engine-worker.ts.
import { countries } from "../../data/holidays/index.ts";
import { computePlan, periodBounds } from "../../engine/counting/plan.ts";
import type { DayResult, PlanResult, Problem } from "../../engine/counting/plan.ts";
import type { LeaveDay, PlanInput, PlanPeriod } from "../../engine/counting/types.ts";
import { daysInMonth, WEEKDAYS, type DayNumber, type Weekday } from "../../engine/days.ts";
import { checkCount, checkSteps, type CheckEntry } from "../../engine/file/check.ts";
import { applyEdit, EditError, type PlanEdit } from "../../engine/file/edit.ts";
import { icsEvents, type IcsEventOptions } from "../../engine/export/ics-events.ts";
import { overviewLines, overviewRows } from "../../engine/export/overview.ts";
import { readBackEntries, sourceEvents } from "../../engine/export/source-events.ts";
import { fingerprint } from "../../engine/file/fingerprint.ts";
import { decodedBytes } from "../../engine/file/image-check.ts";
import { imageKey } from "../../engine/file/image-key.ts";
import type { IcsGroup, IcsHalves, IcsRead } from "../../engine/file/ics.ts";
import { sourceFromIcs, type IcsChoice } from "../../engine/file/ics-source.ts";
import { LIMITS, utf8Length } from "../../engine/file/limits.ts";
import { planInput } from "../../engine/file/model.ts";
import {
  BuildError,
  newPlanFile,
  nextPlanFile,
  planFromRuleSet,
  type NewSetup,
  type NextSetup,
  type PersonalSetup,
  type PreviousPlan,
} from "../../engine/file/new.ts";
import { importOtherPlan, type OtherPlanImport } from "../../engine/file/other-plan.ts";
import { readFile } from "../../engine/file/read.ts";
import { fitsMinUnit } from "../../engine/file/read-plan.ts";
import { prepareSave, writeContract, writeFile, writeRangeMonths, writeSource, writeTemplate } from "../../engine/file/write.ts";
import type { ReportEntry, ReportSubject } from "../../engine/file/report.ts";
import { SEVERITY, type Severity } from "../../engine/file/severity.ts";
import type { AnyFile, FileSource, OtherPlanRef, PlanFile, RuleSetFile, Template, Text } from "../../engine/file/types.ts";
import type { CountryData } from "../../engine/holidays/types.ts";
import { UNITS_PER_DAY, parseWeight, type Units } from "../../engine/weight.ts";
import { placeEvents, placeSourceEvents } from "../../export/ics/place.ts";
import { readOwnIcs, startsAsCalendar, type OwnIcsImport } from "../../import/ical/own.ts";
import { readIcs } from "../../import/ical/read.ts";
import { templateCalls, templateHead } from "../print/typst/load.ts";
import {
  MAX_LISTED,
  MAX_OFF_UNIT,
  type CheckHint,
  type CountryMeta,
  type DirectRequest,
  type Hint,
  type IcsAddSetup,
  type IcsExport,
  type IcsGroupView,
  type IcsSourceExport,
  type IcsReadOptions,
  type IcsReadOutcome,
  type LeaveChange,
  type ListedEntry,
  type NextFile,
  type NextLeftOut,
  type OpenedAs,
  type OpenedFile,
  type OpenList,
  type OpenOutcome,
  type OpenRefusal,
  type OtherPlanReadOutcome,
  type OtherPlanSetup,
  type PlanIdentity,
  type PlanMeta,
  type PlanState,
  type PrintOverview,
  type Response,
  type RuleSetMeta,
  type SaveMode,
  type SettingsCheck,
  type SourceExportRefusal,
  type SettingsEdit,
  type SetupData,
  type Snapshot,
  type StepLabel,
  type TemplateMeta,
  type TemplateText,
  type Written,
} from "./protocol.ts";

/**
 * The worker's `crypto`; Node has the same. The worker code is type-checked without the DOM types, so it names
 * only what it needs.
 */
const { crypto } = globalThis as unknown as { readonly crypto: { randomUUID(): string } };

/** The problems of leave on days or time off, which a settings check counts. */
const FREE_PROBLEMS: ReadonlySet<Problem["code"]> = new Set(["leaveWithoutRequiredWork", "leaveOnFreeTime"]);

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

/** Whether two parts are the same: the same object, or the same written form. */
function samePart<T>(a: T, b: T, write: (part: T) => unknown): boolean {
  return a === b || JSON.stringify(write(a)) === JSON.stringify(write(b));
}

function sameSources(a: readonly FileSource[], b: readonly FileSource[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((source, i) => samePart(source, b[i] as FileSource, (s) => writeSource(s, true)));
}

function sameTemplates(a: readonly Template[], b: readonly Template[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((template, i) => samePart(template, b[i] as Template, (t) => writeTemplate(t, true)));
}

/** Whether the terms, the sources and the templates of two plan files mean the same; the leave is compared apart. */
function sameTerms(a: PlanFile, b: PlanFile): boolean {
  return (
    a.plan.allowance === b.plan.allowance &&
    samePart(a.plan.range, b.plan.range, writeRangeMonths) &&
    samePart(a.contract, b.contract, (c) => writeContract(c, true)) &&
    sameSources(a.sources, b.sources) &&
    sameTemplates(a.templates, b.templates)
  );
}

/** Whether the counting input and the meta of `a` serve `b`: the parts `planInput` and `metaOf` read are the same objects. */
function sameInputParts(a: PlanFile, b: PlanFile): boolean {
  return a.contract === b.contract && a.sources === b.sources && a.templates === b.templates && a.plan.range === b.plan.range && a.plan.allowance === b.plan.allowance;
}

/** The edits that change neither the counting input nor the result, only the meta. */
const LOOKS_ONLY: ReadonlySet<StepLabel["kind"]> = new Set(["sourceColor", "sourceVisible", "templateAdd", "templateReplace", "templateRemove", "templateImages"]);

/** The edits whose consecutive steps on the same source merge into one. */
const MERGING: ReadonlySet<StepLabel["kind"]> = new Set(["sourceRename", "sourceColor"]);

/** The label of an edit's step. */
function labelOf(edit: PlanEdit, name: Text): StepLabel {
  switch (edit.kind) {
    case "settings":
    case "sourceMove":
      return { kind: edit.kind };
    default:
      return { kind: edit.kind, name };
  }
}

/** The source an edit changes, if it changes one. */
function sourceOf(edit: PlanEdit): string | undefined {
  switch (edit.kind) {
    case "settings":
    case "templateAdd":
    case "templateReplace":
    case "templateRemove":
    case "templateImages":
      return undefined;
    case "sourceAdd":
      return edit.source.id;
    default:
      return edit.id;
  }
}

/** The meta of each template the session has seen; a template is never changed, only replaced. */
const TEMPLATE_METAS = new WeakMap<Template, TemplateMeta>();

/**
 * What the page sees of `template`. Its `sheet` is undefined, too, when the header names another `api` than the
 * template's field: the writers check the header's against the data's, so the page never offers what they refuse.
 */
function templateMeta(template: Template): TemplateMeta {
  const known = TEMPLATE_METAS.get(template);
  if (known !== undefined) return known;
  const { id, name, api, typst, typ, images = [] } = template;
  const head = templateHead(typ);
  const meta: TemplateMeta = {
    id,
    name,
    api,
    typst,
    sheet: head?.api === api ? head.sheet : undefined,
    imageKeys: images.map((image) => imageKey(image.name)),
    imageBytes: images.reduce((total, image) => total + decodedBytes(image.data), 0),
    typBytes: utf8Length(typ),
    calls: templateCalls(typ),
  };
  TEMPLATE_METAS.set(template, meta);
  return meta;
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
    terms: { country: region.country, state: region.state, options: region.options ?? {}, week: file.contract.week },
    sources: file.sources.map(({ id, name, type, color, visible }) => ({ id, name, type, color, visible })),
    rules: file.contract.rules.map(({ id, label }) => ({ id, label })),
    templates: file.templates.map(templateMeta),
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

/**
 * The text of a file the worker built, written once. Throws a BuildError with `reason: "tooLarge"` when the text
 * is larger than the reader takes (`LIMITS.fileBytes`), so the worker never hands out a file it would refuse to
 * open.
 */
export function writtenWithinLimit(file: AnyFile): string {
  const text = writeFile(file);
  if (utf8Length(text) > LIMITS.fileBytes) throw new BuildError("tooLarge", "The new file is larger than a file may be");
  return text;
}

/** What the setup of a plan from the rule set presets from it. */
function ruleSetMeta(file: RuleSetFile): RuleSetMeta {
  const { name, region, week, minUnit } = file.contract;
  return {
    ...(name === undefined ? {} : { name }),
    country: region.country,
    ...(region.state === undefined ? {} : { state: region.state }),
    ...(region.options === undefined ? {} : { options: region.options }),
    week,
    minUnit,
  };
}

/** A country of the holiday data as the setup shows it: plain objects, the work week in units. */
function countryMeta(country: CountryData): CountryMeta {
  const source = (key: string): { readonly title: string; readonly url: string } => {
    const found = Object.hasOwn(country.sources, key) ? country.sources[key] : undefined;
    if (!found) throw new RangeError(`Unknown source ${key}`);
    return { title: found.title, url: found.url };
  };
  return {
    id: country.country,
    nameKey: country.nameKey,
    workWeek: Object.fromEntries(WEEKDAYS.map((day) => [day, parseWeight(country.workWeek[day])])) as Record<Weekday, Units>,
    regions: country.regions.map(({ id, nameKey }) => ({ id, nameKey })),
    localRules: country.localRules.map((rule) => ({
      id: rule.id,
      regions: [...rule.regions],
      nameKey: rule.nameKey,
      explanationKey: rule.explanationKey,
      sources: rule.sources.map(source),
    })),
  };
}

/**
 * The page's view of a group. `offHalf` holds the times of the first timed event that suggests nothing: the
 * earliest such span (the spans are sorted by `from`), else the first such repeat in the order of the read.
 * `times` holds those of the first timed event with times, chosen the same way whatever it suggests: an event of
 * no length or over more than one day has none.
 */
function groupView(group: IcsGroup): IcsGroupView {
  const { name, count, first, last, timed, expanded, suggested, exported } = group;
  let offHalf = group.spans.find((span) => span.times !== undefined && span.suggested === undefined)?.times;
  offHalf ??= group.repeats.find((repeat) => repeat.times !== undefined && repeat.suggested === undefined)?.times;
  const times = group.spans.find((span) => span.times !== undefined)?.times ?? group.repeats.find((repeat) => repeat.times !== undefined)?.times;
  return {
    name,
    count,
    first,
    last,
    timed,
    expanded,
    ...(suggested === undefined ? {} : { suggested }),
    ...(offHalf === undefined ? {} : { offHalf: { from: offHalf.from, to: offHalf.to } }),
    ...(times === undefined ? {} : { times: { from: times.from, to: times.to } }),
    repeats: expanded || group.repeats.length > 0,
    ...(exported === undefined ? {} : { exported: { take: exported.take, ...(exported.part === undefined ? {} : { part: exported.part }) } }),
  };
}

const EXPORT_REFUSALS: Record<SourceExportRefusal, string> = {
  unknownSource: "The plan has no such source",
  otherPlan: "Leave from another plan has no calendar file of its own",
  monthsOrder: "The first month comes after the last",
  tooManyEvents: "The file would give the source more entries than it may hold",
};

/** A `sourceIcsEvents` the worker refuses: `refusal` says why the source has no calendar file. */
export class SourceExportError extends Error {
  readonly refusal: SourceExportRefusal;

  constructor(refusal: SourceExportRefusal) {
    super(EXPORT_REFUSALS[refusal]);
    this.name = "SourceExportError";
    this.refusal = refusal;
  }
}

/**
 * The most entries the read-back of a source's file may give: the iCal import reads at most `LIMITS.icsEvents`
 * events, and a source holds at most `LIMITS.entriesPerSource` entries.
 */
const SOURCE_EXPORT_ENTRIES = Math.min(LIMITS.icsEvents, LIMITS.entriesPerSource);

/** The id an iCal source gets before `applyEdit` makes it free when it is taken. */
const ICS_FALLBACK_ID = "calendar";

/**
 * The id base of an iCal source from its name: lower case, each run of characters other than letters and digits
 * a hyphen, without hyphens at the ends, at most `LIMITS.shortText` code points; `calendar` when nothing is left.
 */
function icsSourceId(name: string): string {
  const slug = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  const cut = Array.from(slug).slice(0, LIMITS.shortText).join("").replace(/-$/, "");
  return cut === "" ? ICS_FALLBACK_ID : cut;
}

/** The text and the result of the last successful iCal read, kept for a read with other options and for `icsAdd`. */
interface KeptIcs {
  readonly text: string;
  readonly read: Extract<IcsRead, { ok: true }>;
}

/** A source of leave from another plan. */
type OtherPlanSource = Extract<FileSource, { type: "otherPlan" }>;

/** The last successful read of another plan, kept for `otherPlanAdd` and `otherPlanReplace`. */
type KeptOtherPlan = Pick<Extract<OtherPlanImport, { ok: true }>, "plan" | "entries">;

/** The number of distinct days of the sorted entries from `from` to `to`. */
function daysWithin(entries: KeptOtherPlan["entries"], from: DayNumber, to: DayNumber): number {
  let days = 0;
  let last: DayNumber | undefined;
  for (const { date } of entries) {
    if (date < from || date > to || date === last) continue;
    days++;
    last = date;
  }
  return days;
}

/** A file that was read and waits for its check. */
interface Reading {
  readonly file: AnyFile;
  readonly report: readonly ReportEntry[];
  readonly example: boolean;
  readonly as: OpenedAs;
  readonly total: number;
  readonly steps: Generator<readonly CheckEntry[], void, undefined>;
  readonly subjects: Generator<ReportSubject | undefined, void, undefined>;
  readonly hints: CheckHint[];
  done: number;
}

/** One step of the undo history: the whole plan file after it, and what it did. */
interface Step {
  readonly file: PlanFile;
  readonly label: StepLabel;
  /** The source the step edited, for merging. */
  readonly source?: string;
}

/** The model computed for one plan file: the counting input, the meta and the result. */
interface Model {
  /** The file `input` and `meta` were built from; a step sharing its parts reuses them. */
  readonly file: PlanFile;
  readonly input: PlanInput;
  readonly meta: PlanMeta;
  readonly result: PlanResult;
}

interface Opened {
  /**
   * The file as opened or last saved: the baseline of `changed`, and the id and revision a save writes. The
   * history's files keep the id and revision they were opened with.
   */
  file: PlanFile;
  /** The fingerprint of `file`, once it was asked for or a save gave it. */
  fingerprint: string | undefined;
  /** The file the counting input and the meta were built from. */
  built: PlanFile;
  input: PlanInput;
  meta: PlanMeta;
  /**
   * Changed until the first save, whatever the leave: the read report has an Error, so the open plan lacks what
   * was dropped; or the plan was never saved, because `create` built it or it was opened as changed or as never saved.
   */
  unsaved: boolean;
  /** No file of the plan exists, so a save gives it a new id; until the first save. */
  neverSaved: boolean;
  /** The newest file written and not yet committed; an older token commits nothing. */
  saving: { readonly token: number; readonly file: PlanFile; readonly fingerprint: string; readonly copy: boolean } | undefined;
  /** Plan files from the oldest kept to the newest; `at` is the current one. */
  readonly history: Step[];
  at: number;
  /** The step the last edit made, while no undo or redo came after it: an edit may merge into it. */
  fresh: Step | undefined;
  result: PlanResult;
  /** The last comparison of the current step's terms with the baseline, reused while neither changes. */
  terms: { readonly step: PlanFile; readonly baseline: PlanFile; readonly same: boolean } | undefined;
}

export class Session {
  #open: Opened | undefined;
  #reading: Reading | undefined;
  /** The rule set the last open read, kept for one `plan`. */
  #ruleSet: RuleSetFile | undefined;
  /** The last successful iCal read; an open, a `create` and an `icsRead` with text that is refused drop it. */
  #ics: KeptIcs | undefined;
  /** The last read of another plan; an open, a `create` and an `otherPlanRead` that is refused drop it. */
  #otherPlan: KeptOtherPlan | undefined;
  #tokens = 0;

  /**
   * Reads a file from its text; a loaded file waits for its check, which takes `total` steps. Whatever was
   * open before is gone, and a refusal keeps nothing.
   *
   * One open per worker: the page starts a fresh worker for every Open and every New. A second read or `create`
   * on the same session replaces the first without a word, and a refusal clears the plan opened before.
   *
   * Opened `as` "changed" or "never", the plan counts as changed until its first save.
   */
  read(text: string, example: boolean, as: OpenedAs = "saved"): { readonly refused: OpenRefusal } | { readonly total: number } {
    this.#clear();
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
      as,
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

  /**
   * Ends the open with the list; a skipped check gives no hints and `checkSkipped`. A rule set opens no plan: the
   * session keeps it for one `plan`.
   */
  finish(skipped: boolean): OpenedFile {
    const reading = this.#currentReading();
    this.#reading = undefined;
    const list = listOf(reading.report, skipped ? [] : reading.hints, skipped);
    const { file } = reading;
    if (file.kind !== "plan") {
      this.#ruleSet = file;
      return { kind: "ruleSet", list, ruleSet: ruleSetMeta(file) };
    }
    // Every Error of the report is in the list's counts; the check's hints are only Warnings.
    this.#openModel(file, reading.example, reading.as !== "saved" || list.counts.error > 0, reading.as === "never");
    const partSuggested = reading.report.some(({ code }) => code === "partSuggested");
    return { kind: "plan", state: this.#state(), list, ...(partSuggested ? { partSuggested } : {}) };
  }

  /** Reads, checks and opens a file at once: for the tests and the bundled example. */
  open(text: string, example: boolean, as: OpenedAs = "saved"): OpenOutcome {
    const read = this.read(text, example, as);
    if ("refused" in read) return { kind: "refused", refusal: read.refused };
    this.checkSome(() => false);
    return this.finish(false);
  }

  /** The countries of the holiday data with what the setup shows of each. */
  setupData(): SetupData {
    return { countries: Object.values(countries).map(countryMeta) };
  }

  /**
   * Builds an Empty plan from the setup and opens it with an empty list; it counts as changed until its first
   * save. Whatever was open before is gone, also when it throws, so another `create` may follow. Throws a
   * BuildError for a setup the reader would refuse and for a file larger than a file may be.
   */
  create(setup: NewSetup): OpenedFile {
    this.#clear();
    return this.#openNew(newPlanFile(setup, crypto.randomUUID()));
  }

  /**
   * Builds a plan from the rule set the last open read and opens it with an empty list; it counts as changed
   * until its first save. The rule set serves one `plan` that succeeds. Throws without a rule set, and a
   * BuildError for a setup the reader would refuse, for sources with too many days for the period and for a file
   * larger than a file may be; a `plan` that throws changes nothing, so the rule set stays for another try and
   * an open plan stays open.
   */
  plan(setup: PersonalSetup): OpenedFile {
    const ruleSet = this.#ruleSet;
    if (!ruleSet) throw new Error("No rule set was read");
    return this.#openNew(planFromRuleSet(ruleSet, setup, crypto.randomUUID()));
  }

  /**
   * Next year's file as text, from the plan as it is on screen with its edits, with a new id. With `include`, it gets the
   * plan as it is on screen, with the current leave, as a source of leave from another plan; `left` says why
   * that source is left out, also when only the source takes the file over the size limit (`tooLarge`). Leaves
   * the session as it is. Throws a BuildError for a setup the reader would refuse, when the file's sources alone
   * have too many days for the new period, and when the file without the source is larger than a file may be.
   */
  next(setup: NextSetup, include: boolean): NextFile {
    const id = crypto.randomUUID();
    let previous: PreviousPlan | undefined;
    let refused = false;
    const current = this.#currentFile();
    if (include) {
      const imported = importOtherPlan(writeFile(current), { id, revision: 1 });
      if (imported.ok) previous = { plan: imported.plan, entries: imported.entries };
      else refused = true;
    }
    const built = nextPlanFile(current, setup, id, previous);
    let left: NextLeftOut | undefined = refused ? "refused" : built.left;
    let text: string;
    try {
      text = writtenWithinLimit(built.file);
    } catch (error) {
      // Only a file that holds the source is built again, without it.
      const withSource = previous !== undefined && built.left === undefined;
      if (!(withSource && error instanceof BuildError && error.reason === "tooLarge")) throw error;
      text = writtenWithinLimit(nextPlanFile(current, setup, id).file);
      left = "tooLarge";
    }
    return left === undefined ? { text } : { text, left };
  }

  /** Forgets the open plan, the file being read, the rule set kept, the last iCal read and the last read of another plan. */
  #clear(): void {
    this.#open = undefined;
    this.#reading = undefined;
    this.#ruleSet = undefined;
    this.#ics = undefined;
    this.#otherPlan = undefined;
  }

  /** Opens a plan the worker built, unsaved, with an empty list: the path of `create` and `plan`. */
  #openNew(file: PlanFile): OpenedFile {
    writtenWithinLimit(file);
    this.#openModel(file, false, true, true);
    return { kind: "plan", state: this.#state(), list: listOf([], [], false) };
  }

  /**
   * Opens the plan's model: the one path of `finish`, `create` and `plan`. Builds the model first and only then
   * replaces what the session held, so a model that throws changes nothing.
   */
  #openModel(file: PlanFile, example: boolean, unsaved: boolean, neverSaved: boolean): void {
    const input = planInput(file);
    const opened: Opened = {
      file,
      fingerprint: undefined,
      built: file,
      input,
      meta: metaOf(file, example),
      unsaved,
      neverSaved,
      saving: undefined,
      history: [{ file, label: { kind: "opened" } }],
      at: 0,
      fresh: undefined,
      result: computePlan(input),
      terms: undefined,
    };
    this.#clear();
    this.#open = opened;
  }

  #currentReading(): Reading {
    if (!this.#reading) throw new Error("No file is being opened");
    return this.#reading;
  }

  /**
   * Applies the changes as one undo step, on the current step's file with the new leave; changes that alter no
   * day add no step.
   */
  apply(changes: readonly LeaveChange[]): PlanState {
    const { file } = this.#step();
    const { leave, altered } = applyChanges(file.plan.days, changes);
    if (altered.length === 0) return this.#state();
    this.#push({ file: { ...file, plan: { ...file.plan, days: leave } }, label: { kind: "leave" } }, false);
    return this.#state();
  }

  /**
   * Applies an edit of the plan's terms, sources or templates as one undo step; `names` is the label's name of the
   * source or template, in German and English. An edit whose file means the same as the current step's adds no
   * step. A rename or a colour edit of the source the step before edited the same way merges into that step, unless
   * an undo, a redo or a save came between them; a merged step whose file means the same as the step before it is
   * dropped. Throws an EditError for an edit the reader would refuse, and the plan stays as it was.
   */
  edit(edit: PlanEdit, names: { readonly de: string; readonly en: string }): PlanState {
    const open = this.#current();
    const before = this.#step();
    const file = applyEdit(before.file, edit);
    // An edit never changes the leave, so the terms, the sources and the templates say whether anything changed.
    if (file === before.file || sameTerms(file, before.file)) return this.#state();
    const source = sourceOf(edit);
    const merge = open.fresh === before && MERGING.has(edit.kind) && before.label.kind === edit.kind && before.source === source;
    const earlier = merge && open.at > 0 ? open.history[open.at - 1] : undefined;
    if (earlier !== undefined && sameTerms(file, earlier.file)) {
      // The merged edits went back to the step before them: the merged step goes.
      const model = this.#model(earlier.file, LOOKS_ONLY.has(edit.kind));
      open.history.splice(open.at);
      open.at -= 1;
      open.fresh = undefined;
      this.#show(model);
      return this.#state();
    }
    const label = merge ? before.label : labelOf(edit, { de: names.de, en: names.en });
    const step: Step = source === undefined ? { file, label } : { file, label, source };
    this.#push(step, LOOKS_ONLY.has(edit.kind), merge);
    open.fresh = step;
    return this.#state();
  }

  /**
   * Reads an iCal file for the current step's plan period (`readIcs`) and keeps its text and its result when it
   * succeeds. Without `text`, it reads the kept text again with these options. A refused read with text drops the
   * kept text and read; a refused read without text keeps them, so `icsAdd` builds from the last successful read.
   * Throws without a kept text and without an open plan.
   */
  icsRead(options: IcsReadOptions): IcsReadOutcome {
    const range = this.#step().file.plan.range;
    const text = options.text ?? this.#ics?.text;
    if (text === undefined) throw new Error("No iCal file was read");
    const { zone, from, to, halves } = options;
    const read = readIcs(text, { zone, range, halves, ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) });
    if (!read.ok) {
      if (options.text !== undefined) this.#ics = undefined;
      return { ok: false, refusal: read.refusal };
    }
    this.#ics = { text, read };
    const { calendarName, own, groups, skipped } = read;
    return { ok: true, ...(calendarName === undefined ? {} : { calendarName }), ...(own === true ? { own } : {}), groups: groups.map(groupView), skipped };
  }

  /**
   * Adds the chosen groups of the last iCal read as one calendar source, as `edit` with a `sourceAdd` does: one
   * undo step labelled `sourceAdd` with `names`. The id comes from the name (`icsSourceId`), and `applyEdit` makes
   * it free. Throws without a read that gave groups, a RangeError for choices `sourceFromIcs` refuses, and an
   * EditError for a source `applyEdit` refuses; the plan then stays as it was.
   */
  icsAdd(choices: readonly IcsChoice[], setup: IcsAddSetup, names: { readonly de: string; readonly en: string }): PlanState {
    const read = this.#ics?.read;
    if (read === undefined) throw new Error("No iCal file was read");
    const source = sourceFromIcs(read.groups, choices, { type: setup.type, name: setup.name, color: setup.color, id: icsSourceId(setup.name) });
    return this.edit({ kind: "sourceAdd", source }, names);
  }

  /**
   * Reads another plan's file as leave from another plan for the current plan (`importOtherPlan`) and keeps the
   * result when it succeeds; a refused read drops the kept one. `existing` is the current step's source of leave
   * from the plan read, found by the plan's `id`: its `plan` is the plan imported before, for the notices. `days`
   * counts the days of the current step's plan period that hold a span of the read. A text that begins as a
   * calendar is read as a calendar file of restlos (`readOwnIcs`), with `unnamed` as the plan's name when the
   * calendar has none, refused with `unreadableIcs` when it doesn't parse and with `notOwnIcs` when it isn't one of
   * restlos; `changed` counts its events with spans that
   * aren't taken, given when above 0. Throws without an open plan.
   */
  otherPlanRead(text: string, unnamed: string): OtherPlanReadOutcome {
    const current = this.#currentFile();
    // The lookup tells which source holds the plan read; the import asks it once, with the read file's id.
    const found: { source?: OtherPlanSource | undefined } = {};
    const lookup = (id: string): OtherPlanRef | undefined => {
      found.source = current.sources.find((source): source is OtherPlanSource => source.type === "otherPlan" && source.plan.id === id);
      return found.source?.plan;
    };
    const of = { id: current.id, revision: current.revision };
    let imported: OtherPlanImport | OwnIcsImport;
    if (startsAsCalendar(text)) {
      const own = readOwnIcs(text, of, lookup, unnamed);
      imported = typeof own === "string" ? { ok: false, refusal: { code: own === "notIcs" ? "unreadableIcs" : "notOwnIcs" } } : own;
    } else imported = importOtherPlan(text, of, lookup);
    if (!imported.ok) {
      this.#otherPlan = undefined;
      return { ok: false, refusal: imported.refusal };
    }
    const { plan, period, entries, notices } = imported;
    this.#otherPlan = { plan, entries };
    const bounds = periodBounds(current.plan.range);
    const existing = found.source;
    const changed = "changed" in imported ? imported.changed : 0;
    return {
      ok: true,
      plan,
      period,
      notices,
      days: daysWithin(entries, bounds.from, bounds.to),
      ...(existing === undefined ? {} : { existing: { id: existing.id, name: existing.name } }),
      ...(changed > 0 ? { changed } : {}),
    };
  }

  /**
   * Adds the kept read of another plan as a new source of leave from another plan, as `edit` with a `sourceAdd`
   * does: one undo step labelled `sourceAdd` with `names`. The id comes from the name, as `icsAdd`'s. Throws without
   * a kept read, and an EditError for a source `applyEdit` refuses; the plan then stays as it was.
   */
  otherPlanAdd(setup: OtherPlanSetup, names: { readonly de: string; readonly en: string }): PlanState {
    const kept = this.#otherPlan;
    if (kept === undefined) throw new Error("No other plan was read");
    const source: OtherPlanSource = {
      type: "otherPlan",
      id: icsSourceId(setup.name),
      name: setup.name,
      color: setup.color,
      visible: true,
      plan: kept.plan,
      entries: kept.entries,
    };
    return this.edit({ kind: "sourceAdd", source }, names);
  }

  /**
   * Puts the kept read of another plan into the source `source`, as `edit` with a `sourceReplace` does: one undo
   * step labelled `sourceReplace` with `names`; the source keeps its id, name, colour and place. Throws without a
   * kept read, and an EditError for an edit `applyEdit` refuses.
   */
  otherPlanReplace(source: string, names: { readonly de: string; readonly en: string }): PlanState {
    const kept = this.#otherPlan;
    if (kept === undefined) throw new Error("No other plan was read");
    return this.edit({ kind: "sourceReplace", id: source, plan: kept.plan, entries: kept.entries }, names);
  }

  /**
   * What the settings edit would do to the current step's leave, without changing the plan, its history or its
   * result: with `range`, the leave days inside the current period and outside the edited one, by the bounds the
   * counting uses, so leave already outside the period isn't counted again; with
   * `minUnit`, the leave days whose amount it doesn't divide, by the reader's test, the first `MAX_OFF_UNIT` by
   * date and the count of all; with `week`, `state` or `options`, the leave days that the edited plan's counting
   * finds on days or time off (`leaveWithoutRequiredWork`, `leaveOnFreeTime`) and the current result doesn't.
   * Throws an EditError for an edit the reader would refuse.
   */
  settingsCheck(edit: SettingsEdit): SettingsCheck {
    const current = this.#currentFile();
    const file = applyEdit(current, edit);
    const { days } = file.plan;
    let outside = 0;
    if (edit.range !== undefined) {
      const before = periodBounds(current.plan.range);
      const after = periodBounds(file.plan.range);
      for (const { day } of days) {
        const wasIn = day >= before.from && day <= before.to;
        if (wasIn && (day < after.from || day > after.to)) outside++;
      }
    }
    const offUnit: DayNumber[] = [];
    let offUnitCount = 0;
    if (edit.minUnit !== undefined) {
      const { minUnit } = file.contract;
      // The plan's leave days are sorted by date.
      for (const { day, take } of days) {
        if (fitsMinUnit(take, minUnit)) continue;
        offUnitCount++;
        if (offUnit.length < MAX_OFF_UNIT) offUnit.push(day);
      }
    }
    let freeDays = 0;
    if (edit.week !== undefined || edit.state !== undefined || edit.options !== undefined) {
      const before = new Set<DayNumber>();
      for (const problem of this.#current().result.problems) if (FREE_PROBLEMS.has(problem.code)) before.add(problem.day);
      const after = new Set<DayNumber>();
      for (const problem of computePlan({ ...planInput(file), leave: days }).problems) {
        if (FREE_PROBLEMS.has(problem.code) && !before.has(problem.day)) after.add(problem.day);
      }
      freeDays = after.size;
    }
    return { outside, offUnit, offUnitCount, freeDays };
  }

  /** What the changes would do, without changing the plan. */
  preview(changes: readonly LeaveChange[]): Hint {
    const open = this.#current();
    const before = open.result.totals;
    const { leave, altered } = applyChanges(this.#step().file.plan.days, changes);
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
   * The current step's file, written for saving: Save raises the revision, Save as ("copy") gives a new id and
   * revision 1. Commits nothing: the page sends `saved` with the token once it has written the text.
   */
  save(mode: SaveMode): Written {
    const open = this.#current();
    const copy = mode === "copy";
    const file = prepareSave(this.#currentFile(), copy ? crypto.randomUUID() : undefined) as PlanFile;
    const text = writeFile(file);
    const token = ++this.#tokens;
    const written = fingerprint(file);
    open.saving = { token, file, fingerprint: written, copy };
    return { text, fileId: file.id, revision: file.revision, fingerprint: written, token };
  }

  /**
   * Commits the save with this token: its file becomes the baseline of `changed`, the example saved as a copy
   * is no longer the example, and the next rename or colour edit starts a step of its own. A token other than the
   * newest save's commits nothing.
   */
  saved(token: number): PlanState {
    const open = this.#current();
    const saving = open.saving;
    if (saving?.token !== token) return this.#state();
    open.saving = undefined;
    // An edit after the save is a step of its own: a merge never crosses a save.
    open.fresh = undefined;
    open.file = saving.file;
    open.fingerprint = saving.fingerprint;
    open.unsaved = false;
    open.neverSaved = false;
    if (saving.copy && open.meta.example) open.meta = { ...open.meta, example: false };
    return this.#state();
  }

  /** The id, revision and fingerprint of the file as opened or last saved; edits and unconfirmed saves don't change them. */
  fingerprint(): PlanIdentity {
    const open = this.#current();
    const { file } = open;
    open.fingerprint ??= fingerprint(file);
    return { id: file.id, revision: file.revision, fingerprint: open.fingerprint };
  }

  /** The current step's file with the id and revision of the base, whether it is changed, and the base; commits nothing. */
  snapshot(): Snapshot {
    const base = this.fingerprint();
    return { text: writeFile(this.#currentFile()), changed: this.#changed(), base };
  }

  /** The events of the calendar file of the current step, with the half-day times in `zone`; commits nothing. */
  icsEvents(options: IcsEventOptions, halves: IcsHalves, zone: string): IcsExport {
    const open = this.#current();
    const { plan } = this.#step().file;
    const { events, leftOut } = icsEvents(open.result, plan.days, options);
    const of = { id: open.file.id, revision: open.file.revision, period: plan.range };
    return { plan: of, placed: placeEvents(of, events, halves, zone), zone, leftOut, unsaved: open.neverSaved || open.meta.example };
  }

  /**
   * The text and the images of the current step's template `id`, or undefined when the plan has none of that id;
   * commits nothing.
   */
  template(id: string): TemplateText | undefined {
    const found = this.#step().file.templates.find((template) => template.id === id);
    return found === undefined ? undefined : { typ: found.typ, images: found.images ?? [] };
  }

  /** The leave overview of the current step, with the lines for the `ticked` row ids, or for all rows without them; commits nothing. */
  printOverview(ticked: readonly string[] | undefined): PrintOverview {
    const plan = overviewRows(this.#current().result);
    return { ...plan, ...overviewLines(plan, new Set(ticked ?? plan.rows.map((row) => row.id))) };
  }

  /**
   * The events of the calendar file of the current step's source `sourceId` for the chosen `months`, with the half-day
   * times in `zone`; commits nothing. Throws a SourceExportError for an unknown source, for leave from another plan,
   * for months whose first comes after their last, and for a file whose read-back would give more entries than the
   * iCal import reads events (`LIMITS.icsEvents`) or a source holds (`LIMITS.entriesPerSource`), so that every file it
   * gives can be added again ("Wie exportiert"); a RangeError for a month that doesn't exist. Such a file is refused
   * before any event is placed.
   */
  sourceIcsEvents(sourceId: string, months: PlanPeriod, halves: IcsHalves, zone: string): IcsSourceExport {
    const open = this.#current();
    const { file } = this.#step();
    const source = file.sources.find((candidate) => candidate.id === sourceId);
    if (source === undefined) throw new SourceExportError("unknownSource");
    if (source.type === "otherPlan") throw new SourceExportError("otherPlan");
    for (const { year, month } of [months.from, months.to]) daysInMonth(year, month); // throws RangeError for a bad month
    const index = ({ year, month }: PlanPeriod["from"]): number => year * 12 + month;
    if (index(months.from) > index(months.to)) throw new SourceExportError("monthsOrder");
    const { events, leftOut } = sourceEvents(source, file.plan.range, months);
    if (readBackEntries(events) > SOURCE_EXPORT_ENTRIES) throw new SourceExportError("tooManyEvents");
    const placed = placeSourceEvents({ planId: open.file.id, sourceId: source.id }, events, halves, zone);
    return {
      source: { id: source.id, type: source.type, name: source.name },
      planId: open.file.id,
      placed,
      zone,
      ...(leftOut === 0 ? {} : { leftOut }),
      unsaved: open.neverSaved || open.meta.example,
    };
  }

  /**
   * Goes back one step. `step` is the label of the step undone; with nothing to undo, the state stays and `step`
   * is the current step's label.
   */
  undo(): { readonly state: PlanState; readonly step: StepLabel } {
    return this.#move(-1);
  }

  /**
   * Goes forward one step. `step` is the label of the step redone; with nothing to redo, the state stays and
   * `step` is the current step's label.
   */
  redo(): { readonly state: PlanState; readonly step: StepLabel } {
    return this.#move(1);
  }

  #move(by: -1 | 1): { readonly state: PlanState; readonly step: StepLabel } {
    const open = this.#current();
    const at = open.at + by;
    // At the floor, the current step's label: the opened file's, or, once the oldest steps went over the
    // 200-step limit, that of the oldest step kept.
    if (at < 0 || at >= open.history.length) return { state: this.#state(), step: this.#step().label };
    // The step moved over: the current one on undo, the next one on redo.
    const over = open.history[by < 0 ? open.at : at]!;
    this.#show(this.#model(open.history[at]!.file, LOOKS_ONLY.has(over.label.kind)));
    open.at = at;
    open.fresh = undefined;
    return { state: this.#state(), step: over.label };
  }

  /** The current step of the history. */
  #step(): Step {
    const open = this.#current();
    return open.history[open.at]!;
  }

  /** The current step's file with the id and revision of the file as opened or last saved. */
  #currentFile(): PlanFile {
    const open = this.#current();
    const { file } = this.#step();
    return file.id === open.file.id && file.revision === open.file.revision ? file : { ...file, id: open.file.id, revision: open.file.revision };
  }

  /**
   * Makes `step` the newest step after the current one, dropping the redo branch and the oldest step beyond
   * `MAX_UNDO_STEPS`; with `merge`, it takes the current step's place. Computes first, so a model that throws
   * changes nothing. `looksOnly`: the step changes neither the counting input nor the result.
   */
  #push(step: Step, looksOnly: boolean, merge = false): void {
    const open = this.#current();
    const model = this.#model(step.file, looksOnly);
    open.history.splice(merge ? open.at : open.at + 1);
    open.history.push(step);
    if (open.history.length > MAX_UNDO_STEPS + 1) open.history.shift();
    open.at = open.history.length - 1;
    open.fresh = undefined;
    this.#show(model);
  }

  /**
   * The model of `file`. The counting input and the meta are built again only when its contract, sources, period
   * or allowance are other objects than those of the file they were built from. With `looksOnly`, the file
   * differs from the current one only in how a source looks: the input and the result stay, and only the meta is
   * built again.
   */
  #model(file: PlanFile, looksOnly: boolean): Model {
    const open = this.#current();
    if (sameInputParts(file, open.built)) {
      const result = looksOnly ? open.result : this.#compute(file.plan.days);
      return { file: open.built, input: open.input, meta: open.meta, result };
    }
    const meta = metaOf(file, open.meta.example);
    if (looksOnly) return { file, input: open.input, meta, result: open.result };
    const input = planInput(file);
    return { file, input, meta, result: computePlan({ ...input, leave: file.plan.days }) };
  }

  #show(model: Model): void {
    const open = this.#current();
    open.built = model.file;
    open.input = model.input;
    open.meta = model.meta;
    open.result = model.result;
  }

  #compute(leave: Leave): PlanResult {
    return computePlan({ ...this.#current().input, leave });
  }

  /** Whether the plan counts as changed: unsaved, or the current step's file differs from the file as opened or last saved. */
  #changed(): boolean {
    const open = this.#current();
    if (open.unsaved) return true;
    const { file } = this.#step();
    if (!sameLeave(file.plan.days, open.file.plan.days)) return true;
    const memo = open.terms;
    const reuse = memo !== undefined && memo.baseline === open.file && sameInputParts(memo.step, file);
    const same = reuse ? memo.same : sameTerms(file, open.file);
    if (!reuse) open.terms = { step: file, baseline: open.file, same };
    return !same;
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
      changed: this.#changed(),
      revision: open.file.revision,
    };
  }
}

/**
 * The answer to one direct request; an exception becomes `failed`, with the reason of a BuildError as `reason`,
 * that of an EditError as `edit` and that of a SourceExportError as `sourceExport`. Any other exception, such as no rule set or no plan open, has no reason.
 */
export function respond(session: Session, request: DirectRequest): Response {
  const { id } = request;
  try {
    switch (request.type) {
      case "apply":
        return { id, type: "state", state: session.apply(request.changes) };
      case "preview":
        return { id, type: "hint", hint: session.preview(request.changes) };
      case "edit":
        return { id, type: "state", state: session.edit(request.edit, request.names) };
      case "settingsCheck":
        return { id, type: "settingsCheck", ...session.settingsCheck(request.edit) };
      case "icsRead": {
        const read = session.icsRead(request);
        if (!read.ok) return { id, type: "icsRefused", refusal: read.refusal };
        const { calendarName, own, groups, skipped } = read;
        return { id, type: "icsRead", ...(calendarName === undefined ? {} : { calendarName }), ...(own === true ? { own } : {}), groups, skipped };
      }
      case "icsAdd":
        return { id, type: "state", state: session.icsAdd(request.choices, request.setup, request.names) };
      case "otherPlanRead": {
        const read = session.otherPlanRead(request.text, request.unnamed);
        if (!read.ok) return { id, type: "otherPlanRefused", refusal: read.refusal };
        const { plan, period, notices, days, existing, changed } = read;
        return { id, type: "otherPlanRead", plan, period, notices, days, ...(existing === undefined ? {} : { existing }), ...(changed === undefined ? {} : { changed }) };
      }
      case "otherPlanAdd":
        return { id, type: "state", state: session.otherPlanAdd(request.setup, request.names) };
      case "otherPlanReplace":
        return { id, type: "state", state: session.otherPlanReplace(request.source, request.names) };
      case "undo": {
        const { state, step } = session.undo();
        return { id, type: "state", state, step };
      }
      case "redo": {
        const { state, step } = session.redo();
        return { id, type: "state", state, step };
      }
      case "save":
        return { id, type: "written", written: session.save(request.mode) };
      case "saved":
        return { id, type: "state", state: session.saved(request.token) };
      case "fingerprint":
        return { id, type: "fingerprint", plan: session.fingerprint() };
      case "snapshot":
        return { id, type: "snapshot", snapshot: session.snapshot() };
      case "icsEvents":
        return { id, type: "icsEvents", made: session.icsEvents(request.options, request.halves, request.zone) };
      case "sourceIcsEvents":
        return { id, type: "sourceIcsEvents", made: session.sourceIcsEvents(request.sourceId, request.months, request.halves, request.zone) };
      case "printOverview":
        return { id, type: "printOverview", made: session.printOverview(request.ticked) };
      case "template": {
        const template = session.template(request.templateId);
        return template === undefined ? { id, type: "template" } : { id, type: "template", template };
      }
      case "setupData":
        return { id, type: "setupData", data: session.setupData() };
      case "create":
        return { id, type: "opened", opened: session.create(request.setup) };
      case "plan":
        return { id, type: "opened", opened: session.plan(request.setup) };
      case "next":
        return { id, type: "nextFile", ...session.next(request.setup, request.include) };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof BuildError) return { id, type: "failed", message, reason: error.reason };
    if (error instanceof EditError) return { id, type: "failed", message, edit: error.reason };
    if (error instanceof SourceExportError) return { id, type: "failed", message, sourceExport: error.refusal };
    return { id, type: "failed", message };
  }
}
