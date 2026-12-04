// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { countries } from "../../data/holidays";
import { periodBounds } from "../counting/plan";
import type { Part, PlanPeriod, RequiredOverride } from "../counting/types";
import { WEEKDAYS, dayFromYmd, type DayNumber, type Weekday } from "../days";
import { UNITS_PER_DAY, checkUnits, type Units } from "../weight";
import { EditError, type EditFailure } from "./edit-error";
import { LIMITS, textLength } from "./limits";
import { entryDays, freeSourceId, sourceDaysFit } from "./model";
import { isLocalRule, isMinUnit, isState } from "./read-contract";
import { checkPeriod } from "./read-plan";
import { readColor, readSource } from "./read-sources";
import { readTemplates } from "./read-templates";
import { Report } from "./report";
import { applyRuleSetUpdate } from "./rule-set-update";
import type { RowKey } from "./rule-set-diff";
import { readText } from "./text";
import { compactBytes, writeSource, writeTemplate } from "./write";
import type { Color, FileContract, FilePlan, FileRegion, FileSource, Note, OtherPlanRef, PlanFile, RuleSetFile, Template, TemplateImage, Text } from "./types";

/**
 * One edit of a plan's terms, calendar sources or templates. A `settings` edit changes the fields it has and keeps
 * the others: an empty `name` removes the contract's name, any other sets it in German and English alike, and a
 * `week` becomes the plan's one week entry, from `weekFrom` or else the first day of the period (the edited one
 * when `range` is given too). A `state` of `null` removes the state and the local rules, leaving the country alone:
 * it is for a rule set, and the worker keeps it from a plan (the engine can't tell the two apart). A `templateReplace` keeps the template's id, origin, images and place; a `templateImages` replaces
 * its whole image list. A `ruleSetUpdate` applies the rows of the plan's difference with `ruleSet` whose keys are
 * in `chosen` (`applyRuleSetUpdate` in `rule-set-update.ts`). A `note` sets the note of `day` to `text` trimmed at both
 * ends, or removes it when `text` is `null` or trims to nothing; it refuses a text over 2000 code points (`text`), a
 * 2001st note (`notes`) and a note set outside the period (`outsidePeriod`). An `override` sets the required work of
 * `day` to `required` units with the free time at `part` (the end when not given; none for 0 and 480), or removes the
 * override when `required` is `null`; it refuses a value outside 0 … 480 units or a part other than start and end
 * (`units`), a 2001st override (`overrides`) and an override set outside the period (`outsidePeriod`). Both remove
 * outside the period too, and both refuse with `fileBytes` as the template edits do. A `needException` takes `day`
 * out of the time-off needs `sourceIds`: of each, it removes the date entries of `day` and adds `day` to the `except`
 * of every match entry that covers it (`entryDays`, the expansion the counting uses), writing `except` sorted and
 * without duplicates; it refuses an id the plan doesn't have (`unknownSource`), a source of another type than
 * `needed` (`source`), an entry's 401st `except` date (`except`, with the id of the first named source that has such
 * an entry as the error's `sourceId`) and, as the template edits do, `fileBytes`. A `needExceptionRemove` takes `day` out of the `except` of every match entry of the time-off need `sourceId` and
 * drops an `except` it leaves empty; it refuses an unknown id (`unknownSource`), a source of another type (`source`)
 * and sources whose days in the period's computation window would go over the limit (`sourceDays`). Both return
 * `file` itself when they change nothing.
 */
export type PlanEdit =
  | {
      readonly kind: "settings";
      readonly name?: string;
      readonly state?: string | null;
      readonly options?: Readonly<Record<string, boolean>>;
      readonly week?: Readonly<Record<Weekday, Units>>;
      readonly minUnit?: Units;
      readonly weekFrom?: DayNumber;
      readonly range?: PlanPeriod;
      readonly allowance?: Units;
    }
  | { readonly kind: "sourceRename"; readonly id: string; readonly name: string }
  | { readonly kind: "sourceColor"; readonly id: string; readonly color: Color }
  | { readonly kind: "sourceVisible"; readonly id: string; readonly visible: boolean }
  | { readonly kind: "sourceMove"; readonly id: string; readonly to: number }
  | { readonly kind: "sourceRemove"; readonly id: string }
  | { readonly kind: "sourceAdd"; readonly source: FileSource }
  | { readonly kind: "sourceReplace"; readonly id: string; readonly plan: OtherPlanRef; readonly entries: OtherPlanSource["entries"] }
  | { readonly kind: "templateAdd"; readonly template: Template }
  | { readonly kind: "templateReplace"; readonly id: string; readonly typ: string; readonly api: number; readonly typst: string; readonly name: Text }
  | { readonly kind: "templateRemove"; readonly id: string }
  | { readonly kind: "templateImages"; readonly id: string; readonly images: readonly TemplateImage[] }
  | { readonly kind: "ruleSetUpdate"; readonly ruleSet: RuleSetFile; readonly chosen: readonly RowKey[] }
  | { readonly kind: "note"; readonly day: DayNumber; readonly text: string | null }
  | { readonly kind: "override"; readonly day: DayNumber; readonly required: Units | null; readonly part?: Part }
  | { readonly kind: "needException"; readonly day: DayNumber; readonly sourceIds: readonly string[] }
  | { readonly kind: "needExceptionRemove"; readonly day: DayNumber; readonly sourceId: string };

type OtherPlanSource = Extract<FileSource, { type: "otherPlan" }>;

export { EditError, type EditFailure } from "./edit-error";

function refuse(reason: EditFailure, message: string): never {
  throw new EditError(reason, message);
}

/** Runs a check of another module and turns its RangeError into an EditError with `reason`. */
function guard(reason: EditFailure, check: () => void): void {
  try {
    check();
  } catch (error) {
    if (error instanceof RangeError) refuse(reason, error.message);
    throw error;
  }
}

/** Whether the reader loads `text` as a short text without a report entry. */
function isShortText(text: string): boolean {
  const report = new Report();
  readText(text, "text", LIMITS.shortText, report, "text");
  return report.entries.length === 0;
}

/**
 * `region` with the edited state and local rules. A state must be one of the country's regions. The local rules
 * must apply in the resulting state: the edited ones, of which only those set to true are kept, or else the
 * region's own.
 */
function editedRegion(region: FileRegion, state: string | null | undefined, options: Readonly<Record<string, boolean>> | undefined): FileRegion {
  const country = Object.hasOwn(countries, region.country) ? countries[region.country] : undefined;
  if (country === undefined) refuse("state", `Unknown country ${region.country}`);
  if (state === null) return region.state === undefined && region.options === undefined ? region : { country: region.country };
  if (state !== undefined && !isState(country, state)) refuse("state", `Unknown state ${state}`);
  const nextState = state ?? region.state;
  const checked = options ?? region.options ?? {};
  // The page hands in what its controls hold; a value that isn't a boolean is refused, not taken as false.
  for (const [key, flag] of Object.entries(checked as Readonly<Record<string, unknown>>)) {
    if (!isLocalRule(country, nextState, key)) refuse("options", `The local rule ${key} does not apply in ${nextState ?? "this country"}`);
    if (typeof flag !== "boolean") refuse("options", `The local rule ${key} must be true or false`);
  }
  const chosen = options === undefined ? undefined : Object.entries(options).filter(([, flag]) => flag);
  const nextOptions = chosen === undefined ? region.options : chosen.length > 0 ? Object.fromEntries(chosen) : undefined;
  // Options that mean the region's own, false flags aside, keep the region object, so the contract stays too.
  if (nextState === region.state && sameFlags(nextOptions, region.options)) return region;
  return {
    country: region.country,
    ...(nextState === undefined ? {} : { state: nextState }),
    ...(nextOptions === undefined ? {} : { options: nextOptions }),
  };
}

/** Whether two sets of local rules turn on the same rules; a rule set to false counts as absent. */
function sameFlags(a: Readonly<Record<string, boolean>> | undefined, b: Readonly<Record<string, boolean>> | undefined): boolean {
  const on = (flags: Readonly<Record<string, boolean>> | undefined): string[] =>
    Object.entries(flags ?? {})
      .filter(([, flag]) => flag)
      .map(([key]) => key)
      .sort();
  const [left, right] = [on(a), on(b)];
  return left.length === right.length && left.every((key, i) => key === right[i]);
}

function withName(contract: FileContract, name: string): FileContract {
  if (name !== "") return { ...contract, name: { de: name, en: name } };
  const copy: { -readonly [K in keyof FileContract]?: FileContract[K] } = { ...contract };
  delete copy.name;
  return copy as FileContract;
}

function editSettings(file: PlanFile, edit: Extract<PlanEdit, { kind: "settings" }>): PlanFile {
  const { contract, plan } = file;
  const range = edit.range ?? plan.range;
  if (edit.name !== undefined && edit.name !== "" && !isShortText(edit.name)) refuse("name", "The name is not a valid text");
  const region = edit.state === undefined && edit.options === undefined ? contract.region : editedRegion(contract.region, edit.state, edit.options);
  const { week } = edit;
  if (week !== undefined) guard("week", () => { for (const weekday of WEEKDAYS) checkUnits(week[weekday], `The required work on ${weekday}`); });
  if (edit.minUnit !== undefined && !isMinUnit(edit.minUnit)) refuse("minUnit", "The smallest leave unit must be a whole number of units that divides a day");
  if (edit.range !== undefined) guard("range", () => { checkPeriod(range); });
  const { allowance } = edit;
  if (allowance !== undefined && (!Number.isInteger(allowance) || allowance < 0 || allowance > LIMITS.allowanceDays * UNITS_PER_DAY)) {
    refuse("allowance", `The allowance must be a whole number of units from 0 to ${String(LIMITS.allowanceDays)} days`);
  }
  // A period may leave leave outside it, which the counting reports; its window must still hold the source days.
  // `planInput` expands the sources again, which is accepted: a constant factor on a rare edit.
  if (edit.range !== undefined && !sourceDaysFit(file.sources, range)) refuse("sourceDays", "The sources have too many days for this period");

  let nextContract = contract;
  if (edit.name !== undefined) nextContract = withName(nextContract, edit.name);
  if (region !== contract.region) nextContract = { ...nextContract, region };
  if (week !== undefined) {
    const required = Object.fromEntries(WEEKDAYS.map((weekday) => [weekday, week[weekday]])) as Record<Weekday, Units>;
    nextContract = { ...nextContract, week: [{ from: edit.weekFrom ?? dayFromYmd(range.from.year, range.from.month, 1), required }] };
  }
  if (edit.minUnit !== undefined) nextContract = { ...nextContract, minUnit: edit.minUnit };
  let nextPlan: FilePlan = plan;
  if (edit.range !== undefined) nextPlan = { ...nextPlan, range: edit.range };
  if (allowance !== undefined) nextPlan = { ...nextPlan, allowance };
  return { ...file, contract: nextContract, plan: nextPlan };
}

/** The index of the source `id` in `file`; refuses an id the plan doesn't have. */
function sourceIndex(file: PlanFile, id: string): number {
  const index = file.sources.findIndex((source) => source.id === id);
  if (index < 0) refuse("unknownSource", `The plan has no source ${id}`);
  return index;
}

/** `file` with the source at `index` replaced by `source`; the other sources stay the same objects. */
function withSource(file: PlanFile, index: number, source: FileSource): PlanFile {
  const sources = file.sources.slice();
  sources[index] = source;
  return { ...file, sources };
}

/** Refuses entries over the limit of entries per source or of `except` dates per entry. */
function checkEntries(entries: FileSource["entries"]): void {
  if (entries.length > LIMITS.entriesPerSource) refuse("entries", `A source may have at most ${String(LIMITS.entriesPerSource)} entries`);
  for (const entry of entries as readonly unknown[]) {
    if (typeof entry === "object" && entry !== null && "except" in entry && Array.isArray(entry.except) && entry.except.length > LIMITS.exceptPerEntry) {
      refuse("except", `An entry may have at most ${String(LIMITS.exceptPerEntry)} except dates`);
    }
  }
}

/**
 * Refuses a source the reader would drop or report on: the writer writes it, and the reader's own source check
 * reads it back. A source the writer can't write is refused the same way.
 */
function checkSource(source: FileSource): FileSource {
  let written: unknown;
  try {
    written = writeSource(source, true);
  } catch (error) {
    if (error instanceof Error) refuse("source", `The source can't be written: ${error.message}`);
    throw error;
  }
  const report = new Report();
  const read = readSource(written, "source", "plan", new Set(), report);
  if (read === undefined || report.entries.length > 0) refuse("source", "The source is not one the reader loads as it is");
  return read.source;
}

/** The colour as the reader reads it; refuses a colour the reader's colour check would drop. */
function checkColor(color: Color): Color {
  const report = new Report();
  const read = readColor(color, "color", report, "color");
  if (read === undefined || report.entries.length > 0) refuse("source", "The colour is not one the reader loads");
  return read;
}

/** `file` with `sources`, refused when their days in the period's computation window go over the limit. */
function withSources(file: PlanFile, sources: readonly FileSource[]): PlanFile {
  // `planInput` expands the sources again when the session builds the counting input. Expanding them twice is
  // accepted: a constant factor on an edit that is rare, against a second path that would have to match this one.
  if (!sourceDaysFit(sources, file.plan.range)) refuse("sourceDays", "The sources have too many days for this period");
  return { ...file, sources };
}

/** The index of the template `id` in `file`; refuses an id the plan doesn't have. */
function templateIndex(file: PlanFile, id: string): number {
  const index = file.templates.findIndex((template) => template.id === id);
  if (index < 0) refuse("unknownTemplate", `The plan has no template ${id}`);
  return index;
}

/**
 * Refuses a template the reader would drop or report on, as the reader reads it among `others`, the plan's other
 * templates: an id one of them has, or the template as the writer writes it and the reader's `readTemplates` reads
 * it back with any report entry, a dropped image included. Only the edited template is read, since the reader
 * checks each template apart but for its id. Returns the template the reader reads back.
 */
function checkTemplate(template: Template, others: readonly Template[]): Template {
  if (others.some((other) => other.id === template.id)) refuse("template", `The plan has a template ${template.id} already`);
  let written: unknown;
  try {
    written = writeTemplate(template, true);
  } catch (error) {
    if (error instanceof Error) refuse("template", `The template can't be written: ${error.message}`);
    throw error;
  }
  const report = new Report();
  const [read] = readTemplates([written], "templates", "plan", report);
  if (read === undefined || report.entries.length > 0) refuse("template", "The template is not one the reader loads as it is");
  return read;
}

/**
 * `file` with `templates`, refused when the file, written without indentation, the smallest form the writer writes,
 * would be larger than the reader takes and larger than before: a saved file must open again, and an edit that
 * doesn't grow a file already over the limit, such as one from another tool, makes it no worse.
 */
function withTemplates(file: PlanFile, templates: readonly Template[]): PlanFile {
  return checkedSize(file, { ...file, templates });
}

/**
 * `next`, refused when it, written without indentation, the smallest form the writer writes, would be larger than
 * the reader takes and larger than `file`: a saved file must open again, and an edit that doesn't grow a file
 * already over the limit, such as one from another tool, makes it no worse.
 */
function checkedSize(file: PlanFile, next: PlanFile): PlanFile {
  const bytes = compactBytes(next);
  if (bytes > LIMITS.fileBytes && bytes > compactBytes(file)) refuse("fileBytes", `The file would be larger than ${String(LIMITS.fileBytes)} bytes`);
  return next;
}

/**
 * `list`, sorted by day with at most one entry per day, with the entry of `day` replaced by `entry`, added at its
 * place, or removed when `entry` is undefined. Refuses an entry set outside the period of `file` and an entry added
 * to a list of `limit` entries, with `reason`. Returns `list` itself when there is nothing to remove.
 */
function withDayEntry<T extends { readonly day: DayNumber }>(
  file: PlanFile, list: readonly T[], day: DayNumber, entry: T | undefined, limit: number, reason: EditFailure,
): readonly T[] {
  const index = list.findIndex((item) => item.day >= day);
  const at = index < 0 ? list.length : index;
  const exists = list[at]?.day === day;
  if (entry === undefined) return exists ? [...list.slice(0, at), ...list.slice(at + 1)] : list;
  const bounds = periodBounds(file.plan.range);
  if (day < bounds.from || day > bounds.to) refuse("outsidePeriod", "Only a day in the plan period can be set");
  if (!exists && list.length >= limit) refuse(reason, `A plan may have at most ${String(limit)} ${reason}`);
  return [...list.slice(0, at), entry, ...list.slice(exists ? at + 1 : at)];
}

function editNote(file: PlanFile, edit: Extract<PlanEdit, { kind: "note" }>): PlanFile {
  const text = edit.text?.trim() ?? "";
  if (textLength(text) > LIMITS.longText) refuse("text", `A note may have at most ${String(LIMITS.longText)} characters`);
  const entry: Note | undefined = text === "" ? undefined : { day: edit.day, text };
  const notes = withDayEntry(file, file.plan.notes, edit.day, entry, LIMITS.notes, "notes");
  if (notes === file.plan.notes) return file;
  const next = { ...file, plan: { ...file.plan, notes } };
  // A removal makes the file smaller.
  return entry === undefined ? next : checkedSize(file, next);
}

function editOverride(file: PlanFile, edit: Extract<PlanEdit, { kind: "override" }>): PlanFile {
  const { day, required, part } = edit;
  if (required !== null) guard("units", () => { checkUnits(required, "The required work"); });
  // The page hands in what its controls hold; a part that isn't one of the two is refused, not taken as the end.
  if (part !== undefined && part !== "start" && part !== "end") refuse("units", "The free part must be start or end");
  let entry: RequiredOverride | undefined;
  if (required !== null) entry = required === 0 || required === UNITS_PER_DAY ? { day, required } : { day, required, part: part ?? "end" };
  const overrides = withDayEntry(file, file.plan.overrides, day, entry, LIMITS.overrides, "overrides");
  if (overrides === file.plan.overrides) return file;
  const next = { ...file, plan: { ...file.plan, overrides } };
  return entry === undefined ? next : checkedSize(file, next);
}

type SourceEntry = FileSource["entries"][number];

/** `entry` with `except` as its exceptions, sorted and without duplicates; without the key when there are none. */
function withExcept(entry: SourceEntry, except: readonly DayNumber[]): SourceEntry {
  const copy = { ...entry } as Record<string, unknown>;
  if (except.length === 0) delete copy["except"];
  else copy["except"] = [...new Set(except)].sort((a, b) => a - b);
  return copy as unknown as SourceEntry;
}

/** `file` with the entries of the sources in `changed`, by index; the other sources stay the same objects. */
function withEntries(file: PlanFile, changed: ReadonlyMap<number, readonly SourceEntry[]>): PlanFile {
  if (changed.size === 0) return file;
  const sources = file.sources.map((source, index) => {
    const entries = changed.get(index);
    return entries === undefined ? source : ({ ...source, entries } as FileSource);
  });
  return { ...file, sources };
}

function editNeedException(file: PlanFile, edit: Extract<PlanEdit, { kind: "needException" }>): PlanFile {
  const { day } = edit;
  const indexes = [...new Set(edit.sourceIds)].map((id) => sourceIndex(file, id));
  for (const index of indexes) {
    const source = file.sources[index] as FileSource;
    if (source.type !== "needed") refuse("source", `The source ${source.id} is not a time-off need`);
  }
  const changed = new Map<number, readonly SourceEntry[]>();
  for (const index of indexes) {
    const source = file.sources[index] as FileSource;
    let touched = false;
    const entries: SourceEntry[] = [];
    for (const entry of source.entries as readonly SourceEntry[]) {
      if (entryDays(entry, day, day).length === 0) {
        entries.push(entry);
        continue;
      }
      touched = true;
      // A date entry of the day goes; a match entry that covers it gets the day among its exceptions.
      if ("date" in entry) continue;
      const except = entry.except ?? [];
      if (except.length >= LIMITS.exceptPerEntry) {
        throw new EditError("except", `An entry of ${source.id} already has ${String(LIMITS.exceptPerEntry)} except dates`, source.id);
      }
      entries.push(withExcept(entry, [...except, day]));
    }
    if (touched) changed.set(index, entries);
  }
  if (changed.size === 0) return file;
  return checkedSize(file, withEntries(file, changed));
}

function editNeedExceptionRemove(file: PlanFile, edit: Extract<PlanEdit, { kind: "needExceptionRemove" }>): PlanFile {
  const { day } = edit;
  const index = sourceIndex(file, edit.sourceId);
  const source = file.sources[index] as FileSource;
  if (source.type !== "needed") refuse("source", `The source ${source.id} is not a time-off need`);
  let touched = false;
  const entries = (source.entries as readonly SourceEntry[]).map((entry) => {
    if ("date" in entry || entry.except?.includes(day) !== true) return entry;
    touched = true;
    return withExcept(entry, entry.except.filter((other) => other !== day));
  });
  if (!touched) return file;
  // Fewer dates make the file smaller, but the entry covers one day more, which may take the sources over their limit.
  return withSources(file, withEntries(file, new Map([[index, entries]])).sources);
}

/** `file` with the template at `index` replaced by `template`, checked as the reader would check it. */
function withTemplate(file: PlanFile, index: number, template: Template): PlanFile {
  const templates = file.templates.slice();
  templates[index] = checkTemplate(template, file.templates.filter((_, i) => i !== index));
  return withTemplates(file, templates);
}

function moved(file: PlanFile, id: string, to: number): PlanFile {
  const index = sourceIndex(file, id);
  if (!Number.isInteger(to) || to < 0 || to >= file.sources.length) throw new RangeError(`No place ${String(to)} among the sources`);
  if (to === index) return file;
  const sources = file.sources.slice();
  const [source] = sources.splice(index, 1);
  sources.splice(to, 0, source as FileSource);
  return { ...file, sources };
}

/**
 * `file` with `edit` applied, checked as the reader would check the result: it refuses what the reader would
 * refuse; leave outside the period or off the smallest leave unit stays, and the counting reports it. A `state`
 * without `options` is refused when the plan's local rules don't apply in the new state, so the settings dialog
 * sends both. The new file shares every part the edit leaves alone with `file`, down to the untouched sources;
 * an added or replaced source is the one the reader reads back from it. A move of a source to its own place returns
 * `file` itself. A `ruleSetUpdate` takes the rule set's parts as they are, since the reader has read them, and
 * shares the plan's `plan`. Throws an EditError for a refused edit, with `file` unchanged, and a plain RangeError
 * for a move to a place outside the list.
 */
export function applyEdit(file: PlanFile, edit: PlanEdit): PlanFile {
  switch (edit.kind) {
    case "settings":
      return editSettings(file, edit);
    case "sourceRename": {
      const index = sourceIndex(file, edit.id);
      if (edit.name === "" || !isShortText(edit.name)) refuse("name", "The name is not a valid text");
      return withSource(file, index, { ...(file.sources[index] as FileSource), name: edit.name });
    }
    case "sourceColor": {
      const index = sourceIndex(file, edit.id);
      const color = checkColor(edit.color);
      return withSource(file, index, { ...(file.sources[index] as FileSource), color });
    }
    case "sourceVisible": {
      const index = sourceIndex(file, edit.id);
      return withSource(file, index, { ...(file.sources[index] as FileSource), visible: edit.visible });
    }
    case "sourceMove":
      return moved(file, edit.id, edit.to);
    case "sourceRemove": {
      const index = sourceIndex(file, edit.id);
      return { ...file, sources: file.sources.filter((_, i) => i !== index) };
    }
    case "sourceAdd": {
      if (file.sources.length >= LIMITS.sources) refuse("sources", `A plan may have at most ${String(LIMITS.sources)} sources`);
      if (edit.source.name === "") refuse("name", "A source needs a name");
      checkEntries(edit.source.entries);
      const id = freeSourceId(file, edit.source.id);
      const source = id === edit.source.id ? edit.source : { ...edit.source, id };
      return withSources(file, [...file.sources, checkSource(source)]);
    }
    case "sourceReplace": {
      const index = sourceIndex(file, edit.id);
      const source = file.sources[index] as FileSource;
      if (source.type !== "otherPlan") refuse("unknownSource", `The source ${edit.id} is not leave from another plan`);
      checkEntries(edit.entries);
      const replaced: FileSource = { ...source, plan: edit.plan, entries: edit.entries };
      const sources = file.sources.slice();
      sources[index] = checkSource(replaced);
      return withSources(file, sources);
    }
    case "templateAdd": {
      if (file.templates.length >= LIMITS.templates) refuse("templates", `A plan may have at most ${String(LIMITS.templates)} templates`);
      return withTemplates(file, [...file.templates, checkTemplate(edit.template, file.templates)]);
    }
    case "templateReplace": {
      const index = templateIndex(file, edit.id);
      const { typ, api, typst, name } = edit;
      return withTemplate(file, index, { ...(file.templates[index] as Template), typ, api, typst, name });
    }
    case "templateRemove": {
      const index = templateIndex(file, edit.id);
      return { ...file, templates: file.templates.filter((_, i) => i !== index) };
    }
    case "templateImages": {
      const index = templateIndex(file, edit.id);
      return withTemplate(file, index, { ...(file.templates[index] as Template), images: edit.images });
    }
    case "ruleSetUpdate":
      return applyRuleSetUpdate(file, edit.ruleSet, new Set(edit.chosen));
    case "note":
      return editNote(file, edit);
    case "override":
      return editOverride(file, edit);
    case "needException":
      return editNeedException(file, edit);
    case "needExceptionRemove":
      return editNeedExceptionRemove(file, edit);
  }
}
