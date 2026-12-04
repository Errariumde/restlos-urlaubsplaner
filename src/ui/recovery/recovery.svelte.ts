// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The recovery copy of the plan on screen (docs/dev/en/reference/file-operations.md, "Recovery copies"): what the app
// tells it, when its queue writes or deletes, and the locks. Nothing here throws into the app or holds it up.
import { SvelteMap } from "svelte/reactivity";
import type { SeenPlan } from "../files/revisions.ts";
import { EngineError } from "../worker/client.ts";
import type { PlanIdentity, Snapshot, Written } from "../worker/protocol.ts";
import type { Copies, Discarded, SwitchState } from "./copies.ts";
import { exportOf, isRow, rowOf, type CopyRow } from "./list.ts";
import { told } from "./listener.ts";
import type { Held, Locks } from "./locks.ts";
import { CopyQueue, type CopyContent, type CopyQueueDeps } from "./queue.ts";
import { isDownload, readCopy, type CopyRecord } from "./record.ts";

export interface RecoveryDeps {
  readonly copies: Copies;
  readonly locks: Locks;
  /** Calls `run` in the next frame. */
  frame(run: () => void): void;
  /** The page is hidden now. */
  hidden(): boolean;
  /** Milliseconds since the epoch. */
  now(): number;
  newId(): string;
  /** The store's switch is this; the settings take it over without telling the other tabs. */
  follow(on: boolean): void;
  /** The start screens of the other tabs; without it they look on their own. */
  readonly channel?: TabChannel | undefined;
}

/** The part of a `BroadcastChannel` the copies use. */
export interface TabChannel {
  onmessage: ((event: never) => void) | null;
  postMessage(message: unknown): void;
}

/** The copies that can be offered; `held`: there are more, which a tab holds. */
export interface FoundCopies {
  readonly rows: readonly CopyRow[];
  readonly held: boolean;
}

/** A copy as a file. */
export interface ExportedCopy {
  readonly name: string;
  readonly text: string;
}

/** A copy to restore, as it is stored. Its lock is held from `take` until `release`, or is the restored plan's. */
export interface HeldCopy {
  readonly copyId: string;
  readonly record: CopyRecord;
  /** The record's name, cleaned; "" when nothing usable is left. */
  readonly name: string;
  /** "error": the browser gives no locks. */
  readonly lock: Held | "error";
  /** `Copies.switches` when its record was read. */
  readonly switches: number;
  release(): void;
  /** Ends once the released copy can be taken again. */
  readonly free: Promise<void>;
}

/** Why a copy can't be restored in this page: its text was refused. */
export type RefusedCopy = "newer" | "damaged";

/** A plan that is now on screen. */
export interface AcceptedPlan {
  readonly kind: "new" | "opened" | "restored" | "example";
  /** What was opened is all of the file, so its fingerprint is the file's. */
  readonly whole: boolean;
  /** The file as opened; undefined when the worker can't tell. Doesn't reject. */
  readonly plan: Promise<SeenPlan | undefined>;
  /** Of a restored plan: its copy, and whether parts of it weren't loaded. */
  readonly restored?: { readonly copy: HeldCopy; readonly parts: boolean };
  /** The plan's name now. */
  readonly name: () => string;
  /** From the plan's own worker. */
  readonly snapshot: () => Promise<Snapshot>;
}

/** The plan on screen and its copy. */
interface Kept {
  copyId: string;
  /** undefined: the copy is another tab's. "error": the browser gives no locks. */
  lock: Promise<Held | undefined | "error">;
  queue: CopyQueue;
  /** The plan's id, once known, and its lock. */
  id: string | undefined;
  planLock: Promise<Held | "error"> | undefined;
  name: () => string;
  readonly snapshot: () => Promise<Snapshot>;
  neverSaved: boolean;
  whole: boolean;
  /** The user changed the plan, and it isn't back at its base; true for a new one. */
  changed: boolean;
  /** It was changed since it is on screen, also back to its base. */
  touched: boolean;
  /** When it was last changed. */
  time: number;
  /** A change couldn't be wanted, so the copy isn't what is on screen. */
  unwanted: boolean;
  /** Its worker died. */
  dead: boolean;
  /** When it died, the copy wasn't what was on screen. */
  behind: boolean;
}

/** A plan that left the screen: its lock is kept until it retired and `matching`, its own opened file's, ended. */
interface Left {
  readonly copyId: string;
  readonly retired: Promise<void>;
  matching: Promise<void>;
  /** Ends when its lock is free. */
  free: Promise<void>;
  /** `free` ended. */
  isFree: boolean;
}

const release = (held: Held | undefined | "error"): void => {
  if (held !== undefined && held !== "error") held.release();
};

export class Recovery {
  readonly #deps: RecoveryDeps;
  #available = $state(false);
  #openFailed = $state(false);
  #switch = $state<SwitchState>("unknown");
  #failed = $state(false);
  #stored = $state(false);
  #pending = $state(false);
  #behind = $state(false);
  readonly #refused = new SvelteMap<string, RefusedCopy>();
  #failureDue = $state(false);
  /** A failed copy was told, and no write has worked since. */
  #failureTold = false;
  #otherTab = $state.raw<object>();
  /** The store was there and is gone. */
  #lost = false;
  #kept: Kept | undefined;
  /** The example on screen, which has no copy until it is saved as a file. */
  #example: AcceptedPlan | undefined;
  /**
   * "Don't save" was chosen for the plan on screen, and nothing happened since that keeps it. "promised": the user was
   * told that its copy stays as it was restored.
   */
  #discard = $state<"no" | "yes" | "promised">("no");
  #busy = false;
  /** A frame is awaited before the text is asked for. */
  #framing = false;
  #frames = 0;
  /** The plan that left the screen last. */
  #left: Left | undefined;
  /** Hears that another tab discarded, restored or freed a copy. */
  onothers: () => void = () => undefined;

  constructor(deps: RecoveryDeps) {
    this.#deps = deps;
    deps.copies.onchange = () => this.#copiesChanged();
    if (deps.channel !== undefined) deps.channel.onmessage = () => this.onothers();
  }

  /** The copies of all plans, for their switch. */
  get copies(): Copies {
    return this.#deps.copies;
  }

  /** Copies can be kept as far as the store goes: it is open and not lost, and the switch was read. */
  get available(): boolean {
    return this.#available;
  }

  /** Copies can't be kept while the page shows: there is no store, or the switch couldn't be read. */
  get openFailed(): boolean {
    return this.#openFailed;
  }

  get switchState(): SwitchState {
    return this.#switch;
  }

  /** The last write of the plan on screen failed. */
  get failed(): boolean {
    return this.#failed;
  }

  /** The browser holds a copy of the plan on screen, for certain. */
  get stored(): boolean {
    return this.#available && this.#stored;
  }

  /** The copy of the plan on screen isn't yet, or can't be, what it is to be. */
  get pending(): boolean {
    return this.#pending;
  }

  /** Once the worker of the plan on screen died: what a reload can restore of the changes. */
  get afterDeath(): "all" | "some" | "none" {
    if (!this.#possible || !this.#stored) return "none";
    return this.#behind ? "some" : "all";
  }

  /** "Don't save" puts the copy of the plan on screen back as it was restored. */
  get putsBack(): boolean {
    const kept = this.#kept;
    return kept !== undefined && !kept.dead && this.#possible && kept.queue.putsBack;
  }

  /** "Don't save" was chosen after the user was told that the copy stays as it was restored. */
  get promised(): boolean {
    return this.#discard === "promised";
  }

  /** The copies refused in this page session by their `copyId`. */
  get refused(): ReadonlyMap<string, RefusedCopy> {
    return this.#refused;
  }

  /** The text of this copy was refused. */
  refuse(copyId: string, reason: RefusedCopy): void {
    this.#refused.set(copyId, reason);
  }

  /** Ends when the lock of the plan that left the screen last is free. Doesn't reject. */
  get settled(): Promise<void> {
    return this.#left?.free ?? Promise.resolve();
  }

  /** The copies that no tab holds, as rows; rejects when they can't be read. */
  async list(): Promise<readonly CopyRow[]> {
    const { copies, locks } = this.#deps;
    await copies.ready;
    return copies.list(await locks.held(), this.#deps.now());
  }

  /** The same for the start screen: none while the copies are off or their storage isn't there. */
  async look(): Promise<FoundCopies> {
    const { copies, locks } = this.#deps;
    await copies.ready;
    if (!copies.available || copies.switchState === "off") return { rows: [], held: false };
    const held = await locks.held();
    const rows = await copies.list(held, this.#deps.now());
    return { rows, held: held !== "error" && [...(await copies.keys())].some((copyId) => held.has(copyId)) };
  }

  /**
   * The copies that can be offered when the file of `opened` opens, whose text is `text`, as `Copies.others` gives them:
   * none of the plan on screen, and none refused in this page session. Doesn't reject.
   */
  async others(opened: SeenPlan, text: string, wanted: () => boolean): Promise<readonly CopyRow[]> {
    const { copies, locks } = this.#deps;
    await copies.ready;
    if (!copies.available || copies.switchState === "off" || !wanted()) return [];
    try {
      const rows = await copies.others(await locks.held(), opened, text, this.#deps.now(), wanted);
      // Their locks tell the same, where there are locks.
      return rows.filter(({ copyId }) => copyId !== this.#kept?.copyId && copyId !== this.#leaving && !this.#refused.has(copyId));
    } catch {
      return [];
    }
  }

  /** The copy of the plan that left the screen last, until it is free. */
  get #leaving(): string | undefined {
    return this.#left?.isFree === false ? this.#left.copyId : undefined;
  }

  /** Deletes the copies whose text is `text`, that of the file which was accepted; not that of the plan it replaced. */
  removeSame(text: string): void {
    const { copies, locks } = this.#deps;
    const leaving = this.#left?.copyId;
    const frees: Promise<void>[] = [];
    void (async () => {
      await copies.ready;
      const removed = await copies.removeSame(text, async (copyId) => {
        if (copyId === leaving) return undefined;
        const lock = await locks.copy(copyId);
        if (typeof lock === "object") frees.push(lock.free);
        return lock;
      });
      await Promise.all(frees);
      if (removed > 0) this.#tell();
    })();
  }

  /** Deletes the copies of `rows` that are as their row shows them and that no tab holds (`Copies.discard`). */
  async discard(rows: readonly CopyRow[]): Promise<Discarded> {
    const { copies, locks } = this.#deps;
    const frees: Promise<void>[] = [];
    let deleted = 0;
    try {
      const result = await copies.discard(rows, async (copyId) => {
        const lock = await locks.copy(copyId);
        if (typeof lock === "object") frees.push(lock.free);
        return lock;
      });
      deleted = result.discarded;
      return result;
    } finally {
      await Promise.all(frees);
      if (frees.length > 0 || deleted > 0) this.#tell();
    }
  }

  /**
   * The copy of `row` as a file, named `unnamed` without a name of its own; else as `take` answers. Ends once the copy is
   * free again. Doesn't reject.
   */
  async exported(row: CopyRow, unnamed: string): Promise<ExportedCopy | "gone" | "unavailable"> {
    const lock = await this.#deps.locks.copy(row.copyId);
    if (lock === undefined) return "gone";
    try {
      const record = await this.#deps.copies.read(row.copyId);
      return isRow(row, record) ? (exportOf(record, unnamed) ?? "unavailable") : "gone";
    } catch {
      return "unavailable";
    } finally {
      await this.#free(lock);
    }
  }

  /** Frees a copy's lock, and then tells the other tabs. */
  async #free(lock: Held | "error"): Promise<void> {
    release(lock);
    if (lock !== "error") await lock.free;
    this.#tell();
  }

  /**
   * Takes the copy of `row` to restore it: its lock, and then its record. "gone": another tab holds it, or the record
   * isn't that of the row any more. "unavailable": it can't be read. Neither leaves a lock. Doesn't reject.
   */
  async take(row: CopyRow): Promise<HeldCopy | "gone" | "unavailable"> {
    const { copies, locks } = this.#deps;
    const { copyId } = row;
    const lock = await locks.copy(copyId);
    if (lock === undefined) return "gone";
    const { switches } = copies;
    try {
      const stored = await copies.read(copyId);
      const record = readCopy(stored);
      if (typeof record === "object" && isRow(row, stored)) {
        let freeing: Promise<void> | undefined;
        const end = (): void => void (freeing ??= this.#free(lock));
        return { copyId, record, name: rowOf(copyId, stored, this.#deps.now()).name, lock, switches, release: end, free: lock === "error" ? Promise.resolve() : lock.free };
      }
      await this.#free(lock);
      return "gone";
    } catch {
      await this.#free(lock);
      return "unavailable";
    }
  }

  /** The user is to be told that a copy of the plan on screen failed. */
  get failureDue(): boolean {
    return this.#failureDue;
  }

  /** The user was told, so it isn't due again before a write worked. */
  failureTold(): void {
    this.#failureDue = false;
    this.#failureTold = true;
  }

  /** The browser keeps a copy of what is unsaved, as far as is known. */
  get keepsCopies(): boolean {
    return this.#possible && !this.#failed;
  }

  /** Another tab showed the opened plan when it was opened; another object for each plan. */
  get otherTab(): object | undefined {
    return this.#otherTab;
  }

  /** The other tabs' start screens look again. */
  #tell(): void {
    told(() => this.#deps.channel?.postMessage("copies"));
  }

  /** A copy can be written, as far as is known. */
  get #possible(): boolean {
    return this.#available && this.#switch === "on";
  }

  /** The user closed the note on it. */
  closeOtherTab(): void {
    this.#otherTab = undefined;
  }

  /** The plan is now on screen. The one before left it (`leave`). */
  accepted(plan: AcceptedPlan): void {
    told(() => {
      if (plan.kind === "example") {
        this.#example = plan;
        return;
      }
      const kept = this.#keep(plan);
      if (plan.kind === "restored") this.#tell();
      // A restored plan's copy is there, unless an off deleted it meanwhile.
      if (plan.restored !== undefined && plan.restored.copy.switches !== this.copies.switches) {
        kept.queue.unsure();
        if (this.#possible) this.#due(kept);
      }
      if (plan.kind === "new") this.#ask(kept);
      if (plan.kind === "opened") {
        const matching = this.#removeMatching(plan, this.#left);
        if (this.#left !== undefined) this.#left.matching = matching;
      }
      void this.#seen(kept, plan);
    });
  }

  /** The plan changed and now differs from its base, or not. */
  changed(changed: boolean): void {
    told(() => {
      this.#discard = "no";
      const kept = this.#kept;
      if (kept === undefined) return;
      kept.changed = changed;
      kept.touched = true;
      if (!changed) this.#failureDue = false;
      kept.time = this.#deps.now();
      this.#ask(kept);
    });
  }

  /** A save is committed, as a download or through a handle; the plan may have changed since. */
  saved(written: Written, { downloaded, changed }: { readonly downloaded: boolean; readonly changed: boolean }): void {
    told(() => {
      this.#discard = "no";
      if (this.#example !== undefined) this.#keep(this.#example);
      const kept = this.#kept;
      if (kept === undefined) return;
      const base: PlanIdentity = { id: written.fileId, revision: written.revision, fingerprint: written.fingerprint };
      this.#failed = false;
      kept.neverSaved = false;
      kept.whole = true;
      kept.changed = changed;
      if (changed) kept.touched = true;
      this.#failureDue = false;
      kept.unwanted = false;
      if (downloaded) kept.queue.downloaded(written.text, base);
      else kept.queue.saved(base);
      if (changed) this.#ask(kept);
      if (kept.id === base.id) return;
      this.#otherTab = undefined;
      void this.#lockPlan(kept, base.id);
    });
  }

  /**
   * "Don't save" for the plan on screen: its changes go when it leaves the screen, unless something keeps it.
   * `promised`: the user was told that its copy stays as it was restored (`putsBack`).
   */
  dontSave(promised = false): void {
    this.#discard = promised ? "promised" : "yes";
  }

  /** The plan stays, or is worked on: an earlier "Don't save" counts no more. */
  keep(): void {
    this.#discard = "no";
  }

  /**
   * The plan leaves the screen; with `inFlight`, a change of it waits for its worker. Returns a promise when a change
   * still has to be written: the plan's worker has to stay until it ends.
   */
  leave(inFlight: boolean): Promise<void> | undefined {
    return told(() => {
      const kept = this.#kept;
      const discard = this.#discard;
      this.#kept = undefined;
      this.#example = undefined;
      this.#discard = "no";
      this.#otherTab = undefined;
      this.#failed = false;
      this.#failureDue = false;
      this.#stored = false;
      this.#pending = false;
      this.#framing = false;
      this.#frames += 1;
      this.#left = undefined;
      if (kept === undefined) return undefined;
      const { queue } = kept;
      // While the worker is dead, the copy is all there is.
      const possible = this.#possible;
      // What was promised and isn't possible any more: then everything stays.
      const broken = discard === "promised" && !(possible && queue.putsBack);
      if (discard !== "no" && !kept.dead && !broken) queue.discard(possible);
      else if (inFlight && this.#wantable()) {
        kept.time = this.#deps.now();
        queue.want("content");
      }
      const waits = queue.needsPlan && !kept.dead;
      const retired = queue.retire();
      const left: Left = { copyId: kept.copyId, retired, matching: Promise.resolve(), free: Promise.resolve(), isFree: false };
      this.#left = left;
      // In the next task step, after `accepted` may have set `matching`.
      left.free = retired.then(() => left.matching).then(async () => {
        const lock = await kept.lock;
        if (lock !== undefined) await this.#free(lock);
        left.isFree = true;
      });
      void kept.planLock?.then(release);
      const name = told(kept.name) ?? "";
      kept.name = () => name;
      return waits ? retired : undefined;
    });
  }

  /** The worker of the plan on screen died, with `inFlight` before it answered a change: nothing deletes its copy any more. */
  died(inFlight = false): void {
    this.#failureDue = false;
    const kept = this.#kept;
    if (kept === undefined) return;
    kept.dead = true;
    kept.behind = inFlight || this.#pending;
    this.#applyState(kept);
  }

  /** A gesture or a change goes on: the text waits. */
  hold(on: boolean): void {
    this.#busy = on;
    this.#applyHold();
  }

  /** The page was hidden: what waits is written at once. */
  hidden(): void {
    this.#kept?.queue.flush();
  }

  /** The page shows; `fromCache`: again, and it may have lost its locks meanwhile. */
  shown(fromCache: boolean): void {
    const kept = this.#kept;
    if (!fromCache || kept === undefined) return;
    void this.#relock(kept);
  }

  /** Starts the copy of the plan. */
  #keep(plan: AcceptedPlan): Kept {
    this.#example = undefined;
    const isNew = plan.kind === "new";
    const { copy, parts = false } = plan.restored ?? {};
    const record = copy?.record;
    // Without its lock another tab can have the copy too, and without some parts the plan is another one.
    const own = copy === undefined || copy.lock === "error" || parts;
    const copyId = own ? this.#deps.newId() : copy.copyId;
    const lock = own ? this.#deps.locks.copy(copyId) : Promise.resolve(copy.lock);
    if (own) copy?.release();
    const kept: Omit<Kept, "queue"> & { queue?: CopyQueue } = {
      copyId,
      lock,
      id: undefined,
      planLock: undefined,
      // Not through `plan`, which would keep a restored record with its text.
      name: plan.name,
      snapshot: plan.snapshot,
      neverSaved: isNew || record?.neverSaved === true,
      whole: plan.whole,
      changed: isNew || (record !== undefined && !own && !isDownload(record)),
      touched: false,
      time: record?.time ?? this.#deps.now(),
      unwanted: false,
      dead: false,
      behind: false,
    };
    const queue = new CopyQueue(this.#queueDeps(kept as Kept, copyId), parts ? undefined : record, own);
    const made: Kept = Object.assign(kept, { queue });
    this.#kept = made;
    this.#applyState(made);
    this.#applyHold();
    return made;
  }

  /** The queue's way to the copy `copyId`. */
  #queueDeps(kept: Kept, copyId: string): CopyQueueDeps {
    const { copies } = this.#deps;
    let anothers = false;
    /** Ends when the lock is there; a copy that is another tab's isn't touched. */
    const locked = async (): Promise<void> => {
      anothers = kept.copyId !== copyId || (await kept.lock) === undefined || kept.copyId !== copyId;
      if (anothers) throw new Error("The copy is another tab's.");
    };
    /** There never was a store, so there is no copy either. */
    const none = (): boolean => !copies.available && !this.#lost;
    return {
      snapshot: async () => {
        try {
          return await kept.snapshot();
        } catch (error) {
          if (error instanceof EngineError) console.error(error);
          throw error;
        }
      },
      write: async (content) => {
        if (none()) return "off";
        const copy = this.#record(kept, content);
        await locked();
        return copies.write(copyId, copy);
      },
      putBack: async (copy) => {
        if (none()) return "off";
        await locked();
        return copies.write(copyId, copy);
      },
      remove: async () => {
        if (none()) return;
        await locked();
        if (kept.dead) throw new Error("Nothing deletes the copy of a plan whose worker died.");
        await copies.remove(copyId);
      },
      removeOff: async () => {
        if (none()) return "removed";
        await locked();
        if (kept.dead) throw new Error("Nothing deletes the copy of a plan whose worker died.");
        return copies.removeOff(copyId);
      },
      onwritten: () => {
        this.#failureTold = false;
        if (kept !== this.#kept) return;
        this.#failed = false;
        this.#failureDue = false;
      },
      onfailed: (what) => {
        // This plan's copy is another one by now, whose queue tells.
        if (anothers || kept !== this.#kept) return;
        this.#failed = true;
        // A new plan that nobody changed asks to be saved anyway, and a download was saved right now.
        const tells = what === "content" && kept.touched && kept.changed && !kept.dead;
        if (tells && !this.#failureTold) this.#failureDue = true;
      },
      onoff: () => {
        if (kept !== this.#kept) return;
        this.#failed = false;
        this.#failureDue = false;
      },
      onstate: () => this.#applyState(kept),
    };
  }

  #record(kept: Kept, { text, base, downloaded, changed }: CopyContent): CopyRecord {
    const { fingerprint } = base;
    const { neverSaved, time } = kept;
    const copy = { id: base.id, text, revision: base.revision, neverSaved, downloaded, changed, name: kept.name(), time };
    return kept.whole && fingerprint !== undefined ? { ...copy, fingerprint } : copy;
  }

  /** The copy is to follow what is on screen: a frame later, or at once while the page is hidden. */
  #ask(kept: Kept): void {
    const wantable = this.#wantable();
    kept.unwanted = !wantable && (kept.changed || kept.queue.stored);
    this.#applyState(kept);
    if (!wantable) return;
    const turn = ++this.#frames;
    this.#framing = !this.#deps.hidden();
    this.#applyHold();
    kept.queue.want("content");
    if (!this.#framing) {
      kept.queue.flush();
      return;
    }
    this.#deps.frame(() => {
      if (turn !== this.#frames) return;
      this.#framing = false;
      this.#applyHold();
    });
  }

  /**
   * Whether a copy may come of it. While the switch is off too: the write reads it again, so a tab that wasn't told
   * finds it on. Once the store is lost, one write has to fail, and to be told.
   */
  #wantable(): boolean {
    return this.#available ? this.#switch !== "newer" : this.#lost && !(this.#failed && (this.#failureDue || this.#failureTold));
  }

  #applyHold(): void {
    this.#kept?.queue.hold(this.#busy || this.#framing);
  }

  #applyState(kept: Kept): void {
    if (kept !== this.#kept) return;
    this.#stored = kept.queue.stored;
    this.#pending = kept.queue.pending || kept.unwanted;
    this.#behind = kept.behind;
  }

  #copiesChanged(): void {
    const { copies } = this.#deps;
    if (this.#available && !copies.available) this.#lost = true;
    this.#available = copies.available;
    this.#openFailed = copies.openFailed;
    this.#switch = copies.switchState;
    const on = this.#switch === "on";
    const off = this.#switch === "off";
    if (off) this.#failed = this.#failureDue = false;
    if (this.#available && (on || off)) this.#deps.follow(on);
    const kept = this.#kept;
    if (kept === undefined) return;
    if (this.#lost) {
      if (kept.changed) this.#ask(kept);
    } else if (on) this.#due(kept);
    else if (off) {
      kept.unwanted = false;
      kept.queue.want("off");
    }
  }

  /** The copies are possible from now on: writes the one that is due. */
  #due(kept: Kept): void {
    if (kept.changed) this.#ask(kept);
    else if (kept.queue.hasDownload) kept.queue.want("downloaded");
  }

  /** Takes the plan's lock once its id is known, unless a save gave it another one, and looks for other tabs. */
  async #seen(kept: Kept, plan: AcceptedPlan): Promise<void> {
    const seen = await plan.plan.catch(() => undefined);
    if (seen === undefined || kept !== this.#kept || kept.id !== undefined) return;
    await this.#lockPlan(kept, seen.id);
    if (plan.kind !== "opened" && plan.kind !== "restored") return;
    const other = await this.#deps.locks.otherTabs(seen.id);
    if (other && kept === this.#kept && kept.id === seen.id) this.#otherTab = {};
  }

  /** The plan's lock moves to `id`. */
  async #lockPlan(kept: Kept, id: string): Promise<void> {
    const before = kept.planLock;
    kept.id = id;
    kept.planLock = this.#deps.locks.plan(id);
    void before?.then(release);
    await kept.planLock;
  }

  /**
   * Deletes the unchanged copies of downloads that the opened file shows to have ended in a file, and with them that of
   * the plan that left the screen for it, whose lock this tab still holds, once that plan retired.
   */
  async #removeMatching(plan: AcceptedPlan, left: Left | undefined): Promise<void> {
    const { copies, locks } = this.#deps;
    const seen = await plan.plan.catch(() => undefined);
    if (seen?.fingerprint === undefined) return;
    await copies.ready;
    await copies.removeMatching(seen, (copyId) => (copyId === left?.copyId ? Promise.resolve(undefined) : locks.copy(copyId)));
    if (left === undefined) return;
    await left.retired;
    await copies.removeOwnMatch(left.copyId, seen);
  }

  /** Takes the locks again that the page lost in the cache. A copy that is another tab's by now stays its. */
  async #relock(kept: Kept): Promise<void> {
    const { locks } = this.#deps;
    const { copyId, lock: before } = kept;
    kept.queue.unsure();
    if (kept.id !== undefined) void this.#lockPlan(kept, kept.id);
    const again = async (): Promise<Held | undefined | "error"> => {
      const held = await before;
      const holder = await locks.holder(copyId);
      if (holder === "another tab") return undefined;
      return holder === "none" ? locks.copy(copyId) : held;
    };
    const lock = again();
    kept.lock = lock;
    if ((await lock) !== undefined || kept !== this.#kept || kept.copyId !== copyId) return;
    const next = this.#deps.newId();
    kept.copyId = next;
    kept.lock = locks.copy(next);
    kept.queue = kept.queue.successor(this.#queueDeps(kept, next));
    this.#applyState(kept);
    this.#applyHold();
    if (this.#possible) this.#due(kept);
  }
}
