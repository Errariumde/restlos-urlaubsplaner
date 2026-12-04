// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { DoublePress, type PressEvent, type PressView } from "../../../src/ui/controls/double-press.ts";

interface Init {
  readonly at?: number;
  readonly x?: number;
  readonly y?: number;
  readonly detail?: number;
  readonly pointerId?: number;
}

function setup() {
  const view: { -readonly [K in keyof PressView]: PressView[K] } = { shows: 0, dialogs: 0, dialog: undefined };
  const presses = new DoublePress(() => ({ ...view }));
  /** Sends the event and says whether it was let through, and whether the browser's own action was. */
  const send = (type: string, { at = 0, x = 100, y = 100, detail = 1, pointerId = 1 }: Init = {}): [boolean, boolean] => {
    let stopped = false;
    let prevented = false;
    const event: PressEvent = { type, timeStamp: at, clientX: x, clientY: y, detail, pointerId, preventDefault: () => void (prevented = true), stopImmediatePropagation: () => void (stopped = true) };
    presses.event(event);
    return [!stopped, !prevented];
  };
  const PRESS = ["pointerdown", "mousedown", "pointermove", "pointerup", "mouseup", "click"];
  /** A whole press; whether each of its events was let through. */
  const press = (init: Init = {}): boolean => {
    const through = PRESS.map((type) => send(type, init)[0]);
    expect(new Set(through).size).toBe(1);
    return through[0]!;
  };
  return { view, presses, send, press };
}

describe("the second press of a double one", () => {
  it.each([
    ["on the same screen counts", 100, 100, 100, false, true],
    ["does nothing after the screen changed", 100, 100, 100, true, false],
    ["at the bounds does nothing", 500, 100, 116, true, false],
    ["later counts", 501, 100, 100, true, true],
    ["elsewhere counts", 100, 100, 117, true, true],
    ["elsewhere on both axes counts", 100, 112, 112, true, true],
  ])("%s", (_name, at, x, y, changes, counts) => {
    const { view, press } = setup();
    expect(press()).toBe(true);
    if (changes) view.shows += 1;
    expect(press({ at, x, y })).toBe(counts);
  });

  it("takes the browser's own action with it, but that of a touch that scrolls", () => {
    const { view, send, press } = setup();
    press();
    view.shows += 1;
    expect(send("pointerdown")).toEqual([false, true]);
    expect(send("mousedown")).toEqual([false, false]);
    expect(send("pointerup")).toEqual([false, true]);
    expect(send("mouseup")).toEqual([false, true]);
    expect(send("click")).toEqual([false, false]);
    expect(send("contextmenu", { detail: 0 })).toEqual([false, false]);
    expect(send("dblclick", { detail: 2 })).toEqual([false, false]);
  });

  it("a third one belongs to it within the same time, and counts after it", () => {
    const { view, press } = setup();
    press();
    view.shows += 1;
    expect([press({ at: 200 }), press({ at: 400 }), press({ at: 501 })]).toEqual([false, false, true]);
    // The last one is the press before the next.
    view.shows += 1;
    expect(press({ at: 900 })).toBe(false);
  });

  it("a press before the change is the one the next is compared with", () => {
    const { view, press } = setup();
    press();
    expect(press({ at: 300 })).toBe(true);
    view.shows += 1;
    expect(press({ at: 700 })).toBe(false);
  });

  it("keys and assistive technology click without a press, also right after it", () => {
    const { view, send, press } = setup();
    press();
    view.shows += 1;
    expect(send("click", { detail: 0 })[0]).toBe(true);
    expect(send("click")[0]).toBe(true);
    send("pointerdown", { at: 100 });
    expect(send("click", { at: 120, detail: 0 })[0]).toBe(true);
    send("pointerup", { at: 200 });
    // The press had no click.
    expect(send("click", { at: 800 })[0]).toBe(true);
  });

  it("a press after a key is a first one", () => {
    const { view, presses, press } = setup();
    press();
    view.shows += 1;
    presses.key();
    expect(press({ at: 100 })).toBe(true);
  });

  it("a key lets nothing of the second press through", () => {
    const { view, presses, send, press } = setup();
    press();
    view.shows += 1;
    send("pointerdown", { at: 100 });
    presses.key();
    expect(send("pointerup", { at: 110 })[0]).toBe(false);
    expect(send("click", { at: 110 })[0]).toBe(false);
  });

  it("only its own click goes", () => {
    const { view, send, press } = setup();
    press();
    view.shows += 1;
    expect(press({ at: 100 })).toBe(false);
    expect(send("click", { at: 110 })[0]).toBe(true);
    expect(press({ at: 120, x: 300 })).toBe(true);
  });

  it("another pointer's events aren't its own", () => {
    const { view, send, press } = setup();
    press();
    view.shows += 1;
    send("pointerdown", { at: 100 });
    expect(send("pointermove", { at: 110, pointerId: 2 })[0]).toBe(true);
    expect(send("pointercancel", { at: 120 })[0]).toBe(false);
    expect(send("pointermove", { at: 130 })[0]).toBe(true);
    expect(send("click", { at: 140 })[0]).toBe(true);
  });
});

describe("the context menu of the second press", () => {
  const held = () => {
    const all = setup();
    all.press();
    all.view.shows += 1;
    all.send("pointerdown", { at: 100 });
    return all;
  };

  it.each([
    ["on the press", []],
    ["after the release", ["pointerup", "mouseup"]],
    ["after the pointer was cancelled", ["pointercancel"]],
  ])("%s doesn't come", (_name, before) => {
    const { send } = held();
    // A cancelled pointer tells no place.
    for (const type of before) send(type, { at: 150, ...(type === "pointercancel" && { x: 0, y: 0 }) });
    expect(send("contextmenu", { at: 200, detail: 0 })).toEqual([false, false]);
    // One press opens one menu.
    expect(send("contextmenu", { at: 210, detail: 0 })).toEqual([true, true]);
  });

  it("of a held tap doesn't come, then the pointer is cancelled", () => {
    const { send } = held();
    expect(send("contextmenu", { at: 900 })).toEqual([false, false]);
    expect(send("pointercancel", { at: 910 })[0]).toBe(false);
    expect(send("click", { at: 920 })[0]).toBe(true);
  });

  it("comes where a drag of the press ended", () => {
    const { send } = held();
    send("pointermove", { at: 120, x: 300 });
    send("pointerup", { at: 130, x: 320 });
    expect(send("contextmenu", { at: 130, x: 320 })).toEqual([false, false]);
  });

  it.each([
    ["later", 701, 100],
    ["by a key, elsewhere", 160, 300],
  ])("%s counts", (_name, at, x) => {
    const { send } = held();
    send("pointerup", { at: 150 });
    expect(send("contextmenu", { at, x })).toEqual([true, true]);
  });
});

describe("a dialog that opens or goes on to another page", () => {
  it.each([
    ["holds the press on the same place", 100, 100, false],
    ["not one later", 501, 100, true],
    ["not one elsewhere", 100, 117, true],
  ])("%s", (_name, at, x, counts) => {
    const { view, press } = setup();
    press();
    view.dialogs += 1;
    expect(press({ at, x })).toBe(counts);
  });
});

describe("the open dialog", () => {
  it.each([
    ["comes up", undefined, "reading", false],
    ["goes on to other buttons", "copy offered", "list", false],
    ["stays as it is", "list", "list", true],
    ["is gone", "refused", undefined, true],
  ])("%s", (_name, before, after, counts) => {
    const { view, press } = setup();
    view.dialog = before;
    press();
    view.dialog = after;
    expect(press({ at: 100 })).toBe(counts);
  });
});
