// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// A recovery of the tests: the real queue and copies, on the fake store and fake locks of all tabs.
import { Copies } from "../../../src/ui/recovery/copies.ts";
import { webLocks, type LockManagerPart, type Locks } from "../../../src/ui/recovery/locks.ts";
import { Recovery, type RecoveryDeps } from "../../../src/ui/recovery/recovery.svelte.ts";
import type { CopyRecord } from "../../../src/ui/recovery/record.ts";
import { unwrap } from "../../../src/ui/storage/records.ts";
import type { Store, Unavailable } from "../../../src/ui/storage/store.ts";
import { FakeStore } from "../../ui/storage/fake-store.ts";

type Lock = { readonly name: string; readonly mode: "exclusive" | "shared"; readonly clientId: string };

/** Web Locks of all tabs; what isn't free is asked for with `ifAvailable`. */
export class FakeLocks {
  held: Lock[] = [];

  locks(clientId = "this"): Locks {
    const manager: LockManagerPart = {
      request: async (name, { mode = "exclusive", ifAvailable = false }, granted) => {
        await Promise.resolve();
        const taken = this.held.some((lock) => lock.name === name && (mode === "exclusive" || lock.mode === "exclusive"));
        if (taken && !ifAvailable) throw new Error("The test waits for a lock.");
        if (taken) return granted(null);
        const lock: Lock = { name, mode, clientId };
        this.held.push(lock);
        try {
          return await granted(lock);
        } finally {
          this.held = this.held.filter((other) => other !== lock);
        }
      },
      query: () => Promise.resolve({ held: [...this.held] }),
    };
    return webLocks(manager);
  }

  names(start: string): string[] {
    return this.held.filter(({ name }) => name.startsWith(start)).map(({ name }) => name);
  }
}

export const settle = async (): Promise<void> => {
  for (let i = 0; i < 100; i += 1) await Promise.resolve();
};

export interface RecoverySetup {
  readonly store?: FakeStore;
  readonly opening?: Promise<Store | { readonly unavailable: Unavailable }>;
  readonly locks?: Locks;
  readonly channel?: RecoveryDeps["channel"];
}

export function makeRecovery(options: RecoverySetup = {}) {
  const store = options.store ?? new FakeStore();
  const fakeLocks = new FakeLocks();
  const copies = new Copies(options.opening ?? Promise.resolve(store));
  const follows: boolean[] = [];
  const frames: (() => void)[] = [];
  const page = { hidden: false, now: 1000 };
  let ids = 0;
  const recovery = new Recovery({
    copies,
    locks: options.locks ?? fakeLocks.locks(),
    frame: (run) => void frames.push(run),
    hidden: () => page.hidden,
    now: () => page.now,
    newId: () => `copy${String(++ids)}`,
    follow: (on) => void follows.push(on),
    channel: options.channel,
  });
  /** The frames that wait come, and everything after them ends. */
  const frame = async (): Promise<void> => {
    await settle();
    for (const run of frames.splice(0)) run();
    await settle();
  };
  const record = (copyId = "copy1"): CopyRecord | undefined => unwrap(store.records.recovery.get(copyId)) as CopyRecord | undefined;
  return { recovery, store, copies, fakeLocks, follows, frame, frames, record, page };
}
