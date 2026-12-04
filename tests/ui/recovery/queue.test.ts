// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { LIMITS } from "../../../src/engine/file/limits.ts";
import { CopyQueue, type CopyContent, type CopyQueueDeps } from "../../../src/ui/recovery/queue.ts";
import type { CopyRecord } from "../../../src/ui/recovery/record.ts";
import type { PlanIdentity, Snapshot } from "../../../src/ui/worker/protocol.ts";

/** The tests in Node are type-checked without the DOM types. */
const { console, setTimeout } = globalThis as unknown as { readonly console: { error(error: unknown): void }; readonly setTimeout: (run: () => void) => void };

const identity = (revision: number, fingerprint = `1:000000000000000${revision}`): PlanIdentity => ({ id: "plan", revision, fingerprint });
/** The plan's base before a download or save, and the two after it. */
const B1 = identity(1);
const B2 = identity(2);
const B3 = identity(3);
/** A snapshot of `text` on `base`: unchanged when the text is the base's. */
const snap = (text: string, base = B1): Snapshot => ({ text, changed: text !== `base${base.revision}`, base });
const U = (text: string, base = B1, downloaded = false): CopyContent => ({ text, base, downloaded, changed: true });
const D = (base = B2): CopyContent => ({ text: `base${base.revision}`, base, downloaded: true, changed: false });

interface Call<T> {
  readonly resolve: (value: T) => Promise<void>;
  readonly reject: () => Promise<void>;
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
};

/** A queue on fakes that answer when the test says so. `record` is what the store holds, "–" for nothing. */
function setup(options?: { throws?: boolean; before?: CopyQueue; restored?: CopyRecord; original?: boolean; onstate?: () => void }) {
  const snapshots: Call<Snapshot>[] = [];
  const writes: (Call<"written" | "off" | "refused"> & { readonly content: CopyContent })[] = [];
  const backs: (Call<"written" | "off" | "refused"> & { readonly copy: CopyRecord })[] = [];
  const removals: Call<void>[] = [];
  /** Deletions because the switch is off. */
  const offs: Call<"removed" | "on">[] = [];
  const events: string[] = [];
  const store: { record: CopyContent | CopyRecord | "–" } = { record: options?.original === true ? "–" : (options?.restored ?? "–") };
  function call<T>(into: Call<T>[], extra: object, done: (value: T) => void): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      into.push({
        ...extra,
        resolve: (value) => {
          done(value);
          resolve(value);
          return settle();
        },
        reject: () => {
          reject(new Error("no"));
          return settle();
        },
      });
    });
  }
  const listen = (event: string): void => {
    events.push(event);
    if (options?.throws === true) throw new Error("listener");
  };
  const deps: CopyQueueDeps = {
    snapshot: () => call(snapshots, {}, () => undefined),
    write: (content) =>
      call(writes, { content }, (value) => {
        if (value !== "refused") store.record = value === "off" ? "–" : content;
      }),
    putBack: (copy) =>
      call(backs, { copy }, (value) => {
        if (value !== "refused") store.record = value === "off" ? "–" : copy;
      }),
    remove: () => call(removals, {}, () => (store.record = "–")),
    removeOff: () =>
      call(offs, {}, (value) => {
        if (value === "removed") store.record = "–";
      }),
    onwritten: () => listen("written"),
    onfailed: (what) => listen(`failed ${what}`),
    onoff: () => listen("off"),
    onstate: () => options?.onstate?.(),
  };
  const queue = options?.before?.successor(deps) ?? new CopyQueue(deps, options?.restored, options?.original);
  const counts = (): [number, number, number] => [snapshots.length, writes.length, removals.length];
  /** A change of the plan to `text`, written. */
  const change = async (text: string, base = B1): Promise<void> => {
    queue.want("content");
    await snapshots.at(-1)!.resolve(snap(text, base));
    await writes.at(-1)!.resolve("written");
    expect(store.record).toMatchObject({ text, changed: true });
  };
  /** A committed download of `base`'s text, written. */
  const download = async (base = B2): Promise<void> => {
    queue.downloaded(`base${base.revision}`, base);
    await writes.at(-1)!.resolve("written");
    expect(store.record).toEqual(D(base));
  };
  return { queue, snapshots, writes, backs, removals, offs, events, store, counts, change, download };
}
type Made = ReturnType<typeof setup>;

const last = <T>(calls: readonly T[]): T => calls.at(-1)!;

describe("what happens to the copy, on each base", () => {
  /** The plan on a base a handle or an opened file gave, on a downloaded one, and one never saved: with a copy of changes. */
  const opened = async (): Promise<Made> => {
    const made = setup();
    await made.change("x");
    return made;
  };
  const downloaded = async (): Promise<Made> => {
    const made = setup();
    await made.change("w");
    await made.download();
    await made.change("x", B2);
    return made;
  };

  it("a plan appears: nothing is asked for", () => {
    expect(setup().counts()).toEqual([0, 0, 0]);
  });

  it("a change: U with the base of the snapshot", async () => {
    const a = await opened();
    expect(a.store.record).toEqual(U("x"));
    const b = await downloaded();
    expect(b.store.record).toEqual(U("x", B2, true));
    expect(b.queue.stored).toBe(true);
  });

  it("back to a base a handle or an opened file gave: deleted", async () => {
    const { queue, snapshots, removals, store, counts } = await opened();
    queue.want("content");
    await last(snapshots).resolve(snap("base1"));
    expect(counts()).toEqual([2, 1, 1]);
    await last(removals).resolve();
    expect(store.record).toBe("–");
    expect(queue.stored).toBe(false);
  });

  it("back to a downloaded base: the downloaded text, unchanged, nothing deleted", async () => {
    const { queue, snapshots, writes, store, removals } = await downloaded();
    queue.want("content");
    await last(snapshots).resolve(snap("base2", B2));
    await last(writes).resolve("written");
    expect(store.record).toEqual(D());
    expect(removals).toHaveLength(0);
  });

  it("back to a downloaded base writes exactly the downloaded text, whatever the snapshot's", async () => {
    const { queue, snapshots, writes } = await downloaded();
    queue.want("content");
    await last(snapshots).resolve({ text: "written anew", changed: false, base: { ...B2 } });
    expect(last(writes).content).toEqual(D());
  });

  it("a save through a handle: deleted, and the download is forgotten", async () => {
    for (const make of [opened, downloaded]) {
      const { queue, snapshots, removals, store, writes } = await make();
      queue.saved(B3);
      await last(removals).resolve();
      expect(store.record).toBe("–");
      expect(queue.hasDownload).toBe(false);
      // The base is the handle's from now on.
      queue.want("content");
      await last(snapshots).resolve(snap("y", B3));
      expect(last(writes).content).toEqual(U("y", B3));
      await last(writes).resolve("written");
      queue.want("content");
      await last(snapshots).resolve(snap("base3", B3));
      expect(removals).toHaveLength(2);
      await last(removals).resolve();
      expect(store.record).toBe("–");
    }
  });

  it("a save by download: the downloaded text", async () => {
    for (const make of [opened, downloaded]) {
      const { queue, writes, store } = await make();
      queue.downloaded("base3", B3);
      expect(queue.hasDownload).toBe(true);
      await last(writes).resolve("written");
      expect(store.record).toEqual(D(B3));
    }
  });

  it("Don't save: deleted, or on a downloaded base the downloaded text, and then empty", async () => {
    const a = await opened();
    a.queue.want("none");
    const emptyA = a.queue.retire();
    await last(a.removals).resolve();
    await emptyA;
    expect(a.store.record).toBe("–");

    const b = await downloaded();
    b.queue.want("downloaded");
    const emptyB = b.queue.retire();
    await last(b.writes).resolve("written");
    await emptyB;
    expect(b.store.record).toEqual(D());
    expect(b.removals).toHaveLength(0);
  });

  it("the downloaded text wanted without one: the copy is kept", async () => {
    const { queue, counts, store } = await opened();
    queue.want("downloaded");
    await queue.retire();
    expect(counts()).toEqual([1, 1, 0]);
    expect(store.record).toEqual(U("x"));
  });

  it("replaced or closed without a mark, changed or not, or the worker dead: kept", async () => {
    for (const make of [opened, downloaded]) {
      const { queue, store, counts } = await make();
      const before = counts();
      await queue.retire();
      expect(counts()).toEqual(before);
      expect(store.record).toMatchObject({ text: "x", changed: true });
    }
  });

  it("the switch off and on: deleted, and the downloaded text comes back", async () => {
    const { queue, snapshots, removals, writes, store } = await downloaded();
    queue.want("none");
    await last(removals).resolve();
    expect(store.record).toBe("–");
    expect(queue.hasDownload).toBe(true);
    queue.want("content");
    await last(snapshots).resolve(snap("base2", B2));
    await last(writes).resolve("written");
    expect(store.record).toEqual(D());
  });

  it("the switch off and on over changes: the changes, with their base", async () => {
    const { queue, snapshots, removals, writes } = await downloaded();
    queue.want("none");
    await last(removals).resolve();
    queue.want("content");
    await last(snapshots).resolve(snap("x", B2));
    expect(last(writes).content).toEqual(U("x", B2, true));
  });

  it("an unchanged plan on a base nobody named yet: kept, until the save is", async () => {
    const { queue, snapshots, store, counts, removals } = await opened();
    // The worker committed a save, and the page doesn't know of it yet.
    queue.want("content");
    await last(snapshots).resolve(snap("base2", B2));
    expect(counts()).toEqual([2, 1, 0]);
    expect(store.record).toEqual(U("x"));
    queue.saved(B2);
    await last(removals).resolve();
    expect(store.record).toBe("–");
  });
});

describe("a save the page hasn't announced yet", () => {
  it("a download after a download isn't taken for a handle's base", async () => {
    const { queue, snapshots, removals, store, change, download } = setup();
    await download(B2);
    await change("x", B2);
    queue.want("content");
    await last(snapshots).resolve(snap("base3", B3));
    expect(removals).toHaveLength(0);
    expect(store.record).toEqual(U("x", B2, true));
    await download(B3);
  });

  it("a download after a save through a handle, the first snapshot since", async () => {
    const { queue, snapshots, removals, store, change, download } = setup();
    await change("x");
    queue.saved(B2);
    // The old copy is still there.
    await last(removals).reject();
    queue.want("content");
    await last(snapshots).resolve(snap("base3", B3));
    expect(removals).toHaveLength(1);
    expect(store.record).toEqual(U("x"));
    await download(B3);
  });

  it("a download after a save through a handle, changed and undone on it", async () => {
    const { queue, snapshots, removals, change } = setup();
    queue.saved(B2);
    await last(removals).resolve();
    await change("x", B3);
    queue.want("content");
    await last(snapshots).resolve(snap("base3", B3));
    expect(removals).toHaveLength(1);
  });

  it("a download after one, with the switch off and on between", async () => {
    const { queue, snapshots, removals, change, download } = setup();
    await download(B2);
    queue.want("none");
    await last(removals).resolve();
    await change("x", B2);
    queue.want("content");
    await last(snapshots).resolve(snap("base3", B3));
    expect(removals).toHaveLength(1);
  });
});

describe("a listener that throws", () => {
  it.each(["written", "failed", "off"] as const)("%s: the queue goes on and retires", async (how) => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { queue, snapshots, writes, removals, events } = setup({ throws: true });
    queue.want("content");
    await last(snapshots).resolve(snap("x"));
    const empty = queue.retire();
    if (how === "failed") await last(writes).reject();
    else await last(writes).resolve(how);
    await empty;
    expect(events).toHaveLength(1);
    expect(logged).toHaveBeenCalledTimes(1);
    expect(removals).toHaveLength(0);
    logged.mockRestore();
  });
});

describe("the downloaded text wanted without one", () => {
  it("leaves a failed deletion wanted", async () => {
    const { queue, removals, change, store } = setup();
    await change("x");
    queue.saved(B2);
    await last(removals).reject();
    queue.want("downloaded");
    queue.flush();
    await last(removals).resolve();
    expect(store.record).toBe("–");
    expect(removals).toHaveLength(2);
  });

  it("drops no waiting change and no answer on its way", async () => {
    const { queue, snapshots, writes, store } = setup();
    queue.want("content");
    queue.want("downloaded");
    await last(snapshots).resolve(snap("x"));
    await last(writes).resolve("written");
    expect(store.record).toEqual(U("x"));
    queue.hold(true);
    queue.want("content");
    queue.want("downloaded");
    queue.hold(false);
    expect(snapshots).toHaveLength(2);
  });
});

describe("a successor", () => {
  it.each(["D", "U"])("of a %s on a downloaded base knows the download", async (kind) => {
    const old = setup();
    await old.download();
    if (kind === "U") await old.change("x", B2);
    const { queue, snapshots, writes, removals, store, change } = setup({ before: old.queue });
    expect(queue.hasDownload).toBe(true);
    expect(queue.stored).toBe(false);
    await change("y", B2);
    expect(store.record).toEqual(U("y", B2, true));
    queue.want("content");
    await last(snapshots).resolve(snap("base2", B2));
    await last(writes).resolve("written");
    expect(store.record).toEqual(D());
    await change("z", B2);
    queue.want("downloaded");
    await last(writes).resolve("written");
    expect(store.record).toEqual(D());
    expect(removals).toHaveLength(0);
  });

  it("knows a base a handle gave", async () => {
    const old = setup();
    old.queue.saved(B2);
    await last(old.removals).resolve();
    const { queue, snapshots, removals, change } = setup({ before: old.queue });
    await change("x", B2);
    queue.want("content");
    await last(snapshots).resolve(snap("base3", B3));
    expect(removals).toHaveLength(0);
    queue.flush();
    await last(snapshots).resolve(snap("base2", B2));
    expect(removals).toHaveLength(1);
  });

  it("leaves the old copy to whoever has its lock: the old queue does nothing more", async () => {
    const old = setup();
    await old.change("x");
    old.queue.saved(B2);
    await last(old.removals).reject();
    old.queue.want("content");
    const { queue, counts } = setup({ before: old.queue });
    await last(old.snapshots).resolve(snap("y"));
    old.queue.want("none");
    old.queue.flush();
    await old.queue.retire();
    expect(old.counts()).toEqual([2, 1, 1]);
    expect(queue.hasDownload).toBe(false);
    expect(counts()).toEqual([0, 0, 0]);
  });

  it("keeps the hold, and the old queue ends with its running write", async () => {
    const old = setup();
    old.queue.want("content");
    await last(old.snapshots).resolve(snap("x"));
    old.queue.hold(true);
    const { queue, counts } = setup({ before: old.queue });
    queue.want("content");
    expect(counts()).toEqual([0, 0, 0]);
    let empty = false;
    void old.queue.retire().then(() => (empty = true));
    await settle();
    expect(empty).toBe(false);
    await last(old.writes).resolve("written");
    expect(empty).toBe(true);
  });
});

describe("a snapshot's answer after", () => {
  /** A change is written, and the snapshot of another one is on its way. */
  const waiting = async (): Promise<Made> => {
    const made = setup();
    await made.change("x");
    made.queue.want("content");
    expect(made.counts()).toEqual([2, 1, 0]);
    return made;
  };

  it("a save through a handle brings no copy back", async () => {
    const { queue, snapshots, removals, store, counts } = await waiting();
    queue.saved(B2);
    await last(snapshots).resolve(snap("y"));
    await last(removals).resolve();
    expect(store.record).toBe("–");
    expect(counts()).toEqual([2, 1, 1]);
  });

  it("a save through a handle and its deletion brings no copy back", async () => {
    const { queue, snapshots, removals, store, counts } = await waiting();
    queue.saved(B2);
    await last(removals).resolve();
    await last(snapshots).resolve(snap("y"));
    expect(store.record).toBe("–");
    expect(counts()).toEqual([2, 1, 1]);
  });

  it("Don't save brings no copy back", async () => {
    const { queue, snapshots, removals, store } = await waiting();
    queue.want("none");
    const empty = queue.retire();
    await last(removals).resolve();
    await empty;
    await last(snapshots).resolve(snap("y"));
    expect(store.record).toBe("–");
  });

  it("a download doesn't overwrite its text, nor delete it", async () => {
    for (const late of [snap("y"), snap("base1")]) {
      const { queue, snapshots, writes, store, counts } = await waiting();
      queue.downloaded("base2", B2);
      await last(snapshots).resolve(late);
      await last(writes).resolve("written");
      expect(store.record).toEqual(D());
      expect(counts()).toEqual([2, 2, 0]);
    }
  });

  it("Don't save on a downloaded base doesn't overwrite the downloaded text", async () => {
    const { queue, snapshots, writes, store, download } = await waiting();
    await download();
    queue.want("content");
    queue.want("downloaded");
    await last(writes).resolve("written");
    await last(snapshots).resolve(snap("y", B2));
    expect(store.record).toEqual(D());
  });

  it("a newer change is dropped, and the newer one is asked for", async () => {
    const { queue, snapshots, writes, store, counts } = await waiting();
    queue.want("content");
    queue.want("content");
    // One request at a time.
    expect(counts()).toEqual([2, 1, 0]);
    await last(snapshots).resolve(snap("base1"));
    expect(counts()).toEqual([3, 1, 0]);
    await last(snapshots).resolve(snap("z"));
    await last(writes).resolve("written");
    expect(store.record).toEqual(U("z"));
    expect(counts()).toEqual([3, 2, 0]);
  });

  it("the switch turned off writes nothing", async () => {
    const { queue, snapshots, removals, store, counts } = await waiting();
    queue.want("none");
    await last(removals).resolve();
    await last(snapshots).resolve(snap("y"));
    expect(store.record).toBe("–");
    expect(counts()).toEqual([2, 1, 1]);
  });

  it.each([true, false])("off and on again is dropped for one asked after, early: %s", async (early) => {
    const { queue, snapshots, removals, writes, store } = await waiting();
    const old = last(snapshots);
    queue.want("none");
    queue.want("content");
    // The answer to the old one comes during the deletion, or after it.
    if (early) await old.resolve(snap("old"));
    await last(removals).resolve();
    if (!early) await old.resolve(snap("old"));
    expect(snapshots).toHaveLength(3);
    await last(snapshots).resolve(snap("new"));
    await last(writes).resolve("written");
    expect(store.record).toEqual(U("new"));
    expect(removals).toHaveLength(1);
  });

  it("the queue is empty for good is dropped", async () => {
    const { queue, snapshots, counts } = await waiting();
    queue.want("none");
    const empty = queue.retire();
    await last(snapshots).resolve(snap("y"));
    queue.want("content");
    queue.downloaded("base2", B2);
    queue.saved(B2);
    queue.flush();
    queue.hold(false);
    expect(counts()).toEqual([2, 1, 1]);
    void empty;
  });
});

describe("a running write", () => {
  const writing = async (): Promise<Made> => {
    const made = setup();
    made.queue.want("content");
    await last(made.snapshots).resolve(snap("x"));
    expect(made.counts()).toEqual([1, 1, 0]);
    return made;
  };

  it("ends before the deletion of a save", async () => {
    const { queue, writes, removals, store, counts } = await writing();
    queue.saved(B2);
    await settle();
    expect(counts()).toEqual([1, 1, 0]);
    await last(writes).resolve("written");
    expect(counts()).toEqual([1, 1, 1]);
    await last(removals).resolve();
    expect(store.record).toBe("–");
    expect(queue.stored).toBe(false);
  });

  it("ends before a downloaded text, and only the newest waiting state follows", async () => {
    const { queue, writes, store, counts } = await writing();
    queue.want("content");
    queue.want("none");
    queue.downloaded("base2", B2);
    await last(writes).resolve("written");
    expect(counts()).toEqual([1, 2, 0]);
    await last(writes).resolve("written");
    expect(store.record).toEqual(D());
  });

  it("ends before the next snapshot is asked for", async () => {
    const { queue, writes, counts } = await writing();
    queue.want("content");
    queue.flush();
    expect(counts()).toEqual([1, 1, 0]);
    await last(writes).resolve("written");
    expect(counts()).toEqual([2, 1, 0]);
  });

  it("that fails after a save: the copy is deleted all the same, without a word", async () => {
    const { queue, writes, removals, store, events } = await writing();
    queue.saved(B2);
    await last(writes).reject();
    await last(removals).resolve();
    expect(store.record).toBe("–");
    expect(events).toEqual([]);
  });

  it("that finds the switch off says so, and leaves nothing", async () => {
    const { queue, writes, store, events, counts } = await writing();
    await last(writes).resolve("off");
    expect(events).toEqual(["off"]);
    expect(store.record).toBe("–");
    expect(queue.stored).toBe(false);
    queue.flush();
    expect(counts()).toEqual([1, 1, 0]);
  });

  it("and a write after off: the next change asks the store again", async () => {
    const { queue, writes, snapshots, events, store } = await writing();
    await last(writes).resolve("off");
    queue.want("content");
    await last(snapshots).resolve(snap("y"));
    await last(writes).resolve("off");
    expect(events).toEqual(["off", "off"]);
    expect(store.record).toBe("–");
  });
});

describe("a switch of a newer app", () => {
  it("found by a write leaves the copy before, and counts as reached", async () => {
    const { queue, writes, snapshots, store, change, counts, events } = setup();
    await change("x");
    queue.want("content");
    await last(snapshots).resolve(snap("y"));
    await last(writes).resolve("refused");
    expect(queue.stored).toBe(true);
    expect(store.record).toEqual(U("x"));
    expect(events).not.toContain("failed content");
    const before = counts();
    queue.flush();
    expect(counts()).toEqual(before);
    await queue.retire();
  });

  it("a discard on a downloaded base then deletes the copy, also when it finds the switch itself", async () => {
    for (const found of [true, false]) {
      const { queue, writes, snapshots, removals, store, change, download } = setup();
      await download();
      await change("x", B2);
      if (found) {
        queue.want("content");
        await last(snapshots).resolve(snap("y", B2));
        await last(writes).resolve("refused");
      }
      queue.discard(true);
      const empty = queue.retire();
      await last(writes).resolve("refused");
      await last(removals).resolve();
      await empty;
      expect(store.record).toBe("–");
      expect(queue.stored).toBe(false);
    }
  });

  it("a discard whose downloaded text is over the size limit deletes the copy too, and any other failed one keeps it", async () => {
    for (const large of [true, false]) {
      const { queue, writes, snapshots, removals, store } = setup();
      queue.want("content");
      await last(snapshots).resolve(snap("x"));
      await last(writes).resolve("written");
      queue.downloaded("x".repeat(LIMITS.fileBytes + (large ? 1 : 0)), B2);
      await last(writes).reject();
      expect(removals).toHaveLength(0);
      queue.discard(true);
      const empty = queue.retire();
      await last(writes).reject();
      if (large) await last(removals).resolve();
      await empty;
      if (large) expect(store.record).toBe("–");
      else expect(store.record).toEqual(U("x"));
    }
  });

  it("a discard that something newer replaced deletes nothing", async () => {
    const { queue, writes, snapshots, removals, store, change, download } = setup();
    await download();
    await change("x", B2);
    queue.discard(true);
    queue.want("content");
    await last(writes).resolve("refused");
    await last(snapshots).resolve(snap("y", B2));
    await last(writes).resolve("refused");
    expect(removals).toHaveLength(0);
    expect(store.record).toEqual(U("x", B2, true));
  });
});

describe("a deletion because the switch is off", () => {
  it("deletes the copy", async () => {
    const { queue, offs, store, change } = setup();
    await change("x");
    queue.want("off");
    await last(offs).resolve("removed");
    expect(store.record).toBe("–");
    expect(queue.stored).toBe(false);
  });

  it("that finds it on leaves the copy, and counts as reached", async () => {
    const { queue, offs, store, change, counts } = setup();
    await change("x");
    queue.want("off");
    await last(offs).resolve("on");
    expect(store.record).toEqual(U("x"));
    expect(queue.stored).toBe(true);
    const before = counts();
    queue.flush();
    expect(offs).toHaveLength(1);
    expect(counts()).toEqual(before);
    await queue.retire();
  });

  it("that fails is tried again", async () => {
    const { queue, offs, store, change } = setup();
    await change("x");
    queue.want("off");
    await last(offs).reject();
    queue.flush();
    await last(offs).resolve("removed");
    expect(store.record).toBe("–");
  });
});

describe("a running deletion", () => {
  it("ends before the next write, which stays", async () => {
    const { queue, snapshots, writes, removals, store, change, counts } = setup();
    await change("x");
    queue.saved(B2);
    queue.want("content");
    expect(counts()).toEqual([1, 1, 1]);
    await last(removals).resolve();
    expect(counts()).toEqual([2, 1, 1]);
    await last(snapshots).resolve(snap("y", B2));
    await last(writes).resolve("written");
    expect(store.record).toEqual(U("y", B2));
    expect(queue.stored).toBe(true);
  });

  it("of an undo ends before the text of the download after it", async () => {
    const { queue, snapshots, writes, removals, store, change } = setup();
    await change("x");
    queue.want("content");
    await last(snapshots).resolve(snap("base1"));
    queue.downloaded("base2", B2);
    await last(removals).resolve();
    await last(writes).resolve("written");
    expect(store.record).toEqual(D());
  });
});

describe("hold and flush", () => {
  it("a hold lets no snapshot be asked for until it ends", async () => {
    const { queue, snapshots, writes, store, counts } = setup();
    queue.hold(true);
    queue.want("content");
    queue.want("content");
    expect(counts()).toEqual([0, 0, 0]);
    queue.hold(false);
    queue.hold(false);
    expect(counts()).toEqual([1, 0, 0]);
    await last(snapshots).resolve(snap("x"));
    await last(writes).resolve("written");
    expect(store.record).toEqual(U("x"));
  });

  it("a hold doesn't delay a deletion or a downloaded text", () => {
    const a = setup();
    a.queue.hold(true);
    a.queue.saved(B2);
    expect(a.counts()).toEqual([0, 0, 1]);
    const b = setup();
    b.queue.hold(true);
    b.queue.downloaded("base2", B2);
    expect(b.counts()).toEqual([0, 1, 0]);
  });

  it("a hold takes nothing from a snapshot on its way", async () => {
    const { queue, snapshots, counts } = setup();
    queue.want("content");
    queue.hold(true);
    await last(snapshots).resolve(snap("x"));
    expect(counts()).toEqual([1, 1, 0]);
  });

  it("flush asks at once during a hold, once", async () => {
    const { queue, snapshots, writes, counts } = setup();
    queue.hold(true);
    queue.want("content");
    queue.flush();
    queue.flush();
    expect(counts()).toEqual([1, 0, 0]);
    await last(snapshots).resolve(snap("x"));
    await last(writes).resolve("written");
    queue.want("content");
    expect(counts()).toEqual([1, 1, 0]);
  });

  it("flush with an old snapshot on its way asks for the newest after it, during the hold too", async () => {
    const { queue, snapshots, counts } = setup();
    queue.want("content");
    queue.hold(true);
    queue.want("content");
    queue.flush();
    expect(counts()).toEqual([1, 0, 0]);
    await last(snapshots).resolve(snap("x"));
    expect(counts()).toEqual([2, 0, 0]);
  });

  it("flush with nothing waiting does nothing, then and later", async () => {
    const { queue, counts, change } = setup();
    queue.flush();
    expect(counts()).toEqual([0, 0, 0]);
    await change("x");
    queue.flush();
    queue.hold(true);
    queue.want("content");
    expect(counts()).toEqual([1, 1, 0]);
  });

  it("a flush before a save doesn't outlast it", async () => {
    const { queue, snapshots, removals, counts } = setup();
    queue.want("content");
    queue.hold(true);
    queue.want("content");
    queue.flush();
    queue.saved(B2);
    await last(removals).resolve();
    await last(snapshots).resolve(snap("x"));
    queue.want("content");
    expect(counts()).toEqual([1, 0, 1]);
  });
});

describe("a failing write", () => {
  it("keeps the record before and says so each time", async () => {
    const { queue, snapshots, writes, store, events, change, counts } = setup();
    await change("x");
    for (const text of ["y", "z"]) {
      queue.want("content");
      await last(snapshots).resolve(snap(text));
      await last(writes).reject();
      expect(store.record).toEqual(U("x"));
      expect(queue.stored).toBe(true);
    }
    expect(events).toEqual(["written", "failed content", "failed content"]);
    // Not again by itself.
    expect(counts()).toEqual([3, 3, 0]);
    await change("v");
    queue.want("content");
    await last(snapshots).resolve(snap("w"));
    await last(writes).reject();
    expect(events).toEqual(["written", "failed content", "failed content", "written", "failed content"]);
  });

  it("of a downloaded text says what failed, and leaves the copy of the changes", async () => {
    const { queue, writes, store, events, change } = setup();
    await change("x");
    queue.downloaded("base2", B2);
    await last(writes).reject();
    expect(store.record).toEqual(U("x"));
    expect(events).toEqual(["written", "failed downloaded"]);
    queue.want("downloaded");
    await last(writes).resolve("written");
    expect(store.record).toEqual(D());
  });

  it("is tried again by a flush, with the newest text", async () => {
    const { queue, snapshots, writes, store } = setup();
    queue.want("content");
    await last(snapshots).resolve(snap("x"));
    await last(writes).reject();
    queue.hold(true);
    queue.hold(false);
    expect(snapshots).toHaveLength(1);
    queue.flush();
    await last(snapshots).resolve(snap("y"));
    await last(writes).resolve("written");
    expect(store.record).toEqual(U("y"));
  });
});

describe("a failing deletion", () => {
  it("is silent, stays wanted and is tried again at the next job", async () => {
    const { queue, removals, store, events, change } = setup();
    await change("x");
    queue.saved(B2);
    await last(removals).reject();
    expect(store.record).toEqual(U("x"));
    expect(queue.stored).toBe(true);
    expect(removals).toHaveLength(1);
    queue.flush();
    await last(removals).reject();
    queue.want("none");
    await last(removals).resolve();
    expect(store.record).toBe("–");
    expect(removals).toHaveLength(3);
    expect(events).toEqual(["written"]);
  });

  it("of an undo is tried again by the next snapshot that says unchanged", async () => {
    const { queue, snapshots, removals, store, change } = setup();
    await change("x");
    queue.want("content");
    await last(snapshots).resolve(snap("base1"));
    await last(removals).reject();
    queue.flush();
    await last(snapshots).resolve(snap("base1"));
    await last(removals).resolve();
    expect(store.record).toBe("–");
  });

  it("is tried once more by retire, which ends either way", async () => {
    for (const how of ["resolve", "reject"] as const) {
      const { queue, removals, change } = setup();
      await change("x");
      queue.saved(B2);
      await last(removals).reject();
      const empty = queue.retire();
      expect(removals).toHaveLength(2);
      await last(removals)[how]();
      await empty;
      expect(removals).toHaveLength(2);
    }
  });

  it("gives way to a newer change", async () => {
    const { queue, snapshots, writes, removals, store, change } = setup();
    await change("x");
    queue.saved(B2);
    await last(removals).reject();
    queue.want("content");
    await last(snapshots).resolve(snap("y", B2));
    await last(writes).resolve("written");
    expect(store.record).toEqual(U("y", B2));
    expect(removals).toHaveLength(1);
  });
});

describe("a failing snapshot", () => {
  it("changes nothing and says nothing; the next job asks again", async () => {
    const { queue, snapshots, store, events, change, counts } = setup();
    await change("x");
    queue.want("content");
    await last(snapshots).reject();
    expect(store.record).toEqual(U("x"));
    expect(events).toEqual(["written"]);
    expect(counts()).toEqual([2, 1, 0]);
    queue.flush();
    expect(counts()).toEqual([3, 1, 0]);
  });

  it("that is old lets the newer one be asked for", async () => {
    const { queue, snapshots, counts } = setup();
    queue.want("content");
    queue.want("content");
    await last(snapshots).reject();
    expect(counts()).toEqual([2, 0, 0]);
  });

  it("that throws is one that rejects", async () => {
    const queue = new CopyQueue({
      snapshot: () => {
        throw new Error("no");
      },
      write: () => Promise.resolve("written"),
      remove: () => Promise.resolve(),
      removeOff: () => Promise.resolve("removed"),
      onwritten: () => undefined,
      onfailed: () => undefined,
      onoff: () => undefined, onstate: () => undefined, putBack: () => Promise.resolve("written"),
    });
    queue.want("content");
    await queue.retire();
    expect(queue.stored).toBe(false);
  });
});

describe("retire", () => {
  it("ends at once when nothing waits, and gives the same end again", async () => {
    const { queue } = setup();
    await queue.retire();
    await queue.retire();
  });

  it("waits for a running write and for what was wanted after it", async () => {
    const { queue, snapshots, writes, removals, store } = setup();
    let empty = false;
    queue.want("content");
    await last(snapshots).resolve(snap("x"));
    queue.saved(B2);
    void queue.retire().then(() => (empty = true));
    await last(writes).resolve("written");
    expect(empty).toBe(false);
    await last(removals).resolve();
    expect(empty).toBe(true);
    expect(store.record).toBe("–");
  });

  it("writes a change that waits, during a hold too", async () => {
    const { queue, snapshots, writes, store } = setup();
    queue.hold(true);
    queue.want("content");
    const empty = queue.retire();
    await last(snapshots).resolve(snap("x"));
    await last(writes).resolve("written");
    await empty;
    expect(store.record).toEqual(U("x"));
  });

  it("ends when the worker was stopped before it gave the text", async () => {
    const { queue, snapshots, change, store } = setup();
    await change("x");
    queue.want("content");
    const empty = queue.retire();
    await last(snapshots).reject();
    await empty;
    expect(store.record).toEqual(U("x"));
  });

  it("takes no later state", async () => {
    const { queue, snapshots, writes, store } = setup();
    queue.want("content");
    const empty = queue.retire();
    queue.want("none");
    await last(snapshots).resolve(snap("x"));
    await last(writes).resolve("written");
    await empty;
    expect(store.record).toEqual(U("x"));
  });
});

it("a listener that wants something gets it", async () => {
  const made = setup();
  const { queue, snapshots, writes, removals, events } = made;
  const push = events.push.bind(events);
  events.push = (event) => {
    if (event === "written") queue.want("none");
    return push(event);
  };
  queue.want("content");
  await last(snapshots).resolve(snap("x"));
  await last(writes).resolve("written");
  expect(removals).toHaveLength(1);
  await last(removals).resolve();
  expect(queue.stored).toBe(false);
});

describe("a restored copy", () => {
  const other = "1:fffffffffffffff1";
  /** What was stored: changes of the plan since revision 2, whose worker now names the text itself as its base. */
  const changes: CopyRecord = { id: "plan", text: "restored", revision: 2, fingerprint: B2.fingerprint, neverSaved: false, downloaded: false, changed: true, name: "Name", time: 5 };
  /** What the worker says of a text restored as changed. */
  const unsaved = (text: string): Snapshot => ({ text, changed: true, base: { ...B2, fingerprint: other } });
  const firstBase = { id: "plan", revision: 2, fingerprint: B2.fingerprint };
  /** An unchanged download, which the worker opens as its base. */
  const download: CopyRecord = { ...changes, text: "base2", downloaded: true, changed: false };

  const kinds: readonly [string, CopyRecord][] = [
    ["changes", changes],
    ["changes since a download", { ...changes, downloaded: true }],
    ["a plan never saved", { ...changes, neverSaved: true }],
    ["a download", download],
  ];
  const changed = async (made: Made, record: CopyRecord): Promise<void> => {
    made.queue.want("content");
    await last(made.snapshots).resolve(record === download ? snap("x", B2) : unsaved("x"));
    await last(made.writes).resolve("written");
    expect(made.store.record).toMatchObject({ text: "x", changed: true });
  };

  it.each(kinds)("%s: is stored, and nothing is asked for or pending", (_name, restored) => {
    const { queue, counts } = setup({ restored });
    expect([queue.stored, queue.pending, queue.putsBack]).toEqual([true, false, true]);
    expect(queue.hasDownload).toBe(restored === download);
    expect(counts()).toEqual([0, 0, 0]);
  });

  it("changes are written again and again with the first base", async () => {
    for (const downloaded of [false, true]) {
      const { queue, snapshots, writes } = setup({ restored: { ...changes, downloaded } });
      for (const text of ["x", "y"]) {
        queue.want("content");
        await last(snapshots).resolve(unsaved(text));
        expect(last(writes).content).toEqual({ text, base: firstBase, downloaded, changed: true });
        await last(writes).resolve("written");
      }
      // Back at the restored text, which is in no file.
      queue.want("content");
      await last(snapshots).resolve({ ...unsaved("restored"), changed: false });
      expect(last(writes).content).toEqual({ text: "restored", base: firstBase, downloaded, changed: true });
    }
  });

  it("a base whose content isn't known stays so", async () => {
    const { fingerprint, ...without } = changes;
    expect(fingerprint).toBeDefined();
    const { queue, snapshots, writes } = setup({ restored: without });
    queue.want("content");
    await last(snapshots).resolve(unsaved("x"));
    expect(last(writes).content.base).toEqual({ id: "plan", revision: 2, fingerprint: undefined });
  });

  it("a changed download has the text itself as its base, also when the fingerprint is of another format", async () => {
    for (const fingerprint of [B2.fingerprint, "0:0000000000000002"]) {
      const { queue, snapshots, writes } = setup({ restored: { ...download, fingerprint } });
      queue.want("content");
      await last(snapshots).resolve(snap("x", B2));
      expect(last(writes).content).toEqual(U("x", B2, true));
    }
  });

  it("a download back at its base is put back, with nothing deleted", async () => {
    const made = setup({ restored: download });
    await changed(made, download);
    made.queue.want("content");
    await last(made.snapshots).resolve(snap("base2", B2));
    expect(last(made.backs).copy).toBe(download);
    await last(made.backs).resolve("written");
    expect(made.removals).toHaveLength(0);
    made.queue.want("downloaded");
    await last(made.backs).resolve("written");
    expect(made.store.record).toBe(download);
  });

  it.each(kinds)("%s: Don't save puts it back as it was stored, also after changes, and then empty", async (_name, restored) => {
    for (const times of [0, 2]) {
      const made = setup({ restored });
      for (let i = 0; i < times; i += 1) await changed(made, restored);
      made.queue.discard(true);
      const empty = made.queue.retire();
      expect(last(made.backs).copy).toBe(restored);
      await last(made.backs).resolve("written");
      await empty;
      expect(made.store.record).toBe(restored);
      expect(made.removals).toHaveLength(0);
    }
  });

  it("Don't save drops a waiting change and a late answer", async () => {
    const made = setup({ restored: changes });
    made.queue.want("content");
    made.queue.discard(true);
    await last(made.snapshots).resolve(unsaved("late"));
    await last(made.backs).resolve("written");
    expect(made.store.record).toBe(changes);
    expect(made.writes).toHaveLength(0);
  });

  it.each(["reject", "refused"])("a put-back that fails leaves what is stored: %s", async (how) => {
    const made = setup({ restored: changes });
    await changed(made, changes);
    made.queue.discard(true);
    const empty = made.queue.retire();
    if (how === "reject") await last(made.backs).reject();
    else await last(made.backs).resolve("refused");
    await empty;
    expect(made.store.record).toMatchObject({ text: "x" });
    expect(made.removals).toHaveLength(0);
    expect(made.events).not.toContain("failed content");
  });

  it("Don't save when no copy is possible, or none is stored for certain: the usual rule", async () => {
    const a = setup({ restored: changes });
    a.queue.discard(false);
    expect(a.counts()).toEqual([0, 0, 1]);
    // Off deleted it, and it isn't written since.
    const b = setup({ restored: changes });
    b.queue.want("off");
    expect(b.queue.stored).toBe(false);
    await last(b.offs).resolve("removed");
    expect(b.queue.putsBack).toBe(false);
    b.queue.discard(true);
    expect(b.counts()).toEqual([0, 0, 1]);
    const c = setup({ restored: changes });
    c.queue.unsure();
    expect([c.queue.stored, c.queue.putsBack]).toEqual([false, false]);
    c.queue.discard(true);
    expect(c.counts()).toEqual([0, 0, 1]);
    // The text of the download is in memory.
    const d = setup({ restored: download });
    d.queue.unsure();
    d.queue.discard(true);
    expect(last(d.backs).copy).toBe(download);
    // A put-back that isn't taken deletes nothing.
    await last(d.backs).resolve("refused");
    expect(d.removals).toHaveLength(0);
    expect(d.store.record).toBe(download);
  });

  it("Don't save after the copy was deleted and written again puts it back", async () => {
    const made = setup({ restored: changes });
    made.queue.want("off");
    await last(made.offs).resolve("removed");
    await changed(made, changes);
    made.queue.discard(true);
    await last(made.backs).resolve("written");
    expect(made.store.record).toBe(changes);
  });

  it.each(kinds)("%s: a save through a handle deletes it, and the usual rules hold", async (_name, restored) => {
    const made = setup({ restored });
    await changed(made, restored);
    made.queue.saved(B3);
    await last(made.removals).resolve();
    expect(made.store.record).toBe("–");
    expect([made.queue.putsBack, made.queue.hasDownload]).toEqual([false, false]);
    await made.change("y", B3);
    expect(made.store.record).toEqual(U("y", B3));
    made.queue.want("content");
    await last(made.snapshots).resolve(snap("base3", B3));
    await last(made.removals).resolve();
    expect(made.store.record).toBe("–");
    await made.change("z", B3);
    made.queue.discard(true);
    await last(made.removals).resolve();
    expect(made.backs).toHaveLength(0);
  });

  it.each(kinds)("%s: a save by download makes the downloaded text the copy, and the usual rules hold", async (_name, restored) => {
    const made = setup({ restored });
    await made.download(B3);
    expect([made.queue.putsBack, made.queue.hasDownload]).toEqual([false, true]);
    await made.change("y", B3);
    expect(made.store.record).toEqual(U("y", B3, true));
    made.queue.discard(true);
    await last(made.writes).resolve("written");
    expect(made.store.record).toEqual(D(B3));
    expect(made.backs).toHaveLength(0);
  });

  it.each(kinds)("%s: a save the page doesn't know of yet deletes nothing and takes no base of the copy", async (_name, restored) => {
    const { queue, snapshots, writes, removals, counts } = setup({ restored });
    queue.want("content");
    await last(snapshots).resolve(snap("base3", B3));
    expect(counts()).toEqual([1, 0, 0]);
    queue.want("content");
    await last(snapshots).resolve(snap("base3", B3));
    expect(removals).toHaveLength(0);
    queue.want("content");
    await last(snapshots).resolve(snap("x", B3));
    expect(last(writes).content).toEqual(U("x", B3));
  });

  it("the successor keeps the base and what Don't save puts back, once it has a copy", async () => {
    const before = setup({ restored: { ...changes, downloaded: true } });
    const made = setup({ before: before.queue });
    expect([made.queue.stored, made.queue.putsBack]).toEqual([false, false]);
    made.queue.want("content");
    await last(made.snapshots).resolve(unsaved("x"));
    expect(last(made.writes).content).toEqual({ text: "x", base: firstBase, downloaded: true, changed: true });
    await last(made.writes).resolve("written");
    expect(made.queue.putsBack).toBe(true);
  });
});

describe("stored and pending", () => {
  const state = ({ queue }: Made): [boolean, boolean] => [queue.stored, queue.pending];

  it("pending until the wanted state is reached, also while it fails", async () => {
    const made = setup();
    expect(state(made)).toEqual([false, false]);
    made.queue.want("content");
    expect(state(made)).toEqual([false, true]);
    await last(made.snapshots).resolve(snap("x"));
    expect(state(made)).toEqual([false, true]);
    await last(made.writes).resolve("written");
    expect(state(made)).toEqual([true, false]);
    made.queue.want("content");
    await last(made.snapshots).reject();
    expect(state(made)).toEqual([true, true]);
    made.queue.flush();
    await last(made.snapshots).resolve(snap("y"));
    await last(made.writes).reject();
    expect(state(made)).toEqual([true, true]);
  });

  it("a refused write leaves the store behind", async () => {
    const made = setup();
    await made.change("x");
    made.queue.want("content");
    await last(made.snapshots).resolve(snap("y"));
    await last(made.writes).resolve("refused");
    expect(state(made)).toEqual([true, true]);
    await made.change("z");
    expect(state(made)).toEqual([true, false]);
  });

  it("during a deletion nothing is stored for certain, and one that fails leaves it stored", async () => {
    const made = setup();
    await made.change("x");
    made.queue.want("none");
    expect(state(made)).toEqual([false, true]);
    await last(made.removals).reject();
    expect(state(made)).toEqual([true, true]);
    await made.change("y");
    expect(state(made)).toEqual([true, false]);
    made.queue.want("off");
    expect(state(made)).toEqual([false, true]);
    await last(made.offs).resolve("on");
    expect(state(made)).toEqual([true, false]);
  });

  it("an off that finds the switch on says nothing of a copy that wasn't there for certain", async () => {
    const made = setup();
    made.queue.want("off");
    await last(made.offs).resolve("on");
    expect(state(made)).toEqual([false, false]);
  });

  it("what another tab may have done during a deletion isn't forgotten", async () => {
    for (const how of ["reject", "on"]) {
      const made = setup();
      await made.change("x");
      made.queue.want(how === "on" ? "off" : "none");
      made.queue.unsure();
      if (how === "on") await last(made.offs).resolve("on");
      else await last(made.removals).reject();
      expect(made.queue.stored).toBe(false);
    }
  });

  it("a deletion that an answer starts is told at once", async () => {
    const told: boolean[] = [];
    const made: Made = setup({ onstate: () => told.push(made.queue.stored) });
    await made.change("x");
    made.queue.want("content");
    await last(made.snapshots).resolve(snap("base1"));
    expect(made.removals).toHaveLength(1);
    expect(told.at(-1)).toBe(false);
  });

  it("each change is told", async () => {
    const told: [boolean, boolean][] = [];
    const made: Made = setup({ onstate: () => told.push(state(made)) });
    await made.change("x");
    made.queue.saved(B2);
    await last(made.removals).resolve();
    const changes = told.filter((now, i) => String(now) !== String(told[i - 1]));
    expect(changes).toEqual([[false, true], [true, false], [false, true], [false, false]]);
  });
});

describe("a restored copy whose original stays under another copyId", () => {
  const changes: CopyRecord = { id: "plan", text: "restored", revision: 2, fingerprint: B2.fingerprint, neverSaved: false, downloaded: true, changed: true, name: "Name", time: 5 };
  const download: CopyRecord = { ...changes, text: "base2", changed: false };
  const unsaved = (text: string): Snapshot => ({ text, changed: true, base: { ...B2, fingerprint: "1:fffffffffffffff1" } });

  it.each([["changes", changes], ["a download", download]])("%s: nothing is stored or kept of its own", (_name, restored) => {
    const { queue, counts } = setup({ restored, original: true });
    expect([queue.stored, queue.putsBack, queue.hasDownload]).toEqual([false, false, false]);
    expect(counts()).toEqual([0, 0, 0]);
  });

  it("the original's text isn't kept", async () => {
    setFlagsFromString("--expose-gc");
    const collect = runInNewContext("gc") as () => void;
    const queueOf = (original: boolean): readonly [CopyQueue, WeakRef<CopyRecord>] => {
      const restored = { ...changes };
      return [new CopyQueue({} as CopyQueueDeps, restored, original), new WeakRef(restored)];
    };
    const [other, text] = queueOf(true);
    const [own, kept] = queueOf(false);
    await new Promise<void>((resolve) => setTimeout(resolve));
    collect();
    expect(text.deref()).toBeUndefined();
    expect(kept.deref()).toEqual(changes);
    expect([other.putsBack, own.putsBack]).toEqual([false, true]);
  });

  it("changes are written with the first base, and Don't save deletes them", async () => {
    const made = setup({ restored: changes, original: true });
    made.queue.want("content");
    await last(made.snapshots).resolve(unsaved("x"));
    expect(last(made.writes).content).toEqual({ text: "x", base: { id: "plan", revision: 2, fingerprint: B2.fingerprint }, downloaded: true, changed: true });
    await last(made.writes).resolve("written");
    expect([made.queue.stored, made.queue.putsBack]).toEqual([true, false]);
    made.queue.discard(true);
    await last(made.removals).resolve();
    expect(made.store.record).toBe("–");
    expect(made.backs).toHaveLength(0);
  });

  it("a download back at its base is deleted", async () => {
    const made = setup({ restored: download, original: true });
    made.queue.want("content");
    await last(made.snapshots).resolve(snap("x", B2));
    await last(made.writes).resolve("written");
    made.queue.want("content");
    await last(made.snapshots).resolve(snap("base2", B2));
    await last(made.removals).resolve();
    expect(made.store.record).toBe("–");
    expect(made.backs).toHaveLength(0);
  });
});
