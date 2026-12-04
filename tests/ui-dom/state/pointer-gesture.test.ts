// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pointerGesture } from "../../../src/ui/state/pointer-gesture.svelte.ts";

describe("pointerGesture", () => {
  let target: EventTarget;

  beforeEach(() => {
    target = new EventTarget();
    vi.stubGlobal("window", target);
  });

  afterEach(() => {
    pointerGesture.begin(0)();
    vi.unstubAllGlobals();
  });

  const fire = (type: string, pointerId: number, buttons = 1, isPrimary = true): boolean =>
    target.dispatchEvent(Object.assign(new Event(type), { pointerId, buttons, isPrimary }));

  it("is active from the begin to its end", () => {
    expect(pointerGesture.active).toBe(false);
    const end = pointerGesture.begin(1);
    expect(pointerGesture.active).toBe(true);
    end();
    expect(pointerGesture.active).toBe(false);
  });

  it.each(["pointerup", "pointercancel"])("ends with a %s of its pointer, not of another one", (type) => {
    pointerGesture.begin(1);
    fire(type, 2);
    expect(pointerGesture.active).toBe(true);
    fire(type, 1, 0);
    expect(pointerGesture.active).toBe(false);
  });

  it("ends when its pointer moves without a button, after a release that never came", () => {
    pointerGesture.begin(1);
    fire("pointermove", 1);
    fire("pointermove", 2, 0);
    expect(pointerGesture.active).toBe(true);
    fire("pointermove", 1, 0);
    expect(pointerGesture.active).toBe(false);
  });

  it("ends with the next primary pointer that is pressed", () => {
    pointerGesture.begin(1);
    fire("pointerdown", 2, 1, false);
    expect(pointerGesture.active).toBe(true);
    fire("pointerdown", 3);
    expect(pointerGesture.active).toBe(false);
  });

  it("an ended gesture doesn't end the one after it", () => {
    const first = pointerGesture.begin(1);
    pointerGesture.begin(2);
    first();
    fire("pointerup", 1, 0);
    expect(pointerGesture.active).toBe(true);
    fire("pointerup", 2, 0);
    expect(pointerGesture.active).toBe(false);
  });
});
