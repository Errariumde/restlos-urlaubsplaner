// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// What the app needs of the browser's storage.
import { isNewer } from "./records.ts";

export type StoreName = "settings" | "recovery" | "revisions";

/** Why there is no storage: "newer" is a newer version of the app, "missing" anything else. */
export type Unavailable = "missing" | "newer";

/**
 * The requests of one transaction. They run in the order they were made, and each `then` gets its answer. Requests may
 * be made only during the work and during a `then`, not after an `await`. `put`, `delete` and `clear` act on newer
 * records too.
 */
export interface StoreTransaction {
  get(name: StoreName, key: string, then: (record: unknown) => void): void;
  keys(name: StoreName, then: (keys: readonly string[]) => void): void;
  put(name: StoreName, key: string, record: unknown): void;
  delete(name: StoreName, key: string): void;
  clear(name: StoreName): void;
  /** Ends the transaction, which keeps nothing. */
  abort(): void;
}

export interface Store {
  /** The record under `key` as it is stored, in its envelope (records.ts); undefined when there is none. */
  get(name: StoreName, key: string): Promise<unknown>;
  /** The keys of the records in the store that are strings, as the app's are. */
  keys(name: StoreName): Promise<readonly string[]>;
  /**
   * Runs `work` in one `readwrite` transaction over the stores `names`. `work` is called at once, before `run` returns;
   * its requests wait for the transaction. Ends when the transaction completed. Rejects when it aborted, or when `work`
   * or a `then` threw, and then nothing of it is kept.
   */
  run(names: readonly StoreName[], work: (transaction: StoreTransaction) => void): Promise<void>;
  /**
   * Reads the records under the keys of `changes` and writes what each key's function makes of its record, all in one
   * transaction, which writes none when one fails; `undefined` from the function deletes the record. A newer record
   * stays as it is, and the others are written.
   */
  update(name: StoreName, changes: ReadonlyMap<string, (old: unknown) => unknown>): Promise<void>;
  /** For whoever opened the store: its users share it, and one that stops using it leaves it open. */
  close(): void;
  /**
   * Calls `listener` when the store closes by itself, such as for another tab's upgrade; at once when it already has.
   * Each user of the store has its own listener.
   */
  onlost(listener: (reason: Unavailable) => void): void;
}

/** The `update` of a store, on its `run`. */
export function updateRecords(store: Pick<Store, "run">, name: StoreName, changes: ReadonlyMap<string, (old: unknown) => unknown>): Promise<void> {
  return store.run([name], (transaction) => {
    for (const [key, change] of changes) {
      transaction.get(name, key, (old) => {
        if (isNewer(old)) return;
        const next = change(old);
        if (next === undefined) transaction.delete(name, key);
        else transaction.put(name, key, next);
      });
    }
  });
}
