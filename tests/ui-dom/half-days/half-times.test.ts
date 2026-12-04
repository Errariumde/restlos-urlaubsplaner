// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { DEFAULT_HALVES, type IcsHalves } from "../../../src/engine/file/ics.ts";
import { HalfTimesState } from "../../../src/ui/half-days/half-times.svelte.ts";

const DEFAULT_FIELDS = { morningFrom: "08:00", morningTo: "12:00", afternoonFrom: "12:30", afternoonTo: "16:30" };

function setup(start: IcsHalves = DEFAULT_HALVES) {
  const kept: IcsHalves[] = [];
  let halves = start;
  const times = new HalfTimesState({
    halves: () => halves,
    setHalves: (value) => {
      halves = value;
      kept.push(value);
    },
  });
  times.reset();
  return { times, kept };
}

describe("HalfTimesState", () => {
  it("shows the times that apply", () => {
    const { times } = setup({ morning: { from: 420, to: 700 }, afternoon: { from: 701, to: 900 } });
    expect(times.fields).toEqual({ morningFrom: "07:00", morningTo: "11:40", afternoonFrom: "11:41", afternoonTo: "15:00" });
    expect(times.errors).toEqual({});
    expect(times.defaultsShown).toBe(true);
  });

  it("shows an error per field and keeps the times only once all four are valid", () => {
    const { times, kept } = setup();
    expect(times.fields).toEqual(DEFAULT_FIELDS);
    expect(times.defaultsShown).toBe(false);
    expect(times.set("morningTo", "")).toBe(false);
    expect(times.errors).toEqual({ morningTo: "empty" });
    expect(times.set("morningTo", "07:00")).toBe(false);
    expect(times.errors).toEqual({ morningTo: "order" });
    expect(times.set("morningTo", "13:00")).toBe(false);
    expect(times.errors).toEqual({ morningTo: "overlap" });
    expect(kept).toEqual([]);
    // Any whole minute counts, off the spinner's 5-minute step too.
    expect(times.set("afternoonFrom", "13:03")).toBe(true);
    expect(times.errors).toEqual({});
    expect(kept).toEqual([{ morning: { from: 480, to: 780 }, afternoon: { from: 783, to: 990 } }]);
    expect(times.defaultsShown).toBe(true);
  });

  it("sets and keeps the default times", () => {
    const { times, kept } = setup();
    times.set("morningFrom", "");
    times.defaults();
    expect(times.fields).toEqual(DEFAULT_FIELDS);
    expect(times.errors).toEqual({});
    expect(times.defaultsShown).toBe(false);
    expect(kept).toEqual([DEFAULT_HALVES]);
  });

  it("a reset drops an invalid entry and shows the times that apply", () => {
    const { times, kept } = setup();
    times.set("morningFrom", "07:30");
    times.set("afternoonFrom", "11:00");
    expect(times.errors).toEqual({ morningTo: "overlap" });
    times.reset();
    expect(times.fields).toEqual({ ...DEFAULT_FIELDS, morningFrom: "07:30" });
    expect(times.errors).toEqual({});
    expect(kept).toHaveLength(1);
  });
});
