// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { ExportPress, type PressHooks } from "../../../src/ui/export/press.ts";

interface Made {
  readonly placed: readonly number[];
}

/** A state with one request at a time, whose answers the test gives, and what the press did. */
function state() {
  const seen: string[] = [];
  const view = {
    showing: 1,
    refused: false,
    failed: undefined as "dead" | "other" | undefined,
    made: { placed: [1] } as Made | undefined,
    asking: undefined as Promise<void> | undefined,
  };
  let answer: (made: Made | undefined) => void = () => undefined;
  const ask = (): void => {
    seen.push("ask");
    const asking = new Promise<void>((resolve) => {
      answer = (made) => {
        view.asking = undefined;
        if (made === undefined) view.failed = "other";
        else view.made = made;
        resolve();
      };
    });
    view.asking = asking;
  };
  const hooks: PressHooks<Made, string> = {
    showing: () => view.showing,
    begin: () => seen.push("begin"),
    refused: () => view.refused,
    failed: () => view.failed,
    asking: () => view.asking,
    ask,
    dead: () => seen.push("dead"),
    made: () => view.made,
    empty: () => seen.push("empty"),
    file: (made) => Promise.resolve(`file of ${String(made.placed.length)}`),
    done: (file) => seen.push(file),
  };
  return { press: new ExportPress(), hooks, view, seen, ask, answer: (made: Made | undefined) => answer(made) };
}

describe("ExportPress", () => {
  it("downloads one file of the newest answer per press, and a second press while one waits does nothing", async () => {
    const { press, hooks, view, seen, ask, answer } = state();
    ask();
    const first = press.press(hooks);
    const second = press.press(hooks);
    expect(press.running).toBe(true);
    answer({ placed: [1, 2] });
    await Promise.all([first, second]);
    expect(seen).toEqual(["ask", "begin", "file of 2"]);
    expect(press.running).toBe(false);
    view.made = { placed: [] };
    await press.press(hooks);
    expect(seen.at(-1)).toBe("empty");
  });

  it("stops at a refusal before and after the answer, and drops a press of a showing that went", async () => {
    const { press, hooks, view, seen, ask, answer } = state();
    view.refused = true;
    await press.press(hooks);
    expect(seen).toEqual(["begin"]);
    view.refused = false;
    ask();
    const pressed = press.press(hooks);
    view.showing = 2;
    press.stop();
    answer({ placed: [1] });
    await pressed;
    expect(seen).toEqual(["begin", "ask", "begin"]);
    expect(press.running).toBe(false);
  });

  it("asks a failed request again, and never a dead worker", async () => {
    const { press, hooks, view, seen, answer } = state();
    view.failed = "other";
    const pressed = press.press(hooks);
    expect(seen).toEqual(["begin", "ask"]);
    view.failed = undefined;
    answer({ placed: [1] });
    await pressed;
    expect(seen.at(-1)).toBe("file of 1");
    view.failed = "dead";
    await press.press(hooks);
    expect(seen.slice(-2)).toEqual(["begin", "dead"]);
  });
});
