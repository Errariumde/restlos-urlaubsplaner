// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

import { describe, expect, it } from "vitest";
import { baselineJson, checkScenarios, INCREMENT_LIMIT, RATIO_SIZE, SIZES, updateBlockers, verdict as verdictAt, type Counts, type Finding } from "../../scripts/perf-verdict";

const env = { node: "v24.21.0", valgrind: "valgrind-3.26.0" };

/** Counts in `env` with the instructions of each scenario at 8× and 16×. */
const counts = (work: Record<string, readonly [number, number]>, environment = env): Counts => ({ ...environment, work });

/** The work at 4× of each measured scenario that makes its increment ratio exactly 2, as linear work with a fixed cost gives. */
const linearAt4 = (measured: Counts): Record<string, number> =>
  Object.fromEntries(Object.entries(measured.work).map(([scenario, [w8, w16]]) => [scenario, w8 - (w16 - w8) / 2]));

/** The verdict with linear work at 4× unless `atRatioSize` is given. */
const verdict = (measured: Counts, baseline: Counts | undefined, atRatioSize = linearAt4(measured)) => verdictAt(measured, baseline, atRatioSize);

/** The verdict without a baseline on one scenario "a" measured at 4×, 8× and 16×. */
const atThreeSizes = ([w4, w8, w16]: readonly [number, number, number]) => verdictAt(counts({ a: [w8, w16] }), undefined, { a: w4 });

describe("verdict", () => {
  it("passes when the work grows at most 2.2× and stays within 5 %", () => {
    expect(verdict(counts({ a: [1000, 1950] }), counts({ a: [1000, 1950] }))).toEqual({ failed: false, findings: [] });
  });

  it("fails a scenario that grows more than 2.2× for twice the input", () => {
    expect(verdict(counts({ a: [1000, 2300] }), counts({ a: [1000, 2300] }))).toEqual({
      failed: true,
      findings: [{ kind: "growth", scenario: "a", growth: 2.3 }],
    });
  });

  it("allows exactly 2.2×", () => {
    expect(verdict(counts({ a: [1000, 2200] }), counts({ a: [1000, 2200] }))).toEqual({ failed: false, findings: [] });
  });

  describe("budget", () => {
    const baseline = counts({ a: [1000, 2000] });

    it("allows exactly 5 % over the baseline and fails above it", () => {
      expect(verdict(counts({ a: [1050, 2000] }), baseline)).toEqual({ failed: false, findings: [] });

      const over = verdict(counts({ a: [1051, 2000] }), baseline);
      expect(over.failed).toBe(true);
      expect(over.findings).toHaveLength(1);
      const finding = over.findings[0];
      expect(finding).toMatchObject({ kind: "overBudget", scenario: "a", size: 8 });
      expect(finding?.kind === "overBudget" ? finding.change : undefined).toBeCloseTo(0.051);
    });

    it("notes a scenario that got more than 5 % cheaper", () => {
      expect(verdict(counts({ a: [900, 1800] }), baseline)).toEqual({
        failed: false,
        findings: [
          { kind: "cheaper", scenario: "a", size: 8, change: expect.closeTo(-0.1) as number },
          { kind: "cheaper", scenario: "a", size: 16, change: expect.closeTo(-0.1) as number },
        ],
      });
    });
  });

  it("checks only growth for a scenario without a baseline", () => {
    const baseline = counts({ b: [1000, 2000] });
    expect(verdict(counts({ a: [1000, 1950], b: [1000, 2000] }), baseline)).toEqual({ failed: false, findings: [{ kind: "noBaseline", scenario: "a" }] });
    expect(verdict(counts({ a: [1000, 2300], b: [1000, 2000] }), baseline)).toEqual({
      failed: true,
      findings: [
        { kind: "growth", scenario: "a", growth: 2.3 },
        { kind: "noBaseline", scenario: "a" },
      ],
    });
  });

  it("fails on a baseline from another Node or Valgrind", () => {
    const other = { node: "v24.20.0", valgrind: "valgrind-3.26.0" };
    expect(verdict(counts({ a: [2000, 4000] }), counts({ a: [1000, 2000] }, other))).toEqual({
      failed: true,
      findings: [{ kind: "otherEnvironment", baseline: other, measured: env }],
    });
    const otherValgrind = { node: "v24.21.0", valgrind: "valgrind-3.25.1" };
    expect(verdict(counts({ a: [1000, 2000] }), counts({ a: [1000, 2000] }, otherValgrind)).findings).toEqual([
      { kind: "otherEnvironment", baseline: otherValgrind, measured: env },
    ]);
    // Growth is still checked.
    expect(verdict(counts({ a: [1000, 2300] }), counts({ a: [1000, 2300] }, other))).toEqual({
      failed: true,
      findings: [
        { kind: "otherEnvironment", baseline: other, measured: env },
        { kind: "growth", scenario: "a", growth: 2.3 },
      ],
    });
  });

  it("treats a missing baseline file as no baseline for every scenario", () => {
    expect(verdict(counts({ a: [1000, 1950], b: [500, 1000] }), undefined)).toEqual({
      failed: false,
      findings: [
        { kind: "noBaseline", scenario: "a" },
        { kind: "noBaseline", scenario: "b" },
      ],
    });
  });

  describe("fails closed", () => {
    it.each([
      ["no work at 8×", [0, 1000], Infinity],
      ["no work at all", [0, 0], Number.NaN],
      ["a count that isn't a number", [1000, Number.NaN], Number.NaN],
    ] as const)("on a growth that isn't a finite number: %s", (_name, work, growth) => {
      expect(verdict(counts({ a: work }), counts({ a: [1000, 2000] })).findings[0]).toEqual({ kind: "growth", scenario: "a", growth });
      expect(verdict(counts({ a: work }), counts({ a: [1000, 2000] })).failed).toBe(true);
    });

    it("on a change against the baseline that isn't a number", () => {
      expect(verdict(counts({ a: [1000, 2000] }), counts({ a: [1000, Number.NaN] }))).toEqual({
        failed: true,
        findings: [{ kind: "overBudget", scenario: "a", size: 16, change: Number.NaN }],
      });
    });

    it("on no scenarios at all", () => {
      expect(verdict(counts({}), undefined)).toEqual({ failed: true, findings: [{ kind: "noScenarios" }] });
      expect(verdict(counts({}), counts({}))).toEqual({ failed: true, findings: [{ kind: "noScenarios" }] });
    });

    it("on a baseline entry without a scenario, which a renamed scenario would leave behind", () => {
      expect(verdict(counts({ b: [1000, 2000] }), counts({ a: [1000, 2000], b: [1000, 2000] }))).toEqual({
        failed: true,
        findings: [{ kind: "baselineOnly", scenario: "a" }],
      });
    });
  });
});

describe("the increment ratio", () => {
  it("runs the extra size below the baselined pair", () => {
    expect(RATIO_SIZE).toBe(4);
    expect(SIZES).toEqual([8, 16]);
  });

  it("passes linear work", () => {
    expect(atThreeSizes([100, 200, 400])).toEqual({ failed: false, findings: [{ kind: "noBaseline", scenario: "a" }] });
  });

  it("passes linear work with a large fixed cost, ratio 2", () => {
    expect(atThreeSizes([1040, 1080, 1160])).toEqual({ failed: false, findings: [{ kind: "noBaseline", scenario: "a" }] });
  });

  it("fails quadratic work, ratio 4", () => {
    expect(atThreeSizes([16, 64, 256])).toEqual({
      failed: true,
      findings: [
        { kind: "growth", scenario: "a", growth: 4 },
        { kind: "increment", scenario: "a", ratio: 4 },
        { kind: "noBaseline", scenario: "a" },
      ],
    });
  });

  it("fails a quadratic step under a large fixed cost that growth lets pass", () => {
    // Fixed cost 10,000, linear work 100 per base and a quadratic step 50 per base², at 4×, 8× and 16×: growth 1.74,
    // increment ratio 3.71.
    const work = (k: number) => 10_000 + 100 * k + 50 * k * k;
    const result = atThreeSizes([work(4), work(8), work(16)]);
    expect(result.failed).toBe(true);
    expect(result.findings.map((finding) => finding.kind)).toEqual(["increment", "noBaseline"]);
  });

  it("allows exactly the limit", () => {
    expect(atThreeSizes([100, 200, 200 + 100 * INCREMENT_LIMIT]).findings.map((finding) => finding.kind)).not.toContain("increment");
  });

  it.each([
    ["no more work at 8× than at 4×", [200, 200, 400]],
    ["less work at 8× than at 4×", [300, 200, 400]],
    ["less work at 16× than at 8×", [100, 200, 150]],
  ] as const)("fails work that doesn't grow with the input: %s", (_name, work) => {
    expect(atThreeSizes(work)).toEqual({
      failed: true,
      findings: [{ kind: "incrementInvalid", scenario: "a", work }, { kind: "noBaseline", scenario: "a" }],
    });
  });

  it("fails a measured scenario without a count at 4×", () => {
    const result = verdictAt(counts({ a: [200, 400], b: [200, 400] }), undefined, { b: 100 });
    expect(result.failed).toBe(true);
    expect(result.findings).toEqual([
      { kind: "incrementInvalid", scenario: "a", work: [Number.NaN, 200, 400] },
      { kind: "noBaseline", scenario: "a" },
      { kind: "noBaseline", scenario: "b" },
    ]);
  });

  it("is checked against a baseline from another Node or Valgrind too", () => {
    const other = { node: "v24.20.0", valgrind: "valgrind-3.26.0" };
    expect(verdictAt(counts({ a: [64, 256] }), counts({ a: [64, 256] }, other), { a: 16 }).findings.map((finding) => finding.kind)).toEqual([
      "otherEnvironment",
      "growth",
      "increment",
    ]);
  });

  it("is checked beside the budget of a scenario with a baseline", () => {
    expect(verdictAt(counts({ a: [1080, 1160] }), counts({ a: [1080, 1160] }), { a: 1060 })).toEqual({
      failed: true,
      findings: [{ kind: "increment", scenario: "a", ratio: 4 }],
    });
  });
});

describe("--update", () => {
  const finding = (kind: Finding["kind"]): Finding =>
    kind === "growth"
      ? { kind, scenario: "a", growth: 3 }
      : kind === "increment"
        ? { kind, scenario: "a", ratio: 4 }
        : kind === "incrementInvalid"
          ? { kind, scenario: "a", work: [200, 200, 400] }
          : kind === "cheaper"
            ? { kind, scenario: "a", size: 8, change: -0.1 }
            : { kind: "noBaseline", scenario: "a" };

  it("is refused on growth and on either increment finding", () => {
    for (const kind of ["growth", "increment", "incrementInvalid"] as const) expect(updateBlockers([finding(kind)])).toEqual([finding(kind)]);
  });

  it("is not refused on findings the update resolves", () => {
    expect(updateBlockers([finding("cheaper"), finding("noBaseline")])).toEqual([]);
  });

  it("writes only node, valgrind and the counts at 8× and 16×, sorted by scenario", () => {
    const text = baselineJson(counts({ b: [300, 600], a: [100, 200] }));
    expect(text.endsWith("}\n")).toBe(true);
    const written = JSON.parse(text) as Record<string, unknown>;
    expect(Object.keys(written)).toEqual(["node", "valgrind", "work"]);
    expect(written).toEqual({ ...env, work: { a: [100, 200], b: [300, 600] } });
    expect(Object.keys(written.work as object)).toEqual(["a", "b"]);
  });
});

describe("checkScenarios", () => {
  it("accepts scenarios with distinct names", () => expect(checkScenarios(["a", "b"])).toEqual([]));
  it("fails an empty list", () => expect(checkScenarios([])).toEqual([{ kind: "noScenarios" }]));
  it("fails each name used more than once, once", () =>
    expect(checkScenarios(["a", "b", "a", "c", "a", "b"])).toEqual([
      { kind: "duplicateScenario", scenario: "a" },
      { kind: "duplicateScenario", scenario: "b" },
    ]));
});
