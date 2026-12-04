// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { dayFromYmd } from "../../../src/engine/days.ts";
import type { SeenPlan } from "../../../src/ui/files/revisions.ts";
import { Revisions } from "../../../src/ui/state/revisions.ts";
import { wrap } from "../../../src/ui/storage/records.ts";
import type { Unavailable } from "../../../src/ui/storage/store.ts";
import { FakeStore } from "../storage/fake-store.ts";

const A = "1:0123456789abcdef";
const B = "1:fedcba9876543210";
const today = dayFromYmd(2026, 11, 24);
const plan = (revision: number, fingerprint = A, id = "id"): SeenPlan => ({ id, revision, fingerprint });

function made(store = new FakeStore()): { store: FakeStore; revisions: Revisions } {
  return { store, revisions: new Revisions(Promise.resolve(store), () => today) };
}

describe("Revisions", () => {
  it("writes the record in the envelope under the id", async () => {
    const { store, revisions } = made();
    await revisions.opened(plan(3));
    expect([...store.records.revisions]).toEqual([["id", wrap({ revision: 3, date: "2026-11-24", how: "opened", fingerprint: A })]]);
    await expect(revisions.saved(plan(4, B), "downloaded")).resolves.toBeUndefined();
    expect(store.records.revisions.get("id")).toEqual(wrap({ revision: 4, date: "2026-11-24", how: "downloaded", fingerprint: B }));
    await revisions.opened({ id: "id", revision: 5, fingerprint: undefined });
    expect(store.records.revisions.get("id")).toEqual(wrap({ revision: 5, date: "2026-11-24", how: "opened" }));
  });

  it("look only reads, and gives the note of the record as it stands", async () => {
    const { store, revisions } = made();
    await expect(revisions.look(plan(3))).resolves.toBeUndefined();
    store.records.revisions.set("id", wrap({ revision: 5, date: "2026-11-03", how: "saved", fingerprint: B }));
    await expect(revisions.look(plan(3))).resolves.toEqual({ kind: "older", own: 3, newest: 5, date: dayFromYmd(2026, 11, 3), how: "saved" });
    await expect(revisions.look(plan(5))).resolves.toMatchObject({ kind: "other", own: 5 });
    expect(store.updates.length).toBe(0);
  });

  it("leaves a record that isn't lower as it is", async () => {
    const { store, revisions } = made();
    const kept = wrap({ revision: 5, date: "2026-11-03", how: "saved", fingerprint: B });
    store.records.revisions.set("id", kept);
    await revisions.opened(plan(5));
    await revisions.opened(plan(3));
    await expect(revisions.saved(plan(4), "saved")).resolves.toMatchObject({ kind: "clash", own: 4, newest: 5 });
    expect(store.records.revisions.get("id")).toEqual(kept);
  });

  it("takes an invalid record as absent and writes over it", async () => {
    const { store, revisions } = made();
    for (const value of [{ revision: 9.5, date: "2026-11-03", how: "saved" }, { revision: 9, date: "2026-13-03", how: "saved" }, null]) {
      store.records.revisions.set("id", wrap(value));
      await expect(revisions.look(plan(3))).resolves.toBeUndefined();
      await expect(revisions.saved(plan(3), "saved")).resolves.toBeUndefined();
      expect(store.records.revisions.get("id")).toEqual(wrap({ revision: 3, date: "2026-11-24", how: "saved", fingerprint: A }));
    }
  });

  it("leaves a newer record of the app and reads it as absent", async () => {
    const { store, revisions } = made();
    const newer = { ...wrap({ revision: 9, date: "2026-11-03", how: "saved", fingerprint: B }), schema: 2 };
    store.records.revisions.set("id", newer);
    await expect(revisions.look(plan(3))).resolves.toBeUndefined();
    await revisions.opened(plan(10));
    await expect(revisions.saved(plan(11), "saved")).resolves.toBeUndefined();
    expect(store.records.revisions.get("id")).toBe(newer);
  });

  it("two saves of one revision with other contents: one raises, the other gets the note", async () => {
    const { store, revisions } = made();
    const other = new Revisions(Promise.resolve(store), () => today);
    await revisions.opened(plan(2));
    const notes = await Promise.all([revisions.saved(plan(3, A), "saved"), other.saved(plan(3, B), "downloaded")]);
    expect(notes).toEqual([undefined, { kind: "clash", own: 3, newest: 3, date: today, how: "saved" }]);
    expect(store.records.revisions.get("id")).toEqual(wrap({ revision: 3, date: "2026-11-24", how: "saved", fingerprint: A }));
  });

  it("compares and raises in one update", async () => {
    const { store, revisions } = made();
    await revisions.saved(plan(3), "saved");
    expect([store.gets, store.updates.length]).toEqual([0, 1]);
  });

  it("gives nothing without storage", async () => {
    const unavailable: Unavailable[] = ["missing", "newer"];
    for (const reason of unavailable) {
      const revisions = new Revisions(Promise.resolve({ unavailable: reason }), () => today);
      await expect(revisions.look(plan(3))).resolves.toBeUndefined();
      await expect(revisions.opened(plan(3))).resolves.toBeUndefined();
      await expect(revisions.saved(plan(3), "saved")).resolves.toBeUndefined();
    }
    const rejecting = new Revisions(Promise.reject(new Error("store")), () => today);
    await expect(rejecting.look(plan(3))).resolves.toBeUndefined();
  });

  it("gives nothing after a read fails", async () => {
    const { store, revisions } = made();
    store.failGet = true;
    await expect(revisions.look(plan(3))).resolves.toBeUndefined();
  });

  it("gives nothing after a write fails, and stops using the store", async () => {
    const { store, revisions } = made();
    store.records.revisions.set("id", wrap({ revision: 5, date: "2026-11-03", how: "saved", fingerprint: B }));
    store.failRun = true;
    await expect(revisions.opened(plan(3))).resolves.toBeUndefined();
    store.failRun = false;
    await expect(revisions.saved(plan(3), "saved")).resolves.toBeUndefined();
    await expect(revisions.look(plan(3))).resolves.toBeUndefined();
    expect([store.gets, store.updates.length]).toEqual([0, 1]);
  });

  it("gives nothing when the save's update fails", async () => {
    const { store, revisions } = made();
    store.failRun = true;
    await expect(revisions.saved(plan(3), "saved")).resolves.toBeUndefined();
  });

  it("gives nothing when the device's date is out of range", async () => {
    const { store } = made();
    const revisions = new Revisions(Promise.resolve(store), () => {
      throw new RangeError("Year out of range");
    });
    await expect(revisions.opened(plan(3))).resolves.toBeUndefined();
    await expect(revisions.saved(plan(3), "saved")).resolves.toBeUndefined();
  });

  it("keeps plans apart, also with an id such as __proto__", async () => {
    const { store, revisions } = made();
    await revisions.opened(plan(5, A, "__proto__"));
    await revisions.opened(plan(2, A, "constructor"));
    expect([...store.records.revisions.keys()]).toEqual(["__proto__", "constructor"]);
    await expect(revisions.look(plan(3, A, "__proto__"))).resolves.toMatchObject({ kind: "older", newest: 5 });
    await expect(revisions.look(plan(3, A, "constructor"))).resolves.toBeUndefined();
  });
});

describe("restored", () => {
  it("only reads, and gives the note of the copy's base", async () => {
    const { store, revisions } = made();
    await expect(revisions.restored(plan(3))).resolves.toBeUndefined();
    store.records.revisions.set("id", wrap({ revision: 5, date: "2026-11-03", how: "saved", fingerprint: B }));
    await expect(revisions.restored(plan(3))).resolves.toEqual({ kind: "restoredOlder", own: 3, newest: 5, date: dayFromYmd(2026, 11, 3), how: "saved" });
    await expect(revisions.restored(plan(5))).resolves.toMatchObject({ kind: "restoredOther", own: 5 });
    await expect(revisions.restored(plan(6))).resolves.toBeUndefined();
    expect(store.updates.length).toBe(0);
  });
});
