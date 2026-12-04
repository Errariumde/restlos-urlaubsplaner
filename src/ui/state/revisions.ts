// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The highest revision this device has seen of each plan, in a record per plan id.
import { isoFromDay, type DayNumber } from "../../engine/days.ts";
import { openedNote, raised, readRecord, restoredNote, savedNote, type How, type RevisionNote, type RevisionRecord, type SeenPlan } from "../files/revisions.ts";
import { unwrap, wrap } from "../storage/records.ts";
import type { Store, Unavailable } from "../storage/store.ts";

/**
 * Nothing here rejects. Without storage there are no notes and no records, without a word: the files hold the plans.
 * The same holds after a read or a write failed.
 */
export class Revisions {
  readonly #store: Promise<Store | { readonly unavailable: Unavailable }>;
  readonly #today: () => DayNumber;
  #failed = false;

  constructor(store: Promise<Store | { readonly unavailable: Unavailable }>, today: () => DayNumber) {
    this.#store = store;
    this.#today = today;
  }

  /** What the record says about a file that opens; it only reads. */
  async look(plan: SeenPlan): Promise<RevisionNote | undefined> {
    return this.#use(async (store) => openedNote(readRecord(unwrap(await store.get("revisions", plan.id))), plan));
  }

  /** What the record says about the base of a copy that is restored; it only reads. */
  async restored(base: SeenPlan): Promise<RevisionNote | undefined> {
    return this.#use(async (store) => restoredNote(readRecord(unwrap(await store.get("revisions", base.id))), base));
  }

  /** The user accepted the opened plan: raises its record. */
  async opened(plan: SeenPlan): Promise<void> {
    await this.#use((store) => this.#raise(store, plan, "opened"));
  }

  /**
   * The plan was saved: raises its record. The note compares with the record inside the same transaction, so of two
   * tabs that save one revision, exactly one raises it.
   */
  async saved(plan: SeenPlan, how: "saved" | "downloaded"): Promise<RevisionNote | undefined> {
    return this.#use(async (store) => savedNote(await this.#raise(store, plan, how), plan));
  }

  /** Raises the plan's record and gives the one before; undefined also for a record of a newer app, which stays. */
  async #raise(store: Store, plan: SeenPlan, how: How): Promise<RevisionRecord | undefined> {
    const date = isoFromDay(this.#today());
    let before: RevisionRecord | undefined;
    const change = (old: unknown): unknown => {
      before = readRecord(unwrap(old));
      const next = raised(before, plan, date, how);
      return next === undefined ? old : wrap(next);
    };
    await store.update("revisions", new Map([[plan.id, change]]));
    return before;
  }

  async #use<T>(use: (store: Store) => Promise<T>): Promise<T | undefined> {
    try {
      const store = await this.#store;
      if (this.#failed || "unavailable" in store) return undefined;
      return await use(store);
    } catch {
      this.#failed = true;
      return undefined;
    }
  }
}
