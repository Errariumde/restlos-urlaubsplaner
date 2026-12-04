// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the Kalenderquellen dialog's page that exports one calendar source as a calendar file
// (docs/dev/en/reference/calendar-sources.md, "Export"): the months, the half-day times and the zone, the worker's
// events for them, the export with the press rules of the plan's calendar file, the live line, and where the focus
// goes.
import type { PlanPeriod, YearMonth } from "../../../engine/counting/types.ts";
import { MIN_YEAR } from "../../../engine/days.ts";
import type { IcsHalves } from "../../../engine/file/ics.ts";
import { utf8Length } from "../../../engine/file/limits.ts";
import { announced } from "../../calendar/status.ts";
import { LARGE_BYTES, monthIndex, yearsAround, type MonthsError, type MonthsWindow } from "../../export/months.ts";
import { makeSourceIcs, type I18n } from "../../export/ics-file.ts";
import type { IdCrypto } from "../../export/ids.ts";
import { ExportPress } from "../../export/press.ts";
import { fullDayLine, HalfTimesState, type HalfFields, type TimeErrors } from "../../half-days/half-times.svelte.ts";
import type { HalfField } from "../../half-days/half-times.ts";
import { formatNumber, isolated } from "../../i18n/format.ts";
import type { IcsSourceExport, SourceExportRefusal, SourceMeta } from "../../worker/protocol.ts";
import type { SourcesPage } from "./sources.svelte.ts";

export interface ExportPageDeps {
  /** The plan's sources, as they are now. */
  readonly sources: () => readonly SourceMeta[];
  /** The plan on screen, as the state that changes with each edit, undo and save; undefined without one. */
  readonly state: () => object | undefined;
  /** The plan period, which the months start at. */
  readonly period: () => PlanPeriod | undefined;
  /** The plan on screen is the example. */
  readonly example: () => boolean;
  /** The worker of the plan on screen died. */
  readonly dead: () => boolean;
  /** The main screen's text of a dead worker (`main.engineDead`), in the UI language. */
  readonly deadText: () => string;
  /** The device's time zone, which the zone starts at. */
  readonly zone: () => string;
  /** The half-day times that apply. */
  readonly halves: () => IcsHalves;
  /** Keeps four valid half-day times on the device. */
  readonly setHalves: (halves: IcsHalves) => void;
  /** `app.sourceIcsEvents`: the events, the worker's refusal, or undefined when it couldn't answer. */
  readonly ask: (sourceId: string, months: PlanPeriod, halves: IcsHalves, zone: string) => Promise<IcsSourceExport | SourceExportRefusal | undefined>;
  /** Downloads the text of a calendar file. */
  readonly download: (text: string, name: string) => void;
  readonly crypto: IdCrypto;
  /** The time in milliseconds since the epoch. */
  readonly now: () => number;
  /** The UI language, for the names. */
  readonly lang: () => string;
  readonly i18n: I18n;
}

/** A control of the page that takes the focus: "months" is the month select with the months' error, "times" the first invalid time field. */
export type ExportFocus = "heading" | "months" | "times" | "preview";

export class ExportPageState implements MonthsWindow {
  readonly #deps: ExportPageDeps;
  readonly #list: SourcesPage;
  /** The half-day times' fields; an entry lasts for the showing. */
  readonly times: HalfTimesState;

  /** The id of the source the page exports. */
  sourceId = $state("");
  /** The first and the last month of the file. */
  from = $state.raw<YearMonth>({ year: MIN_YEAR, month: 1 });
  to = $state.raw<YearMonth>({ year: MIN_YEAR, month: 1 });
  monthsError = $state<MonthsError | undefined>();
  zone = $state("");
  /** Where the focus goes next; the page moves it once it updated, then clears it. */
  focus = $state<ExportFocus | undefined>();

  /** The answer to the last request that was answered for the choices of its time. */
  #made = $state.raw<IcsSourceExport>();
  /** The last request has no answer: the worker failed. */
  #failed = $state<"dead" | "other">();
  /** The request on its way for the choices that show. */
  #asking = $state.raw<Promise<void>>();
  /** What the last request was made for, besides the choices. */
  #askedFor: { readonly state: object | undefined; readonly halves: IcsHalves } | undefined;
  /** Counts the showings and the leaves: an answer or an export of another one changes nothing. */
  #showing = 0;
  readonly #press = new ExportPress();
  /** Counts the texts the live line said, so the same text is announced again. */
  #said = 0;

  constructor(deps: ExportPageDeps, list: SourcesPage) {
    this.#deps = deps;
    this.#list = list;
    this.times = new HalfTimesState({ halves: deps.halves, setHalves: deps.setHalves });
  }

  /** The source the page exports, as it is now; undefined once it is gone. */
  get source(): SourceMeta | undefined {
    return this.#deps.sources().find((source) => source.id === this.sourceId);
  }

  /** The source's name in the UI language, as the dialog shows it. */
  get name(): string {
    const source = this.source;
    return source === undefined ? "" : this.#list.nameOf(source);
  }

  /** The heading, "„{name}“ als .ics exportieren", with the name isolated, so bidi controls in it don't turn the heading around. */
  get heading(): string {
    return this.#deps.i18n.t("sources.export.heading", { name: isolated(this.name) });
  }

  /** The months always show; the first month is invalid only with its own error, and no line counts events outside them. */
  readonly monthsShown = true;
  readonly noneError = false;
  readonly outsideLine = undefined;

  /** The zone shows with the half-day times: an event of the last answer has a time. */
  get zoneShown(): boolean {
    return this.timed;
  }

  /** The years the months offer, as on the iCal import page. */
  get years(): readonly number[] {
    return yearsAround(this.#deps.period(), this.from, this.to);
  }

  get monthsMessage(): string | undefined {
    if (this.monthsError === undefined) return undefined;
    return this.monthsError === "order" ? this.#deps.i18n.t("sources.ics.monthsError", { reason: "order" }) : this.#deps.i18n.t("sources.export.tooMany");
  }

  /** A request is on its way: the preview still has the text of before. */
  get busy(): boolean {
    return this.#asking !== undefined;
  }

  /** Why the last request has no answer: the worker died, or failed; a dead one is never asked again. */
  get failed(): "dead" | "other" | undefined {
    return this.#failed;
  }

  /** The number of events of the newest answer; undefined before the first, after a failure and while the months have an error. */
  get count(): number | undefined {
    if (this.#made === undefined || this.#failed !== undefined || this.monthsError !== undefined) return undefined;
    return this.#made.placed.length;
  }

  /** The source's entries without an event in the months. */
  get leftOut(): number {
    return this.count === undefined ? 0 : (this.#made?.leftOut ?? 0);
  }

  /** The first save gives the events other ids: the plan was never saved ("new") or is the example. */
  get unsaved(): "new" | "example" | undefined {
    if (this.#made?.unsaved !== true) return undefined;
    return this.#deps.example() ? "example" : "new";
  }

  /** The browser can't hash, so each export has random ids. */
  get noHash(): boolean {
    return this.#deps.crypto.subtle === undefined;
  }

  /** The half-day times and the zone show: an event of the last answer has a time. */
  get timed(): boolean {
    return this.#made?.placed.some(({ start }) => start.includes("T")) ?? false;
  }

  get fields(): HalfFields {
    return this.times.fields;
  }

  get timeErrors(): TimeErrors {
    return this.times.errors;
  }

  /** "Ganzer Tag: {from}–{to}" of the half-day times that apply; while a field has an error, which times apply until it is valid. */
  get fullDayLine(): string {
    return fullDayLine(this.times, this.#deps.halves(), this.#deps.i18n.t, this.#deps.i18n.locale);
  }

  /** The preview's text. */
  get previewText(): string {
    const count = this.count;
    return count === undefined ? "" : this.#deps.i18n.t("sources.export.preview", { count, number: formatNumber(count, this.#deps.i18n.locale) });
  }

  /**
   * "Als .ics exportieren…" of a row: the page for that source, with the months of the plan period, the device's zone
   * and the half-day times that apply, and the focus on its heading.
   */
  open(sourceId: string): void {
    const period = this.#deps.period();
    if (period === undefined || !this.#deps.sources().some((source) => source.id === sourceId && source.type !== "otherPlan")) return;
    this.#showing++;
    this.sourceId = sourceId;
    this.from = period.from;
    this.to = period.to;
    this.monthsError = undefined;
    this.zone = this.#deps.zone();
    this.times.reset();
    this.#made = undefined;
    this.#failed = undefined;
    this.#asking = undefined;
    this.#press.stop();
    this.#list.show("export");
    this.focus = "heading";
    this.#ask();
  }

  /** "Zurück" and Escape: back to the list, with the focus on the row's "Als .ics exportieren…". */
  back(): void {
    this.#leave();
    this.#list.show("list");
    this.#list.focus = { row: this.sourceId, control: "export" };
  }

  /** Every opening and every close of the dialog: an answer or an export of before changes nothing. */
  reset(): void {
    this.#leave();
  }

  #leave(): void {
    this.#showing++;
    this.#asking = undefined;
    this.#press.stop();
    this.focus = undefined;
  }

  /** A month or a year of the months' selects; months in the wrong order show their error and ask nothing. */
  setMonth(end: "from" | "to", part: "year" | "month", value: number): void {
    this[end] = { ...this[end], [part]: value };
    this.#changed();
  }

  setZone(zone: string): void {
    this.zone = zone;
    this.#changed();
  }

  /** A time field's `change`: an invalid one leaves the times that apply. Either empties the live line. */
  setTime(field: HalfField, value: string): void {
    this.#list.live = "";
    if (this.times.set(field, value)) this.#changed();
  }

  /** The focus left the half-day times: an error there is said once, with the times that apply, as the calendar file's dialog does. */
  leaveTimes(): void {
    if (Object.keys(this.times.errors).length > 0) this.#list.live = announced(this.fullDayLine, this.#said++);
  }

  /** "Standardzeiten". */
  defaultTimes(): void {
    this.times.defaults();
    this.#changed();
  }

  /**
   * While the page shows, the plan or the half-day times may have changed elsewhere: the page asks again. A source
   * that is gone takes the page back to the list.
   */
  refresh(): void {
    if (this.#list.page !== "export") return;
    if (this.source === undefined) {
      this.#gone();
      return;
    }
    if (this.#askedFor?.state === this.#deps.state() && this.#askedFor?.halves === this.#deps.halves()) return;
    if (this.#askedFor?.halves !== this.#deps.halves() && Object.keys(this.times.errors).length === 0) this.times.reset();
    this.#changed();
  }

  /**
   * "Exportieren": the file of the choices that show, once the worker's answer for them is there. Another press
   * meanwhile does nothing. Months with an error and an invalid time take the focus, and without an event the
   * preview does. A failed request is asked again, a dead worker never (`ExportPress`).
   */
  async export(): Promise<void> {
    await this.#press.press({
      showing: () => this.#showing,
      begin: () => (this.#list.live = ""),
      refused: () => this.#refused(),
      failed: () => this.#failed,
      asking: () => this.#asking,
      ask: () => this.#ask(),
      // A dead worker never answers again: the live line says so again.
      dead: () => (this.#list.live = announced(this.#deps.deadText(), this.#said++)),
      made: () => this.#made,
      empty: () => (this.focus = "preview"),
      file: (made) => makeSourceIcs({ made, lang: this.#deps.lang(), now: this.#deps.now(), crypto: this.#deps.crypto, t: this.#deps.i18n.t }),
      done: (file) => {
        this.#deps.download(file.text, file.name);
        this.#say(file.name, utf8Length(file.text) > LARGE_BYTES, file.fixed);
      },
    });
  }

  /** The months or a time are invalid: their field takes the focus. */
  #refused(): boolean {
    if (this.monthsError !== undefined) {
      this.focus = "months";
      return true;
    }
    // The time fields show only while an event has a time; until then the times that apply hold.
    if (!this.timed || Object.keys(this.times.errors).length === 0) return false;
    this.focus = "times";
    return true;
  }

  #changed(): void {
    this.#list.live = "";
    if (monthIndex(this.from) > monthIndex(this.to)) {
      this.monthsError = "order";
      // No answer is for these months: an export waits for valid ones.
      this.#asking = undefined;
      return;
    }
    this.monthsError = undefined;
    this.#ask();
  }

  /** Asks the worker for the events of the choices that show; only the answer to the last request counts. */
  #ask(): void {
    const showing = this.#showing;
    const halves = this.#deps.halves();
    this.#askedFor = { state: this.#deps.state(), halves };
    this.#failed = undefined;
    const asking = this.#deps.ask(this.sourceId, { from: this.from, to: this.to }, halves, this.zone).then((made) => {
      if (showing !== this.#showing || this.#asking !== asking) return;
      this.#asking = undefined;
      if (made === undefined) this.#failed = this.#deps.dead() ? "dead" : "other";
      else if (typeof made === "object") this.#made = made;
      else if (made === "tooManyEvents") {
        this.monthsError = "tooMany";
        this.#list.live = this.monthsMessage ?? "";
      } else if (made === "monthsOrder") this.monthsError = "order";
      else this.#gone();
    });
    this.#asking = asking;
  }

  /** The source is gone, or isn't one with a file: the list shows, with the focus on the first add button. */
  #gone(): void {
    this.#leave();
    this.#list.show("list");
    this.#list.focus = "add";
  }

  /** The live line after a download: the file's name, and what the plan's calendar file says of it after an export. */
  #say(name: string, large: boolean, fixed: boolean): void {
    const { t } = this.#deps.i18n;
    const lines = [t("ics.done", { name }), ...(large ? [t("ics.large")] : []), ...(fixed ? [] : [t("ics.noHash")])];
    this.#list.live = announced(lines.join(" "), this.#said++);
  }
}
