// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dayFromYmd, isoFromDay } from "../../../src/engine/days.ts";
import type { NewSetup } from "../../../src/engine/file/new.ts";
import type { Request, Response } from "../../../src/ui/worker/protocol.ts";
import { serve, type Clock } from "../../../src/ui/worker/serve.ts";
import { Session } from "../../../src/ui/worker/session.ts";
import { BAVARIA_CONTRACT, minimal, planFile } from "../../engine/file/helpers.ts";

const example = readFileSync("examples/plans/beispiel-gmbh-2027.urlaub.json", "utf8");

const oldClosure = { id: "old-closure", label: "Old closure", match: { type: "once", date: "2019-07-01" }, validFrom: 2020, requiredAtMost: "0" };
const onceRule = (id: string, date: string) => ({ id, match: { type: "once", date }, requiredAtMost: "0" });
const SETUP: NewSetup = {
  country: "DE",
  state: "BY",
  options: {},
  week: { mon: 480, tue: 480, wed: 480, thu: 480, fri: 480, sat: 0, sun: 0 },
  minUnit: 240,
  range: { from: { year: 2027, month: 1 }, to: { year: 2027, month: 12 } },
  allowance: 30 * 480,
};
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
    handle({ id: 1, type: "open", text: withRules([onceRule("a", "2027-03-01"), onceRule("b", "2027-03-02"), onceRule("c", "2027-03-03")]), example: false, as: "saved" });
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
    handle({ id: 1, type: "open", text: planFile(), example: false, as: "saved" });
    drain();
    expect(posted.map((r) => r.type)).toEqual(["opened"]);
  });

  it("posts progress at most once per percent", () => {
    const { handle, posted, drain } = setUp();
    const start = dayFromYmd(2020, 1, 1);
    const rules = Array.from({ length: 1000 }, (_, i) => onceRule(`r${String(i)}`, isoFromDay(start + i)));
    handle({ id: 1, type: "open", text: withRules(rules), example: false, as: "saved" });
    drain();
    const done = posted.flatMap((r) => (r.type === "progress" ? [r.done] : []));
    expect(done.length).toBeGreaterThan(1);
    expect(done.length).toBeLessThanOrEqual(100);
    for (let i = 1; i < done.length; i++) expect(done[i]!).toBeGreaterThan(done[i - 1]!);
    expect(posted.at(-1)).toMatchObject({ type: "opened" });
  });

  it("opens without hints when a skip comes between slices", () => {
    const { handle, posted, step, drain } = setUp();
    handle({ id: 7, type: "open", text: withRules([onceRule("a", "2027-03-01"), onceRule("b", "2027-03-02"), oldClosure]), example: false, as: "saved" });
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
    handle({ id: 1, type: "open", text, example: false, as: "saved" });
    handle({ id: 99, type: "skip" });
    drain();
    expect(codes(posted.at(-1))).toEqual(["neverApplies"]);
    const count = posted.length;
    handle({ id: 1, type: "skip" });
    drain();
    expect(posted).toHaveLength(count);
    // A later open is not skipped by the earlier skip.
    handle({ id: 2, type: "open", text, example: false, as: "saved" });
    drain();
    expect(posted.at(-1)).toMatchObject({ id: 2, type: "opened" });
    expect(codes(posted.at(-1))).toEqual(["neverApplies"]);
  });

  it("answers a refused file and a change request", () => {
    const { handle, posted } = setUp();
    handle({ id: 1, type: "open", text: "{", example: false, as: "saved" });
    expect(posted).toEqual([{ id: 1, type: "refused", refusal: expect.objectContaining({ code: "notJson" }) as unknown }]);
    handle({ id: 2, type: "undo" });
    expect(posted[1]).toMatchObject({ id: 2, type: "failed" });
  });

  it("opens an unsaved file as changed", () => {
    const { handle, posted } = setUp();
    handle({ id: 1, type: "open", text: planFile(), example: false, as: "never" });
    expect(posted).toMatchObject([{ id: 1, type: "opened", opened: { kind: "plan", state: { changed: true } } }]);
  });

  it("answers setupData and create, and an invalid setup with failed", () => {
    const { handle, posted } = setUp();
    handle({ id: 1, type: "setupData" });
    expect(posted[0]).toMatchObject({ id: 1, type: "setupData", data: { countries: [{ id: "DE" }] } });
    handle({ id: 2, type: "create", setup: { ...SETUP, state: "ZZ" } });
    expect(posted[1]).toMatchObject({ id: 2, type: "failed" });
    handle({ id: 3, type: "create", setup: SETUP });
    expect(posted[2]).toMatchObject({ id: 3, type: "opened", opened: { kind: "plan", state: { changed: true, revision: 1 } } });
  });

  it("a create makes a pending open stale", () => {
    const { handle, posted, drain } = setUp();
    handle({ id: 1, type: "open", text: withRules([onceRule("a", "2027-03-01"), onceRule("b", "2027-03-02")]), example: false, as: "saved" });
    handle({ id: 2, type: "create", setup: SETUP });
    drain();
    expect(posted.filter((r) => r.type !== "progress")).toMatchObject([{ id: 2, type: "opened" }]);
  });

  it("plans from the rule set it opened, once, and a plan makes a pending open stale", () => {
    const personal = { range: SETUP.range, allowance: SETUP.allowance };
    const { handle, posted, drain } = setUp();
    handle({ id: 1, type: "open", text: minimal({ contract: BAVARIA_CONTRACT }), example: false, as: "saved" });
    drain();
    expect(posted).toMatchObject([{ id: 1, type: "opened", opened: { kind: "ruleSet", ruleSet: { country: "DE", state: "BY" } } }]);
    handle({ id: 2, type: "plan", setup: personal });
    expect(posted[1]).toMatchObject({ id: 2, type: "opened", opened: { kind: "plan", state: { changed: true } } });
    handle({ id: 3, type: "plan", setup: personal });
    expect(posted[2]).toMatchObject({ id: 3, type: "failed" });

    const stale = setUp();
    stale.handle({ id: 1, type: "open", text: withRules([onceRule("a", "2027-03-01"), onceRule("b", "2027-03-02")]), example: false, as: "saved" });
    stale.handle({ id: 2, type: "plan", setup: personal });
    stale.drain();
    expect(stale.posted.filter((r) => r.type !== "progress")).toMatchObject([{ id: 2, type: "failed" }]);
  });

  it("opens the rule set it opened for editing, and an editRuleSet makes a pending open stale", () => {
    const { handle, posted, drain } = setUp();
    handle({ id: 1, type: "open", text: minimal({ contract: BAVARIA_CONTRACT }), example: false, as: "saved" });
    drain();
    handle({ id: 2, type: "editRuleSet", year: 2027 });
    expect(posted[1]).toMatchObject({ id: 2, type: "opened", opened: { kind: "plan", state: { meta: { kind: "ruleSet", previewYear: 2027 } } } });

    const stale = setUp();
    stale.handle({ id: 1, type: "open", text: withRules([onceRule("a", "2027-03-01"), onceRule("b", "2027-03-02")]), example: false, as: "saved" });
    stale.handle({ id: 2, type: "editRuleSet", year: 2027 });
    stale.drain();
    expect(stale.posted.filter((r) => r.type !== "progress")).toMatchObject([{ id: 2, type: "failed" }]);
  });

  it("answers dayByHand and byHandList", () => {
    const { handle, posted, drain } = setUp();
    handle({ id: 1, type: "open", text: example, example: false, as: "saved" });
    drain();
    handle({ id: 2, type: "dayByHand", day: dayFromYmd(2027, 5, 7) });
    expect(posted.at(-1)).toMatchObject({ id: 2, type: "dayByHand", dayByHand: { note: "Brückentag", computed: { required: 480, free: "end" } } });
    handle({ id: 3, type: "byHandList" });
    expect(posted.at(-1)).toMatchObject({ id: 3, type: "byHandList", list: { rows: [{ kind: "note", day: dayFromYmd(2027, 5, 7), text: "Brückentag" }, { kind: "note" }], moreExceptions: 0 } });
  });

  it("answers failed when the open throws", () => {
    class Broken extends Session {
      override read(): never {
        throw new Error("broken");
      }
    }
    const { handle, posted } = setUp(new Broken());
    handle({ id: 3, type: "open", text: example, example: false, as: "saved" });
    expect(posted).toEqual([{ id: 3, type: "failed", message: "broken" }]);
  });
});
