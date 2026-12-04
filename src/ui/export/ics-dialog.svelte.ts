// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the dialog "Als Kalenderdatei exportieren" (docs/dev/en/reference/calendar-file.md, "The dialog"): its
// choices, which live while their plan is on screen, the worker's events for them, the export, the live line, and where
// the focus goes.
import type { DayNumber } from "../../engine/days.ts";
import type { IcsEventOptions } from "../../engine/export/ics-events.ts";
import type { IcsHalves } from "../../engine/file/ics.ts";
import { utf8Length } from "../../engine/file/limits.ts";
import { safeText } from "../../export/text.ts";
import { HalfTimesState } from "../half-days/half-times.svelte.ts";
import type { HalfField } from "../half-days/half-times.ts";
import { formatDate, formatNumber } from "../i18n/format.ts";
import type { Locale } from "../i18n/locale.ts";
import type { IcsExport } from "../worker/protocol.ts";
import { defaultTitle, makeIcs, maxTitleLength, titleOf, type I18n } from "./ics-file.ts";
import type { IdCrypto } from "./ids.ts";
import { LARGE_BYTES } from "./months.ts";
import { ExportPress } from "./press.ts";

export interface IcsDialogDeps {
  /** The plan on screen, as the state that changes with each edit, undo and save; undefined without one. */
  readonly state: () => object | undefined;
  /** Counts the plans that showed. */
  readonly shows: () => number;
  /** The plan on screen is the example. */
  readonly example: () => boolean;
  /** The worker of the plan on screen died. */
  readonly dead: () => boolean;
  /** The device's time zone. */
  readonly zone: () => string;
  /** The half-day times that apply. */
  readonly halves: () => IcsHalves;
  /** Keeps four valid half-day times on the device. */
  readonly setHalves: (halves: IcsHalves) => void;
  /** `app.icsEvents`: undefined when the worker couldn't answer. */
  readonly ask: (options: IcsEventOptions, halves: IcsHalves, zone: string) => Promise<IcsExport | undefined>;
  /** Downloads the text of a calendar file. */
  readonly download: (text: string, name: string) => void;
  readonly crypto: IdCrypto;
  /** The time in milliseconds since the epoch. */
  readonly now: () => number;
  readonly i18n: I18n;
}

/** A checkbox of the dialog. */
export type IcsChoice = keyof IcsEventOptions;

/** What the live line says: a file went out, or a half-day time is invalid and others apply. */
export type IcsLive = { readonly kind: "done"; readonly name: string; readonly large: boolean; readonly fixed: boolean } | { readonly kind: "halvesKept" };

/** What the preview says of the events. */
export interface IcsPreview {
  readonly count: number;
  readonly first: DayNumber;
  readonly last: DayNumber;
  /** The title of the first event. */
  readonly sample: string;
}

/** The arguments of the preview's text (`ics.preview`). */
export function previewArgs({ count, first, last, sample }: IcsPreview, locale: Locale): Record<string, string | number> {
  const date = (day: DayNumber): string => formatDate(day, locale, "short");
  return { count, number: formatNumber(count, locale), days: first === last ? "one" : "several", first: date(first), last: date(last), sample };
}

/** Where the focus goes once the dialog has updated; "times" is the first invalid time field. */
export type IcsFocus = "title" | "times" | "preview";

const NONE: IcsEventOptions = { timed: false, stretches: false, holidays: false };

/** What a calendar shows as nothing: white space and the default-ignorable code points, such as U+200D. */
const INVISIBLE = /[\p{Default_Ignorable_Code_Point}\s]/gu;

export class IcsDialogState {
  readonly #deps: IcsDialogDeps;
  /** The half-day times' fields; an entry lasts for the opening. */
  readonly times: HalfTimesState;
  #choices = $state.raw(NONE);
  #zone = $state("");
  /** The title as typed; undefined while it is the preset, which follows the language. */
  #typed = $state<string>();
  /** A press found the title invalid, and it wasn't edited since. */
  #titleChecked = $state(false);
  /** The answer to the last request that was answered for the choices of its time. */
  #made = $state.raw<IcsExport>();
  #failed = $state<"dead" | "other">();
  #failedCount = $state(0);
  /** The request on its way for the choices that show. */
  #asking = $state.raw<Promise<void>>();
  /** What the last request was made for, besides the choices. */
  #askedFor: { readonly state: object | undefined; readonly halves: IcsHalves } | undefined;
  /** The plan the choices belong to. */
  #shows: number | undefined;
  /** Counts the openings and closes: an export of another one changes nothing. */
  #opening = 0;
  readonly #press = new ExportPress();
  #live = $state.raw<IcsLive>();
  #liveCount = $state(0);
  /** Where the focus goes next; the dialog moves it once it updated, then clears it. */
  focus = $state<IcsFocus>();

  constructor(deps: IcsDialogDeps) {
    this.#deps = deps;
    this.#zone = deps.zone();
    this.times = new HalfTimesState({ halves: deps.halves, setHalves: deps.setHalves });
  }

  get choices(): IcsEventOptions {
    return this.#choices;
  }

  get zone(): string {
    return this.#zone;
  }

  get title(): string {
    return this.#typed ?? defaultTitle(this.#deps.example(), this.#deps.i18n);
  }

  /** The most characters a title can have in the language that shows. */
  get maxTitle(): number {
    return maxTitleLength(this.#deps.i18n);
  }

  /** Why the title is invalid, once a press said so. */
  get titleError(): "empty" | "long" | undefined {
    return this.#titleChecked ? this.#titleProblem() : undefined;
  }

  /** A request is on its way: the preview still has the text of before. */
  get busy(): boolean {
    return this.#asking !== undefined;
  }

  /** Why the last request has no answer: the worker died, or failed. */
  get failed(): "dead" | "other" | undefined {
    return this.#failed;
  }

  /** Counts the failures, so the same alert is inserted again. */
  get failedCount(): number {
    return this.#failedCount;
  }

  /** Before the first answer and after a failure there is none. */
  get preview(): IcsPreview | undefined {
    if (this.#made === undefined || this.#failed !== undefined) return undefined;
    const events = this.#made.placed.map(({ event }) => event);
    const [event] = events;
    if (event === undefined) return { count: 0, first: 0, last: 0, sample: "" };
    return {
      count: events.length,
      first: event.first,
      last: events.reduce((last, { last: day }) => Math.max(last, day), event.last),
      sample: titleOf(event, this.title, this.#deps.i18n),
    };
  }

  /** The leave days the file lacks. */
  get leftOut(): number {
    return this.#failed !== undefined ? 0 : (this.#made?.leftOut ?? 0);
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

  /** The zone shows: an event of the last answer has a time. */
  get zoneShown(): boolean {
    return this.#made?.placed.some(({ start }) => start.includes("T")) ?? false;
  }

  /** The live line's message, not its text, so it shows in the language of the UI; `undefined` while it is empty. */
  get live(): IcsLive | undefined {
    return this.#live;
  }

  /** Counts the messages, so the same one is announced again. */
  get liveCount(): number {
    return this.#liveCount;
  }

  /** Every opening reads the plan anew; the choices and the title are those of the plan's last opening. */
  opened(): void {
    this.#opening++;
    const shows = this.#deps.shows();
    if (shows !== this.#shows) {
      this.#shows = shows;
      this.#choices = NONE;
      this.#zone = this.#deps.zone();
      this.#typed = undefined;
    }
    this.#titleChecked = false;
    this.#live = undefined;
    this.#made = undefined;
    this.focus = undefined;
    this.times.reset();
    this.#ask();
  }

  /** An answer or an export that comes later changes nothing. */
  closed(): void {
    this.#opening++;
    this.#asking = undefined;
    this.#press.stop();
  }

  choose(choice: IcsChoice, on: boolean): void {
    this.#choices = { ...this.#choices, [choice]: on };
    this.#changed();
  }

  setZone(zone: string): void {
    this.#zone = zone;
    this.#changed();
  }

  /** A time field's `change`: an invalid one leaves the times that apply. */
  setTime(field: HalfField, value: string): void {
    this.#live = undefined;
    if (this.times.set(field, value)) this.#ask();
  }

  /** "Standardzeiten". */
  defaultTimes(): void {
    this.times.defaults();
    this.#changed();
  }

  /** The focus left the half-day times: an error there is said once, with the times that apply. */
  leaveTimes(): void {
    if (Object.keys(this.times.errors).length > 0) this.#say({ kind: "halvesKept" });
  }

  inputTitle(text: string): void {
    this.#typed = text;
    this.#titleChecked = false;
    this.#live = undefined;
  }

  /** While the dialog is open, the plan or the half-day times may have changed elsewhere; another plan starts afresh. */
  refresh(): void {
    if (this.#deps.shows() !== this.#shows) {
      this.closed();
      this.opened();
      return;
    }
    if (this.#askedFor?.state === this.#deps.state() && this.#askedFor?.halves === this.#deps.halves()) return;
    if (this.#askedFor?.halves !== this.#deps.halves() && Object.keys(this.times.errors).length === 0) this.times.reset();
    this.#changed();
  }

  /**
   * "Exportieren": the file of the choices that show, once the worker's answer for them is there. Another press
   * meanwhile does nothing. An invalid title or time takes the focus, and without an event the preview does.
   */
  async export(): Promise<void> {
    await this.#press.press({
      showing: () => this.#opening,
      begin: () => (this.#live = undefined),
      refused: () => this.#refused(),
      failed: () => this.#failed,
      asking: () => this.#asking,
      ask: () => this.#ask(),
      // A dead worker never answers again: its alert shows again.
      dead: () => this.#failedCount++,
      made: () => this.#made,
      empty: () => (this.focus = "preview"),
      file: (made) => makeIcs({ made, title: this.title, now: this.#deps.now(), crypto: this.#deps.crypto, i18n: this.#deps.i18n }),
      done: (file) => {
        this.#deps.download(file.text, file.name);
        this.#say({ kind: "done", name: file.name, large: utf8Length(file.text) > LARGE_BYTES, fixed: file.fixed });
      },
    });
  }

  /** A title without a visible character is empty; the title itself keeps them, as an emoji sequence needs its joiners. */
  #titleProblem(): "empty" | "long" | undefined {
    const safe = safeText(this.title);
    if (safe.replace(INVISIBLE, "") === "") return "empty";
    return [...safe].length > this.maxTitle ? "long" : undefined;
  }

  /** The title or a time is invalid: its field takes the focus. */
  #refused(): boolean {
    if (this.#titleProblem() !== undefined) {
      this.#titleChecked = true;
      this.focus = "title";
      return true;
    }
    if (Object.keys(this.times.errors).length === 0) return false;
    this.focus = "times";
    return true;
  }

  #changed(): void {
    this.#live = undefined;
    this.#ask();
  }

  /** Asks the worker for the events of the choices that show; only the answer to the last request counts. */
  #ask(): void {
    const opening = this.#opening;
    const halves = this.#deps.halves();
    this.#askedFor = { state: this.#deps.state(), halves };
    this.#failed = undefined;
    const { timed, stretches, holidays } = this.#choices;
    const asking = this.#deps.ask({ timed, stretches: stretches && !timed, holidays }, halves, this.#zone).then((made) => {
      if (opening !== this.#opening || this.#asking !== asking) return;
      this.#asking = undefined;
      if (made !== undefined) this.#made = made;
      else {
        this.#failed = this.#deps.dead() ? "dead" : "other";
        this.#failedCount++;
      }
    });
    this.#asking = asking;
  }

  #say(message: IcsLive): void {
    this.#live = message;
    this.#liveCount++;
  }
}
