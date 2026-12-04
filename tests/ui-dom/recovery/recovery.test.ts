// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { LIMITS } from "../../../src/engine/file/limits.ts";
import type { SeenPlan } from "../../../src/ui/files/revisions.ts";
import type { AcceptedPlan } from "../../../src/ui/recovery/recovery.svelte.ts";
import { Copies } from "../../../src/ui/recovery/copies.ts";
import type { CopyRecord } from "../../../src/ui/recovery/record.ts";
import { wrap } from "../../../src/ui/storage/records.ts";
import type { Store } from "../../../src/ui/storage/store.ts";
import { EngineError } from "../../../src/ui/worker/client.ts";
import type { PlanIdentity, Snapshot, Written } from "../../../src/ui/worker/protocol.ts";
import { FakeStore } from "../../ui/storage/fake-store.ts";
import { FakeLocks, makeRecovery, settle, type RecoverySetup } from "./fakes.ts";

const print = (revision: number): string => `1:000000000000000${String(revision)}`;
const base = (revision: number, id = "plan"): PlanIdentity => ({ id, revision, fingerprint: print(revision) });

/** A plan with its worker: `text` is what is on screen, unchanged while it is the base's. */
class FakePlan {
  base: PlanIdentity;
  saved: string;
  text: string;
  unsaved: boolean;
  dead = false;
  asked = 0;
  gate: Promise<void> = Promise.resolve();
  readonly kind: AcceptedPlan["kind"];
  readonly whole: boolean;
  constructor(kind: AcceptedPlan["kind"], whole = true, revision = 1) {
    this.kind = kind;
    this.whole = whole;
    this.base = base(revision);
    this.saved = this.text = `base${String(revision)}`;
    this.unsaved = kind === "new" || !whole;
  }
  get changed(): boolean {
    return this.unsaved || this.text !== this.saved;
  }
  readonly accepted = (): AcceptedPlan => {
    const seen: SeenPlan = { ...this.base, fingerprint: this.whole ? this.base.fingerprint : undefined };
    return { kind: this.kind, whole: this.whole, plan: Promise.resolve(seen), name: () => "Name", snapshot: () => this.snapshot() };
  };
  async snapshot(): Promise<Snapshot> {
    this.asked += 1;
    const snapshot = { text: this.text, changed: this.changed, base: this.base };
    await this.gate;
    if (this.dead) throw new Error("dead");
    return snapshot;
  }
  /** A save of what is on screen, committed. */
  commit(id = this.base.id): Written {
    this.base = base(this.base.revision + 1, id);
    this.saved = this.text;
    this.unsaved = false;
    return { text: this.text, fileId: id, revision: this.base.revision, fingerprint: this.base.fingerprint, token: 1 };
  }
}

function setup(plan = new FakePlan("opened"), options: RecoverySetup = {}) {
  const made = makeRecovery(options);
  const { recovery, frame } = made;
  recovery.accepted(plan.accepted());
  const change = async (text: string): Promise<void> => {
    plan.text = text;
    recovery.changed(plan.changed);
    await frame();
  };
  const download = async (id?: string): Promise<void> => {
    recovery.saved(plan.commit(id), { downloaded: true, changed: false });
    await frame();
  };
  const handle = async (id?: string): Promise<void> => {
    recovery.saved(plan.commit(id), { downloaded: false, changed: false });
    await frame();
  };
  const leave = async (): Promise<void> => {
    await recovery.leave(false);
    await settle();
  };
  return { ...made, plan, change, download, handle, leave };
}
type Made = ReturnType<typeof setup>;

const U = (text: string, revision = 1, extra: Partial<CopyRecord> = {}): CopyRecord => ({
  id: "plan", text, revision, fingerprint: print(revision), neverSaved: false, downloaded: false, changed: true, name: "Name", time: 1000, ...extra,
});
const D = (text: string, revision = 2): CopyRecord => U(text, revision, { downloaded: true, changed: false });
const without = (copy: CopyRecord): CopyRecord => {
  const { fingerprint, ...rest } = copy;
  expect(fingerprint).toBeDefined();
  return rest;
};
const COPY = "restlos-copy:copy1";

/** The table's columns with a change on screen, "w" saved by a download before in the third. */
const columns: Record<string, { make: () => Promise<Made>; copy: CopyRecord; discarded: CopyRecord | undefined }> = {
  "never saved": {
    make: async () => { const made = setup(new FakePlan("new")); await made.frame(); await made.change("x"); return made; },
    copy: U("x", 1, { neverSaved: true }),
    discarded: undefined,
  },
  "opened": {
    make: async () => { const made = setup(); await made.change("x"); return made; },
    copy: U("x"),
    discarded: undefined,
  },
  "saved through a handle": {
    make: async () => { const made = setup(); await made.change("w"); await made.handle(); await made.change("x"); return made; },
    copy: U("x", 2),
    discarded: undefined,
  },
  "downloaded": {
    make: async () => { const made = setup(); await made.change("w"); await made.download(); await made.change("x"); return made; },
    copy: U("x", 2, { downloaded: true }),
    discarded: D("w"),
  },
  "opened without parts": {
    make: async () => { const made = setup(new FakePlan("opened", false)); await made.change("x"); return made; },
    copy: without(U("x")),
    discarded: undefined,
  },
};
const each = Object.entries(columns);

describe("a plan appears", () => {
  it("a new plan writes its copy at once", async () => {
    const { frame, record, fakeLocks } = setup(new FakePlan("new"));
    await frame();
    expect(record()).toEqual(U("base1", 1, { neverSaved: true }));
    expect(fakeLocks.held.map(({ name }) => name)).toEqual([COPY, "restlos-plan:plan"]);
  });

  it.each([["opened", true], ["opened without parts", false]])("%s: the locks and no copy", async (_name, whole) => {
    const { frame, record, plan, fakeLocks, recovery } = setup(new FakePlan("opened", whole));
    await frame();
    recovery.hidden();
    await settle();
    expect(record()).toBeUndefined();
    expect(plan.asked).toBe(0);
    expect(fakeLocks.held.map(({ name }) => name)).toEqual([COPY, "restlos-plan:plan"]);
  });

  it("the example: no lock, and no copy of its changes", async () => {
    const { change, store, plan, fakeLocks, leave, recovery } = setup(new FakePlan("example"));
    await change("x");
    recovery.dontSave();
    await leave();
    expect(store.records.recovery.size).toBe(0);
    expect(plan.asked).toBe(0);
    expect(fakeLocks.held).toEqual([]);
  });

  it.each([["handle", undefined], ["download", D("x")]] as const)("the example saved as own file by %s has its locks and is a plan like others", async (how, copy) => {
    const made = setup(new FakePlan("example"));
    await made.change("x");
    await made[how]("own");
    expect(made.record()).toEqual(copy === undefined ? undefined : { ...copy, id: "own" });
    expect(made.fakeLocks.held.map(({ name }) => name).sort()).toEqual([COPY, "restlos-plan:own"]);
    await made.change("y");
    expect(made.record()).toEqual(U("y", 2, { id: "own", downloaded: how === "download" }));
  });
});

describe.each(each)("%s, changed", (_name, { make, copy, discarded }) => {
  it("the copy holds the change", async () => {
    const { record } = await make();
    expect(record()).toEqual(copy);
  });

  it("a change and the page hidden: written at once, during a hold too", async () => {
    const { recovery, plan, record, page } = await make();
    recovery.hold(true);
    page.now = 2000;
    plan.text = "y";
    recovery.changed(true);
    await settle();
    expect(record()).toEqual(copy);
    recovery.hidden();
    await settle();
    expect(record()).toEqual({ ...copy, text: "y", time: 2000 });
  });

  it("a save through a handle deletes it", async () => {
    const { handle, record } = await make();
    await handle();
    expect(record()).toBeUndefined();
  });

  it("a save by download makes it the downloaded text", async () => {
    const { download, record, plan } = await make();
    await download();
    expect(record()).toEqual(D("x", plan.base.revision));
  });

  it("Save as keeps the copyId and moves the plan's lock", async () => {
    const { download, record, store, fakeLocks, change, plan } = await make();
    await download("other");
    expect([...store.records.recovery.keys()]).toEqual(["copy1"]);
    expect(record()).toMatchObject({ id: "other", changed: false });
    expect(fakeLocks.held.map(({ name }) => name).sort()).toEqual([COPY, "restlos-plan:other"]);
    await change("z");
    expect(record()).toEqual(U("z", plan.base.revision, { id: "other", downloaded: true }));
  });

  it("Don't save, then left", async () => {
    const { recovery, leave, record, fakeLocks, plan } = await make();
    const { asked } = plan;
    recovery.dontSave();
    await leave();
    expect(record()).toEqual(discarded);
    expect(plan.asked).toBe(asked);
    expect(fakeLocks.held).toEqual([]);
  });

  it("Don't save, then something that keeps the plan", async () => {
    const { recovery, leave, record, fakeLocks } = await make();
    recovery.dontSave();
    recovery.keep();
    await leave();
    expect(record()).toEqual(copy);
    expect(fakeLocks.held).toEqual([]);
  });

  it("left without a mark", async () => {
    const { leave, record, fakeLocks } = await make();
    await leave();
    expect(record()).toEqual(copy);
    expect(fakeLocks.held).toEqual([]);
  });

  it("a dead worker, then Don't save and left", async () => {
    const { recovery, plan, leave, record, fakeLocks } = await make();
    plan.dead = true;
    recovery.died();
    recovery.dontSave();
    await leave();
    expect(record()).toEqual(copy);
    expect(fakeLocks.held).toEqual([]);
  });

  it("a write that fails leaves the copy before", async () => {
    const { store, change, record, recovery, page } = await make();
    store.failRun = true;
    await change("y");
    expect(record()).toEqual(copy);
    expect(recovery.failed).toBe(true);
    store.failRun = false;
    page.now = 3000;
    await change("z");
    expect(record()).toEqual({ ...copy, text: "z", time: 3000 });
    expect(recovery.failed).toBe(false);
  });

  it("a deletion that fails is tried again", async () => {
    const { store, handle, record, leave } = await make();
    store.failRun = true;
    await handle();
    expect(record()).toEqual(copy);
    store.failRun = false;
    await leave();
    expect(record()).toBeUndefined();
  });
});

describe("back to the base", () => {
  it("an opened file's deletes the copy", async () => {
    const { change, record } = await columns.opened!.make();
    await change("base1");
    expect(record()).toBeUndefined();
  });

  it("a handle's deletes the copy", async () => {
    const { change, record } = await columns["saved through a handle"]!.make();
    await change("w");
    expect(record()).toBeUndefined();
  });

  it("a download's puts the downloaded text", async () => {
    const { change, record } = await columns.downloaded!.make();
    await change("w");
    expect(record()).toEqual(D("w"));
  });

  it("a file's opened without parts keeps the copy", async () => {
    const { change, record } = await columns["opened without parts"]!.make();
    await change("base1");
    expect(record()).toEqual(without(U("base1")));
  });
});

describe("a plan left unchanged", () => {
  it("has no copy, or the download's", async () => {
    const opened = setup();
    await opened.leave();
    expect(opened.record()).toBeUndefined();
    const downloaded = setup();
    await downloaded.change("w");
    await downloaded.download();
    await downloaded.leave();
    expect(downloaded.record()).toEqual(D("w"));
    expect(downloaded.fakeLocks.held).toEqual([]);
  });
});

describe("Don't save", () => {
  it("counts for no change after it, also one that arrives late", async () => {
    const { recovery, plan, leave, record } = await columns.opened!.make();
    recovery.dontSave();
    plan.text = "y";
    recovery.changed(true);
    await leave();
    expect(record()).toEqual(U("y"));
  });

  it("counts for no plan after a save", async () => {
    const { recovery, handle, leave, change, record } = await columns.opened!.make();
    recovery.dontSave();
    await handle();
    await change("y");
    await leave();
    expect(record()).toEqual(U("y", 2));
  });

  it.each([true, false])("counts for no plan that changed during its save, downloaded: %s", async (downloaded) => {
    const { recovery, plan, leave, record, frame } = await columns.opened!.make();
    const written = plan.commit();
    plan.text = "y";
    recovery.dontSave();
    recovery.saved(written, { downloaded, changed: true });
    await frame();
    expect(record()).toEqual(U("y", 2, { downloaded }));
    await leave();
    expect(record()).toEqual(U("y", 2, { downloaded }));
  });

  it("counts for no other plan", async () => {
    const { recovery, leave, store, frame } = await columns.opened!.make();
    recovery.dontSave();
    await leave();
    const next = new FakePlan("new");
    recovery.accepted(next.accepted());
    await frame();
    await leave();
    expect([...store.records.recovery.keys()]).toEqual(["copy2"]);
  });

  it("without a plan does nothing", async () => {
    const { recovery } = makeRecovery();
    recovery.dontSave();
    recovery.keep();
    recovery.changed(true);
    recovery.died();
    recovery.hidden();
    recovery.shown(true);
    recovery.hold(true);
    expect(recovery.leave(true)).toBeUndefined();
    await settle();
  });
});

describe("a plan left with a change that waits", () => {
  it("writes it, and asks for its worker until then", async () => {
    const { recovery, plan, record, fakeLocks } = setup();
    await settle();
    recovery.hold(true);
    plan.text = "x";
    recovery.changed(true);
    const left = recovery.leave(false);
    expect(left).toBeInstanceOf(Promise);
    await left;
    await settle();
    expect(record()).toEqual(U("x"));
    expect(fakeLocks.held).toEqual([]);
  });

  it("takes a change that is in flight with it", async () => {
    const { recovery, plan, record } = setup();
    await settle();
    plan.text = "x";
    await recovery.leave(true);
    expect(record()).toEqual(U("x"));
  });

  it("drops one in flight that Don't save came after", async () => {
    const { recovery, plan, record } = await columns.opened!.make();
    recovery.dontSave();
    plan.text = "y";
    expect(recovery.leave(true)).toBeUndefined();
    await settle();
    expect(record()).toBeUndefined();
  });

  it("needs no worker when nothing waits", async () => {
    const { recovery } = await columns.opened!.make();
    expect(recovery.leave(false)).toBeUndefined();
  });

  it("keeps the name it had", async () => {
    const made = makeRecovery();
    const plan = new FakePlan("opened");
    let name = "before";
    made.recovery.accepted({ ...plan.accepted(), name: () => name });
    await settle();
    plan.text = "x";
    made.recovery.changed(true);
    const left = made.recovery.leave(false);
    name = "after";
    await left;
    expect(made.record()).toEqual(U("x", 1, { name: "before" }));
  });
});

describe("a dead worker", () => {
  it("leaves a deletion that failed before undone", async () => {
    const { store, recovery, plan, change, record, leave } = await columns.opened!.make();
    store.failRun = true;
    await change("base1");
    store.failRun = false;
    plan.dead = true;
    recovery.died();
    recovery.dontSave();
    await leave();
    expect(record()).toEqual(U("x"));
  });

  it("leaves the deletion of a save undone that failed before", async () => {
    const { store, recovery, plan, handle, record, leave } = await columns.opened!.make();
    store.failRun = true;
    await handle();
    store.failRun = false;
    plan.dead = true;
    recovery.died();
    await leave();
    expect(record()).toEqual(U("x"));
  });

  it("has no say over the next plan", async () => {
    const { recovery, plan, leave, frame, record, store } = await columns.opened!.make();
    plan.dead = true;
    recovery.died();
    await leave();
    const next = new FakePlan("new");
    recovery.accepted(next.accepted());
    await frame();
    expect(record("copy2")).toBeDefined();
    recovery.dontSave();
    await leave();
    expect([...store.records.recovery.keys()]).toEqual(["copy1"]);
  });
});

describe("a late answer of the worker", () => {
  it.each(["handle", "download"] as const)("asked for before a save by %s changes nothing", async (how) => {
    const made = setup();
    let open = (): void => undefined;
    made.plan.gate = new Promise((resolve) => (open = resolve));
    await made.change("x");
    expect(made.plan.asked).toBe(1);
    await made[how]();
    open();
    await made.frame();
    expect(made.record()).toEqual(how === "handle" ? undefined : D("x"));
  });

  it("asked for before Don't save brings nothing back", async () => {
    const { plan, change, recovery, leave, record, store } = setup();
    let open = (): void => undefined;
    plan.gate = new Promise((resolve) => (open = resolve));
    await change("x");
    recovery.dontSave();
    await leave();
    open();
    await settle();
    expect(record()).toBeUndefined();
    expect(store.records.recovery.size).toBe(0);
  });

  it("asked for before the switch went off brings nothing back", async () => {
    const { plan, change, copies, record, store } = setup();
    await settle();
    let open = (): void => undefined;
    plan.gate = new Promise((resolve) => (open = resolve));
    await change("x");
    store.records.settings.set("recovery", wrap(false));
    copies.switched(false);
    open();
    await settle();
    expect(record()).toBeUndefined();
  });
});

describe("a text the worker can't give", () => {
  const refuse = async (error: Error) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const made = setup();
    made.plan.gate = Promise.reject(error);
    made.plan.gate.catch(() => undefined);
    await made.change("x");
    const logged = log.mock.calls.map(([first]) => first as unknown);
    log.mockRestore();
    return { ...made, logged };
  };

  it("an error of its own is a failed copy, and logged", async () => {
    const error = new EngineError("no text", undefined);
    const { recovery, record, logged, plan, change } = await refuse(error);
    expect(recovery.failed).toBe(true);
    expect(logged).toEqual([error]);
    expect(record()).toBeUndefined();
    plan.gate = Promise.resolve();
    await change("y");
    expect(recovery.failed).toBe(false);
    expect(record()).toEqual(U("y"));
  });

  it("a death or a stop is none", async () => {
    const { recovery, logged } = await refuse(new Error("The engine was stopped"));
    expect(recovery.failed).toBe(false);
    expect(logged).toEqual([]);
  });
});

describe("when the text is asked for", () => {
  it("a frame after the change, and not during a hold", async () => {
    const { plan, recovery, frame } = setup();
    await settle();
    plan.text = "x";
    recovery.changed(true);
    await settle();
    expect(plan.asked).toBe(0);
    recovery.hold(true);
    await frame();
    expect(plan.asked).toBe(0);
    recovery.hold(false);
    await settle();
    expect(plan.asked).toBe(1);
  });

  it("at once while the page is hidden", async () => {
    const { plan, recovery, page, record } = setup();
    await settle();
    page.hidden = true;
    recovery.hold(true);
    plan.text = "x";
    recovery.changed(true);
    await settle();
    expect(record()).toEqual(U("x"));
  });

  it("once for changes within a frame", async () => {
    const { plan, recovery, frame, record } = setup();
    await settle();
    for (const text of ["x", "y", "z"]) {
      plan.text = text;
      recovery.changed(true);
    }
    await frame();
    expect(plan.asked).toBe(1);
    expect(record()).toEqual(U("z"));
  });

  it("a hold from before lasts for the next plan", async () => {
    const { recovery, leave, frame } = setup();
    recovery.hold(true);
    await leave();
    const next = new FakePlan("new");
    recovery.accepted(next.accepted());
    await frame();
    expect(next.asked).toBe(0);
    recovery.hold(false);
    await settle();
    expect(next.asked).toBe(1);
  });
});

describe("the switch", () => {
  const stored = (on: boolean): FakeStore => {
    const store = new FakeStore();
    store.records.settings.set("recovery", wrap(on));
    return store;
  };

  it("off at the start: no copy", async () => {
    const store = stored(false);
    const { change, record, recovery, follows } = setup(new FakePlan("opened"), { store });
    await change("x");
    expect(record()).toBeUndefined();
    expect(recovery.available).toBe(true);
    expect(recovery.switchState).toBe("off");
    expect(recovery.failed).toBe(false);
    expect(follows).toEqual([false]);
  });

  it("off deletes, and on again writes what is due", async () => {
    for (const [name, { make, copy, discarded }] of each) {
      const made = await make();
      made.store.records.settings.set("recovery", wrap(false));
      made.store.records.recovery.clear();
      made.copies.switched(false);
      await made.frame();
      made.store.records.settings.set("recovery", wrap(true));
      made.copies.switched(true);
      await made.frame();
      expect(made.record(), name).toEqual(copy);
      if (discarded === undefined) continue;
      // Unchanged since the download.
      await made.change("w");
      made.store.records.settings.set("recovery", wrap(false));
      made.copies.switched(false);
      await made.frame();
      expect(made.record(), name).toBeUndefined();
      made.store.records.settings.set("recovery", wrap(true));
      made.copies.switched(true);
      await made.frame();
      expect(made.record(), name).toEqual(discarded);
    }
  });

  it("on again with an unchanged file: no copy, also without parts before its first change", async () => {
    for (const whole of [true, false]) {
      const { copies, frame, record, plan } = setup(new FakePlan("opened", whole));
      copies.switched(false);
      await frame();
      copies.switched(true);
      await frame();
      expect(record()).toBeUndefined();
      expect(plan.asked).toBe(0);
    }
  });

  it("a download while it is off keeps its text for later", async () => {
    const store = stored(false);
    const { change, download, record, copies, frame } = setup(new FakePlan("opened"), { store });
    await change("w");
    await download();
    expect(record()).toBeUndefined();
    store.records.settings.set("recovery", wrap(true));
    copies.switched(true);
    await frame();
    expect(record()).toEqual(D("w"));
  });

  it("turned off in a tab that tells nobody: the next change finds it, and on again too", async () => {
    const { store, change, record, recovery, follows, frame } = await columns.opened!.make();
    store.records.settings.set("recovery", wrap(false));
    store.records.recovery.clear();
    await change("y");
    expect(record()).toBeUndefined();
    expect(recovery.switchState).toBe("off");
    expect(follows).toEqual([true, false]);
    store.records.settings.set("recovery", wrap(true));
    await change("z");
    await frame();
    expect(record()).toEqual(U("z"));
    expect(follows).toEqual([true, false, true]);
  });

  it("of a newer app found by a write: the copy stays, and Don't save deletes it", async () => {
    for (const name of ["opened", "downloaded"]) {
      for (const known of [true, false]) {
        const { store, change, record, recovery, leave } = await columns[name]!.make();
        const before = record();
        store.records.settings.set("recovery", { schema: 99, app: "9", value: 1 });
        if (known) {
          await change("y");
          expect(recovery.switchState).toBe("newer");
        }
        expect(record()).toEqual(before);
        recovery.dontSave();
        await leave();
        expect(record(), name).toBeUndefined();
      }
    }
  });

  /** Another tab, whose messages this test brings. */
  const tab = async (store: FakeStore): Promise<Copies> => {
    const copies = new Copies(Promise.resolve(store));
    await copies.ready;
    return copies;
  };

  it.each(["on", "off"])("another tab's off that arrives after this tab's later on, %s before: the copy stays, or comes back", async (before) => {
    for (const { make, copy } of Object.values(columns)) {
      const made = await make();
      const other = await tab(made.store);
      if (before === "off") {
        made.store.records.settings.set("recovery", wrap(false));
        made.copies.switched(false);
        await made.frame();
        expect(made.record()).toBeUndefined();
      }
      await other.off(new Set(["copy1"]));
      await made.copies.on();
      await made.frame();
      if (before === "off") expect(made.record()).toEqual(copy);
      made.follows.length = 0;
      made.copies.switched(false);
      await made.frame();
      expect(made.record()).toEqual(copy);
      expect(made.recovery.switchState).toBe("on");
      expect(made.follows).toEqual([false, true]);
    }
  });

  it("another tab's off that came and arrives before this tab's on", async () => {
    const made = await columns.opened!.make();
    const other = await tab(made.store);
    await other.off(new Set(["copy1"]));
    made.copies.switched(false);
    await made.frame();
    expect(made.record()).toBeUndefined();
    await made.copies.on();
    await made.frame();
    expect(made.record()).toEqual(U("x"));
    expect(made.recovery.switchState).toBe("on");
  });

  it("another tab's on that arrives after this tab's later off: no copy", async () => {
    const made = await columns.opened!.make();
    const other = await tab(made.store);
    await other.on();
    await made.copies.off(new Set(["copy1"]));
    await made.frame();
    made.copies.switched(true);
    await made.frame();
    expect(made.record()).toBeUndefined();
    expect(made.recovery.switchState).toBe("off");
    expect(made.follows.at(-1)).toBe(false);
  });

  it("off ends a failure", async () => {
    const { store, change, copies, recovery } = await columns.opened!.make();
    store.failRun = true;
    await change("y");
    expect(recovery.failed).toBe(true);
    copies.switched(false);
    expect(recovery.failed).toBe(false);
  });

  it("of a newer app: nothing is written or asked for", async () => {
    const store = new FakeStore();
    store.records.settings.set("recovery", { schema: 99, app: "9", value: 1 });
    const { change, download, record, plan, recovery, follows } = setup(new FakePlan("opened"), { store });
    await change("x");
    await download();
    expect(recovery.switchState).toBe("newer");
    expect(record()).toBeUndefined();
    expect(plan.asked).toBe(0);
    expect(follows).toEqual([]);
  });
});

describe("the storage", () => {
  it("that opens late gets what was changed meanwhile", async () => {
    let open: (store: Store) => void = () => undefined;
    const store = new FakeStore();
    const made = setup(new FakePlan("opened"), { store, opening: new Promise<Store>((resolve) => (open = resolve)) });
    await made.change("x");
    expect(made.recovery.available).toBe(false);
    expect(made.recovery.failed).toBe(false);
    expect(made.plan.asked).toBe(0);
    open(store);
    await made.frame();
    expect(made.recovery.available).toBe(true);
    expect(made.record()).toEqual(U("x"));
  });

  it("that opens late gets a download of before", async () => {
    let open: (store: Store) => void = () => undefined;
    const store = new FakeStore();
    const made = setup(new FakePlan("opened"), { store, opening: new Promise<Store>((resolve) => (open = resolve)) });
    await made.change("x");
    await made.download();
    open(store);
    await made.frame();
    expect(made.record()).toEqual(D("x"));
  });

  it("that isn't there: nothing is asked for, and nothing fails", async () => {
    const error = vi.spyOn(console, "error");
    const made = setup(new FakePlan("new"), { opening: Promise.resolve({ unavailable: "missing" }) });
    await made.change("x");
    await made.download();
    await made.change("y");
    await made.handle();
    made.recovery.dontSave();
    await made.leave();
    expect(made.plan.asked).toBe(0);
    expect(made.recovery.failed).toBe(false);
    expect(made.recovery.available).toBe(false);
    expect(made.fakeLocks.held).toEqual([]);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("that is lost with a changed plan is a failed copy", async () => {
    const { store, recovery, frame, change, plan } = await columns.opened!.make();
    store.lose();
    await frame();
    expect(recovery.available).toBe(false);
    expect(recovery.failed).toBe(true);
    const { asked } = plan;
    await change("y");
    expect(plan.asked).toBe(asked);
  });

  it.each(["opened", "saved"])("that is lost with an unchanged plan, %s, is none, until its first change", async (how) => {
    const { store, recovery, frame, change, handle } = setup();
    await settle();
    if (how === "saved") {
      await change("x");
      await handle();
    }
    store.lose();
    await frame();
    expect(recovery.failed).toBe(false);
    await change("y");
    expect(recovery.failed).toBe(true);
  });
});

describe("the failed copy to be told", () => {
  it("once, also for later plans, and again after a write that worked", async () => {
    const { store, change, recovery, frame, leave } = await columns.opened!.make();
    expect(recovery.failureDue).toBe(false);
    store.failRun = true;
    await change("y");
    expect(recovery.failureDue).toBe(true);
    await change("z");
    expect(recovery.failureDue).toBe(true);
    recovery.failureTold();
    expect(recovery.failureDue).toBe(false);
    await change("a");
    expect(recovery.failureDue).toBe(false);
    expect(recovery.failed).toBe(true);
    await leave();
    const next = new FakePlan("opened");
    recovery.accepted(next.accepted());
    next.text = "b";
    recovery.changed(true);
    await frame();
    expect(recovery.failureDue).toBe(false);
    store.failRun = false;
    next.text = "c";
    recovery.changed(true);
    await frame();
    expect(recovery.failed).toBe(false);
    store.failRun = true;
    next.text = "d";
    recovery.changed(true);
    await frame();
    expect(recovery.failureDue).toBe(true);
  });

  it.each(["a save through a handle", "leaving"])("ends with %s, and the next plan begins without it", async (how) => {
    const { store, change, recovery, handle, leave, frame } = await columns.opened!.make();
    store.failRun = true;
    await change("y");
    recovery.failureTold();
    expect(recovery.failed).toBe(true);
    if (how === "leaving") await leave();
    else {
      store.failRun = false;
      await handle();
    }
    expect(recovery.failed).toBe(false);
    expect(recovery.keepsCopies).toBe(true);
    store.failRun = true;
    if (how === "leaving") {
      const next = new FakePlan("new");
      recovery.accepted(next.accepted());
      expect(recovery.keepsCopies).toBe(true);
      await frame();
      recovery.changed(true);
      await frame();
      expect(recovery.failed).toBe(true);
      // Told already in this session.
      expect(recovery.failureDue).toBe(false);
    }
  });

  it("is the plan's on screen: a left plan's late write neither ends nor makes it", async () => {
    for (const late of ["written", "failed"]) {
      const { store, recovery, plan, frame } = setup();
      await settle();
      plan.text = "x";
      recovery.changed(true);
      let open = (): void => undefined;
      plan.gate = new Promise((resolve) => (open = resolve));
      void recovery.leave(false);
      const next = new FakePlan("opened");
      recovery.accepted(next.accepted());
      store.failRun = late === "written";
      next.text = "y";
      recovery.changed(true);
      await frame();
      expect(recovery.failed).toBe(late === "written");
      expect(recovery.failureDue).toBe(late === "written");
      store.failRun = late === "failed";
      open();
      await settle();
      expect(recovery.failed).toBe(late === "written");
      expect(recovery.failureDue).toBe(late === "written");
    }
  });

  it.each(["a write", "undo", "a save", "leaving", "off", "death"])("not yet told, %s ends it", async (how) => {
    const { store, change, recovery, handle, leave, copies } = await columns.opened!.make();
    store.failRun = true;
    await change("y");
    expect(recovery.failureDue).toBe(true);
    if (how === "a write") {
      store.failRun = false;
      await change("z");
    } else if (how === "undo") await change("base1");
    else if (how === "a save") await handle();
    else if (how === "leaving") await leave();
    else if (how === "off") copies.switched(false);
    else recovery.died();
    expect(recovery.failureDue).toBe(false);
  });

  it("not for a new plan's first copy before its first change, which uses nothing up", async () => {
    const made = setup(new FakePlan("new"));
    await settle();
    made.store.failRun = true;
    await made.frame();
    expect(made.recovery.failed).toBe(true);
    expect(made.recovery.failureDue).toBe(false);
    await made.change("x");
    expect(made.recovery.failureDue).toBe(true);
  });

  it("not for a download's mark, which uses nothing up", async () => {
    const { store, change, recovery, download } = await columns.opened!.make();
    store.failRun = true;
    await download();
    expect(recovery.failed).toBe(true);
    expect(recovery.failureDue).toBe(false);
    await change("y");
    expect(recovery.failureDue).toBe(true);
  });

  it("for a change made while the example was saved as a file", async () => {
    const { store, recovery, plan, frame } = setup(new FakePlan("example"));
    await settle();
    store.failRun = true;
    const written = plan.commit("own");
    plan.text = "x";
    recovery.changed(true);
    recovery.saved(written, { downloaded: false, changed: true });
    await frame();
    expect(recovery.failureDue).toBe(true);
  });

  it("for a storage that is lost, also when a new plan's first change comes later", async () => {
    const { store, change, frame, recovery, plan } = setup(new FakePlan("new"));
    await frame();
    store.lose();
    await frame();
    expect(recovery.failed).toBe(true);
    expect(recovery.failureDue).toBe(false);
    await change("x");
    expect(recovery.failureDue).toBe(true);
    recovery.failureTold();
    const { asked } = plan;
    await change("y");
    expect(plan.asked).toBe(asked);
    expect(recovery.failureDue).toBe(false);
  });

  it("not for a plan that left the screen", async () => {
    const { store, recovery, plan } = setup();
    await settle();
    store.failRun = true;
    plan.text = "x";
    recovery.changed(true);
    await recovery.leave(false);
    await settle();
    expect(recovery.failed).toBe(false);
    expect(recovery.failureDue).toBe(false);
  });
});

describe("keepsCopies", () => {
  it("while the storage is open, the switch on and the last write not failed", async () => {
    const { store, recovery, change, copies } = setup();
    expect(recovery.keepsCopies).toBe(false);
    await settle();
    expect(recovery.keepsCopies).toBe(true);
    store.failRun = true;
    await change("x");
    expect(recovery.keepsCopies).toBe(false);
    store.failRun = false;
    await change("y");
    expect(recovery.keepsCopies).toBe(true);
    copies.switched(false);
    expect(recovery.keepsCopies).toBe(false);
    copies.switched(true);
    expect(recovery.keepsCopies).toBe(true);
    store.lose();
    expect(recovery.keepsCopies).toBe(false);
  });
});

describe("locks", () => {
  it("the first write waits for the copy's", async () => {
    let give = (): void => undefined;
    const locks = new FakeLocks().locks();
    const gate = new Promise<void>((resolve) => (give = resolve));
    const { frame, record } = setup(new FakePlan("new"), { locks: { ...locks, copy: (id) => gate.then(() => locks.copy(id)) } });
    await frame();
    expect(record()).toBeUndefined();
    give();
    await settle();
    expect(record()).toBeDefined();
  });

  it("without any, all goes on", async () => {
    const error = () => Promise.resolve("error" as const);
    const { change, record, recovery, leave } = setup(new FakePlan("opened"), {
      locks: { copy: error, plan: error, holder: error, held: error, otherTabs: () => Promise.resolve(false) },
    });
    await change("x");
    expect(record()).toEqual(U("x"));
    recovery.shown(true);
    await change("y");
    expect(record()).toEqual(U("y"));
    recovery.dontSave();
    await leave();
    expect(record()).toBeUndefined();
  });

  it("the copy's is kept until its last write ended", async () => {
    const { plan, recovery, fakeLocks } = setup();
    await settle();
    let open = (): void => undefined;
    plan.gate = new Promise((resolve) => (open = resolve));
    plan.text = "x";
    recovery.changed(true);
    void recovery.leave(false);
    await settle();
    expect(fakeLocks.held.map(({ name }) => name)).toEqual([COPY]);
    open();
    await settle();
    expect(fakeLocks.held).toEqual([]);
  });

  it("a plan left before its id is known takes none", async () => {
    const { recovery, fakeLocks } = makeRecovery();
    let tell: (seen: SeenPlan) => void = () => undefined;
    recovery.accepted({ ...new FakePlan("opened").accepted(), plan: new Promise((resolve) => (tell = resolve)) });
    void recovery.leave(false);
    tell(base(1));
    await settle();
    expect(fakeLocks.held).toEqual([]);
    expect(recovery.otherTab).toBeUndefined();
  });

  it("a Save as before the id is known keeps the new one", async () => {
    const { recovery, fakeLocks } = makeRecovery();
    const plan = new FakePlan("opened");
    let tell: (seen: SeenPlan) => void = () => undefined;
    recovery.accepted({ ...plan.accepted(), plan: new Promise((resolve) => (tell = resolve)) });
    recovery.saved(plan.commit("other"), { downloaded: false, changed: false });
    tell(base(1));
    await settle();
    expect(fakeLocks.names("restlos-plan")).toEqual(["restlos-plan:other"]);
  });
});

describe("otherTab", () => {
  const held = async (plan: FakePlan) => {
    const made = makeRecovery();
    await made.fakeLocks.locks("other").plan("plan");
    made.recovery.accepted(plan.accepted());
    await settle();
    return made;
  };

  it("another tab shows the opened plan; a save keeps it, Save as and leaving end it", async () => {
    const plan = new FakePlan("opened");
    const { recovery } = await held(plan);
    expect(recovery.otherTab).toBeDefined();
    recovery.saved(plan.commit(), { downloaded: true, changed: false });
    expect(recovery.otherTab).toBeDefined();
    recovery.saved(plan.commit("other"), { downloaded: true, changed: false });
    expect(recovery.otherTab).toBeUndefined();
    const again = await held(new FakePlan("opened"));
    void again.recovery.leave(false);
    expect(again.recovery.otherTab).toBeUndefined();
  });

  it("not for a plan only this tab shows, nor a new one", async () => {
    const { recovery } = setup();
    await settle();
    expect(recovery.otherTab).toBeUndefined();
    expect((await held(new FakePlan("new"))).recovery.otherTab).toBeUndefined();
  });

  it("closed, it stays away until the plan is opened again, also after a save", async () => {
    const plan = new FakePlan("opened");
    const { recovery } = await held(plan);
    const first = recovery.otherTab;
    recovery.closeOtherTab();
    recovery.saved(plan.commit(), { downloaded: true, changed: false });
    await settle();
    expect(recovery.otherTab).toBeUndefined();
    void recovery.leave(false);
    recovery.accepted(new FakePlan("opened").accepted());
    await settle();
    expect(recovery.otherTab).toBeDefined();
    expect(recovery.otherTab).not.toBe(first);
  });
});

describe("opening a file that matches downloaded copies", () => {
  const filled = async (...copies: [string, CopyRecord][]): Promise<FakeStore> => {
    const store = new FakeStore();
    for (const [id, copy] of copies) store.records.recovery.set(id, wrap(copy));
    await settle();
    return store;
  };

  it("deletes the unchanged ones whose lock is free", async () => {
    const store = await filled(["free", D("a", 2)], ["changed", { ...D("b", 2), changed: true }], ["held", D("c", 2)]);
    const made = makeRecovery({ store });
    await made.fakeLocks.locks("other").copy("held");
    made.recovery.accepted(new FakePlan("opened", true, 2).accepted());
    await settle();
    expect([...store.records.recovery.keys()].sort()).toEqual(["changed", "held"]);
  });

  it.each([["without parts", new FakePlan("opened", false, 2)], ["of a lower revision", new FakePlan("opened")], ["that is new", new FakePlan("new", true, 2)]])("a plan %s deletes none", async (_name, plan) => {
    const store = await filled(["free", D("a", 2)]);
    const { recovery, frame } = makeRecovery({ store });
    recovery.accepted(plan.accepted());
    await frame();
    expect(store.records.recovery.has("free")).toBe(true);
  });

  it.each(["with", "without"])("counts the plan shown before as own, %s locks", async (how) => {
    const error = () => Promise.resolve("error" as const);
    const { change, download, recovery, record, fakeLocks } = setup(
      new FakePlan("opened"),
      how === "with" ? {} : { locks: { copy: error, plan: error, holder: error, held: error, otherTabs: () => Promise.resolve(false) } },
    );
    await change("w");
    await download();
    // As the app does: both in one step.
    void recovery.leave(false);
    recovery.accepted(new FakePlan("opened", true, 2).accepted());
    await settle();
    expect(record()).toBeUndefined();
    if (how === "with") expect(fakeLocks.names("restlos-copy")).toEqual(["restlos-copy:copy2"]);
  });

  it("after Don't save the plan before has the downloaded text, which matches too", async () => {
    const { recovery, record } = await columns.downloaded!.make();
    recovery.dontSave();
    void recovery.leave(false);
    recovery.accepted(new FakePlan("opened", true, 2).accepted());
    await settle();
    expect(record()).toBeUndefined();
  });

  it("waits for the copy of the plan before", async () => {
    const { recovery, record, plan, change } = await columns.downloaded!.make();
    let open = (): void => undefined;
    plan.gate = new Promise((resolve) => (open = resolve));
    await change("w");
    void recovery.leave(false);
    recovery.accepted(new FakePlan("opened", true, 2).accepted());
    await settle();
    expect(record()).toEqual(U("x", 2, { downloaded: true }));
    open();
    await settle();
    expect(record()).toBeUndefined();
  });

  it("keeps the lock of the plan before until then", async () => {
    const { recovery, change, download, fakeLocks, record } = setup();
    await change("w");
    await download();
    void recovery.leave(false);
    const next = new FakePlan("opened", true, 2).accepted();
    let tell = (): void => undefined;
    recovery.accepted({ ...next, plan: new Promise<SeenPlan | undefined>((resolve) => (tell = () => resolve(next.plan))) });
    await settle();
    expect(fakeLocks.names("restlos-copy")).toEqual([COPY, "restlos-copy:copy2"]);
    tell();
    await settle();
    expect(record()).toBeUndefined();
    expect(fakeLocks.names("restlos-copy")).toEqual(["restlos-copy:copy2"]);
  });

  it("the plan before waits for its own opened file, not for a later one's", async () => {
    const { recovery, record, fakeLocks, plan, change } = await columns.downloaded!.make();
    let open = (): void => undefined;
    plan.gate = new Promise((resolve) => (open = resolve));
    await change("w");
    void recovery.leave(false);
    const second = new FakePlan("opened", true, 2).accepted();
    let tell = (): void => undefined;
    recovery.accepted({ ...second, plan: new Promise<SeenPlan | undefined>((resolve) => (tell = () => resolve(second.plan))) });
    void recovery.leave(false);
    recovery.accepted(new FakePlan("new").accepted());
    open();
    await settle();
    expect(record()).toEqual(D("w"));
    expect(fakeLocks.names("restlos-copy")).toEqual([COPY, "restlos-copy:copy3"]);
    tell();
    await settle();
    expect(record()).toBeUndefined();
    expect(fakeLocks.names("restlos-copy")).toEqual(["restlos-copy:copy3"]);
  });

  it("only the copy of the plan before waits for a worker that never answers, and keeps its lock", async () => {
    const { recovery, record, store, plan, change, fakeLocks } = await columns.downloaded!.make();
    store.records.recovery.set("free", wrap(D("a", 2)));
    plan.gate = new Promise(() => undefined);
    await change("w");
    void recovery.leave(false);
    recovery.accepted(new FakePlan("opened", true, 2).accepted());
    await settle();
    expect(store.records.recovery.has("free")).toBe(false);
    expect(record()).toEqual(U("x", 2, { downloaded: true }));
    expect(fakeLocks.names("restlos-copy")).toEqual([COPY, "restlos-copy:copy2"]);
  });

  it("leaves the changes of the plan before", async () => {
    const { recovery, record, fakeLocks } = await columns.downloaded!.make();
    void recovery.leave(false);
    recovery.accepted(new FakePlan("opened", true, 2).accepted());
    await settle();
    expect(record()).toEqual(U("x", 2, { downloaded: true }));
    expect(fakeLocks.names("restlos-copy")).toEqual(["restlos-copy:copy2"]);
  });
});

describe("the page shown again from the cache", () => {
  it("with its locks: nothing changes", async () => {
    const { recovery, change, record, store, fakeLocks } = await columns.opened!.make();
    recovery.shown(true);
    await settle();
    await change("y");
    expect(record()).toEqual(U("y"));
    expect(store.records.recovery.size).toBe(1);
    expect(fakeLocks.held.map(({ name }) => name).sort()).toEqual([COPY, "restlos-plan:plan"]);
  });

  it("without its locks: they are taken again", async () => {
    const { recovery, change, record, fakeLocks } = await columns.opened!.make();
    fakeLocks.held = [];
    recovery.shown(true);
    await change("y");
    expect(record()).toEqual(U("y"));
    expect(fakeLocks.held.map(({ name }) => name).sort()).toEqual([COPY, "restlos-plan:plan"]);
  });

  it.each(["opened", "downloaded"])("its copy another tab's: a new one is written at once, %s", async (column) => {
    const { recovery, record, fakeLocks, frame, change, leave } = await columns[column]!.make();
    fakeLocks.held = [];
    await fakeLocks.locks("other").copy("copy1");
    recovery.shown(true);
    await frame();
    expect(record("copy2")).toEqual(columns[column]!.copy);
    await change(column === "opened" ? "base1" : "w");
    expect(record()).toEqual(columns[column]!.copy);
    expect(record("copy2")).toEqual(columns[column]!.discarded);
    await leave();
    expect(fakeLocks.held.map(({ name, clientId }) => `${clientId} ${name}`)).toEqual([`other ${COPY}`]);
  });

  it("its copy another tab's: a change that comes first is written into the new one", async () => {
    const { recovery, plan, record, fakeLocks, frame } = await columns.opened!.make();
    fakeLocks.held = [];
    await fakeLocks.locks("other").copy("copy1");
    recovery.shown(true);
    plan.text = "y";
    recovery.changed(true);
    recovery.hidden();
    await frame();
    expect(record()).toEqual(U("x"));
    expect(record("copy2")).toEqual(U("y"));
  });

  it.each(["stays", "is left meanwhile"])("a write that waits for a lock that turns out another tab's is no failure, the plan %s", async (how) => {
    const others = new FakeLocks();
    const locks = others.locks();
    let give = (): void => undefined;
    const gate = new Promise<void>((resolve) => (give = resolve));
    const { recovery, change, fakeLocks } = setup(new FakePlan("opened"), {
      // The second copy's lock never comes, so nothing is written that would end a failure.
      locks: { ...locks, copy: (id) => (id === "copy1" ? gate.then(() => locks.copy(id)) : new Promise(() => undefined)) },
    });
    await change("x");
    expect(fakeLocks.held).toEqual([]);
    await others.locks("other").copy("copy1");
    recovery.shown(true);
    if (how !== "stays") void recovery.leave(false);
    give();
    await settle();
    expect(recovery.failed).toBe(false);
  });

  it("not from the cache, or without a copy due: no write", async () => {
    const { recovery, store, fakeLocks, frame, plan } = setup();
    await frame();
    recovery.shown(false);
    fakeLocks.held = [];
    await fakeLocks.locks("other").copy("copy1");
    recovery.shown(true);
    await frame();
    expect(plan.asked).toBe(0);
    expect(store.records.recovery.size).toBe(0);
    expect(fakeLocks.names("restlos-copy:copy2")).toHaveLength(1);
  });
});

it("a throw of what the app gave stays here", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const { recovery } = makeRecovery();
  const broken = (): never => {
    throw new Error("name");
  };
  recovery.accepted({ ...new FakePlan("opened").accepted(), name: broken, plan: Promise.reject(new Error("plan")) });
  expect(() => recovery.leave(false)).not.toThrow();
  await settle();
  error.mockRestore();
});

describe("stored and pending", () => {
  it("are those of the plan on screen", async () => {
    const made = setup();
    const { recovery, change, handle, leave } = made;
    const now = (): string => `${String(recovery.stored)} ${String(recovery.pending)}`;
    await settle();
    expect(now()).toBe("false false");
    made.plan.text = "x";
    recovery.changed(true);
    expect(now()).toBe("false true");
    await made.frame();
    expect(now()).toBe("true false");
    await handle();
    expect(now()).toBe("false false");
    await change("y");
    expect(now()).toBe("true false");
    await leave();
    expect(now()).toBe("false false");
  });

  it("a lost store and a page back from the browser's cache leave nothing stored for certain", async () => {
    const a = setup();
    await a.change("x");
    expect(a.recovery.stored).toBe(true);
    a.store.lose();
    expect(a.recovery.stored).toBe(false);
    const b = setup();
    await b.change("x");
    b.recovery.shown(true);
    expect(b.recovery.stored).toBe(false);
    await b.change("y");
    expect(b.recovery.stored).toBe(true);
  });

  it("what a plan that left the screen still writes says nothing of the next", async () => {
    const { recovery, plan } = setup();
    plan.text = "x";
    recovery.changed(true);
    void recovery.leave(false);
    recovery.accepted(new FakePlan("opened").accepted());
    await settle();
    expect([recovery.stored, recovery.pending]).toEqual([false, false]);
  });

  it("a change that can't be wanted is pending, until there is nothing to keep", async () => {
    const made = setup();
    const { recovery, store, copies, change } = made;
    await change("x");
    expect([recovery.stored, recovery.pending]).toEqual([true, false]);
    store.records.settings.set("recovery", { app: "9", schema: 2, value: {} });
    await copies.onWith({});
    expect(recovery.switchState).toBe("newer");
    await change("y");
    expect([recovery.stored, recovery.pending]).toEqual([true, true]);
    await made.handle();
    expect([recovery.stored, recovery.pending]).toEqual([false, false]);
    await change("z");
    expect(recovery.pending).toBe(true);
    await change(made.plan.saved);
    expect(recovery.pending).toBe(false);
  });

  it("a change before the store opened isn't pending once the switch is found off", async () => {
    const store = new FakeStore();
    store.records.settings.set("recovery", wrap(false));
    let open = (): void => undefined;
    const opening = new Promise<Store>((resolve) => (open = () => resolve(store)));
    const { recovery, change } = setup(undefined, { store, opening });
    await change("x");
    expect(recovery.pending).toBe(true);
    open();
    await settle();
    expect([recovery.switchState, recovery.stored, recovery.pending]).toEqual(["off", false, false]);
  });

  it("a plan too large for a copy is told as a failed one", async () => {
    const { recovery, change, record } = setup();
    await change("x");
    await change("x".repeat(LIMITS.fileBytes + 1));
    expect([recovery.failed, recovery.failureDue, recovery.stored, recovery.pending]).toEqual([true, true, true, true]);
    expect(record()?.text).toBe("x");
  });
});

describe("restoring a copy", () => {
  const ORIGINAL = "restlos-copy:old";
  const changes = U("stored", 2, { time: 77 });
  const kinds: [string, CopyRecord][] = [
    ["never saved", { ...changes, neverSaved: true, revision: 1, fingerprint: print(1) }],
    ["changes", changes],
    ["changes since a download", { ...changes, downloaded: true }],
    ["a download", { ...D("stored"), time: 77 }],
  ];
  const unchanged = (copy: CopyRecord): boolean => copy.downloaded && !copy.changed;

  /** A browser with the copy "old", before its restore. */
  async function withCopy(copy: CopyRecord, options: RecoverySetup = {}) {
    const made = makeRecovery(options);
    made.store.records.recovery.set("old", wrap(copy));
    made.page.now = 1_900_000_000_000;
    await made.copies.ready;
    const [row] = await made.recovery.list();
    return { ...made, row: row! };
  }

  /** The worker of a restored copy: it opened the stored text, as changed but for a download. */
  function planOf(copy: CopyRecord, parts = false): FakePlan {
    const plan = new FakePlan("restored", !parts, copy.revision);
    plan.saved = plan.text = copy.text;
    plan.unsaved = parts || !unchanged(copy);
    // For a changed text it names the fingerprint of that text.
    if (!unchanged(copy)) plan.base = { ...plan.base, fingerprint: print(9) };
    return plan;
  }

  async function restored(copy: CopyRecord, { parts = false, ...options }: RecoverySetup & { parts?: boolean } = {}) {
    const made = await withCopy(copy, options);
    const held = await made.recovery.take(made.row);
    if (typeof held === "string") throw new Error(held);
    const plan = planOf(copy, parts);
    made.recovery.accepted({ ...plan.accepted(), restored: { copy: held, parts } });
    await made.frame();
    const change = async (text: string): Promise<void> => {
      plan.text = text;
      made.recovery.changed(plan.changed);
      await made.frame();
    };
    const leave = async (promised: boolean): Promise<void> => {
      made.recovery.dontSave(promised);
      await made.recovery.leave(false);
      await settle();
    };
    return { ...made, plan, change, leave };
  }
  const stored = (made: { store: FakeStore }): string[] => [...made.store.records.recovery.keys()];
  const noLocks = new FakeLocks().locks();
  const lockless: RecoverySetup = { locks: { ...noLocks, copy: () => Promise.resolve("error"), held: () => Promise.resolve("error") } };

  describe("take", () => {
    it("gives the record under its lock, and frees it once", async () => {
      const { recovery, row, fakeLocks } = await withCopy(changes);
      const held = await recovery.take(row);
      expect(held).toMatchObject({ copyId: "old", record: changes });
      expect(fakeLocks.names(ORIGINAL)).toEqual([ORIGINAL]);
      expect(await recovery.list()).toEqual([]);
      if (typeof held === "string") return;
      held.release();
      held.release();
      await settle();
      expect(fakeLocks.held).toEqual([]);
      expect(await recovery.list()).toEqual([row]);
    });

    it("gone: held by another tab, deleted, changed or no copy any more; the lock is free", async () => {
      const { recovery, row, store, fakeLocks } = await withCopy(changes);
      const other = await fakeLocks.locks("other").copy("old");
      await expect(recovery.take(row)).resolves.toBe("gone");
      if (typeof other === "object") other.release();
      await settle();
      for (const value of [{ ...changes, text: "later" }, { ...changes, time: "x" }]) {
        store.records.recovery.set("old", wrap(value));
        await expect(recovery.take(row)).resolves.toBe("gone");
        await settle();
        expect(fakeLocks.held).toEqual([]);
      }
      store.records.recovery.delete("old");
      await expect(recovery.take(row)).resolves.toBe("gone");
      await settle();
      expect(fakeLocks.held).toEqual([]);
    });

    it("a copy that can't be restored is never given", async () => {
      const { recovery, store } = await withCopy(changes);
      store.records.recovery.set("old", { app: "9", schema: 99, value: {} });
      const [row] = await recovery.list();
      expect(row!.kind).toBe("newer");
      await expect(recovery.take(row!)).resolves.toBe("gone");
    });

    it("unavailable: the store fails; the lock is free", async () => {
      const { recovery, row, store, fakeLocks } = await withCopy(changes);
      store.failGet = true;
      await expect(recovery.take(row)).resolves.toBe("unavailable");
      await settle();
      expect(fakeLocks.held).toEqual([]);
    });

    it("of two at once, one gets it", async () => {
      const { recovery, row } = await withCopy(changes);
      const both = await Promise.all([recovery.take(row), recovery.take(row)]);
      expect(both.filter((held) => held === "gone")).toHaveLength(1);
    });
  });

  it("the record of a copy that stays as it is isn't kept with the plan", async () => {
    setFlagsFromString("--expose-gc");
    const collect = runInNewContext("gc") as () => void;
    const restore = async () => {
      const { recovery, row, frame } = await withCopy(changes);
      const held = await recovery.take(row);
      if (typeof held === "string") throw new Error(held);
      recovery.accepted({ ...planOf(changes, true).accepted(), restored: { copy: held, parts: true } });
      await frame();
      return { recovery, record: new WeakRef(held.record) };
    };
    const { recovery, record } = await restore();
    await new Promise((resolve) => setTimeout(resolve));
    collect();
    expect(record.deref()).toBeUndefined();
    expect(recovery.putsBack).toBe(false);
  });

  it.each(kinds)("%s: nothing is written until a change; the lock is the plan's", async (_name, copy) => {
    const made = await restored(copy);
    made.recovery.hidden();
    await made.frame();
    expect(made.record("old")).toEqual(copy);
    expect(made.plan.asked).toBe(0);
    expect(stored(made)).toEqual(["old"]);
    expect(made.fakeLocks.held.map(({ name }) => name)).toEqual([ORIGINAL, "restlos-plan:plan"]);
    expect([made.recovery.stored, made.recovery.pending, made.recovery.putsBack]).toEqual([true, false, true]);
    expect(made.recovery.afterDeath).toBe("all");
  });

  describe("the switch moved while it was on the way", () => {
    async function moved(copy: CopyRecord, ...moves: boolean[]) {
      const made = await withCopy(copy);
      const held = await made.recovery.take(made.row);
      if (typeof held === "string") throw new Error(held);
      made.store.records.recovery.delete("old");
      for (const on of moves) made.copies.switched(on);
      made.recovery.accepted({ ...planOf(copy).accepted(), restored: { copy: held, parts: false } });
      const { stored: isStored } = made.recovery;
      await made.frame();
      return { ...made, isStored };
    }

    it.each(kinds)("%s: off and on, the copy is written again", async (_name, copy) => {
      const made = await moved(copy, false, true);
      expect(made.isStored).toBe(false);
      expect(made.record("old")).toEqual(copy);
      expect([made.recovery.stored, made.recovery.pending]).toEqual([true, false]);
    });

    it("off: it isn't stored, and written once the switch is on", async () => {
      const made = await moved(changes, false);
      expect([made.recovery.stored, stored(made)]).toEqual([false, []]);
      made.copies.switched(true);
      await made.frame();
      expect(made.record("old")).toEqual(changes);
    });
  });

  it.each(kinds)("%s: a change rewrites the same copy with the record's base", async (_name, copy) => {
    const made = await restored(copy);
    await made.change("x");
    await made.change("y");
    expect(made.record("old")).toEqual({ ...copy, text: "y", changed: true, time: made.page.now });
    expect(stored(made)).toEqual(["old"]);
  });

  it.each(kinds)("%s: closed or replaced without Don't save, it stays and is free", async (_name, copy) => {
    const made = await restored(copy);
    await made.recovery.leave(false);
    await settle();
    expect(made.record("old")).toEqual(copy);
    expect(made.fakeLocks.held).toEqual([]);
    await made.recovery.settled;
    expect(await made.recovery.list()).toEqual([expect.objectContaining({ copyId: "old" })]);
  });

  it.each(kinds)("%s: Don't save puts it back as it was restored, and frees it", async (_name, copy) => {
    for (const change of [false, true]) {
      const made = await restored(copy);
      if (change) await made.change("x");
      await made.leave(made.recovery.putsBack);
      expect(made.record("old")).toEqual(copy);
      expect(made.fakeLocks.held).toEqual([]);
    }
  });

  it.each(kinds)("%s: a save ends that: deleted through a handle, the written text by download", async (_name, copy) => {
    for (const downloaded of [false, true]) {
      const made = await restored(copy);
      await made.change("x");
      made.recovery.saved(made.plan.commit(), { downloaded, changed: false });
      await made.frame();
      expect(made.recovery.putsBack).toBe(false);
      if (downloaded) expect(made.record("old")).toMatchObject({ text: "x", changed: false, downloaded: true, neverSaved: false, fingerprint: made.plan.base.fingerprint });
      else expect(stored(made)).toEqual([]);
    }
  });

  it("a put-back that fails leaves the later content", async () => {
    const made = await restored(changes);
    await made.change("x");
    made.store.failRun = true;
    await made.leave(made.recovery.putsBack);
    expect(made.record("old")).toMatchObject({ text: "x" });
    expect(made.fakeLocks.held).toEqual([]);
  });

  describe("the prompt and the leaving disagree", () => {
    it("promised, but not possible any more: nothing is deleted", async () => {
      const made = await restored(changes);
      await made.change("x");
      made.recovery.dontSave(made.recovery.putsBack);
      // The page came back from the cache meanwhile, so what is stored isn't certain.
      made.recovery.shown(true);
      await made.recovery.leave(false);
      await settle();
      expect(made.record("old")).toMatchObject({ text: "x" });
    });

    it("promised, and the switch went off: the copy is deleted by it, and no other is", async () => {
      const made = await restored(changes);
      made.store.records.recovery.set("another", wrap(U("another")));
      made.recovery.dontSave(made.recovery.putsBack);
      made.store.records.settings.set("recovery", wrap(false));
      made.copies.switched(false);
      await settle();
      await made.recovery.leave(false);
      await settle();
      expect(stored(made)).toEqual(["another"]);
    });

    it("not promised, but possible again: it is put back", async () => {
      const made = await restored(changes);
      made.recovery.shown(true);
      await settle();
      expect(made.recovery.putsBack).toBe(false);
      // The switch off and on again writes it, which the prompt didn't know.
      made.recovery.dontSave(made.recovery.putsBack);
      made.store.records.settings.set("recovery", wrap(false));
      made.copies.switched(false);
      await settle();
      made.store.records.settings.set("recovery", wrap(true));
      made.copies.switched(true);
      await made.frame();
      await made.recovery.leave(false);
      await settle();
      expect(made.record("old")).toEqual(changes);
    });

    it("neither: the usual rule", async () => {
      const made = await restored(changes);
      made.recovery.shown(true);
      await settle();
      await made.leave(false);
      expect(stored(made)).toEqual([]);
    });
  });

  it("a dead worker: nothing is promised or deleted", async () => {
    const made = await restored(changes);
    await made.change("x");
    made.recovery.died();
    expect(made.recovery.putsBack).toBe(false);
    await made.leave(false);
    expect(made.record("old")).toMatchObject({ text: "x" });
    expect(made.fakeLocks.held).toEqual([]);
  });

  it("the switch off and on again: the copy is written again, and can be put back", async () => {
    const made = await restored(changes);
    made.store.records.settings.set("recovery", wrap(false));
    made.copies.switched(false);
    await made.frame();
    expect(stored(made)).toEqual([]);
    expect([made.recovery.putsBack, made.recovery.afterDeath]).toEqual([false, "none"]);
    made.store.records.settings.set("recovery", wrap(true));
    made.copies.switched(true);
    await made.frame();
    expect(made.record("old")).toEqual(changes);
    expect(made.recovery.putsBack).toBe(true);
  });

  describe.each(kinds)("%s, without the parts with an error", (_name, copy) => {
    it("is a plan of its own; the original stays, with its lock free", async () => {
      const made = await restored(copy, { parts: true });
      expect(made.fakeLocks.held.map(({ name }) => name)).toEqual([COPY, "restlos-plan:plan"]);
      expect(stored(made)).toEqual(["old"]);
      expect([made.recovery.stored, made.recovery.putsBack]).toEqual([false, false]);
      await made.change("x");
      expect(made.record("old")).toEqual(copy);
      expect(made.record("copy1")).toEqual(
        without({ ...copy, text: "x", changed: true, downloaded: false, time: made.page.now }),
      );
      await made.leave(made.recovery.putsBack);
      expect(stored(made)).toEqual(["old"]);
      expect(made.record("old")).toEqual(copy);
    });
  });

  describe.each(kinds)("%s, without locks", (_name, copy) => {
    it("gets a new copyId and keeps the record's base; the original stays", async () => {
      const made = await restored(copy, lockless);
      expect([made.recovery.stored, made.recovery.putsBack]).toEqual([false, false]);
      await made.change("x");
      expect(made.record("old")).toEqual(copy);
      expect(made.record("copy1")).toEqual({ ...copy, text: "x", changed: true, time: made.page.now });
      await made.leave(made.recovery.putsBack);
      expect(stored(made)).toEqual(["old"]);
    });
  });

  it("looks for other tabs, and deletes no matching copy", async () => {
    const copy = D("stored");
    const made = await withCopy(copy);
    made.store.records.recovery.set("twin", wrap(copy));
    const other = made.fakeLocks.locks("other");
    await other.plan("plan");
    const row = (await made.recovery.list()).find(({ copyId }) => copyId === "old")!;
    const held = await made.recovery.take(row);
    if (typeof held === "string") throw new Error(held);
    made.recovery.accepted({ ...planOf(copy).accepted(), restored: { copy: held, parts: false } });
    await made.frame();
    expect(made.recovery.otherTab).toBeDefined();
    expect(stored(made)).toEqual(["old", "twin"]);
  });

  it("refused copies are known for the page session, with the reason", () => {
    const { recovery } = makeRecovery();
    expect([...recovery.refused]).toEqual([]);
    recovery.refuse("a", "damaged");
    recovery.refuse("b", "newer");
    expect([...recovery.refused]).toEqual([["a", "damaged"], ["b", "newer"]]);
  });
});

describe("what a dead worker leaves", () => {
  it("all, some or none of the changes", async () => {
    const a = setup();
    a.recovery.died();
    expect(a.recovery.afterDeath).toBe("none");

    const b = setup();
    await b.change("x");
    b.recovery.died();
    expect(b.recovery.afterDeath).toBe("all");

    // A change the copy doesn't have yet, or that is on its way to the worker.
    const c = setup();
    await c.change("x");
    c.plan.text = "y";
    c.recovery.changed(true);
    c.recovery.died();
    expect(c.recovery.afterDeath).toBe("some");
    const d = setup();
    await d.change("x");
    d.recovery.died(true);
    expect(d.recovery.afterDeath).toBe("some");
    // What ends after the death doesn't make it whole.
    await d.frame();
    expect(d.recovery.afterDeath).toBe("some");
  });

  it("none once another tab turned the copies off", async () => {
    const { recovery, change, copies, store } = setup();
    await change("x");
    recovery.died();
    store.records.settings.set("recovery", wrap(false));
    copies.switched(false);
    await settle();
    expect(recovery.afterDeath).toBe("none");
  });
});

describe("the start screen's copies", () => {
  const copy: CopyRecord = U("stored", 2, { time: 1_800_000_000_000 });
  async function made(options: RecoverySetup = {}) {
    const all = makeRecovery(options);
    all.page.now = 1_900_000_000_000;
    all.store.records.recovery.set("a", wrap(copy)).set("b", wrap(U("other", 3, { time: 1_800_000_000_001 })));
    await all.copies.ready;
    return all;
  }

  it("are the free ones, and whether there are held ones", async () => {
    const { recovery, fakeLocks } = await made();
    const ids = async (): Promise<unknown> => {
      const { rows, held } = await recovery.look();
      return [rows.map(({ copyId }) => copyId), held];
    };
    await expect(ids()).resolves.toEqual([["b", "a"], false]);
    const held = await fakeLocks.locks("other").copy("a");
    // A lock of a copy that isn't stored says nothing.
    await fakeLocks.locks("other").copy("gone");
    await expect(ids()).resolves.toEqual([["b"], true]);
    if (typeof held === "object") held.release();
    await settle();
    await expect(ids()).resolves.toEqual([["b", "a"], false]);
  });

  it("are none, unread, while the copies are off or without storage, and all without locks", async () => {
    const off = await made();
    off.store.records.settings.set("recovery", wrap(false));
    off.copies.switched(false);
    const reads = off.store.gets;
    await expect(off.recovery.look()).resolves.toEqual({ rows: [], held: false });
    expect(off.store.gets).toBe(reads);
    const none = makeRecovery({ opening: Promise.resolve({ unavailable: "missing" }) });
    await expect(none.recovery.look()).resolves.toEqual({ rows: [], held: false });
    const locks = new FakeLocks().locks();
    const lockless = await made({ locks: { ...locks, held: () => Promise.resolve("error") } });
    expect((await lockless.recovery.look()).rows).toHaveLength(2);
  });

  it("reject when they can't be read", async () => {
    const { recovery, store } = await made();
    store.failGet = true;
    await expect(recovery.look()).rejects.toThrow();
  });

  /** A channel whose messages say which copies were held when they were posted. */
  const channelOf = (fakeLocks: () => FakeLocks) => {
    const posted: string[][] = [];
    return { posted, channel: { onmessage: null as ((event: never) => void) | null, postMessage: () => void posted.push(fakeLocks().names("restlos-copy:")) } };
  };
  async function heard() {
    const ref: { all?: Awaited<ReturnType<typeof made>> } = {};
    const { posted, channel } = channelOf(() => ref.all!.fakeLocks);
    const all = (ref.all = await made({ channel }));
    const { rows } = await all.recovery.look();
    return { ...all, posted, channel, row: rows.find(({ copyId }) => copyId === "a")!, rows };
  }

  it("are deleted with their lock, and the other tabs hear of it once that is free", async () => {
    const { recovery, fakeLocks, store, posted, channel, rows } = await heard();
    await fakeLocks.locks("other").copy("a");
    await expect(recovery.discard(rows)).resolves.toEqual({ discarded: 1, kept: 1, failed: 0 });
    expect([...store.records.recovery.keys()]).toEqual(["a"]);
    expect(posted).toEqual([["restlos-copy:a"]]);
    // No lock was taken.
    await recovery.discard(rows.filter(({ copyId }) => copyId === "a"));
    expect(posted).toHaveLength(1);
    let calls = 0;
    recovery.onothers = () => void (calls += 1);
    channel.onmessage?.({} as never);
    expect(calls).toBe(1);
  });

  it("with an accepted file's text: the other tabs hear of what was deleted, not of a lock", async () => {
    const { recovery, store, posted } = await heard();
    store.failRun = true;
    recovery.removeSame("stored");
    await settle();
    expect([posted, store.records.recovery.has("a")]).toEqual([[], true]);
    store.failRun = false;
    recovery.removeSame("stored");
    await settle();
    expect([posted, store.records.recovery.has("a")]).toEqual([[[]], false]);
  });

  it("with an accepted file's text, without locks: told too", async () => {
    const posted: unknown[] = [];
    const locks = new FakeLocks().locks();
    const { recovery } = await made({
      channel: { onmessage: null, postMessage: (message) => void posted.push(message) },
      locks: { ...locks, copy: () => Promise.resolve("error"), held: () => Promise.resolve("error") },
    });
    recovery.removeSame("stored");
    await settle();
    expect(posted).toEqual(["copies"]);
  });

  it("a failed deletion frees its lock before it is told", async () => {
    const { recovery, store, posted, rows, fakeLocks } = await heard();
    store.failRun = true;
    await expect(recovery.discard(rows)).rejects.toThrow("run");
    expect([posted, fakeLocks.names("restlos-copy:")]).toEqual([[[]], []]);
  });

  it("restored and freed, the other tabs hear of it too", async () => {
    const { recovery, frame, posted, row } = await heard();
    const held = await recovery.take(row);
    if (typeof held === "string") throw new Error(held);
    const plan = new FakePlan("restored", true, 2);
    recovery.accepted({ ...plan.accepted(), restored: { copy: held, parts: false } });
    await frame();
    expect(posted).toEqual([["restlos-copy:a"]]);
    await recovery.leave(false);
    await recovery.settled;
    expect(posted).toEqual([["restlos-copy:a"], []]);
  });

  it("every way out of a restore is told once the copy is free", async () => {
    const { recovery, posted, row, frame, store } = await heard();
    const held = await recovery.take(row);
    if (typeof held === "string") throw new Error(held);
    expect(posted).toEqual([]);
    held.release();
    held.release();
    await settle();
    expect(posted).toEqual([[]]);
    // Without its broken parts the original is freed too.
    const again = await recovery.take(row);
    if (typeof again === "string") throw new Error(again);
    recovery.accepted({ ...new FakePlan("restored", false, 2).accepted(), restored: { copy: again, parts: true } });
    await frame();
    await settle();
    expect(posted.some((names) => !names.includes("restlos-copy:a"))).toBe(true);
    const count = posted.length;
    store.records.recovery.set("a", wrap({ ...copy, text: "changed" }));
    await expect(recovery.take(row)).resolves.toBe("gone");
    await settle();
    expect(posted.length).toBe(count + 1);
  });

  it("an export ends once its lock is free, and the other tabs hear of it", async () => {
    const { recovery, posted, row, fakeLocks } = await heard();
    await recovery.exported(row, "restlos-copy");
    expect([fakeLocks.names("restlos-copy:"), posted]).toEqual([[], [[]]]);
  });

  it("as a file, with the lock and the content of the row", async () => {
    const { recovery, store, fakeLocks } = await made();
    const row = (await recovery.look()).rows.find(({ copyId }) => copyId === "a")!;
    await expect(recovery.exported(row, "restlos-copy")).resolves.toEqual({ name: "restlos-Name.urlaub.json", text: "stored" });
    await settle();
    expect(fakeLocks.held).toEqual([]);
    const held = await fakeLocks.locks("other").copy("a");
    await expect(recovery.exported(row, "restlos-copy")).resolves.toBe("gone");
    if (typeof held === "object") held.release();
    await settle();
    store.failGet = true;
    await expect(recovery.exported(row, "restlos-copy")).resolves.toBe("unavailable");
    store.failGet = false;
    store.records.recovery.set("a", wrap({ ...copy, text: "changed" }));
    await expect(recovery.exported(row, "restlos-copy")).resolves.toBe("gone");
    store.records.recovery.delete("a");
    await expect(recovery.exported(row, "restlos-copy")).resolves.toBe("gone");
  });

  it("what Don't save promised is known until something keeps the plan", async () => {
    const { recovery } = await made();
    recovery.dontSave();
    expect(recovery.promised).toBe(false);
    recovery.dontSave(true);
    expect(recovery.promised).toBe(true);
    recovery.keep();
    expect(recovery.promised).toBe(false);
  });
});
