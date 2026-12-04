// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { wrap } from "../../../src/ui/storage/records.ts";
import type { StoreTransaction } from "../../../src/ui/storage/store.ts";
import { FakeStore } from "./fake-store.ts";

const newer = { app: "9.0.0", schema: 2, value: "newer" };

/** A store with one record in each of two object stores. */
function made(): FakeStore {
  const store = new FakeStore();
  store.records.settings.set("mode", wrap("dark"));
  store.records.recovery.set("a", wrap(1));
  return store;
}

const contents = (store: FakeStore): unknown => Object.values(store.records).map((records) => [...records]);

describe("run", () => {
  it("writes to several stores at once", async () => {
    const store = made();
    await store.run(["settings", "recovery"], (transaction) => {
      transaction.put("settings", "mode", wrap("light"));
      transaction.delete("recovery", "a");
      transaction.put("recovery", "b", wrap(2));
    });
    expect([...store.records.settings]).toEqual([["mode", wrap("light")]]);
    expect([...store.records.recovery]).toEqual([["b", wrap(2)]]);
  });

  it("answers its requests in their order, and a callback may ask more", async () => {
    const store = made();
    const seen: unknown[] = [];
    await store.run(["recovery"], (transaction) => {
      transaction.get("recovery", "a", (record) => {
        seen.push(record);
        transaction.get("recovery", "a", (later) => seen.push(later));
      });
      transaction.put("recovery", "a", wrap(2));
      transaction.keys("recovery", (keys) => seen.push(keys));
      transaction.get("recovery", "none", (record) => seen.push(record));
      seen.push("work");
    });
    expect(seen).toEqual(["work", wrap(1), ["a"], undefined, wrap(2)]);
  });

  it("runs two one after the other, and the second sees what the first wrote", async () => {
    const store = made();
    const seen: unknown[] = [];
    const raise = (transaction: StoreTransaction): void =>
      transaction.get("recovery", "a", (record) => {
        seen.push(record);
        transaction.put("recovery", "a", wrap(seen.length + 1));
      });
    await Promise.all([store.run(["recovery"], raise), store.run(["settings", "recovery"], raise)]);
    expect(seen).toEqual([wrap(1), wrap(2)]);
    expect(store.records.recovery.get("a")).toEqual(wrap(3));
  });

  it.each<[string, (transaction: StoreTransaction) => void, string]>([
    ["an abort", (transaction) => transaction.abort(), "aborted"],
    ["an abort in a callback", (transaction) => transaction.get("settings", "mode", () => transaction.abort()), "aborted"],
    [
      "a throw in the work",
      () => {
        throw new Error("thrown");
      },
      "thrown",
    ],
    [
      "a throw in a callback of get",
      (transaction) =>
        transaction.get("settings", "mode", () => {
          throw new Error("thrown");
        }),
      "thrown",
    ],
    [
      "a throw in a callback of keys",
      (transaction) =>
        transaction.keys("settings", () => {
          throw new Error("thrown");
        }),
      "thrown",
    ],
    ["a record that can't be stored", (transaction) => transaction.put("settings", "view", () => undefined), "clone"],
    ["a store it doesn't span", (transaction) => transaction.delete("revisions", "a"), "revisions"],
    [
      "a request after an abort",
      (transaction) => {
        transaction.abort();
        transaction.put("settings", "view", wrap("columns"));
      },
      "",
    ],
  ])("keeps nothing after %s, and goes on with the next", async (_what, fail, message) => {
    const store = made();
    const before = contents(store);
    const failing = store.run(["settings", "recovery"], (transaction) => {
      transaction.put("settings", "mode", wrap("light"));
      transaction.clear("recovery");
      fail(transaction);
    });
    const next = store.keys("recovery");
    await expect(failing).rejects.toThrow(message);
    expect(await next).toEqual(["a"]);
    expect(contents(store)).toEqual(before);
  });

  it("calls its work before it returns, also behind another run", async () => {
    const store = made();
    const order: string[] = [];
    const first = store.run(["recovery"], (transaction) => {
      order.push("work 1");
      transaction.get("recovery", "a", () => {
        order.push("answer 1");
        transaction.put("recovery", "a", wrap(2));
      });
    });
    const second = store.run(["recovery"], (transaction) => {
      order.push("work 2");
      transaction.get("recovery", "a", (record) => {
        order.push("answer 2");
        // Read in its turn, though it was asked for before the first wrote.
        expect(record).toEqual(wrap(2));
      });
      transaction.keys("recovery", (keys) => expect(keys).toEqual(["a"]));
    });
    expect(order).toEqual(["work 1", "work 2"]);
    await Promise.all([first, second]);
    expect(order).toEqual(["work 1", "work 2", "answer 1", "answer 2"]);
  });

  it("stores a record as it was when it was put", async () => {
    const store = made();
    const record = { schema: 1, value: "before" };
    const before = store.run(["settings"], () => undefined);
    const running = store.run(["settings"], (transaction) => transaction.put("settings", "view", record));
    record.value = "after";
    await Promise.all([before, running]);
    expect(store.records.settings.get("view")).toEqual({ schema: 1, value: "before" });
  });

  it("rejects over no store, without its work", async () => {
    const store = made();
    let worked = false;
    const running = store.run([], () => {
      worked = true;
    });
    await expect(running).rejects.toThrow();
    expect(worked).toBe(false);
  });

  it("rejects with the error of a second abort, and with the abort's own when that error is caught", async () => {
    const store = made();
    const twice = store.run(["settings"], (transaction) => {
      transaction.abort();
      transaction.abort();
    });
    await expect(twice).rejects.toThrow("has ended");
    const inCallback = store.run(["settings"], (transaction) =>
      transaction.get("settings", "mode", () => {
        transaction.abort();
        transaction.abort();
      }),
    );
    await expect(inCallback).rejects.toThrow("has ended");
    const caught = store.run(["settings"], (transaction) => {
      transaction.abort();
      expect(() => transaction.abort()).toThrow("has ended");
    });
    await expect(caught).rejects.toThrow("was aborted");
  });

  it("can be aborted outside its work until it ended, and then abort throws", async () => {
    const store = made();
    let kept: StoreTransaction | undefined;
    const keep = (transaction: StoreTransaction): void => {
      kept = transaction;
      transaction.put("settings", "mode", wrap("light"));
    };
    const running = store.run(["settings"], keep);
    kept!.abort();
    await expect(running).rejects.toThrow("was aborted");
    expect(store.records.settings.get("mode")).toEqual(wrap("dark"));
    await store.run(["settings"], keep);
    expect(() => kept!.abort()).toThrow("has ended");
    expect(store.records.settings.get("mode")).toEqual(wrap("light"));
  });

  it("takes no request after its work threw", async () => {
    const store = made();
    let kept: StoreTransaction | undefined;
    const running = store.run(["settings"], (transaction) => {
      kept = transaction;
      throw new Error("thrown");
    });
    expect(() => kept!.put("settings", "mode", wrap("light"))).toThrow();
    expect(() => kept!.abort()).toThrow("has ended");
    await expect(running).rejects.toThrow("thrown");
  });

  it("overwrites a record set directly while its requests run", async () => {
    const store = made();
    await store.run(["settings"], (transaction) =>
      transaction.get("settings", "mode", () => void store.records.settings.set("view", wrap("columns"))),
    );
    expect(store.records.settings.has("view")).toBe(false);
  });

  it("with failRun calls its work, answers nothing and keeps nothing", async () => {
    const store = made();
    const before = contents(store);
    store.failRun = true;
    const seen: string[] = [];
    const running = store.run(["settings"], (transaction) => {
      seen.push("work");
      transaction.put("settings", "mode", wrap("light"));
      transaction.get("settings", "mode", () => seen.push("answer"));
    });
    await expect(running).rejects.toThrow("run");
    expect(seen).toEqual(["work"]);
    expect(contents(store)).toEqual(before);
  });

  it("takes no request once it ended", async () => {
    const store = made();
    let kept: StoreTransaction | undefined;
    await store.run(["settings"], (transaction) => {
      kept = transaction;
    });
    expect(() => kept!.put("settings", "mode", wrap("light"))).toThrow();
    expect(store.records.settings.get("mode")).toEqual(wrap("dark"));
  });

  it("puts, deletes and clears newer records too", async () => {
    const store = made();
    for (const key of ["put", "delete", "stays"]) store.records.settings.set(key, newer);
    store.records.recovery.set("b", newer);
    await store.run(["settings", "recovery"], (transaction) => {
      transaction.put("settings", "put", wrap(1));
      transaction.delete("settings", "delete");
      transaction.clear("recovery");
    });
    expect([...store.records.settings]).toEqual([
      ["mode", wrap("dark")],
      ["put", wrap(1)],
      ["stays", newer],
    ]);
    expect(store.records.recovery.size).toBe(0);
  });
});

describe("reads", () => {
  it("get and keys see every write asked for before", async () => {
    const store = made();
    const writing = store.run(["recovery"], (transaction) => {
      transaction.put("recovery", "c", wrap(3));
      transaction.put("recovery", "B", wrap(2));
    });
    // In the order of the code units, as IndexedDB gives them.
    expect(await store.keys("recovery")).toEqual(["B", "a", "c"]);
    expect(await store.get("recovery", "c")).toEqual(wrap(3));
    expect(await store.get("recovery", "none")).toBeUndefined();
    expect(await store.keys("revisions")).toEqual([]);
    await writing;
  });
});

describe("failGet", () => {
  it("fails get and keys", async () => {
    const store = made();
    store.failGet = true;
    await expect(store.get("settings", "mode")).rejects.toThrow("get");
    await expect(store.keys("settings")).rejects.toThrow("get");
  });
});

describe.each([
  ["close", (store: FakeStore) => store.close()],
  ["lose", (store: FakeStore) => store.lose()],
] as const)("after %s", (_what, end) => {
  it("rejects everything asked for, and ends what was asked for before", async () => {
    const store = made();
    const running = store.run(["recovery"], (transaction) => transaction.put("recovery", "b", wrap(2)));
    const reading = store.get("recovery", "b");
    end(store);
    let worked = false;
    const work = (): void => {
      worked = true;
    };
    await expect(store.get("settings", "mode")).rejects.toThrow("closed");
    await expect(store.keys("settings")).rejects.toThrow("closed");
    await expect(store.run(["settings"], work)).rejects.toThrow("closed");
    await expect(store.update("settings", new Map([["mode", work]]))).rejects.toThrow("closed");
    expect(worked).toBe(false);
    await running;
    expect(await reading).toEqual(wrap(2));
  });
});

describe("update", () => {
  it("leaves a newer record, deletes for undefined and writes the others", async () => {
    const store = made();
    store.records.settings.set("view", newer);
    store.records.settings.set("weeks", wrap(false));
    const asked: unknown[] = [];
    await store.update(
      "settings",
      new Map<string, (old: unknown) => unknown>([
        ["mode", (old) => (asked.push(old), wrap("light"))],
        ["view", (old) => (asked.push(old), wrap("tiles"))],
        ["weeks", () => undefined],
      ]),
    );
    expect(asked).toEqual([wrap("dark")]);
    expect(store.records.settings.get("view")).toBe(newer);
    expect([...store.records.settings.keys()]).toEqual(["mode", "view"]);
  });

  it("writes none when one throws", async () => {
    const store = made();
    const before = contents(store);
    const fail = (): never => {
      throw new Error("thrown");
    };
    const changes = new Map<string, (old: unknown) => unknown>([
      ["mode", () => wrap("light")],
      ["view", fail],
    ]);
    await expect(store.update("settings", changes)).rejects.toThrow("thrown");
    expect(contents(store)).toEqual(before);
  });
});

describe("onlost", () => {
  it("calls every listener once, and a later one at once", () => {
    const store = made();
    const heard: string[] = [];
    store.onlost((reason) => heard.push(`1 ${reason}`));
    store.onlost((reason) => heard.push(`2 ${reason}`));
    store.lose("newer");
    store.lose("missing");
    store.onlost((reason) => heard.push(`3 ${reason}`));
    expect(heard).toEqual(["1 newer", "2 newer", "3 newer"]);
  });
});
