// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The central state of the page: which screen shows, the last plan state from the engine worker and the
// view settings. Every change of the plan goes through the worker; the page never computes costs itself.
import workerSource from "virtual:restlos-worker";
import type { DayNumber } from "../../engine/days.ts";
import type { PlanPeriod } from "../../engine/counting/types.ts";
import type { EditFailure, PlanEdit } from "../../engine/file/edit.ts";
import { DEFAULT_HALVES, type IcsHalves } from "../../engine/file/ics.ts";
import type { IcsChoice } from "../../engine/file/ics-source.ts";
import type { BuildFailure, NewSetup, NextSetup, PersonalSetup } from "../../engine/file/new.ts";
import { textFor } from "../../engine/file/text.ts";
import type { Text } from "../../engine/file/types.ts";
import type { Units } from "../../engine/weight.ts";
import type { Status } from "../calendar/status.ts";
import { saveAsName, saveName } from "../files/names.ts";
import { planName, ruleSetSteps } from "../files/new-bases.ts";
import type { NewAnswers, NewStep } from "../files/new-setup.ts";
import { tooLargeToRead, type FileHandle, type OpenStage, type PageRefusal, type PickedFile } from "../files/opening.ts";
import { i18n } from "../i18n/i18n.svelte.ts";
import type { SourceResult } from "../plan/sources/results.ts";
import { planPeriodText } from "../screens/period.ts";
import { EngineError, startEngine, type Engine } from "../worker/client.ts";
import type {
  Hint,
  IcsAddSetup,
  IcsReadOptions,
  IcsReadOutcome,
  LeaveChange,
  NextFile,
  NextLeftOut,
  OpenOutcome,
  OtherPlanReadOutcome,
  OtherPlanSetup,
  PlanState,
  RuleSetMeta,
  SettingsCheck,
  SettingsEdit,
  SetupData,
  StepLabel,
} from "../worker/protocol.ts";
import { resolved, saveTarget, writeOut, type OpenFile } from "./file.ts";
import { initialFocusDay, today } from "./today.ts";

/** The id of the data block the build embeds the example plan in (scripts/build/vite-restlos.ts). */
const EXAMPLE_BLOCK_ID = "example-plan";

/** The name Save as suggests for a plan: its contract name in the UI language and the first year of its period. */
const copyName = (meta: PlanState["meta"]): string =>
  saveAsName(meta.name === undefined ? undefined : textFor(meta.name, i18n.lang), meta.period.from.year);

/** The ways into a new plan, on the New dialog's ways-in page. */
export type NewWay = "next" | "empty" | "ruleSet";

/** What the New dialog shows after the ways-in page: Empty's steps, the rule set's steps or the next-period page. */
export type NewMode =
  | { readonly kind: "empty" }
  | {
      readonly kind: "ruleSet";
      readonly meta: RuleSetMeta;
      /** The rule set's file name as picked; the dialog names the rule set from it and its meta in the UI language. */
      readonly name: string;
      readonly steps: readonly NewStep[];
    }
  | { readonly kind: "next" };

/** What the next-period page knows of the plan on screen. */
export interface NextBasis {
  readonly range: PlanPeriod;
  /** The allowance and what remains of it, as the allowance panel shows them. */
  readonly allowance: Units;
  readonly remaining: Units;
  /** The plan's name in the UI language, for the texts that name it. */
  readonly name: string;
  /**
   * The name the new plan's source gets in both languages: "Urlaub {period}", with the plan's period. The new plan
   * keeps the contract name, so a source named after it would read like the new plan itself.
   */
  readonly previousName: Text;
}

/** The UI language as a language a file's text has. */
const fileLanguage = (): "de" | "en" => (i18n.lang === "de" ? "de" : "en");

class App {
  screen = $state<"start" | "main">("start");
  /** The last state from the worker. */
  state = $state.raw<PlanState | undefined>(undefined);
  /**
   * The half-day times of the Kalenderquellen dialog's iCal reads: the defaults at start, then the last four valid
   * times entered, until the page reloads.
   */
  halves = $state.raw<IcsHalves>(DEFAULT_HALVES);
  view = $state<"tiles" | "columns">("tiles");
  /** Sets `color-scheme` on `<html>` (App.svelte); "auto" is `light dark`, which follows `prefers-color-scheme`. */
  mode = $state<"light" | "dark" | "auto">("auto");
  /** Calendar weeks. */
  weeks = $state(true);
  /** Align the month columns by weekday. */
  align = $state(false);
  focusDay = $state<DayNumber | undefined>(undefined);
  selection = $state<{ anchor: DayNumber; head: DayNumber } | undefined>(undefined);
  hint = $state.raw<Hint | undefined>(undefined);
  /**
   * What the hint line says while there is no hint: the result of the last change, or why a key did nothing
   * (status.ts). The next preview or change replaces it; there is no timer, so it stays true.
   */
  status = $state.raw<Status | undefined>(undefined);
  /** Counts the statuses reported, so the hint line can announce the same text again. */
  statusCount = $state(0);
  #selectMode = $state(false);

  /**
   * The touch selection mode (docs/dev/en/reference/calendar-interaction.md, "Touch"): a drag or two taps select a
   * range, which the selection bar applies. Leaving it ends the selection and its hint.
   */
  get selectMode(): boolean {
    return this.#selectMode;
  }

  set selectMode(on: boolean) {
    this.#selectMode = on;
    if (!on) {
      this.selection = undefined;
      this.hint = undefined;
    }
  }

  /**
   * What went wrong with the engine of the plan on screen, for the main screen's alert line: `"failed"` when a
   * change or a preview failed (the next successful change clears it), `"dead"` when its worker died. A dead worker
   * is not restarted: only it held the plan, so the alert asks for a reload until a file is accepted or the plan is
   * closed.
   */
  engineError = $state<"failed" | "dead" | undefined>(undefined);
  /**
   * Counts the failures shown: the alert lines are inserted again for each, so a second failure in a row is
   * announced too. Failures while the worker is dead don't count; they would repeat the alert on every pointer move.
   */
  engineErrorCount = $state(0);

  /** The example couldn't be opened; the start screen says so. */
  openFailed = $state(false);

  /** Where the open of a file stands, for the open dialog; `undefined` while no file opens. */
  opening = $state.raw<OpenStage | undefined>(undefined);
  /**
   * The file the plan was opened from or last saved as; `undefined` for the example and for a new plan until they
   * are saved.
   */
  file = $state.raw<OpenFile | undefined>(undefined);
  /**
   * The plan on screen came from the New dialog and was never saved (docs/dev/en/reference/file-operations.md,
   * "Unsaved state"): true from Create until its first successful save, a download included. Opening a file, the
   * example or Close ends it.
   */
  isNew = $state(false);
  /**
   * Raised by every successful Create of the New dialog: the main screen then gives the focus to the toolbar's
   * heading, whichever button ran New.
   */
  createdPlans = $state(0);
  /** The hint line has announced the resting text of the new plan on screen; it is announced once per new plan. */
  restingAnnounced = $state(false);
  /**
   * The plan on screen had a leave change since it was opened or created: a successful `apply`. An undo or a redo
   * is never the first one, as the history starts afresh with the plan. It ends a new plan's resting text
   * (docs/dev/en/reference/calendar-interaction.md, "First steps"); source and settings edits don't.
   */
  leaveChanged = $state(false);
  /**
   * The kind of the last input on the page, for the variant of the hint line's resting text: a key press, a touch
   * or pen, or a mouse; `undefined` before the first one.
   */
  lastInput = $state<"keyboard" | "touch" | "mouse" | undefined>(undefined);

  /**
   * Where the New dialog stands: its engine is asked for the setup data (`"loading"`), that failed (`"failed"`, with
   * `newFailed` `"other"`; only Back to the ways-in page and Cancel are left), the dialog takes answers
   * (`"ready"`), or Create waits for the worker (`"creating"`); `undefined` while New isn't open.
   */
  newStage = $state<"loading" | "failed" | "ready" | "creating" | undefined>(undefined);
  /** What the New dialog shows of the holiday data, once its engine has answered. */
  newSetup = $state.raw<SetupData | undefined>(undefined);
  /**
   * Why the last request of Empty or of the rule set failed, its setup data included: the worker's reason when it
   * refused to build the plan, `"other"` for anything else, such as a dead worker. The next Create clears it. The
   * next period's page has its own, `nextFailed`.
   */
  newFailed = $state<BuildFailure | "other" | undefined>(undefined);
  /**
   * Why the last Create of the next period failed, as `newFailed` says it. Empty's setup data has nothing to do with
   * that page, so its failure never shows here.
   */
  nextFailed = $state<BuildFailure | "other" | undefined>(undefined);
  /**
   * The answers of the last New that was cancelled, which the next New starts from. They live in memory for the page
   * session only, never in the browser's storage, and go when Create succeeds.
   */
  newAnswers = $state.raw<NewAnswers | undefined>(undefined);
  /** What the New dialog shows: `undefined` on its ways-in page, which every New opens on. */
  newMode = $state.raw<NewMode | undefined>(undefined);
  /** The way whose button takes the focus on the ways-in page: the way the user came back from. */
  newBack = $state<NewWay | undefined>(undefined);
  /** The ways-in page asks to choose the rule set again: the user went back from its first step. */
  newRuleSetAgain = $state(false);
  /**
   * New → "Aus Regelwerk…" runs: the New dialog closed for the file picker and the open dialog, and `back` is the way
   * the ways-in page gives the focus to when they return to it. A plan file never opens during it.
   */
  newRun = $state.raw<{ readonly back: NewWay } | undefined>(undefined);
  /**
   * The box on New's last step asks for calendar sources: Create then opens the Kalenderquellen dialog on the new
   * plan (docs/dev/en/reference/calendar-sources.md, "Opening"). It lasts for the New run: Back, Next, the ways-in
   * page, a failed Create and "Aus Regelwerk…" with its picker and open dialog keep it. A fresh New, a plain Open,
   * Cancel and a successful Create end it. It lives in memory only, never in `newAnswers` or the browser's storage.
   */
  newSources = $state(false);
  /**
   * A successful Create with `newSources` set: the way it came from. The main screen takes it, clears it and opens
   * the Kalenderquellen dialog on the new plan.
   */
  sourcesAfterCreate = $state<NewWay | undefined>(undefined);
  /** The next period's Create waits for the plan's worker or for the fresh worker that opens its text. */
  nextCreating = $state(false);
  /** The next period's file, held back because the leave of the plan on screen was left out (`left`). */
  heldNext = $state.raw<{ readonly text: string; readonly left: NextLeftOut } | undefined>(undefined);

  #saving = $state(false);
  /** A save runs, from the click until the worker committed it or it failed. */
  get saving(): boolean {
    return this.#saving;
  }

  #downloads = $state(0);
  /** The saves that went out as a download in this page session. */
  get downloads(): number {
    return this.#downloads;
  }

  /**
   * The download note was closed (docs/dev/en/reference/file-operations.md, "Download note"); it doesn't come back
   * in this page session, also not after Close or another file.
   */
  downloadNoteClosed = $state(false);

  /** The engine that holds the plan on screen; set only when the user accepts a file. */
  #engine: Engine | undefined;
  /**
   * The engine of the file that opens, or of the New dialog. Every open gets a fresh worker and the current one
   * never gets an open: a second open on one worker would replace the first, and a refusal would clear its plan.
   * There is one at a time, so no file opens while New is open, and New doesn't start while a file opens.
   */
  #pending: Engine | undefined;
  /** Raised by every new open and by Cancel; an open whose token is no longer current changes nothing. */
  #token = 0;
  /** The plan read and checked, waiting for the user to accept its list. */
  #opened: { readonly state: PlanState; readonly picked: PickedFile } | undefined;
  /** The rule set read and checked, waiting for the user to create a plan from it; `name` is its file's. */
  #ruleSet: { readonly meta: RuleSetMeta; readonly name: string } | undefined;
  /**
   * The engine that opens the next period's text. It is not `#pending`: that one keeps Empty's setup data, should
   * the user go back to the ways-in page.
   */
  #nextEngine: Engine | undefined;
  /** Raised by every Create of the next period and by Cancel; an answer whose run is no longer current changes nothing. */
  #nextRun = 0;

  /** Starts an engine whose death `#died` hears. */
  #start(): Engine {
    const engine = startEngine(
      workerSource,
      (url) => new Worker(url),
      (error) => this.#died(engine, error),
    );
    return engine;
  }

  /** Starts the engine for a file to open, as `#pending`. */
  #startPending(): Engine {
    const engine = this.#start();
    this.#pending = engine;
    return engine;
  }

  /**
   * Whether this engine is the one of the open that runs. A method, not a comparison in place: TypeScript keeps the
   * guard's narrowing of `#pending` to `undefined` across the awaits that follow it.
   */
  #isPending(engine: Engine): boolean {
    return engine === this.#pending;
  }

  /**
   * A worker died: the opening one gives the `failed` message, the New dialog's one its `"other"` failure, and the
   * one of the plan on screen the alert to reload. While the setup data loads, New's stage turns `"failed"`. While
   * Empty's Create waits, the Create failure `"other"` shows; while the rule set's Create waits, the stage turns
   * `"failed"`, since no worker holds the rule set any more. While the dialog is ready, it shows nothing: Empty's
   * next Create starts a fresh engine, and the rule set's next Create turns the stage `"failed"`.
   */
  #died(engine: Engine, error: Error): void {
    if (engine === this.#nextEngine) {
      this.#nextEngine = undefined;
      this.nextCreating = false;
      this.nextFailed = "other";
      console.error(error);
    } else if (engine === this.#engine) {
      this.engineError = "dead";
      this.engineErrorCount += 1;
      console.error(error);
    } else if (this.#isPending(engine) && this.opening !== undefined) this.#fail(engine, this.opening.name);
    else if (this.#isPending(engine) && this.newStage !== undefined) {
      this.#pending = undefined;
      if (this.newStage === "creating") {
        // No worker holds the rule set any more, so its steps can't create; Empty's next Create starts a fresh one.
        this.newStage = this.newMode?.kind === "ruleSet" ? "failed" : "ready";
        this.newFailed = "other";
      } else if (this.newStage === "loading") {
        this.newStage = "failed";
        this.newFailed = "other";
      }
      console.error(error);
    }
  }

  /** A file opens, its dialog or New shows, or a save runs: no other open, New or Close starts. */
  #occupied(): boolean {
    return this.opening !== undefined || this.#pending !== undefined || this.newStage !== undefined || this.#saving;
  }

  /**
   * A request to `engine` rejected. Only a failure of the engine of the plan on screen is shown, and a death stays
   * shown over it. An engine stopped on purpose (a file accepted in its place) rejects what it still had in flight;
   * that is the stop itself and says nothing. Each failure is logged once: after a death the requests that still
   * come (a drag's previews) only reject, without a log. `engine` is `undefined` when no plan was open, which only a
   * mistake in the page can cause; that is logged without an alert. Returns whether the failure is shown.
   */
  #failed(engine: Engine | undefined, error: unknown): boolean {
    if (engine === undefined) {
      console.error(error);
      return false;
    }
    if (engine !== this.#engine) return false;
    if (this.engineError === "dead") return true;
    this.engineError = "failed";
    this.engineErrorCount += 1;
    console.error(error);
    return true;
  }

  /** Stops the opening engine and shows that opening failed, unless it was already handled. */
  #fail(engine: Engine, name: string): void {
    if (!this.#isPending(engine)) return;
    engine.stop();
    this.#pending = undefined;
    this.#opened = undefined;
    this.#ruleSet = undefined;
    this.opening = { step: "refused", name, refusal: { code: "failed" } };
  }

  /**
   * The opened plan becomes the one on screen; the worker that held the plan before stops. `keepHandle` is false
   * after "Open without these parts": writing over the file in place would lose the dropped parts for good.
   */
  #accept(engine: Engine, state: PlanState, picked: PickedFile | undefined, keepHandle = true): void {
    if (this.#engine !== engine) this.#engine?.stop();
    this.#engine = engine;
    this.#pending = undefined;
    this.#opened = undefined;
    this.#ruleSet = undefined;
    this.newRun = undefined;
    this.state = state;
    this.isNew = false;
    this.restingAnnounced = false;
    this.leaveChanged = false;
    const handle = keepHandle ? picked?.handle : undefined;
    this.file = picked === undefined ? undefined : handle === undefined ? { name: picked.file.name } : { name: picked.file.name, handle };
    if (handle instanceof Promise) this.#follow(handle);
    this.focusDay = initialFocusDay(state.meta.period, today());
    this.selectMode = false;
    this.selection = undefined;
    this.hint = undefined;
    this.status = undefined;
    this.engineError = undefined;
    this.screen = "main";
    this.opening = undefined;
  }

  /** A drop's handle replaces its promise once it resolves, while that file is still the one on screen. */
  #follow(promise: Promise<FileHandle | undefined>): void {
    const settle = (handle: FileHandle | undefined): void => {
      const file = this.file;
      if (file?.handle !== promise) return;
      const rest = file.saved === undefined ? { name: file.name } : { name: file.name, saved: file.saved };
      this.file = handle === undefined ? rest : { ...rest, handle };
    };
    promise.then(settle, () => settle(undefined));
  }

  /** The engine that holds the plan on screen. */
  #current(): Engine {
    if (this.#engine === undefined) throw new Error("No plan is open");
    return this.#engine;
  }

  /** Opens the built-in example from its data block and shows the main screen, without the open dialog. */
  async openExample(): Promise<void> {
    if (this.#occupied()) return;
    const token = ++this.#token;
    this.openFailed = false;
    const text = document.getElementById(EXAMPLE_BLOCK_ID)?.textContent;
    if (!text) {
      this.openFailed = true;
      console.error(new Error(`The page has no #${EXAMPLE_BLOCK_ID} data block.`));
      return;
    }
    const engine = this.#startPending();
    try {
      const outcome = await engine.open(text, true);
      if (token !== this.#token || !this.#isPending(engine)) return;
      if (outcome.kind !== "plan") throw new Error(outcome.kind === "refused" ? outcome.refusal.code : "notAPlan");
      this.#accept(engine, outcome.state, undefined);
    } catch (error) {
      if (!this.#isPending(engine)) return;
      engine.stop();
      this.#pending = undefined;
      this.openFailed = true;
      console.error(error);
    }
  }

  /**
   * Opens a picked or dropped file in a fresh worker: reading, checking, then the list or the refusal in the open
   * dialog. The plan on screen stays until the user accepts the new file. One open at a time: nothing starts while
   * another runs or its dialog shows, while New is open, nor while a save runs. During a New run (`newRun`) a plan
   * file never opens: its worker stops, and the dialog says that it is no rule set (`notRuleSet`).
   */
  async openFile(picked: PickedFile): Promise<void> {
    if (this.#occupied()) return;
    const token = ++this.#token;
    const { name } = picked.file;
    // Size first: a file far over the limit is never read (docs/dev/en/reference/security.md).
    if (tooLargeToRead(picked.file.size)) {
      this.opening = { step: "refused", name, refusal: { code: "tooLarge" } };
      return;
    }
    this.opening = { step: "reading", name };
    let text: string;
    try {
      text = await picked.file.text();
    } catch {
      if (token === this.#token) this.opening = { step: "refused", name, refusal: { code: "unreadable" } };
      return;
    }
    if (token !== this.#token) return;
    const engine = this.#startPending();
    let outcome;
    try {
      outcome = await engine.open(text, false, (done, total) => {
        if (token === this.#token && this.#isPending(engine)) this.opening = { step: "checking", name, done, total };
      });
    } catch (error) {
      // A rejection after Cancel is the stop itself.
      if (token !== this.#token) return;
      this.#fail(engine, name);
      console.error(error);
      return;
    }
    if (token !== this.#token || !this.#isPending(engine)) return;
    if (outcome.kind === "refused" || (outcome.kind === "plan" && this.newRun !== undefined)) {
      engine.stop();
      this.#pending = undefined;
      this.opening = outcome.kind === "refused" ? { step: "refused", name, refusal: outcome.refusal } : { step: "notRuleSet", name };
    } else if (outcome.kind === "plan" && outcome.list.total === 0) {
      this.#accept(engine, outcome.state, picked);
    } else {
      if (outcome.kind === "plan") this.#opened = { state: outcome.state, picked };
      else this.#ruleSet = { meta: outcome.ruleSet, name };
      this.opening = { step: "list", name, kind: outcome.kind, list: outcome.list };
    }
  }

  /**
   * Shows a refusal the page found itself, such as a drop of more than one file. Nothing shows while a file opens or
   * a save runs: the dialog would stay open after the save, and the Close or Open that waits for it would be lost.
   */
  refuse(refusal: PageRefusal, name = ""): void {
    if (this.#occupied()) return;
    this.opening = { step: "refused", name, refusal };
  }

  /** Skips the rest of the check of the file that opens. */
  skipCheck(): void {
    this.#pending?.skip();
  }

  /**
   * The dialog's OK: a plan's list opens the plan. A rule set's list opens the New dialog on the rule set's worker,
   * which keeps the rule set and is asked for the setup data; the New run ends. A refusal and a plan file within a
   * New run close the dialog, and during a New run the ways-in page opens again.
   */
  acceptOpen(): void {
    const stage = this.opening;
    if (stage === undefined) return;
    if (stage.step === "list" && stage.kind === "plan" && this.#opened !== undefined && this.#pending !== undefined) {
      this.#accept(this.#pending, this.#opened.state, this.#opened.picked, stage.list.counts.error === 0);
    } else if (stage.step === "list" && stage.kind === "ruleSet" && this.#ruleSet !== undefined && this.#pending !== undefined) {
      const engine = this.#pending;
      const { meta, name } = this.#ruleSet;
      this.#ruleSet = undefined;
      this.opening = undefined;
      this.newRun = undefined;
      this.newBack = undefined;
      this.newRuleSetAgain = false;
      this.newMode = { kind: "ruleSet", meta, name, steps: ruleSetSteps(meta) };
      this.#loadSetup(engine);
    } else if (stage.step === "list" || stage.step === "refused" || stage.step === "notRuleSet") {
      this.#closeOpen();
    }
  }

  /** Cancel at any step: the new worker stops, and the plan on screen stays. During a New run the ways-in page opens again. */
  cancelOpen(): void {
    this.#token += 1;
    this.#closeOpen();
  }

  /** Stops the worker of the file that opened and closes the open dialog; during a New run, back to the ways-in page. */
  #closeOpen(): void {
    const run = this.newRun;
    this.#pending?.stop();
    this.#pending = undefined;
    this.#opened = undefined;
    this.#ruleSet = undefined;
    this.opening = undefined;
    if (run !== undefined) this.startNew({ back: run.back });
  }

  /**
   * Closes the open dialog that says a file is no rule set, for "Andere Datei wählen…", whose picker opens next. The
   * New run stays, so the next file is again taken as a rule set.
   */
  closeNotRuleSet(): void {
    if (this.opening?.step === "notRuleSet") this.opening = undefined;
  }

  /**
   * Opens the New dialog on its ways-in page: a fresh engine, `#pending` as for a file that opens, is asked for the
   * setup data of Empty. The plan on screen stays until Create succeeds. The answers kept by the last Cancel stay for
   * the dialog to start from. A failed answer sets the stage `"failed"`; the ways stay usable. `back` is the way whose
   * button takes the focus, `ruleSetAgain` asks to choose the rule set again. The New run, if any, ends. Nothing
   * starts while a file opens or its dialog shows, while New is already open, nor while a save runs.
   */
  startNew(options: { back?: NewWay; ruleSetAgain?: boolean } = {}): void {
    if (this.#occupied()) return;
    // A New run's return to the ways-in page, the only start with `back`, is the same New; any other start is a fresh
    // one, also while a run is left over from a picker whose cancel the browser never reported.
    if (options.back === undefined) this.newSources = false;
    this.newRun = undefined;
    this.newMode = undefined;
    this.newBack = options.back;
    this.newRuleSetAgain = options.ruleSetAgain ?? false;
    this.#loadSetup(this.#startPending());
  }

  /** Asks `engine`, the New dialog's `#pending`, for the setup data: `"loading"`, then `"ready"` or `"failed"`. */
  #loadSetup(engine: Engine): void {
    this.newSetup = undefined;
    this.newFailed = undefined;
    this.newStage = "loading";
    engine.setupData().then(
      (data) => {
        if (!this.#isPending(engine)) return;
        this.newSetup = data;
        this.newStage = "ready";
      },
      (error: unknown) => {
        // A rejection after Cancel is the stop itself; a death was handled in `#died`.
        if (!this.#isPending(engine)) return;
        engine.stop();
        this.#pending = undefined;
        this.newFailed = "other";
        this.newStage = "failed";
        console.error(error);
      },
    );
  }

  /** Whether the New dialog waits for a Create of any way; it then takes no other step but Cancel. */
  #newBusy(): boolean {
    return this.newStage === "creating" || this.nextCreating;
  }

  /**
   * A way of the ways-in page that stays in the dialog: Empty's steps, or the next period's page, which needs a plan
   * on screen other than the example (`nextBasis`). The failure of an earlier Create goes; a failed setup data stays.
   * Nothing happens while the ways-in page's save runs.
   */
  chooseWay(way: "empty" | "next"): void {
    if (this.newStage === undefined || this.newMode !== undefined || this.#newBusy() || this.#saving) return;
    if (way === "next" && this.nextBasis === undefined) return;
    if (this.newStage !== "failed") this.newFailed = undefined;
    this.nextFailed = undefined;
    this.newBack = way;
    this.newMode = { kind: way };
  }

  /**
   * Back to the ways-in page, with the focus on the way the user leaves. From a rule set, its engine stops: its
   * answers belong to a file that is closed now. A fresh engine is asked for Empty's setup data, and the page asks to
   * choose the rule set again. The next period's answers and held text stay while the dialog is open.
   */
  backToWays(): void {
    const mode = this.newMode;
    if (mode === undefined || this.newStage === undefined || this.#newBusy()) return;
    this.newMode = undefined;
    this.newBack = mode.kind;
    if (this.newStage !== "failed") this.newFailed = undefined;
    this.nextFailed = undefined;
    if (mode.kind !== "ruleSet") return;
    this.newRuleSetAgain = true;
    this.#pending?.stop();
    this.#loadSetup(this.#startPending());
  }

  /**
   * "Aus Regelwerk…": New ends as by Cancel, `answers` kept as there, so that the file picker and the open dialog can
   * show. The New run starts: their Cancel returns to the ways-in page, with the focus on "Aus Regelwerk…". Nothing
   * happens while the ways-in page's save runs, whose result would then belong to no page.
   */
  leaveForRuleSet(answers?: NewAnswers): void {
    if (this.newStage === undefined || this.newMode !== undefined || this.#newBusy() || this.#saving) return;
    this.#stopNew(answers);
    this.newRun = { back: "ruleSet" };
  }

  /**
   * The New dialog's Create of Empty: the worker builds the plan from `setup` and opens it, unsaved. On success the
   * plan becomes the one on screen without a file, as the example does, and the New state goes; true then. A refusal
   * to build sets `newFailed` to the worker's reason and keeps the engine for another Create. Any other failure
   * sets `"other"` and stops the engine; the next Create starts a fresh one. False also when Empty's steps don't
   * show or aren't ready.
   */
  async createPlan(setup: NewSetup): Promise<boolean> {
    if (this.newMode?.kind !== "empty") return false;
    return this.#create((engine) => engine.create(setup), true, "empty");
  }

  /**
   * The New dialog's Create from a rule set: the rule set's worker builds the plan from `setup`, with the stages of
   * `createPlan`. Any failed answer of the worker keeps the rule set for another Create, and `newFailed` names its
   * reason, or `"other"`. A failure in the page itself stops the engine, and a dead worker takes the rule set with
   * it: then the stage turns `"failed"`, and only Back and Cancel are left.
   */
  async createFromRuleSet(setup: PersonalSetup): Promise<boolean> {
    if (this.newMode?.kind !== "ruleSet") return false;
    return this.#create((engine) => engine.planFromRuleSet(setup), false, "ruleSet");
  }

  /**
   * The Create of Empty and of the rule set, `way`, on `#pending`; with `fresh`, a fresh engine where none is left.
   */
  async #create(request: (engine: Engine) => Promise<OpenOutcome>, fresh: boolean, way: "empty" | "ruleSet"): Promise<boolean> {
    if (this.newStage !== "ready" || this.#saving) return false;
    const engine = this.#pending ?? (fresh ? this.#startPending() : undefined);
    if (engine === undefined) {
      // Only the rule set's Create gets here: no worker holds the rule set any more.
      this.newStage = "failed";
      this.newFailed = "other";
      return false;
    }
    this.newStage = "creating";
    this.newFailed = undefined;
    try {
      const outcome = await request(engine);
      if (!this.#isPending(engine) || this.newStage !== "creating") return false;
      if (outcome.kind !== "plan") throw new Error(outcome.kind === "refused" ? outcome.refusal.code : "notAPlan");
      this.#created(engine, outcome.state, way);
      return true;
    } catch (error) {
      // A rejection after Cancel is the stop itself; a death was handled in `#died`.
      if (!this.#isPending(engine)) return false;
      this.newStage = "ready";
      if (error instanceof EngineError && (error.reason !== undefined || !fresh)) {
        // The worker answered `failed` and keeps what it held: the rule set stays for another Create.
        this.newFailed = error.reason ?? "other";
        if (error.reason === undefined) console.error(error);
        return false;
      }
      engine.stop();
      this.#pending = undefined;
      // Without a worker the rule set's steps can't create any more; Empty's next Create starts a fresh one.
      if (!fresh) this.newStage = "failed";
      this.newFailed = "other";
      console.error(error);
      return false;
    }
  }

  /**
   * A Create of `way` succeeded: the New state and the kept answers go, and the new plan, unsaved, is the one on
   * screen. With the box checked, the main screen is asked to open the Kalenderquellen dialog (`sourcesAfterCreate`).
   */
  #created(engine: Engine, state: PlanState, way: NewWay): void {
    if (this.#pending !== engine) this.#pending?.stop();
    this.#pending = undefined;
    this.#endNew();
    this.newAnswers = undefined;
    this.sourcesAfterCreate = this.newSources ? way : undefined;
    this.newSources = false;
    this.#accept(engine, state, undefined);
    this.isNew = true;
    this.createdPlans += 1;
  }

  /**
   * What the next period's page knows of the plan on screen: its period, the allowance and the days that remain, as
   * the allowance panel shows them, and its name. `undefined` without a plan and for the example.
   */
  get nextBasis(): NextBasis | undefined {
    const state = this.state;
    if (state === undefined || state.meta.example) return undefined;
    const fileName = this.file?.name;
    const language = fileLanguage();
    const range = state.meta.period;
    const sourceIn = (locale: "de" | "en"): string =>
      i18n.t("new.nextPeriod.sourceName", { period: planPeriodText(range, locale) }, locale);
    return {
      range,
      allowance: state.meta.allowance,
      remaining: state.result.totals.remaining,
      name: planName(state.meta.name, fileName, language, i18n.t("plan.newName", undefined, language)),
      previousName: { de: sourceIn("de"), en: sourceIn("en") },
    };
  }

  /**
   * The next period's Create: the worker of the plan on screen writes the next period's file, and its text opens in a
   * fresh worker, unsaved, as Empty's Create does; `"created"` then. When the leave of the plan on screen was left
   * out of it, the text is held back (`heldNext`) and the reason is returned; `createHeld` opens it. False on a
   * failure, whose reason `nextFailed` names, after Cancel, and when the page doesn't show. The plan's worker is never
   * stopped: Cancel only drops its answer.
   */
  async createNext(setup: NextSetup, include: boolean): Promise<"created" | NextLeftOut | false> {
    const engine = this.#engine;
    if (this.newMode?.kind !== "next" || this.#newBusy() || this.#saving || engine === undefined || this.nextBasis === undefined) return false;
    const run = ++this.#nextRun;
    this.nextCreating = true;
    this.nextFailed = undefined;
    this.heldNext = undefined;
    let file: NextFile;
    try {
      file = await engine.next(setup, include);
    } catch (error) {
      if (run !== this.#nextRun) return false;
      this.nextCreating = false;
      if (error instanceof EngineError && error.reason !== undefined) this.nextFailed = error.reason;
      else {
        this.nextFailed = "other";
        console.error(error);
      }
      return false;
    }
    if (run !== this.#nextRun) return false;
    if (file.left !== undefined) {
      this.nextCreating = false;
      this.heldNext = { text: file.text, left: file.left };
      return file.left;
    }
    return (await this.#openNext(file.text, run)) ? "created" : false;
  }

  /** Opens the held next period's file, without the leave that was left out; true when it is the plan on screen. */
  async createHeld(): Promise<boolean> {
    const held = this.heldNext;
    if (held === undefined || this.newMode?.kind !== "next" || this.#newBusy() || this.#saving) return false;
    const run = ++this.#nextRun;
    this.nextCreating = true;
    this.nextFailed = undefined;
    return this.#openNext(held.text, run);
  }

  /** Drops the held next period's file: the period or the include box changed. */
  dropHeld(): void {
    this.heldNext = undefined;
  }

  /** Opens the next period's text in a fresh worker as unsaved and accepts it, unless Cancel came first. */
  async #openNext(text: string, run: number): Promise<boolean> {
    const engine = this.#start();
    this.#nextEngine = engine;
    try {
      const outcome = await engine.open(text, false, undefined, true);
      if (run !== this.#nextRun || engine !== this.#nextEngine) return false;
      if (outcome.kind !== "plan") throw new Error(outcome.kind === "refused" ? outcome.refusal.code : "notAPlan");
      this.#nextEngine = undefined;
      this.#created(engine, outcome.state, "next");
      return true;
    } catch (error) {
      // A rejection after Cancel is the stop itself; a death was handled in `#died`.
      if (run !== this.#nextRun || engine !== this.#nextEngine) return false;
      engine.stop();
      this.#nextEngine = undefined;
      this.nextCreating = false;
      this.nextFailed = "other";
      console.error(error);
      return false;
    }
  }

  /**
   * The New dialog's Cancel, also Escape: its engine stops, and the plan on screen stays. `answers`, Empty's answers
   * when it had any, are kept for the next New; without them the ones kept before stay. A next period's Create that
   * runs is dropped: the worker of the plan on screen goes on, the fresh one that opens its text stops. The New run
   * ends with the box (`newSources`).
   */
  cancelNew(answers?: NewAnswers): void {
    this.newSources = false;
    this.#stopNew(answers);
  }

  /** Cancel without the end of the New run: "Aus Regelwerk…" goes on in the picker and the open dialog. */
  #stopNew(answers?: NewAnswers): void {
    if (this.newStage === undefined) return;
    if (answers !== undefined) this.newAnswers = answers;
    this.#pending?.stop();
    this.#pending = undefined;
    this.#endNew();
  }

  /** Clears the New state; a next period's Create that runs is dropped. */
  #endNew(): void {
    this.#nextRun += 1;
    this.#nextEngine?.stop();
    this.#nextEngine = undefined;
    this.newStage = undefined;
    this.newSetup = undefined;
    this.newFailed = undefined;
    this.newMode = undefined;
    this.newBack = undefined;
    this.newRuleSetAgain = false;
    this.nextCreating = false;
    this.nextFailed = undefined;
    this.heldNext = undefined;
  }

  /**
   * An apply, edit, undo or redo is on its way to the worker. The calendar ignores new input meanwhile: it would be
   * computed from the state before the change (a second click wouldn't take the first one back).
   */
  applying = $state(false);
  #inFlight = 0;

  /**
   * Waits for a new state from the worker, with `applying` set meanwhile, and reports `status` in the same step:
   * no render shows the new plan with the old status, and the hint line goes from one result straight to the
   * next, without an empty or a mixed text that screen readers would hear and the sheet's line would jump for.
   * `status` may be a function of the answer's `step`, for an undo and a redo that name the step they moved over.
   * With `clearsHint`, the new state also clears a selection's `hint`, which
   * was computed for the plan before: an undo, a redo and an edit; a leave apply keeps it. Returns true when the
   * state updated, the reason of a refused edit, which sets no `engineError`, and else false. A failure never
   * rejects: it sets `engineError` (`#failed`).
   */
  async #change(
    request: (engine: Engine) => Promise<{ readonly state: PlanState; readonly step?: StepLabel | undefined }>,
    status: Status | ((step: StepLabel | undefined) => Status) | undefined,
    clearsHint = false,
  ): Promise<boolean | EditFailure> {
    this.#inFlight += 1;
    this.applying = true;
    let engine: Engine | undefined;
    try {
      engine = this.#current();
      const { state, step } = await request(engine);
      // An answer that came just before its engine was stopped for another file must not replace that file's plan.
      if (engine !== this.#engine) return false;
      this.state = state;
      if (clearsHint) this.hint = undefined;
      if (this.engineError === "failed") this.engineError = undefined;
      this.report(typeof status === "function" ? status(step) : status);
      return true;
    } catch (error) {
      if (error instanceof EngineError && error.edit !== undefined && engine === this.#engine) return error.edit;
      this.#failed(engine, error);
      return false;
    } finally {
      this.#inFlight -= 1;
      this.applying = this.#inFlight > 0;
    }
  }

  /**
   * Saves the plan (docs/dev/en/reference/file-operations.md, "Save" and "Save as"); true when the file was written
   * or downloaded and the worker committed it. Call it inside the click: the call that needs the user's action,
   * the write permission or the save picker, starts before the first `await`. Save writes through the file's
   * handle; without one, Save as, and Save in the example ask the save picker, where the browser has it. Every
   * failure but the picker's cancel falls back to the download. Nothing happens while another save runs, nor when
   * the worker died: it holds the plan, so there is nothing to write, and the browser shouldn't ask for anything.
   */
  async save(mode: "save" | "saveAs"): Promise<boolean> {
    const state = this.state;
    const engine = this.#engine;
    if (this.#saving || this.engineError === "dead" || state === undefined || engine === undefined) return false;
    const file = this.file;
    const copy = mode === "saveAs" || state.meta.example || file === undefined;
    // `file === undefined` is in `copy` already; it is repeated only for TypeScript's narrowing of `file`.
    const nameFor = (revision: number): string => (copy || file === undefined ? copyName(state.meta) : saveName(file.name, revision));
    const target = saveTarget(copy ? undefined : resolved(file?.handle), nameFor(Math.min(state.revision + 1, Number.MAX_SAFE_INTEGER)));
    this.#saving = true;
    this.#inFlight += 1;
    this.applying = true;
    try {
      // A worker that dies while the save picker is open rejects this at once: the user's later pick is dropped,
      // nothing is written there, and the alert asks for a reload.
      const [where, written] = await Promise.all([target, engine.save(copy ? "copy" : "same")]);
      if (engine !== this.#engine || where === "cancelled") return false;
      const out = await writeOut(where, written.text, nameFor(written.revision));
      if (out.downloaded) this.#downloads += 1;
      if (engine !== this.#engine) return false;
      const committed = await engine.saved(written.token);
      if (engine !== this.#engine) return false;
      // After a download, Save keeps the handle it had, and with it the handle's name: the next Save writes into
      // that file. A copy has none. The download's name is in the hint line's status.
      const handle = out.downloaded ? (copy ? undefined : this.file?.handle) : where;
      const saved = { at: Date.now(), downloaded: out.downloaded };
      this.state = committed;
      if (handle === undefined) this.file = { name: out.name, saved };
      else this.file = { name: resolved(handle)?.name ?? this.file?.name ?? out.name, handle, saved };
      this.isNew = false;
      if (this.engineError === "failed") this.engineError = undefined;
      this.report({ kind: "saved", name: out.name, downloaded: out.downloaded });
      return true;
    } catch (error) {
      this.#failed(engine, error);
      return false;
    } finally {
      this.#saving = false;
      this.#inFlight -= 1;
      this.applying = this.#inFlight > 0;
    }
  }

  /**
   * Closes the plan on screen (docs/dev/en/reference/file-operations.md, "Close"): its engine stops, the plan, its
   * file, the hint, the status, the selection and the engine error go, and the start screen shows. Nothing happens
   * while a save runs, a file opens or New is open. The prompt over unsaved changes comes before this
   * (`fileCommands.close`).
   */
  close(): void {
    if (this.#occupied()) return;
    this.#engine?.stop();
    this.#engine = undefined;
    this.state = undefined;
    this.file = undefined;
    this.isNew = false;
    this.selectMode = false;
    this.selection = undefined;
    this.hint = undefined;
    this.status = undefined;
    this.engineError = undefined;
    this.focusDay = undefined;
    this.screen = "start";
  }

  /** Shows a status in the hint line in place of the last one, announced also when its text is the same. */
  report(status: Status | undefined): void {
    this.status = status;
    this.statusCount += 1;
  }

  /**
   * Shows what the Kalenderquellen dialog's last action did; the dialog calls it when it closes. It goes as every
   * status goes: the next preview or change replaces it.
   */
  sourceResult(result: SourceResult): void {
    this.report({ kind: "source", result });
  }

  /** Sets the plan's own leave and then says what changed; no worker call when nothing changes. */
  async apply(changes: readonly LeaveChange[]): Promise<void> {
    if (changes.length === 0) return;
    const copy = $state.snapshot(changes);
    const days = new Set(changes.map((change) => change.day));
    const [day] = days;
    const changed = await this.#change(
      async (engine) => ({ state: await engine.apply(copy) }),
      days.size === 1 && day !== undefined ? { kind: "day", day } : { kind: "days", count: days.size },
    );
    if (changed === true) this.leaveChanged = true;
  }

  /**
   * Edits the plan's terms or sources as one undo step; `names` is the edited source's name in German and English,
   * for the step's label. Returns true when the state updated, and the reason when the worker refused the edit; the
   * plan then stays as it was. A successful edit replaces the hint line's text: it clears a selection's hint, and
   * the status names a settings edit; after a source edit there is no status until the Kalenderquellen dialog
   * reports its result (`sourceResult`). On a new plan before its first leave change the line then keeps its
   * resting text; on any other plan it shows that result, unannounced.
   * Nothing happens, and false comes back, while a save runs, a file opens or New is open, and when the worker
   * failed or died, which `engineError` shows.
   */
  async edit(edit: PlanEdit, names: { readonly de: string; readonly en: string }): Promise<boolean | EditFailure> {
    if (this.#occupied()) return false;
    const copy: PlanEdit = $state.snapshot(edit);
    const label = { de: names.de, en: names.en };
    const status: Status | undefined = copy.kind === "settings" ? { kind: "edited", step: { kind: "settings" } } : undefined;
    return await this.#change(async (engine) => ({ state: await engine.edit(copy, label) }), status, true);
  }

  /**
   * Reads an iCal file in the worker of the plan on screen, for its period and the time zone `zone`, without one the
   * device's; without `text`, the worker reads the text of the last read again with these options. Returns the
   * groups or the refusal. `undefined` while a save runs, a file opens or New is open, when the plan on screen
   * changed meanwhile, when no plan is open, which is logged, and when the worker failed, which `engineError` shows.
   */
  async icsRead(options: Omit<IcsReadOptions, "zone"> & { readonly zone?: string }): Promise<IcsReadOutcome | undefined> {
    if (this.#occupied()) return undefined;
    const { zone = Intl.DateTimeFormat().resolvedOptions().timeZone, ...rest } = $state.snapshot(options);
    return await this.#read((engine) => engine.icsRead({ ...rest, zone }));
  }

  /**
   * Reads another plan's file in the worker of the plan on screen as leave from another plan. Returns the read or
   * the refusal, and `undefined` as `icsRead` does.
   */
  async otherPlanRead(text: string): Promise<OtherPlanReadOutcome | undefined> {
    if (this.#occupied()) return undefined;
    return await this.#read((engine) => engine.otherPlanRead(text));
  }

  /** A read in the worker of the plan on screen that changes no plan: `undefined` when the plan changed meanwhile or the read failed. */
  async #read<T>(read: (engine: Engine) => Promise<T>): Promise<T | undefined> {
    let engine: Engine | undefined;
    try {
      engine = this.#current();
      const answer = await read(engine);
      return engine === this.#engine ? answer : undefined;
    } catch (error) {
      this.#failed(engine, error);
      return undefined;
    }
  }

  /**
   * Adds the chosen groups of the last iCal read as one calendar source, one undo step labelled with `names`, the
   * source's name in German and English. Returns as `edit` does, and like a source edit it reports no status.
   */
  async icsAdd(choices: readonly IcsChoice[], setup: IcsAddSetup, names: { readonly de: string; readonly en: string }): Promise<boolean | EditFailure> {
    if (this.#occupied()) return false;
    const chosen: readonly IcsChoice[] = $state.snapshot(choices);
    const copy: IcsAddSetup = $state.snapshot(setup);
    const label = { de: names.de, en: names.en };
    return await this.#change(async (engine) => ({ state: await engine.icsAdd(chosen, copy, label) }), undefined, true);
  }

  /**
   * Adds the last read of another plan as a new source of leave from another plan, one undo step labelled with
   * `names`, the source's name in German and English. Returns as `edit` does, and like a source edit it reports no
   * status.
   */
  async otherPlanAdd(setup: OtherPlanSetup, names: { readonly de: string; readonly en: string }): Promise<boolean | EditFailure> {
    if (this.#occupied()) return false;
    const copy: OtherPlanSetup = $state.snapshot(setup);
    const label = { de: names.de, en: names.en };
    return await this.#change(async (engine) => ({ state: await engine.otherPlanAdd(copy, label) }), undefined, true);
  }

  /**
   * Puts the last read of another plan into the source `source`, one undo step labelled with `names`. Returns as
   * `edit` does, and reports no status.
   */
  async otherPlanReplace(source: string, names: { readonly de: string; readonly en: string }): Promise<boolean | EditFailure> {
    if (this.#occupied()) return false;
    const label = { de: names.de, en: names.en };
    return await this.#change(async (engine) => ({ state: await engine.otherPlanReplace(source, label) }), undefined, true);
  }

  /**
   * The setup data of the worker of the plan on screen, for the Plan settings dialog: the countries with their
   * states, work weeks and local rules. `undefined` when no plan is open or the request fails, which is logged.
   */
  async planSetup(): Promise<SetupData | undefined> {
    const engine = this.#engine;
    if (engine === undefined) return undefined;
    try {
      const data = await engine.setupData();
      return engine === this.#engine ? data : undefined;
    } catch (error) {
      if (engine === this.#engine) console.error(error);
      return undefined;
    }
  }

  /**
   * What the settings edit would do to the plan's leave, without making it (`SettingsCheck`), or the reason the
   * worker refuses the edit. `undefined` when no plan is open, the plan on screen changed meanwhile, or the worker
   * failed, which `engineError` shows.
   */
  async settingsCheck(edit: SettingsEdit): Promise<SettingsCheck | EditFailure | undefined> {
    let engine: Engine | undefined;
    try {
      engine = this.#current();
      const check = await engine.settingsCheck($state.snapshot(edit));
      return engine === this.#engine ? check : undefined;
    } catch (error) {
      if (error instanceof EngineError && error.edit !== undefined) return engine === this.#engine ? error.edit : undefined;
      this.#failed(engine, error);
      return undefined;
    }
  }

  /**
   * Shows what the changes would do, unless a newer request made the hint stale or `current` says the
   * gesture that asked for it is over (a drag that ended while the worker was still computing). A failure never
   * rejects: it sets `engineError`.
   */
  async preview(changes: readonly LeaveChange[], current: () => boolean = () => true): Promise<void> {
    let engine: Engine | undefined;
    let hint;
    try {
      engine = this.#current();
      hint = await engine.preview($state.snapshot(changes));
    } catch (error) {
      this.#failed(engine, error);
      return;
    }
    if (hint !== undefined && engine === this.#engine && current()) {
      this.hint = hint;
      this.status = undefined;
    }
  }

  /**
   * What one change would do to its day (`Hint.day`), for the day detail's preview while a drag along its leave
   * bar goes on. The hint line stays as it is: neither `hint` nor `status` changes. `undefined` when a newer request
   * made the answer stale, when its engine was stopped for another file, or when no plan is open. A failure sets
   * `engineError`, is logged here and rejects, so the leave bar shows the day's own values.
   */
  async previewDay(change: LeaveChange): Promise<Hint | undefined> {
    let engine: Engine | undefined;
    try {
      engine = this.#current();
      return await engine.preview([$state.snapshot(change)]);
    } catch (error) {
      if (this.#failed(engine, error)) throw error;
      return undefined;
    }
  }

  /**
   * Selects a range (or ends the selection) and previews `changes`, the days the selection bar's Full day
   * would set. A preview that arrives after the selection changed or ended doesn't refill the hint.
   */
  select(range: { anchor: DayNumber; head: DayNumber } | undefined, changes: readonly LeaveChange[]): void {
    this.selection = range;
    this.hint = undefined;
    if (range === undefined) return;
    const mine = this.selection;
    void this.preview(changes, () => this.selection === mine);
  }

  /** Undoes the last change and says so, naming the step undone; nothing is said when there is nothing to undo. */
  async undo(): Promise<void> {
    if (this.state?.canUndo !== true) return;
    await this.#change((engine) => engine.undo(), (step) => ({ kind: "undo", step }), true);
  }

  async redo(): Promise<void> {
    if (this.state?.canRedo !== true) return;
    await this.#change((engine) => engine.redo(), (step) => ({ kind: "redo", step }), true);
  }
}

export const app = new App();
