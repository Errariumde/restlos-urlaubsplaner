// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the dialog "Drucken" (docs/dev/en/reference/print.md, "The print dialog"): the sheet and its choices,
// which live while their plan is on screen, the worker's leave overview for the ticked rows, the presses of "Drucken…"
// and of the Typst part's "Herunterladen" with the built-in or an own template ("Vorlage"), the press of a row's export
// on the Vorlagen page, the live lines, the page that shows, and where the focus goes.
import type { PlanPeriod } from "../../engine/counting/types.ts";
import type { DayNumber } from "../../engine/days.ts";
import type { OverviewRow } from "../../engine/export/overview.ts";
import { HeldKey, isPress } from "../controls/held-key.ts";
import type { PrintOverview, TemplateMeta, TemplateText } from "../worker/protocol.ts";
import type { I18n } from "./overview-text.ts";
import { yearsOf, type PrintSheet, type SheetKind } from "./sheet.ts";
import type { OwnTemplate, TypstOutput } from "./typst/download.ts";
import { BUILT_IN, usableTemplate } from "./typst/own.ts";

export interface PrintDialogDeps {
  /** The plan on screen, as the state that changes with each edit, undo and save; undefined without one. */
  readonly state: () => object | undefined;
  /** Counts the plans that showed. */
  readonly shows: () => number;
  /** The period of the plan on screen. */
  readonly period: () => PlanPeriod | undefined;
  /** The worker of the plan on screen died. */
  readonly dead: () => boolean;
  /** The calendar view, whose sheet is the preset until a sheet is printed. */
  readonly view: () => "tiles" | "columns";
  /** The app's calendar weeks and alignment, the presets of the wall sheets. */
  readonly weeks: () => boolean;
  readonly align: () => boolean;
  /** Today's date, for "Stand". */
  readonly today: () => DayNumber;
  /** `app.printOverview`: undefined when the worker couldn't answer. */
  readonly ask: (ticked: readonly string[] | undefined) => Promise<PrintOverview | undefined>;
  /** Mounts `sheet`, renders it at once and opens the browser's print. */
  readonly print: (sheet: PrintSheet) => void;
  /** Downloads `sheet` as a Typst file in `output`, with `own` in place of the built-in template; gives the file's name. */
  readonly download: (sheet: PrintSheet, output: TypstOutput, own?: OwnTemplate) => string;
  /** The plan's own templates, as they are now. */
  readonly templates: () => readonly TemplateMeta[];
  /** `app.template`: the stored text and images of the template `id`, undefined when it has none or can't answer. */
  readonly storedTemplate: (id: string) => Promise<TemplateText | undefined>;
  readonly i18n: I18n;
}

/** The two headings a person can type: the leave overview's, and the one of both wall sheets. */
type HeadingKind = "overview" | "wall";

/** What stays for the plan on screen from one opening to the next. */
interface Kept {
  /** The sheet printed last. */
  readonly printed?: SheetKind;
  /** The headings as typed; a missing one is the preset, which follows the language. */
  readonly headings: Readonly<Partial<Record<HeadingKind, string>>>;
  readonly name: string;
  /** The rows taken off the sheet: every other row is ticked, also a row that comes with an edit. */
  readonly unticked: readonly string[];
  readonly signatures: boolean;
  /** Undefined while they follow the app's settings. */
  readonly weeks?: boolean;
  readonly align?: boolean;
  readonly sources: boolean;
  readonly allowance: boolean;
  /** The Typst part is open. */
  readonly typstOpen: boolean;
  readonly output: TypstOutput;
  /** The own template chosen in "Vorlage"; undefined for the built-in one. */
  readonly template?: string | undefined;
}

const FRESH: Kept = { headings: {}, name: "", unticked: [], signatures: false, sources: true, allowance: false, typstOpen: false, output: "one" };

/**
 * Why a press of "Herunterladen" downloaded nothing with the own template `meta`: it left the plan or its text didn't
 * come (`gone`), the writers no longer take it or it is now for another sheet (`changed`), or a writer threw (`failed`).
 */
export interface RefusedOwn {
  readonly meta: TemplateMeta;
  readonly reason: "gone" | "changed" | "failed";
}

/** What a press does: print, or download the Typst file. */
export type PressAction = "print" | "download";

/** A switch of a wall sheet. */
export type WallChoice = "weeks" | "align" | "sources" | "allowance";

export class PrintDialogState {
  readonly #deps: PrintDialogDeps;
  #kept = $state.raw(FRESH);
  #sheet = $state<SheetKind>("overview");
  /** The newest answer for the plan on screen. */
  #made = $state.raw<PrintOverview>();
  #failed = $state<"dead" | "other">();
  /** A press of an own leave overview template on the Vorlagen page asked again after a failure: the page says the next one. */
  #failedOnPage = $state(false);
  #failedCount = $state(0);
  /** The request on its way for the ticks that show. */
  #asking = $state.raw<Promise<void>>();
  /** The plan's state the last request was made for. */
  #askedFor: object | undefined;
  /** The plan the choices belong to. */
  #shows: number | undefined;
  /** Counts the openings and closes: an answer or a press of another one changes nothing. */
  #opening = 0;
  #date = $state(0);
  #noRows = $state(false);
  #noRowsCount = $state(0);
  #liveCount = $state(0);
  #live = $state(false);
  /** The name of the file downloaded last, which the Typst part's live line says. */
  #done = $state<string>();
  /** The fetch of the own template's text for "Herunterladen", on its way. */
  #fetching = $state.raw<Promise<void>>();
  /** The own template the last press didn't download, and why. */
  #refusedOwn = $state.raw<RefusedOwn>();
  #refusedOwnCount = $state(0);
  /** A key held from a press; the dialog feeds it the window's key events. */
  readonly held = new HeldKey();
  /** Where the focus goes next, the rows or "Vorlagen…"; the dialog moves it once it updated, then clears it. */
  focus = $state<"rows" | "templates">();
  /** The dialog's page: its choices, or the Vorlagen page of the Typst part. */
  page = $state<"main" | "templates">("main");

  constructor(deps: PrintDialogDeps) {
    this.#deps = deps;
  }

  get sheet(): SheetKind {
    return this.#sheet;
  }

  /** The calendar years of the plan's period, as headings name them. */
  get years(): string {
    const period = this.#deps.period();
    return period === undefined ? "" : yearsOf(period);
  }

  /** The heading's preset of the chosen sheet: "Urlaubsübersicht {years}", or "Urlaub {years}" for a wall sheet. */
  get headingPreset(): string {
    return this.#presetOf(this.#sheet);
  }

  get heading(): string {
    return this.#headingOf(this.#sheet);
  }

  get name(): string {
    return this.#kept.name;
  }

  get signatures(): boolean {
    return this.#kept.signatures;
  }

  get weeks(): boolean {
    return this.#kept.weeks ?? this.#deps.weeks();
  }

  get align(): boolean {
    return this.#kept.align ?? this.#deps.align();
  }

  get sources(): boolean {
    return this.#kept.sources;
  }

  get allowance(): boolean {
    return this.#kept.allowance;
  }

  get typstOpen(): boolean {
    return this.#kept.typstOpen;
  }

  get output(): TypstOutput {
    return this.#kept.output;
  }

  /** "Vorlage": the chosen own template's id, while it is in the plan, usable and of the chosen sheet; else `BUILT_IN`, the empty value. */
  get template(): string {
    return this.own?.id ?? BUILT_IN;
  }

  /** The chosen own template, as `template` says; undefined for the built-in one. */
  get own(): TemplateMeta | undefined {
    const id = this.#kept.template;
    const meta = id === undefined ? undefined : usableTemplate(this.#deps.templates(), id);
    return meta?.sheet === this.#sheet ? meta : undefined;
  }

  /** The own template the last press didn't download, and why, until the next press or a change of a choice. */
  get refusedOwn(): RefusedOwn | undefined {
    return this.#refusedOwn;
  }

  /** Counts those presses, so the alert is inserted again. */
  get refusedOwnCount(): number {
    return this.#refusedOwnCount;
  }

  /** The file the last download made, until a choice changes or the next press. */
  get done(): string | undefined {
    return this.#done;
  }

  /** The overview's rows, before the first answer none; after a failure those of the answer before. */
  get rows(): readonly OverviewRow[] | undefined {
    return this.#made?.rows;
  }

  ticked(id: string): boolean {
    return !this.#kept.unticked.includes(id);
  }

  /** How many rows are ticked, of how many. */
  get count(): { readonly chosen: number; readonly total: number } {
    const rows = this.rows ?? [];
    return { chosen: rows.filter((row) => this.ticked(row.id)).length, total: rows.length };
  }

  /** A request is on its way: the sheet still has the lines of before. */
  get busy(): boolean {
    return this.#asking !== undefined;
  }

  /**
   * Why the dialog can't go on: the worker died, for every sheet and at once, also while the dialog is open; or the
   * last request failed, said while the overview is chosen.
   */
  get failed(): "dead" | "other" | undefined {
    if (this.#dead()) return "dead";
    const said = this.#sheet === "overview" || (this.page === "templates" && this.#failedOnPage);
    return this.#failed === "other" && !said ? undefined : this.#failed;
  }

  /** Counts the failures, so the same alert is inserted again. */
  get failedCount(): number {
    return this.#failedCount;
  }

  /** A press found no row ticked; the alert stays until a row is ticked or another sheet chosen. */
  get noRows(): boolean {
    return this.#noRows;
  }

  /** Counts those presses, so the alert is inserted again. */
  get noRowsCount(): number {
    return this.#noRowsCount;
  }

  /** The live line says the count of ticked rows, after "Alle" or "Keine". */
  get live(): boolean {
    return this.#live;
  }

  /** Counts the messages, so the same one is announced again. */
  get liveCount(): number {
    return this.#liveCount;
  }

  /** The sheet the dialog mounts: the chosen one with its choices. */
  get options(): PrintSheet {
    return this.#optionsOf(this.#sheet);
  }

  /** Every opening reads the plan anew; the choices are those of the plan's last opening, the sheet the one printed last. */
  opened(): void {
    this.#opening++;
    const shows = this.#deps.shows();
    if (shows !== this.#shows) {
      this.#shows = shows;
      this.#kept = FRESH;
      this.#made = undefined;
    }
    this.#sheet = this.#kept.printed ?? (this.#deps.view() === "tiles" ? "tiles" : "band");
    this.#date = this.#deps.today();
    this.#noRows = false;
    this.#live = false;
    this.#done = undefined;
    this.#refusedOwn = undefined;
    this.focus = undefined;
    this.page = "main";
    this.#failedOnPage = false;
    this.#forgetTemplate();
    this.#ask();
  }

  /** "Vorlagen…": the Vorlagen page shows, without the rows' count line; the choices stay as they are. */
  openTemplates(): void {
    this.page = "templates";
    this.#live = false;
  }

  /** "Zurück" and Escape on the Vorlagen page: the choices show again, with the focus on "Vorlagen…". */
  closeTemplates(): void {
    this.page = "main";
    this.focus = "templates";
    this.#failedOnPage = false;
  }

  /** An answer or a press that comes later changes nothing. */
  closed(): void {
    this.#opening++;
    this.#asking = undefined;
    this.#fetching = undefined;
  }

  /** While the dialog is open, the plan may have changed; another plan starts afresh. */
  refresh(): void {
    if (this.#deps.shows() !== this.#shows) {
      this.closed();
      this.opened();
      return;
    }
    this.#forgetTemplate();
    if (this.#askedFor !== this.#deps.state()) this.#ask();
  }

  /** Another sheet; its controls change, and the focus stays on the choice. An own template of another sheet goes back to built in. */
  choose(sheet: SheetKind): void {
    this.#sheet = sheet;
    this.#noRows = false;
    this.#live = false;
    this.#done = undefined;
    this.#refusedOwn = undefined;
    this.#forgetTemplate();
  }

  /** "Vorlage": `BUILT_IN`, or a usable own template's id, which chooses its sheet too. Another value changes nothing. */
  chooseTemplate(value: string): void {
    if (value === BUILT_IN) {
      this.#keep({ template: undefined });
      return;
    }
    const meta = usableTemplate(this.#deps.templates(), value);
    if (meta?.sheet === undefined) return;
    this.#keep({ template: meta.id });
    this.choose(meta.sheet);
  }

  /** The Typst part opened or closed; the focus stays on its summary, and the live lines stay. */
  setTypstOpen(open: boolean): void {
    if (open !== this.#kept.typstOpen) this.#kept = { ...this.#kept, typstOpen: open };
  }

  chooseOutput(output: TypstOutput): void {
    this.#keep({ output });
  }

  inputHeading(text: string): void {
    this.#keep({ headings: { ...this.#kept.headings, [this.#headingKind()]: text } });
  }

  inputName(text: string): void {
    this.#keep({ name: text });
  }

  setSignatures(on: boolean): void {
    this.#keep({ signatures: on });
  }

  setWall(choice: WallChoice, on: boolean): void {
    this.#keep({ [choice]: on });
  }

  tick(id: string, on: boolean): void {
    const others = this.#kept.unticked.filter((one) => one !== id);
    this.#keep({ unticked: on ? others : [...others, id] });
    if (on) this.#noRows = false;
    this.#ask();
  }

  /** "Alle": every row on the sheet; the live line says the count. */
  all(): void {
    this.#keep({ unticked: [] });
    this.#noRows = false;
    this.#say();
    this.#ask();
  }

  /** "Keine": no row on the sheet; the live line says the count. */
  none(): void {
    this.#keep({ unticked: (this.rows ?? []).map((row) => row.id) });
    this.#say();
    this.#ask();
  }

  /**
   * "Drucken…" and "Herunterladen" are unavailable for a moment: the leave overview is chosen and the answer to the ticks that show is on its
   * way. With rows and none of them ticked it doesn't wait, so the press says so at once. The wall sheets never wait.
   */
  get waiting(): boolean {
    return this.waitingFor(this.#sheet);
  }

  /** "Herunterladen" is unavailable for a moment: as `waiting` says, or while the own template's text is on its way. */
  get downloadWaiting(): boolean {
    return this.waiting || this.#fetching !== undefined;
  }

  /** The press for `sheet` is unavailable for a moment, as `waiting` says for the chosen sheet. */
  waitingFor(sheet: SheetKind): boolean {
    return sheet === "overview" && this.#asking !== undefined && !this.#noneTicked() && !this.#dead();
  }

  /** The worker died: a press shows the alert again and does nothing else (true). */
  stopped(): boolean {
    if (!this.#dead()) return false;
    this.#failedCount++;
    return true;
  }

  /**
   * A click with the click's `detail` is a press (`isPress`), as a button that was unavailable for a moment needs:
   * a key that went down while it was unavailable does nothing until it is released.
   */
  once(detail: number): boolean {
    return isPress(detail, this.held);
  }

  /**
   * The press of a row's export on the Vorlagen page for a template of `sheet`, with the click's `detail`, by the rules
   * of `#act`: the sheet with the dialog's current choices for it, `noRows` when the leave overview has rows and none
   * is ticked, or undefined when the press does nothing. After a failed request it asks again, and the page says the
   * next failure. A wall sheet never waits for the leave overview. It doesn't make the sheet the preset: the dialog
   * didn't print or download its own sheet.
   */
  pressFor(sheet: SheetKind, detail: number): PrintSheet | "noRows" | undefined {
    if (!this.once(detail)) return undefined;
    this.#live = false;
    this.#done = undefined;
    if (this.stopped()) return undefined;
    if (sheet !== "overview") return this.#optionsOf(sheet);
    if (this.#noneTicked()) return "noRows";
    if (this.waitingFor(sheet)) return undefined;
    if (this.#failed === "other") {
      this.#failedOnPage = true;
      this.#ask();
      return undefined;
    }
    return this.#optionsOf(sheet);
  }

  /** A click of "Drucken…" or "Herunterladen", with the click's `detail`, when it is a press (`once`). */
  press(action: PressAction, detail: number): void {
    if (!this.once(detail)) return;
    if (action === "print") this.print();
    else this.download();
  }

  /** "Drucken…": prints the chosen sheet at once, inside the press, by the rules of `#act`. */
  print(): void {
    this.#act(() => this.#deps.print(this.options));
  }

  /**
   * "Herunterladen": downloads the chosen sheet in the chosen output, by the rules of `#act`; the live line names the
   * file. With the built-in template at once, inside the press. With an own template its text and images are fetched
   * first, as one more answer the press waits for: until it comes the press does nothing, and an answer it can't
   * download with says why (`refusedOwn`).
   */
  download(): void {
    this.#refusedOwn = undefined;
    if (this.#fetching !== undefined) return;
    const own = this.own;
    if (own === undefined) {
      this.#act(() => {
        this.#done = this.#deps.download(this.options, this.output);
        this.#liveCount++;
      });
      return;
    }
    this.#act(() => this.#downloadOwn(own, this.options, this.output), false);
  }

  /**
   * A press of "Drucken…" or "Herunterladen": `act` at once, and then the sheet becomes the preset. With a worker that
   * died, whichever sheet is chosen, the press shows its alert again and does nothing else. Without a ticked row the
   * rows take the focus with an alert; else, while `waiting`, a press does nothing, and nothing waits to act later.
   * After a failure the press asks again, and does nothing else.
   */
  #act(act: () => void, preset = true): void {
    this.#live = false;
    this.#done = undefined;
    if (this.#dead()) {
      // A dead worker never answers again: its alert shows again.
      this.#failedCount++;
      return;
    }
    if (this.#sheet !== "overview") {
      this.#acted(act, preset);
      return;
    }
    // The ticks are the dialog's own: no ticked row is said at once, also while the answer is on its way.
    if (this.#refused() || this.waiting) return;
    if (this.#failed === "other") {
      this.#ask();
      return;
    }
    this.#acted(act, preset);
  }

  #headingKind(sheet: SheetKind = this.#sheet): HeadingKind {
    return sheet === "overview" ? "overview" : "wall";
  }

  /** The heading's preset of `sheet`. */
  #presetOf(sheet: SheetKind): string {
    const years = this.years;
    return sheet === "overview" ? this.#deps.i18n.t("print.overview.headingDefault", { years }) : this.#deps.i18n.t("print.wall.headingDefault", { years });
  }

  #headingOf(sheet: SheetKind): string {
    return this.#kept.headings[this.#headingKind(sheet)] ?? this.#presetOf(sheet);
  }

  /** `sheet` with the dialog's current choices for it. */
  #optionsOf(sheet: SheetKind): PrintSheet {
    const heading = this.#headingOf(sheet);
    if (sheet === "overview") return { sheet: "overview", heading, name: this.name, signatures: this.signatures, date: this.#date, overview: this.#made };
    return { sheet, heading, weeks: this.weeks, align: this.align, sources: this.sources, allowance: this.allowance };
  }

  #keep(change: Partial<Kept>): void {
    this.#kept = { ...this.#kept, ...change };
    this.#live = false;
    this.#done = undefined;
    this.#refusedOwn = undefined;
  }

  /** The plan has rows, and none of them is ticked. */
  #noneTicked(): boolean {
    const { chosen, total } = this.count;
    return total > 0 && chosen === 0;
  }

  /** No row ticked, while the plan has rows: the alert, and the rows take the focus. */
  #refused(): boolean {
    if (!this.#noneTicked()) return false;
    this.#noRows = true;
    this.#noRowsCount++;
    this.focus = "rows";
    return true;
  }

  /**
   * `act`, and once it returned the sheet is the preset: a press that throws leaves the preset as it was. Without
   * `preset`, `act` makes it the preset itself once its download ran.
   */
  #acted(act: () => void, preset = true): void {
    act();
    if (preset) this.#kept = { ...this.#kept, printed: this.#sheet };
  }

  /**
   * Fetches the text and images of `own` and then downloads `sheet` with it in `output`; only the answer of this
   * opening counts. The download comes after the answer, outside the click: an anchor's download needs no user
   * activation in the supported browsers. An answer without the template, or for one no longer in the plan, is
   * `gone`; one for a template the writers no longer take or of another sheet is `changed`; a writer that throws is
   * `failed`. Each downloads nothing, and the next press may download again.
   */
  #downloadOwn(own: TemplateMeta, sheet: PrintSheet, output: TypstOutput): void {
    const opening = this.#opening;
    const fetching = this.#deps.storedTemplate(own.id).then((stored) => {
      if (opening !== this.#opening || this.#fetching !== fetching) return;
      this.#fetching = undefined;
      const templates = this.#deps.templates();
      if (stored === undefined || !templates.some((template) => template.id === own.id)) {
        if (!this.stopped()) this.#refuseOwn(own, "gone");
        return;
      }
      const meta = usableTemplate(templates, own.id);
      if (meta?.sheet !== sheet.sheet) {
        this.#refuseOwn(own, "changed");
        return;
      }
      try {
        this.#done = this.#deps.download(sheet, output, { meta, stored });
      } catch (error) {
        console.error(error);
        this.#refuseOwn(own, "failed");
        return;
      }
      this.#liveCount++;
      this.#kept = { ...this.#kept, printed: sheet.sheet };
    });
    this.#fetching = fetching;
  }

  /**
   * The press with the own template `meta` downloaded nothing, for `reason`: the alert under "Herunterladen" says
   * why.
   */
  #refuseOwn(meta: TemplateMeta, reason: RefusedOwn["reason"]): void {
    this.#refusedOwn = { meta, reason };
    this.#refusedOwnCount++;
  }

  /** An own template that left the plan, became unusable or is of another sheet goes back to built in. */
  #forgetTemplate(): void {
    const id = this.#kept.template;
    if (id !== undefined && usableTemplate(this.#deps.templates(), id)?.sheet !== this.#sheet) this.#kept = { ...this.#kept, template: undefined };
  }

  /** The worker died: the page says so, or the last request found it dead. */
  #dead(): boolean {
    return this.#deps.dead() || this.#failed === "dead";
  }

  /** The ticked rows' ids; undefined while every row is ticked. */
  #tickedIds(): readonly string[] | undefined {
    const rows = this.#made?.rows;
    if (this.#kept.unticked.length === 0 || rows === undefined) return undefined;
    return rows.filter((row) => this.ticked(row.id)).map((row) => row.id);
  }

  /**
   * Asks the worker for the overview of the ticks that show; only the answer to the last request counts. A row that
   * the request didn't know of, which an edit brought, is ticked: the worker is asked again with it.
   */
  #ask(): void {
    const opening = this.#opening;
    this.#askedFor = this.#deps.state();
    this.#failed = undefined;
    const ticked = this.#tickedIds();
    const asking = this.#deps.ask(ticked).then((made) => {
      if (opening !== this.#opening || this.#asking !== asking) return;
      this.#asking = undefined;
      if (made === undefined) {
        this.#failed = this.#deps.dead() ? "dead" : "other";
        this.#failedCount++;
        return;
      }
      this.#made = made;
      if (ticked !== undefined && made.rows.some((row) => this.ticked(row.id) && !ticked.includes(row.id))) this.#ask();
    });
    this.#asking = asking;
  }

  #say(): void {
    this.#done = undefined;
    this.#live = true;
    this.#liveCount++;
  }
}
