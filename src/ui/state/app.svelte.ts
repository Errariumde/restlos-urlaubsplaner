// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The central state of the page: which screen shows, the last plan state from the engine worker and the
// view settings. Every change of the plan goes through the worker; the page never computes costs itself.
import workerSource from "virtual:restlos-worker";
import type { DayNumber } from "../../engine/days.ts";
import { textFor } from "../../engine/file/text.ts";
import type { Status } from "../calendar/status.ts";
import { saveAsName, saveName } from "../files/names.ts";
import { tooLargeToRead, type FileHandle, type OpenStage, type PageRefusal, type PickedFile } from "../files/opening.ts";
import { i18n } from "../i18n/i18n.svelte.ts";
import { startEngine, type Engine } from "../worker/client.ts";
import type { Hint, LeaveChange, PlanState } from "../worker/protocol.ts";
import { resolved, saveTarget, writeOut, type OpenFile } from "./file.ts";
import { initialFocusDay, today } from "./today.ts";

/** The id of the data block the build embeds the example plan in (scripts/build/vite-restlos.ts). */
const EXAMPLE_BLOCK_ID = "example-plan";

class App {
  screen = $state<"start" | "main">("start");
  /** The last state from the worker. */
  state = $state.raw<PlanState | undefined>(undefined);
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
  /** The file the plan was opened from or last saved as; `undefined` for the example until it is saved. */
  file = $state.raw<OpenFile | undefined>(undefined);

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
   * The engine of the file that opens. Every open gets a fresh worker and the current one never gets an open:
   * a second open on one worker would replace the first, and a refusal would clear its plan.
   */
  #pending: Engine | undefined;
  /** Raised by every new open and by Cancel; an open whose token is no longer current changes nothing. */
  #token = 0;
  /** The plan read and checked, waiting for the user to accept its list. */
  #opened: { readonly state: PlanState; readonly picked: PickedFile } | undefined;

  /** Starts the engine for a file to open, as `#pending`. */
  #startPending(): Engine {
    const engine = startEngine(
      workerSource,
      (url) => new Worker(url),
      (error) => this.#died(engine, error),
    );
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

  /** A worker died: the opening one gives the `failed` message, the one of the plan on screen the alert to reload. */
  #died(engine: Engine, error: Error): void {
    if (engine === this.#engine) {
      this.engineError = "dead";
      this.engineErrorCount += 1;
      console.error(error);
    } else if (this.#isPending(engine) && this.opening !== undefined) this.#fail(engine, this.opening.name);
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
    this.state = state;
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
    if (this.opening !== undefined || this.#pending !== undefined || this.#saving) return;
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
   * another runs or its dialog shows, nor while a save runs.
   */
  async openFile(picked: PickedFile): Promise<void> {
    if (this.opening !== undefined || this.#pending !== undefined || this.#saving) return;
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
    if (outcome.kind === "refused") {
      engine.stop();
      this.#pending = undefined;
      this.opening = { step: "refused", name, refusal: outcome.refusal };
    } else if (outcome.kind === "plan" && outcome.list.total === 0) {
      this.#accept(engine, outcome.state, picked);
    } else {
      if (outcome.kind === "plan") this.#opened = { state: outcome.state, picked };
      this.opening = { step: "list", name, kind: outcome.kind, list: outcome.list };
    }
  }

  /**
   * Shows a refusal the page found itself, such as a drop of more than one file. Nothing shows while a file opens or
   * a save runs: the dialog would stay open after the save, and the Close or Open that waits for it would be lost.
   */
  refuse(refusal: PageRefusal, name = ""): void {
    if (this.opening !== undefined || this.#pending !== undefined || this.#saving) return;
    this.opening = { step: "refused", name, refusal };
  }

  /** Skips the rest of the check of the file that opens. */
  skipCheck(): void {
    this.#pending?.skip();
  }

  /** The dialog's OK: a plan's list opens the plan; a rule set's list or a refusal only closes the dialog. */
  acceptOpen(): void {
    const stage = this.opening;
    if (stage === undefined) return;
    if (stage.step === "list" && stage.kind === "plan" && this.#opened !== undefined && this.#pending !== undefined) {
      this.#accept(this.#pending, this.#opened.state, this.#opened.picked, stage.list.counts.error === 0);
    } else if (stage.step === "list" || stage.step === "refused") {
      this.#pending?.stop();
      this.#pending = undefined;
      this.#opened = undefined;
      this.opening = undefined;
    }
  }

  /** Cancel at any step: the new worker stops, and the plan on screen stays. */
  cancelOpen(): void {
    this.#token += 1;
    this.#pending?.stop();
    this.#pending = undefined;
    this.#opened = undefined;
    this.opening = undefined;
  }

  /**
   * An apply, undo or redo is on its way to the worker. The calendar ignores new input meanwhile: it would be
   * computed from the state before the change (a second click wouldn't take the first one back).
   */
  applying = $state(false);
  #inFlight = 0;

  /**
   * Waits for a new state from the worker, with `applying` set meanwhile, and reports `status` in the same step:
   * no render shows the new plan with the old status, and the hint line goes from one result straight to the
   * next, without an empty or a mixed text that screen readers would hear and the sheet's line would jump for.
   * A failure never rejects: it sets `engineError` (`#failed`).
   */
  async #change(request: (engine: Engine) => Promise<PlanState>, status: Status): Promise<void> {
    this.#inFlight += 1;
    this.applying = true;
    let engine: Engine | undefined;
    try {
      engine = this.#current();
      const state = await request(engine);
      // An answer that came just before its engine was stopped for another file must not replace that file's plan.
      if (engine !== this.#engine) return;
      this.state = state;
      if (this.engineError === "failed") this.engineError = undefined;
      this.report(status);
    } catch (error) {
      this.#failed(engine, error);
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
    const copyName = saveAsName(state.meta.name === undefined ? undefined : textFor(state.meta.name, i18n.lang), state.meta.period.from.year);
    // `file === undefined` is in `copy` already; it is repeated only for TypeScript's narrowing of `file`.
    const nameFor = (revision: number): string => (copy || file === undefined ? copyName : saveName(file.name, revision));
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
   * while a save runs or a file opens. The prompt over unsaved changes comes before this (`fileCommands.close`).
   */
  close(): void {
    if (this.#saving || this.opening !== undefined || this.#pending !== undefined) return;
    this.#engine?.stop();
    this.#engine = undefined;
    this.state = undefined;
    this.file = undefined;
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

  /** Sets the plan's own leave and then says what changed; no worker call when nothing changes. */
  async apply(changes: readonly LeaveChange[]): Promise<void> {
    if (changes.length === 0) return;
    const copy = $state.snapshot(changes);
    const days = new Set(changes.map((change) => change.day));
    const [day] = days;
    await this.#change((engine) => engine.apply(copy), days.size === 1 && day !== undefined ? { kind: "day", day } : { kind: "days", count: days.size });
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

  /** Undoes the last change and says so; nothing is said when there is nothing to undo. */
  async undo(): Promise<void> {
    if (this.state?.canUndo !== true) return;
    await this.#change((engine) => engine.undo(), { kind: "undo" });
  }

  async redo(): Promise<void> {
    if (this.state?.canRedo !== true) return;
    await this.#change((engine) => engine.redo(), { kind: "redo" });
  }
}

export const app = new App();
