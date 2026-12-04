// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DayNumber } from "../../../src/engine/days.ts";
import { calendarGestures } from "../../../src/ui/calendar/gestures.svelte.ts";
import { calendarKeyboard } from "../../../src/ui/calendar/keyboard.svelte.ts";
import { DAYS, fakeApp, fakeGrid, fire, type FakeElement } from "./fake-grid.ts";

// A rule set on screen has no leave (docs/dev/en/reference/calendar-interaction.md, "A rule set on screen"): every
// input that books leave in a plan opens the day's detail or says why in the hint line, and nothing reaches the
// worker as an `apply` or a `preview`.
const NO_LEAVE = { kind: "ruleSetNoLeave" };

let grid: FakeElement;
let cells: FakeElement[];
let under: { cell: FakeElement | undefined };

beforeEach(() => {
  vi.useFakeTimers();
  ({ grid, cells, under } = fakeGrid());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pointer = (fields: Record<string, unknown> = {}): Record<string, unknown> => ({
  pointerId: 1,
  isPrimary: true,
  pointerType: "mouse",
  button: 0,
  buttons: 1,
  clientX: 10,
  clientY: 10,
  shiftKey: false,
  ctrlKey: false,
  ...fields,
});

describe("the pointer on a rule set", () => {
  function setup(kind: "plan" | "ruleSet" = "ruleSet") {
    const { app, asked } = fakeApp(kind);
    const details: [DayNumber, string][] = [];
    const action = calendarGestures(grid as unknown as HTMLElement, {
      getResult: () => app.state!.result,
      app,
      onDetail: (day, pointerType) => details.push([day, pointerType]),
    });
    return { app, asked, details, action };
  }

  it("a click opens the day's detail once the button is up, and books nothing", () => {
    const { asked, details } = setup();
    fire(grid, "pointerdown", cells[1]!, pointer());
    fire(grid, "pointerup", cells[1]!, pointer({ buttons: 0 }));
    vi.runAllTimers();
    expect(details).toEqual([[DAYS[1], "mouse"]]);
    expect(asked).toEqual({ applied: [], previewed: [], reported: [] });
  });

  it("a drag previews nothing, books nothing and says why", () => {
    const { asked, details } = setup();
    fire(grid, "pointerdown", cells[0]!, pointer());
    under.cell = cells[3];
    fire(grid, "pointermove", cells[3]!, pointer({ clientX: 200 }));
    fire(grid, "pointerup", cells[3]!, pointer({ clientX: 200, buttons: 0 }));
    vi.runAllTimers();
    expect(details).toEqual([]);
    expect(asked).toEqual({ applied: [], previewed: [], reported: [NO_LEAVE] });
  });

  it("a Shift-click books no range and says why", () => {
    const { asked, details } = setup();
    fire(grid, "pointerdown", cells[0]!, pointer());
    fire(grid, "pointerup", cells[0]!, pointer({ buttons: 0 }));
    vi.runAllTimers();
    fire(grid, "pointerdown", cells[3]!, pointer({ shiftKey: true }));
    fire(grid, "pointerup", cells[3]!, pointer({ shiftKey: true, buttons: 0 }));
    vi.runAllTimers();
    expect(details).toEqual([[DAYS[0], "mouse"]]);
    expect(asked).toEqual({ applied: [], previewed: [], reported: [NO_LEAVE] });
  });

  it("a tap opens the day's detail as a sheet, and books nothing", () => {
    const { asked, details } = setup();
    fire(grid, "pointerdown", cells[2]!, pointer({ pointerType: "touch" }));
    fire(grid, "pointerup", cells[2]!, pointer({ pointerType: "touch", buttons: 0 }));
    vi.runAllTimers();
    expect(details).toEqual([[DAYS[2], "touch"]]);
    expect(asked).toEqual({ applied: [], previewed: [], reported: [] });
  });

  it("a long press opens the detail once, as in a plan", () => {
    const { asked, details } = setup();
    fire(grid, "pointerdown", cells[2]!, pointer({ pointerType: "touch" }));
    vi.advanceTimersByTime(600);
    fire(grid, "pointerup", cells[2]!, pointer({ pointerType: "touch", buttons: 0 }));
    vi.runAllTimers();
    expect(details).toEqual([[DAYS[2], "touch"]]);
    expect(asked).toEqual({ applied: [], previewed: [], reported: [] });
  });

  it("in a plan the same click books the day", () => {
    const { asked, details } = setup("plan");
    // The plan's toggle reads the day from the result; this one has none, so the click sets it to a full day.
    fire(grid, "pointerdown", cells[1]!, pointer());
    fire(grid, "pointerup", cells[1]!, pointer({ buttons: 0 }));
    vi.runAllTimers();
    expect(details).toEqual([]);
    expect(asked.applied).toHaveLength(1);
  });
});

describe("the keyboard on a rule set", () => {
  function setup() {
    const { app, asked } = fakeApp("ruleSet");
    const details: DayNumber[] = [];
    calendarKeyboard(grid as unknown as HTMLElement, {
      view: () => "tiles",
      app,
      openDetail: (day) => details.push(day),
    });
    return { app, asked, details };
  }

  const key = (k: string, fields: Record<string, unknown> = {}): Record<string, unknown> => ({
    key: k,
    code: "",
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    repeat: false,
    ...fields,
  });

  it("Space opens the day's detail, as Enter does", () => {
    const { asked, details } = setup();
    fire(grid, "keydown", cells[1]!, key(" "));
    fire(grid, "keydown", cells[2]!, key("Enter"));
    expect(details).toEqual([DAYS[1], DAYS[2]]);
    expect(asked).toEqual({ applied: [], previewed: [], reported: [] });
  });

  it.each([["h", "KeyH"], ["Delete", ""], ["Backspace", ""]])("%s says why and books nothing", (k, code) => {
    const { asked, details } = setup();
    const event = fire(grid, "keydown", cells[1]!, key(k, { code }));
    expect(event.defaultPrevented).toBe(true);
    expect(details).toEqual([]);
    expect(asked).toEqual({ applied: [], previewed: [], reported: [NO_LEAVE] });
  });

  it("Shift and an arrow move the focus without a selection, and say why", () => {
    const { app, asked } = setup();
    fire(grid, "keydown", cells[1]!, key("ArrowRight", { shiftKey: true }));
    expect(app.selection).toBeUndefined();
    expect(app.focusDay).toBe(DAYS[2]);
    expect(cells[2]!.focused).toBe(1);
    expect(asked).toEqual({ applied: [], previewed: [], reported: [NO_LEAVE] });
  });

  it("a held key says it once", () => {
    const { asked } = setup();
    fire(grid, "keydown", cells[1]!, key("h", { code: "KeyH", repeat: true }));
    fire(grid, "keydown", cells[1]!, key(" ", { repeat: true }));
    expect(asked).toEqual({ applied: [], previewed: [], reported: [] });
  });
});
