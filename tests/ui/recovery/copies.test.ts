// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it, vi } from "vitest";
import { LIMITS } from "../../../src/engine/file/limits.ts";
import { Copies } from "../../../src/ui/recovery/copies.ts";
import type { CopyRecord } from "../../../src/ui/recovery/record.ts";
import type { Held } from "../../../src/ui/recovery/locks.ts";
import { unwrap, wrap } from "../../../src/ui/storage/records.ts";
import type { Store, StoreName, StoreTransaction, Unavailable } from "../../../src/ui/storage/store.ts";
import { FakeStore } from "../storage/fake-store.ts";

/** The tests in Node are type-checked without the DOM types. */
const { console } = globalThis as unknown as { readonly console: { error(error: unknown): void } };

const A = "1:0123456789abcdef";
const B = "1:fedcba9876543210";
const record = (changes: Partial<CopyRecord> = {}): CopyRecord => ({
  id: "plan",
  text: "{}",
  revision: 3,
  fingerprint: A,
  neverSaved: false,
  downloaded: true,
  changed: false,
  name: "Urlaub",
  time: 1,
  ...changes,
});
const newer = { app: "9.0.0", schema: 2, value: {} };

async function made(store = new FakeStore()): Promise<{ store: FakeStore; copies: Copies }> {
  const copies = new Copies(Promise.resolve(store));
  await copies.ready;
  return { store, copies };
}

describe("available and switchState", () => {
  it.each([
    ["no record", undefined, "on"],
    ["on", wrap(true), "on"],
    ["off", wrap(false), "off"],
    ["an invalid record, which is the default", wrap("off"), "on"],
    ["a newer record", newer, "newer"],
  ] as const)("%s", async (_name, stored, state) => {
    const store = new FakeStore();
    if (stored !== undefined) store.records.settings.set("recovery", stored);
    const { copies } = await made(store);
    expect(copies.available).toBe(true);
    expect(copies.switchState).toBe(state);
  });

  it("isn't available before the store is there and the switch was read", async () => {
    const store = new FakeStore();
    let open = (): void => undefined;
    store.gate = new Promise((resolve) => (open = resolve));
    const seen: [boolean, string][] = [];
    const copies: Copies = new Copies(Promise.resolve(store), () => seen.push([copies.available, copies.switchState]));
    expect(copies.available).toBe(false);
    expect(copies.switchState).toBe("unknown");
    await expect(copies.write("c", record())).rejects.toThrow();
    open();
    await copies.ready;
    expect(seen).toEqual([[true, "on"]]);
    expect(store.records.recovery.size).toBe(0);
  });

  it.each(["missing", "newer"] as const)("isn't available without a store: %s", async (unavailable: Unavailable) => {
    const copies = new Copies(Promise.resolve({ unavailable }));
    await copies.ready;
    expect(copies.available).toBe(false);
    expect(copies.switchState).toBe("unknown");
  });

  it("isn't available when the store can't be opened or the switch can't be read", async () => {
    const store = new FakeStore();
    store.failGet = true;
    for (const opening of [Promise.reject(new Error("open")), Promise.resolve(store)]) {
      const copies = new Copies(opening);
      await copies.ready;
      expect(copies.available).toBe(false);
      expect(copies.switchState).toBe("unknown");
      for (const use of [() => copies.write("c", record()), () => copies.remove("c"), () => copies.count(), () => copies.off(new Set()), () => copies.offWith(new Set(), {})])
        await expect(use()).rejects.toThrow();
      await expect(copies.removeMatching({ id: "plan", revision: 3, fingerprint: A }, () => Promise.resolve("error"))).resolves.toBeUndefined();
    }
  });

  it("is lost with the store, also during the read, and not by a failed write", async () => {
    const { store, copies } = await made();
    store.failRun = true;
    await expect(copies.write("c", record())).rejects.toThrow();
    expect(copies.available).toBe(true);
    store.lose();
    expect(copies.available).toBe(false);

    const reading = new FakeStore();
    let open = (): void => undefined;
    reading.gate = new Promise((resolve) => (open = resolve));
    const during = new Copies(Promise.resolve(reading));
    await Promise.resolve();
    await Promise.resolve();
    reading.lose();
    open();
    await during.ready;
    expect(during.available).toBe(false);
  });

  it("follows a switch changed elsewhere, but never a newer one's", async () => {
    const { copies } = await made();
    copies.switched(false);
    expect(copies.switchState).toBe("off");
    copies.switched(true);
    expect(copies.switchState).toBe("on");
    const store = new FakeStore();
    store.records.settings.set("recovery", newer);
    const { copies: other } = await made(store);
    other.switched(true);
    expect(other.switchState).toBe("newer");
  });

  it("keeps a switch changed while it was being read", async () => {
    const store = new FakeStore();
    let open = (): void => undefined;
    store.gate = new Promise((resolve) => (open = resolve));
    const copies = new Copies(Promise.resolve(store));
    copies.switched(false);
    open();
    await copies.ready;
    expect(copies.switchState).toBe("off");
  });
});

describe("write", () => {
  it("puts the record in its envelope over the one before", async () => {
    const { store, copies } = await made();
    await expect(copies.write("c", record())).resolves.toBe("written");
    await expect(copies.write("c", record({ text: "2" }))).resolves.toBe("written");
    expect([...store.records.recovery]).toEqual([["c", wrap(record({ text: "2" }))]]);
  });

  it.each([
    ["off", wrap(false), "off", "off"],
    ["newer", newer, "newer", "refused"],
  ] as const)("writes nothing while the switch is %s in the store, and takes it over", async (_name, stored, state, answer) => {
    const { store, copies } = await made();
    let changes = 0;
    copies.onchange = () => (changes += 1);
    store.records.settings.set("recovery", stored);
    await expect(copies.write("c", record())).resolves.toBe(answer);
    expect(store.records.recovery.size).toBe(0);
    expect(copies.switchState).toBe(state);
    expect(changes).toBe(1);
  });

  it("writes again once the switch is on in the store", async () => {
    const { store, copies } = await made();
    store.records.settings.set("recovery", wrap(false));
    await copies.write("c", record());
    store.records.settings.set("recovery", wrap(true));
    await expect(copies.write("c", record())).resolves.toBe("written");
    expect(copies.switchState).toBe("on");
  });

  it("that fails leaves the record before", async () => {
    const { store, copies } = await made();
    await copies.write("c", record());
    store.failRun = true;
    await expect(copies.write("c", record({ text: "2" }))).rejects.toThrow("run");
    expect(store.records.recovery.get("c")).toEqual(wrap(record()));
  });
});

describe("a late end of a transaction", () => {
  it("that found the switch on doesn't undo an off that came meanwhile", async () => {
    const { store, copies } = await made();
    const write = copies.write("c", record());
    copies.switched(false);
    await expect(write).resolves.toBe("written");
    expect(copies.switchState).toBe("off");
    expect(store.records.recovery.size).toBe(1);
  });

  it("that found the switch off doesn't undo an on that came meanwhile", async () => {
    const { store, copies } = await made();
    store.records.settings.set("recovery", wrap(false));
    const write = copies.write("c", record());
    copies.switched(true);
    await expect(write).resolves.toBe("off");
    expect(copies.switchState).toBe("on");
  });

  it("of an off or an import neither", async () => {
    const { copies } = await made();
    for (const end of [copies.off(new Set()), copies.offWith(new Set(), {})]) {
      copies.switched(true);
      await expect(end).resolves.toBe("off");
      expect(copies.switchState).toBe("on");
    }
  });

  it("that began after the last change counts", async () => {
    const { store, copies } = await made();
    copies.switched(true);
    store.records.settings.set("recovery", wrap(false));
    await copies.write("c", record());
    expect(copies.switchState).toBe("off");
  });
});

it("an onchange that throws fails nothing", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const throws = (): never => {
    throw new Error("listener");
  };
  const store = new FakeStore();
  const copies = new Copies(Promise.resolve(store), throws);
  await copies.ready;
  expect(copies.available).toBe(true);
  expect(() => copies.switched(false)).not.toThrow();
  await expect(copies.write("c", record())).resolves.toBe("written");
  expect(() => store.lose()).not.toThrow();
  expect(copies.available).toBe(false);
  expect(logged).toHaveBeenCalledTimes(4);
  logged.mockRestore();
});

describe("remove and count", () => {
  it("removes only the one, and counts newer and damaged ones", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("a", wrap(record())).set("b", newer).set("c", "damaged");
    expect(await copies.count()).toBe(3);
    expect(await copies.keys()).toEqual(new Set(["a", "b", "c"]));
    await copies.remove("a");
    expect([...store.records.recovery.keys()]).toEqual(["b", "c"]);
    expect(await copies.count()).toBe(2);
    store.failRun = true;
    await expect(copies.remove("b")).rejects.toThrow("run");
    expect(store.records.recovery.has("b")).toBe(true);
  });
});

describe("removeOff", () => {
  it.each([
    ["off", wrap(false), "off"],
    ["newer", newer, "newer"],
  ] as const)("deletes the one copy while the switch is %s in the store", async (_name, stored, state) => {
    const { store, copies } = await made();
    store.records.recovery.set("a", wrap(record())).set("b", wrap(record()));
    store.records.settings.set("recovery", stored);
    await expect(copies.removeOff("a")).resolves.toBe("removed");
    expect([...store.records.recovery.keys()]).toEqual(["b"]);
    expect(copies.switchState).toBe(state);
  });

  it.each([wrap(true), undefined])("keeps it while the switch is on in the store, and takes that over: %s", async (stored) => {
    const { store, copies } = await made();
    store.records.recovery.set("a", wrap(record()));
    if (stored !== undefined) store.records.settings.set("recovery", stored);
    copies.switched(false);
    await expect(copies.removeOff("a")).resolves.toBe("on");
    expect(store.records.recovery.size).toBe(1);
    expect(copies.switchState).toBe("on");
  });
});

describe("off", () => {
  it("stores the switch and deletes every copy, newer and damaged ones too", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("a", wrap(record())).set("b", newer).set("c", "damaged");
    store.records.settings.set("mode", wrap("dark"));
    await expect(copies.off(new Set(["a", "b", "c", "gone"]))).resolves.toBe("off");
    expect(store.records.recovery.size).toBe(0);
    expect([...store.records.settings]).toEqual([["mode", wrap("dark")], ["recovery", wrap(false)]]);
    expect(copies.switchState).toBe("off");
  });

  it("with more copies than shown changes nothing and says which", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("a", wrap(record())).set("b", wrap(record()));
    await expect(copies.off(new Set(["a", "gone"]))).resolves.toEqual({ more: new Set(["b"]), keys: new Set(["a", "b"]) });
    expect([...store.records.recovery.keys()]).toEqual(["a", "b"]);
    expect(store.records.settings.size).toBe(0);
    expect(copies.switchState).toBe("on");
  });

  it("that fails changes nothing", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("a", wrap(record()));
    store.failRun = true;
    await expect(copies.off(new Set(["a"]))).rejects.toThrow("run");
    expect(store.records.recovery.size).toBe(1);
    expect(store.records.settings.size).toBe(0);
    expect(copies.switchState).toBe("on");
  });

  it("leaves a newer switch record, under which nothing is written anyway", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("a", wrap(record()));
    store.records.settings.set("recovery", newer);
    await expect(copies.off(new Set(["a"]))).resolves.toBe("newer");
    expect(store.records.recovery.size).toBe(0);
    expect(store.records.settings.get("recovery")).toEqual(newer);
    expect(copies.switchState).toBe("newer");
    await expect(copies.write("a", record())).resolves.toBe("refused");
  });

  it("and a write of another tab leave nothing, in either order", async () => {
    for (const first of ["off", "write"]) {
      const { store, copies } = await made();
      const { copies: other } = await made(store);
      const off = () => copies.off(new Set(["c"]));
      const write = () => other.write("c", record());
      const ends = first === "off" ? await Promise.all([off(), write()]) : (await Promise.all([write(), off()])).reverse();
      expect(ends).toEqual(["off", first === "off" ? "off" : "written"]);
      expect(store.records.recovery.size).toBe(0);
      expect(store.records.settings.get("recovery")).toEqual(wrap(false));
      expect(other.switchState).toBe(first === "off" ? "off" : "on");
      await expect(other.write("c", record())).resolves.toBe("off");
      expect(store.records.recovery.size).toBe(0);
    }
  });

  it("waits for a write that another tab adds before it, and then reports the copy", async () => {
    const { store, copies } = await made();
    const { copies: other } = await made(store);
    const [, off] = await Promise.all([other.write("d", record()), copies.off(new Set(["c"]))]);
    expect(off).toEqual({ more: new Set(["d"]), keys: new Set(["d"]) });
    expect(store.records.recovery.has("d")).toBe(true);
  });
});

describe("offWith", () => {
  it("stores the fields and the switch and deletes the copies, in one transaction", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("a", wrap(record()));
    store.records.settings.set("view", newer).set("language", wrap("de"));
    const values = { mode: "dark", view: "columns", language: undefined, recovery: true };
    await expect(copies.offWith(new Set(["a"]), values)).resolves.toBe("off");
    expect([...store.records.settings]).toEqual([["view", newer], ["mode", wrap("dark")], ["recovery", wrap(false)]]);
    expect(store.records.recovery.size).toBe(0);
    expect(copies.switchState).toBe("off");
  });

  it("with more copies than shown changes nothing", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("a", wrap(record()));
    await expect(copies.offWith(new Set(), { mode: "dark" })).resolves.toEqual({ more: new Set(["a"]), keys: new Set(["a"]) });
    expect(store.records.settings.size).toBe(0);
    expect(store.records.recovery.size).toBe(1);
  });

  it("whose put throws changes nothing", async () => {
    const { store } = await made();
    store.records.recovery.set("a", wrap(record()));
    const run = store.run.bind(store);
    const throwing: Store = Object.assign(Object.create(store) as FakeStore, {
      get: store.get.bind(store),
      onlost: store.onlost.bind(store),
      run: (names: readonly StoreName[], work: (transaction: StoreTransaction) => void) =>
        run(names, (transaction) =>
          work({
            ...transaction,
            put: (name, key, value) => {
              if (key === "view") throw new Error("put");
              transaction.put(name, key, value);
            },
          }),
        ),
    });
    const copies = new Copies(Promise.resolve(throwing));
    await copies.ready;
    await expect(copies.offWith(new Set(["a"]), { mode: "dark", view: "columns" })).rejects.toThrow("put");
    expect(store.records.settings.size).toBe(0);
    expect(store.records.recovery.size).toBe(1);
    expect(copies.switchState).toBe("on");
  });
});

describe("on and onWith", () => {
  it("store the switch, and with it the fields, in one transaction, and keep the copies", async () => {
    const { store, copies } = await made();
    store.records.settings.set("recovery", wrap(false));
    store.records.recovery.set("a", wrap(record()));
    copies.switched(false);
    await expect(copies.on()).resolves.toBe("on");
    expect([...store.records.settings]).toEqual([["recovery", wrap(true)]]);
    expect(copies.switchState).toBe("on");
    await expect(copies.onWith({ mode: "dark", language: undefined, recovery: true })).resolves.toBe("on");
    expect(store.records.settings.get("mode")).toEqual(wrap("dark"));
    expect(store.records.recovery.size).toBe(1);
  });

  it("leave a newer switch, and store the fields", async () => {
    const { store, copies } = await made();
    store.records.settings.set("recovery", newer);
    await expect(copies.onWith({ mode: "dark" })).resolves.toBe("newer");
    expect(store.records.settings.get("recovery")).toEqual(newer);
    expect(store.records.settings.get("mode")).toEqual(wrap("dark"));
    expect(copies.switchState).toBe("newer");
  });

  it("that fail change nothing", async () => {
    const { store, copies } = await made();
    copies.switched(false);
    store.failRun = true;
    await expect(copies.on()).rejects.toThrow();
    await expect(copies.onWith({ mode: "dark" })).rejects.toThrow();
    expect(store.records.settings.size).toBe(0);
    expect(copies.switchState).toBe("off");
  });
});

describe("openFailed", () => {
  it("is told when the store or the switch can't be read, not before and not for a loss", async () => {
    const unread = new FakeStore();
    unread.failGet = true;
    for (const opening of [Promise.resolve({ unavailable: "missing" as const }), Promise.reject<Store>(new Error("open")), Promise.resolve(unread)]) {
      let told = 0;
      const copies = new Copies(opening, () => (told += 1));
      expect(copies.openFailed).toBe(false);
      await copies.ready;
      expect(copies.openFailed).toBe(true);
      expect(told).toBe(1);
    }
    const { store, copies } = await made();
    expect(copies.openFailed).toBe(false);
    store.lose();
    expect(copies.openFailed).toBe(false);
  });
});

describe("removeMatching", () => {
  const opened = { id: "plan", revision: 3, fingerprint: A };

  it("deletes the unchanged downloaded copies whose lock is free", async () => {
    const { store, copies } = await made();
    const kept = { changed: record({ changed: true }), other: record({ id: "other" }), newRevision: record({ revision: 4 }), content: record({ fingerprint: B }), held: record(), error: record() };
    for (const [key, value] of Object.entries(kept)) store.records.recovery.set(key, wrap(value));
    store.records.recovery.set("newer", newer).set("damaged", 1).set("m1", wrap(record())).set("m2", wrap(record({ revision: 2 })));
    const log: string[] = [];
    await copies.removeMatching(opened, (copyId) => {
      log.push(`lock ${copyId}`);
      if (copyId === "held") return Promise.resolve(undefined);
      if (copyId === "error") return Promise.resolve("error");
      return Promise.resolve({ release: () => log.push(`release ${copyId} ${store.records.recovery.has(copyId) ? "with" : "without"}`) });
    });
    expect([...store.records.recovery.keys()].sort()).toEqual([...Object.keys(kept), "newer", "damaged"].sort());
    expect(log).toEqual(["lock error", "lock held", "lock m1", "release m1 without", "lock m2", "release m2 without"]);
  });

  it("compares again under the lock, in the deleting transaction", async () => {
    const { store, copies } = await made();
    const { copies: other } = await made(store);
    store.records.recovery.set("c", wrap(record()));
    let released = 0;
    await copies.removeMatching(opened, async (): Promise<Pick<Held, "release">> => {
      // The other tab changed its plan and closed before the lock was free.
      await other.write("c", record({ changed: true, text: "changed" }));
      return { release: () => (released += 1) };
    });
    expect(unwrap(store.records.recovery.get("c"))).toEqual(record({ changed: true, text: "changed" }));
    expect(released).toBe(1);
  });

  it("frees the lock also when the deletion fails, and never rejects", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("c", wrap(record()));
    store.failRun = true;
    let released = 0;
    await expect(copies.removeMatching(opened, () => Promise.resolve({ release: () => (released += 1) }))).resolves.toBeUndefined();
    expect(released).toBe(1);
    expect(store.records.recovery.has("c")).toBe(true);
    store.failGet = true;
    await expect(copies.removeMatching(opened, () => Promise.resolve(undefined))).resolves.toBeUndefined();
  });

  it.each(["read", "lock", "deletion"])("goes on after one copy's failed %s", async (what) => {
    const { store, copies } = await made();
    for (const key of ["a", "b", "c"]) store.records.recovery.set(key, wrap(record()));
    const get = store.get.bind(store);
    store.get = (name, key) => (what === "read" && key === "b" ? Promise.reject(new Error("get")) : get(name, key));
    let released = 0;
    await copies.removeMatching(opened, (copyId) => {
      if (what === "lock" && copyId === "b") return Promise.reject(new Error("lock"));
      store.failRun = what === "deletion" && copyId === "b";
      return Promise.resolve({ release: () => (released += 1) });
    });
    expect([...store.records.recovery.keys()]).toEqual(["b"]);
    expect(released).toBe(what === "deletion" ? 3 : 2);
  });
});

describe("list", () => {
  const NOW = 1_800_000_000_000;

  it("the copies that aren't held: unchanged downloads last, then the newest first", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("a", wrap(record({ time: NOW - 2 }))).set("b", wrap(record({ time: NOW - 1 }))).set("c", wrap(record({ time: NOW })));
    store.records.recovery.set("n", newer).set("x", 1);
    const rows = await copies.list(new Set(["c", "gone"]), NOW);
    expect(rows.map(({ copyId, kind }) => [copyId, kind])).toEqual([["n", "newer"], ["x", "damaged"], ["b", "downloaded"], ["a", "downloaded"]]);
    await expect(copies.read("a")).resolves.toEqual(wrap(record({ time: NOW - 2 })));
    await expect(copies.read("gone")).resolves.toBeUndefined();
  });

  it("the 100 newest, unknown times last, one record read at a time", async () => {
    const { store, copies } = await made();
    // The oldest keys hold the newest copies last.
    for (let i = 0; i < 130; i += 1) store.records.recovery.set(`k${String(1000 + i)}`, wrap(record({ time: i < 5 ? 1 : NOW - 130 + i })));
    const get = store.get.bind(store);
    let reading = 0;
    let most = 0;
    store.get = async (name, key) => {
      most = Math.max(most, ++reading);
      const read = await get(name, key);
      reading -= 1;
      return read;
    };
    const keys = async (held: string[]): Promise<string[]> => (await copies.list(new Set(held), NOW)).map(({ copyId }) => copyId);
    expect(await keys(["k1128"])).toEqual(["k1129", ...Array.from({ length: 99 }, (_, i) => `k${String(1127 - i)}`)]);
    expect(most).toBe(1);
    for (let i = 5; i < 105; i += 1) store.records.recovery.delete(`k${String(1000 + i)}`);
    expect((await keys([])).slice(-6)).toEqual(["k1105", "k1000", "k1001", "k1002", "k1003", "k1004"]);
  });

  it("an older copy with changes and an unreadable one come before 100 newer downloads", async () => {
    const { store, copies } = await made();
    for (let i = 0; i < 100; i += 1) store.records.recovery.set(`d${String(1000 + i)}`, wrap(record({ time: NOW - i })));
    store.records.recovery.set("u", wrap(record({ changed: true, time: NOW - 1000 }))).set("x", 1);
    const rows = await copies.list(new Set(), NOW);
    expect(rows).toHaveLength(100);
    expect(rows.slice(0, 3).map(({ copyId }) => copyId)).toEqual(["u", "x", "d1000"]);
  });

  it("rejects when the store is lost midway", async () => {
    const { store, copies } = await made();
    for (const key of ["a", "b", "c"]) store.records.recovery.set(key, wrap(record({ time: NOW })));
    const get = store.get.bind(store);
    store.get = async (name, key) => {
      const read = await get(name, key);
      if (key === "b") store.lose();
      return read;
    };
    await expect(copies.list(new Set(), NOW)).rejects.toThrow();
  });

  it("leaves out a copy deleted meanwhile and one that can't be read", async () => {
    const { store, copies } = await made();
    for (const key of ["a", "b", "c"]) store.records.recovery.set(key, wrap(record({ time: NOW })));
    const get = store.get.bind(store);
    store.get = (name, key) => {
      if (key === "a") store.records.recovery.delete("c");
      return key === "b" ? Promise.reject(new Error("get")) : get(name, key);
    };
    expect((await copies.list(new Set(), NOW)).map(({ copyId }) => copyId)).toEqual(["a"]);
  });

  it("rejects when the store fails", async () => {
    const { store, copies } = await made();
    store.failGet = true;
    await expect(copies.list(new Set(), NOW)).rejects.toThrow();
    await expect(copies.read("a")).rejects.toThrow();
  });
});

/** Locks that are free but `held` and `error`, with a log of what is taken and released. */
function tryLocks({ held = [], error = [] }: { held?: string[]; error?: string[] } = {}) {
  const log: string[] = [];
  const tryLock = (copyId: string): Promise<Pick<Held, "release"> | undefined | "error"> => {
    if (held.includes(copyId)) return Promise.resolve(undefined);
    if (error.includes(copyId)) return Promise.resolve("error");
    log.push(`lock ${copyId}`);
    return Promise.resolve({ release: () => log.push(`release ${copyId}`) });
  };
  return { log, tryLock };
}

describe("discard", () => {
  const NOW = 1_800_000_000_000;
  const filled = async () => {
    const all = await made();
    for (const key of ["a", "b", "c", "d"]) all.store.records.recovery.set(key, wrap(record({ time: NOW })));
    return { ...all, rows: await all.copies.list(new Set(), NOW) };
  };
  const keys = (store: FakeStore): string[] => [...store.records.recovery.keys()].sort();

  it("deletes the free ones that are as they were, one lock at a time", async () => {
    const { store, copies, rows } = await filled();
    const { log, tryLock } = tryLocks({ held: ["a"], error: ["d"] });
    store.records.recovery.set("b", wrap(record({ time: NOW + 1 })));
    await expect(copies.discard(rows, tryLock)).resolves.toEqual({ discarded: 2, kept: 2, failed: 0 });
    expect(keys(store)).toEqual(["a", "b"]);
    expect(log).toEqual(["lock b", "release b", "lock c", "release c"]);
  });

  it("a changed one stays also without locks", async () => {
    const { store, copies, rows } = await filled();
    store.records.recovery.set("a", wrap(record({ time: NOW, changed: true })));
    await expect(copies.discard(rows, tryLocks({ error: ["a", "b", "c", "d"] }).tryLock)).resolves.toEqual({ discarded: 3, kept: 1, failed: 0 });
    expect(keys(store)).toEqual(["a"]);
  });

  it("one whose text or base differs at the same time stays", async () => {
    const { store, copies, rows } = await filled();
    store.records.recovery.set("a", wrap(record({ time: NOW, revision: 4, text: "{4}" }))).set("b", wrap(record({ time: NOW, text: "{4}" })));
    await expect(copies.discard(rows, tryLocks().tryLock)).resolves.toEqual({ discarded: 2, kept: 2, failed: 0 });
    expect(keys(store)).toEqual(["a", "b"]);
  });

  it("one that changes while the lock is asked for stays", async () => {
    const { store, copies, rows } = await filled();
    const { copies: other } = await made(store);
    const result = copies.discard(rows.slice(0, 1), async () => {
      await other.write("a", record({ time: NOW, changed: true }));
      return { release: () => undefined };
    });
    await expect(result).resolves.toEqual({ discarded: 0, kept: 1, failed: 0 });
    expect(keys(store)).toContain("a");
  });

  it("one that is gone counts neither way", async () => {
    const { store, copies, rows } = await filled();
    store.records.recovery.delete("a");
    await expect(copies.discard(rows.slice(0, 2), tryLocks().tryLock)).resolves.toEqual({ discarded: 1, kept: 0, failed: 0 });
  });

  it("a newer app's record, only while it is one", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("n", newer).set("m", newer);
    const rows = await copies.list(new Set(), NOW);
    store.records.recovery.set("m", wrap(record()));
    await expect(copies.discard(rows, tryLocks().tryLock)).resolves.toEqual({ discarded: 1, kept: 1, failed: 0 });
    expect(keys(store)).toEqual(["m"]);
  });

  it.each(["lock", "deletion"])("goes on after one failed %s, and every lock is freed", async (what) => {
    const { store, copies, rows } = await filled();
    const { log, tryLock } = tryLocks();
    const result = copies.discard(rows, (copyId) => {
      store.failRun = what === "deletion" && copyId === "b";
      return what === "lock" && copyId === "b" ? Promise.reject(new Error("lock")) : tryLock(copyId);
    });
    await expect(result).resolves.toEqual({ discarded: 3, kept: 0, failed: 1 });
    expect(keys(store)).toEqual(["b"]);
    expect(log.filter((line) => line.startsWith("release"))).toHaveLength(what === "deletion" ? 4 : 3);
  });

  it("rejects when something failed and nothing was deleted", async () => {
    const { store, copies, rows } = await filled();
    store.failRun = true;
    const { log, tryLock } = tryLocks({ held: ["a"] });
    await expect(copies.discard(rows, tryLock)).rejects.toThrow("run");
    expect(keys(store)).toHaveLength(4);
    expect(log).toHaveLength(6);
  });
});

describe("others", () => {
  const NOW = 1_800_000_000_000;
  const file = { id: "plan", revision: 3, fingerprint: A };
  const always = (): boolean => true;

  it("those with changes first, then the newest; no held, unreadable, equal or other plan's one", async () => {
    const { store, copies } = await made();
    const changed = record({ text: "{1}", downloaded: false, changed: true });
    const download = record({ text: "{2}", revision: 4, fingerprint: B });
    store.records.recovery.set("a", wrap({ ...download, time: NOW })).set("b", wrap({ ...changed, time: NOW - 2 })).set("c", wrap({ ...changed, time: NOW - 1 }));
    store.records.recovery.set("held", wrap({ ...changed, time: NOW })).set("same", wrap({ ...changed, text: "{}" })).set("other", wrap({ ...changed, id: "x" }));
    store.records.recovery.set("damaged", wrap({ ...changed, time: -1 })).set("newer", newer).set("d", wrap({ ...changed, time: 1 }));
    const rows = await copies.others(new Set(["held"]), file, "{}", NOW, always);
    expect(rows.map(({ copyId, kind }) => [copyId, kind])).toEqual([["c", "unsaved"], ["b", "unsaved"], ["d", "unsaved"], ["a", "downloaded"]]);
    expect(JSON.stringify(rows)).not.toContain("{1}");
    expect((await copies.others("error", file, "{}", NOW, always))[0]?.copyId).toBe("held");
  });

  it("reads one at a time, goes on after a failed read, and stops once nobody wants it", async () => {
    const { store, copies } = await made();
    for (const key of ["a", "b", "c"]) store.records.recovery.set(key, wrap(record({ text: "{1}", changed: true })));
    const get = store.get.bind(store);
    const read: string[] = [];
    let reading = 0;
    store.get = async (name, key) => {
      expect(++reading).toBe(1);
      read.push(key);
      const found = await get(name, key);
      reading -= 1;
      if (key === "a") throw new Error("get");
      return found;
    };
    expect((await copies.others(new Set(), file, "{}", NOW, always)).map(({ copyId }) => copyId)).toEqual(["b", "c"]);
    read.length = 0;
    await copies.others(new Set(), file, "{}", NOW, () => read.length < 2);
    expect(read).toEqual(["a", "b"]);
  });
});

describe("removeSame", () => {
  it("deletes the free readable copies with this very text, whatever their base", async () => {
    const { store, copies } = await made();
    store.records.recovery.set("u", wrap(record({ text: "{1}", changed: true }))).set("d", wrap(record({ text: "{1}" })));
    store.records.recovery.set("error", wrap(record({ text: "{1}", changed: true }))).set("held", wrap(record({ text: "{1}" })));
    store.records.recovery.set("other", wrap(record({ text: "{1} " }))).set("damaged", wrap(record({ text: "{1}", revision: 0 }))).set("newer", { ...newer, value: record({ text: "{1}" }) });
    const { log, tryLock } = tryLocks({ held: ["held"], error: ["error"] });
    await expect(copies.removeSame("{1}", tryLock)).resolves.toBe(3);
    expect([...store.records.recovery.keys()].sort()).toEqual(["damaged", "held", "newer", "other"]);
    expect(log).toEqual(["lock d", "release d", "lock u", "release u"]);
  });

  it.each([{ text: "{2}" }, { time: 2 }, { revision: 4 }])("compares again under the lock: %o", async (changes) => {
    const { store, copies } = await made();
    const { copies: other } = await made(store);
    store.records.recovery.set("c", wrap(record({ text: "{1}" })));
    let released = 0;
    const removing = copies.removeSame("{1}", async () => {
      await other.write("c", record({ text: "{1}", ...changes }));
      return { release: () => (released += 1) };
    });
    await expect(removing).resolves.toBe(0);
    expect(store.records.recovery.has("c")).toBe(true);
    expect(released).toBe(1);
  });

  it("never rejects, and goes on after a failure", async () => {
    const { store, copies } = await made();
    for (const key of ["a", "b"]) store.records.recovery.set(key, wrap(record({ text: "{1}" })));
    const { log, tryLock } = tryLocks();
    await copies.removeSame("{1}", (copyId) => {
      store.failRun = copyId === "a";
      return tryLock(copyId);
    });
    expect([...store.records.recovery.keys()]).toEqual(["a"]);
    expect(log).toEqual(["lock a", "release a", "lock b", "release b"]);
    store.failGet = true;
    await expect(copies.removeSame("{1}", tryLock)).resolves.toBe(0);
  });
});

describe("a text over the plan file's size limit", () => {
  it("is a failed write and leaves the copy before, but under an off or a newer switch it is as any other", async () => {
    const { store, copies } = await made();
    await copies.write("c", record());
    const large = record({ text: "ä".repeat(LIMITS.fileBytes / 2 + 1) });
    await expect(copies.write("c", large)).rejects.toThrow();
    expect(unwrap(store.records.recovery.get("c"))).toEqual(record());
    await expect(copies.write("c", record({ text: "x".repeat(LIMITS.fileBytes) }))).resolves.toBe("written");
    store.records.settings.set("recovery", wrap(false));
    await expect(copies.write("c", large)).resolves.toBe("off");
    store.records.settings.set("recovery", newer);
    await expect(copies.write("c", large)).resolves.toBe("refused");
  });

  it("found on by the failed write, the switch is taken over", async () => {
    const { copies } = await made();
    copies.switched(false);
    await expect(copies.write("c", record({ text: "x".repeat(LIMITS.fileBytes + 1) }))).rejects.toThrow();
    expect(copies.switchState).toBe("on");
  });
});
