// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The open plan inside the engine worker: the file, its history of plan files with undo and redo, and the computed result;
// also opening a file in steps: reading, the check, and the list of the report and the hints; and saving it in
// two steps: writing the text, then committing once the page has written it; building a new plan from the setup,
// with the holiday data the setup shows, or from the rule set read before; writing next year's file; reading an iCal
// file and adding its chosen groups as a calendar source; reading another plan's file and adding or replacing it as
// leave from another plan; reading a rule set, checking and applying an update of the plan from it, and writing
// the plan as a new rule set; the events of the plan's calendar file; the plan's own templates; and a rule set held on
// screen for editing, as a plan without leave over a preview year that is never saved.
// Pure: the message loop lives in serve.ts, the worker wiring (`self`) in engine-worker.ts.
import { countries } from "../../data/holidays/index.ts";
import { calendarYear } from "../../engine/counting/period.ts";
import { computePlan, periodBounds } from "../../engine/counting/plan.ts";
import { requiredWork } from "../../engine/counting/required.ts";
import type { DayResult, PlanResult, Problem } from "../../engine/counting/plan.ts";
import type { LeaveDay, Part, PlanInput, PlanPeriod } from "../../engine/counting/types.ts";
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
import { planInput, sourceDaysFit } from "../../engine/file/model.ts";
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
import { checkPeriod, fitsMinUnit } from "../../engine/file/read-plan.ts";
import { ruleSetDiff, type ContractField, type PartRow, type RowKey } from "../../engine/file/rule-set-diff.ts";
import { isPersonal, prepareSave, toRuleSet, writeContract, writeFile, writeRangeMonths, writeSource, writeTemplate, type RuleSetChoice } from "../../engine/file/write.ts";
import type { ReadResult, ReportEntry, ReportSubject } from "../../engine/file/report.ts";
import { SEVERITY, type Severity } from "../../engine/file/severity.ts";
import type { AnyFile, FileSource, OtherPlanRef, PlanFile, RuleSetFile, Template, Text } from "../../engine/file/types.ts";
import type { CountryData } from "../../engine/holidays/types.ts";
import { UNITS_PER_DAY, parseWeight, type Units } from "../../engine/weight.ts";
import { placeEvents, placeSourceEvents } from "../../export/ics/place.ts";
import { readOwnIcs, startsAsCalendar, type OwnIcsImport } from "../../import/ical/own.ts";
import { readIcs } from "../../import/ical/read.ts";
import { templateCalls, templateHead } from "../print/typst/load.ts";
import {
  BY_HAND_EXCEPTIONS,
  MAX_LISTED,
  MAX_OFF_UNIT,
  type ByHandList,
  type ByHandRow,
  type CheckHint,
  type CountryMeta,
  type DayByHand,
  type FieldValue,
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
  type RuleSetCheck,
  type RuleSetMeta,
  type RuleSetReadOutcome,
  type RuleSetRowView,
  type RuleSetView,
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

/**
 * The leave days of `file` whose amount its smallest leave unit doesn't divide, by the reader's test: the first
 * `MAX_OFF_UNIT` by date and the count of all.
 */
function offUnitOf(file: PlanFile): Pick<SettingsCheck, "offUnit" | "offUnitCount"> {
  const { minUnit } = file.contract;
  const offUnit: DayNumber[] = [];
  let offUnitCount = 0;
  // The plan's leave days are sorted by date.
  for (const { day, take } of file.plan.days) {
    if (fitsMinUnit(take, minUnit)) continue;
    offUnitCount++;
    if (offUnit.length < MAX_OFF_UNIT) offUnit.push(day);
  }
  return { offUnit, offUnitCount };
}

/** The days with leave on days or time off in `after` that `before` has no such problem on. */
function freeDaysOf(before: PlanResult, after: PlanResult): number {
  const was = new Set<DayNumber>();
  for (const problem of before.problems) if (FREE_PROBLEMS.has(problem.code)) was.add(problem.day);
  const now = new Set<DayNumber>();
  for (const problem of after.problems) if (FREE_PROBLEMS.has(problem.code) && !was.has(problem.day)) now.add(problem.day);
  return now.size;
}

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

/** Where an override's free time lies as the counting takes it: none for 0 and 480, else its part or the end. */
function overridePart(override: PlanFile["plan"]["overrides"][number]): Part | undefined {
  return override.required === 0 || override.required === UNITS_PER_DAY ? undefined : (override.part ?? "end");
}

/** Whether two lists of overrides mean the same: the same dates and values, and the same parts with the default applied. */
function sameOverrides(a: PlanFile["plan"]["overrides"], b: PlanFile["plan"]["overrides"]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((o, i) => {
    const other = b[i];
    return other !== undefined && o.day === other.day && o.required === other.required && overridePart(o) === overridePart(other);
  });
}

function sameNotes(a: PlanFile["plan"]["notes"], b: PlanFile["plan"]["notes"]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((note, i) => note.day === b[i]?.day && note.text === b[i]?.text);
}

/**
 * Whether the terms, the sources, the templates, the rule set recorded, the colour scheme, the notes and the
 * required work changed by hand of two plan files mean the same; the leave is compared apart.
 */
function sameTerms(a: PlanFile, b: PlanFile): boolean {
  return (
    a.plan.allowance === b.plan.allowance &&
    sameNotes(a.plan.notes, b.plan.notes) &&
    sameOverrides(a.plan.overrides, b.plan.overrides) &&
    (a.ruleSet === b.ruleSet || JSON.stringify(a.ruleSet) === JSON.stringify(b.ruleSet)) &&
    (a.theme === b.theme || JSON.stringify(a.theme) === JSON.stringify(b.theme)) &&
    samePart(a.plan.range, b.plan.range, writeRangeMonths) &&
    samePart(a.contract, b.contract, (c) => writeContract(c, true)) &&
    sameSources(a.sources, b.sources) &&
    sameTemplates(a.templates, b.templates)
  );
}

/**
 * Whether the counting input and the meta of `a` serve `b`: the parts `planInput` and `metaOf` read are the same
 * objects. The notes don't feed the counting.
 */
function sameInputParts(a: PlanFile, b: PlanFile): boolean {
  return (
    a.contract === b.contract &&
    a.sources === b.sources &&
    a.templates === b.templates &&
    a.plan.range === b.plan.range &&
    a.plan.allowance === b.plan.allowance &&
    a.plan.overrides === b.plan.overrides
  );
}

/** The edits that change neither the counting input nor the result, only the meta or, for a note, neither. */
const LOOKS_ONLY: ReadonlySet<StepLabel["kind"] | PlanEdit["kind"]> = new Set(["sourceColor", "sourceVisible", "templateAdd", "templateReplace", "templateRemove", "templateImages", "note"]);

/** The edits whose consecutive steps on the same source merge into one. */
const MERGING: ReadonlySet<StepLabel["kind"] | PlanEdit["kind"]> = new Set(["sourceRename", "sourceColor"]);

/** The name of the source `id` among `sources`; throws for an id the plan doesn't have. */
function sourceName(sources: readonly FileSource[], id: string): Text {
  const source = sources.find((s) => s.id === id);
  if (source === undefined) throw new RangeError(`No source ${id}`);
  return source.name;
}

/**
 * The label of an edit's step; a settings edit of the rule set on screen (`ruleSet`) is the rule set's. The
 * labels of the exceptions name the time-off needs by their names in `sources`, the plan's sources.
 */
function labelOf(edit: PlanEdit, name: Text, ruleSet: boolean, sources: readonly FileSource[]): StepLabel {
  switch (edit.kind) {
    case "settings":
      return { kind: ruleSet ? "ruleSetSettings" : "settings" };
    case "sourceMove":
      return { kind: edit.kind };
    case "note":
      return { kind: edit.kind, day: edit.day, removed: (edit.text?.trim() ?? "") === "" };
    case "override":
      return { kind: edit.kind, day: edit.day, removed: edit.required === null };
    case "needException":
      return { kind: edit.kind, day: edit.day, names: [...new Set(edit.sourceIds)].map((id) => sourceName(sources, id)) };
    case "needExceptionRemove":
      return { kind: edit.kind, day: edit.day, name: sourceName(sources, edit.sourceId) };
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
    case "ruleSetUpdate":
    case "note":
    case "override":
    case "needException":
    case "needExceptionRemove":
      return undefined;
    case "sourceAdd":
      return edit.source.id;
    default:
      return edit.id;
  }
}

const NONE_BY_HAND: PlanState["byHand"] = Object.freeze({ notes: Object.freeze([]), overrides: Object.freeze([]) });

/** The dates of each list of notes or overrides the session has seen; a list is never changed, only replaced. */
const BY_HAND_DATES = new WeakMap<readonly { readonly day: DayNumber }[], readonly DayNumber[]>();

/** The dates of `list`, ascending, as the reader and the edits keep the list. */
function datesOf(list: readonly { readonly day: DayNumber }[]): readonly DayNumber[] {
  const known = BY_HAND_DATES.get(list);
  if (known !== undefined) return known;
  const dates = Object.freeze(list.map((entry) => entry.day));
  BY_HAND_DATES.set(list, dates);
  return dates;
}

/** The dates of the plan's notes and overrides (`PlanState.byHand`). */
function byHandOf(plan: PlanFile["plan"]): PlanState["byHand"] {
  return { notes: datesOf(plan.notes), overrides: datesOf(plan.overrides) };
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

/** The required work and free part the rules give `day` without its override (`DayByHand.computed`). */
function computedOf(day: DayResult): DayByHand["computed"] {
  const { override, ...facts } = day.facts;
  const work = override === undefined ? day.required : requiredWork(facts);
  return { required: work.value, free: work.freePart };
}

/** How many code points of a note's first line the list shows. */
const NOTE_LINE = 100;

/**
 * The first line of `text` trimmed at both ends, at most `NOTE_LINE` code points, and whether more of the trimmed
 * text follows. A hand-written note may begin or end with blank lines, which the list leaves out.
 */
function firstLine(text: string): { readonly text: string; readonly cut: boolean } {
  const trimmed = text.trim();
  const end = trimmed.search(/[\n\r]/);
  const line = end < 0 ? trimmed : trimmed.slice(0, end);
  let at = 0;
  for (let count = 0; at < line.length && count < NOTE_LINE; count++) at += (line.codePointAt(at) ?? 0) > 0xffff ? 2 : 1;
  return { text: line.slice(0, at), cut: at < trimmed.length };
}

/** The listed stretch of the result that contains the day, if any. */
function stretchAt(result: PlanResult, day: DayNumber): Hint["stretch"] {
  return result.stretches.find(
    (s) => s.listed && s.start.day <= day && (day < s.end.day || (day === s.end.day && s.end.offset > 0)),
  );
}

/**
 * What the page sees of `file`, the document as the counting sees it (`viewOf`): a plan, or with `previewYear` a
 * rule set.
 */
function metaOf(file: PlanFile, example: boolean, previewYear: number | undefined): PlanMeta {
  const { region } = file.contract;
  const country = Object.hasOwn(countries, region.country) ? countries[region.country] : undefined;
  if (!country) throw new RangeError("Unknown country");
  return {
    ...(previewYear === undefined ? { kind: "plan" } : { kind: "ruleSet", previewYear }),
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

/** The reader's refusal as the open dialog shows it; `list` only for `invalidCore`, every Error reading found. */
function openRefusalOf(read: Extract<ReadResult, { ok: false }>): OpenRefusal {
  const { code, path, data } = read.refusal;
  return {
    code,
    ...(path === undefined ? {} : { path }),
    ...(data === undefined ? {} : { data }),
    ...(code === "invalidCore" ? { list: listOf(read.report, [], false) } : {}),
  };
}

/** The value of a contract field of `file`, as the update dialog shows it. */
function fieldValue(file: AnyFile, field: ContractField): FieldValue {
  const { contract } = file;
  switch (field) {
    case "name":
    case "description":
      return { field, value: contract[field] };
    case "minUnit":
      return { field, value: contract.minUnit };
    case "week":
      return { field, value: contract.week };
    case "place":
      return { field, state: contract.region.state, options: contract.region.options };
    case "theme":
      return { field };
  }
}

/** A part's id with the name the update dialog shows of it: a rule's label, a source's or template's name. */
type Named = ReadonlyMap<string, Text | undefined>;

const namesOf = (parts: readonly { readonly id: string; readonly name?: Text; readonly label?: Text }[]): Named =>
  new Map(parts.map((part) => [part.id, part.name ?? part.label]));

/**
 * What the update dialog shows of the difference between `plan` and `ruleSet`: one row per row of the difference,
 * in its order. A part row names the part as the plan has it for `differs` and `gone` and as the rule set has it
 * for `missing`.
 */
function ruleSetView(plan: PlanFile, ruleSet: RuleSetFile): RuleSetView {
  const diff = ruleSetDiff(plan, ruleSet);
  const planNames = { rules: namesOf(plan.contract.rules), sources: namesOf(plan.sources), templates: namesOf(plan.templates) };
  const ruleSetNames = { rules: namesOf(ruleSet.contract.rules), sources: namesOf(ruleSet.sources), templates: namesOf(ruleSet.templates) };
  const contract = diff.contract.map(
    ({ key, field, checked }): RuleSetRowView => ({
      key,
      group: "contract",
      kind: "field",
      own: false,
      checked,
      name: undefined,
      id: undefined,
      aspects: [],
      inRuleSet: fieldValue(ruleSet, field),
      inPlan: fieldValue(plan, field),
    }),
  );
  const parts = diff.parts.map(
    ({ key, list, id, kind, own, checked, aspects }: PartRow): RuleSetRowView => ({
      key,
      group: list,
      kind,
      own,
      checked,
      name: (kind === "missing" ? ruleSetNames : planNames)[list].get(id),
      id,
      aspects,
    }),
  );
  return {
    ruleSet: { id: ruleSet.id, name: ruleSet.contract.name, revision: ruleSet.revision },
    planRuleSet: plan.ruleSet === undefined ? undefined : { id: plan.ruleSet.id, name: plan.ruleSet.name, revision: plan.ruleSet.revision },
    relation: diff.relation,
    recordable: diff.recordable,
    rows: [...contract, ...parts],
    unchanged: diff.unchanged,
  };
}

/** The keys of the rows that start chosen. */
const checkedKeys = (view: RuleSetView): RowKey[] => view.rows.filter((row) => row.checked).map((row) => row.key);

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

/**
 * The document on screen as the counting, the meta and the iCal read see it: a plan as it is; with `previewYear`,
 * a rule set's document with the preview year's period, 1 January to 31 December. The history keeps the
 * document's own fixed period, so the preview year is never an undo step, never a change and never written.
 */
function viewOf(file: PlanFile, previewYear: number | undefined): PlanFile {
  return previewYear === undefined ? file : { ...file, plan: { ...file.plan, range: calendarYear(previewYear) } };
}

/**
 * The period of the preview year `year`; refuses a year out of range (`range`) and a year in whose computation
 * window one of `sources` has more days than the limit (`sourceDays`).
 */
function previewRange(year: number, sources: readonly (readonly FileSource[])[]): PlanFile["plan"]["range"] {
  let range: PlanFile["plan"]["range"];
  try {
    range = calendarYear(year);
    checkPeriod(range);
  } catch (error) {
    if (error instanceof RangeError) throw new EditError("range", error.message);
    throw error;
  }
  if (sources.some((list) => !sourceDaysFit(list, range))) throw new EditError("sourceDays", "The sources have too many days for this year");
  return range;
}

/**
 * The document a rule set is held in on screen: a plan file with the rule set's parts and an empty plan, allowance
 * 0, no leave, overrides or notes, whose period is fixed at `range`.
 */
function ruleSetDocument(ruleSet: RuleSetFile, range: PlanFile["plan"]["range"]): PlanFile {
  const { id, revision, contract, sources, templates, theme } = ruleSet;
  return { kind: "plan", id, revision, contract, sources, templates, theme, plan: { range, allowance: 0, days: [], overrides: [], notes: [] } };
}

/** The rule set a rule set's document stands for: its parts as they are, without the plan. */
function ruleSetFromDocument(file: PlanFile): RuleSetFile {
  const { id, revision, contract, sources, templates, theme } = file;
  return { kind: "ruleSet", id, revision, contract, sources, templates, theme };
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
  /**
   * For a rule set on screen: the calendar year the counting, the meta and the iCal read see it in (`viewOf`);
   * undefined for a plan. It lives outside the history.
   */
  previewYear: number | undefined;
}

export class Session {
  #open: Opened | undefined;
  #reading: Reading | undefined;
  /** The rule set the last open read, kept for one `plan` or `editRuleSet`. */
  #ruleSet: RuleSetFile | undefined;
  /** Whether the read report of the rule set kept has an Error, so the rule set on screen lacks what was dropped. */
  #ruleSetDropped = false;
  /** The last successful iCal read; an open, a `create` and an `icsRead` with text that is refused drop it. */
  #ics: KeptIcs | undefined;
  /** The last read of another plan; an open, a `create` and an `otherPlanRead` that is refused drop it. */
  #otherPlan: KeptOtherPlan | undefined;
  /** The last rule set read for an update; an open, a `create` and a `ruleSetRead` that is refused drop it. */
  #ruleSetRead: RuleSetFile | undefined;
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
    if (!read.ok) return { refused: openRefusalOf(read) };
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
      this.#ruleSetDropped = list.counts.error > 0;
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
   * Opens the rule set the last open read as the document on screen, previewed in `year`: a plan without leave
   * over the year, whose meta says `ruleSet`. It counts as changed until its first save when the read report had
   * an Error. Throws without a rule set, and an EditError for a year out of range (`range`) or one in which the
   * sources have more days than the limit (`sourceDays`); a refusal changes nothing, so the rule set stays kept.
   */
  editRuleSet(year: number): OpenedFile {
    const ruleSet = this.#ruleSet;
    if (!ruleSet) throw new Error("No rule set was read");
    const range = previewRange(year, [ruleSet.sources]);
    this.#openModel(ruleSetDocument(ruleSet, range), false, this.#ruleSetDropped, false, year);
    return { kind: "plan", state: this.#state(), list: listOf([], [], false) };
  }

  /**
   * Shows the rule set on screen in the calendar year `year`: computes it again, adds no undo step and leaves
   * `changed` as it is. Throws for a plan, and an EditError for a year out of range (`range`) or one in which the
   * sources of any step of the history have more days than the limit (`sourceDays`); the year then stays.
   */
  previewYear(year: number): PlanState {
    const open = this.#current();
    if (open.previewYear === undefined) throw new Error("A plan has no preview year");
    // Every step must still compute after an undo or a redo; steps share their sources unless they edited them.
    previewRange(year, [...new Set(open.history.map((step) => step.file.sources))]);
    const { file } = this.#step();
    const view = viewOf(file, year);
    const input = planInput(view);
    const result = computePlan(input);
    const meta = metaOf(view, open.meta.example, year);
    open.previewYear = year;
    this.#show({ file, input, meta, result });
    return this.#state();
  }

  /**
   * Next year's file as text, from the plan as it is on screen with its edits, with a new id. With `include`, it gets the
   * plan as it is on screen, with the current leave, as a source of leave from another plan; `left` says why
   * that source is left out, also when only the source takes the file over the size limit (`tooLarge`). Leaves
   * the session as it is. Throws a BuildError for a setup the reader would refuse, when the file's sources alone
   * have too many days for the new period, and when the file without the source is larger than a file may be.
   */
  next(setup: NextSetup, include: boolean): NextFile {
    this.#planOnly("next year's file");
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

  /**
   * Forgets the open plan, the file being read, the rule set kept, the last iCal read, the last read of another plan
   * and the rule set read for an update.
   */
  #clear(): void {
    this.#open = undefined;
    this.#reading = undefined;
    this.#ruleSet = undefined;
    this.#ruleSetDropped = false;
    this.#ics = undefined;
    this.#otherPlan = undefined;
    this.#ruleSetRead = undefined;
  }

  /** Opens a plan the worker built, unsaved, with an empty list: the path of `create` and `plan`. */
  #openNew(file: PlanFile): OpenedFile {
    writtenWithinLimit(file);
    this.#openModel(file, false, true, true);
    return { kind: "plan", state: this.#state(), list: listOf([], [], false) };
  }

  /**
   * Opens the plan's model: the one path of `finish`, `create`, `plan` and `editRuleSet`, which gives
   * `previewYear`. Builds the model first and only then replaces what the session held, so a model that throws
   * changes nothing.
   */
  #openModel(file: PlanFile, example: boolean, unsaved: boolean, neverSaved: boolean, previewYear?: number): void {
    const view = viewOf(file, previewYear);
    const input = planInput(view);
    const opened: Opened = {
      file,
      fingerprint: undefined,
      built: file,
      input,
      meta: metaOf(view, example, previewYear),
      unsaved,
      neverSaved,
      saving: undefined,
      history: [{ file, label: { kind: "opened" } }],
      at: 0,
      fresh: undefined,
      result: computePlan(input),
      terms: undefined,
      previewYear,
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
    this.#planOnly("leave");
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
    return this.#edit(edit, { de: names.de, en: names.en });
  }

  /** The label an edit's step gets, as `edit` gives it; `names` as `edit` takes them. */
  labelOf(edit: PlanEdit, names: Text): StepLabel {
    return labelOf(edit, names, this.#current().previewYear !== undefined, this.#step().file.sources);
  }

  /** `edit` with the label's name as it is. */
  #edit(edit: PlanEdit, name: Text): PlanState {
    const open = this.#current();
    const before = this.#step();
    const file = this.#applied(before.file, edit);
    // An edit never changes the leave, so the terms, the sources, the templates, the notes and the required work
    // changed by hand say whether anything changed.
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
    const label = merge ? before.label : this.labelOf(edit, name);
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
    const range = this.#view(this.#step().file).plan.range;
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
    this.#planOnly("leave from another plan");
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
    this.#planOnly("leave from another plan");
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
    this.#planOnly("leave from another plan");
    const kept = this.#otherPlan;
    if (kept === undefined) throw new Error("No other plan was read");
    return this.edit({ kind: "sourceReplace", id: source, plan: kept.plan, entries: kept.entries }, names);
  }

  /**
   * Reads a rule set for an update of the current step's plan and keeps it when it is taken: what it would change
   * (`ruleSetDiff`) and the check of the rows that start chosen. Refuses a plan file (`notRuleSet`), a rule set whose
   * report has an Error (`errors`, with those entries) and a text the reader refuses, as an open does; a refused read
   * keeps no rule set. A rule set whose rows that start chosen give an update `applyEdit` refuses is kept, with
   * `refused`, the reason, in place of the check, so other rows can be chosen. Throws without an open plan.
   */
  ruleSetRead(text: string): RuleSetReadOutcome {
    this.#planOnly("update from a rule set");
    this.#ruleSetRead = undefined;
    const plan = this.#step().file;
    const read = readFile(text);
    if (!read.ok) return { ok: false, refusal: openRefusalOf(read) };
    if (read.file.kind !== "ruleSet") return { ok: false, refusal: { code: "notRuleSet" } };
    const errors = read.report.filter((entry) => SEVERITY[entry.code] === "error");
    if (errors.length > 0) return { ok: false, refusal: { code: "errors", report: errors } };
    const ruleSet = read.file;
    const view = ruleSetView(plan, ruleSet);
    let check: RuleSetCheck;
    try {
      check = this.#ruleSetCheck(ruleSet, checkedKeys(view));
    } catch (error) {
      if (!(error instanceof EditError)) throw error;
      this.#ruleSetRead = ruleSet;
      return { ok: true, view, refused: error.reason };
    }
    this.#ruleSetRead = ruleSet;
    return { ok: true, view, check };
  }

  /**
   * What an update of the current step's plan from the kept rule set with the `chosen` rows would do, without making
   * it; with nothing to record, that of the plan as it is. Throws without a kept rule set, and an EditError for an
   * update over a limit.
   */
  ruleSetCheck(chosen: readonly RowKey[]): RuleSetCheck {
    this.#planOnly("update from a rule set");
    return this.#ruleSetCheck(this.#keptRuleSet(), chosen);
  }

  /**
   * Applies the `chosen` rows of the kept rule set to the plan as one undo step, labelled `ruleSetUpdate` with the
   * rule set's name, else its id. Throws without a kept rule set, and an EditError for an update `applyEdit` refuses,
   * `noChoice` among them; the plan then stays as it was.
   */
  ruleSetUpdate(chosen: readonly RowKey[]): PlanState {
    this.#planOnly("update from a rule set");
    const ruleSet = this.#keptRuleSet();
    return this.#edit({ kind: "ruleSetUpdate", ruleSet, chosen }, ruleSet.contract.name ?? ruleSet.id);
  }

  /**
   * The current step's plan written as a new rule set with `choice` (`toRuleSet`), and its contract's name; changes
   * nothing, also while a save runs.
   */
  ruleSetText(choice: RuleSetChoice): { readonly text: string; readonly name: Text | undefined } {
    this.#planOnly("new rule set from a plan");
    const file = this.#currentFile();
    return { text: writeFile(toRuleSet(file, crypto.randomUUID(), choice)), name: file.contract.name };
  }

  #keptRuleSet(): RuleSetFile {
    if (this.#ruleSetRead === undefined) throw new Error("No rule set was read for an update");
    return this.#ruleSetRead;
  }

  #ruleSetCheck(ruleSet: RuleSetFile, chosen: readonly RowKey[]): RuleSetCheck {
    const { result } = this.#current();
    const plan = this.#step().file;
    let file: PlanFile;
    try {
      file = applyEdit(plan, { kind: "ruleSetUpdate", ruleSet, chosen });
    } catch (error) {
      if (!(error instanceof EditError && error.reason === "noChoice")) throw error;
      file = plan;
    }
    const after = file === plan ? result : computePlan({ ...planInput(file), leave: file.plan.days });
    // The reader keeps leave off the unit, so only a changed unit counts it, as `settingsCheck` does.
    const offUnit = file.contract.minUnit === plan.contract.minUnit ? { offUnit: [], offUnitCount: 0 } : offUnitOf(file);
    return { before: result.totals.remaining, after: after.totals.remaining, freeDays: freeDaysOf(result, after), ...offUnit };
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
    const file = this.#applied(current, edit);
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
    const { offUnit, offUnitCount } = edit.minUnit === undefined ? { offUnit: [], offUnitCount: 0 } : offUnitOf(file);
    const counts = edit.week !== undefined || edit.state !== undefined || edit.options !== undefined;
    const freeDays = counts ? freeDaysOf(this.#current().result, computePlan({ ...planInput(this.#view(file)), leave: days })) : 0;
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
   * revision 1. A rule set on screen is written as the rule set it is (`kind: "ruleSet"`), without its document's
   * plan and without the preview year. Commits nothing: the page sends `saved` with the token once it has written
   * the text.
   */
  save(mode: SaveMode): Written {
    const open = this.#current();
    const copy = mode === "copy";
    const file = prepareSave(this.#currentFile(), copy ? crypto.randomUUID() : undefined) as PlanFile;
    const out: AnyFile = open.previewYear === undefined ? file : ruleSetFromDocument(file);
    const text = writeFile(out);
    const token = ++this.#tokens;
    const written = fingerprint(out);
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
    this.#planOnly("revision record");
    const open = this.#current();
    const { file } = open;
    open.fingerprint ??= fingerprint(file);
    return { id: file.id, revision: file.revision, fingerprint: open.fingerprint };
  }

  /** The current step's file with the id and revision of the base, whether it is changed, and the base; commits nothing. */
  snapshot(): Snapshot {
    this.#planOnly("recovery copy");
    const base = this.fingerprint();
    return { text: writeFile(this.#currentFile()), changed: this.#changed(), base };
  }

  /** The events of the calendar file of the current step, with the half-day times in `zone`; commits nothing. */
  icsEvents(options: IcsEventOptions, halves: IcsHalves, zone: string): IcsExport {
    this.#planOnly("calendar file");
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
    this.#planOnly("leave overview");
    const plan = overviewRows(this.#current().result);
    return { ...plan, ...overviewLines(plan, new Set(ticked ?? plan.rows.map((row) => row.id))) };
  }

  /**
   * The current step's note and override of `day` and the required work the rules give it without the override;
   * commits nothing. Throws for a day outside the period.
   */
  dayByHand(day: DayNumber): DayByHand {
    this.#planOnly("notes or required work changed by hand");
    const found = dayAt(this.#current().result, day);
    if (found === undefined || !found.inPeriod) throw new RangeError("The day lies outside the plan period");
    const { notes, overrides } = this.#step().file.plan;
    const note = notes.find((entry) => entry.day === day);
    const override = overrides.find((entry) => entry.day === day);
    return {
      ...(note === undefined ? {} : { note: note.text }),
      ...(override === undefined ? {} : { override: { required: override.required, part: override.part ?? "end" } }),
      computed: computedOf(found),
    };
  }

  /**
   * The rows of the current step's notes, overrides and exceptions of time-off needs (each `except` date of a
   * `needed` source's match entries, once per source and day), sorted by day, then note, override and exception,
   * then source order; at most `BY_HAND_EXCEPTIONS` exception rows, those inside the period first and then those
   * outside it, each in date order, and the count of the rest; commits nothing.
   */
  byHandList(): ByHandList {
    this.#planOnly("notes or required work changed by hand");
    const { result } = this.#current();
    const { from, to } = result.period;
    const inPeriod = (day: DayNumber): boolean => day >= from && day <= to;
    const { plan, sources } = this.#step().file;
    // The notes and the overrides are sorted by day, one per day, as the reader and the edits keep them; the
    // exceptions are sorted below. The three lists merge into the rows without a sort and without a wrapper per row.
    const notes: ByHandRow[] = plan.notes.map(({ day, text }) => ({ kind: "note", day, inPeriod: inPeriod(day), ...firstLine(text) }));
    const overrides: ByHandRow[] = plan.overrides.map(({ day, required, part }) => {
      const found = inPeriod(day) ? dayAt(result, day) : undefined;
      const computed = found === undefined ? {} : { computed: computedOf(found).required };
      return { kind: "override", day, inPeriod: inPeriod(day), required, part: part ?? "end", ...computed };
    });
    // Each exception as one integer, day × number of sources + source index, so that sorting the integers orders
    // them by day, then source, and a date repeated across a source's entries lies next to itself: only the first
    // ones get a row, and no object is made for the rest. The exceptions inside the period take the bound first;
    // those outside it fill what is left, the earliest first, as they count toward an entry's limit too.
    const slots = sources.length;
    const codes: number[] = [];
    sources.forEach((source, index) => {
      if (source.type !== "needed") return;
      for (const entry of source.entries) if ("match" in entry) for (const day of entry.except ?? []) codes.push(day * slots + index);
    });
    codes.sort((a, b) => a - b);
    // A first pass counts the exceptions, all and those inside the period; the second makes the rows the bound
    // leaves room for, in date order, without a list per part.
    let exceptions = 0;
    let insideCount = 0;
    for (let i = 0; i < codes.length; i++) {
      const code = codes[i] ?? 0;
      if (i > 0 && code === codes[i - 1]) continue;
      exceptions += 1;
      if (inPeriod(Math.floor(code / slots))) insideCount += 1;
    }
    let insideRoom = Math.min(insideCount, BY_HAND_EXCEPTIONS);
    let outsideRoom = BY_HAND_EXCEPTIONS - insideRoom;
    const exceptionRows: ByHandRow[] = [];
    for (let i = 0; i < codes.length; i++) {
      const code = codes[i] ?? 0;
      if (i > 0 && code === codes[i - 1]) continue;
      const day = Math.floor(code / slots);
      const within = inPeriod(day);
      if (within) {
        if (insideRoom === 0) continue;
        insideRoom -= 1;
      } else {
        if (outsideRoom === 0) continue;
        outsideRoom -= 1;
      }
      const source = sources[code - day * slots];
      if (source !== undefined) exceptionRows.push({ kind: "exception", day, inPeriod: within, sourceId: source.id, name: source.name });
    }
    const rows: ByHandRow[] = [];
    let n = 0;
    let o = 0;
    let e = 0;
    for (;;) {
      const note = notes[n];
      const override = overrides[o];
      const exception = exceptionRows[e];
      const day = Math.min(note?.day ?? Infinity, override?.day ?? Infinity, exception?.day ?? Infinity);
      if (day === Infinity) break;
      if (note !== undefined && note.day === day) {
        rows.push(note);
        n += 1;
      } else if (override !== undefined && override.day === day) {
        rows.push(override);
        o += 1;
      } else if (exception !== undefined) {
        rows.push(exception);
        e += 1;
      }
    }
    return { rows, moreExceptions: Math.max(0, exceptions - BY_HAND_EXCEPTIONS) };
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
    const { events, leftOut } = sourceEvents(source, this.#view(file).plan.range, months);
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
   * The model of `file`. Its contract, sources, templates, period, allowance and overrides decide a recompute
   * (`sameInputParts`): when one of them is another object than in the file the model was built from, the counting
   * input and the meta are built again and the result is computed again; when none is, the input and the meta stay
   * and the result is computed again for the file's leave. With `looksOnly` (`LOOKS_ONLY`), the file differs from
   * the current one only in how a source looks, in its templates or in a note, and the result is kept: a source's
   * looks and a template edit build only the meta again; a note edit, its undo and its redo build nothing and keep
   * the model with the file it was built from, which only this method reads.
   */
  #model(file: PlanFile, looksOnly: boolean): Model {
    const open = this.#current();
    if (sameInputParts(file, open.built)) {
      const result = looksOnly ? open.result : this.#compute(file.plan.days);
      return { file: open.built, input: open.input, meta: open.meta, result };
    }
    const view = this.#view(file);
    const meta = metaOf(view, open.meta.example, open.previewYear);
    if (looksOnly) return { file, input: open.input, meta, result: open.result };
    const input = planInput(view);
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
    const reuse =
      memo !== undefined &&
      memo.baseline === open.file &&
      sameInputParts(memo.step, file) &&
      memo.step.plan.notes === file.plan.notes &&
      memo.step.ruleSet === file.ruleSet &&
      memo.step.theme === file.theme;
    const same = reuse ? memo.same : sameTerms(file, open.file);
    if (!reuse) open.terms = { step: file, baseline: open.file, same };
    return !same;
  }

  #current(): Opened {
    if (!this.#open) throw new Error("No plan is open");
    return this.#open;
  }

  /** `file` as the counting sees it: for a rule set on screen, in the preview year (`viewOf`). */
  #view(file: PlanFile): PlanFile {
    return viewOf(file, this.#current().previewYear);
  }

  /** Throws for a rule set on screen: `what` belongs to a plan. */
  #planOnly(what: string): void {
    if (this.#current().previewYear !== undefined) throw new Error(`A rule set has no ${what}`);
  }

  /**
   * `edit` applied to `file`, a step's file. For a plan, a `settings` edit with `state: null` is refused (`state`):
   * the reader refuses a plan without its country's state. For a rule set on screen, the edits that mean a plan are
   * refused: `range`, `allowance`, a personal source, a replaced source of leave from another plan (`source`) and
   * an update from a rule set; a changed week starts at the first week entry's `from`; and the edit sees the
   * preview year's period, so its source-day check is the counting's, while the result keeps the document's period.
   */
  #applied(file: PlanFile, edit: PlanEdit): PlanFile {
    const year = this.#current().previewYear;
    if (year === undefined) {
      if (edit.kind === "settings" && edit.state === null) throw new EditError("state", "A plan needs its country's state");
      return applyEdit(file, edit);
    }
    let edited = edit;
    switch (edit.kind) {
      case "settings":
        if (edit.range !== undefined) throw new EditError("range", "A rule set has no period");
        if (edit.allowance !== undefined) throw new EditError("allowance", "A rule set has no allowance");
        if (edit.week !== undefined && edit.weekFrom === undefined) {
          const first = file.contract.week[0];
          if (first !== undefined) edited = { ...edit, weekFrom: first.from };
        }
        break;
      case "sourceAdd":
        if (isPersonal(edit.source)) throw new EditError("source", "A rule set holds no personal source");
        break;
      case "sourceReplace":
        throw new EditError("source", "A rule set holds no leave from another plan");
      case "ruleSetUpdate":
        throw new Error("A rule set takes no update from a rule set");
      case "note":
      case "override":
      case "needException":
      case "needExceptionRemove":
        throw new Error("A rule set has no notes, no required work changed by hand and no time-off needs");
      default:
        break;
    }
    const view = viewOf(file, year);
    const next = applyEdit(view, edited);
    return next === view ? file : { ...next, plan: file.plan };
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
      byHand: open.previewYear === undefined ? byHandOf(this.#step().file.plan) : NONE_BY_HAND,
    };
  }
}

/**
 * The answer to one direct request; an exception becomes `failed`, with the reason of a BuildError as `reason`,
 * that of an EditError as `edit` (with its `sourceId` when it has one) and that of a SourceExportError as `sourceExport`. Any other exception, such as no rule set or no plan open, has no reason.
 */
export function respond(session: Session, request: DirectRequest): Response {
  const { id } = request;
  try {
    switch (request.type) {
      case "apply":
        return { id, type: "state", state: session.apply(request.changes) };
      case "preview":
        return { id, type: "hint", hint: session.preview(request.changes) };
      case "edit": {
        const state = session.edit(request.edit, request.names);
        return { id, type: "state", state, step: session.labelOf(request.edit, { de: request.names.de, en: request.names.en }) };
      }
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
      case "ruleSetRead": {
        const read = session.ruleSetRead(request.text);
        if (!read.ok) return { id, type: "ruleSetRefused", refusal: read.refusal };
        return "check" in read ? { id, type: "ruleSetRead", view: read.view, check: read.check } : { id, type: "ruleSetRead", view: read.view, refused: read.refused };
      }
      case "ruleSetCheck":
        return { id, type: "ruleSetCheck", ...session.ruleSetCheck(request.chosen) };
      case "ruleSetUpdate":
        return { id, type: "state", state: session.ruleSetUpdate(request.chosen) };
      case "ruleSetText":
        return { id, type: "ruleSetText", ...session.ruleSetText(request.choice) };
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
      case "previewYear":
        return { id, type: "state", state: session.previewYear(request.year) };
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
      case "dayByHand":
        return { id, type: "dayByHand", dayByHand: session.dayByHand(request.day) };
      case "byHandList":
        return { id, type: "byHandList", list: session.byHandList() };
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
      case "editRuleSet":
        return { id, type: "opened", opened: session.editRuleSet(request.year) };
      case "next":
        return { id, type: "nextFile", ...session.next(request.setup, request.include) };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof BuildError) return { id, type: "failed", message, reason: error.reason };
    if (error instanceof EditError) {
      return error.sourceId === undefined
        ? { id, type: "failed", message, edit: error.reason }
        : { id, type: "failed", message, edit: error.reason, sourceId: error.sourceId };
    }
    if (error instanceof SourceExportError) return { id, type: "failed", message, sourceExport: error.refusal };
    return { id, type: "failed", message };
  }
}
