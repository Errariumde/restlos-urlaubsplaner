// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayFromYmd, isoFromDay } from "../../../src/engine/days.ts";
import type { Request, Response } from "../../../src/ui/worker/protocol.ts";
import { serve, type Clock } from "../../../src/ui/worker/serve.ts";
import { Session } from "../../../src/ui/worker/session.ts";
import { BAVARIA_CONTRACT, planFile } from "../../engine/file/helpers.ts";

const example = readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8");

const oldClosure = { id: "old-closure", label: "Old closure", match: { type: "once", date: "2019-07-01" }, validFrom: 2020, requiredAtMost: "0" };
const onceRule = (id: string, date: string) => ({ id, match: { type: "once", date }, requiredAtMost: "0" });
const withRules = (rules: readonly object[]): string => planFile({}, { contract: { ...BAVARIA_CONTRACT, rules } });

/**
 * A fake clock: every `now` call is 100 ms after the last, so every slice takes exactly one step; `later`
 * queues the next slice until the test runs it.
 */
function setUp(session = new Session()): {
  handle: (request: Request) => void;
  posted: Response[];
  /** Runs the next queued slice; false when none is queued. */
  step: () => boolean;
  drain: () => void;
} {
  let time = 0;
  const queue: (() => void)[] = [];
  const clock: Clock = {
    now: () => (time += 100),
    later: (run) => queue.push(run),
  };
  const posted: Response[] = [];
  const handle = serve(session, (response) => posted.push(response), clock);
  const step = (): boolean => {
    const run = queue.shift();
    run?.();
    return run !== undefined;
  };
  return {
    handle,
    posted,
    step,
    drain: () => {
      while (step());
    },
  };
}

const codes = (response: Response | undefined): string[] =>
  response?.type === "opened" ? response.opened.list.entries.map((e) => e.code) : [];

describe("serve", () => {
  it("answers an open with progress, then opened", () => {
    const { handle, posted, drain } = setUp();
    handle({ id: 1, type: "open", text: withRules([onceRule("a", "2027-03-01"), onceRule("b", "2027-03-02"), onceRule("c", "2027-03-03")]), example: false });
    drain();
    expect(posted.slice(0, 3)).toEqual([
      { id: 1, type: "progress", done: 0, total: 3 },
      { id: 1, type: "progress", done: 1, total: 3 },
      { id: 1, type: "progress", done: 2, total: 3 },
    ]);
    expect(posted).toHaveLength(4);
    expect(posted[3]).toMatchObject({ id: 1, type: "opened", opened: { kind: "plan" } });
  });

  it("posts no progress for a file without rules", () => {
    const { handle, posted, drain } = setUp();
    // The bundled example has day rules, so the smallest plan file stands for a file without any.
    handle({ id: 1, type: "open", text: planFile(), example: false });
    drain();
    expect(posted.map((r) => r.type)).toEqual(["opened"]);
  });

  it("posts progress at most once per percent", () => {
    const { handle, posted, drain } = setUp();
    const start = dayFromYmd(2020, 1, 1);
    const rules = Array.from({ length: 1000 }, (_, i) => onceRule(`r${String(i)}`, isoFromDay(start + i)));
    handle({ id: 1, type: "open", text: withRules(rules), example: false });
    drain();
    const done = posted.flatMap((r) => (r.type === "progress" ? [r.done] : []));
    expect(done.length).toBeGreaterThan(1);
    expect(done.length).toBeLessThanOrEqual(100);
    for (let i = 1; i < done.length; i++) expect(done[i]!).toBeGreaterThan(done[i - 1]!);
    expect(posted.at(-1)).toMatchObject({ type: "opened" });
  });

  it("opens without hints when a skip comes between slices", () => {
    const { handle, posted, step, drain } = setUp();
    handle({ id: 7, type: "open", text: withRules([onceRule("a", "2027-03-01"), onceRule("b", "2027-03-02"), oldClosure]), example: false });
    // The first slice ran with the open; the skip comes before the second one.
    handle({ id: 7, type: "skip" });
    expect(step()).toBe(true);
    drain();
    const opened = posted.at(-1);
    expect(opened).toMatchObject({ id: 7, type: "opened" });
    expect(codes(opened)).not.toContain("neverApplies");
    expect(codes(opened)).toContain("checkSkipped");
  });

  it("ignores a skip for another open or after opened", () => {
    const { handle, posted, drain } = setUp();
    const text = withRules([onceRule("a", "2027-03-01"), oldClosure]);
    handle({ id: 1, type: "open", text, example: false });
    handle({ id: 99, type: "skip" });
    drain();
    expect(codes(posted.at(-1))).toEqual(["neverApplies"]);
    const count = posted.length;
    handle({ id: 1, type: "skip" });
    drain();
    expect(posted).toHaveLength(count);
    // A later open is not skipped by the earlier skip.
    handle({ id: 2, type: "open", text, example: false });
    drain();
    expect(posted.at(-1)).toMatchObject({ id: 2, type: "opened" });
    expect(codes(posted.at(-1))).toEqual(["neverApplies"]);
  });

  it("answers a refused file and a change request", () => {
    const { handle, posted } = setUp();
    handle({ id: 1, type: "open", text: "{", example: false });
    expect(posted).toEqual([{ id: 1, type: "refused", refusal: expect.objectContaining({ code: "notJson" }) as unknown }]);
    handle({ id: 2, type: "undo" });
    expect(posted[1]).toMatchObject({ id: 2, type: "failed" });
  });

  it("answers failed when the open throws", () => {
    class Broken extends Session {
      override read(): never {
        throw new Error("broken");
      }
    }
    const { handle, posted } = setUp(new Broken());
    handle({ id: 3, type: "open", text: example, example: false });
    expect(posted).toEqual([{ id: 3, type: "failed", message: "broken" }]);
  });
});
