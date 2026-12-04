// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The recovery copies and their switch in the browser's storage. A write and the turning off each read the switch in
// their own transaction over both object stores, so no copy of another tab outlives the turning off.
import { LIMITS, utf8Length } from "../../engine/file/limits.ts";
import type { SeenPlan } from "../files/revisions.ts";
import { isNewer, unwrap, wrap } from "../storage/records.ts";
import type { Store, StoreTransaction, Unavailable } from "../storage/store.ts";
import { told } from "./listener.ts";
import { isRow, rowOf, sortRows, type CopyRow } from "./list.ts";
import type { Held } from "./locks.ts";
import { holdsOther, matches, readCopy, type CopyRecord } from "./record.ts";

/** The key of the switch in the object store `settings`: its field there. */
const SWITCH = "recovery";

/** The most copies that are listed at once. */
const MAX_ROWS = 100;

/** Takes the lock of a copy; undefined when another tab holds it, "error" when the browser gives no locks. */
export type TryLock = (copyId: string) => Promise<Pick<Held, "release"> | undefined | "error">;

/** What a discard did: `kept` are held or changed, `failed` couldn't be deleted; one that was gone is in neither. */
export interface Discarded {
  readonly discarded: number;
  readonly kept: number;
  readonly failed: number;
}

/** "newer": a newer app wrote the switch, so it can't be read and no copy is written. "unknown": it wasn't read. */
export type SwitchState = "on" | "off" | "newer" | "unknown";

/** Copies that weren't shown, `more`, kept the switch on; `keys` are all there are. */
export interface MoreCopies {
  readonly more: ReadonlySet<string>;
  readonly keys: ReadonlySet<string>;
}

/** On is the default, also for an invalid record, as for every setting. */
function readSwitch(record: unknown): "on" | "off" | "newer" {
  if (isNewer(record)) return "newer";
  return unwrap(record) === false ? "off" : "on";
}

const isMatch = (record: unknown, opened: SeenPlan): boolean => {
  const copy = readCopy(record);
  return typeof copy === "object" && matches(copy, opened);
};

/** What fails rejects, but `ready`, `removeMatching`, `removeOwnMatch` and `removeSame`. Before `available`, everything else rejects. */
export class Copies {
  #store: Store | undefined;
  #available = false;
  #openFailed = false;
  #switch: SwitchState = "unknown";
  /** The switch changed before it was read. */
  #changed: boolean | undefined;
  /** Counts the calls of `switched`: what a transaction found that began before one is older. */
  #switches = 0;
  /** Ends once `available` and `switchState` are known. */
  readonly ready: Promise<void>;
  /** Called after `available`, `openFailed` or `switchState` changed. */
  onchange: () => void;

  constructor(store: Promise<Store | { readonly unavailable: Unavailable }>, onchange: () => void = () => undefined) {
    this.onchange = onchange;
    this.ready = this.#open(store);
  }

  /** The store is there and not lost, and the switch was read, whatever it is. A failed write changes nothing here. */
  get available(): boolean {
    return this.#available;
  }

  /** There is no store, or the switch couldn't be read: there are no copies while the page shows. */
  get openFailed(): boolean {
    return this.#openFailed;
  }

  /**
   * The switch as this tab knows it: as last changed, or as a later transaction found it. What a write finds is never
   * told to the other tabs; only the tab that changes the switch tells them.
   */
  get switchState(): SwitchState {
    return this.#switch;
  }

  /** Moves with each call of `switched`: a copy read before it moved may have been deleted by an off. */
  get switches(): number {
    return this.#switches;
  }

  /** The switch was changed in the settings or in another tab. One of a newer app stays as it is. */
  switched(on: boolean): void {
    this.#switches++;
    if (this.#switch === "unknown") this.#changed = on;
    else if (this.#switch !== "newer") this.#found(on ? "on" : "off", this.#switches);
  }

  /** Puts the copy, if it isn't larger than a plan file may be, which rejects; unless the switch is off or a newer app's ("refused"), which leaves the copy before. */
  async write(copyId: string, copy: CopyRecord): Promise<"written" | "off" | "refused"> {
    const record = wrap(copy);
    const isTooLarge = utf8Length(copy.text) > LIMITS.fileBytes;
    const switches = this.#switches;
    let state = "off" as SwitchState;
    await this.#needed().run(["settings", "recovery"], (transaction) => {
      transaction.get("settings", SWITCH, (stored) => {
        state = readSwitch(stored);
        if (state !== "on") return;
        // It could never be read.
        if (isTooLarge) transaction.abort();
        else transaction.put("recovery", copyId, record);
      });
    }).catch((error: unknown) => {
      if (isTooLarge && state === "on") this.#found(state, switches);
      throw error;
    });
    this.#found(state, switches);
    if (state === "on") return "written";
    return state === "off" ? "off" : "refused";
  }

  async remove(copyId: string): Promise<void> {
    await this.#needed().run(["recovery"], (transaction) => transaction.delete("recovery", copyId));
  }

  /**
   * Deletes the copy because the switch is off. "on": it is on by now, so the copy stays. A message of another tab can
   * be older than what this tab stored.
   */
  async removeOff(copyId: string): Promise<"removed" | "on"> {
    const switches = this.#switches;
    let state = "off" as SwitchState;
    await this.#needed().run(["settings", "recovery"], (transaction) => {
      transaction.get("settings", SWITCH, (stored) => {
        state = readSwitch(stored);
        if (state !== "on") transaction.delete("recovery", copyId);
      });
    });
    this.#found(state, switches);
    return state === "on" ? "on" : "removed";
  }

  /** The copies there are, also those of a newer app and damaged ones. */
  async keys(): Promise<ReadonlySet<string>> {
    return new Set(await this.#needed().keys("recovery"));
  }

  async count(): Promise<number> {
    return (await this.keys()).size;
  }

  /** Turns the copies on. "newer": a newer app wrote the switch, which stays. */
  on(): Promise<"on" | "newer"> {
    return this.onWith({});
  }

  /** `on` together with the settings `values`, a value by its field: all of it or nothing, but a newer app's. */
  async onWith(values: object): Promise<"on" | "newer"> {
    const fields = new Map<string, unknown>(Object.entries(values)).set(SWITCH, true);
    const switches = this.#switches;
    let state = "on" as "on" | "newer";
    await this.#needed().run(["settings"], (transaction) => {
      for (const [name, value] of fields) {
        putSetting(transaction, name, value, () => {
          if (name === SWITCH) state = "newer";
        });
      }
    });
    this.#found(state, switches);
    return state;
  }

  /**
   * Turns the copies off and deletes all, if there is none but those `shown` to the user. "newer": they are deleted,
   * but a newer app wrote the switch, which stays.
   */
  off(shown: ReadonlySet<string>): Promise<"off" | "newer" | MoreCopies> {
    return this.offWith(shown, {});
  }

  /** `off` together with the settings `values`, a value by its field: all of it or nothing. */
  async offWith(shown: ReadonlySet<string>, values: object): Promise<"off" | "newer" | MoreCopies> {
    const fields = new Map<string, unknown>(Object.entries(values)).set(SWITCH, false);
    const switches = this.#switches;
    let more: MoreCopies | undefined;
    let state = "off" as "off" | "newer";
    try {
      await this.#needed().run(["settings", "recovery"], (transaction) => {
        transaction.keys("recovery", (keys) => {
          const unseen = keys.filter((key) => !shown.has(key));
          if (unseen.length > 0) {
            more = { more: new Set(unseen), keys: new Set(keys) };
            transaction.abort();
            return;
          }
          transaction.clear("recovery");
          for (const [name, value] of fields) {
            putSetting(transaction, name, value, () => {
              if (name === SWITCH) state = "newer";
            });
          }
        });
      });
    } catch (error) {
      if (more !== undefined) return more;
      throw error;
    }
    this.#found(state, switches);
    return state;
  }

  /**
   * Deletes the unchanged copies of downloads that the opened file shows to have ended in a file. One whose lock
   * `tryLock` doesn't get is left alone: another tab may show its plan.
   */
  async removeMatching(opened: SeenPlan, tryLock: TryLock): Promise<void> {
    let keys: ReadonlySet<string>;
    try {
      keys = await this.keys();
    } catch {
      return;
    }
    // One text at a time: there may be many of 10 MB.
    for (const copyId of keys) {
      try {
        await this.#removeMatch(copyId, opened, tryLock);
      } catch {
        // A copy that is left matches the next time too.
      }
    }
  }

  /** The same for one copy whose lock this tab holds. */
  async removeOwnMatch(copyId: string, opened: SeenPlan): Promise<void> {
    try {
      await this.#removeMatch(copyId, opened, () => Promise.resolve({ release: () => undefined }));
    } catch {
      // It matches the next time too.
    }
  }

  async #removeMatch(copyId: string, opened: SeenPlan, tryLock: TryLock): Promise<void> {
    const store = this.#needed();
    if (!isMatch(await store.get("recovery", copyId), opened)) return;
    const held = await tryLock(copyId);
    if (held === undefined || held === "error") return;
    try {
      await store.run(["recovery"], (transaction) => {
        // It can have changed before the lock was free.
        transaction.get("recovery", copyId, (record) => {
          if (isMatch(record, opened)) transaction.delete("recovery", copyId);
        });
      });
    } finally {
      held.release();
    }
  }

  /**
   * The copies but the `held` ones ("error": the browser doesn't say which), as rows at the time `now`: unchanged
   * downloads last, and else the newest first. The first 100; the others come once there are fewer. A copy that can't be
   * read is left out; a store lost midway rejects.
   */
  async list(held: ReadonlySet<string> | "error", now: number): Promise<readonly CopyRow[]> {
    const rows: CopyRow[] = [];
    // One record at a time: there may be many texts of 10 MB.
    for (const copyId of await this.keys()) {
      if (held !== "error" && held.has(copyId)) continue;
      try {
        const record = await this.read(copyId);
        if (record !== undefined) rows.push(rowOf(copyId, record, now));
      } catch (error) {
        if (this.#store === undefined) throw error;
        // Nothing can be told of it.
      }
    }
    const sorted = sortRows(rows);
    return [...sorted.filter(({ kind }) => kind !== "downloaded"), ...sorted.filter(({ kind }) => kind === "downloaded")].slice(0, MAX_ROWS);
  }

  /**
   * The copies but the `held` ones that hold something else of the opened plan than its file (`holdsOther`), as rows:
   * those with changes first, then the newest. It stops once it isn't `wanted` any more.
   */
  async others(held: ReadonlySet<string> | "error", opened: SeenPlan, text: string, now: number, wanted: () => boolean): Promise<readonly CopyRow[]> {
    const rows: CopyRow[] = [];
    for (const copyId of await this.keys()) {
      if (!wanted()) break;
      if (held !== "error" && held.has(copyId)) continue;
      try {
        const record = await this.read(copyId);
        const copy = readCopy(record);
        if (typeof copy === "object" && wanted() && holdsOther(copy, opened, text)) rows.push(rowOf(copyId, record, now));
      } catch {
        // Nothing can be told of it.
      }
    }
    const sorted = sortRows(rows);
    return [...sorted.filter(({ kind }) => kind === "unsaved"), ...sorted.filter(({ kind }) => kind !== "unsaved")];
  }

  /** The copy's record as it is stored; undefined when there is none. */
  async read(copyId: string): Promise<unknown> {
    return this.#needed().get("recovery", copyId);
  }

  /**
   * Deletes the copies of `rows` whose record is still that of the row (`isRow`) and whose lock `tryLock` gets; without
   * locks the record alone decides. Rejects when something failed and nothing was deleted.
   */
  async discard(rows: readonly CopyRow[], tryLock: TryLock): Promise<Discarded> {
    let discarded = 0;
    let kept = 0;
    let failed = 0;
    let failure: { readonly error: unknown } | undefined;
    for (const row of rows) {
      try {
        const result = await this.#removeIf(row.copyId, (record) => isRow(row, record), tryLock);
        if (result === "removed") discarded += 1;
        else if (result === "kept") kept += 1;
      } catch (error) {
        failed += 1;
        failure ??= { error };
      }
    }
    if (failure !== undefined && discarded === 0) throw failure.error;
    return { discarded, kept, failed };
  }

  /** Deletes the copies whose text is `text`, under the conditions of `discard`; how many. */
  async removeSame(text: string, tryLock: TryLock): Promise<number> {
    let keys: ReadonlySet<string>;
    let removed = 0;
    try {
      keys = await this.keys();
    } catch {
      return removed;
    }
    for (const copyId of keys) {
      try {
        const record = await this.read(copyId);
        const copy = readCopy(record);
        if (typeof copy !== "object" || copy.text !== text) continue;
        const row = rowOf(copyId, record, copy.time);
        if ((await this.#removeIf(copyId, (now) => isRow(row, now), tryLock)) === "removed") removed += 1;
      } catch {
        // It is the same the next time too.
      }
    }
    return removed;
  }

  /** Deletes the copy if its lock isn't another tab's and, in the deleting transaction, its record fits. */
  async #removeIf(copyId: string, fits: (record: unknown) => boolean, tryLock: TryLock): Promise<"removed" | "kept" | "gone"> {
    const held = await tryLock(copyId);
    if (held === undefined) return "kept";
    let result = "kept" as "removed" | "kept" | "gone";
    try {
      await this.#needed().run(["recovery"], (transaction) => {
        transaction.get("recovery", copyId, (record) => {
          if (record === undefined) result = "gone";
          else if (fits(record)) {
            transaction.delete("recovery", copyId);
            result = "removed";
          }
        });
      });
    } finally {
      if (held !== "error") held.release();
    }
    return result;
  }

  async #open(opening: Promise<Store | { readonly unavailable: Unavailable }>): Promise<void> {
    try {
      const store = await opening;
      if ("unavailable" in store) throw new Error("There is no store.");
      let lost = false;
      store.onlost(() => {
        lost = true;
        this.#store = undefined;
        if (!this.#available) return;
        this.#available = false;
        told(this.onchange);
      });
      const state = readSwitch(await store.get("settings", SWITCH));
      if (lost) throw new Error("The store is lost.");
      this.#store = store;
      this.#available = true;
      this.#switch = state === "newer" || this.#changed === undefined ? state : this.#changed ? "on" : "off";
      told(this.onchange);
    } catch {
      this.#openFailed = true;
      told(this.onchange);
    }
  }

  #needed(): Store {
    if (this.#store === undefined) throw new Error("There are no recovery copies.");
    return this.#store;
  }

  /** A transaction that began at `switches` found `state`. */
  #found(state: SwitchState, switches: number): void {
    if (switches !== this.#switches || state === this.#switch) return;
    this.#switch = state;
    told(this.onchange);
  }
}

/** Puts a setting, unless a newer app wrote the one there is; `undefined` is the absence of a choice. */
function putSetting(transaction: StoreTransaction, name: string, value: unknown, newer: () => void): void {
  transaction.get("settings", name, (old) => {
    if (isNewer(old)) newer();
    else if (value === undefined) transaction.delete("settings", name);
    else transaction.put("settings", name, wrap(value));
  });
}
