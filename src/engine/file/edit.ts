// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { countries } from "../../data/holidays";
import type { PlanPeriod } from "../counting/types";
import { WEEKDAYS, dayFromYmd, type Weekday } from "../days";
import { UNITS_PER_DAY, checkUnits, type Units } from "../weight";
import { LIMITS } from "./limits";
import { freeSourceId, sourceDaysFit } from "./model";
import { isLocalRule, isMinUnit, isState } from "./read-contract";
import { checkPeriod } from "./read-plan";
import { readColor, readSource } from "./read-sources";
import { readTemplates } from "./read-templates";
import { Report } from "./report";
import { readText } from "./text";
import { compactBytes, writeSource, writeTemplate } from "./write";
import type { Color, FileContract, FilePlan, FileRegion, FileSource, OtherPlanRef, PlanFile, Template, TemplateImage, Text } from "./types";

/**
 * One edit of a plan's terms, calendar sources or templates. A `settings` edit changes the fields it has and keeps
 * the others: an empty `name` removes the contract's name, any other sets it in German and English alike, and a
 * `week` becomes the plan's one week entry, from the first day of the period (the edited one when `range` is
 * given too). A `templateReplace` keeps the template's id, origin, images and place; a `templateImages` replaces
 * its whole image list.
 */
export type PlanEdit =
  | {
      readonly kind: "settings";
      readonly name?: string;
      readonly state?: string;
      readonly options?: Readonly<Record<string, boolean>>;
      readonly week?: Readonly<Record<Weekday, Units>>;
      readonly minUnit?: Units;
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
  | { readonly kind: "templateImages"; readonly id: string; readonly images: readonly TemplateImage[] };

type OtherPlanSource = Extract<FileSource, { type: "otherPlan" }>;

/**
 * Why an edit is refused, for the dialog to name. The settings: `range`, `allowance`, `minUnit`, `week`, `state`,
 * `options` and `name` (also a source's name). The limits: `sources`, `entries` (of one source), `except` (of one
 * entry) and `sourceDays` (in the period's computation window). `source` for an added, replaced or recoloured
 * source the reader would drop or report on. `unknownSource` for an id that isn't in the plan. The templates:
 * `templates` for a template over the limit of templates, `template` for an added or edited template the reader
 * would drop or report on, one of its images included, `unknownTemplate` for an id that isn't in the plan, and
 * `fileBytes` for a template edit after which the file, even written without indentation, would be larger than the
 * reader takes and larger than before.
 */
export type EditFailure =
  | "range"
  | "allowance"
  | "minUnit"
  | "week"
  | "state"
  | "options"
  | "name"
  | "sources"
  | "entries"
  | "except"
  | "sourceDays"
  | "source"
  | "unknownSource"
  | "templates"
  | "template"
  | "unknownTemplate"
  | "fileBytes";

/** The RangeError of a refused edit, with the reason the dialog names. */
export class EditError extends RangeError {
  readonly reason: EditFailure;

  constructor(reason: EditFailure, message: string) {
    super(message);
    this.name = "EditError";
    this.reason = reason;
  }
}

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
function editedRegion(region: FileRegion, state: string | undefined, options: Readonly<Record<string, boolean>> | undefined): FileRegion {
  const country = Object.hasOwn(countries, region.country) ? countries[region.country] : undefined;
  if (country === undefined) refuse("state", `Unknown country ${region.country}`);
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
    nextContract = { ...nextContract, week: [{ from: dayFromYmd(range.from.year, range.from.month, 1), required }] };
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
  const next = { ...file, templates };
  const bytes = compactBytes(next);
  if (bytes > LIMITS.fileBytes && bytes > compactBytes(file)) refuse("fileBytes", `The file would be larger than ${String(LIMITS.fileBytes)} bytes`);
  return next;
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
 * `file` itself. Throws an EditError for a refused edit, with `file` unchanged, and a plain RangeError for a move
 * to a place outside the list.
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
  }
}
