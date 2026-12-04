// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The locks of the tabs on their recovery copies and plans. Web Locks reach the tabs that share the browser's storage.

/** A lock this tab holds. A second `release` does nothing. */
export interface Held {
  release(): void;
  /** Ends once the released lock can be taken again. */
  readonly free: Promise<void>;
}

export interface Locks {
  /** Takes the copy's lock; undefined when it is held already, "error" when the browser gives no locks. */
  copy(copyId: string): Promise<Held | undefined | "error">;
  /** Who holds the copy's lock; "error" when the browser doesn't say. */
  holder(copyId: string): Promise<"this tab" | "another tab" | "none" | "error">;
  /** The `copyId`s whose lock is held, by any tab; "error" when the browser doesn't say. */
  held(): Promise<ReadonlySet<string> | "error">;
  /** Takes the plan's lock, which the tabs that show the plan share. */
  plan(id: string): Promise<Held | "error">;
  /** Whether another tab holds the plan's lock; false when the browser doesn't say. */
  otherTabs(id: string): Promise<boolean>;
}

/** The part of `navigator.locks` the app uses. */
export interface LockManagerPart {
  request(name: string, options: { mode?: "exclusive" | "shared"; ifAvailable?: boolean }, granted: (lock: unknown) => Promise<unknown>): Promise<unknown>;
  query(): Promise<{ readonly held?: readonly { readonly name?: string; readonly clientId?: string }[] }>;
}

/** The tests in Node are type-checked without the DOM types. */
const { crypto } = globalThis as unknown as { readonly crypto: { randomUUID(): string } };

const COPY = "restlos-copy:";
const copyLock = (copyId: string): string => `${COPY}${copyId}`;
const planLock = (id: string): string => `restlos-plan:${id}`;

/** The locks of `manager`, which is `navigator.locks`; undefined in a browser without it. */
export function webLocks(manager: LockManagerPart | undefined): Locks {
  async function take(name: string, options: { mode: "exclusive" | "shared"; ifAvailable: boolean }): Promise<Held | undefined | "error"> {
    if (manager === undefined) return "error";
    return new Promise((resolve) => {
      let freed = (): void => undefined;
      const free = new Promise<void>((end) => (freed = end));
      const granted = (lock: unknown): Promise<void> => {
        if (lock !== null) return new Promise((release) => resolve({ release: () => release(), free }));
        resolve(undefined);
        return Promise.resolve();
      };
      try {
        manager.request(name, options, granted).then(freed, () => {
          freed();
          resolve("error");
        });
      } catch {
        resolve("error");
      }
    });
  }

  /** The holders of the locks called `name`: whether this tab and whether another one is among them. */
  async function holders(name: string): Promise<{ readonly own: boolean; readonly other: boolean }> {
    if (manager === undefined) throw new Error("There are no locks.");
    // Only a lock with a name of its own tells this tab's client id.
    const own = `restlos-tab:${crypto.randomUUID()}`;
    let found = { own: false, other: false };
    await manager.request(own, {}, async () => {
      const { held = [] } = await manager.query();
      const clientId = held.find((lock) => lock.name === own)?.clientId;
      const named = held.filter((lock) => lock.name === name);
      found = { own: named.some((lock) => lock.clientId === clientId), other: named.some((lock) => lock.clientId !== clientId) };
    });
    return found;
  }

  return {
    copy: (copyId) => take(copyLock(copyId), { mode: "exclusive", ifAvailable: true }),
    holder: async (copyId) => {
      try {
        const { own, other } = await holders(copyLock(copyId));
        return own ? "this tab" : other ? "another tab" : "none";
      } catch {
        return "error";
      }
    },
    held: async () => {
      if (manager === undefined) return "error";
      try {
        const { held = [] } = await manager.query();
        return new Set(held.flatMap(({ name = "" }) => (name.startsWith(COPY) ? [name.slice(COPY.length)] : [])));
      } catch {
        return "error";
      }
    },
    // Without `ifAvailable` it waits until it has the lock, so it is never undefined.
    plan: async (id) => (await take(planLock(id), { mode: "shared", ifAvailable: false })) ?? "error",
    otherTabs: async (id) => {
      try {
        return (await holders(planLock(id))).other;
      } catch {
        return false;
      }
    },
  };
}
