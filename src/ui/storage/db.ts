// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The store in the browser's IndexedDB (docs/dev/en/reference/architecture.md, "Browser storage").
import { updateRecords, type Store, type StoreName, type StoreTransaction, type Unavailable } from "./store.ts";

const NAME = "urlaubsplaner";
const VERSION = 1;
const STORES: readonly StoreName[] = ["settings", "recovery", "revisions"];

/** The app's keys are strings; a key of another kind isn't one of them. */
const isString = (key: IDBValidKey): key is string => typeof key === "string";

class IdbStore implements Store {
  readonly #db: IDBDatabase;
  readonly #listeners: ((reason: Unavailable) => void)[] = [];
  #lost: Unavailable | undefined;

  constructor(db: IDBDatabase) {
    this.#db = db;
    // Another tab upgrades or deletes the database: it waits until this connection closes.
    db.onversionchange = (event) => {
      db.close();
      this.#lose(event.newVersion === null ? "missing" : "newer");
    };
    // The browser closed it, as when the user clears the site's data.
    db.onclose = () => this.#lose("missing");
  }

  get(name: StoreName, key: string): Promise<unknown> {
    // A throw of IndexedDB, as of a closed connection, rejects the promise.
    return new Promise((resolve, reject) => {
      const transaction = this.#db.transaction(name, "readonly");
      const request: IDBRequest<unknown> = transaction.objectStore(name).get(key);
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? new Error("The read was aborted."));
    });
  }

  keys(name: StoreName): Promise<readonly string[]> {
    return new Promise((resolve, reject) => {
      const transaction = this.#db.transaction(name, "readonly");
      const request = transaction.objectStore(name).getAllKeys();
      transaction.oncomplete = () => resolve(request.result.filter(isString));
      transaction.onabort = () => reject(transaction.error ?? new Error("The read was aborted."));
    });
  }

  run(names: readonly StoreName[], work: (transaction: StoreTransaction) => void): Promise<void> {
    return new Promise((resolve, reject) => {
      const transaction = this.#db.transaction([...names], "readwrite");
      let thrown: Error | undefined;
      /** Caught here: a throw in a handler would reach the page as an uncaught error. */
      const guard = (step: () => void): void => {
        try {
          step();
        } catch (error) {
          thrown = error instanceof Error ? error : new Error(String(error));
          try {
            transaction.abort();
          } catch {
            // It is aborted already.
          }
        }
      };
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(thrown ?? transaction.error ?? new Error("The write was aborted."));
      guard(() =>
        work({
          get: (name, key, then) => {
            const request: IDBRequest<unknown> = transaction.objectStore(name).get(key);
            request.onsuccess = () => guard(() => then(request.result));
          },
          keys: (name, then) => {
            const request = transaction.objectStore(name).getAllKeys();
            request.onsuccess = () => guard(() => then(request.result.filter(isString)));
          },
          put: (name, key, record) => void transaction.objectStore(name).put(record, key),
          delete: (name, key) => void transaction.objectStore(name).delete(key),
          clear: (name) => void transaction.objectStore(name).clear(),
          abort: () => transaction.abort(),
        }),
      );
    });
  }

  update(name: StoreName, changes: ReadonlyMap<string, (old: unknown) => unknown>): Promise<void> {
    return updateRecords(this, name, changes);
  }

  close(): void {
    this.#db.close();
  }

  onlost(listener: (reason: Unavailable) => void): void {
    if (this.#lost !== undefined) listener(this.#lost);
    else this.#listeners.push(listener);
  }

  #lose(reason: Unavailable): void {
    if (this.#lost !== undefined) return;
    this.#lost = reason;
    for (const listener of this.#listeners) listener(reason);
  }
}

/**
 * Opens the database, which a first start creates. "newer" is a database of a newer version of the app, "missing"
 * any other reason why there is none. An open that the browser never answers never ends.
 */
export function openStore(): Promise<Store | { readonly unavailable: Unavailable }> {
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(NAME, VERSION);
    } catch {
      resolve({ unavailable: "missing" });
      return;
    }
    let refused = false;
    const refuse = (unavailable: Unavailable): void => {
      refused = true;
      resolve({ unavailable });
    };
    request.onupgradeneeded = () => {
      for (const name of STORES) request.result.createObjectStore(name);
    };
    request.onblocked = () => refuse("missing");
    request.onerror = () => refuse(request.error?.name === "VersionError" ? "newer" : "missing");
    request.onsuccess = () => {
      // A blocked open can still succeed once the tab that blocked it closes.
      if (refused) request.result.close();
      else resolve(new IdbStore(request.result));
    };
  });
}
