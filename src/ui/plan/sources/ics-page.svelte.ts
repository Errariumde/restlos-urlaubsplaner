// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the Kalenderquellen dialog's iCal import page (docs/dev/en/reference/calendar-sources.md, "iCal
// import"): the first read of a picked file, the groups with their choices kept by name for the page's lifetime,
// the meaning of the events, the half-day times, the months and the zone with their re-reads, the new source's
// name and colour, and the add. A file read in this dialog can be shown again for another source from it, with the
// groups added from it unchecked.
import { SvelteMap } from "svelte/reactivity";
import type { Problem } from "../../../engine/counting/plan.ts";
import type { PlanPeriod, YearMonth } from "../../../engine/counting/types.ts";
import { MIN_YEAR } from "../../../engine/days.ts";
import type { EditFailure } from "../../../engine/file/edit.ts";
import { DEFAULT_HALVES, type IcsExtent, type IcsHalves, type IcsSkip, type IcsTimes } from "../../../engine/file/ics.ts";
import type { IcsChoice, IcsChoiceExtent, IcsSourceType } from "../../../engine/file/ics-source.ts";
import { LIMITS } from "../../../engine/file/limits.ts";
import { UNITS_PER_DAY, type Units } from "../../../engine/weight.ts";
import type { Translate } from "../../calendar/label.ts";
import { fullDayLine, HalfTimesState, type HalfFields, type TimeErrors } from "../../half-days/half-times.svelte.ts";
import { HALF_FIELDS, halfMinutes, type HalfField } from "../../half-days/half-times.ts";
import { monthIndex, presetMonths, yearsAround, type MonthsError, type MonthsWindow } from "../../export/months.ts";
import { formatClock, formatDate, formatDays, formatList, formatNumber } from "../../i18n/format.ts";
import type { Locale } from "../../i18n/locale.ts";
import type { IcsAddSetup, IcsGroupView, IcsReadOptions, IcsReadOutcome, SourceMeta } from "../../worker/protocol.ts";
import type { SourceResult } from "./results.ts";
import { freeSlot, type NameError, type PickedFile, type SourcesPage } from "./sources.svelte.ts";

export interface IcsPageDeps {
  /** The plan's sources, as they are now. */
  readonly sources: () => readonly SourceMeta[];
  /** The plan's smallest leave unit: Pflichturlaub offers half days only where it divides a half day. */
  readonly minUnit: () => Units;
  /** The problems of the plan as it is now, for the days an added need still lacks time off. */
  readonly problems: () => readonly Problem[];
  /** The plan period, which the months start from. */
  readonly period: () => PlanPeriod | undefined;
  /** The device's time zone, which the zone starts at. */
  readonly zone: () => string;
  /** `app.halves`: the half-day times a file is first read with. */
  readonly halves: () => IcsHalves;
  /** Keeps four valid half-day times in `app.halves`. */
  readonly setHalves: (halves: IcsHalves) => void;
  /** `app.icsRead`: with `text` a file's first read, without it a re-read of the last read's text. */
  readonly read: (options: IcsReadOptions) => Promise<IcsReadOutcome | undefined>;
  /** `app.icsAdd`: true once the state updated, else the reason or false. */
  readonly add: (choices: readonly IcsChoice[], setup: IcsAddSetup, names: { readonly de: string; readonly en: string }) => Promise<boolean | EditFailure>;
  readonly t: Translate;
  readonly locale: () => Locale;
  /**
   * The document on screen is a rule set: no "Freizeit nötig", texts that don't address the employee, and no
   * pointer to "Urlaub aus anderem Plan…". A plan without it.
   */
  readonly ruleSet?: () => boolean;
}

/** A meaning's radio: its value, its label and its hint. */
export interface IcsTypeOption {
  readonly value: IcsSourceType;
  readonly label: string;
  readonly hint: string;
}

/** A group's checkbox and its extent when the user chose one; kept by the group's name. */
export interface IcsChoiceState {
  readonly checked: boolean;
  readonly extent?: IcsChoiceExtent;
  readonly byHand: boolean;
}

/** The two lists of groups: the all-day ones and the ones with a time. */
export type IcsListKind = "allDay" | "timed";

/** A control of the page that takes the focus: "months" is the month select with the months' error, "times" the first time field. */
export type IcsFocus = "heading" | "type" | "group" | "name" | "months" | "times";

/** The meanings, in the order the page offers them. */
export const ICS_TYPES: readonly IcsSourceType[] = ["info", "needed", "holiday", "paidClosure", "mandatory"];

/** The extents, in the order the page offers them; a group of a source's file has "Wie exportiert" before them. */
const EXTENTS: readonly IcsExtent[] = ["full", "start", "end"];
const EXPORTED_EXTENTS: readonly IcsChoiceExtent[] = ["exported", ...EXTENTS];

/** The meanings whose entries have an extent. */
const EXTENT_TYPES: ReadonlySet<IcsSourceType> = new Set(["holiday", "mandatory", "needed"]);

/** The names a skip line lists, at most. */
const SKIP_NAMES = 5;

/** The bytes of a megabyte as the size texts count it, so `LIMITS.icsBytes` is 5 MB. */
export const MEBIBYTE = 1_048_576;

/** How long a read runs before the live line says that the file is being read. */
const NOTICE_MS = 500;

/** What a read is made with besides the text. */
interface ReadSettings {
  readonly zone: string;
  readonly from: YearMonth;
  readonly to: YearMonth;
  readonly halves: IcsHalves;
}

/** A re-read as it was sent: its options, the page's showing and the text it read again. */
interface SentRead {
  readonly settings: ReadSettings;
  readonly visit: number;
  readonly text: number;
  /** Sent as the page showed, for times another tab changed: an answer that changes no group says nothing. */
  readonly quiet: boolean;
}

/** A file read in this dialog: what the page shows of it, kept for another source from it. */
interface KeptRead {
  readonly file: string;
  readonly calendarName: string | undefined;
  /** The file is a calendar file of restlos. */
  readonly own: boolean;
  readonly groups: readonly IcsGroupView[];
  readonly skipped: readonly IcsSkip[];
  readonly settings: ReadSettings;
}

/** The two half-day times are the same, by value. */
function sameHalves(a: IcsHalves, b: IcsHalves): boolean {
  const at = halfMinutes(a);
  const other = halfMinutes(b);
  return HALF_FIELDS.every((field) => at[field] === other[field]);
}

/** The file's name without its `.ics` extension. */
function baseName(file: string): string {
  return file.replace(/\.ics$/i, "");
}

/** The extent a group starts at: "Wie exportiert" for a group of a source's file, else the suggested one, else a full day. */
function suggestedExtent(group: IcsGroupView): IcsChoiceExtent {
  return group.exported === undefined ? (group.suggested ?? "full") : "exported";
}

export class IcsPageState implements MonthsWindow {
  readonly #deps: IcsPageDeps;
  readonly #list: SourcesPage;
  readonly #halfTimes: HalfTimesState;

  /** The name of the file the page shows. */
  file = $state("");
  calendarName = $state<string | undefined>();
  /** The file is a calendar file of restlos, which the page notes. */
  own = $state(false);
  groups = $state.raw<readonly IcsGroupView[]>([]);
  skipped = $state.raw<readonly IcsSkip[]>([]);
  /** Each group's checkbox and hand-chosen extent, by the group's name, independent of the meaning. */
  readonly choices: Map<string, IcsChoiceState> = new SvelteMap();
  /** "Was bedeuten diese Termine?", without a preselection. */
  type = $state<IcsSourceType | undefined>();
  name = $state("");
  nameError = $state<NameError | undefined>();
  /** The colour radio's value, `accent-N`. */
  color = $state("accent-1");
  typeError = $state<string | undefined>();
  groupError = $state<string | undefined>();
  /** Where the focus goes next; the page moves it once it updated, then clears it. */
  focus = $state<IcsFocus | undefined>();
  /** The page shows a file for another source from it: the groups added from it start unchecked. */
  second = $state(false);
  /** "Termine aus diesen Monaten": the first and the last month of the read window. */
  from = $state.raw<YearMonth>({ year: MIN_YEAR, month: 1 });
  to = $state.raw<YearMonth>({ year: MIN_YEAR, month: 1 });
  monthsError = $state<MonthsError | undefined>();
  /** "Hinzufügen" found no group: the no-events line shows as the first month's error until the months change. */
  noneError = $state(false);
  /** "Zeitzone für Termine mit Uhrzeit". */
  zone = $state("");
  /** A re-read runs: "Hinzufügen" is disabled and the groups are busy. */
  reading = $state(false);

  /** The read showed a group of expanded repeats or events outside the months: the months stay for the page. */
  #monthsSeen = $state(false);
  /** The read showed a group with a time: the zone stays for the page. */
  #timedSeen = $state(false);
  /** What "Alle" or "Keine" of a list last set, which a group new in a re-read starts as. */
  #bulk: Partial<Record<IcsListKind, boolean>> = {};
  /** The newest options a re-read waits with while another read runs; cleared when the page goes or shows again. */
  #waiting: ReadSettings | undefined;
  /** The waiting read was sent as the page showed. */
  #waitingQuiet = false;
  /** Counts the page's showings: a refusal shows only on the showing that sent it, and fields change only on another. */
  #visit = 0;
  /** Counts the reads with a text: a re-read's answer counts only for the text it read again. */
  #text = 0;
  /** The last file this dialog read with groups. */
  #kept = $state.raw<KeptRead | undefined>();
  /** The half-day times of the newest read the page sent or keeps waiting, or of the kept read when it shows. */
  #asked: IcsHalves | undefined;
  /** The groups of the kept file added in this dialog, with the name of the source each went into. */
  readonly #added = new SvelteMap<string, string>();
  /** The user typed in the name field, so the name no longer follows the meaning. */
  #nameEdited = false;
  /** The add button that opened the page, which gets the focus back on "Abbrechen". */
  #opener: "ics" | "again" = "ics";
  /** An add in flight: a second press waits for nothing and sends nothing. */
  #adding = false;

  constructor(deps: IcsPageDeps, list: SourcesPage) {
    this.#deps = deps;
    this.#list = list;
    this.#halfTimes = new HalfTimesState(deps);
  }

  /** Every opening of the dialog starts afresh: a file read before isn't offered again. */
  reset(): void {
    this.#waiting = undefined;
    this.#kept = undefined;
    this.#asked = undefined;
    this.#added.clear();
    this.focus = undefined;
  }

  /** The document on screen is a rule set. */
  get #ruleSet(): boolean {
    return this.#deps.ruleSet?.() ?? false;
  }

  /** The `doc` argument of the texts that differ for a rule set. */
  get #doc(): "ruleSet" | "plan" {
    return this.#ruleSet ? "ruleSet" : "plan";
  }

  /** The meanings the page offers, in their order, with their hints: a rule set has no "Freizeit nötig". */
  get typeOptions(): readonly IcsTypeOption[] {
    const doc = this.#doc;
    return ICS_TYPES.filter((type) => !(doc === "ruleSet" && type === "needed")).map((type) => ({
      value: type,
      label: this.#deps.t("sources.type", { type }),
      hint: this.#deps.t("sources.ics.typeHint", { type, doc }),
    }));
  }

  /** The hint under the months. */
  get monthsHint(): string {
    return this.#deps.t("sources.ics.monthsHint", { doc: this.#doc });
  }

  /** The heading, "Termine aus „{file}“". */
  get heading(): string {
    return this.#deps.t("sources.ics.heading", { file: this.file });
  }

  /** For a calendar file of restlos, the note that one's own leave from another plan belongs elsewhere. */
  get ownExport(): string | undefined {
    return this.own ? this.#deps.t("sources.ics.ownExport", { file: this.file, doc: this.#doc }) : undefined;
  }

  /** The file of "Weitere Quelle aus „{file}“…": after an add from it, while it has groups not added. */
  get againFile(): string | undefined {
    const kept = this.#kept;
    if (kept === undefined || this.#added.size === 0) return undefined;
    return kept.groups.some((group) => !this.#added.has(group.name)) ? kept.file : undefined;
  }

  /**
   * The picked file of "Aus iCal-Datei…": one over `LIMITS.icsBytes` is refused before it is read. A refusal, and a
   * file without a group and without events outside the read window, stay on the list with the reason at the top;
   * otherwise the import page shows the read. While the file is read, the add area is disabled and another pick
   * does nothing; an answer after a new opening of the dialog changes nothing.
   */
  async pick(file: PickedFile): Promise<void> {
    const ticket = this.#list.startPick();
    if (ticket === undefined) return;
    try {
      await this.#pick(file, ticket);
    } finally {
      this.#list.endPick(ticket);
    }
  }

  async #pick(file: PickedFile, ticket: number): Promise<void> {
    const refuse = (reason: string, details?: readonly string[]): void => {
      const max = formatNumber(LIMITS.icsBytes / MEBIBYTE, this.#deps.locale());
      this.#list.refuse(this.#deps.t("sources.ics.refused", { reason, file: file.name, max }), details);
    };
    if (file.size > LIMITS.icsBytes) {
      refuse("tooLarge");
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      if (this.#list.counts(ticket)) refuse("unreadable");
      return;
    }
    const period = this.#deps.period();
    if (period === undefined || !this.#list.counts(ticket)) return;
    const settings: ReadSettings = { ...presetMonths(period), zone: this.#deps.zone(), halves: this.#deps.halves() };
    this.#text++;
    const outcome = await this.#noticed(
      this.#deps.t("sources.ics.reading", { file: file.name }),
      () => this.#deps.read({ text, ...settings }),
      () => this.#list.counts(ticket),
    );
    if (outcome === undefined || !this.#list.counts(ticket)) return;
    // A read with text replaces the worker's kept read, also when it is refused.
    this.#kept = undefined;
    this.#added.clear();
    if (!outcome.ok) {
      // A rule set takes no plan's leave, so its refusal points to no way of adding one.
      refuse(outcome.refusal === "notIcs" && !this.#ruleSet && /\.urlaub\.json$/i.test(file.name) ? "plan" : outcome.refusal);
      return;
    }
    if (outcome.groups.length === 0 && !outcome.skipped.some((skip) => skip.reason === "outsideWindow")) {
      refuse("noEvents", this.skipLines(outcome.skipped));
      return;
    }
    this.#kept = { file: file.name, calendarName: outcome.calendarName, own: outcome.own === true, groups: outcome.groups, skipped: outcome.skipped, settings };
    this.#enter("ics");
  }

  /** "Weitere Quelle aus „{file}“…": the kept file again, without reading it again; nothing while a pick reads. */
  again(): void {
    if (this.againFile !== undefined && !this.#list.picking) this.#enter("again");
  }

  /** "Abbrechen" and Escape: back to the list, with the focus on the button that opened the page. */
  cancel(): void {
    this.#waiting = undefined;
    this.#visit++;
    this.#list.show("list");
    this.#list.focus = { adder: this.#opener };
  }

  #enter(opener: "ics" | "again"): void {
    const kept = this.#kept;
    if (kept === undefined) return;
    this.file = kept.file;
    this.calendarName = kept.calendarName;
    this.own = kept.own;
    this.groups = kept.groups;
    this.skipped = kept.skipped;
    this.second = this.#added.size > 0;
    this.#bulk = {};
    this.choices.clear();
    for (const group of kept.groups) this.choices.set(group.name, this.#startChoice(group));
    this.from = kept.settings.from;
    this.to = kept.settings.to;
    this.zone = kept.settings.zone;
    this.#halfTimes.reset();
    this.monthsError = undefined;
    this.noneError = false;
    this.#monthsSeen = false;
    this.#timedSeen = false;
    this.#see(kept.groups, kept.skipped);
    this.#waiting = undefined;
    this.#visit++;
    this.type = undefined;
    this.typeError = undefined;
    this.groupError = undefined;
    this.nameError = undefined;
    this.#nameEdited = false;
    this.name = this.#namePreset();
    this.color = freeSlot(this.#deps.sources());
    this.#opener = opener;
    this.#list.show("ics");
    this.focus = "heading";
    // The kept read may be of times another tab changed since, also while the page didn't show.
    this.#asked = kept.settings.halves;
    if (!sameHalves(kept.settings.halves, this.#deps.halves())) this.#reread(true);
  }

  /** The calendar's name, else the file's name without its extension. */
  get #calendar(): string {
    return this.calendarName?.trim() || baseName(this.file);
  }

  /** The name to start with: the calendar's; on a second pass "{calendar} – {type}" once a meaning is chosen. */
  #namePreset(): string {
    if (!this.second || this.type === undefined) return this.#calendar;
    return this.#deps.t("sources.ics.namePreset", { calendar: this.#calendar, type: this.#deps.t("sources.type", { type: this.type }) });
  }

  /** On a first pass, the notice that a source of the preset name exists. */
  get sameName(): string | undefined {
    if (this.second) return undefined;
    const name = this.#calendar;
    return this.#deps.sources().some((source) => this.#list.nameOf(source) === name) ? this.#deps.t("sources.ics.sameName", { name }) : undefined;
  }

  /** The groups in their lists: all-day first, then those with a time; empty lists left out. */
  get lists(): readonly { readonly kind: IcsListKind; readonly groups: readonly IcsGroupView[] }[] {
    const lists = [
      { kind: "allDay" as const, groups: this.groups.filter((group) => !group.timed) },
      { kind: "timed" as const, groups: this.groups.filter((group) => group.timed) },
    ];
    return lists.filter((list) => list.groups.length > 0);
  }

  /** The plan's unit allows half days. */
  get #halfDays(): boolean {
    return (UNITS_PER_DAY / 2) % this.#deps.minUnit() === 0;
  }

  /** The checked groups have an extent to choose: the meaning has one, and for Pflichturlaub the unit has half days. */
  get hasExtent(): boolean {
    return this.type !== undefined && EXTENT_TYPES.has(this.type) && !(this.type === "mandatory" && !this.#halfDays);
  }

  /** The line above the groups for Pflichturlaub in a plan without half days. */
  get wholeDays(): string | undefined {
    return this.type === "mandatory" && !this.#halfDays ? this.#deps.t("sources.ics.wholeDays", { doc: this.#doc }) : undefined;
  }

  checked(name: string): boolean {
    return this.choices.get(name)?.checked ?? false;
  }

  /** The extents the group's select offers: "Wie exportiert" first for a group of a source's file. */
  extentsOf(group: IcsGroupView): readonly IcsChoiceExtent[] {
    return group.exported === undefined ? EXTENTS : EXPORTED_EXTENTS;
  }

  /** The group's extent: the one chosen by hand, else "Wie exportiert" for a group of a source's file, else the suggested one, else a full day. */
  extentOf(group: IcsGroupView): IcsChoiceExtent {
    const choice = this.choices.get(group.name);
    const chosen = choice?.byHand ? choice.extent : undefined;
    if (chosen !== undefined && this.extentsOf(group).includes(chosen)) return chosen;
    return suggestedExtent(group);
  }

  /**
   * "Wie exportiert ({share})", with the share and part the group's events carry, "verschieden" when they differ, and
   * "nicht frei" for a holiday's share of nothing.
   */
  exportedLabel(group: IcsGroupView): string {
    const exported = group.exported;
    if (exported === undefined) return "";
    const { take, part } = exported;
    const kind = take === "mixed" || part === "mixed" ? "mixed" : take === UNITS_PER_DAY ? "full" : take === 0 ? "none" : (part ?? "other");
    return this.#deps.t("sources.ics.exportedExtent", { kind, share: take === "mixed" ? "" : formatDays(take, this.#deps.locale()) });
  }

  /**
   * The group's lines under its checkbox: its events, a timed group's times and, while it is unchecked, why it
   * isn't chosen, and where it went already.
   */
  lines(group: IcsGroupView): readonly string[] {
    const { t, locale } = this.#deps;
    const date = (day: number): string => formatDate(day, locale(), "short");
    const lines = [
      t("sources.ics.count", {
        count: group.count,
        number: formatNumber(group.count, locale()),
        repeats: group.expanded ? "expanded" : group.repeats ? "yes" : "no",
        same: group.first === group.last ? "yes" : "no",
        first: date(group.first),
        last: date(group.last),
      }),
    ];
    if (group.timed) {
      // Once checked, the line no longer says why the group starts unchecked.
      const checked = this.checked(group.name) ? "yes" : "no";
      lines.push(t("sources.ics.timedLine", { checked, times: group.times ? "yes" : "no", ...this.#times(group.times) }));
      const kind = this.#suggestion(group);
      if (kind !== undefined) lines.push(t("sources.ics.suggestion", { kind, ...this.#times(group.offHalf) }));
    }
    const source = this.#added.get(group.name);
    if (this.second && source !== undefined) lines.push(t("sources.ics.already", { name: source }));
    return lines;
  }

  #times(times: IcsTimes | undefined): { from: string; to: string } {
    const clock = (minutes: number): string => formatClock(minutes, this.#deps.locale());
    return times === undefined ? { from: "", to: "" } : { from: clock(times.from), to: clock(times.to) };
  }

  /** The half-day times of the read on screen. */
  get #halves(): IcsHalves {
    return this.#kept?.settings.halves ?? DEFAULT_HALVES;
  }

  /**
   * Why a timed group suggests no extent: its sample lies outside the half-day times or fits no half day, its events
   * suggest different extents, or its events have no times that fit a half day.
   */
  #suggestion(group: IcsGroupView): "outside" | "noHalf" | "mixed" | "none" | undefined {
    const off = group.offHalf;
    if (off !== undefined) return off.to <= this.#halves.morning.from || off.from >= this.#halves.afternoon.to ? "outside" : "noHalf";
    if (group.suggested !== undefined) return undefined;
    return group.times === undefined ? "none" : "mixed";
  }

  /** The lines of what the read didn't add, by reason; events outside the read window aren't among them. */
  skipLines(skipped: readonly IcsSkip[] = this.skipped): readonly string[] {
    const { t, locale } = this.#deps;
    // The skips come sorted by reason, so each reason's sum is one run of them.
    const sums: { reason: IcsSkip["reason"]; count: number; names: string[] }[] = [];
    for (const skip of skipped) {
      if (skip.reason === "outsideWindow") continue;
      let sum = sums.at(-1);
      if (sum?.reason !== skip.reason) {
        sum = { reason: skip.reason, count: 0, names: [] };
        sums.push(sum);
      }
      sum.count += skip.count;
      if (skip.name !== "") sum.names.push(skip.name);
    }
    return sums.map(({ reason, count, names }) => {
      const shown = names.slice(0, SKIP_NAMES);
      const more = names.length - shown.length;
      const list = more > 0 ? [...shown, t("sources.ics.more", { count: more, number: formatNumber(more, locale()) })] : shown;
      return t("sources.ics.skip", {
        reason,
        count,
        number: formatNumber(count, locale()),
        named: list.length > 0 ? "yes" : "no",
        names: formatList(list, locale()),
      });
    });
  }

  /** "Termine aus diesen Monaten" shows: the page showed a group of expanded repeats or events outside the months. */
  get monthsShown(): boolean {
    return this.#monthsSeen;
  }

  /** "Zeitzone für Termine mit Uhrzeit" shows: the page showed a group with a time. */
  get zoneShown(): boolean {
    return this.#timedSeen;
  }

  /** "Halbtagszeiten" shows: a group has a time, and the meaning has an extent with half days. */
  get halvesShown(): boolean {
    return this.#timedSeen && this.hasExtent;
  }

  /** "Standardzeiten" shows: a time field differs from the default times. */
  get defaultsShown(): boolean {
    return this.#halfTimes.defaultsShown;
  }

  /** The years the months offer: ten on either side of the preset months, and the chosen ones. */
  get years(): readonly number[] {
    return yearsAround(this.#deps.period(), this.from, this.to);
  }

  /** The months' line that counts the events outside them; none without such events. */
  get outsideLine(): string | undefined {
    const count = this.skipped.reduce((sum, skip) => (skip.reason === "outsideWindow" ? sum + skip.count : sum), 0);
    return count === 0 ? undefined : this.#deps.t("sources.ics.outside", { count, number: formatNumber(count, this.#deps.locale()) });
  }

  get monthsMessage(): string | undefined {
    return this.monthsError === undefined ? undefined : this.#deps.t("sources.ics.monthsError", { reason: this.monthsError });
  }

  /** "Ganzer Tag: {from}–{to}" of the half-day times that apply; while a field has an error, which times apply until it is valid. */
  get fullDayLine(): string {
    return fullDayLine(this.#halfTimes, this.#deps.halves(), this.#deps.t, this.#deps.locale());
  }

  /** The time fields' values. */
  get times(): HalfFields {
    return this.#halfTimes.fields;
  }

  get timeErrors(): TimeErrors {
    return this.#halfTimes.errors;
  }

  /** A month or a year of the months' selects. */
  setMonth(end: "from" | "to", part: "year" | "month", value: number): void {
    this[end] = { ...this[end], [part]: value };
    this.noneError = false;
    this.#reread();
  }

  setZone(zone: string): void {
    this.zone = zone;
    this.#reread();
  }

  /** A time field's `change`: once all four times are valid, they go to the settings the device remembers and the file is read again. */
  setTime(field: HalfField, value: string): void {
    if (this.#halfTimes.set(field, value)) this.#reread();
  }

  /**
   * The half-day times changed, maybe in another tab: valid fields show them, and a file on the page is read again with
   * them unless the newest read already has them. An invalid entry stays as it is.
   */
  halvesChanged(): void {
    if (Object.keys(this.#halfTimes.errors).length === 0) this.#halfTimes.reset();
    if (this.#kept !== undefined && this.#asked !== undefined && !sameHalves(this.#asked, this.#deps.halves())) this.#reread();
  }

  /** "Standardzeiten": the default times, read again, with the focus on the first time field as the button goes. */
  defaultTimes(): void {
    this.#halfTimes.defaults();
    this.focus = "times";
    this.#reread();
  }

  /**
   * The text of the last read again with the options on the page, once the months are valid. `quiet`: sent as the page
   * showed, so the live line says nothing when no group changed.
   */
  #reread(quiet = false): void {
    if (monthIndex(this.from) > monthIndex(this.to)) {
      this.monthsError = "order";
      return;
    }
    if (this.monthsError === "order") this.monthsError = undefined;
    this.#waiting = { from: this.from, to: this.to, zone: this.zone, halves: this.#deps.halves() };
    this.#waitingQuiet = quiet;
    this.#asked = this.#waiting.halves;
    if (!this.reading) void this.#drain();
  }

  /**
   * One read at a time: the options that waited meanwhile go after it. The worker keeps the last successful read, so
   * that one updates the kept read and the page; a refusal after it shows on the page that sent it. "Hinzufügen" waits
   * until then, also on a showing of the page that started while the reads ran.
   */
  async #drain(): Promise<void> {
    this.reading = true;
    let success: SentRead & { readonly outcome: IcsReadOutcome & { readonly ok: true } } | undefined;
    let refused: SentRead | undefined;
    const visit = this.#visit;
    try {
      await this.#noticed(this.#deps.t("sources.ics.rereading"), async () => {
        for (let settings = this.#waiting; settings !== undefined; settings = this.#waiting) {
          this.#waiting = undefined;
          const sent: SentRead = { settings, visit: this.#visit, text: this.#text, quiet: this.#waitingQuiet };
          const outcome = await this.#deps.read(settings);
          if (outcome?.ok === true) {
            success = { ...sent, outcome };
            refused = undefined;
          } else if (outcome !== undefined) refused = sent;
        }
      }, () => this.#visit === visit && this.#list.page === "ics");
    } finally {
      this.reading = false;
    }
    // The fields follow the success unless this showing sent it or a refusal, whose months it then keeps with the error.
    if (success !== undefined) this.#answered(success, success.visit !== this.#visit && refused?.visit !== this.#visit);
    if (refused !== undefined && refused.visit === this.#visit && refused.text === this.#text && this.#list.page === "ics" && this.monthsError !== "order") {
      // The months show with the error, also after a re-read from the zone or the times while they were hidden.
      this.#monthsSeen = true;
      this.monthsError = "tooMany";
      this.#list.live = this.monthsMessage ?? "";
    }
  }

  /**
   * A successful re-read of the kept text: it becomes the kept read and, while the page shows, the groups update in
   * place, each group new to the page starting as `#startChoice` says, and the live line says what changed. `fields`:
   * the read was sent from an earlier showing of the page, whose months and zone it then shows, unless the months
   * of this showing are in the wrong order: those are the user's, and the error stays with them.
   */
  #answered({ settings, outcome, text, quiet }: SentRead & { readonly outcome: IcsReadOutcome & { readonly ok: true } }, fields: boolean): void {
    if (text !== this.#text || this.#kept === undefined) return;
    this.#kept = { ...this.#kept, groups: outcome.groups, skipped: outcome.skipped, settings };
    if (this.#list.page !== "ics") return;
    if (fields && this.monthsError !== "order") {
      this.from = settings.from;
      this.to = settings.to;
      this.zone = settings.zone;
    }
    // Lookups within this answer only, never shown.
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    const before = new Map(this.groups.map((group) => [group.name, group]));
    // eslint-disable-next-line svelte/prefer-svelte-reactivity
    const after = new Set(outcome.groups.map((group) => group.name));
    const extent = (group: IcsGroupView | undefined): IcsChoiceExtent | undefined => group && suggestedExtent(group);
    const followed = outcome.groups.filter((group) => {
      const choice = this.choices.get(group.name);
      return this.hasExtent && before.has(group.name) && choice?.checked === true && !choice.byHand && extent(before.get(group.name)) !== extent(group);
    }).length;
    const added = outcome.groups.filter((group) => !before.has(group.name)).length;
    const dropped = this.groups.filter((group) => !after.has(group.name)).length;
    for (const group of outcome.groups) if (!this.choices.has(group.name)) this.choices.set(group.name, this.#startChoice(group));
    this.groups = outcome.groups;
    this.skipped = outcome.skipped;
    if (this.monthsError === "tooMany") this.monthsError = undefined;
    // Groups again: the no-events error, from a zone or a time that brought none, is over.
    if (outcome.groups.length > 0) this.noneError = false;
    this.#see(outcome.groups, outcome.skipped);
    const changed = added + dropped + followed > 0;
    if (quiet && !changed) return;
    const { t, locale } = this.#deps;
    const number = (count: number): string => formatNumber(count, locale());
    this.#list.live = t("sources.ics.reread", {
      changed: changed ? "yes" : "no",
      added,
      addedNumber: number(added),
      dropped,
      droppedNumber: number(dropped),
      followed,
      followedNumber: number(followed),
    }).trim();
  }

  /** Keeps the months and the zone on the page once a read needed them. */
  #see(groups: readonly IcsGroupView[], skipped: readonly IcsSkip[]): void {
    if (groups.some((group) => group.expanded) || skipped.some((skip) => skip.reason === "outsideWindow")) this.#monthsSeen = true;
    if (groups.some((group) => group.timed)) this.#timedSeen = true;
  }

  /**
   * Runs a read; once it takes longer than `NOTICE_MS`, the live line shows `notice` until it answers. Only while
   * `current` holds: a read that the user left, or one of an earlier opening, neither writes nor clears the live line.
   */
  async #noticed<T>(notice: string, read: () => Promise<T>, current: () => boolean): Promise<T> {
    let noticed = false;
    const timer = setTimeout(() => {
      if (!current()) return;
      noticed = true;
      this.#list.live = notice;
    }, NOTICE_MS);
    try {
      return await read();
    } finally {
      clearTimeout(timer);
      if (noticed && current() && this.#list.live === notice) this.#list.live = "";
    }
  }

  setType(type: IcsSourceType): void {
    this.type = type;
    this.typeError = undefined;
    if (this.second && !this.#nameEdited) this.name = this.#namePreset();
  }

  setChecked(name: string, checked: boolean): void {
    const choice = this.choices.get(name);
    if (choice === undefined) return;
    this.choices.set(name, { ...choice, checked });
    if (checked) this.groupError = undefined;
  }

  /** "Alle" of a list. */
  all(kind: IcsListKind): void {
    this.#bulk[kind] = true;
    for (const group of this.#ofKind(kind)) this.setChecked(group.name, true);
  }

  /** "Keine" of a list. */
  none(kind: IcsListKind): void {
    this.#bulk[kind] = false;
    for (const group of this.#ofKind(kind)) this.setChecked(group.name, false);
  }

  /** A group's choice when the page first shows it: as "Alle" or "Keine" of its list set them, else all-day groups not added yet are checked. */
  #startChoice(group: IcsGroupView): IcsChoiceState {
    return { checked: this.#bulk[group.timed ? "timed" : "allDay"] ?? (!group.timed && !this.#added.has(group.name)), byHand: false };
  }

  #ofKind(kind: IcsListKind): readonly IcsGroupView[] {
    return this.groups.filter((group) => group.timed === (kind === "timed"));
  }

  /** "Umfang": the extent chosen by hand, kept through changes of the meaning. */
  setExtent(name: string, extent: IcsChoiceExtent): void {
    const choice = this.choices.get(name);
    if (choice !== undefined) this.choices.set(name, { ...choice, extent, byHand: true });
  }

  inputName(text: string): void {
    this.name = text;
    this.nameError = undefined;
    this.#nameEdited = true;
  }

  chooseColor(value: string): void {
    this.color = value;
  }

  /**
   * "Hinzufügen": nothing while a re-read runs. It checks, in this order, months without an error, a group at all,
   * a meaning, a checked group and a name; the first that fails says what is missing, with the focus on it, and
   * sends nothing. Without any group the focus goes to the first month with the no-events line as its error, since
   * wider months can bring groups. Otherwise the checked groups become one source, one edit; the list then shows it
   * with the focus on its checkbox and states the result. A refusal shows at the top of the page. An add of an
   * earlier opening of the dialog only keeps its result for that opening's close.
   */
  async add(): Promise<void> {
    if (this.reading) return;
    if (this.monthsError !== undefined) {
      this.focus = "months";
      return;
    }
    if (this.groups.length === 0) {
      // The months are what is missing now: an error from before about the meaning or a group goes.
      this.typeError = undefined;
      this.groupError = undefined;
      this.noneError = true;
      this.focus = "months";
      return;
    }
    const type = this.type;
    const { t, locale } = this.#deps;
    if (type === undefined) {
      this.typeError = t("sources.ics.typeError");
      this.focus = "type";
      return;
    }
    const extent = this.type === "mandatory" && !this.#halfDays ? () => "full" as const : (group: IcsGroupView) => this.extentOf(group);
    const choices = this.groups.filter((group) => this.checked(group.name)).map((group) => ({ name: group.name, extent: extent(group) }));
    if (choices.length === 0) {
      this.groupError = t("sources.ics.noGroup");
      this.focus = "group";
      return;
    }
    const name = this.name.trim();
    if (name === "" || [...name].length > LIMITS.shortText) {
      this.nameError = name === "" ? "empty" : "long";
      this.focus = "name";
      return;
    }
    if (this.#adding) return;
    this.#adding = true;
    await this.#list.run(async () => {
      try {
        const before = this.#deps.sources().map((source) => source.id);
        const outcome = await this.#deps.add(choices, { type, name, color: { slot: this.color } }, { de: name, en: name });
        if (outcome === false) return;
        // A refusal of an earlier opening's add has no page left to show on.
        if (outcome !== true && !this.#list.current) return;
        if (outcome === "name") {
          this.nameError = "long";
          this.focus = "name";
          return;
        }
        if (outcome !== true) {
          const max = outcome === "sources" ? LIMITS.sources : LIMITS.entriesPerSource;
          this.#list.refuse(t("sources.ics.addRefused", { reason: outcome, max: formatNumber(max, locale()), doc: this.#doc }));
          return;
        }
        const added = this.#deps.sources().find((source) => !before.includes(source.id));
        const uncovered =
          type === "needed" && added !== undefined
            ? this.#deps.problems().filter((problem) => problem.code === "uncoveredNeed" && problem.sourceIds.includes(added.id)).length
            : 0;
        const result: SourceResult = { kind: "added", name, ...(uncovered > 0 ? { uncovered } : {}) };
        if (!this.#list.current) {
          this.#list.keep(result);
          return;
        }
        for (const choice of choices) this.#added.set(choice.name, name);
        this.#list.show("list");
        this.#list.announce(result);
        this.#list.focus = added === undefined ? "add" : { row: added.id, control: "visible" };
      } finally {
        this.#adding = false;
      }
    });
  }
}
