// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The state of the settings dialog (docs/dev/en/reference/settings.md): its page, its changes, the half-day times'
// fields, the export and the import of a settings file, the turning off of the recovery copies, the live line, the
// refusal, and where the focus goes.
import { BOM_BYTES, type FileLike } from "../files/opening.ts";
import { HalfTimesState } from "../half-days/half-times.svelte.ts";
import type { HalfField } from "../half-days/half-times.ts";
import type { MoreCopies } from "../recovery/copies.ts";
import type { Settings, SettingsState } from "../state/settings.svelte.ts";
import { changedFields, readSettings, SETTINGS_FILE_BYTES, writeSettings, type SettingsFile, type SettingsRefusal } from "./file.ts";

/** The settings but the recovery copies' switch, which is stored in a transaction with the copies. */
type ChangedSettings = Omit<Settings, "recovery">;

export interface SettingsDialogDeps {
  readonly values: () => Settings;
  readonly storage: () => SettingsState["storage"];
  /** Changes one setting but the language and the recovery copies' switch. */
  readonly set: <K extends keyof ChangedSettings>(name: K, value: Settings[K]) => void;
  /** `i18n.choose`: the language. */
  readonly choose: (language: "de" | "en") => void;
  /** The language that shows. */
  readonly language: () => "de" | "en";
  /** Changes several settings at once, the language among them, the recovery copies' switch not. */
  readonly setAll: (values: Partial<ChangedSettings>) => void;
  /** Downloads the text of a settings file. */
  readonly download: (text: string) => void;
  /** Runs `run` in the next frame. */
  readonly frame: (run: () => void) => void;
  /** The refusal has the focus. */
  readonly refusalFocused: () => boolean;
  /** Milliseconds that only go up. */
  readonly now: () => number;
  /** Whether recovery copies can be kept: not with the switch of a newer app ("newer") or without their storage ("none"). */
  readonly copies: () => "possible" | "newer" | "none";
  /** The keys of the recovery copies there are. */
  readonly copyKeys: () => Promise<ReadonlySet<string>>;
  /**
   * Turns the copies off, deletes all and stores `values`, in one transaction, which changes nothing when there is a
   * copy that isn't `shown`.
   */
  readonly off: (shown: ReadonlySet<string>, values: Partial<Settings>) => Promise<"off" | "newer" | MoreCopies>;
  /** Turns the copies on and stores `values`, in one transaction. */
  readonly on: (values: Partial<Settings>) => Promise<"on" | "newer">;
  /** Takes over values that `off` or `on` stored, and tells the other tabs. */
  readonly adopt: (values: Partial<Settings>) => void;
}

/**
 * What the live line says: some half-day time is invalid and others apply, the storage was lost, the settings were
 * downloaded (`kept`: while a half-day time was invalid, so with the times that apply), they were imported (`deleted`:
 * and the recovery copies deleted), the copies were deleted and turned off, `count` more copies kept them on, or their
 * switch is of a newer app.
 */
export type LiveMessage =
  | { readonly kind: "halvesKept" | "noStorage" | "recoveryOff" | "recoveryNewer" }
  | { readonly kind: "exported"; readonly kept: boolean }
  | { readonly kind: "imported"; readonly deleted: boolean }
  | { readonly kind: "moreCopies"; readonly count: number };

/** What the alert says: why a file isn't read, or that turning the copies off or on or an import failed. */
export type SettingsAlert = SettingsRefusal | "recoveryOff" | "recoveryOn" | "import";

/**
 * Where the focus goes once the dialog has updated: the import page's heading or its "Übernehmen", "Importieren…", the
 * recovery copies' box, the confirmation page's buttons, the title, or the refusal.
 */
export type SettingsFocus = "heading" | "apply" | "import" | "recovery" | "cancel" | "confirm" | "title" | "refusal";

/** The controls, the import of a file, or the question whether to delete the recovery copies. */
export type SettingsPage = "settings" | "import" | "recoveryOff";

/** After more copies were found, the confirming button does nothing for so long: nobody has read of them yet. */
const READ_MS = 1000;

const NONE: ReadonlySet<string> = new Set();

/** Where the focus of a refusal goes that leaves a page but the controls. */
const RETRY = { import: "apply", recoveryOff: "confirm" } as const;

/** The file of the import page. */
export interface Imported {
  readonly file: string;
  readonly content: SettingsFile;
  /** The file changed something when its page opened; the page keeps "Übernehmen", also when nothing is left to change. */
  readonly canApply: boolean;
}

export class SettingsDialogState {
  readonly #deps: SettingsDialogDeps;
  /** The half-day times' fields; an entry lasts for the opening. */
  readonly times: HalfTimesState;
  #live = $state.raw<LiveMessage>();
  #liveCount = $state(0);
  /** When last looked, there was no storage for the settings (1), and none for copies either (2). */
  #lost = 0;
  /** The switch of a newer app was found, and is said or was there at the opening. */
  #newer = false;
  /** From then on the confirming button counts again. */
  #readAt = 0;
  /** Since when a key is held. */
  #keyAt: number | undefined;
  page = $state<SettingsPage>("settings");
  #imported = $state.raw<Imported>();
  #shown = $state.raw(NONE);
  /** What turns the copies off or on now; another object for each. */
  #turning = $state.raw<object>();
  #refusal = $state<SettingsAlert>();
  #refusalCount = $state(0);
  #picking = $state(false);
  /** Where the focus goes next; the dialog moves it once the page updated, then clears it. */
  focus = $state<SettingsFocus>();
  /** Counts the openings, closes, picks and page changes: what answers later counts only while none came after it. */
  #ticket = 0;

  constructor(deps: SettingsDialogDeps) {
    this.#deps = deps;
    this.times = new HalfTimesState({
      halves: () => deps.values().halves,
      setHalves: (halves) => this.change("halves", halves),
    });
  }

  /** The live line's message, not its text, so it shows in the language of the UI; `undefined` while it is empty. */
  get live(): LiveMessage | undefined {
    return this.#live;
  }

  /** Counts the messages, so the same one is announced again. */
  get liveCount(): number {
    return this.#liveCount;
  }

  /** The file of the import page, while it shows. */
  get imported(): Imported | undefined {
    return this.#imported;
  }

  /** The recovery copies that the confirmation or the import page tells the user will be deleted. */
  get shown(): ReadonlySet<string> {
    return this.#shown;
  }

  /**
   * What the import page's file sets. The recovery copies' switch is left out where no copies are possible, so nothing
   * says that it is off, here or in another tab, while copies stay. A page that warned stays as it is.
   */
  get importValues(): Partial<Settings> {
    const imported = this.#imported;
    if (imported === undefined) return {};
    return this.#shown.size > 0 ? imported.content.values : this.#possibleValues(imported.content.values);
  }

  /** The copies' switch is being stored: the page's buttons do nothing. */
  get busy(): boolean {
    return this.#turning !== undefined;
  }

  /** Why the last picked file isn't read, or what failed, while the dialog says so. */
  get refusal(): SettingsAlert | undefined {
    return this.#refusal;
  }

  /** Counts the refusals, so the same one is inserted again. */
  get refusalCount(): number {
    return this.#refusalCount;
  }

  /** A picked file is being read. */
  get picking(): boolean {
    return this.#picking;
  }

  /** Every opening starts afresh; storage that is missing already is in the dialog's description. */
  opened(): void {
    this.#show("settings");
    this.focus = undefined;
    this.#lost = this.#lossNow();
    this.#newer = this.#deps.copies() === "newer";
    this.times.reset();
  }

  /** A pick that still reads no longer counts; a transaction that still runs does, without a word. */
  closed(): void {
    this.#ticket++;
    this.#picking = false;
    this.#turning = undefined;
  }

  /** Changes a setting at once. */
  change<K extends keyof ChangedSettings>(name: K, value: Settings[K]): void {
    this.#live = undefined;
    if (name !== "language") this.#deps.set(name, value);
    else if (value === "de" || value === "en") this.#deps.choose(value);
  }

  /** A time field's `change`, which counts as a change also while it isn't valid. */
  setTime(field: HalfField, value: string): void {
    this.#live = undefined;
    this.times.set(field, value);
  }

  /** "Standardzeiten". */
  defaultTimes(): void {
    this.times.defaults();
  }

  /** The half-day times changed, maybe in another tab: valid fields show them, and an invalid entry stays as it is. */
  halvesChanged(): void {
    if (Object.keys(this.times.errors).length === 0) this.times.reset();
  }

  /**
   * The focus left the half-day times: an error there is said once, with the times that apply. Not when their page
   * gives way or the refusal takes the focus, nor while the export's message names the same times.
   */
  leaveTimes(): void {
    if (this.page !== "settings" || this.focus === "refusal") return;
    if (this.#live?.kind === "exported" && this.#live.kept) return;
    if (Object.keys(this.times.errors).length > 0) this.#say({ kind: "halvesKept" });
  }

  /**
   * While the dialog is open, the storage changed: the loss of the settings' and that of the copies' are said once, and
   * so is a switch of a newer app. The confirmation page goes back, since nothing is known of its copies any more.
   */
  storageChanged(): void {
    const lost = this.#lossNow();
    const newer = this.#deps.copies() === "newer";
    const message = lost > this.#lost ? "noStorage" : newer && !this.#newer ? "recoveryNewer" : undefined;
    this.#lost = lost;
    if (newer) this.#newer = true;
    if (this.#leaveImpossible()) return;
    if (message !== undefined) this.#say({ kind: message });
  }

  /** Leaves the confirmation page once no copies are possible; a frame after the focus moved, the live line says why. */
  #leaveImpossible(): boolean {
    const copies = this.#deps.copies();
    if (this.page !== "recoveryOff" || this.busy || copies === "possible") return false;
    this.back();
    this.#sayNextFrame({ kind: copies === "newer" ? "recoveryNewer" : "noStorage" });
    return true;
  }

  /** A key goes down, or is held (`repeat`). */
  keyDown(repeat: boolean): void {
    if (!repeat || this.#keyAt === undefined) this.#keyAt = this.#deps.now();
  }

  /** Keys are released, or the window lost them. */
  keyUp(): void {
    this.#keyAt = undefined;
  }

  /** "Exportieren": the values that apply. */
  export(): void {
    this.#deps.download(writeSettings(this.#deps.values(), this.#deps.language(), this.#deps.copies() === "possible"));
    this.#say({ kind: "exported", kept: Object.keys(this.times.errors).length > 0 });
  }

  /** The press of "Importieren…", before the browser's picker opens. */
  pressImport(): void {
    this.#dropRefusal();
  }

  /** Reads a picked file and shows the import page, or says why it isn't read. */
  async pick(file: FileLike): Promise<void> {
    const ticket = ++this.#ticket;
    this.#live = undefined;
    this.#dropRefusal();
    this.#picking = true;
    const read = await readFile(file);
    if (ticket !== this.#ticket) return;
    this.#picking = false;
    if ("refused" in read) {
      this.#refuse(read.refused);
      return;
    }
    const possible = { ...read, values: this.#possibleValues(read.values) };
    const canApply = changedFields(possible, this.#deps.values(), this.#deps.language()).length > 0;
    let shown = NONE;
    if (canApply && possible.values.recovery === false) {
      this.#picking = true;
      // Without the count, the import finds the copies itself.
      shown = await this.#deps.copyKeys().catch(() => NONE);
      if (ticket !== this.#ticket) return;
    }
    this.#show("import", { file: file.name, content: read, canApply }, shown);
    this.focus = "heading";
  }

  /**
   * "Übernehmen": every valid field of the file. A file that turns the copies off or on is stored first, all of it or
   * nothing. The live line follows a frame after the focus moved.
   */
  async apply(): Promise<void> {
    if (this.#imported === undefined || this.busy || this.#unread()) return;
    const values = this.importValues;
    const deletes = this.#shown.size > 0;
    let done: "off" | "on" | "newer" | undefined;
    if (values.recovery === undefined) this.#deps.setAll(values);
    else {
      if (deletes && this.#deps.copies() !== "possible") {
        this.#refuse("import");
        return;
      }
      done = await this.#store(values.recovery, values, "import");
      if (done === undefined) return;
    }
    this.times.reset();
    this.#show("settings");
    this.focus = "title";
    this.#sayNextFrame(done === "newer" ? { kind: "recoveryNewer" } : { kind: "imported", deleted: done === "off" && deletes });
  }

  /** The recovery copies' box. With copies, turning it off shows the confirmation page first. */
  async setRecovery(on: boolean): Promise<void> {
    if (this.busy) return;
    this.#live = undefined;
    this.#dropRefusal();
    if (on) {
      await this.#store(true, {}, "recoveryOn");
      return;
    }
    const ticket = this.#ticket;
    const turning = (this.#turning = {});
    let shown: ReadonlySet<string>;
    try {
      shown = await this.#deps.copyKeys();
      if (ticket !== this.#ticket) return;
      if (shown.size === 0) {
        const result = await this.#deps.off(NONE, {});
        if (result === "off") this.#deps.adopt({ recovery: false });
        if (result === "off" || result === "newer") return;
        shown = result.keys;
      }
    } catch {
      // Another tab may have turned them off.
      if (ticket === this.#ticket && this.#deps.values().recovery && this.#deps.copies() === "possible") this.#refuse("recoveryOff");
      return;
    } finally {
      if (this.#turning === turning) this.#turning = undefined;
    }
    // Meanwhile another tab may have turned them off, or the storage may be lost.
    if (ticket !== this.#ticket || !this.#deps.values().recovery || this.#deps.copies() !== "possible") return;
    this.#show("recoveryOff", undefined, shown);
    this.focus = "cancel";
  }

  /** "Löschen und ausschalten". */
  async confirm(): Promise<void> {
    if (this.page !== "recoveryOff" || this.busy || this.#unread()) return;
    const done = await this.#store(false, {}, "recoveryOff");
    if (done === undefined) return;
    this.#show("settings");
    this.focus = "recovery";
    this.#sayNextFrame({ kind: done === "newer" ? "recoveryNewer" : "recoveryOff" });
  }

  /**
   * The copies are off now, so they are deleted, and nothing is asked or warned of. It comes for another tab's off and
   * for this tab's own. While `busy`, what runs ends first and looks itself.
   */
  recoveryWentOff(): void {
    if (this.busy) return;
    if (this.page === "recoveryOff") this.back();
    else this.#shown = NONE;
  }

  /** "Zurück", "Abbrechen" and Escape on the import and the confirmation page; not while the copies are turned off. */
  back(): void {
    if (this.busy) return;
    const focus = this.page === "import" ? "import" : "recovery";
    this.#show("settings");
    this.focus = focus;
  }

  /** `values` without the copies' switch, unless copies are possible. */
  #possibleValues(values: Partial<Settings>): Partial<Settings> {
    return this.#deps.copies() === "possible" ? values : withoutSwitch(values);
  }

  /** More copies were found, and the press may still mean the text before. */
  #unread(): boolean {
    return this.#deps.now() < this.#readAt || (this.#keyAt !== undefined && this.#keyAt < this.#readAt);
  }

  /**
   * Turns the copies on, or off with the deletion of those shown, and stores `values`. What is done while the page
   * still shows; if it shows and nothing is done, it says why.
   */
  async #store(on: boolean, values: Partial<Settings>, failed: SettingsAlert): Promise<"off" | "on" | "newer" | undefined> {
    this.#live = undefined;
    this.#dropRefusal();
    const ticket = this.#ticket;
    const turning = (this.#turning = {});
    let result: "off" | "on" | "newer" | MoreCopies | undefined;
    try {
      result = await (on ? this.#deps.on(values) : this.#deps.off(this.#shown, values));
    } catch {
      // It is said below.
    }
    if (result === "newer") this.#deps.adopt(withoutSwitch(values));
    else if (result === "on" || result === "off") this.#deps.adopt({ ...values, recovery: on });
    if (this.#turning === turning) this.#turning = undefined;
    if (ticket !== this.#ticket) return undefined;
    if (typeof result === "string") return result;
    if (!on && this.#leaveImpossible()) return undefined;
    if (result !== undefined) {
      this.#shown = result.keys;
      this.#readAt = this.#deps.now() + READ_MS;
      this.#say({ kind: "moreCopies", count: result.more.size });
    } else if (failed !== "recoveryOn" || !this.#deps.values().recovery) this.#refuse(failed);
    // Meanwhile another tab may have turned them off.
    if (!on && !this.#deps.values().recovery) this.recoveryWentOff();
    return undefined;
  }

  /** The state of `#lost` now. */
  #lossNow(): number {
    if (this.#deps.storage() !== "none") return 0;
    return this.#deps.copies() === "none" ? 2 : 1;
  }

  #show(page: SettingsPage, imported?: Imported, shown = NONE): void {
    this.closed();
    this.page = page;
    this.#imported = imported;
    this.#shown = shown;
    this.#readAt = 0;
    this.#live = undefined;
    this.#refusal = undefined;
  }

  /** The alert shows and takes the focus. */
  #refuse(why: SettingsAlert): void {
    this.#live = undefined;
    this.#refusal = why;
    this.#refusalCount++;
    this.focus = "refusal";
  }

  /** The refusal goes; one that has the focus gives it to the control that tries again. */
  #dropRefusal(): void {
    if (this.#refusal !== undefined && this.#deps.refusalFocused()) {
      if (this.page === "settings") this.focus = this.#refusal === "recoveryOff" || this.#refusal === "recoveryOn" ? "recovery" : "import";
      else this.focus = RETRY[this.page];
    }
    this.#refusal = undefined;
  }

  /** A frame after the focus moved; the loss of the storage, which a write found, stays. */
  #sayNextFrame(message: LiveMessage): void {
    const ticket = this.#ticket;
    this.#deps.frame(() => {
      if (ticket === this.#ticket && this.#live === undefined) this.#say(message);
    });
  }

  #say(message: LiveMessage): void {
    this.#dropRefusal();
    this.#live = message;
    this.#liveCount++;
  }
}

function withoutSwitch(values: Partial<Settings>): Partial<Settings> {
  const others: Partial<Settings> & { recovery?: boolean } = { ...values };
  delete others.recovery;
  return others;
}

/** The settings of a picked file; one that is too large by its size isn't read. */
async function readFile(file: FileLike): Promise<SettingsFile | { readonly refused: SettingsRefusal }> {
  if (file.size > SETTINGS_FILE_BYTES + BOM_BYTES) return { refused: "tooLarge" };
  try {
    return readSettings(await file.text());
  } catch {
    return { refused: "unreadable" };
  }
}
