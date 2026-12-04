// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import type { DayNumber } from "../../../src/engine/days.ts";
import { DayByHandState } from "../../../src/ui/calendar/by-hand.svelte.ts";
import type { DayByHand } from "../../../src/ui/worker/protocol.ts";

/** A loader whose answers the test gives, in any order. */
function loader(): {
  load: (day: DayNumber) => Promise<DayByHand | undefined>;
  asked: DayNumber[];
  answer: (index: number, value: DayByHand | undefined) => Promise<void>;
} {
  const asked: DayNumber[] = [];
  const pending: ((value: DayByHand | undefined) => void)[] = [];
  return {
    asked,
    load: (day) => {
      asked.push(day);
      return new Promise((resolve) => pending.push(resolve));
    },
    answer: async (index, value) => {
      pending[index]!(value);
      for (let i = 0; i < 3; i++) await Promise.resolve();
    },
  };
}

const note = (text: string): DayByHand => ({ note: text, computed: { required: 480, free: "end" } });

// The day detail's note and change by hand (docs/dev/en/reference/day-detail.md), loaded from the worker.
describe("DayByHandState", () => {
  it("loads for the day shown and keeps the answer", async () => {
    const { load, asked, answer } = loader();
    const state = new DayByHandState(load);
    expect(state.value).toBeUndefined();
    state.show(10, "a");
    expect(asked).toEqual([10]);
    await answer(0, note("Arzt"));
    expect(state.value).toEqual(note("Arzt"));
  });

  it("loads only once for the same day and state", () => {
    const { load, asked } = loader();
    const state = new DayByHandState(load);
    state.show(10, "a");
    state.show(10, "a");
    expect(asked).toEqual([10]);
  });

  it("loads again when the state changes, as after an edit, an undo or a redo", async () => {
    const { load, asked, answer } = loader();
    const state = new DayByHandState(load);
    state.show(10, "a");
    await answer(0, note("Arzt"));
    state.show(10, "b");
    expect(asked).toEqual([10, 10]);
    // The answer of the state before stays until the new one comes.
    expect(state.value).toEqual(note("Arzt"));
    await answer(1, undefined);
    expect(state.value).toBeUndefined();
  });

  it("ignores an answer that arrives after a newer show, for another day or another state", async () => {
    const { load, answer } = loader();
    const state = new DayByHandState(load);
    state.show(10, "a");
    state.show(11, "a");
    state.show(11, "b");
    await answer(2, note("new"));
    await answer(0, note("old day"));
    await answer(1, note("old state"));
    expect(state.value).toEqual(note("new"));
  });

  it("shows nothing of the day before while another day loads", async () => {
    const { load, answer } = loader();
    const state = new DayByHandState(load);
    state.show(10, "a");
    await answer(0, note("Arzt"));
    state.show(11, "a");
    expect(state.value).toBeUndefined();
  });

  it("clears with no day, and drops an answer still on its way", async () => {
    const { load, asked, answer } = loader();
    const state = new DayByHandState(load);
    state.show(10, "a");
    await answer(0, note("Arzt"));
    state.show(10, "b");
    state.show(undefined, "b");
    expect(state.value).toBeUndefined();
    await answer(1, note("late"));
    expect(state.value).toBeUndefined();
    // The same day again loads afresh.
    state.show(10, "b");
    expect(asked).toEqual([10, 10, 10]);
  });

  it("gives undefined for a rule set, whose loader gives undefined", async () => {
    const { load, answer } = loader();
    const state = new DayByHandState(load);
    state.show(10, "rules");
    await answer(0, undefined);
    expect(state.value).toBeUndefined();
  });

  it("gives undefined when the loader rejects", async () => {
    const state = new DayByHandState(() => Promise.reject(new Error("RangeError")));
    state.show(10, "a");
    for (let i = 0; i < 3; i++) await Promise.resolve();
    expect(state.value).toBeUndefined();
  });
});

// The dialog the person asked for in the day detail: it opens once the day's value is there, never after another day.
describe("DayByHandState's dialog", () => {
  it("opens at once when the value is there", async () => {
    const { load, answer } = loader();
    const state = new DayByHandState<"note" | "required">(load);
    state.show(10, "a");
    await answer(0, note("Arzt"));
    state.want("note");
    expect(state.open).toBe("note");
    expect(state.waiting).toBeUndefined();
    state.forget();
    expect(state.open).toBeUndefined();
  });

  it("waits for the value, then opens on the same day", async () => {
    const { load, answer } = loader();
    const state = new DayByHandState<"note" | "required">(load);
    state.show(10, "a");
    state.want("required");
    expect(state.open).toBeUndefined();
    expect(state.waiting).toBe("required");
    await answer(0, note("Arzt"));
    expect(state.open).toBe("required");
    expect(state.waiting).toBeUndefined();
  });

  it("forgets the press when another day shows or the detail shows no day, so a late value opens nothing", async () => {
    const { load, answer } = loader();
    const state = new DayByHandState<"note" | "required">(load);
    state.show(10, "a");
    state.want("note");
    state.show(11, "a");
    expect(state.waiting).toBeUndefined();
    await answer(1, note("other day"));
    expect(state.open).toBeUndefined();
    state.want("note");
    state.show(undefined, "a");
    expect(state.waiting).toBeUndefined();
    state.show(11, "a");
    await answer(2, note("again"));
    expect(state.open).toBeUndefined();
  });

  it("forgets the press when the load ends without a value, so a later state opens nothing", async () => {
    const { load, answer } = loader();
    const state = new DayByHandState<"note" | "required">(load);
    state.show(10, "a");
    state.want("note");
    await answer(0, undefined);
    expect(state.waiting).toBeUndefined();
    // The next undo loads the day again: no dialog opens by itself.
    state.show(10, "b");
    await answer(1, note("Arzt"));
    expect(state.open).toBeUndefined();
  });

  it("forgets the press when the load rejects", async () => {
    const state = new DayByHandState<"note" | "required">(() => Promise.reject(new Error("RangeError")));
    state.show(10, "a");
    state.want("note");
    for (let i = 0; i < 3; i++) await Promise.resolve();
    expect(state.waiting).toBeUndefined();
    expect(state.open).toBeUndefined();
  });

  it("asks for nothing without a day", () => {
    const { load } = loader();
    const state = new DayByHandState<"note" | "required">(load);
    state.want("note");
    expect(state.waiting).toBeUndefined();
  });
});
