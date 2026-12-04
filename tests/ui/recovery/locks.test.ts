// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { webLocks, type LockManagerPart } from "../../../src/ui/recovery/locks.ts";

type Mode = "exclusive" | "shared";
type Granted = (lock: unknown) => unknown;

/** Web Locks of all tabs, without a queue: what isn't free is asked for with `ifAvailable`. */
class FakeLocks {
  held: { readonly name: string; readonly mode: Mode; readonly clientId: string }[] = [];

  manager(clientId: string): LockManagerPart {
    return {
      request: async (name, { mode = "exclusive", ifAvailable = false }, granted: Granted) => {
        await Promise.resolve();
        const taken = this.held.some((lock) => lock.name === name && (mode === "exclusive" || lock.mode === "exclusive"));
        if (taken && !ifAvailable) throw new Error("The test waits for a lock.");
        if (taken) return granted(null);
        const lock = { name, mode, clientId };
        this.held.push(lock);
        try {
          return await granted(lock);
        } finally {
          this.held = this.held.filter((other) => other !== lock);
        }
      },
      query: () => Promise.resolve({ held: [...this.held] }),
    };
  }

  get names(): string[] {
    return this.held.map((lock) => `${lock.mode} ${lock.name}`);
  }
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
};

describe("the copy's lock", () => {
  it("is exclusive, and free once released", async () => {
    const fake = new FakeLocks();
    const locks = webLocks(fake.manager("a"));
    const held = await locks.copy("c");
    expect(held).toEqual({ release: expect.any(Function) as unknown, free: expect.any(Promise) as unknown });
    expect(fake.names).toEqual(["exclusive restlos-copy:c"]);
    await expect(webLocks(fake.manager("b")).copy("c")).resolves.toBeUndefined();
    if (held === undefined || held === "error") throw new Error("No lock.");
    held.release();
    held.release();
    await held.free;
    expect(fake.names).toEqual([]);
    await expect(webLocks(fake.manager("b")).copy("c")).resolves.toHaveProperty("release");
  });
});

describe("the holder of the copy's lock", () => {
  it("is this tab, another one or none", async () => {
    const fake = new FakeLocks();
    const a = webLocks(fake.manager("a"));
    await expect(a.holder("c")).resolves.toBe("none");
    await a.copy("c");
    await expect(a.holder("c")).resolves.toBe("this tab");
    await expect(webLocks(fake.manager("b")).holder("c")).resolves.toBe("another tab");
    await settle();
    expect(fake.names).toEqual(["exclusive restlos-copy:c"]);
  });
});

describe("the held copies", () => {
  it("are those of every tab, until their locks are free", async () => {
    const fake = new FakeLocks();
    const a = webLocks(fake.manager("a"));
    await expect(a.held()).resolves.toEqual(new Set());
    const held = await a.copy("c");
    await webLocks(fake.manager("b")).copy("d:e");
    await a.plan("p");
    await expect(a.held()).resolves.toEqual(new Set(["c", "d:e"]));
    if (held === undefined || held === "error") throw new Error("No lock.");
    held.release();
    await settle();
    await expect(a.held()).resolves.toEqual(new Set(["d:e"]));
  });
});

describe("the plan's lock", () => {
  it("is shared by the tabs", async () => {
    const fake = new FakeLocks();
    await expect(webLocks(fake.manager("a")).plan("p")).resolves.toHaveProperty("release");
    await expect(webLocks(fake.manager("b")).plan("p")).resolves.toHaveProperty("release");
    expect(fake.names).toEqual(["shared restlos-plan:p", "shared restlos-plan:p"]);
  });
});

describe("otherTabs", () => {
  it("ignores this tab's own locks and those on other plans", async () => {
    const fake = new FakeLocks();
    const a = webLocks(fake.manager("a"));
    const b = webLocks(fake.manager("b"));
    await a.plan("p");
    await a.plan("p");
    await b.plan("q");
    await b.copy("p");
    await expect(a.otherTabs("p")).resolves.toBe(false);
    await expect(b.otherTabs("p")).resolves.toBe(true);
    await b.plan("p");
    await expect(a.otherTabs("p")).resolves.toBe(true);
    await settle();
    expect(fake.names).toEqual(["shared restlos-plan:p", "shared restlos-plan:p", "shared restlos-plan:q", "exclusive restlos-copy:p", "shared restlos-plan:p"]);
  });

  it("sees both tabs that open a plan at the same time", async () => {
    const fake = new FakeLocks();
    const open = async (tab: string): Promise<boolean> => {
      const locks = webLocks(fake.manager(tab));
      await locks.plan("p");
      return locks.otherTabs("p");
    };
    expect(await Promise.all([open("a"), open("b")])).toEqual([true, true]);
  });
});

describe("a lock that can't be had", () => {
  const securityError = (): Promise<never> => Promise.reject(new Error("SecurityError"));
  const throws = (): never => {
    throw new Error("SecurityError");
  };
  it.each<[string, LockManagerPart | undefined]>([
    ["no navigator.locks", undefined],
    ["a request that rejects", { request: securityError, query: securityError }],
    ["a request that throws", { request: throws, query: throws }],
  ])("%s", async (_name, manager) => {
    const locks = webLocks(manager);
    await expect(locks.copy("c")).resolves.toBe("error");
    await expect(locks.plan("p")).resolves.toBe("error");
    await expect(locks.otherTabs("p")).resolves.toBe(false);
    await expect(locks.holder("c")).resolves.toBe("error");
    await expect(locks.held()).resolves.toBe("error");
  });

  it("a query that fails", async () => {
    const fake = new FakeLocks();
    await webLocks(fake.manager("b")).plan("p");
    const locks = webLocks({ ...fake.manager("a"), query: securityError });
    await expect(locks.otherTabs("p")).resolves.toBe(false);
    await expect(locks.holder("c")).resolves.toBe("error");
    await expect(locks.held()).resolves.toBe("error");
    await settle();
    expect(fake.names).toEqual(["shared restlos-plan:p"]);
  });
});
