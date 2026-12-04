// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The central state of the page: which screen shows, the last plan state from the engine worker and the
// view settings. Every change of the plan goes through the worker; the page never computes costs itself.
import workerSource from "virtual:restlos-worker";
import { ymdFromDay, type DayNumber } from "../../engine/days.ts";
import type { PlanPeriod } from "../../engine/counting/types.ts";
import type { IcsEventOptions } from "../../engine/export/ics-events.ts";
import type { EditFailure, PlanEdit } from "../../engine/file/edit.ts";
import type { IcsHalves } from "../../engine/file/ics.ts";
import type { IcsChoice } from "../../engine/file/ics-source.ts";
import type { BuildFailure, NewSetup, NextSetup, PersonalSetup } from "../../engine/file/new.ts";
import type { RowKey } from "../../engine/file/rule-set-diff.ts";
import { textFor } from "../../engine/file/text.ts";
import type { Text } from "../../engine/file/types.ts";
import type { RuleSetChoice } from "../../engine/file/write.ts";
import type { Units } from "../../engine/weight.ts";
import { announces, type Status, type TemplateResult } from "../calendar/status.ts";
import { baseName, ruleSetName, safeBase, saveAsName, saveName } from "../files/names.ts";
import { planName, ruleSetSteps } from "../files/new-bases.ts";
import { bundledRuleSets, type BundledRuleSet } from "../files/new/bundled.ts";
import { setupYear, type NewAnswers, type NewStep } from "../files/new-setup.ts";
import { restorable, tooLargeToRead, type FileHandle, type OfferStage, type OpenStage, type PageRefusal, type PickedFile, type RestorePlace } from "../files/opening.ts";
import type { RevisionNote, SeenPlan } from "../files/revisions.ts";
import { i18n } from "../i18n/i18n.svelte.ts";
import type { SourceResult } from "../plan/sources/results.ts";
import type { CopyRow } from "../recovery/list.ts";
import { isDownload } from "../recovery/record.ts";
import type { HeldCopy, Recovery } from "../recovery/recovery.svelte.ts";
import { planPeriodText } from "../screens/period.ts";
import { EngineError, startEngine, type Engine } from "../worker/client.ts";
import type {
  ByHandList,
  DayByHand,
  Hint,
  IcsAddSetup,
  IcsExport,
  IcsReadOptions,
  IcsSourceExport,
  IcsReadOutcome,
  LeaveChange,
  NextFile,
  NextLeftOut,
  OpenOutcome,
  OtherPlanReadOutcome,
  OtherPlanSetup,
  PlanIdentity,
  PlanState,
  PrintOverview,
  RuleSetCheck,
  RuleSetMeta,
  RuleSetReadOutcome,
  RuleSetRef,
  SettingsCheck,
  SettingsEdit,
  SetupData,
  SourceExportRefusal,
  StepLabel,
  TemplateEdit,
  TemplateText,
  Written,
} from "../worker/protocol.ts";
import { resolved, saveTarget, writeOut, type OpenFile } from "./file.ts";
import type { Revisions } from "./revisions.ts";
import { settings, type Settings } from "./settings.svelte.ts";
import { initialFocusDay, today } from "./today.ts";

/** The id of the data block the build embeds the example plan in (scripts/build/vite-restlos.ts). */
const EXAMPLE_BLOCK_ID = "example-plan";

/** How long the open of a plan waits for its revision record, in milliseconds. */
export const LOOK_LIMIT_MS = 300;

/** The look-up of a plan that opens. Neither promise rejects. */
interface Look {
  /** What was opened is all of the file, and no part of a day was suggested. */
  readonly whole: boolean;
  /** The plan, undefined when the worker couldn't tell. */
  readonly plan: Promise<SeenPlan | undefined>;
  /** Ends with the record's answer, which is then in `note`. */
  readonly ended: Promise<void>;
  note: RevisionNote | undefined;
}

/** A file's plan, read and checked, until it is the one on screen or its open ends. */
interface OpenedFile {
  readonly state: PlanState;
  readonly picked: PickedFile;
  readonly text: string;
  /** Nothing of the file was left out. */
  readonly keepHandle: boolean;
  readonly look: Look | undefined;
  readonly offers: OfferLook | undefined;
  /** The user accepted its list while its copies are looked up. */
  accepted: boolean;
}

/**
 * A rule set read and checked in the open dialog; `name` is its file's, `picked` the file, whose handle an edit keeps
 * when `keepHandle`: false after an Error, as for a plan. `editing`, reactive: the worker builds the rule set for
 * editing, so the dialog's buttons do nothing more and are unavailable for a moment.
 */
class KeptRuleSet {
  readonly meta: RuleSetMeta;
  readonly name: string;
  readonly picked: PickedFile;
  readonly keepHandle: boolean;
  editing = $state(false);

  constructor(meta: RuleSetMeta, name: string, picked: PickedFile, keepHandle: boolean) {
    this.meta = meta;
    this.name = name;
    this.picked = picked;
    this.keepHandle = keepHandle;
  }
}

/** The look-up of the recovery copies of a file's plan. */
interface OfferLook {
  /** When it began, as `performance.now()` gives it. */
  readonly since: number;
  /** Doesn't reject. */
  ended: Promise<void>;
  isEnded: boolean;
  /** The file's revision, once known. */
  own: number | undefined;
  rows: readonly CopyRow[];
}

/** A copy that is being restored, until it is the plan on screen or the open dialog closed. */
interface Restore {
  readonly copyId: string;
  readonly place: RestorePlace;
  /** What the open dialog showed before; undefined when it wasn't open. */
  back: OpenStage | undefined;
  /** Held from its look at the record on, until it is refused. */
  copy: HeldCopy | undefined;
  /** The worker that opens its text. */
  engine: Engine | undefined;
  /** The plan read and checked, waiting for the user to accept its list. */
  opened: RestoredPlan | undefined;
}

/** A copy's plan, read and checked. */
interface RestoredPlan {
  readonly state: PlanState;
  readonly copy: HeldCopy;
  /** Parts of it weren't loaded. */
  readonly parts: boolean;
  readonly look: Look;
}

/** What the open dialog goes back to from a restore: the page that offered the copy, if it was one, with its new state. */
const backFrom = (stage: OpenStage | undefined, state: OfferStage["state"]): OpenStage | undefined => (stage?.step === "copy" ? { ...stage, state } : stage);

/** The name Save as suggests for a plan: its contract name in the UI language and the first year of its period. */
const copyName = (meta: PlanState["meta"]): string =>
  saveAsName(meta.name === undefined ? undefined : textFor(meta.name, i18n.lang), meta.period.from.year);

/**
 * A `needException` the worker refused because an entry of the source `sourceId`, the first named one with such an
 * entry, already has its 400 exceptions; the page names that source.
 */
export interface ExceptRefusal {
  readonly reason: "except";
  readonly sourceId: string;
}

/**
 * How `app.edit` was asked: `listed`, a removal from the list of notes and days changed by hand; `withYear`, its
 * result names the date with the year, as the row's remove button did.
 */
export interface EditOptions {
  readonly listed?: boolean;
  readonly withYear?: boolean;
}

/** The ways into a new plan, on the New dialog's ways-in page; `bundled` is "Regelwerk von restlos". */
export type NewWay = "next" | "empty" | "ruleSet" | "bundled";

/**
 * What the New dialog shows after the ways-in page: Empty's steps, the rule set's steps, the next-period page or the
 * list of the rule sets from restlos.
 */
export type NewMode =
  | { readonly kind: "empty" }
  | {
      readonly kind: "ruleSet";
      readonly meta: RuleSetMeta;
      /**
       * The rule set's file name as picked, `<key>.regeln.json` for a rule set from restlos; the dialog names the
       * rule set from it and its meta in the UI language.
       */
      readonly name: string;
      readonly steps: readonly NewStep[];
      /** The key of the rule set from restlos the steps came from; `undefined` for a picked file. */
      readonly bundled?: string;
    }
  | { readonly kind: "next" }
  | { readonly kind: "bundled" };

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

/** Waits for `promise`, for at most `limit` milliseconds. */
function atMost(promise: Promise<unknown>, limit: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, limit);
    void promise.then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/** The UI language as a language a file's text has. */
const fileLanguage = (): "de" | "en" => (i18n.lang === "de" ? "de" : "en");

class App {
  screen = $state<"start" | "main">("start");

  /** Counts the plans accepted and the start screens after them; it isn't reactive. */
  shows = 0;
  /** The last state from the worker. */
  state = $state.raw<PlanState | undefined>(undefined);
  focusDay = $state<DayNumber | undefined>(undefined);
  selection = $state<{ anchor: DayNumber; head: DayNumber } | undefined>(undefined);
  hint = $state.raw<Hint | undefined>(undefined);
  /**
   * What the hint line says while there is no hint: the result of the last change, or why a key did nothing
   * (status.ts). The next preview or change replaces it; there is no timer, so it stays true.
   */
  status = $state.raw<Status | undefined>(undefined);
  /** A copy was restored, which the hint line says a frame after the main screen is in place (App.svelte). */
  restoredDue = $state.raw<Status | undefined>(undefined);
  /** Counts the statuses reported, so the hint line can announce the same text again. */
  statusCount = $state(0);
  #selectMode = $state(false);

  // The settings the device remembers (settings.svelte.ts): setting one is the user's choice and stores it, so the app
  // never sets one by itself.

  /** The half-day times of the iCal reads and the calendar file: the last four valid times entered. */
  get halves(): IcsHalves {
    return settings.values.halves;
  }

  set halves(halves: IcsHalves) {
    settings.set("halves", halves);
  }

  get view(): Settings["view"] {
    return settings.values.view;
  }

  set view(view: Settings["view"]) {
    settings.set("view", view);
  }

  /** Sets `color-scheme` on `<html>` (App.svelte); "auto" is `light dark`, which follows `prefers-color-scheme`. */
  get mode(): Settings["mode"] {
    return settings.values.mode;
  }

  set mode(mode: Settings["mode"]) {
    settings.set("mode", mode);
  }

  /** Sets `data-scheme` on `<html>` (App.svelte); "standard" is none. */
  get scheme(): Settings["scheme"] {
    return settings.values.scheme;
  }

  set scheme(scheme: Settings["scheme"]) {
    settings.set("scheme", scheme);
  }

  /** Calendar weeks. */
  get weeks(): boolean {
    return settings.values.weeks;
  }

  set weeks(weeks: boolean) {
    settings.set("weeks", weeks);
  }

  /** Align the month columns by weekday. */
  get align(): boolean {
    return settings.values.align;
  }

  set align(align: boolean) {
    settings.set("align", align);
  }

  /**
   * The touch selection mode (docs/dev/en/reference/calendar-interaction.md, "Touch"): a drag or two taps select a
   * range, which the selection bar applies. Leaving it ends the selection and its hint.
   */
  get selectMode(): boolean {
    return this.#selectMode;
  }

  set selectMode(on: boolean) {
    // A rule set on screen has no leave to select (docs/dev/en/reference/calendar-interaction.md, "A rule set on screen").
    if (on && this.#leaveless()) return;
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
   * The key of the rule set from restlos chosen in the list. It stays while the dialog is open, also through the
   * rule set's steps and Back to the list, and goes when New ends; it is never part of `newAnswers`.
   */
  newBundled = $state<string | undefined>(undefined);
  /** "Weiter" of the list waits for the fresh worker that opens the chosen rule set from restlos. */
  newBundledOpening = $state(false);
  /**
   * Why the last open of a rule set from restlos failed: `"open"`, a refusal, a report entry or any other answer
   * than a rule set; `"dead"`, its worker died. The next choice and the next "Weiter" clear it.
   */
  newBundledFailed = $state<"open" | "dead" | undefined>(undefined);
  /**
   * New → "Aus Regelwerk-Datei…" runs: the New dialog closed for the file picker and the open dialog, and `back` is
   * the way the ways-in page gives the focus to when they return to it. A plan file never opens during it.
   */
  newRun = $state.raw<{ readonly back: NewWay } | undefined>(undefined);
  /**
   * The box on New's last step asks for calendar sources: Create then opens the Kalenderquellen dialog on the new
   * plan (docs/dev/en/reference/calendar-sources.md, "Opening"). It lasts for the New run: Back, Next, the ways-in
   * page, a failed Create and "Aus Regelwerk-Datei…" with its picker and open dialog keep it. A fresh New, a plain
   * Open, Cancel and a successful Create end it. It lives in memory only, never in `newAnswers` or the browser's
   * storage.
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
  /** The saves, of plans and of rule sets from them, that went out as a download in this page session. */
  get downloads(): number {
    return this.#downloads;
  }

  /**
   * The download note was closed (docs/dev/en/reference/file-operations.md, "Download note"); it doesn't come back
   * in this page session, also not after Close or another file.
   */
  downloadNoteClosed = $state(false);

  /** The records of the plans' highest revisions; `main.ts` sets it. Without it none is read or written. */
  revisions: Revisions | undefined;
  #revisionNote = $state.raw<RevisionNote | undefined>(undefined);
  /** What the revision record says about the plan on screen, until the user closes it, a save or another plan. */
  get revisionNote(): RevisionNote | undefined {
    return this.#revisionNote;
  }
  /** The recovery copy of the plan on screen; `main.ts` sets it. Without it there is none. */
  recovery: Recovery | undefined;
  /** The last revision note of the plan that was in front of the user. */
  #shownNote: RevisionNote | undefined;

  /**
   * The plan on screen, for the answers about its revision: a new object for every accepted plan, for a Save as, which
   * makes another plan of it, and for Close. `warned`: a note of it showed, so no save gives another one. `saved`: it was
   * saved since, so a late answer about the file it was opened from no longer fits.
   */
  #watched = { warned: false, saved: false };

  /** The rule set the last successful `ruleSetRead` kept in the worker `engine`, for the status of its update. */
  #keptRuleSet: { readonly engine: Engine; readonly ruleSet: RuleSetRef } | undefined;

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
  /** The plan read and checked, waiting for its look-ups or for the user. */
  #opened: OpenedFile | undefined;
  /**
   * The copy that is being restored, with a worker of its own. Whatever the open dialog held before, also the worker
   * of a file that opened (`#pending`), stays until the copy is accepted, so a way out goes back to it.
   */
  #restoring: Restore | undefined;
  /** Ends once the copy that was being restored before is taken, and free again unless it became the plan on screen. */
  #freed: Promise<void> = Promise.resolve();
  /** The rule set read and checked, waiting for the user to create a plan from it or edit it. */
  #ruleSet: KeptRuleSet | undefined = $state.raw();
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
   * next Create starts a fresh engine, and the rule set's next Create turns the stage `"failed"`. While a rule set
   * from restlos opens, the list shows the `"dead"` failure, and a fresh engine is asked for Empty's setup data.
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
      this.recovery?.died(this.applying);
      console.error(error);
    } else if (engine === this.#restoring?.engine) {
      this.#refuseRestore(this.#restoring, { code: "failed" });
      console.error(error);
    } else if (this.#isPending(engine) && this.opening !== undefined) {
      this.#fail(engine, (this.#restoring?.back ?? this.opening).name);
      console.error(error);
    } else if (this.#isPending(engine) && this.newBundledOpening) {
      this.newBundledOpening = false;
      this.newBundledFailed = "dead";
      this.#loadSetup(this.#startPending());
      console.error(error);
    } else if (this.#isPending(engine) && this.newStage !== undefined) {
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

  /** The worker builds the rule set of the open dialog for editing: the dialog's buttons are unavailable for a moment. */
  get editingRuleSet(): boolean {
    return this.#ruleSet?.editing === true;
  }

  /** `#occupied`, for the start screen's copies; it isn't reactive. */
  get occupied(): boolean {
    return this.#occupied();
  }

  /** Ends once the copy whose restore ended is free. */
  get restoreFreed(): Promise<void> {
    return this.#freed;
  }

  /** A rule set is on screen: it has no leave, so nothing books or previews any (`apply`, `preview`, `previewDay`), and it has no notes or changes by hand (`dayByHand`). */
  #leaveless(): boolean {
    return this.state?.meta.kind === "ruleSet";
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

  /**
   * Stops the opening engine and shows that opening failed, unless it was already handled. While a copy is being
   * restored over the file, that goes on, and a way out of it leads to the failure.
   */
  #fail(engine: Engine, name: string): void {
    if (!this.#isPending(engine)) return;
    engine.stop();
    this.#pending = undefined;
    this.#opened = undefined;
    this.#ruleSet = undefined;
    const stage: OpenStage = { step: "refused", name, refusal: { code: "failed" } };
    if (this.#restoring === undefined) this.opening = stage;
    else this.#restoring.back = stage;
  }

  /**
   * The opened plan becomes the one on screen, and the one before leaves it (`#leave`). `keepHandle` is false
   * after "Open without these parts": writing over the file in place would lose the dropped parts for good. `look`
   * is the look-up of a file's plan. `restored` is the copy's plan: it has a file's name without a handle, or none when
   * it was never saved.
   */
  #accept(engine: Engine, state: PlanState, picked: PickedFile | undefined, keepHandle = true, look?: Look, restored?: RestoredPlan): void {
    // A rule set on screen has no recovery copy and no revision record, so it is never asked for its fingerprint.
    if (state.meta.kind === "ruleSet") {
      this.#acceptRuleSet(engine, state, picked, keepHandle);
      return;
    }
    this.#show(engine, state, picked, keepHandle, restored);
    this.recovery?.accepted({
      kind: restored !== undefined ? "restored" : state.meta.example ? "example" : picked === undefined ? "new" : "opened",
      whole: look?.whole ?? true,
      plan: state.meta.example ? Promise.resolve(undefined) : (look?.plan ?? this.#seen(engine, true)),
      ...(restored === undefined ? {} : { restored: { copy: restored.copy, parts: restored.parts } }),
      name: () => this.#copyRecordName(),
      snapshot: () => engine.snapshot(),
    });
    this.#watch(look?.note);
    if (look !== undefined) void this.#looked(look, this.#watched, restored === undefined);
  }

  /**
   * The rule set opened for editing becomes the document on screen, as `#accept` does for a plan, but without a
   * recovery copy and without a look-up or a record of its revision (docs/dev/en/reference/files.md). `keepHandle` is
   * false after "Ohne diese Teile bearbeiten", for the reason of a plan's.
   */
  #acceptRuleSet(engine: Engine, state: PlanState, picked: PickedFile | undefined, keepHandle: boolean): void {
    this.#show(engine, state, picked, keepHandle);
    this.#watch();
  }

  /** The screen, the file and the engine of a document that becomes the one on screen; the one before leaves it. */
  #show(engine: Engine, state: PlanState, picked: PickedFile | undefined, keepHandle: boolean, restored?: RestoredPlan): void {
    this.#leave();
    this.#engine = engine;
    // A copy opens beside the file that opened before it.
    if (restored !== undefined) this.#pending?.stop();
    this.#pending = undefined;
    this.#opened = undefined;
    this.#ruleSet = undefined;
    this.newRun = undefined;
    this.state = state;
    const record = restored?.copy.record;
    this.isNew = record?.neverSaved === true;
    this.restingAnnounced = false;
    this.leaveChanged = false;
    const handle = keepHandle ? picked?.handle : undefined;
    this.file = picked === undefined ? undefined : handle === undefined ? { name: picked.file.name } : { name: picked.file.name, handle };
    if (handle instanceof Promise) this.#follow(handle);
    if (restored !== undefined && !this.isNew) this.file = { name: safeBase(restored.copy.name) };
    this.focusDay = initialFocusDay(state.meta.period, today());
    this.selectMode = false;
    this.selection = undefined;
    this.hint = undefined;
    this.status = undefined;
    this.restoredDue = undefined;
    if (restored !== undefined && record !== undefined) {
      this.restoredDue = { kind: "restored", copy: restored.parts ? "parts" : isDownload(record) ? "downloaded" : "changed", name: restored.copy.name };
    }
    this.engineError = undefined;
    this.screen = "main";
    this.shows += 1;
    this.opening = undefined;
  }

  /**
   * The plan on screen goes. Its worker stops, at once or once its recovery copy has its last change; no answer of it
   * changes anything any more.
   */
  #leave(): void {
    const engine = this.#engine;
    const left = this.recovery?.leave(this.applying);
    this.#engine = undefined;
    this.#inFlight = { count: 0 };
    this.applying = false;
    if (left === undefined) engine?.stop();
    else void left.then(() => engine?.stop());
  }

  /** The name a recovery copy keeps of the plan on screen: its file's, else the one Save as suggests; only the base. */
  #copyRecordName(): string {
    if (this.file !== undefined) return baseName(this.file.name);
    return baseName(this.state === undefined ? "" : copyName(this.state.meta));
  }

  /** Another plan, or none, is on screen: the note and the warned flag of the one before go. */
  #watch(note?: RevisionNote): void {
    this.#watched = { warned: false, saved: false };
    this.#shownNote = undefined;
    this.#revisionNote = note;
  }

  /** The note is in front of the user now: the plan counts as warned. */
  revisionNoteShown(): void {
    if (this.#revisionNote === undefined) return;
    this.#watched.warned = true;
    this.#shownNote = this.#revisionNote;
    // Both say that another tab has the plan too.
    if (this.#revisionNote.kind === "clash") this.recovery?.closeOtherTab();
  }

  closeRevisionNote(): void {
    this.#revisionNote = undefined;
  }

  /**
   * The plan of `engine` as opened; `whole` is false when parts of its file weren't loaded or a part of a day was
   * suggested. A failure is logged and no more: the plan itself is fine. A death and a stop are handled where they
   * happen.
   */
  async #seen(engine: Engine, whole: boolean): Promise<SeenPlan | undefined> {
    try {
      const { id, revision, fingerprint } = await engine.fingerprint();
      return { id, revision, fingerprint: whole ? fingerprint : undefined };
    } catch (error) {
      if (this.#isPending(engine) || (engine === this.#engine && this.engineError !== "dead")) console.error(error);
      return undefined;
    }
  }

  /** Starts the look-up of a plan that opens, before the user accepts it. */
  #lookUp(engine: Engine, whole: boolean): Look | undefined {
    const revisions = this.revisions;
    if (revisions === undefined && this.recovery === undefined) return undefined;
    const plan = this.#seen(engine, whole);
    const ended = plan.then(async (seen) => {
      if (seen !== undefined) look.note = await revisions?.look(seen);
    });
    const look: Look = { whole, plan, ended, note: undefined };
    return look;
  }

  /**
   * After the acceptance: shows an answer that came late, while its plan is the one on screen and as it was opened.
   * Writes the record after the look-up, which reads it as it stood before; with `raises` false, the plan's next save
   * does.
   */
  async #looked(look: Look, watched: object, raises: boolean): Promise<void> {
    const seen = await look.plan;
    await look.ended;
    // `warned`: a note that showed already, and that the user may have closed, isn't set again.
    const { warned, saved } = this.#watched;
    if (look.note !== undefined && watched === this.#watched && !warned && !saved && this.engineError !== "dead") this.#revisionNote = look.note;
    if (seen !== undefined && raises) await this.revisions?.opened(seen);
  }

  /**
   * After a save: raises the record, and says when it has other content at this revision or a higher one. It needs no
   * worker, so the record is also raised when a Close follows at once.
   */
  async #compareSaved({ fileId, revision, fingerprint }: Written, how: "saved" | "downloaded"): Promise<void> {
    const watched = this.#watched;
    const note = await this.revisions?.saved({ id: fileId, revision, fingerprint }, how);
    if (note === undefined || watched !== this.#watched || watched.warned || this.engineError === "dead") return;
    // At the highest revision every save has the same one.
    if (revision === Number.MAX_SAFE_INTEGER) return;
    this.#revisionNote = note;
  }

  /** Starts the look-up of the copies of a plan that opens; it stops once nothing waits for it any more. */
  #lookForOthers(look: Look, text: string, wanted: (look: OfferLook) => boolean): OfferLook | undefined {
    const { recovery } = this;
    if (recovery === undefined) return undefined;
    const offers: OfferLook = { since: performance.now(), ended: Promise.resolve(), isEnded: false, own: undefined, rows: [] };
    const find = async (): Promise<void> => {
      const seen = await look.plan;
      if (seen !== undefined) {
        offers.own = seen.revision;
        offers.rows = await recovery.others(seen, text, () => wanted(offers));
      }
      offers.isEnded = true;
    };
    offers.ended = find();
    return offers;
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
   * dialog. The look-ups of a plan's revision record and of its recovery copies run before the acceptance; a plan
   * without a list waits for both for at most `LOOK_LIMIT_MS`. The plan on screen stays until the user accepts the new
   * file. One open at a time: nothing starts while another runs or its dialog shows, while New is open, nor while a save
   * runs. During a New run (`newRun`) a plan file never opens: its worker stops, and the dialog says that it is no rule
   * set (`notRuleSet`).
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
      // A rejection after Cancel is the stop itself, and `#died` handles a death.
      if (token !== this.#token || !this.#isPending(engine)) return;
      this.#fail(engine, name);
      console.error(error);
      return;
    }
    if (token !== this.#token || !this.#isPending(engine)) return;
    if (outcome.kind === "refused" || (outcome.kind === "plan" && this.newRun !== undefined)) {
      engine.stop();
      this.#pending = undefined;
      this.opening = outcome.kind === "refused" ? { step: "refused", name, refusal: outcome.refusal } : { step: "notRuleSet", name };
    } else if (outcome.kind === "plan") {
      const { state, list } = outcome;
      const whole = list.counts.error === 0;
      const look = this.#lookUp(engine, whole && outcome.partSuggested !== true);
      const offers = look === undefined ? undefined : this.#lookForOthers(look, text, (own) => this.#opened?.offers === own);
      const opened: OpenedFile = { state, picked, text, keepHandle: whole, look, offers, accepted: false };
      this.#opened = opened;
      if (list.total > 0) {
        this.opening = { step: "list", name, kind: "plan", list };
        return;
      }
      if (look !== undefined) {
        await atMost(Promise.all([look.ended, offers?.ended]), LOOK_LIMIT_MS);
        if (token !== this.#token || !this.#isPending(engine)) return;
      }
      this.#offerOrAccept(engine, opened);
    } else {
      this.#ruleSet = new KeptRuleSet(outcome.ruleSet, name, picked, outcome.list.counts.error === 0);
      this.opening = { step: "list", name, kind: outcome.kind, list: outcome.list };
    }
  }

  /** The page that offers a copy of the file's plan, if one was found in time; else the plan is accepted. */
  #offerOrAccept(engine: Engine, opened: OpenedFile): void {
    const { offers, picked } = opened;
    const row = offers?.isEnded === true ? offers.rows[0] : undefined;
    if (offers?.own === undefined || row?.revision === undefined) {
      this.#acceptFile(engine, opened);
      return;
    }
    this.opening = { step: "copy", name: picked.file.name, row, base: row.revision, own: offers.own, more: offers.rows.length - 1, state: "offered" };
  }

  /** The file's plan becomes the one on screen; the copies that hold nothing but its text go. */
  #acceptFile(engine: Engine, { state, picked, text, keepHandle, look }: OpenedFile): void {
    this.#accept(engine, state, picked, keepHandle, look);
    this.recovery?.removeSame(text);
  }

  /** The user accepted the list: waits for the copies' look-up, for what is left of `LOOK_LIMIT_MS`. */
  #acceptList(engine: Engine, opened: OpenedFile): void {
    if (opened.accepted) return;
    const { offers } = opened;
    const left = offers === undefined || offers.isEnded ? 0 : offers.since + LOOK_LIMIT_MS - performance.now();
    if (offers === undefined || left <= 0) {
      this.#offerOrAccept(engine, opened);
      return;
    }
    opened.accepted = true;
    void atMost(offers.ended, left).then(() => {
      if (opened === this.#opened && this.#isPending(engine)) this.#offerOrAccept(engine, opened);
    });
  }

  /**
   * "Restore" on the page that offers a copy: as on the start screen, but every way out leads back to the page, and the
   * file's worker stays for it.
   */
  async restoreOffered(): Promise<void> {
    const stage = this.opening;
    if (stage?.step === "copy" && restorable(stage)) await this.#restore(stage.row, "page");
  }

  /**
   * Restores the recovery copy of `row`: takes its lock, reads its record again and opens its text in a fresh worker,
   * as a file that nobody vouches for. The plan on screen stays until the copy is accepted; every other way out leaves
   * the copy as it is, frees its lock and goes back to what the open dialog showed before. "gone" and "unavailable" are
   * those of `Recovery.take`; undefined in every other case, also while something else opens.
   */
  async restore(row: CopyRow): Promise<"gone" | "unavailable" | undefined> {
    return this.#occupied() ? undefined : this.#restore(row, "start");
  }

  async #restore(row: CopyRow, place: RestorePlace): Promise<"gone" | "unavailable" | undefined> {
    const { recovery } = this;
    if (recovery === undefined) return undefined;
    const restore: Restore = { copyId: row.copyId, place, back: backFrom(this.opening, "back"), copy: undefined, engine: undefined, opened: undefined };
    this.#restoring = restore;
    this.opening = { step: "reading", name: row.name, copy: place };
    const taking = this.#freed.then(() => this.#take(restore, row, recovery));
    this.#freed = taking.then(() => undefined);
    const copy = await taking;
    if (copy === undefined || !this.#isRestoring(restore)) return undefined;
    if (typeof copy === "string") {
      restore.back = backFrom(restore.back, copy);
      this.#closeRestore(restore);
      return copy;
    }
    await this.#openCopy(restore, copy);
    return undefined;
  }

  /** Takes the copy of `row`; undefined, and the copy free, when its restore ended meanwhile. */
  async #take(restore: Restore, row: CopyRow, recovery: Recovery): Promise<HeldCopy | "gone" | "unavailable" | undefined> {
    if (!this.#isRestoring(restore)) return undefined;
    const copy = await recovery.take(row);
    if (this.#isRestoring(restore)) {
      if (typeof copy === "object") restore.copy = copy;
      return copy;
    }
    if (typeof copy === "object") {
      copy.release();
      await copy.free;
    }
    return undefined;
  }

  /** Whether this restore still runs; a method for the same reason as `#isPending`. */
  #isRestoring(restore: Restore, engine?: Engine): boolean {
    return restore === this.#restoring && engine === restore.engine;
  }

  /** Opens the copy's text: the same limits, checks and list as a file's. */
  async #openCopy(restore: Restore, copy: HeldCopy): Promise<void> {
    const { place } = restore;
    const { record, name } = copy;
    const engine = this.#start();
    restore.engine = engine;
    let outcome: OpenOutcome;
    let identity: PlanIdentity | undefined;
    try {
      outcome = await engine.open(
        record.text,
        false,
        (done, total) => {
          if (this.#isRestoring(restore, engine)) this.opening = { step: "checking", name, done, total, copy: place };
        },
        record.neverSaved ? "never" : isDownload(record) ? "saved" : "changed",
      );
      // A copy is never a rule set's: the worker isn't asked for the fingerprint of one.
      if (outcome.kind === "plan" && outcome.state.meta.kind !== "ruleSet") identity = await engine.fingerprint();
    } catch (error) {
      // A rejection after Cancel is the stop itself, and `#died` handles a death.
      if (!this.#isRestoring(restore, engine)) return;
      this.#refuseRestore(restore, { code: "failed" });
      console.error(error);
      return;
    }
    if (!this.#isRestoring(restore, engine)) return;
    if (outcome.kind === "refused") {
      this.#refuseRestore(restore, outcome.refusal);
      return;
    }
    // A copy is a plan's, and its base must be that of its record.
    if (outcome.kind === "ruleSet" || identity === undefined || identity.id !== record.id || identity.revision !== record.revision) {
      this.#refuseRestore(restore, { code: "damagedCopy" });
      return;
    }
    const parts = outcome.list.counts.error > 0;
    const look = this.#lookUpCopy(copy, identity, parts, outcome.partSuggested === true);
    const opened: RestoredPlan = { state: outcome.state, copy, parts, look };
    if (outcome.list.total > 0) {
      restore.opened = opened;
      this.opening = { step: "list", name, kind: "plan", list: outcome.list, copy: place };
      return;
    }
    await atMost(look.ended, LOOK_LIMIT_MS);
    if (this.#isRestoring(restore, engine)) this.#acceptCopy(engine, opened);
  }

  /** Starts the look-up of a copy's base: its record's, or a download's own text. A plan never saved has none. */
  #lookUpCopy({ record }: HeldCopy, identity: PlanIdentity, parts: boolean, partSuggested: boolean): Look {
    const { id, revision } = record;
    const download = isDownload(record);
    // A changed copy keeps its record's base, whatever the worker made of its text.
    const whole = !parts && !(download && partSuggested);
    const base: SeenPlan = { id, revision, fingerprint: whole ? (download ? identity.fingerprint : record.fingerprint) : undefined };
    const note = record.neverSaved ? undefined : this.revisions?.restored(base);
    const ended = Promise.resolve(note).then((found) => {
      look.note = found;
    });
    const look: Look = { whole, plan: Promise.resolve(base), ended, note: undefined };
    return look;
  }

  /** The copy's plan becomes the one on screen, and its lock the plan's. */
  #acceptCopy(engine: Engine, opened: RestoredPlan): void {
    this.#restoring = undefined;
    this.#accept(engine, opened.state, undefined, false, opened.look, opened);
  }

  /** The copy can't be restored: its worker stops, its lock is free, and the open dialog says why. */
  #refuseRestore(restore: Restore, refusal: PageRefusal): void {
    const name = this.opening?.name ?? "";
    this.#endRestore(restore);
    restore.back = backFrom(restore.back, "refused");
    this.recovery?.refuse(restore.copyId, refusal.code === "newerSchema" ? "newer" : "damaged");
    this.opening = { step: "refused", name, refusal, copy: restore.place };
  }

  /** Stops the copy's worker and frees its lock. */
  #endRestore(restore: Restore): void {
    restore.engine?.stop();
    restore.engine = undefined;
    if (restore.copy !== undefined) {
      restore.copy.release();
      this.#freed = restore.copy.free;
    }
    restore.copy = undefined;
    restore.opened = undefined;
  }

  /** Ends the restore, and the open dialog goes back to what it showed before. */
  #closeRestore(restore: Restore): void {
    this.#endRestore(restore);
    this.#restoring = undefined;
    this.opening = restore.back;
    if (restore.back === undefined) this.recovery?.keep();
  }

  /**
   * The page is back from the browser's cache, which can have taken the lock of a copy that is being restored; one that
   * was refused has none any more.
   */
  backFromCache(): void {
    if (this.#restoring !== undefined && this.opening?.step !== "refused") this.#closeRestore(this.#restoring);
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
    (this.#restoring?.engine ?? this.#pending)?.skip();
  }

  /**
   * The dialog's OK, and "Open file" on the page that offers a copy: a plan's list leads to that page or opens the plan,
   * and the page opens it. A rule set's list opens the New dialog on the rule set's worker, which keeps the rule set and
   * is asked for the setup data; the New run ends. A refusal and a plan file within a New run close the dialog, and
   * during a New run the ways-in page opens again. A copy's list restores it, and its refusal goes back to what the
   * dialog showed before.
   */
  acceptOpen(): void {
    const stage = this.opening;
    if (stage === undefined) return;
    const restore = this.#restoring;
    if (restore !== undefined) {
      if (restore.opened !== undefined && restore.engine !== undefined) this.#acceptCopy(restore.engine, restore.opened);
      else if (stage.step === "refused") this.#closeRestore(restore);
      return;
    }
    const opened = this.#opened;
    if (stage.step === "copy" && opened !== undefined && this.#pending !== undefined) {
      this.#acceptFile(this.#pending, opened);
    } else if (stage.step === "list" && stage.kind === "plan" && opened !== undefined && this.#pending !== undefined) {
      this.#acceptList(this.#pending, opened);
    } else if (stage.step === "list" && stage.kind === "ruleSet" && this.#ruleSet?.editing === true) {
      // The worker builds the rule set for editing; the dialog closes once it answers.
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

  /**
   * "Regelwerk bearbeiten" and "Ohne diese Teile bearbeiten" in the open dialog of a rule set: its worker turns the kept
   * rule set into the document on screen, in the preview year New's year select starts with, and it replaces the plan on
   * screen without a recovery copy or a revision look-up; the file's handle stays unless the rule set had an Error.
   * Nothing happens within a New run, which takes the rule set only for a plan, nor while the worker builds it. A year
   * with too many source days shows its refusal in the dialog, any other failure that opening failed.
   */
  editRuleSet(): void {
    const stage = this.opening;
    const kept = this.#ruleSet;
    const engine = this.#pending;
    if (stage?.step !== "list" || stage.kind !== "ruleSet" || kept === undefined || kept.editing || engine === undefined || this.newRun !== undefined) return;
    kept.editing = true;
    void this.#editRuleSet(engine, kept, this.#token);
  }

  async #editRuleSet(engine: Engine, kept: KeptRuleSet, token: number): Promise<void> {
    const current = (): boolean => token === this.#token && this.#isPending(engine) && this.#ruleSet === kept;
    const { year, month } = ymdFromDay(today());
    try {
      const outcome = await engine.editRuleSet(setupYear({ year, month }));
      if (!current()) return;
      if (outcome.kind !== "plan") throw new Error("The worker opened no rule set for editing");
      this.#acceptRuleSet(engine, outcome.state, kept.picked, kept.keepHandle);
    } catch (error) {
      if (!current()) return;
      if (error instanceof EngineError && error.edit === "sourceDays") {
        engine.stop();
        this.#pending = undefined;
        this.#ruleSet = undefined;
        this.opening = { step: "refused", name: kept.name, refusal: { code: "limitExceeded", path: "sources", data: { limit: "sourceDays" } } };
        return;
      }
      this.#fail(engine, kept.name);
      console.error(error);
    }
  }

  /**
   * Cancel at any step: the new worker stops, and the plan on screen stays. During a New run the ways-in page opens
   * again. A copy's goes back to what the dialog showed before.
   */
  cancelOpen(): void {
    if (this.#restoring !== undefined) {
      this.#closeRestore(this.#restoring);
      return;
    }
    this.#token += 1;
    this.#closeOpen();
  }

  /** Stops the worker of the file that opened and closes the open dialog; during a New run, back to the ways-in page. */
  #closeOpen(): void {
    const run = this.newRun;
    this.recovery?.keep();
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
    if (this.opening?.step !== "notRuleSet") return;
    this.recovery?.keep();
    this.opening = undefined;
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
   * Nothing happens while the ways-in page's save runs. `bundled` shows the list of the rule sets from restlos, on
   * the ways-in page's engine; nothing happens when the page carries none.
   */
  chooseWay(way: "empty" | "next" | "bundled"): void {
    if (this.newStage === undefined || this.newMode !== undefined || this.#newBusy() || this.#saving) return;
    if (way === "next" && this.nextBasis === undefined) return;
    if (way === "bundled" && bundledRuleSets().length === 0) return;
    if (this.newStage !== "failed") this.newFailed = undefined;
    this.nextFailed = undefined;
    this.newBack = way;
    this.newMode = { kind: way };
  }

  /**
   * The list's choice of a rule set from restlos, `key`; its failure goes. While the rule set chosen before opens,
   * its engine stops, its answer is dropped, and a fresh engine is asked for Empty's setup data.
   */
  selectBundled(key: string): void {
    if (this.newMode?.kind !== "bundled") return;
    this.newBundled = key;
    this.newBundledFailed = undefined;
    if (this.newBundledOpening) this.#dropBundled();
  }

  /**
   * The list's "Weiter" with the rule set from restlos `key`: the ways-in page's engine stops, and a fresh one opens
   * the rule set's text as a picked file is opened. A rule set without report entries leads into its steps, with
   * `name` `<key>.regeln.json` and `bundled` the key, and its engine is asked for the setup data, as after the open
   * dialog's "Plan damit anlegen". Any other answer is an error in restlos: the engine stops, the list shows the
   * `"open"` failure, and a fresh engine is asked for Empty's setup data. Nothing happens outside the list, while a
   * rule set opens, a Create or the ways-in page's save runs, or for a key the page doesn't carry.
   */
  chooseBundled(key: string): void {
    if (this.newMode?.kind !== "bundled" || this.newBundledOpening || this.#newBusy() || this.#saving) return;
    const entry = bundledRuleSets().find((candidate) => candidate.key === key);
    if (entry === undefined) return;
    this.newBundled = key;
    this.newBundledFailed = undefined;
    this.newBundledOpening = true;
    this.#pending?.stop();
    void this.#openBundled(this.#startPending(), entry);
  }

  /**
   * Opens the rule set from restlos `entry` on `engine`, the fresh engine of `chooseBundled`. A rule set without
   * report entries leads into its steps and asks the same engine for the setup data; any other answer or an error
   * logs, stops the engine, shows the `"open"` failure and asks a fresh engine for the setup data. A stop or a new
   * choice meanwhile drops the answer.
   */
  async #openBundled(engine: Engine, entry: BundledRuleSet): Promise<void> {
    let outcome: OpenOutcome | Error;
    try {
      outcome = await engine.open(entry.text, false);
    } catch (error) {
      outcome = error instanceof Error ? error : new Error(String(error));
    }
    // A stop drops the answer; a death was handled in `#died`.
    if (!this.#isPending(engine) || !this.newBundledOpening) return;
    this.newBundledOpening = false;
    if (!(outcome instanceof Error) && outcome.kind === "ruleSet" && outcome.list.total === 0) {
      const meta = outcome.ruleSet;
      this.newMode = { kind: "ruleSet", meta, name: entry.fileName, steps: ruleSetSteps(meta), bundled: entry.key };
      this.#loadSetup(engine);
      return;
    }
    console.error(`The rule set from restlos "${entry.key}" didn't open as a rule set without report entries.`, outcome);
    this.newBundledFailed = "open";
    engine.stop();
    this.#loadSetup(this.#startPending());
  }

  /** The open of a rule set from restlos is dropped: its engine stops, and a fresh one is asked for Empty's setup data. */
  #dropBundled(): void {
    this.newBundledOpening = false;
    this.#pending?.stop();
    this.#loadSetup(this.#startPending());
  }

  /**
   * Back to the ways-in page, with the focus on the way the user leaves. From a rule set, its engine stops: its
   * answers belong to a file that is closed now. A fresh engine is asked for Empty's setup data, and the page asks to
   * choose the rule set again; from a rule set from restlos, the list shows again instead, with its choice. From the
   * list, the ways-in page shows on its engine, the list's failure goes, and an open that runs is dropped as by a new
   * choice. The next period's answers and held text stay while the dialog is open.
   */
  backToWays(): void {
    const mode = this.newMode;
    if (mode === undefined || this.newStage === undefined || this.#newBusy()) return;
    if (this.newStage !== "failed") this.newFailed = undefined;
    this.nextFailed = undefined;
    if (mode.kind === "ruleSet" && mode.bundled !== undefined) {
      this.newMode = { kind: "bundled" };
      this.#pending?.stop();
      this.#loadSetup(this.#startPending());
      return;
    }
    this.newMode = undefined;
    this.newBack = mode.kind;
    if (mode.kind === "bundled") {
      this.newBundledFailed = undefined;
      if (this.newBundledOpening) this.#dropBundled();
    }
    if (mode.kind !== "ruleSet") return;
    this.newRuleSetAgain = true;
    this.#pending?.stop();
    this.#loadSetup(this.#startPending());
  }

  /**
   * "Aus Regelwerk-Datei…": New ends as by Cancel, `answers` kept as there, so that the file picker and the open
   * dialog can show. The New run starts: their Cancel returns to the ways-in page, with the focus on
   * "Aus Regelwerk-Datei…". Nothing happens while the ways-in page's save runs, whose result would then belong to no
   * page.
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
   * the allowance panel shows them, and its name. `undefined` without a plan, for the example and for a rule set,
   * which has no period.
   */
  get nextBasis(): NextBasis | undefined {
    const state = this.state;
    if (state === undefined || state.meta.example || state.meta.kind === "ruleSet") return undefined;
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
      const outcome = await engine.open(text, false, undefined, "never");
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
    this.recovery?.keep();
    this.newSources = false;
    this.#stopNew(answers);
  }

  /** Cancel without the end of the New run: "Aus Regelwerk-Datei…" goes on in the picker and the open dialog. */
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
    this.newBundled = undefined;
    this.newBundledOpening = false;
    this.newBundledFailed = undefined;
    this.nextCreating = false;
    this.nextFailed = undefined;
    this.heldNext = undefined;
  }

  /**
   * An apply, edit, undo or redo is on its way to the worker. The calendar ignores new input meanwhile: it would be
   * computed from the state before the change (a second click wouldn't take the first one back).
   */
  applying = $state(false);
  /** The changes and saves of the plan on screen; another plan has another count. */
  #inFlight = { count: 0 };

  /** A change or a save of the plan on screen begins; returns the function that ends it. */
  #begin(): () => void {
    const flight = this.#inFlight;
    flight.count += 1;
    this.applying = true;
    this.recovery?.keep();
    return () => {
      flight.count -= 1;
      if (flight === this.#inFlight) this.applying = flight.count > 0;
    };
  }

  /**
   * Waits for a new state from the worker, with `applying` set meanwhile, and reports `status` in the same step:
   * no render shows the new plan with the old status, and the hint line goes from one result straight to the
   * next, without an empty or a mixed text that screen readers would hear and the sheet's line would jump for.
   * `status` may be a function of the answer's `step`, for an undo and a redo that name the step they moved over.
   * With `clearsHint`, the new state also clears a selection's `hint`, which
   * was computed for the plan before: an undo, a redo and an edit; a leave apply keeps it. Returns true when the
   * state updated, the reason of a refused edit, which sets no `engineError` and is also handed to `refused` with
   * its error, and else false. A failure never
   * rejects: it sets `engineError` (`#failed`).
   */
  async #change(
    request: (engine: Engine) => Promise<{ readonly state: PlanState; readonly step?: StepLabel | undefined }>,
    status: Status | ((step: StepLabel | undefined) => Status | undefined) | undefined,
    clearsHint = false,
    refused?: (error: EngineError) => void,
  ): Promise<boolean | EditFailure> {
    const end = this.#begin();
    let engine: Engine | undefined;
    try {
      engine = this.#current();
      const { state, step } = await request(engine);
      // An answer that came just before its engine was stopped for another file must not replace that file's plan.
      if (engine !== this.#engine) return false;
      this.#update(state);
      if (clearsHint) this.hint = undefined;
      if (this.engineError === "failed") this.engineError = undefined;
      this.recovery?.changed(state.changed);
      this.report(typeof status === "function" ? status(step) : status);
      return true;
    } catch (error) {
      if (error instanceof EngineError && error.edit !== undefined && engine === this.#engine) {
        refused?.(error);
        return error.edit;
      }
      this.#failed(engine, error);
      return false;
    } finally {
      end();
    }
  }

  /**
   * Shows a new state of the document on screen. When its period no longer holds the focused day (a preview year,
   * a period changed in Plan settings, or the undo or redo of either), the focus moves to the period's initial day,
   * as when the document opened: no day cell would hold the calendar's Tab stop otherwise.
   */
  #update(state: PlanState): void {
    this.state = state;
    const focused = this.focusDay;
    if (focused !== undefined && initialFocusDay(state.meta.period, focused) !== focused) {
      this.focusDay = initialFocusDay(state.meta.period, today());
    }
  }

  /**
   * Saves the plan (docs/dev/en/reference/file-operations.md, "Save" and "Save as"); true when the file was written
   * or downloaded and the worker committed it. Call it inside the click: the call that needs the user's action,
   * the write permission or the save picker, starts before the first `await`. Save writes through the file's
   * handle; without one, Save as, and Save in the example ask the save picker, where the browser has it. Every
   * failure but the picker's cancel falls back to the download. Nothing happens while another save runs, nor when
   * the worker died: it holds the plan, so there is nothing to write, and the browser shouldn't ask for anything.
   * A rule set on screen saves under its own names and picker type, and writes no recovery copy and no revision record.
   */
  async save(mode: "save" | "saveAs"): Promise<boolean> {
    const state = this.state;
    const engine = this.#engine;
    if (this.#saving || this.engineError === "dead" || state === undefined || engine === undefined) return false;
    const file = this.file;
    const copy = mode === "saveAs" || state.meta.example || file === undefined;
    const ruleSet = state.meta.kind === "ruleSet";
    // `file === undefined` is in `copy` already; it is repeated only for TypeScript's narrowing of `file`.
    const nameFor = (revision: number): string => {
      if (copy || file === undefined) return ruleSet ? ruleSetName(state.meta.name === undefined ? undefined : textFor(state.meta.name, i18n.lang)) : copyName(state.meta);
      return saveName(file.name, revision, ruleSet ? "ruleSet" : "plan");
    };
    const pickerType = ruleSet ? i18n.t("ruleSet.pickerType") : i18n.t("save.pickerType");
    const target = saveTarget(copy ? undefined : resolved(file?.handle), nameFor(Math.min(state.revision + 1, Number.MAX_SAFE_INTEGER)), pickerType);
    this.#saving = true;
    const end = this.#begin();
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
      this.#update(committed);
      if (handle === undefined) this.file = { name: out.name, saved };
      else this.file = { name: resolved(handle)?.name ?? this.file?.name ?? out.name, handle, saved };
      this.isNew = false;
      if (this.engineError === "failed") this.engineError = undefined;
      if (ruleSet) {
        // A rule set on screen has no recovery copy and no revision record.
        this.report(copy ? { kind: "saved", name: out.name, downloaded: out.downloaded } : { kind: "revisionSaved", revision: written.revision, name: out.name, downloaded: out.downloaded });
        return true;
      }
      // Nothing is awaited since the commit: a snapshot in between would have a base the copy doesn't know.
      this.recovery?.saved(written, { downloaded: out.downloaded, changed: committed.changed });
      this.report({ kind: "saved", name: out.name, downloaded: out.downloaded });
      if (copy) this.#watch();
      this.#watched.saved = true;
      // A clash the user hasn't seen yet still holds.
      const held = this.#revisionNote?.kind === "clash" && this.#revisionNote !== this.#shownNote;
      if (!held) this.#revisionNote = undefined;
      void this.#compareSaved(written, out.downloaded ? "downloaded" : "saved");
      return true;
    } catch (error) {
      this.#failed(engine, error);
      return false;
    } finally {
      this.#saving = false;
      end();
    }
  }

  /**
   * Saves the plan on screen as a new rule set with `choice` (docs/dev/en/reference/file-operations.md, "Save as rule
   * set"); true when the file was written or downloaded, false when the save picker was cancelled or the worker failed,
   * which `engineError` shows. Call it inside the click: the save picker starts before the first `await`, with the
   * contract's name in the UI language as `Name.regeln.json`. It changes nothing of the plan: neither its file, nor its
   * unsaved state, nor the revision record. While the picker and the write run, the app is saving, as for `save`, so
   * `occupied` holds. Nothing happens while a save runs, nor when the worker died.
   */
  async saveRuleSet(choice: RuleSetChoice): Promise<boolean> {
    const state = this.state;
    const engine = this.#engine;
    if (this.#saving || this.engineError === "dead" || state === undefined || engine === undefined) return false;
    const name = ruleSetName(state.meta.name === undefined ? undefined : textFor(state.meta.name, i18n.lang));
    const target = saveTarget(undefined, name, i18n.t("ruleSet.pickerType"));
    this.#saving = true;
    const end = this.#begin();
    try {
      const [where, written] = await Promise.all([target, engine.ruleSetText($state.snapshot(choice))]);
      if (engine !== this.#engine || where === "cancelled") return false;
      const out = await writeOut(where, written.text, name);
      if (out.downloaded) this.#downloads += 1;
      if (engine === this.#engine) this.report({ kind: "ruleSetSaved", name: out.name, downloaded: out.downloaded });
      return true;
    } catch (error) {
      this.#failed(engine, error);
      return false;
    } finally {
      this.#saving = false;
      end();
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
    this.#leave();
    this.state = undefined;
    this.file = undefined;
    this.isNew = false;
    this.selectMode = false;
    this.selection = undefined;
    this.hint = undefined;
    this.status = undefined;
    this.restoredDue = undefined;
    this.engineError = undefined;
    this.focusDay = undefined;
    this.#watch();
    this.screen = "start";
    this.shows += 1;
  }

  /** Shows a status in the hint line in place of the last one, announced also when its text is the same. */
  report(status: Status | undefined): void {
    this.status = status;
    this.restoredDue = undefined;
    this.statusCount += 1;
  }

  /** Says that a copy was restored, if that is due. */
  tellRestored(): void {
    if (this.restoredDue !== undefined) this.report(this.restoredDue);
  }

  /**
   * Shows what the Kalenderquellen dialog's last action did; the dialog calls it when it closes. It goes as every
   * status goes: the next preview or change replaces it.
   */
  sourceResult(result: SourceResult): void {
    this.report({ kind: "source", result });
  }

  /**
   * Shows what the Vorlagen page's last action did, as `sourceResult` does for the Kalenderquellen dialog. It goes as
   * every status goes: the next preview or change replaces it.
   */
  templateResult(result: TemplateResult): void {
    this.report({ kind: "template", result });
  }

  /** Says after the status that shows that a recovery copy failed; one that the line doesn't announce is left out. */
  reportCopyFailed(): void {
    const { status } = this;
    const before = status?.kind === "copyFailed" ? status.before : status;
    this.report({ kind: "copyFailed", before: before !== undefined && announces(before) ? before : undefined });
  }

  /** Sets the plan's own leave and then says what changed; no worker call when nothing changes, or for a rule set. */
  async apply(changes: readonly LeaveChange[]): Promise<void> {
    if (changes.length === 0 || this.#leaveless()) return;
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
   * the status names a settings edit, a day's note, its required work or its exceptions that made a step (`listed`: a
   * note, a change or an exception removed from the list of notes and days changed by hand, which the hint line shows
   * unannounced, since the list's live line says it); after a source edit there is no status until the Kalenderquellen dialog
   * reports its result (`sourceResult`). On a new plan before its first leave change the line then keeps its
   * resting text; on any other plan it shows that result, unannounced.
   * Nothing happens, and false comes back, while a save runs, a file opens or New is open, and when the worker
   * failed or died, which `engineError` shows. A `needException` refused because an entry is full comes back as an
   * `ExceptRefusal`, which names the source, and the hint line says so with the source's name; refused for another
   * reason, such as `fileBytes`, it comes back as that reason and the hint line says why as well.
   */
  async edit(
    edit: Extract<PlanEdit, { kind: "needException" }>,
    names: { readonly de: string; readonly en: string },
    options?: EditOptions,
  ): Promise<boolean | EditFailure | ExceptRefusal>;
  async edit(edit: PlanEdit, names: { readonly de: string; readonly en: string }, options?: EditOptions): Promise<boolean | EditFailure>;
  async edit(edit: PlanEdit, names: { readonly de: string; readonly en: string }, options: EditOptions = {}): Promise<boolean | EditFailure | ExceptRefusal> {
    if (this.#occupied()) return false;
    const copy: PlanEdit = $state.snapshot(edit);
    const label = { de: names.de, en: names.en };
    // The worker labels the step: a settings edit of the rule set on screen is the rule set's. A day's note and its
    // required work are named by their step; a change of required work that added problems counts them.
    const problemsBefore = copy.kind === "override" ? (this.state?.result.problems.length ?? 0) : 0;
    const status = (step: StepLabel | undefined): Status | undefined => {
      if (copy.kind === "settings") return { kind: "edited", step: step ?? { kind: "settings" } };
      // An edit that changed nothing makes no step and says nothing, such as "Wie berechnet" on a day without a change.
      if (step === undefined || step.kind !== copy.kind) return undefined;
      const listed = { ...(options.listed === true ? { listed: true } : {}), ...(options.withYear === true ? { withYear: true } : {}) };
      if (step.kind === "needException" || step.kind === "needExceptionRemove") return { kind: "edited", step, ...listed };
      if (step.kind !== "note" && step.kind !== "override") return undefined;
      if (step.kind === "note") return { kind: "edited", step, ...listed };
      const problems = this.state?.result.problems.length ?? 0;
      return problems > problemsBefore ? { kind: "edited", step, problems, ...listed } : { kind: "edited", step, ...listed };
    };
    let sourceId: string | undefined;
    const outcome = await this.#change(async (engine) => await engine.edit(copy, label), status, true, (error) => {
      sourceId = error.sourceId;
    });
    if (copy.kind !== "needException" || typeof outcome !== "string") return outcome;
    if (outcome !== "except" || sourceId === undefined) {
      // Any other refusal, such as a file at its size limit, says why in the hint line too.
      this.report({ kind: "exceptRefused", reason: outcome });
      return outcome;
    }
    // The page names the source as the plan on screen does; an id it doesn't know stands for itself.
    const refusedId = sourceId;
    const source = this.state?.meta.sources.find((candidate) => candidate.id === refusedId);
    this.report({ kind: "exceptRefused", reason: "except", name: source?.name ?? refusedId });
    return { reason: "except", sourceId: refusedId };
  }

  /**
   * Shows the rule set on screen in the calendar year `year`, without an undo step and without a change. Returns true
   * when the state updated, the reason when the worker refused the year (`sourceDays`, `range`), which keeps the year
   * before and is said in the hint line, and false as `edit` does. The status goes: the line shows the rule set in the
   * new year.
   */
  async previewYear(year: number): Promise<boolean | EditFailure> {
    if (this.#occupied()) return false;
    const shown = await this.#change(async (engine) => ({ state: await engine.previewYear(year) }), undefined);
    if (typeof shown === "string") this.report({ kind: "previewYearRefused", year, reason: shown });
    return shown;
  }

  /**
   * Edits the plan's templates as one undo step, labelled with `name`, the template's name. Returns as `edit` does,
   * and like a source edit it reports no status.
   */
  async templateEdit(edit: TemplateEdit, name: string): Promise<boolean | EditFailure> {
    return await this.edit(edit, { de: name, en: name });
  }

  /**
   * The text and the images of the template `id` of the plan on screen, for a download, also while a save runs.
   * `undefined` when the plan has no template of that id, and as for `icsEvents`.
   */
  async template(id: string): Promise<TemplateText | undefined> {
    return await this.#read((engine) => engine.template(id));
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
   * Reads another plan's file, or a calendar file of restlos, in the worker of the plan on screen as leave from
   * another plan; `unnamed` is the plan's name when the calendar has none. Returns the read or the refusal, and
   * `undefined` as `icsRead` does.
   */
  async otherPlanRead(text: string, unnamed: string): Promise<OtherPlanReadOutcome | undefined> {
    if (this.#occupied()) return undefined;
    return await this.#read((engine) => engine.otherPlanRead(text, unnamed));
  }

  /**
   * The events of the calendar file of the plan on screen, also while a save runs. `undefined` when another plan took
   * its place meanwhile, when no plan is open, which is logged, and when the worker failed, which `engineError` shows.
   */
  async icsEvents(options: IcsEventOptions, halves: IcsHalves, zone: string): Promise<IcsExport | undefined> {
    return await this.#read((engine) => engine.icsEvents(options, halves, zone));
  }

  /**
   * The leave overview of the plan on screen, with the lines for the `ticked` row ids, or for all rows when `ticked` is
   * undefined, also while a save runs. `undefined` as for `icsEvents`.
   */
  async printOverview(ticked: readonly string[] | undefined): Promise<PrintOverview | undefined> {
    return await this.#read((engine) => engine.printOverview(ticked));
  }

  /**
   * The events of the calendar file of the plan on screen's source `sourceId` for `months`, also while a save runs, or
   * the worker's refusal (`SourceExportRefusal`), which shows no failure. `undefined` as for `icsEvents`.
   */
  async sourceIcsEvents(sourceId: string, months: PlanPeriod, halves: IcsHalves, zone: string): Promise<IcsSourceExport | SourceExportRefusal | undefined> {
    let engine: Engine | undefined;
    try {
      engine = this.#current();
      const made = await engine.sourceIcsEvents(sourceId, $state.snapshot(months), halves, zone);
      return engine === this.#engine ? made : undefined;
    } catch (error) {
      if (error instanceof EngineError && error.sourceExport !== undefined) return engine === this.#engine ? error.sourceExport : undefined;
      this.#failed(engine, error);
      return undefined;
    }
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
   * Reads a rule set in the worker of the plan on screen for an update of the plan, which the worker keeps for
   * `ruleSetCheck` and `ruleSetUpdate`. Returns its view with the check of the rows that start chosen or the reason
   * their update is refused, or the refusal of the file; `undefined` as `icsRead` does.
   */
  async ruleSetRead(text: string): Promise<RuleSetReadOutcome | undefined> {
    if (this.#occupied()) return undefined;
    const engine = this.#engine;
    const outcome = await this.#read((current) => current.ruleSetRead(text));
    // A refused read and one that fails keep no rule set in the worker.
    this.#keptRuleSet = outcome?.ok === true && engine !== undefined ? { engine, ruleSet: outcome.view.ruleSet } : undefined;
    return outcome;
  }

  /**
   * What the update with the `chosen` rows of the kept rule set would do, without making it (`RuleSetCheck`), or the
   * reason the worker refuses it; `undefined` as `settingsCheck` does.
   */
  async ruleSetCheck(chosen: readonly RowKey[]): Promise<RuleSetCheck | EditFailure | undefined> {
    let engine: Engine | undefined;
    try {
      engine = this.#current();
      const check = await engine.ruleSetCheck($state.snapshot(chosen));
      return engine === this.#engine ? check : undefined;
    } catch (error) {
      if (error instanceof EngineError && error.edit !== undefined) return engine === this.#engine ? error.edit : undefined;
      this.#failed(engine, error);
      return undefined;
    }
  }

  /**
   * Updates the plan with the `chosen` rows of the kept rule set as one undo step. `count` is the number of chosen
   * rows: the status counts them, and with none it names the revision of the rule set the update recorded. Returns as
   * `edit` does.
   */
  async ruleSetUpdate(chosen: readonly RowKey[], count: number): Promise<boolean | EditFailure> {
    if (this.#occupied()) return false;
    const copy: readonly RowKey[] = $state.snapshot(chosen);
    const kept = this.#keptRuleSet?.engine === this.#engine ? this.#keptRuleSet?.ruleSet : undefined;
    const status: Status =
      count > 0 || kept === undefined
        ? { kind: "rulesUpdated", count }
        : { kind: "ruleSetRecorded", name: kept.name === undefined ? kept.id : textFor(kept.name, i18n.lang), revision: kept.revision };
    return await this.#change(async (engine) => ({ state: await engine.ruleSetUpdate(copy) }), status, true);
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
   * rejects: it sets `engineError`. A rule set has no leave: nothing is asked.
   */
  async preview(changes: readonly LeaveChange[], current: () => boolean = () => true): Promise<void> {
    if (this.#leaveless()) return;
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
   * made the answer stale, when its engine was stopped for another file, when no plan is open, or for a rule set, which
   * has no leave. A failure sets
   * `engineError`, is logged here and rejects, so the leave bar shows the day's own values.
   */
  async previewDay(change: LeaveChange): Promise<Hint | undefined> {
    if (this.#leaveless()) return undefined;
    let engine: Engine | undefined;
    try {
      engine = this.#current();
      const hint = await engine.preview([$state.snapshot(change)]);
      return engine === this.#engine ? hint : undefined;
    } catch (error) {
      if (this.#failed(engine, error)) throw error;
      return undefined;
    }
  }

  /**
   * The note and the change by hand of `day` in the plan on screen, and the required work the rules give it without the
   * change, for the day detail. Leaves `hint` and `status` as they are. `undefined` for a rule set, which has neither,
   * and as for `template`: when the plan on screen changed meanwhile, when no plan is open (logged) and when the worker
   * failed, which `engineError` shows.
   */
  async dayByHand(day: DayNumber): Promise<DayByHand | undefined> {
    if (this.#leaveless()) return undefined;
    return await this.#read((engine) => engine.dayByHand(day));
  }

  /**
   * The rows of the list of notes and days changed by hand in the plan on screen and the count of the exceptions it
   * leaves out. Leaves `hint` and `status` as they are. `undefined` as for `dayByHand`: for a rule set, when the plan
   * on screen changed meanwhile, when no plan is open and when the worker failed.
   */
  async byHandList(): Promise<ByHandList | undefined> {
    if (this.#leaveless()) return undefined;
    return await this.#read((engine) => engine.byHandList());
  }

  /**
   * Selects a range (or ends the selection) and previews `changes`, the days the selection bar's Full day
   * would set. A preview that arrives after the selection changed or ended doesn't refill the hint. A rule set has
   * no leave to select.
   */
  select(range: { anchor: DayNumber; head: DayNumber } | undefined, changes: readonly LeaveChange[]): void {
    if (range !== undefined && this.#leaveless()) return;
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
