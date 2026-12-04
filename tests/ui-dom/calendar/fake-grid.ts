// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// A calendar grid without a browser, for the gesture and keyboard actions: the cells are `FakeElement`s with a
// `data-day`, the grid holds them, and the globals they read (`Element`, `window`, `document`, `navigator`,
// `getComputedStyle`, the animation frames) are stubbed. A fake `app` records what the actions ask of it.
import { vi } from "vitest";
import { dayFromYmd, type DayNumber } from "../../../src/engine/days.ts";
import type { app as appState } from "../../../src/ui/state/app.svelte.ts";
import type { LeaveChange } from "../../../src/ui/worker/protocol.ts";

export class FakeElement extends EventTarget {
  readonly dataset: Record<string, string> = {};
  readonly children: FakeElement[] = [];
  focused = 0;
  constructor(day?: DayNumber) {
    super();
    if (day !== undefined) this.dataset.day = String(day);
  }
  closest(selector: string): FakeElement | null {
    return selector === "[data-day]" && this.dataset.day !== undefined ? this : null;
  }
  contains(other: unknown): boolean {
    return other === this || this.children.includes(other as FakeElement);
  }
  querySelector(selector: string): FakeElement | null {
    const day = /data-day="(\d+)"/.exec(selector)?.[1];
    return this.children.find((cell) => day === undefined || cell.dataset.day === day) ?? null;
  }
  focus(): void {
    this.focused += 1;
  }
  getBoundingClientRect(): { top: number; bottom: number; left: number; right: number } {
    return { top: 0, bottom: 1000, left: 0, right: 1000 };
  }
  scrollWidth = 0;
  clientWidth = 0;
  setPointerCapture(): void {}
  hasPointerCapture(): boolean {
    return false;
  }
  releasePointerCapture(): void {}
}

/** The first days of June 2027, a Monday to a Friday. */
export const first = dayFromYmd(2027, 6, 7);
export const DAYS: readonly DayNumber[] = [first, first + 1, first + 2, first + 3, first + 4];

/** A grid of `DAYS` and the globals the actions read; `under` is the cell `document.elementFromPoint` finds. */
export function fakeGrid(): { grid: FakeElement; cells: FakeElement[]; under: { cell: FakeElement | undefined } } {
  const grid = new FakeElement();
  const cells = DAYS.map((day) => new FakeElement(day));
  grid.children.push(...cells);
  const under: { cell: FakeElement | undefined } = { cell: undefined };
  const window = Object.assign(new EventTarget(), { innerHeight: 1000, innerWidth: 1000, scrollBy: () => {} });
  vi.stubGlobal("Element", FakeElement);
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", { elementFromPoint: () => under.cell ?? null });
  vi.stubGlobal("navigator", { platform: "Linux" });
  vi.stubGlobal("getComputedStyle", () => ({}));
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  return { grid, cells, under };
}

/** What the actions asked of the fake app. */
export interface Asked {
  applied: LeaveChange[][];
  previewed: LeaveChange[][];
  reported: unknown[];
}

/** A fake `app` with a document of `kind` on screen; `asked` records its calls. */
export function fakeApp(kind: "plan" | "ruleSet"): { app: typeof appState; asked: Asked } {
  const asked: Asked = { applied: [], previewed: [], reported: [] };
  const app = {
    state: {
      meta: { kind, weekStart: "mon", minUnit: 240, period: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } } },
      result: { period: { from: dayFromYmd(2027, 1, 1), to: dayFromYmd(2027, 12, 31) }, days: [] },
    },
    selection: undefined,
    hint: undefined,
    selectMode: false,
    applying: false,
    align: false,
    focusDay: undefined,
    apply: (changes: LeaveChange[]) => {
      asked.applied.push(changes);
      return Promise.resolve();
    },
    preview: (changes: LeaveChange[]) => {
      asked.previewed.push(changes);
      return Promise.resolve();
    },
    report: (status: unknown) => {
      asked.reported.push(status);
    },
  };
  return { app: app as unknown as typeof appState, asked };
}

/** Sends `node` an event of `type` from `target` (a cell), with the fields a pointer or key event has. */
export function fire(node: EventTarget, type: string, target: FakeElement, fields: Record<string, unknown> = {}): Event {
  const event = Object.assign(new Event(type, { cancelable: true }), fields);
  // `target` is read-only on an Event, and the grid's listener would see itself; the actions read the cell pressed.
  Object.defineProperty(event, "target", { value: target });
  node.dispatchEvent(event);
  return event;
}
