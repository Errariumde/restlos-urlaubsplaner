// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The store of the tests: the contract of `Store` (src/ui/storage/store.ts) on maps.
import { updateRecords, type Store, type StoreName, type StoreTransaction, type Unavailable } from "../../../src/ui/storage/store.ts";

/** The tests in Node are type-checked without the DOM types. */
const { structuredClone } = globalThis as unknown as { readonly structuredClone: <T>(value: T) => T };

type Records = Record<StoreName, Map<string, unknown>>;

/** The keys in the order IndexedDB gives them, that of their code units. */
const sortedKeys = (records: ReadonlyMap<string, unknown>): string[] => [...records.keys()].sort();

const rejected = (): Promise<never> => Promise.reject(new Error("The store is closed."));

/**
 * Its transactions and reads run one after the other, in the order they were asked for. The work of a `run` is called
 * at once; its requests run in the transaction's turn, in their order, and a put's record is cloned when it is put.
 * Once closed or lost, the store takes nothing more, and what was asked for before ends. `records` is for the tests to
 * set and look at; a change to them while a run's requests run is overwritten when the run ends.
 */
export class FakeStore implements Store {
  readonly records: Records = { settings: new Map(), recovery: new Map(), revisions: new Map() };
  readonly #listeners: ((reason: Unavailable) => void)[] = [];
  #lost: Unavailable | undefined;
  #queue: Promise<unknown> = Promise.resolve();
  /** How many `get`s were asked for. */
  gets = 0;
  /** The keys of each `update`, in order, a failed one's too. */
  readonly updates: string[][] = [];
  closed = false;
  /** A `get` takes its record in its turn and answers after this. */
  gate: Promise<void> = Promise.resolve();
  /** Each `get` and each `keys` fails. */
  failGet = false;
  /** Each `run` fails after its work and before its requests, and with it each `update`. */
  failRun = false;

  async get(name: StoreName, key: string): Promise<unknown> {
    this.gets += 1;
    const record = await this.#read(() => structuredClone(this.records[name].get(key)));
    await this.gate;
    if (this.failGet) throw new Error("get");
    return record;
  }

  keys(name: StoreName): Promise<readonly string[]> {
    return this.#read(() => {
      if (this.failGet) throw new Error("get");
      return sortedKeys(this.records[name]);
    });
  }

  run(names: readonly StoreName[], work: (transaction: StoreTransaction) => void): Promise<void> {
    if (this.#closed) return rejected();
    if (names.length === 0) return Promise.reject(new Error("The transaction spans no store."));
    let copies: ReadonlyMap<StoreName, Map<string, unknown>> = new Map();
    const requests: (() => void)[] = [];
    let active = true;
    let aborted = false;
    let ended = false;
    let thrown: Error | undefined;
    const add = (name: StoreName, request: (copy: Map<string, unknown>) => void): void => {
      if (!active || ended) throw new Error("The transaction takes no requests.");
      if (!names.includes(name)) throw new Error(`The transaction doesn't span ${name}.`);
      requests.push(() => request(copies.get(name)!));
    };
    const abort = (): void => {
      if (ended) throw new Error("The transaction has ended.");
      ended = aborted = true;
    };
    const transaction: StoreTransaction = {
      get: (name, key, then) => add(name, (copy) => then(structuredClone(copy.get(key)))),
      keys: (name, then) => add(name, (copy) => then(sortedKeys(copy))),
      put: (name, key, record) => {
        const stored = structuredClone(record);
        add(name, (copy) => void copy.set(key, stored));
      },
      delete: (name, key) => add(name, (copy) => void copy.delete(key)),
      clear: (name) => add(name, (copy) => copy.clear()),
      abort,
    };
    /** A throw of the work or of a callback aborts the transaction and is its error. */
    const guard = (step: () => void): void => {
      active = true;
      try {
        step();
      } catch (error) {
        thrown = error instanceof Error ? error : new Error(String(error));
        ended = aborted = true;
      }
      active = false;
    };
    guard(() => work(transaction));
    return this.#next(async () => {
      copies = new Map(names.map((name) => [name, new Map(this.records[name])]));
      if (this.failRun && !aborted) {
        ended = aborted = true;
        thrown = new Error("run");
      }
      for (let request = requests.shift(); request !== undefined && !aborted; request = requests.shift()) {
        await Promise.resolve();
        // It can be aborted from outside meanwhile.
        if (!aborted) guard(request);
      }
      if (aborted) throw thrown ?? new Error("The write was aborted.");
      ended = true;
      for (const [name, copy] of copies) {
        const records = this.records[name];
        records.clear();
        for (const [key, record] of copy) records.set(key, record);
      }
    });
  }

  update(name: StoreName, changes: ReadonlyMap<string, (old: unknown) => unknown>): Promise<void> {
    this.updates.push([...changes.keys()]);
    return updateRecords(this, name, changes);
  }

  close(): void {
    this.closed = true;
  }

  onlost(listener: (reason: Unavailable) => void): void {
    if (this.#lost !== undefined) listener(this.#lost);
    else this.#listeners.push(listener);
  }

  /** The browser closes the store. */
  lose(reason: Unavailable = "missing"): void {
    if (this.#lost !== undefined) return;
    this.#lost = reason;
    for (const listener of this.#listeners) listener(reason);
  }

  get #closed(): boolean {
    return this.closed || this.#lost !== undefined;
  }

  /** A read in its turn. */
  #read<T>(read: () => T): Promise<T> {
    return this.#closed ? rejected() : this.#next(read);
  }

  #next<T>(work: () => T | Promise<T>): Promise<T> {
    const turn = this.#queue.then(work);
    this.#queue = turn.catch(() => undefined);
    return turn;
  }
}
