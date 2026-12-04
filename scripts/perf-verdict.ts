// SPDX-FileCopyrightText: 2026 The restlos-urlaubsplaner authors
// SPDX-License-Identifier: EUPL-1.2

// The verdict of the performance gate (npm run perf, scripts/perf.js) on the instruction counts it measured.

/** Every scenario runs at these multiples of its base size; tests/perf/baseline.json holds the counts at these. */
export const SIZES = [8, 16] as const;
/**
 * Every scenario also runs at this multiple of its base size, for the increment ratio only: its count never reaches
 * tests/perf/baseline.json.
 */
export const RATIO_SIZE = 4;
/** Twice the input may cost at most this many times the work. */
export const GROWTH_LIMIT = 2.2;
/**
 * The increment ratio (work16 − work8) / (work8 − work4) may be at most this. The fixed cost of a scenario cancels
 * out: linear work gives 2, a quadratic step pushes it towards 4. Measured on 2026-12-01 (Node 24.21.0, Valgrind
 * 3.26.0): the 43 scenarios gave 0.88 to 3.02, all but three under 2.3; the highest are sourceEvents:longRun 3.02,
 * whose run at 16× compiles more functions with V8's optimizing compiler than the runs at 4× and 8× (a fixed cost
 * that lands in the second increment), sourceIcsRequest:longRun 2.51 and session:byHandListLimitsPlan 2.40 (the
 * list's cap of 2000 exception rows forces 2004 exceptions at 4×, where linear input would hold 1200, which raises
 * the work at 4×); the ratios of three runs differed by at most 0.05. A quadratic indexOf loop planted beside a fixed read gave 3.98 in
 * two runs, and with a quarter of the quadratic work 3.97 while its growth (1.64) stayed under GROWTH_LIMIT. The
 * limit lies 0.28 over the highest linear ratio and 0.67 under the plant's. Raised only with the maintainer's
 * approval, as the baseline is; GROWTH_LIMIT too.
 * On 2026-12-03 (Node 24.22.3, Valgrind 3.27.1) the highest ratio was sourceEvents:longRun 3.01; the limit stayed.
 */
export const INCREMENT_LIMIT = 3.3;
/** A scenario may cost at most this much over its baseline; a scenario this much cheaper is noted. */
export const BUDGET_TOLERANCE = 0.05;

/** Instruction counts of one run of the gate, and the tools that counted them; tests/perf/baseline.json holds one. */
export interface Counts {
  readonly node: string; // process.version
  readonly valgrind: string; // first line of `valgrind --version`
  readonly work: Readonly<Record<string, readonly [number, number]>>; // instructions at 8× and 16×
}

/**
 * `change` is measured / baseline − 1; `growth` is the work at 16× divided by the work at 8×; `ratio` is the
 * increment ratio; `work` of incrementInvalid holds the work at 4×, 8× and 16× (NaN for a missing count).
 */
export type Finding =
  | { readonly kind: "growth"; readonly scenario: string; readonly growth: number }
  | { readonly kind: "increment"; readonly scenario: string; readonly ratio: number }
  | { readonly kind: "incrementInvalid"; readonly scenario: string; readonly work: readonly [number, number, number] }
  | { readonly kind: "overBudget"; readonly scenario: string; readonly size: 8 | 16; readonly change: number }
  | { readonly kind: "cheaper"; readonly scenario: string; readonly size: 8 | 16; readonly change: number }
  | { readonly kind: "noBaseline"; readonly scenario: string }
  | { readonly kind: "baselineOnly"; readonly scenario: string }
  | { readonly kind: "noScenarios" }
  | { readonly kind: "duplicateScenario"; readonly scenario: string }
  | { readonly kind: "otherEnvironment"; readonly baseline: { node: string; valgrind: string }; readonly measured: { node: string; valgrind: string } };

/** The findings that are only notices; every other finding fails the gate. */
const NOTICES: ReadonlySet<Finding["kind"]> = new Set(["cheaper", "noBaseline"]);
/** The findings on how a scenario's work grows, which `npm run perf -- --update` refuses to write a baseline over. */
const BLOCKS_UPDATE: ReadonlySet<Finding["kind"]> = new Set(["growth", "increment", "incrementInvalid"]);

/** The findings that keep `npm run perf -- --update` from writing the baseline. */
export function updateBlockers(findings: readonly Finding[]): readonly Finding[] {
  return findings.filter((finding) => BLOCKS_UPDATE.has(finding.kind));
}

/**
 * The text of tests/perf/baseline.json for `measured`: Node, Valgrind and each scenario's counts at 8× and 16×,
 * sorted by scenario. The count at RATIO_SIZE is not part of Counts, so it never reaches the file.
 */
export function baselineJson(measured: Counts): string {
  const work = Object.fromEntries(Object.entries(measured.work).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return `${JSON.stringify({ node: measured.node, valgrind: measured.valgrind, work }, null, 2)}\n`;
}

/**
 * The problems of the scenario list itself, found before anything is counted: an empty list, and each name
 * used more than once (perf-run.js finds a scenario by its name, and the baseline is keyed by it).
 */
export function checkScenarios(names: readonly string[]): readonly Finding[] {
  if (names.length === 0) return [{ kind: "noScenarios" }];
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const name of names) {
    if (seen.has(name)) twice.add(name);
    seen.add(name);
  }
  return [...twice].map((scenario) => ({ kind: "duplicateScenario", scenario }));
}

/**
 * Every finding fails the gate except cheaper and noBaseline, which are notices. A growth, increment ratio or
 * change that isn't a number within its limit fails too. `atRatioSize` holds each scenario's work at RATIO_SIZE;
 * work that doesn't grow from 4× to 8×, shrinks from 8× to 16× or has no count at 4× gives no increment ratio
 * worth the name and fails as incrementInvalid. A baseline counted with another Node or Valgrind is not
 * comparable: then only growth and the increment ratio are checked. A comparable baseline must not hold a
 * scenario that isn't measured (baselineOnly): a renamed scenario would otherwise escape the budget.
 */
export function verdict(
  measured: Counts,
  baseline: Counts | undefined,
  atRatioSize: Readonly<Record<string, number>>,
): { readonly failed: boolean; readonly findings: readonly Finding[] } {
  const findings: Finding[] = [];
  const comparable = baseline === undefined || (baseline.node === measured.node && baseline.valgrind === measured.valgrind);
  if (!comparable) {
    findings.push({
      kind: "otherEnvironment",
      baseline: { node: baseline.node, valgrind: baseline.valgrind },
      measured: { node: measured.node, valgrind: measured.valgrind },
    });
  }
  const scenarios = Object.entries(measured.work);
  if (scenarios.length === 0) findings.push({ kind: "noScenarios" });
  for (const [scenario, work] of scenarios) {
    const growth = work[1] / work[0];
    if (!(growth <= GROWTH_LIMIT)) findings.push({ kind: "growth", scenario, growth });
    const small = Object.hasOwn(atRatioSize, scenario) ? atRatioSize[scenario] : undefined;
    const atThree = [small ?? Number.NaN, work[0], work[1]] as const;
    const first = atThree[1] - atThree[0];
    const second = atThree[2] - atThree[1];
    if (!(first > 0 && second >= 0)) findings.push({ kind: "incrementInvalid", scenario, work: atThree });
    else {
      const ratio = second / first;
      if (!(ratio <= INCREMENT_LIMIT)) findings.push({ kind: "increment", scenario, ratio });
    }
    if (!comparable) continue;
    const before = baseline?.work[scenario];
    if (before === undefined) {
      findings.push({ kind: "noBaseline", scenario });
      continue;
    }
    const bySize = [[SIZES[0], work[0], before[0]], [SIZES[1], work[1], before[1]]] as const;
    for (const [size, now, was] of bySize) {
      const change = (now - was) / was; // measured / baseline − 1, without rounding the quotient first
      if (!(change <= BUDGET_TOLERANCE)) findings.push({ kind: "overBudget", scenario, size, change });
      else if (change < -BUDGET_TOLERANCE) findings.push({ kind: "cheaper", scenario, size, change });
    }
  }
  if (comparable && baseline !== undefined) {
    for (const scenario of Object.keys(baseline.work)) {
      if (!Object.hasOwn(measured.work, scenario)) findings.push({ kind: "baselineOnly", scenario });
    }
  }
  const failed = findings.some((finding) => !NOTICES.has(finding.kind));
  return { failed, findings };
}
